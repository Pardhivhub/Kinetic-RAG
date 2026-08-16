import os
import sys
import json
from fastapi.testclient import TestClient

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "server")))

from server.main import app, state

DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "triniti_test.db"))

TEST_CASES = [
    {
        "name": "1. Simple Row Count (Flavours)",
        "query": "Total Flavours",
        "expected_min_rows": 1
    },
    {
        "name": "2. Simple Row Count (Machines)",
        "query": "Total Machines",
        "expected_min_rows": 1
    },
    {
        "name": "3. OEE Availability % KPI",
        "query": "Show OEE Availability",
        "expected_min_rows": 1
    },
    {
        "name": "4. Wastage Rejection Rate % KPI",
        "query": "What is the rejection rate?",
        "expected_min_rows": 1
    },
    {
        "name": "5. Active Machines Count KPI",
        "query": "Active machines count",
        "expected_min_rows": 1
    },
    {
        "name": "6. Average Min Voltage Telemetry",
        "query": "Average Voltage Min Value (Machines)",
        "expected_min_rows": 1
    },
    {
        "name": "7. Unaccounted Downtime Total",
        "query": "Total Unaccounted Downtime (Wastage_Records)",
        "expected_min_rows": 1
    },
    {
        "name": "8. Customer kWh Price Average",
        "query": "Average Kwh Price (Customers)",
        "expected_min_rows": 1
    },
    {
        "name": "9. Production Quantity Query",
        "query": "Show production quantity for operator data entry",
        "expected_min_rows": 1
    },
    {
        "name": "10. Multi-turn Follow-up Resolution",
        "query": "only active ones",
        "session_id": "test_session_multiturn",
        "setup_query": "Show all machines",
        "expected_min_rows": 1
    }
]

def run():
    client = TestClient(app)
    db_url = f"sqlite:///{DB_PATH}"
    print(f"Connecting to: {db_url}")

    res = client.post("/connect", json={"db_url": db_url})
    assert res.status_code == 200, f"Connect failed: {res.text}"
    print(f"Connected successfully! Indexed {len(state.schema_info['tables'])} tables.")

    print("\n" + "=" * 80)
    print(f"{'TEST NAME':<40} | {'STATUS':<12} | {'ROWS':<6} | {'RESULT'}")
    print("=" * 80)

    passed_count = 0
    for idx, test in enumerate(TEST_CASES):
        name = test["name"]
        query = test["query"]
        session_id = test.get("session_id", f"session_{idx}")

        if test.get("setup_query"):
            client.post("/chat", json={"query": test["setup_query"], "session_id": session_id})

        resp = client.post("/chat", json={"query": query, "session_id": session_id})
        if resp.status_code != 200:
            print(f"{name:<40} | {'HTTP ERR':<12} | {'0':<6} | ❌ FAIL")
            continue

        sql_used = ""
        results = []
        events = resp.text.split("\n\n")
        for ev in events:
            lines = ev.split("\n")
            for l in lines:
                if l.startswith("data: "):
                    try:
                        payload = json.loads(l.replace("data: ", ""))
                        if "sql" in payload and payload["sql"]:
                            sql_used = payload["sql"]
                        if "results" in payload and payload["results"]:
                            results = payload["results"]
                    except Exception:
                        pass

        row_count = len(results)
        passed = row_count >= test["expected_min_rows"]
        if passed:
            passed_count += 1
            print(f"{name:<40} | {'SUCCESS':<12} | {row_count:<6} | ✓ PASSED")
        else:
            print(f"{name:<40} | {'FAILED':<12} | {row_count:<6} | ❌ FAILED")

    print("=" * 80)
    total = len(TEST_CASES)
    print(f"Final Score: {passed_count}/{total} Passed ({(passed_count/total)*100:.1f}%)")

if __name__ == "__main__":
    run()
