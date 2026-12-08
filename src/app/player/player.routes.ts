import {Routes} from '@angular/router';
import {playerRouteGuard} from '../auth/guards/role.guard';

export const PLAYER_ROUTES: Routes = [
  {
    path: '',
    canActivate: [playerRouteGuard],
    loadComponent: () => import('./player-dashboard.component').then((m) => m.PlayerDashboardComponent),
    data: {title: 'Player Dashboard'},
  },
  {
    // M7 — the same dues page serves the club and player portals.
    path: 'dues',
    canActivate: [playerRouteGuard],
    loadComponent: () => import('../shared/pay-dues/pay-dues.component').then((m) => m.PayDuesComponent),
    data: {title: 'Pay Player Dues', payer: 'player'},
  },
];
