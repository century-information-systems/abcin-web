import {Routes} from '@angular/router';
import {superAdminRouteGuard} from '../auth/guards/role.guard';

// M3 added Clubs Management; M4/M5 added Players Management and Approvals;
// M6 adds Coordinators & Zonal Reps; M7 adds Payments & Transactions
// (shared with Financial Secretary, same way Clubs/Players/Approvals are
// shared with Secretary). M11 adds Reports, Audit Logs and Settings;
// M12 adds the notifications bell in AdminShell's topbar.
export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    canActivate: [superAdminRouteGuard],
    loadComponent: () => import('./shell/admin-shell').then((m) => m.AdminShell),
    children: [
      {path: '', pathMatch: 'full', redirectTo: 'dashboard'},
      {
        path: 'dashboard',
        loadComponent: () => import('./dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent),
        data: {title: 'Dashboard'},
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
        path: 'tournaments',
        loadComponent: () => import('./tournaments/admin-tournaments.component').then(m => m.AdminTournamentsComponent),
        data: {title: 'Tournaments'},
      },
      {
        path: 'tournaments/:id/draw/:eventId',
        loadComponent: () => import('../shared/tournament-draw.component').then(m => m.TournamentDrawComponent),
        data: {title: 'Tournament Draw', editable: true},
      },
      {
        path: 'tournament-results',
        loadComponent: () => import('./tournaments/tournament-results.component').then(m => m.TournamentResultsComponent),
        data: {title: 'Results'},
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
      {
        path: 'advertisements',
        loadComponent: () =>
          import('../shared/advertisements-management/advertisements-management.component').then(
            (m) => m.AdvertisementsManagementComponent,
          ),
        data: {title: 'Advertisements'},
      },
      {
        path: 'users',
        loadComponent: () =>
          import('../shared/user-management/user-management.component').then(
            (m) => m.UserManagementComponent,
          ),
        data: {title: 'Users & Access'},
      },
    ],
  },
];
