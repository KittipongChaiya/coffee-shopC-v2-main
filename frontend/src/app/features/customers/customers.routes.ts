import { Routes } from '@angular/router';

export const customerRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./customers.component').then(m => m.CustomersComponent)
  }
];
