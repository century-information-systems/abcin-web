import {Routes} from '@angular/router';
import {secretaryRouteGuard} from '../auth/guards/role.guard';

// M4/M5/M11 — moderation queues and reports scoped to the Secretary role.
// Clubs Management and Players Management are shared with the Super Admin
// area, but read-only for club/player status: the API only grants
// changeStatus (suspend/reinstate) to a Super Admin (ClubPolicy,
// PlayerPolicy) — Secretary can still approve either from here.
export const SECRETARY_ROUTES: Routes = [
  {
    path: '',
    canActivate: [secretaryRouteGuard],
    loadComponent: () => import('./shell/secretary-shell').then((m) => m.SecretaryShell),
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
