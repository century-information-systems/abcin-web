import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {ClubMemberResource, ImportPreview, ImportReport} from '../models/club.model';
import {
  ListPlayersParams,
  PlayerResource,
  PlayerSummary,
  RequestMembershipDto,
  UpdatePlayerAccountDto,
  UpdatePlayerDto,
} from '../models/player.model';

/**
 * Player endpoints on abcin-api. Registering a player is not here: it
 * goes through POST /auth/register (type=player) so the account and the
 * player profile are created in one request — see AuthEndpoint.register().
 */
@Injectable({providedIn: 'root'})
export class PlayerEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/players`;

  /** GET /players — Super Admin / Secretary / Financial Secretary / Technical listing. */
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

  /** GET /players/summary — KPI tiles, honoring the same filters as list(). */
  summary(params: ListPlayersParams = {}): Observable<PlayerSummary> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http
      .get<ApiEnvelope<PlayerSummary>>(`${this.baseUrl}/summary`, {params: query})
      .pipe(map((res) => res.data!));
  }

  /** GET /players/export — the same filtered rows as list(), as a CSV download. */
  export(params: ListPlayersParams = {}): Observable<Blob> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get(`${this.baseUrl}/export`, {params: query, responseType: 'blob'});
  }

  /** GET /players/{player} */
  details(id: number): Observable<PlayerResource> {
    return this.http
      .get<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/${id}`)
      .pipe(map((res) => res.data!));
  }

  /**
   * PATCH /players/{player}. A new photo travels as multipart (PHP only
   * parses multipart on POST, so it goes as POST with `_method=PATCH`),
   * same convention as the club's logo.
   */
  update(id: number, dto: UpdatePlayerDto): Observable<PlayerResource> {
    if (!dto.photo) {
      // Drop the empty photo key rather than sending `null` over JSON, which
      // the backend's file rule rejects.
      const rest: UpdatePlayerDto = {...dto};
      delete rest.photo;

      return this.http
        .patch<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/${id}`, rest)
        .pipe(map((res) => res.data!));
    }

    const form = new FormData();
    form.append('_method', 'PATCH');

    for (const [key, value] of Object.entries(dto)) {
      if (key === 'photo') {
        form.append('photo', value as File, (value as File).name);

        continue;
      }

      if (value !== undefined && value !== null && value !== '') {
        form.append(key, String(value));
      }
    }

    return this.http.post<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/${id}`, form).pipe(map((res) => res.data!));
  }

  /** PATCH /players/{player}/account — Super Admin editing the linked login. */
  updateAccount(id: number, dto: UpdatePlayerAccountDto): Observable<PlayerResource> {
    return this.http
      .patch<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/${id}/account`, dto)
      .pipe(map((res) => res.data!));
  }

  /** POST /players/{player}/verify — confirms identity (requires a NIN), mints the player code. */
  verify(id: number): Observable<PlayerResource> {
    return this.http
      .post<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/${id}/verify`, {})
      .pipe(map((res) => res.data!));
  }

  /** POST /players/{player}/suspend */
  suspend(id: number): Observable<PlayerResource> {
    return this.http
      .post<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/${id}/suspend`, {})
      .pipe(map((res) => res.data!));
  }

  /**
   * POST /players/import — admin bulk-uploading any club's roster (uses the
   * sheet's own club columns). mode='player' never creates a club (an
   * unmatched name just skips that membership); mode='combined' (default)
   * can create one, except any name in excludeClubs — from the preview
   * step's "keep these new clubs?" confirmation.
   */
  import(file: File, options: {mode?: 'player' | 'combined'; excludeClubs?: string[]} = {}): Observable<ImportReport> {
    const form = new FormData();
    form.append('file', file, file.name);

    if (options.mode) {
      form.append('mode', options.mode);
    }

    for (const name of options.excludeClubs ?? []) {
      form.append('exclude_clubs[]', name);
    }

    return this.http
      .post<ApiEnvelope<ImportReport>>(`${this.baseUrl}/import`, form)
      .pipe(map((res) => res.data!));
  }

  /** POST /players/import/preview — dry run reporting which club names already match vs. would be new. */
  previewImport(file: File): Observable<ImportPreview> {
    const form = new FormData();
    form.append('file', file, file.name);

    return this.http
      .post<ApiEnvelope<ImportPreview>>(`${this.baseUrl}/import/preview`, form)
      .pipe(map((res) => res.data!));
  }

  /** POST /players/{player}/memberships — the player asking to join a club. */
  requestMembership(playerId: number, dto: RequestMembershipDto): Observable<ClubMemberResource> {
    return this.http
      .post<ApiEnvelope<ClubMemberResource>>(`${this.baseUrl}/${playerId}/memberships`, dto)
      .pipe(map((res) => res.data!));
  }
}
