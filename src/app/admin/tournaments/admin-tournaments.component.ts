import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {ActivatedRoute} from '@angular/router';
import {Store} from '@ngrx/store';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {BracketMatchV2, BracketV2Endpoint, BracketViewV2} from '../../api/endpoints/bracket-v2.endpoint';
import {
  EventDefinition,
  EventEntryV2,
  EventFormat,
  TournamentDraft,
  TournamentV2,
  TournamentWinner,
  TournamentWinnerDraft,
} from '../../api/models/tournament-v2.model';
import {NotificationActions} from '../../store/notification/notification.actions';
import {PortalHeaderComponent} from '../../shared/portal-header/portal-header.component';
import {formatLongDateRange, formatLongDateTime} from '../../shared/date-formats';

const blankWinner = (): TournamentWinnerDraft => ({
  player_name: '', partner_name: null, club_name: null, tournament_event_id: null, note: null, photo: null,
});

const blank = (): TournamentDraft => ({
  name: '', scope: 'local', description: '', organiser: '', contact_email: '', contact_phone: '', venue: '', address: '', state: '',
  start_date: '', end_date: '', registration_opens_at: '', registration_closes_at: '', fee_model: 'free',
  tournament_fee_kobo: 0, max_events_per_player: null, prize_pool_kobo: 0, events: [],
});

@Component({
  selector: 'app-admin-tournaments',
  standalone: true,
  imports: [FormsModule, RouterLink, PortalHeaderComponent],
  template: `
    <section class="workspace">
      <header class="heading">
        <div><h1>Tournaments</h1><p>Create the event, check entries, and publish the draw.</p></div>
        <button type="button" class="primary" (click)="newTournament()">New tournament</button>
      </header>

      <nav class="steps" aria-label="Tournament workflow">
        <button type="button" [class.current]="step() === 'details'" [attr.aria-current]="step() === 'details' ? 'step' : null" (click)="step.set('details')">Details</button>
        <button type="button" [class.current]="step() === 'events'" [attr.aria-current]="step() === 'events' ? 'step' : null" (click)="step.set('events')">Events and fees</button>
        <button type="button" [class.current]="step() === 'preview'" [attr.aria-current]="step() === 'preview' ? 'step' : null" (click)="step.set('preview')">Preview and publish</button>
        <button type="button" [class.current]="step() === 'entries'" [attr.aria-current]="step() === 'entries' ? 'step' : null" [disabled]="!selectedTournament()" (click)="step.set('entries')">Entries</button>
        <button type="button" [class.current]="step() === 'draw'" [attr.aria-current]="step() === 'draw' ? 'step' : null" [disabled]="!selectedTournament()" (click)="step.set('draw')">Draw</button>
        <button type="button" [class.current]="step() === 'results'" [disabled]="!selectedTournament()" (click)="step.set('results')">Results</button>
      </nav>

      @if (step() === 'list') {
        <div class="table-scroll tournament-table-wrap"><table class="data-table tournament-table"><thead><tr><th>Tournament</th><th>Dates</th><th>Venue</th><th>Events</th><th>Status</th><th>Action</th></tr></thead><tbody>
          @for (tournament of tournaments(); track tournament.id) {
            <tr>
              <td><strong>{{ tournament.name }}</strong></td>
              <td>{{ formatRange(tournament.start_date, tournament.end_date) }}</td>
              <td>{{ tournament.venue }}</td>
              <td>{{ tournament.events.length }}</td>
              <td><span class="state">{{ tournament.status }}</span></td>
              <td><div class="actions"><button type="button" (click)="edit(tournament)">Manage</button>
                <a [routerLink]="['/tournaments', tournament.slug]">Public page</a></div></td>
            </tr>
          } @empty { <tr><td class="table-empty" colspan="6">No tournaments yet. Create a draft to begin.</td></tr> }
        </tbody></table></div>
      }

      @if (step() === 'details') {
        <div class="panel"><h2>Details</h2><p class="hint">This information appears on the public tournament page.</p>
          <div class="fields">
            <label>Name<input [(ngModel)]="draft.name" placeholder="ABCIN National Open" /></label>
            <label>Scope<select [(ngModel)]="draft.scope">
              <option value="local">Local — club, state or national</option>
              <option value="international">International — BWF/BCA sanctioned</option>
            </select></label>
            <label>Venue<input [(ngModel)]="draft.venue" placeholder="National Stadium" /></label>
            <label>Address<input [(ngModel)]="draft.address" /></label>
            <label>State<input [(ngModel)]="draft.state" /></label>
            <label>Organiser<input [(ngModel)]="draft.organiser" /></label>
            <label>Contact email<input [(ngModel)]="draft.contact_email" type="email" /></label>
            <label>Contact phone<input [(ngModel)]="draft.contact_phone" /></label>
            <label>Start date<input [(ngModel)]="draft.start_date" type="date" /></label>
            <label>End date<input [(ngModel)]="draft.end_date" type="date" /></label>
            <label>Registration opens<input [(ngModel)]="draft.registration_opens_at" type="datetime-local" /></label>
            <label>Registration closes<input [(ngModel)]="draft.registration_closes_at" type="datetime-local" /></label>
            <label>Maximum events per player<input [(ngModel)]="draft.max_events_per_player" type="number" min="1" placeholder="No limit" /></label>
                <label>Prize pool (₦)<input [ngModel]="draft.prize_pool_kobo / 100" (ngModelChange)="draft.prize_pool_kobo = roundKobo($event)" type="number" min="0" /></label>
            <label class="wide">Description<textarea [(ngModel)]="draft.description" rows="5"></textarea></label>
            <label>Banner image<input type="file" accept="image/*" (change)="pickFile($event, 'banner')" /></label>
            <label>Rules (PDF)<input type="file" accept="application/pdf" (change)="pickFile($event, 'rules')" /></label>
          </div>
          <footer><button type="button" (click)="step.set('list')">Back</button><button type="button" class="primary" (click)="step.set('events')">Continue to events</button></footer>
        </div>
      }

      @if (step() === 'events') {
        <div class="panel"><div class="events-heading"><div><h2>Events and fees</h2><p class="hint">Select the competitions players can enter, then set the format and capacity for each.</p></div><span class="event-count">{{ draft.events.length }} selected</span></div>
          <div class="fee-panel"><label class="fee">How players pay<select [(ngModel)]="draft.fee_model"><option value="free">Free</option><option value="per_tournament">Once per player, per tournament</option><option value="per_event">Per player, per event</option></select></label>
          @if (draft.fee_model === 'per_tournament') { <label class="fee">Tournament fee per player (₦)<input type="number" min="1" [ngModel]="draft.tournament_fee_kobo / 100" (ngModelChange)="draft.tournament_fee_kobo = roundKobo($event)" /></label> }</div>
          <h3 class="event-list-title">Choose events</h3>
          <div class="event-list">
            @for (item of catalogEntries(); track item[0]) {
              <div class="event-row" [class.event-row--selected]="selected(item[0])"><label class="event-name"><input type="checkbox" [checked]="selected(item[0])" (change)="toggle(item[0])" /><span>{{ item[1].name }}</span></label>
                @if (config(item[0]); as event) {
                  <label>Format<select [(ngModel)]="event.format"><option value="single_elim">Single elimination</option><option value="double_elim">Double elimination</option><option value="round_robin">Round robin</option></select></label>
                  <label>Places<input type="number" min="2" [(ngModel)]="event.capacity" placeholder="Unlimited" /></label>
                  @if (draft.fee_model === 'per_event') { <label>Fee per player (₦)<input type="number" min="1" [ngModel]="event.fee_kobo / 100" (ngModelChange)="event.fee_kobo = roundKobo($event)" /></label> }
                }
              </div>
            }
          </div>
          <footer><button type="button" (click)="step.set('details')">Back</button><button type="button" class="primary" (click)="step.set('preview')">Preview</button></footer>
        </div>
      }

      @if (step() === 'preview') {
        <div class="panel preview"><span class="state">Draft preview</span><h2>{{ draft.name || 'Tournament name' }}</h2>
          @if (selectedTournament()?.banner_url; as banner) { <img class="banner" [src]="banner" alt="Tournament banner" /> }
          <p>{{ draft.description }}</p><dl><div><dt>Where</dt><dd>{{ draft.venue }}, {{ draft.state }}</dd></div>
            <div><dt>When</dt><dd>{{ formatRange(draft.start_date, draft.end_date) }}</dd></div>
            <div><dt>Registration closes</dt><dd>{{ draft.registration_closes_at ? formatDateTime(draft.registration_closes_at) : 'Not set' }}</dd></div>
            <div><dt>Price</dt><dd>{{ draft.fee_model === 'free' ? 'Free' : draft.fee_model === 'per_tournament' ? 'Per tournament' : 'Per event' }}</dd></div></dl>
          <div class="preview-workspace">
            <section class="preview-block">
              <div class="preview-block__head"><h3>Events</h3><span>{{ draft.events.length }} selected</span></div>
              <ul class="preview-events">@for (event of draft.events; track event.code) {
                <li><span>{{ catalog()[event.code].name }}</span><small>{{ formatLabel(event.format) }}</small></li>
              }</ul>
              <p class="sample">Example player total <strong>{{ examplePrice() }}</strong>{{ draft.fee_model === 'per_event' ? ' for the first two selected events' : '' }}</p>
            </section>
            @if (selectedTournament(); as tournament) {
              <section class="preview-block">
                <div class="preview-block__head"><h3>Manage tournament</h3></div>
                <div class="preview-actions">
                  <button type="button" (click)="step.set('entries')">Review entries</button>
                  @if (tournament.status === 'published' && !tournament.registration_closed_at) { <button type="button" (click)="closeRegistration(tournament)">Close registration</button> }
                  @if (tournament.status === 'published' && tournament.registration_closed_at) { <button type="button" (click)="complete(tournament)">Mark complete</button> }
                </div>
                <h3 class="draws-title">Draws</h3>
                <div class="preview-draws">@for (event of tournament.events; track event.id) {
                  <a [routerLink]="['/admin/tournaments', tournament.id, 'draw', event.id]"><span>{{ event.name }}</span><span class="draw-link-action">Open draw <span aria-hidden="true">›</span></span></a>
                }</div>
              </section>
            }
          </div>
          <footer><button type="button" (click)="step.set('events')">Back</button><button [class.is-loading]="busy()" type="button" class="primary" [disabled]="busy()" (click)="save()">Save draft</button>
            @if (selectedTournament()?.status === 'draft') { <button [class.is-loading]="busy()" type="button" [disabled]="busy()" (click)="publish()">Publish tournament</button> }</footer>
        </div>
      }

      @if (step() === 'entries') {
        <div class="panel"><div class="heading"><div><h2>Entries</h2><p>Review paid and accepted entries before generating the draw.</p></div>
          <label class="event-filter">Event<select [ngModel]="entryEventId()" (ngModelChange)="entryEventId.set($event)"><option [ngValue]="null">All events</option>@for (event of selectedTournament()?.events; track event.id) { <option [ngValue]="event.id">{{ event.name }}</option> }</select></label></div>
          <div class="table-scroll"><table class="data-table"><thead><tr><th>Player / pair</th><th>Club</th><th>Event</th><th>Status</th><th>Review</th></tr></thead><tbody>
          @for (entry of filteredEntries(); track entry.id) { <tr><td><strong>{{ entry.player?.name || 'Unknown player' }}</strong>@if (entry.partner) { <small>with {{ entry.partner.name }}</small> }</td><td>{{ entry.player_club || '—' }}@if (entry.partner) { <small>{{ entry.partner_club || '—' }}</small> }</td><td>{{ entry.event?.name || '—' }}</td><td><span class="state">{{ entry.status.replaceAll('_', ' ') }}</span>@if (entry.rejection_reason) { <small>{{ entry.rejection_reason }}</small> }@if (entry.refund_review_required) { <small>Refund review required</small> }</td><td><div class="actions">@if (entry.status === 'pending_review') { <button type="button" (click)="review(entry, 'approve')">Approve</button> }@if (entry.status !== 'approved' && entry.status !== 'rejected' && entry.status !== 'withdrawn') { <button type="button" (click)="review(entry, 'reject')">Reject</button> }</div></td></tr> }
          @empty { <tr><td class="table-empty" colspan="5">No entries for this event yet.</td></tr> }
          </tbody></table></div>
        </div>
      }
      @if (step() === 'draw') {
        <div class="panel"><div class="heading"><div><h2>Draws</h2><p>Choose an event to view or manage its draw.</p></div>
          <button type="button" (click)="step.set('preview')">Tournament details</button></div>
          <div class="preview-draws">@for (event of selectedTournament()?.events; track event.id) {
            <a [routerLink]="['/admin/tournaments', selectedTournament()?.id, 'draw', event.id]"><span>{{ event.name }}</span><span class="draw-link-action">Open draw <span aria-hidden="true">›</span></span></a>
          } @empty { <p class="empty">No events are available for this tournament.</p> }</div>
        </div>
      }
      @if (step() === 'results') {
        <div class="panel"><h2>{{ selectedTournament()?.name }} results</h2><p class="hint">Choose an event, then record a result for one of its scheduled matches.</p>
          <label class="event-filter">Event<select [ngModel]="resultEventId()" (ngModelChange)="openResultEvent($event)"><option [ngValue]="null">Choose event</option>@for (event of selectedTournament()?.events; track event.id) { <option [ngValue]="event.id">{{ event.name }}</option> }</select></label>
          @if (resultDraw(); as draw) {
            <div class="result-list">@for (match of draw.matches; track match.id) { <article class="result-row"><div class="result-round">{{ match.side.replaceAll('_', ' ') }}<small>Round {{ match.round }} · Match {{ match.slot }}</small></div><div class="result-opponents"><span [class.match-winner]="match.winner_entry_id === match.entry_a_id && !!match.winner_entry_id">{{ resultEntryName(draw, match.entry_a_id) }} @if (match.winner_entry_id === match.entry_a_id) { <b>Winner</b> }</span><span [class.match-winner]="match.winner_entry_id === match.entry_b_id && !!match.winner_entry_id">{{ resultEntryName(draw, match.entry_b_id) }} @if (match.winner_entry_id === match.entry_b_id) { <b>Winner</b> }</span></div><div class="result-score">{{ match.score || 'Awaiting result' }}</div><div>@if (match.entry_a_id && match.entry_b_id && !match.winner_entry_id) { <button type="button" (click)="openResultMatch(match)">Enter result</button> }</div></article> }</div>
          } @else if (resultEventId()) { <p class="hint">Generate this event's draw before entering match results.</p> }
          @if (resultMatch(); as match) { <div class="review-dialog" role="dialog" aria-modal="true" aria-label="Enter tournament match result"><div class="review-dialog__panel"><h2>Enter match result</h2>
            <label>Winner<select [(ngModel)]="resultWinner"><option [ngValue]="match.entry_a_id">{{ resultEntryName(resultDraw(), match.entry_a_id) }}</option><option [ngValue]="match.entry_b_id">{{ resultEntryName(resultDraw(), match.entry_b_id) }}</option></select></label>
            <label>Outcome<select [(ngModel)]="resultOutcome"><option value="played">Played</option><option value="walkover">Walkover</option><option value="retirement">Retirement</option></select></label>
            <label>Score<input [(ngModel)]="resultScore" placeholder="21-18, 21-15" /></label>
            <footer><button type="button" (click)="resultMatch.set(null)">Cancel</button><button type="button" [disabled]="busy() || !resultWinner || !resultScore.trim()" (click)="saveMatchResult(match)">Save result</button></footer>
          </div></div> }

          <section class="winners">
            <h3>Champions</h3>
            <p class="hint">
              Who won. Shown on the tournament page and the home page. A past tournament that
              was never run through this system can be recorded here too — mark it completed
              first.
            </p>

            @if (winners().length) {
              <div class="winner-list">
                @for (winner of winners(); track winner.id) {
                  <article class="winner">
                    @if (winner.photo_url) {
                      <img [src]="winner.photo_url" [alt]="winner.player_name" />
                    } @else {
                      <span class="winner__blank" aria-hidden="true">{{ initialsOf(winner.player_name) }}</span>
                    }
                    <div>
                      <strong>{{ winner.player_name }}</strong>
                      @if (winner.partner_name) { <span> &amp; {{ winner.partner_name }}</span> }
                      <p>{{ winner.event?.name ?? 'Overall' }}{{ winner.club_name ? ' · ' + winner.club_name : '' }}</p>
                    </div>
                    <button type="button" [disabled]="busy()" (click)="removeWinner(winner)">Remove</button>
                  </article>
                }
              </div>
            } @else {
              <p class="hint">No champions recorded yet.</p>
            }

            <div class="winner-form">
              <label>Champion<input [(ngModel)]="winnerDraft.player_name" placeholder="Amina Yusuf" /></label>
              <label>Partner (doubles)<input [(ngModel)]="winnerDraft.partner_name" placeholder="Optional" /></label>
              <label>Club or country<input [(ngModel)]="winnerDraft.club_name" placeholder="Lagos Badminton Club" /></label>
              <label>Event<select [(ngModel)]="winnerDraft.tournament_event_id">
                <option [ngValue]="null">Overall</option>
                @for (event of selectedTournament()?.events; track event.id) {
                  <option [ngValue]="event.id">{{ event.name }}</option>
                }
              </select></label>
              <label>Photo<input type="file" accept="image/png,image/jpeg,image/webp" (change)="selectWinnerPhoto($event)" /></label>
              <button
                type="button"
                class="primary"
                [disabled]="busy() || !winnerDraft.player_name.trim()"
                (click)="addWinner()"
              >Add champion</button>
            </div>
          </section>
        </div>
      }
      @if (rejecting(); as entry) { <div class="review-dialog" role="dialog" aria-modal="true" aria-label="Reject entry"><div class="review-dialog__panel">
        <h2>Reject entry</h2><p>Explain why {{ entry.player?.name }} cannot enter {{ entry.event?.name }}. The player will see this reason.</p>
        <label>Reason<textarea [(ngModel)]="rejectionReason" rows="4"></textarea></label>
        <footer><button type="button" (click)="rejecting.set(null)">Cancel</button><button type="button" [disabled]="rejectionReason.trim().length < 3" (click)="confirmRejection(entry)">Reject entry</button></footer>
      </div></div> }
    </section>
  `,
  styleUrl: './admin-tournaments.component.scss',
})
export class AdminTournamentsComponent implements OnInit {
  private readonly api = inject(TournamentV2Endpoint);
  private readonly route = inject(ActivatedRoute);
  private readonly brackets = inject(BracketV2Endpoint);
  private readonly store = inject(Store);
  protected readonly tournaments = signal<TournamentV2[]>([]);
  protected readonly catalog = signal<Record<string, EventDefinition>>({});
  protected readonly entries = signal<EventEntryV2[]>([]);
  protected readonly entryEventId = signal<number | null>(null);
  protected readonly filteredEntries = computed(() => this.entries().filter(entry => this.entryEventId() === null || entry.tournament_event_id === this.entryEventId()));
  protected readonly publishedCount = computed(() => this.tournaments().filter(tournament => tournament.status === 'published').length);
  protected readonly upcomingCount = computed(() => this.tournaments().filter(tournament => tournament.start_date >= new Date().toISOString().slice(0, 10) && tournament.status !== 'draft').length);
  protected readonly selectedTournament = signal<TournamentV2 | null>(null);
  protected readonly step = signal<'list' | 'details' | 'events' | 'preview' | 'entries' | 'draw' | 'results'>('list');
  protected readonly resultEventId = signal<number | null>(null);
  protected readonly resultDraw = signal<BracketViewV2 | null>(null);
  protected readonly resultMatch = signal<BracketMatchV2 | null>(null);
  protected resultWinner: number | null = null;
  protected resultScore = '';
  protected resultOutcome: 'played' | 'walkover' | 'retirement' = 'played';
  protected readonly busy = signal(false);
  protected readonly formatRange = formatLongDateRange;
  protected readonly formatDateTime = formatLongDateTime;
  protected readonly rejecting = signal<EventEntryV2 | null>(null);
  protected readonly winners = signal<TournamentWinner[]>([]);
  protected winnerDraft: TournamentWinnerDraft = blankWinner();
  protected rejectionReason = '';
  protected draft = blank();
  private bannerFile: File | null = null;
  private rulesFile: File | null = null;

  ngOnInit(): void {
    this.load(); this.api.catalog().subscribe(data => this.catalog.set(data));
    const id = Number(this.route.snapshot.queryParamMap.get('tournament'));
    if (id && this.route.snapshot.queryParamMap.get('tab') === 'results') {
      this.api.adminDetails(id).subscribe({next: tournament => { this.edit(tournament); this.step.set('results'); }, error: err => this.notice('error', err.error?.message ?? 'Could not open tournament.')});
    }
  }
  protected catalogEntries(): [string, EventDefinition][] { return Object.entries(this.catalog()); }
  protected roundKobo(naira: number): number { return Math.round(Number(naira || 0) * 100); }
  protected formatLabel(format: EventFormat): string { return {single_elim: 'Single elimination', double_elim: 'Double elimination', round_robin: 'Round robin'}[format]; }
  protected examplePrice(): string { const amount = this.draft.fee_model === 'free' ? 0 : this.draft.fee_model === 'per_tournament' ? this.draft.tournament_fee_kobo : this.draft.events.slice(0, 2).reduce((sum, event) => sum + event.fee_kobo, 0); return amount === 0 ? 'Free' : `₦${(amount / 100).toLocaleString()}`; }
  protected selected(code: string): boolean { return this.draft.events.some(e => e.code === code); }
  protected config(code: string): TournamentDraft['events'][number] | undefined { return this.draft.events.find(e => e.code === code); }
  protected toggle(code: string): void {
    this.draft.events = this.selected(code) ? this.draft.events.filter(e => e.code !== code) : [...this.draft.events, {code, format: 'single_elim' as EventFormat, capacity: null, fee_kobo: 0}];
  }
  protected newTournament(): void { this.draft = blank(); this.bannerFile = null; this.rulesFile = null; this.selectedTournament.set(null); this.step.set('details'); }
  protected backToList(): void { this.selectedTournament.set(null); this.entryEventId.set(null); this.openResultEvent(null); this.step.set('list'); this.load(); }
  protected edit(tournament: TournamentV2): void {
    this.selectedTournament.set(tournament);
    this.entryEventId.set(null); this.openResultEvent(null);
    this.bannerFile = null; this.rulesFile = null;
    this.draft = {...tournament, description: tournament.description ?? '', organiser: tournament.organiser ?? '', contact_email: tournament.contact_email ?? '', contact_phone: tournament.contact_phone ?? '', address: tournament.address ?? '', state: tournament.state ?? '', events: tournament.events.map(e => ({code: e.code, format: e.format, capacity: e.capacity, fee_kobo: e.fee_kobo}))};
    this.step.set('details'); this.api.entries(tournament.id).subscribe(data => this.entries.set(data));
    this.winnerDraft = blankWinner();
    this.api.winners(tournament.id).subscribe(data => this.winners.set(data));
  }

  protected selectWinnerPhoto(event: Event): void {
    this.winnerDraft.photo = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  protected addWinner(): void {
    const tournament = this.selectedTournament();
    if (!tournament || !this.winnerDraft.player_name.trim()) return;
    this.busy.set(true);
    this.api.addWinner(tournament.id, {...this.winnerDraft, player_name: this.winnerDraft.player_name.trim()}).subscribe({
      next: winner => {
        this.busy.set(false);
        this.winners.update(list => [...list, winner]);
        this.winnerDraft = blankWinner();
        this.notice('success', `${winner.player_name} recorded as champion.`);
      },
      error: err => { this.busy.set(false); this.notice('error', err.error?.message ?? 'Could not record this champion.'); },
    });
  }

  protected removeWinner(winner: TournamentWinner): void {
    this.busy.set(true);
    this.api.removeWinner(winner.id).subscribe({
      next: () => {
        this.busy.set(false);
        this.winners.update(list => list.filter(item => item.id !== winner.id));
        this.notice('success', 'Champion removed.');
      },
      error: err => { this.busy.set(false); this.notice('error', err.error?.message ?? 'Could not remove this champion.'); },
    });
  }

  protected initialsOf(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]?.toUpperCase() ?? '').join('');
  }
  protected openResultEvent(eventId: number | null): void {
    this.resultEventId.set(eventId); this.resultDraw.set(null); this.resultMatch.set(null);
    if (eventId) this.brackets.adminView(eventId).subscribe({next: data => this.resultDraw.set(data), error: err => this.notice('error', err.error?.message ?? 'Could not load draw.')});
  }
  protected resultEntryName(draw: BracketViewV2 | null, id: number | null): string {
    return draw?.entrants.find(entry => entry.id === id)?.name ?? 'TBD';
  }
  protected openResultMatch(match: BracketMatchV2): void { this.resultMatch.set(match); this.resultWinner = null; this.resultScore = ''; this.resultOutcome = 'played'; }
  protected saveMatchResult(match: BracketMatchV2): void {
    if (!this.resultWinner || !this.resultScore.trim()) return;
    this.busy.set(true);
    this.brackets.record(match.id, this.resultWinner, this.resultScore.trim(), this.resultOutcome).subscribe({next: data => {
      this.busy.set(false); this.resultDraw.set(data); this.resultMatch.set(null); this.resultWinner = null; this.resultScore = ''; this.notice('success', 'Match result saved.');
    }, error: err => { this.busy.set(false); this.notice('error', err.error?.message ?? 'Could not save match result.'); }});
  }
  protected save(): void {
    if (!this.draft.name || !this.draft.venue || !this.draft.start_date || !this.draft.end_date || !this.draft.events.length) { this.notice('error', 'Add the tournament details and at least one event.'); return; }
    this.busy.set(true);
    const current = this.selectedTournament();
    (current ? this.api.update(current.id, this.draft) : this.api.create(this.draft)).subscribe({next: data => {
      if (this.bannerFile || this.rulesFile) {
        this.api.upload(data.id, this.bannerFile, this.rulesFile).subscribe({next: uploaded => this.finishSave(uploaded), error: err => { this.busy.set(false); this.notice('error', err.error?.message ?? 'Draft saved, but the upload failed.'); }});
      } else { this.finishSave(data); }
    }, error: err => { this.busy.set(false); this.notice('error', err.error?.message ?? 'Could not save the draft.'); }});
  }
  protected pickFile(event: Event, kind: 'banner' | 'rules'): void { const file = (event.target as HTMLInputElement).files?.[0] ?? null; if (kind === 'banner') this.bannerFile = file; else this.rulesFile = file; }
  private finishSave(data: TournamentV2): void { this.busy.set(false); this.selectedTournament.set(data); this.bannerFile = null; this.rulesFile = null; this.load(); this.notice('success', 'Draft saved.'); }
  protected publish(): void {
    const current = this.selectedTournament(); if (!current) return;
    this.busy.set(true); this.api.publish(current.id).subscribe({next: data => { this.busy.set(false); this.selectedTournament.set(data); this.load(); this.notice('success', 'Tournament published.'); }, error: err => { this.busy.set(false); this.notice('error', err.error?.message ?? 'Could not publish.'); }});
  }
  protected closeRegistration(tournament: TournamentV2): void { if (!window.confirm('Close registration for this tournament? New entries will stop.')) return; this.api.closeRegistration(tournament.id).subscribe({next: data => { this.selectedTournament.set(data); this.load(); this.notice('success', 'Registration closed. Draws can now be generated.'); }, error: err => this.notice('error', err.error?.message ?? 'Could not close registration.')}); }
  protected complete(tournament: TournamentV2): void { this.api.complete(tournament.id).subscribe({next: data => { this.selectedTournament.set(data); this.load(); this.notice('success', 'Tournament completed.'); }, error: err => this.notice('error', err.error?.message ?? 'Finish every draw before completing.')}); }
  protected review(entry: EventEntryV2, decision: 'approve' | 'reject'): void {
    if (decision === 'reject') { this.rejecting.set(entry); this.rejectionReason = ''; return; }
    this.api.review(entry.id, decision).subscribe({next: () => this.reloadEntries(), error: err => this.notice('error', err.error?.message ?? 'Could not review entry.')});
  }
  protected confirmRejection(entry: EventEntryV2): void { this.api.review(entry.id, 'reject', this.rejectionReason.trim()).subscribe({next: () => { this.rejecting.set(null); this.reloadEntries(); }, error: err => this.notice('error', err.error?.message ?? 'Could not reject entry.')}); }
  private reloadEntries(): void { const id = this.selectedTournament()?.id; if (id) this.api.entries(id).subscribe(data => this.entries.set(data)); }
  protected load(): void { this.api.adminList().subscribe(data => this.tournaments.set(data)); }
  private notice(level: 'success' | 'error', message: string): void { this.store.dispatch(NotificationActions.show({level, message})); }
}
