import {Routes} from '@angular/router';
import {superAdminRouteGuard} from '../auth/guards/role.guard';

// M3 adds Clubs Management; M6 adds Coordinators & Zonal Reps; M7 adds the
// Payments & Transactions ledger (shared with /finance). M11 still to come:
// Player Management, Dual-Club Approval, Audit Logs, Settings.
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'clubs',
  },
  {
    path: 'clubs',
    canActivate: [superAdminRouteGuard],
    loadComponent: () =>
      import('../shared/clubs-management/clubs-management.component').then(
        (m) => m.ClubsManagementComponent,
      ),
    data: {title: 'Clubs Management'},
  },
  {
    path: 'coordinators',
    canActivate: [superAdminRouteGuard],
    loadComponent: () =>
      import('./coordinators/coordinators.component').then((m) => m.CoordinatorsComponent),
    data: {title: 'Coordinators & Zonal Reps'},
  },
  {
    path: 'payments',
    canActivate: [superAdminRouteGuard],
    loadComponent: () =>
      import('../shared/payments-ledger/payments-ledger.component').then(
        (m) => m.PaymentsLedgerComponent,
      ),
    data: {title: 'Payments & Transactions'},
  },
];
