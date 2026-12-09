import {Injectable, inject} from '@angular/core';
import {Observable, delay, of, throwError} from 'rxjs';
import {ABCIN_ZONES, NIGERIAN_STATES} from '../models/coordinator.model';
import {SettingResource, UpdateSettingsDto, linesOf} from '../models/setting.model';
import {AuditLogEndpoint} from './audit-log.endpoint';

/**
 * M11 platform settings, fixture-backed.
 *
 * TODO(M11-backend): GET /admin/settings and a single transactional
 * PATCH /admin/settings. The states and zones lists are what the club
 * registration form and the coordinator directory already validate against;
 * the fee amounts are the ones the payment screens quote.
 */
const LATENCY_MS = 190;

let SETTINGS: SettingResource[] = [
  {
    key: 'club_registration_fee',
    group: 'Fees',
    label: 'Club registration fee',
    type: 'money',
    value: '5000000',
    hint: 'Charged once, when a club completes registration.',
  },
  {
    key: 'player_registration_fee',
    group: 'Fees',
    label: 'Player registration fee',
    type: 'money',
    value: '250000',
    hint: 'Charged once, when a player account is verified.',
  },
  {
    key: 'member_dues_annual',
    group: 'Fees',
    label: 'Annual member dues',
    type: 'money',
    value: '1200000',
    hint: 'Quoted on the Pay Dues page for every club and player.',
  },
  {
    key: 'states',
    group: 'Territory',
    label: 'States',
    type: 'lines',
    value: NIGERIAN_STATES.join('\n'),
    hint: 'One state per line — the club registration and coordinator forms read this list.',
  },
  {
    key: 'zones',
    group: 'Territory',
    label: 'Zones',
    type: 'lines',
    value: ABCIN_ZONES.join('\n'),
    hint: 'One zone per line. Coordinator records are grouped by these.',
  },
  {
    key: 'otp_subject',
    group: 'Notifications',
    label: 'Verification email subject',
    type: 'text',
    value: 'Your ABCIN verification code',
    hint: 'The subject line of the OTP email sent at registration.',
  },
  {
    key: 'registration_approved',
    group: 'Notifications',
    label: 'Registration approved message',
    type: 'text',
    value: 'Your ABCIN registration has been approved. Welcome aboard — sign in to see your dashboard.',
    hint: 'Sent when a club or player account is approved.',
  },
  {
    key: 'payment_receipt_footer',
    group: 'Notifications',
    label: 'Payment receipt footer',
    type: 'text',
    value: 'Thank you for supporting badminton in Nigeria. Keep this receipt for your records.',
    hint: 'Printed at the bottom of every payment receipt.',
  },
];

@Injectable({providedIn: 'root'})
export class SettingEndpoint {
  private readonly audit = inject(AuditLogEndpoint);

  /** GET /admin/settings */
  list(): Observable<{data: SettingResource[]}> {
    return of({data: SETTINGS.map((setting) => ({...setting}))}).pipe(delay(LATENCY_MS));
  }

  /**
   * PATCH /admin/settings — the whole form in one call, validated before any
   * key is written, so a bad value cannot leave the platform half-configured.
   */
  save(dto: UpdateSettingsDto): Observable<{data: SettingResource[]}> {
    const incoming = new Map(dto.settings.map((item) => [item.key, item.value]));
    const problems: string[] = [];

    for (const [key, value] of incoming) {
      const setting = SETTINGS.find((candidate) => candidate.key === key);

      if (!setting) {
        problems.push(`Unknown setting "${key}".`);
        continue;
      }

      const problem = this.validate(setting, value);

      if (problem) {
        problems.push(problem);
      }
    }

    if (problems.length > 0) {
      return throwError(() => ({error: {message: problems[0]}})).pipe(delay(LATENCY_MS));
    }

    const changed: string[] = [];

    SETTINGS = SETTINGS.map((setting) => {
      if (!incoming.has(setting.key) || incoming.get(setting.key) === setting.value) {
        return setting;
      }

      changed.push(setting.label);

      return {...setting, value: incoming.get(setting.key) ?? setting.value};
    });

    this.audit.record({
      action: 'settings.updated',
      subject_type: 'settings',
      subject_id: 'settings',
      subject_label: changed.length > 0 ? `${changed.join(', ')} updated` : 'Settings saved with no changes',
      metadata: {keys: changed.join(', ') || null},
    });

    return of({data: SETTINGS.map((setting) => ({...setting}))}).pipe(delay(LATENCY_MS));
  }

  private validate(setting: SettingResource, value: string): string | null {
    const trimmed = value.trim();

    if (trimmed.length === 0) {
      return `${setting.label} cannot be empty.`;
    }

    if (setting.type === 'money') {
      return /^\d+$/.test(trimmed) ? null : `${setting.label} must be an amount in naira.`;
    }

    if (setting.type === 'number') {
      return /^\d+$/.test(trimmed) ? null : `${setting.label} must be a whole number.`;
    }

    if (setting.type === 'lines') {
      return linesOf(trimmed).length > 0 ? null : `${setting.label} needs at least one entry.`;
    }

    return null;
  }
}
