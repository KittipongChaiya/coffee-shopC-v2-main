const { body, validationResult } = require('express-validator');

// Handle validation errors
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Validation failed',
      errors: errors.array().map(error => ({
        field: error.path,
        message: error.msg,
        value: error.value
      }))
    });
  }
  
  next();
};

// User registration validation rules
const validateRegister = [
  body('username')
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('Username must be between 3 and 50 characters')
    .matches(/^[a-zA-Z0-9_]+$/)
    .withMessage('Username can only contain letters, numbers, and underscores'),
    
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
    
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),
    
  body('confirmPassword')
    .custom((value, { req }) => {
      if (value !== req.body.password) {
        throw new Error('Password confirmation does not match password');
      }
      return true;
    }),
    
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name must be between 1 and 50 characters'),
    
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name must be between 1 and 50 characters'),
    
  body('phone')
    .optional()
    .trim()
    .matches(/^[+]?[\d\s\-()]+$/)
    .withMessage('Please provide a valid phone number'),
    
  handleValidationErrors
];

// User login validation rules
const validateLogin = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
    
  body('password')
    .notEmpty()
    .withMessage('Password is required'),
    
  handleValidationErrors
];

// Password update validation rules
const validatePasswordUpdate = [
  body('currentPassword')
    .notEmpty()
    .withMessage('Current password is required'),
    
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('New password must contain at least one lowercase letter, one uppercase letter, and one number'),
    
  body('confirmNewPassword')
    .custom((value, { req }) => {
      if (value !== req.body.newPassword) {
        throw new Error('New password confirmation does not match new password');
      }
      return true;
    }),
    
  handleValidationErrors
];

// Profile update validation rules
const validateProfileUpdate = [
  body('firstName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('First name must be between 1 and 50 characters'),
    
  body('lastName')
    .optional()
    .trim()
    .isLength({ min: 1, max: 50 })
    .withMessage('Last name must be between 1 and 50 characters'),
    
  body('phone')
    .optional()
    .trim()
    .matches(/^[+]?[\d\s\-()]+$/)
    .withMessage('Please provide a valid phone number'),
    
  body('dateOfBirth')
    .optional()
    .isISO8601()
    .withMessage('Please provide a valid date of birth (YYYY-MM-DD)'),
    
  handleValidationErrors
];

// Email validation for password reset
const validateEmail = [
  body('email')
    .trim()
    .isEmail()
    .withMessage('Please provide a valid email address')
    .normalizeEmail(),
    
  handleValidationErrors
];

// Password reset validation
const validatePasswordReset = [
  body('token')
    .notEmpty()
    .withMessage('Reset token is required'),
    
  body('newPassword')
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage('New password must contain at least one lowercase letter, one uppercase letter, and one number'),
    
  body('confirmNewPassword')
    .custom((value, { req }) => {
      if (value !== req.body.newPassword) {
        throw new Error('Password confirmation does not match new password');
      }
      return true;
    }),
    
  handleValidationErrors
];

// Inventory validation rules
const validateInventoryData = [
  body('product_id')
    .isInt({ min: 1 })
    .withMessage('Product ID must be a positive integer'),
    
  body('stock_quantity')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Stock quantity must be a non-negative integer'),
    
  body('min_stock_level')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Minimum stock level must be a non-negative integer'),
    
  body('max_stock_level')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Maximum stock level must be a positive integer')
    .custom((value, { req }) => {
      const minStock = req.body.min_stock_level || 0;
      if (value <= minStock) {
        throw new Error('Maximum stock level must be greater than minimum stock level');
      }
      return true;
    }),
    
  body('cost_per_unit')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Cost per unit must be a non-negative number'),
    
  body('supplier_name')
    .optional()
    .trim()
    .isLength({ max: 255 })
    .withMessage('Supplier name must not exceed 255 characters'),
    
  body('supplier_contact')
    .optional()
    .trim()
    .isLength({ max: 255 })
    .withMessage('Supplier contact must not exceed 255 characters'),
    
  body('expiry_date')
    .optional()
    .isISO8601()
    .withMessage('Expiry date must be a valid date'),
    
  body('batch_number')
    .optional()
    .trim()
    .isLength({ max: 100 })
    .withMessage('Batch number must not exceed 100 characters'),
    
  body('location')
    .optional()
    .trim()
    .isLength({ max: 255 })
    .withMessage('Location must not exceed 255 characters'),
    
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Notes must not exceed 1000 characters'),
    
  handleValidationErrors
];

// Stock update validation rules
const validateStockUpdate = [
  body('quantity_change')
    .isInt()
    .withMessage('Quantity change must be an integer')
    .custom((value) => {
      if (value === 0) {
        throw new Error('Quantity change cannot be zero');
      }
      return true;
    }),
    
  body('movement_type')
    .isIn(['IN', 'OUT', 'ADJUSTMENT', 'EXPIRED', 'DAMAGED'])
    .withMessage('Movement type must be one of: IN, OUT, ADJUSTMENT, EXPIRED, DAMAGED'),
    
  body('unit_cost')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Unit cost must be a non-negative number'),
    
  body('reference_type')
    .optional()
    .isIn(['ORDER', 'PURCHASE', 'MANUAL', 'SYSTEM'])
    .withMessage('Reference type must be one of: ORDER, PURCHASE, MANUAL, SYSTEM'),
    
  body('reference_id')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Reference ID must be a positive integer'),
    
  body('reason')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Reason must not exceed 500 characters'),
    
  handleValidationErrors
];

// Product validation rules (enhanced for inventory)
const validateProductData = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 255 })
    .withMessage('Product name is required and must not exceed 255 characters'),
    
  body('description')
    .optional()
    .trim()
    .isLength({ max: 1000 })
    .withMessage('Description must not exceed 1000 characters'),
    
  body('price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a non-negative number'),
    
  body('category_id')
    .isInt({ min: 1 })
    .withMessage('Category ID must be a positive integer'),
    
  body('is_available')
    .optional()
    .isBoolean()
    .withMessage('Is available must be a boolean value'),
    
  // Inventory-related fields
  body('initial_stock')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Initial stock must be a non-negative integer'),
    
  body('min_stock_level')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Minimum stock level must be a non-negative integer'),
    
  body('cost_per_unit')
    .optional()
    .isFloat({ min: 0 })
    .withMessage('Cost per unit must be a non-negative number'),
    
  handleValidationErrors
];

// Category validation rules
const validateCategoryData = [
  body('name')
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Category name is required and must not exceed 100 characters'),
    
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Description must not exceed 500 characters'),
    
  body('is_active')
    .optional()
    .isBoolean()
    .withMessage('Is active must be a boolean value'),
    
  handleValidationErrors
];

// Order validation rules (enhanced)
const validateOrderData = [
  body('items')
    .isArray({ min: 1 })
    .withMessage('Order must contain at least one item'),
    
  body('items.*.product_id')
    .isInt({ min: 1 })
    .withMessage('Product ID must be a positive integer'),
    
  body('items.*.quantity')
    .isInt({ min: 1 })
    .withMessage('Quantity must be a positive integer'),
    
  body('items.*.price')
    .isFloat({ min: 0 })
    .withMessage('Price must be a non-negative number'),
    
  body('customer_name')
    .optional()
    .trim()
    .isLength({ max: 255 })
    .withMessage('Customer name must not exceed 255 characters'),
    
  body('customer_phone')
    .optional()
    .trim()
    .matches(/^[0-9+\-\s()]+$/)
    .withMessage('Customer phone must contain only numbers, +, -, spaces, and parentheses'),
    
  body('notes')
    .optional()
    .trim()
    .isLength({ max: 500 })
    .withMessage('Notes must not exceed 500 characters'),
    
  handleValidationErrors
];

// Customer profile validation rules
const validateCustomerProfile = [
  body('first_name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('First name must be between 1 and 100 characters'),
    
  body('last_name')
    .optional()
    .trim()
    .isLength({ min: 1, max: 100 })
    .withMessage('Last name must be between 1 and 100 characters'),
    
  body('phone')
    .optional()
    .trim()
    .matches(/^[0-9+\-\s()]+$/)
    .withMessage('Phone must contain only numbers, +, -, spaces, and parentheses'),
    
  body('date_of_birth')
    .optional()
    .isISO8601()
    .withMessage('Date of birth must be a valid date'),
    
  body('gender')
    .optional()
    .isIn(['male', 'female', 'other'])
    .withMessage('Gender must be one of: male, female, other'),
    
  handleValidationErrors
];

module.exports = {
  validateRegister,
  validateLogin,
  validatePasswordUpdate,
  validateProfileUpdate,
  validateEmail,
  validatePasswordReset,
  validateInventoryData,
  validateStockUpdate,
  validateProductData,
  validateCategoryData,
  validateOrderData,
  validateCustomerProfile,
  handleValidationErrors
};
