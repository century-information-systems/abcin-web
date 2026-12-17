import {Component, OnInit, inject, signal} from '@angular/core';
import {FormBuilder, Validators} from '@angular/forms';
import {Store} from '@ngrx/store';
import {GameResultEndpoint} from '../../api/endpoints/game-result.endpoint';
import {TournamentEndpoint} from '../../api/endpoints/tournament.endpoint';
import {
  CreateGameResultDto,
  GameResultResource,
  ResultWinner,
  ResultSide,
  loserSide,
  resultContext,
  sideLabel,
  winnerSide,
} from '../../api/models/game-result.model';
import {
  TOURNAMENT_CATEGORIES,
  TournamentResource,
  formatDay,
} from '../../api/models/tournament.model';
import {PortalHeaderComponent} from '../../shared/portal-header/portal-header.component';
import {FORM_IMPORTS} from '../../shared/shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

/**
 * M10c "Results" — the Content Manager's quick-entry form for matches that are
 * not part of a tracked draw, plus the recent-results list. Results scored on a
 * bracket chart land in the same list on their own, so this page is never the
 * only way a result reaches the API.
 *
 * A side is typed as free text ("Taiwo Musa", or "Chidi Okafor / Fatima Nwosu"
 * for a pair) because the fixture has no player directory to pick from; the
 * real API resolves those names to player ids on write.
 */
@Component({
  selector: 'app-cm-results',
  standalone: true,
  imports: [...FORM_IMPORTS, PortalHeaderComponent],
  template: `
    <section class="page">
      <app-portal-header
        eyebrow="Content manager"
        title="Results"
        lede="Log a match played outside a tracked draw — a friendly, a league night, a cup final. Bracket matches record themselves."
      >
        <span heroMeta class="count">{{ results().length }} recent result{{ results().length === 1 ? '' : 's' }}</span>
      </app-portal-header>

      <form class="entry" [formGroup]="form" (ngSubmit)="submit()">
        <h2>Quick entry</h2>

        <div class="grid">
          <label class="field">
            <span>Side A</span>
            <input type="text" formControlName="side_a" placeholder="Taiwo Musa" />
          </label>

          <label class="field">
            <span>Side B</span>
            <input type="text" formControlName="side_b" placeholder="Chinedu Ibe" />
          </label>

          <label class="field">
            <span>Category</span>
            <select formControlName="category">
              @for (category of categories; track category) {
                <option [value]="category">{{ category }}</option>
              }
            </select>
          </label>

          <label class="field">
            <span>Played on</span>
            <input type="date" formControlName="played_on" />
          </label>

          <label class="field">
            <span>Score</span>
            <input type="text" formControlName="score" placeholder="21-18, 21-15" />
          </label>

          <label class="field">
            <span>Winner</span>
            <select formControlName="winner">
              <option value="a">Side A</option>
              <option value="b">Side B</option>
            </select>
          </label>

          <label class="field">
            <span>Tournament</span>
            <select formControlName="tournament_id">
              <option value="">Standalone result</option>
              @for (event of tournaments(); track event.id) {
                <option [value]="event.id">{{ event.name }}</option>
              }
            </select>
          </label>
        </div>

        <button [class.is-loading]="saving()" type="submit" class="btn btn--primary" data-action="record-result" [disabled]="saving()">
          {{ saving() ? 'Saving…' : 'Save result' }}
        </button>
      </form>

      <section class="recent">
        <h2>Recent results</h2>

        @if (loading()) {
          <p class="muted">Loading the results…</p>
        } @else {
          <div class="table-wrap">
            <table class="results">
              <thead>
                <tr>
                  <th scope="col">Played</th>
                  <th scope="col">Category</th>
                  <th scope="col">Match</th>
                  <th scope="col">Score</th>
                  <th scope="col">Winner</th>
                  <th scope="col">Source</th>
                </tr>
              </thead>
              <tbody>
                @for (row of results(); track row.id) {
                  <tr [attr.data-result]="row.id">
                    <td class="when">{{ formatDay(row.played_on) }}</td>
                    <td class="context">{{ resultContext(row) }}</td>
                    <td class="pair">
                      <span [class.lost]="row.winner === 'b'">{{ sideLabel(row.side_a) }}</span>
                      <span class="versus">v</span>
                      <span [class.lost]="row.winner === 'a'">{{ sideLabel(row.side_b) }}</span>
                    </td>
                    <td class="score">{{ row.score }}</td>
                    <td class="winner">{{ sideLabel(winnerSide(row)) }}</td>
                    <td>
                      <span class="pill" [attr.data-source]="row.bracket_match_id === null ? 'standalone' : 'bracket'">
                        {{ row.bracket_match_id === null ? 'Standalone' : 'Bracket #' + row.bracket_match_id }}
                      </span>
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="6" class="muted">No results yet — the first one starts the record.</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </section>
    </section>
  `,
  styleUrl: './results.component.scss',
})
export class ResultsComponent implements OnInit {
  private readonly endpoint = inject(GameResultEndpoint);
  private readonly tournamentsEndpoint = inject(TournamentEndpoint);
  private readonly fb = inject(FormBuilder);
  private readonly store = inject(Store);

  protected readonly results = signal<GameResultResource[]>([]);
  protected readonly tournaments = signal<TournamentResource[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);

  protected readonly categories = TOURNAMENT_CATEGORIES;
  protected readonly sideLabel = sideLabel;
  protected readonly winnerSide = winnerSide;
  protected readonly resultContext = resultContext;

  protected readonly formatDay = formatDay;

  private readonly today = new Date().toISOString().slice(0, 10);

  protected readonly form = this.fb.nonNullable.group({
    side_a: ['', [Validators.required, Validators.minLength(2)]],
    side_b: ['', [Validators.required, Validators.minLength(2)]],
    category: ["Men's Singles", Validators.required],
    played_on: [this.today, Validators.required],
    score: ['', [Validators.required, Validators.minLength(3)]],
    winner: ['a' as ResultWinner, Validators.required],
    tournament_id: [''],
  });

  ngOnInit(): void {
    this.load();

    this.tournamentsEndpoint.adminList().subscribe(({data}) => this.tournaments.set(data));
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();
    const dto: CreateGameResultDto = {
      tournament_id: raw.tournament_id === '' ? null : Number(raw.tournament_id),
      category: raw.category,
      side_a: this.sideOf(raw.side_a),
      side_b: this.sideOf(raw.side_b),
      score: raw.score.trim(),
      winner: raw.winner,
      played_on: raw.played_on,
    };

    this.saving.set(true);

    this.endpoint.create(dto).subscribe({
      next: ({data}) => {
        this.saving.set(false);
        this.load();
        this.form.reset({
          side_a: '',
          side_b: '',
          category: raw.category,
          played_on: raw.played_on,
          score: '',
          winner: 'a',
          tournament_id: raw.tournament_id,
        });
        this.notify(
          'success',
          `${sideLabel(winnerSide(data))} beat ${sideLabel(loserSide(data))} — result saved.`,
        );
      },
      error: (err) => {
        this.saving.set(false);
        this.notify('error', err.error?.message ?? 'That result could not be saved.');
      },
    });
  }

  private load(): void {
    this.endpoint.list().subscribe(({data}) => {
      this.results.set(data);
      this.loading.set(false);
    });
  }

  /** "/" separates a pair, matching how the form's placeholder reads. */
  private sideOf(value: string): ResultSide {
    return {
      ids: [],
      names: value
        .split('/')
        .map((name) => name.trim())
        .filter((name) => name.length > 0),
    };
  }

  private notify(level: 'success' | 'error', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
