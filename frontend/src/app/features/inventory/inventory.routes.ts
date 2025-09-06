export const inventoryRoutes = [
  {
    path: '',
    loadComponent: () => import('./inventory-dashboard/inventory-dashboard.component').then(c => c.InventoryDashboardComponent),
    title: 'จัดการสต็อกสินค้า'
  }
];
