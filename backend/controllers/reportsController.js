const SalesReport = require('../models/SalesReport');
const StockAlert = require('../models/StockAlert');

class ReportsController {
    // Generate daily sales summary
    static async generateDailySummary(req, res) {
        try {
            const { date } = req.body;
            const targetDate = date || new Date().toISOString().split('T')[0];

            const success = await SalesReport.generateDailySummary(targetDate);

            if (success) {
                const summary = await SalesReport.getDailySummary(targetDate);
                res.json({
                    success: true,
                    message: 'สร้างสรุปยอดขายรายวันสำเร็จ',
                    data: summary ? summary.toJSON() : null
                });
            } else {
                res.status(400).json({
                    success: false,
                    message: 'ไม่สามารถสร้างสรุปยอดขายได้'
                });
            }
        } catch (error) {
            console.error('Generate daily summary error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการสร้างสรุปยอดขาย',
                error: error.message
            });
        }
    }

    // Get daily sales summary
    static async getDailySummary(req, res) {
        try {
            const { date } = req.params;
            const summary = await SalesReport.getDailySummary(date);

            if (!summary) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบข้อมูลสรุปยอดขายสำหรับวันที่ระบุ'
                });
            }

            res.json({
                success: true,
                data: summary.toJSON()
            });
        } catch (error) {
            console.error('Get daily summary error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสรุปยอดขายรายวัน',
                error: error.message
            });
        }
    }

    // Get sales summary by date range
    static async getSalesByDateRange(req, res) {
        try {
            const { start_date, end_date } = req.query;

            if (!start_date || !end_date) {
                return res.status(400).json({
                    success: false,
                    message: 'กรุณาระบุวันที่เริ่มต้นและสิ้นสุด'
                });
            }

            const summaries = await SalesReport.getSummaryByDateRange(start_date, end_date);

            res.json({
                success: true,
                data: summaries.map(summary => summary.toJSON())
            });
        } catch (error) {
            console.error('Get sales by date range error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงยอดขายตามช่วงวันที่',
                error: error.message
            });
        }
    }

    // Get monthly sales summary
    static async getMonthlySummary(req, res) {
        try {
            const { year, month } = req.params;

            if (!year || !month) {
                return res.status(400).json({
                    success: false,
                    message: 'กรุณาระบุปีและเดือน'
                });
            }

            const summary = await SalesReport.getMonthlySummary(parseInt(year), parseInt(month));

            if (!summary) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบข้อมูลสรุปยอดขายสำหรับเดือนที่ระบุ'
                });
            }

            res.json({
                success: true,
                data: summary
            });
        } catch (error) {
            console.error('Get monthly summary error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสรุปยอดขายรายเดือน',
                error: error.message
            });
        }
    }

    // Get yearly sales summary
    static async getYearlySummary(req, res) {
        try {
            const { year } = req.params;

            if (!year) {
                return res.status(400).json({
                    success: false,
                    message: 'กรุณาระบุปี'
                });
            }

            const summary = await SalesReport.getYearlySummary(parseInt(year));

            if (!summary) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบข้อมูลสรุปยอดขายสำหรับปีที่ระบุ'
                });
            }

            res.json({
                success: true,
                data: summary
            });
        } catch (error) {
            console.error('Get yearly summary error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสรุปยอดขายรายปี',
                error: error.message
            });
        }
    }

    // Get product sales summary
    static async getProductSalesSummary(req, res) {
        try {
            const {
                product_id,
                category_id,
                date_from,
                date_to,
                sort_by = 'total_revenue',
                sort_order = 'DESC',
                limit = 20
            } = req.query;

            const filters = {
                product_id,
                category_id,
                date_from,
                date_to,
                sort_by,
                sort_order,
                limit: parseInt(limit)
            };

            const productSummary = await SalesReport.getProductSalesSummary(filters);

            res.json({
                success: true,
                data: productSummary
            });
        } catch (error) {
            console.error('Get product sales summary error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสรุปยอดขายตามสินค้า',
                error: error.message
            });
        }
    }

    // Get top selling products
    static async getTopSellingProducts(req, res) {
        try {
            const { limit = 10, start_date, end_date } = req.query;

            let dateRange = null;
            if (start_date && end_date) {
                dateRange = { start: start_date, end: end_date };
            }

            const topProducts = await SalesReport.getTopSellingProducts(parseInt(limit), dateRange);

            res.json({
                success: true,
                data: topProducts
            });
        } catch (error) {
            console.error('Get top selling products error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสินค้าขายดี',
                error: error.message
            });
        }
    }

    // Get sales trends
    static async getSalesTrends(req, res) {
        try {
            const { period = 'daily', limit = 30 } = req.query;

            const validPeriods = ['daily', 'weekly', 'monthly'];
            if (!validPeriods.includes(period)) {
                return res.status(400).json({
                    success: false,
                    message: 'ช่วงเวลาไม่ถูกต้อง (daily, weekly, monthly)'
                });
            }

            const trends = await SalesReport.getSalesTrends(period, parseInt(limit));

            res.json({
                success: true,
                data: trends
            });
        } catch (error) {
            console.error('Get sales trends error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงแนวโน้มยอดขาย',
                error: error.message
            });
        }
    }

    // Get customer analytics
    static async getCustomerAnalytics(req, res) {
        try {
            const { start_date, end_date } = req.query;

            let dateRange = null;
            if (start_date && end_date) {
                dateRange = { start: start_date, end: end_date };
            }

            const analytics = await SalesReport.getCustomerAnalytics(dateRange);

            res.json({
                success: true,
                data: analytics
            });
        } catch (error) {
            console.error('Get customer analytics error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลวิเคราะห์ลูกค้า',
                error: error.message
            });
        }
    }

    // Get revenue by category
    static async getRevenueByCategory(req, res) {
        try {
            const { start_date, end_date } = req.query;

            let dateRange = null;
            if (start_date && end_date) {
                dateRange = { start: start_date, end: end_date };
            }

            const categoryRevenue = await SalesReport.getRevenueByCategory(dateRange);

            res.json({
                success: true,
                data: categoryRevenue
            });
        } catch (error) {
            console.error('Get revenue by category error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงยอดขายตามหมวดหมู่',
                error: error.message
            });
        }
    }

    // Get dashboard summary
    static async getDashboardSummary(req, res) {
        try {
            const { start_date, end_date } = req.query;

            let dateRange = null;
            if (start_date && end_date) {
                dateRange = { start: start_date, end: end_date };
            }

            const dashboardData = await SalesReport.getDashboardSummary(dateRange);

            res.json({
                success: true,
                data: dashboardData
            });
        } catch (error) {
            console.error('Get dashboard summary error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลแดชบอร์ด',
                error: error.message
            });
        }
    }

    // Get stock alerts
    static async getStockAlerts(req, res) {
        try {
            const {
                alert_type,
                severity,
                is_read,
                is_resolved,
                product_id,
                sort_by = 'created_at',
                sort_order = 'DESC',
                page = 1,
                limit = 20
            } = req.query;

            const offset = (page - 1) * limit;
            
            const filters = {
                alert_type,
                severity,
                is_read: is_read !== undefined ? is_read === 'true' : undefined,
                is_resolved: is_resolved !== undefined ? is_resolved === 'true' : undefined,
                product_id,
                sort_by,
                sort_order,
                limit: parseInt(limit),
                offset: parseInt(offset)
            };

            const alerts = await StockAlert.findAll(filters);
            const statistics = await StockAlert.getStatistics();

            res.json({
                success: true,
                data: {
                    alerts: alerts.map(alert => alert.toJSON()),
                    statistics,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: alerts.length
                    }
                }
            });
        } catch (error) {
            console.error('Get stock alerts error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงการแจ้งเตือนสต็อก',
                error: error.message
            });
        }
    }

    // Get unread alerts
    static async getUnreadAlerts(req, res) {
        try {
            const { limit } = req.query;
            const alerts = await StockAlert.getUnread(limit ? parseInt(limit) : null);

            res.json({
                success: true,
                data: alerts.map(alert => alert.toJSON())
            });
        } catch (error) {
            console.error('Get unread alerts error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงการแจ้งเตือนที่ยังไม่ได้อ่าน',
                error: error.message
            });
        }
    }

    // Get critical alerts
    static async getCriticalAlerts(req, res) {
        try {
            const { limit } = req.query;
            const alerts = await StockAlert.getCritical(limit ? parseInt(limit) : null);

            res.json({
                success: true,
                data: alerts.map(alert => alert.toJSON())
            });
        } catch (error) {
            console.error('Get critical alerts error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงการแจ้งเตือนสำคัญ',
                error: error.message
            });
        }
    }

    // Mark alert as read
    static async markAlertAsRead(req, res) {
        try {
            const { id } = req.params;
            
            const alert = await StockAlert.findById(id);
            if (!alert) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบการแจ้งเตือน'
                });
            }

            const success = await alert.markAsRead(req.user?.id);

            if (success) {
                res.json({
                    success: true,
                    message: 'ทำเครื่องหมายอ่านแล้วสำเร็จ',
                    data: alert.toJSON()
                });
            } else {
                res.status(400).json({
                    success: false,
                    message: 'ไม่สามารถทำเครื่องหมายอ่านแล้วได้'
                });
            }
        } catch (error) {
            console.error('Mark alert as read error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการทำเครื่องหมายอ่านแล้ว',
                error: error.message
            });
        }
    }

    // Resolve alert
    static async resolveAlert(req, res) {
        try {
            const { id } = req.params;
            const { reason } = req.body;
            
            const alert = await StockAlert.findById(id);
            if (!alert) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบการแจ้งเตือน'
                });
            }

            const success = await alert.resolve(req.user?.id, reason);

            if (success) {
                res.json({
                    success: true,
                    message: 'แก้ไขการแจ้งเตือนสำเร็จ',
                    data: alert.toJSON()
                });
            } else {
                res.status(400).json({
                    success: false,
                    message: 'ไม่สามารถแก้ไขการแจ้งเตือนได้'
                });
            }
        } catch (error) {
            console.error('Resolve alert error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการแก้ไขการแจ้งเตือน',
                error: error.message
            });
        }
    }

    // Mark multiple alerts as read
    static async markMultipleAlertsAsRead(req, res) {
        try {
            const { alert_ids } = req.body;

            if (!alert_ids || !Array.isArray(alert_ids) || alert_ids.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'กรุณาระบุรายการการแจ้งเตือน'
                });
            }

            const updatedIds = await StockAlert.markMultipleAsRead(alert_ids, req.user?.id);

            res.json({
                success: true,
                message: `ทำเครื่องหมายอ่านแล้ว ${updatedIds.length} รายการ`,
                data: { updated_ids: updatedIds }
            });
        } catch (error) {
            console.error('Mark multiple alerts as read error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการทำเครื่องหมายอ่านแล้วหลายรายการ',
                error: error.message
            });
        }
    }

    // Resolve multiple alerts
    static async resolveMultipleAlerts(req, res) {
        try {
            const { alert_ids, reason } = req.body;

            if (!alert_ids || !Array.isArray(alert_ids) || alert_ids.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'กรุณาระบุรายการการแจ้งเตือน'
                });
            }

            const resolvedIds = await StockAlert.resolveMultiple(alert_ids, req.user?.id, reason);

            res.json({
                success: true,
                message: `แก้ไขการแจ้งเตือน ${resolvedIds.length} รายการสำเร็จ`,
                data: { resolved_ids: resolvedIds }
            });
        } catch (error) {
            console.error('Resolve multiple alerts error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการแก้ไขการแจ้งเตือนหลายรายการ',
                error: error.message
            });
        }
    }

    // Check and create low stock alerts
    static async checkLowStockAlerts(req, res) {
        try {
            const alertCount = await StockAlert.checkLowStockAlerts();

            res.json({
                success: true,
                message: `ตรวจสอบและสร้างการแจ้งเตือน ${alertCount} รายการ`,
                data: { alert_count: alertCount }
            });
        } catch (error) {
            console.error('Check low stock alerts error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการตรวจสอบการแจ้งเตือนสต็อกน้อย',
                error: error.message
            });
        }
    }

    // Get alert statistics
    static async getAlertStatistics(req, res) {
        try {
            const statistics = await StockAlert.getStatistics();
            const summaryByType = await StockAlert.getSummaryByType();

            res.json({
                success: true,
                data: {
                    statistics,
                    summary_by_type: summaryByType
                }
            });
        } catch (error) {
            console.error('Get alert statistics error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสถิติการแจ้งเตือน',
                error: error.message
            });
        }
    }
}

module.exports = ReportsController;
