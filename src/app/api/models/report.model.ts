// M11 Reports & Analytics. One aggregate payload for the Super Admin's
// Reports screen: stat tiles plus the four breakdowns the nav reserves space
// for. Counts, not rows — the API answers this with four GROUP BY queries.
//
// TODO(M11-backend): GET /admin/reports?months=3|6|12

export interface ReportTileResource {
  key: string;
  label: string;
  /** The raw number; `display` is what the tile prints (money is in kobo). */
  value: number;
  display: string;
  hint: string;
  tone: 'neutral' | 'positive' | 'warning';
}

export interface ReportBreakdownRow {
  label: string;
  count: number;
}

export interface ReportBreakdown {
  key: string;
  title: string;
  rows: ReportBreakdownRow[];
}

export interface ReportSeriesPoint {
  /** "Jul 2026" — the period the API groups by. */
  period: string;
  /** Integer kobo, like every other money field in the app. */
  amount: number;
}

export interface ReportSeries {
  key: string;
  title: string;
  points: ReportSeriesPoint[];
  total: number;
}

export interface ReportsResource {
  /** When the aggregates were computed — the page prints it as "As of …". */
  generated_at: string;
  months: number;
  tiles: ReportTileResource[];
  clubs_by_status: ReportBreakdown;
  players_by_category: ReportBreakdown;
  revenue_by_period: ReportSeries;
  tournaments_by_status: ReportBreakdown;
}

/** A row's share of its breakdown, for the horizontal bars (0–100). */
export function shareOf(rows: ReportBreakdownRow[], count: number): number {
  const total = rows.reduce((sum, row) => sum + row.count, 0);

  return total === 0 ? 0 : Math.round((count / total) * 100);
}
