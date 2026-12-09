import {Routes} from '@angular/router';
import {superAdminRouteGuard} from '../auth/guards/role.guard';
import {AdminShellComponent} from './admin-shell.component';

// M3 adds Clubs Management; M6 adds Coordinators & Zonal Reps; M7 adds the
// Payments & Transactions ledger (shared with /finance); M11 adds the Reports,
// Audit Logs and Settings screens. Every page mounts inside the shell so the
// Super Admin has one rail to move between them.
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    canActivate: [superAdminRouteGuard],
    component: AdminShellComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'clubs',
      },
      {
        path: 'clubs',
        loadComponent: () =>
          import('../shared/clubs-management/clubs-management.component').then(
            (m) => m.ClubsManagementComponent,
          ),
        data: {title: 'Clubs Management'},
      },
      {
        path: 'coordinators',
        loadComponent: () =>
          import('./coordinators/coordinators.component').then((m) => m.CoordinatorsComponent),
        data: {title: 'Coordinators & Zonal Reps'},
      },
      {
        path: 'players',
        loadComponent: () => import('./players/players').then((m) => m.PlayersComponent),
        data: {title: 'Players Management'},
      },
      {
        path: 'payments',
        loadComponent: () =>
          import('../shared/payments-ledger/payments-ledger.component').then(
            (m) => m.PaymentsLedgerComponent,
          ),
        data: {title: 'Payments & Transactions'},
      },
      {
        path: 'reports',
        loadComponent: () => import('./reports/reports.component').then((m) => m.ReportsComponent),
        data: {title: 'Reports & Analytics'},
      },
      {
        path: 'audit-logs',
        loadComponent: () =>
          import('./audit-logs/audit-logs.component').then((m) => m.AuditLogsComponent),
        data: {title: 'Audit Logs'},
      },
      {
        path: 'settings',
        loadComponent: () =>
          import('./settings/settings.component').then((m) => m.SettingsComponent),
        data: {title: 'Platform Settings'},
      },
    ],
  },
];
