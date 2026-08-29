"""
state.py — Shared application state: DB engine, schema, rules, ChromaDB collection.
"""
import os
from typing import Dict, Any, List, Optional
from sqlalchemy import create_engine, inspect, text
from pipeline.step01_db_connector import connect_database, introspect, compute_schema_hash, ConnectionInfo


class SystemState:
    def __init__(self):
        self.connections: Dict[str, ConnectionInfo] = {}
        self.active_connection_id: str = "default"
        
        self.db_url: Optional[str] = None
        self.engine: Optional[Any] = None
        self.dialect: str = "sqlite"
        self.schema_info: Dict[str, Any] = {"tables": []}
        
        self.selected_model: str = "llama3.2:3b"
        self.rules: Dict[str, Any] = {"formulas": {}, "relationships": []}
        self.system_prompt: str = (
            "You are Kinetic RAG, a specialized Text-to-SQL AI for industrial and enterprise databases."
        )
        self.chroma_collection = None  # set by schema_retriever after connect
        self._init_default_sqlite()

    def get_active(self) -> Optional[ConnectionInfo]:
        return self.connections.get(self.active_connection_id)

    def switch(self, conn_id: str) -> None:
        if conn_id not in self.connections:
            raise ValueError(f"Connection '{conn_id}' is not registered.")
        self.active_connection_id = conn_id
        conn_info = self.connections[conn_id]
        self.db_url = conn_info.db_url
        self.engine = conn_info.engine
        self.dialect = conn_info.dialect
        self.schema_info = conn_info.schema_info
        self.auto_discover_rules()

    def register(self, db_url: str, conn_id: Optional[str] = None) -> str:
        if not conn_id:
            conn_id = f"db_{str(abs(hash(db_url)))[:8]}"
        conn_info = connect_database(db_url, connection_id=conn_id)
        self.connections[conn_id] = conn_info
        return conn_id

    # ------------------------------------------------------------------
    def _init_default_sqlite(self):
        db_path = os.path.join(os.path.dirname(__file__), "..", "kinetic_sample.db")
        abs_db_path = os.path.abspath(db_path)
        default_url = f"sqlite:///{abs_db_path}"
        
        # Make sure tables exist
        temp_engine = create_engine(default_url)
        with temp_engine.connect() as conn:
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    username TEXT UNIQUE NOT NULL,
                    email TEXT UNIQUE NOT NULL,
                    full_name TEXT,
                    active INTEGER DEFAULT 1,
                    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
                );
            """))
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS orders (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    user_id INTEGER,
                    total_amount REAL,
                    status TEXT,
                    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                    FOREIGN KEY(user_id) REFERENCES users(id)
                );
            """))
            conn.execute(text("""
                CREATE TABLE IF NOT EXISTS products (
                    id INTEGER PRIMARY KEY AUTOINCREMENT,
                    name TEXT NOT NULL,
                    category TEXT,
                    price REAL,
                    stock_quantity INTEGER
                );
            """))
            conn.commit()
            count = conn.execute(text("SELECT COUNT(*) FROM users")).scalar()
            if count == 0:
                conn.execute(text("""
                    INSERT INTO users (username, email, full_name, active) VALUES
                    ('alice','alice@ex.com','Alice Smith',1),
                    ('bob','bob@ex.com','Bob Jones',1),
                    ('charlie','charlie@ex.com','Charlie Brown',0),
                    ('diana','diana@ex.com','Diana Prince',1);
                """))
                conn.execute(text("""
                    INSERT INTO orders (user_id, total_amount, status) VALUES
                    (1,150.50,'completed'),(1,89.99,'completed'),
                    (2,299.00,'pending'),(4,45.00,'completed');
                """))
                conn.execute(text("""
                    INSERT INTO products (name, category, price, stock_quantity) VALUES
                    ('Pro Laptop 15','Electronics',1299.99,45),
                    ('Ergonomic Chair','Furniture',249.50,120),
                    ('Wireless Mouse','Electronics',29.99,300),
                    ('Desk Lamp','Furniture',39.99,85);
                """))
                conn.commit()
        
        # Connect and register as default
        self.register(default_url, "default")
        self.switch("default")

    # ------------------------------------------------------------------
    def refresh_schema(self):
        active = self.get_active()
        if active and active.engine == self.engine:
            engine = active.engine
            dialect = active.dialect
        else:
            if not self.engine:
                return
            engine = self.engine
            dialect = self.dialect
        try:
            schema_info = introspect(engine, dialect)
            if active and active.engine == self.engine:
                active.schema_info = schema_info
                active.schema_hash = compute_schema_hash(schema_info)
            self.schema_info = schema_info
            self.auto_discover_rules()
        except Exception as e:
            print(f"[Schema Error] {e}")


    # ------------------------------------------------------------------
    def auto_discover_rules(self):
        """Schema-driven KPI formula discovery — no hardcoded table/column names."""
        formulas: Dict[str, Any] = {}
        relationships: List[Dict[str, Any]] = []

        tables = self.schema_info.get("tables", [])
        table_map = {t["name"]: [c["name"] for c in t.get("columns", [])] for t in tables}

        for table in tables:
            tname = table["name"]
            cols = [c["name"] for c in table.get("columns", [])]
            cols_set = set(c.lower() for c in cols)
            clean = tname.replace("_", " ").title()

            # --- Row count
            formulas[f"Total {clean}"] = {
                "formula": "COUNT(*)",
                "table": tname,
                "aliases": [f"{tname} count", f"number of {tname}"]
            }

            # --- Domain composite KPIs (OEE, Wastage, Quality)
            if {"total_on_time", "total_stop_time"}.issubset(cols_set):
                formulas["OEE Availability (%)"] = {
                    "formula": "ROUND(SUM(total_on_time)*100.0/NULLIF(SUM(total_on_time+total_stop_time),0),2)",
                    "table": tname,
                    "aliases": ["oee", "oee percentage", "oee availability", "availability rate", "uptime percentage"]
                }
                formulas["Total Stop Time Hours"] = {
                    "formula": "ROUND(SUM(total_stop_time)/3600.0,2)",
                    "table": tname,
                    "aliases": ["downtime hours", "stop time"]
                }

            if {"production_quantity", "rejection_quantity"}.issubset(cols_set):
                formulas["Rejection / Wastage Rate (%)"] = {
                    "formula": "ROUND(SUM(rejection_quantity)*100.0/NULLIF(SUM(production_quantity),0),2)",
                    "table": tname,
                    "aliases": ["wastage rate", "rejection rate", "scrap rate"]
                }
                formulas["Production Quality Yield (%)"] = {
                    "formula": "ROUND(SUM(actual_production_quantity)*100.0/NULLIF(SUM(production_quantity),0),2)",
                    "table": tname,
                    "aliases": ["quality yield", "first pass yield", "production efficiency"]
                }

            # --- Column-level rules
            for col in cols:
                col_l = col.lower()
                if col_l in ("id", "created_at", "updated_at"):
                    continue

                # Sensor / rate values → AVG only
                if any(k in col_l for k in ("voltage", "current", "kwh_price", "temp", "speed", "rate", "grammage")):
                    formulas[f"Avg {col_l.replace('_',' ').title()} ({clean})"] = {
                        "formula": f"ROUND(AVG({col}),2)",
                        "table": tname,
                        "aliases": [f"avg {col_l}", f"mean {col_l}"]
                    }

                # Quantities / financial → SUM + AVG
                elif any(k in col_l for k in ("amount", "quantity", "weight", "dumps", "revenue", "cost", "budget", "price", "downtime", "stop_time", "on_time", "off_time", "stop_count")):
                    formulas[f"Total {col_l.replace('_',' ').title()} ({clean})"] = {
                        "formula": f"SUM({col})",
                        "table": tname,
                        "aliases": [f"total {col_l}", f"sum of {col_l}"]
                    }

                # Active flag
                elif col_l in ("is_active", "active"):
                    formulas[f"Active {clean}"] = {
                        "formula": f"COUNT(CASE WHEN {col}=1 THEN 1 END)",
                        "table": tname,
                        "aliases": [f"active {tname}"]
                    }

                # Status column
                elif col_l == "status":
                    formulas[f"Completed {clean}"] = {
                        "formula": f"COUNT(CASE WHEN LOWER({col})='completed' THEN 1 END)",
                        "table": tname,
                        "aliases": [f"finished {tname}"]
                    }

                # FK relationship detection
                if col_l.endswith("_id") and col_l != "id":
                    base = col_l[:-3]
                    for tgt in table_map:
                        if tgt.lower() in (base, f"{base}s") and "id" in table_map[tgt]:
                            relationships.append({
                                "from_table": tname,
                                "from_column": col,
                                "to_table": tgt,
                                "to_column": "id",
                                "description": f"Auto-discovered: {tname}.{col} → {tgt}.id"
                            })

        self.rules["formulas"] = formulas
        self.rules["relationships"] = relationships


# Singleton
state = SystemState()
