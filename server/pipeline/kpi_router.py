"""
pipeline/kpi_router.py — Template-First KPI routing (per AGENTS.md rule).

Matches user query against KPI formulas using rapidfuzz token_sort_ratio.
- For simple scalar questions (e.g. "What is the total revenue?"): returns deterministic SQL template.
- For dimensional/filtering questions (e.g. "which machine has highest wastage in June 2026?"):
  provides the template formula to the LLM so it adds GROUP BY, WHERE date, and ORDER BY clauses without inventing raw math.
"""
import re
from typing import Optional, Dict, Any, Tuple
from rapidfuzz import fuzz, process

DIMENSIONAL_MODIFIERS = {
    "which", "by", "per", "each", "highest", "lowest", "top", "bottom",
    "june", "july", "august", "september", "october", "november", "december",
    "january", "february", "march", "april", "may",
    "2024", "2025", "2026", "month", "year", "date", "today", "yesterday", "where"
}

def has_dimensional_modifiers(query: str) -> bool:
    """Returns True if user query asks for grouping, ranking, or time filtering."""
    q_lower = query.lower()
    tokens = set(re.findall(r'\b\w+\b', q_lower))
    return bool(tokens & DIMENSIONAL_MODIFIERS)

def find_formula_match(
    query: str,
    formulas: Dict[str, Any],
    threshold: float = 65.0,
) -> Optional[Tuple[str, Dict[str, Any]]]:
    """
    Returns (metric_name, formula_data) if any KPI formula matches the query.
    Uses token_sort_ratio to prevent partial word over-matching.
    """
    query_lower = query.lower()

    candidates = []
    for metric, data in formulas.items():
        candidates.append((metric.lower(), metric, data))
        for alias in data.get("aliases", []):
            candidates.append((alias.lower(), metric, data))

    if not candidates:
        return None

    candidate_strings = [c[0] for c in candidates]
    result = process.extractOne(
        query_lower,
        candidate_strings,
        scorer=fuzz.token_sort_ratio,
    )

    if result is None or result[1] < threshold:
        return None

    matched_idx = candidate_strings.index(result[0])
    _, metric_key, formula_data = candidates[matched_idx]
    return metric_key, formula_data


def build_template_sql(formula_data: Dict[str, Any], dialect: str = "sqlite") -> Optional[str]:
    """
    Constructs deterministic SQL from a matched KPI formula template using sqlglot AST.
    """
    import sqlglot
    from sqlglot import exp

    formula: str = formula_data.get("formula", "")
    table: str = formula_data.get("table", "")

    if not formula or not table:
        return None

    try:
        select_expr_ast = sqlglot.parse_one(f"SELECT {formula} AS metric_value FROM {table}", read="sqlite")
        sql_out = select_expr_ast.sql(dialect=dialect)
        return sql_out
    except Exception as e:
        print(f"[KPIRouter] AST build failed: {e}")
        return None
