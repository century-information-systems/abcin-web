import {DatePipe, formatDate} from '@angular/common';
import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {Store} from '@ngrx/store';
import {ReportEndpoint, ReportPeriod} from '../../api/endpoints/report.endpoint';
import {ReportBreakdown, ReportTileResource, ReportsResource, shareOf} from '../../api/models/report.model';
import {formatNaira} from '../../api/models/payment.model';
import {PortalHeaderComponent, PortalHeaderDetail} from '../../shared/portal-header/portal-header.component';
import {NAV_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

type ExportKind = 'clubs' | 'players' | 'payments' | 'tournament-entries' | 'summary';
const EXPORTS: {kind: ExportKind; label: string; description: string}[] = [
  {kind: 'summary', label: 'Report summary', description: 'KPIs, collections and monthly trends'},
  {kind: 'clubs', label: 'Clubs', description: 'Club status and contact details'},
  {kind: 'players', label: 'Players', description: 'Registration, verification and contact details'},
  {kind: 'payments', label: 'Confirmed payments', description: 'Club payments, player dues and tournament fees'},
  {kind: 'tournament-entries', label: 'Tournament entries', description: 'Event, player, partner and review status'},
];

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [DatePipe, ...NAV_IMPORTS, PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        eyebrow="Administration"
        title="Reports &amp; Analytics"
        lede="Membership, collections and tournament activity across ABCIN."
        [details]="headerDetails()"
      >
        <div class="periods" heroActions role="group" aria-label="Reporting window">
          @for (option of windows; track option) {
            <button type="button" class="period" [class.is-active]="selectedPreset() === option"
              [attr.aria-pressed]="selectedPreset() === option" [attr.data-period-months]="option" (click)="setMonths(option)">
              {{ option }} months
            </button>
          }
          <button type="button" class="period" [class.is-active]="customOpen() || selectedPreset() === null"
            [attr.aria-pressed]="selectedPreset() === null" (click)="openCustom()">Custom</button>
        </div>
      </app-portal-header>

      @if (customOpen()) {
        <form class="custom-filter" (submit)="applyCustom($event)">
          <div class="custom-filter__choice" role="group" aria-label="Custom period type">
            <button type="button" [class.is-active]="customMode() === 'all'" [attr.aria-pressed]="customMode() === 'all'" (click)="customMode.set('all')">All time</button>
            <button type="button" [class.is-active]="customMode() === 'range'" [attr.aria-pressed]="customMode() === 'range'" (click)="customMode.set('range')">Date range</button>
          </div>
          @if (customMode() === 'range') {
            <label>From <input type="date" [value]="fromDate()" (change)="fromDate.set($any($event.target).value)" required></label>
            <label>To <input type="date" [value]="toDate()" (change)="toDate.set($any($event.target).value)" required></label>
          }
          <button type="submit" class="apply-filter">Apply period</button>
          @if (filterError()) { <span class="filter-error" role="alert">{{ filterError() }}</span> }
        </form>
      }

      @if (loading()) {
        <div class="state" role="status">Loading the latest figures…</div>
      } @else if (loadError()) {
        <div class="state" role="alert">{{ loadError() }} <button type="button" (click)="retry()">Try again</button></div>
      } @else if (reports(); as data) {
        <p class="stamp">Updated {{ data.generated_at | date: 'd MMM y, HH:mm' }} · Figures in the selected period use Africa/Lagos dates</p>

        <section class="headline" data-tile="gross_collections" aria-labelledby="gross-heading">
          <div class="headline-main">
            <p class="headline-kicker">Across all payment types · {{ data.period_label }}</p>
            <h2 id="gross-heading">Gross collections</h2>
            <strong class="headline-number">{{ formatNaira(data.revenue_by_period.total) }}</strong>
            <p>Money received by ABCIN before club shares are sent.</p>
          </div>
          <div class="headline-sources" aria-label="Collections by source">
            @for (source of sources(); track source.label) {
              <div class="source-row"><span>{{ source.label }}</span><strong>{{ formatNaira(source.amount) }}</strong></div>
            }
          </div>
        </section>

        <div class="section-head"><h2>What needs attention</h2><span>Current status</span></div>
        <div class="tiles tiles--actions">
          @for (tile of actionTiles(); track tile.key) {
            <a class="tile" [attr.data-tile]="tile.key" [routerLink]="linkFor(tile)" [attr.data-tone]="tile.tone">
              <span class="tile-label">{{ tile.label }}</span><strong class="tile-value">{{ tile.display }}</strong>
              <span class="tile-hint">{{ tile.hint }}</span><span class="tile-link">View records</span>
            </a>
          }
        </div>

        <div class="section-head"><h2>Membership at a glance</h2><span>Current totals and selected-period growth</span></div>
        <div class="tiles tiles--membership">
          @for (tile of membershipTiles(); track tile.key) {
            <a class="tile" [attr.data-tile]="tile.key" [routerLink]="linkFor(tile)">
              <span class="tile-label">{{ tile.label }}</span><strong class="tile-value">{{ tile.display }}</strong>
              <span class="tile-hint">{{ tile.hint }}</span>
            </a>
          }
        </div>

        <div class="analysis-grid">
          <section class="panel panel--wide" data-breakdown="revenue_by_period">
            <header class="panel-head"><div><h2>Collections over time</h2><p>Confirmed payments, grouped by completion month</p></div><strong>{{ formatNaira(data.revenue_by_period.total) }}</strong></header>
            <div class="chart" role="img" [attr.aria-label]="'Gross collections by month, total ' + formatNaira(data.revenue_by_period.total)">
              @for (point of collectionBars(); track point.period) {
                <div class="chart-col chart__col" role="group" [attr.aria-label]="point.period + ': ' + formatNaira(point.amount)" [attr.data-period]="point.period">
                  <span class="chart-value">{{ formatNaira(point.amount) }}</span>
                  <span class="chart-track"><span class="chart-fill" [style.height.%]="point.height" [attr.title]="point.period + ': ' + formatNaira(point.amount)"></span></span>
                  <span class="chart-label">{{ point.period }}</span>
                </div>
              }
            </div>
          </section>
          <section class="panel" data-breakdown="player_registrations_by_period">
            <header class="panel-head"><div><h2>New players</h2><p>Registrations by month</p></div><strong>{{ data.player_registrations_by_period.total }}</strong></header>
            <div class="compact-chart">
              @for (point of playerBars(); track point.period) {
                <div class="compact-row"><span>{{ point.period }}</span><span class="compact-track"><span [style.width.%]="point.width"></span></span><strong>{{ point.count }}</strong></div>
              }
            </div>
          </section>
        </div>

        <div class="section-head"><h2>Participation and status</h2><span>All-time counts</span></div>
        <div class="breakdowns">
          @for (card of breakdowns(); track card.key) {
            <section class="panel" [attr.data-breakdown]="card.key">
              <h3>{{ card.title }}</h3>
              @for (row of card.rows; track row.label) {
                <div class="breakdown-row"><span>{{ row.label }}</span><span class="breakdown-track"><span [style.width.%]="share(card, row.count)"></span></span><strong>{{ row.count }}</strong></div>
              }
            </section>
          }
        </div>

        <section class="exports" aria-labelledby="exports-heading">
          <div class="exports-intro"><h2 id="exports-heading">Download records</h2><p>CSV files include every matching record from {{ data.period_label.toLowerCase() }}, not just one page. Personal identity numbers and private documents are excluded.</p></div>
          <div class="export-list">
            @for (item of exports; track item.kind) {
              <div class="export-row"><div><strong>{{ item.label }}</strong><span>{{ item.description }}</span></div>
                <button type="button" [disabled]="exporting() !== null" [attr.data-export]="item.kind" (click)="download(item.kind)">{{ exporting() === item.kind ? 'Preparing…' : 'Download CSV' }}</button></div>
            }
          </div>
        </section>
      }
    </section>
  `,
  styleUrl: './reports.component.scss',
})
export class ReportsComponent implements OnInit {
  private readonly endpoint = inject(ReportEndpoint);
  private readonly store = inject(Store);
  protected readonly windows = [3, 6, 12] as const;
  protected readonly selectedPreset = signal<number | null>(6);
  protected readonly period = signal<ReportPeriod>({months: 6});
  protected readonly customOpen = signal(false);
  protected readonly customMode = signal<'all' | 'range'>('range');
  protected readonly fromDate = signal('');
  protected readonly toDate = signal('');
  protected readonly filterError = signal('');
  protected readonly loading = signal(true);
  protected readonly loadError = signal('');
  protected readonly reports = signal<ReportsResource | null>(null);
  protected readonly exporting = signal<ExportKind | null>(null);
  protected readonly exports = EXPORTS;
  protected readonly formatNaira = formatNaira;

  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => {
    const data = this.reports();
    if (!data) return [];
    return [
      {label: 'Reporting period', value: data.period_label},
      {label: 'Gross collections', value: formatNaira(data.revenue_by_period.total)},
      {label: 'Last updated', value: formatDate(data.generated_at, 'd MMM y, HH:mm', 'en-US')},
    ];
  });
  protected readonly actionTiles = computed(() => this.reports()?.tiles.filter(tile => ['pending_clubs', 'pending_players', 'overdue_renewals', 'entries_review'].includes(tile.key)) ?? []);
  protected readonly membershipTiles = computed(() => this.reports()?.tiles.filter(tile => ['active_clubs', 'verified_players', 'new_players'].includes(tile.key)) ?? []);
  protected readonly breakdowns = computed(() => {
    const data = this.reports();
    return data ? [data.clubs_by_status, data.players_by_category, data.tournaments_by_status, data.entries_by_status] : [];
  });
  protected readonly sources = computed(() => {
    const amounts = this.reports()?.collections_by_type;
    return amounts ? [
      {label: 'Club registrations', amount: amounts.club_registration},
      {label: 'Club renewals', amount: amounts.club_renewal},
      {label: 'Player dues', amount: amounts.player_dues},
      {label: 'Tournament fees', amount: amounts.tournament_fee},
    ] : [];
  });
  protected readonly collectionBars = computed(() => {
    const points = this.reports()?.revenue_by_period.points ?? [];
    const max = Math.max(1, ...points.map(point => point.amount));
    return points.map(point => ({...point, height: point.amount ? Math.max(4, Math.round(point.amount / max * 100)) : 0}));
  });
  protected readonly playerBars = computed(() => {
    const points = this.reports()?.player_registrations_by_period.points ?? [];
    const max = Math.max(1, ...points.map(point => point.count));
    return points.map(point => ({...point, width: Math.round(point.count / max * 100)}));
  });

  ngOnInit(): void { this.load(); }
  protected setMonths(value: number): void {
    this.customOpen.set(false);
    this.filterError.set('');
    if (value !== this.selectedPreset()) {
      this.selectedPreset.set(value);
      this.period.set({months: value});
      this.load();
    }
  }
  protected openCustom(): void { this.customOpen.update(open => !open); this.filterError.set(''); }
  protected applyCustom(event: Event): void {
    event.preventDefault();
    if (this.customMode() === 'range' && (!this.fromDate() || !this.toDate() || this.fromDate() > this.toDate())) {
      this.filterError.set('Choose a start and end date in the correct order.');
      return;
    }
    this.filterError.set('');
    this.period.set(this.customMode() === 'all' ? {scope: 'all'} : {from: this.fromDate(), to: this.toDate()});
    this.selectedPreset.set(null);
    this.customOpen.set(false);
    this.load();
  }
  protected retry(): void { this.load(); }
  protected share(card: ReportBreakdown, count: number): number { return shareOf(card.rows, count); }
  protected linkFor(tile: ReportTileResource): string {
    if (tile.key.includes('club') || tile.key === 'overdue_renewals') return '/admin/clubs';
    if (tile.key === 'entries_review') return '/admin/tournaments';
    return '/admin/players';
  }

  protected download(kind: ExportKind): void {
    this.exporting.set(kind);
    this.endpoint.export(kind, this.period()).subscribe({
      next: blob => {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = url;
        const period = this.period();
        const suffix = 'months' in period ? `${period.months}m` : 'scope' in period ? 'all' : `${period.from}-to-${period.to}`;
        anchor.download = `abcin-${kind}-${suffix}.csv`;
        anchor.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        this.exporting.set(null);
      },
      error: () => {
        this.exporting.set(null);
        this.store.dispatch(NotificationActions.show({level: 'error', message: 'The CSV could not be downloaded. Try again.'}));
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.loadError.set('');
    this.endpoint.summary(this.period()).subscribe({
      next: ({data}) => { this.reports.set(data); this.loading.set(false); },
      error: () => { this.loading.set(false); this.loadError.set('The report could not be loaded.'); },
    });
  }
}
