import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {ActivatedRoute} from '@angular/router';
import {PaymentEndpoint} from '../../api/endpoints/payment.endpoint';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {ListPaymentsParams, PaymentResource, PaymentStatus, PaymentSummary, PaymentType} from '../../api/models/payment.model';
import {DATE_LONG} from '../date-formats';
import {NotificationActions} from '../../store/notification/notification.actions';
import {FORMAT_IMPORTS} from '../shared-imports';
import {selectUser} from '../../store/auth/auth.reducer';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 15, total: 0, last_page: 1};
const EMPTY_SUMMARY: PaymentSummary = {total_revenue: 0, pending_payments: 0, this_month: 0};

/**
 * M7 Payments & Transactions — the ledger Super Admin and Financial
 * Secretary both get (full parity, per the Roles table's "Financial
 * Secretary: Full"), shared the same way Clubs/Players/Approvals
 * Management is shared between Super Admin and Secretary.
 */
@Component({
  selector: 'app-payments-management',
  standalone: true,
  imports: [...FORMAT_IMPORTS],
  template: `
    <section class="page">
      <header class="page__head">
        <div>
          <p class="eyebrow">{{ eyebrow() }}</p>
          <h1>Payments &amp; Transactions</h1>
          <p class="lede">
            @if (isClub()) {
              Your club's registration/renewal fees and player dues, via Paystack.
            } @else {
              Club registration/renewal fees and player dues, via Paystack.
            }
          </p>
        </div>
        <span class="count">{{ meta().total }} payments</span>
      </header>

      <div class="stats">
        <article class="stat">
          <span class="stat__label">Total revenue</span>
          <strong>{{ summary().total_revenue / 100 | currency: 'NGN' : '₦' : '1.0-0' }}</strong>
        </article>
        <article class="stat">
          <span class="stat__label">Pending payments</span>
          <strong>{{ summary().pending_payments }}</strong>
        </article>
        <article class="stat">
          <span class="stat__label">This month</span>
          <strong>{{ summary().this_month / 100 | currency: 'NGN' : '₦' : '1.0-0' }}</strong>
        </article>
      </div>

      <div class="toolbar">
        <select aria-label="Filter by type" [value]="type()" (change)="onTypeChange($event)">
          <option value="">All types</option>
          <option value="club_registration">Club registration</option>
          <option value="club_renewal">Club renewal</option>
          <option value="player_dues">Player dues</option>
        </select>
        <select aria-label="Filter by status" [value]="status()" (change)="onStatusChange($event)">
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="completed">Completed</option>
          <option value="failed">Failed</option>
        </select>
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
                <th>Type</th>
                <th>Details</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Date</th>
                <th>Status</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (payment of payments(); track payment.id) {
                <tr>
                  <td class="cap">{{ typeLabel(payment.type) }}</td>
                  <td>
                    <span class="payer-name">{{ payment.payable.name }}</span>
                    <span class="mono">{{ payment.club.name }}</span>
                  </td>
                  <td class="num">{{ payment.amount / 100 | currency: 'NGN' : '₦' : '1.0-0' }}</td>
                  <td class="cap">{{ payment.method.replace('_', ' ') }}</td>
                  <td class="mono">{{ payment.created_at | date: DATE_LONG }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="payment.status">{{ payment.status }}</span>
                  </td>
                  <td class="right actions">
                    @if (payment.status !== 'completed') {
                      <button type="button" class="ghost" [disabled]="actingId() === payment.id" (click)="verify(payment)">
                        Verify payment
                      </button>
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

        <footer class="pager">
          <button
            type="button"
            class="btn btn--sm"
            [disabled]="loading() || meta().current_page <= 1"
            (click)="goToPage(meta().current_page - 1)"
          >
            Previous
          </button>
          <span>Page {{ meta().current_page }} of {{ meta().last_page }}</span>
          <button
            type="button"
            class="btn btn--sm"
            [disabled]="loading() || meta().current_page >= meta().last_page"
            (click)="goToPage(meta().current_page + 1)"
          >
            Next
          </button>
        </footer>
      </section>
    </section>
  `,
  styleUrl: './payments-management.component.scss',
})
export class PaymentsManagementComponent implements OnInit {
  private readonly paymentEndpoint = inject(PaymentEndpoint);
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);

  private readonly user = this.store.selectSignal(selectUser);
  protected readonly isClub = computed(() => this.user()?.role === 'club');
  protected readonly eyebrow = computed(() => (this.isClub() ? 'Club' : 'Finance'));

  protected readonly DATE_LONG = DATE_LONG;
  protected readonly payments = signal<PaymentResource[]>([]);
  protected readonly summary = signal<PaymentSummary>(EMPTY_SUMMARY);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly type = signal<PaymentType | ''>('');
  protected readonly status = signal<PaymentStatus | ''>('');
  protected readonly actingId = signal<number | null>(null);

  private page = 1;

  ngOnInit(): void {
    const status = this.route.snapshot.queryParamMap.get('status');
    if (status === 'pending' || status === 'completed' || status === 'failed') this.status.set(status);
    this.loadSummary();
    this.load();
  }

  protected typeLabel(type: PaymentType): string {
    return {club_registration: 'Registration', club_renewal: 'Renewal', player_dues: 'Dues', event_fee: 'Event fee'}[type];
  }

  protected onTypeChange(event: Event): void {
    this.type.set((event.target as HTMLSelectElement).value as PaymentType | '');
    this.goToPage(1);
  }

  protected onStatusChange(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as PaymentStatus | '');
    this.goToPage(1);
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected verify(payment: PaymentResource): void {
    this.actingId.set(payment.id);

    this.paymentEndpoint.verify(payment.id).subscribe({
      next: (updated) => {
        this.payments.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
        this.actingId.set(null);
        this.notify(updated.status === 'completed' ? 'success' : 'info', `Payment ${updated.status}.`);
        this.loadSummary();
      },
      error: (err) => {
        this.actingId.set(null);
        this.notify('error', err.error?.message ?? 'That payment could not be checked.');
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');

    const params: ListPaymentsParams = {type: this.type(), status: this.status(), page: this.page};

    this.paymentEndpoint.list(params).subscribe({
      next: ({data, meta}) => {
        this.payments.set(data);
        this.meta.set(meta);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.message ?? 'Check your connection and reload the page.');
      },
    });
  }

  private loadSummary(): void {
    this.paymentEndpoint.summary().subscribe((summary) => this.summary.set(summary));
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
