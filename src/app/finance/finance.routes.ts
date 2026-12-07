import {Routes} from '@angular/router';
import {financialSecretaryRouteGuard} from '../auth/guards/role.guard';

// M7 — Payments & Transactions scoped to the Financial Secretary role, full
// parity with Super Admin's own page (same shared component, same way
// Clubs/Players/Approvals Management is shared with Secretary).
export const FINANCE_ROUTES: Routes = [
  {
    path: '',
    canActivate: [financialSecretaryRouteGuard],
    loadComponent: () => import('./shell/finance-shell').then((m) => m.FinanceShell),
    children: [
      {path: '', pathMatch: 'full', redirectTo: 'payments'},
      {
        path: 'payments',
        loadComponent: () =>
          import('../shared/payments-management/payments-management.component').then(
            (m) => m.PaymentsManagementComponent,
          ),
        data: {title: 'Payments & Transactions'},
      },
    ],
  },
];
