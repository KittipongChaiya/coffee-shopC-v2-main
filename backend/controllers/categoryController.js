const Category = require('../models/Category');
const { validationResult } = require('express-validator');

class CategoryController {
    // Get all categories
    static async getAllCategories(req, res) {
        try {
            const { include_inactive, with_product_count } = req.query;
            
            let categories;
            if (with_product_count === 'true') {
                categories = await Category.findAllWithProductCount();
            } else {
                categories = await Category.findAll(include_inactive === 'true');
            }
            
            res.status(200).json({
                success: true,
                message: 'Categories retrieved successfully',
                data: categories,
                count: categories.length
            });
        } catch (error) {
            console.error('Error in getAllCategories:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve categories',
                error: error.message
            });
        }
    }

    // Get category by ID
    static async getCategoryById(req, res) {
        try {
            const { id } = req.params;
            
            if (!id || isNaN(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid category ID is required'
                });
            }

            const category = await Category.findById(parseInt(id));
            
            if (!category) {
                return res.status(404).json({
                    success: false,
                    message: 'Category not found'
                });
            }

            res.status(200).json({
                success: true,
                message: 'Category retrieved successfully',
                data: category
            });
        } catch (error) {
            console.error('Error in getCategoryById:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve category',
                error: error.message
            });
        }
    }

    // Create new category
    static async createCategory(req, res) {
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

            const categoryData = req.body;
            
            // Additional validation
            const validationErrors = Category.validateCategoryData(categoryData);
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: validationErrors
                });
            }

            const category = await Category.create(categoryData);

            res.status(201).json({
                success: true,
                message: 'Category created successfully',
                data: category
            });
        } catch (error) {
            console.error('Error in createCategory:', error);
            
            if (error.message.includes('already exists')) {
                return res.status(409).json({
                    success: false,
                    message: error.message
                });
            }
            
            res.status(500).json({
                success: false,
                message: 'Failed to create category',
                error: error.message
            });
        }
    }

    // Update category
    static async updateCategory(req, res) {
        try {
            const { id } = req.params;
            
            if (!id || isNaN(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid category ID is required'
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
            const validationErrors = Category.validateCategoryData(updateData, true);
            if (validationErrors.length > 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Validation failed',
                    errors: validationErrors
                });
            }

            const category = await Category.findById(parseInt(id));
            
            if (!category) {
                return res.status(404).json({
                    success: false,
                    message: 'Category not found'
                });
            }

            const updatedCategory = await category.update(updateData);

            res.status(200).json({
                success: true,
                message: 'Category updated successfully',
                data: updatedCategory
            });
        } catch (error) {
            console.error('Error in updateCategory:', error);
            
            if (error.message.includes('already exists')) {
                return res.status(409).json({
                    success: false,
                    message: error.message
                });
            }
            
            res.status(500).json({
                success: false,
                message: 'Failed to update category',
                error: error.message
            });
        }
    }

    // Delete category (soft delete)
    static async deleteCategory(req, res) {
        try {
            const { id } = req.params;
            const { hard_delete } = req.query;
            
            if (!id || isNaN(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid category ID is required'
                });
            }

            const category = await Category.findById(parseInt(id));
            
            if (!category) {
                return res.status(404).json({
                    success: false,
                    message: 'Category not found'
                });
            }

            if (hard_delete === 'true') {
                await category.hardDelete();
                res.status(200).json({
                    success: true,
                    message: 'Category permanently deleted'
                });
            } else {
                await category.softDelete();
                res.status(200).json({
                    success: true,
                    message: 'Category deactivated successfully',
                    data: category
                });
            }
        } catch (error) {
            console.error('Error in deleteCategory:', error);
            
            if (error.message.includes('existing products')) {
                return res.status(409).json({
                    success: false,
                    message: error.message
                });
            }
            
            res.status(500).json({
                success: false,
                message: 'Failed to delete category',
                error: error.message
            });
        }
    }

    // Reorder categories
    static async reorderCategories(req, res) {
        try {
            const { categories } = req.body;
            
            if (!categories || !Array.isArray(categories)) {
                return res.status(400).json({
                    success: false,
                    message: 'Categories array is required'
                });
            }

            // Validate each category order item
            for (const item of categories) {
                if (!item.id || !Number.isInteger(item.sort_order)) {
                    return res.status(400).json({
                        success: false,
                        message: 'Each category must have valid id and sort_order'
                    });
                }
            }

            await Category.reorder(categories);

            res.status(200).json({
                success: true,
                message: 'Categories reordered successfully'
            });
        } catch (error) {
            console.error('Error in reorderCategories:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to reorder categories',
                error: error.message
            });
        }
    }

    // Get category statistics
    static async getCategoryStats(req, res) {
        try {
            const categories = await Category.findAllWithProductCount();
            
            const stats = {
                total_categories: categories.length,
                active_categories: categories.filter(c => c.is_active).length,
                total_products: categories.reduce((sum, c) => sum + c.product_count, 0),
                available_products: categories.reduce((sum, c) => sum + c.available_product_count, 0),
                categories_with_products: categories.filter(c => c.product_count > 0).length,
                empty_categories: categories.filter(c => c.product_count === 0).length
            };

            res.status(200).json({
                success: true,
                message: 'Category statistics retrieved successfully',
                data: stats
            });
        } catch (error) {
            console.error('Error in getCategoryStats:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to retrieve category statistics',
                error: error.message
            });
        }
    }

    // Restore category (set is_active to true)
    static async restoreCategory(req, res) {
        try {
            const { id } = req.params;
            
            if (!id || isNaN(id)) {
                return res.status(400).json({
                    success: false,
                    message: 'Valid category ID is required'
                });
            }

            const category = await Category.findById(parseInt(id));
            
            if (!category) {
                return res.status(404).json({
                    success: false,
                    message: 'Category not found'
                });
            }

            if (category.is_active) {
                return res.status(400).json({
                    success: false,
                    message: 'Category is already active'
                });
            }

            const restoredCategory = await category.update({ is_active: true });

            res.status(200).json({
                success: true,
                message: 'Category restored successfully',
                data: restoredCategory
            });
        } catch (error) {
            console.error('Error in restoreCategory:', error);
            res.status(500).json({
                success: false,
                message: 'Failed to restore category',
                error: error.message
            });
        }
    }
}

module.exports = CategoryController;
