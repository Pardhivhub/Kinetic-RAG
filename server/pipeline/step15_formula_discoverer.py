"""
pipeline/step15_formula_discoverer.py — Automated Agentic Schema & Formula Discovery Agent.

Analyzes active database schema_info, detects numeric/ratio columns and table structures,
and uses LLM reasoning + sqlglot AST verification to propose valid business KPI formulas.
"""
import json
import sqlglot
from typing import Dict, Any, List, Optional
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser


def _extract_numeric_schema_summary(schema_info: Dict[str, Any]) -> str:
    """Extracts tables, primary keys, and numeric/date columns for formula reasoning."""
    if not schema_info or not schema_info.get("tables"):
        return "No schema available."
    
    lines = []
    for t in schema_info.get("tables", []):
        tname = t["name"]
        num_cols = []
        text_cols = []
        for c in t.get("columns", []):
            cname = c["name"]
            ctype = c.get("type", "").upper()
            if any(num_t in ctype for num_t in ("INT", "REAL", "FLOAT", "NUMERIC", "DOUBLE", "DECIMAL")):
                num_cols.append(f"{cname} ({ctype})")
            else:
                text_cols.append(cname)
        
        lines.append(f"Table '{tname}':")
        lines.append(f"  - Numeric/Metric Columns: {', '.join(num_cols) if num_cols else 'None'}")
        lines.append(f"  - Categorical/Entity Columns: {', '.join(text_cols[:10]) if text_cols else 'None'}")
    
    return "\n".join(lines)


def _validate_formula_ast(formula_sql: str, table: str, dialect: str = "sqlite") -> bool:
    """Validates generated formula SQL expression using sqlglot AST parsing."""
    try:
        query_to_test = f"SELECT {formula_sql} AS metric_val FROM {table}"
        ast = sqlglot.parse_one(query_to_test, read=dialect)
        return ast is not None
    except Exception as e:
        print(f"[FormulaDiscoverer] AST validation failed for '{formula_sql}' on '{table}': {e}")
        return False


def discover_candidate_formulas(
    schema_info: Dict[str, Any],
    model_name: str = "llama3.2:3b",
    dialect: str = "sqlite"
) -> Dict[str, Any]:
    """
    Analyzes schema_info, discovers candidate business KPI formulas,
    and returns AST-verified formula dictionary.
    """
    if not schema_info or not schema_info.get("tables"):
        return {}

    schema_summary = _extract_numeric_schema_summary(schema_info)

    llm = ChatOllama(model=model_name, temperature=0.1, num_predict=500, format="json")
    prompt = ChatPromptTemplate.from_messages([
        ("system",
         "You are an expert Data Engineer & KPI Analyst. "
         "Given a database schema summary with numeric columns and entity names, analyze the schema and propose 3 to 6 meaningful business KPI metrics/formulas.\n\n"
         "OUTPUT FORMAT (JSON ONLY):\n"
         "{{\n"
         "  \"formulas\": {{\n"
         "    \"Metric Name\": {{\n"
         "      \"formula\": \"VALID_SQL_AGGREGATE_EXPRESSION\",\n"
         "      \"table\": \"target_table_name\",\n"
         "      \"description\": \"Brief explanation of what this metric calculates\",\n"
         "      \"aliases\": [\"alias1\", \"alias2\"]\n"
         "    }}\n"
         "  }}\n"
         "}}\n\n"
         "RULES:\n"
         "1. 'formula' MUST be a valid SQL expression using standard SQL functions (AVG, SUM, COUNT, MAX, MIN, CASE WHEN).\n"
         "2. 'table' MUST be an exact table name from the provided schema.\n"
         "3. All column names in 'formula' MUST exist on that table.\n"
         "4. Examples of good formulas:\n"
         "   - \"AVG(actual_qty / target_qty)\" on production_records\n"
         "   - \"SUM(unit_price * quantity)\" on order_items\n"
         "   - \"SUM(scrap_count) / SUM(total_count)\" on wastage_logs\n"
         "5. Output ONLY valid JSON."),
        ("human",
         "DATABASE SCHEMA SUMMARY:\n{schema_summary}\n\n"
         "PROPOSED FORMULAS (JSON):"),
    ])


    chain = prompt | llm | StrOutputParser()

    try:
        raw_output = chain.invoke({"schema_summary": schema_summary})
        parsed_json = json.loads(raw_output)
        raw_formulas = parsed_json.get("formulas", {})

        verified_formulas = {}
        for metric_name, data in raw_formulas.items():
            formula_expr = data.get("formula", "")
            table_name = data.get("table", "")
            aliases = data.get("aliases", [])

            if not formula_expr or not table_name:
                continue

            # AST Verification Guard: Test formula expression with sqlglot
            if _validate_formula_ast(formula_expr, table_name, dialect=dialect):
                verified_formulas[metric_name] = {
                    "formula": formula_expr,
                    "table": table_name,
                    "status": "pending_review",
                    "description": data.get("description", ""),
                    "aliases": list(set([metric_name.lower()] + [a.lower() for a in aliases]))
                }
                print(f"[FormulaDiscoverer] Discovered candidate formula (pending review) '{metric_name}': {formula_expr} on {table_name}")

            else:
                print(f"[FormulaDiscoverer] Rejected invalid formula candidate '{metric_name}'")

        return verified_formulas

    except Exception as e:
        print(f"[FormulaDiscoverer] Discovery failed: {e}")
        return {}
