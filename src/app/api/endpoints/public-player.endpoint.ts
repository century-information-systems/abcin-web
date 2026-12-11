import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {
  ListPublicPlayersParams,
  PublicPlayerProfileResource,
  PublicPlayerResource,
} from '../models/public-player.model';

/**
 * Public, logged-out-visible players directory (verified players only).
 * See PublicPlayerResource on abcin-api for exactly what's exposed.
 */
@Injectable({providedIn: 'root'})
export class PublicPlayerEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/public/players`;

  /** GET /public/players?search=&category=&club=&zone=&page= */
  list(params: ListPublicPlayersParams = {}): Observable<{data: PublicPlayerResource[]; meta: PaginationMeta}> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get<ApiEnvelope<PublicPlayerResource[]>>(this.baseUrl, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }

  /** GET /public/players/{player_code} */
  details(playerCode: string): Observable<PublicPlayerProfileResource> {
    return this.http
      .get<ApiEnvelope<PublicPlayerProfileResource>>(`${this.baseUrl}/${encodeURIComponent(playerCode)}`)
      .pipe(map((res) => res.data!));
  }
}
