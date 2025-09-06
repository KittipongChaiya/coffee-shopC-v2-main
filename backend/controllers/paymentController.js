const PaymentTransaction = require('../models/PaymentTransaction');
const { validationResult } = require('express-validator');

class PaymentController {
    // สร้างธุรกรรมการชำระเงินใหม่
    static async createTransaction(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'ข้อมูลไม่ถูกต้อง',
                    errors: errors.array()
                });
            }

            const {
                order_id, transaction_id, payment_method, payment_provider,
                amount, currency = 'THB', fee_amount = 0, gateway_response
            } = req.body;

            const transaction = await PaymentTransaction.create({
                order_id, transaction_id, payment_method, payment_provider,
                amount, currency, fee_amount, gateway_response
            });

            res.status(201).json({
                success: true,
                message: 'สร้างธุรกรรมการชำระเงินเรียบร้อย',
                data: transaction
            });
        } catch (error) {
            console.error('Error creating payment transaction:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการสร้างธุรกรรมการชำระเงิน',
                error: error.message
            });
        }
    }

    // อัปเดตสถานะการชำระเงิน
    static async updateTransactionStatus(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'ข้อมูลไม่ถูกต้อง',
                    errors: errors.array()
                });
            }

            const { transactionId } = req.params;
            const { status, gateway_response, failure_reason } = req.body;

            const transaction = await PaymentTransaction.updateStatus(
                transactionId, status, gateway_response, failure_reason
            );

            res.json({
                success: true,
                message: 'อัปเดตสถานะการชำระเงินเรียบร้อย',
                data: transaction
            });
        } catch (error) {
            console.error('Error updating payment status:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการอัปเดตสถานะการชำระเงิน',
                error: error.message
            });
        }
    }

    // ดึงธุรกรรมตาม Order ID
    static async getTransactionsByOrderId(req, res) {
        try {
            const { orderId } = req.params;
            const transactions = await PaymentTransaction.getByOrderId(orderId);

            res.json({
                success: true,
                data: transactions
            });
        } catch (error) {
            console.error('Error getting transactions by order ID:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงธุรกรรมการชำระเงิน',
                error: error.message
            });
        }
    }

    // ดึงธุรกรรมตาม Transaction ID
    static async getTransactionByTransactionId(req, res) {
        try {
            const { transactionId } = req.params;
            const transaction = await PaymentTransaction.getByTransactionId(transactionId);

            if (!transaction) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบธุรกรรมการชำระเงิน'
                });
            }

            res.json({
                success: true,
                data: transaction
            });
        } catch (error) {
            console.error('Error getting transaction by transaction ID:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงธุรกรรมการชำระเงิน',
                error: error.message
            });
        }
    }

    // ประมวลผลการคืนเงิน
    static async processRefund(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'ข้อมูลไม่ถูกต้อง',
                    errors: errors.array()
                });
            }

            const { transactionId } = req.params;
            const { refund_amount, reason } = req.body;

            const transaction = await PaymentTransaction.processRefund(
                transactionId, refund_amount, reason
            );

            res.json({
                success: true,
                message: 'ประมวลผลการคืนเงินเรียบร้อย',
                data: transaction
            });
        } catch (error) {
            console.error('Error processing refund:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการประมวลผลการคืนเงิน',
                error: error.message
            });
        }
    }

    // ดึงรายงานการชำระเงิน
    static async getPaymentReport(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'ข้อมูลไม่ถูกต้อง',
                    errors: errors.array()
                });
            }

            const { start_date, end_date, payment_method, status } = req.query;

            const report = await PaymentTransaction.getPaymentReport(
                start_date, end_date, { payment_method, status }
            );

            res.json({
                success: true,
                data: report
            });
        } catch (error) {
            console.error('Error getting payment report:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงรายงานการชำระเงิน',
                error: error.message
            });
        }
    }

    // ดึงสถิติการชำระเงิน
    static async getPaymentStatistics(req, res) {
        try {
            const { days = 30 } = req.query;
            const statistics = await PaymentTransaction.getPaymentStatistics(parseInt(days));

            res.json({
                success: true,
                data: statistics
            });
        } catch (error) {
            console.error('Error getting payment statistics:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสถิติการชำระเงิน',
                error: error.message
            });
        }
    }

    // ดึงธุรกรรมที่ล้มเหลว
    static async getFailedTransactions(req, res) {
        try {
            const { page = 1, limit = 50 } = req.query;
            const offset = (page - 1) * limit;

            const transactions = await PaymentTransaction.getFailedTransactions(
                parseInt(limit), parseInt(offset)
            );

            res.json({
                success: true,
                data: {
                    transactions,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: transactions.length
                    }
                }
            });
        } catch (error) {
            console.error('Error getting failed transactions:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงธุรกรรมที่ล้มเหลว',
                error: error.message
            });
        }
    }

    // ดึงธุรกรรมที่รอดำเนินการ
    static async getPendingTransactions(req, res) {
        try {
            const { limit = 50 } = req.query;
            const transactions = await PaymentTransaction.getPendingTransactions(parseInt(limit));

            res.json({
                success: true,
                data: transactions
            });
        } catch (error) {
            console.error('Error getting pending transactions:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงธุรกรรมที่รอดำเนินการ',
                error: error.message
            });
        }
    }

    // ตรวจสอบสถานะการชำระเงินจาก Gateway
    static async verifyWithGateway(req, res) {
        try {
            const { transactionId } = req.params;

            const transaction = await PaymentTransaction.verifyWithGateway(transactionId);

            res.json({
                success: true,
                message: 'ตรวจสอบสถานะการชำระเงินเรียบร้อย',
                data: transaction
            });
        } catch (error) {
            console.error('Error verifying transaction with gateway:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการตรวจสอบสถานะการชำระเงิน',
                error: error.message
            });
        }
    }

    // ดึงธุรกรรมตาม ID
    static async getTransactionById(req, res) {
        try {
            const { id } = req.params;
            const transaction = await PaymentTransaction.getById(id);

            if (!transaction) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบธุรกรรมการชำระเงิน'
                });
            }

            res.json({
                success: true,
                data: transaction
            });
        } catch (error) {
            console.error('Error getting transaction by ID:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงธุรกรรมการชำระเงิน',
                error: error.message
            });
        }
    }

    // อัปเดตธุรกรรม
    static async updateTransaction(req, res) {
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
            const updateData = req.body;

            const transaction = await PaymentTransaction.getById(id);
            if (!transaction) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบธุรกรรมการชำระเงิน'
                });
            }

            const updatedTransaction = await transaction.update(updateData);

            res.json({
                success: true,
                message: 'อัปเดตธุรกรรมการชำระเงินเรียบร้อย',
                data: updatedTransaction
            });
        } catch (error) {
            console.error('Error updating transaction:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการอัปเดตธุรกรรมการชำระเงิน',
                error: error.message
            });
        }
    }

    // Webhook สำหรับรับการแจ้งเตือนจาก Payment Gateway
    static async handleWebhook(req, res) {
        try {
            const { transaction_id, status, gateway_response } = req.body;

            // ตรวจสอบ signature หรือ authentication ของ webhook
            // (ในการใช้งานจริงต้องตรวจสอบ signature จาก gateway)

            const transaction = await PaymentTransaction.updateStatus(
                transaction_id, status, gateway_response
            );

            // ส่งการแจ้งเตือนให้ลูกค้า (ถ้าจำเป็น)
            if (status === 'completed') {
                // สร้างการแจ้งเตือนการชำระเงินสำเร็จ
                const Notification = require('../models/Notification');
                await Notification.createFromTemplate('payment_success', transaction.order_id, {
                    order_number: transaction.order_number,
                    amount: transaction.amount,
                    payment_method: transaction.payment_method
                });
            }

            res.json({
                success: true,
                message: 'ประมวลผล webhook เรียบร้อย'
            });
        } catch (error) {
            console.error('Error handling webhook:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการประมวลผล webhook',
                error: error.message
            });
        }
    }

    // สร้างลิงก์การชำระเงิน (สำหรับ Payment Gateway)
    static async createPaymentLink(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'ข้อมูลไม่ถูกต้อง',
                    errors: errors.array()
                });
            }

            const { order_id, amount, payment_method, return_url, cancel_url } = req.body;

            // สร้าง transaction_id แบบ unique
            const transaction_id = `TXN_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

            // สร้าง payment link (mock implementation)
            const payment_link = `https://payment-gateway.example.com/pay?transaction_id=${transaction_id}&amount=${amount}&method=${payment_method}`;

            // บันทึกธุรกรรมในฐานข้อมูล
            const transaction = await PaymentTransaction.create({
                order_id,
                transaction_id,
                payment_method,
                payment_provider: 'example_gateway',
                amount,
                currency: 'THB',
                fee_amount: amount * 0.025, // 2.5% fee
                gateway_response: {
                    payment_link,
                    return_url,
                    cancel_url
                }
            });

            res.status(201).json({
                success: true,
                message: 'สร้างลิงก์การชำระเงินเรียบร้อย',
                data: {
                    transaction_id,
                    payment_link,
                    expires_at: new Date(Date.now() + 30 * 60 * 1000) // 30 นาที
                }
            });
        } catch (error) {
            console.error('Error creating payment link:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการสร้างลิงก์การชำระเงิน',
                error: error.message
            });
        }
    }

    // ตรวจสอบสถานะการชำระเงิน
    static async checkPaymentStatus(req, res) {
        try {
            const { transactionId } = req.params;

            const transaction = await PaymentTransaction.getByTransactionId(transactionId);

            if (!transaction) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบธุรกรรมการชำระเงิน'
                });
            }

            res.json({
                success: true,
                data: {
                    transaction_id: transaction.transaction_id,
                    status: transaction.status,
                    amount: transaction.amount,
                    payment_method: transaction.payment_method,
                    processed_at: transaction.processed_at,
                    failure_reason: transaction.failure_reason
                }
            });
        } catch (error) {
            console.error('Error checking payment status:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการตรวจสอบสถานะการชำระเงิน',
                error: error.message
            });
        }
    }
}

module.exports = PaymentController;
