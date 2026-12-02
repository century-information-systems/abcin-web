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
    'Register Success': props<{userId: number}>(),

    // OTP
    'Verify Otp': props<{payload: VerifyOtpRequest}>(),
    'Verify Otp Success': emptyProps(),

    // Shared failure path for login/register/verify
    'Auth Failure': props<{message: string}>(),

    Logout: emptyProps(),
  },
});
