const pool = require('../config/database');

class Category {
    constructor(data) {
        this.id = data.id;
        this.name = data.name;
        this.description = data.description;
        this.image_url = data.image_url;
        this.sort_order = data.sort_order;
        this.is_active = data.is_active;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    // Get all active categories
    static async findAll(includeInactive = false) {
        try {
            const query = includeInactive 
                ? 'SELECT * FROM categories ORDER BY sort_order, name'
                : 'SELECT * FROM categories WHERE is_active = true ORDER BY sort_order, name';
            
            const result = await pool.query(query);
            return result.rows.map(row => new Category(row));
        } catch (error) {
            throw new Error(`Error fetching categories: ${error.message}`);
        }
    }

    // Get category by ID
    static async findById(id) {
        try {
            const query = 'SELECT * FROM categories WHERE id = $1';
            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            return new Category(result.rows[0]);
        } catch (error) {
            throw new Error(`Error fetching category: ${error.message}`);
        }
    }

    // Get category by name
    static async findByName(name) {
        try {
            const query = 'SELECT * FROM categories WHERE name = $1';
            const result = await pool.query(query, [name]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            return new Category(result.rows[0]);
        } catch (error) {
            throw new Error(`Error fetching category by name: ${error.message}`);
        }
    }

    // Create new category
    static async create(categoryData) {
        try {
            const { name, description, image_url, sort_order = 0 } = categoryData;
            
            // Check if category name already exists
            const existingCategory = await Category.findByName(name);
            if (existingCategory) {
                throw new Error('Category name already exists');
            }

            const query = `
                INSERT INTO categories (name, description, image_url, sort_order)
                VALUES ($1, $2, $3, $4)
                RETURNING *
            `;
            
            const result = await pool.query(query, [name, description, image_url, sort_order]);
            return new Category(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating category: ${error.message}`);
        }
    }

    // Update category
    async update(updateData) {
        try {
            const { name, description, image_url, sort_order, is_active } = updateData;
            
            // Check if new name conflicts with existing category (excluding current)
            if (name && name !== this.name) {
                const existingCategory = await Category.findByName(name);
                if (existingCategory && existingCategory.id !== this.id) {
                    throw new Error('Category name already exists');
                }
            }

            const query = `
                UPDATE categories 
                SET name = COALESCE($1, name),
                    description = COALESCE($2, description),
                    image_url = COALESCE($3, image_url),
                    sort_order = COALESCE($4, sort_order),
                    is_active = COALESCE($5, is_active),
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $6
                RETURNING *
            `;
            
            const result = await pool.query(query, [
                name, description, image_url, sort_order, is_active, this.id
            ]);
            
            if (result.rows.length === 0) {
                throw new Error('Category not found');
            }
            
            // Update current instance
            Object.assign(this, result.rows[0]);
            return this;
        } catch (error) {
            throw new Error(`Error updating category: ${error.message}`);
        }
    }

    // Delete category (soft delete by setting is_active to false)
    async softDelete() {
        try {
            const query = `
                UPDATE categories 
                SET is_active = false, updated_at = CURRENT_TIMESTAMP
                WHERE id = $1
                RETURNING *
            `;
            
            const result = await pool.query(query, [this.id]);
            
            if (result.rows.length === 0) {
                throw new Error('Category not found');
            }
            
            this.is_active = false;
            return this;
        } catch (error) {
            throw new Error(`Error deleting category: ${error.message}`);
        }
    }

    // Hard delete category (permanently remove)
    async hardDelete() {
        try {
            // Check if category has products
            const productCheck = await pool.query(
                'SELECT COUNT(*) FROM products WHERE category_id = $1',
                [this.id]
            );
            
            if (parseInt(productCheck.rows[0].count) > 0) {
                throw new Error('Cannot delete category with existing products');
            }

            const query = 'DELETE FROM categories WHERE id = $1 RETURNING *';
            const result = await pool.query(query, [this.id]);
            
            if (result.rows.length === 0) {
                throw new Error('Category not found');
            }
            
            return true;
        } catch (error) {
            throw new Error(`Error deleting category: ${error.message}`);
        }
    }

    // Get categories with product count
    static async findAllWithProductCount() {
        try {
            const query = `
                SELECT c.*, 
                       COUNT(p.id) as product_count,
                       COUNT(CASE WHEN p.is_available = true THEN 1 END) as available_product_count
                FROM categories c
                LEFT JOIN products p ON c.id = p.category_id
                WHERE c.is_active = true
                GROUP BY c.id
                ORDER BY c.sort_order, c.name
            `;
            
            const result = await pool.query(query);
            return result.rows.map(row => ({
                ...new Category(row),
                product_count: parseInt(row.product_count),
                available_product_count: parseInt(row.available_product_count)
            }));
        } catch (error) {
            throw new Error(`Error fetching categories with product count: ${error.message}`);
        }
    }

    // Reorder categories
    static async reorder(categoryOrders) {
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');
            
            for (const { id, sort_order } of categoryOrders) {
                await client.query(
                    'UPDATE categories SET sort_order = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2',
                    [sort_order, id]
                );
            }
            
            await client.query('COMMIT');
            return true;
        } catch (error) {
            await client.query('ROLLBACK');
            throw new Error(`Error reordering categories: ${error.message}`);
        } finally {
            client.release();
        }
    }

    // Validate category data
    static validateCategoryData(data, isUpdate = false) {
        const errors = [];
        
        if (!isUpdate && !data.name) {
            errors.push('Category name is required');
        }
        
        if (data.name && (data.name.length < 2 || data.name.length > 100)) {
            errors.push('Category name must be between 2 and 100 characters');
        }
        
        if (data.description && data.description.length > 1000) {
            errors.push('Category description must not exceed 1000 characters');
        }
        
        if (data.image_url && data.image_url.length > 255) {
            errors.push('Image URL must not exceed 255 characters');
        }
        
        if (data.sort_order !== undefined && (isNaN(data.sort_order) || data.sort_order < 0)) {
            errors.push('Sort order must be a non-negative number');
        }
        
        return errors;
    }

    // Convert to JSON (for API responses)
    toJSON() {
        return {
            id: this.id,
            name: this.name,
            description: this.description,
            image_url: this.image_url,
            sort_order: this.sort_order,
            is_active: this.is_active,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = Category;
