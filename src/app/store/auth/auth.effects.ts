import {inject} from '@angular/core';
import {Router} from '@angular/router';
import {Actions, createEffect, ofType} from '@ngrx/effects';
import {Store} from '@ngrx/store';
import {catchError, exhaustMap, map, of, tap} from 'rxjs';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {ROLE_HOME} from '../../auth/role';
import {tokenStorage} from '../../auth/token-storage';
import {LoginLoaderService} from '../../shared/login-loader/login-loader.service';
import {NotificationActions} from '../notification/notification.actions';
import {AuthActions} from './auth.actions';

export const login$ = createEffect(
  (actions$ = inject(Actions), authEndpoint = inject(AuthEndpoint)) =>
    actions$.pipe(
      ofType(AuthActions.login),
      exhaustMap(({payload}) =>
        authEndpoint.login(payload).pipe(
          map(({token, user}) => AuthActions.setUser({user, token})),
          catchError((err) =>
            of(AuthActions.authFailure({message: err.error?.message ?? 'Login failed. Please try again.'})),
          ),
        ),
      ),
    ),
  {functional: true},
);

export const persistToken$ = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(AuthActions.setUser, AuthActions.sessionRestored),
      tap(({token}) => tokenStorage.set(token)),
    ),
  {functional: true, dispatch: false},
);

export const clearTokenOnLogout$ = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(AuthActions.clearUser),
      tap(() => tokenStorage.clear()),
    ),
  {functional: true, dispatch: false},
);

export const loginSuccessRedirect$ = createEffect(
  (actions$ = inject(Actions), router = inject(Router), loginLoader = inject(LoginLoaderService)) =>
    actions$.pipe(
      ofType(AuthActions.setUser),
      tap(({user}) => {
        // An account created with a predictable initial password (e.g. an
        // imported player's own phone number) must pick a real one before
        // doing anything else — see PlayerImportService on the API.
        const target = user.must_change_password ? '/auth/change-password' : ROLE_HOME[user.role];

        // Hold the full-screen ABCIN logo loader briefly before opening the
        // dashboard, then let it fade out once the destination is active.
        loginLoader.show();
        setTimeout(() => {
          void router
            .navigateByUrl(target)
            .catch(() => false)
            .finally(() => setTimeout(() => loginLoader.hide(), 450));
        }, 1100);
      }),
    ),
  {functional: true, dispatch: false},
);

export const register$ = createEffect(
  (actions$ = inject(Actions), authEndpoint = inject(AuthEndpoint)) =>
    actions$.pipe(
      ofType(AuthActions.register),
      exhaustMap(({payload}) =>
        authEndpoint.register(payload).pipe(
          map(({user, devOtp}) =>
            AuthActions.registerSuccess({
              userId: user.id,
              email: user.email,
              landing:
                user.status === 'active'
                  ? 'active'
                  : payload.type === 'club'
                    ? 'verification-sent'
                    : 'otp',
              devOtp,
            }),
          ),
          catchError((err) =>
            of(
              AuthActions.authFailure({
                message: err.error?.message ?? 'Registration failed. Please try again.',
                errors: err.error?.errors,
              }),
            ),
          ),
        ),
      ),
    ),
  {functional: true},
);

export const registerSuccessRedirect$ = createEffect(
  (actions$ = inject(Actions), router = inject(Router), store = inject(Store)) =>
    actions$.pipe(
      ofType(AuthActions.registerSuccess),
      tap(({userId, email, landing, devOtp}) => {
        // No email on file — nothing was sent, there's no code to enter.
        // The account is already active, so go straight to login.
        if (landing === 'active') {
          store.dispatch(
            NotificationActions.show({
              level: 'success',
              message: 'Registered. You can log in now with your phone number and password.',
            }),
          );
          router.navigateByUrl('/auth/login');

          return;
        }

        if (landing === 'verification-sent') {
          router.navigate(['/auth/verification-sent'], {queryParams: {userId, email, devOtp}});

          return;
        }

        router.navigate(['/auth/otp-verify'], {queryParams: {userId, devOtp}});
      }),
    ),
  {functional: true, dispatch: false},
);

export const verifyOtp$ = createEffect(
  (actions$ = inject(Actions), authEndpoint = inject(AuthEndpoint)) =>
    actions$.pipe(
      ofType(AuthActions.verifyOtp),
      exhaustMap(({payload}) =>
        authEndpoint.verifyOtp(payload).pipe(
          map(() => AuthActions.verifyOtpSuccess()),
          catchError((err) =>
            of(AuthActions.authFailure({message: err.error?.message ?? 'That code is invalid or has expired.'})),
          ),
        ),
      ),
    ),
  {functional: true},
);

export const verifyOtpSuccessRedirect$ = createEffect(
  (actions$ = inject(Actions), router = inject(Router)) =>
    actions$.pipe(
      ofType(AuthActions.verifyOtpSuccess),
      tap(() => {
        router.navigate(['/auth/login']);
      }),
    ),
  {functional: true, dispatch: false},
);

export const authFailureToast$ = createEffect(
  (actions$ = inject(Actions)) =>
    actions$.pipe(
      ofType(AuthActions.authFailure),
      map(({message}) => NotificationActions.show({level: 'error', message})),
    ),
  {functional: true},
);

export const logout$ = createEffect(
  (actions$ = inject(Actions), authEndpoint = inject(AuthEndpoint), router = inject(Router)) =>
    actions$.pipe(
      ofType(AuthActions.logout),
      exhaustMap(() =>
        authEndpoint.logout().pipe(
          tap(() => router.navigateByUrl('/auth/login')),
          map(() => AuthActions.clearUser()),
          catchError(() => {
            // Even if the server call fails, drop the local session.
            router.navigateByUrl('/auth/login');

            return of(AuthActions.clearUser());
          }),
        ),
      ),
    ),
  {functional: true},
);
