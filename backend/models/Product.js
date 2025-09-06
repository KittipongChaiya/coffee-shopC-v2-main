const pool = require('../config/database');

class Product {
    constructor(data) {
        this.id = data.id;
        this.category_id = data.category_id;
        this.name = data.name;
        this.description = data.description;
        this.price = parseFloat(data.price);
        this.image_url = data.image_url;
        this.sort_order = data.sort_order;
        this.is_available = data.is_available;
        this.is_featured = data.is_featured;
        this.preparation_time = data.preparation_time;
        this.calories = data.calories;
        this.allergens = data.allergens;
        this.tags = data.tags;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    // Get all products with optional filters
    static async findAll(filters = {}) {
        try {
            let query = `
                SELECT p.*, c.name as category_name 
                FROM products p
                JOIN categories c ON p.category_id = c.id
                WHERE 1=1
            `;
            const params = [];
            let paramCount = 0;

            // Apply filters
            if (filters.category_id) {
                paramCount++;
                query += ` AND p.category_id = $${paramCount}`;
                params.push(filters.category_id);
            }

            if (filters.is_available !== undefined) {
                paramCount++;
                query += ` AND p.is_available = $${paramCount}`;
                params.push(filters.is_available);
            }

            if (filters.is_featured !== undefined) {
                paramCount++;
                query += ` AND p.is_featured = $${paramCount}`;
                params.push(filters.is_featured);
            }

            if (filters.search) {
                paramCount++;
                query += ` AND (p.name ILIKE $${paramCount} OR p.description ILIKE $${paramCount})`;
                params.push(`%${filters.search}%`);
            }

            if (filters.tags && filters.tags.length > 0) {
                paramCount++;
                query += ` AND p.tags && $${paramCount}`;
                params.push(filters.tags);
            }

            // Only show products from active categories unless specified
            if (filters.include_inactive_categories !== true) {
                query += ` AND c.is_active = true`;
            }

            query += ` ORDER BY c.sort_order, p.sort_order, p.name`;

            const result = await pool.query(query, params);
            return result.rows.map(row => ({
                ...new Product(row),
                category_name: row.category_name
            }));
        } catch (error) {
            throw new Error(`Error fetching products: ${error.message}`);
        }
    }

    // Get product by ID with category info
    static async findById(id, includeVariants = false, includeIngredients = false) {
        try {
            const query = `
                SELECT p.*, c.name as category_name 
                FROM products p
                JOIN categories c ON p.category_id = c.id
                WHERE p.id = $1
            `;
            
            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            const product = {
                ...new Product(result.rows[0]),
                category_name: result.rows[0].category_name
            };

            // Include variants if requested
            if (includeVariants) {
                const variantsQuery = `
                    SELECT * FROM product_variants 
                    WHERE product_id = $1 AND is_available = true
                    ORDER BY type, name
                `;
                const variantsResult = await pool.query(variantsQuery, [id]);
                product.variants = variantsResult.rows;
            }

            // Include ingredients if requested
            if (includeIngredients) {
                const ingredientsQuery = `
                    SELECT * FROM product_ingredients 
                    WHERE product_id = $1 AND is_available = true
                    ORDER BY name
                `;
                const ingredientsResult = await pool.query(ingredientsQuery, [id]);
                product.ingredients = ingredientsResult.rows;
            }
            
            return product;
        } catch (error) {
            throw new Error(`Error fetching product: ${error.message}`);
        }
    }

    // Get products by category
    static async findByCategory(categoryId, availableOnly = true) {
        try {
            let query = `
                SELECT p.*, c.name as category_name 
                FROM products p
                JOIN categories c ON p.category_id = c.id
                WHERE p.category_id = $1
            `;
            
            if (availableOnly) {
                query += ` AND p.is_available = true AND c.is_active = true`;
            }
            
            query += ` ORDER BY p.sort_order, p.name`;
            
            const result = await pool.query(query, [categoryId]);
            return result.rows.map(row => ({
                ...new Product(row),
                category_name: row.category_name
            }));
        } catch (error) {
            throw new Error(`Error fetching products by category: ${error.message}`);
        }
    }

    // Get featured products
    static async findFeatured() {
        try {
            const query = `
                SELECT p.*, c.name as category_name 
                FROM products p
                JOIN categories c ON p.category_id = c.id
                WHERE p.is_featured = true AND p.is_available = true AND c.is_active = true
                ORDER BY c.sort_order, p.sort_order, p.name
            `;
            
            const result = await pool.query(query);
            return result.rows.map(row => ({
                ...new Product(row),
                category_name: row.category_name
            }));
        } catch (error) {
            throw new Error(`Error fetching featured products: ${error.message}`);
        }
    }

    // Search products
    static async search(searchTerm, filters = {}) {
        try {
            let query = `
                SELECT p.*, c.name as category_name 
                FROM products p
                JOIN categories c ON p.category_id = c.id
                WHERE (p.name ILIKE $1 OR p.description ILIKE $1 OR $2 = ANY(p.tags))
                AND p.is_available = true AND c.is_active = true
            `;
            const params = [`%${searchTerm}%`, searchTerm];
            let paramCount = 2;

            // Apply additional filters
            if (filters.category_id) {
                paramCount++;
                query += ` AND p.category_id = $${paramCount}`;
                params.push(filters.category_id);
            }

            if (filters.max_price) {
                paramCount++;
                query += ` AND p.price <= $${paramCount}`;
                params.push(filters.max_price);
            }

            if (filters.min_price) {
                paramCount++;
                query += ` AND p.price >= $${paramCount}`;
                params.push(filters.min_price);
            }

            query += ` ORDER BY 
                CASE WHEN p.name ILIKE $1 THEN 1 ELSE 2 END,
                p.is_featured DESC,
                p.name
            `;
            
            const result = await pool.query(query, params);
            return result.rows.map(row => ({
                ...new Product(row),
                category_name: row.category_name
            }));
        } catch (error) {
            throw new Error(`Error searching products: ${error.message}`);
        }
    }

    // Create new product
    static async create(productData) {
        try {
            const {
                category_id, name, description, price, image_url,
                sort_order = 0, is_featured = false, preparation_time = 5,
                calories, allergens = [], tags = []
            } = productData;

            // Validate category exists
            const categoryCheck = await pool.query(
                'SELECT id FROM categories WHERE id = $1 AND is_active = true',
                [category_id]
            );
            
            if (categoryCheck.rows.length === 0) {
                throw new Error('Invalid or inactive category');
            }

            const query = `
                INSERT INTO products (
                    category_id, name, description, price, image_url,
                    sort_order, is_featured, preparation_time, calories, allergens, tags
                )
                VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
                RETURNING *
            `;
            
            const result = await pool.query(query, [
                category_id, name, description, price, image_url,
                sort_order, is_featured, preparation_time, calories, allergens, tags
            ]);
            
            return new Product(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating product: ${error.message}`);
        }
    }

    // Update product
    async update(updateData) {
        try {
            const {
                category_id, name, description, price, image_url,
                sort_order, is_available, is_featured, preparation_time,
                calories, allergens, tags
            } = updateData;

            // Validate category if being updated
            if (category_id && category_id !== this.category_id) {
                const categoryCheck = await pool.query(
                    'SELECT id FROM categories WHERE id = $1 AND is_active = true',
                    [category_id]
                );
                
                if (categoryCheck.rows.length === 0) {
                    throw new Error('Invalid or inactive category');
                }
            }

            const query = `
                UPDATE products 
                SET category_id = COALESCE($1, category_id),
                    name = COALESCE($2, name),
                    description = COALESCE($3, description),
                    price = COALESCE($4, price),
                    image_url = COALESCE($5, image_url),
                    sort_order = COALESCE($6, sort_order),
                    is_available = COALESCE($7, is_available),
                    is_featured = COALESCE($8, is_featured),
                    preparation_time = COALESCE($9, preparation_time),
                    calories = COALESCE($10, calories),
                    allergens = COALESCE($11, allergens),
                    tags = COALESCE($12, tags),
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $13
                RETURNING *
            `;
            
            const result = await pool.query(query, [
                category_id, name, description, price, image_url,
                sort_order, is_available, is_featured, preparation_time,
                calories, allergens, tags, this.id
            ]);
            
            if (result.rows.length === 0) {
                throw new Error('Product not found');
            }
            
            // Update current instance
            Object.assign(this, result.rows[0]);
            return this;
        } catch (error) {
            throw new Error(`Error updating product: ${error.message}`);
        }
    }

    // Soft delete product
    async softDelete() {
        try {
            const query = `
                UPDATE products 
                SET is_available = false, updated_at = CURRENT_TIMESTAMP
                WHERE id = $1
                RETURNING *
            `;
            
            const result = await pool.query(query, [this.id]);
            
            if (result.rows.length === 0) {
                throw new Error('Product not found');
            }
            
            this.is_available = false;
            return this;
        } catch (error) {
            throw new Error(`Error deleting product: ${error.message}`);
        }
    }

    // Hard delete product
    async hardDelete() {
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');
            
            // Delete related variants and ingredients first
            await client.query('DELETE FROM product_variants WHERE product_id = $1', [this.id]);
            await client.query('DELETE FROM product_ingredients WHERE product_id = $1', [this.id]);
            
            // Delete the product
            const result = await client.query('DELETE FROM products WHERE id = $1 RETURNING *', [this.id]);
            
            if (result.rows.length === 0) {
                throw new Error('Product not found');
            }
            
            await client.query('COMMIT');
            return true;
        } catch (error) {
            await client.query('ROLLBACK');
            throw new Error(`Error deleting product: ${error.message}`);
        } finally {
            client.release();
        }
    }

    // Reorder products within category
    static async reorderInCategory(categoryId, productOrders) {
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');
            
            for (const { id, sort_order } of productOrders) {
                await client.query(
                    'UPDATE products SET sort_order = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND category_id = $3',
                    [sort_order, id, categoryId]
                );
            }
            
            await client.query('COMMIT');
            return true;
        } catch (error) {
            await client.query('ROLLBACK');
            throw new Error(`Error reordering products: ${error.message}`);
        } finally {
            client.release();
        }
    }

    // Validate product data
    static validateProductData(data, isUpdate = false) {
        const errors = [];
        
        if (!isUpdate) {
            if (!data.category_id) errors.push('Category ID is required');
            if (!data.name) errors.push('Product name is required');
            if (!data.price) errors.push('Product price is required');
        }
        
        if (data.name && (data.name.length < 2 || data.name.length > 100)) {
            errors.push('Product name must be between 2 and 100 characters');
        }
        
        if (data.description && data.description.length > 1000) {
            errors.push('Product description must not exceed 1000 characters');
        }
        
        if (data.price !== undefined && (isNaN(data.price) || data.price < 0)) {
            errors.push('Product price must be a non-negative number');
        }
        
        if (data.image_url && data.image_url.length > 255) {
            errors.push('Image URL must not exceed 255 characters');
        }
        
        if (data.preparation_time !== undefined && (isNaN(data.preparation_time) || data.preparation_time < 0)) {
            errors.push('Preparation time must be a non-negative number');
        }
        
        if (data.calories !== undefined && (isNaN(data.calories) || data.calories < 0)) {
            errors.push('Calories must be a non-negative number');
        }
        
        return errors;
    }

    // Convert to JSON (for API responses)
    toJSON() {
        return {
            id: this.id,
            category_id: this.category_id,
            name: this.name,
            description: this.description,
            price: this.price,
            image_url: this.image_url,
            sort_order: this.sort_order,
            is_available: this.is_available,
            is_featured: this.is_featured,
            preparation_time: this.preparation_time,
            calories: this.calories,
            allergens: this.allergens,
            tags: this.tags,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = Product;
