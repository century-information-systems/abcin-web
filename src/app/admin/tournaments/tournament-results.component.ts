import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {Router} from '@angular/router';
import {GameResultV2, GameResultsV2Endpoint} from '../../api/endpoints/game-results-v2.endpoint';
import {TournamentV2Endpoint} from '../../api/endpoints/tournament-v2.endpoint';
import {TournamentV2} from '../../api/models/tournament-v2.model';
import {PortalHeaderComponent, PortalHeaderDetail} from '../../shared/portal-header/portal-header.component';

@Component({
  selector: 'app-tournament-results', standalone: true, imports: [FormsModule, PortalHeaderComponent],
  template: `
    <main class="results">
      <app-portal-header
        eyebrow="Administration"
        title="Results"
        lede="Review scores across tournament draws."
        [details]="headerDetails()"
      >
        <button heroActions class="btn btn--primary" type="button" (click)="adding.set(true)">Add result</button>
      </app-portal-header>
      <div class="scope"><label for="tournament-filter">Tournament</label><select id="tournament-filter" [ngModel]="tournamentId()" (ngModelChange)="tournamentId.set($event); eventFilter.set('')"><option [ngValue]="null">All tournaments</option>@for (tournament of tournaments(); track tournament.id) { <option [ngValue]="tournament.id">{{ tournament.name }}</option> }</select><span>{{ scoped().length }} recorded matches in scope</span></div>
      <section class="scoreboard" aria-label="Results overview"><div><span>Recorded results</span><strong>{{ scoped().length }}</strong><small>Completed match records</small></div><div><span>Tournaments</span><strong>{{ tournamentCount() }}</strong><small>With recorded results</small></div><div><span>Events</span><strong>{{ eventCount() }}</strong><small>With recorded results</small></div></section>
      <section class="ledger"><div class="ledger-head"><div><h2>Match results</h2><p>Scores entered from tournament draws.</p></div><div class="table-filters"><label>Event<select [ngModel]="eventFilter()" (ngModelChange)="eventFilter.set($event)"><option value="">All events</option>@for (event of events(); track event) { <option [value]="event">{{ event }}</option> }</select></label><label>Outcome<select [ngModel]="outcomeFilter()" (ngModelChange)="outcomeFilter.set($event)"><option value="">All outcomes</option><option value="played">Played</option><option value="walkover">Walkover</option><option value="retirement">Retirement</option></select></label></div></div>
        <div class="table-wrap"><table><thead><tr><th>Date</th><th>Tournament / event</th><th>Player A</th><th>Club</th><th>Player B</th><th>Club</th><th>Winner</th><th>Score</th></tr></thead><tbody>@for (row of filtered(); track row.id) { <tr><td class="date">{{ row.played_on.slice(0, 10) }}</td><td><strong>{{ row.tournament_name || 'Standalone' }}</strong><small>{{ row.event_name || row.category }}</small></td><td>{{ names(row.side_a) }}</td><td class="club">{{ names(row.side_a_clubs) }}</td><td>{{ names(row.side_b) }}</td><td class="club">{{ names(row.side_b_clubs) }}</td><td class="winner">{{ names(row.winner === 'a' ? row.side_a : row.side_b) }}</td><td><span class="score">{{ row.score }}</span></td></tr> } @empty { <tr><td class="empty" colspan="8">No results match these filters. Choose another tournament or event.</td></tr> }</tbody></table></div>
      </section>
      @if (adding()) { <div class="modal" role="dialog" aria-modal="true" aria-label="Choose tournament"><div class="modal-panel"><h2>Add a result</h2><p>Choose the tournament whose match you want to score.</p><label for="result-tournament">Tournament</label><select id="result-tournament" [ngModel]="addTournamentId()" (ngModelChange)="addTournamentId.set($event)"><option [ngValue]="null">Choose tournament</option>@for (tournament of tournaments(); track tournament.id) { <option [ngValue]="tournament.id">{{ tournament.name }}</option> }</select><footer><button type="button" (click)="adding.set(false)">Cancel</button><button type="button" class="primary" [disabled]="!addTournamentId()" (click)="openTournament()">Continue to matches</button></footer></div></div> }
    </main>`,
  styleUrl: './tournament-results.component.scss',
})
export class TournamentResultsComponent implements OnInit {
  private readonly api = inject(GameResultsV2Endpoint);
  private readonly tournamentApi = inject(TournamentV2Endpoint);
  private readonly router = inject(Router);
  protected readonly rows = signal<GameResultV2[]>([]);
  protected readonly tournaments = signal<TournamentV2[]>([]);
  protected readonly tournamentId = signal<number | null>(null);
  protected readonly eventFilter = signal('');
  protected readonly outcomeFilter = signal('');
  protected readonly adding = signal(false);
  protected readonly addTournamentId = signal<number | null>(null);
  protected readonly scoped = computed(() => this.rows().filter(row => this.tournamentId() === null || row.tournament_id === this.tournamentId()));
  protected readonly events = computed(() => [...new Set(this.scoped().map(row => row.event_name || row.category))].sort());
  protected readonly tournamentCount = computed(() => new Set(this.scoped().map(row => row.tournament_id).filter((id): id is number => id !== null)).size);
  protected readonly eventCount = computed(() => new Set(this.scoped().map(row => row.tournament_event_id).filter((id): id is number => id !== null)).size);
  protected readonly headerDetails = computed<PortalHeaderDetail[]>(() => [
    {label: 'Recorded results', value: this.scoped().length},
    {label: 'Tournaments', value: this.tournamentCount()},
    {label: 'Events', value: this.eventCount()},
  ]);
  protected readonly filtered = computed(() => this.scoped().filter(row => (!this.eventFilter() || (row.event_name || row.category) === this.eventFilter()) && (!this.outcomeFilter() || row.outcome === this.outcomeFilter())));
  protected names(values: string[] | undefined): string { return values?.length ? values.join(' / ') : '—'; }
  ngOnInit(): void { this.api.list().subscribe(data => this.rows.set(data)); this.tournamentApi.adminList().subscribe(data => this.tournaments.set(data)); }
  protected openTournament(): void { const id = this.addTournamentId(); if (id) void this.router.navigate(['/admin/tournaments'], {queryParams: {tournament: id, tab: 'results'}}); }
}
