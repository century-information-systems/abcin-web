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
    // M7 — the same dues page serves the club and player portals.
    path: 'dues',
    canActivate: [clubRouteGuard],
    loadComponent: () => import('../shared/pay-dues/pay-dues.component').then((m) => m.PayDuesComponent),
    data: {title: 'Pay Club Dues', payer: 'club'},
  },
];
