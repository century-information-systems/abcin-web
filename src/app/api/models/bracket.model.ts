// M10b Brackets. One format-agnostic match table covers all three formats, per
// §3 of the Requirements doc: elimination rounds link to their parent through
// `next_match_id`, double-elimination additionally names the losers-bracket
// destination in `loser_next_match_id`, and round-robin matches carry a
// `group_name` with no parent at all.

export type BracketFormat = 'single_elim' | 'double_elim' | 'round_robin';
export type BracketSide = 'winners' | 'losers' | 'grand_final' | 'group';

export interface BracketEntrant {
  /** Registration id — the entrant, not the person's user id. */
  id: number;
  name: string;
}

export interface BracketMatch {
  id: number;
  side: BracketSide;
  round: number;
  slot: number;
  group_name: string | null;
  player_a_id: number | null;
  player_b_id: number | null;
  winner_id: number | null;
  score: string | null;
  next_match_id: number | null;
  /** Where the loser drops for double elimination; null otherwise. */
  loser_next_match_id: number | null;
  /** A padded slot the opponent walks through — not a played match. */
  is_bye: boolean;
}

export interface BracketResource {
  id: number;
  tournament_id: number;
  category: string;
  format: BracketFormat;
  /** Set once a round-robin's standings seed a knockout stage. */
  knockout_seeded: boolean;
}

export interface GroupStandingRow {
  entrant_id: number;
  name: string;
  played: number;
  won: number;
  lost: number;
  points: number;
}

export interface GroupStanding {
  group_name: string;
  rows: GroupStandingRow[];
}

export interface BracketView {
  bracket: BracketResource;
  entrants: BracketEntrant[];
  matches: BracketMatch[];
  standings: GroupStanding[];
}

export interface GenerateBracketDto {
  category: string;
  format: BracketFormat;
  /** Random draw or the registration order as a manual seeding. */
  seeding: 'random' | 'manual';
}

export interface RecordResultDto {
  winner_id: number;
  score: string;
}

/** "Semi-finals", "Final"… derived from how many matches a round still holds. */
export function roundLabel(round: number, matchesInRound: number): string {
  if (matchesInRound === 1) {
    return 'Final';
  }

  if (matchesInRound === 2) {
    return 'Semi-finals';
  }

  if (matchesInRound === 4) {
    return 'Quarter-finals';
  }

  return `Round ${round}`;
}
