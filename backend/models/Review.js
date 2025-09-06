const pool = require('../config/database');

class Review {
    constructor(data) {
        this.id = data.id;
        this.customer_id = data.customer_id;
        this.order_id = data.order_id;
        this.product_id = data.product_id;
        this.rating = data.rating;
        this.review_text = data.review_text;
        this.is_verified = data.is_verified || false;
        this.is_published = data.is_published || true;
        this.helpful_count = data.helpful_count || 0;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    // สร้างรีวิวใหม่
    static async create(reviewData) {
        const {
            customer_id, order_id, product_id, rating, review_text
        } = reviewData;

        try {
            // ตรวจสอบว่าลูกค้าได้สั่งซื้อสินค้านี้จริงหรือไม่
            const orderCheck = `
                SELECT oi.id FROM order_items oi
                JOIN orders o ON oi.order_id = o.id
                WHERE o.customer_id = $1 AND oi.product_id = $2 AND o.status = 'completed'
            `;
            const orderResult = await pool.query(orderCheck, [customer_id, product_id]);
            const is_verified = orderResult.rows.length > 0;

            const query = `
                INSERT INTO reviews (
                    customer_id, order_id, product_id, rating, 
                    review_text, is_verified
                ) VALUES ($1, $2, $3, $4, $5, $6)
                RETURNING *
            `;
            
            const values = [customer_id, order_id, product_id, rating, review_text, is_verified];
            const result = await pool.query(query, values);
            
            return new Review(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating review: ${error.message}`);
        }
    }

    // ดึงรีวิวของสินค้า
    static async getByProductId(productId, options = {}) {
        const { 
            limit = 20, 
            offset = 0, 
            rating = null,
            verified_only = false,
            published_only = true 
        } = options;

        try {
            let query = `
                SELECT r.*, 
                       u.first_name, u.last_name,
                       CASE WHEN u.first_name IS NOT NULL 
                            THEN CONCAT(u.first_name, ' ', COALESCE(u.last_name, ''))
                            ELSE u.username 
                       END as customer_name,
                       p.name as product_name
                FROM reviews r
                JOIN users u ON r.customer_id = u.id
                JOIN products p ON r.product_id = p.id
                WHERE r.product_id = $1
            `;
            
            const values = [productId];
            let paramIndex = 2;

            if (published_only) {
                query += ` AND r.is_published = true`;
            }

            if (verified_only) {
                query += ` AND r.is_verified = true`;
            }

            if (rating) {
                query += ` AND r.rating = $${paramIndex}`;
                values.push(rating);
                paramIndex++;
            }

            query += ` ORDER BY r.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
            values.push(limit, offset);

            const result = await pool.query(query, values);
            return result.rows.map(row => ({
                ...new Review(row),
                customer_name: row.customer_name,
                product_name: row.product_name
            }));
        } catch (error) {
            throw new Error(`Error getting reviews: ${error.message}`);
        }
    }

    // ดึงรีวิวของลูกค้า
    static async getByCustomerId(customerId, options = {}) {
        const { limit = 20, offset = 0 } = options;

        try {
            const query = `
                SELECT r.*, p.name as product_name, p.image_url as product_image
                FROM reviews r
                JOIN products p ON r.product_id = p.id
                WHERE r.customer_id = $1
                ORDER BY r.created_at DESC
                LIMIT $2 OFFSET $3
            `;
            
            const result = await pool.query(query, [customerId, limit, offset]);
            return result.rows.map(row => ({
                ...new Review(row),
                product_name: row.product_name,
                product_image: row.product_image
            }));
        } catch (error) {
            throw new Error(`Error getting customer reviews: ${error.message}`);
        }
    }

    // คำนวณคะแนนเฉลี่ยของสินค้า
    static async getProductRating(productId) {
        try {
            const query = 'SELECT * FROM calculate_product_rating($1)';
            const result = await pool.query(query, [productId]);
            
            return {
                avg_rating: parseFloat(result.rows[0].avg_rating) || 0,
                total_reviews: parseInt(result.rows[0].total_reviews) || 0
            };
        } catch (error) {
            throw new Error(`Error calculating product rating: ${error.message}`);
        }
    }

    // ดึงสถิติรีวิวทั้งหมด
    static async getReviewStatistics(productId = null) {
        try {
            let query = `
                SELECT 
                    COUNT(*) as total_reviews,
                    AVG(rating) as avg_rating,
                    COUNT(CASE WHEN rating = 5 THEN 1 END) as five_star,
                    COUNT(CASE WHEN rating = 4 THEN 1 END) as four_star,
                    COUNT(CASE WHEN rating = 3 THEN 1 END) as three_star,
                    COUNT(CASE WHEN rating = 2 THEN 1 END) as two_star,
                    COUNT(CASE WHEN rating = 1 THEN 1 END) as one_star,
                    COUNT(CASE WHEN is_verified = true THEN 1 END) as verified_reviews
                FROM reviews
                WHERE is_published = true
            `;
            
            const values = [];
            if (productId) {
                query += ` AND product_id = $1`;
                values.push(productId);
            }

            const result = await pool.query(query, values);
            const stats = result.rows[0];
            
            return {
                total_reviews: parseInt(stats.total_reviews),
                avg_rating: parseFloat(stats.avg_rating) || 0,
                rating_distribution: {
                    5: parseInt(stats.five_star),
                    4: parseInt(stats.four_star),
                    3: parseInt(stats.three_star),
                    2: parseInt(stats.two_star),
                    1: parseInt(stats.one_star)
                },
                verified_reviews: parseInt(stats.verified_reviews)
            };
        } catch (error) {
            throw new Error(`Error getting review statistics: ${error.message}`);
        }
    }

    // ดึงรีวิวยอดนิยม (มี helpful_count สูง)
    static async getPopularReviews(productId, limit = 5) {
        try {
            const query = `
                SELECT r.*, 
                       u.first_name, u.last_name,
                       CASE WHEN u.first_name IS NOT NULL 
                            THEN CONCAT(u.first_name, ' ', COALESCE(u.last_name, ''))
                            ELSE u.username 
                       END as customer_name
                FROM reviews r
                JOIN users u ON r.customer_id = u.id
                WHERE r.product_id = $1 AND r.is_published = true
                ORDER BY r.helpful_count DESC, r.rating DESC, r.created_at DESC
                LIMIT $2
            `;
            
            const result = await pool.query(query, [productId, limit]);
            return result.rows.map(row => ({
                ...new Review(row),
                customer_name: row.customer_name
            }));
        } catch (error) {
            throw new Error(`Error getting popular reviews: ${error.message}`);
        }
    }

    // เพิ่ม helpful count
    static async markAsHelpful(reviewId, userId) {
        try {
            // ตรวจสอบว่าผู้ใช้เคย mark helpful แล้วหรือไม่
            const checkQuery = `
                SELECT id FROM review_helpful 
                WHERE review_id = $1 AND user_id = $2
            `;
            const checkResult = await pool.query(checkQuery, [reviewId, userId]);
            
            if (checkResult.rows.length > 0) {
                return false; // เคย mark แล้ว
            }

            // เพิ่ม record ใน review_helpful table (ต้องสร้างตารางนี้)
            await pool.query('BEGIN');
            
            await pool.query(
                'INSERT INTO review_helpful (review_id, user_id) VALUES ($1, $2)',
                [reviewId, userId]
            );
            
            await pool.query(
                'UPDATE reviews SET helpful_count = helpful_count + 1 WHERE id = $1',
                [reviewId]
            );
            
            await pool.query('COMMIT');
            return true;
        } catch (error) {
            await pool.query('ROLLBACK');
            throw new Error(`Error marking review as helpful: ${error.message}`);
        }
    }

    // อัปเดตรีวิว
    async update(updateData) {
        const allowedFields = ['rating', 'review_text', 'is_published'];
        const updates = [];
        const values = [];
        let paramIndex = 1;

        Object.keys(updateData).forEach(key => {
            if (allowedFields.includes(key)) {
                updates.push(`${key} = $${paramIndex}`);
                values.push(updateData[key]);
                paramIndex++;
            }
        });

        if (updates.length === 0) {
            throw new Error('No valid fields to update');
        }

        updates.push(`updated_at = NOW()`);
        values.push(this.id);

        try {
            const query = `
                UPDATE reviews 
                SET ${updates.join(', ')}
                WHERE id = $${paramIndex}
                RETURNING *
            `;

            const result = await pool.query(query, values);
            
            if (result.rows.length === 0) {
                throw new Error('Review not found');
            }

            Object.assign(this, result.rows[0]);
            return this;
        } catch (error) {
            throw new Error(`Error updating review: ${error.message}`);
        }
    }

    // ลบรีวิว
    static async delete(reviewId, customerId) {
        try {
            const query = 'DELETE FROM reviews WHERE id = $1 AND customer_id = $2';
            const result = await pool.query(query, [reviewId, customerId]);
            return result.rowCount > 0;
        } catch (error) {
            throw new Error(`Error deleting review: ${error.message}`);
        }
    }

    // ดึงรีวิวตาม ID
    static async getById(id) {
        try {
            const query = `
                SELECT r.*, 
                       u.first_name, u.last_name,
                       CASE WHEN u.first_name IS NOT NULL 
                            THEN CONCAT(u.first_name, ' ', COALESCE(u.last_name, ''))
                            ELSE u.username 
                       END as customer_name,
                       p.name as product_name
                FROM reviews r
                JOIN users u ON r.customer_id = u.id
                JOIN products p ON r.product_id = p.id
                WHERE r.id = $1
            `;
            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            const row = result.rows[0];
            return {
                ...new Review(row),
                customer_name: row.customer_name,
                product_name: row.product_name
            };
        } catch (error) {
            throw new Error(`Error getting review by ID: ${error.message}`);
        }
    }

    // ดึงรีวิวล่าสุด
    static async getRecentReviews(limit = 10) {
        try {
            const query = `
                SELECT r.*, 
                       u.first_name, u.last_name,
                       CASE WHEN u.first_name IS NOT NULL 
                            THEN CONCAT(u.first_name, ' ', COALESCE(u.last_name, ''))
                            ELSE u.username 
                       END as customer_name,
                       p.name as product_name,
                       p.image_url as product_image
                FROM reviews r
                JOIN users u ON r.customer_id = u.id
                JOIN products p ON r.product_id = p.id
                WHERE r.is_published = true
                ORDER BY r.created_at DESC
                LIMIT $1
            `;
            
            const result = await pool.query(query, [limit]);
            return result.rows.map(row => ({
                ...new Review(row),
                customer_name: row.customer_name,
                product_name: row.product_name,
                product_image: row.product_image
            }));
        } catch (error) {
            throw new Error(`Error getting recent reviews: ${error.message}`);
        }
    }

    // ตรวจสอบว่าลูกค้าสามารถรีวิวสินค้านี้ได้หรือไม่
    static async canReview(customerId, productId) {
        try {
            // ตรวจสอบว่าเคยซื้อสินค้านี้แล้วหรือไม่
            const purchaseQuery = `
                SELECT oi.id FROM order_items oi
                JOIN orders o ON oi.order_id = o.id
                WHERE o.customer_id = $1 AND oi.product_id = $2 AND o.status = 'completed'
            `;
            const purchaseResult = await pool.query(purchaseQuery, [customerId, productId]);
            
            if (purchaseResult.rows.length === 0) {
                return { canReview: false, reason: 'ยังไม่เคยซื้อสินค้านี้' };
            }

            // ตรวจสอบว่าเคยรีวิวแล้วหรือไม่
            const reviewQuery = `
                SELECT id FROM reviews 
                WHERE customer_id = $1 AND product_id = $2
            `;
            const reviewResult = await pool.query(reviewQuery, [customerId, productId]);
            
            if (reviewResult.rows.length > 0) {
                return { canReview: false, reason: 'เคยรีวิวสินค้านี้แล้ว' };
            }

            return { canReview: true };
        } catch (error) {
            throw new Error(`Error checking review eligibility: ${error.message}`);
        }
    }
}

module.exports = Review;
