const express = require('express');
const { body } = require('express-validator');
const PromotionController = require('../controllers/promotionController');
const auth = require('../middleware/auth');

const router = express.Router();

// Validation middleware
const validatePromotionCreation = [
    body('name')
        .notEmpty()
        .withMessage('Promotion name is required')
        .isLength({ min: 1, max: 100 })
        .withMessage('Name must be between 1 and 100 characters'),
    body('description')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Description cannot exceed 500 characters'),
    body('code')
        .optional()
        .isLength({ min: 3, max: 50 })
        .withMessage('Code must be between 3 and 50 characters')
        .matches(/^[A-Z0-9_-]+$/)
        .withMessage('Code can only contain uppercase letters, numbers, underscores, and hyphens'),
    body('discount_type')
        .notEmpty()
        .withMessage('Discount type is required')
        .isIn(['percentage', 'fixed_amount', 'points_discount', 'free_item'])
        .withMessage('Invalid discount type'),
    body('discount_value')
        .isFloat({ min: 0 })
        .withMessage('Discount value must be non-negative'),
    body('min_order_amount')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Minimum order amount must be non-negative'),
    body('max_discount_amount')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Maximum discount amount must be positive'),
    body('points_required')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Points required must be non-negative'),
    body('usage_limit')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Usage limit must be positive'),
    body('usage_limit_per_customer')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Usage limit per customer must be positive'),
    body('minimum_membership_level')
        .optional()
        .isIn(['bronze', 'silver', 'gold', 'platinum'])
        .withMessage('Invalid membership level'),
    body('start_date')
        .notEmpty()
        .withMessage('Start date is required')
        .isISO8601()
        .withMessage('Invalid start date format'),
    body('end_date')
        .notEmpty()
        .withMessage('End date is required')
        .isISO8601()
        .withMessage('Invalid end date format'),
    body('is_birthday_special')
        .optional()
        .isBoolean()
        .withMessage('Birthday special must be boolean'),
    body('is_first_order_special')
        .optional()
        .isBoolean()
        .withMessage('First order special must be boolean')
];

const validatePromotionUpdate = [
    body('name')
        .optional()
        .isLength({ min: 1, max: 100 })
        .withMessage('Name must be between 1 and 100 characters'),
    body('description')
        .optional()
        .isLength({ max: 500 })
        .withMessage('Description cannot exceed 500 characters'),
    body('discount_value')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Discount value must be non-negative'),
    body('min_order_amount')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Minimum order amount must be non-negative'),
    body('max_discount_amount')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Maximum discount amount must be positive'),
    body('points_required')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Points required must be non-negative'),
    body('usage_limit')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Usage limit must be positive'),
    body('usage_limit_per_customer')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Usage limit per customer must be positive'),
    body('minimum_membership_level')
        .optional()
        .isIn(['bronze', 'silver', 'gold', 'platinum'])
        .withMessage('Invalid membership level'),
    body('start_date')
        .optional()
        .isISO8601()
        .withMessage('Invalid start date format'),
    body('end_date')
        .optional()
        .isISO8601()
        .withMessage('Invalid end date format'),
    body('status')
        .optional()
        .isIn(['active', 'inactive', 'expired', 'scheduled'])
        .withMessage('Invalid status')
];

const validatePromotionCode = [
    body('code')
        .notEmpty()
        .withMessage('Promotion code is required'),
    body('order_amount')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Order amount must be non-negative'),
    body('items')
        .optional()
        .isArray()
        .withMessage('Items must be an array')
];

const validateBulkStatusUpdate = [
    body('promotion_ids')
        .isArray({ min: 1 })
        .withMessage('Promotion IDs array is required'),
    body('promotion_ids.*')
        .isUUID()
        .withMessage('Invalid promotion ID format'),
    body('status')
        .isIn(['active', 'inactive', 'expired'])
        .withMessage('Invalid status')
];

// Public routes (no authentication required)
router.get('/', PromotionController.getAllPromotions);
router.get('/:id', PromotionController.getPromotionById);
router.get('/code/:code', PromotionController.getPromotionByCode);

// Customer routes (authenticated users)
router.get('/customer/active', auth, PromotionController.getActivePromotions);
router.post('/validate', auth, validatePromotionCode, PromotionController.validatePromotionCode);

// Admin routes (admin/manager only)
router.post('/', auth, validatePromotionCreation, PromotionController.createPromotion);
router.put('/:id', auth, validatePromotionUpdate, PromotionController.updatePromotion);
router.delete('/:id', auth, PromotionController.deletePromotion);
router.get('/:id/stats', auth, PromotionController.getPromotionStats);
router.post('/bulk/status', auth, validateBulkStatusUpdate, PromotionController.bulkUpdateStatus);

module.exports = router;
