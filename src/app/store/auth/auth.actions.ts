import {createActionGroup, emptyProps, props} from '@ngrx/store';
import {CurrentUser} from './auth.model';

// M0 scaffolds the slice shape only. M1 adds the effects class that calls
// AuthEndpoint (api/endpoints/auth.endpoint.ts) and dispatches these on
// success/failure, plus the login/OTP/logout-triggering actions themselves.
export const AuthActions = createActionGroup({
  source: 'Auth',
  events: {
    'Set User': props<{user: CurrentUser; token: string}>(),
    'Clear User': emptyProps(),
  },
});
