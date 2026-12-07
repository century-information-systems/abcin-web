import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {ListPaymentsParams, PaymentResource, PaymentSummary, PaymentType} from '../models/payment.model';

/**
 * M7 payment endpoints on abcin-api. `club_id` is required when
 * type === 'player_dues' (which club's due this is) and ignored for the two
 * club-paid types, where the backend resolves the payer's own club.
 */
@Injectable({providedIn: 'root'})
export class PaymentEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/payments`;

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

  /** GET /payments/summary */
  summary(): Observable<PaymentSummary> {
    return this.http.get<ApiEnvelope<PaymentSummary>>(`${this.baseUrl}/summary`).pipe(map((res) => res.data!));
  }

  /** GET /payments/{id} — polled after a Paystack redirect. */
  details(id: number): Observable<PaymentResource> {
    return this.http.get<ApiEnvelope<PaymentResource>>(`${this.baseUrl}/${id}`).pipe(map((res) => res.data!));
  }

  /** POST /payments — bank transfer. */
  createBankTransfer(type: PaymentType, clubId?: number): Observable<PaymentResource> {
    return this.http
      .post<ApiEnvelope<PaymentResource>>(this.baseUrl, {type, club_id: clubId})
      .pipe(map((res) => res.data!));
  }

  /** POST /payments/paystack/initialize */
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

  /** PATCH /payments/{id}/confirm — bank-transfer reconciliation. */
  confirm(id: number): Observable<PaymentResource> {
    return this.http.patch<ApiEnvelope<PaymentResource>>(`${this.baseUrl}/${id}/confirm`, {}).pipe(map((res) => res.data!));
  }
}
