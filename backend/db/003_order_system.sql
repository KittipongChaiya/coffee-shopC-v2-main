-- ============================================================================
-- Phase 3: Order System Database Schema
-- ============================================================================
-- Description: Database schema for order management system
-- Version: 1.0
-- Created: 2025-08-23
-- ============================================================================

-- Orders table for managing customer orders
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_number VARCHAR(20) UNIQUE NOT NULL,
    customer_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    total_amount DECIMAL(10,2) NOT NULL CHECK (total_amount >= 0),
    subtotal DECIMAL(10,2) NOT NULL CHECK (subtotal >= 0),
    tax_amount DECIMAL(10,2) DEFAULT 0 CHECK (tax_amount >= 0),
    discount_amount DECIMAL(10,2) DEFAULT 0 CHECK (discount_amount >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled')),
    order_type VARCHAR(20) NOT NULL DEFAULT 'dine_in' CHECK (order_type IN ('dine_in', 'takeaway', 'delivery')),
    payment_status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded')),
    payment_method VARCHAR(20) CHECK (payment_method IN ('cash', 'card', 'digital_wallet', 'points')),
    table_number VARCHAR(10), -- for dine_in orders
    customer_name VARCHAR(100),
    customer_phone VARCHAR(20),
    delivery_address TEXT, -- for delivery orders
    special_instructions TEXT,
    estimated_ready_time TIMESTAMP,
    completed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Order items table for individual products in orders
CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    product_name VARCHAR(100) NOT NULL, -- snapshot of product name at time of order
    product_price DECIMAL(10,2) NOT NULL CHECK (product_price >= 0), -- snapshot of price
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price DECIMAL(10,2) NOT NULL CHECK (unit_price >= 0),
    total_price DECIMAL(10,2) NOT NULL CHECK (total_price >= 0),
    special_instructions TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Order item variants table for customizations (size, temperature, extras)
CREATE TABLE IF NOT EXISTS order_item_variants (
    id SERIAL PRIMARY KEY,
    order_item_id INTEGER NOT NULL REFERENCES order_items(id) ON DELETE CASCADE,
    variant_id INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
    variant_name VARCHAR(50) NOT NULL, -- snapshot of variant name
    variant_type VARCHAR(20) NOT NULL, -- 'size', 'temperature', 'extra'
    price_modifier DECIMAL(10,2) DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Order status history for tracking order progress
CREATE TABLE IF NOT EXISTS order_status_history (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL,
    changed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Cart table for temporary storage of items before checkout
CREATE TABLE IF NOT EXISTS cart_items (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    special_instructions TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, product_id)
);

-- Cart item variants table for customizations in cart
CREATE TABLE IF NOT EXISTS cart_item_variants (
    id SERIAL PRIMARY KEY,
    cart_item_id INTEGER NOT NULL REFERENCES cart_items(id) ON DELETE CASCADE,
    variant_id INTEGER NOT NULL REFERENCES product_variants(id) ON DELETE CASCADE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(cart_item_id, variant_id)
);

-- ============================================================================
-- Indexes for better performance
-- ============================================================================

-- Orders indexes
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_order_type ON orders(order_type);
CREATE INDEX IF NOT EXISTS idx_orders_payment_status ON orders(payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at);
CREATE INDEX IF NOT EXISTS idx_orders_order_number ON orders(order_number);

-- Order items indexes
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_product_id ON order_items(product_id);

-- Cart indexes
CREATE INDEX IF NOT EXISTS idx_cart_items_user_id ON cart_items(user_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_product_id ON cart_items(product_id);

-- Order status history indexes
CREATE INDEX IF NOT EXISTS idx_order_status_history_order_id ON order_status_history(order_id);
CREATE INDEX IF NOT EXISTS idx_order_status_history_created_at ON order_status_history(created_at);

-- ============================================================================
-- Triggers for automatic updates
-- ============================================================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_orders_updated_at 
    BEFORE UPDATE ON orders 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_cart_items_updated_at 
    BEFORE UPDATE ON cart_items 
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Function to generate order number
CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.order_number IS NULL THEN
        NEW.order_number := 'ORD' || TO_CHAR(CURRENT_DATE, 'YYYYMMDD') || 
                           LPAD(NEXTVAL('orders_id_seq')::TEXT, 4, '0');
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to auto-generate order number
CREATE TRIGGER generate_order_number_trigger
    BEFORE INSERT ON orders
    FOR EACH ROW EXECUTE FUNCTION generate_order_number();

-- Function to calculate order totals
CREATE OR REPLACE FUNCTION calculate_order_totals()
RETURNS TRIGGER AS $$
DECLARE
    order_subtotal DECIMAL(10,2);
    order_tax DECIMAL(10,2);
    order_total DECIMAL(10,2);
BEGIN
    -- Calculate subtotal from order items
    SELECT COALESCE(SUM(total_price), 0) INTO order_subtotal
    FROM order_items 
    WHERE order_id = COALESCE(NEW.order_id, OLD.order_id);
    
    -- Calculate tax (10% for now, can be configurable)
    order_tax := order_subtotal * 0.10;
    
    -- Calculate total
    order_total := order_subtotal + order_tax;
    
    -- Update order totals
    UPDATE orders 
    SET subtotal = order_subtotal,
        tax_amount = order_tax,
        total_amount = order_total - COALESCE(discount_amount, 0)
    WHERE id = COALESCE(NEW.order_id, OLD.order_id);
    
    RETURN COALESCE(NEW, OLD);
END;
$$ language 'plpgsql';

-- Trigger to auto-calculate order totals when items change
CREATE TRIGGER calculate_order_totals_trigger
    AFTER INSERT OR UPDATE OR DELETE ON order_items
    FOR EACH ROW EXECUTE FUNCTION calculate_order_totals();

-- Function to log order status changes
CREATE OR REPLACE FUNCTION log_order_status_change()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
        INSERT INTO order_status_history (order_id, status, notes)
        VALUES (NEW.id, NEW.status, 'Status changed from ' || COALESCE(OLD.status, 'null') || ' to ' || NEW.status);
    END IF;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Trigger to log status changes
CREATE TRIGGER log_order_status_change_trigger
    AFTER UPDATE ON orders
    FOR EACH ROW EXECUTE FUNCTION log_order_status_change();

-- ============================================================================
-- Views for common queries
-- ============================================================================

-- View for order details with customer info
CREATE OR REPLACE VIEW order_details AS
SELECT 
    o.*,
    u.username,
    u.email,
    u.first_name,
    u.last_name,
    u.phone as user_phone,
    COUNT(oi.id) as item_count,
    STRING_AGG(DISTINCT p.name, ', ') as product_names
FROM orders o
JOIN users u ON o.customer_id = u.id
LEFT JOIN order_items oi ON o.id = oi.order_id
LEFT JOIN products p ON oi.product_id = p.id
GROUP BY o.id, u.id;

-- View for order items with product details
CREATE OR REPLACE VIEW order_item_details AS
SELECT 
    oi.*,
    p.name as current_product_name,
    p.image_url,
    c.name as category_name,
    COALESCE(
        JSON_AGG(
            JSON_BUILD_OBJECT(
                'variant_name', oiv.variant_name,
                'variant_type', oiv.variant_type,
                'price_modifier', oiv.price_modifier
            )
        ) FILTER (WHERE oiv.id IS NOT NULL), 
        '[]'::json
    ) as variants
FROM order_items oi
JOIN products p ON oi.product_id = p.id
JOIN categories c ON p.category_id = c.id
LEFT JOIN order_item_variants oiv ON oi.id = oiv.order_item_id
GROUP BY oi.id, p.id, c.id;

-- View for cart with product details
CREATE OR REPLACE VIEW cart_details AS
SELECT 
    ci.*,
    p.name as product_name,
    p.price as current_price,
    p.image_url,
    p.is_available,
    c.name as category_name,
    (p.price * ci.quantity) as estimated_total,
    COALESCE(
        JSON_AGG(
            JSON_BUILD_OBJECT(
                'id', pv.id,
                'name', pv.name,
                'type', pv.type,
                'price_modifier', pv.price_modifier
            )
        ) FILTER (WHERE pv.id IS NOT NULL), 
        '[]'::json
    ) as selected_variants
FROM cart_items ci
JOIN products p ON ci.product_id = p.id
JOIN categories c ON p.category_id = c.id
LEFT JOIN cart_item_variants civ ON ci.id = civ.cart_item_id
LEFT JOIN product_variants pv ON civ.variant_id = pv.id
GROUP BY ci.id, p.id, c.id;

-- ============================================================================
-- Functions for business logic
-- ============================================================================

-- Function to get order summary
CREATE OR REPLACE FUNCTION get_order_summary(order_id_param INTEGER)
RETURNS JSON AS $$
DECLARE
    result JSON;
BEGIN
    SELECT JSON_BUILD_OBJECT(
        'order', row_to_json(od.*),
        'items', COALESCE(items.items, '[]'::json),
        'status_history', COALESCE(history.history, '[]'::json)
    ) INTO result
    FROM order_details od
    LEFT JOIN (
        SELECT 
            order_id,
            JSON_AGG(row_to_json(oid.*)) as items
        FROM order_item_details oid
        WHERE order_id = order_id_param
        GROUP BY order_id
    ) items ON od.id = items.order_id
    LEFT JOIN (
        SELECT 
            order_id,
            JSON_AGG(
                JSON_BUILD_OBJECT(
                    'status', status,
                    'changed_by', changed_by,
                    'notes', notes,
                    'created_at', created_at
                ) ORDER BY created_at
            ) as history
        FROM order_status_history
        WHERE order_id = order_id_param
        GROUP BY order_id
    ) history ON od.id = history.order_id
    WHERE od.id = order_id_param;
    
    RETURN result;
END;
$$ language 'plpgsql';

-- Function to get user cart summary
CREATE OR REPLACE FUNCTION get_cart_summary(user_id_param INTEGER)
RETURNS JSON AS $$
DECLARE
    result JSON;
    total_amount DECIMAL(10,2);
    item_count INTEGER;
BEGIN
    -- Calculate totals
    SELECT 
        COUNT(*),
        COALESCE(SUM(estimated_total + 
            COALESCE((
                SELECT SUM(pv.price_modifier * ci.quantity)
                FROM cart_item_variants civ
                JOIN product_variants pv ON civ.variant_id = pv.id
                WHERE civ.cart_item_id = cd.id
            ), 0)
        ), 0)
    INTO item_count, total_amount
    FROM cart_details cd
    WHERE cd.user_id = user_id_param;
    
    -- Get cart items
    SELECT JSON_BUILD_OBJECT(
        'user_id', user_id_param,
        'item_count', item_count,
        'total_amount', total_amount,
        'items', COALESCE(JSON_AGG(row_to_json(cd.*)), '[]'::json)
    ) INTO result
    FROM cart_details cd
    WHERE cd.user_id = user_id_param;
    
    RETURN result;
END;
$$ language 'plpgsql';

-- ============================================================================
-- Sample data for testing
-- ============================================================================

-- Note: Sample data will be added in seed_data.sql
-- This includes sample orders, order items, and cart items for testing

-- ============================================================================
-- Permissions and security
-- ============================================================================

-- Grant permissions (adjust based on your user roles)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON orders TO coffee_shop_app;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON order_items TO coffee_shop_app;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON order_item_variants TO coffee_shop_app;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON order_status_history TO coffee_shop_app;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON cart_items TO coffee_shop_app;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON cart_item_variants TO coffee_shop_app;

-- GRANT USAGE ON ALL SEQUENCES IN SCHEMA public TO coffee_shop_app;
