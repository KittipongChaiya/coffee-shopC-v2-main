const Cart = require('../models/Cart');
const Product = require('../models/Product');

class CartController {
    // Get user's cart
    static async getCart(req, res) {
        try {
            const userId = req.user.id;
            const cartSummary = await Cart.getCartSummary(userId);

            res.json({
                success: true,
                data: cartSummary
            });
        } catch (error) {
            console.error('Error getting cart:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลตะกร้าสินค้า',
                error: error.message
            });
        }
    }

    // Add item to cart
    static async addToCart(req, res) {
        try {
            const userId = req.user.id;
            const { productId, quantity = 1, specialInstructions, variants = [] } = req.body;

            // Validate input
            if (!productId) {
                return res.status(400).json({
                    success: false,
                    message: 'กรุณาระบุ ID สินค้า'
                });
            }

            if (quantity <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'จำนวนสินค้าต้องมากกว่า 0'
                });
            }

            // Check if product exists and is available
            const product = await Product.findById(productId);
            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบสินค้าที่ระบุ'
                });
            }

            if (!product.isAvailable) {
                return res.status(400).json({
                    success: false,
                    message: 'สินค้านี้ไม่พร้อมจำหน่าย'
                });
            }

            // Add item to cart
            const cartItem = await Cart.addItem(userId, productId, quantity, specialInstructions);

            // Add variants if provided
            if (variants && variants.length > 0) {
                for (const variantId of variants) {
                    await Cart.addVariant(cartItem.id, variantId);
                }
            }

            // Get updated cart summary
            const cartSummary = await Cart.getCartSummary(userId);

            res.json({
                success: true,
                message: 'เพิ่มสินค้าลงตะกร้าสำเร็จ',
                data: cartSummary
            });
        } catch (error) {
            console.error('Error adding to cart:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการเพิ่มสินค้าลงตะกร้า',
                error: error.message
            });
        }
    }

    // Update cart item quantity
    static async updateCartItem(req, res) {
        try {
            const userId = req.user.id;
            const { productId } = req.params;
            const { quantity, specialInstructions } = req.body;

            if (quantity !== undefined && quantity < 0) {
                return res.status(400).json({
                    success: false,
                    message: 'จำนวนสินค้าไม่ถูกต้อง'
                });
            }

            // Update quantity if provided
            if (quantity !== undefined) {
                if (quantity === 0) {
                    await Cart.removeItem(userId, productId);
                } else {
                    await Cart.updateQuantity(userId, productId, quantity);
                }
            }

            // Update special instructions if provided
            if (specialInstructions !== undefined) {
                const cartItems = await Cart.getCartItems(userId);
                const cartItem = cartItems.find(item => item.productId == productId);
                
                if (cartItem) {
                    // Update special instructions through a direct query since we don't have an update method for this
                    const db = require('../config/database');
                    await db.query(
                        'UPDATE cart_items SET special_instructions = $1, updated_at = CURRENT_TIMESTAMP WHERE user_id = $2 AND product_id = $3',
                        [specialInstructions, userId, productId]
                    );
                }
            }

            // Get updated cart summary
            const cartSummary = await Cart.getCartSummary(userId);

            res.json({
                success: true,
                message: 'อัปเดตตะกร้าสินค้าสำเร็จ',
                data: cartSummary
            });
        } catch (error) {
            console.error('Error updating cart item:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการอัปเดตตะกร้าสินค้า',
                error: error.message
            });
        }
    }

    // Remove item from cart
    static async removeFromCart(req, res) {
        try {
            const userId = req.user.id;
            const { productId } = req.params;

            const removed = await Cart.removeItem(userId, productId);
            
            if (!removed) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบสินค้าในตะกร้า'
                });
            }

            // Get updated cart summary
            const cartSummary = await Cart.getCartSummary(userId);

            res.json({
                success: true,
                message: 'ลบสินค้าออกจากตะกร้าสำเร็จ',
                data: cartSummary
            });
        } catch (error) {
            console.error('Error removing from cart:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการลบสินค้าออกจากตะกร้า',
                error: error.message
            });
        }
    }

    // Clear entire cart
    static async clearCart(req, res) {
        try {
            const userId = req.user.id;
            const clearedCount = await Cart.clearCart(userId);

            res.json({
                success: true,
                message: `ล้างตะกร้าสินค้าสำเร็จ (${clearedCount} รายการ)`,
                data: {
                    user_id: userId,
                    item_count: 0,
                    total_amount: 0,
                    items: []
                }
            });
        } catch (error) {
            console.error('Error clearing cart:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการล้างตะกร้าสินค้า',
                error: error.message
            });
        }
    }

    // Validate cart before checkout
    static async validateCart(req, res) {
        try {
            const userId = req.user.id;
            const validation = await Cart.validateCart(userId);

            res.json({
                success: true,
                data: validation
            });
        } catch (error) {
            console.error('Error validating cart:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการตรวจสอบตะกร้าสินค้า',
                error: error.message
            });
        }
    }

    // Add variant to cart item
    static async addVariantToCartItem(req, res) {
        try {
            const userId = req.user.id;
            const { productId, variantId } = req.params;

            // Find cart item
            const cartItems = await Cart.getCartItems(userId);
            const cartItem = cartItems.find(item => item.productId == productId);

            if (!cartItem) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบสินค้าในตะกร้า'
                });
            }

            // Add variant
            await Cart.addVariant(cartItem.id, variantId);

            // Get updated cart summary
            const cartSummary = await Cart.getCartSummary(userId);

            res.json({
                success: true,
                message: 'เพิ่มตัวเลือกสินค้าสำเร็จ',
                data: cartSummary
            });
        } catch (error) {
            console.error('Error adding variant to cart item:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการเพิ่มตัวเลือกสินค้า',
                error: error.message
            });
        }
    }

    // Remove variant from cart item
    static async removeVariantFromCartItem(req, res) {
        try {
            const userId = req.user.id;
            const { productId, variantId } = req.params;

            // Find cart item
            const cartItems = await Cart.getCartItems(userId);
            const cartItem = cartItems.find(item => item.productId == productId);

            if (!cartItem) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบสินค้าในตะกร้า'
                });
            }

            // Remove variant
            const removed = await Cart.removeVariant(cartItem.id, variantId);

            if (!removed) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบตัวเลือกสินค้าในตะกร้า'
                });
            }

            // Get updated cart summary
            const cartSummary = await Cart.getCartSummary(userId);

            res.json({
                success: true,
                message: 'ลบตัวเลือกสินค้าสำเร็จ',
                data: cartSummary
            });
        } catch (error) {
            console.error('Error removing variant from cart item:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการลบตัวเลือกสินค้า',
                error: error.message
            });
        }
    }

    // Get cart items count (for header badge)
    static async getCartCount(req, res) {
        try {
            const userId = req.user.id;
            const cartItems = await Cart.getCartItems(userId);
            const totalItems = cartItems.reduce((sum, item) => sum + item.quantity, 0);

            res.json({
                success: true,
                data: {
                    count: totalItems
                }
            });
        } catch (error) {
            console.error('Error getting cart count:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงจำนวนสินค้าในตะกร้า',
                error: error.message
            });
        }
    }
}

module.exports = CartController;
