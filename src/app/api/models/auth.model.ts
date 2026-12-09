import {Role} from '../../auth/role';
import {MemberCategory} from './club.model';

// Mirrors App\Http\Resources\UserResource on the backend exactly.
export interface UserResource {
  id: number;
  name: string;
  // Optional at registration — a user with no email signed up with phone
  // only and skipped OTP verification (see RegisterRequest on the API).
  email: string | null;
  phone: string;
  role: Role;
  status: 'pending' | 'active' | 'suspended';
  created_at: string;
  updated_at: string;
  club?: ClubSummary | null;
  player?: PlayerSummary | null;
}

// Mirrors App\Http\Resources\PlayerResource — the player half of
// RegisterResponse/Me/GET /players for a player account.
export interface PlayerSummary {
  id: number;
  player_code: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  gender: 'male' | 'female' | null;
  date_of_birth: string | null;
  nin: string | null;
  category: MemberCategory | null;
  status: 'pending' | 'active' | 'suspended';
}

// The nested club object RegisterResponse/Me return for club accounts.
export interface ClubSummary {
  id: number;
  club_code: string;
  name: string;
  address: string;
  state: string | null;
  status: string;
  chairman_name: string | null;
  registration_date: string | null;
  logo_url: string | null;
  has_cac_document: boolean;
}

/**
 * Club half of a registration. POST /auth/register takes it as multipart, so
 * the files travel with the same request that creates the User and Club.
 */
export interface RegisterClubDetails {
  name: string;
  address: string;
  cacDocument?: File | null;
  logo?: File | null;
  chairmanName: string;
  chairmanPhone?: string;
  chairmanAddress?: string;
  // Picking an imported-but-unclaimed club (see UnclaimedClubResource)
  // attaches this account to that existing record instead of creating a
  // duplicate — see ClubService::claimExisting on the API.
  existingClubId?: number | null;
}

/** GET /public/clubs/unclaimed?search= — the registration pick-list entry. */
export interface UnclaimedClubResource {
  id: number;
  name: string;
  state: string | null;
}

export interface RegisterRequest {
  name: string;
  // Optional — phone (required) is always on file, so there's always at
  // least one way to log in. No email means no OTP step either.
  email?: string;
  phone: string;
  password: string;
  password_confirmation: string;
  type: 'club' | 'player';
  club?: RegisterClubDetails;

  // M4 — player registration. Flat, matching RegisterRequest::rules() on
  // the backend exactly, since (unlike club registration) nothing here is
  // a file upload — the whole payload travels as plain JSON.
  nin?: string;
  gender?: 'male' | 'female';
  date_of_birth?: string;
  category?: MemberCategory;
}

export interface LoginRequest {
  identifier: string;
  password: string;
}

export interface LoginResponseData {
  token: string;
  user: UserResource;
}

export interface VerifyOtpRequest {
  user_id: number;
  code: string;
}

export interface MeResponseData {
  user: UserResource;
  role: Role;
  permissions: string[];
}
