// M11 Audit Logs. Append-only by design: the API writes a row from a model
// observer on each sensitive action, so this resource has no create, update or
// delete shape — only the read model and the filter parameters.

export type AuditAction =
  | 'club.approved'
  | 'club.suspended'
  | 'club.updated'
  | 'payment.confirmed'
  | 'payment.logged'
  | 'ranking.published'
  | 'tournament.created'
  | 'tournament.updated'
  | 'tournament.published'
  | 'registration.created'
  | 'bracket.generated'
  | 'bracket.result'
  | 'bracket.walkover'
  | 'bracket.corrected'
  | 'bracket.seeded'
  | 'bracket.reseeded'
  | 'player.registered'
  | 'player.updated'
  | 'player.club_selected'
  | 'player.category_updated'
  | 'settings.updated';

/** The table a row points at — the API's subject_type. */
export type AuditSubject =
  | 'club'
  | 'player'
  | 'payment'
  | 'ranking'
  | 'tournament'
  | 'registration'
  | 'bracket'
  | 'settings';

export interface AuditLogEntryResource {
  id: number;
  /** Who acted, and in which role, captured at write time. */
  actor_name: string;
  actor_role: string;
  action: AuditAction;
  subject_type: AuditSubject;
  subject_id: number | string | null;
  /** One readable line, so the table never has to join back to the subject. */
  subject_label: string;
  metadata: Record<string, string | number | null>;
  /** Full ISO timestamp — the audit trail is ordered to the second. */
  created_at: string;
}

export interface ListAuditLogsParams {
  actor?: string;
  action?: AuditAction | '';
  /** Inclusive ISO dates (YYYY-MM-DD). */
  from?: string;
  to?: string;
  page?: number;
  per_page?: number;
}

/** What an endpoint hands AuditLogEndpoint after a successful write. */
export interface NewAuditEntry {
  action: AuditAction;
  subject_type: AuditSubject;
  subject_id: number | string | null;
  subject_label: string;
  metadata?: Record<string, string | number | null>;
}

export const AUDIT_ACTIONS: {value: AuditAction; label: string}[] = [
  {value: 'club.approved', label: 'Club approved'},
  {value: 'club.suspended', label: 'Club suspended'},
  {value: 'club.updated', label: 'Club details updated'},
  {value: 'payment.confirmed', label: 'Payment confirmed'},
  {value: 'payment.logged', label: 'Bank transfer logged'},
  {value: 'ranking.published', label: 'Rankings published'},
  {value: 'tournament.created', label: 'Tournament created'},
  {value: 'tournament.updated', label: 'Tournament updated'},
  {value: 'tournament.published', label: 'Tournament published'},
  {value: 'registration.created', label: 'Event registration'},
  {value: 'bracket.generated', label: 'Draw generated'},
  {value: 'bracket.result', label: 'Match result recorded'},
  {value: 'bracket.walkover', label: 'Walkover recorded'},
  {value: 'bracket.corrected', label: 'Match result corrected'},
  {value: 'bracket.seeded', label: 'Knockout seeded'},
  {value: 'bracket.reseeded', label: 'Draw re-drawn'},
  {value: 'player.registered', label: 'Player registered'},
  {value: 'player.updated', label: 'Player registration updated'},
  {value: 'player.club_selected', label: 'Player clubs changed'},
  {value: 'player.category_updated', label: 'Player category changed'},
  {value: 'settings.updated', label: 'Settings updated'},
];

export function auditActionLabel(action: AuditAction): string {
  return AUDIT_ACTIONS.find((entry) => entry.value === action)?.label ?? action;
}
