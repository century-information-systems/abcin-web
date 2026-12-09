import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {LeaderGroup, LeaderResource, SaveLeaderDto} from '../models/leader.model';

/** CR-13 — ABCIN's leadership page (Exco, Past Chairmen, Board of Trustees). */
@Injectable({providedIn: 'root'})
export class LeaderEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  /** GET /leaders?group= — public, published only. */
  list(group?: LeaderGroup): Observable<LeaderResource[]> {
    const query = group ? new HttpParams().set('group', group) : new HttpParams();

    return this.http
      .get<ApiEnvelope<LeaderResource[]>>(`${this.baseUrl}/leaders`, {params: query})
      .pipe(map((res) => res.data ?? []));
  }

  /** GET /admin/leaders?group=&page= — Content Manager / Super Admin, every status. */
  adminList(params: {group?: LeaderGroup | ''; page?: number} = {}): Observable<{
    data: LeaderResource[];
    meta: PaginationMeta;
  }> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get<ApiEnvelope<LeaderResource[]>>(`${this.baseUrl}/admin/leaders`, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }

  /** POST /admin/leaders */
  create(dto: SaveLeaderDto): Observable<LeaderResource> {
    return this.http
      .post<ApiEnvelope<LeaderResource>>(`${this.baseUrl}/admin/leaders`, this.leaderForm(dto))
      .pipe(map((res) => res.data!));
  }

  /**
   * PATCH /admin/leaders/{leader}. Same POST + `_method=PATCH` workaround
   * as the club logo/officials when a photo travels with the request.
   */
  update(id: number, dto: SaveLeaderDto): Observable<LeaderResource> {
    if (!dto.photo) {
      return this.http
        .patch<ApiEnvelope<LeaderResource>>(`${this.baseUrl}/admin/leaders/${id}`, dto)
        .pipe(map((res) => res.data!));
    }

    const form = this.leaderForm(dto);
    form.append('_method', 'PATCH');

    return this.http
      .post<ApiEnvelope<LeaderResource>>(`${this.baseUrl}/admin/leaders/${id}`, form)
      .pipe(map((res) => res.data!));
  }

  /** DELETE /admin/leaders/{leader} */
  remove(id: number): Observable<void> {
    return this.http
      .delete<ApiEnvelope<null>>(`${this.baseUrl}/admin/leaders/${id}`)
      .pipe(map(() => undefined));
  }

  /** POST /admin/leaders/{leader}/publish */
  publish(id: number): Observable<LeaderResource> {
    return this.http
      .post<ApiEnvelope<LeaderResource>>(`${this.baseUrl}/admin/leaders/${id}/publish`, {})
      .pipe(map((res) => res.data!));
  }

  /** POST /admin/leaders/{leader}/unpublish */
  unpublish(id: number): Observable<LeaderResource> {
    return this.http
      .post<ApiEnvelope<LeaderResource>>(`${this.baseUrl}/admin/leaders/${id}/unpublish`, {})
      .pipe(map((res) => res.data!));
  }

  /** PATCH /admin/leaders/reorder */
  reorder(orderedIds: number[]): Observable<void> {
    return this.http
      .patch<ApiEnvelope<null>>(`${this.baseUrl}/admin/leaders/reorder`, {ordered_ids: orderedIds})
      .pipe(map(() => undefined));
  }

  private leaderForm(dto: SaveLeaderDto): FormData {
    const form = new FormData();

    for (const [key, value] of Object.entries(dto)) {
      if (key === 'photo') {
        if (value) {
          form.append('photo', value as File, (value as File).name);
        }

        continue;
      }

      if (value !== undefined && value !== null && value !== '') {
        form.append(key, String(value));
      }
    }

    return form;
  }
}
