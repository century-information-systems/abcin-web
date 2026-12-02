import {Routes} from '@angular/router';
import {contentManagerRouteGuard} from '../auth/guards/role.guard';

// M8/M9/M10 replace this with News, Rankings, Results, Tournaments & Brackets.
export const CONTENT_MANAGER_ROUTES: Routes = [
  {
    path: '',
    canActivate: [contentManagerRouteGuard],
    loadComponent: () => import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
    data: {title: 'Content Manager'},
  },
];
