/**
 * M6 coordinators & zonal reps. The shapes mirror the coordinators table on
 * abcin-api's feature/m6-coordinators branch (name, role, zone, state, email,
 * phone, bio) so the swap from fixtures to the API is a body change inside
 * CoordinatorEndpoint.
 *
 * Two details come straight from that branch's FormRequests: phone is required
 * (max 20) and bio is nullable (max 2000).
 */

export interface CoordinatorResource {
  id: number;
  name: string;
  role: string;
  zone: string;
  state: string;
  email: string;
  phone: string;
  bio: string | null;
  is_claimed?: boolean;
  created_at?: string;
}

/** Response of GET /coordinators/me/report. */
export interface ZoneReport {
  clubs_count: number;
  players_by_category: {active: number; veteran: number};
  memberships: {approved: number; pending: number};
  revenue_by_month: {period: string; amount: number}[];
  clubs: {id: number; name: string; state: string; status: string; in_good_standing: boolean}[];
}

export interface SaveCoordinatorDto {
  name: string;
  role: string;
  zone: string;
  state: string;
  email: string;
  phone: string;
  bio?: string | null;
}

export interface ListCoordinatorsParams {
  search?: string;
  zone?: string;
}

export interface ContactCoordinatorDto {
  subject: string;
  body: string;
}

export const COORDINATOR_ROLES = [
  'Zonal Rep',
  'State Coordinator',
  'Assistant State Coordinator',
] as const;

/**
 * Nigeria's six geopolitical zones — mirrors App\Enums\Zone on the API
 * exactly, which is what a Coordinator's own `zone` field is validated
 * against and scoped by (see CoordinatorPolicy/Role::Coordinator).
 */
export const ABCIN_ZONES = [
  'North Central',
  'North East',
  'North West',
  'South East',
  'South South',
  'South West',
] as const;

/*
 * The states list lived here as a second hardcoded copy, but it spelled the
 * FCT "FCT - Abuja" where App\Support\NigerianStates (and therefore GET
 * /public/states, which every other state dropdown in the app already reads)
 * spells it "Abuja Federal Capital Territory". Use StateEndpoint.list()
 * instead — see coordinators.component.ts.
 */
