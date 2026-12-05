import {createFeature, createReducer, createSelector, on} from '@ngrx/store';
import {AuthActions} from './auth.actions';
import {CurrentUser} from './auth.model';

export interface AuthState {
  user: CurrentUser | null;
  token: string | null;
  /** 422 field bag from the last auth failure, keyed by request field name. */
  errors: Record<string, string[]>;
}

export const initialState: AuthState = {
  user: null,
  token: null,
  errors: {},
};

export const authFeature = createFeature({
  name: 'auth',
  reducer: createReducer(
    initialState,
    on(AuthActions.login, (state) => ({...state, errors: {}})),
    on(AuthActions.register, (state) => ({...state, errors: {}})),
    on(AuthActions.authFailure, (state, {errors}) => ({...state, errors: errors ?? {}})),
    on(AuthActions.setUser, (_state, {user, token}) => ({...initialState, user, token})),
    on(AuthActions.sessionRestored, (_state, {user, token}) => ({...initialState, user, token})),
    on(AuthActions.clearUser, () => initialState),
  ),
  extraSelectors: ({selectUser, selectToken, selectErrors}) => ({
    selectIsAuthenticated: createSelector(selectUser, selectToken, (user, token) => user !== null && token !== null),
    selectRole: createSelector(selectUser, (user) => user?.role ?? null),
    selectAuthErrors: selectErrors,
  }),
});

export const {
  name: authFeatureKey,
  reducer: authReducer,
  selectUser,
  selectToken,
  selectIsAuthenticated,
  selectRole,
  selectAuthErrors,
} = authFeature;
