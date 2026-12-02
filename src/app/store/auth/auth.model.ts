import {Role} from '../../auth/role';

// The slice of AuthResource (api/models/auth.model.ts, added in M1) that
// the rest of the app actually needs to read synchronously — not the full
// API response shape.
export interface CurrentUser {
  id: number;
  name: string;
  email: string;
  role: Role;
}
