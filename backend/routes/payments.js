const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const PaymentController = require('../controllers/paymentController');
const auth = require('../middleware/auth');

// Validation middleware
const validateCreateTransaction = [
    body('order_id').isInt().withMessage('Order ID ต้องเป็นตัวเลข'),
    body('transaction_id').trim().isLength({ min: 1 }).withMessage('Transaction ID ต้องไม่ว่าง'),
    body('payment_method').isIn(['credit_card', 'debit_card', 'bank_transfer', 'e_wallet', 'cash', 'points']).withMessage('วิธีการชำระเงินไม่ถูกต้อง'),
    body('payment_provider').optional().trim().isLength({ min: 1 }).withMessage('Payment provider ต้องไม่ว่าง'),
    body('amount').isFloat({ min: 0 }).withMessage('จำนวนเงินต้องเป็นตัวเลขที่มากกว่า 0'),
    body('currency').optional().isLength({ min: 3, max: 3 }).withMessage('สกุลเงินต้องมี 3 ตัวอักษร'),
    body('fee_amount').optional().isFloat({ min: 0 }).withMessage('ค่าธรรมเนียมต้องเป็นตัวเลขที่มากกว่าหรือเท่ากับ 0'),
    body('gateway_response').optional().isObject().withMessage('Gateway response ต้องเป็น object')
];

const validateUpdateStatus = [
    body('status').isIn(['pending', 'processing', 'completed', 'failed', 'cancelled', 'refunded']).withMessage('สถานะไม่ถูกต้อง'),
    body('gateway_response').optional().isObject().withMessage('Gateway response ต้องเป็น object'),
    body('failure_reason').optional().trim().isLength({ max: 500 }).withMessage('เหตุผลความล้มเหลวต้องไม่เกิน 500 ตัวอักษร')
];

const validateProcessRefund = [
    body('refund_amount').isFloat({ min: 0 }).withMessage('จำนวนเงินคืนต้องเป็นตัวเลขที่มากกว่า 0'),
    body('reason').optional().trim().isLength({ max: 500 }).withMessage('เหตุผลการคืนเงินต้องไม่เกิน 500 ตัวอักษร')
];

const validateCreatePaymentLink = [
    body('order_id').isInt().withMessage('Order ID ต้องเป็นตัวเลข'),
    body('amount').isFloat({ min: 0 }).withMessage('จำนวนเงินต้องเป็นตัวเลขที่มากกว่า 0'),
    body('payment_method').isIn(['credit_card', 'debit_card', 'bank_transfer', 'e_wallet']).withMessage('วิธีการชำระเงินไม่ถูกต้อง'),
    body('return_url').optional().isURL().withMessage('Return URL ไม่ถูกต้อง'),
    body('cancel_url').optional().isURL().withMessage('Cancel URL ไม่ถูกต้อง')
];

const validatePaymentReport = [
    query('start_date').isISO8601().withMessage('วันที่เริ่มต้นไม่ถูกต้อง'),
    query('end_date').isISO8601().withMessage('วันที่สิ้นสุดไม่ถูกต้อง'),
    query('payment_method').optional().isIn(['credit_card', 'debit_card', 'bank_transfer', 'e_wallet', 'cash', 'points']).withMessage('วิธีการชำระเงินไม่ถูกต้อง'),
    query('status').optional().isIn(['pending', 'processing', 'completed', 'failed', 'cancelled', 'refunded']).withMessage('สถานะไม่ถูกต้อง')
];

// Routes สำหรับการชำระเงิน
router.post('/create-link', auth, validateCreatePaymentLink, PaymentController.createPaymentLink);
router.get('/status/:transactionId', param('transactionId').trim().isLength({ min: 1 }).withMessage('Transaction ID ต้องไม่ว่าง'), PaymentController.checkPaymentStatus);

// Routes สำหรับ Admin/Staff
const adminAuth = [auth, (req, res, next) => {
    if (!['admin', 'staff'].includes(req.user.role)) {
        return res.status(403).json({
            success: false,
            message: 'ไม่มีสิทธิ์เข้าถึง'
        });
    }
    next();
}];

router.post('/transactions', adminAuth, validateCreateTransaction, PaymentController.createTransaction);
router.put('/transactions/:transactionId/status', adminAuth, param('transactionId').trim().isLength({ min: 1 }).withMessage('Transaction ID ต้องไม่ว่าง'), validateUpdateStatus, PaymentController.updateTransactionStatus);
router.get('/transactions/order/:orderId', adminAuth, param('orderId').isInt().withMessage('Order ID ต้องเป็นตัวเลข'), PaymentController.getTransactionsByOrderId);
router.get('/transactions/:transactionId', adminAuth, param('transactionId').trim().isLength({ min: 1 }).withMessage('Transaction ID ต้องไม่ว่าง'), PaymentController.getTransactionByTransactionId);
router.get('/transactions/id/:id', adminAuth, param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), PaymentController.getTransactionById);

router.post('/transactions/:transactionId/refund', adminAuth, param('transactionId').trim().isLength({ min: 1 }).withMessage('Transaction ID ต้องไม่ว่าง'), validateProcessRefund, PaymentController.processRefund);
router.post('/transactions/:transactionId/verify', adminAuth, param('transactionId').trim().isLength({ min: 1 }).withMessage('Transaction ID ต้องไม่ว่าง'), PaymentController.verifyWithGateway);

// Routes สำหรับรายงานและสถิติ
router.get('/reports/payment-report', adminAuth, validatePaymentReport, PaymentController.getPaymentReport);
router.get('/reports/statistics', adminAuth, PaymentController.getPaymentStatistics);
router.get('/reports/failed-transactions', adminAuth, PaymentController.getFailedTransactions);
router.get('/reports/pending-transactions', adminAuth, PaymentController.getPendingTransactions);

// Webhook endpoint (ไม่ต้อง auth เพราะมาจาก payment gateway)
router.post('/webhook', PaymentController.handleWebhook);

module.exports = router;
