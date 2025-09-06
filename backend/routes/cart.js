const express = require('express');
const router = express.Router();
const CartController = require('../controllers/cartController');
const auth = require('../middleware/auth');
const { body, param } = require('express-validator');
const validate = require('../middleware/validation');

// Validation rules
const addToCartValidation = [
    body('productId')
        .isInt({ min: 1 })
        .withMessage('Product ID ต้องเป็นตัวเลขที่มากกว่า 0'),
    body('quantity')
        .optional()
        .isInt({ min: 1 })
        .withMessage('จำนวนสินค้าต้องเป็นตัวเลขที่มากกว่า 0'),
    body('specialInstructions')
        .optional()
        .isString()
        .isLength({ max: 500 })
        .withMessage('คำสั่งพิเศษต้องเป็นข้อความไม่เกิน 500 ตัวอักษร'),
    body('variants')
        .optional()
        .isArray()
        .withMessage('ตัวเลือกสินค้าต้องเป็น array'),
    body('variants.*')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Variant ID ต้องเป็นตัวเลขที่มากกว่า 0')
];

const updateCartValidation = [
    param('productId').isInt({ min: 1 }).withMessage('Product ID ต้องเป็นตัวเลขที่มากกว่า 0'),
    body('quantity')
        .optional()
        .isInt({ min: 0 })
        .withMessage('จำนวนสินค้าต้องเป็นตัวเลขที่มากกว่าหรือเท่ากับ 0'),
    body('specialInstructions')
        .optional()
        .isString()
        .isLength({ max: 500 })
        .withMessage('คำสั่งพิเศษต้องเป็นข้อความไม่เกิน 500 ตัวอักษร')
];

const variantValidation = [
    param('productId').isInt({ min: 1 }).withMessage('Product ID ต้องเป็นตัวเลขที่มากกว่า 0'),
    param('variantId').isInt({ min: 1 }).withMessage('Variant ID ต้องเป็นตัวเลขที่มากกว่า 0')
];

// All cart routes require authentication
router.use(auth);

// Get user's cart
router.get('/', CartController.getCart);

// Get cart items count (for header badge)
router.get('/count', CartController.getCartCount);

// Validate cart before checkout
router.get('/validate', CartController.validateCart);

// Add item to cart
router.post('/items',
    addToCartValidation,
    validate,
    CartController.addToCart
);

// Update cart item
router.patch('/items/:productId',
    updateCartValidation,
    validate,
    CartController.updateCartItem
);

// Remove item from cart
router.delete('/items/:productId',
    param('productId').isInt({ min: 1 }).withMessage('Product ID ต้องเป็นตัวเลขที่มากกว่า 0'),
    validate,
    CartController.removeFromCart
);

// Clear entire cart
router.delete('/', CartController.clearCart);

// Add variant to cart item
router.post('/items/:productId/variants/:variantId',
    variantValidation,
    validate,
    CartController.addVariantToCartItem
);

// Remove variant from cart item
router.delete('/items/:productId/variants/:variantId',
    variantValidation,
    validate,
    CartController.removeVariantFromCartItem
);

module.exports = router;
