"""
pipeline/ast_validator.py — sqlglot AST-based SQL validation, security blocks, and type-aware column replacement.
"""
from typing import Dict, Any, List, Optional
import sqlglot
from sqlglot import exp
from sqlglot.errors import SqlglotError
from sqlglot.optimizer.qualify import qualify
from sqlglot.optimizer.scope import traverse_scope
from rapidfuzz import process, fuzz

class SecurityViolation(Exception):
    pass

class SQLValidationError(ValueError):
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

def _column_pair(left: tuple[str, str], right: tuple[str, str]) -> tuple[tuple[str, str], tuple[str, str]]:
    return (left, right) if left <= right else (right, left)


def _declared_join_keys(schema_info: Dict[str, Any]) -> dict:
    """Index complete foreign keys by their two physical tables."""
    keys_by_table = {}
    for table in schema_info.get("tables", []):
        table_name = table["name"].casefold()
        for constraint in table.get("foreign_key_constraints", []):
            parent_name = constraint["referred_table"].casefold()
            key = frozenset(
                _column_pair((table_name, column.casefold()), (parent_name, parent_column.casefold()))
                for column, parent_column in zip(constraint["columns"], constraint["referred_columns"])
            )
            if key:
                keys_by_table.setdefault(frozenset((table_name, parent_name)), set()).add(key)

    # Older schema snapshots contain only individual relationships, so they
    # can verify a matching pair but cannot prove a composite key is complete.
    reflected_pairs = set(keys_by_table)
    for relation in schema_info.get("relationships", []):
        left = (relation["from_table"].casefold(), relation["from_column"].casefold())
        right = (relation["to_table"].casefold(), relation["to_column"].casefold())
        table_pair = frozenset((left[0], right[0]))
        if table_pair not in reflected_pairs:
            keys_by_table.setdefault(table_pair, set()).add(frozenset((_column_pair(left, right),)))
    return keys_by_table


def _validate_declared_joins(tree: exp.Expression, schema_info: Dict[str, Any]) -> None:
    """Check direct equality joins between base tables with declared keys."""
    keys_by_table = _declared_join_keys(schema_info)
    if not keys_by_table:
        return

    for scope in traverse_scope(tree):
        tables = {
            alias: source.name.casefold()
            for alias, (_, source) in scope.selected_sources.items()
            if isinstance(source, exp.Table)
        }
        for join in scope.expression.args.get("joins") or []:
            joined_alias = join.this.alias_or_name
            condition = join.args.get("on")
            if joined_alias not in tables or condition is None:
                continue

            comparisons = {}
            condition = condition.unnest()
            terms = condition.flatten() if isinstance(condition, exp.And) else [condition]
            for term in terms:
                term = term.unnest()
                if not isinstance(term, exp.EQ):
                    continue
                left, right = term.this, term.expression
                if not isinstance(left, exp.Column) or not isinstance(right, exp.Column):
                    continue
                if left.table == joined_alias and right.table in tables and right.table != joined_alias:
                    other_alias = right.table
                elif right.table == joined_alias and left.table in tables and left.table != joined_alias:
                    other_alias = left.table
                else:
                    continue
                pair = _column_pair(
                    (tables[left.table], left.name.casefold()), (tables[right.table], right.name.casefold())
                )
                comparisons.setdefault(other_alias, set()).add(pair)

            for other_alias, observed in comparisons.items():
                table_pair = frozenset((tables[joined_alias], tables[other_alias]))
                expected = keys_by_table.get(table_pair)
                if not expected or any(key <= observed for key in expected):
                    continue
                alternatives = [
                    " AND ".join(f"{left[0]}.{left[1]} = {right[0]}.{right[1]}" for left, right in sorted(key))
                    for key in expected
                ]
                expected_sql = " OR ".join(sorted(alternatives))
                raise SQLValidationError(
                    f"Join between {tables[joined_alias]} and {tables[other_alias]} "
                    f"does not match a complete declared foreign key. Expected {expected_sql}."
                )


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

    if _declared_join_keys(schema_info):
        schema = {
            table["name"]: {column["name"]: column.get("type") or "UNKNOWN" for column in table.get("columns", [])}
            for table in schema_info.get("tables", [])
        }
        try:
            qualified = qualify(
                tree.copy(), dialect=src_dialect, schema=schema,
                allow_partial_qualification=True, validate_qualify_columns=False,
            )
        except SqlglotError:
            qualified = None
        if qualified is not None:
            _validate_declared_joins(qualified, schema_info)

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
                    if c != "id" and not c.endswith("_id"):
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
