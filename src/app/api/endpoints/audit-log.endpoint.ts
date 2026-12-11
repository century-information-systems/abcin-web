import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {PaginationMeta} from '../models/api-envelope.model';
import {AuditLogEntryResource, ListAuditLogsParams, NewAuditEntry} from '../models/audit-log.model';

@Injectable({providedIn: 'root'})
export class AuditLogEndpoint {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiBaseUrl}/admin/audit-logs`;

  list(params: ListAuditLogsParams = {}): Observable<{data: AuditLogEntryResource[]; meta: PaginationMeta}> {
    let query = new HttpParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== '') query = query.set(key, String(value));
    }
    return this.http.get<{data: AuditLogEntryResource[]; meta: PaginationMeta}>(this.url, {params: query});
  }

  recent(limit = 5): Observable<{data: AuditLogEntryResource[]}> {
    return this.list({per_page: limit}).pipe(map(({data}) => ({data})));
  }

  /** Legacy fixture endpoints still call this; all real audit writes occur in the API. */
  record(entry: NewAuditEntry): void {
    void entry;
  }
}
