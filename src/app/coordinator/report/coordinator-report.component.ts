import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {CoordinatorEndpoint} from '../../api/endpoints/coordinator.endpoint';
import {ZoneReport} from '../../api/models/coordinator.model';
import {formatNaira} from '../../api/models/payment.model';

interface RevenueBar {
  period: string;
  amount: number;
  height: number;
  display: string;
}

/**
 * A Coordinator's own report — same shape as ClubReportsComponent, but
 * aggregated across every club in its zone (GET /coordinators/me/report),
 * plus a small per-club directory so the coordinator can see which of its
 * clubs stand where.
 */
@Component({
  selector: 'app-coordinator-report',
  standalone: true,
  imports: [],
  template: `
    <section class="page">
      <header class="page__head">
        <p class="eyebrow">Coordinator</p>
        <h1>Zonal Report</h1>
        <p class="lede">Roster, membership pipeline and revenue across every club in your zone.</p>
      </header>

      @if (loading()) {
        <p class="muted">Building your report…</p>
      } @else if (loadError()) {
        <section class="card card--error" role="alert">
          <p>{{ loadError() }}</p>
        </section>
      } @else if (report(); as data) {
        <div class="tiles">
          <article class="tile">
            <p class="tile__label">Clubs in zone</p>
            <strong class="tile__value">{{ data.clubs_count }}</strong>
          </article>
          <article class="tile">
            <p class="tile__label">Active players</p>
            <strong class="tile__value">{{ data.players_by_category.active }}</strong>
          </article>
          <article class="tile">
            <p class="tile__label">Veteran players</p>
            <strong class="tile__value">{{ data.players_by_category.veteran }}</strong>
          </article>
          <article class="tile">
            <p class="tile__label">Approved members</p>
            <strong class="tile__value">{{ data.memberships.approved }}</strong>
          </article>
          <article class="tile">
            <p class="tile__label">Pending approvals</p>
            <strong class="tile__value">{{ data.memberships.pending }}</strong>
          </article>
        </div>

        <section class="card card--wide">
          <h2>Revenue by month</h2>
          <p class="card__total">{{ formatNaira(totalRevenue()) }} over the last 12 months</p>
          <div class="chart" role="img" [attr.aria-label]="'Revenue by month, total ' + formatNaira(totalRevenue())">
            @for (point of revenueBars(); track point.period) {
              <div class="chart__col" [attr.data-period]="point.period">
                <span class="chart__bar" [style.height.%]="point.height" [attr.title]="point.display"></span>
                <span class="chart__label">{{ point.period }}</span>
              </div>
            }
          </div>
        </section>

        <section class="card">
          <h2>Clubs in this zone</h2>
          <div class="table-wrap">
            <table class="clubs">
              <thead>
                <tr>
                  <th>Club</th>
                  <th>State</th>
                  <th>Status</th>
                  <th>Standing</th>
                </tr>
              </thead>
              <tbody>
                @for (club of data.clubs; track club.id) {
                  <tr>
                    <td>{{ club.name }}</td>
                    <td>{{ club.state }}</td>
                    <td class="cap">{{ club.status }}</td>
                    <td>
                      <span class="pill" [attr.data-tone]="club.in_good_standing ? 'good' : 'warn'">
                        {{ club.in_good_standing ? 'Good standing' : 'Action needed' }}
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="4" class="empty">No clubs in this zone yet.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </section>
      }
    </section>
  `,
  styleUrl: './coordinator-report.component.scss',
})
export class CoordinatorReportComponent implements OnInit {
  private readonly coordinatorEndpoint = inject(CoordinatorEndpoint);

  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly report = signal<ZoneReport | null>(null);
  protected readonly formatNaira = formatNaira;

  protected readonly totalRevenue = computed(
    () => this.report()?.revenue_by_month.reduce((sum, point) => sum + point.amount, 0) ?? 0,
  );

  protected readonly revenueBars = computed<RevenueBar[]>(() => {
    const points = this.report()?.revenue_by_month ?? [];
    const max = Math.max(...points.map((point) => point.amount), 1);

    return points.map((point) => ({
      ...point,
      height: Math.max(4, Math.round((point.amount / max) * 100)),
      display: formatNaira(point.amount),
    }));
  });

  ngOnInit(): void {
    this.loading.set(true);

    this.coordinatorEndpoint.myReport().subscribe({
      next: (report) => {
        this.report.set(report);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.loadError.set(err.error?.message ?? 'Check your connection and reload the page.');
      },
    });
  }
}
