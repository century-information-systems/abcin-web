// Mirrors App\Http\Resources\PublicPlayerResource and
// PublicPlayerProfileResource on abcin-api. Only identity, approved club
// memberships and match record are exposed publicly — no contact details.

export interface PublicPlayerClub {
  id: number;
  club_code: string | null;
  name: string;
  state: string | null;
  logo_url: string | null;
}

export interface PublicPlayerResource {
  player_code: string;
  name: string;
  photo_url: string | null;
  category: 'active' | 'veteran' | null;
  gender: string | null;
  verified_year: string | null;
  club: PublicPlayerClub | null;
}

export interface PublicPlayerMembership {
  club_code: string | null;
  club_name: string | null;
  state: string | null;
  type: string | null;
  approved_at: string | null;
}

export interface PublicPlayerMatch {
  id: number;
  opponent_name: string | null;
  category: string | null;
  result: 'win' | 'loss' | null;
  points: number;
  tournament_name: string | null;
  played_on: string | null;
}

export interface PublicPlayerProfileResource extends PublicPlayerResource {
  record: {wins: number; losses: number; matches: number; points: number};
  memberships: PublicPlayerMembership[];
  recent_results: PublicPlayerMatch[];
}

export interface ListPublicPlayersParams {
  search?: string;
  category?: string;
  club?: string;
  zone?: string;
  page?: number;
  per_page?: number;
}

/** Nigeria's six geopolitical zones — same values as App\Enums\Zone. */
export const PLAYER_ZONES = [
  'North Central',
  'North East',
  'North West',
  'South East',
  'South South',
  'South West',
];
