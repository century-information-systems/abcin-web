import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope} from '../models/api-envelope.model';
import {
  ContactCoordinatorDto,
  CoordinatorResource,
  ListCoordinatorsParams,
  SaveCoordinatorDto,
  ZoneReport,
} from '../models/coordinator.model';

/**
 * M6 coordinators & zonal reps — now the real endpoints on abcin-api
 * (GET/POST /coordinators, PATCH/DELETE /coordinators/{id}, POST
 * /coordinators/{id}/message, all behind auth:sanctum + super_admin).
 *
 * The API paginates and filters on zone/state only — not search — so
 * `search` stays filtered client-side here, same as before; a generous
 * per_page keeps this returning the whole directory as a flat array,
 * matching CoordinatorsComponent's existing (non-paginated) expectations.
 */
@Injectable({providedIn: 'root'})
export class CoordinatorEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/coordinators`;

  /** GET /coordinators?zone=&state=&per_page= */
  list(params: ListCoordinatorsParams = {}): Observable<CoordinatorResource[]> {
    let query = new HttpParams().set('per_page', 100);

    if (params.zone) {
      query = query.set('zone', params.zone);
    }

    return this.http.get<ApiEnvelope<CoordinatorResource[]>>(this.baseUrl, {params: query}).pipe(
      map((res) => {
        const term = (params.search ?? '').trim().toLowerCase();
        const all = res.data ?? [];

        if (!term) {
          return all;
        }

        return all.filter((coordinator) =>
          [coordinator.name, coordinator.email, coordinator.state, coordinator.role]
            .join(' ')
            .toLowerCase()
            .includes(term),
        );
      }),
    );
  }

  /** POST /coordinators */
  create(dto: SaveCoordinatorDto): Observable<CoordinatorResource> {
    return this.http
      .post<ApiEnvelope<CoordinatorResource>>(this.baseUrl, dto)
      .pipe(map((res) => res.data!));
  }

  /** PATCH /coordinators/{id} */
  update(id: number, dto: SaveCoordinatorDto): Observable<CoordinatorResource> {
    return this.http
      .patch<ApiEnvelope<CoordinatorResource>>(`${this.baseUrl}/${id}`, dto)
      .pipe(map((res) => res.data!));
  }

  /** DELETE /coordinators/{id} */
  remove(id: number): Observable<void> {
    return this.http.delete<ApiEnvelope<null>>(`${this.baseUrl}/${id}`).pipe(map(() => undefined));
  }

  /** POST /coordinators/{id}/message — subject + body queued to the coordinator's email. */
  sendMessage(id: number, dto: ContactCoordinatorDto): Observable<{queued: boolean}> {
    return this.http
      .post<ApiEnvelope<null>>(`${this.baseUrl}/${id}/message`, dto)
      .pipe(map((res) => ({queued: res.success})));
  }

  /** POST /coordinators/{id}/assign-login — turns a bio listing into a real, zone-scoped account. */
  assignLogin(id: number): Observable<{coordinator: CoordinatorResource; temporary_password: string | null}> {
    return this.http
      .post<ApiEnvelope<{coordinator: CoordinatorResource; temporary_password: string | null}>>(
        `${this.baseUrl}/${id}/assign-login`,
        {},
      )
      .pipe(map((res) => res.data!));
  }

  /** GET /coordinators/me/report — the signed-in Coordinator's own zonal report. */
  myReport(): Observable<ZoneReport> {
    return this.http
      .get<ApiEnvelope<ZoneReport>>(`${this.baseUrl}/me/report`)
      .pipe(map((res) => res.data!));
  }
}
