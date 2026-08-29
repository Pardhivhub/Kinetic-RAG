"""
tests/test_formula_discoverer.py — Automated Test Suite for Formula Discovery Agent
"""
import sys
import os
import sqlite3

# Ensure server module can be imported
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "server"))

from pipeline.step01_db_connector import introspect, connect_database
from pipeline.step15_formula_discoverer import discover_candidate_formulas, _validate_formula_ast

def test_ast_validation():
    print("Testing sqlglot AST validation guard...")
    assert _validate_formula_ast("AVG(price * quantity)", "orders") == True
    assert _validate_formula_ast("SUM(actual_qty) / SUM(target_qty)", "production") == True
    assert _validate_formula_ast("INVALID SQL SYNTAX (((", "orders") == False
    print("✅ AST validation guard test passed!")

def test_discovery_kinetic_db():
    db_path = os.path.join(os.path.dirname(__file__), "..", "kinetic_sample.db")
    if not os.path.exists(db_path):
        print(f"Skipping test_discovery_kinetic_db (file not found: {db_path})")
        return

    print(f"\nIntrospecting {db_path}...")
    conn_info = connect_database(f"sqlite:///{db_path}")
    schema_info = introspect(conn_info.engine, conn_info.dialect)



    print("Running Formula Discovery Agent...")
    candidates = discover_candidate_formulas(schema_info, model_name="llama3.2:3b", dialect="sqlite")
    
    print(f"Found {len(candidates)} candidate formulas:")
    for metric, data in candidates.items():
        print(f"  • {metric}: {data['formula']} (Table: {data['table']})")
    
    assert isinstance(candidates, dict)
    print("✅ Kinetic DB discovery test passed!")

def test_discovery_triniti_db():
    db_path = os.path.join(os.path.dirname(__file__), "..", "triniti_test.db")
    if not os.path.exists(db_path):
        print(f"Skipping test_discovery_triniti_db (file not found: {db_path})")
        return

    print(f"\nIntrospecting {db_path}...")
    conn_info = connect_database(f"sqlite:///{db_path}")
    schema_info = introspect(conn_info.engine, conn_info.dialect)

    print("Running Formula Discovery Agent on Triniti DB...")
    candidates = discover_candidate_formulas(schema_info, model_name="llama3.2:3b", dialect="sqlite")
    
    print(f"\nFound {len(candidates)} candidate formulas for Triniti DB:")
    for metric, data in candidates.items():
        print(f"  • {metric}: {data['formula']} (Table: {data['table']})")
    
    assert isinstance(candidates, dict)
    print("✅ Triniti DB discovery test passed!")

if __name__ == "__main__":
    test_ast_validation()
    test_discovery_kinetic_db()
    test_discovery_triniti_db()

