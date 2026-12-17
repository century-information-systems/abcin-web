import {Component, OnInit, computed, inject, input, signal} from '@angular/core';
import {ActivatedRoute, RouterLink} from '@angular/router';
import {FormsModule} from '@angular/forms';
import {Store} from '@ngrx/store';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {EventEntryV2, TournamentEventV2, TournamentV2} from '../../api/models/tournament-v2.model';
import {selectUser} from '../../store/auth/auth.reducer';
import {formatLongDateRange, formatLongDateTime} from '../../shared/date-formats';
import {NotificationActions} from '../../store/notification/notification.actions';
import {AdBoxComponent} from '../ads/ad-box.component';

@Component({
  selector: 'app-tournament-v2-page', standalone: true, imports: [RouterLink, FormsModule, AdBoxComponent],
  template: `
    <main class="page" [class.page--embedded]="embedded()">
      @if (!embedded()) { <a class="back" routerLink="/tournaments">All tournaments</a> }
      @if (tournament(); as item) {
        @if (!embedded()) {
          <header class="hero"><span>ABCIN tournament</span><h1>{{ item.name }}</h1><p>{{ item.description }}</p>
            <div class="facts"><strong>{{ formatRange(item.start_date, item.end_date) }}</strong><strong>{{ item.venue }}, {{ item.state }}</strong></div></header>
        }
        @if (item.banner_url) { <img class="banner" [src]="item.banner_url" alt="Tournament banner" /> }
        @if (item.rules_url) { <p class="rules-link"><a [href]="item.rules_url" target="_blank" rel="noopener">Read tournament rules (PDF) <span aria-hidden="true">↗</span></a></p> }
        @if (item.fee_model === 'per_tournament') { <div class="tournament-fee"><div><span class="fee-label">One payment for the tournament</span><strong>₦{{ (item.tournament_fee_kobo / 100).toLocaleString() }}</strong><p>Pay once per player, regardless of how many events you enter.</p></div></div> }
        <div class="layout"><section><div class="events-heading"><h2>Choose your events</h2><p>Select an event to register. For doubles, your partner must accept the invitation.</p></div>
          @for (event of item.events; track event.id) {
            <article class="event"><div class="event-main"><h3>{{ event.name }}</h3><p>{{ format(event.format) }}</p>
              <div class="event-meta">@if (item.fee_model === 'per_event') { <span class="event-price">{{ price(item, event) }}</span> } @else if (item.fee_model === 'free') { <span class="event-price">Free entry</span> }
                <span class="availability">{{ event.places_left === null ? 'Open entry' : event.places_left === 0 ? 'Waitlist open' : event.places_left + ' places left' }}</span></div></div>
              <div class="event-actions"><a class="draw-link" [routerLink]="['/tournaments', item.slug, 'draw', event.id]">View draw</a>
              @if (player() && registrationOpen(item)) {
                <button type="button" (click)="choose(event)">Enter event</button>
              } @else if (!player() && registrationOpen(item)) { <a class="enter-link" routerLink="/auth/login">Sign in to enter</a> }</div>
            </article>
          }
          @if (!player()) { <p class="signin">Sign in with a player account to register. <a routerLink="/auth/login">Sign in</a></p> }
        </section>
        <aside><h2>Before you enter</h2><p>Registration closes {{ formatDateTime(item.registration_closes_at) }}.</p>
          <p>{{ item.max_events_per_player === null ? 'No tournament-wide event limit.' : 'Maximum ' + item.max_events_per_player + ' events per player.' }}</p>
          <p>Every entry is reviewed by an admin. Paid entries are reviewed after payment is confirmed.</p>
          @if (myEntries().length) { <h3>Your entries</h3>
            @for (entry of myEntries(); track entry.id) {
              <div class="my-entry"><strong>{{ entry.event?.name }}</strong><span>{{ entry.status.replace('_', ' ') }}</span>
                @if (entry.rejection_reason) { <small>{{ entry.rejection_reason }}</small> }
                @if (entry.status === 'awaiting_partner' && entry.partner_id === playerId()) { <button type="button" (click)="accept(entry)">Accept invitation</button> }
                @if (entry.status === 'payment_due' && entry.my_payment_status !== 'completed') { <button type="button" (click)="pay(entry)">Pay entry fee</button> }
                @if (entry.status === 'payment_due' && entry.my_payment_status === 'completed') { <small>Waiting for your partner to pay.</small> }
                @if (entry.status !== 'approved' && entry.status !== 'rejected' && entry.status !== 'withdrawn') { <button type="button" (click)="withdraw(entry)">Withdraw entry</button> }
              </div>
            }
          }
          @if (!embedded()) { <app-ad-box /> }
        </aside></div>
        @if (chosen(); as event) {
          <div class="dialog" role="dialog" aria-modal="true" [attr.aria-label]="'Enter ' + event.name"><div class="dialog__panel">
            <button type="button" class="close" (click)="chosen.set(null)" aria-label="Close">×</button><h2>{{ event.name }}</h2>
            <p>{{ item.fee_model === 'per_tournament' ? 'The tournament fee is paid once per player.' : price(item, event) + '.' }} {{ event.capacity === null ? 'No entry limit.' : 'If places fill, you will join the waitlist without paying.' }}</p>
            @if (event.side_size === 2) { <label>Find your partner<input [(ngModel)]="partnerSearch" (ngModelChange)="searchPartner()" placeholder="Search player name" /></label>
              @for (candidate of partners(); track candidate.id) { <button type="button" class="candidate" [class.picked]="partnerId() === candidate.id" (click)="partnerId.set(candidate.id)">{{ candidate.name }} {{ candidate.player_code }}</button> }
            }
            <footer><button type="button" (click)="chosen.set(null)">Cancel</button><button type="button" class="primary" [disabled]="busy() || (event.side_size === 2 && !partnerId())" (click)="enter(event)">Confirm entry</button></footer>
          </div></div>
        }
      } @else { <h1>Tournament unavailable</h1><p>The tournament may be a draft or the link may be incorrect.</p> }
    </main>
  `,
  styleUrl: './tournament-v2-page.component.scss',
})
export class TournamentV2PageComponent implements OnInit {
  readonly embedded = input(false);
  private readonly api = inject(TournamentV2Endpoint);
  private readonly route = inject(ActivatedRoute);
  private readonly store = inject(Store);
  protected readonly tournament = signal<TournamentV2 | null>(null);
  protected readonly myEntries = signal<EventEntryV2[]>([]);
  protected readonly chosen = signal<TournamentEventV2 | null>(null);
  protected readonly partners = signal<{id: number; name: string; player_code: string | null}[]>([]);
  protected readonly partnerId = signal<number | null>(null);
  protected readonly busy = signal(false);
  protected partnerSearch = '';
  protected readonly user = this.store.selectSignal(selectUser);
  protected readonly player = computed(() => this.user()?.role === 'player');
  protected readonly playerId = computed(() => this.user()?.player?.id ?? null);
  protected readonly formatRange = formatLongDateRange;
  protected readonly formatDateTime = formatLongDateTime;

  ngOnInit(): void { this.api.publicDetails(this.route.snapshot.paramMap.get('slug') ?? '').subscribe({next: item => { this.tournament.set(item); this.reloadEntries(); }, error: () => this.tournament.set(null)}); }
  protected format(value: string): string { return value.replaceAll('_', ' '); }
  protected registrationOpen(item: TournamentV2): boolean { const now = Date.now(); return item.status === 'published' && !item.registration_closed_at && now >= Date.parse(item.registration_opens_at + '+01:00') && now <= Date.parse(item.registration_closes_at + '+01:00'); }
  protected price(t: TournamentV2, event: TournamentEventV2): string { return t.fee_model === 'free' ? 'Free' : t.fee_model === 'per_tournament' ? `₦${(t.tournament_fee_kobo / 100).toLocaleString()} once per player` : `₦${(event.fee_kobo / 100).toLocaleString()} per player`; }
  protected choose(event: TournamentEventV2): void { this.chosen.set(event); this.partnerId.set(null); this.partners.set([]); this.partnerSearch = ''; }
  protected searchPartner(): void { if (this.partnerSearch.trim().length < 2) { this.partners.set([]); return; } this.api.players(this.partnerSearch.trim()).subscribe(data => this.partners.set(data)); }
  protected enter(event: TournamentEventV2): void { this.busy.set(true); this.api.enter(event.id, this.partnerId() ?? undefined).subscribe({next: entry => { this.busy.set(false); this.chosen.set(null); this.reloadEntries(); this.notice('success', entry.status === 'waitlisted' ? 'Added to the waitlist.' : 'Entry submitted.'); }, error: err => { this.busy.set(false); this.notice('error', err.error?.message ?? 'Could not enter this event.'); }}); }
  protected accept(entry: EventEntryV2): void { this.api.accept(entry.id).subscribe({next: () => this.reloadEntries(), error: err => this.notice('error', err.error?.message ?? 'Could not accept invitation.')}); }
  protected pay(entry: EventEntryV2): void { this.api.pay(entry.id, `${location.origin}/payments/tournament-callback`).subscribe({next: data => location.assign(data.authorization_url), error: err => this.notice('error', err.error?.message ?? 'Could not start payment.')}); }
  protected withdraw(entry: EventEntryV2): void { if (!window.confirm('Withdraw this entry?')) return; this.api.withdraw(entry.id).subscribe({next: () => this.reloadEntries(), error: err => this.notice('error', err.error?.message ?? 'Could not withdraw entry.')}); }
  private reloadEntries(): void { if (this.player()) this.api.myEntries().subscribe(data => this.myEntries.set(data.filter(e => e.event?.tournament_id === this.tournament()?.id))); }
  private notice(level: 'success' | 'error', message: string): void { this.store.dispatch(NotificationActions.show({level, message})); }
}
