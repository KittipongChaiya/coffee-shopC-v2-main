const db = require('../config/database');

class OrderItem {
    constructor(data) {
        this.id = data.id;
        this.orderId = data.order_id;
        this.productId = data.product_id;
        this.productName = data.product_name;
        this.productPrice = data.product_price;
        this.quantity = data.quantity;
        this.unitPrice = data.unit_price;
        this.totalPrice = data.total_price;
        this.specialInstructions = data.special_instructions;
        this.createdAt = data.created_at;
    }

    // Create new order item
    static async create(itemData) {
        try {
            const query = `
                INSERT INTO order_items (
                    order_id, product_id, product_name, product_price,
                    quantity, unit_price, total_price, special_instructions
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                RETURNING *
            `;

            const values = [
                itemData.orderId,
                itemData.productId,
                itemData.productName,
                itemData.productPrice,
                itemData.quantity,
                itemData.unitPrice,
                itemData.totalPrice,
                itemData.specialInstructions
            ];

            const result = await db.query(query, values);
            return new OrderItem(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating order item: ${error.message}`);
        }
    }

    // Create multiple order items
    static async createMany(itemsData) {
        try {
            await db.query('BEGIN');

            const items = [];
            for (const itemData of itemsData) {
                const item = await OrderItem.create(itemData);
                items.push(item);
            }

            await db.query('COMMIT');
            return items;
        } catch (error) {
            await db.query('ROLLBACK');
            throw new Error(`Error creating order items: ${error.message}`);
        }
    }

    // Get order item by ID
    static async findById(id) {
        try {
            const query = 'SELECT * FROM order_items WHERE id = $1';
            const result = await db.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            return new OrderItem(result.rows[0]);
        } catch (error) {
            throw new Error(`Error finding order item: ${error.message}`);
        }
    }

    // Get all items for an order
    static async findByOrderId(orderId) {
        try {
            const query = `
                SELECT * FROM order_items 
                WHERE order_id = $1 
                ORDER BY created_at ASC
            `;
            const result = await db.query(query, [orderId]);
            return result.rows.map(row => new OrderItem(row));
        } catch (error) {
            throw new Error(`Error finding order items: ${error.message}`);
        }
    }

    // Get order items with product details
    static async findByOrderIdWithDetails(orderId) {
        try {
            const query = `
                SELECT * FROM order_item_details 
                WHERE order_id = $1 
                ORDER BY created_at ASC
            `;
            const result = await db.query(query, [orderId]);
            return result.rows;
        } catch (error) {
            throw new Error(`Error finding order items with details: ${error.message}`);
        }
    }

    // Update order item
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
                UPDATE order_items 
                SET ${fields.join(', ')}
                WHERE id = $${paramCount}
                RETURNING *
            `;

            const result = await db.query(query, values);
            
            if (result.rows.length === 0) {
                throw new Error('Order item not found');
            }

            // Update current instance
            Object.assign(this, new OrderItem(result.rows[0]));
            return this;
        } catch (error) {
            throw new Error(`Error updating order item: ${error.message}`);
        }
    }

    // Delete order item
    async delete() {
        try {
            const query = 'DELETE FROM order_items WHERE id = $1';
            const result = await db.query(query, [this.id]);
            
            if (result.rowCount === 0) {
                throw new Error('Order item not found');
            }
            
            return true;
        } catch (error) {
            throw new Error(`Error deleting order item: ${error.message}`);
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
            orderId: this.orderId,
            productId: this.productId,
            productName: this.productName,
            productPrice: parseFloat(this.productPrice),
            quantity: this.quantity,
            unitPrice: parseFloat(this.unitPrice),
            totalPrice: parseFloat(this.totalPrice),
            specialInstructions: this.specialInstructions,
            createdAt: this.createdAt
        };
    }
}

module.exports = OrderItem;
