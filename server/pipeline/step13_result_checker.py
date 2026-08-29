"""
server/pipeline/result_checker.py — LLM-based query result quality validation and natural language answer generation.
"""
import json
from typing import Dict, Any, List, Optional
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

_checker_chain = None
_interpreter_chain = None

def _get_checker_chain(model_name: str):
    global _checker_chain
    if _checker_chain is None:
        llm = ChatOllama(model=model_name, temperature=0, num_predict=256, format="json")
        system = """You are a database QA analyst. Evaluate whether the query results are plausible or if the SQL has a bug.
Output a JSON object ONLY with fields:
{{
  "verdict": "good" | "bad" | "plausible_empty",
  "reason": "explanation of your reasoning"
}}

Rules:
- Aggregations like SUM(), COUNT(), AVG(), MAX(), MIN() naturally return a SINGLE ROW with the calculated metric. This is completely expected and is "good".
- If the query returned one or more valid data rows matching the question, the verdict MUST be "good".
- An empty result list (0 rows) is "plausible_empty" if the query asks for something specific, rare, or filtered by selective constraints.
- An empty result (0 rows) is "bad" only if the query is general without filters and expected rows.
- If the result contains NULL where data should exist, it is "bad".
"""
        human = """USER QUESTION: {query}
SQL EXECUTED: {sql}
RESULT ROWS: {results}
SCHEMA INFO SUMMARY: {schema_summary}

JSON RESPONSE:"""
        prompt = ChatPromptTemplate.from_messages([
            ("system", system),
            ("human", human)
        ])
        _checker_chain = prompt | llm | StrOutputParser()
    return _checker_chain

def _get_interpreter_chain(model_name: str):
    global _interpreter_chain
    if _interpreter_chain is None:
        llm = ChatOllama(model=model_name, temperature=0, num_predict=256)
        system = "You are a helpful data analyst. Convert the raw database query results into a concise, natural language answer to the user's question. Do not explain the SQL, just answer the question directly. Be professional."
        human = """USER QUESTION: {query}
SQL EXECUTED: {sql}
RAW RESULT ROWS: {results}

NATURAL LANGUAGE ANSWER:"""
        prompt = ChatPromptTemplate.from_messages([
            ("system", system),
            ("human", human)
        ])
        _interpreter_chain = prompt | llm | StrOutputParser()
    return _interpreter_chain

def check_result_quality(
    query: str,
    sql: str,
    results: list,
    schema_info: dict,
    model_name: str = "llama3.2:3b"
) -> dict:
    """Evaluates result plausibility using LLM analysis."""
    if not sql:
        return {"verdict": "bad", "reason": "No SQL query generated."}
        
    schema_summary = ""
    if schema_info:
        schema_summary = "\n".join(
            f"Table: {t['name']} | Columns: {', '.join(c['name'] for c in t.get('columns', []))}"
            for t in schema_info.get("tables", [])[:8]
        )
        
    chain = _get_checker_chain(model_name)
    try:
        raw_res = chain.invoke({
            "query": query,
            "sql": sql,
            "results": json.dumps(results[:10]),
            "schema_summary": schema_summary
        })
        cleaned = raw_res.strip().strip("`").strip()
        if cleaned.startswith("json"):
            cleaned = cleaned[4:].strip()
        data = json.loads(cleaned)
        return {
            "verdict": data.get("verdict", "good"),
            "reason": data.get("reason", "Plausibility check completed.")
        }
    except Exception as e:
        print(f"[ResultChecker] LLM plausibility check failed: {e}. Defaulting to fallback rules.")
        if results:
            return {"verdict": "good", "reason": "Defaulted due to check error."}
        else:
            if "where" in sql.lower():
                return {"verdict": "plausible_empty", "reason": "Empty results with WHERE filter."}
            return {"verdict": "bad", "reason": "Empty query results without selective filters."}

def interpret_result(
    query: str,
    sql: str,
    results: list,
    model_name: str = "llama3.2:3b"
) -> str:
    """Generates natural language summary answering user question from SQL output."""
    if not results:
        return "No matching records found in the database."
        
    chain = _get_interpreter_chain(model_name)
    try:
        raw_res = chain.invoke({
            "query": query,
            "sql": sql,
            "results": json.dumps(results[:10])
        })
        return raw_res.strip()
    except Exception as e:
        print(f"[ResultInterpreter] LLM interpreter failed: {e}")
        return f"Retrieved {len(results)} record(s)."
