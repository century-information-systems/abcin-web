import {Routes} from '@angular/router';
import {authGuard} from './auth/guards/auth.guard';
import {
  clubRouteGuard,
  contentManagerRouteGuard,
  coordinatorRouteGuard,
  financialSecretaryRouteGuard,
  playerRouteGuard,
  secretaryRouteGuard,
  superAdminRouteGuard,
  technicalRouteGuard,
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
    // M7 — where Paystack's hosted checkout redirects back to; shared
    // across every payer role, so it sits outside any one role's routes.
    path: 'payments/callback',
    canActivate: [authGuard],
    loadComponent: () => import('./shared/payment-callback/payment-callback.component').then((m) => m.PaymentCallbackComponent),
  },
  {
    path: 'payments/tournament-callback',
    canActivate: [authGuard],
    loadComponent: () => import('./shared/tournament-payment-callback.component').then(m => m.TournamentPaymentCallbackComponent),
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
  {
    path: 'technical',
    canActivate: [authGuard, technicalRouteGuard],
    loadChildren: () => import('./technical/technical.routes').then((m) => m.TECHNICAL_ROUTES),
  },
  {
    path: 'coordinator',
    canActivate: [authGuard, coordinatorRouteGuard],
    loadChildren: () => import('./coordinator/coordinator.routes').then((m) => m.COORDINATOR_ROUTES),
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
