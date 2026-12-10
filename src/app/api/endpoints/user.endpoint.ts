import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {ListUsersParams, UserAccountResource} from '../models/user.model';
import {Role} from '../../auth/role';

/** User Management — GET/PATCH /users/* — Super Admin only (UserPolicy). */
@Injectable({providedIn: 'root'})
export class UserEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/users`;

  list(params: ListUsersParams = {}): Observable<{data: UserAccountResource[]; meta: PaginationMeta}> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get<ApiEnvelope<UserAccountResource[]>>(this.baseUrl, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }

  updateRole(id: number, role: Role): Observable<UserAccountResource> {
    return this.http
      .patch<ApiEnvelope<UserAccountResource>>(`${this.baseUrl}/${id}/role`, {role})
      .pipe(map((res) => res.data!));
  }

  suspend(id: number): Observable<UserAccountResource> {
    return this.http
      .post<ApiEnvelope<UserAccountResource>>(`${this.baseUrl}/${id}/suspend`, {})
      .pipe(map((res) => res.data!));
  }

  reactivate(id: number): Observable<UserAccountResource> {
    return this.http
      .post<ApiEnvelope<UserAccountResource>>(`${this.baseUrl}/${id}/reactivate`, {})
      .pipe(map((res) => res.data!));
  }

  forcePasswordReset(id: number): Observable<UserAccountResource> {
    return this.http
      .post<ApiEnvelope<UserAccountResource>>(`${this.baseUrl}/${id}/force-password-reset`, {})
      .pipe(map((res) => res.data!));
  }
}
