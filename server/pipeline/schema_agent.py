"""
server/pipeline/schema_agent.py — Schema reasoner using FK graph traversal to find valid table relationships and join paths.
"""
from dataclasses import dataclass, asdict
from typing import List, Dict, Tuple, Set, Optional, Any

@dataclass
class SchemaReason:
    tables: List[str]
    columns: Dict[str, List[str]]       # table_name -> list of column names
    join_paths: List[Dict[str, str]]    # list of serialized path steps: from_table, from_column, to_table, to_column
    confidence: float

def build_fk_graph(relationships: List[Dict[str, Any]]) -> Dict[str, List[Tuple[str, str, str]]]:
    """Builds undirected graph adjacency list of tables connected by FKs."""
    graph = {}
    for rel in relationships:
        t1 = rel["from_table"].lower()
        c1 = rel["from_column"].lower()
        t2 = rel["to_table"].lower()
        c2 = rel["to_column"].lower()
        
        # Add bidirectional edge (undirected path)
        graph.setdefault(t1, []).append((t2, c1, c2))
        graph.setdefault(t2, []).append((t1, c2, c1))
    return graph

def find_join_path(
    start: str,
    end: str,
    graph: Dict[str, List[Tuple[str, str, str]]]
) -> List[Tuple[str, str, str, str]]:
    """BFS traversal to find the shortest join path between start and end table."""
    if start == end:
        return []
        
    # Queue stores: (current_table, path_taken)
    queue = [(start, [])]
    visited = {start}
    
    while queue:
        curr, path = queue.pop(0)
        if curr == end:
            return path
            
        for neighbor, from_col, to_col in graph.get(curr, []):
            if neighbor not in visited:
                visited.add(neighbor)
                step = (curr, from_col, neighbor, to_col)
                queue.append((neighbor, path + [step]))
    return []

def reason_about_schema(
    query: str,
    retrieved_candidate_ids: List[str],
    schema_info: dict
) -> SchemaReason:
    """
    Reasons about retrieved tables/columns, extracts target tables,
    and walks FK graph to establish join paths.
    """
    # 1. Parse candidate IDs to identify candidate tables & columns
    retrieved_tables = set()
    retrieved_columns = {}  # table -> set of columns
    
    for doc_id in retrieved_candidate_ids:
        if doc_id.startswith("table_"):
            tname = doc_id[len("table_"):]
            retrieved_tables.add(tname.lower())
        elif doc_id.startswith("col_"):
            parts = doc_id[len("col_"):].split("_", 1)
            if len(parts) == 2:
                tname, cname = parts[0].lower(), parts[1].lower()
                # Wait, the table name could contain underscores! Let's resolve it carefully
                # Find matching table from schema_info
                matched_table = None
                for table in schema_info.get("tables", []):
                    tbl_name = table["name"].lower()
                    if doc_id.startswith(f"col_{tbl_name}_"):
                        matched_table = tbl_name
                        cname = doc_id[len(f"col_{tbl_name}_"):].lower()
                        break
                if matched_table:
                    retrieved_tables.add(matched_table)
                    retrieved_columns.setdefault(matched_table, set()).add(cname)

    # Validate against actual schema info
    schema_tables = {t["name"].lower(): [c["name"].lower() for c in t.get("columns", [])] for t in schema_info.get("tables", [])}
    
    tables = [t for t in retrieved_tables if t in schema_tables]
    
    # 2. Build FK Graph and expand tables to include their immediate neighbors
    fk_graph = build_fk_graph(schema_info.get("relationships", []))
    
    expanded_tables = set(tables)
    for t in list(tables):
        for neighbor, _, _ in fk_graph.get(t, []):
            expanded_tables.add(neighbor)
    tables = list(expanded_tables)

    # Populate columns with all valid columns of the tables to give the planner/agent full context
    columns = {}
    for t in tables:
        columns[t] = schema_tables[t]

    # 3. Walk FK graph to determine join paths between all target tables
    join_paths = []
    
    if len(tables) > 1:
        # Find paths from the first table to all other tables
        start_tbl = tables[0]
        seen_steps = set()
        for end_tbl in tables[1:]:
            path = find_join_path(start_tbl, end_tbl, fk_graph)
            for from_tbl, from_col, to_tbl, to_col in path:
                step_key = (from_tbl, from_col, to_tbl, to_col)
                rev_step_key = (to_tbl, to_col, from_tbl, from_col)
                if step_key not in seen_steps and rev_step_key not in seen_steps:
                    seen_steps.add(step_key)
                    # Add path tables to tables list if not already there
                    if from_tbl not in tables:
                        tables.append(from_tbl)
                    if to_tbl not in tables:
                        tables.append(to_tbl)
                    join_paths.append({
                        "from_table": from_tbl,
                        "from_column": from_col,
                        "to_table": to_tbl,
                        "to_column": to_col
                    })

    # Confidence is high if tables and columns are successfully resolved
    confidence = 1.0 if tables else 0.0
    if len(tables) > 1 and not join_paths:
        # Tables need joining but no path exists
        confidence = 0.5

    return SchemaReason(
        tables=tables,
        columns=columns,
        join_paths=join_paths,
        confidence=confidence
    )
