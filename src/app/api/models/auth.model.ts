import {Role} from '../../auth/role';

// Mirrors App\Http\Resources\UserResource on the backend exactly.
export interface UserResource {
  id: number;
  name: string;
  email: string;
  phone: string;
  role: Role;
  status: 'pending' | 'active' | 'suspended';
  created_at: string;
  updated_at: string;
  club?: ClubSummary | null;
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
  cacDocument: File;
  logo?: File | null;
  chairmanName: string;
  chairmanPhone?: string;
  chairmanAddress?: string;
}

export interface RegisterRequest {
  name: string;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
  type: 'club' | 'player';
  club?: RegisterClubDetails;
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
