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
        path: 'gallery',
        loadComponent: () => import('./gallery/gallery-page.component').then((m) => m.GalleryPageComponent),
        data: {title: 'ABCIN — Gallery'},
      },
      // M2 stubs — the header links to these; each is replaced by its real
      // page as it lands.
      {
        path: 'players',
        loadComponent: () =>
          import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
        data: {title: 'Players'},
      },
      {
        path: 'ranking',
        loadComponent: () =>
          import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
        data: {title: 'Ranking'},
      },
      {
        path: 'calendar',
        loadComponent: () =>
          import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
        data: {title: 'Calendar'},
      },
      {
        path: 'match-centre',
        loadComponent: () =>
          import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
        data: {title: 'Match Centre'},
      },
      {
        path: 'highlights',
        loadComponent: () =>
          import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
        data: {title: 'Video Highlights'},
      },
      // List route for the tournaments/:slug stem below.
      {
        path: 'tournaments',
        loadComponent: () =>
          import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
        data: {title: 'Tournaments'},
      },
      // Legal pages linked from the footer.
      {
        path: 'policies',
        loadComponent: () =>
          import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
        data: {title: 'Policies'},
      },
      {
        path: 'policies/:slug',
        loadComponent: () =>
          import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
        data: {title: 'Policies'},
      },
      {
        path: 'tournaments/:slug',
        loadComponent: () => import('./tournaments/tournament-details.component').then((m) => m.TournamentDetailsComponent),
      },
    ],
  },
];
