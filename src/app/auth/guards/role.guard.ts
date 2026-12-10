import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {Store} from '@ngrx/store';
import {map, take} from 'rxjs';
import {selectRole} from '../../store/auth/auth.reducer';
import {ROLE_HOME, Role} from '../role';

// A role allow-list for one route tree, e.g.
//   { path: 'admin', canActivate: [authGuard, roleGuard('super_admin')], ... }
// Per the Century conventions skill this is applied at both the top-level
// role route AND again inside that role's own routing file (two-tier
// guarding) — not just once at the outer tier.
export function roleGuard(...allowedRoles: Role[]): CanActivateFn {
  return () => {
    const store = inject(Store);
    const router = inject(Router);

    return store.select(selectRole).pipe(
      take(1),
      map((role) => {
        if (role && allowedRoles.includes(role)) {
          return true;
        }
        // Logged in as the wrong role → their own home, not /auth/login.
        return router.createUrlTree([role ? ROLE_HOME[role] : '/auth/login']);
      }),
    );
  };
}

// Pre-bound guards for the common single-role case — named per the
// `<role>-route.guard.ts` convention, implemented as functional factories
// rather than classes since this is a standalone-only project.
export const superAdminRouteGuard = roleGuard('super_admin');
export const contentManagerRouteGuard = roleGuard('content_manager');
export const secretaryRouteGuard = roleGuard('secretary');
export const financialSecretaryRouteGuard = roleGuard('financial_secretary');
export const clubRouteGuard = roleGuard('club');
export const playerRouteGuard = roleGuard('player');
export const technicalRouteGuard = roleGuard('technical');
export const coordinatorRouteGuard = roleGuard('coordinator');
