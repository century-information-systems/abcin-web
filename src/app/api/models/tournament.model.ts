// M10a Tournaments. The shape GET /tournaments returns, plus the registration
// record that sits behind POST /tournaments/{id}/register. Prize pools follow
// the same money rule as payments: integer kobo on the wire, ₦ only at render.
// Dates are plain ISO days (YYYY-MM-DD) — the API never sends localised text.

export type TournamentStatus = 'draft' | 'published' | 'completed';
export type TournamentFormat = 'single_elim' | 'double_elim' | 'round_robin';
export type RegistrantType = 'club' | 'player';
export type RegistrationStatus = 'pending' | 'approved' | 'rejected';

export interface TournamentResource {
  id: number;
  slug: string;
  name: string;
  /** Integer kobo. */
  prize_pool: number;
  location: string;
  start_date: string;
  end_date: string;
  registration_deadline: string;
  status: TournamentStatus;
  format: TournamentFormat;
  categories: string[];
}

export interface CreateTournamentDto {
  name: string;
  prize_pool: number;
  location: string;
  start_date: string;
  end_date: string;
  registration_deadline: string;
  status: TournamentStatus;
  format: TournamentFormat;
  categories: string[];
}

export type UpdateTournamentDto = Partial<CreateTournamentDto>;

export interface EventRegistrationResource {
  id: number;
  tournament_id: number;
  registrant_type: RegistrantType;
  registrant_id: number;
  registrant_name: string;
  category: string;
  status: RegistrationStatus;
  created_at: string;
}

export interface RegisterEventDto {
  category: string;
  registrant_type: RegistrantType;
  registrant_id: number;
  /**
   * Fixture-only: the real API takes the club/player from the authenticated
   * token, so a caller can never register somebody else.
   */
  registrant_name: string;
}

export const TOURNAMENT_FORMATS: {value: TournamentFormat; label: string}[] = [
  {value: 'single_elim', label: 'Single elimination'},
  {value: 'double_elim', label: 'Double elimination'},
  {value: 'round_robin', label: 'Round robin'},
];

export const TOURNAMENT_STATUSES: {value: TournamentStatus; label: string}[] = [
  {value: 'draft', label: 'Draft'},
  {value: 'published', label: 'Published'},
  {value: 'completed', label: 'Completed'},
];

/** The categories the Content Manager can attach to an event. */
export const TOURNAMENT_CATEGORIES = [
  "Men's Singles",
  "Women's Singles",
  "Men's Doubles",
  "Women's Doubles",
  'Mixed Doubles',
  'Para-Badminton',
];

export function formatLabel(format: TournamentFormat): string {
  return TOURNAMENT_FORMATS.find((option) => option.value === format)?.label ?? format;
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** "18" — the day tile in the public upcoming-tournaments band. */
export function dayOf(iso: string): string {
  return iso.slice(8, 10);
}

/** "Jul" — the month under that day tile. */
export function monthOf(iso: string): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  return months[Number.parseInt(iso.slice(5, 7), 10) - 1] ?? '';
}

/** "18 Jul 2027". */
export function formatDay(iso: string): string {
  return `${Number.parseInt(dayOf(iso), 10)} ${monthOf(iso)} ${iso.slice(0, 4)}`;
}

/** "18 – 24 Jul 2027", or a single day when both ends match. */
export function formatDateRange(start: string, end: string): string {
  if (start === end) {
    return formatDay(start);
  }

  if (start.slice(0, 4) === end.slice(0, 4) && start.slice(5, 7) === end.slice(5, 7)) {
    return `${Number.parseInt(dayOf(start), 10)} – ${formatDay(end)}`;
  }

  return `${formatDay(start)} – ${formatDay(end)}`;
}
