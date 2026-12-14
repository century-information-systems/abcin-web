import {inject} from '@angular/core';
import {CanActivateFn, Router} from '@angular/router';
import {Store} from '@ngrx/store';
import {Observable, catchError, map, of, switchMap, take} from 'rxjs';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {PlayerEndpoint} from '../../api/endpoints/player.endpoint';
import {selectUser} from '../../store/auth/auth.reducer';

// A player who has not picked a club yet must finish the onboarding carousel
// before opening the portal; a player with any live (non-rejected) membership
// skips it. The player is resolved the same way as the dashboard: from the
// stored account when the player id is embedded, otherwise GET /auth/me.
function isOnboarded(): Observable<boolean> {
  const store = inject(Store);
  const authEndpoint = inject(AuthEndpoint);
  const playerEndpoint = inject(PlayerEndpoint);

  return store.select(selectUser).pipe(
    take(1),
    switchMap((user) => {
      const knownId = user?.player?.id;
      if (knownId) {
        return of(knownId);
      }

      return authEndpoint.me().pipe(map(({user: account}) => account.player?.id ?? null));
    }),
    switchMap((playerId) => (playerId ? playerEndpoint.details(playerId) : of(null))),
    map((player) => (player?.memberships ?? []).some((membership) => membership.status !== 'rejected')),
    // If the check itself fails, let the page render and surface its own error.
    catchError(() => of(true)),
  );
}

export const playerOnboardingGuard: CanActivateFn = () => {
  const router = inject(Router);

  return isOnboarded().pipe(map((done) => (done ? true : router.createUrlTree(['/player/select-club']))));
};

export const playerAlreadyOnboardedGuard: CanActivateFn = () => {
  const router = inject(Router);

  return isOnboarded().pipe(map((done) => (done ? router.createUrlTree(['/player']) : true)));
};
