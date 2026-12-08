import {Injectable} from '@angular/core';
import {Observable, delay, of} from 'rxjs';
import {formatNaira} from '../models/payment.model';
import {ReportSeriesPoint, ReportsResource} from '../models/report.model';

/**
 * M11 Reports fixtures. Aggregates only, so the page never has to fetch rows
 * it does not show.
 *
 * TODO(M11-backend): GET /admin/reports?months= — four GROUP BY queries:
 *   clubs by status, players by status/category, payments by month,
 *   tournaments by status.
 */
const LATENCY_MS = 210;

/** Twelve months ending December 2026, so the month chips are stable. */
const REVENUE: ReportSeriesPoint[] = [
  {period: 'Jan 2026', amount: 4_850_000_00},
  {period: 'Feb 2026', amount: 5_120_000_00},
  {period: 'Mar 2026', amount: 6_400_000_00},
  {period: 'Apr 2026', amount: 7_250_000_00},
  {period: 'May 2026', amount: 6_980_000_00},
  {period: 'Jun 2026', amount: 8_100_000_00},
  {period: 'Jul 2026', amount: 9_450_000_00},
  {period: 'Aug 2026', amount: 10_200_000_00},
  {period: 'Sep 2026', amount: 8_700_000_00},
  {period: 'Oct 2026', amount: 11_300_000_00},
  {period: 'Nov 2026', amount: 12_650_000_00},
  {period: 'Dec 2026', amount: 9_100_000_00},
];

@Injectable({providedIn: 'root'})
export class ReportEndpoint {
  /** GET /admin/reports?months= — the tiles follow the same window. */
  summary(months = 6): Observable<{data: ReportsResource}> {
    const window = Math.min(12, Math.max(3, months));
    const points = REVENUE.slice(-window);
    const revenue = points.reduce((sum, point) => sum + point.amount, 0);

    const data: ReportsResource = {
      generated_at: new Date().toISOString(),
      months: window,
      tiles: [
        {key: 'clubs', label: 'Registered clubs', value: 48, display: '48', hint: '3 awaiting approval', tone: 'neutral'},
        {key: 'players', label: 'Registered players', value: 612, display: '612', hint: '184 in the junior category', tone: 'neutral'},
        {key: 'revenue', label: 'Revenue confirmed', value: revenue, display: formatNaira(revenue), hint: `Last ${window} months`, tone: 'positive'},
        {key: 'events', label: 'Tournaments', value: 14, display: '14', hint: '2 published this month', tone: 'neutral'},
        {key: 'pending', label: 'Pending approvals', value: 3, display: '3', hint: 'Oldest is 6 days old', tone: 'warning'},
      ],
      clubs_by_status: {
        key: 'clubs_by_status',
        title: 'Clubs by status',
        rows: [
          {label: 'Approved', count: 39},
          {label: 'Pending', count: 3},
          {label: 'Suspended', count: 6},
        ],
      },
      players_by_category: {
        key: 'players_by_category',
        title: 'Players by category',
        rows: [
          {label: 'Senior', count: 268},
          {label: 'Junior', count: 184},
          {label: 'Veteran', count: 92},
          {label: 'Para-badminton', count: 68},
        ],
      },
      revenue_by_period: {key: 'revenue_by_period', title: 'Confirmed revenue by month', points, total: revenue},
      tournaments_by_status: {
        key: 'tournaments_by_status',
        title: 'Tournaments by status',
        rows: [
          {label: 'Published', count: 9},
          {label: 'Draft', count: 3},
          {label: 'Completed', count: 2},
        ],
      },
    };

    return of({data}).pipe(delay(LATENCY_MS));
  }
}
