"""
pipeline/triage.py — Dynamic query analysis, intent classification, complexity scoring, and dynamic typo correction.
"""
import re
from dataclasses import dataclass
from typing import Tuple, Optional, Dict, Any, List
from rapidfuzz import fuzz, process

@dataclass
class AgentBudget:
    max_steps: int
    max_sql_executions: int = 2
    timeout_seconds: int = 15
    max_rows: int = 500

@dataclass
class QueryAnalysis:
    resolved_query: str
    intent: str               # "kpi_scalar" | "kpi_dimensional" | "general"
    complexity: str           # "simple" | "medium" | "complex"
    agent_budget: AgentBudget
    triage_status: str        # "READY_TO_SQL" | "NEEDS_CLARIFICATION"
    clarification_question: str
    suggestions: List[str]

def correct_typos(query: str, vocab: set) -> str:
    """Fuzzy corrects user typos in query strings using rapidfuzz against the dynamic vocabulary."""
    words = query.split()
    corrected = []
    for w in words:
        w_clean = w.lower().strip(",.?!")
        if not w_clean or w_clean in vocab or len(w_clean) <= 3:
            corrected.append(w)
            continue
            
        # Try to find a close fuzzy match in dynamic vocabulary
        match_res = process.extractOne(w_clean, list(vocab), scorer=fuzz.WRatio)
        if match_res:
            matched_val, score = match_res[0], match_res[1]
            if score >= 85:
                # Use fuzzy correction
                corrected.append(matched_val)
                continue
        corrected.append(w)
    return " ".join(corrected)

def analyze_query(
    query: str,
    schema_info: Optional[Dict[str, Any]] = None,
    formulas: Optional[Dict[str, Any]] = None,
    session_id: str = "default",
    model_name: str = "llama3.2:3b"
) -> QueryAnalysis:
    """
    Analyzes the query: runs dialogue resolution, dynamic typo correction,
    classifies intent/complexity, and returns the query analysis.
    """
    # 1. Dialogue resolution (if history exists, resolve follow-up query)
    from pipeline.memory import resolve_query, has_history
    if has_history(session_id):
        resolved = resolve_query(query, session_id, model_name=model_name)
    else:
        resolved = query

    # 2. Build vocabulary dynamically from schema and formulas
    vocab = set([
        # common database metadata / SQL keywords
        "users", "orders", "products", "revenue", "sales", "count", "sum", "avg",
        "average", "total", "show", "list", "all", "top", "last", "per", "by",
        "employees", "devices", "roles", "customers", "plants", "stations", "highest", "lowest",
        "what", "who", "which", "how", "many", "when", "where", "group", "order", "limit"
    ])

    if schema_info:
        for t in schema_info.get("tables", []):
            tname = t["name"].lower()
            vocab.add(tname)
            vocab.update(tname.split("_"))
            for c in t.get("columns", []):
                cname = c["name"].lower()
                vocab.add(cname)
                vocab.update(cname.split("_"))

    if formulas:
        for metric, data in formulas.items():
            vocab.update(metric.lower().split())
            for alias in data.get("aliases", []):
                vocab.update(alias.lower().split())

    # 3. Dynamic typo correction
    corrected = correct_typos(resolved, vocab)

    # 4. Triage check: Verify query contains at least one whitelisted/schema term
    tokens = set(re.findall(r'\b\w+\b', corrected.lower()))
    if not (tokens & vocab):
        # Generate dynamic suggestions based on schema info
        suggestions = []
        if schema_info and schema_info.get("tables"):
            for t in schema_info["tables"][:3]:
                suggestions.append(f"Show total {t['name'].replace('_', ' ')}")
        if not suggestions:
            suggestions = ["Show all users", "Total orders"]

        return QueryAnalysis(
            resolved_query=corrected,
            intent="general",
            complexity="simple",
            agent_budget=AgentBudget(max_steps=3),
            triage_status="NEEDS_CLARIFICATION",
            clarification_question="Could you be more specific? What table, metric, or time range are you interested in?",
            suggestions=suggestions
        )

    # 5. Classify intent & complexity
    from pipeline.kpi_router import find_formula_match, has_dimensional_modifiers
    kpi_match = find_formula_match(corrected, formulas) if formulas else None
    is_dim = has_dimensional_modifiers(corrected)

    if kpi_match:
        if is_dim:
            intent = "kpi_dimensional"
            complexity = "medium"
            budget = AgentBudget(max_steps=5, timeout_seconds=90)
        else:
            intent = "kpi_scalar"
            complexity = "simple"
            budget = AgentBudget(max_steps=3, timeout_seconds=60)
    else:
        intent = "general"
        q_lower = corrected.lower()
        has_join = any(k in q_lower for k in ("join", "associated with", "related to", "details of"))
        has_group = any(k in q_lower for k in ("by", "per", "each", "group"))
        has_rank = any(k in q_lower for k in ("highest", "lowest", "top", "bottom", "max", "min", "most", "least"))

        if has_join or (has_group and has_rank):
            complexity = "complex"
            max_steps = 7
            timeout = 180
        elif has_group or has_rank:
            complexity = "medium"
            max_steps = 5
            timeout = 120
        else:
            complexity = "simple"
            max_steps = 3
            timeout = 60

        budget = AgentBudget(
            max_steps=max_steps,
            timeout_seconds=timeout
        )

    return QueryAnalysis(
        resolved_query=corrected,
        intent=intent,
        complexity=complexity,
        agent_budget=budget,
        triage_status="READY_TO_SQL",
        clarification_question="",
        suggestions=[]
    )

def triage(
    query: str,
    schema_info: Optional[Dict[str, Any]] = None,
    formulas: Optional[Dict[str, Any]] = None,
) -> Tuple[str, str, list]:
    """
    Backward compatible wrapper.
    """
    analysis = analyze_query(query, schema_info, formulas)
    return analysis.triage_status, analysis.clarification_question, analysis.suggestions
