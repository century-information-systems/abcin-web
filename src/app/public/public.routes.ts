import {Routes} from '@angular/router';
export const PUBLIC_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('./public-layout.component').then((m) => m.PublicLayoutComponent),
    children: [
      {
        path: '',
        loadComponent: () => import('./landing/landing-page.component').then((m) => m.LandingPageComponent),
        data: {title: 'ABCIN — Home'},
      },
      {
        path: 'news',
        loadComponent: () => import('./news/all-news.component').then((m) => m.AllNewsComponent),
        data: {title: 'ABCIN — News'},
      },
      {
        path: 'news/:slug',
        loadComponent: () => import('./news/news-details.component').then((m) => m.NewsDetailsComponent),
      },
      {
        path: 'tournaments/:slug',
        loadComponent: () => import('./tournaments/tournament-details.component').then((m) => m.TournamentDetailsComponent),
      },
    ],
  },
];
