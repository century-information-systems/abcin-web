import {Routes} from '@angular/router';
import {playerRouteGuard} from '../auth/guards/role.guard';

// M4 fills in the player portal: the dashboard (profile, quick stats, club
// affiliations, upcoming events) and the six-step registration wizard. M7's
// dues page hangs off the same portal.
export const PLAYER_ROUTES: Routes = [
  {
    path: '',
    canActivate: [playerRouteGuard],
    loadComponent: () =>
      import('./dashboard/player-dashboard').then((m) => m.PlayerDashboard),
    data: {title: 'Player Portal'},
  },
  {
    path: 'register',
    canActivate: [playerRouteGuard],
    loadComponent: () =>
      import('./register/player-register').then((m) => m.PlayerRegister),
    data: {title: 'Player Registration'},
  },
  {
    // M7 — the same dues page serves the club and player portals.
    path: 'dues',
    canActivate: [playerRouteGuard],
    loadComponent: () => import('../shared/pay-dues/pay-dues.component').then((m) => m.PayDuesComponent),
    data: {title: 'Pay Player Dues', payer: 'player'},
  },
];
