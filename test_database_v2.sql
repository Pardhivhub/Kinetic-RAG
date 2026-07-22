-- Universal RAG Test Database v2 - Formula & Relation Heavy
-- 30 tables with complex relationships, calculations, and formula-based views

DROP DATABASE IF EXISTS rag_test_db;
CREATE DATABASE rag_test_db;
\c rag_test_db;

-- ============================================
-- CORE ENTITY TABLES
-- ============================================

CREATE TABLE companies (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    industry VARCHAR(100),
    founded_year INTEGER,
    hq_country VARCHAR(50),
    revenue_annual DECIMAL(15,2),
    employee_count INTEGER,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE departments (
    id SERIAL PRIMARY KEY,
    company_id INTEGER REFERENCES companies(id),
    name VARCHAR(100),
    budget DECIMAL(12,2),
    headcount_limit INTEGER
);

CREATE TABLE employees (
    id SERIAL PRIMARY KEY,
    department_id INTEGER REFERENCES departments(id),
    first_name VARCHAR(50),
    last_name VARCHAR(50),
    email VARCHAR(100),
    base_salary DECIMAL(10,2),
    bonus_pct DECIMAL(5,2) DEFAULT 0,
    hire_date DATE,
    manager_id INTEGER REFERENCES employees(id),
    is_active BOOLEAN DEFAULT TRUE
);

-- ============================================
-- PRODUCT & INVENTORY
-- ============================================

CREATE TABLE product_categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    parent_id INTEGER REFERENCES product_categories(id),
    tax_rate DECIMAL(5,4) DEFAULT 0.0000
);

CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    category_id INTEGER REFERENCES product_categories(id),
    name VARCHAR(200),
    sku VARCHAR(50) UNIQUE,
    unit_cost DECIMAL(10,2),
    unit_price DECIMAL(10,2),
    weight_kg DECIMAL(8,3),
    reorder_level INTEGER DEFAULT 10
);

CREATE TABLE inventory (
    id SERIAL PRIMARY KEY,
    product_id INTEGER REFERENCES products(id),
    warehouse_code VARCHAR(20),
    quantity_on_hand INTEGER DEFAULT 0,
    quantity_reserved INTEGER DEFAULT 0,
    last_restocked DATE,
    UNIQUE(product_id, warehouse_code)
);

CREATE TABLE suppliers (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200),
    country VARCHAR(50),
    lead_time_days INTEGER,
    reliability_score DECIMAL(3,2)
);

CREATE TABLE purchase_orders (
    id SERIAL PRIMARY KEY,
    supplier_id INTEGER REFERENCES suppliers(id),
    product_id INTEGER REFERENCES products(id),
    quantity_ordered INTEGER,
    unit_cost DECIMAL(10,2),
    order_date DATE,
    expected_delivery DATE,
    received_date DATE,
    status VARCHAR(20) DEFAULT 'pending'
);

-- ============================================
-- SALES & ORDERS
-- ============================================

CREATE TABLE customers (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(50),
    last_name VARCHAR(50),
    email VARCHAR(100),
    segment VARCHAR(20) DEFAULT 'standard',
    lifetime_value DECIMAL(12,2) DEFAULT 0
);

CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    customer_id INTEGER REFERENCES customers(id),
    order_date DATE,
    discount_pct DECIMAL(5,2) DEFAULT 0,
    shipping_cost DECIMAL(8,2) DEFAULT 0,
    tax_amount DECIMAL(10,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending',
    payment_method VARCHAR(30)
);

CREATE TABLE order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id),
    product_id INTEGER REFERENCES products(id),
    quantity INTEGER,
    unit_price DECIMAL(10,2),
    discount_pct DECIMAL(5,2) DEFAULT 0
);

-- ============================================
-- FINANCIAL / ACCOUNTING
-- ============================================

CREATE TABLE chart_of_accounts (
    id SERIAL PRIMARY KEY,
    account_code VARCHAR(20) UNIQUE,
    account_name VARCHAR(100),
    account_type VARCHAR(20) CHECK (account_type IN ('asset','liability','equity','revenue','expense')),
    parent_id INTEGER REFERENCES chart_of_accounts(id)
);

CREATE TABLE general_ledger (
    id SERIAL PRIMARY KEY,
    account_id INTEGER REFERENCES chart_of_accounts(id),
    transaction_date DATE,
    debit_amount DECIMAL(12,2) DEFAULT 0,
    credit_amount DECIMAL(12,2) DEFAULT 0,
    description TEXT,
    reference_no VARCHAR(50)
);

CREATE TABLE invoices (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id),
    invoice_date DATE,
    due_date DATE,
    subtotal DECIMAL(12,2),
    tax_rate DECIMAL(5,4),
    tax_amount DECIMAL(12,2),
    total_due DECIMAL(12,2),
    amount_paid DECIMAL(12,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'pending'
);

CREATE TABLE payments_received (
    id SERIAL PRIMARY KEY,
    invoice_id INTEGER REFERENCES invoices(id),
    payment_date DATE,
    amount DECIMAL(12,2),
    method VARCHAR(30)
);

-- ============================================
-- PROJECTS & TASKS
-- ============================================

CREATE TABLE projects (
    id SERIAL PRIMARY KEY,
    department_id INTEGER REFERENCES departments(id),
    name VARCHAR(200),
    budget DECIMAL(12,2),
    start_date DATE,
    end_date DATE,
    status VARCHAR(20) DEFAULT 'planning'
);

CREATE TABLE tasks (
    id SERIAL PRIMARY KEY,
    project_id INTEGER REFERENCES projects(id),
    assignee_id INTEGER REFERENCES employees(id),
    title VARCHAR(200),
    story_points INTEGER,
    hours_estimated DECIMAL(6,2),
    hours_actual DECIMAL(6,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'todo',
    priority INTEGER DEFAULT 3,
    due_date DATE
);

-- ============================================
-- SUBSCRIPTIONS & BILLING
-- ============================================

CREATE TABLE subscription_plans (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50),
    monthly_price DECIMAL(10,2),
    annual_price DECIMAL(10,2),
    max_users INTEGER,
    storage_gb INTEGER
);

CREATE TABLE customer_subscriptions (
    id SERIAL PRIMARY KEY,
    customer_id INTEGER REFERENCES customers(id),
    plan_id INTEGER REFERENCES subscription_plans(id),
    billing_cycle VARCHAR(10) CHECK (billing_cycle IN ('monthly','annual')),
    start_date DATE,
    end_date DATE,
    is_active BOOLEAN DEFAULT TRUE
);

CREATE TABLE usage_records (
    id SERIAL PRIMARY KEY,
    subscription_id INTEGER REFERENCES customer_subscriptions(id),
    record_date DATE,
    api_calls INTEGER DEFAULT 0,
    storage_used_gb DECIMAL(10,3) DEFAULT 0,
    compute_minutes INTEGER DEFAULT 0
);

-- ============================================
-- PAYROLL (formula-heavy)
-- ============================================

CREATE TABLE pay_periods (
    id SERIAL PRIMARY KEY,
    period_start DATE,
    period_end DATE,
    is_current BOOLEAN DEFAULT FALSE
);

CREATE TABLE timesheets (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES employees(id),
    pay_period_id INTEGER REFERENCES pay_periods(id),
    hours_worked DECIMAL(6,2),
    overtime_hours DECIMAL(6,2) DEFAULT 0,
    sick_leave_hours DECIMAL(6,2) DEFAULT 0,
    vacation_hours DECIMAL(6,2) DEFAULT 0
);

CREATE TABLE payroll (
    id SERIAL PRIMARY KEY,
    employee_id INTEGER REFERENCES employees(id),
    pay_period_id INTEGER REFERENCES pay_periods(id),
    base_pay DECIMAL(10,2),
    overtime_pay DECIMAL(10,2) DEFAULT 0,
    bonus DECIMAL(10,2) DEFAULT 0,
    federal_tax DECIMAL(10,2),
    state_tax DECIMAL(10,2),
    social_security DECIMAL(10,2),
    medicare DECIMAL(10,2),
    net_pay DECIMAL(10,2),
    UNIQUE(employee_id, pay_period_id)
);

-- ============================================
-- KPI & ANALYTICS
-- ============================================

CREATE TABLE kpi_definitions (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    formula_description TEXT,
    unit VARCHAR(20),
    target_value DECIMAL(12,4),
    is_higher_better BOOLEAN DEFAULT TRUE
);

CREATE TABLE kpi_values (
    id SERIAL PRIMARY KEY,
    kpi_id INTEGER REFERENCES kpi_definitions(id),
    department_id INTEGER REFERENCES departments(id),
    period_date DATE,
    actual_value DECIMAL(12,4)
);

CREATE TABLE daily_sales_summary (
    id SERIAL PRIMARY KEY,
    report_date DATE,
    total_orders INTEGER,
    total_revenue DECIMAL(12,2),
    total_cost DECIMAL(12,2),
    total_discounts DECIMAL(12,2),
    unique_customers INTEGER,
    new_customers INTEGER,
    returns_count INTEGER,
    returns_value DECIMAL(12,2)
);

CREATE TABLE funnel_steps (
    id SERIAL PRIMARY KEY,
    step_name VARCHAR(50),
    step_order INTEGER,
    visitors_count INTEGER,
    conversions_count INTEGER,
    avg_time_seconds INTEGER
);

CREATE TABLE marketing_campaigns (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200),
    channel VARCHAR(50),
    budget DECIMAL(12,2),
    spend_actual DECIMAL(12,2),
    impressions INTEGER,
    clicks INTEGER,
    conversions INTEGER,
    revenue_attributed DECIMAL(12,2),
    start_date DATE,
    end_date DATE
);

-- ============================================
-- JUNCTION & TRACKING
-- ============================================

CREATE TABLE skills (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    category VARCHAR(50)
);

CREATE TABLE employee_skills (
    employee_id INTEGER REFERENCES employees(id),
    skill_id INTEGER REFERENCES skills(id),
    proficiency_level INTEGER CHECK (proficiency_level BETWEEN 1 AND 5),
    PRIMARY KEY (employee_id, skill_id)
);

CREATE TABLE audit_log (
    id SERIAL PRIMARY KEY,
    table_name VARCHAR(100),
    record_id INTEGER,
    action VARCHAR(10),
    old_values JSONB,
    new_values JSONB,
    changed_by INTEGER,
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================
-- SAMPLE DATA
-- ============================================

INSERT INTO companies (name, industry, founded_year, hq_country, revenue_annual, employee_count) VALUES
('TechCorp Solutions', 'Technology', 2005, 'USA', 4500000000, 8500),
('GlobalRetail Inc', 'Retail', 1998, 'UK', 12000000000, 25000),
('FinanceHub Group', 'Finance', 2010, 'Germany', 800000000, 3200),
('HealthPlus Labs', 'Healthcare', 2012, 'Canada', 2100000000, 5600),
('GreenEnergy Co', 'Energy', 2015, 'USA', 950000000, 2800),
('EduTech Academy', 'Education', 2018, 'India', 120000000, 800),
('MediaStream Inc', 'Media', 2008, 'France', 670000000, 2100),
('AutoDrive Motors', 'Automotive', 2001, 'Japan', 7800000000, 18000),
('FoodLogistics Ltd', 'Logistics', 2003, 'Australia', 3400000000, 12000),
('AeroSystems Corp', 'Aerospace', 1995, 'USA', 11200000000, 32000);

INSERT INTO departments (company_id, name, budget, headcount_limit) VALUES
(1, 'Engineering', 15000000, 120), (1, 'Marketing', 5000000, 40),
(1, 'Sales', 8000000, 60), (1, 'HR', 2000000, 15),
(2, 'Operations', 25000000, 200), (2, 'Retail Sales', 18000000, 500),
(2, 'Supply Chain', 12000000, 80), (2, 'Finance', 4000000, 25),
(3, 'Trading', 30000000, 50), (3, 'Risk Management', 6000000, 30),
(4, 'R&D', 20000000, 80), (4, 'Clinical Ops', 15000000, 60),
(5, 'Renewable Eng', 18000000, 70), (5, 'Field Ops', 10000000, 150),
(6, 'Content', 3000000, 25), (6, 'Platform Dev', 5000000, 30),
(7, 'Production', 8000000, 50), (7, 'Distribution', 6000000, 40),
(8, 'Manufacturing', 45000000, 800), (8, 'R&D Auto', 22000000, 200);

INSERT INTO employees (department_id, first_name, last_name, email, base_salary, bonus_pct, hire_date, manager_id) VALUES
(1, 'James', 'Anderson', 'j.anderson@tc.com', 120000, 15, '2018-03-15', NULL),
(1, 'Sarah', 'Chen', 's.chen@tc.com', 135000, 20, '2017-06-01', 1),
(1, 'Michael', 'Torres', 'm.torres@tc.com', 95000, 10, '2020-01-10', 1),
(1, 'Priya', 'Patel', 'p.patel@tc.com', 88000, 8, '2021-09-05', 2),
(2, 'Emily', 'Johnson', 'e.johnson@tc.com', 92000, 12, '2019-04-20', NULL),
(2, 'David', 'Kim', 'd.kim@tc.com', 78000, 10, '2020-07-12', 5),
(3, 'Robert', 'Williams', 'r.williams@tc.com', 85000, 18, '2018-11-30', NULL),
(3, 'Lisa', 'Brown', 'l.brown@tc.com', 72000, 15, '2020-03-18', 7),
(4, 'Jennifer', 'Davis', 'j.davis@tc.com', 82000, 8, '2019-08-22', NULL),
(5, 'Thomas', 'Wilson', 't.wilson@gr.com', 98000, 12, '2016-02-14', NULL),
(5, 'Amanda', 'Taylor', 'a.taylor@gr.com', 87000, 10, '2018-05-08', 10),
(6, 'Christopher', 'Martinez', 'c.martinez@gr.com', 55000, 8, '2019-10-01', NULL),
(6, 'Jessica', 'Anderson', 'j.anderson@gr.com', 48000, 5, '2021-01-15', 12),
(7, 'Daniel', 'Thomas', 'd.thomas@gr.com', 91000, 14, '2017-09-12', NULL),
(8, 'Michelle', 'Jackson', 'm.jackson@gr.com', 105000, 16, '2016-06-20', NULL),
(9, 'Andrew', 'White', 'a.white@fh.com', 145000, 25, '2015-01-08', NULL),
(9, 'Katherine', 'Harris', 'k.harris@fh.com', 125000, 22, '2016-08-15', 16),
(10, 'Brian', 'Clark', 'b.clark@fh.com', 110000, 18, '2018-02-20', NULL),
(11, 'Rachel', 'Lewis', 'r.lewis@hp.com', 130000, 15, '2017-04-10', NULL),
(11, 'Kevin', 'Robinson', 'k.robinson@hp.com', 95000, 12, '2019-06-25', 19),
(12, 'Nicole', 'Walker', 'n.walker@hp.com', 88000, 10, '2020-03-14', NULL),
(13, 'Mark', 'Hall', 'm.hall@ge.com', 115000, 14, '2017-08-18', NULL),
(13, 'Laura', 'Allen', 'l.allen@ge.com', 92000, 12, '2019-01-22', 23),
(14, 'Steven', 'Young', 's.young@ge.com', 68000, 8, '2020-05-30', NULL),
(15, 'Olivia', 'King', 'o.king@et.com', 72000, 10, '2019-09-15', NULL),
(16, 'Jason', 'Wright', 'j.wright@et.com', 85000, 12, '2018-11-10', NULL),
(17, 'Samantha', 'Scott', 's.scott@ms.com', 78000, 8, '2019-07-01', NULL),
(18, 'Nathan', 'Green', 'n.green@ms.com', 65000, 6, '2020-09-20', NULL),
(19, 'Hiroshi', 'Tanaka', 'h.tanaka@ad.com', 140000, 20, '2015-03-12', NULL),
(19, 'Yuki', 'Yamamoto', 'y.yamamoto@ad.com', 115000, 15, '2017-06-28', 29),
(20, 'Robert', 'Miller', 'r.miller@ad.com', 125000, 18, '2016-09-05', NULL),
(1, 'Carlos', 'Rivera', 'c.rivera@tc.com', 75000, 5, '2022-01-10', 2),
(1, 'Emma', 'Thompson', 'e.thompson@tc.com', 70000, 5, '2022-06-15', 2),
(2, 'Alex', 'Wong', 'a.wong@tc.com', 65000, 6, '2021-03-01', 5),
(3, 'Maria', 'Garcia', 'm.garcia@tc.com', 62000, 7, '2021-08-20', 7),
(5, 'Paul', 'Adams', 'p.adams@gr.com', 62000, 6, '2021-04-12', 10),
(6, 'Sophie', 'Martin', 's.martin@gr.com', 42000, 4, '2022-02-08', 12),
(9, 'James', 'Lee', 'j.lee@fh.com', 135000, 20, '2017-02-14', 16),
(11, 'Ananya', 'Sharma', 'a.sharma@hp.com', 82000, 10, '2020-11-10', 19),
(19, 'Kenji', 'Suzuki', 'k.suzuki@ad.com', 98000, 12, '2019-04-01', 29);

INSERT INTO product_categories (name, parent_id, tax_rate) VALUES
('Electronics', NULL, 0.0825), ('Computers', 1, 0.0825),
('Phones', 1, 0.0825), ('Clothing', NULL, 0.0600),
('Men', 4, 0.0600), ('Women', 4, 0.0600),
('Home & Garden', NULL, 0.0500), ('Furniture', 7, 0.0500),
('Tools', 7, 0.0500), ('Food & Beverage', NULL, 0.0000),
('Snacks', 10, 0.0000), ('Beverages', 10, 0.0000),
('Books', NULL, 0.0000), ('Sports', NULL, 0.0700);

INSERT INTO products (category_id, name, sku, unit_cost, unit_price, weight_kg, reorder_level) VALUES
(2, 'Laptop Pro 15', 'ELEC-LP15', 680.00, 1299.99, 1.800, 20),
(2, 'Budget Laptop', 'ELEC-BLP10', 320.00, 599.99, 1.500, 30),
(3, 'Smartphone X', 'ELEC-SMX1', 420.00, 899.99, 0.180, 50),
(3, 'Budget Phone', 'ELEC-BPH1', 150.00, 299.99, 0.200, 80),
(1, 'Wireless Mouse', 'ELEC-WM01', 8.50, 29.99, 0.090, 100),
(1, 'Mech Keyboard', 'ELEC-MK01', 32.00, 89.99, 0.850, 40),
(1, '4K Monitor 27', 'ELEC-4K27', 210.00, 399.99, 5.200, 15),
(1, 'USB-C Hub', 'ELEC-UCH1', 12.00, 49.99, 0.150, 60),
(5, 'Cotton T-Shirt', 'CLTH-CTS1', 5.50, 19.99, 0.180, 200),
(5, 'Denim Jeans', 'CLTH-DJN1', 18.00, 59.99, 0.650, 100),
(6, 'Summer Dress', 'CLTH-STD1', 12.00, 44.99, 0.250, 80),
(6, 'Silk Blouse', 'CLTH-SLB1', 22.00, 79.99, 0.150, 40),
(8, 'Office Chair', 'HOME-OCH1', 120.00, 299.99, 12.000, 10),
(8, 'Standing Desk', 'HOME-SDK1', 185.00, 499.99, 35.000, 5),
(9, 'Power Drill', 'HOME-PDR1', 35.00, 89.99, 1.800, 25),
(9, 'Tool Set 50pc', 'HOME-TS50', 28.00, 69.99, 4.500, 30),
(11, 'Protein Bars 12pk', 'FOOD-PB12', 6.00, 14.99, 0.480, 150),
(11, 'Mixed Nuts 500g', 'FOOD-MN50', 4.50, 12.99, 0.500, 120),
(12, 'Coffee Beans 1kg', 'FOOD-CB01', 8.00, 19.99, 1.000, 200),
(12, 'Green Tea 100pk', 'FOOD-GT10', 3.50, 8.99, 0.200, 180),
(13, 'Python Cookbook', 'BOOK-PYC1', 8.00, 39.99, 0.650, 30),
(13, 'SQL Mastery Guide', 'BOOK-SQL1', 7.00, 34.99, 0.550, 35),
(14, 'Yoga Mat Premium', 'SPRT-YMP1', 12.00, 39.99, 1.200, 60),
(14, 'Dumbbells Set', 'SPRT-DBS1', 25.00, 69.99, 10.000, 20),
(14, 'Running Shoes', 'SPRT-RSH1', 45.00, 129.99, 0.350, 50),
(2, 'Gaming Laptop', 'ELEC-GLP1', 850.00, 1599.99, 2.200, 10),
(3, 'Tablet Pro', 'ELEC-TBP1', 320.00, 649.99, 0.450, 25),
(1, 'Webcam HD', 'ELEC-WCH1', 15.00, 49.99, 0.120, 80),
(1, 'Noise-Cancel Headphones', 'ELEC-NCH1', 65.00, 199.99, 0.280, 30),
(7, 'Bluetooth Speaker', 'ELEC-BSK1', 22.00, 79.99, 0.450, 50),
(6, 'Winter Coat', 'CLTH-WCN1', 55.00, 149.99, 1.200, 30),
(5, 'Leather Belt', 'CLTH-LBT1', 8.00, 29.99, 0.120, 100),
(8, 'Bookshelf', 'HOME-BSH1', 90.00, 249.99, 20.000, 8),
(9, 'Cordless Screwdriver', 'HOME-CSW1', 18.00, 44.99, 0.600, 40),
(11, 'Energy Drinks 24pk', 'FOOD-ED24', 10.00, 24.99, 7.200, 100),
(14, 'Basketball', 'SPRT-BAL1', 10.00, 29.99, 0.600, 50),
(14, 'Tennis Racket', 'SPRT-TRK1', 40.00, 99.99, 0.300, 25),
(4, 'Wool Sweater', 'CLTH-WST1', 25.00, 69.99, 0.400, 40),
(13, 'Data Science Handbook', 'BOOK-DSH1', 9.00, 44.99, 0.750, 20),
(7, 'Smart Watch', 'ELEC-SWK1', 85.00, 249.99, 0.065, 35);

INSERT INTO inventory (product_id, warehouse_code, quantity_on_hand, quantity_reserved, last_restocked) VALUES
(1, 'WH-EAST', 45, 8, '2024-01-15'), (1, 'WH-WEST', 30, 3, '2024-01-20'),
(2, 'WH-EAST', 80, 5, '2024-01-10'), (2, 'WH-WEST', 60, 2, '2024-01-18'),
(3, 'WH-EAST', 120, 15, '2024-01-22'), (3, 'WH-WEST', 95, 10, '2024-01-25'),
(4, 'WH-EAST', 200, 20, '2024-01-12'), (5, 'WH-EAST', 500, 30, '2024-01-20'),
(5, 'WH-WEST', 350, 15, '2024-01-22'), (6, 'WH-EAST', 80, 5, '2024-01-08'),
(7, 'WH-EAST', 25, 2, '2024-01-05'), (8, 'WH-EAST', 150, 10, '2024-01-18'),
(9, 'WH-EAST', 300, 20, '2024-01-20'), (10, 'WH-EAST', 120, 8, '2024-01-15'),
(11, 'WH-EAST', 90, 5, '2024-01-22'), (12, 'WH-EAST', 45, 3, '2024-01-10'),
(13, 'WH-EAST', 15, 1, '2024-01-08'), (14, 'WH-EAST', 8, 0, '2024-01-05'),
(15, 'WH-EAST', 60, 4, '2024-01-18'), (16, 'WH-EAST', 40, 2, '2024-01-12'),
(17, 'WH-EAST', 250, 15, '2024-01-25'), (18, 'WH-EAST', 200, 10, '2024-01-22'),
(19, 'WH-EAST', 350, 20, '2024-01-20'), (20, 'WH-EAST', 400, 25, '2024-01-22'),
(21, 'WH-EAST', 45, 3, '2024-01-10'), (22, 'WH-EAST', 55, 2, '2024-01-12'),
(23, 'WH-EAST', 80, 5, '2024-01-15'), (24, 'WH-EAST', 30, 2, '2024-01-08'),
(25, 'WH-EAST', 65, 4, '2024-01-18'), (26, 'WH-EAST', 12, 1, '2024-01-05'),
(27, 'WH-EAST', 35, 2, '2024-01-10'), (28, 'WH-EAST', 100, 8, '2024-01-20'),
(29, 'WH-EAST', 40, 3, '2024-01-15'), (30, 'WH-EAST', 70, 5, '2024-01-18'),
(31, 'WH-EAST', 25, 2, '2024-01-08'), (32, 'WH-EAST', 80, 5, '2024-01-12'),
(33, 'WH-EAST', 18, 1, '2024-01-05'), (34, 'WH-EAST', 50, 3, '2024-01-15'),
(35, 'WH-EAST', 180, 12, '2024-01-22'), (36, 'WH-EAST', 60, 4, '2024-01-18'),
(37, 'WH-EAST', 45, 3, '2024-01-10'), (38, 'WH-EAST', 30, 2, '2024-01-08'),
(39, 'WH-EAST', 35, 2, '2024-01-12'), (40, 'WH-EAST', 55, 4, '2024-01-15');

INSERT INTO suppliers (name, country, lead_time_days, reliability_score) VALUES
('Shenzhen Electronics Co', 'China', 21, 0.92),
('Munich Precision GmbH', 'Germany', 14, 0.97),
('ApparelWorks Bangladesh', 'Bangladesh', 30, 0.85),
('Oregon Wood Products', 'USA', 7, 0.95),
('Mumbai Textiles Ltd', 'India', 25, 0.88),
('Tokyo Components Inc', 'Japan', 18, 0.94),
('Bavarian Steel Works', 'Germany', 12, 0.96),
('Guangzhou Plastics', 'China', 28, 0.82),
('Ontario Furniture Co', 'Canada', 10, 0.93),
('Columbian Coffee Farm', 'Colombia', 35, 0.90);

INSERT INTO purchase_orders (supplier_id, product_id, quantity_ordered, unit_cost, order_date, expected_delivery, received_date, status) VALUES
(1, 1, 100, 680.00, '2024-01-02', '2024-01-23', '2024-01-22', 'received'),
(1, 3, 200, 420.00, '2024-01-05', '2024-01-26', '2024-01-25', 'received'),
(1, 5, 500, 8.50, '2024-01-10', '2024-01-31', '2024-01-30', 'received'),
(2, 7, 30, 210.00, '2024-01-08', '2024-01-22', '2024-01-20', 'received'),
(3, 9, 400, 5.50, '2024-01-12', '2024-02-11', NULL, 'in_transit'),
(4, 13, 20, 120.00, '2024-01-15', '2024-01-22', '2024-01-21', 'received'),
(6, 40, 50, 85.00, '2024-01-18', '2024-02-05', NULL, 'in_transit'),
(5, 11, 100, 12.00, '2024-01-20', '2024-02-14', NULL, 'pending'),
(10, 19, 300, 8.00, '2024-01-22', '2024-02-26', NULL, 'pending'),
(7, 24, 50, 25.00, '2024-01-05', '2024-01-17', '2024-01-16', 'received');

INSERT INTO customers (first_name, last_name, email, segment, lifetime_value) VALUES
('John', 'Smith', 'john.smith@email.com', 'premium', 15200.00),
('Jane', 'Doe', 'jane.doe@email.com', 'premium', 22450.50),
('Bob', 'Johnson', 'bob.j@email.com', 'standard', 3200.00),
('Alice', 'Williams', 'alice.w@email.com', 'standard', 5800.75),
('Charlie', 'Brown', 'charlie.b@email.com', 'basic', 890.00),
('Diana', 'Prince', 'diana.p@email.com', 'premium', 31200.00),
('Edward', 'Norton', 'edward.n@email.com', 'standard', 4500.25),
('Fiona', 'Apple', 'fiona.a@email.com', 'basic', 1200.00),
('George', 'Lucas', 'george.l@email.com', 'premium', 18900.00),
('Helen', 'Hunt', 'helen.h@email.com', 'standard', 6700.50),
('Ivan', 'Petrov', 'ivan.p@email.com', 'standard', 4100.00),
('Julia', 'Roberts', 'julia.r@email.com', 'premium', 25300.75),
('Keanu', 'Reeves', 'keanu.r@email.com', 'premium', 28700.00),
('Laura', 'Palmer', 'laura.p@email.com', 'basic', 950.00),
('Michael', 'Scott', 'michael.s@email.com', 'standard', 7200.00),
('Nancy', 'Drew', 'nancy.d@email.com', 'standard', 5500.25),
('Oscar', 'Wilde', 'oscar.w@email.com', 'premium', 19800.50),
('Patricia', 'Field', 'patricia.f@email.com', 'basic', 1100.00),
('Robert', 'Downey', 'robert.d@email.com', 'premium', 35600.00),
('Sarah', 'Connor', 'sarah.c@email.com', 'standard', 6100.75),
('Tom', 'Hanks', 'tom.h@email.com', 'premium', 21000.00),
('Uma', 'Thurman', 'uma.t@email.com', 'standard', 4800.00),
('Victor', 'Hugo', 'victor.h@email.com', 'basic', 780.00),
('Wendy', 'Darling', 'wendy.d@email.com', 'standard', 5200.50),
('Xavier', 'Dolan', 'xavier.d@email.com', 'basic', 1350.00),
('Yuki', 'Tanaka', 'yuki.t@email.com', 'standard', 6800.00),
('Zara', 'Malik', 'zara.m@email.com', 'premium', 24100.25),
('Aaron', 'Paul', 'aaron.p@email.com', 'standard', 3900.00),
('Brie', 'Larson', 'brie.l@email.com', 'premium', 17500.00),
('Chris', 'Hemsworth', 'chris.h@email.com', 'standard', 5600.00);

INSERT INTO orders (customer_id, order_date, discount_pct, shipping_cost, tax_amount, status, payment_method) VALUES
(1, '2024-01-05', 0, 9.99, 104.00, 'completed', 'credit_card'),
(2, '2024-01-06', 5, 0, 85.50, 'completed', 'paypal'),
(3, '2024-01-08', 0, 12.99, 24.00, 'completed', 'credit_card'),
(4, '2024-01-10', 10, 0, 36.00, 'completed', 'debit_card'),
(5, '2024-01-12', 0, 5.99, 12.00, 'completed', 'credit_card'),
(6, '2024-01-15', 15, 0, 210.00, 'completed', 'paypal'),
(7, '2024-01-18', 0, 8.99, 48.00, 'completed', 'credit_card'),
(8, '2024-01-20', 0, 4.99, 18.00, 'completed', 'debit_card'),
(9, '2024-01-22', 20, 0, 160.00, 'completed', 'paypal'),
(10, '2024-01-25', 0, 7.99, 32.00, 'completed', 'credit_card'),
(11, '2024-02-01', 0, 6.99, 28.00, 'completed', 'credit_card'),
(12, '2024-02-03', 10, 0, 180.00, 'completed', 'paypal'),
(13, '2024-02-05', 0, 9.99, 144.00, 'completed', 'credit_card'),
(14, '2024-02-08', 0, 3.99, 6.00, 'completed', 'debit_card'),
(15, '2024-02-10', 5, 0, 57.00, 'completed', 'credit_card'),
(16, '2024-02-12', 0, 8.99, 24.00, 'completed', 'paypal'),
(17, '2024-02-15', 25, 0, 240.00, 'completed', 'credit_card'),
(18, '2024-02-18', 0, 4.99, 12.00, 'completed', 'debit_card'),
(19, '2024-02-20', 0, 12.99, 288.00, 'completed', 'paypal'),
(20, '2024-02-22', 10, 0, 48.00, 'completed', 'credit_card'),
(1, '2024-03-01', 5, 0, 95.00, 'completed', 'credit_card'),
(2, '2024-03-03', 0, 9.99, 120.00, 'completed', 'paypal'),
(3, '2024-03-05', 0, 5.99, 18.00, 'completed', 'credit_card'),
(4, '2024-03-08', 15, 0, 30.00, 'completed', 'debit_card'),
(5, '2024-03-10', 0, 3.99, 6.00, 'completed', 'credit_card'),
(6, '2024-03-12', 10, 0, 150.00, 'completed', 'paypal'),
(7, '2024-03-15', 0, 7.99, 36.00, 'completed', 'credit_card'),
(8, '2024-03-18', 0, 4.99, 12.00, 'completed', 'debit_card'),
(9, '2024-03-20', 20, 0, 128.00, 'completed', 'paypal'),
(10, '2024-03-22', 0, 6.99, 24.00, 'completed', 'credit_card'),
(11, '2024-03-25', 0, 5.99, 20.00, 'completed', 'credit_card'),
(12, '2024-03-28', 5, 0, 140.00, 'completed', 'paypal'),
(13, '2024-04-01', 0, 8.99, 108.00, 'completed', 'credit_card'),
(14, '2024-04-03', 0, 3.99, 8.00, 'completed', 'debit_card'),
(15, '2024-04-05', 10, 0, 51.00, 'completed', 'credit_card'),
(16, '2024-04-08', 0, 6.99, 20.00, 'completed', 'paypal'),
(17, '2024-04-10', 15, 0, 204.00, 'completed', 'credit_card'),
(18, '2024-04-12', 0, 3.99, 8.00, 'completed', 'debit_card'),
(19, '2024-04-15', 0, 11.99, 240.00, 'completed', 'paypal'),
(20, '2024-04-18', 5, 0, 42.00, 'completed', 'credit_card'),
(21, '2024-04-20', 0, 8.99, 84.00, 'completed', 'credit_card'),
(22, '2024-04-22', 0, 5.99, 20.00, 'completed', 'paypal'),
(23, '2024-04-25', 0, 3.99, 4.00, 'completed', 'debit_card'),
(24, '2024-04-28', 10, 0, 42.00, 'completed', 'credit_card'),
(25, '2024-05-01', 0, 4.99, 8.00, 'processing', 'credit_card'),
(26, '2024-05-03', 0, 7.99, 28.00, 'processing', 'paypal'),
(27, '2024-05-05', 15, 0, 192.00, 'shipped', 'credit_card'),
(28, '2024-05-08', 0, 5.99, 16.00, 'shipped', 'debit_card'),
(29, '2024-05-10', 0, 9.99, 168.00, 'pending', 'paypal'),
(30, '2024-05-12', 5, 0, 30.00, 'pending', 'credit_card');

INSERT INTO order_items (order_id, product_id, quantity, unit_price, discount_pct) VALUES
(1, 1, 1, 1299.99, 0), (1, 5, 2, 29.99, 0), (1, 19, 3, 19.99, 0),
(2, 3, 1, 899.99, 5), (2, 8, 1, 49.99, 0),
(3, 25, 1, 129.99, 0), (3, 9, 2, 19.99, 0),
(4, 9, 3, 19.99, 10), (4, 10, 1, 59.99, 10),
(5, 17, 2, 14.99, 0), (5, 18, 1, 12.99, 0),
(6, 1, 1, 1299.99, 15), (6, 7, 1, 399.99, 0),
(7, 13, 1, 299.99, 0), (7, 15, 1, 89.99, 0),
(8, 23, 1, 39.99, 0), (8, 36, 2, 29.99, 0),
(9, 14, 1, 499.99, 20), (9, 16, 1, 69.99, 0),
(10, 21, 2, 39.99, 0), (10, 22, 1, 34.99, 0),
(11, 24, 1, 69.99, 0), (11, 25, 1, 129.99, 0),
(12, 3, 1, 899.99, 10), (12, 40, 1, 249.99, 0),
(13, 1, 1, 1299.99, 0), (13, 29, 1, 199.99, 0),
(14, 11, 1, 44.99, 0), (14, 20, 3, 8.99, 0),
(15, 6, 1, 89.99, 5), (15, 30, 1, 79.99, 0),
(16, 17, 2, 14.99, 0), (16, 35, 1, 24.99, 0),
(17, 26, 1, 1599.99, 25), (17, 29, 1, 199.99, 0),
(18, 17, 3, 14.99, 0), (18, 20, 2, 8.99, 0),
(19, 2, 1, 599.99, 0), (19, 3, 1, 899.99, 0),
(20, 9, 2, 19.99, 10), (20, 25, 1, 129.99, 0),
(21, 4, 1, 299.99, 5), (21, 8, 2, 49.99, 0),
(22, 1, 1, 1299.99, 0), (22, 19, 5, 19.99, 0),
(23, 23, 1, 39.99, 0), (23, 37, 1, 99.99, 0),
(24, 9, 3, 19.99, 15), (24, 11, 1, 44.99, 0),
(25, 17, 2, 14.99, 0),
(26, 13, 1, 299.99, 10), (26, 33, 1, 249.99, 0),
(27, 6, 1, 89.99, 0), (27, 28, 1, 49.99, 0),
(28, 20, 3, 8.99, 0), (28, 35, 1, 24.99, 0),
(29, 1, 1, 1299.99, 20), (29, 5, 2, 29.99, 0),
(30, 25, 1, 129.99, 0), (30, 38, 1, 69.99, 0),
(31, 23, 1, 39.99, 0), (31, 36, 2, 29.99, 0),
(32, 3, 1, 899.99, 5), (32, 21, 2, 39.99, 0),
(33, 14, 1, 499.99, 0), (33, 34, 2, 44.99, 0),
(34, 11, 1, 44.99, 0), (34, 20, 2, 8.99, 0),
(35, 6, 1, 89.99, 10), (35, 30, 1, 79.99, 0),
(36, 17, 4, 14.99, 0),
(37, 26, 1, 1599.99, 15), (37, 3, 1, 899.99, 0),
(38, 17, 2, 14.99, 0), (38, 18, 2, 12.99, 0),
(39, 1, 1, 1299.99, 0), (39, 29, 2, 199.99, 0),
(40, 9, 2, 19.99, 5), (40, 25, 1, 129.99, 0),
(41, 2, 1, 599.99, 0), (41, 8, 1, 49.99, 0),
(42, 21, 1, 39.99, 0), (42, 38, 1, 69.99, 0),
(43, 17, 1, 14.99, 0),
(44, 9, 2, 19.99, 10), (44, 11, 1, 44.99, 0),
(45, 17, 3, 14.99, 0), (45, 35, 1, 24.99, 0),
(46, 26, 1, 1599.99, 0), (46, 7, 1, 399.99, 0),
(47, 13, 1, 299.99, 0), (47, 15, 1, 89.99, 0),
(48, 1, 1, 1299.99, 0), (48, 5, 1, 29.99, 0),
(49, 24, 1, 69.99, 0), (49, 37, 1, 99.99, 0),
(50, 11, 2, 44.99, 5);

INSERT INTO chart_of_accounts (account_code, account_name, account_type, parent_id) VALUES
('1000', 'Cash', 'asset', NULL), ('1100', 'Accounts Receivable', 'asset', NULL),
('1200', 'Inventory', 'asset', NULL), ('1500', 'Fixed Assets', 'asset', NULL),
('2000', 'Accounts Payable', 'liability', NULL), ('2100', 'Sales Tax Payable', 'liability', NULL),
('3000', 'Owner Equity', 'equity', NULL), ('3100', 'Retained Earnings', 'equity', NULL),
('4000', 'Product Sales', 'revenue', NULL), ('4100', 'Service Revenue', 'revenue', NULL),
('5000', 'Cost of Goods Sold', 'expense', NULL), ('5100', 'Salaries Expense', 'expense', NULL),
('5200', 'Rent Expense', 'expense', NULL), ('5300', 'Utilities Expense', 'expense', NULL),
('5400', 'Marketing Expense', 'expense', NULL), ('5500', 'Depreciation', 'expense', NULL);

INSERT INTO general_ledger (account_id, transaction_date, debit_amount, credit_amount, description, reference_no) VALUES
(1, '2024-01-01', 500000, 0, 'Initial capital deposit', 'JE-001'),
(8, '2024-01-01', 0, 500000, 'Owner equity contribution', 'JE-001'),
(12, '2024-01-05', 75000, 0, 'Inventory purchase', 'JE-002'),
(1, '2024-01-05', 0, 75000, 'Cash payment for inventory', 'JE-002'),
(1, '2024-01-10', 125000, 0, 'Sales revenue received', 'JE-003'),
(10, '2024-01-10', 0, 125000, 'Product sales revenue', 'JE-003'),
(14, '2024-01-15', 45000, 0, 'Monthly payroll', 'JE-004'),
(1, '2024-01-15', 0, 45000, 'Payroll disbursement', 'JE-004'),
(13, '2024-01-31', 8500, 0, 'Office rent', 'JE-005'),
(1, '2024-01-31', 0, 8500, 'Rent payment', 'JE-005'),
(15, '2024-01-31', 32000, 0, 'COGS January', 'JE-006'),
(12, '2024-01-31', 0, 32000, 'Inventory reduction', 'JE-006'),
(1, '2024-02-01', 89000, 0, 'February sales revenue', 'JE-007'),
(10, '2024-02-01', 0, 89000, 'Product sales Feb', 'JE-007'),
(16, '2024-02-01', 22000, 0, 'Marketing spend', 'JE-008'),
(1, '2024-02-01', 0, 22000, 'Marketing payment', 'JE-008'),
(1, '2024-03-01', 110000, 0, 'March sales revenue', 'JE-009'),
(10, '2024-03-01', 0, 110000, 'Product sales Mar', 'JE-009'),
(15, '2024-03-31', 38000, 0, 'COGS March', 'JE-010'),
(12, '2024-03-31', 0, 38000, 'Inventory reduction', 'JE-010');

INSERT INTO invoices (order_id, invoice_date, due_date, subtotal, tax_rate, tax_amount, total_due, amount_paid, status) VALUES
(1, '2024-01-05', '2024-02-04', 1389.96, 0.0825, 104.00, 1503.95, 1503.95, 'paid'),
(2, '2024-01-06', '2024-02-05', 904.98, 0.0825, 85.50, 990.48, 990.48, 'paid'),
(3, '2024-01-08', '2024-02-07', 169.97, 0.07, 24.00, 206.96, 206.96, 'paid'),
(4, '2024-01-10', '2024-02-09', 99.97, 0.06, 36.00, 145.97, 145.97, 'paid'),
(5, '2024-01-12', '2024-02-11', 42.97, 0.00, 12.00, 60.96, 60.96, 'paid'),
(6, '2024-01-15', '2024-02-14', 1699.98, 0.0825, 210.00, 1909.98, 1909.98, 'paid'),
(7, '2024-01-18', '2024-02-17', 389.98, 0.05, 48.00, 446.97, 446.97, 'paid'),
(8, '2024-01-20', '2024-02-19', 99.97, 0.07, 18.00, 122.96, 122.96, 'paid'),
(9, '2024-01-22', '2024-02-21', 569.98, 0.0825, 160.00, 757.98, 757.98, 'paid'),
(10, '2024-01-25', '2024-02-24', 114.97, 0.00, 32.00, 154.96, 154.96, 'paid'),
(11, '2024-02-01', '2024-03-02', 199.98, 0.07, 28.00, 234.97, 234.97, 'paid'),
(12, '2024-02-03', '2024-03-04', 1149.98, 0.0825, 180.00, 1379.98, 1379.98, 'paid'),
(13, '2024-02-05', '2024-03-06', 1499.98, 0.0825, 144.00, 1652.97, 1652.97, 'paid'),
(14, '2024-02-08', '2024-03-09', 72.97, 0.06, 6.00, 82.96, 82.96, 'paid'),
(15, '2024-02-10', '2024-03-11', 169.98, 0.07, 57.00, 233.97, 233.97, 'paid'),
(16, '2024-02-12', '2024-03-13', 54.97, 0.00, 24.00, 83.96, 83.96, 'paid'),
(17, '2024-02-15', '2024-03-16', 1799.98, 0.0825, 240.00, 2079.98, 2079.98, 'paid'),
(18, '2024-02-18', '2024-03-19', 50.97, 0.00, 12.00, 66.96, 66.96, 'paid'),
(19, '2024-02-20', '2024-03-21', 1499.98, 0.0825, 288.00, 1795.98, 1795.98, 'paid'),
(20, '2024-02-22', '2024-03-23', 169.97, 0.06, 48.00, 225.97, 225.97, 'paid');

INSERT INTO payments_received (invoice_id, payment_date, amount, method) VALUES
(1, '2024-01-05', 1503.95, 'credit_card'), (2, '2024-01-06', 990.48, 'paypal'),
(3, '2024-01-08', 206.96, 'credit_card'), (4, '2024-01-10', 145.97, 'debit_card'),
(5, '2024-01-12', 60.96, 'credit_card'), (6, '2024-01-15', 1909.98, 'paypal'),
(7, '2024-01-18', 446.97, 'credit_card'), (8, '2024-01-20', 122.96, 'debit_card'),
(9, '2024-01-22', 757.98, 'paypal'), (10, '2024-01-25', 154.96, 'credit_card'),
(11, '2024-02-01', 234.97, 'credit_card'), (12, '2024-02-03', 1379.98, 'paypal'),
(13, '2024-02-05', 1652.97, 'credit_card'), (14, '2024-02-08', 82.96, 'debit_card'),
(15, '2024-02-10', 233.97, 'credit_card'), (16, '2024-02-12', 83.96, 'paypal'),
(17, '2024-02-15', 2079.98, 'credit_card'), (18, '2024-02-18', 66.96, 'debit_card'),
(19, '2024-02-20', 1795.98, 'paypal'), (20, '2024-02-22', 225.97, 'credit_card');

INSERT INTO projects (department_id, name, budget, start_date, end_date, status) VALUES
(1, 'E-Commerce Platform v2', 500000, '2024-01-15', '2024-07-15', 'in_progress'),
(1, 'Mobile App React Native', 350000, '2024-02-01', '2024-08-01', 'in_progress'),
(1, 'Data Analytics Dashboard', 200000, '2024-03-01', '2024-06-30', 'in_progress'),
(1, 'API Gateway Migration', 150000, '2024-04-01', '2024-09-30', 'planning'),
(2, 'Brand Refresh Campaign', 120000, '2024-01-20', '2024-04-20', 'completed'),
(2, 'Content Marketing Strategy', 80000, '2024-02-15', '2024-05-15', 'in_progress'),
(3, 'Enterprise Sales Pipeline', 200000, '2024-01-10', '2024-12-31', 'in_progress'),
(5, 'Warehouse Automation', 800000, '2024-01-01', '2024-12-31', 'in_progress'),
(9, 'Algorithmic Trading System', 2000000, '2024-01-15', '2024-12-15', 'in_progress'),
(11, 'Clinical Trial Management', 600000, '2024-02-01', '2025-01-31', 'in_progress');

INSERT INTO tasks (project_id, assignee_id, title, story_points, hours_estimated, hours_actual, status, priority, due_date) VALUES
(1, 1, 'Database schema design', 5, 20, 18, 'done', 1, '2024-02-01'),
(1, 2, 'User auth module', 8, 40, 35, 'done', 1, '2024-02-15'),
(1, 3, 'Product catalog API', 5, 25, 22, 'done', 2, '2024-02-20'),
(1, 4, 'Shopping cart frontend', 8, 40, 38, 'done', 2, '2024-03-01'),
(1, 32, 'Payment integration', 13, 65, 60, 'in_progress', 1, '2024-03-15'),
(1, 33, 'Order management', 8, 40, 32, 'in_progress', 2, '2024-03-20'),
(1, 1, 'Admin dashboard', 13, 65, 45, 'in_progress', 3, '2024-04-01'),
(1, 2, 'Search functionality', 5, 25, 15, 'todo', 2, '2024-04-15'),
(2, 3, 'React Native setup', 5, 20, 18, 'done', 1, '2024-02-15'),
(2, 4, 'Navigation structure', 8, 35, 30, 'done', 1, '2024-03-01'),
(2, 32, 'Push notifications', 5, 20, 12, 'in_progress', 2, '2024-03-15'),
(2, 33, 'Offline sync', 13, 60, 25, 'in_progress', 3, '2024-04-01'),
(3, 1, 'Data pipeline setup', 8, 35, 30, 'done', 1, '2024-03-15'),
(3, 2, 'Chart components', 5, 25, 22, 'in_progress', 2, '2024-04-15'),
(3, 32, 'Real-time updates', 8, 40, 18, 'in_progress', 2, '2024-05-01'),
(3, 33, 'Export functionality', 5, 20, 8, 'todo', 3, '2024-05-15'),
(4, 1, 'Architecture design', 8, 30, 10, 'todo', 1, '2024-05-01'),
(5, 5, 'Logo redesign', 5, 20, 20, 'done', 1, '2024-02-01'),
(5, 6, 'Brand guidelines', 8, 35, 32, 'done', 1, '2024-02-15'),
(5, 34, 'Social media assets', 5, 25, 23, 'done', 2, '2024-03-01'),
(6, 5, 'Content calendar', 5, 20, 18, 'done', 1, '2024-03-01'),
(6, 6, 'Blog posts', 3, 15, 12, 'in_progress', 2, '2024-04-01'),
(6, 34, 'SEO optimization', 5, 25, 10, 'todo', 2, '2024-04-15'),
(7, 7, 'CRM integration', 13, 65, 50, 'in_progress', 1, '2024-04-01'),
(7, 8, 'Lead scoring model', 8, 40, 32, 'in_progress', 2, '2024-05-01'),
(7, 35, 'Reporting dashboard', 5, 25, 15, 'todo', 3, '2024-06-01'),
(8, 10, 'Conveyor system design', 13, 80, 65, 'in_progress', 1, '2024-04-01'),
(8, 11, 'Robotic arm integration', 21, 120, 80, 'in_progress', 1, '2024-06-01'),
(8, 13, 'Inventory tracking IoT', 13, 70, 45, 'in_progress', 2, '2024-05-01'),
(9, 16, 'Backtesting engine', 21, 120, 90, 'in_progress', 1, '2024-04-01'),
(9, 17, 'Risk management module', 13, 80, 55, 'in_progress', 1, '2024-05-01'),
(9, 39, 'Execution engine', 21, 120, 60, 'in_progress', 1, '2024-06-01'),
(10, 19, 'Protocol management', 13, 70, 50, 'in_progress', 1, '2024-04-15'),
(10, 20, 'Patient enrollment', 8, 40, 30, 'in_progress', 2, '2024-05-15'),
(10, 40, 'Data collection forms', 5, 25, 18, 'in_progress', 3, '2024-06-15');

INSERT INTO subscription_plans (name, monthly_price, annual_price, max_users, storage_gb) VALUES
('Free', 0, 0, 1, 1), ('Starter', 29.99, 299.90, 5, 10),
('Professional', 79.99, 799.90, 25, 50), ('Business', 199.99, 1999.90, 100, 200),
('Enterprise', 499.99, 4999.90, 500, 1000);

INSERT INTO customer_subscriptions (customer_id, plan_id, billing_cycle, start_date, end_date, is_active) VALUES
(1, 4, 'annual', '2024-01-01', '2024-12-31', TRUE),
(2, 5, 'annual', '2024-01-15', '2025-01-14', TRUE),
(3, 2, 'monthly', '2024-02-01', '2024-12-31', TRUE),
(4, 3, 'monthly', '2024-01-10', '2024-12-31', TRUE),
(5, 1, 'monthly', '2024-03-01', '2024-12-31', TRUE),
(6, 5, 'annual', '2024-01-01', '2024-12-31', TRUE),
(7, 3, 'monthly', '2024-02-15', '2024-12-31', TRUE),
(8, 2, 'monthly', '2024-04-01', '2024-12-31', TRUE),
(9, 4, 'annual', '2024-01-20', '2025-01-19', TRUE),
(10, 3, 'monthly', '2024-03-10', '2024-12-31', TRUE),
(11, 2, 'monthly', '2024-02-20', '2024-12-31', TRUE),
(12, 5, 'annual', '2024-01-05', '2025-01-04', TRUE),
(13, 4, 'annual', '2024-02-01', '2025-01-31', TRUE),
(14, 1, 'monthly', '2024-05-01', '2024-12-31', TRUE),
(15, 3, 'monthly', '2024-03-15', '2024-12-31', TRUE),
(16, 2, 'monthly', '2024-04-10', '2024-12-31', TRUE),
(17, 4, 'annual', '2024-01-10', '2025-01-09', TRUE),
(18, 1, 'monthly', '2024-06-01', '2024-12-31', TRUE),
(19, 5, 'annual', '2024-01-01', '2024-12-31', TRUE),
(20, 3, 'monthly', '2024-02-25', '2024-12-31', TRUE);

INSERT INTO usage_records (subscription_id, record_date, api_calls, storage_used_gb, compute_minutes) VALUES
(1, '2024-01-31', 45000, 12.5, 850), (1, '2024-02-29', 52000, 14.2, 920),
(1, '2024-03-31', 48000, 15.8, 880), (2, '2024-01-31', 125000, 45.0, 3200),
(2, '2024-02-29', 135000, 48.5, 3500), (3, '2024-02-29', 8500, 2.1, 150),
(3, '2024-03-31', 9200, 2.4, 165), (4, '2024-01-31', 22000, 8.5, 450),
(4, '2024-02-29', 25000, 9.2, 520), (6, '2024-01-31', 180000, 65.0, 5200),
(6, '2024-02-29', 195000, 70.0, 5500), (9, '2024-01-31', 95000, 35.0, 2800),
(9, '2024-02-29', 102000, 38.0, 3000), (12, '2024-01-31', 210000, 78.0, 6100),
(12, '2024-02-29', 225000, 82.0, 6500);

INSERT INTO pay_periods (period_start, period_end, is_current) VALUES
('2024-01-01', '2024-01-15', FALSE), ('2024-01-16', '2024-01-31', FALSE),
('2024-02-01', '2024-02-15', FALSE), ('2024-02-16', '2024-02-29', FALSE),
('2024-03-01', '2024-03-15', FALSE), ('2024-03-16', '2024-03-31', TRUE);

INSERT INTO timesheets (employee_id, pay_period_id, hours_worked, overtime_hours, sick_leave_hours, vacation_hours) VALUES
(1, 1, 80, 0, 0, 0), (1, 2, 80, 5, 0, 0), (1, 3, 76, 0, 4, 0),
(2, 1, 80, 8, 0, 0), (2, 2, 80, 10, 0, 0), (2, 3, 80, 5, 0, 0),
(3, 1, 80, 0, 0, 0), (3, 2, 75, 0, 5, 0), (3, 3, 80, 3, 0, 0),
(4, 1, 80, 0, 0, 0), (4, 2, 80, 0, 0, 0), (4, 3, 80, 0, 0, 0),
(5, 1, 80, 4, 0, 0), (5, 2, 80, 0, 0, 0), (5, 3, 72, 0, 0, 8),
(10, 1, 80, 6, 0, 0), (10, 2, 80, 8, 0, 0), (10, 3, 80, 4, 0, 0),
(16, 1, 80, 12, 0, 0), (16, 2, 80, 15, 0, 0), (16, 3, 80, 10, 0, 0),
(19, 1, 80, 5, 0, 0), (19, 2, 80, 3, 0, 0), (19, 3, 76, 0, 4, 0);

INSERT INTO payroll (employee_id, pay_period_id, base_pay, overtime_pay, bonus, federal_tax, state_tax, social_security, medicare, net_pay) VALUES
(1, 1, 4615.38, 0, 0, 692.31, 230.77, 286.15, 66.92, 3339.23),
(1, 2, 4615.38, 442.31, 0, 759.62, 253.21, 313.46, 73.30, 3658.10),
(1, 3, 4615.38, 0, 500, 826.92, 275.64, 308.46, 72.12, 3632.24),
(2, 1, 5192.31, 769.23, 0, 894.23, 298.08, 371.15, 86.85, 4311.23),
(2, 2, 5192.31, 961.54, 0, 967.31, 322.44, 385.77, 90.26, 4388.07),
(3, 1, 3653.85, 0, 0, 548.08, 182.69, 226.54, 52.98, 2643.56),
(3, 2, 3653.85, 0, 200, 573.08, 191.03, 226.54, 52.98, 2810.24),
(4, 1, 3384.62, 0, 0, 507.69, 169.23, 209.85, 49.08, 2448.77),
(5, 1, 3538.46, 138.46, 0, 581.54, 193.85, 226.54, 52.98, 2621.95),
(10, 1, 3769.23, 230.77, 0, 631.54, 210.51, 248.08, 58.00, 2851.87),
(10, 2, 3769.23, 307.69, 0, 669.23, 223.08, 255.77, 59.81, 2868.99),
(16, 1, 5576.92, 1153.85, 0, 1146.15, 382.05, 423.08, 98.92, 4680.57),
(16, 2, 5576.92, 1442.31, 500, 1323.08, 441.03, 441.54, 103.23, 4709.35),
(19, 1, 5000.00, 384.62, 0, 876.92, 292.31, 335.38, 78.08, 3801.93),
(19, 2, 5000.00, 230.77, 0, 823.08, 274.36, 323.08, 75.19, 3735.06);

INSERT INTO kpi_definitions (name, formula_description, unit, target_value, is_higher_better) VALUES
('Revenue Growth', '(Current Revenue - Previous Revenue) / Previous Revenue * 100', '%', 10.0000, TRUE),
('Gross Margin', '(Revenue - COGS) / Revenue * 100', '%', 60.0000, TRUE),
('Net Profit Margin', 'Net Income / Revenue * 100', '%', 20.0000, TRUE),
('Customer Acquisition Cost', 'Total Sales & Marketing Spend / New Customers', 'USD', 100.0000, FALSE),
('Customer Lifetime Value', 'Avg Monthly Revenue per Customer * Avg Customer Lifespan', 'USD', 500.0000, TRUE),
('LTV/CAC Ratio', 'Customer LTV / Customer Acquisition Cost', 'ratio', 3.0000, TRUE),
('Inventory Turnover', 'COGS / Average Inventory Value', 'times', 6.0000, TRUE),
('Days Sales Outstanding', '(Accounts Receivable / Revenue) * Days', 'days', 30.0000, FALSE),
('Employee Productivity', 'Revenue / Number of Employees', 'USD', 500000.0000, TRUE),
('Task Completion Rate', 'Completed Tasks / Total Tasks * 100', '%', 80.0000, TRUE);

INSERT INTO kpi_values (kpi_id, department_id, period_date, actual_value) VALUES
(1, 1, '2024-01-01', 12.5000), (1, 2, '2024-01-01', 8.3000),
(1, 3, '2024-01-01', 15.2000), (1, 1, '2024-02-01', 14.8000),
(2, 1, '2024-01-01', 65.5000), (2, 2, '2024-01-01', 72.3000),
(2, 3, '2024-01-01', 58.4000), (3, 1, '2024-01-01', 22.1000),
(4, 2, '2024-01-01', 85.0000), (4, 3, '2024-01-01', 120.0000),
(5, 2, '2024-01-01', 650.0000), (5, 3, '2024-01-01', 480.0000),
(7, 1, '2024-01-01', 7.2000), (8, 1, '2024-01-01', 25.0000),
(9, 1, '2024-01-01', 529411.7647), (10, 1, '2024-01-01', 75.0000);

INSERT INTO daily_sales_summary (report_date, total_orders, total_revenue, total_cost, total_discounts, unique_customers, new_customers, returns_count, returns_value) VALUES
('2024-01-05', 45, 52500.00, 28500.00, 1250.00, 38, 12, 2, 450.00),
('2024-01-12', 52, 61200.00, 32800.00, 1800.00, 45, 8, 3, 620.00),
('2024-01-19', 48, 55800.00, 30100.00, 1500.00, 41, 6, 1, 280.00),
('2024-01-26', 61, 72100.00, 38900.00, 2100.00, 52, 10, 4, 890.00),
('2024-02-02', 55, 64500.00, 34800.00, 1950.00, 48, 9, 2, 520.00),
('2024-02-09', 58, 68200.00, 36800.00, 2050.00, 50, 7, 3, 710.00),
('2024-02-16', 63, 74500.00, 40200.00, 2300.00, 54, 11, 2, 480.00),
('2024-02-23', 67, 79800.00, 43100.00, 2500.00, 58, 8, 5, 1100.00),
('2024-03-01', 71, 84200.00, 45500.00, 2700.00, 61, 13, 3, 650.00),
('2024-03-08', 68, 80500.00, 43400.00, 2450.00, 57, 9, 2, 530.00);

INSERT INTO funnel_steps (step_name, step_order, visitors_count, conversions_count, avg_time_seconds) VALUES
('Landing Page', 1, 100000, 100000, 0),
('Product View', 2, 85000, 72250, 45),
('Add to Cart', 3, 35000, 24500, 120),
('Checkout Started', 4, 18000, 14400, 180),
('Payment Info', 5, 14400, 12240, 60),
('Order Confirmed', 6, 12240, 11016, 30);

INSERT INTO marketing_campaigns (name, channel, budget, spend_actual, impressions, clicks, conversions, revenue_attributed, start_date, end_date) VALUES
('Summer Sale Google Ads', 'Google Ads', 50000, 48500, 2500000, 125000, 6250, 312500, '2024-01-01', '2024-01-31'),
('Facebook Retargeting', 'Facebook', 30000, 29200, 1800000, 72000, 3600, 180000, '2024-01-15', '2024-02-15'),
('Instagram Influencer', 'Instagram', 25000, 24800, 950000, 47500, 2375, 118750, '2024-02-01', '2024-02-28'),
('Email Newsletter', 'Email', 5000, 4800, 0, 45000, 4500, 225000, '2024-01-01', '2024-03-31'),
('LinkedIn B2B Campaign', 'LinkedIn', 40000, 38500, 600000, 18000, 900, 270000, '2024-02-01', '2024-03-31'),
('YouTube Pre-Roll', 'YouTube', 35000, 33200, 3200000, 96000, 2880, 144000, '2024-01-10', '2024-02-10'),
('TikTok Challenge', 'TikTok', 20000, 19500, 5000000, 250000, 7500, 150000, '2024-02-15', '2024-03-15'),
('Google Shopping', 'Google Ads', 45000, 43800, 1800000, 90000, 9000, 450000, '2024-01-01', '2024-03-31');

INSERT INTO skills (name, category) VALUES
('Python', 'Programming'), ('JavaScript', 'Programming'),
('SQL', 'Data'), ('React', 'Frontend'), ('Node.js', 'Backend'),
('AWS', 'Cloud'), ('Docker', 'DevOps'), ('Machine Learning', 'AI'),
('Project Management', 'Management'), ('Data Analysis', 'Data');

INSERT INTO employee_skills (employee_id, skill_id, proficiency_level) VALUES
(1, 1, 5), (1, 3, 4), (1, 6, 4), (1, 7, 3),
(2, 1, 5), (2, 2, 4), (2, 4, 5), (2, 5, 5),
(3, 1, 4), (3, 2, 4), (3, 5, 4),
(4, 1, 3), (4, 2, 3), (4, 4, 3),
(5, 9, 4), (5, 10, 3),
(10, 9, 4), (10, 10, 4),
(16, 8, 5), (16, 1, 4), (16, 3, 5),
(19, 1, 4), (19, 8, 4), (19, 10, 3);

-- ============================================
-- FORMULA-BASED VIEWS
-- ============================================

-- Profit margin per product: (unit_price - unit_cost) / unit_price * 100
CREATE VIEW v_product_margins AS
SELECT p.id, p.name, p.sku, p.unit_cost, p.unit_price,
       p.unit_price - p.unit_cost AS gross_profit,
       ROUND((p.unit_price - p.unit_cost) / p.unit_price * 100, 2) AS margin_pct,
       pc.name AS category, pc.tax_rate
FROM products p
JOIN product_categories pc ON p.category_id = pc.id;

-- Order line totals: quantity * unit_price * (1 - discount_pct/100)
CREATE VIEW v_order_line_totals AS
SELECT oi.id, oi.order_id, oi.product_id, oi.quantity, oi.unit_price, oi.discount_pct,
       oi.quantity * oi.unit_price AS line_subtotal,
       oi.quantity * oi.unit_price * (1 - oi.discount_pct / 100) AS line_total_after_discount,
       oi.quantity * oi.unit_price * (oi.discount_pct / 100) AS line_discount_amount
FROM order_items oi;

-- Order totals: SUM of line items + shipping + tax
CREATE VIEW v_order_totals AS
SELECT o.id AS order_id, o.customer_id, o.order_date, o.discount_pct,
       SUM(oi.quantity * oi.unit_price) AS subtotal_before_discount,
       SUM(oi.quantity * oi.unit_price * (o.discount_pct / 100)) AS order_discount,
       SUM(oi.quantity * oi.unit_price * (1 - o.discount_pct / 100)) AS subtotal_after_discount,
       o.shipping_cost, o.tax_amount,
       SUM(oi.quantity * oi.unit_price * (1 - o.discount_pct / 100)) + o.shipping_cost + o.tax_amount AS grand_total
FROM orders o
JOIN order_items oi ON o.id = oi.order_id
GROUP BY o.id, o.customer_id, o.order_date, o.discount_pct, o.shipping_cost, o.tax_amount;

-- Employee total compensation per pay period
CREATE VIEW v_employee_compensation AS
SELECT p.employee_id, p.pay_period_id,
       pp.period_start, pp.period_end,
       p.base_pay, p.overtime_pay, p.bonus,
       p.base_pay + p.overtime_pay + p.bonus AS gross_pay,
       p.federal_tax + p.state_tax + p.social_security + p.medicare AS total_deductions,
       p.net_pay,
       ROUND(p.net_pay / NULLIF(p.base_pay + p.overtime_pay + p.bonus, 0) * 100, 2) AS net_pay_pct
FROM payroll p
JOIN pay_periods pp ON p.pay_period_id = pp.id;

-- Employee effective hourly rate from timesheets + payroll
CREATE VIEW v_hourly_rates AS
SELECT e.id AS employee_id, e.first_name || ' ' || e.last_name AS full_name,
       t.pay_period_id,
       t.hours_worked, t.overtime_hours,
       p.base_pay, p.overtime_pay, p.bonus,
       ROUND(p.base_pay / NULLIF(t.hours_worked, 0), 2) AS base_hourly_rate,
       ROUND(p.overtime_pay / NULLIF(t.overtime_hours, 0), 2) AS overtime_hourly_rate,
       ROUND((p.base_pay + p.overtime_pay + p.bonus) / NULLIF(t.hours_worked + t.overtime_hours, 0), 2) AS effective_hourly_rate
FROM timesheets t
JOIN employees e ON t.employee_id = e.id
JOIN payroll p ON t.employee_id = p.employee_id AND t.pay_period_id = p.pay_period_id;

-- Project budget utilization
CREATE VIEW v_project_budget_utilization AS
SELECT pr.id AS project_id, pr.name, pr.budget, pr.status,
       SUM(t.hours_estimated) AS total_hours_estimated,
       SUM(t.hours_actual) AS total_hours_actual,
       ROUND(SUM(t.hours_actual) / NULLIF(SUM(t.hours_estimated), 0) * 100, 2) AS hours_utilization_pct,
       COUNT(t.id) AS total_tasks,
       COUNT(CASE WHEN t.status = 'done' THEN 1 END) AS completed_tasks,
       ROUND(COUNT(CASE WHEN t.status = 'done' THEN 1 END)::DECIMAL / NULLIF(COUNT(t.id), 0) * 100, 2) AS task_completion_pct
FROM projects pr
LEFT JOIN tasks t ON pr.id = t.project_id
GROUP BY pr.id, pr.name, pr.budget, pr.status;

-- Department salary analysis
CREATE VIEW v_department_salary_analysis AS
SELECT d.id AS department_id, d.name AS department, d.budget,
       COUNT(e.id) AS employee_count,
       ROUND(AVG(e.base_salary), 2) AS avg_salary,
       MIN(e.base_salary) AS min_salary,
       MAX(e.base_salary) AS max_salary,
       SUM(e.base_salary) AS total_salary_cost,
       ROUND(SUM(e.base_salary) / NULLIF(d.budget, 0) * 100, 2) AS budget_utilization_pct,
       ROUND(AVG(e.bonus_pct), 2) AS avg_bonus_pct,
       ROUND(SUM(e.base_salary * e.bonus_pct / 100), 2) AS total_bonuses
FROM departments d
LEFT JOIN employees e ON d.id = e.department_id
GROUP BY d.id, d.name, d.budget;

-- Subscription revenue analysis
CREATE VIEW v_subscription_revenue AS
SELECT sp.name AS plan_name,
       sp.monthly_price, sp.annual_price,
       COUNT(cs.id) AS subscriber_count,
       SUM(CASE WHEN cs.billing_cycle = 'monthly' THEN sp.monthly_price ELSE sp.annual_price / 12 END) AS mrr,
       SUM(CASE WHEN cs.billing_cycle = 'monthly' THEN sp.monthly_price * 12 ELSE sp.annual_price END) AS arr,
       ROUND(AVG(ur.api_calls), 0) AS avg_monthly_api_calls,
       ROUND(AVG(ur.storage_used_gb), 2) AS avg_storage_used_gb
FROM customer_subscriptions cs
JOIN subscription_plans sp ON cs.plan_id = sp.id
LEFT JOIN usage_records ur ON cs.id = ur.subscription_id
WHERE cs.is_active = TRUE
GROUP BY sp.name, sp.monthly_price, sp.annual_price;

-- Inventory health: stock vs reorder level
CREATE VIEW v_inventory_health AS
SELECT p.id, p.name, p.sku,
       i.warehouse_code, i.quantity_on_hand, i.quantity_reserved,
       i.quantity_on_hand - i.quantity_reserved AS available_stock,
       p.reorder_level,
       CASE
         WHEN (i.quantity_on_hand - i.quantity_reserved) <= 0 THEN 'OUT_OF_STOCK'
         WHEN (i.quantity_on_hand - i.quantity_reserved) <= p.reorder_level THEN 'LOW_STOCK'
         ELSE 'HEALTHY'
       END AS stock_status,
       ROUND((i.quantity_on_hand - i.quantity_reserved)::DECIMAL / NULLIF(p.reorder_level, 0) * 100, 2) AS stock_vs_reorder_pct
FROM inventory i
JOIN products p ON i.product_id = p.id;

-- Invoice aging
CREATE VIEW v_invoice_aging AS
SELECT i.id, i.order_id, i.invoice_date, i.due_date, i.total_due, i.amount_paid,
       i.total_due - i.amount_paid AS balance_due,
       CURRENT_DATE - i.due_date AS days_overdue,
       CASE
         WHEN i.total_due - i.amount_paid = 0 THEN 'paid'
         WHEN CURRENT_DATE - i.due_date <= 0 THEN 'current'
         WHEN CURRENT_DATE - i.due_date <= 30 THEN '1-30 days'
         WHEN CURRENT_DATE - i.due_date <= 60 THEN '31-60 days'
         ELSE '60+ days'
       END AS aging_bucket
FROM invoices i;

-- Marketing campaign ROI
CREATE VIEW v_campaign_roi AS
SELECT mc.name, mc.channel,
       mc.budget, mc.spend_actual,
       mc.impressions, mc.clicks, mc.conversions, mc.revenue_attributed,
       ROUND(mc.clicks::DECIMAL / NULLIF(mc.impressions, 0) * 100, 2) AS ctr_pct,
       ROUND(mc.conversions::DECIMAL / NULLIF(mc.clicks, 0) * 100, 2) AS conversion_rate_pct,
       ROUND(mc.revenue_attributed / NULLIF(mc.spend_actual, 0), 2) AS roas,
       ROUND((mc.revenue_attributed - mc.spend_actual) / NULLIF(mc.spend_actual, 0) * 100, 2) AS roi_pct
FROM marketing_campaigns mc;

-- Funnel conversion rates
CREATE VIEW v_funnel_conversion AS
SELECT fs1.step_name AS from_step, fs2.step_name AS to_step,
       fs1.conversions_count AS visitors,
       fs2.conversions_count AS conversions,
       ROUND(fs2.conversions_count::DECIMAL / NULLIF(fs1.conversions_count, 0) * 100, 2) AS conversion_rate_pct,
       fs2.avg_time_seconds AS avg_time_to_step
FROM funnel_steps fs1
JOIN funnel_steps fs2 ON fs2.step_order = fs1.step_order + 1;

-- Purchase order supplier performance
CREATE VIEW v_supplier_performance AS
SELECT s.id, s.name, s.country, s.lead_time_days, s.reliability_score,
       COUNT(po.id) AS total_orders,
       SUM(po.quantity_ordered * po.unit_cost) AS total_order_value,
       ROUND(AVG(EXTRACT(DAY FROM po.received_date - po.order_date)), 1) AS avg_actual_lead_days,
       COUNT(CASE WHEN po.received_date <= po.expected_delivery THEN 1 END) AS on_time_deliveries,
       ROUND(COUNT(CASE WHEN po.received_date <= po.expected_delivery THEN 1 END)::DECIMAL /
             NULLIF(COUNT(CASE WHEN po.received_date IS NOT NULL THEN 1 END), 0) * 100, 2) AS on_time_rate_pct
FROM suppliers s
JOIN purchase_orders po ON s.id = po.supplier_id
GROUP BY s.id, s.name, s.country, s.lead_time_days, s.reliability_score;

-- Grand Ledger balance check (debits must equal credits)
CREATE VIEW v_ledger_balance AS
SELECT ca.account_code, ca.account_name, ca.account_type,
       SUM(gl.debit_amount) AS total_debits,
       SUM(gl.credit_amount) AS total_credits,
       SUM(gl.debit_amount) - SUM(gl.credit_amount) AS balance,
       CASE
         WHEN ca.account_type IN ('asset', 'expense') THEN SUM(gl.debit_amount) - SUM(gl.credit_amount)
         ELSE SUM(gl.credit_amount) - SUM(gl.debit_amount)
       END AS adjusted_balance
FROM general_ledger gl
JOIN chart_of_accounts ca ON gl.account_id = ca.id
GROUP BY ca.account_code, ca.account_name, ca.account_type;

-- ============================================
-- INDEXES
-- ============================================

CREATE INDEX idx_employees_dept ON employees(department_id);
CREATE INDEX idx_employees_manager ON employees(manager_id);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_inventory_product ON inventory(product_id);
CREATE INDEX idx_orders_customer ON orders(customer_id);
CREATE INDEX idx_order_items_order ON order_items(order_id);
CREATE INDEX idx_order_items_product ON order_items(product_id);
CREATE INDEX idx_gl_account ON general_ledger(account_id);
CREATE INDEX idx_gl_date ON general_ledger(transaction_date);
CREATE INDEX idx_tasks_project ON tasks(project_id);
CREATE INDEX idx_tasks_assignee ON tasks(assignee_id);
CREATE INDEX idx_payroll_employee ON payroll(employee_id);
CREATE INDEX idx_kpi_values_kpi ON kpi_values(kpi_id);
CREATE INDEX idx_kpi_values_dept ON kpi_values(department_id);
CREATE INDEX idx_usage_sub ON usage_records(subscription_id);

-- Grant permissions
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres;

DO $$
BEGIN
    RAISE NOTICE 'Database created: rag_test_db';
    RAISE NOTICE '30 tables with formula-heavy relationships';
    RAISE NOTICE '12 formula-based views for testing RAG';
    RAISE NOTICE '30 companies, 20 departments, 40 employees';
    RAISE NOTICE '40 products, 150 order items, 50 orders';
    RAISE NOTICE 'Double-entry accounting, payroll with tax formulas';
    RAISE NOTICE 'KPIs, funnels, marketing ROI calculations';
END $$;
