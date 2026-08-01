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
from pipeline.triage import triage
from pipeline.memory import resolve_query, save_turn, has_history, clear_session
from pipeline.schema_retriever import index_schema, retrieve_relevant_schema
from pipeline.kpi_router import find_formula_match, build_template_sql, has_dimensional_modifiers
from pipeline.sql_generator import generate_sql, format_kpi_context, format_relationships_context
from pipeline.ast_validator import validate_and_fix_sql
from pipeline.self_corrector import run_with_self_correction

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
        else:
            engine = create_engine(url)
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            state.db_url = url
            state.engine = engine
            if "postgresql" in url:
                state.dialect = "postgres"
            elif "mysql" in url:
                state.dialect = "mysql"
            else:
                state.dialect = "sqlite"
            state.refresh_schema()

        # Index schema into ChromaDB
        index_schema(state.schema_info, state.db_url)

        return {
            "status": "success",
            "message": f"Connected. {len(state.schema_info.get('tables', []))} tables indexed into ChromaDB.",
            "schema_info": state.schema_info,
            "rules": state.rules,
        }
    except Exception as e:
        print(f"[Connect Error] {e}")
        raise HTTPException(400, f"Failed to connect: {e}")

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


# ──────────────────────────────────────────────────────────────────────────────
# CHAT — Dimensional KPI + AI Pipeline
# ──────────────────────────────────────────────────────────────────────────────
@app.post("/chat")
async def chat(req: ChatRequest):
    query = req.query.strip()
    session_id = req.session_id
    model = state.selected_model

    def stream():
        # ── Step 1: Triage ────────────────────────────────────────────────
        triage_status, clarification_q, suggestions = triage(query)
        if triage_status == "NEEDS_CLARIFICATION":
            payload = {"question": clarification_q, "suggestions": suggestions}
            yield f"event: clarification\ndata: {safe_json(payload)}\n\n"
            return

        yield f"event: pipeline\ndata: {safe_json({'stage': '🧠 Analyzing your question...', 'status': 'active'})}\n\n"

        # ── Step 2: Memory / Dialogue Resolution ─────────────────────────
        if has_history(session_id):
            resolved_query = resolve_query(query, session_id, model_name=model)
            if resolved_query != query:
                resolved_clean = resolved_query.replace('"', "'")
                yield f"event: pipeline\ndata: {safe_json({'stage': '💡 Context resolved: ' + resolved_clean, 'status': 'done'})}\n\n"
        else:
            resolved_query = query

        # ── Step 3: KPI Router (template-first) ───────────────────────────
        formulas = state.rules.get("formulas", {})
        kpi_match = find_formula_match(resolved_query, formulas)
        is_dimensional = has_dimensional_modifiers(resolved_query)

        initial_sql = None
        source = "Freeform AI Search"

        # If simple scalar query with no grouping/filtering modifiers, use template directly
        if kpi_match and not is_dimensional:
            metric_name, formula_data = kpi_match
            formula_expr = formula_data.get("formula", "")
            initial_sql = build_template_sql(formula_data, dialect=state.dialect)
            source = f"KPI Rule: {metric_name}"
            yield f"event: pipeline\ndata: {safe_json({'stage': f'📐 Applied Business Rule: {metric_name} ({formula_expr})', 'status': 'done'})}\n\n"

        if not initial_sql:
            # ── Step 4: Schema & Formula Retrieval for LLM ─────────────
            if kpi_match and is_dimensional:
                metric_name, formula_data = kpi_match
                yield f"event: pipeline\ndata: {safe_json({'stage': f'📐 Applying Business Rule {metric_name} with custom grouping & filters...', 'status': 'active'})}\n\n"
            else:
                yield f"event: pipeline\ndata: {safe_json({'stage': '🔍 Searching database schema via ChromaDB AI...', 'status': 'active'})}\n\n"

            schema_ctx = retrieve_relevant_schema(resolved_query, top_k=8)
            if not schema_ctx:
                schema_ctx = "\n".join(
                    f"Table: {t['name']} | Columns: {', '.join(c['name'] for c in t.get('columns', []))}"
                    for t in state.schema_info.get("tables", [])[:10]
                )

            kpi_ctx = format_kpi_context(formulas)
            rel_ctx = format_relationships_context(state.rules.get("relationships", []))

            # ── Step 5: LangChain LLM SQL Generation ──────────────────────
            yield f"event: pipeline\ndata: {safe_json({'stage': '⚡ Generating custom SQL query with grouping & time filters...', 'status': 'active'})}\n\n"
            try:
                initial_sql = generate_sql(
                    question=resolved_query,
                    schema_context=schema_ctx,
                    kpi_formulas=kpi_ctx,
                    relationships=rel_ctx,
                    dialect=state.dialect,
                    model_name=model,
                )
            except Exception as e:
                yield f"event: error\ndata: {safe_json({'message': f'AI generation error: {e}. Ensure Ollama is running.'})}\n\n"
                return

        # ── Step 6+7: Self-Correcting Execution ────────────────────────────
        yield f"event: pipeline\ndata: {safe_json({'stage': '🛡️ Verifying data safety & executing query...', 'status': 'active'})}\n\n"

        final_sql, results, attempt_log = run_with_self_correction(
            initial_sql=initial_sql,
            question=resolved_query,
            schema_info=state.schema_info,
            engine=state.engine,
            dialect=state.dialect,
            model_name=model,
        )

        if not results and "✓" not in " ".join(attempt_log):
            yield f"event: error\ndata: {safe_json({'message': 'Unable to retrieve matching records from database.', 'sql': final_sql})}\n\n"
            return

        # ── Step 8: Save to Memory & Respond ──────────────────────────────
        row_count = len(results)
        answer_text = (
            f"Retrieved **{row_count} record{'s' if row_count != 1 else ''}** ({source})."
            + (f"\n\n*Context resolved:* \"{resolved_query}\"" if resolved_query != query else "")
        )
        save_turn(session_id, query, answer_text)

        # ── Stream Answer ──────────────────────────────────────────────────
        yield f"event: answer\ndata: {safe_json({'answer': answer_text, 'sql': final_sql, 'results': results})}\n\n"

    return StreamingResponse(stream(), media_type="text/event-stream")


# ──────────────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    print("🚀 Kinetic RAG Autonomous Server — v3.2 (Dimensional KPI Edition)")
    uvicorn.run(app, host="0.0.0.0", port=8000)
