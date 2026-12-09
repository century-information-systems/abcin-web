import {HttpClient} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope} from '../models/api-envelope.model';

/** Backs state dropdowns (registration, admin forms): GET /public/states. */
@Injectable({providedIn: 'root'})
export class StateEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/public/states`;

  list(): Observable<string[]> {
    return this.http.get<ApiEnvelope<string[]>>(this.baseUrl).pipe(map((res) => res.data ?? []));
  }
}
