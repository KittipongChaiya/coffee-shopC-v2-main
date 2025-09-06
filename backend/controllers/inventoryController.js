const Inventory = require('../models/Inventory');
const StockMovement = require('../models/StockMovement');
const StockAlert = require('../models/StockAlert');
const Product = require('../models/Product');

class InventoryController {
    // Get all inventory items
    static async getAllInventory(req, res) {
        try {
            const {
                category_id,
                stock_status,
                search,
                sort_by = 'updated_at',
                sort_order = 'DESC',
                page = 1,
                limit = 20
            } = req.query;

            const offset = (page - 1) * limit;
            
            const filters = {
                category_id,
                stock_status,
                search,
                sort_by,
                sort_order,
                limit: parseInt(limit),
                offset: parseInt(offset)
            };

            const inventory = await Inventory.findAll(filters);
            const statistics = await Inventory.getStatistics();

            res.json({
                success: true,
                data: {
                    inventory: inventory.map(item => item.toJSON()),
                    statistics,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: inventory.length
                    }
                }
            });
        } catch (error) {
            console.error('Get inventory error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลสต็อก',
                error: error.message
            });
        }
    }

    // Get inventory by ID
    static async getInventoryById(req, res) {
        try {
            const { id } = req.params;
            const inventory = await Inventory.findById(id);

            if (!inventory) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบข้อมูลสต็อก'
                });
            }

            // Get recent stock movements
            const movements = await StockMovement.findByInventory(id, { limit: 10 });

            res.json({
                success: true,
                data: {
                    inventory: inventory.toJSON(),
                    recent_movements: movements.map(movement => movement.toJSON())
                }
            });
        } catch (error) {
            console.error('Get inventory by ID error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลสต็อก',
                error: error.message
            });
        }
    }

    // Get inventory by product ID
    static async getInventoryByProduct(req, res) {
        try {
            const { productId } = req.params;
            const inventory = await Inventory.findByProductId(productId);

            if (!inventory) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบข้อมูลสต็อกสำหรับสินค้านี้'
                });
            }

            res.json({
                success: true,
                data: inventory.toJSON()
            });
        } catch (error) {
            console.error('Get inventory by product error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลสต็อก',
                error: error.message
            });
        }
    }

    // Create new inventory record
    static async createInventory(req, res) {
        try {
            const {
                product_id,
                stock_quantity = 0,
                min_stock_level = 5,
                max_stock_level = 100,
                cost_per_unit = 0.00,
                supplier_name,
                supplier_contact,
                expiry_date,
                batch_number,
                location = 'Main Storage',
                notes
            } = req.body;

            // Validate required fields
            if (!product_id) {
                return res.status(400).json({
                    success: false,
                    message: 'กรุณาระบุรหัสสินค้า'
                });
            }

            // Check if product exists
            const product = await Product.findById(product_id);
            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบสินค้าที่ระบุ'
                });
            }

            // Check if inventory already exists for this product
            const existingInventory = await Inventory.findByProductId(product_id);
            if (existingInventory) {
                return res.status(409).json({
                    success: false,
                    message: 'มีข้อมูลสต็อกสำหรับสินค้านี้อยู่แล้ว'
                });
            }

            const inventoryData = {
                product_id,
                stock_quantity,
                min_stock_level,
                max_stock_level,
                cost_per_unit,
                supplier_name,
                supplier_contact,
                expiry_date,
                batch_number,
                location,
                notes
            };

            const inventory = await Inventory.create(inventoryData);

            // Create initial stock movement if stock_quantity > 0
            if (stock_quantity > 0) {
                await StockMovement.create({
                    inventory_id: inventory.id,
                    movement_type: 'IN',
                    quantity: stock_quantity,
                    previous_quantity: 0,
                    new_quantity: stock_quantity,
                    unit_cost: cost_per_unit,
                    reference_type: 'MANUAL',
                    reason: 'Initial stock',
                    performed_by: req.user?.id
                });
            }

            res.status(201).json({
                success: true,
                message: 'สร้างข้อมูลสต็อกสำเร็จ',
                data: inventory.toJSON()
            });
        } catch (error) {
            console.error('Create inventory error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการสร้างข้อมูลสต็อก',
                error: error.message
            });
        }
    }

    // Update inventory
    static async updateInventory(req, res) {
        try {
            const { id } = req.params;
            const updateData = req.body;

            const inventory = await Inventory.findById(id);
            if (!inventory) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบข้อมูลสต็อก'
                });
            }

            // Remove fields that shouldn't be updated directly
            delete updateData.id;
            delete updateData.product_id;
            delete updateData.stock_quantity; // Use updateStock method instead
            delete updateData.created_at;
            delete updateData.updated_at;

            const updatedInventory = await inventory.update(updateData);

            res.json({
                success: true,
                message: 'อัปเดตข้อมูลสต็อกสำเร็จ',
                data: updatedInventory.toJSON()
            });
        } catch (error) {
            console.error('Update inventory error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการอัปเดตข้อมูลสต็อก',
                error: error.message
            });
        }
    }

    // Update stock quantity
    static async updateStock(req, res) {
        try {
            const { productId } = req.params;
            const {
                quantity_change,
                movement_type,
                unit_cost = 0.00,
                reference_type = 'MANUAL',
                reference_id,
                reason
            } = req.body;

            // Validate required fields
            if (!quantity_change || !movement_type) {
                return res.status(400).json({
                    success: false,
                    message: 'กรุณาระบุจำนวนและประเภทการเคลื่อนไหว'
                });
            }

            // Validate movement type
            const validMovementTypes = ['IN', 'OUT', 'ADJUSTMENT', 'EXPIRED', 'DAMAGED'];
            if (!validMovementTypes.includes(movement_type)) {
                return res.status(400).json({
                    success: false,
                    message: 'ประเภทการเคลื่อนไหวไม่ถูกต้อง'
                });
            }

            const success = await Inventory.updateStock(
                productId,
                quantity_change,
                movement_type,
                {
                    unit_cost,
                    reference_type,
                    reference_id,
                    reason,
                    performed_by: req.user?.id
                }
            );

            if (success) {
                // Get updated inventory
                const updatedInventory = await Inventory.findByProductId(productId);
                
                res.json({
                    success: true,
                    message: 'อัปเดตสต็อกสำเร็จ',
                    data: updatedInventory.toJSON()
                });
            } else {
                res.status(400).json({
                    success: false,
                    message: 'ไม่สามารถอัปเดตสต็อกได้'
                });
            }
        } catch (error) {
            console.error('Update stock error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการอัปเดตสต็อก',
                error: error.message
            });
        }
    }

    // Check stock availability
    static async checkAvailability(req, res) {
        try {
            const { productId } = req.params;
            const { quantity } = req.query;

            if (!quantity || quantity <= 0) {
                return res.status(400).json({
                    success: false,
                    message: 'กรุณาระบุจำนวนที่ต้องการตรวจสอบ'
                });
            }

            const availability = await Inventory.checkAvailability(productId, parseInt(quantity));

            res.json({
                success: true,
                data: availability
            });
        } catch (error) {
            console.error('Check availability error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการตรวจสอบสต็อก',
                error: error.message
            });
        }
    }

    // Get low stock items
    static async getLowStockItems(req, res) {
        try {
            const lowStockItems = await Inventory.getLowStockItems();

            res.json({
                success: true,
                data: lowStockItems.map(item => item.toJSON())
            });
        } catch (error) {
            console.error('Get low stock items error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงข้อมูลสินค้าสต็อกน้อย',
                error: error.message
            });
        }
    }

    // Get inventory statistics
    static async getStatistics(req, res) {
        try {
            const statistics = await Inventory.getStatistics();

            res.json({
                success: true,
                data: statistics
            });
        } catch (error) {
            console.error('Get inventory statistics error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงสถิติสต็อก',
                error: error.message
            });
        }
    }

    // Get stock movements
    static async getStockMovements(req, res) {
        try {
            const {
                inventory_id,
                product_id,
                movement_type,
                reference_type,
                date_from,
                date_to,
                sort_by = 'created_at',
                sort_order = 'DESC',
                page = 1,
                limit = 20
            } = req.query;

            const offset = (page - 1) * limit;
            
            const filters = {
                inventory_id,
                product_id,
                movement_type,
                reference_type,
                date_from,
                date_to,
                sort_by,
                sort_order,
                limit: parseInt(limit),
                offset: parseInt(offset)
            };

            const movements = await StockMovement.findAll(filters);
            const summary = await StockMovement.getSummary(filters);

            res.json({
                success: true,
                data: {
                    movements: movements.map(movement => movement.toJSON()),
                    summary,
                    pagination: {
                        page: parseInt(page),
                        limit: parseInt(limit),
                        total: movements.length
                    }
                }
            });
        } catch (error) {
            console.error('Get stock movements error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงประวัติการเคลื่อนไหวสต็อก',
                error: error.message
            });
        }
    }

    // Get recent stock movements
    static async getRecentMovements(req, res) {
        try {
            const { limit = 10 } = req.query;
            const movements = await StockMovement.getRecent(parseInt(limit));

            res.json({
                success: true,
                data: movements.map(movement => movement.toJSON())
            });
        } catch (error) {
            console.error('Get recent movements error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการดึงประวัติการเคลื่อนไหวล่าสุด',
                error: error.message
            });
        }
    }

    // Delete inventory (soft delete)
    static async deleteInventory(req, res) {
        try {
            const { id } = req.params;
            
            const inventory = await Inventory.findById(id);
            if (!inventory) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบข้อมูลสต็อก'
                });
            }

            const success = await inventory.delete();

            if (success) {
                res.json({
                    success: true,
                    message: 'ลบข้อมูลสต็อกสำเร็จ'
                });
            } else {
                res.status(400).json({
                    success: false,
                    message: 'ไม่สามารถลบข้อมูลสต็อกได้'
                });
            }
        } catch (error) {
            console.error('Delete inventory error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการลบข้อมูลสต็อก',
                error: error.message
            });
        }
    }

    // Restore inventory
    static async restoreInventory(req, res) {
        try {
            const { id } = req.params;
            
            const inventory = await Inventory.findById(id);
            if (!inventory) {
                return res.status(404).json({
                    success: false,
                    message: 'ไม่พบข้อมูลสต็อก'
                });
            }

            const success = await inventory.restore();

            if (success) {
                res.json({
                    success: true,
                    message: 'กู้คืนข้อมูลสต็อกสำเร็จ',
                    data: inventory.toJSON()
                });
            } else {
                res.status(400).json({
                    success: false,
                    message: 'ไม่สามารถกู้คืนข้อมูลสต็อกได้'
                });
            }
        } catch (error) {
            console.error('Restore inventory error:', error);
            res.status(500).json({
                success: false,
                message: 'เกิดข้อผิดพลาดในการกู้คืนข้อมูลสต็อก',
                error: error.message
            });
        }
    }
}

module.exports = InventoryController;
