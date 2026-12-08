import {Routes} from '@angular/router';
import {playerRouteGuard} from '../auth/guards/role.guard';

export const PLAYER_ROUTES: Routes = [
  {
    path: '',
    canActivate: [playerRouteGuard],
    loadComponent: () => import('./player-dashboard.component').then((m) => m.PlayerDashboardComponent),
    data: {title: 'Player Dashboard'},
  },
];
