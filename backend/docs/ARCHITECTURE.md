# 🏗️ Backend Architecture Documentation

## 📋 Overview

Coffee Shop Management System backend follows a **layered architecture** pattern with clear separation of concerns, implementing **Domain-Driven Design (DDD)** principles and **SOLID** design patterns.

## 🎯 Architecture Principles

### 1. Separation of Concerns
- **Controllers**: Handle HTTP requests/responses
- **Services**: Business logic implementation
- **Models**: Data access and database operations
- **Middleware**: Cross-cutting concerns (auth, validation, logging)

### 2. Dependency Injection
- Loose coupling between components
- Easy testing and mocking
- Configuration-driven dependencies

### 3. Single Responsibility
- Each module has one reason to change
- Clear boundaries between layers
- Focused functionality per component

## 🏛️ System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    CLIENT APPLICATIONS                      │
│  (Angular Frontend, Mobile App, Third-party Integrations)  │
└─────────────────────┬───────────────────────────────────────┘
                      │ HTTP/HTTPS + WebSocket
┌─────────────────────▼───────────────────────────────────────┐
│                   API GATEWAY / LOAD BALANCER              │
│                    (Nginx, Cloudflare)                     │
└─────────────────────┬───────────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────────┐
│                  EXPRESS.JS APPLICATION                    │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────────┐│
│  │ MIDDLEWARE  │ │ CONTROLLERS │ │      SERVICES           ││
│  │             │ │             │ │                         ││
│  │ • Auth      │ │ • Auth      │ │ • Business Logic        ││
│  │ • CORS      │ │ • Menu      │ │ • External APIs         ││
│  │ • Rate Limit│ │ • Orders    │ │ • Email Service         ││
│  │ • Validation│ │ • Customers │ │ • Payment Service       ││
│  │ • Logging   │ │ • Inventory │ │ • Notification Service  ││
│  │ • Security  │ │ • Reports   │ │ • File Service          ││
│  └─────────────┘ └─────────────┘ └─────────────────────────┘│
└─────────────────────┬───────────────────────────────────────┘
                      │
┌─────────────────────▼───────────────────────────────────────┐
│                    DATA LAYER                               │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────────┐│
│  │   MODELS    │ │  DATABASE   │ │    EXTERNAL SERVICES    ││
│  │             │ │             │ │                         ││
│  │ • User      │ │ PostgreSQL  │ │ • Stripe (Payments)     ││
│  │ • Product   │ │ • Tables    │ │ • SendGrid (Email)      ││
│  │ • Order     │ │ • Views     │ │ • AWS S3 (Files)        ││
│  │ • Customer  │ │ • Functions │ │ • Socket.io (Real-time) ││
│  │ • Inventory │ │ • Triggers  │ │ • Redis (Cache)         ││
│  └─────────────┘ └─────────────┘ └─────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

## 📁 Directory Structure

```
backend/
├── 📁 config/                 # Configuration files
│   ├── database.js            # Database connection config
│   ├── jwt.js                 # JWT configuration
│   ├── email.js               # Email service config
│   ├── upload.js              # File upload config
│   └── redis.js               # Redis cache config
│
├── 📁 controllers/            # HTTP request handlers
│   ├── authController.js      # Authentication endpoints
│   ├── menuController.js      # Menu management
│   ├── orderController.js     # Order processing
│   ├── customerController.js  # Customer management
│   ├── inventoryController.js # Inventory tracking
│   ├── reportsController.js   # Reports & analytics
│   ├── notificationController.js # Notifications
│   ├── reviewController.js    # Reviews & ratings
│   ├── paymentController.js   # Payment processing
│   └── exportController.js    # Export functionality
│
├── 📁 middleware/             # Custom middleware
│   ├── auth.js                # JWT authentication
│   ├── validation.js          # Input validation
│   ├── upload.js              # File upload handling
│   ├── security.js            # Security headers
│   ├── rateLimit.js           # Rate limiting
│   ├── logging.js             # Request logging
│   └── errorHandler.js        # Global error handling
│
├── 📁 models/                 # Data models
│   ├── User.js                # User model
│   ├── Category.js            # Category model
│   ├── Product.js             # Product model
│   ├── Order.js               # Order model
│   ├── CustomerProfile.js     # Customer profile
│   ├── Inventory.js           # Inventory model
│   ├── SalesReport.js         # Sales report
│   ├── Notification.js        # Notification model
│   ├── Review.js              # Review model
│   └── ExportRequest.js       # Export request
│
├── 📁 routes/                 # API route definitions
│   ├── auth.js                # Authentication routes
│   ├── menu.js                # Menu routes
│   ├── orders.js              # Order routes
│   ├── customers.js           # Customer routes
│   ├── promotions.js          # Promotion routes
│   ├── inventory.js           # Inventory routes
│   ├── reports.js             # Report routes
│   ├── notifications.js       # Notification routes
│   ├── reviews.js             # Review routes
│   ├── payments.js            # Payment routes
│   └── exports.js             # Export routes
│
├── 📁 services/               # Business logic services
│   ├── authService.js         # Authentication logic
│   ├── emailService.js        # Email sending
│   ├── paymentService.js      # Payment processing
│   ├── notificationService.js # Notification handling
│   ├── fileService.js         # File operations
│   ├── reportService.js       # Report generation
│   └── cacheService.js        # Cache operations
│
├── 📁 utils/                  # Utility functions
│   ├── logger.js              # Winston logger setup
│   ├── helpers.js             # Common helper functions
│   ├── constants.js           # Application constants
│   ├── validators.js          # Custom validators
│   └── encryption.js          # Encryption utilities
│
├── 📁 db/                     # Database related files
│   ├── migrations/            # Database migrations
│   ├── seeds/                 # Seed data
│   └── scripts/               # Database scripts
│
├── 📁 tests/                  # Test files
│   ├── unit/                  # Unit tests
│   ├── integration/           # Integration tests
│   └── fixtures/              # Test data
│
├── 📁 docs/                   # Documentation
│   ├── API.md                 # API documentation
│   ├── ARCHITECTURE.md        # This file
│   └── DEPLOYMENT.md          # Deployment guide
│
└── server.js                  # Application entry point
```

## 🔄 Request Flow

### 1. HTTP Request Processing
```
Client Request
    ↓
Middleware Stack
    ├── CORS
    ├── Security Headers
    ├── Rate Limiting
    ├── Body Parsing
    ├── Authentication
    ├── Validation
    └── Logging
    ↓
Route Handler
    ↓
Controller
    ├── Input Validation
    ├── Business Logic Delegation
    └── Response Formatting
    ↓
Service Layer
    ├── Business Rules
    ├── External API Calls
    └── Data Processing
    ↓
Model Layer
    ├── Database Queries
    ├── Data Validation
    └── Relationships
    ↓
Database
    ↓
Response to Client
```

### 2. Error Handling Flow
```
Error Occurs
    ↓
Try-Catch Block
    ↓
Error Classification
    ├── Validation Error (400)
    ├── Authentication Error (401)
    ├── Authorization Error (403)
    ├── Not Found Error (404)
    ├── Business Logic Error (409)
    └── System Error (500)
    ↓
Error Logging
    ↓
Error Response
    ↓
Client
```

## 🔐 Security Architecture

### 1. Authentication & Authorization
```
┌─────────────────────────────────────────────────────────────┐
│                    SECURITY LAYERS                          │
├─────────────────────────────────────────────────────────────┤
│ 1. Network Security (HTTPS, CORS, Rate Limiting)           │
├─────────────────────────────────────────────────────────────┤
│ 2. Authentication (JWT Tokens, Refresh Tokens)             │
├─────────────────────────────────────────────────────────────┤
│ 3. Authorization (Role-based Access Control)               │
├─────────────────────────────────────────────────────────────┤
│ 4. Input Validation (Joi, express-validator)               │
├─────────────────────────────────────────────────────────────┤
│ 5. Data Security (bcrypt, SQL injection prevention)        │
└─────────────────────────────────────────────────────────────┘
```

### 2. JWT Token Management
```javascript
// Token Structure
{
  "header": {
    "alg": "HS256",
    "typ": "JWT"
  },
  "payload": {
    "sub": "user_id",
    "email": "user@example.com",
    "role": "customer",
    "iat": 1640995200,
    "exp": 1641081600
  },
  "signature": "encrypted_signature"
}

// Token Lifecycle
1. User Login → Generate Access Token (15 hours) + Refresh Token (1 days)
2. API Request → Validate Access Token
3. Token Expired → Use Refresh Token to get new Access Token
4. Refresh Token Expired → User must login again
```

## 📊 Data Flow Architecture

### 1. Database Design Patterns

#### Repository Pattern
```javascript
class UserRepository {
  async findById(id) {
    return await db.query('SELECT * FROM users WHERE id = $1', [id]);
  }
  
  async create(userData) {
    return await db.query(
      'INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING *',
      [userData.email, userData.passwordHash]
    );
  }
}
```

#### Active Record Pattern
```javascript
class User {
  constructor(data) {
    this.id = data.id;
    this.email = data.email;
    this.role = data.role;
  }
  
  async save() {
    if (this.id) {
      return await this.update();
    } else {
      return await this.create();
    }
  }
  
  async orders() {
    return await Order.findByUserId(this.id);
  }
}
```

### 2. Service Layer Patterns

#### Dependency Injection
```javascript
class OrderService {
  constructor(orderRepository, emailService, notificationService) {
    this.orderRepository = orderRepository;
    this.emailService = emailService;
    this.notificationService = notificationService;
  }
  
  async createOrder(orderData) {
    const order = await this.orderRepository.create(orderData);
    await this.emailService.sendOrderConfirmation(order);
    await this.notificationService.notifyStaff(order);
    return order;
  }
}
```

#### Factory Pattern
```javascript
class PaymentServiceFactory {
  static create(paymentMethod) {
    switch (paymentMethod) {
      case 'stripe':
        return new StripePaymentService();
      case 'paypal':
        return new PayPalPaymentService();
      default:
        throw new Error('Unsupported payment method');
    }
  }
}
```

## 🔄 Event-Driven Architecture

### 1. Event System
```javascript
// Event Emitter Setup
const EventEmitter = require('events');
const eventBus = new EventEmitter();

// Event Listeners
eventBus.on('order.created', async (order) => {
  await emailService.sendOrderConfirmation(order);
  await notificationService.notifyStaff(order);
  await inventoryService.updateStock(order.items);
});

eventBus.on('payment.completed', async (payment) => {
  await orderService.updateStatus(payment.orderId, 'confirmed');
  await loyaltyService.addPoints(payment.userId, payment.amount);
});

// Event Emission
eventBus.emit('order.created', newOrder);
```

### 2. WebSocket Integration
```javascript
// Real-time Updates
io.on('connection', (socket) => {
  socket.on('join:order', (orderId) => {
    socket.join(`order:${orderId}`);
  });
  
  // Order status updates
  eventBus.on('order.status.updated', (order) => {
    io.to(`order:${order.id}`).emit('order:status', {
      orderId: order.id,
      status: order.status,
      estimatedTime: order.estimatedTime
    });
  });
});
```

## 🧪 Testing Architecture

### 1. Testing Pyramid
```
┌─────────────────────────────────────────────────────────────┐
│                    E2E TESTS                                │
│                 (Few, Slow, Expensive)                     │
├─────────────────────────────────────────────────────────────┤
│                INTEGRATION TESTS                            │
│              (Some, Medium Speed)                          │
├─────────────────────────────────────────────────────────────┤
│                   UNIT TESTS                                │
│               (Many, Fast, Cheap)                          │
└─────────────────────────────────────────────────────────────┘
```

### 2. Test Structure
```javascript
// Unit Test Example
describe('OrderService', () => {
  let orderService;
  let mockOrderRepository;
  let mockEmailService;
  
  beforeEach(() => {
    mockOrderRepository = {
      create: jest.fn(),
      findById: jest.fn()
    };
    mockEmailService = {
      sendOrderConfirmation: jest.fn()
    };
    
    orderService = new OrderService(mockOrderRepository, mockEmailService);
  });
  
  describe('createOrder', () => {
    it('should create order and send confirmation email', async () => {
      const orderData = { userId: '123', items: [] };
      const createdOrder = { id: '456', ...orderData };
      
      mockOrderRepository.create.mockResolvedValue(createdOrder);
      
      const result = await orderService.createOrder(orderData);
      
      expect(mockOrderRepository.create).toHaveBeenCalledWith(orderData);
      expect(mockEmailService.sendOrderConfirmation).toHaveBeenCalledWith(createdOrder);
      expect(result).toEqual(createdOrder);
    });
  });
});
```

## 📈 Performance Architecture

### 1. Caching Strategy
```
┌─────────────────────────────────────────────────────────────┐
│                    CACHING LAYERS                           │
├─────────────────────────────────────────────────────────────┤
│ 1. Browser Cache (Static Assets)                           │
├─────────────────────────────────────────────────────────────┤
│ 2. CDN Cache (Images, CSS, JS)                             │
├─────────────────────────────────────────────────────────────┤
│ 3. Application Cache (Redis - Session, Frequent Data)      │
├─────────────────────────────────────────────────────────────┤
│ 4. Database Query Cache (PostgreSQL Query Cache)           │
└─────────────────────────────────────────────────────────────┘
```

### 2. Database Optimization
```sql
-- Indexing Strategy
CREATE INDEX idx_orders_user_id ON orders(user_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_created_at ON orders(created_at);
CREATE INDEX idx_products_category_id ON products(category_id);
CREATE INDEX idx_products_available ON products(is_available);

-- Composite Indexes
CREATE INDEX idx_orders_user_status ON orders(user_id, status);
CREATE INDEX idx_products_category_available ON products(category_id, is_available);
```

## 🚀 Deployment Architecture

### 1. Environment Configuration
```javascript
// config/environments.js
const environments = {
  development: {
    database: {
      host: 'localhost',
      port: 5432,
      database: 'coffee_shop_dev'
    },
    redis: {
      host: 'localhost',
      port: 6379
    }
  },
  
  production: {
    database: {
      host: process.env.DB_HOST,
      port: process.env.DB_PORT,
      database: process.env.DB_NAME,
      ssl: true
    },
    redis: {
      url: process.env.REDIS_URL
    }
  }
};
```

### 2. Container Architecture
```dockerfile
# Multi-stage Docker build
FROM node:18-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production

FROM node:18-alpine AS runtime
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

## 📊 Monitoring & Observability

### 1. Logging Strategy
```javascript
// Winston Logger Configuration
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});
```

### 2. Health Checks
```javascript
// Health Check Endpoint
app.get('/health', async (req, res) => {
  const health = {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: process.env.npm_package_version,
    checks: {
      database: await checkDatabase(),
      redis: await checkRedis(),
      external_apis: await checkExternalAPIs()
    }
  };
  
  const isHealthy = Object.values(health.checks).every(check => check.status === 'up');
  res.status(isHealthy ? 200 : 503).json(health);
});
```

## 🔧 Configuration Management

### 1. Environment Variables
```bash
# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=coffee_shop_db
DB_USER=postgres
DB_PASSWORD=password

# JWT
JWT_SECRET=your_super_secret_key
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# External Services
STRIPE_SECRET_KEY=sk_test_...
SENDGRID_API_KEY=SG...
AWS_ACCESS_KEY_ID=AKIA...
AWS_SECRET_ACCESS_KEY=...

# Redis
REDIS_URL=redis://localhost:6379

# Application
NODE_ENV=production
PORT=3000
LOG_LEVEL=info
```

### 2. Feature Flags
```javascript
// Feature Flag System
const featureFlags = {
  ENABLE_LOYALTY_PROGRAM: process.env.ENABLE_LOYALTY_PROGRAM === 'true',
  ENABLE_PUSH_NOTIFICATIONS: process.env.ENABLE_PUSH_NOTIFICATIONS === 'true',
  ENABLE_ADVANCED_ANALYTICS: process.env.ENABLE_ADVANCED_ANALYTICS === 'true'
};

// Usage in code
if (featureFlags.ENABLE_LOYALTY_PROGRAM) {
  await loyaltyService.addPoints(userId, points);
}
```

## 📚 Best Practices

### 1. Code Organization
- **Single Responsibility**: Each file/class has one purpose
- **DRY Principle**: Don't repeat yourself
- **KISS Principle**: Keep it simple, stupid
- **YAGNI**: You aren't gonna need it

### 2. Error Handling
- **Fail Fast**: Validate inputs early
- **Graceful Degradation**: Handle failures gracefully
- **Proper Logging**: Log errors with context
- **User-Friendly Messages**: Don't expose internal errors

### 3. Security
- **Input Validation**: Validate all inputs
- **Output Encoding**: Encode all outputs
- **Least Privilege**: Grant minimum required permissions
- **Defense in Depth**: Multiple security layers

### 4. Performance
- **Database Indexing**: Index frequently queried columns
- **Caching**: Cache frequently accessed data
- **Pagination**: Limit result sets
- **Async Operations**: Use async/await for I/O operations

---

**Last Updated**: 01-09-2025  
**Version**: 1.0.0  
**Maintainer**: Backend Development Kittipong
