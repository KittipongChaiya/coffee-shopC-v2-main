const pool = require('../config/database');

class CustomerProfile {
    constructor(data = {}) {
        this.id = data.id;
        this.user_id = data.user_id;
        this.date_of_birth = data.date_of_birth;
        this.points = data.points || 0;
        this.total_points_earned = data.total_points_earned || 0;
        this.membership_level = data.membership_level || 'bronze';
        this.membership_since = data.membership_since;
        this.last_visit = data.last_visit;
        this.total_orders = data.total_orders || 0;
        this.total_spent = data.total_spent || 0.00;
        this.preferred_contact_method = data.preferred_contact_method || 'email';
        this.marketing_consent = data.marketing_consent || false;
        this.birthday_reward_claimed_year = data.birthday_reward_claimed_year;
        this.created_at = data.created_at;
        this.updated_at = data.updated_at;
    }

    // Create customer profile
    static async create(profileData) {
        try {
            const {
                user_id,
                date_of_birth,
                preferred_contact_method = 'email',
                marketing_consent = false
            } = profileData;

            const query = `
                INSERT INTO customer_profiles (
                    user_id, date_of_birth, preferred_contact_method, marketing_consent
                ) VALUES ($1, $2, $3, $4)
                RETURNING *
            `;

            const values = [user_id, date_of_birth, preferred_contact_method, marketing_consent];
            const result = await pool.query(query, values);
            
            return new CustomerProfile(result.rows[0]);
        } catch (error) {
            throw new Error(`Error creating customer profile: ${error.message}`);
        }
    }

    // Get customer profile by user ID
    static async findByUserId(userId) {
        try {
            const query = `
                SELECT cp.*, u.username, u.email, u.first_name, u.last_name, u.phone
                FROM customer_profiles cp
                JOIN users u ON cp.user_id = u.id
                WHERE cp.user_id = $1
            `;

            const result = await pool.query(query, [userId]);
            
            if (result.rows.length === 0) {
                return null;
            }

            return {
                ...new CustomerProfile(result.rows[0]),
                user: {
                    username: result.rows[0].username,
                    email: result.rows[0].email,
                    first_name: result.rows[0].first_name,
                    last_name: result.rows[0].last_name,
                    phone: result.rows[0].phone
                }
            };
        } catch (error) {
            throw new Error(`Error finding customer profile: ${error.message}`);
        }
    }

    // Get customer profile by ID
    static async findById(id) {
        try {
            const query = `
                SELECT cp.*, u.username, u.email, u.first_name, u.last_name, u.phone
                FROM customer_profiles cp
                JOIN users u ON cp.user_id = u.id
                WHERE cp.id = $1
            `;

            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }

            return {
                ...new CustomerProfile(result.rows[0]),
                user: {
                    username: result.rows[0].username,
                    email: result.rows[0].email,
                    first_name: result.rows[0].first_name,
                    last_name: result.rows[0].last_name,
                    phone: result.rows[0].phone
                }
            };
        } catch (error) {
            throw new Error(`Error finding customer profile: ${error.message}`);
        }
    }

    // Update customer profile
    static async update(id, updateData) {
        try {
            const allowedFields = [
                'date_of_birth', 'preferred_contact_method', 'marketing_consent'
            ];

            const updates = [];
            const values = [];
            let paramCount = 1;

            Object.keys(updateData).forEach(key => {
                if (allowedFields.includes(key) && updateData[key] !== undefined) {
                    updates.push(`${key} = $${paramCount}`);
                    values.push(updateData[key]);
                    paramCount++;
                }
            });

            if (updates.length === 0) {
                throw new Error('No valid fields to update');
            }

            updates.push(`updated_at = CURRENT_TIMESTAMP`);
            values.push(id);

            const query = `
                UPDATE customer_profiles 
                SET ${updates.join(', ')}
                WHERE id = $${paramCount}
                RETURNING *
            `;

            const result = await pool.query(query, values);
            
            if (result.rows.length === 0) {
                return null;
            }

            return new CustomerProfile(result.rows[0]);
        } catch (error) {
            throw new Error(`Error updating customer profile: ${error.message}`);
        }
    }

    // Get all customer profiles with pagination
    static async findAll(options = {}) {
        try {
            const {
                page = 1,
                limit = 10,
                membership_level,
                sort_by = 'created_at',
                sort_order = 'DESC'
            } = options;

            const offset = (page - 1) * limit;
            let whereClause = '';
            const values = [];
            let paramCount = 1;

            if (membership_level) {
                whereClause = `WHERE cp.membership_level = $${paramCount}`;
                values.push(membership_level);
                paramCount++;
            }

            const query = `
                SELECT 
                    cp.*,
                    u.username, u.email, u.first_name, u.last_name, u.phone,
                    COUNT(*) OVER() as total_count
                FROM customer_profiles cp
                JOIN users u ON cp.user_id = u.id
                ${whereClause}
                ORDER BY cp.${sort_by} ${sort_order}
                LIMIT $${paramCount} OFFSET $${paramCount + 1}
            `;

            values.push(limit, offset);
            const result = await pool.query(query, values);

            const profiles = result.rows.map(row => ({
                ...new CustomerProfile(row),
                user: {
                    username: row.username,
                    email: row.email,
                    first_name: row.first_name,
                    last_name: row.last_name,
                    phone: row.phone
                }
            }));

            return {
                profiles,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total: result.rows.length > 0 ? parseInt(result.rows[0].total_count) : 0,
                    pages: result.rows.length > 0 ? Math.ceil(result.rows[0].total_count / limit) : 0
                }
            };
        } catch (error) {
            throw new Error(`Error finding customer profiles: ${error.message}`);
        }
    }

    // Get customer statistics
    static async getStatistics(customerId) {
        try {
            const query = `
                SELECT 
                    cp.points,
                    cp.total_points_earned,
                    cp.membership_level,
                    cp.total_orders,
                    cp.total_spent,
                    cp.last_visit,
                    (
                        SELECT COUNT(*) 
                        FROM point_transactions pt 
                        WHERE pt.customer_id = cp.id AND pt.transaction_type = 'earn'
                        AND pt.created_at >= CURRENT_DATE - INTERVAL '30 days'
                    ) as points_earned_last_30_days,
                    (
                        SELECT COUNT(*) 
                        FROM orders o 
                        WHERE o.customer_id = cp.user_id AND o.status = 'completed'
                        AND o.created_at >= CURRENT_DATE - INTERVAL '30 days'
                    ) as orders_last_30_days,
                    (
                        SELECT COALESCE(SUM(o.total_amount), 0) 
                        FROM orders o 
                        WHERE o.customer_id = cp.user_id AND o.status = 'completed'
                        AND o.created_at >= CURRENT_DATE - INTERVAL '30 days'
                    ) as spent_last_30_days
                FROM customer_profiles cp
                WHERE cp.id = $1
            `;

            const result = await pool.query(query, [customerId]);
            
            if (result.rows.length === 0) {
                return null;
            }

            return result.rows[0];
        } catch (error) {
            throw new Error(`Error getting customer statistics: ${error.message}`);
        }
    }

    // Get top customers by spending
    static async getTopCustomers(limit = 10) {
        try {
            const query = `
                SELECT 
                    cp.*,
                    u.username, u.email, u.first_name, u.last_name,
                    RANK() OVER (ORDER BY cp.total_spent DESC) as rank
                FROM customer_profiles cp
                JOIN users u ON cp.user_id = u.id
                ORDER BY cp.total_spent DESC
                LIMIT $1
            `;

            const result = await pool.query(query, [limit]);

            return result.rows.map(row => ({
                ...new CustomerProfile(row),
                user: {
                    username: row.username,
                    email: row.email,
                    first_name: row.first_name,
                    last_name: row.last_name
                },
                rank: row.rank
            }));
        } catch (error) {
            throw new Error(`Error getting top customers: ${error.message}`);
        }
    }

    // Check if customer is eligible for birthday reward
    static async checkBirthdayReward(customerId) {
        try {
            const query = `
                SELECT 
                    cp.date_of_birth,
                    cp.birthday_reward_claimed_year,
                    EXTRACT(YEAR FROM CURRENT_DATE) as current_year,
                    EXTRACT(MONTH FROM cp.date_of_birth) as birth_month,
                    EXTRACT(DAY FROM cp.date_of_birth) as birth_day,
                    EXTRACT(MONTH FROM CURRENT_DATE) as current_month,
                    EXTRACT(DAY FROM CURRENT_DATE) as current_day
                FROM customer_profiles cp
                WHERE cp.id = $1 AND cp.date_of_birth IS NOT NULL
            `;

            const result = await pool.query(query, [customerId]);
            
            if (result.rows.length === 0) {
                return { eligible: false, reason: 'No birthday information' };
            }

            const row = result.rows[0];
            const currentYear = parseInt(row.current_year);
            const birthMonth = parseInt(row.birth_month);
            const birthDay = parseInt(row.birth_day);
            const currentMonth = parseInt(row.current_month);
            const currentDay = parseInt(row.current_day);

            // Check if it's birthday month
            const isBirthdayMonth = currentMonth === birthMonth;
            const isBirthdayToday = isBirthdayMonth && currentDay === birthDay;
            const alreadyClaimed = row.birthday_reward_claimed_year === currentYear;

            return {
                eligible: isBirthdayMonth && !alreadyClaimed,
                is_birthday_today: isBirthdayToday,
                already_claimed: alreadyClaimed,
                birth_month: birthMonth,
                birth_day: birthDay
            };
        } catch (error) {
            throw new Error(`Error checking birthday reward: ${error.message}`);
        }
    }

    // Mark birthday reward as claimed
    static async claimBirthdayReward(customerId) {
        try {
            const query = `
                UPDATE customer_profiles 
                SET birthday_reward_claimed_year = EXTRACT(YEAR FROM CURRENT_DATE),
                    updated_at = CURRENT_TIMESTAMP
                WHERE id = $1
                RETURNING *
            `;

            const result = await pool.query(query, [customerId]);
            
            if (result.rows.length === 0) {
                return null;
            }

            return new CustomerProfile(result.rows[0]);
        } catch (error) {
            throw new Error(`Error claiming birthday reward: ${error.message}`);
        }
    }

    // Delete customer profile
    static async delete(id) {
        try {
            const query = 'DELETE FROM customer_profiles WHERE id = $1 RETURNING *';
            const result = await pool.query(query, [id]);
            
            if (result.rows.length === 0) {
                return null;
            }

            return new CustomerProfile(result.rows[0]);
        } catch (error) {
            throw new Error(`Error deleting customer profile: ${error.message}`);
        }
    }

    // Validate customer profile data
    static validateProfileData(data) {
        const errors = [];

        if (data.date_of_birth) {
            const birthDate = new Date(data.date_of_birth);
            const minAge = new Date();
            minAge.setFullYear(minAge.getFullYear() - 13);

            if (birthDate > minAge) {
                errors.push('Customer must be at least 13 years old');
            }

            if (birthDate > new Date()) {
                errors.push('Birth date cannot be in the future');
            }
        }

        if (data.preferred_contact_method && 
            !['email', 'sms', 'both', 'none'].includes(data.preferred_contact_method)) {
            errors.push('Invalid preferred contact method');
        }

        return errors;
    }
}

module.exports = CustomerProfile;
