import {Routes} from '@angular/router';
import {contentManagerRouteGuard} from '../auth/guards/role.guard';

// Content Manager owns news and leadership. Ranking points can be entered
// manually here; tournament operations live in the Super Admin portal.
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
      {
        path: 'rankings',
        loadComponent: () => import('../technical/rankings/match-results-management.component').then(m => m.MatchResultsManagementComponent),
        data: {title: 'Rankings'},
      },
      {
        path: 'leaders',
        loadComponent: () => import('./leaders/leaders-manager').then((m) => m.LeadersManager),
        data: {title: 'Content Manager — Leadership'},
      },
      {
        path: 'gallery',
        loadComponent: () => import('./gallery/gallery-manager').then((m) => m.GalleryManager),
        data: {title: 'Content Manager — Gallery'},
      },
      {
        path: 'advertisements',
        loadComponent: () =>
          import('../shared/advertisements-management/advertisements-management.component').then(
            (m) => m.AdvertisementsManagementComponent,
          ),
        data: {title: 'Content Manager — Advertisements'},
      },
      // The same chart the public sees, opened in edit mode.
      {
        path: 'tournaments/:id/chart',
        loadComponent: () =>
          import('../shared/bracket-chart/bracket-chart.component').then((m) => m.BracketChartComponent),
        data: {title: 'Content Manager — Bracket', editable: true},
      },
    ],
  },
];
