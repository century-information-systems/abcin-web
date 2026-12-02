import {ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners} from '@angular/core';
import {provideHttpClient, withInterceptors} from '@angular/common/http';
import {provideRouter} from '@angular/router';
import {provideEffects} from '@ngrx/effects';
import {provideStore} from '@ngrx/store';
import {provideStoreDevtools} from '@ngrx/store-devtools';

import {routes} from './app.routes';
import {authReducer} from './store/auth/auth.reducer';
import {loadingReducer} from './store/loading/loading.reducer';
import {notificationReducer} from './store/notification/notification.reducer';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
    provideHttpClient(withInterceptors([
      // M1 adds an auth-token interceptor here once AuthEndpoint exists.
    ])),
    // The ONLY three NgRx slices — per the Century Angular conventions
    // skill, everything else is component-local state backed by its own
    // `*Endpoint` calls.
    provideStore({
      auth: authReducer,
      loading: loadingReducer,
      notification: notificationReducer,
    }),
    provideEffects([
      // M1 adds AuthEffects here.
    ]),
    provideStoreDevtools({maxAge: 25, logOnly: !isDevMode()}),
  ],
};
