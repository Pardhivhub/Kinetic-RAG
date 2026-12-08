"""
server/pipeline/db_connector.py — Dynamic DB introspection, connection establishment, and schema hashing/drift detection.
"""
import hashlib
import json
from dataclasses import dataclass, asdict
from datetime import datetime
from typing import Dict, Any, List, Optional
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Engine

@dataclass
class ConnectionInfo:
    connection_id: str
    db_url: str
    engine: Engine
    dialect: str          # "sqlite" | "postgres" | "mysql"
    schema_info: dict     # full introspected schema
    schema_hash: str      # hash for drift detection
    connected_at: datetime

    def to_dict(self) -> dict:
        d = asdict(self)
        # remove engine from serialization
        d.pop("engine", None)
        if isinstance(d["connected_at"], datetime):
            d["connected_at"] = d["connected_at"].isoformat()
        return d

def detect_dialect(db_url: str) -> str:
    db_url_lower = db_url.lower()
    if "postgresql" in db_url_lower or "postgres://" in db_url_lower:
        return "postgres"
    elif "mysql" in db_url_lower:
        return "mysql"
    else:
        return "sqlite"

def compute_schema_hash(schema_info: dict) -> str:
    """Computes a stable hash of the schema info dict to detect schema changes."""
    schema_str = json.dumps(schema_info, sort_keys=True)
    return hashlib.sha256(schema_str.encode("utf-8")).hexdigest()

def introspect(engine: Engine, dialect: str) -> dict:
    """
    Performs full introspection of database schema.
    Returns schema_info dictionary containing tables, columns, primary keys, foreign keys, unique constraints, and views.
    """
    inspector = inspect(engine)
    tables_list = []
    relationships = []

    # Get both tables and views
    try:
        table_names = inspector.get_table_names()
    except Exception as e:
        print(f"[Introspect] Error fetching table names: {e}")
        table_names = []

    try:
        view_names = inspector.get_view_names()
    except Exception as e:
        print(f"[Introspect] Error fetching view names: {e}")
        view_names = []

    all_table_likes = [(t, False) for t in table_names] + [(v, True) for v in view_names]

    for name, is_view in all_table_likes:
        columns_info = []
        try:
            cols = inspector.get_columns(name)
        except Exception as e:
            print(f"[Introspect] Error fetching columns for {name}: {e}")
            cols = []

        for col in cols:
            columns_info.append({
                "name": col["name"],
                "type": str(col["type"]),
                "nullable": col.get("nullable", True),
                "default": str(col.get("default")) if col.get("default") is not None else None
            })

        # Primary Key
        pk_info = []
        try:
            pk_constraint = inspector.get_pk_constraint(name)
            if pk_constraint and "constrained_columns" in pk_constraint:
                pk_info = pk_constraint["constrained_columns"]
        except Exception as e:
            print(f"[Introspect] Error fetching PK for {name}: {e}")

        # Unique Constraints
        unique_info = []
        try:
            unique_constraints = inspector.get_unique_constraints(name)
            for uc in unique_constraints:
                unique_info.append({
                    "name": uc.get("name"),
                    "columns": uc.get("column_names", [])
                })
        except Exception as e:
            print(f"[Introspect] Error fetching unique constraints for {name}: {e}")

        # Row count estimate (SELECT COUNT(*) with a timeout or quick limit)
        row_count = 0
        if not is_view:
            try:
                with engine.connect() as conn:
                    # Execute simple count query
                    row_count = conn.execute(text(f"SELECT COUNT(*) FROM {name}")).scalar() or 0
            except Exception as e:
                print(f"[Introspect] Error counting rows in table {name}: {e}")

        # Foreign Keys
        fks_info = []
        foreign_key_constraints = []
        try:
            fks = inspector.get_foreign_keys(name)
            for fk in fks:
                referred_table = fk["referred_table"]
                constrained_cols = fk["constrained_columns"]
                referred_cols = fk["referred_columns"]
                if referred_table and constrained_cols and len(constrained_cols) == len(referred_cols):
                    foreign_key_constraints.append({
                        "columns": constrained_cols,
                        "referred_table": referred_table,
                        "referred_columns": referred_cols,
                    })
                
                # Add to local columns' metadata
                for c_col, r_col in zip(constrained_cols, referred_cols):
                    fks_info.append({
                        "column": c_col,
                        "referred_table": referred_table,
                        "referred_column": r_col
                    })
                    # Add to global relationships list for prompt & schema reasoner
                    relationships.append({
                        "from_table": name,
                        "from_column": c_col,
                        "to_table": referred_table,
                        "to_column": r_col,
                        "description": f"FK constraint: {name}.{c_col} -> {referred_table}.{r_col}"
                    })
        except Exception as e:
            print(f"[Introspect] Error fetching FKs for {name}: {e}")

        tables_list.append({
            "name": name,
            "is_view": is_view,
            "columns": columns_info,
            "primary_key": pk_info,
            "foreign_keys": fks_info,
            "foreign_key_constraints": foreign_key_constraints,
            "unique_constraints": unique_info,
            "estimated_rows": row_count
        })

    # Deduplicate relationships
    unique_rels = []
    seen_rels = set()
    for rel in relationships:
        key = (rel["from_table"], rel["from_column"], rel["to_table"], rel["to_column"])
        if key not in seen_rels:
            seen_rels.add(key)
            unique_rels.append(rel)

    return {
        "tables": tables_list,
        "relationships": unique_rels
    }

def connect_database(db_url: str, connection_id: str = "default") -> ConnectionInfo:
    """Connects to database, runs introspection, and returns ConnectionInfo."""
    dialect = detect_dialect(db_url)
    engine = create_engine(db_url)

    # Test connection
    with engine.connect() as conn:
        conn.execute(text("SELECT 1"))

    schema_info = introspect(engine, dialect)
    schema_hash = compute_schema_hash(schema_info)

    return ConnectionInfo(
        connection_id=connection_id,
        db_url=db_url,
        engine=engine,
        dialect=dialect,
        schema_info=schema_info,
        schema_hash=schema_hash,
        connected_at=datetime.utcnow()
    )
