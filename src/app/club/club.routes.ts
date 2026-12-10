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
    // The roster gets its own page: the dashboard only summarises it.
    path: 'members',
    canActivate: [clubRouteGuard],
    loadComponent: () => import('./members/club-members.component').then((m) => m.ClubMembersComponent),
    data: {title: 'Club Members'},
  },
  {
    // The committee gets its own page too — the dashboard only lists it.
    path: 'officials',
    canActivate: [clubRouteGuard],
    loadComponent: () =>
      import('./officials/club-officials.component').then((m) => m.ClubOfficialsComponent),
    data: {title: 'Club Officials'},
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
  {
    // Shared with Super Admin/Financial Secretary's own Payments screen —
    // the backend forces club_id to this club for a Club-role caller
    // regardless of what's asked for, so no club filter can leak another
    // club's ledger.
    path: 'payments',
    canActivate: [clubRouteGuard],
    loadComponent: () =>
      import('../shared/payments-management/payments-management.component').then(
        (m) => m.PaymentsManagementComponent,
      ),
    data: {title: 'Payments & Transactions'},
  },
  {
    path: 'reports',
    canActivate: [clubRouteGuard],
    loadComponent: () => import('./reports/club-reports.component').then((m) => m.ClubReportsComponent),
    data: {title: 'Club Reports'},
  },
];
