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
}

export interface RegisterRequest {
  name: string;
  email: string;
  phone: string;
  password: string;
  password_confirmation: string;
  type: 'club' | 'player';
}

export interface LoginRequest {
  identifier: string;
  password: string;
  type: 'club' | 'player';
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
