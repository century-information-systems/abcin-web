import {Routes} from '@angular/router';
import {contentManagerRouteGuard} from '../auth/guards/role.guard';

// M9/M10 add Rankings, Results, Tournaments & Brackets alongside News below.
export const CONTENT_MANAGER_ROUTES: Routes = [
  {
    path: '',
    canActivate: [contentManagerRouteGuard],
    loadComponent: () => import('./news/news-manager').then((m) => m.NewsManager),
    data: {title: 'Content Manager — News'},
  },
];
