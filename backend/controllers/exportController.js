const ExportRequest = require('../models/ExportRequest');
const { validationResult } = require('express-validator');
const path = require('path');
const fs = require('fs').promises;

class ExportController {
    // สร้างคำขอ export ใหม่
    static async createExportRequest(req, res) {
        try {
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'ข้อมูลไม่ถูกต้อง',
                    errors: errors.array()
                });
            }

            const userId = req.user.id;
            const { export_type, format, parameters } = req.body;

            const exportRequest = await ExportRequest.create({
                user_id: userId,
                export_type,
                format,
                parameters
            });

            // เริ่มประมวลผลการ export แบบ async
            ExportController.processExportRequest(exportRequest.id);

            res.status(201).json({
                success: true,
                message: 'สร้างคำขอ export เรียบร้อย กำลังประมวลผล...',
                data: {
                    request_id: exportRequest.id,
                    status: exportRequest.status,
                    estimated_completion: new Date(Date.now() + 5 * 60 * 1000) // 5 นาที
                }
            });
        } catch (error) {
            console.error('Error creating export request:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการสร้างคำขอ export',
                error: error.message
            });
        }
    }

    // ประมวลผลการ export (async function)
    static async processExportRequest(requestId) {
        try {
            const request = await ExportRequest.getById(requestId);
            if (!request) {
                throw new Error('Export request not found');
            }

            // อัปเดตสถานะเป็น processing
            await ExportRequest.updateStatus(requestId, 'processing');

            // สร้างไฟล์ตามประเภทที่ร้องขอ
            let filePath;
            let fileSize;

            switch (request.export_type) {
                case 'sales_report':
                    ({ filePath, fileSize } = await ExportController.generateSalesReport(request));
                    break;
                case 'inventory_report':
                    ({ filePath, fileSize } = await ExportController.generateInventoryReport(request));
                    break;
                case 'customer_report':
                    ({ filePath, fileSize } = await ExportController.generateCustomerReport(request));
                    break;
                case 'order_report':
                    ({ filePath, fileSize } = await ExportController.generateOrderReport(request));
                    break;
                default:
                    throw new Error(`Unsupported export type: ${request.export_type}`);
            }

            // อัปเดตสถานะเป็น completed
            await ExportRequest.updateStatus(requestId, 'completed', filePath, fileSize);

            console.log(`Export request ${requestId} completed successfully`);
        } catch (error) {
            console.error(`Error processing export request ${requestId}:`, error);
            await ExportRequest.updateStatus(requestId, 'failed', null, null, error.message);
        }
    }

    // สร้างรายงานยอดขาย
    static async generateSalesReport(request) {
        const pool = require('../config/database');
        const { start_date, end_date, group_by = 'day' } = request.parameters || {};

        // ดึงข้อมูลยอดขาย
        const query = `
            SELECT 
                DATE_TRUNC('${group_by}', o.created_at) as period,
                COUNT(o.id) as total_orders,
                SUM(o.total_amount) as total_revenue,
                AVG(o.total_amount) as avg_order_value,
                COUNT(DISTINCT o.customer_id) as unique_customers
            FROM orders o
            WHERE o.status = 'completed'
            ${start_date ? `AND o.created_at >= '${start_date}'` : ''}
            ${end_date ? `AND o.created_at <= '${end_date}'` : ''}
            GROUP BY DATE_TRUNC('${group_by}', o.created_at)
            ORDER BY period DESC
        `;

        const result = await pool.query(query);
        const data = result.rows;

        // สร้างไฟล์ตามฟอร์แมตที่ร้องขอ
        const fileName = ExportRequest.generateFileName('sales_report', request.format, request.user_id);
        const filePath = path.join(process.cwd(), 'uploads', 'exports', fileName);

        // สร้างโฟลเดอร์ถ้าไม่มี
        await fs.mkdir(path.dirname(filePath), { recursive: true });

        if (request.format === 'csv') {
            await ExportController.generateCSV(data, filePath, [
                'period', 'total_orders', 'total_revenue', 'avg_order_value', 'unique_customers'
            ]);
        } else if (request.format === 'excel') {
            await ExportController.generateExcel(data, filePath, 'Sales Report');
        } else if (request.format === 'pdf') {
            await ExportController.generatePDF(data, filePath, 'Sales Report');
        }

        const stats = await fs.stat(filePath);
        return { filePath, fileSize: stats.size };
    }

    // สร้างรายงานสต็อก
    static async generateInventoryReport(request) {
        const pool = require('../config/database');

        const query = `
            SELECT 
                p.name as product_name,
                c.name as category_name,
                i.stock_quantity,
                i.min_stock_level,
                i.cost_per_unit,
                (i.stock_quantity * i.cost_per_unit) as total_value,
                CASE 
                    WHEN i.stock_quantity <= i.min_stock_level THEN 'Low Stock'
                    WHEN i.stock_quantity = 0 THEN 'Out of Stock'
                    ELSE 'In Stock'
                END as stock_status
            FROM inventory i
            JOIN products p ON i.product_id = p.id
            JOIN categories c ON p.category_id = c.id
            ORDER BY p.name
        `;

        const result = await pool.query(query);
        const data = result.rows;

        const fileName = ExportRequest.generateFileName('inventory_report', request.format, request.user_id);
        const filePath = path.join(process.cwd(), 'uploads', 'exports', fileName);

        await fs.mkdir(path.dirname(filePath), { recursive: true });

        if (request.format === 'csv') {
            await ExportController.generateCSV(data, filePath, [
                'product_name', 'category_name', 'stock_quantity', 'min_stock_level', 
                'cost_per_unit', 'total_value', 'stock_status'
            ]);
        } else if (request.format === 'excel') {
            await ExportController.generateExcel(data, filePath, 'Inventory Report');
        } else if (request.format === 'pdf') {
            await ExportController.generatePDF(data, filePath, 'Inventory Report');
        }

        const stats = await fs.stat(filePath);
        return { filePath, fileSize: stats.size };
    }

    // สร้างรายงานลูกค้า
    static async generateCustomerReport(request) {
        const pool = require('../config/database');

        const query = `
            SELECT 
                u.first_name,
                u.last_name,
                u.email,
                u.phone,
                cp.points,
                cp.membership_level,
                COUNT(o.id) as total_orders,
                COALESCE(SUM(o.total_amount), 0) as total_spent,
                MAX(o.created_at) as last_order_date
            FROM users u
            LEFT JOIN customer_profiles cp ON u.id = cp.user_id
            LEFT JOIN orders o ON u.id = o.customer_id AND o.status = 'completed'
            WHERE u.role = 'customer'
            GROUP BY u.id, u.first_name, u.last_name, u.email, u.phone, cp.points, cp.membership_level
            ORDER BY total_spent DESC
        `;

        const result = await pool.query(query);
        const data = result.rows;

        const fileName = ExportRequest.generateFileName('customer_report', request.format, request.user_id);
        const filePath = path.join(process.cwd(), 'uploads', 'exports', fileName);

        await fs.mkdir(path.dirname(filePath), { recursive: true });

        if (request.format === 'csv') {
            await ExportController.generateCSV(data, filePath, [
                'first_name', 'last_name', 'email', 'phone', 'points', 
                'membership_level', 'total_orders', 'total_spent', 'last_order_date'
            ]);
        } else if (request.format === 'excel') {
            await ExportController.generateExcel(data, filePath, 'Customer Report');
        } else if (request.format === 'pdf') {
            await ExportController.generatePDF(data, filePath, 'Customer Report');
        }

        const stats = await fs.stat(filePath);
        return { filePath, fileSize: stats.size };
    }

    // สร้างรายงานออเดอร์
    static async generateOrderReport(request) {
        const pool = require('../config/database');
        const { start_date, end_date, status } = request.parameters || {};

        let query = `
            SELECT 
                o.order_number,
                o.created_at,
                o.total_amount,
                o.status,
                o.order_type,
                u.first_name,
                u.last_name,
                u.email,
                COUNT(oi.id) as total_items
            FROM orders o
            JOIN users u ON o.customer_id = u.id
            LEFT JOIN order_items oi ON o.id = oi.order_id
            WHERE 1=1
        `;

        const values = [];
        let paramIndex = 1;

        if (start_date) {
            query += ` AND o.created_at >= $${paramIndex}`;
            values.push(start_date);
            paramIndex++;
        }

        if (end_date) {
            query += ` AND o.created_at <= $${paramIndex}`;
            values.push(end_date);
            paramIndex++;
        }

        if (status) {
            query += ` AND o.status = $${paramIndex}`;
            values.push(status);
            paramIndex++;
        }

        query += ` GROUP BY o.id, u.first_name, u.last_name, u.email ORDER BY o.created_at DESC`;

        const result = await pool.query(query, values);
        const data = result.rows;

        const fileName = ExportRequest.generateFileName('order_report', request.format, request.user_id);
        const filePath = path.join(process.cwd(), 'uploads', 'exports', fileName);

        await fs.mkdir(path.dirname(filePath), { recursive: true });

        if (request.format === 'csv') {
            await ExportController.generateCSV(data, filePath, [
                'order_number', 'created_at', 'total_amount', 'status', 'order_type',
                'first_name', 'last_name', 'email', 'total_items'
            ]);
        } else if (request.format === 'excel') {
            await ExportController.generateExcel(data, filePath, 'Order Report');
        } else if (request.format === 'pdf') {
            await ExportController.generatePDF(data, filePath, 'Order Report');
        }

        const stats = await fs.stat(filePath);
        return { filePath, fileSize: stats.size };
    }

    // สร้างไฟล์ CSV
    static async generateCSV(data, filePath, headers) {
        let csvContent = headers.join(',') + '\n';
        
        data.forEach(row => {
            const values = headers.map(header => {
                let value = row[header] || '';
                // Escape commas and quotes
                if (typeof value === 'string' && (value.includes(',') || value.includes('"'))) {
                    value = `"${value.replace(/"/g, '""')}"`;
                }
                return value;
            });
            csvContent += values.join(',') + '\n';
        });

        await fs.writeFile(filePath, csvContent, 'utf8');
    }

    // สร้างไฟล์ Excel (mock implementation - ต้องใช้ library เช่น exceljs)
    static async generateExcel(data, filePath, sheetName) {
        // Mock implementation - ในการใช้งานจริงต้องใช้ library เช่น exceljs
        const mockExcelContent = `Mock Excel File\nSheet: ${sheetName}\nData rows: ${data.length}`;
        await fs.writeFile(filePath, mockExcelContent, 'utf8');
    }

    // สร้างไฟล์ PDF (mock implementation - ต้องใช้ library เช่น puppeteer หรือ pdfkit)
    static async generatePDF(data, filePath, title) {
        // Mock implementation - ในการใช้งานจริงต้องใช้ library เช่น puppeteer
        const mockPDFContent = `Mock PDF File\nTitle: ${title}\nData rows: ${data.length}`;
        await fs.writeFile(filePath, mockPDFContent, 'utf8');
    }

    // ดึงคำขอ export ของผู้ใช้
    static async getUserExportRequests(req, res) {
        try {
            const userId = req.user.id;
            const { page = 1, limit = 20, status = null } = req.query;

            const offset = (page - 1) * limit;
            const options = {
                limit: parseInt(limit),
                offset: parseInt(offset),
                status
            };

            const requests = await ExportRequest.getByUserId(userId, options);

            res.json({
                success: true,
                data: {
                    requests,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: requests.length
                    }
                }
            });
        } catch (error) {
            console.error('Error getting user export requests:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงคำขอ export',
                error: error.message
            });
        }
    }

    // ดาวน์โหลดไฟล์ export
    static async downloadExportFile(req, res) {
        try {
            const { requestId } = req.params;
            const userId = req.user.id;

            const request = await ExportRequest.getById(requestId);

            if (!request) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบคำขอ export'
                });
            }

            // ตรวจสอบสิทธิ์การเข้าถึง
            if (request.user_id !== userId && req.user.role !== 'admin') {
                return res.status(403).json({
                    success: false,
                    message: 'ไม่มีสิทธิ์เข้าถึงไฟล์นี้'
                });
            }

            // ตรวจสอบว่าไฟล์พร้อมใช้งานหรือไม่
            const isAvailable = await ExportRequest.isFileAvailable(requestId);
            if (!isAvailable) {
                return res.status(404).json({
                    success: false,
                    message: 'ไฟล์ไม่พร้อมใช้งานหรือหมดอายุแล้ว'
                });
            }

            // เพิ่มจำนวนการดาวน์โหลด
            await ExportRequest.incrementDownloadCount(requestId);

            // ส่งไฟล์
            res.download(request.file_path, path.basename(request.file_path));
        } catch (error) {
            console.error('Error downloading export file:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดาวน์โหลดไฟล์',
                error: error.message
            });
        }
    }

    // ดึงสถิติการ export
    static async getExportStatistics(req, res) {
        try {
            const { days = 30 } = req.query;
            const statistics = await ExportRequest.getExportStatistics(parseInt(days));

            res.json({
                success: true,
                data: statistics
            });
        } catch (error) {
            console.error('Error getting export statistics:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสถิติการ export',
                error: error.message
            });
        }
    }

    // ลบคำขอ export
    static async deleteExportRequest(req, res) {
        try {
            const { requestId } = req.params;
            const userId = req.user.id;

            const success = await ExportRequest.delete(requestId, userId);

            if (!success) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบคำขอ export ที่ต้องการลบ'
                });
            }

            res.json({
                success: true,
                message: 'ลบคำขอ export เรียบร้อย'
            });
        } catch (error) {
            console.error('Error deleting export request:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการลบคำขอ export',
                error: error.message
            });
        }
    }

    // ทำความสะอาดไฟล์ที่หมดอายุ (สำหรับ Admin/System)
    static async cleanExpiredFiles(req, res) {
        try {
            const result = await ExportRequest.cleanExpiredFiles();

            res.json({
                success: true,
                message: `ลบไฟล์ที่หมดอายุ ${result.deleted_files} ไฟล์ และ records ${result.deleted_records} รายการ`,
                data: result
            });
        } catch (error) {
            console.error('Error cleaning expired files:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการทำความสะอาดไฟล์ที่หมดอายุ',
                error: error.message
            });
        }
    }

    // ดึงคำขอ export ที่ล้มเหลว (สำหรับ Admin)
    static async getFailedRequests(req, res) {
        try {
            const { page = 1, limit = 20 } = req.query;
            const offset = (page - 1) * limit;

            const requests = await ExportRequest.getFailedRequests(parseInt(limit), parseInt(offset));

            res.json({
                success: true,
                data: {
                    requests,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: requests.length
                    }
                }
            });
        } catch (error) {
            console.error('Error getting failed export requests:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงคำขอ export ที่ล้มเหลว',
                error: error.message
            });
        }
    }
}

module.exports = ExportController;
