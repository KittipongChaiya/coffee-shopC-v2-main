# 🚀 Frontend Deployment Guide

## 📋 Overview

Complete deployment guide for Coffee Shop Management System frontend built with Angular 17+. This guide covers deployment to various platforms including Vercel, Netlify, AWS S3, and traditional web servers.

## 🛠️ Prerequisites

### System Requirements
- **Node.js**: 18.0.0 or higher
- **npm**: 9.0.0 or higher
- **Angular CLI**: 17.0.0 or higher

### Required Accounts
- **Hosting**: Vercel, Netlify, AWS, or similar
- **CDN**: Cloudflare (optional)
- **Analytics**: Google Analytics (optional)
- **Error Tracking**: Sentry (optional)

## 🏠 Local Development Setup

### 1. Environment Setup
```bash
# Clone repository
git clone <repository-url>
cd coffee-shopC-v2-main/frontend

# Install dependencies
npm install

# Install Angular CLI globally
npm install -g @angular/cli@17
```

### 2. Environment Configuration
```typescript
// src/environments/environment.ts
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  wsUrl: 'ws://localhost:3000',
  appName: 'Coffee Shop Management',
  version: '1.0.0',
  enableAnalytics: false,
  logLevel: 'debug'
};

// src/environments/environment.prod.ts
export const environment = {
  production: true,
  apiUrl: 'https://your-backend-api.com/api',
  wsUrl: 'wss://your-backend-api.com',
  appName: 'Coffee Shop Management',
  version: '1.0.0',
  enableAnalytics: true,
  logLevel: 'error'
};
```

### 3. Start Development Server
```bash
# Start development server
ng serve

# Start with specific port
ng serve --port 4200

# Start with host binding
ng serve --host 0.0.0.0 --port 4200
```

## 🧪 Testing & Quality Assurance

### 1. Run Tests
```bash
# Unit tests
ng test

# Unit tests with coverage
ng test --code-coverage

# E2E tests
ng e2e

# Lint code
ng lint

# Format code
npm run format
```

### 2. Build Verification
```bash
# Development build
ng build

# Production build
ng build --configuration production

# Analyze bundle size
ng build --stats-json
npx webpack-bundle-analyzer dist/coffee-shop-frontend/stats.json
```

## 🌐 Production Deployment

### Option 1: Vercel Deployment (Recommended)

#### 1. Vercel CLI Setup
```bash
# Install Vercel CLI
npm install -g vercel

# Login to Vercel
vercel login

# Initialize project
vercel
```

#### 2. Vercel Configuration
```json
// vercel.json
{
  "version": 2,
  "name": "coffee-shop-frontend",
  "builds": [
    {
      "src": "package.json",
      "use": "@vercel/static-build",
      "config": {
        "distDir": "dist/coffee-shop-frontend"
      }
    }
  ],
  "routes": [
    {
      "src": "/(.*)",
      "dest": "/index.html"
    }
  ],
  "env": {
    "NODE_ENV": "production"
  },
  "build": {
    "env": {
      "NODE_ENV": "production"
    }
  }
}
```

#### 3. Package.json Scripts
```json
{
  "scripts": {
    "build": "ng build --configuration production",
    "vercel-build": "ng build --configuration production"
  }
}
```

#### 4. Deploy to Vercel
```bash
# Deploy
vercel --prod

# Set environment variables
vercel env add PRODUCTION_API_URL
vercel env add PRODUCTION_WS_URL
```

### Option 2: Netlify Deployment

#### 1. Netlify Configuration
```toml
# netlify.toml
[build]
  publish = "dist/coffee-shop-frontend"
  command = "npm run build:prod"

[build.environment]
  NODE_VERSION = "18"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[context.production.environment]
  NODE_ENV = "production"

[context.deploy-preview.environment]
  NODE_ENV = "staging"
```

#### 2. Build Script
```json
{
  "scripts": {
    "build:prod": "ng build --configuration production --base-href /"
  }
}
```

#### 3. Deploy to Netlify
```bash
# Install Netlify CLI
npm install -g netlify-cli

# Login
netlify login

# Deploy
netlify deploy --prod --dir=dist/coffee-shop-frontend
```

### Option 3: AWS S3 + CloudFront

#### 1. Build for AWS
```bash
# Build production
ng build --configuration production

# Install AWS CLI
pip install awscli

# Configure AWS credentials
aws configure
```

#### 2. S3 Deployment Script
```bash
#!/bin/bash
# deploy-aws.sh

BUCKET_NAME="coffee-shop-frontend"
DISTRIBUTION_ID="E1234567890123"

# Build application
ng build --configuration production

# Sync to S3
aws s3 sync dist/coffee-shop-frontend/ s3://$BUCKET_NAME --delete

# Set proper content types
aws s3 cp s3://$BUCKET_NAME/ s3://$BUCKET_NAME/ --recursive \
  --metadata-directive REPLACE \
  --cache-control max-age=31536000 \
  --exclude "*.html" \
  --exclude "service-worker.js" \
  --exclude "ngsw.json"

# Set HTML files with no cache
aws s3 cp s3://$BUCKET_NAME/ s3://$BUCKET_NAME/ --recursive \
  --metadata-directive REPLACE \
  --cache-control no-cache \
  --include "*.html" \
  --include "service-worker.js" \
  --include "ngsw.json"

# Invalidate CloudFront
aws cloudfront create-invalidation --distribution-id $DISTRIBUTION_ID --paths "/*"
```

#### 3. S3 Bucket Policy
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadGetObject",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::coffee-shop-frontend/*"
    }
  ]
}
```

### Option 4: Traditional Web Server (Nginx)

#### 1. Build Application
```bash
# Build for production
ng build --configuration production

# Copy files to server
scp -r dist/coffee-shop-frontend/* user@server:/var/www/coffee-shop/
```

#### 2. Nginx Configuration
```nginx
# /etc/nginx/sites-available/coffee-shop-frontend
server {
    listen 80;
    server_name your-domain.com;
    root /var/www/coffee-shop;
    index index.html;

    # Gzip compression
    gzip on;
    gzip_vary on;
    gzip_min_length 1024;
    gzip_types text/plain text/css text/xml text/javascript application/javascript application/xml+rss application/json;

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot)$ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    # Handle Angular routing
    location / {
        try_files $uri $uri/ /index.html;
        add_header Cache-Control "no-cache";
    }

    # Security headers
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
}
```

## 🔧 Build Optimization

### 1. Angular Build Configuration
```json
// angular.json
{
  "projects": {
    "coffee-shop-frontend": {
      "architect": {
        "build": {
          "configurations": {
            "production": {
              "budgets": [
                {
                  "type": "initial",
                  "maximumWarning": "2mb",
                  "maximumError": "5mb"
                },
                {
                  "type": "anyComponentStyle",
                  "maximumWarning": "6kb",
                  "maximumError": "10kb"
                }
              ],
              "outputHashing": "all",
              "sourceMap": false,
              "namedChunks": false,
              "extractLicenses": true,
              "vendorChunk": false,
              "buildOptimizer": true,
              "optimization": true,
              "aot": true
            }
          }
        }
      }
    }
  }
}
```

### 2. Bundle Analysis
```bash
# Generate stats file
ng build --stats-json

# Analyze bundle
npx webpack-bundle-analyzer dist/coffee-shop-frontend/stats.json

# Alternative analyzer
npm install -g source-map-explorer
ng build --source-map
npx source-map-explorer dist/coffee-shop-frontend/*.js
```

### 3. Performance Optimization
```typescript
// Lazy loading modules
const routes: Routes = [
  {
    path: 'dashboard',
    loadChildren: () => import('./features/dashboard/dashboard.module').then(m => m.DashboardModule)
  },
  {
    path: 'orders',
    loadChildren: () => import('./features/orders/orders.module').then(m => m.OrdersModule)
  }
];

// Preloading strategy
@NgModule({
  imports: [RouterModule.forRoot(routes, {
    preloadingStrategy: PreloadAllModules
  })],
  exports: [RouterModule]
})
export class AppRoutingModule {}
```

## 🔒 Security Configuration

### 1. Content Security Policy
```html
<!-- index.html -->
<meta http-equiv="Content-Security-Policy" content="
  default-src 'self';
  script-src 'self' 'unsafe-inline' 'unsafe-eval' https://www.google-analytics.com;
  style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
  font-src 'self' https://fonts.gstatic.com;
  img-src 'self' data: https:;
  connect-src 'self' https://your-api-domain.com wss://your-api-domain.com;
">
```

### 2. Environment Security
```typescript
// Environment validation
export const environment = {
  production: true,
  apiUrl: process.env['NG_APP_API_URL'] || 'https://api.coffee-shop.com',
  wsUrl: process.env['NG_APP_WS_URL'] || 'wss://api.coffee-shop.com',
  // Never expose sensitive keys in frontend
  analyticsId: process.env['NG_APP_ANALYTICS_ID'] || '',
};

// Runtime environment check
if (!environment.apiUrl) {
  throw new Error('API URL is required');
}
```

## 📊 Monitoring & Analytics

### 1. Google Analytics Setup
```typescript
// analytics.service.ts
import { Injectable } from '@angular/core';
import { environment } from '../environments/environment';

declare let gtag: Function;

@Injectable({
  providedIn: 'root'
})
export class AnalyticsService {
  constructor() {
    if (environment.production && environment.enableAnalytics) {
      gtag('config', environment.analyticsId);
    }
  }

  trackEvent(action: string, category: string, label?: string, value?: number) {
    if (environment.production && environment.enableAnalytics) {
      gtag('event', action, {
        event_category: category,
        event_label: label,
        value: value
      });
    }
  }

  trackPageView(url: string) {
    if (environment.production && environment.enableAnalytics) {
      gtag('config', environment.analyticsId, {
        page_path: url
      });
    }
  }
}
```

### 2. Error Tracking with Sentry
```typescript
// app.module.ts
import * as Sentry from '@sentry/angular';
import { Router } from '@angular/router';

if (environment.production) {
  Sentry.init({
    dsn: environment.sentryDsn,
    integrations: [
      new Sentry.BrowserTracing({
        tracingOrigins: ['localhost', environment.apiUrl],
        routingInstrumentation: Sentry.routingInstrumentation,
      }),
    ],
    tracesSampleRate: 1.0,
  });
}

@NgModule({
  providers: [
    {
      provide: ErrorHandler,
      useValue: Sentry.createErrorHandler({
        showDialog: false,
      }),
    },
    {
      provide: Sentry.TraceService,
      deps: [Router],
    },
  ],
})
export class AppModule {}
```

## 🚀 CI/CD Pipeline

### 1. GitHub Actions
```yaml
# .github/workflows/deploy.yml
name: Deploy Frontend

on:
  push:
    branches: [main]
  pull_request:
    branches: [main]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json
      
      - name: Install dependencies
        run: npm ci
        working-directory: frontend
      
      - name: Run tests
        run: npm run test:ci
        working-directory: frontend
      
      - name: Run linting
        run: npm run lint
        working-directory: frontend
      
      - name: Build application
        run: npm run build
        working-directory: frontend

  deploy:
    needs: test
    runs-on: ubuntu-latest
    if: github.ref == 'refs/heads/main'
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
          cache: 'npm'
          cache-dependency-path: frontend/package-lock.json
      
      - name: Install dependencies
        run: npm ci
        working-directory: frontend
      
      - name: Build for production
        run: npm run build
        working-directory: frontend
        env:
          NG_APP_API_URL: ${{ secrets.PRODUCTION_API_URL }}
          NG_APP_WS_URL: ${{ secrets.PRODUCTION_WS_URL }}
      
      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.VERCEL_ORG_ID }}
          vercel-project-id: ${{ secrets.VERCEL_PROJECT_ID }}
          working-directory: frontend
          vercel-args: '--prod'
```

### 2. Package.json Scripts
```json
{
  "scripts": {
    "ng": "ng",
    "start": "ng serve",
    "build": "ng build",
    "build:prod": "ng build --configuration production",
    "test": "ng test",
    "test:ci": "ng test --watch=false --browsers=ChromeHeadless --code-coverage",
    "lint": "ng lint",
    "e2e": "ng e2e",
    "format": "prettier --write \"src/**/*.{ts,html,scss}\"",
    "format:check": "prettier --check \"src/**/*.{ts,html,scss}\"",
    "analyze": "ng build --stats-json && npx webpack-bundle-analyzer dist/coffee-shop-frontend/stats.json"
  }
}
```

## 🔧 Environment Variables

### 1. Build-time Variables
```bash
# .env (for local development)
NG_APP_API_URL=http://localhost:3000/api
NG_APP_WS_URL=ws://localhost:3000
NG_APP_ANALYTICS_ID=GA_MEASUREMENT_ID
NG_APP_SENTRY_DSN=https://your-sentry-dsn
```

### 2. Runtime Configuration
```typescript
// config.service.ts
@Injectable({
  providedIn: 'root'
})
export class ConfigService {
  private config: any;

  async loadConfig(): Promise<void> {
    try {
      const response = await fetch('/assets/config.json');
      this.config = await response.json();
    } catch (error) {
      console.error('Failed to load config:', error);
      this.config = environment; // Fallback to environment
    }
  }

  get(key: string): any {
    return this.config?.[key] || environment[key];
  }
}

// assets/config.json
{
  "apiUrl": "https://api.coffee-shop.com",
  "wsUrl": "wss://api.coffee-shop.com",
  "enableAnalytics": true
}
```

## 🚨 Troubleshooting

### Common Issues

#### 1. Build Errors
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install

# Clear Angular cache
ng cache clean

# Update Angular CLI
npm update -g @angular/cli
ng update @angular/core @angular/cli
```

#### 2. Memory Issues
```bash
# Increase Node.js memory limit
export NODE_OPTIONS="--max-old-space-size=8192"
ng build --configuration production

# Or in package.json
{
  "scripts": {
    "build:prod": "node --max-old-space-size=8192 ./node_modules/@angular/cli/bin/ng build --configuration production"
  }
}
```

#### 3. Routing Issues
```typescript
// Ensure proper base href
// index.html
<base href="/">

// For subdirectory deployment
ng build --base-href /subdirectory/

// Router configuration
@NgModule({
  imports: [RouterModule.forRoot(routes, {
    useHash: false, // Set to true for hash routing
    enableTracing: false // Set to true for debugging
  })],
  exports: [RouterModule]
})
export class AppRoutingModule {}
```

## 📋 Deployment Checklist

### Pre-Deployment
- [ ] All tests passing
- [ ] Linting checks passed
- [ ] Build successful without warnings
- [ ] Environment variables configured
- [ ] API endpoints accessible
- [ ] SSL certificates configured
- [ ] Analytics tracking setup

### Deployment
- [ ] Deploy to staging first
- [ ] Verify all routes work
- [ ] Test authentication flow
- [ ] Check responsive design
- [ ] Verify PWA functionality
- [ ] Test offline capabilities

### Post-Deployment
- [ ] Monitor error rates
- [ ] Check performance metrics
- [ ] Verify analytics tracking
- [ ] Test critical user flows
- [ ] Update documentation
- [ ] Notify team of deployment

---

**Last Updated**: 01-09-2025  
**Version**: 1.0.0  
**Maintainer**: Frontend Development Kittipong
