// Mirrors App\Http\Resources\RankingResource on abcin-api — M9. Rankings
// are computed live from match results, never stored, so this shape has
// no "id": `player.id` is the stable key to track by.

export type RankingCategory = 'active' | 'veteran';

export interface RankingPlayerSummary {
  id: number;
  name: string;
  player_code: string | null;
  category: RankingCategory | null;
  club: string | null;
  photo_url: string | null;
}

/** One match from a player's recent history, newest first. */
export interface RankingMove {
  opponent: string;
  points: number;
  result: 'win' | 'loss';
}

export interface RankingResource {
  rank: number;
  player: RankingPlayerSummary;
  points: number;
  // Positions moved (positive = up) since 30 days ago; null with no
  // match history that far back to compare against.
  delta: number | null;
  recent_moves: RankingMove[];
}

export interface ListRankingsParams {
  category?: RankingCategory;
  page?: number;
  per_page?: number;
}
