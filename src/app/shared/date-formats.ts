// CR-5 — every date on the site reads in words ("8 December 2026"),
// never an ISO string or an abbreviated month. Tournament dates add an
// ordinal day: "1st December 2027". The API stays ISO — formatting is a
// render concern, same rule this app already applies to kobo → ₦. Use with
// Angular's DatePipe: `{{ value | date: DATE_LONG }}` for non-ordinal dates,
// or the helpers below when the ordinal suffix is required.
export const DATE_LONG = 'd MMMM y';
export const DATETIME_LONG = 'd MMMM y, h:mm a';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "1st", "2nd", "3rd", "4th", "11th", "21st", … */
export function ordinal(value: number): string {
  const mod100 = value % 100;

  if (mod100 >= 11 && mod100 <= 13) {
    return `${value}th`;
  }

  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
}

function partsOf(iso: string): {day: number; month: string; year: string; time: string} {
  const datePart = iso.slice(0, 10);
  const day = Number.parseInt(datePart.slice(8, 10), 10);
  const monthIndex = Number.parseInt(datePart.slice(5, 7), 10) - 1;
  const year = datePart.slice(0, 4);
  const time = iso.length > 10 && iso.charAt(10) === 'T' ? formatTime(iso.slice(11, 16)) : '';

  return {day, month: MONTHS[monthIndex] ?? '', year, time};
}

function formatTime(hhmm: string): string {
  const [hoursText, minutes] = hhmm.split(':');
  const hours = Number.parseInt(hoursText ?? '0', 10);

  if (Number.isNaN(hours)) {
    return '';
  }

  const suffix = hours >= 12 ? 'pm' : 'am';
  const twelve = hours % 12 === 0 ? 12 : hours % 12;

  return `${twelve}:${minutes ?? '00'} ${suffix}`;
}

/** "1st December 2027" from an ISO day (or ISO datetime). */
export function formatLongDay(iso: string): string {
  if (!iso) {
    return '';
  }

  const {day, month, year} = partsOf(iso);

  return `${ordinal(day)} ${month} ${year}`;
}

/** "1st December 2027, 11:59 pm" from an ISO datetime. */
export function formatLongDateTime(iso: string): string {
  if (!iso) {
    return '';
  }

  const {day, month, year, time} = partsOf(iso);
  const date = `${ordinal(day)} ${month} ${year}`;

  return time ? `${date}, ${time}` : date;
}

/**
 * "March 2021" — a month and year, no day.
 *
 * For spans measured in years rather than days, where the exact day is noise:
 * a leadership term is recorded as a full date but nobody needs to know a
 * chairman took office on the 7th.
 */
export function formatMonthYear(iso: string): string {
  if (!iso) {
    return '';
  }

  const {month, year} = partsOf(iso);

  return month ? `${month} ${year}` : '';
}

/**
 * "March 2021 – June 2024", "March 2021 – Present", or a single "March 2021".
 * An open-ended term (no end date) is someone still serving.
 */
export function formatTermRange(start: string | null, end: string | null): string {
  const from = start ? formatMonthYear(start) : '';
  const to = end ? formatMonthYear(end) : 'Present';

  if (!from) {
    return end ? `Until ${to}` : '';
  }

  return from === to ? from : `${from} – ${to}`;
}

/** "1st – 4th December 2027", or a single "1st December 2027". */
export function formatLongDateRange(start: string, end: string): string {
  if (!start) {
    return '';
  }

  if (!end || start === end) {
    return formatLongDay(start);
  }

  const from = partsOf(start);
  const to = partsOf(end);

  if (from.year === to.year && from.month === to.month) {
    return `${ordinal(from.day)} – ${ordinal(to.day)} ${to.month} ${to.year}`;
  }

  if (from.year === to.year) {
    return `${ordinal(from.day)} ${from.month} – ${ordinal(to.day)} ${to.month} ${to.year}`;
  }

  return `${formatLongDay(start)} – ${formatLongDay(end)}`;
}
