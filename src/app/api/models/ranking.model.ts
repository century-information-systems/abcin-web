// M9 Rankings. The shape GET /rankings?category= returns. Rank lives on the
// row, not in the array index, so a category can hold gaps while the Content
// Manager is editing it; points are plain integers (no kobo-style ledger here).
// A player with no row in a category is "unranked", which is why the API sends
// an `unranked` list alongside the leaderboard instead of a rank of 0.

export type RankingDiscipline = 'badminton' | 'para';

export interface RankingCategory {
  id: number;
  name: string;
  discipline: RankingDiscipline;
  period: string;
}

export interface RankingEntryResource {
  id: number;
  category_id: number;
  player_id: number;
  player_name: string;
  club_name: string;
  initials: string;
  rank: number;
  points: number;
  /** Points gained or lost since the previous period: drives the public arrows. */
  points_change: number;
}

export interface UnrankedPlayer {
  player_id: number;
  player_name: string;
  club_name: string;
  initials: string;
}

export interface RankingBoard {
  category: RankingCategory;
  entries: RankingEntryResource[];
  unranked: UnrankedPlayer[];
}

/** One row of the bulk re-rank call; rank is 1-based and must be contiguous. */
export interface RankingRowDraft {
  player_id: number;
  rank: number;
  points: number;
}

export interface UpdateRankingsDto {
  rows: RankingRowDraft[];
}

/** Compact answer for GET /players/{id}/ranking. */
export interface PlayerRanking {
  category_id: number;
  category_name: string;
  rank: number | null;
  points: number | null;
}

/** "1st", "2nd", "23rd" — the public leaderboards never render a bare number. */
export function ordinal(rank: number): string {
  const remainder = rank % 100;

  if (remainder >= 11 && remainder <= 13) {
    return `${rank}th`;
  }

  switch (rank % 10) {
    case 1:
      return `${rank}st`;
    case 2:
      return `${rank}nd`;
    case 3:
      return `${rank}rd`;
    default:
      return `${rank}th`;
  }
}

/** Initials tile used wherever a player headshot is missing. */
export function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter((part) => part.length > 0)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/** "+40", "−20", or "—" for no movement. */
export function formatPointsChange(change: number): string {
  if (change === 0) {
    return '—';
  }

  return `${change > 0 ? '+' : '−'}${Math.abs(change)}`;
}
