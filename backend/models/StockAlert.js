const pool = require('../config/database');

class StockAlert {
    constructor(data = {}) {
        this.id = data.id;
        this.inventory_id = data.inventory_id;
        this.alert_type = data.alert_type;
        this.message = data.message;
        this.severity = data.severity || 'MEDIUM';
        this.is_read = data.is_read || false;
        this.is_resolved = data.is_resolved || false;
        this.resolved_by = data.resolved_by;
        this.resolved_at = data.resolved_at;
        this.created_at = data.created_at;
    }

    // Create new stock alert
    static async create(alertData) {
        try {
            const query = `
                INSERT INTO stock_alerts (
                    inventory_id, alert_type, message, severity, is_read, is_resolved
                ) VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING *
            `;
            
            const values = [
                alertData.inventory_id,
                alertData.alert_type,
                alertData.message,
                alertData.severity || 'MEDIUM',
                alertData.is_read || false,
                alertData.is_resolved || false
            ];

            const result = await pool.query(query, values);
            return new StockAlert(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating stock alert: ${error.message}`);
        }
    }

    // Find alert by ID
    static async findById(id) {
        try {
            const query = `
                SELECT sa.*, i.product_id, p.name as product_name,
                       u.username as resolved_by_username
                FROM stock_alerts sa
                JOIN inventory i ON sa.inventory_id = i.id
                JOIN products p ON i.product_id = p.id
                LEFT JOIN users u ON sa.resolved_by = u.id
                WHERE sa.id = $1
            `;
            
            const result = await pool.query(query, [id]);
            return result.rows.length > 0 ? new StockAlert(result.rows[0]) : null;
        } catch (error) {
            throw new Error(`Error finding stock alert: ${error.message}`);
        }
    }

    // Get all alerts with filters
    static async findAll(filters = {}) {
        try {
            let query = `
                SELECT sa.*, i.product_id, p.name as product_name,
                       u.username as resolved_by_username
                FROM stock_alerts sa
                JOIN inventory i ON sa.inventory_id = i.id
                JOIN products p ON i.product_id = p.id
                LEFT JOIN users u ON sa.resolved_by = u.id
                WHERE 1=1
            `;
            
            const values = [];
            let paramCount = 0;

            // Apply filters
            if (filters.inventory_id) {
                paramCount++;
                query += ` AND sa.inventory_id = $${paramCount}`;
                values.push(filters.inventory_id);
            }

            if (filters.product_id) {
                paramCount++;
                query += ` AND i.product_id = $${paramCount}`;
                values.push(filters.product_id);
            }

            if (filters.alert_type) {
                paramCount++;
                query += ` AND sa.alert_type = $${paramCount}`;
                values.push(filters.alert_type);
            }

            if (filters.severity) {
                paramCount++;
                query += ` AND sa.severity = $${paramCount}`;
                values.push(filters.severity);
            }

            if (filters.is_read !== undefined) {
                paramCount++;
                query += ` AND sa.is_read = $${paramCount}`;
                values.push(filters.is_read);
            }

            if (filters.is_resolved !== undefined) {
                paramCount++;
                query += ` AND sa.is_resolved = $${paramCount}`;
                values.push(filters.is_resolved);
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
            return result.rows.map(row => new StockAlert(row));
        } catch (error) {
            throw new Error(`Error finding stock alerts: ${error.message}`);
        }
    }

    // Get unread alerts
    static async getUnread(limit = null) {
        try {
            const filters = { is_read: false };
            if (limit) filters.limit = limit;
            return await this.findAll(filters);
        } catch (error) {
            throw new Error(`Error getting unread alerts: ${error.message}`);
        }
    }

    // Get unresolved alerts
    static async getUnresolved(limit = null) {
        try {
            const filters = { is_resolved: false };
            if (limit) filters.limit = limit;
            return await this.findAll(filters);
        } catch (error) {
            throw new Error(`Error getting unresolved alerts: ${error.message}`);
        }
    }

    // Get critical alerts
    static async getCritical(limit = null) {
        try {
            const filters = { severity: 'CRITICAL', is_resolved: false };
            if (limit) filters.limit = limit;
            return await this.findAll(filters);
        } catch (error) {
            throw new Error(`Error getting critical alerts: ${error.message}`);
        }
    }

    // Get alerts by product
    static async getByProduct(productId, options = {}) {
        try {
            const filters = { product_id: productId, ...options };
            return await this.findAll(filters);
        } catch (error) {
            throw new Error(`Error getting alerts by product: ${error.message}`);
        }
    }

    // Mark alert as read
    async markAsRead(userId = null) {
        try {
            const query = `
                UPDATE stock_alerts 
                SET is_read = true
                WHERE id = $1
                RETURNING *
            `;
            
            const result = await pool.query(query, [this.id]);
            
            if (result.rows.length > 0) {
                this.is_read = true;
                return true;
            }
            
            return false;
        } catch (error) {
            throw new Error(`Error marking alert as read: ${error.message}`);
        }
    }

    // Mark alert as resolved
    async resolve(userId, reason = null) {
        try {
            const query = `
                UPDATE stock_alerts 
                SET is_resolved = true, resolved_by = $1, resolved_at = NOW()
                WHERE id = $2
                RETURNING *
            `;
            
            const result = await pool.query(query, [userId, this.id]);
            
            if (result.rows.length > 0) {
                this.is_resolved = true;
                this.resolved_by = userId;
                this.resolved_at = new Date();
                return true;
            }
            
            return false;
        } catch (error) {
            throw new Error(`Error resolving alert: ${error.message}`);
        }
    }

    // Mark multiple alerts as read
    static async markMultipleAsRead(alertIds, userId = null) {
        try {
            const query = `
                UPDATE stock_alerts 
                SET is_read = true
                WHERE id = ANY($1::int[])
                RETURNING id
            `;
            
            const result = await pool.query(query, [alertIds]);
            return result.rows.map(row => row.id);
        } catch (error) {
            throw new Error(`Error marking multiple alerts as read: ${error.message}`);
        }
    }

    // Resolve multiple alerts
    static async resolveMultiple(alertIds, userId, reason = null) {
        try {
            const query = `
                UPDATE stock_alerts 
                SET is_resolved = true, resolved_by = $1, resolved_at = NOW()
                WHERE id = ANY($2::int[])
                RETURNING id
            `;
            
            const result = await pool.query(query, [userId, alertIds]);
            return result.rows.map(row => row.id);
        } catch (error) {
            throw new Error(`Error resolving multiple alerts: ${error.message}`);
        }
    }

    // Get alert statistics
    static async getStatistics() {
        try {
            const query = `
                SELECT 
                    COUNT(*) as total_alerts,
                    COUNT(CASE WHEN is_read = false THEN 1 END) as unread_alerts,
                    COUNT(CASE WHEN is_resolved = false THEN 1 END) as unresolved_alerts,
                    COUNT(CASE WHEN severity = 'CRITICAL' AND is_resolved = false THEN 1 END) as critical_alerts,
                    COUNT(CASE WHEN severity = 'HIGH' AND is_resolved = false THEN 1 END) as high_alerts,
                    COUNT(CASE WHEN alert_type = 'LOW_STOCK' AND is_resolved = false THEN 1 END) as low_stock_alerts,
                    COUNT(CASE WHEN alert_type = 'OUT_OF_STOCK' AND is_resolved = false THEN 1 END) as out_of_stock_alerts
                FROM stock_alerts
            `;
            
            const result = await pool.query(query);
            return result.rows[0];
        } catch (error) {
            throw new Error(`Error getting alert statistics: ${error.message}`);
        }
    }

    // Check and create low stock alerts (using database function)
    static async checkLowStockAlerts() {
        try {
            const query = `SELECT check_low_stock_alerts() as alert_count`;
            const result = await pool.query(query);
            return result.rows[0].alert_count;
        } catch (error) {
            throw new Error(`Error checking low stock alerts: ${error.message}`);
        }
    }

    // Delete old resolved alerts
    static async cleanupOldAlerts(daysOld = 30) {
        try {
            const query = `
                DELETE FROM stock_alerts 
                WHERE is_resolved = true 
                AND resolved_at < NOW() - INTERVAL '${daysOld} days'
                RETURNING id
            `;
            
            const result = await pool.query(query);
            return result.rows.length;
        } catch (error) {
            throw new Error(`Error cleaning up old alerts: ${error.message}`);
        }
    }

    // Get alerts summary by type
    static async getSummaryByType() {
        try {
            const query = `
                SELECT 
                    alert_type,
                    severity,
                    COUNT(*) as count,
                    COUNT(CASE WHEN is_resolved = false THEN 1 END) as unresolved_count
                FROM stock_alerts
                GROUP BY alert_type, severity
                ORDER BY alert_type, severity
            `;
            
            const result = await pool.query(query);
            return result.rows;
        } catch (error) {
            throw new Error(`Error getting alerts summary by type: ${error.message}`);
        }
    }

    // Convert to JSON
    toJSON() {
        return {
            id: this.id,
            inventory_id: this.inventory_id,
            product_id: this.product_id,
            product_name: this.product_name,
            alert_type: this.alert_type,
            message: this.message,
            severity: this.severity,
            is_read: this.is_read,
            is_resolved: this.is_resolved,
            resolved_by: this.resolved_by,
            resolved_by_username: this.resolved_by_username,
            resolved_at: this.resolved_at,
            created_at: this.created_at
        };
    }
}

module.exports = StockAlert;
