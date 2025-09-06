import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';
import { GuestGuard } from './core/guards/guest.guard';

export const routes: Routes = [
  // Redirect root to landing page
  {
    path: '',
    redirectTo: '/landing',
    pathMatch: 'full'
  },
  
  // Landing page (public)
  {
    path: 'landing',
    loadComponent: () => import('./features/landing/landing.component').then(m => m.LandingComponent),
    canActivate: [GuestGuard]
  },
  
  // Authentication routes (public)
  {
    path: 'auth',
    loadChildren: () => import('./features/auth/auth.routes').then(m => m.authRoutes),
    canActivate: [GuestGuard]
  },
  
  // Dashboard routes (protected)
  {
    path: 'dashboard',
    loadChildren: () => import('./features/dashboard/dashboard.routes').then(m => m.dashboardRoutes),
    canActivate: [AuthGuard]
  },
  
  // Menu management routes (protected)
  {
    path: 'menu',
    loadChildren: () => import('./features/menu/menu.routes').then(m => m.menuRoutes),
    canActivate: [AuthGuard]
  },
  
  // Order management routes (protected)
  {
    path: 'orders',
    loadChildren: () => import('./features/orders/orders.routes').then(m => m.orderRoutes),
    canActivate: [AuthGuard]
  },
  
  // Customer management routes (protected)
  {
    path: 'customers',
    loadChildren: () => import('./features/customers/customers.routes').then(m => m.customerRoutes),
    canActivate: [AuthGuard]
  },
  
  // Inventory management routes (protected)
  {
    path: 'inventory',
    loadChildren: () => import('./features/inventory/inventory.routes').then(m => m.inventoryRoutes),
    canActivate: [AuthGuard]
  },
  
  // Reports routes (protected)
  {
    path: 'reports',
    loadChildren: () => import('./features/reports/reports.routes').then(m => m.reportRoutes),
    canActivate: [AuthGuard]
  },
  
  // Profile routes (protected)
  {
    path: 'profile',
    loadChildren: () => import('./features/profile/profile.routes').then(m => m.profileRoutes),
    canActivate: [AuthGuard]
  },
  
  // Error pages
  {
    path: '404',
    loadComponent: () => import('./shared/components/not-found/not-found.component').then(m => m.NotFoundComponent)
  },
  
  {
    path: 'unauthorized',
    loadComponent: () => import('./shared/components/unauthorized/unauthorized.component').then(m => m.UnauthorizedComponent)
  },
  
  // Wildcard route - must be last
  {
    path: '**',
    redirectTo: '/404'
  }
];
