import {DatePipe} from '@angular/common';
import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {RouterLink} from '@angular/router';
import {Store} from '@ngrx/store';
import {AdminDashboardData, AdminDashboardEndpoint} from '../../api/endpoints/admin-dashboard.endpoint';
import {AuditLogEndpoint} from '../../api/endpoints/audit-log.endpoint';
import {AuditLogEntryResource, auditActionLabel} from '../../api/models/audit-log.model';
import {formatNaira} from '../../api/models/payment.model';
import {formatLongDay} from '../../shared/date-formats';
import {PortalHeaderComponent} from '../../shared/portal-header/portal-header.component';
import {selectUser} from '../../store/auth/auth.reducer';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [DatePipe, RouterLink, PortalHeaderComponent],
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
            <div class="chart" role="img" [attr.aria-label]="'Completed payment totals over the last six months, total ' + formatNaira(trendTotal())">
              @for (bar of trend(); track bar.period) {
                <div class="chart-column" [attr.title]="bar.label + ': ' + formatNaira(bar.total)">
                  <small class="chart-amount">{{ bar.total ? compactNaira(bar.total) : '—' }}</small>
                  <div class="chart-bar-wrap"><span class="chart-bar" [style.height.%]="bar.height"></span></div>
                  <small>{{ bar.label }}</small>
                </div>
              }
            </div>
            <div class="chart-foot">
              <span class="chart-total">Total: <strong>{{ formatNaira(trendTotal()) }}</strong></span>
              <a routerLink="/admin/reports" class="text-link">Open reports</a>
            </div>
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
  protected readonly trend = computed(() => {
    const points = this.data()?.payment_trend ?? [];
    const max = Math.max(0, ...points.map((point) => point.total));

    return points.map((point) => ({
      ...point,
      height: point.total > 0 && max > 0 ? Math.max(6, Math.round((point.total / max) * 100)) : 0,
    }));
  });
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
  ngOnInit(): void { this.load(); this.audit.recent(3).subscribe({next: entries => this.activity.set(entries.data)}); }
  protected load(): void {
    this.loading.set(true);
    this.endpoint.summary().subscribe({next: data => { this.data.set(data); this.loading.set(false); }, error: () => this.loading.set(false)});
  }
}
