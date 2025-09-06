const pool = require('../config/database');

class PointTransaction {
    constructor(data = {}) {
        this.id = data.id;
        this.customer_id = data.customer_id;
        this.order_id = data.order_id;
        this.promotion_id = data.promotion_id;
        this.points = data.points;
        this.transaction_type = data.transaction_type;
        this.description = data.description;
        this.reference_number = data.reference_number;
        this.expires_at = data.expires_at;
        this.is_expired = data.is_expired || false;
        this.created_at = data.created_at;
    }

    // Create point transaction
    static async create(transactionData) {
        try {
            const {
                customer_id,
                order_id,
                promotion_id,
                points,
                transaction_type,
                description,
                reference_number,
                expires_at
            } = transactionData;

            const query = `
                INSERT INTO point_transactions (
                    customer_id, order_id, promotion_id, points, transaction_type, 
                    description, reference_number, expires_at
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                RETURNING *
            `;

            const values = [
                customer_id, order_id, promotion_id, points, transaction_type,
                description, reference_number, expires_at
            ];

            const result = await pool.query(query, values);
            return new PointTransaction(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating point transaction: ${error.message}`);
        }
    }

    // Get point transactions by customer ID
    static async findByCustomerId(customerId, options = {}) {
        try {
            const {
                page = 1,
                limit = 20,
                transaction_type,
                start_date,
                end_date
            } = options;

            const offset = (page - 1) * limit;
            let whereClause = 'WHERE pt.customer_id = $1';
            const values = [customerId];
            let paramCount = 2;

            if (transaction_type) {
                whereClause += ` AND pt.transaction_type = $${paramCount}`;
                values.push(transaction_type);
                paramCount++;
            }

            if (start_date) {
                whereClause += ` AND pt.created_at >= $${paramCount}`;
                values.push(start_date);
                paramCount++;
            }

            if (end_date) {
                whereClause += ` AND pt.created_at <= $${paramCount}`;
                values.push(end_date);
                paramCount++;
            }

            const query = `
                SELECT 
                    pt.*,
                    o.order_number,
                    pr.name as promotion_name,
                    COUNT(*) OVER() as total_count
                FROM point_transactions pt
                LEFT JOIN orders o ON pt.order_id = o.id
                LEFT JOIN promotions pr ON pt.promotion_id = pr.id
                ${whereClause}
                ORDER BY pt.created_at DESC
                LIMIT $${paramCount} OFFSET $${paramCount + 1}
            `;

            values.push(limit, offset);
            const result = await pool.query(query, values);

            const transactions = result.rows.map(row => ({
                ...new PointTransaction(row),
                order_number: row.order_number,
                promotion_name: row.promotion_name
            }));

            return {
                transactions,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total: result.rows.length > 0 ? parseInt(result.rows[0].total_count) : 0,
                    pages: result.rows.length > 0 ? Math.ceil(result.rows[0].total_count / limit) : 0
                }
            };
        } catch (error) {
            throw new Error(`Error finding point transactions: ${error.message}`);
        }
    }

    // Get point transaction by ID
    static async findById(id) {
        try {
            const query = `
                SELECT 
                    pt.*,
                    o.order_number,
                    pr.name as promotion_name,
                    cp.user_id,
                    u.username, u.email, u.first_name, u.last_name
                FROM point_transactions pt
                LEFT JOIN orders o ON pt.order_id = o.id
                LEFT JOIN promotions pr ON pt.promotion_id = pr.id
                LEFT JOIN customer_profiles cp ON pt.customer_id = cp.id
                LEFT JOIN users u ON cp.user_id = u.id
                WHERE pt.id = $1
            `;

            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }

            const row = result.rows[0];
            return {
                ...new PointTransaction(row),
                order_number: row.order_number,
                promotion_name: row.promotion_name,
                customer: {
                    user_id: row.user_id,
                    username: row.username,
                    email: row.email,
                    first_name: row.first_name,
                    last_name: row.last_name
                }
            };
        } catch (error) {
            throw new Error(`Error finding point transaction: ${error.message}`);
        }
    }

    // Redeem points
    static async redeemPoints(customerId, points, description, orderId = null) {
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');

            // Check if customer has enough points
            const customerQuery = 'SELECT points FROM customer_profiles WHERE id = $1';
            const customerResult = await client.query(customerQuery, [customerId]);
            
            if (customerResult.rows.length === 0) {
                throw new Error('Customer not found');
            }

            const currentPoints = customerResult.rows[0].points;
            if (currentPoints < points) {
                throw new Error('Insufficient points');
            }

            // Deduct points from customer profile
            const updateQuery = `
                UPDATE customer_profiles 
                SET points = points - $1, updated_at = CURRENT_TIMESTAMP
                WHERE id = $2
                RETURNING points
            `;
            await client.query(updateQuery, [points, customerId]);

            // Create redemption transaction
            const transactionQuery = `
                INSERT INTO point_transactions (
                    customer_id, order_id, points, transaction_type, description, reference_number
                ) VALUES ($1, $2, $3, 'redeem', $4, $5)
                RETURNING *
            `;

            const referenceNumber = `REDEEM_${Date.now()}_${customerId}`;
            const transactionResult = await client.query(transactionQuery, [
                customerId, orderId, -points, description, referenceNumber
            ]);

            await client.query('COMMIT');
            return new PointTransaction(transactionResult.rows[0]);
        } catch (error) {
            await client.query('ROLLBACK');
            throw new Error(`Error redeeming points: ${error.message}`);
        } finally {
            client.release();
        }
    }

    // Award bonus points
    static async awardBonusPoints(customerId, points, description, promotionId = null) {
        const client = await pool.connect();
        
        try {
            await client.query('BEGIN');

            // Add points to customer profile
            const updateQuery = `
                UPDATE customer_profiles 
                SET points = points + $1, 
                    total_points_earned = total_points_earned + $1,
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $2
                RETURNING points
            `;
            await client.query(updateQuery, [points, customerId]);

            // Create bonus transaction
            const transactionQuery = `
                INSERT INTO point_transactions (
                    customer_id, promotion_id, points, transaction_type, description, reference_number
                ) VALUES ($1, $2, $3, 'bonus', $4, $5)
                RETURNING *
            `;

            const referenceNumber = `BONUS_${Date.now()}_${customerId}`;
            const transactionResult = await client.query(transactionQuery, [
                customerId, promotionId, points, description, referenceNumber
            ]);

            await client.query('COMMIT');
            return new PointTransaction(transactionResult.rows[0]);
        } catch (error) {
            await client.query('ROLLBACK');
            throw new Error(`Error awarding bonus points: ${error.message}`);
        } finally {
            client.release();
        }
    }

    // Get point balance for customer
    static async getPointBalance(customerId) {
        try {
            const query = `
                SELECT 
                    points,
                    total_points_earned,
                    (
                        SELECT COALESCE(SUM(points), 0) 
                        FROM point_transactions 
                        WHERE customer_id = $1 AND transaction_type = 'earn' AND is_expired = false
                    ) as active_earned_points,
                    (
                        SELECT COALESCE(SUM(ABS(points)), 0) 
                        FROM point_transactions 
                        WHERE customer_id = $1 AND transaction_type = 'redeem'
                    ) as total_redeemed_points,
                    (
                        SELECT COALESCE(SUM(ABS(points)), 0) 
                        FROM point_transactions 
                        WHERE customer_id = $1 AND transaction_type = 'expire'
                    ) as total_expired_points
                FROM customer_profiles 
                WHERE id = $1
            `;

            const result = await pool.query(query, [customerId]);
            
            if (result.rows.length === 0) {
                return null;
            }

            return result.rows[0];
        } catch (error) {
            throw new Error(`Error getting point balance: ${error.message}`);
        }
    }

    // Get points expiring soon
    static async getExpiringPoints(customerId, days = 30) {
        try {
            const query = `
                SELECT 
                    pt.*,
                    o.order_number
                FROM point_transactions pt
                LEFT JOIN orders o ON pt.order_id = o.id
                WHERE pt.customer_id = $1 
                AND pt.transaction_type = 'earn'
                AND pt.is_expired = false
                AND pt.expires_at IS NOT NULL
                AND pt.expires_at <= CURRENT_TIMESTAMP + INTERVAL '${days} days'
                ORDER BY pt.expires_at ASC
            `;

            const result = await pool.query(query, [customerId]);

            return result.rows.map(row => ({
                ...new PointTransaction(row),
                order_number: row.order_number,
                days_until_expiry: Math.ceil((new Date(row.expires_at) - new Date()) / (1000 * 60 * 60 * 24))
            }));
        } catch (error) {
            throw new Error(`Error getting expiring points: ${error.message}`);
        }
    }

    // Get point transaction summary
    static async getTransactionSummary(customerId, period = '30 days') {
        try {
            const query = `
                SELECT 
                    transaction_type,
                    COUNT(*) as transaction_count,
                    COALESCE(SUM(ABS(points)), 0) as total_points
                FROM point_transactions
                WHERE customer_id = $1 
                AND created_at >= CURRENT_TIMESTAMP - INTERVAL '${period}'
                GROUP BY transaction_type
                ORDER BY transaction_type
            `;

            const result = await pool.query(query, [customerId]);
            
            const summary = {
                earn: { count: 0, points: 0 },
                redeem: { count: 0, points: 0 },
                bonus: { count: 0, points: 0 },
                expire: { count: 0, points: 0 },
                refund: { count: 0, points: 0 }
            };

            result.rows.forEach(row => {
                summary[row.transaction_type] = {
                    count: parseInt(row.transaction_count),
                    points: parseFloat(row.total_points)
                };
            });

            return summary;
        } catch (error) {
            throw new Error(`Error getting transaction summary: ${error.message}`);
        }
    }

    // Expire points (called by scheduled job)
    static async expirePoints() {
        try {
            const query = 'SELECT expire_points()';
            const result = await pool.query(query);
            return result.rows[0].expire_points;
        } catch (error) {
            throw new Error(`Error expiring points: ${error.message}`);
        }
    }

    // Get all transactions with filters
    static async findAll(options = {}) {
        try {
            const {
                page = 1,
                limit = 20,
                transaction_type,
                customer_id,
                start_date,
                end_date,
                sort_by = 'created_at',
                sort_order = 'DESC'
            } = options;

            const offset = (page - 1) * limit;
            let whereClause = '';
            const values = [];
            let paramCount = 1;

            const conditions = [];

            if (transaction_type) {
                conditions.push(`pt.transaction_type = $${paramCount}`);
                values.push(transaction_type);
                paramCount++;
            }

            if (customer_id) {
                conditions.push(`pt.customer_id = $${paramCount}`);
                values.push(customer_id);
                paramCount++;
            }

            if (start_date) {
                conditions.push(`pt.created_at >= $${paramCount}`);
                values.push(start_date);
                paramCount++;
            }

            if (end_date) {
                conditions.push(`pt.created_at <= $${paramCount}`);
                values.push(end_date);
                paramCount++;
            }

            if (conditions.length > 0) {
                whereClause = 'WHERE ' + conditions.join(' AND ');
            }

            const query = `
                SELECT 
                    pt.*,
                    o.order_number,
                    pr.name as promotion_name,
                    u.username, u.email, u.first_name, u.last_name,
                    COUNT(*) OVER() as total_count
                FROM point_transactions pt
                LEFT JOIN orders o ON pt.order_id = o.id
                LEFT JOIN promotions pr ON pt.promotion_id = pr.id
                LEFT JOIN customer_profiles cp ON pt.customer_id = cp.id
                LEFT JOIN users u ON cp.user_id = u.id
                ${whereClause}
                ORDER BY pt.${sort_by} ${sort_order}
                LIMIT $${paramCount} OFFSET $${paramCount + 1}
            `;

            values.push(limit, offset);
            const result = await pool.query(query, values);

            const transactions = result.rows.map(row => ({
                ...new PointTransaction(row),
                order_number: row.order_number,
                promotion_name: row.promotion_name,
                customer: {
                    username: row.username,
                    email: row.email,
                    first_name: row.first_name,
                    last_name: row.last_name
                }
            }));

            return {
                transactions,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total: result.rows.length > 0 ? parseInt(result.rows[0].total_count) : 0,
                    pages: result.rows.length > 0 ? Math.ceil(result.rows[0].total_count / limit) : 0
                }
            };
        } catch (error) {
            throw new Error(`Error finding point transactions: ${error.message}`);
        }
    }

    // Validate transaction data
    static validateTransactionData(data) {
        const errors = [];

        if (!data.customer_id) {
            errors.push('Customer ID is required');
        }

        if (!data.points || data.points === 0) {
            errors.push('Points amount is required and cannot be zero');
        }

        if (!data.transaction_type) {
            errors.push('Transaction type is required');
        }

        if (!['earn', 'redeem', 'expire', 'bonus', 'refund'].includes(data.transaction_type)) {
            errors.push('Invalid transaction type');
        }

        if (!data.description) {
            errors.push('Description is required');
        }

        // Validate point sign based on transaction type
        if (['earn', 'bonus', 'refund'].includes(data.transaction_type) && data.points < 0) {
            errors.push(`${data.transaction_type} transactions must have positive points`);
        }

        if (['redeem', 'expire'].includes(data.transaction_type) && data.points > 0) {
            errors.push(`${data.transaction_type} transactions must have negative points`);
        }

        return errors;
    }
}

module.exports = PointTransaction;
