import {Routes} from '@angular/router';
import {clubRouteGuard} from '../auth/guards/role.guard';
import {ClubContext} from './club-context.service';

// Every club screen lives inside ClubShellComponent so the floating sidebar
// (Overview/Members/Club Excos/Approvals/Payments/Reports) is present on all of
// them — before the shell, Payments/Reports/Approvals rendered as bare pages
// reachable only by direct URL.
export const CLUB_ROUTES: Routes = [
  {
    path: '',
    canActivate: [clubRouteGuard],
    // One instance for the shell and its children: the dashboard writes the
    // club it loaded, the shell reads its name.
    providers: [ClubContext],
    loadComponent: () => import('./club-shell.component').then((m) => m.ClubShellComponent),
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./club-dashboard.component').then((m) => m.ClubDashboardComponent),
        data: {title: 'Club Dashboard'},
      },
      {
        // The roster gets its own page: the dashboard only summarises it.
        path: 'members',
        loadComponent: () =>
          import('./members/club-members.component').then((m) => m.ClubMembersComponent),
        data: {title: 'Club Members'},
      },
      {
        // The committee gets its own page too — the dashboard only lists it.
        path: 'officials',
        loadComponent: () =>
          import('./officials/club-officials.component').then((m) => m.ClubOfficialsComponent),
        data: {title: 'Club Officials'},
      },
      {
        // Shared with Super Admin/Secretary's own Approvals screen — the backend
        // scopes the membership queue to this club automatically (role=club).
        path: 'approvals',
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
        loadComponent: () =>
          import('../shared/payments-management/payments-management.component').then(
            (m) => m.PaymentsManagementComponent,
          ),
        data: {title: 'Payments & Transactions'},
      },
      {
        path: 'reports',
        loadComponent: () =>
          import('./reports/club-reports.component').then((m) => m.ClubReportsComponent),
        data: {title: 'Club Reports'},
      },
    ],
  },
];
