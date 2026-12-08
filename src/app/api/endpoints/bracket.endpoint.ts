import {Injectable, inject} from '@angular/core';
import {Observable, delay, of, switchMap, throwError} from 'rxjs';
import {
  BracketEntrant,
  BracketMatch,
  BracketResource,
  BracketView,
  GenerateBracketDto,
  RecordResultDto,
} from '../models/bracket.model';
import {
  IdSource,
  applyResult,
  generateDoubleElimination,
  generateRoundRobin,
  generateSingleElimination,
  qualifiersFrom,
  standingsFor,
} from '../bracket.engine';
import {TournamentEndpoint} from './tournament.endpoint';
import {GameResultEndpoint} from './game-result.endpoint';

interface BracketState {
  bracket: BracketResource;
  entrants: BracketEntrant[];
  matches: BracketMatch[];
}

/**
 * M10b fixtures. Entrants are the approved event_registrations for the
 * tournament and category, which is exactly what the API will read.
 *
 * TODO(M10-backend): replace with
 *   POST  /tournaments/{id}/brackets/generate
 *   GET   /tournaments/{id}/brackets?category=
 *   PATCH /bracket-matches/{id}            (score + winner, auto-advance)
 *   PATCH /bracket-matches/{id}/walkover
 *   PATCH /bracket-matches/{id}/reseed
 *   POST  /brackets/{id}/seed-knockout
 * Recording a result must also write a GameResult row for M10c.
 */
const LATENCY_MS = 160;

@Injectable({providedIn: 'root'})
export class BracketEndpoint {
  private readonly tournaments = inject(TournamentEndpoint);
  private readonly results = inject(GameResultEndpoint);

  private readonly states: BracketState[] = [];
  private nextBracketId = 1;
  private nextMatchId = 1;
  private readonly ids: IdSource = {next: () => this.nextMatchId++};

  view(tournamentId: number, category: string): Observable<{data: BracketView | null}> {
    return of({data: this.viewOf(tournamentId, category)}).pipe(delay(LATENCY_MS));
  }

  generate(tournamentId: number, dto: GenerateBracketDto): Observable<{data: BracketView}> {
    return this.tournaments.registrations(tournamentId).pipe(
      switchMap(({data}) => {
        const approved = data.filter(
          (registration) => registration.category === dto.category && registration.status === 'approved',
        );

        if (approved.length < 2) {
          return this.reject('A draw needs at least two approved entries in that category.');
        }

        const entrants: BracketEntrant[] = approved.map((registration) => ({
          id: registration.id,
          name: registration.registrant_name,
        }));

        if (dto.seeding === 'random') {
          shuffle(entrants);
        }

        const state: BracketState = {
          bracket: {
            id: this.nextBracketId++,
            tournament_id: tournamentId,
            category: dto.category,
            format: dto.format,
            knockout_seeded: false,
          },
          entrants,
          matches: buildMatches(dto.format, entrants, this.ids),
        };

        this.states.splice(0, this.states.length, ...this.states.filter(
          (candidate) =>
            !(candidate.bracket.tournament_id === tournamentId && candidate.bracket.category === dto.category),
        ));
        this.states.push(state);

        return of({data: this.toView(state)}).pipe(delay(LATENCY_MS));
      }),
    );
  }

  recordResult(bracketId: number, matchId: number, dto: RecordResultDto): Observable<{data: BracketView}> {
    const state = this.stateById(bracketId);

    if (!state) {
      return this.reject('That bracket does not exist.');
    }

    const match = state.matches.find((candidate) => candidate.id === matchId);

    if (!match) {
      return this.reject('That match is not on this bracket.');
    }

    if (match.player_a_id === null || match.player_b_id === null) {
      return this.reject('Both players must be known before a result can be recorded.');
    }

    if (dto.winner_id !== match.player_a_id && dto.winner_id !== match.player_b_id) {
      return this.reject('The winner must be one of the two players in the match.');
    }

    state.matches = applyResult(state.matches, matchId, dto.winner_id, dto.score);
    this.logResult(state, matchId, dto.winner_id, dto.score);

    return of({data: this.toView(state)}).pipe(delay(LATENCY_MS));
  }

  walkover(bracketId: number, matchId: number): Observable<{data: BracketView}> {
    const state = this.stateById(bracketId);
    const match = state?.matches.find((candidate) => candidate.id === matchId);

    if (!state || !match) {
      return this.reject('That match is not on this bracket.');
    }

    if ((match.player_a_id === null) === (match.player_b_id === null)) {
      return this.reject('A walkover needs exactly one player present.');
    }

    const winnerId = match.player_a_id ?? match.player_b_id;
    state.matches = applyResult(state.matches, matchId, winnerId as number, 'W/O');

    return of({data: this.toView(state)}).pipe(delay(LATENCY_MS));
  }

  /** Re-draw the same entrants, clearing every result. */
  reseed(bracketId: number): Observable<{data: BracketView}> {
    const state = this.stateById(bracketId);

    if (!state) {
      return this.reject('That bracket does not exist.');
    }

    const entrants = [...state.entrants];
    shuffle(entrants);
    state.entrants = entrants;
    state.matches = buildMatches(state.bracket.format, entrants, this.ids);
    state.bracket.knockout_seeded = false;

    return of({data: this.toView(state)}).pipe(delay(LATENCY_MS));
  }

  /** Round robin → knockout: the top two of each group enter a single-elim draw. */
  seedKnockout(bracketId: number): Observable<{data: BracketView}> {
    const state = this.stateById(bracketId);

    if (!state) {
      return this.reject('That bracket does not exist.');
    }

    if (state.bracket.format !== 'round_robin') {
      return this.reject('Only a round-robin stage can seed a knockout.');
    }

    // Final standings only: a half-played group would seed on alphabetical order.
    if (state.matches.some((match) => match.side === 'group' && match.winner_id === null)) {
      return this.reject('Finish every group match before seeding the knockout.');
    }

    const standings = standingsFor(state.matches, state.entrants);
    const qualifiers = qualifiersFrom(standings);

    if (qualifiers.length < 2) {
      return this.reject('Enter some group results before seeding the knockout.');
    }

    state.matches = generateSingleElimination(qualifiers, this.ids);
    state.bracket.knockout_seeded = true;

    return of({data: this.toView(state)}).pipe(delay(LATENCY_MS));
  }

  /**
   * M10c: a scored match is also a game_result, so the Results tab lists drawn
   * matches next to standalone ones. Walkovers are skipped — nobody played.
   * TODO(M10-backend): both rows go in one transaction.
   */
  private logResult(state: BracketState, matchId: number, winnerId: number, score: string): void {
    const match = state.matches.find((candidate) => candidate.id === matchId);

    if (!match) {
      return;
    }

    const loserId = match.player_a_id === winnerId ? match.player_b_id : match.player_a_id;

    if (loserId === null) {
      return;
    }

    const nameOf = (id: number): string =>
      state.entrants.find((entrant) => entrant.id === id)?.name ?? `Entry ${id}`;

    this.results.recordFromBracket(
      {
        bracket_match_id: matchId,
        tournament_id: state.bracket.tournament_id,
        category: state.bracket.category,
        side_a: {ids: [winnerId], names: [nameOf(winnerId)]},
        side_b: {ids: [loserId], names: [nameOf(loserId)]},
        score,
        winner: 'a',
        played_on: new Date().toISOString().slice(0, 10),
      },
      this.tournaments.find(String(state.bracket.tournament_id))?.name ?? null,
    );
  }

  private viewOf(tournamentId: number, category: string): BracketView | null {
    const state = this.states.find(
      (candidate) =>
        candidate.bracket.tournament_id === tournamentId && candidate.bracket.category === category,
    );

    return state ? this.toView(state) : null;
  }

  private toView(state: BracketState): BracketView {
    const isGroupStage = state.bracket.format === 'round_robin' && !state.bracket.knockout_seeded;

    return {
      bracket: {...state.bracket},
      entrants: [...state.entrants],
      matches: state.matches.map((match) => ({...match})),
      standings: isGroupStage ? standingsFor(state.matches, state.entrants) : [],
    };
  }

  private stateById(bracketId: number): BracketState | undefined {
    return this.states.find((candidate) => candidate.bracket.id === bracketId);
  }

  private reject(message: string): Observable<never> {
    return throwError(() => ({error: {message}})).pipe(delay(LATENCY_MS));
  }
}

function buildMatches(
  format: BracketResource['format'],
  entrants: BracketEntrant[],
  ids: IdSource,
): BracketMatch[] {
  switch (format) {
    case 'double_elim':
      return generateDoubleElimination(entrants, ids);
    case 'round_robin':
      return generateRoundRobin(entrants, ids);
    default:
      return generateSingleElimination(entrants, ids);
  }
}

/** Fisher–Yates; a "random" draw is the seeding method the plan names. */
function shuffle<T>(items: T[]): void {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    const value = items[index] as T;
    items[index] = items[swap] as T;
    items[swap] = value;
  }
}
