import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {DatePipe} from '@angular/common';
import {AbstractControl, FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {ActivatedRoute} from '@angular/router';
import {Store} from '@ngrx/store';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {StateEndpoint} from '../../api/endpoints/state.endpoint';
import {nigerianPhone} from '../../shared/validators/nigerian-phone.validator';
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
import {DATE_LONG, DATETIME_LONG, formatLongDateRange, formatLongDateTime} from '../../shared/date-formats';

const blankWinner = (): TournamentWinnerDraft => ({
  player_name: '', partner_name: null, club_name: null, tournament_event_id: null, note: null, photo: null,
});

const blank = (): TournamentDraft => ({
  name: '', scope: 'local', description: '', organiser: '', contact_email: '', contact_phone: '', venue: '', address: '', state: '',
  start_date: '', end_date: '', registration_opens_at: '', registration_closes_at: '', fee_model: 'free',
  tournament_fee_kobo: 0, max_events_per_player: null, prize_pool_kobo: 0, events: [],
});

/** Names shown in the "To continue" hint under each step. */
const FIELD_LABELS: Record<string, string> = {
  name: 'Name', venue: 'Venue', address: 'Address', state: 'State', contact_email: 'Contact email', contact_phone: 'Contact phone',
  start_date: 'Start date', end_date: 'End date', registration_opens_at: 'Registration opens', registration_closes_at: 'Registration closes',
  max_events_per_player: 'Maximum events per player', prize_pool: 'Prize pool', events: 'At least one event', tournament_fee: 'Tournament fee',
};

const isoDay = (value: string): string => value.slice(0, 10);
const isoMinute = (value: string): string => value.replace(' ', 'T').slice(0, 16);
const todayLocal = (): string => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

@Component({
  selector: 'app-admin-tournaments',
  standalone: true,
  imports: [DatePipe, FormsModule, RouterLink, PortalHeaderComponent],
  template: `
    <section class="workspace">
      <header class="heading">
        <div><h1>Tournaments</h1><p>Create the event, check entries, and publish the draw.</p></div>
        <button type="button" class="primary" (click)="newTournament()">New tournament</button>
      </header>

      <nav class="steps" aria-label="Tournament workflow">
        <button type="button" [class.current]="step() === 'details'" [attr.aria-current]="step() === 'details' ? 'step' : null" (click)="step.set('details')">Details</button>
        <button type="button" [class.current]="step() === 'events'" [attr.aria-current]="step() === 'events' ? 'step' : null" [disabled]="detailsErrorCount() > 0" (click)="step.set('events')">Events and fees</button>
        <button type="button" [class.current]="step() === 'preview'" [attr.aria-current]="step() === 'preview' ? 'step' : null" [disabled]="detailsErrorCount() > 0 || eventsErrorCount() > 0" (click)="step.set('preview')">Preview and publish</button>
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
        <div class="panel"><h2>Details</h2><p class="hint">This information appears on the public tournament page. Fields marked <span class="req" aria-hidden="true">*</span> are required.</p>
          <div class="fields">
            <label><span>Name <span class="req" aria-hidden="true">*</span></span><input [(ngModel)]="draft.name" placeholder="ABCIN National Open" [class.invalid]="err('name')" [attr.aria-invalid]="err('name') ? 'true' : null" (blur)="touch('name')" />@if (err('name'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>Scope</span><select [(ngModel)]="draft.scope">
              <option value="local">Local — club, state or national</option>
              <option value="international">International — BWF/BCA sanctioned</option>
            </select></label>
            <label><span>Venue <span class="req" aria-hidden="true">*</span></span><input [(ngModel)]="draft.venue" placeholder="National Stadium" [class.invalid]="err('venue')" [attr.aria-invalid]="err('venue') ? 'true' : null" (blur)="touch('venue')" />@if (err('venue'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>Address</span><input [(ngModel)]="draft.address" [class.invalid]="err('address')" (blur)="touch('address')" />@if (err('address'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>State</span><select [(ngModel)]="draft.state" [class.invalid]="err('state')" (blur)="touch('state')">
              <option value="">Select a state</option>
              @for (state of states(); track state) { <option [value]="state">{{ state }}</option> }
            </select>@if (err('state'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>Organiser</span><input [(ngModel)]="draft.organiser" /></label>
            <label><span>Contact email</span><input [(ngModel)]="draft.contact_email" type="email" placeholder="name@example.com" [class.invalid]="err('contact_email')" [attr.aria-invalid]="err('contact_email') ? 'true' : null" (blur)="touch('contact_email')" />@if (err('contact_email'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>Contact phone</span><input [(ngModel)]="draft.contact_phone" placeholder="08012345678" [class.invalid]="err('contact_phone')" [attr.aria-invalid]="err('contact_phone') ? 'true' : null" (blur)="touch('contact_phone')" />@if (err('contact_phone'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>Start date <span class="req" aria-hidden="true">*</span></span><input [(ngModel)]="draft.start_date" type="date" [class.invalid]="err('start_date')" [attr.aria-invalid]="err('start_date') ? 'true' : null" (blur)="touch('start_date')" (change)="touch('start_date')" />@if (err('start_date'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>End date <span class="req" aria-hidden="true">*</span></span><input [(ngModel)]="draft.end_date" type="date" [class.invalid]="err('end_date')" [attr.aria-invalid]="err('end_date') ? 'true' : null" (blur)="touch('end_date')" (change)="touch('end_date')" />@if (err('end_date'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>Registration opens <span class="req" aria-hidden="true">*</span></span><input [(ngModel)]="draft.registration_opens_at" type="datetime-local" [class.invalid]="err('registration_opens_at')" [attr.aria-invalid]="err('registration_opens_at') ? 'true' : null" (blur)="touch('registration_opens_at')" (change)="touch('registration_opens_at')" />@if (err('registration_opens_at'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>Registration closes <span class="req" aria-hidden="true">*</span></span><input [(ngModel)]="draft.registration_closes_at" type="datetime-local" [class.invalid]="err('registration_closes_at')" [attr.aria-invalid]="err('registration_closes_at') ? 'true' : null" (blur)="touch('registration_closes_at')" (change)="touch('registration_closes_at')" />@if (err('registration_closes_at'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>Maximum events per player</span><input [(ngModel)]="draft.max_events_per_player" type="number" min="1" placeholder="No limit" [class.invalid]="err('max_events_per_player')" (blur)="touch('max_events_per_player')" />@if (err('max_events_per_player'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label><span>Prize pool (₦)</span><input [ngModel]="draft.prize_pool_kobo / 100" (ngModelChange)="draft.prize_pool_kobo = roundKobo($event)" type="number" min="0" [class.invalid]="err('prize_pool')" (blur)="touch('prize_pool')" />@if (err('prize_pool'); as message) { <small class="field-error">{{ message }}</small> }</label>
            <label class="wide"><span>Description</span><textarea [(ngModel)]="draft.description" rows="5"></textarea></label>
            <label><span>Banner image</span><input type="file" accept="image/*" (change)="pickFile($event, 'banner')" /></label>
            <label><span>Rules (PDF)</span><input type="file" accept="application/pdf" (change)="pickFile($event, 'rules')" /></label>
          </div>
          @if (detailsErrorCount() > 0) { <p class="step-hint" role="status">Still needed: {{ missing(detailErrors()) }}.</p> }
          <footer><button type="button" (click)="step.set('list')">Back</button><button type="button" class="primary" [disabled]="detailsErrorCount() > 0" (click)="step.set('events')">Continue to events</button></footer>
        </div>
      }

      @if (step() === 'events') {
        <div class="panel"><div class="events-heading"><div><h2>Events and fees</h2><p class="hint">Select the competitions players can enter, then set the format and capacity for each.</p></div><span class="event-count">{{ draft.events.length }} selected</span></div>
          <div class="fee-panel"><label class="fee"><span>How players pay <span class="req" aria-hidden="true">*</span></span><select [(ngModel)]="draft.fee_model"><option value="free">Free</option><option value="per_tournament">Once per player, per tournament</option><option value="per_event">Per player, per event</option></select></label>
          @if (draft.fee_model === 'per_tournament') { <label class="fee"><span>Tournament fee per player (₦) <span class="req" aria-hidden="true">*</span></span><input type="number" min="1" [ngModel]="draft.tournament_fee_kobo / 100" (ngModelChange)="draft.tournament_fee_kobo = roundKobo($event)" [class.invalid]="err('tournament_fee')" [attr.aria-invalid]="err('tournament_fee') ? 'true' : null" (blur)="touch('tournament_fee')" />@if (err('tournament_fee'); as message) { <small class="field-error">{{ message }}</small> }</label> }</div>
          <h3 class="event-list-title">Choose events <span class="req" aria-hidden="true">*</span></h3>
          @if (err('events'); as message) { <small class="field-error">{{ message }}</small> }
          <div class="event-list">
            @for (item of catalogEntries(); track item[0]) {
              <div class="event-row" [class.event-row--selected]="selected(item[0])"><label class="event-name"><input type="checkbox" [checked]="selected(item[0])" (change)="toggle(item[0])" /><span>{{ item[1].name }}</span></label>
                @if (config(item[0]); as event) {
                  <label><span>Format</span><select [(ngModel)]="event.format"><option value="single_elim">Single elimination</option><option value="double_elim">Double elimination</option><option value="round_robin">Round robin</option></select></label>
                  <label><span>Places</span><input type="number" min="2" [(ngModel)]="event.capacity" placeholder="Unlimited" [class.invalid]="err('capacity:' + item[0])" [attr.aria-invalid]="err('capacity:' + item[0]) ? 'true' : null" (blur)="touch('capacity:' + item[0])" />@if (err('capacity:' + item[0]); as message) { <small class="field-error">{{ message }}</small> }</label>
                  @if (draft.fee_model === 'per_event') { <label><span>Fee per player (₦) <span class="req" aria-hidden="true">*</span></span><input type="number" min="1" [ngModel]="event.fee_kobo / 100" (ngModelChange)="event.fee_kobo = roundKobo($event)" [class.invalid]="err('fee:' + item[0])" [attr.aria-invalid]="err('fee:' + item[0]) ? 'true' : null" (blur)="touch('fee:' + item[0])" />@if (err('fee:' + item[0]); as message) { <small class="field-error">{{ message }}</small> }</label> }
                }
              </div>
            }
          </div>
          @if (eventsErrorCount() > 0) { <p class="step-hint" role="status">Still needed: {{ missing(eventErrors()) }}.</p> }
          <footer><button type="button" (click)="step.set('details')">Back</button><button type="button" class="primary" [disabled]="eventsErrorCount() > 0" (click)="step.set('preview')">Preview</button></footer>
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
          <button type="button" (click)="step.set('preview')">Tournament details</button></div>

          <div class="entry-events" role="tablist" aria-label="Filter entries by event">
            <button type="button" role="tab" [class.current]="entryEventId() === null" [attr.aria-selected]="entryEventId() === null" (click)="entryEventId.set(null)">All events <span class="entry-events__count">{{ entries().length }}</span></button>
            @for (event of selectedTournament()?.events; track event.id) {
              <button type="button" role="tab" [class.current]="entryEventId() === event.id" [attr.aria-selected]="entryEventId() === event.id" (click)="entryEventId.set(event.id)">{{ event.name }} <span class="entry-events__count">{{ entryCountFor(event.id) }}</span></button>
            }
          </div>

          <div class="entry-stats" aria-live="polite">
            <div class="entry-stat"><span>Entries</span><strong>{{ entryStats().total }}</strong></div>
            <div class="entry-stat entry-stat--pending"><span>Pending review</span><strong>{{ entryStats().pending }}</strong></div>
            <div class="entry-stat entry-stat--approved"><span>Approved</span><strong>{{ entryStats().approved }}</strong></div>
            <div class="entry-stat entry-stat--rejected"><span>Rejected</span><strong>{{ entryStats().rejected }}</strong></div>
          </div>

          @if (visibleEntries().length) {
            <div class="entry-table-wrap">
              <table class="entry-table">
                <thead><tr>
                  <th scope="col">#</th>
                  <th scope="col">Player</th>
                  <th scope="col">Club</th>
                  @if (entryEventId() === null) { <th scope="col">Event</th> }
                  <th scope="col">Status</th>
                  <th scope="col">Entered</th>
                  <th scope="col"><span class="visually-hidden">Actions</span></th>
                </tr></thead>
                <tbody>
                  @for (entry of visibleEntries(); track entry.id; let i = $index) {
                    <tr>
                      <td class="entry-table__num">{{ i + 1 }}</td>
                      <td>
                        <div class="entrant"><strong>{{ entry.player?.name ?? 'Unknown player' }}</strong>@if (entry.player?.player_code) { <small>{{ entry.player?.player_code }}</small> }</div>
                        @if (entry.partner; as partner) { <div class="entrant entrant--partner"><strong>{{ partner.name }}</strong>@if (partner.player_code) { <small>{{ partner.player_code }}</small> }</div> }
                      </td>
                      <td>
                        <div class="entrant-club">{{ entry.player?.club?.name ?? 'No club' }}@if (entry.player?.club?.state) { <small>{{ entry.player?.club?.state }}</small> }</div>
                        @if (entry.partner; as partner) { <div class="entrant-club entrant--partner">{{ partner.club?.name ?? 'No club' }}@if (partner.club?.state) { <small>{{ partner.club?.state }}</small> }</div> }
                      </td>
                      @if (entryEventId() === null) { <td>{{ entry.event?.name }}</td> }
                      <td>
                        <span class="entry-status" [attr.data-status]="entry.status">{{ statusLabel(entry.status) }}</span>
                        @if (entry.refund_review_required) { <small class="refund">Refund review required</small> }
                        @if (entry.rejection_reason) { <small class="entry-reason">{{ entry.rejection_reason }}</small> }
                      </td>
                      <td class="entry-table__date" [attr.title]="entry.created_at ? (entry.created_at | date: dateTimeLong) : null">{{ entry.created_at ? (entry.created_at | date: dateLong) : '—' }}</td>
                      <td class="entry-table__actions">
                        @if (entry.status !== 'approved' && entry.status !== 'rejected' && entry.status !== 'withdrawn') {
                          <div class="actions">@if (entry.status === 'pending_review') { <button type="button" (click)="review(entry, 'approve')">Approve</button> }<button type="button" (click)="review(entry, 'reject')">Reject</button></div>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          } @else if (entries().length) {
            <p class="empty">No entries for this event yet.</p>
          } @else { <p class="empty">No entries yet. Players will appear here after registering.</p> }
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
  protected readonly publishedCount = computed(() => this.tournaments().filter(tournament => tournament.status === 'published').length);
  protected readonly upcomingCount = computed(() => this.tournaments().filter(tournament => tournament.start_date >= new Date().toISOString().slice(0, 10) && tournament.status !== 'draft').length);
  protected readonly selectedTournament = signal<TournamentV2 | null>(null);
  /** The event whose entries the Entries step shows; null shows every event. */
  protected readonly entryEventId = signal<number | null>(null);
  protected readonly visibleEntries = computed(() => {
    const id = this.entryEventId();
    return id === null ? this.entries() : this.entries().filter(entry => entry.tournament_event_id === id);
  });
  protected readonly entryStats = computed(() => {
    const list = this.visibleEntries();
    const count = (status: EventEntryV2['status']) => list.filter(entry => entry.status === status).length;
    return {total: list.length, pending: count('pending_review'), approved: count('approved'), rejected: count('rejected')};
  });
  protected readonly dateLong = DATE_LONG;
  protected readonly dateTimeLong = DATETIME_LONG;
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
  private readonly stateEndpoint = inject(StateEndpoint);
  protected readonly states = signal<string[]>([]);
  private readonly touched = new Set<string>();

  /** Mirrors StoreTournament rules in TournamentController::validated(), keyed by field. */
  protected detailErrors(): Record<string, string> {
    const d = this.draft; const e: Record<string, string> = {};
    const name = d.name.trim(); const venue = d.venue.trim();
    if (!name) e['name'] = 'Enter the tournament name.'; else if (name.length < 3) e['name'] = 'The name must be at least 3 characters.'; else if (name.length > 255) e['name'] = 'The name is too long (255 characters at most).';
    if (!venue) e['venue'] = 'Enter the venue.'; else if (venue.length > 255) e['venue'] = 'The venue is too long (255 characters at most).';
    if ((d.address ?? '').length > 255) e['address'] = 'The address is too long (255 characters at most).';
    if (d.state && this.states().length && !this.states().includes(d.state)) e['state'] = 'Choose a state from the list.';
    if (d.contact_email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.contact_email.trim())) e['contact_email'] = 'Enter a valid email address.';
    if (d.contact_phone) {
      const phone = nigerianPhone()({value: d.contact_phone} as AbstractControl);
      if (phone) e['contact_phone'] = phone['phoneIncomplete'] ? 'That phone number is too short. Use 08012345678 or +2348012345678.' : 'That phone number is too long. Use 08012345678 or +2348012345678.';
    }
    const start = d.start_date ? isoDay(d.start_date) : ''; const end = d.end_date ? isoDay(d.end_date) : '';
    if (!start) e['start_date'] = 'Pick the start date.';
    else if (!this.selectedTournament() && start < todayLocal()) e['start_date'] = 'The start date cannot be in the past.';
    if (!end) e['end_date'] = 'Pick the end date.'; else if (start && end < start) e['end_date'] = 'The end date cannot be before the start date.';
    const opens = d.registration_opens_at ? isoMinute(d.registration_opens_at) : ''; const closes = d.registration_closes_at ? isoMinute(d.registration_closes_at) : '';
    if (!opens) e['registration_opens_at'] = 'Pick when registration opens.';
    if (!closes) e['registration_closes_at'] = 'Pick when registration closes.';
    else if (opens && closes <= opens) e['registration_closes_at'] = 'Registration must close after it opens.';
    else if (start && closes > `${start}T00:00`) e['registration_closes_at'] = 'Registration must close before the tournament starts.';
    if (d.max_events_per_player !== null && d.max_events_per_player !== undefined && String(d.max_events_per_player) !== '' && (!Number.isInteger(Number(d.max_events_per_player)) || Number(d.max_events_per_player) < 1)) e['max_events_per_player'] = 'Enter a whole number of 1 or more, or leave blank for no limit.';
    if (d.prize_pool_kobo < 0) e['prize_pool'] = 'The prize pool cannot be negative.';
    return e;
  }
  protected eventErrors(): Record<string, string> {
    const d = this.draft; const e: Record<string, string> = {};
    if (!d.events.length) e['events'] = 'Select at least one event.';
    if (d.fee_model === 'per_tournament' && !(d.tournament_fee_kobo > 0)) e['tournament_fee'] = 'Enter the tournament fee (more than ₦0).';
    for (const event of d.events) {
      const capacity = event.capacity;
      if (capacity !== null && capacity !== undefined && String(capacity) !== '' && (!Number.isInteger(Number(capacity)) || Number(capacity) < 2)) e[`capacity:${event.code}`] = 'Places must be a whole number of 2 or more, or leave blank.';
      if (d.fee_model === 'per_event' && !(event.fee_kobo > 0)) e[`fee:${event.code}`] = 'Enter a fee (more than ₦0).';
    }
    return e;
  }
  protected detailsErrorCount(): number { return Object.keys(this.detailErrors()).length; }
  protected eventsErrorCount(): number { return Object.keys(this.eventErrors()).length; }
  protected touch(key: string): void { this.touched.add(key); }
  /** The message for one field, only once the admin has been in it. */
  protected err(key: string): string | null {
    if (!this.touched.has(key)) return null;
    const source = key === 'events' || key === 'tournament_fee' || key.startsWith('capacity:') || key.startsWith('fee:') ? this.eventErrors() : this.detailErrors();
    return source[key] ?? null;
  }
  protected missing(errors: Record<string, string>): string {
    return Object.keys(errors).map(key => FIELD_LABELS[key] ?? (key.startsWith('capacity:') ? `Places for ${this.catalog()[key.slice(9)]?.name ?? 'an event'}` : `Fee for ${this.catalog()[key.slice(4)]?.name ?? 'an event'}`)).join(', ');
  }

  ngOnInit(): void {
    this.stateEndpoint.list().subscribe(list => this.states.set(list));
    this.load(); this.api.catalog().subscribe(data => this.catalog.set(data));
    const id = Number(this.route.snapshot.queryParamMap.get('tournament'));
    if (id && this.route.snapshot.queryParamMap.get('tab') === 'results') {
      this.api.adminDetails(id).subscribe({next: tournament => { this.edit(tournament); this.step.set('results'); }, error: err => this.notice('error', err.error?.message ?? 'Could not open tournament.')});
    }
  }
  protected entryCountFor(eventId: number): number { return this.entries().filter(entry => entry.tournament_event_id === eventId).length; }
  protected statusLabel(status: EventEntryV2['status']): string {
    return {waitlisted: 'Waitlisted', awaiting_partner: 'Awaiting partner', payment_due: 'Payment due', pending_review: 'Pending review', approved: 'Approved', rejected: 'Rejected', withdrawn: 'Withdrawn'}[status];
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
  protected newTournament(): void { this.touched.clear(); this.draft = blank(); this.bannerFile = null; this.rulesFile = null; this.selectedTournament.set(null); this.step.set('details'); }
  protected edit(tournament: TournamentV2): void {
    this.selectedTournament.set(tournament);
    this.touched.clear();
    this.entryEventId.set(null); this.openResultEvent(null);
    this.bannerFile = null; this.rulesFile = null;
    this.draft = {...tournament, description: tournament.description ?? '', organiser: tournament.organiser ?? '', contact_email: tournament.contact_email ?? '', contact_phone: tournament.contact_phone ?? '', address: tournament.address ?? '', state: tournament.state ?? '', events: tournament.events.map(e => ({code: e.code, format: e.format, capacity: e.capacity, fee_kobo: e.fee_kobo}))};
    this.entryEventId.set(null);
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
    if (this.detailsErrorCount() > 0 || this.eventsErrorCount() > 0) { this.notice('error', 'Complete the tournament details and events first.'); return; }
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
