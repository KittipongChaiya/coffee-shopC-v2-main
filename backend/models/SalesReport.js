const pool = require('../config/database');

class SalesReport {
    constructor(data = {}) {
        this.id = data.id;
        this.report_date = data.report_date;
        this.total_orders = data.total_orders || 0;
        this.total_revenue = data.total_revenue || 0.00;
        this.total_cost = data.total_cost || 0.00;
        this.total_profit = data.total_profit || 0.00;
        this.avg_order_value = data.avg_order_value || 0.00;
        this.best_selling_product_id = data.best_selling_product_id;
        this.best_selling_product_quantity = data.best_selling_product_quantity || 0;
        this.total_customers = data.total_customers || 0;
        this.new_customers = data.new_customers || 0;
        this.returning_customers = data.returning_customers || 0;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    // Generate daily sales summary
    static async generateDailySummary(date = null) {
        try {
            const targetDate = date || new Date().toISOString().split('T')[0];
            
            const query = `SELECT generate_daily_sales_summary($1) as success`;
            const result = await pool.query(query, [targetDate]);
            
            return result.rows[0].success;
        } catch (error) {
            throw new Error(`Error generating daily sales summary: ${error.message}`);
        }
    }

    // Get daily sales summary
    static async getDailySummary(date) {
        try {
            const query = `
                SELECT dss.*, p.name as best_selling_product_name
                FROM daily_sales_summary dss
                LEFT JOIN products p ON dss.best_selling_product_id = p.id
                WHERE dss.report_date = $1
            `;
            
            const result = await pool.query(query, [date]);
            return result.rows.length > 0 ? new SalesReport(result.rows[0]) : null;
        } catch (error) {
            throw new Error(`Error getting daily sales summary: ${error.message}`);
        }
    }

    // Get sales summary for date range
    static async getSummaryByDateRange(startDate, endDate) {
        try {
            const query = `
                SELECT 
                    dss.*,
                    p.name as best_selling_product_name
                FROM daily_sales_summary dss
                LEFT JOIN products p ON dss.best_selling_product_id = p.id
                WHERE dss.report_date BETWEEN $1 AND $2
                ORDER BY dss.report_date DESC
            `;
            
            const result = await pool.query(query, [startDate, endDate]);
            return result.rows.map(row => new SalesReport(row));
        } catch (error) {
            throw new Error(`Error getting sales summary by date range: ${error.message}`);
        }
    }

    // Get monthly sales summary
    static async getMonthlySummary(year, month) {
        try {
            const query = `
                SELECT 
                    DATE_TRUNC('month', report_date) as month,
                    SUM(total_orders) as total_orders,
                    SUM(total_revenue) as total_revenue,
                    SUM(total_cost) as total_cost,
                    SUM(total_profit) as total_profit,
                    AVG(avg_order_value) as avg_order_value,
                    SUM(total_customers) as total_customers,
                    SUM(new_customers) as new_customers,
                    SUM(returning_customers) as returning_customers,
                    COUNT(*) as days_count
                FROM daily_sales_summary
                WHERE EXTRACT(YEAR FROM report_date) = $1
                AND EXTRACT(MONTH FROM report_date) = $2
                GROUP BY DATE_TRUNC('month', report_date)
            `;
            
            const result = await pool.query(query, [year, month]);
            return result.rows[0] || null;
        } catch (error) {
            throw new Error(`Error getting monthly sales summary: ${error.message}`);
        }
    }

    // Get yearly sales summary
    static async getYearlySummary(year) {
        try {
            const query = `
                SELECT 
                    EXTRACT(YEAR FROM report_date) as year,
                    SUM(total_orders) as total_orders,
                    SUM(total_revenue) as total_revenue,
                    SUM(total_cost) as total_cost,
                    SUM(total_profit) as total_profit,
                    AVG(avg_order_value) as avg_order_value,
                    SUM(total_customers) as total_customers,
                    SUM(new_customers) as new_customers,
                    SUM(returning_customers) as returning_customers,
                    COUNT(*) as days_count
                FROM daily_sales_summary
                WHERE EXTRACT(YEAR FROM report_date) = $1
                GROUP BY EXTRACT(YEAR FROM report_date)
            `;
            
            const result = await pool.query(query, [year]);
            return result.rows[0] || null;
        } catch (error) {
            throw new Error(`Error getting yearly sales summary: ${error.message}`);
        }
    }

    // Get product sales summary
    static async getProductSalesSummary(filters = {}) {
        try {
            let query = `
                SELECT 
                    pss.product_id,
                    p.name as product_name,
                    c.name as category_name,
                    SUM(pss.quantity_sold) as total_quantity_sold,
                    SUM(pss.total_revenue) as total_revenue,
                    SUM(pss.total_cost) as total_cost,
                    SUM(pss.total_profit) as total_profit,
                    AVG(pss.avg_selling_price) as avg_selling_price,
                    COUNT(*) as sales_days
                FROM product_sales_summary pss
                JOIN products p ON pss.product_id = p.id
                LEFT JOIN categories c ON p.category_id = c.id
                WHERE 1=1
            `;
            
            const values = [];
            let paramCount = 0;

            // Apply filters
            if (filters.product_id) {
                paramCount++;
                query += ` AND pss.product_id = $${paramCount}`;
                values.push(filters.product_id);
            }

            if (filters.category_id) {
                paramCount++;
                query += ` AND p.category_id = $${paramCount}`;
                values.push(filters.category_id);
            }

            if (filters.date_from) {
                paramCount++;
                query += ` AND pss.report_date >= $${paramCount}`;
                values.push(filters.date_from);
            }

            if (filters.date_to) {
                paramCount++;
                query += ` AND pss.report_date <= $${paramCount}`;
                values.push(filters.date_to);
            }

            query += ` GROUP BY pss.product_id, p.name, c.name`;

            // Sorting
            const sortBy = filters.sort_by || 'total_revenue';
            const sortOrder = filters.sort_order || 'DESC';
            query += ` ORDER BY ${sortBy} ${sortOrder}`;

            // Pagination
            if (filters.limit) {
                paramCount++;
                query += ` LIMIT $${paramCount}`;
                values.push(filters.limit);
            }

            const result = await pool.query(query, values);
            return result.rows;
        } catch (error) {
            throw new Error(`Error getting product sales summary: ${error.message}`);
        }
    }

    // Get top selling products
    static async getTopSellingProducts(limit = 10, dateRange = null) {
        try {
            let query = `
                SELECT 
                    pss.product_id,
                    p.name as product_name,
                    p.price as current_price,
                    c.name as category_name,
                    SUM(pss.quantity_sold) as total_quantity_sold,
                    SUM(pss.total_revenue) as total_revenue,
                    SUM(pss.total_profit) as total_profit,
                    AVG(pss.avg_selling_price) as avg_selling_price
                FROM product_sales_summary pss
                JOIN products p ON pss.product_id = p.id
                LEFT JOIN categories c ON p.category_id = c.id
            `;
            
            const values = [];
            let paramCount = 0;

            if (dateRange) {
                query += ` WHERE pss.report_date BETWEEN $1 AND $2`;
                values.push(dateRange.start, dateRange.end);
                paramCount = 2;
            }

            query += ` GROUP BY pss.product_id, p.name, p.price, c.name
                      ORDER BY SUM(pss.quantity_sold) DESC`;

            if (limit) {
                paramCount++;
                query += ` LIMIT $${paramCount}`;
                values.push(limit);
            }

            const result = await pool.query(query, values);
            return result.rows;
        } catch (error) {
            throw new Error(`Error getting top selling products: ${error.message}`);
        }
    }

    // Get sales trends
    static async getSalesTrends(period = 'daily', limit = 30) {
        try {
            let dateFormat;
            switch (period) {
                case 'weekly':
                    dateFormat = "DATE_TRUNC('week', report_date)";
                    break;
                case 'monthly':
                    dateFormat = "DATE_TRUNC('month', report_date)";
                    break;
                default:
                    dateFormat = "report_date";
            }

            const query = `
                SELECT 
                    ${dateFormat} as period,
                    SUM(total_orders) as total_orders,
                    SUM(total_revenue) as total_revenue,
                    SUM(total_profit) as total_profit,
                    AVG(avg_order_value) as avg_order_value,
                    SUM(total_customers) as total_customers
                FROM daily_sales_summary
                GROUP BY ${dateFormat}
                ORDER BY ${dateFormat} DESC
                LIMIT $1
            `;
            
            const result = await pool.query(query, [limit]);
            return result.rows;
        } catch (error) {
            throw new Error(`Error getting sales trends: ${error.message}`);
        }
    }

    // Get customer analytics
    static async getCustomerAnalytics(dateRange = null) {
        try {
            let query = `
                SELECT 
                    SUM(total_customers) as total_customers,
                    SUM(new_customers) as new_customers,
                    SUM(returning_customers) as returning_customers,
                    ROUND(
                        CASE 
                            WHEN SUM(total_customers) > 0 
                            THEN (SUM(returning_customers)::DECIMAL / SUM(total_customers)) * 100 
                            ELSE 0 
                        END, 2
                    ) as retention_rate,
                    AVG(avg_order_value) as avg_order_value
                FROM daily_sales_summary
            `;
            
            const values = [];
            let paramCount = 0;

            if (dateRange) {
                query += ` WHERE report_date BETWEEN $1 AND $2`;
                values.push(dateRange.start, dateRange.end);
                paramCount = 2;
            }

            const result = await pool.query(query, values);
            return result.rows[0];
        } catch (error) {
            throw new Error(`Error getting customer analytics: ${error.message}`);
        }
    }

    // Get revenue by category
    static async getRevenueByCategory(dateRange = null) {
        try {
            let query = `
                SELECT 
                    c.id as category_id,
                    c.name as category_name,
                    SUM(pss.quantity_sold) as total_quantity_sold,
                    SUM(pss.total_revenue) as total_revenue,
                    SUM(pss.total_profit) as total_profit,
                    COUNT(DISTINCT pss.product_id) as products_count
                FROM product_sales_summary pss
                JOIN products p ON pss.product_id = p.id
                JOIN categories c ON p.category_id = c.id
            `;
            
            const values = [];
            let paramCount = 0;

            if (dateRange) {
                query += ` WHERE pss.report_date BETWEEN $1 AND $2`;
                values.push(dateRange.start, dateRange.end);
                paramCount = 2;
            }

            query += ` GROUP BY c.id, c.name
                      ORDER BY SUM(pss.total_revenue) DESC`;

            const result = await pool.query(query, values);
            return result.rows;
        } catch (error) {
            throw new Error(`Error getting revenue by category: ${error.message}`);
        }
    }

    // Get dashboard summary
    static async getDashboardSummary(dateRange = null) {
        try {
            const today = new Date().toISOString().split('T')[0];
            const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];

            // Get today's and yesterday's data for comparison
            const todayData = await this.getDailySummary(today);
            const yesterdayData = await this.getDailySummary(yesterday);

            // Get period data if date range provided
            let periodData = null;
            if (dateRange) {
                const periodSummaries = await this.getSummaryByDateRange(dateRange.start, dateRange.end);
                periodData = {
                    total_orders: periodSummaries.reduce((sum, day) => sum + day.total_orders, 0),
                    total_revenue: periodSummaries.reduce((sum, day) => sum + parseFloat(day.total_revenue), 0),
                    total_profit: periodSummaries.reduce((sum, day) => sum + parseFloat(day.total_profit), 0),
                    avg_order_value: periodSummaries.length > 0 
                        ? periodSummaries.reduce((sum, day) => sum + parseFloat(day.avg_order_value), 0) / periodSummaries.length 
                        : 0,
                    total_customers: periodSummaries.reduce((sum, day) => sum + day.total_customers, 0)
                };
            }

            // Get top products and categories
            const topProducts = await this.getTopSellingProducts(5, dateRange);
            const categoryRevenue = await this.getRevenueByCategory(dateRange);

            return {
                today: todayData,
                yesterday: yesterdayData,
                period: periodData,
                top_products: topProducts,
                category_revenue: categoryRevenue,
                comparison: todayData && yesterdayData ? {
                    revenue_change: ((parseFloat(todayData.total_revenue) - parseFloat(yesterdayData.total_revenue)) / parseFloat(yesterdayData.total_revenue) * 100).toFixed(2),
                    orders_change: ((todayData.total_orders - yesterdayData.total_orders) / yesterdayData.total_orders * 100).toFixed(2),
                    customers_change: ((todayData.total_customers - yesterdayData.total_customers) / yesterdayData.total_customers * 100).toFixed(2)
                } : null
            };
        } catch (error) {
            throw new Error(`Error getting dashboard summary: ${error.message}`);
        }
    }

    // Convert to JSON
    toJSON() {
        return {
            id: this.id,
            report_date: this.report_date,
            total_orders: this.total_orders,
            total_revenue: parseFloat(this.total_revenue),
            total_cost: parseFloat(this.total_cost),
            total_profit: parseFloat(this.total_profit),
            avg_order_value: parseFloat(this.avg_order_value),
            best_selling_product_id: this.best_selling_product_id,
            best_selling_product_name: this.best_selling_product_name,
            best_selling_product_quantity: this.best_selling_product_quantity,
            total_customers: this.total_customers,
            new_customers: this.new_customers,
            returning_customers: this.returning_customers,
            created_at: this.created_at,
            updated_at: this.updated_at
        };
    }
}

module.exports = SalesReport;
