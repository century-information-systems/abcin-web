import {HttpClient} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope} from '../models/api-envelope.model';

export interface AdminPaymentTrendPoint {
  period: string;
  label: string;
  total: number;
}

export interface AdminDashboardData {
  generated_at: string;
  clubs: number;
  players: number;
  confirmed_payments_this_year: number;
  payment_trend: AdminPaymentTrendPoint[];
  pending_memberships: number;
  pending_players: number;
  pending_payments: number;
  pending_event_entries: number;
  upcoming_tournaments_count: number;
  upcoming_tournaments: {id: number; name: string; start_date: string; end_date: string; venue: string; status: string}[];
}

export interface ChartPointResource {
  label: string;
  count: number;
}

export interface ChartDistribution {
  metric: string;
  group_by: string;
  label: string;
  rows: ChartPointResource[];
}

export interface ChartGrouping {
  value: string;
  label: string;
  /** Which metrics this axis makes sense for — clubs have no gender. */
  metrics: string[];
}

export interface ChartOptions {
  metrics: {value: string; label: string}[];
  groupings: ChartGrouping[];
}

@Injectable({providedIn: 'root'})
export class AdminDashboardEndpoint {
  private readonly http = inject(HttpClient);

  summary() {
    return this.http.get<ApiEnvelope<AdminDashboardData>>(`${environment.apiBaseUrl}/admin/dashboard`)
      .pipe(map(response => response.data!));
  }

  chartOptions() {
    return this.http.get<ApiEnvelope<ChartOptions>>(`${environment.apiBaseUrl}/admin/dashboard/chart-options`)
      .pipe(map(response => response.data!));
  }

  chart(metric: string, groupBy: string) {
    return this.http
      .get<ApiEnvelope<ChartDistribution>>(`${environment.apiBaseUrl}/admin/dashboard/chart`, {
        params: {metric, group_by: groupBy},
      })
      .pipe(map(response => response.data!));
  }
}
