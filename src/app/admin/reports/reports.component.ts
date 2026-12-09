import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {AuditLogEndpoint} from '../../api/endpoints/audit-log.endpoint';
import {ReportEndpoint} from '../../api/endpoints/report.endpoint';
import {AuditLogEntryResource, auditActionLabel} from '../../api/models/audit-log.model';
import {formatNaira} from '../../api/models/payment.model';
import {ReportBreakdownRow, ReportSeriesPoint, ReportsResource, shareOf} from '../../api/models/report.model';
import {NAV_IMPORTS, TABLE_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

interface BreakdownCard {
  key: string;
  title: string;
  rows: (ReportBreakdownRow & {pct: number})[];
}

interface RevenueBar extends ReportSeriesPoint {
  height: number;
  display: string;
}

/**
 * M11 Reports & Analytics. One aggregate payload feeds the tiles and every
 * breakdown; the audit trail supplies the "recent activity" strip so the two
 * screens agree on what just happened.
 *
 * TODO(M11-backend): GET /admin/reports?months= (see ReportEndpoint).
 */
@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [...NAV_IMPORTS, ...TABLE_IMPORTS],
  template: `
    <section class="page">
      <header class="page__head">
        <div>
          <p class="eyebrow">Administration</p>
          <h1>Reports &amp; Analytics</h1>
          <p class="lede">
            Platform-wide counts for clubs, players, revenue and tournaments. Figures are read-only
            aggregates — they update as the portals change, never from here.
          </p>
        </div>

        <div class="page__actions">
          <div class="periods" role="group" aria-label="Reporting window">
            @for (option of windows; track option) {
              <button
                type="button"
                class="period"
                [class.is-active]="months() === option"
                [attr.data-period-months]="option"
                (click)="setMonths(option)"
              >
                {{ option }} months
              </button>
            }
          </div>
        </div>
      </header>

      @if (loading()) {
        <p class="muted">Building the report…</p>
      } @else if (reports(); as data) {
        <p class="stamp">As of {{ data.generated_at | date: 'd MMM y, HH:mm' }}</p>

        <div class="tiles">
          @for (tile of data.tiles; track tile.key) {
            <article class="tile" [attr.data-tile]="tile.key" [attr.data-tone]="tile.tone">
              <p class="tile__label">{{ tile.label }}</p>
              <strong class="tile__value">{{ tile.display }}</strong>
              <p class="tile__hint">{{ tile.hint }}</p>
            </article>
          }
        </div>

        <div class="grid">
          @for (card of breakdowns(); track card.key) {
            <section class="card" [attr.data-breakdown]="card.key">
              <h2>{{ card.title }}</h2>
              <ul class="bars">
                @for (row of card.rows; track row.label) {
                  <li class="bar" [attr.data-row]="row.label">
                    <div class="bar__top">
                      <span class="bar__label">{{ row.label }}</span>
                      <span class="bar__count">{{ row.count }}</span>
                    </div>
                    <div class="bar__track">
                      <span class="bar__fill" [style.width.%]="row.pct"></span>
                    </div>
                  </li>
                }
              </ul>
            </section>
          }

          <section class="card card--wide" data-breakdown="revenue_by_period">
            <h2>{{ data.revenue_by_period.title }}</h2>
            <p class="card__total">{{ formatNaira(data.revenue_by_period.total) }} confirmed</p>
            <div class="chart" role="img" [attr.aria-label]="'Revenue by month, total ' + formatNaira(data.revenue_by_period.total)">
              @for (point of revenueBars(); track point.period) {
                <div class="chart__col" [attr.data-period]="point.period">
                  <span class="chart__bar" [style.height.%]="point.height" [attr.title]="point.display"></span>
                  <span class="chart__label">{{ point.period }}</span>
                </div>
              }
            </div>
          </section>
        </div>

        <section class="card" data-breakdown="recent_activity">
          <header class="card__head">
            <h2>Recent activity</h2>
            <a class="card__link" routerLink="/admin/audit-logs">Full audit trail →</a>
          </header>
          <ul class="activity">
            @for (entry of recent(); track entry.id) {
              <li class="activity__row" [attr.data-activity]="entry.id">
                <span class="pill" [attr.data-action]="entry.action">{{ auditActionLabel(entry.action) }}</span>
                <span class="activity__label">{{ entry.subject_label }}</span>
                <span class="activity__meta">{{ entry.actor_name }} · {{ entry.created_at | date: 'd MMM, HH:mm' }}</span>
              </li>
            }
          </ul>
        </section>
      }
    </section>
  `,
  styleUrl: './reports.component.scss',
})
export class ReportsComponent implements OnInit {
  private readonly endpoint = inject(ReportEndpoint);
  private readonly audit = inject(AuditLogEndpoint);
  private readonly store = inject(Store);

  protected readonly windows = [6, 12] as const;
  protected readonly months = signal<number>(6);
  protected readonly loading = signal(true);
  protected readonly reports = signal<ReportsResource | null>(null);
  protected readonly recent = signal<AuditLogEntryResource[]>([]);
  protected readonly formatNaira = formatNaira;
  protected readonly auditActionLabel = auditActionLabel;

  protected readonly breakdowns = computed<BreakdownCard[]>(() => {
    const data = this.reports();

    if (!data) {
      return [];
    }

    return [data.clubs_by_status, data.players_by_category, data.tournaments_by_status].map(
      (breakdown) => ({
        key: breakdown.key,
        title: breakdown.title,
        rows: breakdown.rows.map((row) => ({...row, pct: shareOf(breakdown.rows, row.count)})),
      }),
    );
  });

  /** Vertical bars scaled to the biggest month in the window. */
  protected readonly revenueBars = computed<RevenueBar[]>(() => {
    const series = this.reports()?.revenue_by_period;

    if (!series) {
      return [];
    }

    const max = Math.max(...series.points.map((point) => point.amount), 1);

    return series.points.map((point) => ({
      ...point,
      height: Math.max(4, Math.round((point.amount / max) * 100)),
      display: formatNaira(point.amount),
    }));
  });

  ngOnInit(): void {
    this.load();
    this.audit.recent(5).subscribe(({data}) => this.recent.set(data));
  }

  protected setMonths(months: number): void {
    if (months === this.months()) {
      return;
    }

    this.months.set(months);
    this.load();
  }

  private load(): void {
    this.loading.set(true);

    this.endpoint.summary(this.months()).subscribe({
      next: ({data}) => {
        this.reports.set(data);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.store.dispatch(
          NotificationActions.show({
            level: 'error',
            message: err.error?.message ?? 'The report could not be built.',
          }),
        );
      },
    });
  }
}
