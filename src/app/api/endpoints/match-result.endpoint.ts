import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {
  ListMatchResultsParams,
  MatchResultResource,
  RecordMatchResultDto,
  UpdateMatchResultDto,
} from '../models/match-result.model';

/** M9 match-result endpoints on abcin-api — Technical/Super Admin only. */
@Injectable({providedIn: 'root'})
export class MatchResultEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/match-results`;

  /** GET /match-results?player_id=&category=&page= */
  list(params: ListMatchResultsParams = {}): Observable<{data: MatchResultResource[]; meta: PaginationMeta}> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get<ApiEnvelope<MatchResultResource[]>>(this.baseUrl, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }

  /** POST /match-results */
  record(dto: RecordMatchResultDto): Observable<MatchResultResource> {
    return this.http
      .post<ApiEnvelope<MatchResultResource>>(this.baseUrl, dto)
      .pipe(map((res) => res.data!));
  }

  /** PATCH /match-results/{id} */
  update(id: number, dto: UpdateMatchResultDto): Observable<MatchResultResource> {
    return this.http
      .patch<ApiEnvelope<MatchResultResource>>(`${this.baseUrl}/${id}`, dto)
      .pipe(map((res) => res.data!));
  }

  /** DELETE /match-results/{id} */
  delete(id: number): Observable<void> {
    return this.http.delete<ApiEnvelope<null>>(`${this.baseUrl}/${id}`).pipe(map(() => undefined));
  }
}
