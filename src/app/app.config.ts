import {provideHttpClient, withInterceptors} from '@angular/common/http';
import {ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners} from '@angular/core';
import {provideRouter} from '@angular/router';
import {provideEffects} from '@ngrx/effects';
import {provideStore} from '@ngrx/store';
import {provideStoreDevtools} from '@ngrx/store-devtools';

import {routes} from './app.routes';
import {authInterceptor} from './auth/auth.interceptor';
import * as AuthEffects from './store/auth/auth.effects';
import {authReducer} from './store/auth/auth.reducer';
import {loadingReducer} from './store/loading/loading.reducer';
import {notificationReducer} from './store/notification/notification.reducer';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes),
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
  ],
};
