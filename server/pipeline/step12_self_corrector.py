"""
server/pipeline/self_corrector.py — Coordinates self-repair by re-entering the Agentic SQL Loop with error context.
"""
from typing import Tuple, List, Dict, Any
from pipeline.step02_triage import AgentBudget
from pipeline.step11_db_executor import execute_safe

def repair_sql_loop(
    broken_sql: str,
    error_msg: str,
    plan: Any, # QueryPlan (imported dynamically to avoid circular import)
    schema_info: dict,
    engine,
    budget: AgentBudget,
    model_name: str = "llama3.2:3b"
) -> Tuple[str, List[Dict[str, Any]], List[str]]:
    """
    Coordinates self-repair by re-entering the Agentic SQL Loop with error context.
    Max 2 repair attempts.
    Each attempt runs through the entire validation, execution, and plausibility check loop.
    """
    # Import dynamically to break circular dependencies
    from pipeline.step08_agent_loop import run_agent_loop_with_error
    from pipeline.step10_ast_validator import validate_and_fix_sql
    from pipeline.step13_result_checker import check_result_quality
    
    current_sql = broken_sql
    current_error = error_msg
    attempt_log = [f"Initial query failed: {error_msg[:120]}"]
    
    for attempt in range(1, 3):
        attempt_log.append(f"↺ Re-entering agent loop for repair attempt {attempt}...")
        try:
            # Re-generate SQL using the agentic loop with error context
            repaired_sql = run_agent_loop_with_error(
                plan=plan,
                failed_sql=current_sql,
                error_msg=current_error,
                schema_info=schema_info,
                model_name=model_name
            )
            
            # Re-validate via AST
            dialect = engine.dialect.name.lower()
            if "postgres" in dialect:
                target_dialect = "postgres"
            elif "mysql" in dialect:
                target_dialect = "mysql"
            else:
                target_dialect = "sqlite"
                
            validated_sql = validate_and_fix_sql(
                repaired_sql,
                schema_info,
                target_dialect,
                target_dialect,
                budget.max_rows
            )
            
            # Re-execute safely
            success, rows, exec_err = execute_safe(validated_sql, engine, budget)
            
            if success:
                # Check result quality
                check = check_result_quality(
                    plan.resolved_query,
                    validated_sql,
                    rows,
                    schema_info,
                    model_name
                )
                if check["verdict"] != "bad":
                    attempt_log.append(f"✓ Repair attempt {attempt} succeeded.")
                    return validated_sql, rows, attempt_log
                else:
                    current_error = check["reason"]
                    current_sql = validated_sql
                    attempt_log.append(f"✗ Repair attempt {attempt} failed result checks: {current_error[:120]}")
            else:
                current_error = exec_err
                current_sql = validated_sql
                attempt_log.append(f"✗ Repair attempt {attempt} failed SQL execution: {current_error[:120]}")
                
        except Exception as e:
            attempt_log.append(f"  Repair attempt {attempt} encountered error: {e}")
            break
            
    # If all repairs fail, return empty list of rows
    return current_sql, [], attempt_log
