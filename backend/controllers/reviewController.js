const Review = require('../models/Review');
const { validationResult } = require('express-validator');

class ReviewController {
    // สร้างรีวิวใหม่
    static async createReview(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'ข้อมูลไม่ถูกต้อง',
                    errors: errors.array()
                });
            }

            const customerId = req.user.id;
            const { order_id, product_id, rating, review_text } = req.body;

            // ตรวจสอบว่าสามารถรีวิวได้หรือไม่
            const eligibility = await Review.canReview(customerId, product_id);
            if (!eligibility.canReview) {
                return res.status(400).json({
                    success: false,
                    message: eligibility.reason
                });
            }

            const review = await Review.create({
                customer_id: customerId,
                order_id,
                product_id,
                rating,
                review_text
            });

            res.status(201).json({
                success: true,
                message: 'สร้างรีวิวเรียบร้อย',
                data: review
            });
        } catch (error) {
            console.error('Error creating review:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการสร้างรีวิว',
                error: error.message
            });
        }
    }

    // ดึงรีวิวของสินค้า
    static async getProductReviews(req, res) {
        try {
            const { productId } = req.params;
            const {
                page = 1,
                limit = 20,
                rating = null,
                verified_only = false
            } = req.query;

            const offset = (page - 1) * limit;
            const options = {
                limit: parseInt(limit),
                offset: parseInt(offset),
                rating: rating ? parseInt(rating) : null,
                verified_only: verified_only === 'true',
                published_only: true
            };

            const reviews = await Review.getByProductId(productId, options);
            const productRating = await Review.getProductRating(productId);
            const statistics = await Review.getReviewStatistics(productId);

            res.json({
                success: true,
                data: {
                    reviews,
                    product_rating: productRating,
                    statistics,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: reviews.length
                    }
                }
            });
        } catch (error) {
            console.error('Error getting product reviews:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงรีวิวสินค้า',
                error: error.message
            });
        }
    }

    // ดึงรีวิวของลูกค้า
    static async getCustomerReviews(req, res) {
        try {
            const customerId = req.user.id;
            const { page = 1, limit = 20 } = req.query;

            const offset = (page - 1) * limit;
            const options = {
                limit: parseInt(limit),
                offset: parseInt(offset)
            };

            const reviews = await Review.getByCustomerId(customerId, options);

            res.json({
                success: true,
                data: {
                    reviews,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: reviews.length
                    }
                }
            });
        } catch (error) {
            console.error('Error getting customer reviews:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงรีวิวของลูกค้า',
                error: error.message
            });
        }
    }

    // ดึงคะแนนเฉลี่ยของสินค้า
    static async getProductRating(req, res) {
        try {
            const { productId } = req.params;
            const rating = await Review.getProductRating(productId);

            res.json({
                success: true,
                data: rating
            });
        } catch (error) {
            console.error('Error getting product rating:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงคะแนนสินค้า',
                error: error.message
            });
        }
    }

    // ดึงสถิติรีวิว
    static async getReviewStatistics(req, res) {
        try {
            const { productId = null } = req.query;
            const statistics = await Review.getReviewStatistics(productId);

            res.json({
                success: true,
                data: statistics
            });
        } catch (error) {
            console.error('Error getting review statistics:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสถิติรีวิว',
                error: error.message
            });
        }
    }

    // ดึงรีวิวยอดนิยม
    static async getPopularReviews(req, res) {
        try {
            const { productId } = req.params;
            const { limit = 5 } = req.query;

            const reviews = await Review.getPopularReviews(productId, parseInt(limit));

            res.json({
                success: true,
                data: reviews
            });
        } catch (error) {
            console.error('Error getting popular reviews:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงรีวิวยอดนิยม',
                error: error.message
            });
        }
    }

    // ดึงรีวิวล่าสุด
    static async getRecentReviews(req, res) {
        try {
            const { limit = 10 } = req.query;
            const reviews = await Review.getRecentReviews(parseInt(limit));

            res.json({
                success: true,
                data: reviews
            });
        } catch (error) {
            console.error('Error getting recent reviews:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงรีวิวล่าสุด',
                error: error.message
            });
        }
    }

    // ทำเครื่องหมายรีวิวว่ามีประโยชน์
    static async markAsHelpful(req, res) {
        try {
            const userId = req.user.id;
            const { id } = req.params;

            const success = await Review.markAsHelpful(id, userId);

            if (!success) {
                return res.status(400).json({
                    success: false,
                    message: 'คุณได้ทำเครื่องหมายรีวิวนี้แล้ว'
                });
            }

            res.json({
                success: true,
                message: 'ทำเครื่องหมายรีวิวว่ามีประโยชน์เรียบร้อย'
            });
        } catch (error) {
            console.error('Error marking review as helpful:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการทำเครื่องหมายรีวิว',
                error: error.message
            });
        }
    }

    // อัปเดตรีวิว
    static async updateReview(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'ข้อมูลไม่ถูกต้อง',
                    errors: errors.array()
                });
            }

            const { id } = req.params;
            const customerId = req.user.id;
            const updateData = req.body;

            const review = await Review.getById(id);
            if (!review) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบรีวิว'
                });
            }

            // ตรวจสอบสิทธิ์การแก้ไข
            if (review.customer_id !== customerId && req.user.role !== 'admin') {
                return res.status(403).json({
                    success: false,
                    message: 'ไม่มีสิทธิ์แก้ไขรีวิวนี้'
                });
            }

            const updatedReview = await review.update(updateData);

            res.json({
                success: true,
                message: 'อัปเดตรีวิวเรียบร้อย',
                data: updatedReview
            });
        } catch (error) {
            console.error('Error updating review:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการอัปเดตรีวิว',
                error: error.message
            });
        }
    }

    // ลบรีวิว
    static async deleteReview(req, res) {
        try {
            const { id } = req.params;
            const customerId = req.user.id;

            // ตรวจสอบสิทธิ์การลบ (เฉพาะเจ้าของหรือ admin)
            if (req.user.role !== 'admin') {
                const review = await Review.getById(id);
                if (!review || review.customer_id !== customerId) {
                    return res.status(403).json({
                        success: false,
                        message: 'ไม่มีสิทธิ์ลบรีวิวนี้'
                    });
                }
            }

            const success = await Review.delete(id, customerId);

            if (!success) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบรีวิวที่ต้องการลบ'
                });
            }

            res.json({
                success: true,
                message: 'ลบรีวิวเรียบร้อย'
            });
        } catch (error) {
            console.error('Error deleting review:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการลบรีวิว',
                error: error.message
            });
        }
    }

    // ดึงรีวิวตาม ID
    static async getReviewById(req, res) {
        try {
            const { id } = req.params;
            const review = await Review.getById(id);

            if (!review) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบรีวิว'
                });
            }

            res.json({
                success: true,
                data: review
            });
        } catch (error) {
            console.error('Error getting review by ID:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลรีวิว',
                error: error.message
            });
        }
    }

    // ตรวจสอบสิทธิ์การรีวิว
    static async checkReviewEligibility(req, res) {
        try {
            const customerId = req.user.id;
            const { productId } = req.params;

            const eligibility = await Review.canReview(customerId, productId);

            res.json({
                success: true,
                data: eligibility
            });
        } catch (error) {
            console.error('Error checking review eligibility:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการตรวจสอบสิทธิ์การรีวิว',
                error: error.message
            });
        }
    }

    // ดึงรีวิวทั้งหมด (สำหรับ Admin)
    static async getAllReviews(req, res) {
        try {
            const {
                page = 1,
                limit = 20,
                product_id = null,
                customer_id = null,
                rating = null,
                is_published = null
            } = req.query;

            const offset = (page - 1) * limit;
            
            // สร้าง query แบบ dynamic
            let query = `
                SELECT r.*, 
                       u.first_name, u.last_name, u.email,
                       CASE WHEN u.first_name IS NOT NULL 
                            THEN CONCAT(u.first_name, ' ', COALESCE(u.last_name, ''))
                            ELSE u.username 
                       END as customer_name,
                       p.name as product_name
                FROM reviews r
                JOIN users u ON r.customer_id = u.id
                JOIN products p ON r.product_id = p.id
                WHERE 1=1
            `;
            
            const values = [];
            let paramIndex = 1;

            if (product_id) {
                query += ` AND r.product_id = $${paramIndex}`;
                values.push(product_id);
                paramIndex++;
            }

            if (customer_id) {
                query += ` AND r.customer_id = $${paramIndex}`;
                values.push(customer_id);
                paramIndex++;
            }

            if (rating) {
                query += ` AND r.rating = $${paramIndex}`;
                values.push(rating);
                paramIndex++;
            }

            if (is_published !== null) {
                query += ` AND r.is_published = $${paramIndex}`;
                values.push(is_published === 'true');
                paramIndex++;
            }

            query += ` ORDER BY r.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
            values.push(parseInt(limit), parseInt(offset));

            const pool = require('../config/database');
            const result = await pool.query(query, values);

            const reviews = result.rows.map(row => ({
                ...new Review(row),
                customer_name: row.customer_name,
                customer_email: row.email,
                product_name: row.product_name
            }));

            res.json({
                success: true,
                data: {
                    reviews,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: reviews.length
                    }
                }
            });
        } catch (error) {
            console.error('Error getting all reviews:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงรีวิวทั้งหมด',
                error: error.message
            });
        }
    }

    // อัปเดตสถานะการเผยแพร่รีวิว (สำหรับ Admin)
    static async updatePublishStatus(req, res) {
        try {
            const { id } = req.params;
            const { is_published } = req.body;

            const review = await Review.getById(id);
            if (!review) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบรีวิว'
                });
            }

            const updatedReview = await review.update({ is_published });

            res.json({
                success: true,
                message: `${is_published ? 'เผยแพร่' : 'ซ่อน'}รีวิวเรียบร้อย`,
                data: updatedReview
            });
        } catch (error) {
            console.error('Error updating publish status:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการอัปเดตสถานะการเผยแพร่',
                error: error.message
            });
        }
    }
}

module.exports = ReviewController;
