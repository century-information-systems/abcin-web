import {Routes} from '@angular/router';
import {contentManagerRouteGuard} from '../auth/guards/role.guard';

// M8 News is real (NewsManager). M10 adds Results and Tournaments &
// Brackets as further children of the shell below — fixture-backed until
// M10's own backend lands, same as the public tournament pages. Rankings
// is deliberately not here: M9 rankings are computed live from match
// results Technical records (see /technical/rankings), not hand-curated
// by the Content Manager.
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
        path: 'results',
        loadComponent: () => import('./results/results.component').then((m) => m.ResultsComponent),
        data: {title: 'Content Manager — Results'},
      },
      {
        path: 'tournaments',
        loadComponent: () =>
          import('./tournaments/tournaments.component').then((m) => m.TournamentsComponent),
        data: {title: 'Content Manager — Tournaments'},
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
