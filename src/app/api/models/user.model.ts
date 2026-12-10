import {Role} from '../../auth/role';

export type UserStatus = 'pending' | 'active' | 'suspended';

/** Response shape of GET /users (UserResource) — club/player trimmed to what the list needs. */
export interface UserAccountResource {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  role: Role | null;
  status: UserStatus;
  must_change_password: boolean;
  club: {id: number; name: string} | null;
  player: {id: number; name: string} | null;
  coordinator: {id: number; zone: string} | null;
  created_at: string | null;
}

export interface ListUsersParams {
  search?: string;
  role?: Role | '';
  status?: UserStatus | '';
  per_page?: number;
  page?: number;
}
