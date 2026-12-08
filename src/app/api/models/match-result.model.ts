// Mirrors App\Http\Resources\MatchResultResource on abcin-api — M9.

import {RankingCategory} from './ranking.model';

export type MatchOutcome = 'win' | 'loss';

export interface MatchResultResource {
  id: number;
  player: {id: number; name: string; player_code: string | null};
  opponent_id: number | null;
  opponent_name: string;
  category: RankingCategory;
  result: MatchOutcome;
  points: number;
  tournament_name: string | null;
  played_on: string;
  recorded_by: string;
  notes: string | null;
  created_at: string | null;
}

export interface ListMatchResultsParams {
  player_id?: number;
  category?: RankingCategory;
  page?: number;
  per_page?: number;
}

/** Field names match StoreMatchResultRequest. */
export interface RecordMatchResultDto {
  player_id: number;
  opponent_id?: number | null;
  opponent_name?: string;
  result: MatchOutcome;
  points: number;
  opponent_points?: number;
  tournament_name?: string;
  played_on: string;
  notes?: string;
}

/** Field names match UpdateMatchResultRequest. */
export interface UpdateMatchResultDto {
  result?: MatchOutcome;
  points?: number;
  tournament_name?: string | null;
  played_on?: string;
  notes?: string | null;
}
