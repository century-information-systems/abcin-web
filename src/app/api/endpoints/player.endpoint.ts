import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {ClubMemberResource} from '../models/club.model';
import {ListPlayersParams, PlayerResource, RequestMembershipDto, UpdatePlayerDto} from '../models/player.model';

/**
 * M4 player endpoints on abcin-api. Registering a player is not here: it
 * goes through POST /auth/register (type=player) so the account and the
 * player profile are created in one request — see AuthEndpoint.register().
 */
@Injectable({providedIn: 'root'})
export class PlayerEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/players`;

  /** GET /players — Super Admin / Secretary listing. */
  list(params: ListPlayersParams = {}): Observable<{data: PlayerResource[]; meta: PaginationMeta}> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get<ApiEnvelope<PlayerResource[]>>(this.baseUrl, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }

  /** GET /players/{player} */
  details(id: number): Observable<PlayerResource> {
    return this.http
      .get<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/${id}`)
      .pipe(map((res) => res.data!));
  }

  /** PATCH /players/{player} */
  update(id: number, dto: UpdatePlayerDto): Observable<PlayerResource> {
    return this.http
      .patch<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/${id}`, dto)
      .pipe(map((res) => res.data!));
  }

  /** POST /players/{player}/approve */
  approve(id: number): Observable<PlayerResource> {
    return this.http
      .post<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/${id}/approve`, {})
      .pipe(map((res) => res.data!));
  }

  /** POST /players/{player}/suspend */
  suspend(id: number): Observable<PlayerResource> {
    return this.http
      .post<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/${id}/suspend`, {})
      .pipe(map((res) => res.data!));
  }

  /** POST /players/{player}/memberships — the player asking to join a club. */
  requestMembership(playerId: number, dto: RequestMembershipDto): Observable<ClubMemberResource> {
    return this.http
      .post<ApiEnvelope<ClubMemberResource>>(`${this.baseUrl}/${playerId}/memberships`, dto)
      .pipe(map((res) => res.data!));
  }
}
