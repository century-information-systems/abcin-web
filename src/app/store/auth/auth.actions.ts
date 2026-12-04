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

    // Register
    Register: props<{payload: RegisterRequest}>(),
    // `landing` picks the post-registration screen: clubs get the
    // "verification code sent" page, players go straight to the OTP form.
    'Register Success': props<{
      userId: number;
      email: string;
      landing: 'otp' | 'verification-sent';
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
