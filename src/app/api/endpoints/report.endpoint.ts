import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ReportsResource} from '../models/report.model';

@Injectable({providedIn: 'root'})
export class ReportEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/admin/reports`;

  summary(months = 6): Observable<{data: ReportsResource}> {
    return this.http.get<{data: ReportsResource}>(this.baseUrl, {
      params: new HttpParams().set('months', months),
    });
  }

  export(kind: 'clubs' | 'players' | 'payments' | 'tournament-entries' | 'summary', months: number): Observable<Blob> {
    return this.http.get(`${this.baseUrl}/exports/${kind}`, {
      params: new HttpParams().set('months', months), responseType: 'blob',
    });
  }
}
