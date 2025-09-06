const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const ReviewController = require('../controllers/reviewController');
const auth = require('../middleware/auth');

// Validation middleware
const validateCreateReview = [
    body('order_id').optional().isInt().withMessage('Order ID ต้องเป็นตัวเลข'),
    body('product_id').isInt().withMessage('Product ID ต้องเป็นตัวเลข'),
    body('rating').isInt({ min: 1, max: 5 }).withMessage('คะแนนต้องอยู่ระหว่าง 1-5'),
    body('review_text').optional().trim().isLength({ max: 2000 }).withMessage('ข้อความรีวิวต้องไม่เกิน 2000 ตัวอักษร')
];

const validateUpdateReview = [
    body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('คะแนนต้องอยู่ระหว่าง 1-5'),
    body('review_text').optional().trim().isLength({ max: 2000 }).withMessage('ข้อความรีวิวต้องไม่เกิน 2000 ตัวอักษร'),
    body('is_published').optional().isBoolean().withMessage('สถานะการเผยแพร่ต้องเป็น boolean')
];

const validateUpdatePublishStatus = [
    body('is_published').isBoolean().withMessage('สถานะการเผยแพร่ต้องเป็น boolean')
];

// Routes สำหรับผู้ใช้ทั่วไป
router.get('/recent', ReviewController.getRecentReviews);
router.get('/statistics', ReviewController.getReviewStatistics);

// Routes สำหรับลูกค้าที่ล็อกอินแล้ว
router.post('/', auth, validateCreateReview, ReviewController.createReview);
router.get('/my-reviews', auth, ReviewController.getCustomerReviews);
router.put('/:id', auth, param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), validateUpdateReview, ReviewController.updateReview);
router.delete('/:id', auth, param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), ReviewController.deleteReview);
router.put('/:id/helpful', auth, param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), ReviewController.markAsHelpful);

// Routes สำหรับสินค้า
router.get('/product/:productId', param('productId').isInt().withMessage('Product ID ต้องเป็นตัวเลข'), ReviewController.getProductReviews);
router.get('/product/:productId/rating', param('productId').isInt().withMessage('Product ID ต้องเป็นตัวเลข'), ReviewController.getProductRating);
router.get('/product/:productId/popular', param('productId').isInt().withMessage('Product ID ต้องเป็นตัวเลข'), ReviewController.getPopularReviews);
router.get('/product/:productId/can-review', auth, param('productId').isInt().withMessage('Product ID ต้องเป็นตัวเลข'), ReviewController.checkReviewEligibility);

// Routes สำหรับรีวิวเฉพาะ
router.get('/:id', param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), ReviewController.getReviewById);

// Routes สำหรับ Admin เท่านั้น
const adminAuth = [auth, (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'ไม่มีสิทธิ์เข้าถึง'
        });
    }
    next();
}];

router.get('/admin/all', adminAuth, ReviewController.getAllReviews);
router.put('/:id/publish-status', adminAuth, param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), validateUpdatePublishStatus, ReviewController.updatePublishStatus);

module.exports = router;
