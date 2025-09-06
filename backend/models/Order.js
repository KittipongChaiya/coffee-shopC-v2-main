const db = require('../config/database');

class Order {
    constructor(data) {
        this.id = data.id;
        this.orderNumber = data.order_number;
        this.customerId = data.customer_id;
        this.totalAmount = data.total_amount;
        this.subtotal = data.subtotal;
        this.taxAmount = data.tax_amount;
        this.discountAmount = data.discount_amount;
        this.status = data.status;
        this.orderType = data.order_type;
        this.paymentStatus = data.payment_status;
        this.paymentMethod = data.payment_method;
        this.tableNumber = data.table_number;
        this.customerName = data.customer_name;
        this.customerPhone = data.customer_phone;
        this.deliveryAddress = data.delivery_address;
        this.specialInstructions = data.special_instructions;
        this.estimatedReadyTime = data.estimated_ready_time;
        this.completedAt = data.completed_at;
        this.createdAt = data.created_at;
        this.updatedAt = data.updated_at;
    }

    // Create new order
    static async create(orderData) {
        try {
            const query = `
                INSERT INTO orders (
                    customer_id, subtotal, tax_amount, discount_amount,
                    status, order_type, payment_status, payment_method,
                    table_number, customer_name, customer_phone,
                    delivery_address, special_instructions, estimated_ready_time
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
                RETURNING *
            `;

            const values = [
                orderData.customerId,
                orderData.subtotal || 0,
                orderData.taxAmount || 0,
                orderData.discountAmount || 0,
                orderData.status || 'pending',
                orderData.orderType || 'dine_in',
                orderData.paymentStatus || 'pending',
                orderData.paymentMethod,
                orderData.tableNumber,
                orderData.customerName,
                orderData.customerPhone,
                orderData.deliveryAddress,
                orderData.specialInstructions,
                orderData.estimatedReadyTime
            ];

            const result = await db.query(query, values);
            return new Order(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating order: ${error.message}`);
        }
    }

    // Get order by ID
    static async findById(id) {
        try {
            const query = 'SELECT * FROM orders WHERE id = $1';
            const result = await db.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            return new Order(result.rows[0]);
        } catch (error) {
            throw new Error(`Error finding order: ${error.message}`);
        }
    }

    // Get order by order number
    static async findByOrderNumber(orderNumber) {
        try {
            const query = 'SELECT * FROM orders WHERE order_number = $1';
            const result = await db.query(query, [orderNumber]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            return new Order(result.rows[0]);
        } catch (error) {
            throw new Error(`Error finding order by number: ${error.message}`);
        }
    }

    // Get orders by customer ID
    static async findByCustomerId(customerId, options = {}) {
        try {
            let query = 'SELECT * FROM orders WHERE customer_id = $1';
            const values = [customerId];
            
            // Add status filter if provided
            if (options.status) {
                query += ' AND status = $2';
                values.push(options.status);
            }
            
            // Add ordering
            query += ' ORDER BY created_at DESC';
            
            // Add pagination
            if (options.limit) {
                query += ` LIMIT $${values.length + 1}`;
                values.push(options.limit);
            }
            
            if (options.offset) {
                query += ` OFFSET $${values.length + 1}`;
                values.push(options.offset);
            }

            const result = await db.query(query, values);
            return result.rows.map(row => new Order(row));
        } catch (error) {
            throw new Error(`Error finding orders by customer: ${error.message}`);
        }
    }

    // Get all orders with filters
    static async findAll(filters = {}) {
        try {
            let query = 'SELECT * FROM orders WHERE 1=1';
            const values = [];
            let paramCount = 0;

            // Apply filters
            if (filters.status) {
                paramCount++;
                query += ` AND status = $${paramCount}`;
                values.push(filters.status);
            }

            if (filters.orderType) {
                paramCount++;
                query += ` AND order_type = $${paramCount}`;
                values.push(filters.orderType);
            }

            if (filters.paymentStatus) {
                paramCount++;
                query += ` AND payment_status = $${paramCount}`;
                values.push(filters.paymentStatus);
            }

            if (filters.dateFrom) {
                paramCount++;
                query += ` AND created_at >= $${paramCount}`;
                values.push(filters.dateFrom);
            }

            if (filters.dateTo) {
                paramCount++;
                query += ` AND created_at <= $${paramCount}`;
                values.push(filters.dateTo);
            }

            // Add ordering
            query += ' ORDER BY created_at DESC';

            // Add pagination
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

            const result = await db.query(query, values);
            return result.rows.map(row => new Order(row));
        } catch (error) {
            throw new Error(`Error finding orders: ${error.message}`);
        }
    }

    // Update order
    async update(updateData) {
        try {
            const fields = [];
            const values = [];
            let paramCount = 0;

            // Build dynamic update query
            Object.keys(updateData).forEach(key => {
                if (updateData[key] !== undefined) {
                    paramCount++;
                    fields.push(`${this.camelToSnake(key)} = $${paramCount}`);
                    values.push(updateData[key]);
                }
            });

            if (fields.length === 0) {
                throw new Error('No fields to update');
            }

            paramCount++;
            values.push(this.id);

            const query = `
                UPDATE orders 
                SET ${fields.join(', ')}, updated_at = CURRENT_TIMESTAMP
                WHERE id = $${paramCount}
                RETURNING *
            `;

            const result = await db.query(query, values);
            
            if (result.rows.length === 0) {
                throw new Error('Order not found');
            }

            // Update current instance
            Object.assign(this, new Order(result.rows[0]));
            return this;
        } catch (error) {
            throw new Error(`Error updating order: ${error.message}`);
        }
    }

    // Update order status
    async updateStatus(newStatus, changedBy = null, notes = null) {
        try {
            await db.query('BEGIN');

            // Update order status
            await this.update({ status: newStatus });

            // Log status change
            if (changedBy || notes) {
                const logQuery = `
                    INSERT INTO order_status_history (order_id, status, changed_by, notes)
                    VALUES ($1, $2, $3, $4)
                `;
                await db.query(logQuery, [this.id, newStatus, changedBy, notes]);
            }

            await db.query('COMMIT');
            return this;
        } catch (error) {
            await db.query('ROLLBACK');
            throw new Error(`Error updating order status: ${error.message}`);
        }
    }

    // Delete order (soft delete by updating status)
    async delete() {
        try {
            return await this.updateStatus('cancelled');
        } catch (error) {
            throw new Error(`Error deleting order: ${error.message}`);
        }
    }

    // Get order details with items and customer info
    static async getOrderDetails(orderId) {
        try {
            const query = `
                SELECT get_order_summary($1) as order_summary
            `;
            const result = await db.query(query, [orderId]);
            
            if (result.rows.length === 0 || !result.rows[0].order_summary) {
                return null;
            }
            
            return result.rows[0].order_summary;
        } catch (error) {
            throw new Error(`Error getting order details: ${error.message}`);
        }
    }

    // Get order statistics
    static async getStatistics(filters = {}) {
        try {
            let query = `
                SELECT 
                    COUNT(*) as total_orders,
                    COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_orders,
                    COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_orders,
                    COUNT(CASE WHEN status = 'preparing' THEN 1 END) as preparing_orders,
                    COUNT(CASE WHEN status = 'ready' THEN 1 END) as ready_orders,
                    COUNT(CASE WHEN status = 'cancelled' THEN 1 END) as cancelled_orders,
                    COALESCE(SUM(CASE WHEN payment_status = 'paid' THEN total_amount END), 0) as total_revenue,
                    COALESCE(AVG(CASE WHEN payment_status = 'paid' THEN total_amount END), 0) as average_order_value
                FROM orders
                WHERE 1=1
            `;

            const values = [];
            let paramCount = 0;

            // Apply date filters
            if (filters.dateFrom) {
                paramCount++;
                query += ` AND created_at >= $${paramCount}`;
                values.push(filters.dateFrom);
            }

            if (filters.dateTo) {
                paramCount++;
                query += ` AND created_at <= $${paramCount}`;
                values.push(filters.dateTo);
            }

            const result = await db.query(query, values);
            return result.rows[0];
        } catch (error) {
            throw new Error(`Error getting order statistics: ${error.message}`);
        }
    }

    // Helper method to convert camelCase to snake_case
    camelToSnake(str) {
        return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
    }

    // Convert to JSON
    toJSON() {
        return {
            id: this.id,
            orderNumber: this.orderNumber,
            customerId: this.customerId,
            totalAmount: parseFloat(this.totalAmount),
            subtotal: parseFloat(this.subtotal),
            taxAmount: parseFloat(this.taxAmount),
            discountAmount: parseFloat(this.discountAmount),
            status: this.status,
            orderType: this.orderType,
            paymentStatus: this.paymentStatus,
            paymentMethod: this.paymentMethod,
            tableNumber: this.tableNumber,
            customerName: this.customerName,
            customerPhone: this.customerPhone,
            deliveryAddress: this.deliveryAddress,
            specialInstructions: this.specialInstructions,
            estimatedReadyTime: this.estimatedReadyTime,
            completedAt: this.completedAt,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt
        };
    }
}

module.exports = Order;
