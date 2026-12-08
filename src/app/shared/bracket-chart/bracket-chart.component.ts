import {Component, OnInit, computed, inject, signal} from '@angular/core';
import {ActivatedRoute} from '@angular/router';
import {Store} from '@ngrx/store';
import {BracketEndpoint} from '../../api/endpoints/bracket.endpoint';
import {TournamentEndpoint} from '../../api/endpoints/tournament.endpoint';
import {
  BracketFormat,
  BracketMatch,
  BracketSide,
  BracketView,
  GroupStanding,
  roundLabel,
} from '../../api/models/bracket.model';
import {
  TOURNAMENT_FORMATS,
  TournamentResource,
  formatDateRange,
  formatLabel,
} from '../../api/models/tournament.model';
import {NAV_IMPORTS} from '../shared-imports';
import {NotificationActions} from '../../store/notification/notification.actions';

interface ChartColumn {
  key: string;
  title: string;
  matches: BracketMatch[];
  standings: GroupStanding | null;
}

interface ChartSection {
  key: BracketSide;
  title: string;
  columns: ChartColumn[];
}

/**
 * The M10b bracket chart, shared by the Content Manager editor
 * (/content-manager/tournaments/:id/chart) and the read-only public page
 * (/tournaments/:slug/chart). The route decides the mode through
 * `data: {editable: true}`.
 *
 * The match list is format-agnostic, so the chart is built by grouping the
 * same rows: round columns for elimination, group columns plus a standings
 * table for round robin. Results are entered one match at a time from the
 * panel under the draw — the API has to auto-advance the winner, so a single
 * click on the card must not write anything.
 *
 * TODO(M10-backend): correcting a recorded result needs the API to un-advance
 * the old winner first; today "Re-draw" is the reset path.
 */
@Component({
  selector: 'app-bracket-chart',
  standalone: true,
  imports: [...NAV_IMPORTS],
  template: `
    <section class="chart">
      <header class="chart__head">
        <div>
          <p class="eyebrow">{{ editable() ? 'Content manager' : 'Tournament draw' }}</p>
          @if (event(); as shown) {
            <h1>{{ shown.name }}</h1>
            <p class="muted">
              {{ formatLabel(shown.format) }} · {{ formatDateRange(shown.start_date, shown.end_date) }}
            </p>
          }
        </div>
        <a
          class="back"
          [routerLink]="editable() ? '/content-manager/tournaments' : ['/tournaments', event()?.slug ?? '']"
        >
          {{ editable() ? '← All tournaments' : '← Event' }}
        </a>
      </header>

      @if (loading()) {
        <p class="muted">Loading the event…</p>
      } @else if (event(); as shown) {
        <div class="cats" role="tablist" aria-label="Categories">
          @for (name of shown.categories; track name) {
            <button
              type="button"
              role="tab"
              class="cat"
              [class.is-active]="name === category()"
              [attr.aria-selected]="name === category()"
              [attr.data-category]="name"
              (click)="selectCategory(name)"
            >
              {{ name }}
            </button>
          }
        </div>

        @if (loading()) {
          <p class="muted">Loading the draw…</p>
        } @else if (view(); as drawn) {
          <div class="bar">
            <p class="bar__meta">
              <strong>{{ category() }}</strong>
              · {{ drawn.entrants.length }} entries ·
              {{ drawn.bracket.knockout_seeded ? 'knockout seeded from the groups' : formatLabel(drawn.bracket.format) }}
            </p>
            @if (editable()) {
              <div class="bar__actions">
                @if (drawn.bracket.format === 'round_robin' && !drawn.bracket.knockout_seeded) {
                  <button
                    type="button"
                    class="ghost"
                    data-action="seed-knockout"
                    [disabled]="busy()"
                    (click)="seedKnockout()"
                  >
                    Seed knockout
                  </button>
                }
                <button type="button" class="ghost" data-action="reseed" [disabled]="busy()" (click)="reseed()">
                  Re-draw
                </button>
              </div>
            }
          </div>

          @for (section of sections(); track section.key) {
            <section class="side" [attr.data-side]="section.key">
              @if (sections().length > 1) {
                <h2 class="side__title">{{ section.title }}</h2>
              }
              <div class="rounds">
                @for (column of section.columns; track column.key) {
                  <div class="round" [attr.data-round]="column.key">
                    <h3 class="round__title">{{ column.title }}</h3>

                    @if (column.standings; as table) {
                      <table class="standings">
                        <thead>
                          <tr>
                            <th scope="col">Player</th>
                            <th scope="col">P</th>
                            <th scope="col">W</th>
                            <th scope="col">L</th>
                            <th scope="col">Pts</th>
                          </tr>
                        </thead>
                        <tbody>
                          @for (row of table.rows; track row.entrant_id) {
                            <tr [attr.data-entrant]="row.entrant_id">
                              <td class="standings__name">{{ row.name }}</td>
                              <td>{{ row.played }}</td>
                              <td>{{ row.won }}</td>
                              <td>{{ row.lost }}</td>
                              <td class="standings__points">{{ row.points }}</td>
                            </tr>
                          }
                        </tbody>
                      </table>
                    }

                    <ul class="matches">
                      @for (match of column.matches; track match.id) {
                        <li>
                          <button
                            type="button"
                            class="match"
                            [attr.data-match]="match.id"
                            [class.is-done]="match.winner_id !== null"
                            [class.is-bye]="match.is_bye"
                            [class.is-picked]="selected()?.id === match.id"
                            [disabled]="!canRecord(match)"
                            (click)="choose(match)"
                          >
                            <span
                              class="slot"
                              [class.is-winner]="match.winner_id !== null && match.winner_id === match.player_a_id"
                            >
                              <span class="slot__name">{{
                                match.player_a_id === null ? (match.is_bye ? 'Bye' : 'TBD') : nameOf(match.player_a_id)
                              }}</span>
                              @if (match.winner_id !== null && match.winner_id === match.player_a_id) {
                                <span class="slot__tick" aria-label="Winner">✓</span>
                              }
                            </span>
                            <span class="slot" [class.is-winner]="match.winner_id !== null && match.winner_id === match.player_b_id">
                              <span class="slot__name">{{
                                match.player_b_id === null ? (match.is_bye ? 'Bye' : 'TBD') : nameOf(match.player_b_id)
                              }}</span>
                              @if (match.winner_id !== null && match.winner_id === match.player_b_id) {
                                <span class="slot__tick" aria-label="Winner">✓</span>
                              }
                            </span>
                            @if (match.score) {
                              <span class="score">{{ match.score }}</span>
                            }
                          </button>
                        </li>
                      }
                    </ul>
                  </div>
                }
              </div>
            </section>
          }

          @if (editable() && selected(); as picked) {
            <section class="result" role="dialog" aria-label="Record result">
              <header class="result__head">
                <h2>Record result</h2>
                <button type="button" class="icon" aria-label="Close" (click)="selected.set(null)">✕</button>
              </header>
              <p class="muted">
                {{ nameOf(picked.player_a_id) }} v {{ nameOf(picked.player_b_id) }}
              </p>

              <div class="result__winners">
                @for (player of [picked.player_a_id, picked.player_b_id]; track player) {
                  @if (player !== null) {
                    <button
                      type="button"
                      class="pick"
                      [class.is-picked]="winnerId() === player"
                      [attr.data-winner]="player"
                      (click)="winnerId.set(player)"
                    >
                      {{ nameOf(player) }}
                    </button>
                  }
                }
              </div>

              <label class="field">
                <span>Score</span>
                <input
                  type="text"
                  data-input="score"
                  placeholder="21-18, 21-15"
                  [value]="score()"
                  (input)="score.set($any($event.target).value)"
                />
              </label>

              <footer class="result__foot">
                @if (canWalkover(picked)) {
                  <button type="button" class="ghost" data-action="walkover" [disabled]="busy()" (click)="walkover(picked)">
                    Walkover
                  </button>
                }
                <button
                  type="button"
                  class="btn btn--primary"
                  data-action="save-result"
                  [disabled]="busy()"
                  (click)="saveResult()"
                >
                  {{ busy() ? 'Saving…' : 'Save result' }}
                </button>
              </footer>
            </section>
          }
        } @else if (editable()) {
          <section class="setup">
            <h2>Generate the draw</h2>
            <p class="muted">
              {{ approvedCount() }} approved {{ approvedCount() === 1 ? 'entry' : 'entries' }} in
              {{ category() }} — only approved entries can be drawn.
            </p>

            <div class="setup__row">
              <label class="field">
                <span>Format</span>
                <select [value]="format()" (change)="format.set($any($event.target).value)">
                  @for (option of formats; track option.value) {
                    <option [value]="option.value">{{ option.label }}</option>
                  }
                </select>
              </label>

              <label class="field">
                <span>Seeding</span>
                <select [value]="seeding()" (change)="seeding.set($any($event.target).value)">
                  <option value="random">Random draw</option>
                  <option value="manual">Registration order</option>
                </select>
              </label>
            </div>

            <button type="button" class="btn btn--primary" data-action="generate-bracket" [disabled]="busy()" (click)="generate()">
              {{ busy() ? 'Generating…' : 'Generate draw' }}
            </button>
          </section>
        } @else {
          <p class="muted">The draw for {{ category() }} has not been made yet.</p>
        }
      } @else {
        <h1>Event not found</h1>
        <p class="muted">That tournament may have been removed or the link may be incorrect.</p>
      }
    </section>
  `,
  styleUrl: './bracket-chart.component.scss',
})
export class BracketChartComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly tournaments = inject(TournamentEndpoint);
  private readonly brackets = inject(BracketEndpoint);
  private readonly store = inject(Store);

  protected readonly editable = signal(this.route.snapshot.data['editable'] === true);
  protected readonly event = signal<TournamentResource | null>(null);
  protected readonly category = signal('');
  protected readonly view = signal<BracketView | null>(null);
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);
  protected readonly approvedCount = signal(0);
  protected readonly format = signal<BracketFormat>('single_elim');
  protected readonly seeding = signal<'random' | 'manual'>('random');
  protected readonly selected = signal<BracketMatch | null>(null);
  protected readonly winnerId = signal<number | null>(null);
  protected readonly score = signal('');

  protected readonly formats = TOURNAMENT_FORMATS;
  protected readonly formatDateRange = formatDateRange;
  protected readonly formatLabel = formatLabel;

  private readonly names = computed(
    () => new Map((this.view()?.entrants ?? []).map((entrant) => [entrant.id, entrant.name])),
  );

  /** Same rows, regrouped for whichever format the draw uses. */
  protected readonly sections = computed<ChartSection[]>(() => {
    const drawn = this.view();

    if (!drawn) {
      return [];
    }

    const {bracket, matches, standings} = drawn;

    if (bracket.format === 'round_robin' && !bracket.knockout_seeded) {
      const groups = standings.length > 0 ? standings : this.groupsOf(matches);

      return [
        {
          key: 'group',
          title: 'Group stage',
          columns: groups.map((group) => ({
            key: `group-${group.group_name}`,
            title: `Group ${group.group_name}`,
            matches: matches
              .filter((match) => match.group_name === group.group_name)
              .sort((a, b) => a.slot - b.slot),
            standings: group,
          })),
        },
      ];
    }

    const sides: {key: BracketSide; title: string}[] =
      bracket.format === 'double_elim'
        ? [
            {key: 'winners', title: 'Winners bracket'},
            {key: 'losers', title: 'Losers bracket'},
            {key: 'grand_final', title: 'Grand final'},
          ]
        : [{key: 'winners', title: 'The draw'}];

    return sides
      .map((side) => {
        const sideMatches = matches.filter((match) => match.side === side.key);
        const rounds = [...new Set(sideMatches.map((match) => match.round))].sort((a, b) => a - b);

        return {
          key: side.key,
          title: side.title,
          columns: rounds.map((round) => {
            const roundMatches = sideMatches
              .filter((match) => match.round === round)
              .sort((a, b) => a.slot - b.slot);

            return {
              key: `${side.key}-${round}`,
              title: side.key === 'grand_final' ? 'Grand final' : roundLabel(round, roundMatches.length),
              matches: roundMatches,
              standings: null,
            };
          }),
        };
      })
      .filter((section) => section.columns.length > 0);
  });

  ngOnInit(): void {
    const identifier = this.route.snapshot.paramMap.get('id') ?? this.route.snapshot.paramMap.get('slug') ?? '';

    // The public page must not resolve a draft; the editor must.
    const request = this.editable()
      ? this.tournaments.adminDetails(identifier)
      : this.tournaments.details(identifier);

    request.subscribe(({data}) => {
      this.event.set(data);

      if (!data) {
        this.loading.set(false);
        return;
      }

      this.format.set(data.format);
      this.category.set(data.categories[0] ?? '');
      this.loadDraw();
    });
  }

  protected selectCategory(name: string): void {
    if (name === this.category()) {
      return;
    }

    this.category.set(name);
    this.loadDraw();
  }

  protected nameOf(id: number | null): string {
    return id === null ? '—' : this.names().get(id) ?? `Entry ${id}`;
  }

  protected canRecord(match: BracketMatch): boolean {
    return (
      this.editable() &&
      match.winner_id === null &&
      !match.is_bye &&
      (match.player_a_id !== null || match.player_b_id !== null)
    );
  }

  protected canWalkover(match: BracketMatch): boolean {
    return (
      (match.player_a_id === null || match.player_b_id === null) &&
      (match.player_a_id !== null || match.player_b_id !== null)
    );
  }

  protected choose(match: BracketMatch): void {
    if (!this.canRecord(match)) {
      return;
    }

    this.selected.set(match);
    this.winnerId.set(null);
    this.score.set('');
  }

  protected generate(): void {
    const event = this.event();

    if (!event || !this.category()) {
      return;
    }

    this.busy.set(true);

    this.brackets
      .generate(event.id, {category: this.category(), format: this.format(), seeding: this.seeding()})
      .subscribe({
        next: ({data}) => {
          this.busy.set(false);
          this.view.set(data);
          this.selected.set(null);
          this.notify('success', `${data.bracket.category} draw generated — ${data.entrants.length} entries.`);
        },
        error: (err) => {
          this.busy.set(false);
          this.notify('error', err.error?.message ?? 'That draw could not be generated.');
        },
      });
  }

  protected saveResult(): void {
    const drawn = this.view();
    const match = this.selected();
    const winner = this.winnerId();

    if (!drawn || !match) {
      return;
    }

    if (winner === null) {
      this.notify('error', 'Pick the winner of the match first.');
      return;
    }

    if (this.score().trim().length === 0) {
      this.notify('error', 'Enter the score, for example 21-18, 21-15.');
      return;
    }

    this.busy.set(true);

    this.brackets
      .recordResult(drawn.bracket.id, match.id, {winner_id: winner, score: this.score().trim()})
      .subscribe({
        next: ({data}) => {
          this.busy.set(false);
          this.view.set(data);
          this.selected.set(null);
          this.notify('success', 'Result recorded and the winner advanced.');
        },
        error: (err) => {
          this.busy.set(false);
          this.notify('error', err.error?.message ?? 'That result could not be saved.');
        },
      });
  }

  protected walkover(match: BracketMatch): void {
    const drawn = this.view();

    if (!drawn) {
      return;
    }

    this.busy.set(true);

    this.brackets.walkover(drawn.bracket.id, match.id).subscribe({
      next: ({data}) => {
        this.busy.set(false);
        this.view.set(data);
        this.selected.set(null);
        this.notify('success', 'Walkover recorded.');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify('error', err.error?.message ?? 'That walkover could not be saved.');
      },
    });
  }

  protected reseed(): void {
    const drawn = this.view();

    if (!drawn) {
      return;
    }

    this.busy.set(true);

    this.brackets.reseed(drawn.bracket.id).subscribe({
      next: ({data}) => {
        this.busy.set(false);
        this.view.set(data);
        this.selected.set(null);
        this.notify('success', 'Draw re-shuffled — every result was cleared.');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify('error', err.error?.message ?? 'That draw could not be re-shuffled.');
      },
    });
  }

  protected seedKnockout(): void {
    const drawn = this.view();

    if (!drawn) {
      return;
    }

    this.busy.set(true);

    this.brackets.seedKnockout(drawn.bracket.id).subscribe({
      next: ({data}) => {
        this.busy.set(false);
        this.view.set(data);
        this.notify('success', 'The top two of every group are into the knockout draw.');
      },
      error: (err) => {
        this.busy.set(false);
        this.notify('error', err.error?.message ?? 'The knockout could not be seeded.');
      },
    });
  }

  private loadDraw(): void {
    const event = this.event();

    if (!event) {
      return;
    }

    this.loading.set(true);
    this.view.set(null);
    this.selected.set(null);

    this.brackets.view(event.id, this.category()).subscribe(({data}) => {
      this.view.set(data);
      this.loading.set(false);
    });

    if (this.editable()) {
      this.tournaments.registrations(event.id).subscribe(({data}) => {
        this.approvedCount.set(
          data.filter(
            (registration) => registration.category === this.category() && registration.status === 'approved',
          ).length,
        );
      });
    }
  }

  /** Empty group tables, so an undrawn round robin still lists its fixtures. */
  private groupsOf(matches: BracketMatch[]): GroupStanding[] {
    const names = [...new Set(matches.map((match) => match.group_name).filter((name): name is string => name !== null))];

    return names.sort().map((groupName) => ({
      group_name: groupName,
      rows: [...this.names().entries()]
        .filter(([id]) =>
          matches.some(
            (match) =>
              match.group_name === groupName && (match.player_a_id === id || match.player_b_id === id),
          ),
        )
        .map(([id, name]) => ({
          entrant_id: id,
          name,
          played: 0,
          won: 0,
          lost: 0,
          points: 0,
        })),
    }));
  }

  private notify(level: 'success' | 'error', message: string): void {
    this.store.dispatch(NotificationActions.show({level, message}));
  }
}
