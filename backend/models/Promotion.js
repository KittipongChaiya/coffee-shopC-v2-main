const pool = require('../config/database');

class Promotion {
    constructor(data = {}) {
        this.id = data.id;
        this.name = data.name;
        this.description = data.description;
        this.code = data.code;
        this.discount_type = data.discount_type;
        this.discount_value = data.discount_value;
        this.min_order_amount = data.min_order_amount || 0.00;
        this.max_discount_amount = data.max_discount_amount;
        this.points_required = data.points_required || 0;
        this.usage_limit = data.usage_limit;
        this.usage_limit_per_customer = data.usage_limit_per_customer || 1;
        this.current_usage = data.current_usage || 0;
        this.applicable_categories = data.applicable_categories || [];
        this.applicable_products = data.applicable_products || [];
        this.minimum_membership_level = data.minimum_membership_level || 'bronze';
        this.start_date = data.start_date;
        this.end_date = data.end_date;
        this.status = data.status;
        this.is_birthday_special = data.is_birthday_special || false;
        this.is_first_order_special = data.is_first_order_special || false;
        this.created_by = data.created_by;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    // Create promotion
    static async create(promotionData) {
        try {
            const {
                name, description, code, discount_type, discount_value,
                min_order_amount = 0.00, max_discount_amount, points_required = 0,
                usage_limit, usage_limit_per_customer = 1, applicable_categories = [],
                applicable_products = [], minimum_membership_level = 'bronze',
                start_date, end_date, is_birthday_special = false,
                is_first_order_special = false, created_by
            } = promotionData;

            const query = `
                INSERT INTO promotions (
                    name, description, code, discount_type, discount_value,
                    min_order_amount, max_discount_amount, points_required,
                    usage_limit, usage_limit_per_customer, applicable_categories,
                    applicable_products, minimum_membership_level, start_date,
                    end_date, is_birthday_special, is_first_order_special, created_by
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
                RETURNING *
            `;

            const values = [
                name, description, code, discount_type, discount_value,
                min_order_amount, max_discount_amount, points_required,
                usage_limit, usage_limit_per_customer, applicable_categories,
                applicable_products, minimum_membership_level, start_date,
                end_date, is_birthday_special, is_first_order_special, created_by
            ];

            const result = await pool.query(query, values);
            return new Promotion(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating promotion: ${error.message}`);
        }
    }

    // Get promotion by ID
    static async findById(id) {
        try {
            const query = `
                SELECT p.*, u.username as created_by_username
                FROM promotions p
                LEFT JOIN users u ON p.created_by = u.id
                WHERE p.id = $1
            `;

            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }

            const row = result.rows[0];
            return {
                ...new Promotion(row),
                created_by_username: row.created_by_username
            };
        } catch (error) {
            throw new Error(`Error finding promotion: ${error.message}`);
        }
    }

    // Get promotion by code
    static async findByCode(code) {
        try {
            const query = `
                SELECT p.*, u.username as created_by_username
                FROM promotions p
                LEFT JOIN users u ON p.created_by = u.id
                WHERE p.code = $1
            `;

            const result = await pool.query(query, [code]);
            
            if (result.rows.length === 0) {
                return null;
            }

            const row = result.rows[0];
            return {
                ...new Promotion(row),
                created_by_username: row.created_by_username
            };
        } catch (error) {
            throw new Error(`Error finding promotion by code: ${error.message}`);
        }
    }

    // Get all promotions with filters
    static async findAll(options = {}) {
        try {
            const {
                page = 1,
                limit = 10,
                status,
                discount_type,
                is_active_only = false,
                sort_by = 'created_at',
                sort_order = 'DESC'
            } = options;

            const offset = (page - 1) * limit;
            let whereClause = '';
            const values = [];
            let paramCount = 1;

            const conditions = [];

            if (status) {
                conditions.push(`p.status = $${paramCount}`);
                values.push(status);
                paramCount++;
            }

            if (discount_type) {
                conditions.push(`p.discount_type = $${paramCount}`);
                values.push(discount_type);
                paramCount++;
            }

            if (is_active_only) {
                conditions.push(`p.status = 'active'`);
                conditions.push(`p.start_date <= CURRENT_TIMESTAMP`);
                conditions.push(`p.end_date >= CURRENT_TIMESTAMP`);
            }

            if (conditions.length > 0) {
                whereClause = 'WHERE ' + conditions.join(' AND ');
            }

            const query = `
                SELECT 
                    p.*,
                    u.username as created_by_username,
                    COUNT(*) OVER() as total_count
                FROM promotions p
                LEFT JOIN users u ON p.created_by = u.id
                ${whereClause}
                ORDER BY p.${sort_by} ${sort_order}
                LIMIT $${paramCount} OFFSET $${paramCount + 1}
            `;

            values.push(limit, offset);
            const result = await pool.query(query, values);

            const promotions = result.rows.map(row => ({
                ...new Promotion(row),
                created_by_username: row.created_by_username
            }));

            return {
                promotions,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total: result.rows.length > 0 ? parseInt(result.rows[0].total_count) : 0,
                    pages: result.rows.length > 0 ? Math.ceil(result.rows[0].total_count / limit) : 0
                }
            };
        } catch (error) {
            throw new Error(`Error finding promotions: ${error.message}`);
        }
    }

    // Update promotion
    static async update(id, updateData) {
        try {
            const allowedFields = [
                'name', 'description', 'discount_value', 'min_order_amount',
                'max_discount_amount', 'points_required', 'usage_limit',
                'usage_limit_per_customer', 'applicable_categories',
                'applicable_products', 'minimum_membership_level',
                'start_date', 'end_date', 'status'
            ];

            const updates = [];
            const values = [];
            let paramCount = 1;

            Object.keys(updateData).forEach(key => {
                if (allowedFields.includes(key) && updateData[key] !== undefined) {
                    updates.push(`${key} = $${paramCount}`);
                    values.push(updateData[key]);
                    paramCount++;
                }
            });

            if (updates.length === 0) {
                throw new Error('No valid fields to update');
            }

            updates.push(`updated_at = CURRENT_TIMESTAMP`);
            values.push(id);

            const query = `
                UPDATE promotions 
                SET ${updates.join(', ')}
                WHERE id = $${paramCount}
                RETURNING *
            `;

            const result = await pool.query(query, values);
            
            if (result.rows.length === 0) {
                return null;
            }

            return new Promotion(result.rows[0]);
        } catch (error) {
            throw new Error(`Error updating promotion: ${error.message}`);
        }
    }

    // Delete promotion
    static async delete(id) {
        try {
            const query = 'DELETE FROM promotions WHERE id = $1 RETURNING *';
            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }

            return new Promotion(result.rows[0]);
        } catch (error) {
            throw new Error(`Error deleting promotion: ${error.message}`);
        }
    }

    // Calculate discount amount
    static calculateDiscount(promotion, orderAmount, applicableAmount = null) {
        const amount = applicableAmount || orderAmount;
        let discount = 0;

        switch (promotion.discount_type) {
            case 'percentage':
                discount = amount * (promotion.discount_value / 100);
                break;
            case 'fixed_amount':
                discount = promotion.discount_value;
                break;
            case 'points_discount':
                discount = promotion.discount_value;
                break;
            case 'free_item':
                discount = 0; // Handled separately
                break;
        }

        // Apply maximum discount limit
        if (promotion.max_discount_amount && discount > promotion.max_discount_amount) {
            discount = promotion.max_discount_amount;
        }

        // Ensure discount doesn't exceed order amount
        if (discount > orderAmount) {
            discount = orderAmount;
        }

        return Math.round(discount * 100) / 100; // Round to 2 decimal places
    }

    // Validate promotion data
    static validatePromotionData(data) {
        const errors = [];

        if (!data.name || data.name.trim().length === 0) {
            errors.push('Promotion name is required');
        }

        if (!data.discount_type) {
            errors.push('Discount type is required');
        }

        if (!['percentage', 'fixed_amount', 'points_discount', 'free_item'].includes(data.discount_type)) {
            errors.push('Invalid discount type');
        }

        if (data.discount_value === undefined || data.discount_value < 0) {
            errors.push('Discount value must be non-negative');
        }

        if (data.discount_type === 'percentage' && data.discount_value > 100) {
            errors.push('Percentage discount cannot exceed 100%');
        }

        if (!data.start_date) {
            errors.push('Start date is required');
        }

        if (!data.end_date) {
            errors.push('End date is required');
        }

        if (data.start_date && data.end_date && new Date(data.start_date) >= new Date(data.end_date)) {
            errors.push('End date must be after start date');
        }

        if (data.usage_limit && data.usage_limit <= 0) {
            errors.push('Usage limit must be positive');
        }

        if (data.usage_limit_per_customer && data.usage_limit_per_customer <= 0) {
            errors.push('Usage limit per customer must be positive');
        }

        if (data.min_order_amount && data.min_order_amount < 0) {
            errors.push('Minimum order amount cannot be negative');
        }

        if (data.max_discount_amount && data.max_discount_amount <= 0) {
            errors.push('Maximum discount amount must be positive');
        }

        if (data.points_required && data.points_required < 0) {
            errors.push('Points required cannot be negative');
        }

        return errors;
    }
}

module.exports = Promotion;
