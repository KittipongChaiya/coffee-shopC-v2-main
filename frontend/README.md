# 🎨 Frontend - Coffee Shop Management System

Modern Angular 17+ application สำหรับระบบจัดการร้านกาแฟ พร้อม Material Design, Responsive UI และ Advanced Features

[![Angular](https://img.shields.io/badge/Angular-17+-red.svg)](https://angular.io/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0+-blue.svg)](https://www.typescriptlang.org/)
[![Angular Material](https://img.shields.io/badge/Angular%20Material-17+-purple.svg)](https://material.angular.io/)
[![RxJS](https://img.shields.io/badge/RxJS-7.8+-orange.svg)](https://rxjs.dev/)

## 📋 Overview

Frontend application ที่พัฒนาด้วย **Angular 17+** พร้อมฟีเจอร์ครบถ้วนสำหรับระบบจัดการร้านกาแฟ:

- 🎨 **Modern UI/UX** - Material Design 3.0
- 📱 **Responsive Design** - Mobile-first approach
- 🔐 **Authentication** - JWT-based login system
- 🌙 **Dark/Light Theme** - Theme switching
- 🛒 **Real-time Cart** - Live order management
- 📊 **Interactive Charts** - Sales analytics dashboard
- 🔔 **Push Notifications** - Real-time alerts
- ⭐ **Reviews System** - Customer feedback
- 📄 **Export Reports** - PDF/Excel generation
- 🌐 **PWA Support** - Progressive Web App

## 🛠️ Tech Stack

- **Framework**: Angular 17+
- **Language**: TypeScript 5.0+
- **UI Library**: Angular Material 17+
- **Styling**: SCSS + CSS Variables
- **State Management**: RxJS + Services
- **HTTP Client**: Angular HttpClient
- **Charts**: Chart.js + ng2-charts
- **Icons**: Material Icons + Font Awesome
- **Testing**: Jasmine + Karma
- **Build Tool**: Angular CLI + Webpack

## 📁 Project Structure

```
frontend/
├── src/
│   ├── app/
│   │   ├── core/              # Core functionality
│   │   │   ├── guards/        # Route guards
│   │   │   ├── interceptors/  # HTTP interceptors
│   │   │   ├── services/      # Core services
│   │   │   └── models/        # TypeScript interfaces
│   │   ├── shared/            # Shared components
│   │   │   ├── components/    # Reusable components
│   │   │   ├── directives/    # Custom directives
│   │   │   ├── pipes/         # Custom pipes
│   │   │   └── validators/    # Form validators
│   │   ├── features/          # Feature modules
│   │   │   ├── auth/          # Authentication
│   │   │   ├── dashboard/     # Main dashboard
│   │   │   ├── menu/          # Menu management
│   │   │   ├── orders/        # Order processing
│   │   │   ├── customers/     # Customer management
│   │   │   ├── inventory/     # Inventory management
│   │   │   ├── reports/       # Reports & analytics
│   │   │   ├── notifications/ # Notification system
│   │   │   ├── reviews/       # Reviews & ratings
│   │   │   ├── payments/      # Payment processing
│   │   │   └── exports/       # Export functionality
│   │   ├── layout/            # Layout components
│   │   │   ├── header/        # App header
│   │   │   ├── sidebar/       # Navigation sidebar
│   │   │   └── footer/        # App footer
│   │   └── app.component.ts   # Root component
│   ├── assets/                # Static assets
│   │   ├── images/            # Images
│   │   ├── icons/             # Custom icons
│   │   └── styles/            # Global styles
│   ├── environments/          # Environment configs
│   └── styles.scss            # Global SCSS
├── angular.json               # Angular CLI config
├── package.json               # Dependencies
├── tsconfig.json              # TypeScript config
└── karma.conf.js              # Testing config
```

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- npm 9+
- Angular CLI 17+

### Installation

1. **Install Angular CLI**
```bash
npm install -g @angular/cli@17
```

2. **Install Dependencies**
```bash
cd frontend
npm install
```

3. **Environment Setup**
```typescript
// src/environments/environment.ts
export const environment = {
  production: false,
  apiUrl: 'http://localhost:3000/api',
  appName: 'Coffee Shop Management',
  version: '1.0.0'
};
```

4. **Start Development Server**
```bash
ng serve
```

Application จะทำงานที่ `http://localhost:4200`

## 🎨 Features Overview

### 🔐 Authentication Module
- **Login/Register** - User authentication
- **Password Reset** - Forgot password functionality
- **Profile Management** - User profile updates
- **Role-based Access** - Admin, Staff, Customer roles

### 🏠 Dashboard Module
- **Overview Cards** - Key metrics display
- **Recent Activities** - Latest orders and updates
- **Quick Actions** - Common tasks shortcuts
- **Performance Charts** - Sales and analytics

### 🍕 Menu Management
- **Category Management** - CRUD operations
- **Product Management** - Menu items with images
- **Pricing Control** - Dynamic pricing updates
- **Availability Toggle** - Real-time menu updates

### 🛒 Order System
- **Shopping Cart** - Real-time cart management
- **Order Tracking** - Status updates and notifications
- **Payment Processing** - Multiple payment methods
- **Order History** - Customer order records

### 👥 Customer Management
- **Customer Profiles** - Detailed customer information
- **Loyalty Points** - Points tracking and redemption
- **Membership Levels** - Tier-based benefits
- **Purchase History** - Order tracking

### 📦 Inventory Management
- **Stock Tracking** - Real-time inventory levels
- **Low Stock Alerts** - Automated notifications
- **Stock Movements** - In/out tracking
- **Supplier Management** - Vendor information

### 📊 Reports & Analytics
- **Sales Reports** - Daily/monthly/yearly reports
- **Performance Metrics** - KPI dashboards
- **Interactive Charts** - Visual data representation
- **Export Functionality** - PDF/Excel downloads

### 🔔 Advanced Features
- **Push Notifications** - Real-time alerts
- **Reviews & Ratings** - Customer feedback system
- **Payment Integration** - Gateway processing
- **Export Reports** - Multi-format exports

## 🎨 UI/UX Features

### Material Design 3.0
- **Modern Components** - Latest Material Design
- **Consistent Theming** - Brand-aligned colors
- **Accessibility** - WCAG 2.1 compliance
- **Animation** - Smooth transitions

### Responsive Design
- **Mobile-First** - Optimized for all devices
- **Breakpoint System** - Flexible layouts
- **Touch-Friendly** - Mobile interactions
- **Progressive Enhancement** - Feature detection

### Theme System
```scss
// Light Theme
$primary-color: #6B4E3D;
$accent-color: #D4A574;
$background-color: #FAFAFA;

// Dark Theme
$primary-color-dark: #8D6E63;
$accent-color-dark: #FFCC80;
$background-color-dark: #121212;
```

## 🧪 Testing

```bash
# Run unit tests
ng test

# Run tests with coverage
ng test --code-coverage

# Run tests in watch mode
ng test --watch

# Run e2e tests
ng e2e

# Run specific test file
ng test --include="**/auth.component.spec.ts"
```

## 📊 Available Scripts

```bash
ng serve             # Start development server
ng build             # Build for production
ng build --prod      # Production build with optimizations
ng test              # Run unit tests
ng test --coverage   # Run tests with coverage
ng e2e               # Run e2e tests
ng lint              # Run linting
ng format            # Format code
ng generate          # Generate components/services
ng update            # Update dependencies
ng add               # Add new packages
```

## 🔧 Configuration

### Angular CLI Configuration
```json
{
  "projects": {
    "coffee-shop-frontend": {
      "architect": {
        "build": {
          "options": {
            "outputPath": "dist/coffee-shop-frontend",
            "index": "src/index.html",
            "main": "src/main.ts",
            "polyfills": "src/polyfills.ts",
            "tsConfig": "tsconfig.app.json",
            "assets": ["src/favicon.ico", "src/assets"],
            "styles": ["src/styles.scss"],
            "scripts": []
          }
        }
      }
    }
  }
}
```

### TypeScript Configuration
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "dom"],
    "module": "ES2022",
    "moduleResolution": "node",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true
  }
}
```

## 🎯 Component Architecture

### Feature Components
```typescript
// Example: Menu Component
@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class MenuComponent implements OnInit, OnDestroy {
  // Component logic
}
```

### Service Pattern
```typescript
// Example: Menu Service
@Injectable({
  providedIn: 'root'
})
export class MenuService {
  private apiUrl = `${environment.apiUrl}/menu`;
  
  constructor(private http: HttpClient) {}
  
  getCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(`${this.apiUrl}/categories`);
  }
}
```

### State Management
```typescript
// Example: Cart State Service
@Injectable({
  providedIn: 'root'
})
export class CartService {
  private cartSubject = new BehaviorSubject<CartItem[]>([]);
  public cart$ = this.cartSubject.asObservable();
  
  addItem(item: CartItem): void {
    // State management logic
  }
}
```

## 🚀 Deployment

### Build for Production
```bash
ng build --configuration=production
```

### Environment Configuration
```typescript
// src/environments/environment.prod.ts
export const environment = {
  production: true,
  apiUrl: 'https://your-api-domain.com/api',
  appName: 'Coffee Shop Management',
  version: '1.0.0'
};
```

### Deployment to Vercel
```bash
npm install -g vercel
vercel --prod
```

## 🔒 Security Features

- **JWT Token Management** - Automatic token refresh
- **Route Guards** - Protected routes
- **HTTP Interceptors** - Request/response handling
- **Input Sanitization** - XSS protection
- **CSRF Protection** - Cross-site request forgery
- **Content Security Policy** - CSP headers

## 📱 PWA Features

- **Service Worker** - Offline functionality
- **App Manifest** - Install prompt
- **Push Notifications** - Background notifications
- **Caching Strategy** - Performance optimization

## 🤝 Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Follow Angular style guide
4. Write tests for new features
5. Commit changes (`git commit -m 'Add amazing feature'`)
6. Push to branch (`git push origin feature/amazing-feature`)
7. Open Pull Request

## 📝 License

This project is licensed under the MIT License - see the [LICENSE](../LICENSE) file for details.

## 🆘 Support

- 📧 Email: kittipongforwork1@gmail.com
- 📖 Documentation: [Angular Docs](https://angular.io/docs)
- 🐛 Issues: [GitHub Issues](https://github.com/KittipongChaiya/coffee-shopC-v2-main/issues)
