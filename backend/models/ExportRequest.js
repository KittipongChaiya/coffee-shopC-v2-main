const pool = require('../config/database');
const path = require('path');
const fs = require('fs').promises;

class ExportRequest {
    constructor(data) {
        this.id = data.id;
        this.user_id = data.user_id;
        this.export_type = data.export_type;
        this.format = data.format;
        this.parameters = data.parameters;
        this.status = data.status || 'pending';
        this.file_path = data.file_path;
        this.file_size = data.file_size;
        this.download_count = data.download_count || 0;
        this.expires_at = data.expires_at;
        this.error_message = data.error_message;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    // สร้างคำขอ export ใหม่
    static async create(exportData) {
        const {
            user_id, export_type, format, parameters
        } = exportData;

        // กำหนดวันหมดอายุ (7 วันจากตอนนี้)
        const expires_at = new Date();
        expires_at.setDate(expires_at.getDate() + 7);

        try {
            const query = `
                INSERT INTO export_requests (
                    user_id, export_type, format, parameters, expires_at
                ) VALUES ($1, $2, $3, $4, $5)
                RETURNING *
            `;
            
            const values = [
                user_id, export_type, format, 
                parameters ? JSON.stringify(parameters) : null,
                expires_at
            ];

            const result = await pool.query(query, values);
            return new ExportRequest(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating export request: ${error.message}`);
        }
    }

    // อัปเดตสถานะการ export
    static async updateStatus(requestId, status, filePath = null, fileSize = null, errorMessage = null) {
        try {
            let query = `
                UPDATE export_requests 
                SET status = $2, updated_at = NOW()
            `;
            let values = [requestId, status];
            let paramIndex = 3;

            if (filePath) {
                query += `, file_path = $${paramIndex}`;
                values.push(filePath);
                paramIndex++;
            }

            if (fileSize) {
                query += `, file_size = $${paramIndex}`;
                values.push(fileSize);
                paramIndex++;
            }

            if (errorMessage) {
                query += `, error_message = $${paramIndex}`;
                values.push(errorMessage);
                paramIndex++;
            }

            query += ` WHERE id = $1 RETURNING *`;

            const result = await pool.query(query, values);
            
            if (result.rows.length === 0) {
                throw new Error('Export request not found');
            }

            return new ExportRequest(result.rows[0]);
        } catch (error) {
            throw new Error(`Error updating export status: ${error.message}`);
        }
    }

    // ดึงคำขอ export ของผู้ใช้
    static async getByUserId(userId, options = {}) {
        const { limit = 20, offset = 0, status = null } = options;

        try {
            let query = `
                SELECT * FROM export_requests 
                WHERE user_id = $1
            `;
            
            const values = [userId];
            let paramIndex = 2;

            if (status) {
                query += ` AND status = $${paramIndex}`;
                values.push(status);
                paramIndex++;
            }

            query += ` ORDER BY created_at DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
            values.push(limit, offset);

            const result = await pool.query(query, values);
            return result.rows.map(row => new ExportRequest(row));
        } catch (error) {
            throw new Error(`Error getting export requests: ${error.message}`);
        }
    }

    // ดึงคำขอ export ที่รอดำเนินการ
    static async getPendingRequests(limit = 10) {
        try {
            const query = `
                SELECT * FROM export_requests 
                WHERE status = 'pending'
                ORDER BY created_at ASC
                LIMIT $1
            `;
            
            const result = await pool.query(query, [limit]);
            return result.rows.map(row => new ExportRequest(row));
        } catch (error) {
            throw new Error(`Error getting pending export requests: ${error.message}`);
        }
    }

    // เพิ่มจำนวนการดาวน์โหลด
    static async incrementDownloadCount(requestId) {
        try {
            const query = `
                UPDATE export_requests 
                SET download_count = download_count + 1, updated_at = NOW()
                WHERE id = $1
                RETURNING *
            `;
            
            const result = await pool.query(query, [requestId]);
            
            if (result.rows.length === 0) {
                throw new Error('Export request not found');
            }

            return new ExportRequest(result.rows[0]);
        } catch (error) {
            throw new Error(`Error incrementing download count: ${error.message}`);
        }
    }

    // ลบไฟล์ที่หมดอายุ
    static async cleanExpiredFiles() {
        try {
            // ดึงไฟล์ที่หมดอายุ
            const expiredQuery = `
                SELECT * FROM export_requests 
                WHERE expires_at < NOW() AND file_path IS NOT NULL
            `;
            
            const expiredResult = await pool.query(expiredQuery);
            let deletedCount = 0;

            // ลบไฟล์จากระบบไฟล์
            for (const request of expiredResult.rows) {
                try {
                    await fs.unlink(request.file_path);
                    deletedCount++;
                } catch (fileError) {
                    console.error(`Error deleting file ${request.file_path}:`, fileError.message);
                }
            }

            // ลบ records จากฐานข้อมูล
            const deleteQuery = 'DELETE FROM export_requests WHERE expires_at < NOW()';
            const deleteResult = await pool.query(deleteQuery);

            return {
                deleted_files: deletedCount,
                deleted_records: deleteResult.rowCount
            };
        } catch (error) {
            throw new Error(`Error cleaning expired files: ${error.message}`);
        }
    }

    // ดึงสถิติการ export
    static async getExportStatistics(days = 30) {
        try {
            const query = `
                SELECT 
                    COUNT(*) as total_requests,
                    COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_requests,
                    COUNT(CASE WHEN status = 'failed' THEN 1 END) as failed_requests,
                    COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_requests,
                    COUNT(CASE WHEN export_type = 'sales_report' THEN 1 END) as sales_reports,
                    COUNT(CASE WHEN export_type = 'inventory_report' THEN 1 END) as inventory_reports,
                    COUNT(CASE WHEN export_type = 'customer_report' THEN 1 END) as customer_reports,
                    COUNT(CASE WHEN export_type = 'order_report' THEN 1 END) as order_reports,
                    COUNT(CASE WHEN format = 'pdf' THEN 1 END) as pdf_exports,
                    COUNT(CASE WHEN format = 'excel' THEN 1 END) as excel_exports,
                    COUNT(CASE WHEN format = 'csv' THEN 1 END) as csv_exports,
                    SUM(download_count) as total_downloads,
                    AVG(file_size) as avg_file_size
                FROM export_requests 
                WHERE created_at >= NOW() - INTERVAL '${days} days'
            `;
            
            const result = await pool.query(query);
            const stats = result.rows[0];
            
            return {
                total_requests: parseInt(stats.total_requests),
                completed_requests: parseInt(stats.completed_requests),
                failed_requests: parseInt(stats.failed_requests),
                pending_requests: parseInt(stats.pending_requests),
                success_rate: stats.total_requests > 0 ? 
                    (stats.completed_requests / stats.total_requests * 100).toFixed(2) : 0,
                export_types: {
                    sales_report: parseInt(stats.sales_reports),
                    inventory_report: parseInt(stats.inventory_reports),
                    customer_report: parseInt(stats.customer_reports),
                    order_report: parseInt(stats.order_reports)
                },
                formats: {
                    pdf: parseInt(stats.pdf_exports),
                    excel: parseInt(stats.excel_exports),
                    csv: parseInt(stats.csv_exports)
                },
                total_downloads: parseInt(stats.total_downloads) || 0,
                avg_file_size: parseFloat(stats.avg_file_size) || 0
            };
        } catch (error) {
            throw new Error(`Error getting export statistics: ${error.message}`);
        }
    }

    // ตรวจสอบว่าไฟล์ยังใช้งานได้หรือไม่
    static async isFileAvailable(requestId) {
        try {
            const request = await this.getById(requestId);
            
            if (!request || request.status !== 'completed' || !request.file_path) {
                return false;
            }

            // ตรวจสอบว่าหมดอายุหรือไม่
            if (request.expires_at && new Date(request.expires_at) < new Date()) {
                return false;
            }

            // ตรวจสอบว่าไฟล์มีอยู่จริงหรือไม่
            try {
                await fs.access(request.file_path);
                return true;
            } catch {
                return false;
            }
        } catch (error) {
            throw new Error(`Error checking file availability: ${error.message}`);
        }
    }

    // สร้างชื่อไฟล์สำหรับ export
    static generateFileName(exportType, format, userId) {
        const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
        return `${exportType}_${userId}_${timestamp}.${format}`;
    }

    // ดึงคำขอ export ตาม ID
    static async getById(id) {
        try {
            const query = 'SELECT * FROM export_requests WHERE id = $1';
            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }
            
            return new ExportRequest(result.rows[0]);
        } catch (error) {
            throw new Error(`Error getting export request by ID: ${error.message}`);
        }
    }

    // ลบคำขอ export
    static async delete(requestId, userId) {
        try {
            // ดึงข้อมูลก่อนลบเพื่อลบไฟล์
            const request = await this.getById(requestId);
            
            if (request && request.user_id !== userId) {
                throw new Error('Unauthorized to delete this export request');
            }

            // ลบไฟล์ถ้ามี
            if (request && request.file_path) {
                try {
                    await fs.unlink(request.file_path);
                } catch (fileError) {
                    console.error(`Error deleting file ${request.file_path}:`, fileError.message);
                }
            }

            // ลบ record จากฐานข้อมูล
            const query = 'DELETE FROM export_requests WHERE id = $1 AND user_id = $2';
            const result = await pool.query(query, [requestId, userId]);
            
            return result.rowCount > 0;
        } catch (error) {
            throw new Error(`Error deleting export request: ${error.message}`);
        }
    }

    // อัปเดตคำขอ export
    async update(updateData) {
        const allowedFields = ['status', 'file_path', 'file_size', 'error_message'];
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
                UPDATE export_requests 
                SET ${updates.join(', ')}
                WHERE id = $${paramIndex}
                RETURNING *
            `;

            const result = await pool.query(query, values);
            
            if (result.rows.length === 0) {
                throw new Error('Export request not found');
            }

            Object.assign(this, result.rows[0]);
            return this;
        } catch (error) {
            throw new Error(`Error updating export request: ${error.message}`);
        }
    }

    // ดึงคำขอ export ที่ล้มเหลว
    static async getFailedRequests(limit = 20, offset = 0) {
        try {
            const query = `
                SELECT er.*, u.email as user_email
                FROM export_requests er
                JOIN users u ON er.user_id = u.id
                WHERE er.status = 'failed'
                ORDER BY er.created_at DESC
                LIMIT $1 OFFSET $2
            `;
            
            const result = await pool.query(query, [limit, offset]);
            return result.rows.map(row => ({
                ...new ExportRequest(row),
                user_email: row.user_email
            }));
        } catch (error) {
            throw new Error(`Error getting failed export requests: ${error.message}`);
        }
    }
}

module.exports = ExportRequest;
