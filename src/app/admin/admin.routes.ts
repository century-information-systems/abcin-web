import {Routes} from '@angular/router';
import {superAdminRouteGuard} from '../auth/guards/role.guard';

// M3 added Clubs Management; M4/M5 added Players Management and Approvals;
// M6 adds Coordinators & Zonal Reps; M7 adds Payments & Transactions
// (shared with Financial Secretary, same way Clubs/Players/Approvals are
// shared with Secretary). M11 still to add: Audit Logs, Settings (listed
// in AdminShell's nav as "Coming soon").
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    canActivate: [superAdminRouteGuard],
    loadComponent: () => import('./shell/admin-shell').then((m) => m.AdminShell),
    children: [
      {path: '', pathMatch: 'full', redirectTo: 'clubs'},
      {
        path: 'clubs',
        loadComponent: () =>
          import('../shared/clubs-management/clubs-management.component').then(
            (m) => m.ClubsManagementComponent,
          ),
        data: {title: 'Clubs Management'},
      },
      {
        path: 'players',
        loadComponent: () =>
          import('../shared/players-management/players-management.component').then(
            (m) => m.PlayersManagementComponent,
          ),
        data: {title: 'Players Management'},
      },
      {
        path: 'approvals',
        loadComponent: () =>
          import('../shared/approvals-management/approvals-management.component').then(
            (m) => m.ApprovalsManagementComponent,
          ),
        data: {title: 'Approvals'},
      },
      {
        path: 'payments',
        loadComponent: () =>
          import('../shared/payments-management/payments-management.component').then(
            (m) => m.PaymentsManagementComponent,
          ),
        data: {title: 'Payments & Transactions'},
      },
      {
        path: 'transfer-windows',
        loadComponent: () =>
          import('../shared/transfer-windows-management/transfer-windows-management.component').then(
            (m) => m.TransferWindowsManagementComponent,
          ),
        data: {title: 'Transfer Windows'},
      },
      {
        path: 'coordinators',
        loadComponent: () =>
          import('./coordinators/coordinators.component').then((m) => m.CoordinatorsComponent),
        data: {title: 'Coordinators & Zonal Reps'},
      },
    ],
  },
];
