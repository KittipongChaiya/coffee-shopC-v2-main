-- ============================================================================
-- Phase 2: Menu Management Database Schema
-- ============================================================================
-- Description: Database schema for categories and products management
-- Version: 1.0
-- Created: 2025-08-22
-- ============================================================================

-- Categories table for organizing products
CREATE TABLE IF NOT EXISTS categories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT,
    image_url VARCHAR(255),
    sort_order INTEGER DEFAULT 0,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Products table for menu items
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    description TEXT,
    price DECIMAL(10,2) NOT NULL CHECK (price >= 0),
    image_url VARCHAR(255),
    sort_order INTEGER DEFAULT 0,
    is_available BOOLEAN DEFAULT true,
    is_featured BOOLEAN DEFAULT false,
    preparation_time INTEGER DEFAULT 5, -- in minutes
    calories INTEGER,
    allergens TEXT[], -- array of allergen information
    tags TEXT[], -- array of tags like 'hot', 'cold', 'vegan', etc.
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Product variants table (for size, temperature options)
CREATE TABLE IF NOT EXISTS product_variants (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    name VARCHAR(50) NOT NULL, -- 'Small', 'Medium', 'Large', 'Hot', 'Iced'
    type VARCHAR(20) NOT NULL, -- 'size', 'temperature', 'extra'
    price_modifier DECIMAL(10,2) DEFAULT 0, -- additional price
    is_default BOOLEAN DEFAULT false,
    is_available BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Product ingredients table (for customization)
CREATE TABLE IF NOT EXISTS product_ingredients (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    is_removable BOOLEAN DEFAULT true,
    extra_cost DECIMAL(10,2) DEFAULT 0,
    is_available BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- Indexes for better performance
-- ============================================================================

-- Categories indexes
CREATE INDEX IF NOT EXISTS idx_categories_active ON categories(is_active);
CREATE INDEX IF NOT EXISTS idx_categories_sort ON categories(sort_order);

-- Products indexes
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_available ON products(is_available);
CREATE INDEX IF NOT EXISTS idx_products_featured ON products(is_featured);
CREATE INDEX IF NOT EXISTS idx_products_sort ON products(sort_order);
CREATE INDEX IF NOT EXISTS idx_products_name ON products(name);

-- Product variants indexes
CREATE INDEX IF NOT EXISTS idx_variants_product ON product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_variants_type ON product_variants(type);

-- Product ingredients indexes
CREATE INDEX IF NOT EXISTS idx_ingredients_product ON product_ingredients(product_id);

-- ============================================================================
-- Triggers for updated_at timestamps
-- ============================================================================

-- Function to update timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for categories
DROP TRIGGER IF EXISTS update_categories_updated_at ON categories;
CREATE TRIGGER update_categories_updated_at
    BEFORE UPDATE ON categories
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Triggers for products
DROP TRIGGER IF EXISTS update_products_updated_at ON products;
CREATE TRIGGER update_products_updated_at
    BEFORE UPDATE ON products
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ============================================================================
-- Sample data for testing
-- ============================================================================

-- Insert sample categories
INSERT INTO categories (name, description, image_url, sort_order) VALUES
('Coffee', 'Premium coffee beverages made from the finest beans', '/images/categories/coffee.jpg', 1),
('Tea', 'Traditional and herbal tea selections', '/images/categories/tea.jpg', 2),
('Cold Drinks', 'Refreshing cold beverages and smoothies', '/images/categories/cold-drinks.jpg', 3),
('Pastries', 'Fresh baked goods and desserts', '/images/categories/pastries.jpg', 4),
('Sandwiches', 'Delicious sandwiches and light meals', '/images/categories/sandwiches.jpg', 5)
ON CONFLICT (name) DO NOTHING;

-- Insert sample products
INSERT INTO products (category_id, name, description, price, image_url, sort_order, is_featured, preparation_time, calories, tags) VALUES
-- Coffee products
(1, 'Espresso', 'Rich and bold single shot of espresso', 45.00, '/images/products/espresso.jpg', 1, true, 3, 5, ARRAY['hot', 'strong']),
(1, 'Americano', 'Espresso with hot water for a smooth taste', 55.00, '/images/products/americano.jpg', 2, true, 4, 10, ARRAY['hot', 'mild']),
(1, 'Cappuccino', 'Espresso with steamed milk and foam', 65.00, '/images/products/cappuccino.jpg', 3, true, 5, 120, ARRAY['hot', 'creamy']),
(1, 'Latte', 'Espresso with steamed milk and light foam', 70.00, '/images/products/latte.jpg', 4, true, 5, 150, ARRAY['hot', 'creamy', 'mild']),
(1, 'Mocha', 'Espresso with chocolate and steamed milk', 80.00, '/images/products/mocha.jpg', 5, false, 6, 200, ARRAY['hot', 'sweet', 'chocolate']),

-- Tea products
(2, 'Green Tea', 'Premium Japanese green tea', 40.00, '/images/products/green-tea.jpg', 1, false, 4, 2, ARRAY['hot', 'healthy']),
(2, 'Earl Grey', 'Classic black tea with bergamot', 45.00, '/images/products/earl-grey.jpg', 2, false, 4, 5, ARRAY['hot', 'classic']),
(2, 'Chamomile Tea', 'Relaxing herbal tea', 50.00, '/images/products/chamomile.jpg', 3, false, 5, 1, ARRAY['hot', 'herbal', 'relaxing']),

-- Cold drinks
(3, 'Iced Coffee', 'Cold brew coffee served over ice', 60.00, '/images/products/iced-coffee.jpg', 1, true, 3, 15, ARRAY['cold', 'refreshing']),
(3, 'Iced Latte', 'Espresso with cold milk over ice', 75.00, '/images/products/iced-latte.jpg', 2, true, 4, 160, ARRAY['cold', 'creamy']),
(3, 'Smoothie Berry', 'Mixed berry smoothie with yogurt', 85.00, '/images/products/berry-smoothie.jpg', 3, false, 3, 180, ARRAY['cold', 'healthy', 'fruity']),

-- Pastries
(4, 'Croissant', 'Buttery French pastry', 35.00, '/images/products/croissant.jpg', 1, false, 2, 250, ARRAY['baked', 'buttery']),
(4, 'Chocolate Muffin', 'Rich chocolate chip muffin', 45.00, '/images/products/chocolate-muffin.jpg', 2, true, 1, 320, ARRAY['sweet', 'chocolate']),
(4, 'Cheesecake', 'Creamy New York style cheesecake', 95.00, '/images/products/cheesecake.jpg', 3, true, 1, 450, ARRAY['sweet', 'creamy', 'premium']),

-- Sandwiches
(5, 'Club Sandwich', 'Triple layer sandwich with chicken and bacon', 120.00, '/images/products/club-sandwich.jpg', 1, true, 8, 580, ARRAY['hearty', 'protein']),
(5, 'Tuna Sandwich', 'Fresh tuna salad sandwich', 95.00, '/images/products/tuna-sandwich.jpg', 2, false, 5, 420, ARRAY['healthy', 'protein'])
ON CONFLICT DO NOTHING;

-- Insert sample product variants
INSERT INTO product_variants (product_id, name, type, price_modifier, is_default) VALUES
-- Size variants for coffee drinks
(1, 'Single', 'size', 0.00, true),
(1, 'Double', 'size', 20.00, false),
(2, 'Regular', 'size', 0.00, true),
(2, 'Large', 'size', 15.00, false),
(3, 'Regular', 'size', 0.00, true),
(3, 'Large', 'size', 20.00, false),
(4, 'Regular', 'size', 0.00, true),
(4, 'Large', 'size', 20.00, false),

-- Temperature variants for applicable drinks
(9, 'Iced', 'temperature', 0.00, true),
(10, 'Iced', 'temperature', 0.00, true)
ON CONFLICT DO NOTHING;

-- Insert sample product ingredients
INSERT INTO product_ingredients (product_id, name, is_removable, extra_cost) VALUES
-- Coffee ingredients
(3, 'Milk Foam', true, 0.00),
(3, 'Cinnamon', true, 5.00),
(4, 'Steamed Milk', false, 0.00),
(4, 'Vanilla Syrup', true, 10.00),
(5, 'Chocolate Syrup', false, 0.00),
(5, 'Whipped Cream', true, 15.00),

-- Sandwich ingredients
(14, 'Chicken Breast', false, 0.00),
(14, 'Bacon', true, 20.00),
(14, 'Lettuce', true, 0.00),
(14, 'Tomato', true, 0.00),
(14, 'Mayo', true, 0.00),
(15, 'Tuna Salad', false, 0.00),
(15, 'Lettuce', true, 0.00),
(15, 'Tomato', true, 0.00)
ON CONFLICT DO NOTHING;

-- ============================================================================
-- Views for easier querying
-- ============================================================================

-- View for active products with category information
CREATE OR REPLACE VIEW active_products_view AS
SELECT 
    p.id,
    p.name,
    p.description,
    p.price,
    p.image_url,
    p.is_featured,
    p.preparation_time,
    p.calories,
    p.tags,
    c.name as category_name,
    c.id as category_id
FROM products p
JOIN categories c ON p.category_id = c.id
WHERE p.is_available = true AND c.is_active = true
ORDER BY c.sort_order, p.sort_order;

-- View for featured products
CREATE OR REPLACE VIEW featured_products_view AS
SELECT * FROM active_products_view
WHERE is_featured = true
ORDER BY category_id, id;

-- ============================================================================
-- Functions for business logic
-- ============================================================================

-- Function to get products by category
CREATE OR REPLACE FUNCTION get_products_by_category(cat_id INTEGER)
RETURNS TABLE (
    id INTEGER,
    name VARCHAR(100),
    description TEXT,
    price DECIMAL(10,2),
    image_url VARCHAR(255),
    is_featured BOOLEAN,
    preparation_time INTEGER,
    calories INTEGER,
    tags TEXT[]
) AS $$
BEGIN
    RETURN QUERY
    SELECT p.id, p.name, p.description, p.price, p.image_url, 
           p.is_featured, p.preparation_time, p.calories, p.tags
    FROM products p
    WHERE p.category_id = cat_id AND p.is_available = true
    ORDER BY p.sort_order, p.name;
END;
$$ LANGUAGE plpgsql;

-- Function to search products
CREATE OR REPLACE FUNCTION search_products(search_term TEXT)
RETURNS TABLE (
    id INTEGER,
    name VARCHAR(100),
    description TEXT,
    price DECIMAL(10,2),
    image_url VARCHAR(255),
    category_name VARCHAR(100),
    tags TEXT[]
) AS $$
BEGIN
    RETURN QUERY
    SELECT p.id, p.name, p.description, p.price, p.image_url, 
           c.name as category_name, p.tags
    FROM products p
    JOIN categories c ON p.category_id = c.id
    WHERE (p.name ILIKE '%' || search_term || '%' 
           OR p.description ILIKE '%' || search_term || '%'
           OR search_term = ANY(p.tags))
      AND p.is_available = true AND c.is_active = true
    ORDER BY 
        CASE WHEN p.name ILIKE search_term || '%' THEN 1 ELSE 2 END,
        p.name;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- End of Phase 2 Menu Management Schema
-- ============================================================================
