const express = require('express');
const UploadController = require('../controllers/uploadController');
const { authenticateToken, requireRole } = require('../middleware/auth');

const router = express.Router();

// Configure multer middleware
const upload = UploadController.configureMulter();

// Protected routes (authentication required)
// POST /api/upload/:type - Upload image (admin/staff only)
// :type can be 'categories' or 'products'
router.post('/:type', 
    authenticateToken, 
    requireRole(['admin', 'staff']),
    (req, res, next) => {
        upload.single('image')(req, res, (err) => {
            if (err) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(400).json({
                        success: false,
                        message: 'File size too large. Maximum size is 5MB'
                    });
                }
                
                if (err.code === 'LIMIT_FILE_COUNT') {
                    return res.status(400).json({
                        success: false,
                        message: 'Too many files. Only one file allowed'
                    });
                }
                
                return res.status(400).json({
                    success: false,
                    message: err.message || 'File upload error'
                });
            }
            next();
        });
    },
    UploadController.uploadImage
);

// DELETE /api/upload/:type/:filename - Delete image (admin/staff only)
router.delete('/:type/:filename', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    UploadController.deleteImage
);

// GET /api/upload/:type/:filename/info - Get image info (admin/staff only)
router.get('/:type/:filename/info', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    UploadController.getImageInfo
);

// GET /api/upload/:type/list - List images (admin/staff only)
router.get('/:type/list', 
    authenticateToken, 
    requireRole(['admin', 'staff']), 
    UploadController.listImages
);

// POST /api/upload/:type/cleanup - Cleanup unused images (admin only)
router.post('/:type/cleanup', 
    authenticateToken, 
    requireRole(['admin']), 
    UploadController.cleanupImages
);

// Error handling middleware for this router
router.use((error, req, res, next) => {
    console.error('Upload route error:', error);
    
    if (error.code === 'ENOENT') {
        return res.status(404).json({
            success: false,
            message: 'File not found'
        });
    }
    
    if (error.code === 'EACCES') {
        return res.status(403).json({
            success: false,
            message: 'Permission denied'
        });
    }
    
    if (error.code === 'ENOSPC') {
        return res.status(507).json({
            success: false,
            message: 'Insufficient storage space'
        });
    }
    
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
    });
});

module.exports = router;
