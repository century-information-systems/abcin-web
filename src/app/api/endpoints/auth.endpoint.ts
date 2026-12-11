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

  register(payload: RegisterRequest): Observable<{user: UserResource; devOtp?: string}> {
    // Club registration carries the CAC certificate and logo, and a player
    // registration can carry a passport photo — either way the whole payload
    // has to go as multipart rather than JSON.
    const body = payload.club || payload.photo ? this.toFormData(payload) : payload;

    return this.http
      .post<ApiEnvelope<UserResource>>(`${this.baseUrl}/register`, body)
      .pipe(map((res) => ({user: res.data!, devOtp: res.dev_otp})));
  }

  /**
   * Maps RegisterRequest onto the field names in App\Http\Requests\RegisterRequest.
   * Optional values are omitted rather than sent empty, so `nullable` rules and
   * required_if don't see blank strings.
   */
  private toFormData(payload: RegisterRequest): FormData {
    const form = new FormData();
    const append = (key: string, value: string | null | undefined): void => {
      if (value !== null && value !== undefined && value !== '') {
        form.append(key, value);
      }
    };

    append('type', payload.type);
    append('name', payload.name);
    append('email', payload.email);
    append('phone', payload.phone);
    append('password', payload.password);
    append('password_confirmation', payload.password_confirmation);

    // M4 — player profile fields travel with the multipart request too, so a
    // passport photo doesn't mean dropping the rest of the registration.
    append('nin', payload.nin);
    append('gender', payload.gender);
    append('date_of_birth', payload.date_of_birth);
    append('category', payload.category);
    if (payload.photo) {
      form.append('photo', payload.photo, payload.photo.name);
    }

    const club = payload.club;
    if (club) {
      append('club_name', club.name);
      append('club_address', club.address);
      append('chairman_name', club.chairmanName);
      append('chairman_phone', club.chairmanPhone);
      append('chairman_address', club.chairmanAddress);
      if (club.cacDocument) {
        form.append('cac_document', club.cacDocument, club.cacDocument.name);
      }
      if (club.logo) {
        form.append('logo', club.logo, club.logo.name);
      }
    }

    return form;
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

  resendOtp(userId: number): Observable<{devOtp?: string}> {
    return this.http
      .post<ApiEnvelope<null>>(`${this.baseUrl}/otp/resend`, {user_id: userId})
      .pipe(map((res) => ({devOtp: res.dev_otp})));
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

  /** PATCH /auth/password — self-service change; also clears must_change_password. */
  changePassword(payload: {
    current_password: string;
    password: string;
    password_confirmation: string;
  }): Observable<void> {
    return this.http
      .patch<ApiEnvelope<null>>(`${this.baseUrl}/password`, payload)
      .pipe(map(() => undefined));
  }
}
