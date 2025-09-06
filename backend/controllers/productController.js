const Product = require('../models/Product');
const { validationResult } = require('express-validator');

class ProductController {
    // Get all products with filters
    static async getAllProducts(req, res) {
        try {
            const filters = {
                category_id: req.query.category_id ? parseInt(req.query.category_id) : undefined,
                is_available: req.query.is_available !== undefined ? req.query.is_available === 'true' : undefined,
                is_featured: req.query.is_featured !== undefined ? req.query.is_featured === 'true' : undefined,
                search: req.query.search,
                tags: req.query.tags ? req.query.tags.split(',') : undefined,
                include_inactive_categories: req.query.include_inactive_categories === 'true'
            };

            const products = await Product.findAll(filters);
            
            res.status(200).json({
                success: true,
                message: 'Products retrieved successfully',
                data: products,
                count: products.length,
                filters: filters
            });
        } catch (error) {
            console.error('Error in getAllProducts:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve products',
                error: error.message
            });
        }
    }

    // Get product by ID
    static async getProductById(req, res) {
        try {
            const { id } = req.params;
            const { include_variants, include_ingredients } = req.query;
            
            if (!id || isNaN(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid product ID is required'
                });
            }

            const product = await Product.findById(
                parseInt(id),
                include_variants === 'true',
                include_ingredients === 'true'
            );
            
            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: 'Product not found'
                });
            }

            res.status(200).json({
                success: true,
                message: 'Product retrieved successfully',
                data: product
            });
        } catch (error) {
            console.error('Error in getProductById:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve product',
                error: error.message
            });
        }
    }

    // Get products by category
    static async getProductsByCategory(req, res) {
        try {
            const { categoryId } = req.params;
            const { available_only } = req.query;
            
            if (!categoryId || isNaN(categoryId)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid category ID is required'
                });
            }

            const products = await Product.findByCategory(
                parseInt(categoryId),
                available_only !== 'false'
            );

            res.status(200).json({
                success: true,
                message: 'Products retrieved successfully',
                data: products,
                count: products.length,
                category_id: parseInt(categoryId)
            });
        } catch (error) {
            console.error('Error in getProductsByCategory:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve products by category',
                error: error.message
            });
        }
    }

    // Get featured products
    static async getFeaturedProducts(req, res) {
        try {
            const products = await Product.findFeatured();

            res.status(200).json({
                success: true,
                message: 'Featured products retrieved successfully',
                data: products,
                count: products.length
            });
        } catch (error) {
            console.error('Error in getFeaturedProducts:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve featured products',
                error: error.message
            });
        }
    }

    // Search products
    static async searchProducts(req, res) {
        try {
            const { q: searchTerm } = req.query;
            
            if (!searchTerm || searchTerm.trim().length < 2) {
                return res.status(400).json({
                    success: false,
                    message: 'Search term must be at least 2 characters long'
                });
            }

            const filters = {
                category_id: req.query.category_id ? parseInt(req.query.category_id) : undefined,
                max_price: req.query.max_price ? parseFloat(req.query.max_price) : undefined,
                min_price: req.query.min_price ? parseFloat(req.query.min_price) : undefined
            };

            const products = await Product.search(searchTerm.trim(), filters);

            res.status(200).json({
                success: true,
                message: 'Search completed successfully',
                data: products,
                count: products.length,
                search_term: searchTerm.trim(),
                filters: filters
            });
        } catch (error) {
            console.error('Error in searchProducts:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to search products',
                error: error.message
            });
        }
    }

    // Create new product
    static async createProduct(req, res) {
        try {
            // Check for validation errors
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const productData = req.body;
            
            // Additional validation
            const validationErrors = Product.validateProductData(productData);
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: validationErrors
                });
            }

            const product = await Product.create(productData);

            res.status(201).json({
                success: true,
                message: 'Product created successfully',
                data: product
            });
        } catch (error) {
            console.error('Error in createProduct:', error);
            
            if (error.message.includes('Invalid or inactive category')) {
                return res.status(400).json({
                    success: false,
                    message: error.message
                });
            }
            
            res.status(500).json({
                success: false,
                message: 'Failed to create product',
                error: error.message
            });
        }
    }

    // Update product
    static async updateProduct(req, res) {
        try {
            const { id } = req.params;
            
            if (!id || isNaN(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid product ID is required'
                });
            }

            // Check for validation errors
            const errors = validationResult(req);
            if (!errors.isEmpty()) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: errors.array()
                });
            }

            const updateData = req.body;
            
            // Additional validation
            const validationErrors = Product.validateProductData(updateData, true);
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: validationErrors
                });
            }

            const product = await Product.findById(parseInt(id));
            
            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: 'Product not found'
                });
            }

            const updatedProduct = await product.update(updateData);

            res.status(200).json({
                success: true,
                message: 'Product updated successfully',
                data: updatedProduct
            });
        } catch (error) {
            console.error('Error in updateProduct:', error);
            
            if (error.message.includes('Invalid or inactive category')) {
                return res.status(400).json({
                    success: false,
                    message: error.message
                });
            }
            
            res.status(500).json({
                success: false,
                message: 'Failed to update product',
                error: error.message
            });
        }
    }

    // Delete product
    static async deleteProduct(req, res) {
        try {
            const { id } = req.params;
            const { hard_delete } = req.query;
            
            if (!id || isNaN(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid product ID is required'
                });
            }

            const product = await Product.findById(parseInt(id));
            
            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: 'Product not found'
                });
            }

            if (hard_delete === 'true') {
                await product.hardDelete();
                res.status(200).json({
                    success: true,
                    message: 'Product permanently deleted'
                });
            } else {
                await product.softDelete();
                res.status(200).json({
                    success: true,
                    message: 'Product deactivated successfully',
                    data: product
                });
            }
        } catch (error) {
            console.error('Error in deleteProduct:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to delete product',
                error: error.message
            });
        }
    }

    // Reorder products within category
    static async reorderProducts(req, res) {
        try {
            const { categoryId } = req.params;
            const { products } = req.body;
            
            if (!categoryId || isNaN(categoryId)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid category ID is required'
                });
            }

            if (!products || !Array.isArray(products)) {
                return res.status(400).json({
                    success: false,
                    message: 'Products array is required'
                });
            }

            // Validate each product order item
            for (const item of products) {
                if (!item.id || !Number.isInteger(item.sort_order)) {
                    return res.status(400).json({
                        success: false,
                        message: 'Each product must have valid id and sort_order'
                    });
                }
            }

            await Product.reorderInCategory(parseInt(categoryId), products);

            res.status(200).json({
                success: true,
                message: 'Products reordered successfully'
            });
        } catch (error) {
            console.error('Error in reorderProducts:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to reorder products',
                error: error.message
            });
        }
    }

    // Toggle product availability
    static async toggleAvailability(req, res) {
        try {
            const { id } = req.params;
            
            if (!id || isNaN(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid product ID is required'
                });
            }

            const product = await Product.findById(parseInt(id));
            
            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: 'Product not found'
                });
            }

            const updatedProduct = await product.update({ 
                is_available: !product.is_available 
            });

            res.status(200).json({
                success: true,
                message: `Product ${updatedProduct.is_available ? 'activated' : 'deactivated'} successfully`,
                data: updatedProduct
            });
        } catch (error) {
            console.error('Error in toggleAvailability:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to toggle product availability',
                error: error.message
            });
        }
    }

    // Toggle featured status
    static async toggleFeatured(req, res) {
        try {
            const { id } = req.params;
            
            if (!id || isNaN(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid product ID is required'
                });
            }

            const product = await Product.findById(parseInt(id));
            
            if (!product) {
                return res.status(404).json({
                    success: false,
                    message: 'Product not found'
                });
            }

            const updatedProduct = await product.update({ 
                is_featured: !product.is_featured 
            });

            res.status(200).json({
                success: true,
                message: `Product ${updatedProduct.is_featured ? 'featured' : 'unfeatured'} successfully`,
                data: updatedProduct
            });
        } catch (error) {
            console.error('Error in toggleFeatured:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to toggle product featured status',
                error: error.message
            });
        }
    }

    // Get product statistics
    static async getProductStats(req, res) {
        try {
            const allProducts = await Product.findAll({ include_inactive_categories: true });
            const availableProducts = allProducts.filter(p => p.is_available);
            const featuredProducts = allProducts.filter(p => p.is_featured && p.is_available);
            
            // Group by category
            const categoryStats = {};
            allProducts.forEach(product => {
                if (!categoryStats[product.category_name]) {
                    categoryStats[product.category_name] = {
                        total: 0,
                        available: 0,
                        featured: 0
                    };
                }
                categoryStats[product.category_name].total++;
                if (product.is_available) {
                    categoryStats[product.category_name].available++;
                    if (product.is_featured) {
                        categoryStats[product.category_name].featured++;
                    }
                }
            });

            const stats = {
                total_products: allProducts.length,
                available_products: availableProducts.length,
                unavailable_products: allProducts.length - availableProducts.length,
                featured_products: featuredProducts.length,
                average_price: availableProducts.length > 0 
                    ? (availableProducts.reduce((sum, p) => sum + p.price, 0) / availableProducts.length).toFixed(2)
                    : 0,
                price_range: availableProducts.length > 0 
                    ? {
                        min: Math.min(...availableProducts.map(p => p.price)),
                        max: Math.max(...availableProducts.map(p => p.price))
                    }
                    : { min: 0, max: 0 },
                category_breakdown: categoryStats
            };

            res.status(200).json({
                success: true,
                message: 'Product statistics retrieved successfully',
                data: stats
            });
        } catch (error) {
            console.error('Error in getProductStats:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve product statistics',
                error: error.message
            });
        }
    }
}

module.exports = ProductController;
