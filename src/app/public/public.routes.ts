import {Routes} from '@angular/router';

// M2 — Public Site Shell replaces this with the real landing page,
// news/rankings listings, etc. No auth guard: public content.
export const PUBLIC_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () => import('../shared/placeholder-page/placeholder-page').then((m) => m.PlaceholderPage),
    data: {title: 'ABCIN — Home'},
  },
];
