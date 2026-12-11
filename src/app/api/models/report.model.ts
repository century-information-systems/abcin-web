export interface ReportTileResource {
  key: string;
  label: string;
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
  period: string;
  amount: number;
  club_amount: number;
  tournament_amount: number;
}

export interface ReportSeries {
  key: string;
  title: string;
  points: ReportSeriesPoint[];
  total: number;
  club_total: number;
  tournament_total: number;
}

export interface PlayerSeries {
  title: string;
  points: {period: string; count: number}[];
  total: number;
}

export interface ReportsResource {
  generated_at: string;
  months: number | null;
  period_label: string;
  period_start: string;
  period_end_exclusive: string;
  tiles: ReportTileResource[];
  clubs_by_status: ReportBreakdown;
  players_by_category: ReportBreakdown;
  tournaments_by_status: ReportBreakdown;
  entries_by_status: ReportBreakdown;
  collections_by_type: Record<'club_registration' | 'club_renewal' | 'player_dues' | 'tournament_fee', number>;
  revenue_by_period: ReportSeries;
  player_registrations_by_period: PlayerSeries;
}

export function shareOf(rows: ReportBreakdownRow[], count: number): number {
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  return total === 0 ? 0 : Math.round((count / total) * 100);
}
