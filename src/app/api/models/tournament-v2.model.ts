export type FeeModel = 'free' | 'per_tournament' | 'per_event';
export type EventFormat = 'single_elim' | 'double_elim' | 'round_robin';

export interface EventDefinition {
  name: string;
  division: string;
  gender_rule: string;
  side_size: number;
  minimum_age: number | null;
  maximum_age_exclusive: number | null;
}

export interface TournamentEventV2 extends EventDefinition {
  id: number;
  tournament_id: number;
  code: string;
  format: EventFormat;
  capacity: number | null;
  fee_kobo: number;
  active_entries_count: number;
  waitlist_count: number;
  places_left: number | null;
}

export interface TournamentV2 {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  organiser: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  venue: string;
  address: string | null;
  state: string | null;
  start_date: string;
  end_date: string;
  registration_opens_at: string;
  registration_closes_at: string;
  registration_closed_at: string | null;
  banner_path: string | null;
  rules_path: string | null;
  banner_url: string | null;
  rules_url: string | null;
  status: 'draft' | 'published' | 'completed';
  fee_model: FeeModel;
  tournament_fee_kobo: number;
  max_events_per_player: number | null;
  prize_pool_kobo: number;
  events: TournamentEventV2[];
}

export interface TournamentDraft {
  name: string;
  description: string;
  organiser: string;
  contact_email: string;
  contact_phone: string;
  venue: string;
  address: string;
  state: string;
  start_date: string;
  end_date: string;
  registration_opens_at: string;
  registration_closes_at: string;
  fee_model: FeeModel;
  tournament_fee_kobo: number;
  max_events_per_player: number | null;
  prize_pool_kobo: number;
  events: {code: string; format: EventFormat; capacity: number | null; fee_kobo: number}[];
}

export interface EventEntryV2 {
  id: number;
  tournament_event_id: number;
  player_id: number;
  partner_id: number | null;
  status: 'waitlisted' | 'awaiting_partner' | 'payment_due' | 'pending_review' | 'approved' | 'rejected' | 'withdrawn';
  rejection_reason: string | null;
  refund_review_required: boolean;
  my_payment_status?: 'pending' | 'failed' | 'completed' | null;
  event?: TournamentEventV2;
  player?: {id: number; name: string};
  partner?: {id: number; name: string};
  player_club?: string | null;
  partner_club?: string | null;
}
