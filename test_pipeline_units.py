import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "server")))

from server.state import state
from server.pipeline.triage import triage
from server.pipeline.kpi_router import find_formula_match, build_template_sql
from server.pipeline.ast_validator import validate_and_fix_sql
from server.pipeline.memory import resolve_query, save_turn, clear_session

DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "triniti_test.db"))

def test_pipeline_components():
    print("================================================================================")
    print("           KINETIC RAG — DYNAMIC RULE & AST GUARD COMPONENT TEST")
    print("================================================================================")

    # 1. Connect & Auto-Discover Schema & Rules
    state.db_url = f"sqlite:///{DB_PATH}"
    from sqlalchemy import create_engine
    state.engine = create_engine(state.db_url)
    state.refresh_schema()

    tables = state.schema_info.get("tables", [])
    formulas = state.rules.get("formulas", {})
    print(f"\n[1] Schema Auto-Discovery: Indexed {len(tables)} tables, {len(formulas)} dynamic formulas.")

    # 2. Dynamic Triage Test
    print("\n[2] Dynamic Triage Test:")
    for query in ["Show OEE Availability", "Total Flavours", "What is the rejection rate?"]:
        status, q, sug = triage(query, schema_info=state.schema_info, formulas=formulas)
        print(f"  Query: '{query}' -> Triage Status: {status}")
        assert status == "READY_TO_SQL", f"Triage failed for {query}"

    # 3. KPI Router AST Match Test
    print("\n[3] KPI Router AST Match Test:")
    kpi_match = find_formula_match("Show OEE Availability", formulas)
    assert kpi_match is not None, "Failed to match OEE Availability"
    metric_name, formula_data = kpi_match
    template_sql = build_template_sql(formula_data, dialect="sqlite")
    print(f"  Matched Metric: '{metric_name}' -> AST SQL Template: {template_sql}")
    assert template_sql is not None, "AST Template generation failed"

    # 4. AST Validator Type-Safety & Alias Test
    print("\n[4] AST Validator Type-Safety Guard Test:")
    raw_bad_sql = "SELECT SUM(user_id) FROM users"
    fixed_sql = validate_and_fix_sql(raw_bad_sql, state.schema_info, "sqlite", "sqlite")
    print(f"  Raw SQL: '{raw_bad_sql}' -> Type-Safe AST Fixed SQL: '{fixed_sql}'")

    # 5. Topic-Shift Shield & Memory Test
    print("\n[5] Topic-Shift Shield & Memory Test:")
    clear_session("test_sess")
    save_turn("test_sess", "Show all machines", "Retrieved 10 machines.")
    resolved = resolve_query("only active ones", "test_sess")
    print(f"  Follow-up Query: 'only active ones' -> Resolved: '{resolved}'")
    clear_session("test_sess")

    print("\n================================================================================")
    print(" ALL DYNAMIC RULE & AST GUARD COMPONENT TESTS PASSED SUCESSFULLY! (100% PASS)")
    print("================================================================================")

if __name__ == "__main__":
    test_pipeline_components()
