import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {Observable, forkJoin, map, of, switchMap, take, throwError} from 'rxjs';
import {AuthEndpoint} from '../../api/endpoints/auth.endpoint';
import {ClubEndpoint} from '../../api/endpoints/club.endpoint';
import {ClubReport, ClubResource} from '../../api/models/club.model';
import {formatNaira} from '../../api/models/payment.model';
import {PortalHeaderComponent, PortalHeaderDetail} from '../../shared/portal-header/portal-header.component';
import {NAV_IMPORTS} from '../../shared/shared-imports';
import {selectUser} from '../../store/auth/auth.reducer';

interface RevenueBar {
  period: string;
  amount: number;
  height: number;
  display: string;
}

/**
 * A club's own report — its roster, membership pipeline, standing with
 * ABCIN, and its own revenue by month. Scoped server-side to the
 * authenticated club's own data (GET /clubs/{club}/report); unlike the
 * admin Reports page this is real data, not a fixture.
 */
@Component({
  selector: 'app-club-reports',
  standalone: true,
  imports: [...NAV_IMPORTS, PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        [logoUrl]="club()?.logo_url"
        [eyebrow]="club()?.name ?? 'Your club'"
        title="Reports"
        lede="Your own roster, membership pipeline, standing and revenue — nobody else's."
        [details]="headerDetails()"
      >
        <a heroActions class="btn" routerLink="/club/payments">View payments</a>
      </app-portal-header>

      @if (loading()) {
        <p class="muted">Building your report…</p>
      } @else if (loadError()) {
        <section class="card card--error" role="alert">
          <p>{{ loadError() }}</p>
        </section>
      } @else if (report(); as data) {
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
      }
    </section>
  `,
  styleUrl: './club-reports.component.scss',
})
export class ClubReportsComponent implements OnInit {
  private readonly clubEndpoint = inject(ClubEndpoint);
  private readonly authEndpoint = inject(AuthEndpoint);
  private readonly store = inject(Store);

  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly report = signal<ClubReport | null>(null);
  protected readonly club = signal<ClubResource | null>(null);
  protected readonly formatNaira = formatNaira;

  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => {
    const data = this.report();
    return [
      {label: 'Active players', value: data?.players_by_category.active ?? '—'},
      {label: 'Veteran players', value: data?.players_by_category.veteran ?? '—'},
      {label: 'Approved members', value: data?.memberships.approved ?? '—'},
      {label: 'Pending approvals', value: data?.memberships.pending ?? '—'},
      {label: 'Standing', value: data ? (data.standing.in_good_standing ? 'Good standing' : 'Action needed') : '—'},
    ];
  });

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

    this.clubId$()
      .pipe(
        switchMap((clubId) =>
          forkJoin({
            report: this.clubEndpoint.report(clubId),
            club: this.clubEndpoint.details(clubId),
          }),
        ),
      )
      .subscribe({
        next: ({report, club}) => {
          this.report.set(report);
          this.club.set(club);
          this.loading.set(false);
        },
        error: (err) => {
          this.loading.set(false);
          this.loadError.set(err.error?.message ?? 'Check your connection and reload the page.');
        },
      });
  }

  protected standingLabel(reason: string): string {
    return reason === 'registration_unpaid'
      ? "Annual registration fee hasn't been paid yet."
      : reason === 'renewal_overdue'
        ? 'Annual renewal is overdue.'
        : reason;
  }

  /** Mirrors ClubDashboardComponent's own resolver — GET /auth/me is the one endpoint that embeds the club id. */
  private clubId$(): Observable<number> {
    return this.store.select(selectUser).pipe(
      take(1),
      switchMap((user) => {
        if (user?.club?.id) {
          return of(user.club.id);
        }

        return this.authEndpoint.me().pipe(map(({user: account}) => account.club?.id ?? null));
      }),
      switchMap((clubId) =>
        clubId ? of(clubId) : throwError(() => ({error: {message: 'No club is linked to this account yet.'}})),
      ),
    );
  }
}
