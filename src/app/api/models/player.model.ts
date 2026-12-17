// Mirrors the player resources on abcin-api exactly:
// App\Http\Resources\PlayerResource and PlayerService.

import {ClubMemberResource, MemberCategory, MembershipType} from './club.model';

export type PlayerStatus = 'pending' | 'active' | 'suspended';

/** Outcome of the TruztCube NIMC check behind verification — see PlayerService::verify(). */
export type NinVerificationStatus = 'verified' | 'sandbox' | 'mismatch' | 'failed' | null;

export interface PlayerResource {
  id: number;
  player_code: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  gender: 'male' | 'female' | null;
  date_of_birth: string | null;
  nin: string | null;
  category: MemberCategory | null;
  status: PlayerStatus;
  photo_url: string | null;
  verified_at: string | null;
  nin_verified_at: string | null;
  nin_verification_status: NinVerificationStatus;
  memberships?: ClubMemberResource[];
  // The linked login account (see App\Http\Resources\PlayerResource) —
  // account_* only populate once the detail view loads `user`.
  has_login: boolean;
  account_email?: string | null;
  account_phone?: string | null;
  must_change_password?: boolean;
}

export interface ListPlayersParams {
  search?: string;
  status?: PlayerStatus | '';
  category?: MemberCategory | '';
  club_id?: number;
  club_state?: string;
  page?: number;
  per_page?: number;
}

export interface PlayerSummary {
  total: number;
  active: number;
  pending: number;
  suspended: number;
}

/** Field names match UpdatePlayerRequest — never status, player_code, verified_at/by. */
export interface UpdatePlayerDto {
  name?: string;
  phone?: string | null;
  gender?: 'male' | 'female' | null;
  date_of_birth?: string | null;
  category?: MemberCategory | null;
  photo?: File | null;
}

/** Field names match UpdatePlayerAccountRequest — Super Admin only. */
export interface UpdatePlayerAccountDto {
  email?: string | null;
  phone?: string | null;
  password?: string;
  password_confirmation?: string;
}

/** Field names match RequestMembershipRequest. */
export interface RequestMembershipDto {
  club_id: number;
  type?: MembershipType;
}
