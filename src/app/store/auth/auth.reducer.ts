import {createFeature, createReducer, createSelector, on} from '@ngrx/store';
import {AuthActions} from './auth.actions';
import {CurrentUser} from './auth.model';

export interface AuthState {
  user: CurrentUser | null;
  token: string | null;
}

export const initialState: AuthState = {
  user: null,
  token: null,
};

export const authFeature = createFeature({
  name: 'auth',
  reducer: createReducer(
    initialState,
    on(AuthActions.setUser, (_state, {user, token}) => ({user, token})),
    on(AuthActions.clearUser, () => initialState),
  ),
  extraSelectors: ({selectUser, selectToken}) => ({
    selectIsAuthenticated: createSelector(selectUser, selectToken, (user, token) => user !== null && token !== null),
    selectRole: createSelector(selectUser, (user) => user?.role ?? null),
  }),
});

export const {
  name: authFeatureKey,
  reducer: authReducer,
  selectUser,
  selectToken,
  selectIsAuthenticated,
  selectRole,
} = authFeature;
