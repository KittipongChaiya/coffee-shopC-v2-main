const pool = require('../config/database');

class StockMovement {
    constructor(data = {}) {
        this.id = data.id;
        this.inventory_id = data.inventory_id;
        this.movement_type = data.movement_type;
        this.quantity = data.quantity;
        this.previous_quantity = data.previous_quantity;
        this.new_quantity = data.new_quantity;
        this.unit_cost = data.unit_cost || 0.00;
        this.total_cost = data.total_cost;
        this.reference_type = data.reference_type;
        this.reference_id = data.reference_id;
        this.reason = data.reason;
        this.performed_by = data.performed_by;
        this.created_at = data.created_at;
    }

    // Create new stock movement record
    static async create(movementData) {
        try {
            const query = `
                INSERT INTO stock_movements (
                    inventory_id, movement_type, quantity, previous_quantity, new_quantity,
                    unit_cost, reference_type, reference_id, reason, performed_by
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                RETURNING *
            `;
            
            const values = [
                movementData.inventory_id,
                movementData.movement_type,
                movementData.quantity,
                movementData.previous_quantity,
                movementData.new_quantity,
                movementData.unit_cost || 0.00,
                movementData.reference_type,
                movementData.reference_id,
                movementData.reason,
                movementData.performed_by
            ];

            const result = await pool.query(query, values);
            return new StockMovement(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating stock movement: ${error.message}`);
        }
    }

    // Find stock movement by ID
    static async findById(id) {
        try {
            const query = `
                SELECT sm.*, i.product_id, p.name as product_name,
                       u.username as performed_by_username
                FROM stock_movements sm
                JOIN inventory i ON sm.inventory_id = i.id
                JOIN products p ON i.product_id = p.id
                LEFT JOIN users u ON sm.performed_by = u.id
                WHERE sm.id = $1
            `;
            
            const result = await pool.query(query, [id]);
            return result.rows.length > 0 ? new StockMovement(result.rows[0]) : null;
        } catch (error) {
            throw new Error(`Error finding stock movement: ${error.message}`);
        }
    }

    // Get all stock movements with filters
    static async findAll(filters = {}) {
        try {
            let query = `
                SELECT sm.*, i.product_id, p.name as product_name,
                       u.username as performed_by_username
                FROM stock_movements sm
                JOIN inventory i ON sm.inventory_id = i.id
                JOIN products p ON i.product_id = p.id
                LEFT JOIN users u ON sm.performed_by = u.id
                WHERE 1=1
            `;
            
            const values = [];
            let paramCount = 0;

            // Apply filters
            if (filters.inventory_id) {
                paramCount++;
                query += ` AND sm.inventory_id = $${paramCount}`;
                values.push(filters.inventory_id);
            }

            if (filters.product_id) {
                paramCount++;
                query += ` AND i.product_id = $${paramCount}`;
                values.push(filters.product_id);
            }

            if (filters.movement_type) {
                paramCount++;
                query += ` AND sm.movement_type = $${paramCount}`;
                values.push(filters.movement_type);
            }

            if (filters.reference_type) {
                paramCount++;
                query += ` AND sm.reference_type = $${paramCount}`;
                values.push(filters.reference_type);
            }

            if (filters.reference_id) {
                paramCount++;
                query += ` AND sm.reference_id = $${paramCount}`;
                values.push(filters.reference_id);
            }

            if (filters.performed_by) {
                paramCount++;
                query += ` AND sm.performed_by = $${paramCount}`;
                values.push(filters.performed_by);
            }

            if (filters.date_from) {
                paramCount++;
                query += ` AND DATE(sm.created_at) >= $${paramCount}`;
                values.push(filters.date_from);
            }

            if (filters.date_to) {
                paramCount++;
                query += ` AND DATE(sm.created_at) <= $${paramCount}`;
                values.push(filters.date_to);
            }

            // Sorting
            const sortBy = filters.sort_by || 'created_at';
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
            return result.rows.map(row => new StockMovement(row));
        } catch (error) {
            throw new Error(`Error finding stock movements: ${error.message}`);
        }
    }

    // Get stock movements by product
    static async findByProduct(productId, options = {}) {
        try {
            const filters = { product_id: productId, ...options };
            return await this.findAll(filters);
        } catch (error) {
            throw new Error(`Error finding stock movements by product: ${error.message}`);
        }
    }

    // Get stock movements by inventory
    static async findByInventory(inventoryId, options = {}) {
        try {
            const filters = { inventory_id: inventoryId, ...options };
            return await this.findAll(filters);
        } catch (error) {
            throw new Error(`Error finding stock movements by inventory: ${error.message}`);
        }
    }

    // Get stock movements summary
    static async getSummary(filters = {}) {
        try {
            let query = `
                SELECT 
                    sm.movement_type,
                    COUNT(*) as movement_count,
                    SUM(ABS(sm.quantity)) as total_quantity,
                    SUM(sm.total_cost) as total_cost,
                    AVG(sm.unit_cost) as avg_unit_cost
                FROM stock_movements sm
                JOIN inventory i ON sm.inventory_id = i.id
                WHERE 1=1
            `;
            
            const values = [];
            let paramCount = 0;

            // Apply filters
            if (filters.product_id) {
                paramCount++;
                query += ` AND i.product_id = $${paramCount}`;
                values.push(filters.product_id);
            }

            if (filters.date_from) {
                paramCount++;
                query += ` AND DATE(sm.created_at) >= $${paramCount}`;
                values.push(filters.date_from);
            }

            if (filters.date_to) {
                paramCount++;
                query += ` AND DATE(sm.created_at) <= $${paramCount}`;
                values.push(filters.date_to);
            }

            query += ` GROUP BY sm.movement_type ORDER BY sm.movement_type`;

            const result = await pool.query(query, values);
            return result.rows;
        } catch (error) {
            throw new Error(`Error getting stock movements summary: ${error.message}`);
        }
    }

    // Get recent movements
    static async getRecent(limit = 10) {
        try {
            const query = `
                SELECT sm.*, i.product_id, p.name as product_name,
                       u.username as performed_by_username
                FROM stock_movements sm
                JOIN inventory i ON sm.inventory_id = i.id
                JOIN products p ON i.product_id = p.id
                LEFT JOIN users u ON sm.performed_by = u.id
                ORDER BY sm.created_at DESC
                LIMIT $1
            `;
            
            const result = await pool.query(query, [limit]);
            return result.rows.map(row => new StockMovement(row));
        } catch (error) {
            throw new Error(`Error getting recent stock movements: ${error.message}`);
        }
    }

    // Get movements by date range
    static async getByDateRange(startDate, endDate, options = {}) {
        try {
            const filters = {
                date_from: startDate,
                date_to: endDate,
                ...options
            };
            return await this.findAll(filters);
        } catch (error) {
            throw new Error(`Error getting stock movements by date range: ${error.message}`);
        }
    }

    // Get movement statistics
    static async getStatistics(filters = {}) {
        try {
            let query = `
                SELECT 
                    COUNT(*) as total_movements,
                    COUNT(CASE WHEN movement_type = 'IN' THEN 1 END) as stock_in_count,
                    COUNT(CASE WHEN movement_type = 'OUT' THEN 1 END) as stock_out_count,
                    COUNT(CASE WHEN movement_type = 'ADJUSTMENT' THEN 1 END) as adjustment_count,
                    SUM(CASE WHEN movement_type = 'IN' THEN quantity ELSE 0 END) as total_stock_in,
                    SUM(CASE WHEN movement_type = 'OUT' THEN ABS(quantity) ELSE 0 END) as total_stock_out,
                    SUM(total_cost) as total_movement_value
                FROM stock_movements sm
                JOIN inventory i ON sm.inventory_id = i.id
                WHERE 1=1
            `;
            
            const values = [];
            let paramCount = 0;

            // Apply filters
            if (filters.product_id) {
                paramCount++;
                query += ` AND i.product_id = $${paramCount}`;
                values.push(filters.product_id);
            }

            if (filters.date_from) {
                paramCount++;
                query += ` AND DATE(sm.created_at) >= $${paramCount}`;
                values.push(filters.date_from);
            }

            if (filters.date_to) {
                paramCount++;
                query += ` AND DATE(sm.created_at) <= $${paramCount}`;
                values.push(filters.date_to);
            }

            const result = await pool.query(query, values);
            return result.rows[0];
        } catch (error) {
            throw new Error(`Error getting movement statistics: ${error.message}`);
        }
    }

    // Convert to JSON
    toJSON() {
        return {
            id: this.id,
            inventory_id: this.inventory_id,
            product_id: this.product_id,
            product_name: this.product_name,
            movement_type: this.movement_type,
            quantity: this.quantity,
            previous_quantity: this.previous_quantity,
            new_quantity: this.new_quantity,
            unit_cost: parseFloat(this.unit_cost),
            total_cost: parseFloat(this.total_cost),
            reference_type: this.reference_type,
            reference_id: this.reference_id,
            reason: this.reason,
            performed_by: this.performed_by,
            performed_by_username: this.performed_by_username,
            created_at: this.created_at
        };
    }
}

module.exports = StockMovement;
