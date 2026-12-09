import {Injectable} from '@angular/core';
import {Observable, delay, of, throwError} from 'rxjs';
import {CreateGameResultDto, GameResultResource, ResultSide, sideLabel} from '../models/game-result.model';
import {TOURNAMENT_CATEGORIES} from '../models/tournament.model';

/**
 * M10c Game Results fixtures.
 *
 * TODO(M10-backend): replace with
 *   GET  /game-results?category=&tournament_id=&page=
 *   POST /game-results
 * Recording a bracket match must insert its game_results row in the same
 * transaction as the bracket match update (see BracketEndpoint.recordResult).
 * A ranking-recalculation job is deliberately left stubbed — §12 of the
 * Requirements doc keeps the formula open, and the job can read game_results
 * without this table changing shape.
 */
const LATENCY_MS = 170;

let nextResultId = 7;

let RESULTS: GameResultResource[] = [
  result(1, "Men's Singles", ['Chidi Okafor'], ['Adeleke Okonkwo'], '21-18, 21-15', 'a', '2026-12-06'),
  result(
    2,
    "Women's Doubles",
    ['Fatima Nwosu', 'Aiseli Sheu'],
    ['Ngozi Eze', 'Halima Bello'],
    '21-19, 15-21, 21-17',
    'a',
    '2026-12-06',
  ),
  result(3, 'Para-Badminton', ['Ifeanyi Obi'], ['Musa Danjuma'], '21-12, 21-14', 'a', '2026-12-05'),
  result(4, "Men's Singles", ['Taiwo Musa'], ['Chinedu Ibe'], '21-16, 21-19', 'a', '2026-12-05'),
  result(5, "Women's Singles", ['Zainab Yusuf'], ['Aiseli Sheu'], '21-11, 21-13', 'a', '2026-12-04'),
  result(
    6,
    'Mixed Doubles',
    ['Chidi Okafor', 'Fatima Nwosu'],
    ['Samuel Adeyemi', 'Ngozi Eze'],
    '14-21, 21-18, 21-16',
    'a',
    '2026-12-03',
  ),
];

function result(
  id: number,
  category: string,
  sideA: string[],
  sideB: string[],
  score: string,
  winner: 'a' | 'b',
  playedOn: string,
): GameResultResource {
  return {
    id,
    bracket_match_id: null,
    tournament_id: null,
    tournament_name: null,
    category,
    side_a: side(sideA),
    side_b: side(sideB),
    score,
    winner,
    played_on: playedOn,
  };
}

function side(names: string[]): ResultSide {
  return {ids: [], names};
}

@Injectable({providedIn: 'root'})
export class GameResultEndpoint {
  /** Newest first — the order the Results tab lists them in. */
  list(): Observable<{data: GameResultResource[]}> {
    return of({data: [...RESULTS]}).pipe(delay(LATENCY_MS));
  }

  create(dto: CreateGameResultDto): Observable<{data: GameResultResource}> {
    const problem = this.validate(dto);

    if (problem) {
      return throwError(() => ({error: {message: problem}})).pipe(delay(LATENCY_MS));
    }

    const saved = this.push(dto, this.tournamentNameOf(dto.tournament_id));

    return of({data: saved}).pipe(delay(LATENCY_MS));
  }

  /**
   * Called by BracketEndpoint once a bracket match is scored, so the Results
   * tab lists drawn matches and standalone ones together.
   */
  recordFromBracket(dto: CreateGameResultDto, tournamentName: string | null): GameResultResource {
    return this.push(dto, tournamentName);
  }

  /**
   * A corrected bracket result takes its game_results rows with it — including
   * the rows of every later match that had to be un-played. The API deletes
   * them in the same transaction; here they simply leave the fixture store.
   */
  removeForMatches(matchIds: number[]): number {
    if (matchIds.length === 0) {
      return 0;
    }

    const before = RESULTS.length;

    RESULTS = RESULTS.filter(
      (result) => result.bracket_match_id === null || !matchIds.includes(result.bracket_match_id),
    );

    return before - RESULTS.length;
  }

  private push(dto: CreateGameResultDto, tournamentName: string | null): GameResultResource {
    const saved: GameResultResource = {
      id: nextResultId++,
      bracket_match_id: dto.bracket_match_id ?? null,
      tournament_id: dto.tournament_id,
      tournament_name: tournamentName,
      category: dto.category,
      side_a: {ids: [...dto.side_a.ids], names: [...dto.side_a.names]},
      side_b: {ids: [...dto.side_b.ids], names: [...dto.side_b.names]},
      score: dto.score,
      winner: dto.winner,
      played_on: dto.played_on,
    };

    RESULTS = [saved, ...RESULTS].sort((a, b) => b.played_on.localeCompare(a.played_on) || b.id - a.id);

    return saved;
  }

  private validate(dto: CreateGameResultDto): string | null {
    if (!TOURNAMENT_CATEGORIES.includes(dto.category)) {
      return 'Pick a recognised category for the result.';
    }

    if (dto.side_a.names.length === 0 || dto.side_b.names.length === 0) {
      return 'Both sides of the match need a name.';
    }

    if (dto.side_a.names.length > 2 || dto.side_b.names.length > 2) {
      return 'A side is one player or a pair.';
    }

    if (sideLabel(dto.side_a).toLowerCase() === sideLabel(dto.side_b).toLowerCase()) {
      return 'A side cannot play itself.';
    }

    if (dto.score.trim().length === 0) {
      return 'Enter the score, for example 21-18, 21-15.';
    }

    if (!/^\d{4}-\d{2}-\d{2}$/.test(dto.played_on)) {
      return 'Pick the day the match was played.';
    }

    if (dto.played_on > new Date().toISOString().slice(0, 10)) {
      return 'A result cannot be dated in the future.';
    }

    return null;
  }

  private tournamentNameOf(tournamentId: number | null): string | null {
    if (tournamentId === null) {
      return null;
    }

    // Resolved from the tournament store at write time in the real API; kept
    // as a name here so the Results tab never needs a second lookup.
    return TOURNAMENT_NAMES.get(tournamentId) ?? null;
  }
}

// Set by TournamentEndpoint's fixtures; small enough that duplicating the three
// names beats a circular dependency between the two endpoints.
const TOURNAMENT_NAMES = new Map<number, string>([
  [1, 'ABCIN National Open 2027'],
  [2, 'Lagos Junior Open'],
  [3, 'ABCIN Masters 2027'],
]);
