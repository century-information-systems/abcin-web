// Mirrors App\Enums\Role on the backend exactly — eight ABCIN roles,
// see §2 "Roles & Permissions" in the Requirements doc. Technical was added
// post-M7: tournaments & match results, rankings, and player verification.
// Coordinator was added post-M11: a real, zone-scoped login for a State
// Coordinator/Zonal Rep (see App\Models\Coordinator::coversState on the API).
export type Role =
  | 'super_admin'
  | 'content_manager'
  | 'secretary'
  | 'financial_secretary'
  | 'club'
  | 'player'
  | 'technical'
  | 'coordinator';

// The role as it reads in the UI (audit rows, portal chrome) — the wire value
// itself is always the snake_case enum.
export const ROLE_LABELS: Record<Role, string> = {
  super_admin: 'Super Admin',
  content_manager: 'Content Manager',
  secretary: 'Secretary',
  financial_secretary: 'Financial Secretary',
  club: 'Club',
  player: 'Player',
  technical: 'Technical',
  coordinator: 'Coordinator',
};

// Where each role lands after login — matches the role split in the
// Technical Build Plan's Module 1 frontend tasks.
export const ROLE_HOME: Record<Role, string> = {
  super_admin: '/admin',
  content_manager: '/content-manager',
  secretary: '/secretary',
  financial_secretary: '/finance',
  club: '/club',
  player: '/player',
  technical: '/technical',
  coordinator: '/coordinator',
};
