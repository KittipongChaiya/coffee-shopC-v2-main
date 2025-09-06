const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const ExportController = require('../controllers/exportController');
const auth = require('../middleware/auth');

// Validation middleware
const validateCreateExportRequest = [
    body('export_type').isIn(['sales_report', 'inventory_report', 'customer_report', 'order_report']).withMessage('ประเภทรายงานไม่ถูกต้อง'),
    body('format').isIn(['pdf', 'excel', 'csv']).withMessage('รูปแบบไฟล์ไม่ถูกต้อง'),
    body('parameters').optional().isObject().withMessage('พารามิเตอร์ต้องเป็น object'),
    body('parameters.start_date').optional().isISO8601().withMessage('วันที่เริ่มต้นไม่ถูกต้อง'),
    body('parameters.end_date').optional().isISO8601().withMessage('วันที่สิ้นสุดไม่ถูกต้อง'),
    body('parameters.group_by').optional().isIn(['day', 'week', 'month', 'year']).withMessage('การจัดกลุ่มไม่ถูกต้อง'),
    body('parameters.status').optional().isString().withMessage('สถานะต้องเป็นข้อความ')
];

// Routes สำหรับผู้ใช้ทั่วไป (ต้อง login)
router.post('/request', auth, validateCreateExportRequest, ExportController.createExportRequest);
router.get('/my-requests', auth, ExportController.getUserExportRequests);
router.get('/download/:requestId', auth, param('requestId').isInt().withMessage('Request ID ต้องเป็นตัวเลข'), ExportController.downloadExportFile);
router.delete('/requests/:requestId', auth, param('requestId').isInt().withMessage('Request ID ต้องเป็นตัวเลข'), ExportController.deleteExportRequest);

// Routes สำหรับ Admin เท่านั้น
const adminAuth = [auth, (req, res, next) => {
    if (req.user.role !== 'admin') {
        return res.status(403).json({
            success: false,
            message: 'ไม่มีสิทธิ์เข้าถึง'
        });
    }
    next();
}];

router.get('/admin/statistics', adminAuth, ExportController.getExportStatistics);
router.get('/admin/failed-requests', adminAuth, ExportController.getFailedRequests);
router.delete('/admin/cleanup', adminAuth, ExportController.cleanExpiredFiles);

module.exports = router;
