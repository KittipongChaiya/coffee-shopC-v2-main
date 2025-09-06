# 🚀 Backend API - Coffee Shop Management System

Node.js + Express.js REST API สำหรับระบบจัดการร้านกาแฟ พร้อม JWT Authentication, PostgreSQL Database และ Advanced Features

[![Node.js](https://img.shields.io/badge/Node.js-18+-green.svg)](https://nodejs.org/)
[![Express.js](https://img.shields.io/badge/Express.js-4.18+-blue.svg)](https://expressjs.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15+-blue.svg)](https://postgresql.org/)
[![JWT](https://img.shields.io/badge/JWT-Authentication-orange.svg)](https://jwt.io/)

## 📋 Overview

Backend API ที่พัฒนาด้วย **Node.js + Express.js** รองรับฟีเจอร์ครบถ้วนสำหรับระบบจัดการร้านกาแฟ:

- 🔐 **JWT Authentication** - Secure login with refresh tokens
- 👥 **Role-based Access Control** - Admin, Staff, Customer roles
- 🍕 **Menu Management** - Categories, products, pricing
- 🛒 **Order Processing** - Real-time order tracking
- 💳 **Payment Integration** - Multiple payment methods
- 👤 **Customer Loyalty** - Points system, promotions
- 📦 **Inventory Management** - Stock tracking, alerts
- 📊 **Advanced Reporting** - Sales analytics, exports
- 🔔 **Notifications** - Real-time alerts
- ⭐ **Reviews & Ratings** - Customer feedback system

## 🛠️ Tech Stack

- **Runtime**: Node.js 18+
- **Framework**: Express.js 4.18+
- **Database**: PostgreSQL 15+
- **Authentication**: JWT + bcryptjs
- **File Upload**: Multer
- **Email**: Nodemailer
- **Validation**: express-validator
- **Security**: Helmet, CORS, Rate Limiting
- **Testing**: Jest + Supertest
- **Documentation**: Swagger/OpenAPI

## 📁 Project Structure

```
backend/
├── config/           # Configuration files
│   ├── database.js   # Database connection
│   ├── jwt.js        # JWT configuration
│   └── email.js      # Email settings
├── controllers/      # Route controllers
│   ├── authController.js
│   ├── menuController.js
│   ├── orderController.js
│   ├── customerController.js
│   ├── inventoryController.js
│   ├── reportsController.js
│   ├── notificationController.js
│   ├── reviewController.js
│   ├── paymentController.js
│   └── exportController.js
├── db/              # Database files
│   ├── README.md    # Database documentation
│   ├── 001_user_auth.sql
│   ├── 002_menu_management.sql
│   ├── 003_order_system.sql
│   ├── 004_customer_loyalty.sql
│   ├── 005_inventory_reports.sql
│   └── 006_notifications_advanced.sql
├── middleware/      # Custom middleware
│   ├── auth.js      # Authentication middleware
│   ├── validation.js # Input validation
│   ├── upload.js    # File upload handling
│   └── security.js  # Security middleware
├── models/          # Database models
│   ├── User.js
│   ├── Category.js
│   ├── Product.js
│   ├── Order.js
│   ├── CustomerProfile.js
│   ├── Inventory.js
│   ├── SalesReport.js
│   ├── Notification.js
│   ├── Review.js
│   └── ExportRequest.js
├── routes/          # API routes
│   ├── auth.js      # Authentication routes
│   ├── menu.js      # Menu management
│   ├── orders.js    # Order processing
│   ├── customers.js # Customer management
│   ├── promotions.js # Promotions & loyalty
│   ├── inventory.js # Inventory management
│   ├── reports.js   # Reports & analytics
│   ├── notifications.js # Notifications
│   ├── reviews.js   # Reviews & ratings
│   ├── payments.js  # Payment processing
│   └── exports.js   # Export functionality
├── services/        # Business logic
│   ├── authService.js
│   ├── emailService.js
│   ├── paymentService.js
│   └── notificationService.js
├── tests/           # Test files
│   ├── auth.test.js
│   ├── menu.test.js
│   └── orders.test.js
├── uploads/         # File uploads directory
├── .env.example     # Environment variables template
├── server.js        # Main server file
└── package.json     # Dependencies and scripts
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 15+
- npm 9+

### Installation

1. **Install Dependencies**
```bash
cd backend
npm install
```

2. **Environment Setup**
```bash
cp .env.example .env
```

3. **Configure Environment Variables**
```env
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=coffee_shop_db
DB_USER=postgres
DB_PASSWORD=your_password

# JWT
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=7d
JWT_REFRESH_EXPIRES_IN=30d

# Server
PORT=3000
NODE_ENV=development

# Email (Optional)
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password

# File Upload
UPLOAD_MAX_SIZE=5242880
UPLOAD_ALLOWED_TYPES=image/jpeg,image/png,image/webp

# Security
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100
```

4. **Database Setup**
```bash
# Run migrations
npm run migrate

# Seed sample data (optional)
npm run seed
```

5. **Start Development Server**
```bash
npm run dev
```

Server จะทำงานที่ `http://localhost:3000`

## 📚 API Documentation

### Authentication Endpoints
```
POST   /api/auth/register     # User registration
POST   /api/auth/login        # User login
POST   /api/auth/refresh      # Refresh JWT token
POST   /api/auth/logout       # User logout
POST   /api/auth/forgot       # Forgot password
POST   /api/auth/reset        # Reset password
GET    /api/auth/profile      # Get user profile
PUT    /api/auth/profile      # Update user profile
```

### Menu Management
```
GET    /api/menu/categories   # Get all categories
POST   /api/menu/categories   # Create category (Admin)
PUT    /api/menu/categories/:id # Update category (Admin)
DELETE /api/menu/categories/:id # Delete category (Admin)

GET    /api/menu/products     # Get all products
POST   /api/menu/products     # Create product (Admin)
PUT    /api/menu/products/:id # Update product (Admin)
DELETE /api/menu/products/:id # Delete product (Admin)
POST   /api/menu/products/:id/image # Upload product image
```

### Order Processing
```
GET    /api/orders           # Get user orders
POST   /api/orders           # Create new order
GET    /api/orders/:id       # Get order details
PUT    /api/orders/:id/status # Update order status (Staff)
DELETE /api/orders/:id       # Cancel order
```

### Customer Management
```
GET    /api/customers        # Get all customers (Admin)
GET    /api/customers/:id    # Get customer details
PUT    /api/customers/:id    # Update customer profile
GET    /api/customers/:id/points # Get customer points
POST   /api/customers/:id/points # Add/redeem points
```

### Advanced Features
```
GET    /api/notifications    # Get user notifications
POST   /api/notifications    # Create notification (Admin)
PUT    /api/notifications/:id/read # Mark as read

GET    /api/reviews          # Get product reviews
POST   /api/reviews          # Create review
PUT    /api/reviews/:id      # Update review status (Admin)

GET    /api/reports/sales    # Sales reports (Admin)
GET    /api/reports/inventory # Inventory reports (Admin)
POST   /api/exports          # Export reports
```

## 🔒 Security Features

- **JWT Authentication** - Secure token-based authentication
- **Password Hashing** - bcryptjs with salt rounds
- **Rate Limiting** - Prevent API abuse
- **CORS Protection** - Cross-origin request security
- **Helmet Security** - Security headers
- **Input Validation** - express-validator middleware
- **SQL Injection Protection** - Parameterized queries
- **File Upload Security** - Type and size validation

## 🧪 Testing

```bash
# Run all tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch

# Run specific test file
npm test -- auth.test.js
```

## 📊 Available Scripts

```bash
npm run dev          # Start development server with nodemon
npm start            # Start production server
npm run build        # Build for production
npm test             # Run tests
npm run test:coverage # Run tests with coverage
npm run lint         # Run ESLint
npm run lint:fix     # Fix ESLint errors
npm run format       # Format code with Prettier
npm run migrate      # Run database migrations
npm run seed         # Seed sample data
npm run db:reset     # Reset database
npm run db:backup    # Backup database
npm run db:restore   # Restore database
```

## 🔧 Configuration

### Database Configuration
ดูรายละเอียดใน [Database README](./db/README.md)

### JWT Configuration
- Access Token: 15 hours expiry
- Refresh Token: 1 days expiry
- Automatic token refresh on API calls

### File Upload Configuration
- Max file size: 5MB
- Allowed types: JPEG, PNG, WebP
- Upload directory: `./uploads/`

## 🚀 Deployment

### Environment Variables for Production
```env
NODE_ENV=production
DB_HOST=your_production_db_host
JWT_SECRET=your_production_jwt_secret
# ... other production configs
```

### Build and Start
```bash
npm run build
npm start
```

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](../LICENSE) file for details.

## 🆘 Support

- 📧 Email: kittipongforwork1@gmail.com
- 📖 Documentation: [Database Schema](./db/README.md)
- 🐛 Issues: [GitHub Issues](https://github.com/KittipongChaiya/coffee-shopC-v2-main/issues)
