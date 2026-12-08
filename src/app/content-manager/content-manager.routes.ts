import {Routes} from '@angular/router';
import {contentManagerRouteGuard} from '../auth/guards/role.guard';

// M9/M10 replace the M8-era placeholder with the real portal shell: a sidebar
// of News, Rankings, Results and Tournaments over a router outlet. News is
// still M8's placeholder page until that module lands.
export const CONTENT_MANAGER_ROUTES: Routes = [
  {
    path: '',
    canActivate: [contentManagerRouteGuard],
    loadComponent: () =>
      import('./content-manager-shell.component').then((m) => m.ContentManagerShellComponent),
    children: [
      {path: '', pathMatch: 'full', redirectTo: 'rankings'},
      {
        path: 'news',
        loadComponent: () =>
          import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
        data: {title: 'Content Manager — News'},
      },
      {
        path: 'rankings',
        loadComponent: () => import('./rankings/rankings.component').then((m) => m.RankingsComponent),
        data: {title: 'Content Manager — Rankings'},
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
      // M10b — the same chart the public sees, opened in edit mode.
      {
        path: 'tournaments/:id/chart',
        loadComponent: () =>
          import('../shared/bracket-chart/bracket-chart.component').then((m) => m.BracketChartComponent),
        data: {title: 'Content Manager — Bracket', editable: true},
      },
    ],
  },
];
