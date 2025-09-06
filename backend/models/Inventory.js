const pool = require('../config/database');

class Inventory {
    constructor(data = {}) {
        this.id = data.id;
        this.product_id = data.product_id;
        this.stock_quantity = data.stock_quantity || 0;
        this.min_stock_level = data.min_stock_level || 5;
        this.max_stock_level = data.max_stock_level || 100;
        this.cost_per_unit = data.cost_per_unit || 0.00;
        this.supplier_name = data.supplier_name;
        this.supplier_contact = data.supplier_contact;
        this.last_restock_date = data.last_restock_date;
        this.expiry_date = data.expiry_date;
        this.batch_number = data.batch_number;
        this.location = data.location || 'Main Storage';
        this.notes = data.notes;
        this.is_active = data.is_active !== undefined ? data.is_active : true;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    // Create new inventory record
    static async create(inventoryData) {
        try {
            const query = `
                INSERT INTO inventory (
                    product_id, stock_quantity, min_stock_level, max_stock_level,
                    cost_per_unit, supplier_name, supplier_contact, last_restock_date,
                    expiry_date, batch_number, location, notes, is_active
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
                RETURNING *
            `;
            
            const values = [
                inventoryData.product_id,
                inventoryData.stock_quantity || 0,
                inventoryData.min_stock_level || 5,
                inventoryData.max_stock_level || 100,
                inventoryData.cost_per_unit || 0.00,
                inventoryData.supplier_name,
                inventoryData.supplier_contact,
                inventoryData.last_restock_date,
                inventoryData.expiry_date,
                inventoryData.batch_number,
                inventoryData.location || 'Main Storage',
                inventoryData.notes,
                inventoryData.is_active !== undefined ? inventoryData.is_active : true
            ];

            const result = await pool.query(query, values);
            return new Inventory(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating inventory: ${error.message}`);
        }
    }

    // Find inventory by ID
    static async findById(id) {
        try {
            const query = `
                SELECT i.*, p.name as product_name, p.price as product_price,
                       c.name as category_name
                FROM inventory i
                JOIN products p ON i.product_id = p.id
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE i.id = $1
            `;
            
            const result = await pool.query(query, [id]);
            return result.rows.length > 0 ? new Inventory(result.rows[0]) : null;
        } catch (error) {
            throw new Error(`Error finding inventory: ${error.message}`);
        }
    }

    // Find inventory by product ID
    static async findByProductId(productId) {
        try {
            const query = `
                SELECT i.*, p.name as product_name, p.price as product_price,
                       c.name as category_name
                FROM inventory i
                JOIN products p ON i.product_id = p.id
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE i.product_id = $1 AND i.is_active = true
            `;
            
            const result = await pool.query(query, [productId]);
            return result.rows.length > 0 ? new Inventory(result.rows[0]) : null;
        } catch (error) {
            throw new Error(`Error finding inventory by product: ${error.message}`);
        }
    }

    // Get all inventory with filters
    static async findAll(filters = {}) {
        try {
            let query = `
                SELECT i.*, p.name as product_name, p.price as product_price,
                       c.name as category_name,
                       CASE 
                           WHEN i.stock_quantity = 0 THEN 'out_of_stock'
                           WHEN i.stock_quantity <= i.min_stock_level THEN 'low_stock'
                           ELSE 'in_stock'
                       END as stock_status
                FROM inventory i
                JOIN products p ON i.product_id = p.id
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE i.is_active = true
            `;
            
            const values = [];
            let paramCount = 0;

            // Apply filters
            if (filters.category_id) {
                paramCount++;
                query += ` AND p.category_id = $${paramCount}`;
                values.push(filters.category_id);
            }

            if (filters.stock_status) {
                if (filters.stock_status === 'low_stock') {
                    query += ` AND i.stock_quantity <= i.min_stock_level AND i.stock_quantity > 0`;
                } else if (filters.stock_status === 'out_of_stock') {
                    query += ` AND i.stock_quantity = 0`;
                } else if (filters.stock_status === 'in_stock') {
                    query += ` AND i.stock_quantity > i.min_stock_level`;
                }
            }

            if (filters.search) {
                paramCount++;
                query += ` AND (p.name ILIKE $${paramCount} OR i.supplier_name ILIKE $${paramCount})`;
                values.push(`%${filters.search}%`);
            }

            // Sorting
            const sortBy = filters.sort_by || 'updated_at';
            const sortOrder = filters.sort_order || 'DESC';
            query += ` ORDER BY ${sortBy} ${sortOrder}`;

            // Pagination
            if (filters.limit) {
                paramCount++;
                query += ` LIMIT $${paramCount}`;
                values.push(filters.limit);
            }

            if (filters.offset) {
                paramCount++;
                query += ` OFFSET $${paramCount}`;
                values.push(filters.offset);
            }

            const result = await pool.query(query, values);
            return result.rows.map(row => new Inventory(row));
        } catch (error) {
            throw new Error(`Error finding inventory: ${error.message}`);
        }
    }

    // Get low stock items
    static async getLowStockItems() {
        try {
            const query = `
                SELECT i.*, p.name as product_name, p.price as product_price,
                       c.name as category_name
                FROM inventory i
                JOIN products p ON i.product_id = p.id
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE i.is_active = true 
                AND i.stock_quantity <= i.min_stock_level
                ORDER BY i.stock_quantity ASC, i.updated_at DESC
            `;
            
            const result = await pool.query(query);
            return result.rows.map(row => new Inventory(row));
        } catch (error) {
            throw new Error(`Error getting low stock items: ${error.message}`);
        }
    }

    // Update inventory
    async update(updateData) {
        try {
            const fields = [];
            const values = [];
            let paramCount = 0;

            // Build dynamic update query
            Object.keys(updateData).forEach(key => {
                if (updateData[key] !== undefined && key !== 'id') {
                    paramCount++;
                    fields.push(`${key} = $${paramCount}`);
                    values.push(updateData[key]);
                }
            });

            if (fields.length === 0) {
                throw new Error('No fields to update');
            }

            paramCount++;
            values.push(this.id);

            const query = `
                UPDATE inventory 
                SET ${fields.join(', ')}, updated_at = NOW()
                WHERE id = $${paramCount}
                RETURNING *
            `;

            const result = await pool.query(query, values);
            
            if (result.rows.length > 0) {
                Object.assign(this, result.rows[0]);
                return this;
            }
            
            throw new Error('Inventory not found');
        } catch (error) {
            throw new Error(`Error updating inventory: ${error.message}`);
        }
    }

    // Update stock quantity using database function
    static async updateStock(productId, quantityChange, movementType, options = {}) {
        try {
            const query = `
                SELECT update_inventory_stock($1, $2, $3, $4, $5, $6, $7, $8) as success
            `;
            
            const values = [
                productId,
                quantityChange,
                movementType,
                options.unit_cost || 0.00,
                options.reference_type || 'MANUAL',
                options.reference_id || null,
                options.reason || null,
                options.performed_by || null
            ];

            const result = await pool.query(query, values);
            return result.rows[0].success;
        } catch (error) {
            throw new Error(`Error updating stock: ${error.message}`);
        }
    }

    // Check stock availability
    static async checkAvailability(productId, requiredQuantity) {
        try {
            const inventory = await this.findByProductId(productId);
            
            if (!inventory) {
                return { available: false, reason: 'Product not found in inventory' };
            }

            if (inventory.stock_quantity >= requiredQuantity) {
                return { available: true, current_stock: inventory.stock_quantity };
            } else {
                return { 
                    available: false, 
                    reason: 'Insufficient stock',
                    current_stock: inventory.stock_quantity,
                    required: requiredQuantity
                };
            }
        } catch (error) {
            throw new Error(`Error checking availability: ${error.message}`);
        }
    }

    // Get inventory statistics
    static async getStatistics() {
        try {
            const query = `
                SELECT 
                    COUNT(*) as total_products,
                    COUNT(CASE WHEN stock_quantity = 0 THEN 1 END) as out_of_stock,
                    COUNT(CASE WHEN stock_quantity <= min_stock_level AND stock_quantity > 0 THEN 1 END) as low_stock,
                    COUNT(CASE WHEN stock_quantity > min_stock_level THEN 1 END) as in_stock,
                    SUM(stock_quantity * cost_per_unit) as total_inventory_value,
                    AVG(stock_quantity) as avg_stock_quantity
                FROM inventory 
                WHERE is_active = true
            `;
            
            const result = await pool.query(query);
            return result.rows[0];
        } catch (error) {
            throw new Error(`Error getting inventory statistics: ${error.message}`);
        }
    }

    // Soft delete inventory
    async delete() {
        try {
            const query = `
                UPDATE inventory 
                SET is_active = false, updated_at = NOW()
                WHERE id = $1
                RETURNING *
            `;
            
            const result = await pool.query(query, [this.id]);
            
            if (result.rows.length > 0) {
                this.is_active = false;
                return true;
            }
            
            return false;
        } catch (error) {
            throw new Error(`Error deleting inventory: ${error.message}`);
        }
    }

    // Restore deleted inventory
    async restore() {
        try {
            const query = `
                UPDATE inventory 
                SET is_active = true, updated_at = NOW()
                WHERE id = $1
                RETURNING *
            `;
            
            const result = await pool.query(query, [this.id]);
            
            if (result.rows.length > 0) {
                this.is_active = true;
                return true;
            }
            
            return false;
        } catch (error) {
            throw new Error(`Error restoring inventory: ${error.message}`);
        }
    }

    // Convert to JSON
    toJSON() {
        return {
            id: this.id,
            product_id: this.product_id,
            product_name: this.product_name,
            product_price: this.product_price,
            category_name: this.category_name,
            stock_quantity: this.stock_quantity,
            min_stock_level: this.min_stock_level,
            max_stock_level: this.max_stock_level,
            cost_per_unit: parseFloat(this.cost_per_unit),
            supplier_name: this.supplier_name,
            supplier_contact: this.supplier_contact,
            last_restock_date: this.last_restock_date,
            expiry_date: this.expiry_date,
            batch_number: this.batch_number,
            location: this.location,
            notes: this.notes,
            is_active: this.is_active,
            stock_status: this.stock_status,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = Inventory;
