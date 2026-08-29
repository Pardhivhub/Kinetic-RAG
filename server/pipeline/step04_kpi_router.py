"""
pipeline/kpi_router.py — Dynamic Approved KPI Router.

- Strictly matches ONLY user-approved formulas (status == "approved").
- Bypasses blind SQL execution: always passes the approved formula constraint 
  to the LLM agent to verify applicability and generate accurate SQL in context.
"""
from dataclasses import dataclass
from typing import Optional, Dict, Any, Tuple
from rapidfuzz import fuzz, process


@dataclass
class RouteResult:
    path: str              # "formula_hint" | "general"
    formula_data: Optional[Dict[str, Any]] = None
    template_sql: Optional[str] = None


def find_formula_match(
    query: str,
    formulas: Dict[str, Any],
    threshold: float = 65.0,
) -> Optional[Tuple[str, Dict[str, Any]]]:
    """
    Returns (metric_name, formula_data) if an APPROVED KPI formula matches the query.
    Filters out pending/unapproved discovery candidates to prevent hallucinations.
    """
    if not formulas:
        return None
        
    query_lower = query.lower()
    candidates = []
    
    for metric, data in formulas.items():
        # Strict Approval Guard: Ignore pending_review or rejected candidates
        status = data.get("status", "approved")
        if status not in ("approved", None):
            continue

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


def route_query(
    query_text: str,
    formulas: Dict[str, Any],
    dialect: str = "sqlite",
    is_dimensional: bool = False
) -> RouteResult:
    """
    Routes query to formula_hint or general query path.
    Bypasses blind template execution: passes approved formula to the LLM agent to verify & apply in full context.
    """
    kpi_match = find_formula_match(query_text, formulas)
    if not kpi_match:
        return RouteResult(path="general")
        
    metric_name, formula_data = kpi_match
    
    # Always send approved formula definition to LLM agent for context-aware verification & SQL generation
    return RouteResult(
        path="formula_hint",
        formula_data=formula_data
    )
