# 🚀 Backend Deployment Guide

## 📋 Overview

Complete deployment guide for Coffee Shop Management System backend. This guide covers deployment to various platforms including local development, staging, and production environments.

## 🛠️ Prerequisites

### System Requirements
- **Node.js**: 18.0.0 or higher
- **npm**: 9.0.0 or higher
- **PostgreSQL**: 14.0.0 or higher
- **Redis**: 6.0.0 or higher (optional, for caching)

### Required Accounts
- **Database**: PostgreSQL hosting (AWS RDS, Google Cloud SQL, or Heroku Postgres)
- **Email**: SendGrid, Mailgun, or similar
- **File Storage**: AWS S3, Google Cloud Storage, or Cloudinary
- **Payment**: Stripe, PayPal accounts
- **Monitoring**: New Relic, DataDog (optional)

## 🏠 Local Development Setup

### 1. Environment Setup
```bash
# Clone repository
git clone <repository-url>
cd coffee-shopC-v2-main/backend

# Install dependencies
npm install

# Copy environment file
cp .env.example .env
```

### 2. Environment Configuration
```bash
# .env file
NODE_ENV=development
PORT=3000

# Database
DB_HOST=localhost
DB_PORT=5432
DB_NAME=coffee_shop_dev
DB_USER=postgres
DB_PASSWORD=your_password

# JWT
JWT_SECRET=your_super_secret_jwt_key_here
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# Email (Development - use Mailtrap or similar)
EMAIL_HOST=smtp.mailtrap.io
EMAIL_PORT=2525
EMAIL_USER=your_mailtrap_user
EMAIL_PASS=your_mailtrap_pass

# File Upload
UPLOAD_MAX_SIZE=5242880
UPLOAD_ALLOWED_TYPES=image/jpeg,image/png,image/webp

# Redis (optional)
REDIS_URL=redis://localhost:6379

# External APIs (Development keys)
STRIPE_SECRET_KEY=sk_test_...
STRIPE_WEBHOOK_SECRET=whsec_...
```

### 3. Database Setup
```bash
# Create database
createdb coffee_shop_dev

# Run migrations
npm run migrate

# Seed development data
npm run seed:dev
```

### 4. Start Development Server
```bash
# Start with hot reload
npm run dev

# Start with debugging
npm run dev:debug
```

## 🧪 Testing Environment

### 1. Test Database Setup
```bash
# Create test database
createdb coffee_shop_test

# Set test environment
NODE_ENV=test npm run migrate
NODE_ENV=test npm run seed:test
```

### 2. Run Tests
```bash
# Run all tests
npm test

# Run with coverage
npm run test:coverage

# Run specific test suite
npm run test:unit
npm run test:integration
```

## 🌐 Production Deployment

### Option 1: Heroku Deployment

#### 1. Heroku Setup
```bash
# Install Heroku CLI
npm install -g heroku

# Login to Heroku
heroku login

# Create Heroku app
heroku create coffee-shop-backend

# Add PostgreSQL addon
heroku addons:create heroku-postgresql:hobby-dev

# Add Redis addon (optional)
heroku addons:create heroku-redis:hobby-dev
```

#### 2. Environment Variables
```bash
# Set production environment variables
heroku config:set NODE_ENV=production
heroku config:set JWT_SECRET=your_production_jwt_secret
heroku config:set EMAIL_HOST=smtp.sendgrid.net
heroku config:set EMAIL_PORT=587
heroku config:set EMAIL_USER=apikey
heroku config:set EMAIL_PASS=your_sendgrid_api_key
heroku config:set STRIPE_SECRET_KEY=sk_live_...
heroku config:set STRIPE_WEBHOOK_SECRET=whsec_...
heroku config:set AWS_ACCESS_KEY_ID=your_aws_key
heroku config:set AWS_SECRET_ACCESS_KEY=your_aws_secret
heroku config:set AWS_BUCKET_NAME=your_s3_bucket
```

#### 3. Deploy to Heroku
```bash
# Deploy
git push heroku main

# Run migrations
heroku run npm run migrate

# Check logs
heroku logs --tail
```

### Option 2: Railway Deployment

#### 1. Railway Setup
```bash
# Install Railway CLI
npm install -g @railway/cli

# Login to Railway
railway login

# Initialize project
railway init

# Link to existing project (if exists)
railway link
```

#### 2. Environment Variables
```bash
# Set environment variables in Railway dashboard
# or use CLI
railway variables set NODE_ENV=production
railway variables set JWT_SECRET=your_production_jwt_secret
# ... (same as Heroku)
```

#### 3. Deploy to Railway
```bash
# Deploy
railway up

# Check deployment status
railway status

# View logs
railway logs
```

### Option 3: AWS EC2 Deployment

#### 1. EC2 Instance Setup
```bash
# Connect to EC2 instance
ssh -i your-key.pem ubuntu@your-ec2-ip

# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install PM2
sudo npm install -g pm2

# Install PostgreSQL
sudo apt install postgresql postgresql-contrib

# Install Nginx
sudo apt install nginx
```

#### 2. Application Setup
```bash
# Clone repository
git clone <repository-url>
cd coffee-shopC-v2-main/backend

# Install dependencies
npm ci --production

# Create environment file
sudo nano .env
# (Add production environment variables)

# Setup database
sudo -u postgres createdb coffee_shop_prod
npm run migrate
```

#### 3. PM2 Configuration
```javascript
// ecosystem.config.js
module.exports = {
  apps: [{
    name: 'coffee-shop-backend',
    script: 'server.js',
    instances: 'max',
    exec_mode: 'cluster',
    env: {
      NODE_ENV: 'development'
    },
    env_production: {
      NODE_ENV: 'production',
      PORT: 3000
    },
    error_file: './logs/err.log',
    out_file: './logs/out.log',
    log_file: './logs/combined.log',
    time: true
  }]
};
```

#### 4. Start Application
```bash
# Start with PM2
pm2 start ecosystem.config.js --env production

# Save PM2 configuration
pm2 save

# Setup PM2 startup
pm2 startup
```

#### 5. Nginx Configuration
```nginx
# /etc/nginx/sites-available/coffee-shop-backend
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

```bash
# Enable site
sudo ln -s /etc/nginx/sites-available/coffee-shop-backend /etc/nginx/sites-enabled/

# Test Nginx configuration
sudo nginx -t

# Restart Nginx
sudo systemctl restart nginx
```

### Option 4: Docker Deployment

#### 1. Dockerfile
```dockerfile
# Multi-stage build
FROM node:18-alpine AS builder

WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production && npm cache clean --force

FROM node:18-alpine AS runtime

# Create app directory
WORKDIR /app

# Create non-root user
RUN addgroup -g 1001 -S nodejs
RUN adduser -S nodejs -u 1001

# Copy built application
COPY --from=builder --chown=nodejs:nodejs /app/node_modules ./node_modules
COPY --chown=nodejs:nodejs . .

# Create logs directory
RUN mkdir -p logs && chown nodejs:nodejs logs

# Switch to non-root user
USER nodejs

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/api/health || exit 1

# Start application
CMD ["npm", "start"]
```

#### 2. Docker Compose
```yaml
# docker-compose.yml
version: '3.8'

services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - DB_HOST=db
      - DB_NAME=coffee_shop_prod
      - DB_USER=postgres
      - DB_PASSWORD=password
      - REDIS_URL=redis://redis:6379
    depends_on:
      - db
      - redis
    volumes:
      - ./logs:/app/logs
      - ./uploads:/app/uploads

  db:
    image: postgres:15-alpine
    environment:
      - POSTGRES_DB=coffee_shop_prod
      - POSTGRES_USER=postgres
      - POSTGRES_PASSWORD=password
    volumes:
      - postgres_data:/var/lib/postgresql/data
    ports:
      - "5432:5432"

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis_data:/data

volumes:
  postgres_data:
  redis_data:
```

#### 3. Deploy with Docker
```bash
# Build and start services
docker-compose up -d

# Run migrations
docker-compose exec app npm run migrate

# View logs
docker-compose logs -f app

# Scale application
docker-compose up -d --scale app=3
```

## 🔧 Environment-Specific Configurations

### Development Environment
```javascript
// config/development.js
module.exports = {
  database: {
    host: 'localhost',
    port: 5432,
    database: 'coffee_shop_dev',
    logging: true
  },
  logging: {
    level: 'debug',
    console: true
  },
  cors: {
    origin: ['http://localhost:4200', 'http://localhost:3000']
  }
};
```

### Staging Environment
```javascript
// config/staging.js
module.exports = {
  database: {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    ssl: true,
    logging: false
  },
  logging: {
    level: 'info',
    console: false,
    file: true
  },
  cors: {
    origin: ['https://staging-frontend.vercel.app']
  }
};
```

### Production Environment
```javascript
// config/production.js
module.exports = {
  database: {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    database: process.env.DB_NAME,
    ssl: {
      require: true,
      rejectUnauthorized: false
    },
    logging: false
  },
  logging: {
    level: 'error',
    console: false,
    file: true
  },
  cors: {
    origin: [process.env.FRONTEND_URL]
  },
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
  }
};
```

## 📊 Monitoring & Logging

### 1. Application Monitoring
```javascript
// monitoring/newrelic.js
require('newrelic');

// monitoring/datadog.js
const tracer = require('dd-trace').init({
  service: 'coffee-shop-backend',
  env: process.env.NODE_ENV
});
```

### 2. Health Checks
```javascript
// health/checks.js
const healthChecks = {
  database: async () => {
    try {
      await db.query('SELECT 1');
      return { status: 'up', responseTime: Date.now() - start };
    } catch (error) {
      return { status: 'down', error: error.message };
    }
  },
  
  redis: async () => {
    try {
      await redis.ping();
      return { status: 'up' };
    } catch (error) {
      return { status: 'down', error: error.message };
    }
  },
  
  externalAPIs: async () => {
    const checks = await Promise.allSettled([
      checkStripe(),
      checkSendGrid(),
      checkAWS()
    ]);
    
    return checks.map((check, index) => ({
      service: ['stripe', 'sendgrid', 'aws'][index],
      status: check.status === 'fulfilled' ? 'up' : 'down',
      error: check.reason?.message
    }));
  }
};
```

### 3. Logging Configuration
```javascript
// config/logger.js
const winston = require('winston');
const { combine, timestamp, errors, json, colorize, simple } = winston.format;

const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: combine(
    timestamp(),
    errors({ stack: true }),
    json()
  ),
  defaultMeta: {
    service: 'coffee-shop-backend',
    version: process.env.npm_package_version
  },
  transports: [
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      maxsize: 5242880, // 5MB
      maxFiles: 5
    }),
    new winston.transports.File({
      filename: 'logs/combined.log',
      maxsize: 5242880,
      maxFiles: 5
    })
  ]
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: combine(colorize(), simple())
  }));
}
```

## 🔒 Security Considerations

### 1. Environment Variables Security
```bash
# Use secrets management
# AWS Secrets Manager
aws secretsmanager get-secret-value --secret-id prod/coffee-shop/db

# Heroku Config Vars
heroku config:set JWT_SECRET=$(openssl rand -base64 32)

# Railway Variables
railway variables set JWT_SECRET=$(openssl rand -base64 32)
```

### 2. SSL/TLS Configuration
```javascript
// SSL configuration for production
const https = require('https');
const fs = require('fs');

if (process.env.NODE_ENV === 'production') {
  const options = {
    key: fs.readFileSync(process.env.SSL_KEY_PATH),
    cert: fs.readFileSync(process.env.SSL_CERT_PATH)
  };
  
  https.createServer(options, app).listen(443, () => {
    console.log('HTTPS Server running on port 443');
  });
}
```

### 3. Database Security
```javascript
// Database connection with SSL
const dbConfig = {
  host: process.env.DB_HOST,
  port: process.env.DB_PORT,
  database: process.env.DB_NAME,
  username: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  ssl: process.env.NODE_ENV === 'production' ? {
    require: true,
    rejectUnauthorized: false
  } : false
};
```

## 🚨 Troubleshooting

### Common Issues

#### 1. Database Connection Issues
```bash
# Check database connectivity
pg_isready -h $DB_HOST -p $DB_PORT

# Test connection
psql -h $DB_HOST -p $DB_PORT -U $DB_USER -d $DB_NAME

# Check environment variables
echo $DB_HOST $DB_PORT $DB_NAME $DB_USER
```

#### 2. Memory Issues
```bash
# Check memory usage
free -h

# Check Node.js memory usage
node --max-old-space-size=4096 server.js

# PM2 memory monitoring
pm2 monit
```

#### 3. Port Issues
```bash
# Check if port is in use
lsof -i :3000

# Kill process using port
kill -9 $(lsof -t -i:3000)

# Use different port
PORT=3001 npm start
```

### Debugging Commands
```bash
# View application logs
tail -f logs/combined.log

# PM2 logs
pm2 logs coffee-shop-backend

# Docker logs
docker-compose logs -f app

# Heroku logs
heroku logs --tail --app coffee-shop-backend

# Railway logs
railway logs
```

## 📈 Performance Optimization

### 1. Database Optimization
```sql
-- Add indexes for frequently queried columns
CREATE INDEX CONCURRENTLY idx_orders_user_id ON orders(user_id);
CREATE INDEX CONCURRENTLY idx_orders_status ON orders(status);
CREATE INDEX CONCURRENTLY idx_products_category_available ON products(category_id, is_available);

-- Analyze query performance
EXPLAIN ANALYZE SELECT * FROM orders WHERE user_id = $1 AND status = $2;
```

### 2. Caching Strategy
```javascript
// Redis caching
const redis = require('redis');
const client = redis.createClient(process.env.REDIS_URL);

// Cache frequently accessed data
const cacheMiddleware = (duration = 300) => {
  return async (req, res, next) => {
    const key = `cache:${req.originalUrl}`;
    const cached = await client.get(key);
    
    if (cached) {
      return res.json(JSON.parse(cached));
    }
    
    res.sendResponse = res.json;
    res.json = (body) => {
      client.setex(key, duration, JSON.stringify(body));
      res.sendResponse(body);
    };
    
    next();
  };
};
```

### 3. Load Balancing
```nginx
# Nginx load balancer configuration
upstream backend {
    server 127.0.0.1:3000;
    server 127.0.0.1:3001;
    server 127.0.0.1:3002;
}

server {
    listen 80;
    location / {
        proxy_pass http://backend;
    }
}
```

## 🔄 CI/CD Pipeline

### GitHub Actions
```yaml
# .github/workflows/deploy.yml
name: Deploy to Production

on:
  push:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm test

  deploy:
    needs: test
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: akhileshns/heroku-deploy@v3.12.12
        with:
          heroku_api_key: ${{secrets.HEROKU_API_KEY}}
          heroku_app_name: "coffee-shop-backend"
          heroku_email: "your-email@example.com"
```

## 📋 Deployment Checklist

### Pre-Deployment
- [ ] All tests passing
- [ ] Environment variables configured
- [ ] Database migrations ready
- [ ] SSL certificates configured
- [ ] Monitoring setup
- [ ] Backup strategy in place

### Deployment
- [ ] Deploy to staging first
- [ ] Run smoke tests
- [ ] Check health endpoints
- [ ] Verify database connectivity
- [ ] Test critical user flows

### Post-Deployment
- [ ] Monitor error rates
- [ ] Check performance metrics
- [ ] Verify all services running
- [ ] Update documentation
- [ ] Notify team of deployment

---

**Last Updated**: 01-09-2025    
**Version**: 1.0.0  
**Maintainer**: DevOps Team Kittipong
