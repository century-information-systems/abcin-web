import {provideHttpClient, withInterceptors} from '@angular/common/http';
import {ApplicationConfig, inject, isDevMode, provideAppInitializer, provideBrowserGlobalErrorListeners} from '@angular/core';
import {TitleStrategy, provideRouter, withInMemoryScrolling} from '@angular/router';
import {provideEffects} from '@ngrx/effects';
import {provideStore, Store} from '@ngrx/store';
import {provideStoreDevtools} from '@ngrx/store-devtools';
import {firstValueFrom} from 'rxjs';

import {routes} from './app.routes';
import {AbcinTitleStrategy} from './app-title-strategy';
import {AuthEndpoint} from './api/endpoints/auth.endpoint';
import {authInterceptor} from './auth/auth.interceptor';
import {tokenStorage} from './auth/token-storage';
import * as AuthEffects from './store/auth/auth.effects';
import {AuthActions} from './store/auth/auth.actions';
import {authReducer} from './store/auth/auth.reducer';
import {loadingReducer} from './store/loading/loading.reducer';
import {notificationReducer} from './store/notification/notification.reducer';

// Runs before the router's first navigation, so a reload on a page behind
// authGuard doesn't see an empty (just-booted) store and bounce to /login
// before this has a chance to rehydrate it from the stored token.
function restoreSession(): Promise<void> {
  const token = tokenStorage.get();
  if (!token) {
    return Promise.resolve();
  }

  const store = inject(Store);
  const authEndpoint = inject(AuthEndpoint);

  return firstValueFrom(authEndpoint.me()).then(
    ({user}) => void store.dispatch(AuthActions.sessionRestored({user, token})),
    () => {
      // Token is stale/invalid — drop it rather than keep retrying on every load.
      tokenStorage.clear();
    },
  );
}

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // `anchorScrolling` makes the header's `#news` / `#rankings` /
    // `#tournaments` fragment links actually move the page; without it a
    // fragment only changed the URL. Restoring the saved position keeps a
    // back-navigation landing where the reader left off.
    provideRouter(
      routes,
      withInMemoryScrolling({scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled'}),
    ),
    // Routes label themselves through `data.title`; the built-in strategy
    // only reads `route.title`, which left every tab reading "ABCIN".
    {provide: TitleStrategy, useClass: AbcinTitleStrategy},
    provideHttpClient(withInterceptors([authInterceptor])),
    // The ONLY three NgRx slices — per the Century Angular conventions
    // skill, everything else is component-local state backed by its own
    // `*Endpoint` calls.
    provideStore({
      auth: authReducer,
      loading: loadingReducer,
      notification: notificationReducer,
    }),
    provideEffects(AuthEffects),
    provideStoreDevtools({maxAge: 25, logOnly: !isDevMode()}),
    provideAppInitializer(restoreSession),
  ],
};
