"""
pipeline/self_corrector.py — Autonomous self-correcting SQL loop.

Replaces LangChain SQL Agent's ReAct loop with a targeted 3-attempt
correction cycle that works reliably on 3B models.
"""
from typing import Dict, Any, List, Tuple, Optional
from sqlalchemy import text
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from pipeline.ast_validator import validate_and_fix_sql
import re

MAX_ATTEMPTS = 3

_fix_chain = None


def _get_fix_chain(model_name: str):
    global _fix_chain
    if _fix_chain is None:
        llm = ChatOllama(model=model_name, temperature=0, num_predict=512)
        prompt = ChatPromptTemplate.from_messages([
            ("system",
             "You are an expert SQL debugger. Fix the SQL query based on the error. "
             "Output ONLY the raw corrected SQL statement. No preamble, no explanation, no markdown."),
            ("human",
             "SCHEMA:\n{schema}\n\n"
             "ORIGINAL QUESTION: {question}\n\n"
             "BROKEN SQL:\n{broken_sql}\n\n"
             "ERROR MESSAGE:\n{error}\n\n"
             "FIXED SQL:"),
        ])
        _fix_chain = prompt | llm | StrOutputParser()
    return _fix_chain


def _clean_sql(raw: str) -> str:
    if not raw:
        return ""
    cleaned = re.sub(r"```(?:sql)?", "", raw, flags=re.IGNORECASE).strip()
    cleaned = re.sub(r"```", "", cleaned).strip()

    # Strip LLM conversational preambles
    cleaned = re.sub(r"^(?:The|Here|This|Corrected|Fixed)\b[^\n]*\n+", "", cleaned, flags=re.IGNORECASE).strip()

    match = re.search(r"\b(SELECT|WITH)\b[\s\S]+", cleaned, re.IGNORECASE)
    if match:
        sql = match.group(0).strip()
        if ";" in sql:
            sql = sql.split(";")[0].strip() + ";"
        return sql
    return cleaned


def _execute(sql: str, engine) -> Tuple[bool, List[Dict[str, Any]], str]:
    """Try executing SQL. Returns (success, rows, error_message)."""
    try:
        with engine.connect() as conn:
            res = conn.execute(text(sql))
            keys = list(res.keys())
            rows = [dict(zip(keys, row)) for row in res.fetchall()]
        return True, rows, ""
    except Exception as e:
        return False, [], str(e)


def run_with_self_correction(
    initial_sql: str,
    question: str,
    schema_info: Dict[str, Any],
    engine,
    dialect: str,
    model_name: str = "llama3.2:3b",
) -> Tuple[str, List[Dict[str, Any]], List[str]]:
    """
    Autonomously runs SQL with up to MAX_ATTEMPTS self-corrections.

    Returns:
        final_sql     — the SQL that succeeded (or last attempt)
        results       — list of result rows (empty if all failed)
        attempt_log   — list of strings describing each attempt (for SSE pipeline events)
    """
    schema_compact = "\n".join(
        f"Table: {t['name']} | Columns: {', '.join(c['name'] for c in t.get('columns', []))}"
        for t in schema_info.get("tables", [])[:10]
    )

    current_sql = initial_sql
    attempt_log = []
    fix_chain = _get_fix_chain(model_name)

    for attempt in range(1, MAX_ATTEMPTS + 1):
        # Validate via AST before execution
        validated = validate_and_fix_sql(current_sql, schema_info, dialect, dialect)

        success, rows, error = _execute(validated, engine)

        if success:
            attempt_log.append(f"✓ Attempt {attempt}: SQL executed successfully ({len(rows)} rows)")
            return validated, rows, attempt_log

        attempt_log.append(f"✗ Attempt {attempt}: {error[:120]}")

        if attempt == MAX_ATTEMPTS:
            break  # No more retries

        # Ask LLM to fix the SQL
        attempt_log.append(f"↺ Auto-correcting SQL (attempt {attempt + 1})...")
        try:
            raw_fixed = fix_chain.invoke({
                "schema": schema_compact,
                "question": question,
                "broken_sql": validated,
                "error": error,
            })
            current_sql = _clean_sql(raw_fixed)
        except Exception as e:
            attempt_log.append(f"  LLM fix failed: {e}")
            break

    # All attempts failed — return empty
    return current_sql, [], attempt_log
