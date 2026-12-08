import {Component, HostListener, OnInit, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {PaymentEndpoint} from '../../api/endpoints/payment.endpoint';
import {
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUSES,
  PAYMENT_TYPE_LABELS,
  PaymentMethod,
  PaymentResource,
  PaymentStatus,
  PaymentSummary,
  formatNaira,
} from '../../api/models/payment.model';
import {FORM_IMPORTS} from '../shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

const EMPTY_SUMMARY: PaymentSummary = {
  total_revenue: 0,
  pending_amount: 0,
  pending_count: 0,
  this_month: 0,
};

/**
 * M7 Payments & Transactions — one component mounted twice: at /finance for
 * the Financial Secretary and at /admin/payments for the Super Admin, the same
 * way Clubs Management is shared. Both roles reconcile bank transfers; nothing
 * here is role-gated beyond the route guard.
 *
 * Data comes from PaymentEndpoint, still fixture-backed (see the TODO there).
 */
@Component({
  selector: 'app-payments-ledger',
  standalone: true,
  imports: [...FORM_IMPORTS],
  template: `
    <section class="page">
      <header class="page__head">
        <div>
          <p class="eyebrow">Finance</p>
          <h1>Payments &amp; Transactions</h1>
          <p class="lede">
            Dues and event fees across every club and player. A bank transfer stays pending until
            it is reconciled against the bank statement; a Paystack payment only clears once the
            webhook confirms it.
          </p>
        </div>
        <span class="count">{{ payments().length }} records</span>
      </header>

      <div class="stats">
        <article class="stat">
          <span class="stat__label">Total revenue</span>
          <strong data-stat="revenue">{{ formatNaira(summary().total_revenue) }}</strong>
          <em class="stat__note">Confirmed, all time</em>
        </article>
        <article class="stat stat--pending">
          <span class="stat__label">Pending</span>
          <strong data-stat="pending">{{ formatNaira(summary().pending_amount) }}</strong>
          <em class="stat__note">{{ summary().pending_count }} awaiting reconciliation</em>
        </article>
        <article class="stat">
          <span class="stat__label">This month</span>
          <strong data-stat="month">{{ formatNaira(summary().this_month) }}</strong>
          <em class="stat__note">Confirmed this month</em>
        </article>
      </div>

      <div class="toolbar">
        <input
          type="search"
          aria-label="Search payments"
          placeholder="Search by name, reference or type"
          [value]="search()"
          (input)="onSearchInput($event)"
          (keydown.enter)="load()"
        />
        <select
          aria-label="Filter by status"
          [value]="status()"
          (change)="onStatusChange($event)"
        >
          <option value="">All statuses</option>
          @for (option of statuses; track option) {
            <option [value]="option">{{ option }}</option>
          }
        </select>
        <select
          aria-label="Filter by method"
          [value]="method()"
          (change)="onMethodChange($event)"
        >
          <option value="">All methods</option>
          @for (option of methods; track option) {
            <option [value]="option">{{ methodLabel(option) }}</option>
          }
        </select>
        <button type="button" class="btn" (click)="resetFilters()">Reset</button>
      </div>

      @if (error()) {
        <section class="card card--error" role="alert">
          <h2>Payments could not be loaded</h2>
          <p>{{ error() }}</p>
        </section>
      }

      <section class="card">
        <div class="table-wrap">
          <table class="payments">
            <thead>
              <tr>
                <th>Payer</th>
                <th>Type</th>
                <th class="right">Amount</th>
                <th>Date</th>
                <th>Method</th>
                <th>Status</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (payment of payments(); track payment.id) {
                <tr>
                  <td>
                    <span class="payer">{{ payment.payable_name }}</span>
                    <span class="payer__kind">{{ payment.payable_type }}</span>
                  </td>
                  <td>{{ typeLabel(payment.type) }}</td>
                  <td class="num right">{{ formatNaira(payment.amount) }}</td>
                  <td class="mono">{{ payment.created_at }}</td>
                  <td>{{ methodLabel(payment.method) }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="payment.status">
                      {{ payment.status }}
                    </span>
                  </td>
                  <td class="right actions">
                    @if (payment.status === 'pending' && payment.method === 'bank_transfer') {
                      <button type="button" class="ghost" (click)="askConfirm(payment)">
                        Confirm
                      </button>
                    } @else if (payment.status === 'pending') {
                      <span class="muted">Awaiting Paystack</span>
                    } @else if (payment.reference) {
                      <span class="mono ref">{{ payment.reference }}</span>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="empty">
                    @if (loading()) {
                      Loading payments…
                    } @else {
                      No payments match this filter.
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </section>

      @if (confirmTarget(); as target) {
        <div class="modal">
          <button
            type="button"
            class="modal__scrim"
            aria-label="Close dialog"
            (click)="closeConfirm()"
          ></button>

          <div
            class="modal__panel modal__panel--narrow"
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
          >
            <div class="modal__head">
              <h2 id="confirm-title">Mark this transfer as paid?</h2>
              <button type="button" class="modal__close" aria-label="Close" (click)="closeConfirm()">
                ×
              </button>
            </div>

            <p class="muted">
              {{ formatNaira(target.amount) }} from {{ target.payable_name }} for
              {{ typeLabel(target.type).toLowerCase() }}, reference
              <span class="mono">{{ target.reference }}</span>. Confirm only once the money is in
              the ABCIN account.
            </p>

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeConfirm()">Cancel</button>
              <button
                type="button"
                class="btn btn--primary"
                [disabled]="confirming()"
                (click)="confirm()"
              >
                {{ confirming() ? 'Confirming…' : 'Mark as paid' }}
              </button>
            </div>
          </div>
        </div>
      }
    </section>
  `,
  styleUrl: './payments-ledger.component.scss',
})
export class PaymentsLedgerComponent implements OnInit {
  private readonly endpoint = inject(PaymentEndpoint);
  private readonly store = inject(Store);

  protected readonly payments = signal<PaymentResource[]>([]);
  protected readonly summary = signal<PaymentSummary>(EMPTY_SUMMARY);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly search = signal('');
  protected readonly status = signal<PaymentStatus | ''>('');
  protected readonly method = signal<PaymentMethod | ''>('');

  protected readonly confirmTarget = signal<PaymentResource | null>(null);
  protected readonly confirming = signal(false);

  protected readonly statuses = PAYMENT_STATUSES;
  protected readonly methods: PaymentMethod[] = ['paystack', 'bank_transfer'];
  protected readonly formatNaira = formatNaira;

  ngOnInit(): void {
    this.load();
    this.loadSummary();
  }

  protected typeLabel(type: PaymentResource['type']): string {
    return PAYMENT_TYPE_LABELS[type];
  }

  protected methodLabel(method: PaymentMethod): string {
    return PAYMENT_METHOD_LABELS[method];
  }

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
    this.load();
  }

  protected onStatusChange(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as PaymentStatus | '');
    this.load();
  }

  protected onMethodChange(event: Event): void {
    this.method.set((event.target as HTMLSelectElement).value as PaymentMethod | '');
    this.load();
  }

  protected resetFilters(): void {
    this.search.set('');
    this.status.set('');
    this.method.set('');
    this.load();
  }

  protected askConfirm(payment: PaymentResource): void {
    this.confirmTarget.set(payment);
  }

  protected closeConfirm(): void {
    this.confirmTarget.set(null);
  }

  protected confirm(): void {
    const target = this.confirmTarget();

    if (!target) {
      return;
    }

    this.confirming.set(true);

    this.endpoint.confirm(target.id).subscribe({
      next: (payment) => {
        this.confirming.set(false);
        this.closeConfirm();
        this.payments.update((rows) =>
          rows.map((row) => (row.id === payment.id ? payment : row)),
        );
        this.loadSummary();
        this.notify('success', `${payment.payable_name} marked as paid.`);
      },
      error: (err) => {
        this.confirming.set(false);
        this.notify('error', err.error?.message ?? 'That payment could not be confirmed.');
      },
    });
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.confirmTarget()) {
      this.closeConfirm();
    }
  }

  // Not private: the filter fields call these from the template.
  protected load(): void {
    this.loading.set(true);
    this.error.set('');

    this.endpoint
      .list({search: this.search(), status: this.status(), method: this.method()})
      .subscribe({
        next: (payments) => {
          this.payments.set(payments);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.error.set(err.error?.message ?? 'Check your connection and reload the page.');
        },
      });
  }

  private loadSummary(): void {
    this.endpoint.summary().subscribe({
      next: (summary) => this.summary.set(summary),
    });
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
