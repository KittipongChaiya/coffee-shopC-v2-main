const express = require('express');
const router = express.Router();
const ReportsController = require('../controllers/reportsController');
const { authenticateToken, requireRole } = require('../middleware/auth');

// ===== SALES REPORTS ROUTES =====

// Get dashboard summary (Admin/Staff)
router.get('/dashboard', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getDashboardSummary
);

// Generate daily sales summary (Admin/Staff)
router.post('/daily-summary', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.generateDailySummary
);

// Get daily sales summary (Admin/Staff)
router.get('/daily/:date', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getDailySummary
);

// Get sales by date range (Admin/Staff)
router.get('/sales', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getSalesByDateRange
);

// Get monthly sales summary (Admin/Staff)
router.get('/monthly/:year/:month', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getMonthlySummary
);

// Get yearly sales summary (Admin/Staff)
router.get('/yearly/:year', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getYearlySummary
);

// Get product sales summary (Admin/Staff)
router.get('/products', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getProductSalesSummary
);

// Get top selling products (Admin/Staff)
router.get('/products/top-selling', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getTopSellingProducts
);

// Get sales trends (Admin/Staff)
router.get('/trends', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getSalesTrends
);

// Get customer analytics (Admin/Staff)
router.get('/customers/analytics', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getCustomerAnalytics
);

// Get revenue by category (Admin/Staff)
router.get('/revenue/by-category', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getRevenueByCategory
);

// ===== STOCK ALERTS ROUTES =====

// Get all stock alerts (Admin/Staff)
router.get('/alerts', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getStockAlerts
);

// Get unread alerts (Admin/Staff)
router.get('/alerts/unread', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getUnreadAlerts
);

// Get critical alerts (Admin/Staff)
router.get('/alerts/critical', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getCriticalAlerts
);

// Get alert statistics (Admin/Staff)
router.get('/alerts/statistics', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.getAlertStatistics
);

// Check and create low stock alerts (Admin/Staff)
router.post('/alerts/check-low-stock', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.checkLowStockAlerts
);

// Mark alert as read (Admin/Staff)
router.patch('/alerts/:id/read', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.markAlertAsRead
);

// Resolve alert (Admin/Staff)
router.patch('/alerts/:id/resolve', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.resolveAlert
);

// Mark multiple alerts as read (Admin/Staff)
router.patch('/alerts/bulk/read', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.markMultipleAlertsAsRead
);

// Resolve multiple alerts (Admin/Staff)
router.patch('/alerts/bulk/resolve', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    ReportsController.resolveMultipleAlerts
);

module.exports = router;
