const CustomerProfile = require('../models/CustomerProfile');
const PointTransaction = require('../models/PointTransaction');
const { validationResult } = require('express-validator');

class CustomerController {
    // Get customer profile
    static async getProfile(req, res) {
        try {
            const userId = req.user.id;
            
            const profile = await CustomerProfile.findByUserId(userId);
            
            if (!profile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            res.json({
                success: true,
                data: profile
            });
        } catch (error) {
            console.error('Error getting customer profile:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Create customer profile
    static async createProfile(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const userId = req.user.id;
            const { date_of_birth, preferred_contact_method, marketing_consent } = req.body;

            // Check if profile already exists
            const existingProfile = await CustomerProfile.findByUserId(userId);
            if (existingProfile) {
                return res.status(400).json({
                    success: false,
                    message: 'Customer profile already exists'
                });
            }

            // Validate profile data
            const validationErrors = CustomerProfile.validateProfileData(req.body);
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: validationErrors
                });
            }

            const profile = await CustomerProfile.create({
                user_id: userId,
                date_of_birth,
                preferred_contact_method,
                marketing_consent
            });

            res.status(201).json({
                success: true,
                message: 'Customer profile created successfully',
                data: profile
            });
        } catch (error) {
            console.error('Error creating customer profile:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Update customer profile
    static async updateProfile(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const userId = req.user.id;
            const updateData = req.body;

            // Get customer profile
            const existingProfile = await CustomerProfile.findByUserId(userId);
            if (!existingProfile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            // Validate profile data
            const validationErrors = CustomerProfile.validateProfileData(updateData);
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: validationErrors
                });
            }

            const updatedProfile = await CustomerProfile.update(existingProfile.id, updateData);

            res.json({
                success: true,
                message: 'Customer profile updated successfully',
                data: updatedProfile
            });
        } catch (error) {
            console.error('Error updating customer profile:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Get customer statistics
    static async getStatistics(req, res) {
        try {
            const userId = req.user.id;
            
            const profile = await CustomerProfile.findByUserId(userId);
            if (!profile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            const statistics = await CustomerProfile.getStatistics(profile.id);

            res.json({
                success: true,
                data: statistics
            });
        } catch (error) {
            console.error('Error getting customer statistics:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Get point balance
    static async getPointBalance(req, res) {
        try {
            const userId = req.user.id;
            
            const profile = await CustomerProfile.findByUserId(userId);
            if (!profile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            const balance = await PointTransaction.getPointBalance(profile.id);

            res.json({
                success: true,
                data: balance
            });
        } catch (error) {
            console.error('Error getting point balance:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Get point transactions
    static async getPointTransactions(req, res) {
        try {
            const userId = req.user.id;
            const { page, limit, transaction_type, start_date, end_date } = req.query;
            
            const profile = await CustomerProfile.findByUserId(userId);
            if (!profile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            const result = await PointTransaction.findByCustomerId(profile.id, {
                page: parseInt(page) || 1,
                limit: parseInt(limit) || 20,
                transaction_type,
                start_date,
                end_date
            });

            res.json({
                success: true,
                data: result.transactions,
                pagination: result.pagination
            });
        } catch (error) {
            console.error('Error getting point transactions:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Get expiring points
    static async getExpiringPoints(req, res) {
        try {
            const userId = req.user.id;
            const { days = 30 } = req.query;
            
            const profile = await CustomerProfile.findByUserId(userId);
            if (!profile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            const expiringPoints = await PointTransaction.getExpiringPoints(profile.id, parseInt(days));

            res.json({
                success: true,
                data: expiringPoints
            });
        } catch (error) {
            console.error('Error getting expiring points:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Get transaction summary
    static async getTransactionSummary(req, res) {
        try {
            const userId = req.user.id;
            const { period = '30 days' } = req.query;
            
            const profile = await CustomerProfile.findByUserId(userId);
            if (!profile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            const summary = await PointTransaction.getTransactionSummary(profile.id, period);

            res.json({
                success: true,
                data: summary
            });
        } catch (error) {
            console.error('Error getting transaction summary:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Check birthday reward eligibility
    static async checkBirthdayReward(req, res) {
        try {
            const userId = req.user.id;
            
            const profile = await CustomerProfile.findByUserId(userId);
            if (!profile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            const eligibility = await CustomerProfile.checkBirthdayReward(profile.id);

            res.json({
                success: true,
                data: eligibility
            });
        } catch (error) {
            console.error('Error checking birthday reward:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Claim birthday reward
    static async claimBirthdayReward(req, res) {
        try {
            const userId = req.user.id;
            
            const profile = await CustomerProfile.findByUserId(userId);
            if (!profile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            // Check eligibility first
            const eligibility = await CustomerProfile.checkBirthdayReward(profile.id);
            if (!eligibility.eligible) {
                return res.status(400).json({
                    success: false,
                    message: 'Not eligible for birthday reward',
                    data: eligibility
                });
            }

            // Mark as claimed
            await CustomerProfile.claimBirthdayReward(profile.id);

            // Award bonus points (example: 100 points)
            await PointTransaction.awardBonusPoints(
                profile.id, 
                100, 
                'Birthday bonus points'
            );

            res.json({
                success: true,
                message: 'Birthday reward claimed successfully',
                data: { points_awarded: 100 }
            });
        } catch (error) {
            console.error('Error claiming birthday reward:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Admin: Get all customers
    static async getAllCustomers(req, res) {
        try {
            // Check if user is admin/manager
            if (!['admin', 'manager'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const { page, limit, membership_level, sort_by, sort_order } = req.query;

            const result = await CustomerProfile.findAll({
                page: parseInt(page) || 1,
                limit: parseInt(limit) || 10,
                membership_level,
                sort_by,
                sort_order
            });

            res.json({
                success: true,
                data: result.profiles,
                pagination: result.pagination
            });
        } catch (error) {
            console.error('Error getting all customers:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Admin: Get top customers
    static async getTopCustomers(req, res) {
        try {
            // Check if user is admin/manager
            if (!['admin', 'manager'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const { limit = 10 } = req.query;

            const topCustomers = await CustomerProfile.getTopCustomers(parseInt(limit));

            res.json({
                success: true,
                data: topCustomers
            });
        } catch (error) {
            console.error('Error getting top customers:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Admin: Get customer by ID
    static async getCustomerById(req, res) {
        try {
            // Check if user is admin/manager
            if (!['admin', 'manager'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const { id } = req.params;

            const customer = await CustomerProfile.findById(id);
            if (!customer) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer not found'
                });
            }

            res.json({
                success: true,
                data: customer
            });
        } catch (error) {
            console.error('Error getting customer by ID:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Admin: Award bonus points to customer
    static async awardBonusPoints(req, res) {
        try {
            // Check if user is admin/manager
            if (!['admin', 'manager'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const { customer_id, points, description } = req.body;

            const transaction = await PointTransaction.awardBonusPoints(
                customer_id,
                points,
                description || 'Admin bonus points'
            );

            res.json({
                success: true,
                message: 'Bonus points awarded successfully',
                data: transaction
            });
        } catch (error) {
            console.error('Error awarding bonus points:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }
}

module.exports = CustomerController;
