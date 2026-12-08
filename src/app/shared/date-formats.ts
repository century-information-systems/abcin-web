// CR-5 — every date on the site reads in words ("8 December 2026"),
// never an ISO string or an abbreviated month. The API stays ISO —
// formatting is a render concern, same rule this app already applies
// to kobo → ₦. Use with Angular's DatePipe: `{{ value | date: DATE_LONG }}`.
export const DATE_LONG = 'd MMMM y';
export const DATETIME_LONG = 'd MMMM y, h:mm a';
