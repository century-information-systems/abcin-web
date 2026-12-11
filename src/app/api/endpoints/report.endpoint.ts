import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ReportsResource} from '../models/report.model';

export type ReportPeriod = {months: number} | {scope: 'all'} | {from: string; to: string};

function periodParams(period: ReportPeriod): HttpParams {
  let params = new HttpParams();
  for (const [key, value] of Object.entries(period)) params = params.set(key, value);
  return params;
}

@Injectable({providedIn: 'root'})
export class ReportEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/reports`;

  summary(period: ReportPeriod = {months: 6}): Observable<{data: ReportsResource}> {
    return this.http.get<{data: ReportsResource}>(this.baseUrl, {
      params: periodParams(period),
    });
  }

  export(kind: 'clubs' | 'players' | 'payments' | 'tournament-entries' | 'summary', period: ReportPeriod): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/exports/${kind}`, {
      params: periodParams(period), responseType: 'blob',
    });
  }
}
