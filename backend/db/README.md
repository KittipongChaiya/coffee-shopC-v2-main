# 🗄️ Database Schema Documentation

Coffee Shop Management System - PostgreSQL Database Schema

## 📋 Overview

ระบบฐานข้อมูลของ Coffee Shop Management System ใช้ **PostgreSQL 15+** พร้อมฟีเจอร์ขั้นสูงสำหรับการจัดการร้านกาแฟแบบครบวงจร รองรับ:

- 🔐 **Authentication & Authorization** - JWT, Role-based Access Control
- 🍕 **Menu & Product Management** - Categories, Products, Pricing
- 🛒 **Order Processing** - Cart, Orders, Payments, Status Tracking
- 👥 **Customer Management** - Profiles, Loyalty Points, Promotions
- 📦 **Inventory Tracking** - Stock Management, Movements, Alerts
- 📊 **Advanced Reporting** - Sales Analytics, Dashboard Metrics

## 🗂️ Migration Files

### Phase 1: User Authentication & Basic UI ✅
- `001_user_auth.sql` - User authentication, sessions, profiles, roles

### Phase 2: Menu Management ✅
- `002_menu_management.sql` - Categories, products, pricing, images

### Phase 3: Order System ✅
- `003_order_system.sql` - Orders, order items, payments, status tracking

### Phase 4: Customer Management & Loyalty ✅
- `004_customer_loyalty.sql` - Customer profiles, points, promotions, usage

### Phase 5: Inventory & Reports ✅
- `005_inventory_reports.sql` - Inventory, stock movements, sales reports, alerts

### Phase 6: Advanced Features (กำลังพัฒนา)
- `006_advanced_features.sql` - Notifications, reviews, integrations

## 🚀 Database Setup

### Prerequisites
- **PostgreSQL 15+** installed and running
- Database user with **CREATE** and **SUPERUSER** privileges
- Required Extensions: `uuid-ossp`, `pgcrypto`, `pg_trgm`
- **Node.js 18+** for migration scripts

### Quick Setup Instructions

1. **Create Database & User**
```sql
-- Connect as postgres superuser
psql -U postgres

-- Create database
CREATE DATABASE coffee_shop_db;

-- Create user (optional)
CREATE USER coffee_admin WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE coffee_shop_db TO coffee_admin;
```

2. **Install Extensions**
```sql
-- Connect to coffee_shop_db
\c coffee_shop_db

-- Install required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
```

3. **Run All Migrations (Recommended)**
```bash
# Navigate to backend directory
cd backend/

# Run migration script
npm run migrate

# Or run manually
psql -U coffee_admin -d coffee_shop_db -f db/001_user_auth.sql
psql -U coffee_admin -d coffee_shop_db -f db/002_menu_management.sql
psql -U coffee_admin -d coffee_shop_db -f db/003_order_system.sql
psql -U coffee_admin -d coffee_shop_db -f db/004_customer_loyalty.sql
psql -U coffee_admin -d coffee_shop_db -f db/005_inventory_reports.sql
```

4. **Seed Sample Data (Optional)**
```bash
# Run seed script
npm run seed
```

5. **Verify Setup**
```sql
-- Check all tables
\dt

-- Check views
\dv

-- Check functions
\df

-- Verify sample data
SELECT COUNT(*) FROM users;
SELECT COUNT(*) FROM categories;
SELECT COUNT(*) FROM products;
```

## 📊 Complete Database Schema

### 🔐 Phase 1: Authentication & Authorization

#### users
- **Purpose**: Primary user authentication and profile data
- **Roles**: `admin`, `staff`, `customer`
- **Security**: bcrypt password hashing, JWT tokens
- **Key Fields**: `id`, `username`, `email`, `password_hash`, `role`, `is_active`

#### user_sessions
- **Purpose**: JWT token management and session tracking
- **Features**: Token invalidation, refresh token rotation
- **Key Fields**: `id`, `user_id`, `token_hash`, `expires_at`, `is_active`

#### user_profiles
- **Purpose**: Extended user information and preferences
- **Key Fields**: `user_id`, `first_name`, `last_name`, `phone`, `date_of_birth`

### 🍕 Phase 2: Menu Management

#### categories
- **Purpose**: Product categorization (Coffee, Tea, Pastries, etc.)
- **Key Fields**: `id`, `name`, `description`, `image_url`, `sort_order`

#### products
- **Purpose**: Menu items and pricing
- **Features**: Multiple sizes, customizations, availability
- **Key Fields**: `id`, `category_id`, `name`, `description`, `base_price`, `is_available`

### 🛒 Phase 3: Order System

#### orders
- **Purpose**: Customer order management and tracking
- **Features**: Status workflow, payment tracking, timestamps
- **Key Fields**: `id`, `user_id`, `total_amount`, `status`, `payment_status`, `created_at`
- **Status Flow**: `pending` → `confirmed` → `preparing` → `ready` → `completed`

#### order_items
- **Purpose**: Individual items within orders
- **Features**: Quantity, customizations, pricing snapshots
- **Key Fields**: `id`, `order_id`, `product_id`, `quantity`, `unit_price`, `customizations`

#### payments
- **Purpose**: Payment transaction records
- **Features**: Multiple payment methods, refund tracking
- **Key Fields**: `id`, `order_id`, `amount`, `payment_method`, `status`, `transaction_id`

### 👥 Phase 4: Customer Management & Loyalty

#### customer_profiles
- **Purpose**: Extended customer information and statistics
- **Features**: Loyalty points, membership levels, preferences
- **Key Fields**: `user_id`, `total_points`, `membership_level`, `total_spent`, `visit_count`

#### point_transactions
- **Purpose**: Point earning and redemption history
- **Features**: Expiration tracking, bonus points, transaction types
- **Key Fields**: `id`, `user_id`, `points`, `transaction_type`, `expires_at`, `order_id`

#### promotions
- **Purpose**: Marketing campaigns and discount management
- **Features**: Usage limits, date ranges, discount types
- **Key Fields**: `id`, `code`, `discount_type`, `discount_value`, `start_date`, `end_date`

#### promotion_usage
- **Purpose**: Track promotion usage per customer
- **Key Fields**: `id`, `promotion_id`, `user_id`, `order_id`, `used_at`

### 📦 Phase 5: Inventory & Reports

#### inventory
- **Purpose**: Stock management and supplier information
- **Features**: Stock levels, reorder points, supplier tracking
- **Key Fields**: `id`, `product_id`, `current_stock`, `min_stock_level`, `max_stock_level`, `supplier_info`

#### stock_movements
- **Purpose**: Track all inventory changes
- **Features**: Movement types, batch tracking, cost tracking
- **Key Fields**: `id`, `product_id`, `movement_type`, `quantity`, `unit_cost`, `reference_id`

#### sales_reports
- **Purpose**: Daily sales summaries and analytics
- **Features**: Revenue tracking, item performance, date-based reporting
- **Key Fields**: `id`, `report_date`, `total_revenue`, `total_orders`, `top_selling_items`

#### stock_alerts
- **Purpose**: Automated inventory alerts
- **Features**: Low stock warnings, expiration alerts
- **Key Fields**: `id`, `product_id`, `alert_type`, `threshold_value`, `is_active`

### 🔔 Phase 6: Advanced Features

#### notifications
- **Purpose**: System-wide notification management
- **Features**: Multi-channel delivery, read status, priority levels
- **Key Fields**: `id`, `user_id`, `title`, `message`, `type`, `priority`, `is_read`, `created_at`

#### notification_settings
- **Purpose**: User notification preferences
- **Key Fields**: `user_id`, `email_notifications`, `push_notifications`, `sms_notifications`

#### reviews
- **Purpose**: Customer feedback and rating system
- **Features**: 5-star rating, moderation, helpful votes
- **Key Fields**: `id`, `user_id`, `product_id`, `rating`, `comment`, `status`, `helpful_count`

#### export_requests
- **Purpose**: Track report export requests
- **Features**: PDF/Excel formats, download tracking, expiration
- **Key Fields**: `id`, `user_id`, `export_type`, `format`, `status`, `file_path`, `expires_at`

### Staff User
- **Username:** staff
- **Email:** staff@coffeeshop.com
- **Password:** staff123
- **Role:** staff

⚠️ **Security Note:** Change default passwords in production!

## Environment Variables

Required environment variables for database connection:

```env
# Database Configuration
DB_HOST=localhost
DB_PORT=5432
DB_NAME=coffee_shop_db
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_SSL=false

# JWT Configuration
JWT_SECRET=your_jwt_secret_key
JWT_EXPIRES_IN=24h
JWT_REFRESH_EXPIRES_IN=7d
```

## Best Practices

### Security
- Always use parameterized queries
- Implement proper input validation
- Use Row Level Security (RLS) for data isolation
- Regular password policy enforcement
- Session timeout management

### Performance
- Proper indexing on frequently queried columns
- Connection pooling
- Query optimization
- Regular VACUUM and ANALYZE

### Maintenance
- Regular backups
- Monitor slow queries
- Update statistics
- Clean up expired sessions

## Troubleshooting

### Common Issues

1. **Extension not found**
```sql
-- Install required extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
```

2. **Permission denied**
```sql
-- Grant necessary permissions
GRANT ALL PRIVILEGES ON DATABASE coffee_shop_db TO your_user;
```

3. **Function not found**
```sql
-- Check if functions are created
SELECT proname FROM pg_proc WHERE proname LIKE '%hash_password%';
```

## Migration Strategy

### Development
- Run migrations directly via psql
- Use database seeding for test data

### Production
- Use migration tools (e.g., node-pg-migrate)
- Backup before migrations
- Test migrations on staging first
- Monitor performance impact

## Contact

สำหรับคำถามเกี่ยวกับฐานข้อมูล กรุณาติดต่อทีมพัฒนา
