const multer = require('multer');
const path = require('path');
const fs = require('fs').promises;
const sharp = require('sharp');

class UploadController {
    // Configure multer for file uploads
    static configureMulter() {
        // Create uploads directory if it doesn't exist
        const uploadDir = path.join(__dirname, '../uploads');
        
        const storage = multer.diskStorage({
            destination: async (req, file, cb) => {
                try {
                    const { type } = req.params; // 'categories' or 'products'
                    const typeDir = path.join(uploadDir, type);
                    
                    // Create directory if it doesn't exist
                    await fs.mkdir(typeDir, { recursive: true });
                    cb(null, typeDir);
                } catch (error) {
                    cb(error);
                }
            },
            filename: (req, file, cb) => {
                // Generate unique filename
                const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
                const ext = path.extname(file.originalname).toLowerCase();
                cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
            }
        });

        const fileFilter = (req, file, cb) => {
            // Check file type
            const allowedTypes = /jpeg|jpg|png|gif|webp/;
            const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
            const mimetype = allowedTypes.test(file.mimetype);

            if (mimetype && extname) {
                return cb(null, true);
            } else {
                cb(new Error('Only image files (JPEG, JPG, PNG, GIF, WebP) are allowed'));
            }
        };

        return multer({
            storage: storage,
            limits: {
                fileSize: 5 * 1024 * 1024, // 5MB limit
                files: 1 // Only one file at a time
            },
            fileFilter: fileFilter
        });
    }

    // Upload single image
    static async uploadImage(req, res) {
        try {
            const { type } = req.params; // 'categories' or 'products'
            
            if (!['categories', 'products'].includes(type)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid upload type. Must be "categories" or "products"'
                });
            }

            if (!req.file) {
                return res.status(400).json({
                    success: false,
                    message: 'No file uploaded'
                });
            }

            const file = req.file;
            const originalPath = file.path;
            
            // Generate different sizes for responsive images
            const sizes = {
                thumbnail: { width: 150, height: 150 },
                medium: { width: 400, height: 400 },
                large: { width: 800, height: 600 }
            };

            const processedImages = {};
            const baseFilename = path.parse(file.filename).name;
            const baseDir = path.dirname(originalPath);

            // Process images in different sizes
            for (const [sizeName, dimensions] of Object.entries(sizes)) {
                const outputPath = path.join(baseDir, `${baseFilename}-${sizeName}.webp`);
                
                await sharp(originalPath)
                    .resize(dimensions.width, dimensions.height, {
                        fit: 'cover',
                        position: 'center'
                    })
                    .webp({ quality: 85 })
                    .toFile(outputPath);

                processedImages[sizeName] = `/uploads/${type}/${path.basename(outputPath)}`;
            }

            // Keep original image as well
            const originalOutputPath = path.join(baseDir, `${baseFilename}-original${path.extname(file.filename)}`);
            await fs.rename(originalPath, originalOutputPath);
            processedImages.original = `/uploads/${type}/${path.basename(originalOutputPath)}`;

            // Return image URLs
            res.status(200).json({
                success: true,
                message: 'Image uploaded successfully',
                data: {
                    filename: file.filename,
                    originalName: file.originalname,
                    size: file.size,
                    type: type,
                    urls: processedImages
                }
            });

        } catch (error) {
            console.error('Error in uploadImage:', error);
            
            // Clean up uploaded file if processing failed
            if (req.file && req.file.path) {
                try {
                    await fs.unlink(req.file.path);
                } catch (unlinkError) {
                    console.error('Error cleaning up file:', unlinkError);
                }
            }

            res.status(500).json({
                success: false,
                message: 'Failed to upload image',
                error: error.message
            });
        }
    }

    // Delete image
    static async deleteImage(req, res) {
        try {
            const { type, filename } = req.params;
            
            if (!['categories', 'products'].includes(type)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid upload type'
                });
            }

            if (!filename) {
                return res.status(400).json({
                    success: false,
                    message: 'Filename is required'
                });
            }

            const uploadDir = path.join(__dirname, '../uploads', type);
            const baseFilename = path.parse(filename).name;
            
            // Delete all variants of the image
            const variants = ['thumbnail', 'medium', 'large', 'original'];
            const deletedFiles = [];
            
            for (const variant of variants) {
                const possibleExtensions = ['.webp', '.jpg', '.jpeg', '.png', '.gif'];
                
                for (const ext of possibleExtensions) {
                    const filePath = path.join(uploadDir, `${baseFilename}-${variant}${ext}`);
                    
                    try {
                        await fs.access(filePath);
                        await fs.unlink(filePath);
                        deletedFiles.push(`${baseFilename}-${variant}${ext}`);
                    } catch (error) {
                        // File doesn't exist, continue
                    }
                }
            }

            if (deletedFiles.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Image not found'
                });
            }

            res.status(200).json({
                success: true,
                message: 'Image deleted successfully',
                data: {
                    deleted_files: deletedFiles
                }
            });

        } catch (error) {
            console.error('Error in deleteImage:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to delete image',
                error: error.message
            });
        }
    }

    // Get image info
    static async getImageInfo(req, res) {
        try {
            const { type, filename } = req.params;
            
            if (!['categories', 'products'].includes(type)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid upload type'
                });
            }

            const uploadDir = path.join(__dirname, '../uploads', type);
            const filePath = path.join(uploadDir, filename);
            
            try {
                const stats = await fs.stat(filePath);
                const metadata = await sharp(filePath).metadata();
                
                res.status(200).json({
                    success: true,
                    message: 'Image info retrieved successfully',
                    data: {
                        filename: filename,
                        size: stats.size,
                        width: metadata.width,
                        height: metadata.height,
                        format: metadata.format,
                        created: stats.birthtime,
                        modified: stats.mtime,
                        url: `/uploads/${type}/${filename}`
                    }
                });
            } catch (error) {
                return res.status(404).json({
                    success: false,
                    message: 'Image not found'
                });
            }

        } catch (error) {
            console.error('Error in getImageInfo:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to get image info',
                error: error.message
            });
        }
    }

    // List images in directory
    static async listImages(req, res) {
        try {
            const { type } = req.params;
            const { page = 1, limit = 20 } = req.query;
            
            if (!['categories', 'products'].includes(type)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid upload type'
                });
            }

            const uploadDir = path.join(__dirname, '../uploads', type);
            
            try {
                const files = await fs.readdir(uploadDir);
                const imageFiles = files.filter(file => {
                    const ext = path.extname(file).toLowerCase();
                    return ['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext);
                });

                // Pagination
                const startIndex = (page - 1) * limit;
                const endIndex = startIndex + parseInt(limit);
                const paginatedFiles = imageFiles.slice(startIndex, endIndex);

                // Get file info for each image
                const imagesInfo = await Promise.all(
                    paginatedFiles.map(async (filename) => {
                        try {
                            const filePath = path.join(uploadDir, filename);
                            const stats = await fs.stat(filePath);
                            
                            return {
                                filename: filename,
                                size: stats.size,
                                created: stats.birthtime,
                                modified: stats.mtime,
                                url: `/uploads/${type}/${filename}`
                            };
                        } catch (error) {
                            return null;
                        }
                    })
                );

                const validImages = imagesInfo.filter(img => img !== null);

                res.status(200).json({
                    success: true,
                    message: 'Images retrieved successfully',
                    data: validImages,
                    pagination: {
                        current_page: parseInt(page),
                        per_page: parseInt(limit),
                        total_items: imageFiles.length,
                        total_pages: Math.ceil(imageFiles.length / limit)
                    }
                });

            } catch (error) {
                // Directory doesn't exist
                res.status(200).json({
                    success: true,
                    message: 'No images found',
                    data: [],
                    pagination: {
                        current_page: 1,
                        per_page: parseInt(limit),
                        total_items: 0,
                        total_pages: 0
                    }
                });
            }

        } catch (error) {
            console.error('Error in listImages:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to list images',
                error: error.message
            });
        }
    }

    // Cleanup unused images
    static async cleanupImages(req, res) {
        try {
            const { type } = req.params;
            
            if (!['categories', 'products'].includes(type)) {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid upload type'
                });
            }

            const uploadDir = path.join(__dirname, '../uploads', type);
            const pool = require('../config/database');
            
            try {
                const files = await fs.readdir(uploadDir);
                const imageFiles = files.filter(file => {
                    const ext = path.extname(file).toLowerCase();
                    return ['.jpg', '.jpeg', '.png', '.gif', '.webp'].includes(ext);
                });

                // Get used images from database
                let usedImages = [];
                if (type === 'categories') {
                    const result = await pool.query('SELECT image_url FROM categories WHERE image_url IS NOT NULL');
                    usedImages = result.rows.map(row => path.basename(row.image_url));
                } else if (type === 'products') {
                    const result = await pool.query('SELECT image_url FROM products WHERE image_url IS NOT NULL');
                    usedImages = result.rows.map(row => path.basename(row.image_url));
                }

                // Find unused images
                const unusedImages = imageFiles.filter(filename => {
                    const baseFilename = filename.replace(/-(?:thumbnail|medium|large|original)/, '');
                    return !usedImages.some(used => used.includes(baseFilename));
                });

                // Delete unused images
                const deletedFiles = [];
                for (const filename of unusedImages) {
                    try {
                        const filePath = path.join(uploadDir, filename);
                        await fs.unlink(filePath);
                        deletedFiles.push(filename);
                    } catch (error) {
                        console.error(`Error deleting ${filename}:`, error);
                    }
                }

                res.status(200).json({
                    success: true,
                    message: 'Image cleanup completed',
                    data: {
                        total_files: imageFiles.length,
                        used_files: imageFiles.length - unusedImages.length,
                        deleted_files: deletedFiles.length,
                        deleted_list: deletedFiles
                    }
                });

            } catch (error) {
                res.status(500).json({
                    success: false,
                    message: 'Failed to cleanup images',
                    error: error.message
                });
            }

        } catch (error) {
            console.error('Error in cleanupImages:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to cleanup images',
                error: error.message
            });
        }
    }
}

module.exports = UploadController;
