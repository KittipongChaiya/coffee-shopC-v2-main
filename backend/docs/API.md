# 🚀 Coffee Shop Management System - API Documentation

## 📋 Overview

Complete REST API documentation for Coffee Shop Management System backend. This API provides comprehensive endpoints for managing a coffee shop's operations including authentication, menu management, order processing, customer loyalty, inventory tracking, and advanced features.

**Base URL**: `http://localhost:3000/api`  
**Version**: 1.0.0  
**Authentication**: JWT Bearer Token

## 🔐 Authentication

### Register User
```http
POST /auth/register
Content-Type: application/json

{
  "username": "string",
  "email": "string",
  "password": "string",
  "firstName": "string",
  "lastName": "string",
  "phone": "string",
  "role": "customer" // optional, defaults to "customer"
}
```

**Response (201)**:
```json
{
  "success": true,
  "message": "User registered successfully",
  "data": {
    "user": {
      "id": "uuid",
      "username": "string",
      "email": "string",
      "role": "customer",
      "isActive": true
    },
    "token": "jwt_token",
    "refreshToken": "refresh_token"
  }
}
```

### Login
```http
POST /auth/login
Content-Type: application/json

{
  "email": "string",
  "password": "string"
}
```

**Response (200)**:
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "user": {
      "id": "uuid",
      "username": "string",
      "email": "string",
      "role": "customer",
      "profile": {
        "firstName": "string",
        "lastName": "string",
        "phone": "string"
      }
    },
    "token": "jwt_token",
    "refreshToken": "refresh_token"
  }
}
```

### Refresh Token
```http
POST /auth/refresh
Content-Type: application/json

{
  "refreshToken": "string"
}
```

### Logout
```http
POST /auth/logout
Authorization: Bearer {token}
```

### Forgot Password
```http
POST /auth/forgot-password
Content-Type: application/json

{
  "email": "string"
}
```

### Reset Password
```http
POST /auth/reset-password
Content-Type: application/json

{
  "token": "string",
  "newPassword": "string"
}
```

## 🍕 Menu Management

### Get All Categories
```http
GET /menu/categories
```

**Response (200)**:
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "name": "Coffee",
      "description": "Premium coffee selection",
      "imageUrl": "string",
      "sortOrder": 1,
      "isActive": true,
      "createdAt": "datetime",
      "updatedAt": "datetime"
    }
  ]
}
```

### Create Category (Admin Only)
```http
POST /menu/categories
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "string",
  "description": "string",
  "imageUrl": "string",
  "sortOrder": 1
}
```

### Update Category (Admin Only)
```http
PUT /menu/categories/:id
Authorization: Bearer {token}
Content-Type: application/json

{
  "name": "string",
  "description": "string",
  "imageUrl": "string",
  "sortOrder": 1,
  "isActive": true
}
```

### Delete Category (Admin Only)
```http
DELETE /menu/categories/:id
Authorization: Bearer {token}
```

### Get All Products
```http
GET /menu/products?category=uuid&available=true&page=1&limit=10
```

**Query Parameters**:
- `category` (optional): Filter by category ID
- `available` (optional): Filter by availability
- `page` (optional): Page number (default: 1)
- `limit` (optional): Items per page (default: 10)

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "products": [
      {
        "id": "uuid",
        "categoryId": "uuid",
        "name": "Espresso",
        "description": "Rich and bold espresso shot",
        "basePrice": 2.50,
        "imageUrl": "string",
        "isAvailable": true,
        "nutritionInfo": {
          "calories": 5,
          "caffeine": 64
        },
        "customizations": [
          {
            "name": "Size",
            "options": [
              {"name": "Small", "price": 0},
              {"name": "Large", "price": 0.50}
            ]
          }
        ],
        "category": {
          "id": "uuid",
          "name": "Coffee"
        },
        "createdAt": "datetime",
        "updatedAt": "datetime"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 25,
      "pages": 3
    }
  }
}
```

### Create Product (Admin Only)
```http
POST /menu/products
Authorization: Bearer {token}
Content-Type: application/json

{
  "categoryId": "uuid",
  "name": "string",
  "description": "string",
  "basePrice": 2.50,
  "imageUrl": "string",
  "nutritionInfo": {
    "calories": 5,
    "caffeine": 64
  },
  "customizations": [
    {
      "name": "Size",
      "options": [
        {"name": "Small", "price": 0},
        {"name": "Large", "price": 0.50}
      ]
    }
  ]
}
```

### Upload Product Image (Admin Only)
```http
POST /menu/products/:id/image
Authorization: Bearer {token}
Content-Type: multipart/form-data

image: file
```

## 🛒 Order Management

### Get User Orders
```http
GET /orders?status=pending&page=1&limit=10
Authorization: Bearer {token}
```

**Query Parameters**:
- `status` (optional): Filter by order status
- `page` (optional): Page number
- `limit` (optional): Items per page

### Create Order
```http
POST /orders
Authorization: Bearer {token}
Content-Type: application/json

{
  "items": [
    {
      "productId": "uuid",
      "quantity": 2,
      "customizations": {
        "size": "Large",
        "milk": "Oat Milk"
      },
      "unitPrice": 3.00
    }
  ],
  "paymentMethod": "card",
  "notes": "Extra hot please"
}
```

**Response (201)**:
```json
{
  "success": true,
  "message": "Order created successfully",
  "data": {
    "order": {
      "id": "uuid",
      "userId": "uuid",
      "orderNumber": "ORD-001",
      "status": "pending",
      "paymentStatus": "pending",
      "totalAmount": 6.00,
      "items": [
        {
          "id": "uuid",
          "productId": "uuid",
          "quantity": 2,
          "unitPrice": 3.00,
          "customizations": {
            "size": "Large",
            "milk": "Oat Milk"
          },
          "product": {
            "name": "Latte",
            "imageUrl": "string"
          }
        }
      ],
      "createdAt": "datetime",
      "estimatedTime": 15
    }
  }
}
```

### Get Order Details
```http
GET /orders/:id
Authorization: Bearer {token}
```

### Update Order Status (Staff Only)
```http
PUT /orders/:id/status
Authorization: Bearer {token}
Content-Type: application/json

{
  "status": "confirmed", // pending, confirmed, preparing, ready, completed, cancelled
  "estimatedTime": 15
}
```

### Cancel Order
```http
DELETE /orders/:id
Authorization: Bearer {token}
```

## 👥 Customer Management

### Get Customer Profile
```http
GET /customers/profile
Authorization: Bearer {token}
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "profile": {
      "userId": "uuid",
      "totalPoints": 150,
      "membershipLevel": "silver",
      "totalSpent": 125.50,
      "visitCount": 12,
      "joinDate": "datetime",
      "preferences": {
        "favoriteProducts": ["uuid1", "uuid2"],
        "dietaryRestrictions": ["dairy-free"]
      },
      "user": {
        "firstName": "John",
        "lastName": "Doe",
        "email": "john@example.com",
        "phone": "+1234567890"
      }
    }
  }
}
```

### Update Customer Profile
```http
PUT /customers/profile
Authorization: Bearer {token}
Content-Type: application/json

{
  "preferences": {
    "favoriteProducts": ["uuid1", "uuid2"],
    "dietaryRestrictions": ["dairy-free"]
  }
}
```

### Get Customer Points
```http
GET /customers/points
Authorization: Bearer {token}
```

### Redeem Points
```http
POST /customers/points/redeem
Authorization: Bearer {token}
Content-Type: application/json

{
  "points": 100,
  "orderId": "uuid"
}
```

### Get Point Transactions
```http
GET /customers/points/transactions?page=1&limit=10
Authorization: Bearer {token}
```

## 🎁 Promotions

### Get Active Promotions
```http
GET /promotions/active
```

### Apply Promotion
```http
POST /promotions/apply
Authorization: Bearer {token}
Content-Type: application/json

{
  "code": "WELCOME10",
  "orderId": "uuid"
}
```

### Get Promotion Details
```http
GET /promotions/:code
```

### Create Promotion (Admin Only)
```http
POST /promotions
Authorization: Bearer {token}
Content-Type: application/json

{
  "code": "WELCOME10",
  "name": "Welcome Discount",
  "description": "10% off for new customers",
  "discountType": "percentage",
  "discountValue": 10,
  "minOrderAmount": 5.00,
  "maxUsage": 100,
  "startDate": "datetime",
  "endDate": "datetime",
  "isActive": true
}
```

## 📦 Inventory Management

### Get Inventory Items (Staff Only)
```http
GET /inventory?lowStock=true&page=1&limit=10
Authorization: Bearer {token}
```

### Update Stock Level (Staff Only)
```http
PUT /inventory/:productId/stock
Authorization: Bearer {token}
Content-Type: application/json

{
  "quantity": 50,
  "movementType": "in", // in, out, adjustment
  "reason": "Restock",
  "unitCost": 1.25
}
```

### Get Stock Movements (Staff Only)
```http
GET /inventory/:productId/movements?page=1&limit=10
Authorization: Bearer {token}
```

### Get Stock Alerts (Staff Only)
```http
GET /inventory/alerts
Authorization: Bearer {token}
```

## 📊 Reports & Analytics

### Get Sales Report (Admin Only)
```http
GET /reports/sales?startDate=2024-01-01&endDate=2024-01-31&groupBy=day
Authorization: Bearer {token}
```

**Query Parameters**:
- `startDate`: Start date (YYYY-MM-DD)
- `endDate`: End date (YYYY-MM-DD)
- `groupBy`: Group by period (day, week, month)

### Get Dashboard Metrics (Admin Only)
```http
GET /reports/dashboard
Authorization: Bearer {token}
```

**Response (200)**:
```json
{
  "success": true,
  "data": {
    "todayStats": {
      "revenue": 1250.50,
      "orders": 45,
      "customers": 38,
      "avgOrderValue": 27.79
    },
    "weeklyStats": {
      "revenue": 8750.25,
      "orders": 315,
      "customers": 267,
      "growth": 12.5
    },
    "topProducts": [
      {
        "productId": "uuid",
        "name": "Latte",
        "quantity": 125,
        "revenue": 375.00
      }
    ],
    "recentOrders": [
      {
        "id": "uuid",
        "orderNumber": "ORD-001",
        "customerName": "John Doe",
        "total": 15.50,
        "status": "completed",
        "createdAt": "datetime"
      }
    ]
  }
}
```

### Get Top Selling Products (Admin Only)
```http
GET /reports/products/top?period=week&limit=10
Authorization: Bearer {token}
```

## 🔔 Notifications

### Get User Notifications
```http
GET /notifications?unread=true&page=1&limit=10
Authorization: Bearer {token}
```

### Mark Notification as Read
```http
PUT /notifications/:id/read
Authorization: Bearer {token}
```

### Mark All Notifications as Read
```http
PUT /notifications/read-all
Authorization: Bearer {token}
```

### Create Notification (Admin Only)
```http
POST /notifications
Authorization: Bearer {token}
Content-Type: application/json

{
  "userId": "uuid", // optional, if not provided, sends to all users
  "title": "New Menu Item",
  "message": "Try our new seasonal latte!",
  "type": "promotion",
  "priority": "medium",
  "actionUrl": "/menu"
}
```

## ⭐ Reviews & Ratings

### Get Product Reviews
```http
GET /reviews/product/:productId?page=1&limit=10
```

### Create Review
```http
POST /reviews
Authorization: Bearer {token}
Content-Type: application/json

{
  "productId": "uuid",
  "orderId": "uuid",
  "rating": 5,
  "comment": "Excellent coffee!",
  "images": ["image_url1", "image_url2"]
}
```

### Update Review
```http
PUT /reviews/:id
Authorization: Bearer {token}
Content-Type: application/json

{
  "rating": 4,
  "comment": "Good coffee, but could be hotter"
}
```

### Mark Review as Helpful
```http
POST /reviews/:id/helpful
Authorization: Bearer {token}
```

### Respond to Review (Admin Only)
```http
POST /reviews/:id/respond
Authorization: Bearer {token}
Content-Type: application/json

{
  "response": "Thank you for your feedback! We'll make sure your next coffee is extra hot."
}
```

## 💳 Payments

### Get Payment Methods
```http
GET /payments/methods
Authorization: Bearer {token}
```

### Process Payment
```http
POST /payments/process
Authorization: Bearer {token}
Content-Type: application/json

{
  "orderId": "uuid",
  "paymentMethod": "stripe",
  "amount": 15.50,
  "paymentDetails": {
    "cardToken": "stripe_token",
    "saveCard": true
  }
}
```

### Get Payment History
```http
GET /payments/history?page=1&limit=10
Authorization: Bearer {token}
```

### Refund Payment (Admin Only)
```http
POST /payments/:id/refund
Authorization: Bearer {token}
Content-Type: application/json

{
  "amount": 15.50,
  "reason": "Customer request"
}
```

## 📄 Export & Reports

### Request Export
```http
POST /exports
Authorization: Bearer {token}
Content-Type: application/json

{
  "type": "sales_report",
  "format": "pdf", // pdf, excel
  "dateRange": {
    "startDate": "2024-01-01",
    "endDate": "2024-01-31"
  },
  "filters": {
    "category": "coffee"
  }
}
```

### Get Export Status
```http
GET /exports/:id
Authorization: Bearer {token}
```

### Download Export
```http
GET /exports/:id/download
Authorization: Bearer {token}
```

### Get Export History
```http
GET /exports/history?page=1&limit=10
Authorization: Bearer {token}
```

## 🔧 System

### Health Check
```http
GET /health
```

**Response (200)**:
```json
{
  "status": "healthy",
  "timestamp": "datetime",
  "uptime": 3600,
  "version": "1.0.0",
  "database": "connected",
  "redis": "connected"
}
```

### Get System Info (Admin Only)
```http
GET /system/info
Authorization: Bearer {token}
```

## 📝 Error Responses

All API endpoints return consistent error responses:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": [
      {
        "field": "email",
        "message": "Email is required"
      }
    ]
  }
}
```

### Common Error Codes

- `VALIDATION_ERROR` (400): Request validation failed
- `UNAUTHORIZED` (401): Authentication required
- `FORBIDDEN` (403): Insufficient permissions
- `NOT_FOUND` (404): Resource not found
- `CONFLICT` (409): Resource already exists
- `RATE_LIMIT_EXCEEDED` (429): Too many requests
- `INTERNAL_ERROR` (500): Server error

## 🔐 Authentication & Authorization

### JWT Token Structure
```json
{
  "sub": "user_id",
  "email": "user@example.com",
  "role": "customer",
  "iat": 1640995200,
  "exp": 1641081600
}
```

### Role Permissions

#### Customer
- View menu and products
- Create and manage own orders
- View own profile and points
- Create reviews
- View notifications

#### Staff
- All customer permissions
- Update order status
- View inventory
- Update stock levels
- View basic reports

#### Admin
- All staff permissions
- Manage menu (categories, products)
- Manage users
- Create promotions
- View all reports
- Manage system settings
- Create notifications

## 📡 WebSocket Events

The API supports real-time updates via WebSocket connections:

### Connection
```javascript
const socket = io('http://localhost:3000', {
  auth: {
    token: 'jwt_token'
  }
});
```

### Events

#### Order Updates
```javascript
// Listen for order status updates
socket.on('order:status', (data) => {
  console.log('Order status updated:', data);
});

// Listen for new orders (staff only)
socket.on('order:new', (data) => {
  console.log('New order received:', data);
});
```

#### Notifications
```javascript
// Listen for new notifications
socket.on('notification:new', (data) => {
  console.log('New notification:', data);
});
```

#### Inventory Alerts
```javascript
// Listen for low stock alerts (staff only)
socket.on('inventory:low_stock', (data) => {
  console.log('Low stock alert:', data);
});
```

## 🚀 Rate Limiting

API endpoints are rate-limited to prevent abuse:

- **General endpoints**: 100 requests per 15 minutes
- **Authentication endpoints**: 5 requests per 15 minutes
- **File upload endpoints**: 10 requests per hour

Rate limit headers are included in responses:
- `X-RateLimit-Limit`: Request limit
- `X-RateLimit-Remaining`: Remaining requests
- `X-RateLimit-Reset`: Reset time (Unix timestamp)

## 📊 Pagination

List endpoints support pagination with the following parameters:

- `page`: Page number (default: 1)
- `limit`: Items per page (default: 10, max: 100)

Pagination response format:
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 10,
    "total": 100,
    "pages": 10,
    "hasNext": true,
    "hasPrev": false
  }
}
```

## 🔍 Filtering & Sorting

Many endpoints support filtering and sorting:

### Filtering
```http
GET /products?category=uuid&available=true&minPrice=5&maxPrice=20
```

### Sorting
```http
GET /products?sortBy=name&sortOrder=asc
```

Common sort fields:
- `createdAt`, `updatedAt`
- `name`, `price`
- `rating`, `popularity`

## 📱 API Versioning

The API uses URL versioning:
- Current version: `v1`
- Base URL: `http://localhost:3000/api/v1`

Future versions will be available at `/api/v2`, etc.

## 🛡️ Security

### HTTPS
All production endpoints must use HTTPS.

### CORS
CORS is configured to allow requests from approved origins only.

### Input Validation
All inputs are validated and sanitized to prevent injection attacks.

### SQL Injection Prevention
All database queries use parameterized statements.

### XSS Prevention
All user inputs are escaped before rendering.

---

**Last Updated**: 01-09-2025
**API Version**: 1.0.0  
**Contact**: kittipongforwork1@gmail.com
