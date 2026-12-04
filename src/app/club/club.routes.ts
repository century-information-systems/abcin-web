import {Routes} from '@angular/router';
import {clubRouteGuard} from '../auth/guards/role.guard';

export const CLUB_ROUTES: Routes = [
  {
    path: '',
    canActivate: [clubRouteGuard],
    loadComponent: () => import('./club-dashboard.component').then((m) => m.ClubDashboardComponent),
    data: {title: 'Club Dashboard'},
  },
];
