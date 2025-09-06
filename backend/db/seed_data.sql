-- =====================================================
-- Coffee Shop Management System - Seed Data
-- Phase 1: User Authentication & Basic UI
-- File: seed_data.sql
-- =====================================================

-- This file contains additional seed data for development and testing
-- Run this after 001_user_auth.sql

-- =====================================================
-- ADDITIONAL TEST USERS
-- =====================================================

-- Insert additional staff members
INSERT INTO users (
    username, 
    email, 
    password_hash, 
    role, 
    status, 
    first_name, 
    last_name,
    phone,
    email_verified
) VALUES 
(
    'barista1',
    'barista1@coffeeshop.com',
    hash_password('barista123'),
    'staff',
    'active',
    'สมชาย',
    'ใจดี',
    '081-234-5678',
    TRUE
),
(
    'barista2',
    'barista2@coffeeshop.com',
    hash_password('barista123'),
    'staff',
    'active',
    'สมหญิง',
    'รักงาน',
    '082-345-6789',
    TRUE
),
(
    'cashier1',
    'cashier1@coffeeshop.com',
    hash_password('cashier123'),
    'staff',
    'active',
    'นภัสสร',
    'ยิ้มแย้ม',
    '083-456-7890',
    TRUE
);

-- Insert sample customer users
INSERT INTO users (
    username, 
    email, 
    password_hash, 
    role, 
    status, 
    first_name, 
    last_name,
    phone,
    date_of_birth,
    gender,
    email_verified
) VALUES 
(
    'customer1',
    'customer1@example.com',
    hash_password('customer123'),
    'customer',
    'active',
    'อนุชา',
    'รักกาแฟ',
    '084-567-8901',
    '1990-05-15',
    'male',
    TRUE
),
(
    'customer2',
    'customer2@example.com',
    hash_password('customer123'),
    'customer',
    'active',
    'สุดา',
    'ชอบลาเต้',
    '085-678-9012',
    '1985-12-20',
    'female',
    TRUE
),
(
    'customer3',
    'customer3@example.com',
    hash_password('customer123'),
    'customer',
    'active',
    'ธนากร',
    'คาปูชิโน่',
    '086-789-0123',
    '1992-08-10',
    'male',
    TRUE
),
(
    'vip_customer',
    'vip@example.com',
    hash_password('vip123'),
    'customer',
    'active',
    'พรีเมียม',
    'ลูกค้าวีไอพี',
    '087-890-1234',
    '1980-03-25',
    'female',
    TRUE
);

-- =====================================================
-- UPDATE USER PROFILES WITH ADDITIONAL DATA
-- =====================================================

-- Update profiles for staff members
UPDATE user_profiles 
SET 
    address_line_1 = '123 ถนนสุขุมวิท',
    city = 'กรุงเทพมหานคร',
    state_province = 'กรุงเทพมหานคร',
    postal_code = '10110',
    country = 'Thailand',
    preferred_language = 'th',
    timezone = 'Asia/Bangkok',
    notification_preferences = '{"email": true, "sms": true, "push": true}'
WHERE user_id IN (
    SELECT id FROM users WHERE username IN ('barista1', 'barista2', 'cashier1')
);

-- Update profiles for customers with diverse addresses
UPDATE user_profiles 
SET 
    address_line_1 = '456 ถนนพหลโยธิน',
    address_line_2 = 'แขวงลาดยาว',
    city = 'กรุงเทพมหานคร',
    state_province = 'กรุงเทพมหานคร',
    postal_code = '10900',
    country = 'Thailand',
    preferred_language = 'th',
    timezone = 'Asia/Bangkok',
    notification_preferences = '{"email": true, "sms": false, "push": true}',
    marketing_consent = TRUE,
    marketing_consent_date = CURRENT_TIMESTAMP,
    tags = ARRAY['regular_customer', 'coffee_lover']
WHERE user_id = (SELECT id FROM users WHERE username = 'customer1');

UPDATE user_profiles 
SET 
    address_line_1 = '789 ถนนรัชดาภิเษก',
    city = 'กรุงเทพมหานคร',
    state_province = 'กรุงเทพมหานคร',
    postal_code = '10320',
    country = 'Thailand',
    preferred_language = 'th',
    timezone = 'Asia/Bangkok',
    notification_preferences = '{"email": true, "sms": true, "push": false}',
    marketing_consent = TRUE,
    marketing_consent_date = CURRENT_TIMESTAMP,
    tags = ARRAY['latte_lover', 'morning_customer']
WHERE user_id = (SELECT id FROM users WHERE username = 'customer2');

UPDATE user_profiles 
SET 
    address_line_1 = '321 ถนนเพชรบุรี',
    city = 'กรุงเทพมหานคร',
    state_province = 'กรุงเทพมหานคร',
    postal_code = '10400',
    country = 'Thailand',
    preferred_language = 'th',
    timezone = 'Asia/Bangkok',
    notification_preferences = '{"email": false, "sms": true, "push": true}',
    marketing_consent = FALSE,
    tags = ARRAY['cappuccino_fan', 'weekend_customer']
WHERE user_id = (SELECT id FROM users WHERE username = 'customer3');

UPDATE user_profiles 
SET 
    address_line_1 = '999 ถนนสีลม',
    address_line_2 = 'ชั้น 25 อาคารสีลมคอมเพล็กซ์',
    city = 'กรุงเทพมหานคร',
    state_province = 'กรุงเทพมหานคร',
    postal_code = '10500',
    country = 'Thailand',
    preferred_language = 'en',
    timezone = 'Asia/Bangkok',
    notification_preferences = '{"email": true, "sms": true, "push": true}',
    marketing_consent = TRUE,
    marketing_consent_date = CURRENT_TIMESTAMP,
    tags = ARRAY['vip_customer', 'premium_member', 'business_customer'],
    notes = 'VIP customer - prefers premium coffee blends and personalized service'
WHERE user_id = (SELECT id FROM users WHERE username = 'vip_customer');

-- =====================================================
-- SAMPLE LOGIN HISTORY DATA
-- =====================================================

-- Insert some sample login history for testing
INSERT INTO user_login_history (
    user_id,
    login_at,
    logout_at,
    ip_address,
    user_agent,
    login_successful,
    device_info
) VALUES 
(
    (SELECT id FROM users WHERE username = 'admin'),
    CURRENT_TIMESTAMP - INTERVAL '2 hours',
    CURRENT_TIMESTAMP - INTERVAL '1 hour',
    '192.168.1.100',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    TRUE,
    '{"device": "desktop", "os": "Windows 10", "browser": "Chrome"}'
),
(
    (SELECT id FROM users WHERE username = 'customer1'),
    CURRENT_TIMESTAMP - INTERVAL '1 day',
    CURRENT_TIMESTAMP - INTERVAL '23 hours',
    '192.168.1.101',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X)',
    TRUE,
    '{"device": "mobile", "os": "iOS 15", "browser": "Safari"}'
),
(
    (SELECT id FROM users WHERE username = 'customer2'),
    CURRENT_TIMESTAMP - INTERVAL '3 days',
    NULL, -- Still logged in
    '192.168.1.102',
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    TRUE,
    '{"device": "desktop", "os": "macOS", "browser": "Safari"}'
);

-- =====================================================
-- SAMPLE ACTIVE SESSIONS
-- =====================================================

-- Insert some active sessions for testing
INSERT INTO user_sessions (
    user_id,
    session_token,
    refresh_token,
    device_info,
    ip_address,
    user_agent,
    expires_at
) VALUES 
(
    (SELECT id FROM users WHERE username = 'admin'),
    generate_secure_token(64),
    generate_secure_token(64),
    '{"device": "desktop", "os": "Windows 10", "browser": "Chrome"}',
    '192.168.1.100',
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
    CURRENT_TIMESTAMP + INTERVAL '24 hours'
),
(
    (SELECT id FROM users WHERE username = 'customer1'),
    generate_secure_token(64),
    generate_secure_token(64),
    '{"device": "mobile", "os": "iOS 15", "browser": "Safari"}',
    '192.168.1.101',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 15_0 like Mac OS X)',
    CURRENT_TIMESTAMP + INTERVAL '24 hours'
),
(
    (SELECT id FROM users WHERE username = 'manager'),
    generate_secure_token(64),
    generate_secure_token(64),
    '{"device": "tablet", "os": "Android 12", "browser": "Chrome"}',
    '192.168.1.103',
    'Mozilla/5.0 (Linux; Android 12; SM-T870)',
    CURRENT_TIMESTAMP + INTERVAL '24 hours'
);

-- =====================================================
-- VERIFICATION AND TESTING QUERIES
-- =====================================================

-- These queries can be used to verify the seed data

-- Count users by role
-- SELECT role, COUNT(*) FROM users GROUP BY role;

-- List all users with their profiles
-- SELECT * FROM user_details ORDER BY created_at;

-- Check active sessions
-- SELECT * FROM active_user_sessions;

-- Recent login activity
-- SELECT 
--     u.username,
--     u.email,
--     h.login_at,
--     h.ip_address,
--     h.login_successful
-- FROM user_login_history h
-- JOIN users u ON h.user_id = u.id
-- ORDER BY h.login_at DESC
-- LIMIT 10;

-- =====================================================
-- PHASE 3: ORDER SYSTEM SEED DATA
-- =====================================================

-- Sample orders for testing
INSERT INTO orders (
    customer_id,
    total_amount,
    subtotal,
    tax_amount,
    status,
    order_type,
    payment_status,
    payment_method,
    table_number,
    customer_name,
    customer_phone,
    special_instructions
) VALUES 
-- Order 1: Completed dine-in order
(
    (SELECT id FROM users WHERE username = 'customer1'),
    165.00,
    150.00,
    15.00,
    'completed',
    'dine_in',
    'paid',
    'card',
    'T01',
    'ลูกค้า ทดสอบ',
    '081-111-1111',
    'ไม่ใส่น้ำตาล'
),
-- Order 2: Preparing takeaway order
(
    (SELECT id FROM users WHERE username = 'customer2'),
    132.00,
    120.00,
    12.00,
    'preparing',
    'takeaway',
    'paid',
    'cash',
    NULL,
    'ลูกค้า สอง',
    '082-222-2222',
    'เอาถุงแยกน้ำแข็ง'
),
-- Order 3: Pending delivery order
(
    (SELECT id FROM users WHERE username = 'customer3'),
    220.00,
    200.00,
    20.00,
    'pending',
    'delivery',
    'pending',
    NULL,
    NULL,
    'ลูกค้า สาม',
    '083-333-3333',
    'โทรก่อนส่ง'
);

-- Sample order items
INSERT INTO order_items (
    order_id,
    product_id,
    product_name,
    product_price,
    quantity,
    unit_price,
    total_price,
    special_instructions
) VALUES 
-- Order 1 items
(
    1,
    (SELECT id FROM products WHERE name = 'Americano' LIMIT 1),
    'Americano',
    80.00,
    2,
    80.00,
    160.00,
    'Extra shot'
),
-- Order 2 items  
(
    2,
    (SELECT id FROM products WHERE name = 'Cappuccino' LIMIT 1),
    'Cappuccino',
    90.00,
    1,
    90.00,
    90.00,
    'Oat milk'
),
(
    2,
    (SELECT id FROM products WHERE name = 'Croissant' LIMIT 1),
    'Croissant',
    65.00,
    1,
    65.00,
    65.00,
    'Warm it up'
),
-- Order 3 items
(
    3,
    (SELECT id FROM products WHERE name = 'Latte' LIMIT 1),
    'Latte',
    95.00,
    2,
    95.00,
    190.00,
    'Large size'
);

-- Sample cart items for active users
INSERT INTO cart_items (
    user_id,
    product_id,
    quantity,
    special_instructions
) VALUES 
-- Customer 1's cart
(
    (SELECT id FROM users WHERE username = 'customer1'),
    (SELECT id FROM products WHERE name = 'Espresso' LIMIT 1),
    1,
    'Double shot'
),
(
    (SELECT id FROM users WHERE username = 'customer1'),
    (SELECT id FROM products WHERE name = 'Muffin' LIMIT 1),
    2,
    NULL
),
-- Customer 2's cart
(
    (SELECT id FROM users WHERE username = 'customer2'),
    (SELECT id FROM products WHERE name = 'Mocha' LIMIT 1),
    1,
    'Extra chocolate'
);

-- Sample order status history
INSERT INTO order_status_history (
    order_id,
    status,
    changed_by,
    notes
) VALUES 
-- Order 1 history
(1, 'pending', (SELECT id FROM users WHERE username = 'admin'), 'Order created'),
(1, 'confirmed', (SELECT id FROM users WHERE username = 'barista1'), 'Order confirmed by barista'),
(1, 'preparing', (SELECT id FROM users WHERE username = 'barista1'), 'Started preparation'),
(1, 'ready', (SELECT id FROM users WHERE username = 'barista1'), 'Order ready for pickup'),
(1, 'completed', (SELECT id FROM users WHERE username = 'cashier1'), 'Order completed and served'),
-- Order 2 history
(2, 'pending', (SELECT id FROM users WHERE username = 'admin'), 'Order created'),
(2, 'confirmed', (SELECT id FROM users WHERE username = 'barista2'), 'Order confirmed'),
(2, 'preparing', (SELECT id FROM users WHERE username = 'barista2'), 'Currently preparing'),
-- Order 3 history
(3, 'pending', (SELECT id FROM users WHERE username = 'admin'), 'Order created, waiting for payment');

-- =====================================================
-- UTILITY FUNCTIONS FOR TESTING
-- =====================================================

-- Function to clear all user data (for testing)
CREATE OR REPLACE FUNCTION clear_all_user_data()
RETURNS VOID AS $$
BEGIN
    -- Delete all sessions
    DELETE FROM user_sessions;
    
    -- Delete login history
    DELETE FROM login_history;
    
    -- Delete user profiles
    DELETE FROM user_profiles;
    
    -- Delete users (except system users)
    DELETE FROM users WHERE role != 'system';
    
    RAISE NOTICE 'All user data cleared successfully';
END;
$$ LANGUAGE plpgsql;

-- Function to clear all order data (for testing)
CREATE OR REPLACE FUNCTION clear_all_order_data()
RETURNS VOID AS $$
BEGIN
    -- Delete order related data in correct order
    DELETE FROM order_status_history;
    DELETE FROM order_item_variants;
    DELETE FROM order_items;
    DELETE FROM orders;
    DELETE FROM cart_item_variants;
    DELETE FROM cart_items;
    
    RAISE NOTICE 'All order data cleared successfully';
END;
$$ LANGUAGE plpgsql;

-- Function to get order statistics
CREATE OR REPLACE FUNCTION get_order_statistics()
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT JSON_BUILD_OBJECT(
        'total_orders', (SELECT COUNT(*) FROM orders),
        'orders_by_status', (
            SELECT JSON_OBJECT_AGG(status, count)
            FROM (
                SELECT status, COUNT(*) as count
                FROM orders
                GROUP BY status
            ) s
        ),
        'orders_by_type', (
            SELECT JSON_OBJECT_AGG(order_type, count)
            FROM (
                SELECT order_type, COUNT(*) as count
                FROM orders
                GROUP BY order_type
            ) t
        ),
        'total_revenue', (
            SELECT COALESCE(SUM(total_amount), 0)
            FROM orders
            WHERE payment_status = 'paid'
        ),
        'average_order_value', (
            SELECT COALESCE(AVG(total_amount), 0)
            FROM orders
            WHERE payment_status = 'paid'
        )
    ) INTO result;
    
    RETURN result;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- CLEANUP FUNCTIONS FOR TESTING
-- =====================================================

-- Function to reset all test data (use with caution!)
CREATE OR REPLACE FUNCTION reset_test_data()
RETURNS VOID AS $$
BEGIN
    -- Delete all sessions
    DELETE FROM user_sessions;
    
    -- Delete login history
    DELETE FROM user_login_history;
    
    -- Delete password history
    DELETE FROM user_password_history;
    
    -- Delete user profiles (except for default users)
    DELETE FROM user_profiles 
    WHERE user_id NOT IN (
        SELECT id FROM users 
        WHERE username IN ('admin', 'manager', 'staff')
    );
    
    -- Delete test users (keep default admin, manager, staff)
    DELETE FROM users 
    WHERE username NOT IN ('admin', 'manager', 'staff');
    
    RAISE NOTICE 'Test data has been reset. Default users (admin, manager, staff) preserved.';
END;
$$ LANGUAGE plpgsql;

-- Function to generate sample data for load testing
CREATE OR REPLACE FUNCTION generate_load_test_data(num_customers INTEGER DEFAULT 100)
RETURNS VOID AS $$
DECLARE
    i INTEGER;
    user_id UUID;
BEGIN
    FOR i IN 1..num_customers LOOP
        INSERT INTO users (
            username,
            email,
            password_hash,
            role,
            status,
            first_name,
            last_name,
            phone,
            email_verified
        ) VALUES (
            'testuser' || i,
            'testuser' || i || '@example.com',
            hash_password('test123'),
            'customer',
            'active',
            'Test',
            'User ' || i,
            '080-000-' || LPAD(i::TEXT, 4, '0'),
            TRUE
        ) RETURNING id INTO user_id;
        
        -- Update profile with sample data
        UPDATE user_profiles 
        SET 
            address_line_1 = i || ' Test Street',
            city = 'Test City',
            postal_code = '10000',
            tags = ARRAY['test_customer', 'load_test']
        WHERE user_id = user_id;
    END LOOP;
    
    RAISE NOTICE 'Generated % test customers', num_customers;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- END OF SEED DATA
-- =====================================================
