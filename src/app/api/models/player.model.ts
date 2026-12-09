// Mirrors the M4 player resources on abcin-api: App\Http\Resources\
// {PlayerResource, MembershipResource} plus the field names of
// StorePlayerRequest / UpdateClubSelectionRequest / UpdatePlayerCategoryRequest.
//
// A player owns at most one primary and one secondary membership (the DB
// enforces it with a unique index on (player_id, type)), so `memberships` is a
// short list rather than a page of them.

export type PlayerGender = 'male' | 'female';
export type PlayerCategory = 'active' | 'veteran' | 'junior';
export type PlayerStatus = 'pending' | 'active' | 'suspended' | 'rejected';
export type PlayerMembershipType = 'primary' | 'secondary';
export type PlayerMembershipStatus = 'pending' | 'approved' | 'rejected';

export interface PlayerMembershipResource {
  id: number;
  club_id: number;
  club_name: string;
  type: PlayerMembershipType;
  status: PlayerMembershipStatus;
  joined_at: string | null;
  approved_at: string | null;
}

export interface PlayerResource {
  id: number;
  /** Null until the account that registered them is linked (null in fixtures). */
  user_id: number | null;
  /** Generated public identifier, e.g. P-2026-001. */
  player_code: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  gender: PlayerGender | null;
  date_of_birth: string | null;
  /** 11-digit National Identification Number. Sensitive: render masked. */
  nin: string | null;
  category: PlayerCategory | null;
  status: PlayerStatus;
  /** Categories the player asked to be entered for (wizard "Events" step). */
  preferred_events: string[];
  emergency_contact: string | null;
  medical_notes: string | null;
  memberships: PlayerMembershipResource[];
  registered_at: string | null;
}

/**
 * The wizard submits everything in one request. The API splits it across
 * POST /players, PATCH /players/{id}/club-selection and PATCH
 * /players/{id}/category; the fixture does the same three steps internally.
 */
export interface RegisterPlayerDto {
  name: string;
  email: string;
  phone: string;
  gender: PlayerGender;
  date_of_birth: string;
  nin: string;
  primary_club_id: number;
  secondary_club_id: number | null;
  /**
   * Fixture-only: the real API resolves both names from the club ids, so a
   * caller can never label a club itself (same rule as
   * RegisterEventDto.registrant_name in M10a).
   */
  primary_club_name?: string;
  secondary_club_name?: string | null;
  category: PlayerCategory;
  preferred_events: string[];
  emergency_contact?: string | null;
  medical_notes?: string | null;
}

export interface ListPlayersParams {
  search?: string;
  status?: PlayerStatus | '';
  category?: PlayerCategory | '';
  club_id?: number | null;
  page?: number;
  per_page?: number;
}

/** GET /players/{id}/stats — the dashboard's quick numbers. */
export interface PlayerStats {
  matches: number;
  wins: number;
  losses: number;
}

export const PLAYER_CATEGORIES: {value: PlayerCategory; label: string}[] = [
  {value: 'active', label: 'Active'},
  {value: 'veteran', label: 'Veteran'},
  {value: 'junior', label: 'Junior'},
];

export const PLAYER_STATUSES: {value: PlayerStatus; label: string}[] = [
  {value: 'pending', label: 'Pending'},
  {value: 'active', label: 'Active'},
  {value: 'suspended', label: 'Suspended'},
  {value: 'rejected', label: 'Rejected'},
];

/**
 * The explainer that sits above the club step. Dual club membership is the
 * point of the screen: one club where the player trains, an optional second
 * where they compete, never the same club twice.
 */
export const DUAL_CLUB_EXPLAINER =
  'Dual club membership lets a player belong to a primary club and, if they need to, hold a second membership at another club. The primary club is where your record is kept. Both are reviewed by ABCIN before they go live.';

/** "18" / "17" — age in whole years, or null when the date is unusable. */
export function playerAge(dateOfBirth: string | null): number | null {
  if (!dateOfBirth) {
    return null;
  }

  const born = new Date(dateOfBirth);

  if (Number.isNaN(born.getTime())) {
    return null;
  }

  const today = new Date();
  let age = today.getFullYear() - born.getFullYear();
  const monthDelta = today.getMonth() - born.getMonth();

  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < born.getDate())) {
    age -= 1;
  }

  return age;
}

/** NIN is never printed in full: "•••••••5678". */
export function maskNin(nin: string | null): string {
  if (!nin) {
    return '—';
  }

  return `${'•'.repeat(Math.max(0, nin.length - 4))}${nin.slice(-4)}`;
}

/** The membership of a given type, if the player holds one. */
export function membershipOf(
  player: PlayerResource,
  type: PlayerMembershipType,
): PlayerMembershipResource | null {
  return player.memberships.find((membership) => membership.type === type) ?? null;
}
