import {HttpClient} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable} from 'rxjs';
import {environment} from '../../../environments/environment';
import {SettingResource, UpdateSettingsDto} from '../models/setting.model';

@Injectable({providedIn: 'root'})
export class SettingEndpoint {
  private readonly http = inject(HttpClient);
  private readonly url = `${environment.apiBaseUrl}/admin/settings`;

  list(): Observable<{data: SettingResource[]}> {
    return this.http.get<{data: SettingResource[]}>(this.url);
  }

  save(dto: UpdateSettingsDto): Observable<{data: SettingResource[]}> {
    return this.http.patch<{data: SettingResource[]}>(this.url, dto);
  }
}
