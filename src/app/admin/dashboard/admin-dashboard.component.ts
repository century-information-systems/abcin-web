import {DatePipe} from '@angular/common';
import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {Store} from '@ngrx/store';
import {
  AdminDashboardData,
  AdminDashboardEndpoint,
  ChartDistribution,
  ChartOptions,
} from '../../api/endpoints/admin-dashboard.endpoint';
import {AuditLogEndpoint} from '../../api/endpoints/audit-log.endpoint';
import {AuditLogEntryResource, auditActionLabel} from '../../api/models/audit-log.model';
import {formatNaira} from '../../api/models/payment.model';
import {formatLongDay} from '../../shared/date-formats';
import {AbcinChartType, ChartComponent} from '../../shared/chart/chart.component';
import {PortalHeaderComponent} from '../../shared/portal-header/portal-header.component';
import {selectUser} from '../../store/auth/auth.reducer';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [DatePipe, RouterLink, PortalHeaderComponent, ChartComponent],
  template: `
    <div class="dashboard">
      <app-portal-header
        eyebrow="ABCIN administration"
        [title]="'Good to see you, ' + firstName()"
        lede="Your platform at a glance, with the next decisions in view."
      >
        <button heroActions class="btn" type="button" (click)="load()" [disabled]="loading()">Refresh overview</button>
      </app-portal-header>

      @if (data(); as overview) {
        <p class="timestamp">Live figures updated {{ overview.generated_at | date:'d MMM y, HH:mm' }}</p>
        <section class="metrics" aria-label="Platform metrics">
          <a class="metric" routerLink="/admin/clubs"><span>Registered clubs</span><strong>{{ overview.clubs }}</strong><small>View clubs</small></a>
          <a class="metric" routerLink="/admin/players"><span>Registered players</span><strong>{{ overview.players }}</strong><small>View players</small></a>
          <a class="metric" routerLink="/admin/payments"><span>Confirmed this year</span><strong>{{ formatNaira(overview.confirmed_payments_this_year) }}</strong><small>Completed payments</small></a>
          <a class="metric" routerLink="/admin/tournaments"><span>Upcoming tournaments</span><strong>{{ overview.upcoming_tournaments_count }}</strong><small>Published and not ended</small></a>
        </section>

        <div class="main-grid">
          <section class="attention" aria-labelledby="attention-title">
            <div class="section-head"><div><p class="section-kicker">Today’s work</p><h2 id="attention-title">Needs attention</h2></div><span class="attention-total">{{ overview.pending_memberships + overview.pending_players + overview.pending_payments + overview.pending_event_entries }}</span></div>
            <a routerLink="/admin/approvals" [queryParams]="{kind: 'membership'}" class="attention-row"><span><strong>Membership requests</strong><small>Review club membership requests</small></span><b>{{ overview.pending_memberships }}</b></a>
            <a routerLink="/admin/approvals" [queryParams]="{kind: 'player'}" class="attention-row"><span><strong>Player verification</strong><small>Check new player records</small></span><b>{{ overview.pending_players }}</b></a>
            <a routerLink="/admin/payments" [queryParams]="{status: 'pending'}" class="attention-row"><span><strong>Pending payments</strong><small>Paystack payments awaiting completion</small></span><b>{{ overview.pending_payments }}</b></a>
            <a routerLink="/admin/tournaments" class="attention-row"><span><strong>Tournament entries</strong><small>Entries awaiting review</small></span><b>{{ overview.pending_event_entries }}</b></a>
            @if (overview.pending_memberships + overview.pending_players + overview.pending_payments + overview.pending_event_entries === 0) { <p class="all-clear">No pending work in these queues.</p> }
          </section>

          <section class="panel trend" aria-labelledby="trend-title">
            <div class="section-head"><div><h2 id="trend-title">Payment trend</h2><p>Completed payments, last six months</p></div></div>
            <app-chart
              [points]="trendPoints()"
              type="line"
              [height]="220"
              valueLabel="Naira"
              categoryLabel="Month"
              caption="Completed payments over the last six months"
              emptyText="No completed payments in this window."
            />
            <div class="chart-foot">
              <span class="chart-total">Total: <strong>{{ formatNaira(trendTotal()) }}</strong></span>
              <a routerLink="/admin/reports" class="text-link">Open reports</a>
            </div>
          </section>

          <section class="panel breakdown" aria-labelledby="breakdown-title">
            <div class="section-head">
              <div>
                <h2 id="breakdown-title">Breakdown</h2>
                <p>Slice the register however you need to</p>
              </div>
            </div>

            <div class="breakdown-controls">
              <label>
                <span>Show</span>
                <select [value]="metric()" (change)="onMetricChange($event)">
                  @for (option of options()?.metrics ?? []; track option.value) {
                    <option [value]="option.value">{{ option.label }}</option>
                  }
                </select>
              </label>
              <label>
                <span>Grouped by</span>
                <select [value]="groupBy()" (change)="onGroupByChange($event)">
                  @for (option of availableGroupings(); track option.value) {
                    <option [value]="option.value">{{ option.label }}</option>
                  }
                </select>
              </label>
              <label>
                <span>As</span>
                <select [value]="chartType()" (change)="onChartTypeChange($event)">
                  <option value="bar">Bars</option>
                  <option value="doughnut">Doughnut</option>
                  <option value="line">Line</option>
                </select>
              </label>
            </div>

            @if (breakdownError()) {
              <p class="breakdown-error" role="alert">{{ breakdownError() }}</p>
            } @else {
              <app-chart
                [points]="breakdown()?.rows ?? []"
                [type]="chartType()"
                [horizontal]="chartType() === 'bar' && (breakdown()?.rows?.length ?? 0) > 6"
                [height]="300"
                [valueLabel]="metricLabel()"
                [categoryLabel]="breakdown()?.label ?? ''"
                [caption]="metricLabel() + ' by ' + (breakdown()?.label ?? '')"
                emptyText="No data for this combination yet."
              />
            }
          </section>
        </div>

        <div class="lower-grid">
          <section class="panel" aria-labelledby="tournament-title">
            <div class="section-head"><div><h2 id="tournament-title">On the calendar</h2><p>Published tournaments still ahead</p></div><a routerLink="/admin/tournaments" class="text-link">All tournaments</a></div>
            @for (event of overview.upcoming_tournaments; track event.id) {
              <a class="event" routerLink="/admin/tournaments"><span class="event-date">{{ formatDate(event.start_date) }}</span><span><strong>{{ event.name }}</strong><small>{{ event.venue }}</small></span></a>
            } @empty { <p class="empty">No upcoming tournaments. View tournaments to prepare the next event.</p> }
          </section>
          <section class="panel" aria-labelledby="activity-title">
            <div class="section-head"><div><h2 id="activity-title">Recent activity</h2><p>Platform actions at a glance</p></div><span class="preview">Preview data</span></div>
            @for (entry of activity(); track entry.id) {
              <div class="activity"><span class="activity-dot"></span><span><strong>{{ auditActionLabel(entry.action) }}</strong><small>{{ entry.subject_label }}</small><small>{{ entry.actor_name }} · {{ entry.created_at | date:'d MMM, HH:mm' }}</small></span></div>
            } @empty { <p class="empty">No recent activity to show.</p> }
            <a routerLink="/admin/audit-logs" class="text-link">Open audit log</a>
          </section>
        </div>
      } @else if (loading()) {
        <div class="state" role="status">Loading the platform overview…</div>
      } @else {
        <div class="state" role="alert">The live overview could not be loaded. <button type="button" (click)="load()">Try again</button></div>
      }
    </div>
  `,
  styleUrl: './admin-dashboard.component.scss',
})
export class AdminDashboardComponent implements OnInit {
  private readonly endpoint = inject(AdminDashboardEndpoint);
  private readonly audit = inject(AuditLogEndpoint);
  private readonly user = inject(Store).selectSignal(selectUser);
  protected readonly data = signal<AdminDashboardData | null>(null);
  protected readonly activity = signal<AuditLogEntryResource[]>([]);
  protected readonly loading = signal(false);
  // Naira, not kobo: the axis and tooltips read in the unit a person uses.
  protected readonly trendPoints = computed(() =>
    (this.data()?.payment_trend ?? []).map((point) => ({label: point.label, count: point.total / 100})),
  );

  protected readonly options = signal<ChartOptions | null>(null);
  protected readonly breakdown = signal<ChartDistribution | null>(null);
  protected readonly breakdownError = signal('');
  protected readonly metric = signal('players');
  protected readonly groupBy = signal('state');
  protected readonly chartType = signal<AbcinChartType>('bar');

  /** Clubs have no gender or category, so the axis list depends on the metric. */
  protected readonly availableGroupings = computed(() =>
    (this.options()?.groupings ?? []).filter((grouping) => grouping.metrics.includes(this.metric())),
  );

  protected readonly metricLabel = computed(
    () => this.options()?.metrics.find((option) => option.value === this.metric())?.label ?? 'Count',
  );
  protected readonly trendTotal = computed(() =>
    (this.data()?.payment_trend ?? []).reduce((sum, point) => sum + point.total, 0),
  );
  protected readonly formatNaira = formatNaira;
  protected readonly formatDate = formatLongDay;
  protected readonly auditActionLabel = auditActionLabel;
  protected compactNaira(kobo: number): string {
    const naira = kobo / 100;
    if (naira >= 1_000_000) return `₦${(naira / 1_000_000).toFixed(1).replace(/\.0$/, '')}m`;
    if (naira >= 1_000) return `₦${Math.round(naira / 1_000)}k`;
    return `₦${naira.toLocaleString('en-NG')}`;
  }
  protected firstName(): string { return this.user()?.name?.trim().split(/\s+/)[0] || 'Admin'; }
  protected onMetricChange(event: Event): void {
    this.metric.set((event.target as HTMLSelectElement).value);
    // The chosen axis may not apply to the new metric (clubs have no gender),
    // so fall back to the first one that does rather than sending a pair the
    // API will refuse.
    if (!this.availableGroupings().some((grouping) => grouping.value === this.groupBy())) {
      this.groupBy.set(this.availableGroupings()[0]?.value ?? 'state');
    }
    this.loadBreakdown();
  }

  protected onGroupByChange(event: Event): void {
    this.groupBy.set((event.target as HTMLSelectElement).value);
    this.loadBreakdown();
  }

  protected onChartTypeChange(event: Event): void {
    this.chartType.set((event.target as HTMLSelectElement).value as AbcinChartType);
  }

  private loadBreakdown(): void {
    this.breakdownError.set('');
    this.endpoint.chart(this.metric(), this.groupBy()).subscribe({
      next: data => this.breakdown.set(data),
      error: err => this.breakdownError.set(err.error?.message ?? 'Could not load this breakdown.'),
    });
  }

  ngOnInit(): void {
    this.load();
    this.audit.recent(3).subscribe({next: entries => this.activity.set(entries.data)});
    this.endpoint.chartOptions().subscribe({next: options => this.options.set(options)});
    this.loadBreakdown();
  }
  protected load(): void {
    this.loading.set(true);
    this.endpoint.summary().subscribe({next: data => { this.data.set(data); this.loading.set(false); }, error: () => this.loading.set(false)});
  }
}
