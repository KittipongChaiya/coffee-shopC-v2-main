const Order = require('../models/Order');
const OrderItem = require('../models/OrderItem');
const Cart = require('../models/Cart');
const Product = require('../models/Product');

class OrderController {
    // Get all orders with filters
    static async getAllOrders(req, res) {
        try {
            const {
                status,
                orderType,
                paymentStatus,
                dateFrom,
                dateTo,
                page = 1,
                limit = 20
            } = req.query;

            const filters = {
                status,
                orderType,
                paymentStatus,
                dateFrom,
                dateTo,
                limit: parseInt(limit),
                offset: (parseInt(page) - 1) * parseInt(limit)
            };

            const orders = await Order.findAll(filters);

            res.json({
                success: true,
                data: orders,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total: orders.length
                }
            });
        } catch (error) {
            console.error('Error getting orders:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลออเดอร์',
                error: error.message
            });
        }
    }

    // Get order by ID with full details
    static async getOrderById(req, res) {
        try {
            const { id } = req.params;

            const orderDetails = await Order.getOrderDetails(id);
            
            if (!orderDetails) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบออเดอร์ที่ระบุ'
                });
            }

            res.json({
                success: true,
                data: orderDetails
            });
        } catch (error) {
            console.error('Error getting order:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลออเดอร์',
                error: error.message
            });
        }
    }

    // Get orders by customer ID
    static async getOrdersByCustomer(req, res) {
        try {
            const { customerId } = req.params;
            const { status, page = 1, limit = 10 } = req.query;

            const options = {
                status,
                limit: parseInt(limit),
                offset: (parseInt(page) - 1) * parseInt(limit)
            };

            const orders = await Order.findByCustomerId(customerId, options);

            res.json({
                success: true,
                data: orders,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit)
                }
            });
        } catch (error) {
            console.error('Error getting customer orders:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลออเดอร์ลูกค้า',
                error: error.message
            });
        }
    }

    // Create new order from cart
    static async createOrderFromCart(req, res) {
        try {
            const userId = req.user.id;
            const {
                orderType = 'dine_in',
                tableNumber,
                customerName,
                customerPhone,
                deliveryAddress,
                specialInstructions,
                paymentMethod
            } = req.body;

            // Validate cart
            const cartValidation = await Cart.validateCart(userId);
            if (!cartValidation.valid) {
                return res.status(400).json({
                    success: false,
                    message: 'ตะกร้าสินค้ามีปัญหา',
                    issues: cartValidation.issues
                });
            }

            if (cartValidation.items.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'ตะกร้าสินค้าว่างเปล่า'
                });
            }

            // Convert cart items to order items
            const orderItems = await Cart.convertToOrderItems(userId);
            
            // Calculate totals
            const subtotal = orderItems.reduce((sum, item) => sum + item.totalPrice, 0);
            const taxAmount = subtotal * 0.10; // 10% tax
            const totalAmount = subtotal + taxAmount;

            // Create order
            const orderData = {
                customerId: userId,
                subtotal,
                taxAmount,
                totalAmount,
                status: 'pending',
                orderType,
                paymentStatus: 'pending',
                paymentMethod,
                tableNumber,
                customerName: customerName || `${req.user.firstName} ${req.user.lastName}`,
                customerPhone: customerPhone || req.user.phone,
                deliveryAddress,
                specialInstructions
            };

            const order = await Order.create(orderData);

            // Create order items
            const orderItemsData = orderItems.map(item => ({
                ...item,
                orderId: order.id
            }));

            await OrderItem.createMany(orderItemsData);

            // Clear cart
            await Cart.clearCart(userId);

            // Get complete order details
            const completeOrder = await Order.getOrderDetails(order.id);

            res.status(201).json({
                success: true,
                message: 'สร้างออเดอร์สำเร็จ',
                data: completeOrder
            });
        } catch (error) {
            console.error('Error creating order:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการสร้างออเดอร์',
                error: error.message
            });
        }
    }

    // Create new order directly (without cart)
    static async createOrder(req, res) {
        try {
            const {
                items,
                orderType = 'dine_in',
                tableNumber,
                customerName,
                customerPhone,
                deliveryAddress,
                specialInstructions,
                paymentMethod,
                customerId
            } = req.body;

            if (!items || items.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'กรุณาระบุรายการสินค้า'
                });
            }

            // Validate and calculate items
            let subtotal = 0;
            const orderItemsData = [];

            for (const item of items) {
                const product = await Product.findById(item.productId);
                if (!product) {
                    return res.status(400).json({
                        success: false,
                        message: `ไม่พบสินค้า ID: ${item.productId}`
                    });
                }

                if (!product.isAvailable) {
                    return res.status(400).json({
                        success: false,
                        message: `สินค้า ${product.name} ไม่พร้อมจำหน่าย`
                    });
                }

                const unitPrice = parseFloat(product.price);
                const totalPrice = unitPrice * item.quantity;
                subtotal += totalPrice;

                orderItemsData.push({
                    productId: product.id,
                    productName: product.name,
                    productPrice: unitPrice,
                    quantity: item.quantity,
                    unitPrice,
                    totalPrice,
                    specialInstructions: item.specialInstructions
                });
            }

            // Calculate totals
            const taxAmount = subtotal * 0.10; // 10% tax
            const totalAmount = subtotal + taxAmount;

            // Create order
            const orderData = {
                customerId: customerId || req.user.id,
                subtotal,
                taxAmount,
                totalAmount,
                status: 'pending',
                orderType,
                paymentStatus: 'pending',
                paymentMethod,
                tableNumber,
                customerName,
                customerPhone,
                deliveryAddress,
                specialInstructions
            };

            const order = await Order.create(orderData);

            // Create order items
            const orderItemsWithOrderId = orderItemsData.map(item => ({
                ...item,
                orderId: order.id
            }));

            await OrderItem.createMany(orderItemsWithOrderId);

            // Get complete order details
            const completeOrder = await Order.getOrderDetails(order.id);

            res.status(201).json({
                success: true,
                message: 'สร้างออเดอร์สำเร็จ',
                data: completeOrder
            });
        } catch (error) {
            console.error('Error creating order:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการสร้างออเดอร์',
                error: error.message
            });
        }
    }

    // Update order status
    static async updateOrderStatus(req, res) {
        try {
            const { id } = req.params;
            const { status, notes } = req.body;

            const validStatuses = ['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'];
            if (!validStatuses.includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'สถานะออเดอร์ไม่ถูกต้อง'
                });
            }

            const order = await Order.findById(id);
            if (!order) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบออเดอร์ที่ระบุ'
                });
            }

            await order.updateStatus(status, req.user.id, notes);

            res.json({
                success: true,
                message: 'อัปเดตสถานะออเดอร์สำเร็จ',
                data: order
            });
        } catch (error) {
            console.error('Error updating order status:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการอัปเดตสถานะออเดอร์',
                error: error.message
            });
        }
    }

    // Update order payment status
    static async updatePaymentStatus(req, res) {
        try {
            const { id } = req.params;
            const { paymentStatus, paymentMethod } = req.body;

            const validPaymentStatuses = ['pending', 'paid', 'failed', 'refunded'];
            if (!validPaymentStatuses.includes(paymentStatus)) {
                return res.status(400).json({
                    success: false,
                    message: 'สถานะการชำระเงินไม่ถูกต้อง'
                });
            }

            const order = await Order.findById(id);
            if (!order) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบออเดอร์ที่ระบุ'
                });
            }

            const updateData = { paymentStatus };
            if (paymentMethod) {
                updateData.paymentMethod = paymentMethod;
            }

            await order.update(updateData);

            res.json({
                success: true,
                message: 'อัปเดตสถานะการชำระเงินสำเร็จ',
                data: order
            });
        } catch (error) {
            console.error('Error updating payment status:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการอัปเดตสถานะการชำระเงิน',
                error: error.message
            });
        }
    }

    // Cancel order
    static async cancelOrder(req, res) {
        try {
            const { id } = req.params;
            const { reason } = req.body;

            const order = await Order.findById(id);
            if (!order) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบออเดอร์ที่ระบุ'
                });
            }

            if (order.status === 'completed') {
                return res.status(400).json({
                    success: false,
                    message: 'ไม่สามารถยกเลิกออเดอร์ที่เสร็จสิ้นแล้ว'
                });
            }

            await order.updateStatus('cancelled', req.user.id, reason || 'ยกเลิกโดยผู้ใช้');

            res.json({
                success: true,
                message: 'ยกเลิกออเดอร์สำเร็จ',
                data: order
            });
        } catch (error) {
            console.error('Error cancelling order:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการยกเลิกออเดอร์',
                error: error.message
            });
        }
    }

    // Get order statistics
    static async getOrderStatistics(req, res) {
        try {
            const { dateFrom, dateTo } = req.query;

            const filters = {};
            if (dateFrom) filters.dateFrom = dateFrom;
            if (dateTo) filters.dateTo = dateTo;

            const statistics = await Order.getStatistics(filters);

            res.json({
                success: true,
                data: statistics
            });
        } catch (error) {
            console.error('Error getting order statistics:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสถิติออเดอร์',
                error: error.message
            });
        }
    }

    // Get my orders (for customers)
    static async getMyOrders(req, res) {
        try {
            const userId = req.user.id;
            const { status, page = 1, limit = 10 } = req.query;

            const options = {
                status,
                limit: parseInt(limit),
                offset: (parseInt(page) - 1) * parseInt(limit)
            };

            const orders = await Order.findByCustomerId(userId, options);

            res.json({
                success: true,
                data: orders,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit)
                }
            });
        } catch (error) {
            console.error('Error getting my orders:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลออเดอร์ของคุณ',
                error: error.message
            });
        }
    }
}

module.exports = OrderController;
