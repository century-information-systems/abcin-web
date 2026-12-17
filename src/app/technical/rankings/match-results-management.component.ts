import {Component, OnInit, inject, signal} from '@angular/core';
import {FormControl, FormGroup, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {debounceTime, distinctUntilChanged, of, switchMap} from 'rxjs';
import {MatchResultEndpoint} from '../../api/endpoints/match-result.endpoint';
import {PlayerEndpoint} from '../../api/endpoints/player.endpoint';
import {PaginationMeta} from '../../api/models/api-envelope.model';
import {MatchOutcome, MatchResultResource} from '../../api/models/match-result.model';
import {PlayerResource} from '../../api/models/player.model';
import {RankingCategory} from '../../api/models/ranking.model';
import {DATE_LONG} from '../../shared/date-formats';
import {PortalHeaderComponent, PortalHeaderDetail} from '../../shared/portal-header/portal-header.component';
import {FORM_IMPORTS, FORMAT_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

const EMPTY_META: PaginationMeta = {current_page: 1, per_page: 15, total: 0, last_page: 1};

/**
 * Technical, Content Manager and Super Admin record ranking-point results; the public
 * rankings on the landing page and /ranking are computed from these (M9).
 * A win against a registered opponent mirrors their loss automatically —
 * see RankingService::recordMatch on the API — so this form only ever
 * creates one entry per submission.
 */
@Component({
  selector: 'app-match-results-management',
  standalone: true,
  imports: [...FORM_IMPORTS, ...FORMAT_IMPORTS, PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        eyebrow="Rankings"
        title="Ranking Points"
        lede="Rankings on the public site are totalled from these results — recording a win against a registered player automatically logs their loss too."
        [details]="headerDetails()"
      >
        <button heroActions type="button" class="btn btn--primary" (click)="openRecord()">Record result</button>
      </app-portal-header>

      <div class="toolbar">
        <select aria-label="Filter by category" [value]="categoryFilter()" (change)="onCategoryFilterChange($event)">
          <option value="">All categories</option>
          <option value="active">Active</option>
          <option value="veteran">Veteran</option>
        </select>
      </div>

      @if (error()) {
        <section class="card card--error" role="alert">
          <h2>Match results could not be loaded</h2>
          <p>{{ error() }}</p>
        </section>
      }

      <section class="card">
        <div class="table-wrap">
          <table class="results">
            <thead>
              <tr>
                <th>Player</th>
                <th>Opponent</th>
                <th>Category</th>
                <th>Result</th>
                <th class="right">Points</th>
                <th>Played</th>
                <th class="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              @for (row of rows(); track row.id) {
                <tr>
                  <td>{{ row.player.name }}</td>
                  <td>{{ row.opponent_name }}</td>
                  <td class="cap">{{ row.category }}</td>
                  <td>
                    <span class="pill" [attr.data-status]="row.result === 'win' ? 'active' : 'suspended'">{{ row.result }}</span>
                  </td>
                  <td class="right">{{ row.points }}</td>
                  <td class="mono">{{ row.played_on | date: DATE_LONG }}</td>
                  <td class="right">
                    <button type="button" class="ghost ghost--danger" [disabled]="actingId() === row.id" (click)="remove(row)">
                      Delete
                    </button>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="7" class="empty">
                    @if (loading()) {
                      Loading match results…
                    } @else {
                      No match results recorded yet.
                    }
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <footer class="pager">
          <button type="button" class="btn btn--sm" [disabled]="loading() || meta().current_page <= 1" (click)="goToPage(meta().current_page - 1)">
            Previous
          </button>
          <span>Page {{ meta().current_page }} of {{ meta().last_page }}</span>
          <button type="button" class="btn btn--sm" [disabled]="loading() || meta().current_page >= meta().last_page" (click)="goToPage(meta().current_page + 1)">
            Next
          </button>
        </footer>
      </section>
    </section>

    @if (dialogOpen()) {
      <div class="modal">
        <button type="button" class="modal__scrim" aria-label="Close dialog" (click)="closeRecord()"></button>

        <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="result-dialog-title">
          <div class="modal__head">
            <h2 id="result-dialog-title">Record a match result</h2>
            <button type="button" class="modal__close" aria-label="Close" (click)="closeRecord()">×</button>
          </div>

          <form [formGroup]="form" (ngSubmit)="save()">
            <div class="field">
              <span>Player</span>
              @if (selectedPlayer(); as player) {
                <div class="selected-player">
                  <span>{{ player.name }} @if (player.category) { ({{ player.category }}) }</span>
                  <button type="button" (click)="clearPlayer()">Change</button>
                </div>
              } @else {
                <div class="search-field">
                  <input type="text" placeholder="Search by name…" [formControl]="playerSearch" />
                  @if (playerResults().length) {
                    <div class="search-results">
                      @for (result of playerResults(); track result.id) {
                        <button type="button" (click)="selectPlayer(result)">{{ result.name }} — {{ result.category ?? 'no category' }}</button>
                      }
                    </div>
                  }
                </div>
              }
              @if (form.controls.player_id.touched && form.controls.player_id.invalid) {
                <em class="err">Search for and select a player.</em>
              }
            </div>

            <div class="opponent-toggle">
              <button type="button" [class.is-active]="opponentMode() === 'registered'" (click)="opponentMode.set('registered')">Registered player</button>
              <button type="button" [class.is-active]="opponentMode() === 'free_text'" (click)="opponentMode.set('free_text')">Someone else</button>
            </div>

            @if (opponentMode() === 'registered') {
              <div class="field">
                <span>Opponent</span>
                @if (selectedOpponent(); as opponent) {
                  <div class="selected-player">
                    <span>{{ opponent.name }}</span>
                    <button type="button" (click)="clearOpponent()">Change</button>
                  </div>
                } @else {
                  <div class="search-field">
                    <input type="text" placeholder="Search by name…" [formControl]="opponentSearch" />
                    @if (opponentResults().length) {
                      <div class="search-results">
                        @for (result of opponentResults(); track result.id) {
                          <button type="button" (click)="selectOpponent(result)">{{ result.name }}</button>
                        }
                      </div>
                    }
                  </div>
                }
              </div>
            } @else {
              <label>
                <span>Opponent's name</span>
                <input type="text" formControlName="opponent_name" placeholder="e.g. Viktor Axelsen" />
                @if (form.controls.opponent_name.touched && form.controls.opponent_name.invalid) {
                  <em class="err">An opponent name is required.</em>
                }
              </label>
            }

            <div class="field-row">
              <label>
                <span>Result</span>
                <select formControlName="result">
                  <option value="win">Win</option>
                  <option value="loss">Loss</option>
                </select>
              </label>

              <label>
                <span>Points</span>
                <input type="number" min="0" step="1" formControlName="points" />
              </label>
            </div>

            @if (opponentMode() === 'registered') {
              <label>
                <span>Opponent's points (for their mirrored result)</span>
                <input type="number" min="0" step="1" formControlName="opponent_points" />
              </label>
            }

            <div class="field-row">
              <label>
                <span>Date played</span>
                <input type="date" formControlName="played_on" />
              </label>

              <label>
                <span>Tournament (optional)</span>
                <input type="text" formControlName="tournament_name" placeholder="e.g. Lagos Open" />
              </label>
            </div>

            @if (formError()) {
              <p class="field-error" role="alert">{{ formError() }}</p>
            }

            <div class="modal__actions">
              <button type="button" class="btn" (click)="closeRecord()">Cancel</button>
              <button [class.is-loading]="saving()" type="submit" class="btn btn--primary" [disabled]="saving()">Record result</button>
            </div>
          </form>
        </div>
      </div>
    }
  `,
  styleUrl: './match-results-management.component.scss',
})
export class MatchResultsManagementComponent implements OnInit {
  private readonly matchResultEndpoint = inject(MatchResultEndpoint);
  private readonly playerEndpoint = inject(PlayerEndpoint);
  private readonly store = inject(Store);

  protected readonly DATE_LONG = DATE_LONG;
  protected readonly rows = signal<MatchResultResource[]>([]);
  protected readonly meta = signal<PaginationMeta>(EMPTY_META);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly actingId = signal<number | null>(null);
  protected readonly categoryFilter = signal<RankingCategory | ''>('');

  protected readonly dialogOpen = signal(false);
  protected readonly saving = signal(false);
  protected readonly formError = signal('');
  protected readonly opponentMode = signal<'registered' | 'free_text'>('free_text');

  protected readonly playerSearch = new FormControl('', {nonNullable: true});

  protected headerDetails(): PortalHeaderDetail[] {
    return [
      {label: 'Results recorded', value: this.meta().total},
      {label: 'Page', value: `${this.meta().current_page} of ${this.meta().last_page}`},
      {label: 'Category filter', value: this.categoryFilter() === 'active' ? 'Active' : this.categoryFilter() === 'veteran' ? 'Veteran' : 'All categories'},
      {label: 'Scope', value: 'Ranking points'},
    ];
  }
  protected readonly opponentSearch = new FormControl('', {nonNullable: true});
  protected readonly playerResults = signal<PlayerResource[]>([]);
  protected readonly opponentResults = signal<PlayerResource[]>([]);
  protected readonly selectedPlayer = signal<PlayerResource | null>(null);
  protected readonly selectedOpponent = signal<PlayerResource | null>(null);

  protected readonly form = new FormGroup({
    player_id: new FormControl<number | null>(null, {validators: [Validators.required]}),
    opponent_name: new FormControl('', {nonNullable: true}),
    result: new FormControl<MatchOutcome>('win', {nonNullable: true}),
    points: new FormControl(10, {nonNullable: true, validators: [Validators.required, Validators.min(0)]}),
    opponent_points: new FormControl(0, {nonNullable: true, validators: [Validators.min(0)]}),
    played_on: new FormControl(new Date().toISOString().slice(0, 10), {nonNullable: true}),
    tournament_name: new FormControl('', {nonNullable: true}),
  });

  private page = 1;

  ngOnInit(): void {
    this.load();

    this.playerSearch.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((term) =>
          term.trim().length >= 2 ? this.playerEndpoint.list({search: term, per_page: 6}) : of({data: []}),
        ),
      )
      .subscribe((response) => this.playerResults.set(response.data));

    this.opponentSearch.valueChanges
      .pipe(
        debounceTime(300),
        distinctUntilChanged(),
        switchMap((term) =>
          term.trim().length >= 2 ? this.playerEndpoint.list({search: term, per_page: 6}) : of({data: []}),
        ),
      )
      .subscribe((response) => this.opponentResults.set(response.data));
  }

  protected onCategoryFilterChange(event: Event): void {
    this.categoryFilter.set((event.target as HTMLSelectElement).value as RankingCategory | '');
    this.page = 1;
    this.load();
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected openRecord(): void {
    this.form.reset({
      player_id: null,
      opponent_name: '',
      result: 'win',
      points: 10,
      opponent_points: 0,
      played_on: new Date().toISOString().slice(0, 10),
      tournament_name: '',
    });
    this.selectedPlayer.set(null);
    this.selectedOpponent.set(null);
    this.opponentMode.set('free_text');
    this.formError.set('');
    this.dialogOpen.set(true);
  }

  protected closeRecord(): void {
    this.dialogOpen.set(false);
  }

  protected selectPlayer(player: PlayerResource): void {
    this.selectedPlayer.set(player);
    this.form.controls.player_id.setValue(player.id);
    this.playerSearch.setValue('');
    this.playerResults.set([]);
  }

  protected clearPlayer(): void {
    this.selectedPlayer.set(null);
    this.form.controls.player_id.setValue(null);
  }

  protected selectOpponent(player: PlayerResource): void {
    this.selectedOpponent.set(player);
    this.opponentSearch.setValue('');
    this.opponentResults.set([]);
  }

  protected clearOpponent(): void {
    this.selectedOpponent.set(null);
  }

  protected save(): void {
    const opponentRegistered = this.opponentMode() === 'registered';
    const opponent = this.selectedOpponent();

    if (this.form.invalid || (opponentRegistered && !opponent) || (!opponentRegistered && !this.form.controls.opponent_name.value.trim())) {
      this.form.markAllAsTouched();
      this.formError.set(opponentRegistered && !opponent ? 'Search for and select an opponent, or switch to "Someone else".' : '');

      return;
    }

    const {player_id, opponent_name, result, points, opponent_points, played_on, tournament_name} = this.form.getRawValue();
    this.saving.set(true);
    this.formError.set('');

    this.matchResultEndpoint
      .record({
        player_id: player_id!,
        opponent_id: opponentRegistered ? opponent!.id : undefined,
        opponent_name: opponentRegistered ? undefined : opponent_name.trim(),
        result,
        points,
        opponent_points: opponentRegistered ? opponent_points : undefined,
        played_on,
        tournament_name: tournament_name.trim() || undefined,
      })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.closeRecord();
          this.load();
          this.notify('success', 'Match result recorded.');
        },
        error: (err) => {
          this.saving.set(false);
          this.formError.set(err.error?.message ?? 'That result could not be recorded.');
        },
      });
  }

  protected remove(row: MatchResultResource): void {
    this.actingId.set(row.id);

    this.matchResultEndpoint.delete(row.id).subscribe({
      next: () => {
        this.actingId.set(null);
        this.load();
        this.notify('success', 'Match result deleted.');
      },
      error: (err) => {
        this.actingId.set(null);
        this.notify('error', err.error?.message ?? 'That result could not be deleted.');
      },
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set('');

    this.matchResultEndpoint.list({category: this.categoryFilter() || undefined, page: this.page}).subscribe({
      next: ({data, meta}) => {
        this.rows.set(data);
        this.meta.set(meta);
        this.loading.set(false);
      },
      error: (err) => {
        this.loading.set(false);
        this.error.set(err.error?.message ?? 'Check your connection and reload the page.');
      },
    });
  }

  private notify(level: 'success' | 'error' | 'info', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
