// M10c Game Results. One row per completed match. `bracket_match_id` is set
// when the result came from a tracked draw and null for a standalone result,
// which is the case the Content Manager's quick-entry form exists for. Each
// side is a pair for doubles, hence the arrays.

export type ResultWinner = 'a' | 'b';

export interface ResultSide {
  /** Player ids in the real API. Empty in the fixture: it has no player directory. */
  ids: number[];
  names: string[];
}

export interface GameResultResource {
  id: number;
  bracket_match_id: number | null;
  tournament_id: number | null;
  tournament_name: string | null;
  category: string;
  side_a: ResultSide;
  side_b: ResultSide;
  score: string;
  winner: ResultWinner;
  /** ISO day the match was played. */
  played_on: string;
}

export interface CreateGameResultDto {
  bracket_match_id?: number | null;
  tournament_id: number | null;
  category: string;
  side_a: ResultSide;
  side_b: ResultSide;
  score: string;
  winner: ResultWinner;
  played_on: string;
}

/** "Fatima Nwosu / Aiseli Sheu" — one label per side. */
export function sideLabel(side: ResultSide): string {
  return side.names.length > 0 ? side.names.join(' / ') : 'Unknown entry';
}

export function winnerSide(result: GameResultResource): ResultSide {
  return result.winner === 'a' ? result.side_a : result.side_b;
}

export function loserSide(result: GameResultResource): ResultSide {
  return result.winner === 'a' ? result.side_b : result.side_a;
}

/** "National Open · Men's Singles", or just the category for a standalone row. */
export function resultContext(result: GameResultResource): string {
  return result.tournament_name ? `${result.tournament_name} · ${result.category}` : result.category;
}
