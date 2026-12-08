import {Routes} from '@angular/router';
import {playerRouteGuard} from '../auth/guards/role.guard';

// M4 replaces this with the real Player Dashboard, registration wizard, etc.
export const PLAYER_ROUTES: Routes = [
  {
    path: '',
    canActivate: [playerRouteGuard],
    loadComponent: () => import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
    data: {title: 'Player Portal'},
  },
  {
    // M7 — the same dues page serves the club and player portals.
    path: 'dues',
    canActivate: [playerRouteGuard],
    loadComponent: () => import('../shared/pay-dues/pay-dues.component').then((m) => m.PayDuesComponent),
    data: {title: 'Pay Player Dues', payer: 'player'},
  },
];
