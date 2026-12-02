import {HttpClient} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope} from '../models/api-envelope.model';
import {
  LoginRequest,
  LoginResponseData,
  MeResponseData,
  RegisterRequest,
  UserResource,
  VerifyOtpRequest,
} from '../models/auth.model';

@Injectable({providedIn: 'root'})
export class AuthEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/auth`;

  register(payload: RegisterRequest): Observable<UserResource> {
    return this.http
      .post<ApiEnvelope<UserResource>>(`${this.baseUrl}/register`, payload)
      .pipe(map((res) => res.data!));
  }

  login(payload: LoginRequest): Observable<LoginResponseData> {
    return this.http
      .post<ApiEnvelope<LoginResponseData>>(`${this.baseUrl}/login`, payload)
      .pipe(map((res) => res.data!));
  }

  verifyOtp(payload: VerifyOtpRequest): Observable<{user: UserResource; verified: boolean}> {
    return this.http
      .post<ApiEnvelope<{user: UserResource; verified: boolean}>>(`${this.baseUrl}/otp/verify`, payload)
      .pipe(map((res) => res.data!));
  }

  resendOtp(userId: number): Observable<void> {
    return this.http
      .post<ApiEnvelope<null>>(`${this.baseUrl}/otp/resend`, {user_id: userId})
      .pipe(map(() => undefined));
  }

  me(): Observable<MeResponseData> {
    return this.http.get<ApiEnvelope<MeResponseData>>(`${this.baseUrl}/me`).pipe(map((res) => res.data!));
  }

  logout(): Observable<void> {
    return this.http.post<ApiEnvelope<null>>(`${this.baseUrl}/logout`, {}).pipe(map(() => undefined));
  }

  forgotPassword(email: string): Observable<void> {
    return this.http
      .post<ApiEnvelope<null>>(`${this.baseUrl}/forgot-password`, {email})
      .pipe(map(() => undefined));
  }

  resetPassword(payload: {
    email: string;
    token: string;
    password: string;
    password_confirmation: string;
  }): Observable<void> {
    return this.http
      .post<ApiEnvelope<null>>(`${this.baseUrl}/reset-password`, payload)
      .pipe(map(() => undefined));
  }

  googleRedirectUrl(): Observable<string> {
    return this.http
      .get<ApiEnvelope<{url: string}>>(`${this.baseUrl}/google/redirect`)
      .pipe(map((res) => res.data!.url));
  }
}
