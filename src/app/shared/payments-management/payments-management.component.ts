import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {ActivatedRoute} from '@angular/router';
import {ClubEndpoint} from '../../api/endpoints/club.endpoint';
import {PaymentEndpoint} from '../../api/endpoints/payment.endpoint';
import {ClubResource} from '../../api/models/club.model';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {
  ListPaymentsParams,
  PaymentResource,
  PaymentStatus,
  PaymentSummary,
  PaymentType,
  periodLabel,
} from '../../api/models/payment.model';
import {DATE_LONG} from '../date-formats';
import {PortalHeaderComponent, PortalHeaderDetail} from '../portal-header/portal-header.component';
import {NotificationActions} from '../../store/notification/notification.actions';
import {FORMAT_IMPORTS} from '../shared-imports';
import {selectUser} from '../../store/auth/auth.reducer';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 15, total: 0, last_page: 1};
const EMPTY_SUMMARY: PaymentSummary = {
  total_revenue: 0,
  pending_payments: 0,
  pending_amount: 0,
  this_month: 0,
  revenue_by_type: {club_registration: 0, club_renewal: 0, player_dues: 0},
  revenue_by_month: [],
};

interface RevenueBar {
  period: string;
  amount: number;
  height: number;
  display: string;
}

/**
 * M7 Payments & Transactions — the ledger Super Admin and Financial
 * Secretary both get (full parity, per the Roles table's "Financial
 * Secretary: Full"), shared the same way Clubs/Players/Approvals
 * Management is shared between Super Admin and Secretary. The financial
 * dashboard pass added: search/date-range filtering, a revenue-by-type and
 * by-month breakdown (both honoring the active filters, not filter-blind),
 * a per-payment detail view, and a CSV export of whatever's currently
 * filtered — all backed by the same filtered query server-side
 * (PaymentService::filteredQuery()) so the table, the breakdown, and the
 * export can never disagree about which rows they mean.
 */
@Component({
  selector: 'app-payments-management',
  standalone: true,
  imports: [...FORMAT_IMPORTS, PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        [logoUrl]="isClub() ? myClub()?.logo_url : null"
        [eyebrow]="headerEyebrow()"
        title="Payments & Transactions"
        [count]="meta().total"
        [lede]="isClub() ? 'Registration/renewal fees and player dues for your club, via Paystack.' : 'Club registration/renewal fees and player dues, via Paystack.'"
        [details]="headerDetails()"
      >
        <button
          heroActions
          [class.is-loading]="exporting()"
          type="button"
          class="btn"
          [disabled]="exporting()"
          (click)="exportCsv()"
        >
          {{ exporting() ? 'Exporting…' : 'Export CSV' }}
        </button>
      </app-portal-header>

      <section class="card card--chart">
        <h2>Revenue by month</h2>
        <p class="card__total">{{ formatNaira(totalChartRevenue()) }} over the last 12 months</p>
        <div class="chart" role="img" [attr.aria-label]="'Revenue by month, total ' + formatNaira(totalChartRevenue())">
          @for (point of revenueBars(); track point.period) {
            <div class="chart__col" [attr.data-period]="point.period">
              <span class="chart__bar" [style.height.%]="point.height" [attr.title]="point.display"></span>
              <span class="chart__label">{{ point.period }}</span>
            </div>
          }
        </div>
      </section>

      <div class="toolbar">
        <input
          type="search"
          aria-label="Search by club, payer, or reference"
          placeholder="Search by club, payer, or reference"
          [value]="search()"
          (input)="onSearchInput($event)"
          (keydown.enter)="submitSearch()"
        />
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
        <label class="date-field">
          <span>From</span>
          <input type="date" aria-label="From date" [value]="dateFrom()" (change)="onDateFromChange($event)" />
        </label>
        <label class="date-field">
          <span>To</span>
          <input type="date" aria-label="To date" [value]="dateTo()" (change)="onDateToChange($event)" />
        </label>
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
                <th>Period</th>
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
                  <td class="mono">{{ periodLabel(payment.period) }}</td>
                  <td>
                    <span class="payer-name">{{ payment.payable.name }}</span>
                    <span class="mono">{{ payment.club.name }}</span>
                  </td>
                  <td class="num">{{ formatNaira(payment.amount) }}</td>
                  <td class="cap">{{ payment.method.replace('_', ' ') }}</td>
                  <td class="mono">{{ payment.created_at | date: DATE_LONG }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="payment.status">{{ payment.status }}</span>
                  </td>
                  <td class="right actions">
                    <button type="button" class="ghost" (click)="view(payment)">View</button>
                    @if (payment.status !== 'completed') {
                      <button type="button" class="ghost" [disabled]="actingId() === payment.id" (click)="verify(payment)">
                        Verify payment
                      </button>
                    }
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="8" class="empty">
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

    @if (detailOpen()) {
      @if (detail(); as payment) {
        <div class="modal">
          <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeDetail()"></button>

          <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="payment-detail-title">
            <div class="modal__head">
              <div>
                <h2 id="payment-detail-title">{{ typeLabel(payment.type) }}</h2>
                <p class="modal__meta">{{ formatNaira(payment.amount) }} · {{ periodLabel(payment.period) }}</p>
              </div>
              <button type="button" class="modal__close" aria-label="Close" (click)="closeDetail()">×</button>
            </div>

            <dl class="detail">
              <div>
                <dt>Payer</dt>
                <dd>{{ payment.payable.name }}</dd>
              </div>
              <div>
                <dt>Club</dt>
                <dd>{{ payment.club.name }}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{{ payment.payable.email ?? '—' }}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{{ payment.payable.phone ?? '—' }}</dd>
              </div>
              <div>
                <dt>Method</dt>
                <dd class="cap">{{ payment.method.replace('_', ' ') }}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd>
                  <span class="pill" [attr.data-status]="payment.status">{{ payment.status }}</span>
                </dd>
              </div>
              <div>
                <dt>Reference</dt>
                <dd class="mono">{{ payment.paystack_reference ?? '—' }}</dd>
              </div>
              <div>
                <dt>Date</dt>
                <dd>{{ payment.created_at | date: DATE_LONG }}</dd>
              </div>
              @if (payment.completed_at) {
                <div>
                  <dt>Completed</dt>
                  <dd>{{ payment.completed_at | date: DATE_LONG }}</dd>
                </div>
              }
              @if (payment.confirmed_by) {
                <div>
                  <dt>Confirmed by</dt>
                  <dd>{{ payment.confirmed_by }}</dd>
                </div>
              }
            </dl>

            @if (payment.has_certificate) {
              <button [class.is-loading]="downloadingCertificate()" type="button" class="btn" [disabled]="downloadingCertificate()" (click)="downloadCertificate(payment)">
                {{ downloadingCertificate() ? 'Opening…' : 'View certificate' }}
              </button>
            }
          </div>
        </div>
      }
    }
  `,
  styleUrl: './payments-management.component.scss',
})
export class PaymentsManagementComponent implements OnInit {
  private readonly paymentEndpoint = inject(PaymentEndpoint);
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly store = inject(Store);
  private readonly route = inject(ActivatedRoute);

  private readonly user = this.store.selectSignal(selectUser);
  protected readonly isClub = computed(() => this.user()?.role === 'club');
  protected readonly eyebrow = computed(() => (this.isClub() ? 'Club' : 'Finance'));
  protected readonly myClub = signal<ClubResource | null>(null);

  protected readonly headerEyebrow = computed(() =>
    this.isClub() ? (this.myClub()?.name ?? this.user()?.club?.name ?? 'Your club') : 'Finance',
  );

  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => {
    const data = this.summary();
    const pendingCount = data.pending_payments;
    return [
      {label: 'Total revenue', value: this.formatNaira(data.total_revenue)},
      {
        label: 'Pending',
        value: `${this.formatNaira(data.pending_amount)}${pendingCount ? ` · ${pendingCount} payment${pendingCount === 1 ? '' : 's'}` : ''}`,
      },
      {label: 'This month', value: this.formatNaira(data.this_month)},
      {label: 'Registration fees', value: this.formatNaira(data.revenue_by_type.club_registration)},
      {label: 'Renewal fees', value: this.formatNaira(data.revenue_by_type.club_renewal)},
      {label: 'Player dues', value: this.formatNaira(data.revenue_by_type.player_dues)},
    ];
  });

  protected readonly DATE_LONG = DATE_LONG;
  protected readonly formatNaira = (kobo: number) => `₦${(kobo / 100).toLocaleString('en-NG', {maximumFractionDigits: 0})}`;
  protected readonly periodLabel = periodLabel;

  protected readonly payments = signal<PaymentResource[]>([]);
  protected readonly summary = signal<PaymentSummary>(EMPTY_SUMMARY);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly type = signal<PaymentType | ''>('');
  protected readonly status = signal<PaymentStatus | ''>('');
  protected readonly search = signal('');
  protected readonly dateFrom = signal('');
  protected readonly dateTo = signal('');
  protected readonly actingId = signal<number | null>(null);
  protected readonly exporting = signal(false);

  protected readonly detailOpen = signal(false);
  protected readonly detail = signal<PaymentResource | null>(null);
  protected readonly downloadingCertificate = signal(false);

  protected readonly totalChartRevenue = computed(
    () => this.summary().revenue_by_month.reduce((sum, point) => sum + point.amount, 0),
  );

  protected readonly revenueBars = computed<RevenueBar[]>(() => {
    const points = this.summary().revenue_by_month;
    const max = Math.max(...points.map((point) => point.amount), 1);

    return points.map((point) => ({
      ...point,
      height: Math.max(4, Math.round((point.amount / max) * 100)),
      display: this.formatNaira(point.amount),
    }));
  });

  private page = 1;

  ngOnInit(): void {
    const status = this.route.snapshot.queryParamMap.get('status');
    if (status === 'pending' || status === 'completed' || status === 'failed') this.status.set(status);
    if (this.isClub() && this.user()?.club?.id) {
      this.clubEndpoint.details(this.user()!.club!.id).subscribe({
        next: (club) => this.myClub.set(club),
        error: () => undefined,
      });
    }
    this.load();
  }

  protected typeLabel(type: PaymentType): string {
    return {club_registration: 'Registration', club_renewal: 'Renewal', player_dues: 'Dues', event_fee: 'Event fee'}[type];
  }

  protected onSearchInput(event: Event): void {
    this.search.set((event.target as HTMLInputElement).value);
  }

  protected submitSearch(): void {
    this.goToPage(1);
  }

  protected onTypeChange(event: Event): void {
    this.type.set((event.target as HTMLSelectElement).value as PaymentType | '');
    this.goToPage(1);
  }

  protected onStatusChange(event: Event): void {
    this.status.set((event.target as HTMLSelectElement).value as PaymentStatus | '');
    this.goToPage(1);
  }

  protected onDateFromChange(event: Event): void {
    this.dateFrom.set((event.target as HTMLInputElement).value);
    this.goToPage(1);
  }

  protected onDateToChange(event: Event): void {
    this.dateTo.set((event.target as HTMLInputElement).value);
    this.goToPage(1);
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected view(payment: PaymentResource): void {
    this.detail.set(payment);
    this.detailOpen.set(true);
  }

  protected closeDetail(): void {
    this.detailOpen.set(false);
    this.detail.set(null);
  }

  protected downloadCertificate(payment: PaymentResource): void {
    this.downloadingCertificate.set(true);

    this.paymentEndpoint.certificate(payment.id).subscribe({
      next: (blob) => {
        this.downloadingCertificate.set(false);
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      },
      error: (err) => {
        this.downloadingCertificate.set(false);
        this.notify('error', err.error?.message ?? 'That certificate could not be opened.');
      },
    });
  }

  protected exportCsv(): void {
    this.exporting.set(true);

    this.paymentEndpoint.export(this.currentFilters()).subscribe({
      next: (blob) => {
        this.exporting.set(false);
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `payments-${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
        URL.revokeObjectURL(url);
      },
      error: (err) => {
        this.exporting.set(false);
        this.notify('error', err.error?.message ?? 'That export could not be built.');
      },
    });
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

  private currentFilters(): ListPaymentsParams {
    return {
      type: this.type(),
      status: this.status(),
      search: this.search().trim(),
      date_from: this.dateFrom(),
      date_to: this.dateTo(),
    };
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');

    this.paymentEndpoint.list({...this.currentFilters(), page: this.page}).subscribe({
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

    this.loadSummary();
  }

  private loadSummary(): void {
    this.paymentEndpoint.summary(this.currentFilters()).subscribe((summary) => this.summary.set(summary));
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
