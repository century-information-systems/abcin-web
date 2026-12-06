import {Routes} from '@angular/router';
import {superAdminRouteGuard} from '../auth/guards/role.guard';

// M3 added Clubs Management; M4/M5 add Players Management and Approvals;
// M6/M7/M11 add Coordinators & Zonal Reps, Payments & Transactions, Audit
// Logs, Settings (already listed in AdminShell's nav as "Coming soon").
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
    ],
  },
];
