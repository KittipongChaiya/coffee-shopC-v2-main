const express = require('express');
const router = express.Router();
const { body, param, query } = require('express-validator');
const NotificationController = require('../controllers/notificationController');
const auth = require('../middleware/auth');

// Validation middleware
const validateCreateNotification = [
    body('user_id').isInt().withMessage('User ID ต้องเป็นตัวเลข'),
    body('title').trim().isLength({ min: 1, max: 255 }).withMessage('หัวข้อต้องมีความยาว 1-255 ตัวอักษร'),
    body('message').trim().isLength({ min: 1 }).withMessage('ข้อความต้องไม่ว่าง'),
    body('type').isIn(['order', 'promotion', 'stock', 'system', 'payment', 'review']).withMessage('ประเภทการแจ้งเตือนไม่ถูกต้อง'),
    body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']).withMessage('ระดับความสำคัญไม่ถูกต้อง'),
    body('related_id').optional().isInt().withMessage('Related ID ต้องเป็นตัวเลข'),
    body('related_type').optional().isString().withMessage('Related type ต้องเป็นข้อความ'),
    body('scheduled_at').optional().isISO8601().withMessage('วันที่กำหนดส่งไม่ถูกต้อง'),
    body('metadata').optional().isObject().withMessage('Metadata ต้องเป็น object')
];

const validateCreateFromTemplate = [
    body('template_name').trim().isLength({ min: 1 }).withMessage('ชื่อ template ต้องไม่ว่าง'),
    body('user_id').isInt().withMessage('User ID ต้องเป็นตัวเลข'),
    body('variables').optional().isObject().withMessage('Variables ต้องเป็น object')
];

const validateUpdateNotification = [
    body('title').optional().trim().isLength({ min: 1, max: 255 }).withMessage('หัวข้อต้องมีความยาว 1-255 ตัวอักษร'),
    body('message').optional().trim().isLength({ min: 1 }).withMessage('ข้อความต้องไม่ว่าง'),
    body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']).withMessage('ระดับความสำคัญไม่ถูกต้อง'),
    body('scheduled_at').optional().isISO8601().withMessage('วันที่กำหนดส่งไม่ถูกต้อง'),
    body('expires_at').optional().isISO8601().withMessage('วันหมดอายุไม่ถูกต้อง'),
    body('metadata').optional().isObject().withMessage('Metadata ต้องเป็น object')
];

// Routes สำหรับผู้ใช้ทั่วไป
router.get('/', auth, NotificationController.getNotifications);
router.get('/unread-count', auth, NotificationController.getUnreadCount);
router.get('/statistics', auth, NotificationController.getStatistics);
router.get('/:id', auth, param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), NotificationController.getNotificationById);

router.put('/:id/read', auth, param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), NotificationController.markAsRead);
router.put('/mark-all-read', auth, NotificationController.markAllAsRead);

router.delete('/:id', auth, param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), NotificationController.deleteNotification);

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

router.post('/', adminAuth, validateCreateNotification, NotificationController.createNotification);
router.post('/from-template', adminAuth, validateCreateFromTemplate, NotificationController.createFromTemplate);
router.put('/:id', adminAuth, param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), validateUpdateNotification, NotificationController.updateNotification);

router.get('/admin/pending', adminAuth, NotificationController.getPendingNotifications);
router.put('/:id/sent', adminAuth, param('id').isInt().withMessage('ID ต้องเป็นตัวเลข'), NotificationController.markAsSent);
router.delete('/admin/cleanup', adminAuth, NotificationController.cleanOldNotifications);

module.exports = router;
