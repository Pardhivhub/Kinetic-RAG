"""
server/main.py — Kinetic RAG API Server (Autonomous + Human Thought Stream + Dimensional KPI Routing)

Pipeline per user query:
  1. Triage              → READY_TO_SQL | NEEDS_CLARIFICATION
  2. Memory Resolve      → Collapse multi-turn history → standalone query
  3. KPI Router          → scalar template SQL (if simple KPI) OR formula hint (if dimensional breakdown query)
  4. Vector Retriever    → ChromaDB semantic top-K schema chunks
  5. LangChain LLM       → llama3.2:3b via Ollama generates SQL
  6. AST Validator       → sqlglot column guard + dialect fix
  7. Self-Corrector      → autonomous 3-attempt error correction loop
  8. Memory Save         → stores turn in ConversationBufferMemory
"""
import json
import os
import sys
from decimal import Decimal
from datetime import datetime, date
from typing import Dict, Any, List, Optional


class SafeEncoder(json.JSONEncoder):
    """Handle Decimal, datetime, date, and other DB-native types that json.dumps cannot serialize."""
    def default(self, obj):
        if isinstance(obj, Decimal):
            return float(obj)
        if isinstance(obj, (datetime, date)):
            return obj.isoformat()
        return super().default(obj)


def safe_json(obj):
    """Serialize any object safely, handling Decimal/datetime from DB results."""
    return json.dumps(obj, cls=SafeEncoder)

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import create_engine, text

sys.path.insert(0, os.path.dirname(__file__))

from state import state
from pipeline.triage import triage, analyze_query, AgentBudget
from pipeline.memory import save_turn, has_history, clear_session
from pipeline.schema_retriever import index_schema, retrieve_hybrid, cosine_rescore, _get_model
from pipeline.kpi_router import route_query, find_formula_match, build_template_sql, has_dimensional_modifiers
from pipeline.schema_agent import reason_about_schema
from pipeline.query_planner import plan_query
from pipeline.agent_loop import run_agent_loop
from pipeline.ast_validator import validate_and_fix_sql
from pipeline.db_executor import execute_safe
from pipeline.result_checker import check_result_quality, interpret_result
from pipeline.self_corrector import repair_sql_loop
from pipeline.metrics import QueryMetrics, record_metrics, get_metrics_summary

import uuid
import time

# ──────────────────────────────────────────────────────────────────────────────
app = FastAPI(title="Kinetic RAG — Dimensional KPI Edition", version="3.2.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ──────────────────────────────────────────────────────────────────────────────
# Pydantic models
# ──────────────────────────────────────────────────────────────────────────────
class ConnectRequest(BaseModel):
    db_url: str

class ChatRequest(BaseModel):
    query: str
    session_id: str = "default"

class ModelSelectRequest(BaseModel):
    model: str

class FormulaRequest(BaseModel):
    metric: str
    formula: str
    table: Optional[str] = ""
    aliases: Optional[List[str]] = []
    query: Optional[str] = ""

class RelationshipRequest(BaseModel):
    from_table: str
    from_column: str
    to_table: str
    to_column: str
    description: Optional[str] = ""

# ──────────────────────────────────────────────────────────────────────────────
# Routes — Management
# ──────────────────────────────────────────────────────────────────────────────

@app.get("/rules/has-rules")
def get_has_rules():
    has = bool(state.rules.get("formulas")) or bool(state.rules.get("relationships"))
    return {"has_rules": has}

@app.get("/llm/models")
def get_models():
    return {
        "models": ["llama3.2:3b", "qwen2.5-coder:1.5b", "tinyllama:latest"],
        "selected": state.selected_model,
    }

@app.post("/llm/select")
def select_model(req: ModelSelectRequest):
    state.selected_model = req.model
    return {"status": "success", "selected": state.selected_model}

@app.post("/connect")
def connect_database(req: ConnectRequest):
    raw = req.db_url.strip()
    if not raw:
        raise HTTPException(400, "Database URL is required")

    url = raw
    if url.startswith("postgres://"):
        url = url.replace("postgres://", "postgresql://", 1)
    elif url.startswith("mysql://"):
        url = url.replace("mysql://", "mysql+pymysql://", 1)

    try:
        if raw.lower() in ("sample", "test", "demo", "default"):
            state._init_default_sqlite()
            conn_id = "default"
        else:
            conn_id = state.register(url)
            state.switch(conn_id)

        # Index schema into ChromaDB
        index_schema(state.schema_info, state.db_url)

        return {
            "status": "success",
            "message": f"Connected. {len(state.schema_info.get('tables', []))} tables indexed.",
            "schema_info": state.schema_info,
            "rules": state.rules,
            "connection_id": conn_id
        }
    except Exception as e:
        print(f"[Connect Error] {e}")
        raise HTTPException(400, f"Failed to connect: {e}")

@app.get("/connections")
def list_connections():
    return {cid: conn.to_dict() for cid, conn in state.connections.items()}

@app.post("/connections/switch")
def switch_connection(connection_id: str):
    try:
        state.switch(connection_id)
        index_schema(state.schema_info, state.db_url)
        return {"status": "success", "message": f"Switched to connection: {connection_id}"}
    except Exception as e:
        raise HTTPException(400, str(e))

@app.post("/analyze")
def analyze_schema():
    tables = state.schema_info.get("tables", [])
    formulas = state.rules.get("formulas", {})
    return {
        "summary": f"Connected: {len(tables)} tables, {len(formulas)} KPIs auto-discovered",
        "tables_count": len(tables),
    }

@app.post("/analyze_schema_for_rules")
def analyze_schema_for_rules():
    suggestions = [
        {"metric": m, "table": d.get("table", ""), "formula": d.get("formula", "")}
        for m, d in state.rules.get("formulas", {}).items()
    ]
    return {"suggestions": suggestions}

@app.get("/rules")
def get_rules():
    return state.rules

@app.get("/rules/prompt")
def get_prompt():
    return {"content": state.system_prompt}

@app.post("/rules/formula")
def add_formula(req: FormulaRequest):
    state.rules.setdefault("formulas", {})[req.metric] = {
        "formula": req.formula,
        "table": req.table,
        "aliases": req.aliases or [],
    }
    return {"status": "success"}

@app.delete("/rules/formula/{metric}")
def delete_formula(metric: str):
    state.rules.get("formulas", {}).pop(metric, None)
    return {"status": "success"}

@app.post("/rules/relationship")
def add_relationship(req: RelationshipRequest):
    state.rules.setdefault("relationships", []).append(req.dict())
    return {"status": "success"}

@app.post("/rules/reset")
def reset_rules():
    state.rules = {"formulas": {}, "relationships": []}
    return {"status": "success"}

@app.post("/memory/clear")
def clear_memory(session_id: str = "default"):
    clear_session(session_id)
    return {"status": "success", "message": "Conversation memory cleared"}

@app.get("/metrics/summary")
def get_metrics(session_id: Optional[str] = None):
    return get_metrics_summary(session_id)

# ──────────────────────────────────────────────────────────────────────────────
# CHAT — Dimensional KPI + AI Pipeline
# ──────────────────────────────────────────────────────────────────────────────
@app.post("/chat")
async def chat(req: ChatRequest):
    query = req.query.strip()
    session_id = req.session_id
    model = state.selected_model

    def stream():
        query_id = str(uuid.uuid4())
        start_time = time.time()
        latencies = {}

        # ── Step 1: Query Analysis (Triage + Dialogue Resolution) ──────
        t_start = time.time()
        analysis = analyze_query(
            query=query,
            schema_info=state.schema_info,
            formulas=state.rules.get("formulas", {}),
            session_id=session_id,
            model_name=model
        )
        latencies["analysis_ms"] = int((time.time() - t_start) * 1000)

        if analysis.triage_status == "NEEDS_CLARIFICATION":
            payload = {
                "question": analysis.clarification_question,
                "suggestions": analysis.suggestions
            }
            yield f"event: clarification\ndata: {safe_json(payload)}\n\n"
            return

        yield f"event: pipeline\ndata: {safe_json({'stage': '🧠 Analyzing your question...', 'status': 'active'})}\n\n"
        
        if analysis.resolved_query != query:
            resolved_clean = analysis.resolved_query.replace('"', "'")
            yield f"event: pipeline\ndata: {safe_json({'stage': '💡 Context resolved: ' + resolved_clean, 'status': 'done'})}\n\n"

        # ── Step 2: KPI Router (template-first) ───────────────────────────
        t_start = time.time()
        route = route_query(analysis.resolved_query, state.rules.get("formulas", {}), state.dialect)
        latencies["router_ms"] = int((time.time() - t_start) * 1000)

        final_sql = ""
        results = []
        source = "Freeform AI Search"
        trace_steps = []
        plan = None
        sql_valid = True
        execution_success = True
        repair_triggered = False
        repair_succeeded = False
        verdict = "good"

        if route.path == "template":
            # Fast-path: Execute verified template SQL directly
            final_sql = route.template_sql
            source = f"KPI Rule: {route.formula_data.get('formula')}"
            yield f"event: pipeline\ndata: {safe_json({'stage': f'📐 Applied Business Rule Template', 'status': 'done'})}\n\n"
            
            # Execute safely
            t_exec_start = time.time()
            success, results, exec_err = execute_safe(final_sql, state.engine, analysis.agent_budget)
            latencies["execution_ms"] = int((time.time() - t_exec_start) * 1000)
            
            if not success:
                execution_success = False
                yield f"event: error\ndata: {safe_json({'message': f'Database execution error: {exec_err}', 'sql': final_sql})}\n\n"
                return
        else:
            # ── Step 3: Hybrid Schema Retrieval (BM25 + Vector + RRF) ───────
            yield f"event: pipeline\ndata: {safe_json({'stage': '🔍 Retrieving relevant tables & columns...', 'status': 'active'})}\n\n"
            t_ret_start = time.time()
            raw_candidates = retrieve_hybrid(analysis.resolved_query, top_k=20)
            
            # ── Step 4: Cosine Re-scoring ─────────────────────────────────────
            model_emb = _get_model()
            query_vec = model_emb.encode([analysis.resolved_query], show_progress_bar=False).tolist()[0]
            rescored_ids = cosine_rescore(query_vec, raw_candidates, top_k=8)
            latencies["retrieval_ms"] = int((time.time() - t_ret_start) * 1000)

            # ── Step 5: Schema Reasoner (FK graph traversal) ─────────────────
            t_reason_start = time.time()
            schema_reason = reason_about_schema(analysis.resolved_query, rescored_ids, state.schema_info)
            latencies["reasoner_ms"] = int((time.time() - t_reason_start) * 1000)

            # ── Step 6: Query Planner ─────────────────────────────────────────
            t_plan_start = time.time()
            plan = plan_query(analysis.resolved_query, schema_reason, route, state.dialect, analysis.agent_budget, model)
            latencies["planning_ms"] = int((time.time() - t_plan_start) * 1000)
            yield f"event: pipeline\ndata: {safe_json({'stage': '📐 Structured query plan generated', 'status': 'done'})}\n\n"

            # ── Step 7: Agentic SQL Loop ──────────────────────────────────────
            yield f"event: pipeline\ndata: {safe_json({'stage': '⚡ Running agent tool loop to construct query...', 'status': 'active'})}\n\n"
            t_gen_start = time.time()
            generated_sql, trace_steps = run_agent_loop(plan, state.engine, state.schema_info, model)
            latencies["generation_ms"] = int((time.time() - t_gen_start) * 1000)

            # ── Step 8: SQL Validator (Security, Schema, Dialect) ────────────
            t_val_start = time.time()
            try:
                final_sql = validate_and_fix_sql(
                    generated_sql,
                    state.schema_info,
                    state.dialect,
                    state.dialect,
                    analysis.agent_budget.max_rows
                )
            except Exception as val_e:
                sql_valid = False
                yield f"event: error\ndata: {safe_json({'message': f'SQL Validation safety error: {val_e}', 'sql': generated_sql})}\n\n"
                return
            latencies["validation_ms"] = int((time.time() - t_val_start) * 1000)

            # ── Step 9: DB safe execution ─────────────────────────────────────
            t_exec_start = time.time()
            success, results, exec_err = execute_safe(final_sql, state.engine, analysis.agent_budget)
            latencies["execution_ms"] = int((time.time() - t_exec_start) * 1000)

            if not success:
                execution_success = False
                # ── Step 11: Repair Agent re-entry ────────────────────────────
                repair_triggered = True
                yield f"event: pipeline\ndata: {safe_json({'stage': '↺ SQL failed. Initiating self-repair agent loop...', 'status': 'active'})}\n\n"
                final_sql, results, repair_log = repair_sql_loop(
                    final_sql,
                    exec_err,
                    plan,
                    state.schema_info,
                    state.engine,
                    analysis.agent_budget,
                    model
                )
                trace_steps.extend([{"step": f"repair_{idx+1}", "tool": "repair", "args": {}, "result": msg} for idx, msg in enumerate(repair_log)])
                
                if results:
                    repair_succeeded = True
                    execution_success = True
                else:
                    yield f"event: error\ndata: {safe_json({'message': f'Self-repair failed. SQL execution error: {exec_err}', 'sql': final_sql})}\n\n"
                    return

        # ── Step 10: Result Checker & Interpreter ─────────────────────────
        t_check_start = time.time()
        if route.path == "template":
            verdict = "good"
        else:
            check = check_result_quality(analysis.resolved_query, final_sql, results, state.schema_info, model)
            verdict = check["verdict"]

        if verdict == "bad" and not repair_triggered and plan is not None:
            # Result Checker found logic bug, trigger repair once
            repair_triggered = True
            yield f"event: pipeline\ndata: {safe_json({'stage': '↺ Result check failed. Initiating self-repair agent loop...', 'status': 'active'})}\n\n"
            final_sql, results, repair_log = repair_sql_loop(
                final_sql,
                check["reason"],
                plan,
                state.schema_info,
                state.engine,
                analysis.agent_budget,
                model
            )
            trace_steps.extend([{"step": f"repair_{idx+1}", "tool": "repair", "args": {}, "result": msg} for idx, msg in enumerate(repair_log)])
            
            if results:
                repair_succeeded = True
                # Re-verify
                check = check_result_quality(analysis.resolved_query, final_sql, results, state.schema_info, model)
                verdict = check["verdict"]

        answer_text = interpret_result(analysis.resolved_query, final_sql, results, model)
        latencies["checking_ms"] = int((time.time() - t_check_start) * 1000)

        # ── Step 12: Record metrics ───────────────────────────────────────
        total_time_ms = int((time.time() - start_time) * 1000)
        
        # Calculate schema recall (were target tables in rescored tables?)
        recall = True
        if plan:
            recall = all(t in schema_reason.tables for t in plan.tables)

        metric_record = QueryMetrics(
            query_id=query_id,
            session_id=session_id,
            schema_recall_at_5=recall,
            retrieval_latency_ms=latencies.get("retrieval_ms", 0),
            agent_steps_used=len(trace_steps),
            agent_budget_max=analysis.agent_budget.max_steps,
            sql_valid=sql_valid,
            sql_execution_success=execution_success,
            repair_triggered=repair_triggered,
            repair_succeeded=repair_succeeded,
            result_verdict=verdict,
            rows_returned=len(results),
            retrieval_ms=latencies.get("retrieval_ms", 0),
            planning_ms=latencies.get("planning_ms", 0),
            generation_ms=latencies.get("generation_ms", 0),
            execution_ms=latencies.get("execution_ms", 0),
            total_ms=total_time_ms
        )
        record_metrics(metric_record)

        save_turn(session_id, query, answer_text)

        # ── Step 13: Yield final answer event ─────────────────────────────
        yield f"event: answer\ndata: {safe_json({'answer': answer_text, 'sql': final_sql, 'results': results, 'metrics': metric_record.to_dict(), 'trace': trace_steps})}\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream")


# ──────────────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    print("🚀 Kinetic RAG Autonomous Server — v3.2 (Dimensional KPI Edition)")
    uvicorn.run(app, host="0.0.0.0", port=8000)
