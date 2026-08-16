"""
pipeline/kpi_router.py — Three-Branch Schema-Agnostic KPI Router.
Routes queries to:
- template: scalar KPI match (executes direct template query)
- formula_hint: dimensional KPI match (feeds formula constraints to agentic loop)
- general: non-KPI match (goes through hybrid retrieval + query planner)
"""
import re
from dataclasses import dataclass
from typing import Optional, Dict, Any, Tuple
from rapidfuzz import fuzz, process

DIMENSIONAL_MODIFIERS = {
    "which", "by", "per", "each", "highest", "lowest", "top", "bottom",
    "june", "july", "august", "september", "october", "november", "december",
    "january", "february", "march", "april", "may",
    "2024", "2025", "2026", "month", "year", "date", "today", "yesterday", "where"
}

@dataclass
class RouteResult:
    path: str              # "template" | "formula_hint" | "general"
    formula_data: Optional[Dict[str, Any]] = None
    template_sql: Optional[str] = None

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
    if not formulas:
        return None
        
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

def route_query(query_text: str, formulas: Dict[str, Any], dialect: str = "sqlite") -> RouteResult:
    """
    Routes query into scalar template path, formula constraint path, or general query path.
    """
    kpi_match = find_formula_match(query_text, formulas)
    if not kpi_match:
        return RouteResult(path="general")
        
    metric_name, formula_data = kpi_match
    is_dim = has_dimensional_modifiers(query_text)
    
    if not is_dim:
        template_sql = build_template_sql(formula_data, dialect=dialect)
        if template_sql:
            return RouteResult(
                path="template",
                formula_data=formula_data,
                template_sql=template_sql
            )
            
    # Has dimensional modifiers, or failed to build template SQL -> return hint
    return RouteResult(
        path="formula_hint",
        formula_data=formula_data
    )
