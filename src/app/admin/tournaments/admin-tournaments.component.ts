import {Component, OnInit, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {Store} from '@ngrx/store';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {EventDefinition, EventEntryV2, EventFormat, TournamentDraft, TournamentV2} from '../../api/models/tournament-v2.model';
import {NotificationActions} from '../../store/notification/notification.actions';

const blank = (): TournamentDraft => ({
  name: '', description: '', organiser: '', contact_email: '', contact_phone: '', venue: '', address: '', state: '',
  start_date: '', end_date: '', registration_opens_at: '', registration_closes_at: '', fee_model: 'free',
  tournament_fee_kobo: 0, max_events_per_player: null, prize_pool_kobo: 0, events: [],
});

@Component({
  selector: 'app-admin-tournaments',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <section class="workspace">
      <header class="heading">
        <div><h1>Tournaments</h1><p>Create the event, check entries, and publish the draw.</p></div>
        <button type="button" class="primary" (click)="newTournament()">New tournament</button>
      </header>

      <nav class="steps" aria-label="Tournament workflow">
        <span [class.current]="step() === 'details'">Details</span>
        <span [class.current]="step() === 'events'">Events and fees</span>
        <span [class.current]="step() === 'preview'">Preview and publish</span>
        <span [class.current]="step() === 'entries'">Entries</span>
        <span>Draw</span><span>Results</span>
      </nav>

      @if (step() === 'list') {
        <div class="list">
          @for (tournament of tournaments(); track tournament.id) {
            <article class="tournament">
              <div><span class="state">{{ tournament.status }}</span><h2>{{ tournament.name }}</h2>
                <p>{{ tournament.venue }} · {{ tournament.start_date }} to {{ tournament.end_date }}</p>
                <small>{{ tournament.events.length }} events</small></div>
              <div class="actions"><button type="button" (click)="edit(tournament)">Manage</button>
                <a [routerLink]="['/tournaments', tournament.slug]">Public page</a></div>
            </article>
          } @empty { <p class="empty">No tournaments yet. Create a draft to begin.</p> }
        </div>
      }

      @if (step() === 'details') {
        <div class="panel"><h2>Details</h2><p class="hint">This information appears on the public tournament page.</p>
          <div class="fields">
            <label>Name<input [(ngModel)]="draft.name" placeholder="ABCIN National Open" /></label>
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
        <div class="panel"><h2>Events and fees</h2><p class="hint">Select events and configure a draw for each.</p>
          <label class="fee">Entry fee model<select [(ngModel)]="draft.fee_model"><option value="free">Free</option><option value="per_tournament">Once per player, per tournament</option><option value="per_event">Per player, per event</option></select></label>
          @if (draft.fee_model === 'per_tournament') { <label class="fee">Tournament fee per player (₦)<input type="number" min="1" [ngModel]="draft.tournament_fee_kobo / 100" (ngModelChange)="draft.tournament_fee_kobo = roundKobo($event)" /></label> }
          <div class="event-list">
            @for (item of catalogEntries(); track item[0]) {
              <div class="event-row"><label class="event-name"><input type="checkbox" [checked]="selected(item[0])" (change)="toggle(item[0])" />{{ item[1].name }}</label>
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
            <div><dt>When</dt><dd>{{ draft.start_date }} to {{ draft.end_date }}</dd></div>
            <div><dt>Registration closes</dt><dd>{{ draft.registration_closes_at }}</dd></div>
            <div><dt>Price</dt><dd>{{ draft.fee_model === 'free' ? 'Free' : draft.fee_model === 'per_tournament' ? 'Per tournament' : 'Per event' }}</dd></div></dl>
          <h3>Events</h3><ul>@for (event of draft.events; track event.code) { <li>{{ catalog()[event.code].name }} · {{ event.format }}</li> }</ul>
          <p class="sample">Example player total: {{ examplePrice() }}{{ draft.fee_model === 'per_event' ? ' for the first two selected events' : '' }}.</p>
          @if (selectedTournament(); as tournament) { <button type="button" (click)="step.set('entries')">Review entries</button>
            @if (tournament.status === 'published' && !tournament.registration_closed_at) { <button type="button" (click)="closeRegistration(tournament)">Close registration</button> }
            @if (tournament.status === 'published' && tournament.registration_closed_at) { <button type="button" (click)="complete(tournament)">Mark complete</button> }
            <h3>Draws</h3>@for (event of tournament.events; track event.id) { <p><a [routerLink]="['/admin/tournaments', tournament.id, 'draw', event.id]">{{ event.name }} draw</a></p> } }
          <footer><button type="button" (click)="step.set('events')">Back</button><button type="button" class="primary" [disabled]="busy()" (click)="save()">Save draft</button>
            @if (selectedTournament()?.status === 'draft') { <button type="button" [disabled]="busy()" (click)="publish()">Publish tournament</button> }</footer>
        </div>
      }

      @if (step() === 'entries') {
        <div class="panel"><div class="heading"><div><h2>Entries</h2><p>Review paid and accepted entries before generating the draw.</p></div>
          <button type="button" (click)="step.set('preview')">Tournament details</button></div>
          @for (entry of entries(); track entry.id) {
            <article class="entry"><div><strong>{{ entry.player?.name }}{{ entry.partner ? ' / ' + entry.partner.name : '' }}</strong>
              <p>{{ entry.event?.name }} · {{ entry.status.replace('_', ' ') }}</p>
              @if (entry.rejection_reason) { <small>{{ entry.rejection_reason }}</small> }</div>
              @if (entry.refund_review_required) { <strong class="refund">Refund review required</strong> }
              @if (entry.status !== 'approved' && entry.status !== 'rejected' && entry.status !== 'withdrawn') { <div class="actions">@if (entry.status === 'pending_review') { <button type="button" (click)="review(entry, 'approve')">Approve</button> }<button type="button" (click)="review(entry, 'reject')">Reject</button></div> }
            </article>
          } @empty { <p class="empty">No entries yet. Players will appear here after registering.</p> }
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
  private readonly store = inject(Store);
  protected readonly tournaments = signal<TournamentV2[]>([]);
  protected readonly catalog = signal<Record<string, EventDefinition>>({});
  protected readonly entries = signal<EventEntryV2[]>([]);
  protected readonly selectedTournament = signal<TournamentV2 | null>(null);
  protected readonly step = signal<'list' | 'details' | 'events' | 'preview' | 'entries'>('list');
  protected readonly busy = signal(false);
  protected readonly rejecting = signal<EventEntryV2 | null>(null);
  protected rejectionReason = '';
  protected draft = blank();
  private bannerFile: File | null = null;
  private rulesFile: File | null = null;

  ngOnInit(): void { this.load(); this.api.catalog().subscribe(data => this.catalog.set(data)); }
  protected catalogEntries(): [string, EventDefinition][] { return Object.entries(this.catalog()); }
  protected roundKobo(naira: number): number { return Math.round(Number(naira || 0) * 100); }
  protected examplePrice(): string { const amount = this.draft.fee_model === 'free' ? 0 : this.draft.fee_model === 'per_tournament' ? this.draft.tournament_fee_kobo : this.draft.events.slice(0, 2).reduce((sum, event) => sum + event.fee_kobo, 0); return amount === 0 ? 'Free' : `₦${(amount / 100).toLocaleString()}`; }
  protected selected(code: string): boolean { return this.draft.events.some(e => e.code === code); }
  protected config(code: string): TournamentDraft['events'][number] | undefined { return this.draft.events.find(e => e.code === code); }
  protected toggle(code: string): void {
    this.draft.events = this.selected(code) ? this.draft.events.filter(e => e.code !== code) : [...this.draft.events, {code, format: 'single_elim' as EventFormat, capacity: null, fee_kobo: 0}];
  }
  protected newTournament(): void { this.draft = blank(); this.bannerFile = null; this.rulesFile = null; this.selectedTournament.set(null); this.step.set('details'); }
  protected edit(tournament: TournamentV2): void {
    this.selectedTournament.set(tournament);
    this.bannerFile = null; this.rulesFile = null;
    this.draft = {...tournament, description: tournament.description ?? '', organiser: tournament.organiser ?? '', contact_email: tournament.contact_email ?? '', contact_phone: tournament.contact_phone ?? '', address: tournament.address ?? '', state: tournament.state ?? '', events: tournament.events.map(e => ({code: e.code, format: e.format, capacity: e.capacity, fee_kobo: e.fee_kobo}))};
    this.step.set('details'); this.api.entries(tournament.id).subscribe(data => this.entries.set(data));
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
