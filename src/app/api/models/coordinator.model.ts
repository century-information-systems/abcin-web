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
  created_at?: string;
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
 * ABCIN's zone grouping has not been confirmed by the client yet — the plan
 * asks for it before the backend seeds the list. These are Nigeria's six
 * geopolitical zones as the placeholder set.
 *
 * TODO(M6): replace with the confirmed ABCIN grouping.
 */
export const ABCIN_ZONES = [
  'North Central',
  'North East',
  'North West',
  'South East',
  'South South',
  'South West',
] as const;

/** The 36 states plus the FCT, alphabetically, as the plan's fixed list. */
export const NIGERIAN_STATES = [
  'Abia',
  'Adamawa',
  'Akwa Ibom',
  'Anambra',
  'Bauchi',
  'Bayelsa',
  'Benue',
  'Borno',
  'Cross River',
  'Delta',
  'Ebonyi',
  'Edo',
  'Ekiti',
  'Enugu',
  'FCT - Abuja',
  'Gombe',
  'Imo',
  'Jigawa',
  'Kaduna',
  'Kano',
  'Katsina',
  'Kebbi',
  'Kogi',
  'Kwara',
  'Lagos',
  'Nasarawa',
  'Niger',
  'Ogun',
  'Ondo',
  'Osun',
  'Oyo',
  'Plateau',
  'Rivers',
  'Sokoto',
  'Taraba',
  'Yobe',
  'Zamfara',
] as const;
