"""
pipeline/triage.py — Unified LLM Gateway: query analysis, dialogue resolution,
intent classification, complexity scoring, clarification detection, and typo correction.

Single LLM JSON call handles: follow-up resolution + ambiguity detection + intent classification.
"""
import re
import json
from dataclasses import dataclass, asdict, field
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
    intent: str                 # "kpi_scalar" | "kpi_dimensional" | "general"
    complexity: str             # "simple" | "medium" | "complex"
    agent_budget: AgentBudget
    triage_status: str          # "READY_TO_SQL" | "NEEDS_CLARIFICATION"
    clarification_question: str = ""
    suggestions: List[str] = field(default_factory=list)
    semantic_target: str = "data"    # "data" (row queries) | "schema" (metadata/table inspection)
    semantic_goal: str = ""          # 1-sentence semantic understanding of user intent

    def to_dict(self) -> dict:
        d = asdict(self)
        d["agent_budget"] = asdict(self.agent_budget)
        return d

ENGLISH_STOPWORDS = {
    "the", "and", "for", "are", "but", "not", "you", "all", "any", "can", "had", 
    "her", "was", "one", "our", "out", "day", "get", "has", "him", "his", "how", 
    "man", "new", "now", "old", "see", "two", "way", "who", "boy", "did", "its", 
    "let", "put", "say", "she", "too", "use", "with", "from", "into", "that"
}

def correct_typos(query: str, vocab: set) -> str:
    """Fuzzy corrects user typos in query strings using rapidfuzz against dynamic vocabulary."""
    words = query.split()
    corrected = []
    for w in words:
        w_clean = w.lower().strip(",.?!")
        
        # Guard 1: Empty, numeric, <3 letters, or common stopwords -> Keep as is
        if not w_clean or len(w_clean) < 3 or w_clean.isdigit() or w_clean in ENGLISH_STOPWORDS:
            corrected.append(w)
            continue
            
        # Guard 2: Exact match in schema/vocab -> Keep as is
        if w_clean in vocab:
            corrected.append(w)
            continue

        # Guard 3: Threshold of 65% for 3-letter words (allows 1-letter typo like oeb -> oee), 85% for longer words
        min_score = 65 if len(w_clean) == 3 else 85
        match_res = process.extractOne(w_clean, list(vocab), scorer=fuzz.WRatio)
        if match_res:
            matched_val, score = match_res[0], match_res[1]
            if score >= min_score:
                corrected.append(matched_val)
                continue

        corrected.append(w)
    return " ".join(corrected)


def _build_vocab(schema_info: Optional[Dict[str, Any]], formulas: Optional[Dict[str, Any]]) -> set:
    """Builds dynamic vocabulary from schema and formulas."""
    vocab = set([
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

    return vocab


def _build_schema_summary(schema_info: Optional[Dict[str, Any]]) -> str:
    """Builds a compact schema summary for the LLM gateway prompt."""
    if not schema_info or not schema_info.get("tables"):
        return "No schema available."
    lines = []
    for t in schema_info["tables"][:10]:
        cols = ", ".join(c["name"] for c in t.get("columns", [])[:15])
        lines.append(f"- {t['name']}: [{cols}]")
    return "\n".join(lines)


def _run_unified_llm_gateway(
    query: str,
    history_text: str,
    schema_summary: str,
    model_name: str = "llama3.2:3b"
) -> dict:
    """
    Single LLM JSON call that handles:
    1. Follow-up dialogue resolution (if history exists)
    2. Semantic Target & Goal understanding (schema structure vs row data)
    3. Ambiguity / clarification detection
    
    Returns parsed JSON dict or fallback defaults on failure.
    """
    from langchain_ollama import ChatOllama
    from langchain_core.prompts import ChatPromptTemplate
    from langchain_core.output_parsers import StrOutputParser

    history_block = ""
    if history_text:
        history_block = f"\nCONVERSATION HISTORY:\n{history_text}\n"

    llm = ChatOllama(model=model_name, temperature=0, num_predict=256, format="json")
    prompt = ChatPromptTemplate.from_messages([
        ("system",
         "You are a semantic query understanding gateway for a database system. "
         "Analyze the user query, conversation history (if any), and database schema. Output a JSON object with these exact fields:\n"
         "- \"resolved_query\": If this is a follow-up question, rewrite it as a complete standalone query using context from history. "
         "If it is a new topic, output the query cleanly in natural language. Do NOT write SQL here.\n"
         "- \"semantic_target\": \"schema\" if the user is asking about the database structure/metadata (e.g. list tables, what columns exist, show schema overview). "
         "\"data\" if the user is asking to calculate, filter, count, or retrieve rows from the database.\n"
         "- \"semantic_goal\": A clear 1-sentence explanation of what the user is asking to find or accomplish.\n"
         "- \"is_sufficient_for_sql\": true if the question is clear and answerable. false if key details are missing or ambiguous.\n"
         "- \"clarification_question\": If is_sufficient_for_sql is false, write a short clarifying question. Otherwise empty string.\n"
         "- \"suggestions\": If is_sufficient_for_sql is false, provide 2-3 example completions. Otherwise empty list.\n\n"
         "RULES:\n"
         "- Do NOT add old date/filter constraints from history if the user is asking a new topic.\n"
         "- Keep resolved_query in natural English, never SQL.\n"
         "- Standard industrial terms (OEE, EGA, BPM, GSM, wastage, production) are valid domain terms, not ambiguous.\n"
         "- Output ONLY valid JSON."),
        ("human",
         "{history_block}"
         "DATABASE SCHEMA:\n{schema_summary}\n\n"
         "USER QUERY: {query}\n\n"
         "JSON OUTPUT:"),
    ])

    chain = prompt | llm | StrOutputParser()

    try:
        raw = chain.invoke({
            "history_block": history_block,
            "schema_summary": schema_summary,
            "query": query
        })
        data = json.loads(raw)
        return data
    except (json.JSONDecodeError, KeyError, Exception) as e:
        # JSON Parse & Fallback Guard: If LLM returns broken JSON, fall back gracefully
        print(f"[Gateway] JSON parse failed: {e}. Falling back to default data query.")
        return {
            "resolved_query": query,
            "semantic_target": "data",
            "semantic_goal": "User query processing",
            "is_sufficient_for_sql": True,
            "clarification_question": "",
            "suggestions": []
        }


def analyze_query(
    query: str,
    schema_info: Optional[Dict[str, Any]] = None,
    formulas: Optional[Dict[str, Any]] = None,
    session_id: str = "default",
    model_name: str = "llama3.2:3b"
) -> QueryAnalysis:
    """
    Unified query analysis: runs typo correction, then a single LLM JSON gateway
    that handles dialogue resolution + ambiguity detection + intent classification.
    """
    # 1. Build vocabulary dynamically from schema and formulas
    vocab = _build_vocab(schema_info, formulas)

    # 2. Dynamic typo correction (deterministic, 0ms)
    corrected = correct_typos(query, vocab)

    # 3. Fast deterministic pre-filter: 0 schema word overlap → clarify immediately (no LLM needed)
    tokens = set(re.findall(r'\b\w+\b', corrected.lower()))
    if not (tokens & vocab):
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

    # 4. Unified LLM Gateway: single call for dialogue resolution + ambiguity detection
    from pipeline.step03_memory import has_history, get_history_text
    history_text = get_history_text(session_id) if has_history(session_id) else ""
    schema_summary = _build_schema_summary(schema_info)

    gateway_result = _run_unified_llm_gateway(
        query=corrected,
        history_text=history_text,
        schema_summary=schema_summary,
        model_name=model_name
    )

    resolved = gateway_result.get("resolved_query", corrected).strip().strip('"').strip("'")
    if not resolved:
        resolved = corrected

    is_sufficient = gateway_result.get("is_sufficient_for_sql", True)
    clarification = gateway_result.get("clarification_question", "")
    suggestions = gateway_result.get("suggestions", [])

    if not is_sufficient and clarification:
        return QueryAnalysis(
            resolved_query=resolved,
            intent="general",
            complexity="simple",
            agent_budget=AgentBudget(max_steps=3),
            triage_status="NEEDS_CLARIFICATION",
            clarification_question=clarification,
            suggestions=suggestions if isinstance(suggestions, list) else []
        )

    # 5. Classify intent & complexity (deterministic, 0ms)
    from pipeline.step04_kpi_router import find_formula_match
    kpi_match = find_formula_match(resolved, formulas) if formulas else None
    is_dim = bool(gateway_result.get("is_dimensional", False)) or any(k in resolved.lower() for k in ("by", "per", "each", "group", "where"))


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
        q_lower = resolved.lower()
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
        resolved_query=resolved,
        intent=intent,
        complexity=complexity,
        agent_budget=budget,
        triage_status="READY_TO_SQL",
        clarification_question="",
        suggestions=[],
        semantic_target=gateway_result.get("semantic_target", "data"),
        semantic_goal=gateway_result.get("semantic_goal", "")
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
