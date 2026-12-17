// Mirrors the club resources on abcin-api exactly:
// App\Http\Resources\{ClubResource, ClubOfficialResource, MemberResource,
// PlayerResource} and ClubService::stats().

export type ClubStatus = 'pending' | 'active' | 'suspended';
// Junior removed — only Active/Veteran, matching the real ABCIN roster.
export type MemberCategory = 'active' | 'veteran';
export type MemberStatus = 'pending' | 'approved' | 'rejected';
export type MembershipType = 'primary' | 'secondary';
export type DuesCadence = 'monthly' | 'quarterly' | 'yearly';

/** Mirrors App\Enums\DuesCadence::periodLabel() — the period a dues payment covers, right now. */
export function duesPeriodLabel(cadence: DuesCadence): string {
  const now = new Date();

  if (cadence === 'monthly') {
    return now.toLocaleDateString('en-GB', {month: 'long', year: 'numeric'});
  }

  if (cadence === 'quarterly') {
    return `Q${Math.floor(now.getMonth() / 3) + 1} ${now.getFullYear()}`;
  }

  return `${now.getFullYear()}`;
}

export type Gender = 'male' | 'female';

// CR-12 — Chairman is captured at registration and can't be relabeled
// here; the rest are optional excos a club can add/edit/remove freely.
export type OfficialRole =
  | 'chairman'
  | 'vice_chairman'
  | 'secretary'
  | 'assistant_secretary'
  | 'treasurer'
  | 'financial_secretary'
  | 'coach'
  | 'pro'
  | 'welfare_officer'
  | 'technical_director'
  | 'ex_officio'
  | 'other';

export const ADDABLE_OFFICIAL_ROLES: {value: OfficialRole; label: string}[] = [
  {value: 'vice_chairman', label: 'Vice Chairman'},
  {value: 'secretary', label: 'Secretary'},
  {value: 'assistant_secretary', label: 'Assistant Secretary'},
  {value: 'treasurer', label: 'Treasurer'},
  {value: 'financial_secretary', label: 'Financial Secretary'},
  {value: 'coach', label: 'Coach'},
  {value: 'pro', label: 'Public Relations Officer'},
  {value: 'welfare_officer', label: 'Welfare Officer'},
  {value: 'technical_director', label: 'Technical Director'},
  {value: 'ex_officio', label: 'Ex Officio'},
  {value: 'other', label: 'Other'},
];

export interface ClubOfficialResource {
  id: number;
  name: string;
  role: OfficialRole;
  title: string | null;
  phone: string | null;
  address: string | null;
  photo_url: string | null;
  sort_order: number;
  show_publicly: boolean;
  has_id_document: boolean;
}

/** `club_code` is the generated public identifier (e.g. LBC-001), not the key. */
export interface ClubResource {
  id: number;
  club_code: string;
  name: string;
  address: string;
  state: string | null;
  status: ClubStatus;
  chairman_name: string | null;
  registration_date: string | null;
  logo_url: string | null;
  has_cac_document: boolean;
  members_count?: number;
  officials?: ClubOfficialResource[];
  // Kobo; null/0 means dues are off for this club's players.
  dues_amount_kobo: number | null;
  dues_cadence: DuesCadence;
  registration_fee_paid: boolean;
  registration_fee_due_at: string | null;
  fee_grace_ends_at: string | null;
  fee_grace_active: boolean;
  renewal_due_at: string | null;
  // The most recent completed registration/renewal payment — whichever
  // certificate the dashboard's fee card currently offers (null if none yet).
  certificate_payment_id: number | null;
  // CR-9 — a club that was already in the DB before self-registration
  // existed never owes the ₦60,000 registration fee, only the renewal.
  is_existing: boolean;
  // An imported club with no login yet — Clubs Management offers
  // "Register" instead of the usual View/Suspend actions.
  is_claimed: boolean;
  // CR-8 — unpaid registration OR a lapsed renewal; Super Admin is exempt
  // from the access gate this drives regardless of this flag.
  in_good_standing: boolean;
  standing_reason: 'registration_unpaid' | 'renewal_overdue' | null;
  created_at: string;
  updated_at: string;
}

export interface ClubPlayerResource {
  id: number;
  player_code: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  gender: 'male' | 'female' | null;
  date_of_birth: string | null;
  category: MemberCategory | null;
  status: string;
  // Optional passport photo (public disk) — null until one is captured at
  // registration or by the club's Add/Edit member dialog.
  photo_url: string | null;
}

/** One roster row. `id` is the membership id used by PATCH/DELETE …/members/{id}. */
export interface ClubMemberResource {
  id: number;
  type: MembershipType;
  status: MemberStatus;
  approved_at: string | null;
  rejection_reason: string | null;
  joined_at: string | null;
  player: ClubPlayerResource;
  // Present when a player's own memberships are listed (see PlayerEndpoint);
  // absent on a club's own roster, which already knows which club it is.
  club?: ClubResource;
  dues_paid_current_period: boolean;
}

/** CR-12 — an exco as shown on the public club page; mirrors PublicClubOfficialResource. */
export interface PublicClubOfficialResource {
  id: number;
  name: string;
  role: string;
  title: string | null;
  photo_url: string | null;
}

/**
 * CR-11 — the public, logged-out-visible club directory card/details.
 * Deliberately narrow — no CAC, phone, email, or payment figures; mirrors
 * PublicClubResource exactly.
 */
export interface PublicClubResource {
  id: number;
  club_code: string;
  name: string;
  state: string | null;
  chairman_name: string | null;
  registration_date: string | null;
  logo_url: string | null;
  members_count?: number;
  in_good_standing: boolean;
  excos: PublicClubOfficialResource[];
  /** Counts only, keyed by label — see ClubService::publicMemberStats(). */
  member_stats?: {
    by_category: Record<string, number>;
    by_gender: Record<string, number>;
  };
}

export interface ListPublicClubsParams {
  search?: string;
  state?: string;
  page?: number;
  per_page?: number;
}

/** GET /clubs/{club}/stats — the dashboard stat tiles. */
export interface ClubStats {
  total_players: number;
  active_events: number;
  upcoming_tournaments: number;
  pending_approvals: number;
}

/** GET /clubs/{club}/report — a club's own report page. */
export interface ClubReport {
  players_by_category: {active: number; veteran: number};
  memberships: {approved: number; pending: number};
  standing: {in_good_standing: boolean; standing_reason: string | null};
  revenue_by_month: {period: string; amount: number}[];
}

export interface ListClubsParams {
  search?: string;
  status?: ClubStatus | '';
  state?: string;
  // CR-9 — filters the Clubs Management "existing club" badge/filter.
  is_existing?: boolean | '';
  page?: number;
  per_page?: number;
}

export interface ClubSummary {
  total: number;
  active: number;
  pending: number;
  suspended: number;
  missing_state: number;
}

/** Field names match StoreMemberRequest / UpdateMemberRequest. */
export interface SaveClubMemberDto {
  name: string;
  category?: MemberCategory | null;
  email?: string | null;
  phone?: string | null;
  gender?: Gender | null;
  /** YYYY-MM-DD */
  date_of_birth?: string | null;
  type?: MembershipType;
  /** Optional passport photo; the request goes multipart when it is set. */
  photo?: File | null;
}

/** Response of POST …/members/import, POST /players/import, and POST /clubs/import. */
export interface ImportReport {
  created: number;
  matched?: number;
  updated?: number;
  memberships?: number;
  skipped: {row: number; reason: string}[];
}

/** Response of POST /players/import/preview. */
export interface ImportPreview {
  matched_clubs: string[];
  new_clubs: string[];
}

/**
 * Field names match StoreOfficialRequest / UpdateOfficialRequest. Omitted
 * keys are left alone on update; an explicit null clears the field.
 */
export interface SaveOfficialDto {
  name: string;
  role: OfficialRole;
  title?: string | null;
  phone?: string | null;
  address?: string | null;
  sort_order?: number;
  show_publicly?: boolean;
  photo?: File | null;
  /** Sent as multipart, so the request becomes a POST carrying _method=PATCH. */
  id_document?: File | null;
}

/** Field names match UpdateClubRequest. */
export interface UpdateClubDto {
  name?: string;
  address?: string;
  state?: string | null;
  chairman_name?: string;
  logo?: File | null;
  cac_document?: File | null;
  // Kobo; 0 turns dues off for this club's players.
  dues_amount_kobo?: number;
  dues_cadence?: DuesCadence;
}

/** Field names match RegisterExistingClubRequest — an admin registering an imported club on its behalf. */
export interface RegisterExistingClubDto {
  email?: string;
  club_address: string;
  club_state?: string;
  logo: File;
  cac_document?: File | null;
  chairman_name: string;
  // Doubles as the club's login — password starts out as this same number.
  chairman_phone: string;
  chairman_address?: string;
}
