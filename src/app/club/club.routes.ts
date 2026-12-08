import {Routes} from '@angular/router';
import {clubRouteGuard} from '../auth/guards/role.guard';

export const CLUB_ROUTES: Routes = [
  {
    path: '',
    canActivate: [clubRouteGuard],
    loadComponent: () => import('./club-dashboard.component').then((m) => m.ClubDashboardComponent),
    data: {title: 'Club Dashboard'},
  },
  {
    // Shared with Super Admin/Secretary's own Approvals screen — the backend
    // scopes the membership queue to this club automatically (role=club).
    path: 'approvals',
    canActivate: [clubRouteGuard],
    loadComponent: () =>
      import('../shared/approvals-management/approvals-management.component').then(
        (m) => m.ApprovalsManagementComponent,
      ),
    data: {title: 'Pending Approvals'},
  },
];
