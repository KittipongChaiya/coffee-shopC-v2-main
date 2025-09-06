const Promotion = require('../models/Promotion');
const CustomerProfile = require('../models/CustomerProfile');
const { validationResult } = require('express-validator');

class PromotionController {
    // Get all promotions (public)
    static async getAllPromotions(req, res) {
        try {
            const { page, limit, status, discount_type, is_active_only } = req.query;

            const result = await Promotion.findAll({
                page: parseInt(page) || 1,
                limit: parseInt(limit) || 10,
                status,
                discount_type,
                is_active_only: is_active_only === 'true'
            });

            res.json({
                success: true,
                data: result.promotions,
                pagination: result.pagination
            });
        } catch (error) {
            console.error('Error getting promotions:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Get active promotions for customer
    static async getActivePromotions(req, res) {
        try {
            const userId = req.user.id;
            
            // Get customer profile
            const profile = await CustomerProfile.findByUserId(userId);
            if (!profile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            const promotions = await Promotion.getActivePromotionsForCustomer(profile.id);

            res.json({
                success: true,
                data: promotions
            });
        } catch (error) {
            console.error('Error getting active promotions:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Get promotion by ID
    static async getPromotionById(req, res) {
        try {
            const { id } = req.params;

            const promotion = await Promotion.findById(id);
            if (!promotion) {
                return res.status(404).json({
                    success: false,
                    message: 'Promotion not found'
                });
            }

            res.json({
                success: true,
                data: promotion
            });
        } catch (error) {
            console.error('Error getting promotion:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Get promotion by code
    static async getPromotionByCode(req, res) {
        try {
            const { code } = req.params;

            const promotion = await Promotion.findByCode(code);
            if (!promotion) {
                return res.status(404).json({
                    success: false,
                    message: 'Promotion not found'
                });
            }

            res.json({
                success: true,
                data: promotion
            });
        } catch (error) {
            console.error('Error getting promotion by code:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Validate promotion code for order
    static async validatePromotionCode(req, res) {
        try {
            const { code } = req.body;
            const userId = req.user.id;

            if (!code) {
                return res.status(400).json({
                    success: false,
                    message: 'Promotion code is required'
                });
            }

            // Get customer profile
            const profile = await CustomerProfile.findByUserId(userId);
            if (!profile) {
                return res.status(404).json({
                    success: false,
                    message: 'Customer profile not found'
                });
            }

            // Find promotion by code
            const promotion = await Promotion.findByCode(code);
            if (!promotion) {
                return res.status(404).json({
                    success: false,
                    message: 'Invalid promotion code'
                });
            }

            // For validation, we'll use a mock order data
            // In real implementation, this would come from the cart
            const mockOrderData = {
                total_amount: req.body.order_amount || 0,
                items: req.body.items || []
            };

            const applicability = await Promotion.checkApplicability(
                promotion.id,
                profile.id,
                mockOrderData
            );

            if (!applicability.applicable) {
                return res.status(400).json({
                    success: false,
                    message: applicability.reason
                });
            }

            // Calculate discount
            const discountAmount = Promotion.calculateDiscount(
                promotion,
                mockOrderData.total_amount
            );

            res.json({
                success: true,
                message: 'Promotion code is valid',
                data: {
                    promotion,
                    discount_amount: discountAmount,
                    applicable: true
                }
            });
        } catch (error) {
            console.error('Error validating promotion code:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Admin: Create promotion
    static async createPromotion(req, res) {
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

            // Validate promotion data
            const validationErrors = Promotion.validatePromotionData(req.body);
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: validationErrors
                });
            }

            const promotionData = {
                ...req.body,
                created_by: req.user.id
            };

            const promotion = await Promotion.create(promotionData);

            res.status(201).json({
                success: true,
                message: 'Promotion created successfully',
                data: promotion
            });
        } catch (error) {
            console.error('Error creating promotion:', error);
            
            // Handle unique constraint violation for promotion code
            if (error.message.includes('duplicate key value violates unique constraint')) {
                return res.status(400).json({
                    success: false,
                    message: 'Promotion code already exists'
                });
            }

            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Admin: Update promotion
    static async updatePromotion(req, res) {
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

            const { id } = req.params;
            const updateData = req.body;

            // Validate promotion data
            const validationErrors = Promotion.validatePromotionData(updateData);
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: validationErrors
                });
            }

            const promotion = await Promotion.update(id, updateData);
            if (!promotion) {
                return res.status(404).json({
                    success: false,
                    message: 'Promotion not found'
                });
            }

            res.json({
                success: true,
                message: 'Promotion updated successfully',
                data: promotion
            });
        } catch (error) {
            console.error('Error updating promotion:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Admin: Delete promotion
    static async deletePromotion(req, res) {
        try {
            // Check if user is admin/manager
            if (!['admin', 'manager'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const { id } = req.params;

            const promotion = await Promotion.delete(id);
            if (!promotion) {
                return res.status(404).json({
                    success: false,
                    message: 'Promotion not found'
                });
            }

            res.json({
                success: true,
                message: 'Promotion deleted successfully',
                data: promotion
            });
        } catch (error) {
            console.error('Error deleting promotion:', error);
            
            // Handle foreign key constraint violation
            if (error.message.includes('violates foreign key constraint')) {
                return res.status(400).json({
                    success: false,
                    message: 'Cannot delete promotion that has been used in orders'
                });
            }

            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Admin: Get promotion usage statistics
    static async getPromotionStats(req, res) {
        try {
            // Check if user is admin/manager
            if (!['admin', 'manager'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const { id } = req.params;

            const promotion = await Promotion.findById(id);
            if (!promotion) {
                return res.status(404).json({
                    success: false,
                    message: 'Promotion not found'
                });
            }

            // Get usage statistics
            const statsQuery = `
                SELECT 
                    COUNT(*) as total_usage,
                    COUNT(DISTINCT pu.customer_id) as unique_customers,
                    COALESCE(SUM(pu.discount_amount), 0) as total_discount_given,
                    COALESCE(AVG(pu.discount_amount), 0) as avg_discount_per_use,
                    MIN(pu.used_at) as first_used,
                    MAX(pu.used_at) as last_used
                FROM promotion_usage pu
                WHERE pu.promotion_id = $1
            `;

            const pool = require('../config/database');
            const result = await pool.query(statsQuery, [id]);
            const stats = result.rows[0];

            res.json({
                success: true,
                data: {
                    promotion,
                    statistics: {
                        total_usage: parseInt(stats.total_usage),
                        unique_customers: parseInt(stats.unique_customers),
                        total_discount_given: parseFloat(stats.total_discount_given),
                        avg_discount_per_use: parseFloat(stats.avg_discount_per_use),
                        first_used: stats.first_used,
                        last_used: stats.last_used,
                        usage_rate: promotion.usage_limit ? 
                            (parseInt(stats.total_usage) / promotion.usage_limit * 100).toFixed(2) + '%' : 
                            'Unlimited'
                    }
                }
            });
        } catch (error) {
            console.error('Error getting promotion stats:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }

    // Admin: Bulk update promotion status
    static async bulkUpdateStatus(req, res) {
        try {
            // Check if user is admin/manager
            if (!['admin', 'manager'].includes(req.user.role)) {
                return res.status(403).json({
                    success: false,
                    message: 'Access denied'
                });
            }

            const { promotion_ids, status } = req.body;

            if (!promotion_ids || !Array.isArray(promotion_ids) || promotion_ids.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Promotion IDs array is required'
                });
            }

            if (!['active', 'inactive', 'expired'].includes(status)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid status'
                });
            }

            const pool = require('../config/database');
            const query = `
                UPDATE promotions 
                SET status = $1, updated_at = CURRENT_TIMESTAMP
                WHERE id = ANY($2)
                RETURNING id, name, status
            `;

            const result = await pool.query(query, [status, promotion_ids]);

            res.json({
                success: true,
                message: `${result.rows.length} promotions updated successfully`,
                data: result.rows
            });
        } catch (error) {
            console.error('Error bulk updating promotion status:', error);
            res.status(500).json({
                success: false,
                message: 'Internal server error',
                error: process.env.NODE_ENV === 'development' ? error.message : undefined
            });
        }
    }
}

module.exports = PromotionController;
