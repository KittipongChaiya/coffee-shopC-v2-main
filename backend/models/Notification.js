const pool = require('../config/database');

class Notification {
    constructor(data) {
        this.id = data.id;
        this.user_id = data.user_id;
        this.title = data.title;
        this.message = data.message;
        this.type = data.type;
        this.priority = data.priority || 'normal';
        this.is_read = data.is_read || false;
        this.is_sent = data.is_sent || false;
        this.send_method = data.send_method || 'in_app';
        this.related_id = data.related_id;
        this.related_type = data.related_type;
        this.scheduled_at = data.scheduled_at;
        this.sent_at = data.sent_at;
        this.read_at = data.read_at;
        this.expires_at = data.expires_at;
        this.metadata = data.metadata;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    // สร้างการแจ้งเตือนใหม่
    static async create(notificationData) {
        const {
            user_id, title, message, type, priority = 'normal',
            related_id, related_type, scheduled_at, metadata, send_method = 'in_app'
        } = notificationData;

        try {
            const query = `
                INSERT INTO notifications (
                    user_id, title, message, type, priority, 
                    related_id, related_type, scheduled_at, metadata, send_method
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                RETURNING *
            `;
            
            const values = [
                user_id, title, message, type, priority,
                related_id, related_type, scheduled_at, 
                metadata ? JSON.stringify(metadata) : null, send_method
            ];

            const result = await pool.query(query, values);
            return new Notification(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating notification: ${error.message}`);
        }
    }

    // สร้างการแจ้งเตือนจาก Template
    static async createFromTemplate(templateName, userId, variables = {}) {
        try {
            // ดึง template
            const templateQuery = 'SELECT * FROM notification_templates WHERE name = $1 AND is_active = true';
            const templateResult = await pool.query(templateQuery, [templateName]);
            
            if (templateResult.rows.length === 0) {
                throw new Error(`Template ${templateName} not found`);
            }

            const template = templateResult.rows[0];
            
            // แทนที่ตัวแปรใน template
            let title = template.title_template;
            let message = template.message_template;
            
            Object.keys(variables).forEach(key => {
                const regex = new RegExp(`{${key}}`, 'g');
                title = title.replace(regex, variables[key]);
                message = message.replace(regex, variables[key]);
            });

            return await this.create({
                user_id: userId,
                title,
                message,
                type: template.type,
                metadata: { template_name: templateName, variables }
            });
        } catch (error) {
            throw new Error(`Error creating notification from template: ${error.message}`);
        }
    }

    // ดึงการแจ้งเตือนของผู้ใช้
    static async getByUserId(userId, options = {}) {
        const { 
            limit = 50, 
            offset = 0, 
            unreadOnly = false, 
            type = null,
            includeExpired = false 
        } = options;

        try {
            let query = `
                SELECT n.*, 
                       CASE 
                           WHEN n.related_type = 'order' THEN o.order_number
                           WHEN n.related_type = 'product' THEN p.name
                           ELSE NULL
                       END as related_name
                FROM notifications n
                LEFT JOIN orders o ON n.related_type = 'order' AND n.related_id = o.id
                LEFT JOIN products p ON n.related_type = 'product' AND n.related_id = p.id
                WHERE n.user_id = $1
            `;
            
            const values = [userId];
            let paramIndex = 2;

            if (unreadOnly) {
                query += ` AND n.is_read = false`;
            }

            if (type) {
                query += ` AND n.type = $${paramIndex}`;
                values.push(type);
                paramIndex++;
            }

            if (!includeExpired) {
                query += ` AND (n.expires_at IS NULL OR n.expires_at > NOW())`;
            }

            query += ` ORDER BY n.created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
            values.push(limit, offset);

            const result = await pool.query(query, values);
            return result.rows.map(row => new Notification(row));
        } catch (error) {
            throw new Error(`Error getting notifications: ${error.message}`);
        }
    }

    // นับจำนวนการแจ้งเตือนที่ยังไม่อ่าน
    static async getUnreadCount(userId) {
        try {
            const query = 'SELECT get_unread_notifications_count($1) as count';
            const result = await pool.query(query, [userId]);
            return parseInt(result.rows[0].count);
        } catch (error) {
            throw new Error(`Error getting unread count: ${error.message}`);
        }
    }

    // ทำเครื่องหมายว่าอ่านแล้ว
    static async markAsRead(notificationId, userId) {
        try {
            const query = 'SELECT mark_notification_read($1, $2) as success';
            const result = await pool.query(query, [notificationId, userId]);
            return result.rows[0].success;
        } catch (error) {
            throw new Error(`Error marking notification as read: ${error.message}`);
        }
    }

    // ทำเครื่องหมายทั้งหมดว่าอ่านแล้ว
    static async markAllAsRead(userId, type = null) {
        try {
            let query = `
                UPDATE notifications 
                SET is_read = true, read_at = NOW(), updated_at = NOW()
                WHERE user_id = $1 AND is_read = false
            `;
            const values = [userId];

            if (type) {
                query += ` AND type = $2`;
                values.push(type);
            }

            const result = await pool.query(query, values);
            return result.rowCount;
        } catch (error) {
            throw new Error(`Error marking all notifications as read: ${error.message}`);
        }
    }

    // ลบการแจ้งเตือน
    static async delete(notificationId, userId) {
        try {
            const query = 'DELETE FROM notifications WHERE id = $1 AND user_id = $2';
            const result = await pool.query(query, [notificationId, userId]);
            return result.rowCount > 0;
        } catch (error) {
            throw new Error(`Error deleting notification: ${error.message}`);
        }
    }

    // ดึงการแจ้งเตือนที่ต้องส่ง (scheduled)
    static async getPendingNotifications() {
        try {
            const query = `
                SELECT * FROM notifications 
                WHERE is_sent = false 
                AND (scheduled_at IS NULL OR scheduled_at <= NOW())
                AND (expires_at IS NULL OR expires_at > NOW())
                ORDER BY priority DESC, created_at ASC
                LIMIT 100
            `;
            
            const result = await pool.query(query);
            return result.rows.map(row => new Notification(row));
        } catch (error) {
            throw new Error(`Error getting pending notifications: ${error.message}`);
        }
    }

    // อัปเดตสถานะการส่ง
    static async markAsSent(notificationId) {
        try {
            const query = `
                UPDATE notifications 
                SET is_sent = true, sent_at = NOW(), updated_at = NOW()
                WHERE id = $1
            `;
            await pool.query(query, [notificationId]);
            return true;
        } catch (error) {
            throw new Error(`Error marking notification as sent: ${error.message}`);
        }
    }

    // ทำความสะอาดการแจ้งเตือนเก่า
    static async cleanOldNotifications() {
        try {
            const query = 'SELECT clean_old_notifications() as deleted_count';
            const result = await pool.query(query);
            return parseInt(result.rows[0].deleted_count);
        } catch (error) {
            throw new Error(`Error cleaning old notifications: ${error.message}`);
        }
    }

    // ดึงสถิติการแจ้งเตือน
    static async getStatistics(userId, days = 30) {
        try {
            const query = `
                SELECT 
                    COUNT(*) as total_notifications,
                    COUNT(CASE WHEN is_read = true THEN 1 END) as read_notifications,
                    COUNT(CASE WHEN is_read = false THEN 1 END) as unread_notifications,
                    COUNT(CASE WHEN type = 'order' THEN 1 END) as order_notifications,
                    COUNT(CASE WHEN type = 'promotion' THEN 1 END) as promotion_notifications,
                    COUNT(CASE WHEN type = 'system' THEN 1 END) as system_notifications,
                    COUNT(CASE WHEN priority = 'urgent' THEN 1 END) as urgent_notifications
                FROM notifications 
                WHERE user_id = $1 
                AND created_at >= NOW() - INTERVAL '${days} days'
            `;
            
            const result = await pool.query(query, [userId]);
            return result.rows[0];
        } catch (error) {
            throw new Error(`Error getting notification statistics: ${error.message}`);
        }
    }

    // ดึงการแจ้งเตือนตาม ID
    static async getById(id) {
        try {
            const query = 'SELECT * FROM notifications WHERE id = $1';
            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            return new Notification(result.rows[0]);
        } catch (error) {
            throw new Error(`Error getting notification by ID: ${error.message}`);
        }
    }

    // อัปเดตการแจ้งเตือน
    async update(updateData) {
        const allowedFields = ['title', 'message', 'priority', 'scheduled_at', 'expires_at', 'metadata'];
        const updates = [];
        const values = [];
        let paramIndex = 1;

        Object.keys(updateData).forEach(key => {
            if (allowedFields.includes(key)) {
                updates.push(`${key} = $${paramIndex}`);
                values.push(key === 'metadata' ? JSON.stringify(updateData[key]) : updateData[key]);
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
                UPDATE notifications 
                SET ${updates.join(', ')}
                WHERE id = $${paramIndex}
                RETURNING *
            `;

            const result = await pool.query(query, values);
            
            if (result.rows.length === 0) {
                throw new Error('Notification not found');
            }

            Object.assign(this, result.rows[0]);
            return this;
        } catch (error) {
            throw new Error(`Error updating notification: ${error.message}`);
        }
    }
}

module.exports = Notification;
