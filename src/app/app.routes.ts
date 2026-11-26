import type { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'home',
    loadComponent: () =>
      import('./home/home.page').then(m => m.HomePage)
  },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./dashboard/dashboard.component').then(
        m => m.DashboardComponent
      )
  },
  {
    path: 'tenant-dashboard',
    loadComponent: () =>
      import('./tenant-dashboard/tenant-dashboard.component').then(
        m => m.TenantDashboardComponent
      )
  },

{
  path: 'reports/:reportCode',
  loadComponent: () =>
    import('./reports/reports.page').then(m => m.ReportsPage)
},


  {
    path: '',
    redirectTo: 'home',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'home'
  }
];