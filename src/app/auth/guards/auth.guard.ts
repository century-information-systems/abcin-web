import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {Store} from '@ngrx/store';
import {map, take} from 'rxjs';
import {selectIsAuthenticated} from '../../store/auth/auth.reducer';

// "Must be logged in" — applied at the top-level route for every role shell
// (admin, content-manager, secretary, finance, club, player). Role-specific
// gating on top of this is `roleGuard` (role.guard.ts).
export const authGuard: CanActivateFn = () => {
  const store = inject(Store);
  const router = inject(Router);

  return store.select(selectIsAuthenticated).pipe(
    take(1),
    map((isAuthenticated) => isAuthenticated || router.createUrlTree(['/auth/login'])),
  );
};
