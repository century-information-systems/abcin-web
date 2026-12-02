import {Routes} from '@angular/router';
import {secretaryRouteGuard} from '../auth/guards/role.guard';

// M5/M11 — moderation queues and reports scoped to the Secretary role.
export const SECRETARY_ROUTES: Routes = [
  {
    path: '',
    canActivate: [secretaryRouteGuard],
    loadComponent: () => import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
    data: {title: 'Secretary'},
  },
];
