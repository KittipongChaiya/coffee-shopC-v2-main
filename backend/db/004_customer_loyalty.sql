-- =====================================================
-- Coffee Shop Management System - Database Schema
-- Phase 4: Customer Management & Loyalty System
-- File: 004_customer_loyalty.sql
-- =====================================================

-- =====================================================
-- ENUMS
-- =====================================================

-- Membership levels enum
CREATE TYPE membership_level AS ENUM (
    'bronze',
    'silver', 
    'gold',
    'platinum'
);

-- Point transaction types enum
CREATE TYPE point_transaction_type AS ENUM (
    'earn',
    'redeem',
    'expire',
    'bonus',
    'refund'
);

-- Promotion discount types enum
CREATE TYPE discount_type AS ENUM (
    'percentage',
    'fixed_amount',
    'points_discount',
    'free_item'
);

-- Promotion status enum
CREATE TYPE promotion_status AS ENUM (
    'active',
    'inactive',
    'expired',
    'scheduled'
);

-- =====================================================
-- TABLES
-- =====================================================

-- Customer profiles table (extends users table for customers)
CREATE TABLE customer_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    date_of_birth DATE,
    points INTEGER DEFAULT 0 CHECK (points >= 0),
    total_points_earned INTEGER DEFAULT 0 CHECK (total_points_earned >= 0),
    membership_level membership_level DEFAULT 'bronze',
    membership_since TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    last_visit TIMESTAMP WITH TIME ZONE,
    total_orders INTEGER DEFAULT 0 CHECK (total_orders >= 0),
    total_spent DECIMAL(10,2) DEFAULT 0.00 CHECK (total_spent >= 0),
    preferred_contact_method VARCHAR(20) DEFAULT 'email' CHECK (preferred_contact_method IN ('email', 'sms', 'both', 'none')),
    marketing_consent BOOLEAN DEFAULT false,
    birthday_reward_claimed_year INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    UNIQUE(user_id),
    CHECK (date_of_birth IS NULL OR date_of_birth <= CURRENT_DATE - INTERVAL '13 years')
);

-- Point transactions table (track all point activities)
CREATE TABLE point_transactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customer_profiles(id) ON DELETE CASCADE,
    order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
    promotion_id UUID REFERENCES promotions(id) ON DELETE SET NULL,
    points INTEGER NOT NULL,
    transaction_type point_transaction_type NOT NULL,
    description TEXT NOT NULL,
    reference_number VARCHAR(50),
    expires_at TIMESTAMP WITH TIME ZONE,
    is_expired BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CHECK (
        (transaction_type = 'earn' AND points > 0) OR
        (transaction_type = 'redeem' AND points < 0) OR
        (transaction_type = 'expire' AND points < 0) OR
        (transaction_type = 'bonus' AND points > 0) OR
        (transaction_type = 'refund' AND points > 0)
    )
);

-- Promotions table (manage discounts and offers)
CREATE TABLE promotions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    code VARCHAR(50) UNIQUE,
    discount_type discount_type NOT NULL,
    discount_value DECIMAL(10,2) NOT NULL CHECK (discount_value >= 0),
    min_order_amount DECIMAL(10,2) DEFAULT 0.00 CHECK (min_order_amount >= 0),
    max_discount_amount DECIMAL(10,2),
    points_required INTEGER DEFAULT 0 CHECK (points_required >= 0),
    usage_limit INTEGER,
    usage_limit_per_customer INTEGER DEFAULT 1,
    current_usage INTEGER DEFAULT 0 CHECK (current_usage >= 0),
    applicable_categories UUID[] DEFAULT '{}',
    applicable_products UUID[] DEFAULT '{}',
    minimum_membership_level membership_level DEFAULT 'bronze',
    start_date TIMESTAMP WITH TIME ZONE NOT NULL,
    end_date TIMESTAMP WITH TIME ZONE NOT NULL,
    status promotion_status DEFAULT 'scheduled',
    is_birthday_special BOOLEAN DEFAULT false,
    is_first_order_special BOOLEAN DEFAULT false,
    created_by UUID NOT NULL REFERENCES users(id),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    CHECK (start_date < end_date),
    CHECK (usage_limit IS NULL OR usage_limit > 0),
    CHECK (usage_limit_per_customer > 0),
    CHECK (current_usage <= COALESCE(usage_limit, current_usage)),
    CHECK (max_discount_amount IS NULL OR max_discount_amount > 0)
);

-- Promotion usage tracking table
CREATE TABLE promotion_usage (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    promotion_id UUID NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
    customer_id UUID NOT NULL REFERENCES customer_profiles(id) ON DELETE CASCADE,
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    discount_amount DECIMAL(10,2) NOT NULL CHECK (discount_amount >= 0),
    points_redeemed INTEGER DEFAULT 0 CHECK (points_redeemed >= 0),
    used_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    UNIQUE(promotion_id, order_id)
);

-- Customer favorites table (track favorite products)
CREATE TABLE customer_favorites (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customer_profiles(id) ON DELETE CASCADE,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    added_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    
    -- Constraints
    UNIQUE(customer_id, product_id)
);

-- Customer addresses table (delivery addresses)
CREATE TABLE customer_addresses (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    customer_id UUID NOT NULL REFERENCES customer_profiles(id) ON DELETE CASCADE,
    label VARCHAR(50) NOT NULL, -- 'home', 'office', 'other'
    address_line_1 VARCHAR(255) NOT NULL,
    address_line_2 VARCHAR(255),
    city VARCHAR(100) NOT NULL,
    state_province VARCHAR(100),
    postal_code VARCHAR(20),
    country VARCHAR(100) DEFAULT 'Thailand',
    is_default BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- =====================================================
-- INDEXES
-- =====================================================

-- Customer profiles indexes
CREATE INDEX idx_customer_profiles_user_id ON customer_profiles(user_id);
CREATE INDEX idx_customer_profiles_membership_level ON customer_profiles(membership_level);
CREATE INDEX idx_customer_profiles_points ON customer_profiles(points);
CREATE INDEX idx_customer_profiles_last_visit ON customer_profiles(last_visit);

-- Point transactions indexes
CREATE INDEX idx_point_transactions_customer_id ON point_transactions(customer_id);
CREATE INDEX idx_point_transactions_order_id ON point_transactions(order_id);
CREATE INDEX idx_point_transactions_type ON point_transactions(transaction_type);
CREATE INDEX idx_point_transactions_created_at ON point_transactions(created_at);
CREATE INDEX idx_point_transactions_expires_at ON point_transactions(expires_at);

-- Promotions indexes
CREATE INDEX idx_promotions_code ON promotions(code);
CREATE INDEX idx_promotions_status ON promotions(status);
CREATE INDEX idx_promotions_start_date ON promotions(start_date);
CREATE INDEX idx_promotions_end_date ON promotions(end_date);
CREATE INDEX idx_promotions_membership_level ON promotions(minimum_membership_level);

-- Promotion usage indexes
CREATE INDEX idx_promotion_usage_promotion_id ON promotion_usage(promotion_id);
CREATE INDEX idx_promotion_usage_customer_id ON promotion_usage(customer_id);
CREATE INDEX idx_promotion_usage_order_id ON promotion_usage(order_id);

-- Customer favorites indexes
CREATE INDEX idx_customer_favorites_customer_id ON customer_favorites(customer_id);
CREATE INDEX idx_customer_favorites_product_id ON customer_favorites(product_id);

-- Customer addresses indexes
CREATE INDEX idx_customer_addresses_customer_id ON customer_addresses(customer_id);
CREATE INDEX idx_customer_addresses_is_default ON customer_addresses(is_default);

-- =====================================================
-- FUNCTIONS
-- =====================================================

-- Function to calculate membership level based on total spent
CREATE OR REPLACE FUNCTION calculate_membership_level(total_spent DECIMAL)
RETURNS membership_level AS $$
BEGIN
    IF total_spent >= 50000 THEN
        RETURN 'platinum';
    ELSIF total_spent >= 20000 THEN
        RETURN 'gold';
    ELSIF total_spent >= 5000 THEN
        RETURN 'silver';
    ELSE
        RETURN 'bronze';
    END IF;
END;
$$ LANGUAGE plpgsql;

-- Function to calculate points earned from order amount
CREATE OR REPLACE FUNCTION calculate_points_earned(order_amount DECIMAL)
RETURNS INTEGER AS $$
BEGIN
    -- 1 point per 100 THB spent (rounded down)
    RETURN FLOOR(order_amount / 100)::INTEGER;
END;
$$ LANGUAGE plpgsql;

-- Function to update customer profile after order
CREATE OR REPLACE FUNCTION update_customer_profile_after_order()
RETURNS TRIGGER AS $$
DECLARE
    customer_profile_id UUID;
    points_to_add INTEGER;
    new_membership_level membership_level;
BEGIN
    -- Only process completed orders
    IF NEW.status = 'completed' AND (OLD.status IS NULL OR OLD.status != 'completed') THEN
        -- Get customer profile
        SELECT cp.id INTO customer_profile_id
        FROM customer_profiles cp
        WHERE cp.user_id = NEW.customer_id;
        
        IF customer_profile_id IS NOT NULL THEN
            -- Calculate points to add
            points_to_add := calculate_points_earned(NEW.total_amount);
            
            -- Update customer profile
            UPDATE customer_profiles 
            SET 
                points = points + points_to_add,
                total_points_earned = total_points_earned + points_to_add,
                total_orders = total_orders + 1,
                total_spent = total_spent + NEW.total_amount,
                last_visit = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = customer_profile_id;
            
            -- Calculate new membership level
            SELECT calculate_membership_level(total_spent + NEW.total_amount) INTO new_membership_level;
            
            -- Update membership level if changed
            UPDATE customer_profiles 
            SET 
                membership_level = new_membership_level,
                membership_since = CASE 
                    WHEN membership_level != new_membership_level THEN CURRENT_TIMESTAMP 
                    ELSE membership_since 
                END
            WHERE id = customer_profile_id;
            
            -- Create point transaction record
            INSERT INTO point_transactions (
                customer_id, 
                order_id, 
                points, 
                transaction_type, 
                description,
                reference_number
            ) VALUES (
                customer_profile_id,
                NEW.id,
                points_to_add,
                'earn',
                'Points earned from order #' || NEW.order_number,
                'ORDER_' || NEW.order_number
            );
        END IF;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Function to expire points
CREATE OR REPLACE FUNCTION expire_points()
RETURNS INTEGER AS $$
DECLARE
    expired_count INTEGER := 0;
    expired_record RECORD;
BEGIN
    -- Find expired point transactions
    FOR expired_record IN 
        SELECT pt.id, pt.customer_id, pt.points, pt.description
        FROM point_transactions pt
        WHERE pt.transaction_type = 'earn' 
        AND pt.expires_at < CURRENT_TIMESTAMP 
        AND pt.is_expired = false
    LOOP
        -- Mark as expired
        UPDATE point_transactions 
        SET is_expired = true 
        WHERE id = expired_record.id;
        
        -- Deduct points from customer profile
        UPDATE customer_profiles 
        SET points = GREATEST(0, points - expired_record.points)
        WHERE id = expired_record.customer_id;
        
        -- Create expiration transaction record
        INSERT INTO point_transactions (
            customer_id, 
            points, 
            transaction_type, 
            description,
            reference_number
        ) VALUES (
            expired_record.customer_id,
            -expired_record.points,
            'expire',
            'Points expired: ' || expired_record.description,
            'EXPIRE_' || expired_record.id
        );
        
        expired_count := expired_count + 1;
    END LOOP;
    
    RETURN expired_count;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- TRIGGERS
-- =====================================================

-- Trigger to update customer profile after order completion
CREATE TRIGGER trigger_update_customer_profile_after_order
    AFTER UPDATE ON orders
    FOR EACH ROW
    EXECUTE FUNCTION update_customer_profile_after_order();

-- Trigger to update promotion status based on dates
CREATE OR REPLACE FUNCTION update_promotion_status()
RETURNS TRIGGER AS $$
BEGIN
    -- Update status based on current date
    IF CURRENT_TIMESTAMP < NEW.start_date THEN
        NEW.status := 'scheduled';
    ELSIF CURRENT_TIMESTAMP >= NEW.start_date AND CURRENT_TIMESTAMP <= NEW.end_date THEN
        IF NEW.usage_limit IS NULL OR NEW.current_usage < NEW.usage_limit THEN
            NEW.status := 'active';
        ELSE
            NEW.status := 'inactive';
        END IF;
    ELSE
        NEW.status := 'expired';
    END IF;
    
    NEW.updated_at := CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_promotion_status
    BEFORE INSERT OR UPDATE ON promotions
    FOR EACH ROW
    EXECUTE FUNCTION update_promotion_status();

-- Trigger to ensure only one default address per customer
CREATE OR REPLACE FUNCTION ensure_single_default_address()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.is_default = true THEN
        -- Remove default flag from other addresses for this customer
        UPDATE customer_addresses 
        SET is_default = false 
        WHERE customer_id = NEW.customer_id AND id != NEW.id;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_ensure_single_default_address
    BEFORE INSERT OR UPDATE ON customer_addresses
    FOR EACH ROW
    EXECUTE FUNCTION ensure_single_default_address();

-- =====================================================
-- INITIAL DATA
-- =====================================================

-- Insert sample promotions
INSERT INTO promotions (
    name, description, code, discount_type, discount_value, 
    min_order_amount, start_date, end_date, created_by
) VALUES 
(
    'Welcome New Customer', 
    'Get 20% off your first order', 
    'WELCOME20', 
    'percentage', 
    20.00, 
    200.00,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP + INTERVAL '1 year',
    (SELECT id FROM users WHERE role = 'admin' LIMIT 1)
),
(
    'Birthday Special', 
    'Free coffee on your birthday', 
    'BIRTHDAY', 
    'free_item', 
    0.00, 
    0.00,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP + INTERVAL '1 year',
    (SELECT id FROM users WHERE role = 'admin' LIMIT 1)
);

-- =====================================================
-- COMMENTS
-- =====================================================

COMMENT ON TABLE customer_profiles IS 'Extended customer information and loyalty data';
COMMENT ON TABLE point_transactions IS 'Track all point earning, redemption, and expiration activities';
COMMENT ON TABLE promotions IS 'Manage promotional offers and discounts';
COMMENT ON TABLE promotion_usage IS 'Track promotion usage by customers';
COMMENT ON TABLE customer_favorites IS 'Customer favorite products for personalization';
COMMENT ON TABLE customer_addresses IS 'Customer delivery addresses';

COMMENT ON FUNCTION calculate_membership_level(DECIMAL) IS 'Calculate membership level based on total spending';
COMMENT ON FUNCTION calculate_points_earned(DECIMAL) IS 'Calculate points earned from order amount';
COMMENT ON FUNCTION update_customer_profile_after_order() IS 'Update customer profile and points after order completion';
COMMENT ON FUNCTION expire_points() IS 'Expire old points and update customer balances';
