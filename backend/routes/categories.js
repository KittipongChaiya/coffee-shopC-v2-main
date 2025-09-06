const express = require('express');
const { body } = require('express-validator');
const CategoryController = require('../controllers/categoryController');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Validation rules for category creation
const categoryValidationRules = [
    body('name')
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Category name must be between 2 and 100 characters')
        .matches(/^[a-zA-Z0-9\s\u0E00-\u0E7F]+$/)
        .withMessage('Category name can only contain letters, numbers, spaces, and Thai characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Description must not exceed 1000 characters'),
    body('image_url')
        .optional()
        .trim()
        .isLength({ max: 255 })
        .withMessage('Image URL must not exceed 255 characters')
        .isURL()
        .withMessage('Image URL must be a valid URL'),
    body('sort_order')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Sort order must be a non-negative integer')
];

// Validation rules for category update
const categoryUpdateValidationRules = [
    body('name')
        .optional()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Category name must be between 2 and 100 characters')
        .matches(/^[a-zA-Z0-9\s\u0E00-\u0E7F]+$/)
        .withMessage('Category name can only contain letters, numbers, spaces, and Thai characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Description must not exceed 1000 characters'),
    body('image_url')
        .optional()
        .trim()
        .isLength({ max: 255 })
        .withMessage('Image URL must not exceed 255 characters')
        .custom((value) => {
            if (value && value !== '') {
                const urlPattern = /^https?:\/\/.+/;
                if (!urlPattern.test(value)) {
                    throw new Error('Image URL must be a valid URL');
                }
            }
            return true;
        }),
    body('sort_order')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Sort order must be a non-negative integer'),
    body('is_active')
        .optional()
        .isBoolean()
        .withMessage('is_active must be a boolean value')
];

// Public routes (no authentication required)
// GET /api/categories - Get all active categories
router.get('/', CategoryController.getAllCategories);

// GET /api/categories/:id - Get category by ID
router.get('/:id', CategoryController.getCategoryById);

// GET /api/categories/stats/overview - Get category statistics
router.get('/stats/overview', CategoryController.getCategoryStats);

// Protected routes (authentication required)
// POST /api/categories - Create new category (admin/staff only)
router.post('/', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    categoryValidationRules, 
    CategoryController.createCategory
);

// PUT /api/categories/:id - Update category (admin/staff only)
router.put('/:id', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    categoryUpdateValidationRules, 
    CategoryController.updateCategory
);

// DELETE /api/categories/:id - Delete category (admin only)
router.delete('/:id', 
    authenticateToken, 
    requireRole(['admin']), 
    CategoryController.deleteCategory
);

// POST /api/categories/reorder - Reorder categories (admin/staff only)
router.post('/reorder', 
    authenticateToken, 
    requireRole(['admin', 'staff']),
    [
        body('categories')
            .isArray({ min: 1 })
            .withMessage('Categories array is required'),
        body('categories.*.id')
            .isInt({ min: 1 })
            .withMessage('Each category must have a valid ID'),
        body('categories.*.sort_order')
            .isInt({ min: 0 })
            .withMessage('Each category must have a valid sort order')
    ],
    CategoryController.reorderCategories
);

// POST /api/categories/:id/restore - Restore deleted category (admin only)
router.post('/:id/restore', 
    authenticateToken, 
    requireRole(['admin']), 
    CategoryController.restoreCategory
);

// Error handling middleware for this router
router.use((error, req, res, next) => {
    console.error('Categories route error:', error);
    
    if (error.type === 'entity.parse.failed') {
        return res.status(400).json({
            success: false,
            message: 'Invalid JSON format'
        });
    }
    
    if (error.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: error.errors
        });
    }
    
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
    });
});

module.exports = router;
