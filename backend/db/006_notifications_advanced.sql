-- Phase 6: Advanced Features - Notifications System
-- สร้างตาราง notifications และ notification_settings

-- Notifications table
CREATE TABLE IF NOT EXISTS notifications (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    type VARCHAR(50) NOT NULL CHECK (type IN ('order', 'promotion', 'stock', 'system', 'payment', 'review')),
    priority VARCHAR(20) DEFAULT 'normal' CHECK (priority IN ('low', 'normal', 'high', 'urgent')),
    is_read BOOLEAN DEFAULT false,
    is_sent BOOLEAN DEFAULT false,
    send_method VARCHAR(50) DEFAULT 'in_app' CHECK (send_method IN ('in_app', 'email', 'sms', 'push')),
    related_id INTEGER, -- ID ของข้อมูลที่เกี่ยวข้อง (order_id, promotion_id, etc.)
    related_type VARCHAR(50), -- ประเภทของข้อมูลที่เกี่ยวข้อง
    scheduled_at TIMESTAMP,
    sent_at TIMESTAMP,
    read_at TIMESTAMP,
    expires_at TIMESTAMP,
    metadata JSONB, -- ข้อมูลเพิ่มเติมในรูปแบบ JSON
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Notification Settings table
CREATE TABLE IF NOT EXISTS notification_settings (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    notification_type VARCHAR(50) NOT NULL,
    in_app_enabled BOOLEAN DEFAULT true,
    email_enabled BOOLEAN DEFAULT true,
    sms_enabled BOOLEAN DEFAULT false,
    push_enabled BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(user_id, notification_type)
);

-- Notification Templates table
CREATE TABLE IF NOT EXISTS notification_templates (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    type VARCHAR(50) NOT NULL,
    title_template VARCHAR(255) NOT NULL,
    message_template TEXT NOT NULL,
    email_template TEXT,
    sms_template TEXT,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Reviews and Ratings table (สำหรับ Review System)
CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    customer_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    review_text TEXT,
    is_verified BOOLEAN DEFAULT false,
    is_published BOOLEAN DEFAULT true,
    helpful_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Review Responses table (สำหรับการตอบกลับรีวิว)
CREATE TABLE IF NOT EXISTS review_responses (
    id SERIAL PRIMARY KEY,
    review_id INTEGER REFERENCES reviews(id) ON DELETE CASCADE,
    responder_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    response_text TEXT NOT NULL,
    is_official BOOLEAN DEFAULT false, -- true ถ้าเป็นการตอบกลับจากร้าน
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Payment Transactions table (สำหรับ Payment Gateway Integration)
CREATE TABLE IF NOT EXISTS payment_transactions (
    id SERIAL PRIMARY KEY,
    order_id INTEGER REFERENCES orders(id) ON DELETE CASCADE,
    transaction_id VARCHAR(255) UNIQUE NOT NULL,
    payment_method VARCHAR(50) NOT NULL CHECK (payment_method IN ('credit_card', 'debit_card', 'bank_transfer', 'e_wallet', 'cash', 'points')),
    payment_provider VARCHAR(50), -- Stripe, PayPal, PromptPay, etc.
    amount DECIMAL(10,2) NOT NULL,
    currency VARCHAR(3) DEFAULT 'THB',
    status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled', 'refunded')),
    gateway_response JSONB, -- Response จาก Payment Gateway
    fee_amount DECIMAL(10,2) DEFAULT 0,
    net_amount DECIMAL(10,2) NOT NULL,
    processed_at TIMESTAMP,
    refunded_at TIMESTAMP,
    refund_amount DECIMAL(10,2) DEFAULT 0,
    failure_reason TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Export Requests table (สำหรับ Export รายงาน)
CREATE TABLE IF NOT EXISTS export_requests (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
    export_type VARCHAR(50) NOT NULL CHECK (export_type IN ('sales_report', 'inventory_report', 'customer_report', 'order_report')),
    format VARCHAR(10) NOT NULL CHECK (format IN ('pdf', 'excel', 'csv')),
    parameters JSONB, -- พารามิเตอร์สำหรับการ export (date range, filters, etc.)
    status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    file_path VARCHAR(500),
    file_size INTEGER,
    download_count INTEGER DEFAULT 0,
    expires_at TIMESTAMP,
    error_message TEXT,
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes สำหรับ Performance
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON notifications(user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_type ON notifications(type);
CREATE INDEX IF NOT EXISTS idx_notifications_is_read ON notifications(is_read);
CREATE INDEX IF NOT EXISTS idx_notifications_created_at ON notifications(created_at);
CREATE INDEX IF NOT EXISTS idx_notifications_scheduled_at ON notifications(scheduled_at);

CREATE INDEX IF NOT EXISTS idx_notification_settings_user_id ON notification_settings(user_id);

CREATE INDEX IF NOT EXISTS idx_reviews_customer_id ON reviews(customer_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_reviews_order_id ON reviews(order_id);
CREATE INDEX IF NOT EXISTS idx_reviews_rating ON reviews(rating);
CREATE INDEX IF NOT EXISTS idx_reviews_is_published ON reviews(is_published);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_order_id ON payment_transactions(order_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status ON payment_transactions(status);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_transaction_id ON payment_transactions(transaction_id);

CREATE INDEX IF NOT EXISTS idx_export_requests_user_id ON export_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_export_requests_status ON export_requests(status);

-- Functions สำหรับ Notifications
CREATE OR REPLACE FUNCTION create_notification(
    p_user_id INTEGER,
    p_title VARCHAR(255),
    p_message TEXT,
    p_type VARCHAR(50),
    p_priority VARCHAR(20) DEFAULT 'normal',
    p_related_id INTEGER DEFAULT NULL,
    p_related_type VARCHAR(50) DEFAULT NULL,
    p_scheduled_at TIMESTAMP DEFAULT NULL,
    p_metadata JSONB DEFAULT NULL
) RETURNS INTEGER AS $$
DECLARE
    notification_id INTEGER;
BEGIN
    INSERT INTO notifications (
        user_id, title, message, type, priority, 
        related_id, related_type, scheduled_at, metadata
    ) VALUES (
        p_user_id, p_title, p_message, p_type, p_priority,
        p_related_id, p_related_type, p_scheduled_at, p_metadata
    ) RETURNING id INTO notification_id;
    
    RETURN notification_id;
END;
$$ LANGUAGE plpgsql;

-- Function สำหรับ Mark Notification as Read
CREATE OR REPLACE FUNCTION mark_notification_read(p_notification_id INTEGER, p_user_id INTEGER)
RETURNS BOOLEAN AS $$
BEGIN
    UPDATE notifications 
    SET is_read = true, read_at = NOW(), updated_at = NOW()
    WHERE id = p_notification_id AND user_id = p_user_id AND is_read = false;
    
    RETURN FOUND;
END;
$$ LANGUAGE plpgsql;

-- Function สำหรับ Get Unread Notifications Count
CREATE OR REPLACE FUNCTION get_unread_notifications_count(p_user_id INTEGER)
RETURNS INTEGER AS $$
DECLARE
    unread_count INTEGER;
BEGIN
    SELECT COUNT(*) INTO unread_count
    FROM notifications
    WHERE user_id = p_user_id AND is_read = false 
    AND (expires_at IS NULL OR expires_at > NOW());
    
    RETURN unread_count;
END;
$$ LANGUAGE plpgsql;

-- Function สำหรับ Calculate Average Rating
CREATE OR REPLACE FUNCTION calculate_product_rating(p_product_id INTEGER)
RETURNS TABLE(avg_rating DECIMAL(3,2), total_reviews INTEGER) AS $$
BEGIN
    RETURN QUERY
    SELECT 
        ROUND(AVG(rating), 2) as avg_rating,
        COUNT(*)::INTEGER as total_reviews
    FROM reviews
    WHERE product_id = p_product_id AND is_published = true;
END;
$$ LANGUAGE plpgsql;

-- Function สำหรับ Clean Old Notifications
CREATE OR REPLACE FUNCTION clean_old_notifications()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM notifications 
    WHERE (expires_at IS NOT NULL AND expires_at < NOW())
    OR (created_at < NOW() - INTERVAL '90 days' AND is_read = true);
    
    GET DIAGNOSTICS deleted_count = ROW_COUNT;
    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Triggers
CREATE OR REPLACE FUNCTION update_notification_timestamp()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_notifications_timestamp
    BEFORE UPDATE ON notifications
    FOR EACH ROW
    EXECUTE FUNCTION update_notification_timestamp();

CREATE TRIGGER trigger_update_notification_settings_timestamp
    BEFORE UPDATE ON notification_settings
    FOR EACH ROW
    EXECUTE FUNCTION update_notification_timestamp();

CREATE TRIGGER trigger_update_reviews_timestamp
    BEFORE UPDATE ON reviews
    FOR EACH ROW
    EXECUTE FUNCTION update_notification_timestamp();

CREATE TRIGGER trigger_update_payment_transactions_timestamp
    BEFORE UPDATE ON payment_transactions
    FOR EACH ROW
    EXECUTE FUNCTION update_notification_timestamp();

CREATE TRIGGER trigger_update_export_requests_timestamp
    BEFORE UPDATE ON export_requests
    FOR EACH ROW
    EXECUTE FUNCTION update_notification_timestamp();

-- Insert Default Notification Templates
INSERT INTO notification_templates (name, type, title_template, message_template, email_template, sms_template) VALUES
('order_confirmed', 'order', 'คำสั่งซื้อของคุณได้รับการยืนยันแล้ว', 'คำสั่งซื้อ #{order_number} ของคุณได้รับการยืนยันแล้ว จำนวนเงิน {total_amount} บาท', 'เรียน คุณ{customer_name}<br>คำสั่งซื้อ #{order_number} ของคุณได้รับการยืนยันแล้ว<br>จำนวนเงิน: {total_amount} บาท<br>สถานะ: กำลังเตรียม', 'คำสั่งซื้อ #{order_number} ยืนยันแล้ว จำนวน {total_amount} บาท'),
('order_ready', 'order', 'คำสั่งซื้อของคุณพร้อมแล้ว', 'คำสั่งซื้อ #{order_number} ของคุณพร้อมรับแล้ว', 'เรียน คุณ{customer_name}<br>คำสั่งซื้อ #{order_number} ของคุณพร้อมรับแล้ว<br>กรุณามารับที่ร้าน', 'คำสั่งซื้อ #{order_number} พร้อมรับแล้ว'),
('low_stock_alert', 'stock', 'แจ้งเตือนสต็อกเหลือน้อย', 'สินค้า {product_name} เหลือในสต็อกเพียง {quantity} ชิ้น', NULL, NULL),
('promotion_new', 'promotion', 'โปรโมชั่นใหม่สำหรับคุณ', 'โปรโมชั่น {promotion_name} ลดสูงสุด {discount_value}% เริ่มวันนี้!', 'เรียน คุณ{customer_name}<br>โปรโมชั่นใหม่ {promotion_name}<br>ลดสูงสุด {discount_value}%<br>ใช้ได้ถึง {end_date}', 'โปรโมชั่น {promotion_name} ลด {discount_value}% ใช้ได้ถึง {end_date}'),
('payment_success', 'payment', 'ชำระเงินสำเร็จ', 'การชำระเงินสำหรับคำสั่งซื้อ #{order_number} สำเร็จแล้ว จำนวน {amount} บาท', 'เรียน คุณ{customer_name}<br>การชำระเงินสำเร็จ<br>คำสั่งซื้อ: #{order_number}<br>จำนวนเงิน: {amount} บาท<br>วิธีชำระ: {payment_method}', 'ชำระเงิน #{order_number} สำเร็จ {amount} บาท'),
('review_request', 'review', 'รีวิวคำสั่งซื้อของคุณ', 'กรุณารีวิวคำสั่งซื้อ #{order_number} เพื่อช่วยให้เราปรับปรุงบริการ', 'เรียน คุณ{customer_name}<br>ขอบคุณที่ใช้บริการ<br>กรุณารีวิวคำสั่งซื้อ #{order_number}<br>เพื่อช่วยให้เราปรับปรุงบริการให้ดียิ่งขึ้น', NULL)
ON CONFLICT (name) DO NOTHING;

-- Insert Default Notification Settings สำหรับ Admin Users
INSERT INTO notification_settings (user_id, notification_type, in_app_enabled, email_enabled, sms_enabled, push_enabled)
SELECT 
    u.id,
    unnest(ARRAY['order', 'stock', 'system', 'payment']) as notification_type,
    true, true, false, true
FROM users u 
WHERE u.role = 'admin'
ON CONFLICT (user_id, notification_type) DO NOTHING;

COMMENT ON TABLE notifications IS 'ตารางเก็บข้อมูลการแจ้งเตือนทั้งหมดในระบบ';
COMMENT ON TABLE notification_settings IS 'ตารางเก็บการตั้งค่าการแจ้งเตือนของผู้ใช้แต่ละคน';
COMMENT ON TABLE notification_templates IS 'ตารางเก็บเทมเพลตสำหรับการแจ้งเตือนแต่ละประเภท';
COMMENT ON TABLE reviews IS 'ตารางเก็บข้อมูลรีวิวและคะแนนจากลูกค้า';
COMMENT ON TABLE review_responses IS 'ตารางเก็บการตอบกลับรีวิวจากร้านหรือลูกค้าอื่น';
COMMENT ON TABLE payment_transactions IS 'ตารางเก็บข้อมูลการทำธุรกรรมการชำระเงิน';
COMMENT ON TABLE export_requests IS 'ตารางเก็บคำขอ export รายงานต่างๆ';
