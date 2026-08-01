"""
pipeline/sql_generator.py — LangChain LCEL chain for SQL generation via local Ollama.

Structured prompt enforcing exact table schemas, explicit Foreign Key paths,
and preventing hallucinated table joins.
"""
from typing import Dict, Any
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
import re

_chains: Dict[str, Any] = {}


def _get_chain(model_name: str):
    if model_name not in _chains:
        llm = ChatOllama(
            model=model_name,
            temperature=0,          # deterministic SQL
            num_predict=512,        # cap output length
        )

        system = """You are an expert SQL generator for SQLite and PostgreSQL. Output ONLY valid SQL statements.

Strict Rules:
1. Output ONLY the raw SQL statement. No markdown fences (```sql), no explanations, no text before or after the SQL.
2. Use ONLY the exact tables and columns listed in the SCHEMA section below. Never invent column or table names.
3. Use ONLY the explicit FOREIGN KEYS listed below when writing JOINs:
   - operator_data_entry.machine_id -> machines.id
   - wastage_records.machine_id -> machines.id
   - oee_details_data.machine_id -> machines.id
   - ega_details_data.machine_id -> machines.id
4. For questions asking "which machine has highest/lowest [metric]":
   - JOIN `machines` (m) ON `m.id = [table].machine_id`
   - Select `m.machine_code` or `m.name` and `SUM([metric])`
   - GROUP BY `m.id`, `m.machine_code`
   - ORDER BY `SUM([metric])` DESC/ASC LIMIT 1
5. Never search text description columns for dates. Use true timestamp/date columns (`record_time`, `entry_time`, `record_date`).
6. Use dialect: {dialect}
"""

        human = """CONNECTED DATABASE SCHEMA:
{schema}

KPI FORMULAS:
{kpi_formulas}

EXPLICIT FOREIGN KEY RELATIONSHIPS:
{relationships}

USER QUESTION: {question}

SQL QUERY:"""

        prompt = ChatPromptTemplate.from_messages([
            ("system", system),
            ("human", human),
        ])

        _chains[model_name] = prompt | llm | StrOutputParser()
    return _chains[model_name]


def _clean_sql(raw: str) -> str:
    """Extract clean SQL statement starting from SELECT or WITH."""
    if not raw:
        return ""
    cleaned = re.sub(r"```(?:sql)?", "", raw, flags=re.IGNORECASE).strip()
    cleaned = re.sub(r"```", "", cleaned).strip()

    # Strip conversational preambles
    cleaned = re.sub(r"^(?:The|Here|This|Corrected|Fixed)\b[^\n]*\n+", "", cleaned, flags=re.IGNORECASE).strip()

    match = re.search(r"\b(SELECT|WITH)\b[\s\S]+", cleaned, re.IGNORECASE)
    if match:
        sql = match.group(0).strip()
        if ";" in sql:
            sql = sql.split(";")[0].strip() + ";"
        return sql
    return cleaned


def generate_sql(
    question: str,
    schema_context: str,
    kpi_formulas: str,
    relationships: str,
    dialect: str,
    model_name: str = "llama3.2:3b",
) -> str:
    """
    Calls Ollama via LangChain LCEL chain.
    Returns clean SQL string.
    """
    chain = _get_chain(model_name)

    try:
        raw = chain.invoke({
            "schema": schema_context,
            "kpi_formulas": kpi_formulas,
            "relationships": relationships,
            "question": question,
            "dialect": dialect,
        })
        cleaned_sql = _clean_sql(raw)
        print(f"[SQLGenerator] Raw LLM output:\n{raw}\n---> Cleaned SQL: {cleaned_sql}")
        return cleaned_sql
    except Exception as e:
        print(f"[SQLGenerator] LLM call failed: {e}")
        raise


def format_kpi_context(formulas: Dict[str, Any]) -> str:
    """Formats KPI formulas dict into a compact string for the LLM prompt."""
    if not formulas:
        return "None"
    lines = []
    for metric, data in list(formulas.items())[:15]:
        lines.append(f"  - {metric}: {data.get('formula','')} (table: {data.get('table','')})")
    return "\n".join(lines)


def format_relationships_context(relationships: list) -> str:
    """Formats relationship list into a compact JOIN hint string."""
    if not relationships:
        return "None"
    lines = []
    for r in relationships[:10]:
        lines.append(
            f"  - JOIN {r['from_table']} ON {r['from_table']}.{r['from_column']} = {r['to_table']}.{r['to_column']}"
        )
    return "\n".join(lines)
