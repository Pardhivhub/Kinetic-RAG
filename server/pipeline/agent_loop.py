"""
server/pipeline/agent_loop.py — Sequential, budget-controlled agentic SQL loop with tool use (inspect, FK, statistics, sample rows, test query).
"""
import json
import time
from typing import Dict, Any, List, Tuple, Optional
from langchain_ollama import ChatOllama
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.output_parsers import StrOutputParser

from pipeline.triage import AgentBudget
from pipeline.query_planner import QueryPlan
from pipeline.db_executor import execute_safe

_agent_chain = None

def _get_agent_chain(model_name: str):
    global _agent_chain
    if _agent_chain is None:
        llm = ChatOllama(model=model_name, temperature=0, num_predict=512, format="json")
        system = """You are an agentic database analyst. You write and test SQL queries using tools.
You MUST output a valid JSON object ONLY.

JSON Schema:
{{
  "thought": "brief reasoning about the step",
  "tool": "inspect_table" or "check_foreign_keys" or "get_sample_rows" or "get_column_stats" or "test_query" or "FINAL_SQL",
  "tool_args": {{
    "table": "table_name_or_null",
    "column": "column_name_or_null",
    "sql": "sql_query_to_test_or_null"
  }},
  "final_sql": "your_final_sql_statement_only_when_tool_is_FINAL_SQL"
}}

Tool Argument Requirements:
- "inspect_table": requires "table" in tool_args.
- "check_foreign_keys": requires "table" in tool_args.
- "get_sample_rows": requires "table" in tool_args.
- "get_column_stats": requires BOTH "table" and "column" in tool_args.
- "test_query": requires the full SELECT SQL statement in "sql" of tool_args.
- "FINAL_SQL": requires your final SELECT SQL statement in "final_sql" (at the top level of the JSON, not in tool_args).

Strict Rules:
1. Always test your query with test_query before choosing tool = FINAL_SQL.
2. If test_query returns a SQL error, analyze the error, fix your query logic and test again.
3. Dialect: Use SQLite, MySQL, or PostgreSQL dialect according to the target database.
"""
        human = """USER QUESTION: {query}
QUERY PLAN GUIDELINES:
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
    Executes the sequential agentic tool-using loop.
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
            plan_summary = f"- Tables: {plan.tables}\n- Joins: {plan.joins}\n- Aggregations: {plan.aggregations}\n- Filters: {plan.filters}\n- Order: {plan.ordering}\n- Limit: {plan.limit}\n- Hint: {plan.formula_hint}\n- Dialect Notes: {plan.dialect_notes}"
            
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
                final_sql = action.get("final_sql", "")
                break
                
            # 3. Execute Selected Tool safely
            result_str = ""
            if tool == "inspect_table":
                if not args.get("table"):
                    result_str = "Error: 'inspect_table' requires 'table' in tool_args."
                else:
                    table = args["table"].lower()
                    matched = False
                    for t in schema_info.get("tables", []):
                        if t["name"].lower() == table:
                            cols = [{"name": c["name"], "type": c["type"]} for c in t.get("columns", [])]
                            result_str = json.dumps(cols)
                            matched = True
                            break
                    if not matched:
                        result_str = f"Error: Table '{table}' does not exist."
                    
            elif tool == "check_foreign_keys":
                if not args.get("table"):
                    result_str = "Error: 'check_foreign_keys' requires 'table' in tool_args."
                else:
                    table = args["table"].lower()
                    fks = [r for r in schema_info.get("relationships", []) if r["from_table"].lower() == table or r["to_table"].lower() == table]
                    result_str = json.dumps(fks)
                
            elif tool == "get_sample_rows":
                if not args.get("table"):
                    result_str = "Error: 'get_sample_rows' requires 'table' in tool_args."
                else:
                    table = args["table"].lower()
                    sql = f"SELECT * FROM {table} LIMIT 3"
                    success, rows, err = execute_safe(sql, engine, AgentBudget(max_steps=1, max_rows=3, timeout_seconds=5))
                    result_str = json.dumps(rows) if success else f"Error: {err}"
                
            elif tool == "get_column_stats":
                if not args.get("table") or not args.get("column"):
                    result_str = "Error: 'get_column_stats' requires BOTH 'table' and 'column' in tool_args."
                else:
                    table = args["table"].lower()
                    col = args["column"].lower()
                    sql = f"SELECT MIN({col}) as min, MAX({col}) as max, COUNT(DISTINCT {col}) as unique_cnt FROM {table}"
                    success, rows, err = execute_safe(sql, engine, AgentBudget(max_steps=1, max_rows=1, timeout_seconds=5))
                    result_str = json.dumps(rows[0]) if (success and rows) else f"Error: {err}"
                
            elif tool == "test_query":
                if not args.get("sql"):
                    result_str = "Error: 'test_query' requires a valid SQL query string in the 'sql' argument of tool_args."
                else:
                    # Enforce max sql test execution budget
                    if sql_execution_count >= budget.max_sql_executions:
                        result_str = f"Error: SQL execution budget exhausted (max {budget.max_sql_executions} test queries allowed)."
                    else:
                        sql_execution_count += 1
                        sql_to_test = args["sql"]
                        from pipeline.ast_validator import validate_and_fix_sql, SecurityViolation
                        dialect = engine.dialect.name.lower()
                        target_dialect = "postgres" if "postgres" in dialect else ("mysql" if "mysql" in dialect else "sqlite")
                    
                        try:
                            validated_sql = validate_and_fix_sql(sql_to_test, schema_info, target_dialect, target_dialect, budget.max_rows)
                            success, rows, err = execute_safe(validated_sql, engine, budget)
                            if success:
                                result_str = f"Success: Query executed successfully. Returned {len(rows)} row(s). Sample result: {json.dumps(rows[:2])}"
                            else:
                                result_str = f"Execution Error: {err}"
                        except SecurityViolation as sec_e:
                            result_str = f"Security Error: {sec_e}"
                        except Exception as e:
                            result_str = f"Error: {e}"
            else:
                result_str = f"Error: Invalid tool '{tool}' selected or missing arguments."
                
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
        # Otherwise, write a basic select
        if not final_sql:
            final_sql = f"SELECT * FROM {plan.tables[0] if plan.tables else 'dual'} LIMIT {plan.limit or 10};"
            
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
    # Build prior failure history step
    initial_history = [{
        "step": 0,
        "thought": "The previous attempt generated invalid SQL.",
        "tool": "failed_sql_execution",
        "args": {"sql": failed_sql},
        "result": f"Execution Error: {error_msg}"
    }]
    
    # We must have the engine to run agent loop. Get engine from active state.
    from state import state
    engine = state.engine
    
    # Run the normal agent loop starting with this initial history
    final_sql, _ = run_agent_loop(
        plan=plan,
        engine=engine,
        schema_info=schema_info,
        model_name=model_name,
        initial_history=initial_history
    )
    return final_sql
