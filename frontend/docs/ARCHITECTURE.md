# 🏗️ Frontend Architecture Documentation

## 📋 Overview

Coffee Shop Management System frontend built with **Angular 17+** following modern Angular architecture patterns, implementing **Component-Based Architecture**, **Reactive Programming**, and **Material Design**.

## 🎯 Architecture Principles

### 1. Component-Based Architecture
- **Smart Components**: Handle business logic and state management
- **Dumb Components**: Pure presentation components
- **Shared Components**: Reusable UI components
- **Feature Modules**: Lazy-loaded feature-specific modules

### 2. Reactive Programming
- **RxJS Observables**: Async data handling
- **Reactive Forms**: Form validation and state management
- **State Management**: NgRx for complex state scenarios
- **HTTP Interceptors**: Global request/response handling

### 3. Modular Design
- **Core Module**: Singleton services and guards
- **Shared Module**: Common components and pipes
- **Feature Modules**: Business logic modules
- **Lazy Loading**: Performance optimization

## 🏛️ System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    ANGULAR APPLICATION                      │
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────────┐│
│  │   ROUTING   │ │ COMPONENTS  │ │       SERVICES          ││
│  │             │ │             │ │                         ││
│  │ • Guards    │ │ • Smart     │ │ • HTTP Services         ││
│  │ • Resolvers │ │ • Dumb      │ │ • State Management      ││
│  │ • Lazy Load │ │ • Shared    │ │ • Utility Services      ││
│  └─────────────┘ └─────────────┘ └─────────────────────────┘│
├─────────────────────────────────────────────────────────────┤
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────────────────┐│
│  │ INTERCEPTORS│ │   PIPES     │ │      DIRECTIVES         ││
│  │             │ │             │ │                         ││
│  │ • Auth      │ │ • Transform │ │ • Custom Validators     ││
│  │ • Error     │ │ • Format    │ │ • DOM Manipulation      ││
│  │ • Loading   │ │ • Filter    │ │ • Event Handling        ││
│  └─────────────┘ └─────────────┘ └─────────────────────────┘│
└─────────────────────────────────────────────────────────────┘
```

## 📁 Directory Structure

```
frontend/src/
├── 📁 app/
│   ├── 📁 core/                    # Singleton services
│   │   ├── guards/                 # Route guards
│   │   ├── interceptors/           # HTTP interceptors
│   │   ├── services/               # Core services
│   │   └── core.module.ts
│   │
│   ├── 📁 shared/                  # Shared components
│   │   ├── components/             # Reusable components
│   │   ├── pipes/                  # Custom pipes
│   │   ├── directives/             # Custom directives
│   │   └── shared.module.ts
│   │
│   ├── 📁 features/                # Feature modules
│   │   ├── auth/                   # Authentication
│   │   ├── dashboard/              # Dashboard
│   │   ├── menu/                   # Menu management
│   │   ├── orders/                 # Order system
│   │   ├── customers/              # Customer management
│   │   ├── inventory/              # Inventory tracking
│   │   ├── reports/                # Reports & analytics
│   │   ├── notifications/          # Notifications
│   │   ├── reviews/                # Reviews & ratings
│   │   ├── payments/               # Payment processing
│   │   └── exports/                # Export functionality
│   │
│   ├── 📁 layout/                  # Layout components
│   │   ├── header/
│   │   ├── sidebar/
│   │   ├── footer/
│   │   └── layout.module.ts
│   │
│   └── app.module.ts               # Root module
│
├── 📁 assets/                      # Static assets
│   ├── images/
│   ├── icons/
│   ├── styles/
│   └── i18n/
│
├── 📁 environments/                # Environment configs
│   ├── environment.ts
│   └── environment.prod.ts
│
└── 📁 styles/                      # Global styles
    ├── _variables.scss
    ├── _mixins.scss
    └── styles.scss
```

## 🔄 Component Architecture

### 1. Smart vs Dumb Components

#### Smart Component Example
```typescript
@Component({
  selector: 'app-order-list',
  templateUrl: './order-list.component.html',
  styleUrls: ['./order-list.component.scss']
})
export class OrderListComponent implements OnInit {
  orders$ = this.orderService.getOrders();
  loading$ = this.orderService.loading$;
  
  constructor(private orderService: OrderService) {}
  
  onUpdateStatus(orderId: string, status: string) {
    this.orderService.updateOrderStatus(orderId, status);
  }
}
```

#### Dumb Component Example
```typescript
@Component({
  selector: 'app-order-card',
  templateUrl: './order-card.component.html',
  styleUrls: ['./order-card.component.scss']
})
export class OrderCardComponent {
  @Input() order!: Order;
  @Output() statusUpdate = new EventEmitter<{id: string, status: string}>();
  
  onStatusChange(status: string) {
    this.statusUpdate.emit({id: this.order.id, status});
  }
}
```

### 2. Service Architecture

#### HTTP Service Pattern
```typescript
@Injectable({
  providedIn: 'root'
})
export class OrderService {
  private apiUrl = `${environment.apiUrl}/orders`;
  private loadingSubject = new BehaviorSubject<boolean>(false);
  
  loading$ = this.loadingSubject.asObservable();
  
  constructor(private http: HttpClient) {}
  
  getOrders(): Observable<Order[]> {
    this.loadingSubject.next(true);
    return this.http.get<Order[]>(this.apiUrl).pipe(
      finalize(() => this.loadingSubject.next(false)),
      catchError(this.handleError)
    );
  }
  
  private handleError(error: HttpErrorResponse): Observable<never> {
    console.error('Order service error:', error);
    return throwError(() => error);
  }
}
```

## 🔐 Security Architecture

### 1. Authentication Flow
```typescript
// Auth Guard
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private authService: AuthService,
    private router: Router
  ) {}
  
  canActivate(): Observable<boolean> {
    return this.authService.isAuthenticated$.pipe(
      tap(isAuth => {
        if (!isAuth) {
          this.router.navigate(['/auth/login']);
        }
      })
    );
  }
}

// JWT Interceptor
@Injectable()
export class JwtInterceptor implements HttpInterceptor {
  constructor(private authService: AuthService) {}
  
  intercept(req: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    const token = this.authService.getToken();
    
    if (token) {
      req = req.clone({
        setHeaders: {
          Authorization: `Bearer ${token}`
        }
      });
    }
    
    return next.handle(req);
  }
}
```

### 2. Role-Based Access Control
```typescript
@Injectable()
export class RoleGuard implements CanActivate {
  constructor(private authService: AuthService) {}
  
  canActivate(route: ActivatedRouteSnapshot): boolean {
    const requiredRoles = route.data['roles'] as string[];
    const userRole = this.authService.getUserRole();
    
    return requiredRoles.includes(userRole);
  }
}

// Route configuration
{
  path: 'admin',
  component: AdminComponent,
  canActivate: [AuthGuard, RoleGuard],
  data: { roles: ['admin'] }
}
```

## 📊 State Management

### 1. Service-Based State Management
```typescript
@Injectable({
  providedIn: 'root'
})
export class CartService {
  private cartSubject = new BehaviorSubject<CartItem[]>([]);
  private totalSubject = new BehaviorSubject<number>(0);
  
  cart$ = this.cartSubject.asObservable();
  total$ = this.totalSubject.asObservable();
  itemCount$ = this.cart$.pipe(
    map(items => items.reduce((count, item) => count + item.quantity, 0))
  );
  
  addItem(product: Product, quantity: number = 1) {
    const currentCart = this.cartSubject.value;
    const existingItem = currentCart.find(item => item.productId === product.id);
    
    if (existingItem) {
      existingItem.quantity += quantity;
    } else {
      currentCart.push({
        productId: product.id,
        name: product.name,
        price: product.price,
        quantity
      });
    }
    
    this.cartSubject.next([...currentCart]);
    this.calculateTotal();
  }
  
  private calculateTotal() {
    const total = this.cartSubject.value
      .reduce((sum, item) => sum + (item.price * item.quantity), 0);
    this.totalSubject.next(total);
  }
}
```

### 2. NgRx Pattern (for complex state)
```typescript
// State
export interface AppState {
  orders: OrderState;
  customers: CustomerState;
  inventory: InventoryState;
}

// Actions
export const loadOrders = createAction('[Order] Load Orders');
export const loadOrdersSuccess = createAction(
  '[Order] Load Orders Success',
  props<{ orders: Order[] }>()
);

// Reducer
const orderReducer = createReducer(
  initialState,
  on(loadOrders, state => ({ ...state, loading: true })),
  on(loadOrdersSuccess, (state, { orders }) => ({
    ...state,
    orders,
    loading: false
  }))
);

// Effects
@Injectable()
export class OrderEffects {
  loadOrders$ = createEffect(() =>
    this.actions$.pipe(
      ofType(loadOrders),
      switchMap(() =>
        this.orderService.getOrders().pipe(
          map(orders => loadOrdersSuccess({ orders })),
          catchError(error => of(loadOrdersFailure({ error })))
        )
      )
    )
  );
  
  constructor(
    private actions$: Actions,
    private orderService: OrderService
  ) {}
}
```

## 🎨 UI/UX Architecture

### 1. Material Design Implementation
```typescript
// Material modules
const MATERIAL_MODULES = [
  MatToolbarModule,
  MatSidenavModule,
  MatButtonModule,
  MatCardModule,
  MatTableModule,
  MatPaginatorModule,
  MatSortModule,
  MatDialogModule,
  MatSnackBarModule,
  MatProgressSpinnerModule
];

@NgModule({
  imports: MATERIAL_MODULES,
  exports: MATERIAL_MODULES
})
export class MaterialModule {}
```

### 2. Responsive Design
```scss
// Breakpoint mixins
@mixin mobile {
  @media (max-width: 767px) {
    @content;
  }
}

@mixin tablet {
  @media (min-width: 768px) and (max-width: 1023px) {
    @content;
  }
}

@mixin desktop {
  @media (min-width: 1024px) {
    @content;
  }
}

// Component styles
.order-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1rem;
  
  @include mobile {
    grid-template-columns: 1fr;
  }
  
  @include tablet {
    grid-template-columns: repeat(2, 1fr);
  }
}
```

### 3. Theme System
```scss
// Custom theme
@use '@angular/material' as mat;

$primary-palette: mat.define-palette(mat.$brown-palette, 700);
$accent-palette: mat.define-palette(mat.$orange-palette, 500);
$warn-palette: mat.define-palette(mat.$red-palette);

$theme: mat.define-light-theme((
  color: (
    primary: $primary-palette,
    accent: $accent-palette,
    warn: $warn-palette,
  )
));

@include mat.all-component-themes($theme);
```

## 🔄 Data Flow Architecture

### 1. HTTP Communication
```typescript
// HTTP Service with error handling
@Injectable()
export class ApiService {
  constructor(
    private http: HttpClient,
    private notificationService: NotificationService
  ) {}
  
  get<T>(url: string): Observable<T> {
    return this.http.get<T>(url).pipe(
      retry(2),
      catchError(this.handleError.bind(this))
    );
  }
  
  post<T>(url: string, data: any): Observable<T> {
    return this.http.post<T>(url, data).pipe(
      catchError(this.handleError.bind(this))
    );
  }
  
  private handleError(error: HttpErrorResponse): Observable<never> {
    let errorMessage = 'An error occurred';
    
    if (error.error instanceof ErrorEvent) {
      errorMessage = error.error.message;
    } else {
      errorMessage = `Error Code: ${error.status}\nMessage: ${error.message}`;
    }
    
    this.notificationService.showError(errorMessage);
    return throwError(() => error);
  }
}
```

### 2. Real-time Communication
```typescript
// WebSocket Service
@Injectable({
  providedIn: 'root'
})
export class WebSocketService {
  private socket: Socket;
  
  constructor() {
    this.socket = io(environment.wsUrl);
  }
  
  listen<T>(eventName: string): Observable<T> {
    return new Observable(observer => {
      this.socket.on(eventName, (data: T) => observer.next(data));
    });
  }
  
  emit(eventName: string, data: any): void {
    this.socket.emit(eventName, data);
  }
  
  disconnect(): void {
    this.socket.disconnect();
  }
}

// Usage in component
export class OrderTrackingComponent implements OnInit {
  orderUpdates$ = this.wsService.listen<OrderUpdate>('order:status');
  
  constructor(private wsService: WebSocketService) {}
  
  ngOnInit() {
    this.orderUpdates$.subscribe(update => {
      // Handle real-time order updates
    });
  }
}
```

## 🧪 Testing Architecture

### 1. Unit Testing
```typescript
describe('OrderService', () => {
  let service: OrderService;
  let httpMock: HttpTestingController;
  
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [OrderService]
    });
    
    service = TestBed.inject(OrderService);
    httpMock = TestBed.inject(HttpTestingController);
  });
  
  it('should fetch orders', () => {
    const mockOrders = [{ id: '1', status: 'pending' }];
    
    service.getOrders().subscribe(orders => {
      expect(orders).toEqual(mockOrders);
    });
    
    const req = httpMock.expectOne('/api/orders');
    expect(req.request.method).toBe('GET');
    req.flush(mockOrders);
  });
  
  afterEach(() => {
    httpMock.verify();
  });
});
```

### 2. Component Testing
```typescript
describe('OrderListComponent', () => {
  let component: OrderListComponent;
  let fixture: ComponentFixture<OrderListComponent>;
  let orderService: jasmine.SpyObj<OrderService>;
  
  beforeEach(() => {
    const spy = jasmine.createSpyObj('OrderService', ['getOrders']);
    
    TestBed.configureTestingModule({
      declarations: [OrderListComponent],
      providers: [{ provide: OrderService, useValue: spy }]
    });
    
    fixture = TestBed.createComponent(OrderListComponent);
    component = fixture.componentInstance;
    orderService = TestBed.inject(OrderService) as jasmine.SpyObj<OrderService>;
  });
  
  it('should load orders on init', () => {
    const mockOrders = [{ id: '1', status: 'pending' }];
    orderService.getOrders.and.returnValue(of(mockOrders));
    
    component.ngOnInit();
    
    expect(orderService.getOrders).toHaveBeenCalled();
  });
});
```

## 📱 Progressive Web App (PWA)

### 1. Service Worker Configuration
```typescript
// app.module.ts
@NgModule({
  imports: [
    ServiceWorkerModule.register('ngsw-worker.js', {
      enabled: environment.production,
      registrationStrategy: 'registerWhenStable:30000'
    })
  ]
})
export class AppModule {}

// PWA Service
@Injectable({
  providedIn: 'root'
})
export class PwaService {
  private promptEvent: any;
  
  constructor(private swUpdate: SwUpdate) {
    if (swUpdate.isEnabled) {
      swUpdate.available.subscribe(() => {
        if (confirm('New version available. Load?')) {
          window.location.reload();
        }
      });
    }
  }
  
  @HostListener('window:beforeinstallprompt', ['$event'])
  onBeforeInstallPrompt(event: Event) {
    event.preventDefault();
    this.promptEvent = event;
  }
  
  installPwa(): void {
    if (this.promptEvent) {
      this.promptEvent.prompt();
    }
  }
}
```

## 🚀 Performance Optimization

### 1. Lazy Loading
```typescript
// App routing with lazy loading
const routes: Routes = [
  {
    path: 'dashboard',
    loadChildren: () => import('./features/dashboard/dashboard.module')
      .then(m => m.DashboardModule)
  },
  {
    path: 'orders',
    loadChildren: () => import('./features/orders/orders.module')
      .then(m => m.OrdersModule)
  }
];
```

### 2. OnPush Change Detection
```typescript
@Component({
  selector: 'app-order-card',
  templateUrl: './order-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OrderCardComponent {
  @Input() order!: Order;
  
  constructor(private cdr: ChangeDetectorRef) {}
  
  updateOrder() {
    // Manual change detection trigger
    this.cdr.markForCheck();
  }
}
```

### 3. Virtual Scrolling
```html
<!-- Large lists optimization -->
<cdk-virtual-scroll-viewport itemSize="50" class="viewport">
  <div *cdkVirtualFor="let order of orders">
    <app-order-card [order]="order"></app-order-card>
  </div>
</cdk-virtual-scroll-viewport>
```

## 🔧 Build & Deployment

### 1. Build Configuration
```json
// angular.json
{
  "projects": {
    "coffee-shop-frontend": {
      "architect": {
        "build": {
          "builder": "@angular-devkit/build-angular:browser",
          "options": {
            "outputPath": "dist/coffee-shop-frontend",
            "index": "src/index.html",
            "main": "src/main.ts",
            "polyfills": "src/polyfills.ts",
            "tsConfig": "tsconfig.app.json",
            "assets": ["src/favicon.ico", "src/assets", "src/manifest.json"],
            "styles": ["src/styles.scss"],
            "scripts": [],
            "budgets": [
              {
                "type": "initial",
                "maximumWarning": "2mb",
                "maximumError": "5mb"
              }
            ]
          }
        }
      }
    }
  }
}
```

### 2. Environment Configuration
```typescript
// environment.prod.ts
export const environment = {
  production: true,
  apiUrl: 'https://api.coffee-shop.com',
  wsUrl: 'wss://api.coffee-shop.com',
  enableAnalytics: true,
  logLevel: 'error'
};
```

---

**Last Updated**: 01-09-2025  
**Version**: 1.0.0  
**Maintainer**: Frontend Development Kittipong
