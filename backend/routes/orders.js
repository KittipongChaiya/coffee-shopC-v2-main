const express = require('express');
const router = express.Router();
const OrderController = require('../controllers/orderController');
const auth = require('../middleware/auth');
const { body, param, query } = require('express-validator');
const validate = require('../middleware/validation');

// Validation rules
const createOrderValidation = [
    body('items')
        .optional()
        .isArray({ min: 1 })
        .withMessage('รายการสินค้าต้องเป็น array และมีอย่างน้อย 1 รายการ'),
    body('items.*.productId')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Product ID ต้องเป็นตัวเลขที่มากกว่า 0'),
    body('items.*.quantity')
        .optional()
        .isInt({ min: 1 })
        .withMessage('จำนวนสินค้าต้องเป็นตัวเลขที่มากกว่า 0'),
    body('orderType')
        .optional()
        .isIn(['dine_in', 'takeaway', 'delivery'])
        .withMessage('ประเภทออเดอร์ไม่ถูกต้อง'),
    body('tableNumber')
        .optional()
        .isString()
        .isLength({ max: 10 })
        .withMessage('หมายเลขโต๊ะต้องเป็นข้อความไม่เกิน 10 ตัวอักษร'),
    body('customerName')
        .optional()
        .isString()
        .isLength({ max: 100 })
        .withMessage('ชื่อลูกค้าต้องเป็นข้อความไม่เกิน 100 ตัวอักษร'),
    body('customerPhone')
        .optional()
        .isString()
        .isLength({ max: 20 })
        .withMessage('เบอร์โทรศัพท์ต้องเป็นข้อความไม่เกิน 20 ตัวอักษร'),
    body('paymentMethod')
        .optional()
        .isIn(['cash', 'card', 'digital_wallet', 'points'])
        .withMessage('วิธีการชำระเงินไม่ถูกต้อง')
];

const updateStatusValidation = [
    param('id').isInt({ min: 1 }).withMessage('Order ID ต้องเป็นตัวเลขที่มากกว่า 0'),
    body('status')
        .isIn(['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled'])
        .withMessage('สถานะออเดอร์ไม่ถูกต้อง'),
    body('notes')
        .optional()
        .isString()
        .isLength({ max: 500 })
        .withMessage('หมายเหตุต้องเป็นข้อความไม่เกิน 500 ตัวอักษร')
];

const updatePaymentValidation = [
    param('id').isInt({ min: 1 }).withMessage('Order ID ต้องเป็นตัวเลขที่มากกว่า 0'),
    body('paymentStatus')
        .isIn(['pending', 'paid', 'failed', 'refunded'])
        .withMessage('สถานะการชำระเงินไม่ถูกต้อง'),
    body('paymentMethod')
        .optional()
        .isIn(['cash', 'card', 'digital_wallet', 'points'])
        .withMessage('วิธีการชำระเงินไม่ถูกต้อง')
];

// Public routes (no authentication required)

// Customer routes (authentication required)
router.use(auth); // Apply authentication to all routes below

// Get my orders (for customers)
router.get('/my-orders', OrderController.getMyOrders);

// Create order from cart
router.post('/from-cart', 
    createOrderValidation,
    validate,
    OrderController.createOrderFromCart
);

// Create order directly
router.post('/', 
    createOrderValidation,
    validate,
    OrderController.createOrder
);

// Get order by ID (customers can only see their own orders, staff can see all)
router.get('/:id', 
    param('id').isInt({ min: 1 }).withMessage('Order ID ต้องเป็นตัวเลขที่มากกว่า 0'),
    validate,
    OrderController.getOrderById
);

// Cancel order (customers can cancel their own orders)
router.patch('/:id/cancel',
    param('id').isInt({ min: 1 }).withMessage('Order ID ต้องเป็นตัวเลขที่มากกว่า 0'),
    body('reason')
        .optional()
        .isString()
        .isLength({ max: 500 })
        .withMessage('เหตุผลการยกเลิกต้องเป็นข้อความไม่เกิน 500 ตัวอักษร'),
    validate,
    OrderController.cancelOrder
);

// Staff/Admin routes (require staff or admin role)
const requireStaffRole = (req, res, next) => {
    if (req.user.role !== 'staff' && req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'ไม่มีสิทธิ์เข้าถึงข้อมูลนี้'
        });
    }
    next();
};

// Get all orders (staff/admin only)
router.get('/', 
    requireStaffRole,
    query('page').optional().isInt({ min: 1 }).withMessage('หน้าต้องเป็นตัวเลขที่มากกว่า 0'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('จำนวนรายการต่อหน้าต้องอยู่ระหว่าง 1-100'),
    query('status').optional().isIn(['pending', 'confirmed', 'preparing', 'ready', 'completed', 'cancelled']).withMessage('สถานะออเดอร์ไม่ถูกต้อง'),
    query('orderType').optional().isIn(['dine_in', 'takeaway', 'delivery']).withMessage('ประเภทออเดอร์ไม่ถูกต้อง'),
    query('paymentStatus').optional().isIn(['pending', 'paid', 'failed', 'refunded']).withMessage('สถานะการชำระเงินไม่ถูกต้อง'),
    validate,
    OrderController.getAllOrders
);

// Get orders by customer ID (staff/admin only)
router.get('/customer/:customerId',
    requireStaffRole,
    param('customerId').isInt({ min: 1 }).withMessage('Customer ID ต้องเป็นตัวเลขที่มากกว่า 0'),
    query('page').optional().isInt({ min: 1 }).withMessage('หน้าต้องเป็นตัวเลขที่มากกว่า 0'),
    query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('จำนวนรายการต่อหน้าต้องอยู่ระหว่าง 1-100'),
    validate,
    OrderController.getOrdersByCustomer
);

// Update order status (staff/admin only)
router.patch('/:id/status',
    requireStaffRole,
    updateStatusValidation,
    validate,
    OrderController.updateOrderStatus
);

// Update payment status (staff/admin only)
router.patch('/:id/payment',
    requireStaffRole,
    updatePaymentValidation,
    validate,
    OrderController.updatePaymentStatus
);

// Get order statistics (staff/admin only)
router.get('/statistics/summary',
    requireStaffRole,
    query('dateFrom').optional().isISO8601().withMessage('วันที่เริ่มต้นต้องเป็นรูปแบบ ISO8601'),
    query('dateTo').optional().isISO8601().withMessage('วันที่สิ้นสุดต้องเป็นรูปแบบ ISO8601'),
    validate,
    OrderController.getOrderStatistics
);

module.exports = router;
