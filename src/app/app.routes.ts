import {Routes} from '@angular/router';
import {authGuard} from './auth/guards/auth.guard';
import {
  clubRouteGuard,
  contentManagerRouteGuard,
  financialSecretaryRouteGuard,
  playerRouteGuard,
  secretaryRouteGuard,
  superAdminRouteGuard,
} from './auth/guards/role.guard';

// Role-segmented top level, each lazy-loaded — mirrors §2 "Roles &
// Permissions" in the Requirements doc. `authGuard` gates "logged in at
// all"; the role guard (repeated inside each feature's own *.routes.ts
// per the two-tier convention) gates "logged in as the right role".
export const routes: Routes = [
  {
    path: '',
    loadChildren: () => import('./public/public.routes').then((m) => m.PUBLIC_ROUTES),
  },
  {
    path: 'auth',
    loadChildren: () => import('./auth/auth.routes').then((m) => m.AUTH_ROUTES),
  },
  {
    path: 'club',
    canActivate: [authGuard, clubRouteGuard],
    loadChildren: () => import('./club/club.routes').then((m) => m.CLUB_ROUTES),
  },
  {
    path: 'player',
    canActivate: [authGuard, playerRouteGuard],
    loadChildren: () => import('./player/player.routes').then((m) => m.PLAYER_ROUTES),
  },
  {
    path: 'admin',
    canActivate: [authGuard, superAdminRouteGuard],
    loadChildren: () => import('./admin/admin.routes').then((m) => m.ADMIN_ROUTES),
  },
  {
    path: 'content-manager',
    canActivate: [authGuard, contentManagerRouteGuard],
    loadChildren: () => import('./content-manager/content-manager.routes').then((m) => m.CONTENT_MANAGER_ROUTES),
  },
  {
    path: 'secretary',
    canActivate: [authGuard, secretaryRouteGuard],
    loadChildren: () => import('./secretary/secretary.routes').then((m) => m.SECRETARY_ROUTES),
  },
  {
    path: 'finance',
    canActivate: [authGuard, financialSecretaryRouteGuard],
    loadChildren: () => import('./finance/finance.routes').then((m) => m.FINANCE_ROUTES),
  },
  // Catch-all. It has to live here rather than inside PUBLIC_ROUTES: a `**`
  // child of the `''` route would match `/auth/...` and every other prefix
  // before the router ever reached those top-level routes.
  {
    path: '**',
    loadComponent: () =>
      import('./public/not-found/not-found.component').then((m) => m.NotFoundComponent),
    data: {title: 'Page not found'},
  },
];
