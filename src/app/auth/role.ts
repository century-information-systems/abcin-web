// Mirrors App\Enums\Role on the backend exactly — six ABCIN roles,
// see §2 "Roles & Permissions" in the Requirements doc.
export type Role = 'super_admin' | 'content_manager' | 'secretary' | 'financial_secretary' | 'club' | 'player';

// Where each role lands after login — matches the role split in the
// Technical Build Plan's Module 1 frontend tasks.
export const ROLE_HOME: Record<Role, string> = {
  super_admin: '/admin',
  content_manager: '/content-manager',
  secretary: '/secretary',
  financial_secretary: '/finance',
  club: '/club',
  player: '/player',
};
