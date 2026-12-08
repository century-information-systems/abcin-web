import {Routes} from '@angular/router';
import {financialSecretaryRouteGuard} from '../auth/guards/role.guard';

// M7 — Payments & Transactions. The ledger component is shared with
// /admin/payments so the Financial Secretary and the Super Admin see the same
// records and the same confirm action.
export const FINANCE_ROUTES: Routes = [
  {
    path: '',
    canActivate: [financialSecretaryRouteGuard],
    loadComponent: () =>
      import('../shared/payments-ledger/payments-ledger.component').then(
        (m) => m.PaymentsLedgerComponent,
      ),
    data: {title: 'Payments & Transactions'},
  },
];
