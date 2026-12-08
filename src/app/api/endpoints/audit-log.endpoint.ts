import {Injectable, inject} from '@angular/core';
import {Store} from '@ngrx/store';
import {Observable, delay, of} from 'rxjs';
import {ROLE_LABELS} from '../../auth/role';
import {selectUser} from '../../store/auth/auth.reducer';
import {PaginationMeta} from '../models/api-envelope.model';
import {
  AuditLogEntryResource,
  ListAuditLogsParams,
  NewAuditEntry,
} from '../models/audit-log.model';

/**
 * M11 audit trail. Append-only: nothing here updates or deletes a row, and the
 * page has no such controls either — that is the plan's DoD for this module.
 *
 * TODO(M11-backend): replace with
 *   GET /admin/audit-logs   (actor, action, from, to, page — paginated)
 * and let the API write rows from a model observer on the write actions of
 * M3–M10 instead of these client-side `record()` calls. Until then every
 * fixture-backed endpoint (and ClubEndpoint, which already talks to the real
 * API) calls record() once per successful write, so a publish or a payment
 * confirmation still lands exactly one entry.
 */
const LATENCY_MS = 180;

let nextAuditId = 40;

/** Newest first. Seeded rows mirror the actions the earlier modules perform. */
let ENTRIES: AuditLogEntryResource[] = [
  audit(39, 'Demo Content Manager', 'Content Manager', 'tournament.published', 'tournament', 2, 'Lagos Junior Open published', {format: 'round_robin'}, '2026-12-07T15:42:10'),
  audit(38, 'Demo Content Manager', 'Content Manager', 'ranking.published', 'ranking', 1, "Men's Singles leaderboard re-ranked", {rows: 6}, '2026-12-07T11:05:44'),
  audit(37, 'Demo Financial Secretary', 'Financial Secretary', 'payment.confirmed', 'payment', 1042, 'Bank transfer ₦45,000 confirmed for Lagos Badminton Club', {reference: 'BNK-8842013'}, '2026-12-06T16:31:02'),
  audit(36, 'Demo Super Admin', 'Super Admin', 'club.approved', 'club', 4, 'Abuja Shuttlers Club approved', {status: 'pending → approved'}, '2026-12-05T09:12:55'),
  audit(35, 'Demo Content Manager', 'Content Manager', 'tournament.created', 'tournament', 3, 'ABCIN Masters 2027 created as a draft', {format: 'double_elim'}, '2026-12-04T14:20:31'),
  audit(34, 'Demo Super Admin', 'Super Admin', 'club.suspended', 'club', 7, 'Kano Smashers suspended pending CAC review', {reason: 'CAC certificate expired'}, '2026-12-03T10:02:18'),
  audit(33, 'Demo Content Manager', 'Content Manager', 'bracket.result', 'bracket', 12, 'National Open · Men\'s Singles Q/F 1 recorded', {score: '21-18, 21-15'}, '2026-12-02T18:44:09'),
  audit(32, 'Demo Secretary', 'Secretary', 'registration.created', 'registration', 19, 'Uche Nnamdi registered for Men\'s Singles at the Masters', {status: 'pending'}, '2026-12-02T12:15:37'),
  audit(31, 'Demo Financial Secretary', 'Financial Secretary', 'payment.logged', 'payment', 1041, 'Bank transfer ₦12,500 logged for Chidi Okafor', {method: 'bank_transfer'}, '2026-12-01T17:08:23'),
  audit(30, 'Demo Super Admin', 'Super Admin', 'settings.updated', 'settings', 'agency-fee', 'Club registration fee raised to ₦50,000', {from: 40000, to: 50000}, '2026-11-30T08:55:11'),
  audit(29, 'Demo Content Manager', 'Content Manager', 'bracket.generated', 'bracket', 7, 'Lagos Junior Open · Men\'s Singles draw generated', {entries: 4, seeding: 'manual'}, '2026-11-28T13:30:00'),
  audit(28, 'Demo Super Admin', 'Super Admin', 'club.updated', 'club', 2, 'Abuja Shuttlers Club details updated', {field: 'chairman_phone'}, '2026-11-27T15:19:44'),
  audit(27, 'Demo Content Manager', 'Content Manager', 'tournament.published', 'tournament', 1, 'ABCIN National Open 2027 published', {prize_pool: 15000000}, '2026-11-26T09:40:12'),
  audit(26, 'Demo Super Admin', 'Super Admin', 'club.approved', 'club', 1, 'Lagos Badminton Club approved', {status: 'pending → approved'}, '2026-11-25T11:26:05'),
];

function audit(
  id: number,
  actorName: string,
  actorRole: string,
  action: AuditLogEntryResource['action'],
  subjectType: AuditLogEntryResource['subject_type'],
  subjectId: number | string | null,
  subjectLabel: string,
  metadata: Record<string, string | number | null>,
  createdAt: string,
): AuditLogEntryResource {
  return {
    id,
    actor_name: actorName,
    actor_role: actorRole,
    action,
    subject_type: subjectType,
    subject_id: subjectId,
    subject_label: subjectLabel,
    metadata,
    created_at: createdAt.endsWith('Z') ? createdAt : `${createdAt}Z`,
  };
}

@Injectable({providedIn: 'root'})
export class AuditLogEndpoint {
  private readonly store = inject(Store);
  private readonly currentUser = this.store.selectSignal(selectUser);

  /** GET /admin/audit-logs — filters combine, newest first, paginated. */
  list(
    params: ListAuditLogsParams = {},
  ): Observable<{data: AuditLogEntryResource[]; meta: PaginationMeta}> {
    const page = Math.max(1, params.page ?? 1);
    const perPage = Math.max(1, params.per_page ?? 15);
    const actor = (params.actor ?? '').trim().toLowerCase();

    const filtered = ENTRIES.filter((entry) => {
      if (actor && !entry.actor_name.toLowerCase().includes(actor)) {
        return false;
      }

      if (params.action && entry.action !== params.action) {
        return false;
      }

      const day = entry.created_at.slice(0, 10);

      if (params.from && day < params.from) {
        return false;
      }

      return !(params.to && day > params.to);
    }).sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id);

    const start = (page - 1) * perPage;

    return of({
      data: filtered.slice(start, start + perPage),
      meta: {
        current_page: page,
        per_page: perPage,
        total: filtered.length,
        last_page: Math.max(1, Math.ceil(filtered.length / perPage)),
      },
    }).pipe(delay(LATENCY_MS));
  }

  /** A page's worth of everything, for the Reports screen's "recent activity". */
  recent(limit = 5): Observable<{data: AuditLogEntryResource[]}> {
    return of({data: ENTRIES.slice(0, limit)}).pipe(delay(LATENCY_MS));
  }

  /**
   * Called by the write path of another endpoint once its change has been
   * accepted — never from a component, or a re-render could double-log.
   */
  record(entry: NewAuditEntry): AuditLogEntryResource {
    const user = this.currentUser();
    const saved: AuditLogEntryResource = {
      id: nextAuditId++,
      actor_name: user?.name ?? 'System',
      actor_role: user ? ROLE_LABELS[user.role] : 'System',
      action: entry.action,
      subject_type: entry.subject_type,
      subject_id: entry.subject_id,
      subject_label: entry.subject_label,
      metadata: entry.metadata ?? {},
      created_at: new Date().toISOString(),
    };

    ENTRIES = [saved, ...ENTRIES];

    return saved;
  }
}
