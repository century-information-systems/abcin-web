import {Routes} from '@angular/router';
import {financialSecretaryRouteGuard} from '../auth/guards/role.guard';

// M7 — Payments & Transactions scoped to the Financial Secretary role.
export const FINANCE_ROUTES: Routes = [
  {
    path: '',
    canActivate: [financialSecretaryRouteGuard],
    loadComponent: () => import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
    data: {title: 'Financial Secretary'},
  },
];
