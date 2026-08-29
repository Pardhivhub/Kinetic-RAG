"""
server/pipeline/metrics.py — Telemetry collection for RAG, SQL generation, verification, and repair.
"""
from dataclasses import dataclass, asdict, field
from datetime import datetime
from typing import Dict, Any, List, Optional

@dataclass
class QueryMetrics:
    query_id: str
    session_id: str
    timestamp: datetime = field(default_factory=datetime.utcnow)
    
    # Retrieval metrics
    schema_recall_at_5: bool = True   # Were the ground truth/expected tables in the top-5 retrieved?
    retrieval_latency_ms: int = 0
    
    # Execution & Repair metrics
    agent_steps_used: int = 0
    agent_budget_max: int = 5
    sql_valid: bool = True
    sql_execution_success: bool = True
    repair_triggered: bool = False
    repair_succeeded: bool = False
    
    # Result quality metrics
    result_verdict: str = "good"       # "good" | "bad" | "plausible_empty"
    rows_returned: int = 0
    
    # Latencies
    retrieval_ms: int = 0
    planning_ms: int = 0
    generation_ms: int = 0
    execution_ms: int = 0
    total_ms: int = 0

    def to_dict(self) -> dict:
        d = asdict(self)
        if isinstance(d["timestamp"], datetime):
            d["timestamp"] = d["timestamp"].isoformat()
        return d

# In-memory database of metrics (production systems would write to DB/logger)
_metrics_log: List[QueryMetrics] = []

def record_metrics(metrics: QueryMetrics):
    """Saves a query's metrics into the log."""
    _metrics_log.append(metrics)
    print(f"[Metrics] Logged metrics for query {metrics.query_id} (total_ms={metrics.total_ms})")

def get_metrics_summary(session_id: Optional[str] = None) -> Dict[str, Any]:
    """Computes aggregate analytics over stored metrics."""
    logs = _metrics_log
    if session_id:
        logs = [m for m in logs if m.session_id == session_id]
        
    total_queries = len(logs)
    if total_queries == 0:
        return {
            "total_queries": 0,
            "schema_recall_rate": 1.0,
            "sql_validity_rate": 1.0,
            "execution_success_rate": 1.0,
            "repair_rate": 0.0,
            "repair_success_rate": 1.0,
            "avg_agent_steps": 0.0,
            "avg_latency_ms": 0.0
        }
        
    recall_count = sum(1 for m in logs if m.schema_recall_at_5)
    valid_count = sum(1 for m in logs if m.sql_valid)
    success_count = sum(1 for m in logs if m.sql_execution_success)
    repair_count = sum(1 for m in logs if m.repair_triggered)
    repair_success_count = sum(1 for m in logs if m.repair_triggered and m.repair_succeeded)
    total_steps = sum(m.agent_steps_used for m in logs)
    total_latency = sum(m.total_ms for m in logs)
    
    return {
        "total_queries": total_queries,
        "schema_recall_rate": recall_count / total_queries,
        "sql_validity_rate": valid_count / total_queries,
        "execution_success_rate": success_count / total_queries,
        "repair_rate": repair_count / total_queries,
        "repair_success_rate": repair_success_count / repair_count if repair_count > 0 else 1.0,
        "avg_agent_steps": total_steps / total_queries,
        "avg_latency_ms": total_latency / total_queries
    }

def clear_metrics():
    global _metrics_log
    _metrics_log = []
