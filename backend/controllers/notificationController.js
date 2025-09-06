const Notification = require('../models/Notification');
const { validationResult } = require('express-validator');

class NotificationController {
    // ดึงการแจ้งเตือนของผู้ใช้
    static async getNotifications(req, res) {
        try {
            const userId = req.user.id;
            const {
                page = 1,
                limit = 20,
                unread_only = false,
                type = null
            } = req.query;

            const offset = (page - 1) * limit;
            const options = {
                limit: parseInt(limit),
                offset: parseInt(offset),
                unreadOnly: unread_only === 'true',
                type: type,
                includeExpired: false
            };

            const notifications = await Notification.getByUserId(userId, options);
            const unreadCount = await Notification.getUnreadCount(userId);

            res.json({
                success: true,
                data: {
                    notifications,
                    unread_count: unreadCount,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: notifications.length
                    }
                }
            });
        } catch (error) {
            console.error('Error getting notifications:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลการแจ้งเตือน',
                error: error.message
            });
        }
    }

    // นับจำนวนการแจ้งเตือนที่ยังไม่อ่าน
    static async getUnreadCount(req, res) {
        try {
            const userId = req.user.id;
            const unreadCount = await Notification.getUnreadCount(userId);

            res.json({
                success: true,
                data: { unread_count: unreadCount }
            });
        } catch (error) {
            console.error('Error getting unread count:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการนับการแจ้งเตือน',
                error: error.message
            });
        }
    }

    // ทำเครื่องหมายการแจ้งเตือนว่าอ่านแล้ว
    static async markAsRead(req, res) {
        try {
            const userId = req.user.id;
            const { id } = req.params;

            const success = await Notification.markAsRead(id, userId);

            if (!success) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบการแจ้งเตือนหรือได้อ่านแล้ว'
                });
            }

            res.json({
                success: true,
                message: 'ทำเครื่องหมายอ่านแล้วเรียบร้อย'
            });
        } catch (error) {
            console.error('Error marking notification as read:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการทำเครื่องหมาย',
                error: error.message
            });
        }
    }

    // ทำเครื่องหมายการแจ้งเตือนทั้งหมดว่าอ่านแล้ว
    static async markAllAsRead(req, res) {
        try {
            const userId = req.user.id;
            const { type } = req.query;

            const count = await Notification.markAllAsRead(userId, type);

            res.json({
                success: true,
                message: `ทำเครื่องหมายอ่านแล้ว ${count} รายการ`,
                data: { marked_count: count }
            });
        } catch (error) {
            console.error('Error marking all notifications as read:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการทำเครื่องหมายทั้งหมด',
                error: error.message
            });
        }
    }

    // ลบการแจ้งเตือน
    static async deleteNotification(req, res) {
        try {
            const userId = req.user.id;
            const { id } = req.params;

            const success = await Notification.delete(id, userId);

            if (!success) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบการแจ้งเตือนที่ต้องการลบ'
                });
            }

            res.json({
                success: true,
                message: 'ลบการแจ้งเตือนเรียบร้อย'
            });
        } catch (error) {
            console.error('Error deleting notification:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการลบการแจ้งเตือน',
                error: error.message
            });
        }
    }

    // สร้างการแจ้งเตือนใหม่ (สำหรับ Admin)
    static async createNotification(req, res) {
        try {
            // ตรวจสอบ validation errors
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'ข้อมูลไม่ถูกต้อง',
                    errors: errors.array()
                });
            }

            const {
                user_id, title, message, type, priority = 'normal',
                related_id, related_type, scheduled_at, metadata
            } = req.body;

            const notification = await Notification.create({
                user_id, title, message, type, priority,
                related_id, related_type, scheduled_at, metadata
            });

            res.status(201).json({
                success: true,
                message: 'สร้างการแจ้งเตือนเรียบร้อย',
                data: notification
            });
        } catch (error) {
            console.error('Error creating notification:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการสร้างการแจ้งเตือน',
                error: error.message
            });
        }
    }

    // สร้างการแจ้งเตือนจาก Template (สำหรับ Admin)
    static async createFromTemplate(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'ข้อมูลไม่ถูกต้อง',
                    errors: errors.array()
                });
            }

            const { template_name, user_id, variables = {} } = req.body;

            const notification = await Notification.createFromTemplate(
                template_name, user_id, variables
            );

            res.status(201).json({
                success: true,
                message: 'สร้างการแจ้งเตือนจาก template เรียบร้อย',
                data: notification
            });
        } catch (error) {
            console.error('Error creating notification from template:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการสร้างการแจ้งเตือนจาก template',
                error: error.message
            });
        }
    }

    // ดึงสถิติการแจ้งเตือน
    static async getStatistics(req, res) {
        try {
            const userId = req.user.id;
            const { days = 30 } = req.query;

            const statistics = await Notification.getStatistics(userId, parseInt(days));

            res.json({
                success: true,
                data: statistics
            });
        } catch (error) {
            console.error('Error getting notification statistics:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสถิติการแจ้งเตือน',
                error: error.message
            });
        }
    }

    // ดึงการแจ้งเตือนที่รอส่ง (สำหรับ Admin/System)
    static async getPendingNotifications(req, res) {
        try {
            const notifications = await Notification.getPendingNotifications();

            res.json({
                success: true,
                data: notifications
            });
        } catch (error) {
            console.error('Error getting pending notifications:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงการแจ้งเตือนที่รอส่ง',
                error: error.message
            });
        }
    }

    // ทำเครื่องหมายการแจ้งเตือนว่าส่งแล้ว (สำหรับ System)
    static async markAsSent(req, res) {
        try {
            const { id } = req.params;

            const success = await Notification.markAsSent(id);

            if (!success) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบการแจ้งเตือน'
                });
            }

            res.json({
                success: true,
                message: 'ทำเครื่องหมายส่งแล้วเรียบร้อย'
            });
        } catch (error) {
            console.error('Error marking notification as sent:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการทำเครื่องหมายส่งแล้ว',
                error: error.message
            });
        }
    }

    // ทำความสะอาดการแจ้งเตือนเก่า (สำหรับ Admin/System)
    static async cleanOldNotifications(req, res) {
        try {
            const deletedCount = await Notification.cleanOldNotifications();

            res.json({
                success: true,
                message: `ลบการแจ้งเตือนเก่า ${deletedCount} รายการ`,
                data: { deleted_count: deletedCount }
            });
        } catch (error) {
            console.error('Error cleaning old notifications:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการทำความสะอาดการแจ้งเตือนเก่า',
                error: error.message
            });
        }
    }

    // ดึงการแจ้งเตือนตาม ID
    static async getNotificationById(req, res) {
        try {
            const { id } = req.params;
            const userId = req.user.id;

            const notification = await Notification.getById(id);

            if (!notification) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบการแจ้งเตือน'
                });
            }

            // ตรวจสอบสิทธิ์การเข้าถึง (เฉพาะเจ้าของหรือ admin)
            if (notification.user_id !== userId && req.user.role !== 'admin') {
                return res.status(403).json({
                    success: false,
                    message: 'ไม่มีสิทธิ์เข้าถึงการแจ้งเตือนนี้'
                });
            }

            res.json({
                success: true,
                data: notification
            });
        } catch (error) {
            console.error('Error getting notification by ID:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลการแจ้งเตือน',
                error: error.message
            });
        }
    }

    // อัปเดตการแจ้งเตือน (สำหรับ Admin)
    static async updateNotification(req, res) {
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

            const notification = await Notification.getById(id);
            if (!notification) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบการแจ้งเตือน'
                });
            }

            const updatedNotification = await notification.update(updateData);

            res.json({
                success: true,
                message: 'อัปเดตการแจ้งเตือนเรียบร้อย',
                data: updatedNotification
            });
        } catch (error) {
            console.error('Error updating notification:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการอัปเดตการแจ้งเตือน',
                error: error.message
            });
        }
    }
}

module.exports = NotificationController;
