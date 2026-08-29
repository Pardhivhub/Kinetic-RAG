"""
server/pipeline/db_executor.py — Secure database execution layer with transaction rollback, timeouts, and row limits.
"""
import time
from decimal import Decimal
from typing import Dict, Any, List, Tuple
from sqlalchemy import text
from pipeline.step02_triage import AgentBudget

def convert_decimals(obj: Any) -> Any:
    if isinstance(obj, list):
        return [convert_decimals(item) for item in obj]
    elif isinstance(obj, dict):
        return {k: convert_decimals(v) for k, v in obj.items()}
    elif isinstance(obj, Decimal):
        if obj % 1 == 0:
            return int(obj)
        return float(obj)
    return obj

def execute_safe(sql: str, engine, budget: AgentBudget) -> Tuple[bool, List[Dict[str, Any]], str]:
    """
    Executes a SELECT query safely with limits, timeouts, and read-only rollback.
    Returns (success, rows, error_message).
    """
    # Enforce SELECT/WITH statement check at execution boundary
    sql_stripped = sql.strip().lower()
    if not (sql_stripped.startswith("select") or sql_stripped.startswith("with")):
        return False, [], "Security Error: Only SELECT or WITH queries are permitted."

    start_time = time.time()
    try:
        with engine.connect() as conn:
            with conn.begin() as trans:
                # Set statement timeout based on dialect
                dialect = engine.dialect.name.lower()
                if "postgres" in dialect:
                    conn.execute(text(f"SET LOCAL statement_timeout = {int(budget.timeout_seconds * 1000)}"))
                elif "mysql" in dialect:
                    conn.execute(text(f"SET max_execution_time = {int(budget.timeout_seconds * 1000)}"))
                
                res = conn.execute(text(sql))
                keys = list(res.keys())
                
                rows = []
                # Fetch only up to max_rows + 1
                for _ in range(budget.max_rows + 1):
                    row = res.fetchone()
                    if row is None:
                        break
                    rows.append(dict(zip(keys, row)))
                    
                    # Enforce timeout inside fetching loop
                    if time.time() - start_time > budget.timeout_seconds:
                        raise TimeoutError(f"Query execution exceeded safety limit of {budget.timeout_seconds} seconds.")
                
                # Truncate if limit was exceeded
                if len(rows) > budget.max_rows:
                    rows = rows[:budget.max_rows]
                    print(f"[Executor] Query result truncated to safety limit of {budget.max_rows} rows.")
                    
                trans.rollback()
                return True, convert_decimals(rows), ""
    except Exception as e:
        return False, [], str(e)
