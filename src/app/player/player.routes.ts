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
];
