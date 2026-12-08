import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {ListRankingsParams, RankingResource} from '../models/ranking.model';

/** M9 ranking endpoint on abcin-api — public, no auth required. */
@Injectable({providedIn: 'root'})
export class RankingEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/rankings`;

  /** GET /rankings?category=&page=&per_page= */
  list(params: ListRankingsParams = {}): Observable<{data: RankingResource[]; meta: PaginationMeta}> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get<ApiEnvelope<RankingResource[]>>(this.baseUrl, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }
}
