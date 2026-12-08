// M11 Settings — platform configuration as a flat key/value list, grouped for
// the form. Fee amounts follow the app-wide rule: integer kobo on the wire,
// naira in the input.
//
// TODO(M11-backend): GET/PATCH /admin/settings (one transactional PATCH).

export type SettingGroup = 'Fees' | 'Territory' | 'Notifications';
export type SettingType = 'money' | 'number' | 'text' | 'lines';

export interface SettingResource {
  key: string;
  group: SettingGroup;
  label: string;
  type: SettingType;
  /** Always a string on the wire, whatever the type. */
  value: string;
  hint: string;
}

export interface UpdateSettingsDto {
  settings: {key: string; value: string}[];
}

/** "5000000" (kobo) → "50000" — what a naira input shows. */
export function koboToNaira(kobo: string): string {
  const amount = Number(kobo);

  return Number.isFinite(amount) ? String(amount / 100) : '';
}

/** "50000" (naira, typed) → 5000000 kobo, or null when it is not a number. */
export function nairaToKobo(naira: string): number | null {
  const amount = Number(naira.trim().replace(/,/g, ''));

  if (!Number.isFinite(amount) || amount < 0) {
    return null;
  }

  return Math.round(amount * 100);
}

/** A `lines` setting as the list it holds — one entry per line, trimmed. */
export function linesOf(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}
