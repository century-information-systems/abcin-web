import {Routes} from '@angular/router';
import {contentManagerRouteGuard} from '../auth/guards/role.guard';

// M9/M10 add Rankings, Results, Tournaments & Brackets as further children
// of the shell below (see ContentManagerShell's nav — they're already
// listed there as "Coming soon").
export const CONTENT_MANAGER_ROUTES: Routes = [
  {
    path: '',
    canActivate: [contentManagerRouteGuard],
    loadComponent: () => import('./shell/content-manager-shell').then((m) => m.ContentManagerShell),
    children: [
      {path: '', pathMatch: 'full', redirectTo: 'news'},
      {
        path: 'news',
        loadComponent: () => import('./news/news-manager').then((m) => m.NewsManager),
        data: {title: 'Content Manager — News'},
      },
    ],
  },
];
