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
        path: 'about',
        loadComponent: () => import('./about/about-page.component').then((m) => m.AboutPageComponent),
        data: {title: 'ABCIN — About Us'},
      },
      {
        path: 'news',
        loadComponent: () => import('./news/all-news.component').then((m) => m.AllNewsComponent),
        data: {title: 'ABCIN — News'},
      },
      {
        path: 'news/:slug',
        loadComponent: () => import('./news/news-details.component').then((m) => m.NewsDetailsComponent),
        data: {title: 'ABCIN — News story'},
      },
      {
        path: 'gallery',
        loadComponent: () => import('./gallery/gallery-page.component').then((m) => m.GalleryPageComponent),
        data: {title: 'ABCIN — Gallery'},
      },
      // CR-11 — the public clubs directory.
      {
        path: 'clubs',
        loadComponent: () => import('./clubs/clubs-page.component').then((m) => m.ClubsPageComponent),
        data: {title: 'ABCIN — Clubs'},
      },
      {
        path: 'clubs/:clubId',
        loadComponent: () => import('./clubs/club-details.component').then((m) => m.ClubDetailsComponent),
      },
      // CR-13 — ABCIN leadership page (Exco, Past Chairmen, Board of Trustees).
      {
        path: 'leadership',
        loadComponent: () =>
          import('./leadership/leadership-page.component').then((m) => m.LeadershipPageComponent),
        data: {title: 'ABCIN — Leadership'},
      },
      // M2 stubs — the header links to these; each is replaced by its real
      // page as it lands.
      // Verified players directory and the public profile behind each card.
      {
        path: 'players',
        loadComponent: () => import('./players/players-page.component').then((m) => m.PlayersPageComponent),
        data: {title: 'ABCIN — Players'},
      },
      {
        path: 'players/:code',
        loadComponent: () => import('./players/player-profile.component').then((m) => m.PlayerProfileComponent),
        data: {title: 'ABCIN — Player profile'},
      },
      {
        path: 'ranking',
        loadComponent: () => import('./ranking/ranking-page.component').then((m) => m.RankingPageComponent),
        data: {title: 'ABCIN — World Rankings'},
      },
      {
        path: 'calendar',
        loadComponent: () =>
          import('./calendar/tournament-calendar.component').then((m) => m.TournamentCalendarComponent),
        data: {title: 'ABCIN — Calendar'},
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
      // M10a — the real "All Events" list; /tournaments/:slug is below.
      {
        path: 'tournaments',
        loadComponent: () =>
          import('./tournaments/tournaments-v2-list.component').then((m) => m.TournamentsV2ListComponent),
        data: {title: 'ABCIN — Tournaments'},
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
        loadComponent: () => import('./tournaments/tournament-v2-page.component').then((m) => m.TournamentV2PageComponent),
      },
      // M10b — read-only draw. Same component as the Content Manager's editor,
      // without the `editable` flag.
      {
        path: 'tournaments/:slug/draw/:eventId',
        loadComponent: () => import('../shared/tournament-draw.component').then(m => m.TournamentDrawComponent),
        data: {editable: false, title: 'ABCIN — Draw'},
      },
    ],
  },
];
