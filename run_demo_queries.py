import os
import json
import requests

API_URL = "http://localhost:8000"
DB_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "triniti_test.db"))

DEMO_QUESTIONS = [
    {
        "category": "Rule-Based KPI (Matched via Formula Rule)",
        "query": "Show OEE Availability"
    },
    {
        "category": "Freeform AI Query (NO Formula — Vector Search + Dynamic LLM)",
        "query": "Show machines on Line 1 where voltage is higher than 215"
    },
    {
        "category": "Freeform AI Filter (NO Formula — Dynamic LLM)",
        "query": "Show employees whose full name contains Alice"
    }
]

def run_demo():
    print("=" * 80)
    print("   FRESH BACKEND DEMO: RULE-BASED vs. FREEFORM AI DYNAMIC QUERIES")
    print("=" * 80)

    # 1. Connect fresh database & clear memory
    db_url = f"sqlite:///{DB_PATH}"
    requests.post(f"{API_URL}/memory/clear", json={"session_id": "demo_session"})
    conn_resp = requests.post(f"{API_URL}/connect", json={"db_url": db_url})
    
    if conn_resp.status_code == 200:
        print("✓ Connected to Triniti Database & Cleared Session Memory!\n")

    # 2. Run demo questions
    for idx, q in enumerate(DEMO_QUESTIONS, 1):
        category = q["category"]
        query = q["query"]

        print(f"--------------------------------------------------------------------------------")
        print(f"TEST {idx}: {category}")
        print(f"QUESTION: \"{query}\"")
        print(f"--------------------------------------------------------------------------------")

        resp = requests.post(f"{API_URL}/chat", json={"query": query, "session_id": "demo_session"})
        
        stages = []
        sql_used = ""
        results = []

        for line in resp.text.split("\n\n"):
            if "event: pipeline" in line:
                for l in line.split("\n"):
                    if l.startswith("data: "):
                        try:
                            d = json.loads(l.replace("data: ", ""))
                            if "stage" in d:
                                stages.append(d["stage"])
                        except Exception:
                            pass
            elif "event: answer" in line:
                for l in line.split("\n"):
                    if l.startswith("data: "):
                        try:
                            d = json.loads(l.replace("data: ", ""))
                            if "sql" in d:
                                sql_used = d["sql"]
                            if "results" in d:
                                results = d["results"]
                        except Exception:
                            pass

        print("💭 AI THOUGHT PROCESS / STEPS SHOWN IN UI:")
        for stage in stages:
            print(f"   • {stage}")

        print(f"\n⚡ GENERATED SQL:  {sql_used}")
        print(f"📊 RETURNED DATA:   {results}\n")

if __name__ == "__main__":
    run_demo()
