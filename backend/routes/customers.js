const express = require('express');
const { body } = require('express-validator');
const CustomerController = require('../controllers/customerController');
const auth = require('../middleware/auth');

const router = express.Router();

// Validation middleware
const validateProfileCreation = [
    body('date_of_birth')
        .optional()
        .isDate()
        .withMessage('Invalid date format'),
    body('preferred_contact_method')
        .optional()
        .isIn(['email', 'sms', 'both', 'none'])
        .withMessage('Invalid contact method'),
    body('marketing_consent')
        .optional()
        .isBoolean()
        .withMessage('Marketing consent must be boolean')
];

const validateProfileUpdate = [
    body('date_of_birth')
        .optional()
        .isDate()
        .withMessage('Invalid date format'),
    body('preferred_contact_method')
        .optional()
        .isIn(['email', 'sms', 'both', 'none'])
        .withMessage('Invalid contact method'),
    body('marketing_consent')
        .optional()
        .isBoolean()
        .withMessage('Marketing consent must be boolean')
];

const validateBonusPoints = [
    body('customer_id')
        .notEmpty()
        .withMessage('Customer ID is required')
        .isUUID()
        .withMessage('Invalid customer ID format'),
    body('points')
        .isInt({ min: 1 })
        .withMessage('Points must be a positive integer'),
    body('description')
        .optional()
        .isLength({ min: 1, max: 255 })
        .withMessage('Description must be between 1 and 255 characters')
];

// Customer routes (authenticated users)
router.get('/profile', auth, CustomerController.getProfile);
router.post('/profile', auth, validateProfileCreation, CustomerController.createProfile);
router.put('/profile', auth, validateProfileUpdate, CustomerController.updateProfile);
router.get('/statistics', auth, CustomerController.getStatistics);

// Points routes
router.get('/points/balance', auth, CustomerController.getPointBalance);
router.get('/points/transactions', auth, CustomerController.getPointTransactions);
router.get('/points/expiring', auth, CustomerController.getExpiringPoints);
router.get('/points/summary', auth, CustomerController.getTransactionSummary);

// Birthday reward routes
router.get('/birthday/check', auth, CustomerController.checkBirthdayReward);
router.post('/birthday/claim', auth, CustomerController.claimBirthdayReward);

// Admin routes (admin/manager only)
router.get('/admin/all', auth, CustomerController.getAllCustomers);
router.get('/admin/top', auth, CustomerController.getTopCustomers);
router.get('/admin/:id', auth, CustomerController.getCustomerById);
router.post('/admin/bonus-points', auth, validateBonusPoints, CustomerController.awardBonusPoints);

module.exports = router;
