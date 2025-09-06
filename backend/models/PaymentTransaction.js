const pool = require('../config/database');

class PaymentTransaction {
    constructor(data) {
        this.id = data.id;
        this.order_id = data.order_id;
        this.transaction_id = data.transaction_id;
        this.payment_method = data.payment_method;
        this.payment_provider = data.payment_provider;
        this.amount = data.amount;
        this.currency = data.currency || 'THB';
        this.status = data.status || 'pending';
        this.gateway_response = data.gateway_response;
        this.fee_amount = data.fee_amount || 0;
        this.net_amount = data.net_amount;
        this.processed_at = data.processed_at;
        this.refunded_at = data.refunded_at;
        this.refund_amount = data.refund_amount || 0;
        this.failure_reason = data.failure_reason;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    // สร้างธุรกรรมการชำระเงินใหม่
    static async create(transactionData) {
        const {
            order_id, transaction_id, payment_method, payment_provider,
            amount, currency = 'THB', fee_amount = 0, gateway_response
        } = transactionData;

        const net_amount = amount - fee_amount;

        try {
            const query = `
                INSERT INTO payment_transactions (
                    order_id, transaction_id, payment_method, payment_provider,
                    amount, currency, fee_amount, net_amount, gateway_response
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
                RETURNING *
            `;
            
            const values = [
                order_id, transaction_id, payment_method, payment_provider,
                amount, currency, fee_amount, net_amount,
                gateway_response ? JSON.stringify(gateway_response) : null
            ];

            const result = await pool.query(query, values);
            return new PaymentTransaction(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating payment transaction: ${error.message}`);
        }
    }

    // อัปเดตสถานะการชำระเงิน
    static async updateStatus(transactionId, status, gatewayResponse = null, failureReason = null) {
        try {
            let query = `
                UPDATE payment_transactions 
                SET status = $2, updated_at = NOW()
            `;
            let values = [transactionId, status];
            let paramIndex = 3;

            if (status === 'completed') {
                query += `, processed_at = NOW()`;
            }

            if (gatewayResponse) {
                query += `, gateway_response = $${paramIndex}`;
                values.push(JSON.stringify(gatewayResponse));
                paramIndex++;
            }

            if (failureReason) {
                query += `, failure_reason = $${paramIndex}`;
                values.push(failureReason);
                paramIndex++;
            }

            query += ` WHERE transaction_id = $1 RETURNING *`;

            const result = await pool.query(query, values);
            
            if (result.rows.length === 0) {
                throw new Error('Transaction not found');
            }

            return new PaymentTransaction(result.rows[0]);
        } catch (error) {
            throw new Error(`Error updating payment status: ${error.message}`);
        }
    }

    // ดึงธุรกรรมตาม Order ID
    static async getByOrderId(orderId) {
        try {
            const query = 'SELECT * FROM payment_transactions WHERE order_id = $1 ORDER BY created_at DESC';
            const result = await pool.query(query, [orderId]);
            return result.rows.map(row => new PaymentTransaction(row));
        } catch (error) {
            throw new Error(`Error getting payment transactions: ${error.message}`);
        }
    }

    // ดึงธุรกรรมตาม Transaction ID
    static async getByTransactionId(transactionId) {
        try {
            const query = 'SELECT * FROM payment_transactions WHERE transaction_id = $1';
            const result = await pool.query(query, [transactionId]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            return new PaymentTransaction(result.rows[0]);
        } catch (error) {
            throw new Error(`Error getting payment transaction: ${error.message}`);
        }
    }

    // ประมวลผลการคืนเงิน
    static async processRefund(transactionId, refundAmount, reason = null) {
        try {
            await pool.query('BEGIN');

            // อัปเดตธุรกรรม
            const updateQuery = `
                UPDATE payment_transactions 
                SET status = 'refunded', refund_amount = $2, refunded_at = NOW(), 
                    failure_reason = $3, updated_at = NOW()
                WHERE transaction_id = $1
                RETURNING *
            `;
            
            const result = await pool.query(updateQuery, [transactionId, refundAmount, reason]);
            
            if (result.rows.length === 0) {
                throw new Error('Transaction not found');
            }

            const transaction = new PaymentTransaction(result.rows[0]);

            // อัปเดตสถานะออเดอร์
            await pool.query(
                'UPDATE orders SET status = $1 WHERE id = $2',
                ['cancelled', transaction.order_id]
            );

            await pool.query('COMMIT');
            return transaction;
        } catch (error) {
            await pool.query('ROLLBACK');
            throw new Error(`Error processing refund: ${error.message}`);
        }
    }

    // ดึงรายงานการชำระเงิน
    static async getPaymentReport(startDate, endDate, options = {}) {
        const { payment_method = null, status = null } = options;

        try {
            let query = `
                SELECT 
                    DATE(pt.created_at) as payment_date,
                    pt.payment_method,
                    pt.status,
                    COUNT(*) as transaction_count,
                    SUM(pt.amount) as total_amount,
                    SUM(pt.fee_amount) as total_fees,
                    SUM(pt.net_amount) as total_net,
                    AVG(pt.amount) as avg_amount
                FROM payment_transactions pt
                WHERE pt.created_at >= $1 AND pt.created_at <= $2
            `;
            
            const values = [startDate, endDate];
            let paramIndex = 3;

            if (payment_method) {
                query += ` AND pt.payment_method = $${paramIndex}`;
                values.push(payment_method);
                paramIndex++;
            }

            if (status) {
                query += ` AND pt.status = $${paramIndex}`;
                values.push(status);
                paramIndex++;
            }

            query += ` GROUP BY DATE(pt.created_at), pt.payment_method, pt.status ORDER BY payment_date DESC`;

            const result = await pool.query(query, values);
            return result.rows;
        } catch (error) {
            throw new Error(`Error getting payment report: ${error.message}`);
        }
    }

    // ดึงสถิติการชำระเงิน
    static async getPaymentStatistics(days = 30) {
        try {
            const query = `
                SELECT 
                    COUNT(*) as total_transactions,
                    COUNT(CASE WHEN status = 'completed' THEN 1 END) as successful_transactions,
                    COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_transactions,
                    COUNT(CASE WHEN status = 'refunded' THEN 1 END) as refunded_transactions,
                    SUM(CASE WHEN status = 'completed' THEN amount ELSE 0 END) as total_revenue,
                    SUM(CASE WHEN status = 'completed' THEN fee_amount ELSE 0 END) as total_fees,
                    SUM(CASE WHEN status = 'completed' THEN net_amount ELSE 0 END) as total_net_revenue,
                    AVG(CASE WHEN status = 'completed' THEN amount ELSE NULL END) as avg_transaction_amount,
                    COUNT(CASE WHEN payment_method = 'credit_card' THEN 1 END) as credit_card_count,
                    COUNT(CASE WHEN payment_method = 'e_wallet' THEN 1 END) as e_wallet_count,
                    COUNT(CASE WHEN payment_method = 'bank_transfer' THEN 1 END) as bank_transfer_count,
                    COUNT(CASE WHEN payment_method = 'cash' THEN 1 END) as cash_count
                FROM payment_transactions 
                WHERE created_at >= NOW() - INTERVAL '${days} days'
            `;
            
            const result = await pool.query(query);
            const stats = result.rows[0];
            
            return {
                total_transactions: parseInt(stats.total_transactions),
                successful_transactions: parseInt(stats.successful_transactions),
                failed_transactions: parseInt(stats.failed_transactions),
                refunded_transactions: parseInt(stats.refunded_transactions),
                success_rate: stats.total_transactions > 0 ? 
                    (stats.successful_transactions / stats.total_transactions * 100).toFixed(2) : 0,
                total_revenue: parseFloat(stats.total_revenue) || 0,
                total_fees: parseFloat(stats.total_fees) || 0,
                total_net_revenue: parseFloat(stats.total_net_revenue) || 0,
                avg_transaction_amount: parseFloat(stats.avg_transaction_amount) || 0,
                payment_methods: {
                    credit_card: parseInt(stats.credit_card_count),
                    e_wallet: parseInt(stats.e_wallet_count),
                    bank_transfer: parseInt(stats.bank_transfer_count),
                    cash: parseInt(stats.cash_count)
                }
            };
        } catch (error) {
            throw new Error(`Error getting payment statistics: ${error.message}`);
        }
    }

    // ดึงธุรกรรมที่ล้มเหลว
    static async getFailedTransactions(limit = 50, offset = 0) {
        try {
            const query = `
                SELECT pt.*, o.order_number, u.email as customer_email
                FROM payment_transactions pt
                JOIN orders o ON pt.order_id = o.id
                JOIN users u ON o.customer_id = u.id
                WHERE pt.status = 'failed'
                ORDER BY pt.created_at DESC
                LIMIT $1 OFFSET $2
            `;
            
            const result = await pool.query(query, [limit, offset]);
            return result.rows.map(row => ({
                ...new PaymentTransaction(row),
                order_number: row.order_number,
                customer_email: row.customer_email
            }));
        } catch (error) {
            throw new Error(`Error getting failed transactions: ${error.message}`);
        }
    }

    // ดึงธุรกรรมที่รอดำเนินการ
    static async getPendingTransactions(limit = 50) {
        try {
            const query = `
                SELECT pt.*, o.order_number
                FROM payment_transactions pt
                JOIN orders o ON pt.order_id = o.id
                WHERE pt.status IN ('pending', 'processing')
                AND pt.created_at < NOW() - INTERVAL '5 minutes'
                ORDER BY pt.created_at ASC
                LIMIT $1
            `;
            
            const result = await pool.query(query, [limit]);
            return result.rows.map(row => ({
                ...new PaymentTransaction(row),
                order_number: row.order_number
            }));
        } catch (error) {
            throw new Error(`Error getting pending transactions: ${error.message}`);
        }
    }

    // ตรวจสอบสถานะการชำระเงินจาก Gateway
    static async verifyWithGateway(transactionId) {
        // ฟังก์ชันนี้จะต้องเชื่อมต่อกับ Payment Gateway จริง
        // ตัวอย่างนี้เป็นเพียง mock implementation
        try {
            const transaction = await this.getByTransactionId(transactionId);
            if (!transaction) {
                throw new Error('Transaction not found');
            }

            // Mock verification - ในการใช้งานจริงจะต้องเรียก API ของ Gateway
            const isVerified = Math.random() > 0.1; // 90% success rate for demo
            
            if (isVerified) {
                return await this.updateStatus(transactionId, 'completed', {
                    verified_at: new Date().toISOString(),
                    gateway_status: 'success'
                });
            } else {
                return await this.updateStatus(transactionId, 'failed', null, 'Gateway verification failed');
            }
        } catch (error) {
            throw new Error(`Error verifying transaction with gateway: ${error.message}`);
        }
    }

    // ดึงธุรกรรมตาม ID
    static async getById(id) {
        try {
            const query = 'SELECT * FROM payment_transactions WHERE id = $1';
            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            return new PaymentTransaction(result.rows[0]);
        } catch (error) {
            throw new Error(`Error getting payment transaction by ID: ${error.message}`);
        }
    }

    // อัปเดตธุรกรรม
    async update(updateData) {
        const allowedFields = ['status', 'gateway_response', 'failure_reason', 'processed_at'];
        const updates = [];
        const values = [];
        let paramIndex = 1;

        Object.keys(updateData).forEach(key => {
            if (allowedFields.includes(key)) {
                updates.push(`${key} = $${paramIndex}`);
                values.push(key === 'gateway_response' ? JSON.stringify(updateData[key]) : updateData[key]);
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
                UPDATE payment_transactions 
                SET ${updates.join(', ')}
                WHERE id = $${paramIndex}
                RETURNING *
            `;

            const result = await pool.query(query, values);
            
            if (result.rows.length === 0) {
                throw new Error('Payment transaction not found');
            }

            Object.assign(this, result.rows[0]);
            return this;
        } catch (error) {
            throw new Error(`Error updating payment transaction: ${error.message}`);
        }
    }
}

module.exports = PaymentTransaction;
