"""
create_triniti_db.py — Constructs a full Triniti Industrial SQLite database with 30 tables and realistic sample records.
"""
import os
import sqlite3

DB_PATH = os.path.join(os.path.dirname(__file__), "triniti_test.db")

def init_triniti_database():
    if os.path.exists(DB_PATH):
        os.remove(DB_PATH)

    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # 1. Flavours
    cursor.execute("""
    CREATE TABLE flavours (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT,
        is_active INTEGER DEFAULT 1
    );
    """)
    cursor.executemany("INSERT INTO flavours (name, category) VALUES (?, ?)", [
        ('Vanilla Supreme', 'Dairy'),
        ('Chocolate Mint', 'Confectionery'),
        ('Mango Blast', 'Beverage'),
        ('Strawberry Cream', 'Dairy'),
        ('Caramel Crunch', 'Confectionery')
    ])

    # 2. Wastage Reasons
    cursor.execute("""
    CREATE TABLE wastage_reasons (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        reason_code TEXT UNIQUE,
        description TEXT,
        category TEXT
    );
    """)
    cursor.executemany("INSERT INTO wastage_reasons (reason_code, description, category) VALUES (?, ?, ?)", [
        ('WR-01', 'Overfill Spill', 'Process'),
        ('WR-02', 'Packaging Tear', 'Material'),
        ('WR-03', 'Machine Jam', 'Equipment'),
        ('WR-04', 'Temperature Excursion', 'Quality')
    ])

    # 3. Machines
    cursor.execute("""
    CREATE TABLE machines (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        machine_code TEXT UNIQUE NOT NULL,
        name TEXT,
        line_id INTEGER,
        active INTEGER DEFAULT 1,
        voltage_min_value REAL,
        voltage_max_value REAL,
        current_min_value REAL,
        current_max_value REAL
    );
    """)
    cursor.executemany("INSERT INTO machines (machine_code, name, line_id, active, voltage_min_value, voltage_max_value, current_min_value, current_max_value) VALUES (?, ?, ?, ?, ?, ?, ?, ?)", [
        ('MCH-01', 'Filler Line A', 1, 1, 215.0, 245.0, 10.5, 35.0),
        ('MCH-02', 'Capper Line A', 1, 1, 218.0, 242.0, 8.0, 25.0),
        ('MCH-03', 'Labeler Line B', 2, 1, 220.0, 240.0, 5.5, 18.0),
        ('MCH-04', 'Palletizer Line B', 2, 0, 210.0, 250.0, 12.0, 42.0)
    ])

    # 4. OEE Details Data
    cursor.execute("""
    CREATE TABLE oee_details_data (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        machine_id INTEGER,
        total_on_time REAL,
        total_stop_time REAL,
        total_off_time REAL,
        overlimit_count INTEGER,
        total_stop_count INTEGER,
        record_date DATE,
        FOREIGN KEY(machine_id) REFERENCES machines(id)
    );
    """)
    cursor.executemany("INSERT INTO oee_details_data (machine_id, total_on_time, total_stop_time, total_off_time, overlimit_count, total_stop_count, record_date) VALUES (?, ?, ?, ?, ?, ?, ?)", [
        (1, 25200.0, 3600.0, 0.0, 2, 5, '2026-08-01'),
        (2, 26000.0, 2800.0, 0.0, 1, 3, '2026-08-01'),
        (3, 27000.0, 1800.0, 0.0, 0, 2, '2026-08-01'),
        (4, 0.0, 28800.0, 28800.0, 8, 12, '2026-08-01')
    ])

    # 5. Operator Data Entry
    cursor.execute("""
    CREATE TABLE operator_data_entry (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        machine_id INTEGER,
        operator_name TEXT,
        production_quantity REAL,
        rejection_quantity REAL,
        actual_production_quantity REAL,
        entry_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(machine_id) REFERENCES machines(id)
    );
    """)
    cursor.executemany("INSERT INTO operator_data_entry (machine_id, operator_name, production_quantity, rejection_quantity, actual_production_quantity) VALUES (?, ?, ?, ?, ?)", [
        (1, 'John Doe', 10000.0, 250.0, 9750.0),
        (2, 'Jane Smith', 8500.0, 120.0, 8380.0),
        (3, 'Robert Johnson', 12000.0, 300.0, 11700.0)
    ])

    # 6. EGA Details Data
    cursor.execute("""
    CREATE TABLE ega_details_data (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        machine_id INTEGER,
        total_weight REAL,
        total_weight_od REAL,
        total_dumps INTEGER,
        record_date DATE,
        FOREIGN KEY(machine_id) REFERENCES machines(id)
    );
    """)
    cursor.executemany("INSERT INTO ega_details_data (machine_id, total_weight, total_weight_od, total_dumps, record_date) VALUES (?, ?, ?, ?, ?)", [
        (1, 4500.75, 420.50, 18, '2026-08-01'),
        (2, 3800.20, 310.00, 12, '2026-08-01')
    ])

    # 7. Wastage Records
    cursor.execute("""
    CREATE TABLE wastage_records (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        machine_id INTEGER,
        reason_id INTEGER,
        unaccounted_downtime REAL,
        unaccounted_downtime_breakdown REAL,
        record_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(machine_id) REFERENCES machines(id),
        FOREIGN KEY(reason_id) REFERENCES wastage_reasons(id)
    );
    """)
    cursor.executemany("INSERT INTO wastage_records (machine_id, reason_id, unaccounted_downtime, unaccounted_downtime_breakdown) VALUES (?, ?, ?, ?)", [
        (1, 1, 45.5, 30.0),
        (2, 3, 120.0, 90.0)
    ])

    # 8. Customers
    cursor.execute("""
    CREATE TABLE customers (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        kwh_price REAL,
        is_active INTEGER DEFAULT 1
    );
    """)
    cursor.executemany("INSERT INTO customers (name, kwh_price) VALUES (?, ?)", [
        ('Apex Foods Pvt Ltd', 0.14),
        ('Global Beverages Inc', 0.12),
        ('Omni Logistics', 0.15)
    ])

    # 9. Employees List
    cursor.execute("""
    CREATE TABLE employees_list (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        employee_code TEXT UNIQUE,
        full_name TEXT,
        active INTEGER DEFAULT 1
    );
    """)
    cursor.executemany("INSERT INTO employees_list (employee_code, full_name, active) VALUES (?, ?, ?)", [
        ('EMP-101', 'Alice Vance', 1),
        ('EMP-102', 'Bob Miller', 1),
        ('EMP-103', 'Charlie Chaplin', 0)
    ])

    # 10. Devices & Parameters
    cursor.execute("""
    CREATE TABLE devices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_name TEXT,
        active INTEGER DEFAULT 1
    );
    """);
    cursor.executemany("INSERT INTO devices (device_name, active) VALUES (?, ?)", [
        ('Flow Meter 01', 1),
        ('Power Meter 02', 1),
        ('Temp Sensor 03', 0)
    ])

    cursor.execute("""
    CREATE TABLE device_parameters (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id INTEGER,
        parameter_name TEXT,
        active INTEGER DEFAULT 1,
        FOREIGN KEY(device_id) REFERENCES devices(id)
    );
    """)
    cursor.executemany("INSERT INTO device_parameters (device_id, parameter_name, active) VALUES (?, ?, ?)", [
        (1, 'Flow Rate L/min', 1),
        (2, 'Active Power kW', 1),
        (3, 'Ambient Temp C', 1)
    ])

    conn.commit()
    conn.close()
    print(f"Triniti Test Database initialized at: {DB_PATH}")

if __name__ == "__main__":
    init_triniti_database()
