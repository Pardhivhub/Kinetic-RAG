"""
server/pipeline/query_planner.py — LLM-driven query plan architect generating the QueryPlan intermediate representation.
"""
import json
from dataclasses import dataclass, asdict
from typing import List, Dict, Tuple, Optional, Any
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser
from pipeline.step02_triage import AgentBudget
from pipeline.step06_schema_agent import SchemaReason

@dataclass
class QueryPlan:
    resolved_query: str
    tables: List[str]
    joins: List[str]
    aggregations: List[str]
    filters: List[str]
    ordering: str
    limit: Optional[int]
    formula_hint: str
    dialect_notes: str
    agent_budget: AgentBudget

    def to_dict(self) -> dict:
        d = asdict(self)
        d["agent_budget"] = asdict(self.agent_budget)
        return d

_planner_chain = None

def _get_planner_chain(model_name: str):
    global _planner_chain
    if _planner_chain is None:
        llm = ChatOllama(model=model_name, temperature=0, num_predict=512, format="json")
        system = """You are a database query architect. Create a structured query plan based on the user's resolved query and the retrieved schema.
Output a JSON object ONLY with fields:
{{
  "tables": ["list of tables needed"],
  "joins": ["join conditions, e.g. orders.user_id = users.id"],
  "aggregations": ["aggregations, e.g. SUM(orders.total_amount)"],
  "filters": ["filters/where clauses, e.g. users.active = 1", "orders.order_date >= previous_month"],
  "ordering": "ASC" | "DESC" | "None",
  "limit": integer or null,
  "dialect_notes": "any dialect-specific notes, e.g., 'use strftime for SQLite date truncation'"
}}
"""
        human = """RESOLVED USER QUERY: {query}
KPI FORMULA HINT: {formula_hint}
SCHEMA REASON (TABLES & COLUMNS): {schema_reason}
TARGET SQL DIALECT: {dialect}

JSON RESPONSE:"""
        prompt = ChatPromptTemplate.from_messages([
            ("system", system),
            ("human", human)
        ])
        _planner_chain = prompt | llm | StrOutputParser()
    return _planner_chain

def plan_query(
    resolved_query: str,
    schema_reason: SchemaReason,
    route_result: Any, # RouteResult
    dialect: str,
    budget: AgentBudget,
    model_name: str = "llama3.2:3b"
) -> QueryPlan:
    """
    Constructs a QueryPlan containing tables, joins, aggregations,
    filters, and ordering based on schema reasoner output and query context.
    """
    formula_hint = "None"
    if route_result and hasattr(route_result, "path") and route_result.path == "formula_hint" and route_result.formula_data:
        formula_hint = f"Metric: {route_result.formula_data.get('formula')}, Table: {route_result.formula_data.get('table')}"

    # Format schema reason context
    schema_ctx_dict = {
        "tables": schema_reason.tables,
        "columns": schema_reason.columns,
        "inferred_join_paths": schema_reason.join_paths
    }
    
    chain = _get_planner_chain(model_name)
    try:
        raw_res = chain.invoke({
            "query": resolved_query,
            "formula_hint": formula_hint,
            "schema_reason": json.dumps(schema_ctx_dict),
            "dialect": dialect
        })
        
        cleaned = raw_res.strip().strip("`").strip()
        if cleaned.startswith("json"):
            cleaned = cleaned[4:].strip()
        data = json.loads(cleaned)
        
        # Merge graph-inferred join paths if LLM missed them
        joins = data.get("joins", [])
        if not joins and schema_reason.join_paths:
            for path in schema_reason.join_paths:
                joins.append(f"{path['from_table']}.{path['from_column']} = {path['to_table']}.{path['to_column']}")
                
        return QueryPlan(
            resolved_query=resolved_query,
            tables=data.get("tables", schema_reason.tables),
            joins=joins,
            aggregations=data.get("aggregations", []),
            filters=data.get("filters", []),
            ordering=data.get("ordering", "None"),
            limit=data.get("limit"),
            formula_hint=formula_hint if formula_hint != "None" else "",
            dialect_notes=data.get("dialect_notes", ""),
            agent_budget=budget
        )
    except Exception as e:
        print(f"[QueryPlanner] LLM planning failed: {e}. Falling back to default plan.")
        joins = []
        if schema_reason.join_paths:
            for path in schema_reason.join_paths:
                joins.append(f"{path['from_table']}.{path['from_column']} = {path['to_table']}.{path['to_column']}")
        return QueryPlan(
            resolved_query=resolved_query,
            tables=schema_reason.tables,
            joins=joins,
            aggregations=[],
            filters=[],
            ordering="None",
            limit=None,
            formula_hint=formula_hint if formula_hint != "None" else "",
            dialect_notes="",
            agent_budget=budget
        )
