import sys
from pathlib import Path

import pytest
from sqlalchemy import create_engine, text

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "server"))

from pipeline.step01_db_connector import introspect
from pipeline.step10_ast_validator import SQLValidationError, validate_and_fix_sql


@pytest.fixture
def schema():
    engine = create_engine("sqlite://")
    with engine.begin() as connection:
        for statement in (
            "CREATE TABLE customers (id INTEGER PRIMARY KEY, region TEXT)",
            """CREATE TABLE orders (
                id INTEGER PRIMARY KEY,
                customer_id INTEGER REFERENCES customers(id),
                reviewer_id INTEGER REFERENCES customers(id),
                status TEXT
            )""",
            "CREATE TABLE regions (id INTEGER PRIMARY KEY, region TEXT)",
            "CREATE TABLE invoices (tenant INT, number INT, PRIMARY KEY (tenant, number))",
            """CREATE TABLE invoice_lines (
                tenant INT, invoice_num INT, line INT,
                FOREIGN KEY (tenant, invoice_num) REFERENCES invoices (tenant, number)
            )""",
        ):
            connection.execute(text(statement))
    yield introspect(engine, "sqlite")
    engine.dispose()


@pytest.mark.parametrize("query", [
    "SELECT o.id FROM orders o JOIN customers c ON c.id = o.customer_id",
    "SELECT o.id FROM customers c JOIN orders o ON o.reviewer_id = c.id AND o.status = 'open'",
    "SELECT o.id FROM orders o JOIN (SELECT id FROM customers) c ON o.customer_id = c.id",
    "SELECT o.id FROM orders o JOIN customers c ON c.id = o.customer_id JOIN regions r ON c.region = r.region",
    "SELECT l.line FROM invoice_lines l JOIN invoices i ON (l.tenant = i.tenant AND i.number = l.invoice_num)",
])
def test_accepts_valid_and_unconstrained_joins(schema, query):
    assert validate_and_fix_sql(query, schema).endswith("LIMIT 500")


def test_rejects_existing_columns_that_do_not_follow_either_declared_key(schema):
    query = "SELECT o.id FROM orders o JOIN customers c ON o.id = c.id"
    with pytest.raises(SQLValidationError) as error:
        validate_and_fix_sql(query, schema)
    assert "customers.id = orders.customer_id" in str(error.value)
    assert "customers.id = orders.reviewer_id" in str(error.value)


def test_rejects_using_unrelated_common_id(schema):
    with pytest.raises(SQLValidationError, match="declared foreign key"):
        validate_and_fix_sql("SELECT id FROM orders JOIN customers USING (id)", schema)


def test_rejects_partial_composite_key(schema):
    query = "SELECT l.line FROM invoice_lines l JOIN invoices i ON l.tenant = i.tenant"
    with pytest.raises(SQLValidationError, match="invoice_lines.invoice_num = invoices.number"):
        validate_and_fix_sql(query, schema)


def test_checks_joins_inside_ctes(schema):
    query = """WITH active_orders AS (
        SELECT o.id FROM orders o JOIN customers c ON o.id = c.id
    ) SELECT id FROM active_orders"""
    with pytest.raises(SQLValidationError, match="declared foreign key"):
        validate_and_fix_sql(query, schema)


def test_supports_legacy_flat_relationships(schema):
    for table in schema["tables"]:
        table.pop("foreign_key_constraints")
    with pytest.raises(SQLValidationError, match="declared foreign key"):
        validate_and_fix_sql("SELECT o.id FROM orders o JOIN customers c ON o.id = c.id", schema)
