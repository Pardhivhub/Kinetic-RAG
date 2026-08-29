# server/pipeline/__init__.py — Sequential Pipeline Order

import pipeline.step01_db_connector as db_connector
import pipeline.step02_triage as triage
import pipeline.step03_memory as memory
import pipeline.step04_kpi_router as kpi_router
import pipeline.step05_schema_retriever as schema_retriever
import pipeline.step06_schema_agent as schema_agent
import pipeline.step07_query_planner as query_planner
import pipeline.step08_agent_loop as agent_loop
import pipeline.step09_sql_generator as sql_generator
import pipeline.step10_ast_validator as ast_validator
import pipeline.step11_db_executor as db_executor
import pipeline.step12_self_corrector as self_corrector
import pipeline.step13_result_checker as result_checker
import pipeline.step14_metrics as metrics
import pipeline.step15_formula_discoverer as formula_discoverer

# Direct symbol re-exports for clean imports
from pipeline.step01_db_connector import connect_database, introspect, compute_schema_hash, ConnectionInfo
from pipeline.step02_triage import triage, analyze_query, AgentBudget
from pipeline.step03_memory import save_turn, has_history, clear_session, get_history_text
from pipeline.step04_kpi_router import route_query, find_formula_match, build_template_sql
from pipeline.step05_schema_retriever import index_schema, retrieve_hybrid, cosine_rescore, _get_model
from pipeline.step06_schema_agent import reason_about_schema, SchemaReason
from pipeline.step07_query_planner import plan_query, QueryPlan
from pipeline.step08_agent_loop import run_agent_loop, run_agent_loop_with_error
from pipeline.step09_sql_generator import generate_sql
from pipeline.step10_ast_validator import validate_and_fix_sql
from pipeline.step11_db_executor import execute_safe
from pipeline.step12_self_corrector import repair_sql_loop
from pipeline.step13_result_checker import check_result_quality, interpret_result
from pipeline.step14_metrics import QueryMetrics, record_metrics, get_metrics_summary
from pipeline.step15_formula_discoverer import discover_candidate_formulas

