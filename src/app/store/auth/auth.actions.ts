import {createActionGroup, emptyProps, props} from '@ngrx/store';
import {LoginRequest, RegisterRequest, VerifyOtpRequest} from '../../api/models/auth.model';
import {CurrentUser} from './auth.model';

export const AuthActions = createActionGroup({
  source: 'Auth',
  events: {
    // Login
    Login: props<{payload: LoginRequest}>(),
    'Set User': props<{user: CurrentUser; token: string}>(),
    'Clear User': emptyProps(),

    // Rehydrates the store at app bootstrap from a token left in storage by
    // a previous page load (see app.config.ts's app initializer). Deliberately
    // separate from `setUser` so loginSuccessRedirect$ doesn't also fire and
    // bounce a refreshed page back to the role's home route.
    'Session Restored': props<{user: CurrentUser; token: string}>(),

    // Register
    Register: props<{payload: RegisterRequest}>(),
    // `landing` picks the post-registration screen: clubs get the
    // "verification code sent" page, players go straight to the OTP form —
    // unless no email was given at all (email is optional), in which case
    // the account is already active and there's no OTP step to land on.
    'Register Success': props<{
      userId: number;
      email: string | null;
      landing: 'otp' | 'verification-sent' | 'active';
      // Local dev only — see AuthService::devOtpCodeFor on the API.
      devOtp?: string;
    }>(),

    // OTP
    'Verify Otp': props<{payload: VerifyOtpRequest}>(),
    'Verify Otp Success': emptyProps(),

    // Shared failure path for login/register/verify. `errors` is the 422 field
    // bag (errors.cac_document, errors.logo, …) so forms can render the server's
    // message against the input that caused it.
    'Auth Failure': props<{message: string; errors?: Record<string, string[]>}>(),

    Logout: emptyProps(),
  },
});
