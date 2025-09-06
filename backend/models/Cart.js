const db = require('../config/database');

class Cart {
    constructor(data) {
        this.id = data.id;
        this.userId = data.user_id;
        this.productId = data.product_id;
        this.quantity = data.quantity;
        this.specialInstructions = data.special_instructions;
        this.createdAt = data.created_at;
        this.updatedAt = data.updated_at;
    }

    // Add item to cart
    static async addItem(userId, productId, quantity, specialInstructions = null) {
        try {
            // Check if item already exists in cart
            const existingQuery = `
                SELECT * FROM cart_items 
                WHERE user_id = $1 AND product_id = $2
            `;
            const existingResult = await db.query(existingQuery, [userId, productId]);

            if (existingResult.rows.length > 0) {
                // Update existing item
                const updateQuery = `
                    UPDATE cart_items 
                    SET quantity = quantity + $3, 
                        special_instructions = COALESCE($4, special_instructions),
                        updated_at = CURRENT_TIMESTAMP
                    WHERE user_id = $1 AND product_id = $2
                    RETURNING *
                `;
                const result = await db.query(updateQuery, [userId, productId, quantity, specialInstructions]);
                return new Cart(result.rows[0]);
            } else {
                // Create new item
                const insertQuery = `
                    INSERT INTO cart_items (user_id, product_id, quantity, special_instructions)
                    VALUES ($1, $2, $3, $4)
                    RETURNING *
                `;
                const result = await db.query(insertQuery, [userId, productId, quantity, specialInstructions]);
                return new Cart(result.rows[0]);
            }
        } catch (error) {
            throw new Error(`Error adding item to cart: ${error.message}`);
        }
    }

    // Update cart item quantity
    static async updateQuantity(userId, productId, quantity) {
        try {
            if (quantity <= 0) {
                return await Cart.removeItem(userId, productId);
            }

            const query = `
                UPDATE cart_items 
                SET quantity = $3, updated_at = CURRENT_TIMESTAMP
                WHERE user_id = $1 AND product_id = $2
                RETURNING *
            `;
            const result = await db.query(query, [userId, productId, quantity]);
            
            if (result.rows.length === 0) {
                throw new Error('Cart item not found');
            }
            
            return new Cart(result.rows[0]);
        } catch (error) {
            throw new Error(`Error updating cart item: ${error.message}`);
        }
    }

    // Remove item from cart
    static async removeItem(userId, productId) {
        try {
            const query = `
                DELETE FROM cart_items 
                WHERE user_id = $1 AND product_id = $2
            `;
            const result = await db.query(query, [userId, productId]);
            return result.rowCount > 0;
        } catch (error) {
            throw new Error(`Error removing item from cart: ${error.message}`);
        }
    }

    // Get user's cart items
    static async getCartItems(userId) {
        try {
            const query = `
                SELECT * FROM cart_items 
                WHERE user_id = $1 
                ORDER BY created_at ASC
            `;
            const result = await db.query(query, [userId]);
            return result.rows.map(row => new Cart(row));
        } catch (error) {
            throw new Error(`Error getting cart items: ${error.message}`);
        }
    }

    // Get user's cart with product details
    static async getCartWithDetails(userId) {
        try {
            const query = `
                SELECT * FROM cart_details 
                WHERE user_id = $1 
                ORDER BY created_at ASC
            `;
            const result = await db.query(query, [userId]);
            return result.rows;
        } catch (error) {
            throw new Error(`Error getting cart with details: ${error.message}`);
        }
    }

    // Get cart summary
    static async getCartSummary(userId) {
        try {
            const query = `
                SELECT get_cart_summary($1) as cart_summary
            `;
            const result = await db.query(query, [userId]);
            
            if (result.rows.length === 0 || !result.rows[0].cart_summary) {
                return {
                    user_id: userId,
                    item_count: 0,
                    total_amount: 0,
                    items: []
                };
            }
            
            return result.rows[0].cart_summary;
        } catch (error) {
            throw new Error(`Error getting cart summary: ${error.message}`);
        }
    }

    // Clear user's cart
    static async clearCart(userId) {
        try {
            await db.query('BEGIN');

            // Delete cart item variants first
            await db.query(`
                DELETE FROM cart_item_variants 
                WHERE cart_item_id IN (
                    SELECT id FROM cart_items WHERE user_id = $1
                )
            `, [userId]);

            // Delete cart items
            const query = 'DELETE FROM cart_items WHERE user_id = $1';
            const result = await db.query(query, [userId]);

            await db.query('COMMIT');
            return result.rowCount;
        } catch (error) {
            await db.query('ROLLBACK');
            throw new Error(`Error clearing cart: ${error.message}`);
        }
    }

    // Add variant to cart item
    static async addVariant(cartItemId, variantId) {
        try {
            const query = `
                INSERT INTO cart_item_variants (cart_item_id, variant_id)
                VALUES ($1, $2)
                ON CONFLICT (cart_item_id, variant_id) DO NOTHING
                RETURNING *
            `;
            const result = await db.query(query, [cartItemId, variantId]);
            return result.rows[0] || null;
        } catch (error) {
            throw new Error(`Error adding variant to cart item: ${error.message}`);
        }
    }

    // Remove variant from cart item
    static async removeVariant(cartItemId, variantId) {
        try {
            const query = `
                DELETE FROM cart_item_variants 
                WHERE cart_item_id = $1 AND variant_id = $2
            `;
            const result = await db.query(query, [cartItemId, variantId]);
            return result.rowCount > 0;
        } catch (error) {
            throw new Error(`Error removing variant from cart item: ${error.message}`);
        }
    }

    // Convert cart to order items format
    static async convertToOrderItems(userId) {
        try {
            const cartItems = await Cart.getCartWithDetails(userId);
            
            const orderItems = cartItems.map(item => {
                const basePrice = parseFloat(item.current_price);
                const variantPrice = item.selected_variants.reduce((sum, variant) => {
                    return sum + parseFloat(variant.price_modifier || 0);
                }, 0);
                
                const unitPrice = basePrice + variantPrice;
                const totalPrice = unitPrice * item.quantity;

                return {
                    productId: item.product_id,
                    productName: item.product_name,
                    productPrice: basePrice,
                    quantity: item.quantity,
                    unitPrice: unitPrice,
                    totalPrice: totalPrice,
                    specialInstructions: item.special_instructions,
                    variants: item.selected_variants
                };
            });

            return orderItems;
        } catch (error) {
            throw new Error(`Error converting cart to order items: ${error.message}`);
        }
    }

    // Validate cart items (check availability, prices, etc.)
    static async validateCart(userId) {
        try {
            const cartItems = await Cart.getCartWithDetails(userId);
            const issues = [];

            for (const item of cartItems) {
                // Check if product is still available
                if (!item.is_available) {
                    issues.push({
                        type: 'unavailable',
                        productId: item.product_id,
                        productName: item.product_name,
                        message: `${item.product_name} is no longer available`
                    });
                }

                // Check if price has changed significantly (more than 10%)
                const currentPrice = parseFloat(item.current_price);
                const expectedPrice = parseFloat(item.estimated_total) / item.quantity;
                const priceDifference = Math.abs(currentPrice - expectedPrice) / expectedPrice;
                
                if (priceDifference > 0.1) {
                    issues.push({
                        type: 'price_change',
                        productId: item.product_id,
                        productName: item.product_name,
                        oldPrice: expectedPrice,
                        newPrice: currentPrice,
                        message: `Price for ${item.product_name} has changed`
                    });
                }
            }

            return {
                valid: issues.length === 0,
                issues: issues,
                items: cartItems
            };
        } catch (error) {
            throw new Error(`Error validating cart: ${error.message}`);
        }
    }

    // Convert to JSON
    toJSON() {
        return {
            id: this.id,
            userId: this.userId,
            productId: this.productId,
            quantity: this.quantity,
            specialInstructions: this.specialInstructions,
            createdAt: this.createdAt,
            updatedAt: this.updatedAt
        };
    }
}

module.exports = Cart;
