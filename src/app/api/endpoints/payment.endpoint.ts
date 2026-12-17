import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {ListPaymentsParams, PaymentResource, PaymentSummary, PaymentType} from '../models/payment.model';

/**
 * Payment endpoints on abcin-api. Paystack is the only method — there is no
 * bank-transfer/confirm path anymore. `club_id` is required when
 * type === 'player_dues' (which club's due this is) and ignored for the two
 * club-paid types, where the backend resolves the payer's own club.
 */
@Injectable({providedIn: 'root'})
export class PaymentEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/payments`;

  fees(): Observable<{club_registration_kobo: number; club_renewal_kobo: number}> {
    return this.http.get<ApiEnvelope<{club_registration_kobo: number; club_renewal_kobo: number}>>(`${this.baseUrl}/fees`).pipe(map((res) => res.data!));
  }

  /** GET /payments — Super Admin / Financial Secretary ledger. */
  list(params: ListPaymentsParams = {}): Observable<{data: PaymentResource[]; meta: PaginationMeta}> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get<ApiEnvelope<PaymentResource[]>>(this.baseUrl, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }

  /** GET /payments/summary — honors the same filters as list(). */
  summary(params: ListPaymentsParams = {}): Observable<PaymentSummary> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http
      .get<ApiEnvelope<PaymentSummary>>(`${this.baseUrl}/summary`, {params: query})
      .pipe(map((res) => res.data!));
  }

  /**
   * GET /payments/export — the same filtered rows as list(), as a CSV.
   * Fetched as a blob (not a bare `window.open`) so the request still
   * carries the Sanctum bearer token, same reasoning as certificate().
   */
  export(params: ListPaymentsParams = {}): Observable<Blob> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get(`${this.baseUrl}/export`, {params: query, responseType: 'blob'});
  }

  /** GET /payments/{id} */
  details(id: number): Observable<PaymentResource> {
    return this.http.get<ApiEnvelope<PaymentResource>>(`${this.baseUrl}/${id}`).pipe(map((res) => res.data!));
  }

  /** POST /payments/paystack/initialize — redirect the browser to the returned authorization_url. */
  initializePaystack(
    type: PaymentType,
    callbackUrl: string,
    clubId?: number,
  ): Observable<{authorization_url: string; payment_id: number}> {
    return this.http
      .post<ApiEnvelope<{authorization_url: string; payment_id: number}>>(`${this.baseUrl}/paystack/initialize`, {
        type,
        club_id: clubId,
        callback_url: callbackUrl,
      })
      .pipe(map((res) => res.data!));
  }

  /** POST /payments/{id}/verify — called from the callback page the moment Paystack redirects back. */
  verify(id: number): Observable<PaymentResource> {
    return this.http.post<ApiEnvelope<PaymentResource>>(`${this.baseUrl}/${id}/verify`, {}).pipe(map((res) => res.data!));
  }

  /**
   * GET /payments/{id}/certificate — the real PDF, streamed. Fetched as a
   * blob (not a bare `window.open(url)`) so the request still carries the
   * Sanctum bearer token; a plain navigation wouldn't. Several browsers
   * (notably Safari) also refuse to open a `data:` URI as a top-level
   * navigation target, which is why this replaced the old base64 JSON
   * endpoint — callers should turn the blob into an object URL and open
   * that instead.
   */
  certificate(id: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/${id}/certificate`, {responseType: 'blob'});
  }
}
