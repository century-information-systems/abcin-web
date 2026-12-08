import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {CreateTransferWindowDto, TransferWindowResource, TransferWindowStatus} from '../models/transfer-window.model';

/** Transfer window endpoints on abcin-api. Super Admin manages; anyone can read `current`. */
@Injectable({providedIn: 'root'})
export class TransferWindowEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/transfer-windows`;

  /** GET /transfer-windows */
  list(page = 1): Observable<{data: TransferWindowResource[]; meta: PaginationMeta}> {
    const query = new HttpParams().set('page', page);

    return this.http.get<ApiEnvelope<TransferWindowResource[]>>(this.baseUrl, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }

  /** GET /transfer-windows/current — for a dashboard banner. */
  current(): Observable<TransferWindowStatus> {
    return this.http
      .get<ApiEnvelope<TransferWindowStatus>>(`${this.baseUrl}/current`)
      .pipe(map((res) => res.data!));
  }

  /** POST /transfer-windows */
  create(dto: CreateTransferWindowDto): Observable<TransferWindowResource> {
    return this.http
      .post<ApiEnvelope<TransferWindowResource>>(this.baseUrl, dto)
      .pipe(map((res) => res.data!));
  }

  /** DELETE /transfer-windows/{id} */
  delete(id: number): Observable<void> {
    return this.http.delete<ApiEnvelope<null>>(`${this.baseUrl}/${id}`).pipe(map(() => undefined));
  }
}
