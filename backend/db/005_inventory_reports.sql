-- =====================================================
-- Phase 5: Inventory & Reports Database Schema
-- =====================================================

-- ===== INVENTORY MANAGEMENT =====

-- Inventory table - จัดการสต็อกสินค้า
CREATE TABLE IF NOT EXISTS inventory (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    stock_quantity INTEGER DEFAULT 0 NOT NULL CHECK (stock_quantity >= 0),
    min_stock_level INTEGER DEFAULT 5 NOT NULL CHECK (min_stock_level >= 0),
    max_stock_level INTEGER DEFAULT 100 NOT NULL CHECK (max_stock_level >= min_stock_level),
    cost_per_unit DECIMAL(10,2) DEFAULT 0.00 NOT NULL CHECK (cost_per_unit >= 0),
    supplier_name VARCHAR(255),
    supplier_contact VARCHAR(255),
    last_restock_date TIMESTAMP,
    expiry_date DATE,
    batch_number VARCHAR(100),
    location VARCHAR(255) DEFAULT 'Main Storage',
    notes TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    
    -- Unique constraint: one inventory record per product
    UNIQUE(product_id)
);

-- Stock movements table - ประวัติการเคลื่อนไหวสต็อก
CREATE TABLE IF NOT EXISTS stock_movements (
    id SERIAL PRIMARY KEY,
    inventory_id INTEGER NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
    movement_type VARCHAR(20) NOT NULL CHECK (movement_type IN ('IN', 'OUT', 'ADJUSTMENT', 'EXPIRED', 'DAMAGED')),
    quantity INTEGER NOT NULL CHECK (quantity != 0),
    previous_quantity INTEGER NOT NULL CHECK (previous_quantity >= 0),
    new_quantity INTEGER NOT NULL CHECK (new_quantity >= 0),
    unit_cost DECIMAL(10,2) DEFAULT 0.00 CHECK (unit_cost >= 0),
    total_cost DECIMAL(10,2) GENERATED ALWAYS AS (ABS(quantity) * unit_cost) STORED,
    reference_type VARCHAR(20) CHECK (reference_type IN ('ORDER', 'PURCHASE', 'MANUAL', 'SYSTEM')),
    reference_id INTEGER, -- อ้างอิงถึง order_id หรือ purchase_id
    reason TEXT,
    performed_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT NOW()
);

-- ===== SALES REPORTS =====

-- Daily sales summary - สรุปยอดขายรายวัน (cache สำหรับรายงาน)
CREATE TABLE IF NOT EXISTS daily_sales_summary (
    id SERIAL PRIMARY KEY,
    report_date DATE NOT NULL UNIQUE,
    total_orders INTEGER DEFAULT 0 NOT NULL,
    total_revenue DECIMAL(12,2) DEFAULT 0.00 NOT NULL,
    total_cost DECIMAL(12,2) DEFAULT 0.00 NOT NULL,
    total_profit DECIMAL(12,2) GENERATED ALWAYS AS (total_revenue - total_cost) STORED,
    avg_order_value DECIMAL(10,2) DEFAULT 0.00 NOT NULL,
    best_selling_product_id INTEGER REFERENCES products(id),
    best_selling_product_quantity INTEGER DEFAULT 0,
    total_customers INTEGER DEFAULT 0,
    new_customers INTEGER DEFAULT 0,
    returning_customers INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Product sales summary - สรุปยอดขายตามสินค้า
CREATE TABLE IF NOT EXISTS product_sales_summary (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    report_date DATE NOT NULL,
    quantity_sold INTEGER DEFAULT 0 NOT NULL,
    total_revenue DECIMAL(10,2) DEFAULT 0.00 NOT NULL,
    total_cost DECIMAL(10,2) DEFAULT 0.00 NOT NULL,
    total_profit DECIMAL(10,2) GENERATED ALWAYS AS (total_revenue - total_cost) STORED,
    avg_selling_price DECIMAL(10,2) DEFAULT 0.00 NOT NULL,
    created_at TIMESTAMP DEFAULT NOW(),
    
    -- Unique constraint: one record per product per date
    UNIQUE(product_id, report_date)
);

-- ===== NOTIFICATIONS =====

-- Stock alerts - แจ้งเตือนสต็อก
CREATE TABLE IF NOT EXISTS stock_alerts (
    id SERIAL PRIMARY KEY,
    inventory_id INTEGER NOT NULL REFERENCES inventory(id) ON DELETE CASCADE,
    alert_type VARCHAR(20) NOT NULL CHECK (alert_type IN ('LOW_STOCK', 'OUT_OF_STOCK', 'EXPIRED', 'EXPIRING_SOON')),
    message TEXT NOT NULL,
    severity VARCHAR(10) DEFAULT 'MEDIUM' CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
    is_read BOOLEAN DEFAULT false,
    is_resolved BOOLEAN DEFAULT false,
    resolved_by INTEGER REFERENCES users(id),
    resolved_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ===== INDEXES FOR PERFORMANCE =====

-- Inventory indexes
CREATE INDEX IF NOT EXISTS idx_inventory_product_id ON inventory(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_stock_quantity ON inventory(stock_quantity);
CREATE INDEX IF NOT EXISTS idx_inventory_min_stock ON inventory(min_stock_level);
CREATE INDEX IF NOT EXISTS idx_inventory_is_active ON inventory(is_active);

-- Stock movements indexes
CREATE INDEX IF NOT EXISTS idx_stock_movements_inventory_id ON stock_movements(inventory_id);
CREATE INDEX IF NOT EXISTS idx_stock_movements_type ON stock_movements(movement_type);
CREATE INDEX IF NOT EXISTS idx_stock_movements_date ON stock_movements(created_at);
CREATE INDEX IF NOT EXISTS idx_stock_movements_reference ON stock_movements(reference_type, reference_id);

-- Sales summary indexes
CREATE INDEX IF NOT EXISTS idx_daily_sales_date ON daily_sales_summary(report_date);
CREATE INDEX IF NOT EXISTS idx_product_sales_date ON product_sales_summary(report_date);
CREATE INDEX IF NOT EXISTS idx_product_sales_product ON product_sales_summary(product_id);

-- Stock alerts indexes
CREATE INDEX IF NOT EXISTS idx_stock_alerts_inventory ON stock_alerts(inventory_id);
CREATE INDEX IF NOT EXISTS idx_stock_alerts_type ON stock_alerts(alert_type);
CREATE INDEX IF NOT EXISTS idx_stock_alerts_unread ON stock_alerts(is_read) WHERE is_read = false;
CREATE INDEX IF NOT EXISTS idx_stock_alerts_unresolved ON stock_alerts(is_resolved) WHERE is_resolved = false;

-- ===== FUNCTIONS =====

-- Function: Update inventory stock
CREATE OR REPLACE FUNCTION update_inventory_stock(
    p_product_id INTEGER,
    p_quantity_change INTEGER,
    p_movement_type VARCHAR(20),
    p_unit_cost DECIMAL(10,2) DEFAULT 0.00,
    p_reference_type VARCHAR(20) DEFAULT 'MANUAL',
    p_reference_id INTEGER DEFAULT NULL,
    p_reason TEXT DEFAULT NULL,
    p_performed_by INTEGER DEFAULT NULL
) RETURNS BOOLEAN AS $$
DECLARE
    v_inventory_id INTEGER;
    v_current_stock INTEGER;
    v_new_stock INTEGER;
BEGIN
    -- Get current inventory
    SELECT id, stock_quantity INTO v_inventory_id, v_current_stock
    FROM inventory 
    WHERE product_id = p_product_id AND is_active = true;
    
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Inventory record not found for product_id: %', p_product_id;
    END IF;
    
    -- Calculate new stock
    v_new_stock := v_current_stock + p_quantity_change;
    
    -- Validate new stock
    IF v_new_stock < 0 THEN
        RAISE EXCEPTION 'Insufficient stock. Current: %, Requested: %', v_current_stock, ABS(p_quantity_change);
    END IF;
    
    -- Update inventory
    UPDATE inventory 
    SET stock_quantity = v_new_stock,
        updated_at = NOW()
    WHERE id = v_inventory_id;
    
    -- Record stock movement
    INSERT INTO stock_movements (
        inventory_id, movement_type, quantity, previous_quantity, new_quantity,
        unit_cost, reference_type, reference_id, reason, performed_by
    ) VALUES (
        v_inventory_id, p_movement_type, p_quantity_change, v_current_stock, v_new_stock,
        p_unit_cost, p_reference_type, p_reference_id, p_reason, p_performed_by
    );
    
    RETURN true;
END;
$$ LANGUAGE plpgsql;

-- Function: Check low stock and create alerts
CREATE OR REPLACE FUNCTION check_low_stock_alerts() RETURNS INTEGER AS $$
DECLARE
    v_alert_count INTEGER := 0;
    r_inventory RECORD;
BEGIN
    FOR r_inventory IN 
        SELECT i.id, i.product_id, i.stock_quantity, i.min_stock_level, p.name as product_name
        FROM inventory i
        JOIN products p ON i.product_id = p.id
        WHERE i.is_active = true 
        AND i.stock_quantity <= i.min_stock_level
        AND NOT EXISTS (
            SELECT 1 FROM stock_alerts sa 
            WHERE sa.inventory_id = i.id 
            AND sa.alert_type IN ('LOW_STOCK', 'OUT_OF_STOCK')
            AND sa.is_resolved = false
        )
    LOOP
        INSERT INTO stock_alerts (inventory_id, alert_type, message, severity)
        VALUES (
            r_inventory.id,
            CASE WHEN r_inventory.stock_quantity = 0 THEN 'OUT_OF_STOCK' ELSE 'LOW_STOCK' END,
            CASE 
                WHEN r_inventory.stock_quantity = 0 THEN 
                    format('สินค้า "%s" หมดสต็อก', r_inventory.product_name)
                ELSE 
                    format('สินค้า "%s" เหลือสต็อกน้อย (%s ชิ้น)', r_inventory.product_name, r_inventory.stock_quantity)
            END,
            CASE WHEN r_inventory.stock_quantity = 0 THEN 'CRITICAL' ELSE 'HIGH' END
        );
        
        v_alert_count := v_alert_count + 1;
    END LOOP;
    
    RETURN v_alert_count;
END;
$$ LANGUAGE plpgsql;

-- Function: Generate daily sales summary
CREATE OR REPLACE FUNCTION generate_daily_sales_summary(p_date DATE DEFAULT CURRENT_DATE) RETURNS BOOLEAN AS $$
DECLARE
    v_total_orders INTEGER;
    v_total_revenue DECIMAL(12,2);
    v_total_cost DECIMAL(12,2);
    v_avg_order_value DECIMAL(10,2);
    v_best_product_id INTEGER;
    v_best_product_qty INTEGER;
    v_total_customers INTEGER;
    v_new_customers INTEGER;
    v_returning_customers INTEGER;
BEGIN
    -- Calculate daily metrics
    SELECT 
        COUNT(DISTINCT o.id),
        COALESCE(SUM(o.total_amount), 0),
        COALESCE(SUM(oi.quantity * i.cost_per_unit), 0),
        COALESCE(AVG(o.total_amount), 0),
        COUNT(DISTINCT o.customer_id)
    INTO v_total_orders, v_total_revenue, v_total_cost, v_avg_order_value, v_total_customers
    FROM orders o
    LEFT JOIN order_items oi ON o.id = oi.order_id
    LEFT JOIN inventory i ON oi.product_id = i.product_id
    WHERE DATE(o.created_at) = p_date
    AND o.status = 'completed';
    
    -- Find best selling product
    SELECT oi.product_id, SUM(oi.quantity)
    INTO v_best_product_id, v_best_product_qty
    FROM order_items oi
    JOIN orders o ON oi.order_id = o.id
    WHERE DATE(o.created_at) = p_date
    AND o.status = 'completed'
    GROUP BY oi.product_id
    ORDER BY SUM(oi.quantity) DESC
    LIMIT 1;
    
    -- Calculate new vs returning customers
    SELECT 
        COUNT(CASE WHEN first_order_date = p_date THEN 1 END),
        COUNT(CASE WHEN first_order_date < p_date THEN 1 END)
    INTO v_new_customers, v_returning_customers
    FROM (
        SELECT 
            o.customer_id,
            MIN(DATE(o.created_at)) as first_order_date
        FROM orders o
        WHERE o.customer_id IS NOT NULL
        AND DATE(o.created_at) <= p_date
        GROUP BY o.customer_id
    ) customer_stats
    WHERE first_order_date <= p_date;
    
    -- Insert or update summary
    INSERT INTO daily_sales_summary (
        report_date, total_orders, total_revenue, total_cost, avg_order_value,
        best_selling_product_id, best_selling_product_quantity,
        total_customers, new_customers, returning_customers
    ) VALUES (
        p_date, v_total_orders, v_total_revenue, v_total_cost, v_avg_order_value,
        v_best_product_id, v_best_product_qty,
        v_total_customers, v_new_customers, v_returning_customers
    )
    ON CONFLICT (report_date) DO UPDATE SET
        total_orders = EXCLUDED.total_orders,
        total_revenue = EXCLUDED.total_revenue,
        total_cost = EXCLUDED.total_cost,
        avg_order_value = EXCLUDED.avg_order_value,
        best_selling_product_id = EXCLUDED.best_selling_product_id,
        best_selling_product_quantity = EXCLUDED.best_selling_product_quantity,
        total_customers = EXCLUDED.total_customers,
        new_customers = EXCLUDED.new_customers,
        returning_customers = EXCLUDED.returning_customers,
        updated_at = NOW();
    
    RETURN true;
END;
$$ LANGUAGE plpgsql;

-- ===== TRIGGERS =====

-- Trigger: Auto update inventory timestamp
CREATE OR REPLACE FUNCTION update_inventory_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_inventory_timestamp
    BEFORE UPDATE ON inventory
    FOR EACH ROW
    EXECUTE FUNCTION update_inventory_timestamp();

-- Trigger: Auto check stock alerts after inventory update
CREATE OR REPLACE FUNCTION trigger_check_stock_alerts()
RETURNS TRIGGER AS $$
BEGIN
    -- Check if stock quantity changed
    IF OLD.stock_quantity != NEW.stock_quantity THEN
        PERFORM check_low_stock_alerts();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_inventory_stock_alerts
    AFTER UPDATE ON inventory
    FOR EACH ROW
    EXECUTE FUNCTION trigger_check_stock_alerts();

-- Trigger: Auto update inventory after order completion
CREATE OR REPLACE FUNCTION update_inventory_after_order()
RETURNS TRIGGER AS $$
DECLARE
    r_item RECORD;
BEGIN
    -- Only process when order status changes to 'completed'
    IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
        -- Reduce inventory for each order item
        FOR r_item IN 
            SELECT product_id, quantity 
            FROM order_items 
            WHERE order_id = NEW.id
        LOOP
            PERFORM update_inventory_stock(
                r_item.product_id,
                -r_item.quantity, -- Negative for stock reduction
                'OUT',
                0.00, -- Cost will be calculated separately
                'ORDER',
                NEW.id,
                format('Order #%s completed', NEW.id),
                NEW.customer_id
            );
        END LOOP;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_inventory_after_order
    AFTER UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION update_inventory_after_order();

-- ===== INITIAL DATA =====

-- Create inventory records for existing products
INSERT INTO inventory (product_id, stock_quantity, min_stock_level, max_stock_level, cost_per_unit)
SELECT 
    id as product_id,
    50 as stock_quantity, -- Default initial stock
    5 as min_stock_level,
    100 as max_stock_level,
    price * 0.6 as cost_per_unit -- Assume 40% markup
FROM products 
WHERE NOT EXISTS (
    SELECT 1 FROM inventory WHERE inventory.product_id = products.id
);

-- Generate sales summary for the last 30 days
DO $$
DECLARE
    d DATE;
BEGIN
    FOR d IN SELECT generate_series(CURRENT_DATE - INTERVAL '30 days', CURRENT_DATE, '1 day')::DATE LOOP
        PERFORM generate_daily_sales_summary(d);
    END LOOP;
END $$;

-- Check for initial stock alerts
SELECT check_low_stock_alerts();

COMMIT;
