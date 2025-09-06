const express = require('express');
const router = express.Router();
const InventoryController = require('../controllers/inventoryController');
const { authenticateToken, requireRole } = require('../middleware/auth');
const { validateInventoryData, validateStockUpdate } = require('../middleware/validation');

// ===== INVENTORY MANAGEMENT ROUTES =====

// Get all inventory items (Admin/Staff)
router.get('/', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    InventoryController.getAllInventory
);

// Get inventory statistics (Admin/Staff)
router.get('/statistics', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    InventoryController.getStatistics
);

// Get low stock items (Admin/Staff)
router.get('/low-stock', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    InventoryController.getLowStockItems
);

// Get recent stock movements (Admin/Staff)
router.get('/movements/recent', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    InventoryController.getRecentMovements
);

// Get stock movements with filters (Admin/Staff)
router.get('/movements', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    InventoryController.getStockMovements
);

// Get inventory by ID (Admin/Staff)
router.get('/:id', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    InventoryController.getInventoryById
);

// Get inventory by product ID (Admin/Staff)
router.get('/product/:productId', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    InventoryController.getInventoryByProduct
);

// Check stock availability (Admin/Staff/Customer for order validation)
router.get('/product/:productId/availability', 
    authenticateToken, 
    InventoryController.checkAvailability
);

// Create new inventory record (Admin only)
router.post('/', 
    authenticateToken, 
    requireRole(['admin']), 
    validateInventoryData, 
    InventoryController.createInventory
);

// Update inventory (Admin only)
router.put('/:id', 
    authenticateToken, 
    requireRole(['admin']), 
    InventoryController.updateInventory
);

// Update stock quantity (Admin/Staff)
router.patch('/product/:productId/stock', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    validateStockUpdate, 
    InventoryController.updateStock
);

// Restore deleted inventory (Admin only)
router.patch('/:id/restore', 
    authenticateToken, 
    requireRole(['admin']), 
    InventoryController.restoreInventory
);

// Delete inventory (soft delete - Admin only)
router.delete('/:id', 
    authenticateToken, 
    requireRole(['admin']), 
    InventoryController.deleteInventory
);

module.exports = router;
