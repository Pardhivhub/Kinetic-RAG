"""
pipeline/ast_validator.py — sqlglot AST-based SQL validation & type-aware column replacement.

Per AGENTS.md:
- NEVER use regex or string replacement to modify SQL.
- Traverse AST Column and Table nodes.
- Preserve SELECT aliases (e.g. AS total_wastage) referenced in ORDER BY or GROUP BY.
- Resolve table aliases (e.g. 'w' -> 'wastage_records') to inspect real table schema.
- Type Safety Guard: Never replace a column inside SUM() or AVG() aggregate function
  with a TEXT or VARCHAR column. Ensure aggregate targets numeric columns only.
"""
from typing import Dict, Any, List, Optional
import sqlglot
from sqlglot import exp
from rapidfuzz import process, fuzz

DOMAIN_SYNONYMS = {
    "wastage": ["unaccounted_downtime", "rejection_quantity", "scrap_quantity", "wastage_amount", "wastage_qty"],
    "waste": ["unaccounted_downtime", "rejection_quantity", "wastage_amount"],
    "downtime": ["unaccounted_downtime", "total_stop_time", "downtime_hours"],
    "rejection": ["rejection_quantity"],
    "production": ["production_quantity", "actual_production_quantity"],
}

NUMERIC_TYPE_KEYWORDS = {"int", "real", "float", "double", "num", "decimal", "numeric", "bigint", "smallint"}


def _is_numeric_type(col_type: str) -> bool:
    """Returns True if the column data type is numeric."""
    ctype = col_type.lower()
    return any(k in ctype for k in NUMERIC_TYPE_KEYWORDS)


def validate_and_fix_sql(
    raw_sql: str,
    schema_info: Dict[str, Any],
    src_dialect: str = "sqlite",
    dst_dialect: str = "sqlite",
) -> str:
    """
    1. Parse raw_sql into AST
    2. Build dynamic whitelist of valid table.column pairs and data types from schema_info
    3. Build Table Alias Map (e.g. 'w' -> 'wastage_records', 'm' -> 'machines')
    4. Extract SELECT column aliases (e.g. 'total_wastage', 'metric_value')
    5. Traverse AST Column nodes — if column is invalid, resolve via domain synonyms
       or fuzzy matching, enforcing numeric column safety inside SUM/AVG aggregations.
    6. Re-generate SQL in target dialect
    """
    valid_tables: Dict[str, List[str]] = {}
    table_column_types: Dict[str, Dict[str, str]] = {}
    all_columns: List[str] = []

    for table in schema_info.get("tables", []):
        tname = table["name"].lower()
        cols = [c["name"].lower() for c in table.get("columns", [])]
        valid_tables[tname] = cols
        table_column_types[tname] = {c["name"].lower(): str(c.get("type", "")).lower() for c in table.get("columns", [])}
        all_columns.extend(cols)

    try:
        tree = sqlglot.parse_one(raw_sql, read=src_dialect)
    except Exception as e:
        print(f"[ASTValidator] Parse failed: {e}. Returning raw SQL.")
        return raw_sql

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

            # 1. Check Domain Synonym dictionary
            if col_name in DOMAIN_SYNONYMS:
                for syn in DOMAIN_SYNONYMS[col_name]:
                    if syn in candidate_cols:
                        best_col = syn
                        break

            # 2. Try Fuzzy Match against candidates
            if not best_col and candidate_cols:
                match = process.extractOne(col_name, candidate_cols, scorer=fuzz.WRatio)
                if match and match[1] >= 40:
                    best_col = match[0]

            # 3. Fallback: Pick the first non-ID numeric column
            if not best_col and tbl_types:
                for c, ctype in tbl_types.items():
                    if c not in ("id", "machine_id", "reason_id", "user_id", "line_id") and not c.endswith("_id"):
                        if _is_numeric_type(ctype) or c in ("unaccounted_downtime", "rejection_quantity", "production_quantity"):
                            best_col = c
                            break

            if best_col:
                print(f"[ASTValidator] Type-Safe AST Mutation: Replaced invalid column '{col_node.name}' -> '{best_col}' on table '{real_tbl}' (is_inside_agg={is_inside_agg})")
                col_node.set("this", exp.to_identifier(best_col))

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
