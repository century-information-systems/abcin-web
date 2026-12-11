import {Routes} from '@angular/router';
import {coordinatorRouteGuard} from '../auth/guards/role.guard';

// Post-M11 — a State Coordinator/Zonal Rep's own portal. Same shape as
// SECRETARY_ROUTES (Clubs/Players/Approvals, no payments/settings) plus a
// Zonal Report — the shared management components need no Coordinator-
// specific frontend filtering since every one of these endpoints is
// already scoped to the Coordinator's own zone server-side (ClubService::
// list(), PlayerService::list(), ApprovalService's two queues).
export const COORDINATOR_ROUTES: Routes = [
  {
    path: '',
    canActivate: [coordinatorRouteGuard],
    loadComponent: () => import('./shell/coordinator-shell').then((m) => m.CoordinatorShell),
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
        path: 'report',
        loadComponent: () =>
          import('./report/coordinator-report.component').then((m) => m.CoordinatorReportComponent),
        data: {title: 'Zonal Report'},
      },
    ],
  },
];
