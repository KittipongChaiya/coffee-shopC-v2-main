const express = require('express');
const { body } = require('express-validator');
const ProductController = require('../controllers/productController');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Validation rules for product creation
const productValidationRules = [
    body('category_id')
        .isInt({ min: 1 })
        .withMessage('Valid category ID is required'),
    body('name')
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Product name must be between 2 and 100 characters')
        .matches(/^[a-zA-Z0-9\s\u0E00-\u0E7F\-\(\)\.]+$/)
        .withMessage('Product name contains invalid characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Description must not exceed 1000 characters'),
    body('price')
        .isFloat({ min: 0 })
        .withMessage('Price must be a non-negative number'),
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
        .withMessage('Sort order must be a non-negative integer'),
    body('is_featured')
        .optional()
        .isBoolean()
        .withMessage('is_featured must be a boolean value'),
    body('preparation_time')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Preparation time must be a non-negative integer'),
    body('calories')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Calories must be a non-negative integer'),
    body('allergens')
        .optional()
        .isArray()
        .withMessage('Allergens must be an array'),
    body('tags')
        .optional()
        .isArray()
        .withMessage('Tags must be an array')
];

// Validation rules for product update
const productUpdateValidationRules = [
    body('category_id')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Valid category ID is required'),
    body('name')
        .optional()
        .trim()
        .isLength({ min: 2, max: 100 })
        .withMessage('Product name must be between 2 and 100 characters')
        .matches(/^[a-zA-Z0-9\s\u0E00-\u0E7F\-\(\)\.]+$/)
        .withMessage('Product name contains invalid characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 1000 })
        .withMessage('Description must not exceed 1000 characters'),
    body('price')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Price must be a non-negative number'),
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
    body('is_available')
        .optional()
        .isBoolean()
        .withMessage('is_available must be a boolean value'),
    body('is_featured')
        .optional()
        .isBoolean()
        .withMessage('is_featured must be a boolean value'),
    body('preparation_time')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Preparation time must be a non-negative integer'),
    body('calories')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Calories must be a non-negative integer'),
    body('allergens')
        .optional()
        .isArray()
        .withMessage('Allergens must be an array'),
    body('tags')
        .optional()
        .isArray()
        .withMessage('Tags must be an array')
];

// Public routes (no authentication required)
// GET /api/products - Get all products with filters
router.get('/', ProductController.getAllProducts);

// GET /api/products/search - Search products
router.get('/search', ProductController.searchProducts);

// GET /api/products/featured - Get featured products
router.get('/featured', ProductController.getFeaturedProducts);

// GET /api/products/stats/overview - Get product statistics
router.get('/stats/overview', ProductController.getProductStats);

// GET /api/products/category/:categoryId - Get products by category
router.get('/category/:categoryId', ProductController.getProductsByCategory);

// GET /api/products/:id - Get product by ID
router.get('/:id', ProductController.getProductById);

// Protected routes (authentication required)
// POST /api/products - Create new product (admin/staff only)
router.post('/', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    productValidationRules, 
    ProductController.createProduct
);

// PUT /api/products/:id - Update product (admin/staff only)
router.put('/:id', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    productUpdateValidationRules, 
    ProductController.updateProduct
);

// DELETE /api/products/:id - Delete product (admin only)
router.delete('/:id', 
    authenticateToken, 
    requireRole(['admin']), 
    ProductController.deleteProduct
);

// POST /api/products/category/:categoryId/reorder - Reorder products in category (admin/staff only)
router.post('/category/:categoryId/reorder', 
    authenticateToken, 
    requireRole(['admin', 'staff']),
    [
        body('products')
            .isArray({ min: 1 })
            .withMessage('Products array is required'),
        body('products.*.id')
            .isInt({ min: 1 })
            .withMessage('Each product must have a valid ID'),
        body('products.*.sort_order')
            .isInt({ min: 0 })
            .withMessage('Each product must have a valid sort order')
    ],
    ProductController.reorderProducts
);

// POST /api/products/:id/toggle-availability - Toggle product availability (admin/staff only)
router.post('/:id/toggle-availability', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ProductController.toggleAvailability
);

// POST /api/products/:id/toggle-featured - Toggle featured status (admin/staff only)
router.post('/:id/toggle-featured', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ProductController.toggleFeatured
);

// Error handling middleware for this router
router.use((error, req, res, next) => {
    console.error('Products route error:', error);
    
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
