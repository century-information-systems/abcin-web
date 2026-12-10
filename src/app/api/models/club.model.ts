// Mirrors the M3 club resources on abcin-api exactly:
// App\Http\Resources\{ClubResource, ClubOfficialResource, MemberResource,
// PlayerResource} and ClubService::stats().

export type ClubStatus = 'pending' | 'active' | 'suspended';
export type MemberCategory = 'active' | 'veteran' | 'junior';
export type MemberStatus = 'pending' | 'approved' | 'rejected';
export type MembershipType = 'primary' | 'secondary';
export type Gender = 'male' | 'female';

/** Mirrors App\Enums\OfficialRole — chairman is required, one per club. */
export type OfficialRole = 'chairman' | 'secretary' | 'treasurer' | 'coach' | 'other';

/** Display order and labels for OfficialRole; the API only stores the value. */
export const OFFICIAL_ROLES: readonly {value: OfficialRole; label: string}[] = [
  {value: 'chairman', label: 'Chairman'},
  {value: 'secretary', label: 'Secretary'},
  {value: 'treasurer', label: 'Treasurer'},
  {value: 'coach', label: 'Coach'},
  {value: 'other', label: 'Other'},
];

export interface ClubOfficialResource {
  id: number;
  name: string;
  role: OfficialRole;
  phone: string | null;
  address: string | null;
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
}

/** One roster row. `id` is the membership id used by PATCH/DELETE …/members/{id}. */
export interface ClubMemberResource {
  id: number;
  type: MembershipType;
  status: MemberStatus;
  approved_at: string | null;
  joined_at: string | null;
  player: ClubPlayerResource;
}

/** GET /clubs/{club}/stats — the dashboard stat tiles. */
export interface ClubStats {
  total_players: number;
  active_events: number;
  upcoming_tournaments: number;
  pending_approvals: number;
}

export interface ListClubsParams {
  search?: string;
  status?: ClubStatus | '';
  page?: number;
  per_page?: number;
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
}

/**
 * Field names match StoreOfficialRequest / UpdateOfficialRequest. Omitted
 * keys are left alone on update; an explicit null clears the field.
 */
export interface SaveOfficialDto {
  name: string;
  role: OfficialRole;
  phone?: string | null;
  address?: string | null;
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
}
