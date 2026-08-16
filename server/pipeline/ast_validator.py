"""
pipeline/ast_validator.py — sqlglot AST-based SQL validation, security blocks, and type-aware column replacement.
"""
from typing import Dict, Any, List, Optional
import sqlglot
from sqlglot import exp
from rapidfuzz import process, fuzz

class SecurityViolation(Exception):
    pass

NUMERIC_TYPE_KEYWORDS = {"int", "real", "float", "double", "num", "decimal", "numeric", "bigint", "smallint"}

BLOCKED_NODES = (
    exp.Drop, exp.Create, exp.Insert, exp.Update, exp.Delete, exp.Alter,
    exp.TruncateTable, exp.Command, exp.Transaction
)

def _is_numeric_type(col_type: str) -> bool:
    """Returns True if the column data type is numeric."""
    ctype = col_type.lower()
    return any(k in ctype for k in NUMERIC_TYPE_KEYWORDS)

def inject_limit(tree: exp.Expression, max_rows: int = 500) -> None:
    """Injects a LIMIT N safety guard onto the top-level Select/Union expression."""
    if isinstance(tree, exp.Select):
        limit_node = tree.args.get("limit")
        if limit_node:
            try:
                existing_limit = int(limit_node.expression.name)
                if existing_limit > max_rows:
                    limit_node.set("this", exp.Literal.number(max_rows))
            except Exception:
                pass
        else:
            tree.set("limit", exp.Limit(expression=exp.Literal.number(max_rows)))
    elif isinstance(tree, exp.Union):
        limit_node = tree.args.get("limit")
        if limit_node:
            try:
                existing_limit = int(limit_node.expression.name)
                if existing_limit > max_rows:
                    limit_node.set("this", exp.Literal.number(max_rows))
            except Exception:
                pass
        else:
            tree.set("limit", exp.Limit(expression=exp.Literal.number(max_rows)))

def validate_and_fix_sql(
    raw_sql: str,
    schema_info: Dict[str, Any],
    src_dialect: str = "sqlite",
    dst_dialect: str = "sqlite",
    max_rows: int = 500
) -> str:
    """
    1. Parses raw_sql into AST
    2. Enforces Security Guards (blocks DROP, DELETE, ALTER, INSERT, UPDATE, etc.)
    3. Builds dynamic whitelist of valid table.column pairs and data types from schema_info
    4. Builds Table Alias Map (e.g. 'w' -> 'wastage_records')
    5. Extracts SELECT column aliases to preserve them
    6. Traverses AST Column nodes — if column is invalid, resolves via dynamic fuzzy matching
       against live schema, enforcing numeric column safety inside SUM/AVG aggregates.
    7. Injects LIMIT N safety guard
    8. Re-generates SQL in target dialect
    """
    try:
        tree = sqlglot.parse_one(raw_sql, read=src_dialect)
    except Exception as e:
        print(f"[ASTValidator] Parse failed: {e}. Returning raw SQL.")
        return raw_sql

    # 1. Security: Block DDL/DML operations
    for blocked_type in BLOCKED_NODES:
        if tree.find(blocked_type):
            raise SecurityViolation(f"Unauthorized SQL operation detected: {blocked_type.__name__}")

    valid_tables: Dict[str, List[str]] = {}
    table_column_types: Dict[str, Dict[str, str]] = {}
    all_columns: List[str] = []

    for table in schema_info.get("tables", []):
        tname = table["name"].lower()
        cols = [c["name"].lower() for c in table.get("columns", [])]
        valid_tables[tname] = cols
        table_column_types[tname] = {c["name"].lower(): str(c.get("type", "")).lower() for c in table.get("columns", [])}
        all_columns.extend(cols)

    # Walk and correct table names dynamically
    for table_node in tree.find_all(exp.Table):
        tname = table_node.name.lower() if table_node.name else ""
        if tname and tname not in valid_tables:
            # Try fuzzy matching against valid table names in the active schema
            match = process.extractOne(tname, list(valid_tables.keys()), scorer=fuzz.WRatio)
            if match and match[1] >= 40:
                best_table = match[0]
                print(f"[ASTValidator] Dynamic Table Correction: Replaced invalid table '{tname}' -> '{best_table}'")
                table_node.set("this", exp.to_identifier(best_table))

    # Build Table Alias Map
    alias_map: Dict[str, str] = {}
    for table_node in tree.find_all(exp.Table):
        tname = table_node.name.lower() if table_node.name else ""
        alias = table_node.alias.lower() if table_node.alias else tname
        if alias and tname:
            alias_map[alias] = tname

    # Extract SELECT Aliases
    select_aliases: set = set()
    for alias_node in tree.find_all(exp.Alias):
        if alias_node.alias:
            select_aliases.add(alias_node.alias.lower())

    # Walk AST Column nodes
    for col_node in tree.find_all(exp.Column):
        col_name = col_node.name.lower() if col_node.name else ""
        raw_tbl = col_node.table.lower() if col_node.table else ""

        if not col_name or col_name == "*":
            continue

        # Preserve SELECT aliases in ORDER BY / GROUP BY / HAVING
        if not raw_tbl and col_name in select_aliases:
            continue

        real_tbl = alias_map.get(raw_tbl, raw_tbl)
        target_cols = valid_tables.get(real_tbl, all_columns)
        tbl_types = table_column_types.get(real_tbl, {})

        # Check if inside an aggregation function like SUM() or AVG()
        is_inside_agg = col_node.find_ancestor(exp.Sum, exp.Avg, exp.AggFunc) is not None

        if col_name not in target_cols:
            best_col = None

            # Filter candidates: if inside SUM/AVG, enforce numeric columns only
            candidate_cols = target_cols
            if is_inside_agg and tbl_types:
                numeric_candidates = [c for c in target_cols if _is_numeric_type(tbl_types.get(c, ""))]
                if numeric_candidates:
                    candidate_cols = numeric_candidates

            # Try Fuzzy Match against candidates (no hardcoded synonym dictionaries)
            if candidate_cols:
                match = process.extractOne(col_name, candidate_cols, scorer=fuzz.WRatio)
                if match and match[1] >= 40:
                    best_col = match[0]

            # Fallback: Pick the first non-ID numeric column
            if not best_col and tbl_types:
                for c, ctype in tbl_types.items():
                    if c not in ("id", "machine_id", "reason_id", "user_id", "line_id") and not c.endswith("_id"):
                        if _is_numeric_type(ctype):
                            best_col = c
                            break

            if best_col:
                print(f"[ASTValidator] Type-Safe AST Mutation: Replaced invalid column '{col_node.name}' -> '{best_col}' on table '{real_tbl}' (is_inside_agg={is_inside_agg})")
                col_node.set("this", exp.to_identifier(best_col))

    # Injects LIMIT N safety guard
    inject_limit(tree, max_rows)

    try:
        final_sql = tree.sql(dialect=dst_dialect)
        return final_sql
    except Exception as e:
        print(f"[ASTValidator] Re-generation failed: {e}. Returning raw SQL.")
        return raw_sql

def extract_tables_from_sql(raw_sql: str, dialect: str = "sqlite") -> List[str]:
    """Extract table names referenced in SQL using AST — no regex."""
    try:
        tree = sqlglot.parse_one(raw_sql, read=dialect)
        return [t.name for t in tree.find_all(exp.Table) if t.name]
    except Exception:
        return []
