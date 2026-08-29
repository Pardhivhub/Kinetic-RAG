"""
server/pipeline/step08_agent_loop.py — Streamlined, budget-controlled ReAct agentic SQL loop.
Equipped with Value Grounding (get_distinct_values, get_sample_rows) and live verification (test_query).
"""
import json
import time
from typing import Dict, Any, List, Tuple, Optional
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

from pipeline.step02_triage import AgentBudget
from pipeline.step07_query_planner import QueryPlan
from pipeline.step11_db_executor import execute_safe

_agent_chain = None

def _get_agent_chain(model_name: str):
    global _agent_chain
    if _agent_chain is None:
        llm = ChatOllama(model=model_name, temperature=0, num_predict=512, format="json")
        system = """You are an expert database analyst. You write, ground, and test SQL queries using tools.
You MUST output a valid JSON object ONLY.

JSON Schema:
{{
  "thought": "brief reasoning about the step",
  "tool": "get_distinct_values" or "get_sample_rows" or "test_query" or "FINAL_SQL",
  "tool_args": {{
    "table": "table_name_or_null",
    "column": "column_name_or_null",
    "sql": "sql_query_to_test_or_null"
  }},
  "final_sql": "your_final_sql_statement_only_when_tool_is_FINAL_SQL"
}}

Tool Guidelines:
1. "get_distinct_values": Use this to check actual text/category values in the database for WHERE filter columns (e.g. table='users', column='status' -> ['ACTIVE', 'INACTIVE']).
2. "get_sample_rows": Inspect 3 sample rows from a table to see date formats and data structure (requires "table").
3. "test_query": Test-run your SELECT SQL query on the database before outputting final SQL (requires "sql").
4. "FINAL_SQL": Output your verified, working SQL in "final_sql" (at the top level of the JSON).

Strict Rules:
- Always check distinct values for filter columns so WHERE clauses match the database format exactly.
- If test_query fails or returns 0 rows, adjust your query and test again.
- Use valid SQL for the target database dialect (SQLite, PostgreSQL, MySQL)."""

        human = """USER QUESTION: {query}
QUERY PLAN BLUEPRINT:
{plan}

AGENT WORK HISTORY:
{history}

JSON RESPONSE:"""
        prompt = ChatPromptTemplate.from_messages([
            ("system", system),
            ("human", human)
        ])
        _agent_chain = prompt | llm | StrOutputParser()
    return _agent_chain

def run_agent_loop(
    plan: QueryPlan,
    engine,
    schema_info: dict,
    model_name: str = "llama3.2:3b",
    initial_history: Optional[List[Dict[str, Any]]] = None
) -> Tuple[str, List[Dict[str, Any]]]:
    """
    Executes the streamlined, value-grounded agentic SQL loop.
    Enforces AgentBudget bounds.
    """
    budget = plan.agent_budget
    history = initial_history or []
    start_time = time.time()
    
    chain = _get_agent_chain(model_name)
    final_sql = ""
    sql_execution_count = 0
    
    for step in range(1, budget.max_steps + 1):
        # 1. Enforce Timeout Guard
        if time.time() - start_time > budget.timeout_seconds:
            print(f"[AgentLoop] Budget Timeout reached ({budget.timeout_seconds}s)")
            break
            
        # Format Work History
        history_lines = []
        for h in history:
            history_lines.append(f"Step {h['step']}: Tool: {h['tool']} | Args: {json.dumps(h['args'])} | Result: {h['result'][:300]}")
            
        history_str = "\n".join(history_lines) if history_lines else "None"
        
        try:
            # 2. Query LLM for next action
            plan_summary = (
                f"- Target Tables: {plan.tables}\n"
                f"- Joins: {plan.joins}\n"
                f"- Aggregations: {plan.aggregations}\n"
                f"- Filters: {plan.filters}\n"
                f"- Order: {plan.ordering}\n"
                f"- Limit: {plan.limit}\n"
                f"- Hint: {plan.formula_hint}\n"
                f"- Dialect: {plan.dialect_notes}"
            )
            
            raw_res = chain.invoke({
                "query": plan.resolved_query,
                "plan": plan_summary,
                "history": history_str
            })
            
            cleaned = raw_res.strip().strip("`").strip()
            if cleaned.startswith("json"):
                cleaned = cleaned[4:].strip()
            action = json.loads(cleaned)
            
            tool = action.get("tool", "FINAL_SQL")
            args = action.get("tool_args", {})
            thought = action.get("thought", "")
            print(f"[AgentLoop] Step {step} | Thought: {thought} | Tool: {tool} | Args: {args}")
            
            if tool == "FINAL_SQL":
                final_sql = action.get("final_sql", "").strip()
                break
                
            # 3. Execute Selected Tool safely
            result_str = ""
            if tool == "get_distinct_values":
                table = args.get("table", "").lower()
                col = args.get("column", "").lower()
                if not table or not col:
                    result_str = "Error: 'get_distinct_values' requires BOTH 'table' and 'column' in tool_args."
                else:
                    sql = f"SELECT DISTINCT {col} FROM {table} WHERE {col} IS NOT NULL LIMIT 10"
                    success, rows, err = execute_safe(sql, engine, AgentBudget(max_steps=1, max_rows=10, timeout_seconds=5))
                    if success:
                        vals = [r.get(col, list(r.values())[0]) if isinstance(r, dict) else r[0] for r in rows]
                        result_str = f"Distinct values for {table}.{col}: {json.dumps(vals)}"
                    else:
                        result_str = f"Error: {err}"

            elif tool == "get_sample_rows":
                table = args.get("table", "").lower()
                if not table:
                    result_str = "Error: 'get_sample_rows' requires 'table' in tool_args."
                else:
                    sql = f"SELECT * FROM {table} LIMIT 3"
                    success, rows, err = execute_safe(sql, engine, AgentBudget(max_steps=1, max_rows=3, timeout_seconds=5))
                    result_str = json.dumps(rows) if success else f"Error: {err}"
                
            elif tool == "test_query":
                sql_to_test = args.get("sql", "").strip()
                if not sql_to_test:
                    result_str = "Error: 'test_query' requires a valid SQL query string in the 'sql' argument of tool_args."
                else:
                    # Enforce max sql test execution budget
                    if sql_execution_count >= budget.max_sql_executions:
                        result_str = f"Error: SQL execution budget exhausted (max {budget.max_sql_executions} test queries allowed)."
                    else:
                        sql_execution_count += 1
                        from pipeline.step10_ast_validator import validate_and_fix_sql, SecurityViolation
                        dialect = engine.dialect.name.lower()
                        target_dialect = "postgres" if "postgres" in dialect else ("mysql" if "mysql" in dialect else "sqlite")
                    
                        try:
                            validated_sql = validate_and_fix_sql(sql_to_test, schema_info, target_dialect, target_dialect, budget.max_rows)
                            success, rows, err = execute_safe(validated_sql, engine, budget)
                            if success:
                                if len(rows) == 0:
                                    result_str = "Warning: Query executed successfully but returned 0 rows. Check if WHERE filter values match exact values in database (use get_distinct_values)."
                                else:
                                    result_str = f"Success: Query executed successfully. Returned {len(rows)} row(s). Sample result: {json.dumps(rows[:2])}"
                            else:
                                result_str = f"Execution Error: {err}"
                        except SecurityViolation as sec_e:
                            result_str = f"Security Error: {sec_e}"
                        except Exception as e:
                            result_str = f"Error: {e}"
            else:
                result_str = f"Error: Invalid tool '{tool}'. Valid tools: get_distinct_values, get_sample_rows, test_query, FINAL_SQL."
                
            # Log step into history
            history.append({
                "step": step,
                "thought": thought,
                "tool": tool,
                "args": args,
                "result": result_str
            })
            
        except Exception as e:
            print(f"[AgentLoop] Error in loop step {step}: {e}")
            history.append({
                "step": step,
                "thought": "Execution failed",
                "tool": "error",
                "args": {},
                "result": str(e)
            })
            
    # Fallback to force final SQL if loop finished without FINAL_SQL
    if not final_sql:
        print("[AgentLoop] Loop reached end without tool = FINAL_SQL. Constructing best final SQL.")
        # Try to find the last tested successful query in history
        for h in reversed(history):
            if h["tool"] == "test_query" and "Success" in h["result"]:
                final_sql = h["args"].get("sql", "")
                break
        # Otherwise, generate analytical SQL using sql_generator chain
        if not final_sql:
            from pipeline.step09_sql_generator import generate_sql
            from pipeline.step05_schema_retriever import retrieve_relevant_schema
            schema_ctx = retrieve_relevant_schema(plan.resolved_query, top_k=8)
            dialect = engine.dialect.name.lower()
            target_dialect = "postgres" if "postgres" in dialect else ("mysql" if "mysql" in dialect else "sqlite")
            final_sql = generate_sql(
                question=plan.resolved_query,
                schema_context=schema_ctx,
                kpi_formulas=plan.formula_hint,
                relationships=json.dumps(schema_info.get("relationships", [])),
                dialect=target_dialect,
                model_name=model_name
            )
            
    return final_sql, history

def run_agent_loop_with_error(
    plan: QueryPlan,
    failed_sql: str,
    error_msg: str,
    schema_info: dict,
    model_name: str = "llama3.2:3b"
) -> str:
    """
    Repair loop re-entry endpoint. Injects prior execution error into history.
    """
    initial_history = [{
        "step": 0,
        "thought": "The previous attempt generated invalid SQL.",
        "tool": "failed_sql_execution",
        "args": {"sql": failed_sql},
        "result": f"Execution Error: {error_msg}"
    }]
    
    from state import state
    engine = state.engine
    
    final_sql, _ = run_agent_loop(
        plan=plan,
        engine=engine,
        schema_info=schema_info,
        model_name=model_name,
        initial_history=initial_history
    )
    return final_sql
