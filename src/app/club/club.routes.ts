import {Routes} from '@angular/router';
import {clubRouteGuard} from '../auth/guards/role.guard';

// M3 replaces this with the real Club Dashboard, registration flow, etc.
export const CLUB_ROUTES: Routes = [
  {
    path: '',
    canActivate: [clubRouteGuard],
    loadComponent: () => import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
    data: {title: 'Club Portal'},
  },
];
