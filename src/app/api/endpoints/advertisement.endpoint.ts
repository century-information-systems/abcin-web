import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {
  AdPlacementSpec,
  AdvertisementListParams,
  AdvertisementResource,
  PublicAdvertisements,
  SaveAdvertisementDto,
} from '../models/advertisement.model';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';

const EMPTY_PUBLIC: PublicAdvertisements = {
  homepage_banner: [],
  sidebar: [],
  footer_strip: [],
  sponsor_logo: [],
};

/** Paid adverts — the public read plus the Content Manager / Super Admin CRUD. */
@Injectable({providedIn: 'root'})
export class AdvertisementEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  /** GET /advertisements — public, live adverts grouped by placement. */
  listPublic(): Observable<PublicAdvertisements> {
    return this.http
      .get<ApiEnvelope<Partial<PublicAdvertisements>>>(`${this.baseUrl}/advertisements`)
      .pipe(map((res) => ({...EMPTY_PUBLIC, ...(res.data ?? {})})));
  }

  /** GET /admin/advertisements/placements — sizes and limits for the admin form. */
  placements(): Observable<AdPlacementSpec[]> {
    return this.http
      .get<ApiEnvelope<AdPlacementSpec[]>>(`${this.baseUrl}/admin/advertisements/placements`)
      .pipe(map((res) => res.data ?? []));
  }

  /** GET /admin/advertisements?placement=&status=&search=&page= */
  adminList(params: AdvertisementListParams = {}): Observable<{data: AdvertisementResource[]; meta: PaginationMeta}> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http
      .get<ApiEnvelope<AdvertisementResource[]>>(`${this.baseUrl}/admin/advertisements`, {params: query})
      .pipe(
        map((res) => ({
          data: res.data ?? [],
          meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
        })),
      );
  }

  /** POST /admin/advertisements (multipart) */
  create(dto: SaveAdvertisementDto): Observable<AdvertisementResource> {
    return this.http
      .post<ApiEnvelope<AdvertisementResource>>(`${this.baseUrl}/admin/advertisements`, this.advertForm(dto))
      .pipe(map((res) => res.data!));
  }

  /**
   * PATCH /admin/advertisements/{id}. Always multipart with `_method=PATCH`,
   * since an edit may carry replacement images (same workaround as the
   * gallery, club logo and leader photos).
   */
  update(id: number, dto: SaveAdvertisementDto): Observable<AdvertisementResource> {
    const form = this.advertForm(dto);
    form.append('_method', 'PATCH');

    return this.http
      .post<ApiEnvelope<AdvertisementResource>>(`${this.baseUrl}/admin/advertisements/${id}`, form)
      .pipe(map((res) => res.data!));
  }

  /** DELETE /admin/advertisements/{id} */
  remove(id: number): Observable<void> {
    return this.http
      .delete<ApiEnvelope<null>>(`${this.baseUrl}/admin/advertisements/${id}`)
      .pipe(map(() => undefined));
  }

  /** POST /admin/advertisements/{id}/pause */
  pause(id: number): Observable<AdvertisementResource> {
    return this.http
      .post<ApiEnvelope<AdvertisementResource>>(`${this.baseUrl}/admin/advertisements/${id}/pause`, {})
      .pipe(map((res) => res.data!));
  }

  /** POST /admin/advertisements/{id}/resume */
  resume(id: number): Observable<AdvertisementResource> {
    return this.http
      .post<ApiEnvelope<AdvertisementResource>>(`${this.baseUrl}/admin/advertisements/${id}/resume`, {})
      .pipe(map((res) => res.data!));
  }

  private advertForm(dto: SaveAdvertisementDto): FormData {
    const form = new FormData();

    for (const [key, value] of Object.entries(dto)) {
      if (key === 'image' || key === 'mobile_image') {
        if (value) {
          form.append(key, value as File, (value as File).name);
        }

        continue;
      }

      if (typeof value === 'boolean') {
        form.append(key, value ? '1' : '0'); // Laravel's `boolean` rule rejects "true"/"false"
        continue;
      }

      // An emptied optional field is sent as '' so Laravel clears it.
      if (value !== undefined && value !== null) {
        form.append(key, String(value));
      } else if (key === 'link_url' || key === 'notes') {
        form.append(key, '');
      }
    }

    return form;
  }
}
