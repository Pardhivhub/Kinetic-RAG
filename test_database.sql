-- Universal RAG Test Database
-- Creates 25 random tables with realistic data for testing

-- Create database
DROP DATABASE IF EXISTS rag_test_db;
CREATE DATABASE rag_test_db;

\c rag_test_db;

-- 1. Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    full_name VARCHAR(100),
    password_hash VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE
);

-- 2. Products table
CREATE TABLE products (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    description TEXT,
    price DECIMAL(10,2),
    category VARCHAR(50),
    stock_quantity INTEGER,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. Orders table
CREATE TABLE orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    total_amount DECIMAL(10,2),
    status VARCHAR(20),
    shipping_address TEXT,
    order_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Order items
CREATE TABLE order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id),
    product_id INTEGER REFERENCES products(id),
    quantity INTEGER,
    unit_price DECIMAL(10,2)
);

-- 5. Categories
CREATE TABLE categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50),
    description TEXT,
    parent_id INTEGER REFERENCES categories(id)
);

-- 6. Reviews
CREATE TABLE reviews (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    product_id INTEGER REFERENCES products(id),
    rating INTEGER CHECK (rating >= 1 AND rating <= 5),
    comment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. Addresses
CREATE TABLE addresses (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    street VARCHAR(200),
    city VARCHAR(100),
    state VARCHAR(50),
    zip_code VARCHAR(20),
    country VARCHAR(50)
);

-- 8. Payments
CREATE TABLE payments (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id),
    amount DECIMAL(10,2),
    payment_method VARCHAR(50),
    transaction_id VARCHAR(100),
    paid_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. Employees
CREATE TABLE employees (
    id SERIAL PRIMARY KEY,
    first_name VARCHAR(50),
    last_name VARCHAR(50),
    department VARCHAR(50),
    position VARCHAR(100),
    salary DECIMAL(10,2),
    hire_date DATE,
    manager_id INTEGER REFERENCES employees(id)
);

-- 10. Projects
CREATE TABLE projects (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    description TEXT,
    start_date DATE,
    end_date DATE,
    budget DECIMAL(12,2),
    status VARCHAR(20)
);

-- 11. Project members
CREATE TABLE project_members (
    id SERIAL PRIMARY KEY,
    project_id INTEGER REFERENCES projects(id),
    employee_id INTEGER REFERENCES employees(id),
    role VARCHAR(50),
    joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 12. Tasks
CREATE TABLE tasks (
    id SERIAL PRIMARY KEY,
    project_id INTEGER REFERENCES projects(id),
    assignee_id INTEGER REFERENCES employees(id),
    title VARCHAR(200),
    description TEXT,
    status VARCHAR(20),
    priority INTEGER,
    due_date DATE
);

-- 13. Tags
CREATE TABLE tags (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50) UNIQUE
);

-- 14. Product tags
CREATE TABLE product_tags (
    product_id INTEGER REFERENCES products(id),
    tag_id INTEGER REFERENCES tags(id),
    PRIMARY KEY (product_id, tag_id)
);

-- 15. Notifications
CREATE TABLE notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    title VARCHAR(100),
    message TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 16. Comments
CREATE TABLE comments (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    parent_id INTEGER REFERENCES comments(id),
    content TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 17. Media files
CREATE TABLE media_files (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    filename VARCHAR(200),
    file_type VARCHAR(50),
    file_size BIGINT,
    uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 18. Messages
CREATE TABLE messages (
    id SERIAL PRIMARY KEY,
    sender_id INTEGER REFERENCES users(id),
    receiver_id INTEGER REFERENCES users(id),
    subject VARCHAR(200),
    body TEXT,
    is_read BOOLEAN DEFAULT FALSE,
    sent_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 19. Log entries
CREATE TABLE log_entries (
    id SERIAL PRIMARY KEY,
    level VARCHAR(10),
    source VARCHAR(100),
    message TEXT,
    stack_trace TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 20. Settings
CREATE TABLE settings (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    setting_key VARCHAR(100),
    setting_value TEXT,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 21. Countries
CREATE TABLE countries (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100),
    code VARCHAR(3),
    continent VARCHAR(50),
    population BIGINT,
    gdp DECIMAL(15,2)
);

-- 22. Languages
CREATE TABLE languages (
    id SERIAL PRIMARY KEY,
    name VARCHAR(50),
    code VARCHAR(10),
    family VARCHAR(50),
    speakers INTEGER
);

-- 23. User languages (many-to-many)
CREATE TABLE user_languages (
    user_id INTEGER REFERENCES users(id),
    language_id INTEGER REFERENCES languages(id),
    proficiency VARCHAR(20),
    PRIMARY KEY (user_id, language_id)
);

-- 24. Subscriptions
CREATE TABLE subscriptions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    plan_name VARCHAR(50),
    price DECIMAL(10,2),
    start_date DATE,
    end_date DATE,
    is_active BOOLEAN DEFAULT TRUE
);

-- 25. Audit trail
CREATE TABLE audit_trail (
    id SERIAL PRIMARY KEY,
    table_name VARCHAR(100),
    record_id INTEGER,
    action VARCHAR(10),
    old_values JSONB,
    new_values JSONB,
    changed_by INTEGER REFERENCES users(id),
    changed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Insert sample data

-- Users (20)
INSERT INTO users (username, email, full_name, is_active) VALUES
('john_doe', 'john@example.com', 'John Doe', TRUE),
('jane_smith', 'jane@example.com', 'Jane Smith', TRUE),
('bob_wilson', 'bob@example.com', 'Bob Wilson', TRUE),
('alice_jones', 'alice@example.com', 'Alice Jones', TRUE),
('charlie_brown', 'charlie@example.com', 'Charlie Brown', FALSE),
('diana_prince', 'diana@example.com', 'Diana Prince', TRUE),
('edward_norton', 'edward@example.com', 'Edward Norton', TRUE),
('fiona_apple', 'fiona@example.com', 'Fiona Apple', TRUE),
('george_lucas', 'george@example.com', 'George Lucas', FALSE),
('helen_hunt', 'helen@example.com', 'Helen Hunt', TRUE),
('ivan_petrov', 'ivan@example.com', 'Ivan Petrov', TRUE),
('julia_roberts', 'julia@example.com', 'Julia Roberts', TRUE),
('keanu_reeves', 'keanu@example.com', 'Keanu Reeves', TRUE),
('laura_palmer', 'laura@example.com', 'Laura Palmer', FALSE),
('michael_scott', 'michael@example.com', 'Michael Scott', TRUE),
('nancy_drew', 'nancy@example.com', 'Nancy Drew', TRUE),
('oscar_wilde', 'oscar@example.com', 'Oscar Wilde', TRUE),
('patricia_field', 'patricia@example.com', 'Patricia Field', TRUE),
('robert_downey', 'robert@example.com', 'Robert Downey', TRUE),
('sarah_connor', 'sarah@example.com', 'Sarah Connor', TRUE);

-- Products (30)
INSERT INTO products (name, description, price, category, stock_quantity) VALUES
('Laptop Pro 15', 'High-performance laptop with 16GB RAM', 1299.99, 'Electronics', 45),
('Wireless Mouse', 'Ergonomic wireless mouse with USB receiver', 29.99, 'Electronics', 150),
('Mechanical Keyboard', 'RGB mechanical keyboard with Cherry MX switches', 89.99, 'Electronics', 75),
('4K Monitor 27"', 'Ultra HD 27-inch monitor', 399.99, 'Electronics', 30),
('USB-C Hub', 'Multi-port USB-C hub with HDMI', 49.99, 'Electronics', 200),
('Running Shoes', 'Lightweight running shoes for marathon', 129.99, 'Sports', 60),
('Yoga Mat', 'Premium non-slip yoga mat', 39.99, 'Sports', 100),
('Water Bottle', 'Insulated stainless steel water bottle', 24.99, 'Sports', 250),
('Fitness Tracker', 'Smart fitness tracker with heart rate monitor', 149.99, 'Electronics', 80),
('Backpack', 'Waterproof travel backpack 40L', 79.99, 'Accessories', 120),
('Headphones', 'Noise-cancelling over-ear headphones', 249.99, 'Electronics', 50),
('Desk Lamp', 'LED desk lamp with adjustable brightness', 44.99, 'Home', 90),
('Coffee Maker', 'Programmable coffee maker 12-cup', 69.99, 'Kitchen', 35),
('Blender', 'High-speed blender for smoothies', 89.99, 'Kitchen', 40),
('Toaster Oven', 'Convection toaster oven with air fry', 119.99, 'Kitchen', 25),
('Garden Tools Set', 'Complete garden tools set 12-piece', 59.99, 'Garden', 65),
('Plant Pot', 'Ceramic plant pot with drainage', 29.99, 'Garden', 80),
('Notebook Set', 'Premium leather notebook set 3-pack', 34.99, 'Office', 150),
('Pen Collection', 'Executive pen collection 5-piece', 49.99, 'Office', 100),
('Desk Organizer', 'Bamboo desk organizer with drawers', 39.99, 'Office', 70),
('Bluetooth Speaker', 'Portable waterproof Bluetooth speaker', 79.99, 'Electronics', 55),
('Smart Watch', 'Multi-sport smartwatch with GPS', 299.99, 'Electronics', 40),
('Camera Tripod', 'Lightweight carbon fiber tripod', 149.99, 'Photography', 30),
('Lens Cleaning Kit', 'Professional camera lens cleaning kit', 24.99, 'Photography', 100),
('Ring Light', '18-inch ring light with stand', 69.99, 'Photography', 45),
('Action Camera', '4K waterproof action camera', 199.99, 'Photography', 35),
('Microphone', 'Condenser microphone for podcasting', 89.99, 'Audio', 60),
('Audio Interface', 'USB audio interface for recording', 149.99, 'Audio', 25),
('MIDI Controller', '25-key MIDI keyboard controller', 59.99, 'Audio', 40),
('Studio Monitors', 'Pair of studio reference monitors', 299.99, 'Audio', 20);

-- Orders (15)
INSERT INTO orders (user_id, total_amount, status, shipping_address) VALUES
(1, 1329.98, 'delivered', '123 Main St, New York, NY 10001'),
(2, 449.98, 'shipped', '456 Oak Ave, Los Angeles, CA 90001'),
(3, 129.99, 'delivered', '789 Pine Rd, Chicago, IL 60601'),
(4, 89.99, 'processing', '321 Elm St, Houston, TX 77001'),
(5, 299.98, 'cancelled', '654 Maple Dr, Phoenix, AZ 85001'),
(6, 149.99, 'delivered', '987 Cedar Ln, San Antonio, TX 78201'),
(7, 69.99, 'shipped', '159 Birch St, San Diego, CA 92101'),
(8, 199.98, 'processing', '753 Walnut Ave, Dallas, TX 75201'),
(9, 349.99, 'delivered', '246 Spruce Rd, San Jose, CA 95101'),
(10, 119.99, 'shipped', '864 Aspen Dr, Austin, TX 78701'),
(11, 59.99, 'delivered', '135 Poplar St, Jacksonville, FL 32099'),
(12, 179.98, 'processing', '468 Willow Ln, Fort Worth, TX 76101'),
(13, 249.99, 'delivered', '942 Hickory Ave, Columbus, OH 43215'),
(14, 89.99, 'shipped', '357 Sycamore Rd, Charlotte, NC 28201'),
(15, 159.98, 'delivered', '751 Chestnut Dr, Indianapolis, IN 46201');

-- Order items
INSERT INTO order_items (order_id, product_id, quantity, unit_price) VALUES
(1, 1, 1, 1299.99), (1, 2, 1, 29.99),
(2, 4, 1, 399.99), (2, 5, 1, 49.99),
(3, 6, 1, 129.99),
(4, 3, 1, 89.99),
(5, 9, 1, 149.99), (5, 10, 1, 79.99),
(6, 9, 1, 149.99),
(7, 12, 1, 44.99), (7, 13, 1, 24.99),
(8, 22, 1, 199.99),
(9, 11, 1, 249.99),
(10, 15, 1, 119.99),
(11, 17, 1, 59.99),
(12, 19, 2, 89.99),
(13, 23, 1, 149.99),
(14, 27, 1, 89.99),
(15, 28, 1, 149.99);

-- Categories
INSERT INTO categories (name, description, parent_id) VALUES
('Electronics', 'Electronic devices and accessories', NULL),
('Sports', 'Sports and fitness equipment', NULL),
('Home', 'Home and living products', NULL),
('Kitchen', 'Kitchen appliances and tools', NULL),
('Garden', 'Garden and outdoor products', NULL),
('Office', 'Office supplies and furniture', NULL),
('Accessories', 'Personal accessories', NULL),
('Photography', 'Camera and photography equipment', NULL),
('Audio', 'Audio equipment and instruments', NULL),
('Computers', 'Computer hardware', 1),
('Audio Devices', 'Speakers and headphones', 1);

-- Reviews
INSERT INTO reviews (user_id, product_id, rating, comment) VALUES
(1, 1, 5, 'Excellent laptop, fast and reliable'),
(2, 1, 4, 'Great performance but a bit heavy'),
(3, 2, 5, 'Perfect mouse for daily use'),
(4, 3, 4, 'Love the mechanical keys'),
(5, 4, 5, 'Stunning display quality'),
(6, 6, 5, 'Very comfortable for long runs'),
(7, 7, 4, 'Good quality mat'),
(8, 9, 5, 'Tracks everything perfectly'),
(9, 11, 5, 'Best headphones I have owned'),
(10, 13, 4, 'Makes great coffee'),
(11, 16, 5, 'Complete set, good quality'),
(12, 18, 4, 'Nice notebooks'),
(13, 22, 5, 'Amazing watch features'),
(14, 26, 5, 'Great action camera'),
(15, 27, 4, 'Good mic for the price');

-- Addresses
INSERT INTO addresses (user_id, street, city, state, zip_code, country) VALUES
(1, '123 Main St', 'New York', 'NY', '10001', 'USA'),
(2, '456 Oak Ave', 'Los Angeles', 'CA', '90001', 'USA'),
(3, '789 Pine Rd', 'Chicago', 'IL', '60601', 'USA'),
(4, '321 Elm St', 'Houston', 'TX', '77001', 'USA'),
(5, '654 Maple Dr', 'Phoenix', 'AZ', '85001', 'USA'),
(6, '987 Cedar Ln', 'San Antonio', 'TX', '78201', 'USA'),
(7, '159 Birch St', 'San Diego', 'CA', '92101', 'USA'),
(8, '753 Walnut Ave', 'Dallas', 'TX', '75201', 'USA'),
(9, '246 Spruce Rd', 'San Jose', 'CA', '95101', 'USA'),
(10, '864 Aspen Dr', 'Austin', 'TX', '78701', 'USA');

-- Payments
INSERT INTO payments (order_id, amount, payment_method, transaction_id) VALUES
(1, 1329.98, 'credit_card', 'TXN001'),
(2, 449.98, 'paypal', 'TXN002'),
(3, 129.99, 'debit_card', 'TXN003'),
(4, 89.99, 'credit_card', 'TXN004'),
(5, 299.98, 'credit_card', 'TXN005'),
(6, 149.99, 'paypal', 'TXN006'),
(7, 69.99, 'debit_card', 'TXN007'),
(8, 199.98, 'credit_card', 'TXN008'),
(9, 349.99, 'paypal', 'TXN009'),
(10, 119.99, 'credit_card', 'TXN010');

-- Employees
INSERT INTO employees (first_name, last_name, department, position, salary, hire_date, manager_id) VALUES
('James', 'Anderson', 'Engineering', 'Software Engineer', 95000, '2020-01-15', NULL),
('Emily', 'Clark', 'Engineering', 'Senior Engineer', 120000, '2018-06-01', 1),
('Michael', 'Taylor', 'Marketing', 'Marketing Manager', 85000, '2019-03-20', NULL),
('Sarah', 'White', 'Marketing', 'Content Specialist', 65000, '2021-02-10', 3),
('David', 'Brown', 'Sales', 'Sales Representative', 55000, '2020-08-15', NULL),
('Jennifer', 'Davis', 'Sales', 'Sales Manager', 75000, '2019-05-05', 5),
('Robert', 'Miller', 'HR', 'HR Specialist', 60000, '2020-11-20', NULL),
('Lisa', 'Wilson', 'HR', 'HR Manager', 80000, '2018-09-01', 7),
('Daniel', 'Moore', 'Engineering', 'Junior Engineer', 70000, '2022-01-10', 1),
('Jessica', 'Taylor', 'Marketing', 'Social Media Manager', 62000, '2021-06-15', 3);

-- Projects
INSERT INTO projects (name, description, start_date, end_date, budget, status) VALUES
('Website Redesign', 'Complete overhaul of company website', '2024-01-01', '2024-06-30', 150000, 'completed'),
('Mobile App', 'Develop iOS and Android applications', '2024-03-01', '2024-12-31', 250000, 'in_progress'),
('Data Migration', 'Migrate legacy systems to cloud', '2024-02-15', '2024-08-15', 180000, 'in_progress'),
('AI Integration', 'Implement AI features in product', '2024-04-01', '2025-03-31', 350000, 'planning'),
('Security Audit', 'Comprehensive security assessment', '2024-05-01', '2024-07-31', 75000, 'completed');

-- Project members
INSERT INTO project_members (project_id, employee_id, role) VALUES
(1, 1, 'Lead Developer'),
(1, 2, 'Architect'),
(2, 1, 'Mobile Developer'),
(2, 9, 'Junior Developer'),
(3, 2, 'Data Engineer'),
(4, 1, 'AI Engineer'),
(5, 2, 'Security Lead');

-- Tasks
INSERT INTO tasks (project_id, assignee_id, title, description, status, priority, due_date) VALUES
(1, 1, 'Design homepage', 'Create mockups for new homepage', 'completed', 1, '2024-02-15'),
(1, 2, 'Setup infrastructure', 'Configure cloud infrastructure', 'completed', 1, '2024-01-30'),
(2, 1, 'iOS prototype', 'Build initial iOS prototype', 'in_progress', 2, '2024-06-30'),
(2, 9, 'Android UI', 'Design Android user interface', 'in_progress', 3, '2024-07-15'),
(3, 2, 'Data mapping', 'Map legacy data structures', 'completed', 1, '2024-03-30'),
(4, 1, 'Research ML models', 'Evaluate ML model options', 'todo', 2, '2024-06-15'),
(5, 2, 'Vulnerability scan', 'Run comprehensive vulnerability scan', 'completed', 1, '2024-06-01');

-- Tags
INSERT INTO tags (name) VALUES
('electronics'), ('wireless'), ('premium'), ('budget'),
('portable'), ('durable'), ('eco-friendly'), ('smart'),
('professional'), ('beginner');

-- Product tags
INSERT INTO product_tags (product_id, tag_id) VALUES
(1, 1), (1, 3), (1, 9),
(2, 1), (2, 2), (2, 5),
(3, 1), (3, 9),
(6, 6), (6, 5),
(9, 1), (9, 8),
(11, 1), (11, 3), (11, 2),
(16, 6), (16, 7),
(22, 1), (22, 8), (22, 3);

-- Notifications
INSERT INTO notifications (user_id, title, message, is_read) VALUES
(1, 'Order Shipped', 'Your order #1 has been shipped', TRUE),
(2, 'Order Shipped', 'Your order #2 has been shipped', FALSE),
(3, 'Welcome', 'Welcome to our platform!', TRUE),
(4, 'Payment Received', 'Payment of $89.99 received', FALSE),
(5, 'Order Cancelled', 'Your order #5 has been cancelled', TRUE),
(1, 'Review Reminder', 'Rate your recent purchase', FALSE),
(2, 'Special Offer', 'Get 20% off your next order', FALSE),
(6, 'Delivery Update', 'Your package will arrive tomorrow', TRUE),
(7, 'Account Update', 'Your profile has been updated', TRUE),
(8, 'New Feature', 'Check out our new feature!', FALSE);

-- Comments
INSERT INTO comments (user_id, content) VALUES
(1, 'Great product, highly recommend!'),
(2, 'Shipping was fast, item as described'),
(3, 'Good value for money'),
(4, 'Could be better in some areas'),
(5, 'Not what I expected'),
(6, 'Excellent customer service'),
(7, 'Will buy again'),
(8, 'Fast delivery, good packaging'),
(9, 'Product quality is top notch'),
(10, 'Reasonable price for the features');

-- Media files
INSERT INTO media_files (user_id, filename, file_type, file_size) VALUES
(1, 'profile_photo.jpg', 'image/jpeg', 2500000),
(2, 'product_review.png', 'image/png', 1500000),
(3, 'invoice_march.pdf', 'application/pdf', 500000),
(4, 'meeting_notes.docx', 'application/vnd.openxmlformats', 25000),
(5, 'presentation.pptx', 'application/vnd.ms-powerpoint', 5000000),
(1, 'receipt.pdf', 'application/pdf', 150000),
(6, 'logo.png', 'image/png', 800000),
(7, 'banner.jpg', 'image/jpeg', 3000000),
(8, 'contract.pdf', 'application/pdf', 750000),
(9, 'report.xlsx', 'application/vnd.ms-excel', 100000);

-- Messages
INSERT INTO messages (sender_id, receiver_id, subject, body, is_read) VALUES
(1, 2, 'Hello', 'Hi Jane, how are you?', TRUE),
(2, 1, 'Re: Hello', 'Hi John, I am good!', TRUE),
(3, 4, 'Project Update', 'Here is the latest update', FALSE),
(5, 6, 'Meeting Request', 'Can we schedule a meeting?', TRUE),
(7, 8, 'Question', 'I have a question about the product', FALSE),
(9, 10, 'Feedback', 'Great work on the project!', TRUE),
(1, 3, 'Collaboration', 'Would you like to collaborate?', FALSE),
(4, 5, 'Follow up', 'Following up on our conversation', TRUE),
(6, 7, 'Thank you', 'Thanks for your help!', TRUE),
(8, 9, 'Invitation', 'You are invited to the event', FALSE);

-- Log entries
INSERT INTO log_entries (level, source, message) VALUES
('INFO', 'auth', 'User john_doe logged in'),
('WARN', 'payment', 'Payment processing slow'),
('ERROR', 'database', 'Connection timeout'),
('INFO', 'api', 'Request processed successfully'),
('DEBUG', 'cache', 'Cache miss for key user_1'),
('ERROR', 'auth', 'Failed login attempt'),
('INFO', 'system', 'System startup complete'),
('WARN', 'memory', 'High memory usage detected'),
('INFO', 'deploy', 'Deployment completed'),
('ERROR', 'network', 'Network connection lost');

-- Settings
INSERT INTO settings (user_id, setting_key, setting_value) VALUES
(1, 'theme', 'dark'),
(1, 'notifications', 'enabled'),
(2, 'theme', 'light'),
(2, 'language', 'en'),
(3, 'timezone', 'America/New_York'),
(4, 'currency', 'USD'),
(5, 'theme', 'dark'),
(6, 'notifications', 'disabled'),
(7, 'language', 'es'),
(8, 'timezone', 'Europe/London');

-- Countries
INSERT INTO countries (name, code, continent, population, gdp) VALUES
('United States', 'USA', 'North America', 331000000, 21400000000000),
('Canada', 'CAN', 'North America', 38000000, 1640000000000),
('United Kingdom', 'GBR', 'Europe', 67000000, 2830000000000),
('Germany', 'DEU', 'Europe', 83000000, 3850000000000),
('France', 'FRA', 'Europe', 67000000, 2720000000000),
('Japan', 'JPN', 'Asia', 126000000, 5080000000000),
('China', 'CHN', 'Asia', 1400000000, 14300000000000),
('India', 'IND', 'Asia', 1380000000, 2870000000000),
('Brazil', 'BRA', 'South America', 212000000, 1440000000000),
('Australia', 'AUS', 'Oceania', 25000000, 1390000000000);

-- Languages
INSERT INTO languages (name, code, family, speakers) VALUES
('English', 'en', 'Germanic', 1500000000),
('Spanish', 'es', 'Romance', 500000000),
('Mandarin', 'zh', 'Sino-Tibetan', 1100000000),
('Hindi', 'hi', 'Indo-European', 600000000),
('Arabic', 'ar', 'Semitic', 310000000),
('Portuguese', 'pt', 'Romance', 230000000),
('Russian', 'ru', 'Slavic', 255000000),
('Japanese', 'ja', 'Japonic', 128000000),
('German', 'de', 'Germanic', 100000000),
('French', 'fr', 'Romance', 80000000);

-- User languages
INSERT INTO user_languages (user_id, language_id, proficiency) VALUES
(1, 1, 'native'), (1, 2, 'intermediate'),
(2, 1, 'native'), (2, 3, 'basic'),
(3, 1, 'native'), (3, 9, 'advanced'),
(4, 1, 'native'), (4, 2, 'advanced'),
(5, 1, 'native'),
(6, 1, 'advanced'), (6, 4, 'native'),
(7, 1, 'native'), (7, 10, 'intermediate'),
(8, 1, 'advanced'), (8, 8, 'basic'),
(9, 1, 'native'), (9, 6, 'intermediate'),
(10, 1, 'native'), (10, 5, 'basic');

-- Subscriptions
INSERT INTO subscriptions (user_id, plan_name, price, start_date, end_date, is_active) VALUES
(1, 'Premium', 29.99, '2024-01-01', '2025-01-01', TRUE),
(2, 'Basic', 9.99, '2024-02-01', '2025-02-01', TRUE),
(3, 'Premium', 29.99, '2024-03-01', '2024-09-01', FALSE),
(4, 'Enterprise', 99.99, '2024-01-15', '2025-01-15', TRUE),
(5, 'Basic', 9.99, '2024-04-01', '2024-07-01', FALSE),
(6, 'Premium', 29.99, '2024-02-15', '2025-02-15', TRUE),
(7, 'Basic', 9.99, '2024-05-01', '2025-05-01', TRUE),
(8, 'Enterprise', 99.99, '2024-01-01', '2025-01-01', TRUE);

-- Audit trail
INSERT INTO audit_trail (table_name, record_id, action, new_values, changed_by) VALUES
('users', 1, 'UPDATE', '{"email": "john.doe@example.com"}', 1),
('products', 1, 'UPDATE', '{"price": 1199.99}', 1),
('orders', 1, 'INSERT', '{"status": "pending"}', 1),
('users', 5, 'UPDATE', '{"is_active": false}', 5),
('products', 10, 'INSERT', '{"name": "Backpack"}', 1);

-- Create indexes for better query performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_products_category ON products(category);
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_reviews_product_id ON reviews(product_id);
CREATE INDEX idx_tasks_project_id ON tasks(project_id);
CREATE INDEX idx_tasks_status ON tasks(status);
CREATE INDEX idx_log_entries_level ON log_entries(level);
CREATE INDEX idx_log_entries_created_at ON log_entries(created_at);

-- Create views for common queries
CREATE VIEW user_order_summary AS
SELECT 
    u.id,
    u.username,
    u.email,
    COUNT(o.id) as total_orders,
    SUM(o.total_amount) as total_spent,
    MAX(o.order_date) as last_order_date
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
GROUP BY u.id, u.username, u.email;

CREATE VIEW product_performance AS
SELECT 
    p.id,
    p.name,
    p.price,
    p.category,
    COUNT(DISTINCT oi.order_id) as times_sold,
    SUM(oi.quantity) as total_quantity_sold,
    AVG(r.rating) as avg_rating,
    COUNT(DISTINCT r.id) as review_count
FROM products p
LEFT JOIN order_items oi ON p.id = oi.product_id
LEFT JOIN reviews r ON p.id = r.product_id
GROUP BY p.id, p.name, p.price, p.category;

CREATE VIEW employee_hierarchy AS
SELECT 
    e.id,
    e.first_name,
    e.last_name,
    e.department,
    e.position,
    e.salary,
    m.first_name as manager_first_name,
    m.last_name as manager_last_name
FROM employees e
LEFT JOIN employees m ON e.manager_id = m.id;

-- Grant permissions (for testing)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres;

-- Summary
DO $$
BEGIN
    RAISE NOTICE 'Database created successfully!';
    RAISE NOTICE 'Tables: 25';
    RAISE NOTICE 'Users: 20';
    RAISE NOTICE 'Products: 30';
    RAISE NOTICE 'Orders: 15';
    RAISE NOTICE 'Sample data inserted in all tables';
    RAISE NOTICE 'Views and indexes created for testing';
END $$;
