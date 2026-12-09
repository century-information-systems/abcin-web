import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {UnclaimedClubResource} from '../models/auth.model';
import {ListPublicClubsParams, PublicClubResource} from '../models/club.model';

/** CR-11 — the public, logged-out-visible clubs directory: GET /public/clubs(/{club}). */
@Injectable({providedIn: 'root'})
export class PublicClubEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/public/clubs`;

  list(params: ListPublicClubsParams = {}): Observable<{data: PublicClubResource[]; meta: PaginationMeta}> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get<ApiEnvelope<PublicClubResource[]>>(this.baseUrl, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }

  details(id: number): Observable<PublicClubResource> {
    return this.http
      .get<ApiEnvelope<PublicClubResource>>(`${this.baseUrl}/${id}`)
      .pipe(map((res) => res.data!));
  }

  /** GET /public/clubs/unclaimed?search= — the registration form's club pick-list. */
  listUnclaimed(search?: string): Observable<UnclaimedClubResource[]> {
    const query = search ? new HttpParams().set('search', search) : new HttpParams();

    return this.http
      .get<ApiEnvelope<UnclaimedClubResource[]>>(`${this.baseUrl}/unclaimed`, {params: query})
      .pipe(map((res) => res.data ?? []));
  }
}
