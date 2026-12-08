import {Injectable, inject} from '@angular/core';
import {Observable, delay, of, throwError} from 'rxjs';
import {
  InitializePaymentDto,
  ListPaymentsParams,
  PaymentResource,
  PaymentSummary,
  PaystackInit,
} from '../models/payment.model';
import {AuditLogEndpoint} from './audit-log.endpoint';
import {NotificationEndpoint} from './notification.endpoint';

/**
 * M7 payments. abcin-api has no payments table or Paystack wiring yet, so this
 * endpoint runs on an in-memory store and both pages are demonstrable today.
 *
 * TODO(M7-backend): swap each body for the documented call —
 * GET /payments, GET /payments/summary, POST /payments (bank transfer),
 * POST /payments/paystack/initialize and PATCH /payments/{id}/confirm.
 * Two rules from the plan must survive the swap: amounts stay integer kobo,
 * and a Paystack payment only flips to completed when the webhook verifies it
 * (POST /payments/paystack/webhook), never on the redirect back.
 */
const LATENCY_MS = 220;

let nextId = 9;

/** Amounts are kobo: ₦25,000.00 is 2_500_000. */
let store: PaymentResource[] = [
  {
    id: 8,
    payable_type: 'club',
    payable_name: 'Lagos Badminton Club',
    type: 'monthly_dues',
    amount: 2_500_000,
    method: 'paystack',
    status: 'completed',
    reference: 'PSK-7821-4410',
    created_at: '2026-12-06',
  },
  {
    id: 7,
    payable_type: 'club',
    payable_name: 'Abuja Smashers',
    type: 'event_fee',
    amount: 7_500_000,
    method: 'bank_transfer',
    status: 'pending',
    reference: 'BNK-2318-9007',
    created_at: '2026-12-05',
  },
  {
    id: 6,
    payable_type: 'club',
    payable_name: 'Port Harcourt Shuttlers',
    type: 'monthly_dues',
    amount: 2_500_000,
    method: 'paystack',
    status: 'completed',
    reference: 'PSK-6650-1188',
    created_at: '2026-12-04',
  },
  {
    id: 5,
    payable_type: 'player',
    payable_name: 'Chidi Okafor',
    type: 'monthly_dues',
    amount: 500_000,
    method: 'bank_transfer',
    status: 'completed',
    reference: 'BNK-5521-7734',
    created_at: '2026-12-03',
  },
  {
    id: 4,
    payable_type: 'club',
    payable_name: 'Kano Wings',
    type: 'event_fee',
    amount: 7_500_000,
    method: 'paystack',
    status: 'failed',
    reference: 'PSK-3390-2214',
    created_at: '2026-12-02',
  },
  {
    id: 3,
    payable_type: 'club',
    payable_name: 'Ibadan Racquets',
    type: 'monthly_dues',
    amount: 2_500_000,
    method: 'bank_transfer',
    status: 'pending',
    reference: 'BNK-1187-4420',
    created_at: '2026-12-01',
  },
  {
    id: 2,
    payable_type: 'player',
    payable_name: 'Aisha Bello',
    type: 'monthly_dues',
    amount: 500_000,
    method: 'paystack',
    status: 'completed',
    reference: 'PSK-2094-8813',
    created_at: '2026-11-28',
  },
];

/** Stand-in for the payer name the real API reads off the token. */
function defaultNameFor(payable: PaymentResource['payable_type']): string {
  return payable === 'club' ? 'Lagos Badminton Club' : 'Chidi Okafor';
}

function makeReference(prefix: 'PSK' | 'BNK'): string {
  const a = Math.floor(1000 + Math.random() * 9000);
  const b = Math.floor(1000 + Math.random() * 9000);

  return `${prefix}-${a}-${b}`;
}

function summarise(): PaymentSummary {
  const sum = (rows: PaymentResource[]): number =>
    rows.reduce((total, payment) => total + payment.amount, 0);

  const completed = store.filter((payment) => payment.status === 'completed');
  const pending = store.filter((payment) => payment.status === 'pending');

  return {
    total_revenue: sum(completed),
    pending_amount: sum(pending),
    pending_count: pending.length,
    this_month: sum(completed.filter((payment) => payment.created_at.startsWith('2026-12'))),
  };
}

@Injectable({providedIn: 'root'})
export class PaymentEndpoint {
  private readonly audit = inject(AuditLogEndpoint);
  private readonly notifications = inject(NotificationEndpoint);

  /** GET /payments — the ledger, newest first, filtered. */
  list(params: ListPaymentsParams = {}): Observable<PaymentResource[]> {
    const term = (params.search ?? '').trim().toLowerCase();

    const matches = store
      .filter((payment) => {
        const statusMatch = !params.status || payment.status === params.status;
        const methodMatch = !params.method || payment.method === params.method;
        const termMatch =
          !term ||
          [payment.payable_name, payment.reference ?? '', payment.type]
            .join(' ')
            .toLowerCase()
            .includes(term);

        return statusMatch && methodMatch && termMatch;
      })
      .sort((a, b) => b.id - a.id);

    return of(matches.map((payment) => ({...payment}))).pipe(delay(LATENCY_MS));
  }

  /** GET /payments/summary — the three stat tiles. */
  summary(): Observable<PaymentSummary> {
    return of(summarise()).pipe(delay(LATENCY_MS));
  }

  /**
   * POST /payments/paystack/initialize — the API opens the transaction with
   * Paystack and returns the hosted checkout URL. The record it writes stays
   * pending until the webhook confirms it.
   */
  initializePaystack(dto: InitializePaymentDto): Observable<PaystackInit> {
    if (dto.amount < 100) {
      return throwError(() => ({
        error: {message: 'The amount must be at least ₦1.00.'},
      })).pipe(delay(LATENCY_MS));
    }

    const reference = makeReference('PSK');

    const created: PaymentResource = {
      id: nextId++,
      payable_type: dto.payable_type,
      payable_name: dto.payable_name ?? defaultNameFor(dto.payable_type),
      type: dto.type,
      amount: dto.amount,
      method: 'paystack',
      status: 'pending',
      reference,
      created_at: new Date().toISOString().slice(0, 10),
    };

    store = [created, ...store];

    // The fixture cannot leave the app for Paystack's hosted checkout, so the
    // URL is carried back for display only.
    return of({
      authorization_url: `https://checkout.paystack.com/${reference.toLowerCase()}`,
      reference,
    }).pipe(delay(LATENCY_MS));
  }

  /** POST /payments with method bank_transfer — a pending record to reconcile. */
  createBankTransfer(dto: InitializePaymentDto): Observable<PaymentResource> {
    const created: PaymentResource = {
      id: nextId++,
      payable_type: dto.payable_type,
      payable_name: dto.payable_name ?? defaultNameFor(dto.payable_type),
      type: dto.type,
      amount: dto.amount,
      method: 'bank_transfer',
      status: 'pending',
      reference: makeReference('BNK'),
      created_at: new Date().toISOString().slice(0, 10),
    };

    store = [created, ...store];

    this.audit.record({
      action: 'payment.logged',
      subject_type: 'payment',
      subject_id: created.id,
      subject_label: `Bank transfer ₦${(created.amount / 100).toLocaleString('en-NG')} logged for ${created.payable_name}`,
      metadata: {reference: created.reference, method: created.method},
    });
    this.notifications.push({
      audiences: ['finance', 'admin'],
      title: 'Bank transfer to reconcile',
      body: `${created.payable_name} logged a ₦${(created.amount / 100).toLocaleString('en-NG')} transfer (${created.reference}).`,
      href: '/finance',
    });

    return of({...created}).pipe(delay(LATENCY_MS));
  }

  /**
   * PATCH /payments/{id}/confirm — the Financial Secretary (or Super Admin)
   * reconciles a transfer against the bank statement and marks it completed.
   */
  confirm(id: number): Observable<PaymentResource> {
    const found = store.find((payment) => payment.id === id);

    if (!found) {
      return throwError(() => ({error: {message: 'That payment no longer exists.'}})).pipe(
        delay(LATENCY_MS),
      );
    }

    if (found.status !== 'pending') {
      return throwError(() => ({
        error: {message: 'Only a pending payment can be confirmed.'},
      })).pipe(delay(LATENCY_MS));
    }

    const confirmed: PaymentResource = {...found, status: 'completed'};

    store = store.map((payment) => (payment.id === id ? confirmed : payment));

    this.audit.record({
      action: 'payment.confirmed',
      subject_type: 'payment',
      subject_id: confirmed.id,
      subject_label: `Bank transfer ₦${(confirmed.amount / 100).toLocaleString('en-NG')} confirmed for ${confirmed.payable_name}`,
      metadata: {reference: confirmed.reference, from: found.status, to: confirmed.status},
    });
    this.notifications.push({
      audiences: ['finance', 'admin', confirmed.payable_type === 'club' ? 'club' : 'player'],
      title: 'Payment confirmed',
      body: `Your ₦${(confirmed.amount / 100).toLocaleString('en-NG')} transfer has been confirmed. Thank you.`,
      href: confirmed.payable_type === 'club' ? '/club/dues' : '/player/dues',
    });

    return of({...confirmed}).pipe(delay(LATENCY_MS));
  }
}
