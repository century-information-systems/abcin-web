import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map, tap} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {
  ClubMemberResource,
  ClubOfficialResource,
  ClubResource,
  ClubReport,
  ClubStats,
  ClubSummary,
  ImportReport,
  ListClubsParams,
  RegisterExistingClubDto,
  SaveClubMemberDto,
  SaveOfficialDto,
  UpdateClubDto,
} from '../models/club.model';
import {AuditLogEndpoint} from './audit-log.endpoint';
import {NotificationEndpoint} from './notification.endpoint';

/**
 * M3 club endpoints on abcin-api. Registering a brand-new club isn't here:
 * it goes through POST /auth/register (type=club) so the account and the
 * club are created in one multipart request — see AuthEndpoint.register().
 * registerExisting() below is the different case: an admin filling in an
 * imported club's details on its behalf.
 *
 * M11/M12 side effects (audit row + notification) are attached here, in the
 * same place the API's observer will sit, so this repo logs exactly one entry
 * per accepted change.
 */
@Injectable({providedIn: 'root'})
export class ClubEndpoint {
  private readonly http = inject(HttpClient);
  private readonly audit = inject(AuditLogEndpoint);
  private readonly notifications = inject(NotificationEndpoint);
  private readonly baseUrl = `${environment.apiBaseUrl}/clubs`;

  /** GET /clubs — Super Admin / Secretary listing (search, status, paginated). */
  list(params: ListClubsParams = {}): Observable<{data: ClubResource[]; meta: PaginationMeta}> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get<ApiEnvelope<ClubResource[]>>(this.baseUrl, {params: query}).pipe(
      map((res) => ({
        data: res.data ?? [],
        meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
      })),
    );
  }

  /** GET /clubs/summary — KPI tiles, honoring the same filters as list(). */
  summary(params: ListClubsParams = {}): Observable<ClubSummary> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http
      .get<ApiEnvelope<ClubSummary>>(`${this.baseUrl}/summary`, {params: query})
      .pipe(map((res) => res.data!));
  }

  /** GET /clubs/export — the same filtered rows as list(), as a CSV download. */
  export(params: ListClubsParams = {}): Observable<Blob> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http.get(`${this.baseUrl}/export`, {params: query, responseType: 'blob'});
  }

  /** GET /clubs/{club} */
  details(id: number): Observable<ClubResource> {
    return this.http
      .get<ApiEnvelope<ClubResource>>(`${this.baseUrl}/${id}`)
      .pipe(map((res) => res.data!));
  }

  /** GET /clubs/{club}/stats */
  stats(id: number): Observable<ClubStats> {
    return this.http
      .get<ApiEnvelope<ClubStats>>(`${this.baseUrl}/${id}/stats`)
      .pipe(map((res) => res.data!));
  }

  /** GET /clubs/{club}/report */
  report(id: number): Observable<ClubReport> {
    return this.http
      .get<ApiEnvelope<ClubReport>>(`${this.baseUrl}/${id}/report`)
      .pipe(map((res) => res.data!));
  }

  /**
   * PATCH /clubs/{club}. PHP only parses multipart bodies on POST, so when a
   * new logo or CAC certificate travels along the request it is sent as a POST
   * carrying `_method=PATCH` (the API route comment asks for exactly that).
   */
  update(id: number, dto: UpdateClubDto): Observable<ClubResource> {
    const hasFiles = Boolean(dto.logo ?? dto.cac_document);

    if (!hasFiles) {
      // logo/cac_document are File|null on the DTO so a "no new file picked"
      // save can distinguish from "omitted"; drop them here rather than
      // sending an explicit `null` over JSON, which the backend's file
      // validation rule rejects (and would otherwise read as "clear it").
      const rest: UpdateClubDto = {...dto};
      delete rest.logo;
      delete rest.cac_document;

      return this.http
        .patch<ApiEnvelope<ClubResource>>(`${this.baseUrl}/${id}`, rest)
        .pipe(map((res) => res.data!));
    }

    const form = new FormData();
    form.append('_method', 'PATCH');

    for (const [key, value] of Object.entries(dto)) {
      if (key === 'logo' || key === 'cac_document') {
        const file = value as File | null | undefined;
        if (file) {
          form.append(key, file, file.name);
        }

        continue;
      }

      if (value !== undefined && value !== null && value !== '') {
        form.append(key, String(value));
      }
    }

    return this.http
      .post<ApiEnvelope<ClubResource>>(`${this.baseUrl}/${id}`, form)
      .pipe(map((res) => res.data!));
  }

  /**
   * PATCH /clubs/{club}/state — an imported club confirming its state on
   * first login. Allowed even while read-only (see ClubController::updateState).
   */
  updateState(id: number, state: string): Observable<ClubResource> {
    return this.http
      .patch<ApiEnvelope<ClubResource>>(`${this.baseUrl}/${id}/state`, {state})
      .pipe(map((res) => res.data!));
  }

  /** POST /clubs/{club}/approve — also reinstates a suspended club. */
  approve(id: number): Observable<ClubResource> {
    return this.http
      .post<ApiEnvelope<ClubResource>>(`${this.baseUrl}/${id}/approve`, {})
      .pipe(
        map((res) => res.data!),
        tap((club) => {
          this.audit.record({
            action: 'club.approved',
            subject_type: 'club',
            subject_id: club.id,
            subject_label: `${club.name} approved`,
            metadata: {club_code: club.club_code, status: club.status},
          });
          this.notifications.push({
            audiences: ['club', 'admin'],
            title: 'Club approved',
            body: `${club.name} was approved and can now use its club dashboard.`,
            href: '/admin/clubs',
          });
        }),
      );
  }

  /** POST /clubs/{club}/suspend */
  suspend(id: number): Observable<ClubResource> {
    return this.http
      .post<ApiEnvelope<ClubResource>>(`${this.baseUrl}/${id}/suspend`, {})
      .pipe(
        map((res) => res.data!),
        tap((club) => {
          this.audit.record({
            action: 'club.suspended',
            subject_type: 'club',
            subject_id: club.id,
            subject_label: `${club.name} suspended`,
            metadata: {club_code: club.club_code},
          });
          this.notifications.push({
            audiences: ['club', 'admin'],
            title: 'Club suspended',
            body: `${club.name} has been suspended. Contact the secretariat for a review.`,
            href: '/admin/clubs',
          });
        }),
      );
  }

  /** DELETE /clubs/{club} — Super Admin only; also removes the club's login. */
  delete(id: number): Observable<void> {
    return this.http
      .delete<ApiEnvelope<null>>(`${this.baseUrl}/${id}`)
      .pipe(
        map(() => undefined),
        tap(() => {
          this.audit.record({
            action: 'club.deleted',
            subject_type: 'club',
            subject_id: id,
            subject_label: `Club #${id} deleted`,
          });
        }),
      );
  }

  /** POST /clubs/{club}/register-existing — an admin registers an imported club on its behalf. */
  registerExisting(id: number, dto: RegisterExistingClubDto): Observable<ClubResource> {
    const form = new FormData();

    for (const [key, value] of Object.entries(dto)) {
      if (key === 'logo' || key === 'cac_document') {
        const file = value as File | null | undefined;
        if (file) {
          form.append(key, file, file.name);
        }

        continue;
      }

      if (value !== undefined && value !== null && value !== '') {
        form.append(key, String(value));
      }
    }

    return this.http
      .post<ApiEnvelope<ClubResource>>(`${this.baseUrl}/${id}/register-existing`, form)
      .pipe(map((res) => res.data!));
  }

  /** GET /clubs/{club}/members */
  members(clubId: number): Observable<ClubMemberResource[]> {
    return this.http
      .get<ApiEnvelope<ClubMemberResource[]>>(`${this.baseUrl}/${clubId}/members`)
      .pipe(map((res) => res.data ?? []));
  }

  /** POST /clubs/{club}/members */
  addMember(clubId: number, dto: SaveClubMemberDto): Observable<ClubMemberResource> {
    // Only a passport photo needs multipart; without one the plain JSON body
    // stays, so nothing else about adding a member changes.
    const body = dto.photo ? this.memberForm(dto) : dto;

    return this.http
      .post<ApiEnvelope<ClubMemberResource>>(`${this.baseUrl}/${clubId}/members`, body)
      .pipe(map((res) => res.data!));
  }

  /**
   * PATCH /clubs/{club}/members/{memberId}. A new passport photo travels as
   * multipart (PHP only parses multipart on POST, so it goes as POST with
   * `_method=PATCH`), same convention as a player updating their own photo.
   */
  updateMember(
    clubId: number,
    memberId: number,
    dto: SaveClubMemberDto,
  ): Observable<ClubMemberResource> {
    if (!dto.photo) {
      // No new file: a plain JSON PATCH, with the (empty) photo key left out
      // so the API's file rule isn't handed a null.
      const body: SaveClubMemberDto = {...dto};
      delete body.photo;

      return this.http
        .patch<ApiEnvelope<ClubMemberResource>>(`${this.baseUrl}/${clubId}/members/${memberId}`, body)
        .pipe(map((res) => res.data!));
    }

    const form = this.memberForm(dto);
    form.append('_method', 'PATCH');

    return this.http
      .post<ApiEnvelope<ClubMemberResource>>(`${this.baseUrl}/${clubId}/members/${memberId}`, form)
      .pipe(map((res) => res.data!));
  }

  /**
   * Field names match StoreMemberRequest/UpdateMemberRequest. Blank optional
   * fields are sent as an empty string rather than dropped, so clearing a
   * member's phone or email actually sticks (Laravel turns '' into null).
   */
  private memberForm(dto: SaveClubMemberDto): FormData {
    const form = new FormData();

    for (const [key, value] of Object.entries(dto)) {
      if (key === 'photo') {
        const file = value as File | null | undefined;
        if (file) {
          form.append('photo', file, file.name);
        }

        continue;
      }

      form.append(key, value === undefined || value === null ? '' : String(value));
    }

    return form;
  }

  /** DELETE /clubs/{club}/members/{memberId} */
  removeMember(clubId: number, memberId: number): Observable<void> {
    return this.http
      .delete<ApiEnvelope<null>>(`${this.baseUrl}/${clubId}/members/${memberId}`)
      .pipe(map(() => undefined));
  }

  /** POST /clubs/{club}/members/import — a club bulk-uploading its own roster. */
  importMembers(clubId: number, file: File): Observable<ImportReport> {
    const form = new FormData();
    form.append('file', file, file.name);

    return this.http
      .post<ApiEnvelope<ImportReport>>(`${this.baseUrl}/${clubId}/members/import`, form)
      .pipe(map((res) => res.data!));
  }

  /** GET /clubs/{club}/media/cac/base64 — the private CAC certificate as a data URL. */
  cacDocument(clubId: number): Observable<string> {
    return this.http
      .get<ApiEnvelope<string>>(`${this.baseUrl}/${clubId}/media/cac/base64`)
      .pipe(map((res) => res.data!));
  }

  /** GET /clubs/{club}/officials — CR-12, the club's own management view. */
  officials(clubId: number): Observable<ClubOfficialResource[]> {
    return this.http
      .get<ApiEnvelope<ClubOfficialResource[]>>(`${this.baseUrl}/${clubId}/officials`)
      .pipe(map((res) => res.data ?? []));
  }

  /** POST /clubs/{club}/officials */
  addOfficial(clubId: number, dto: SaveOfficialDto): Observable<ClubOfficialResource> {
    const url = `${this.baseUrl}/${clubId}/officials`;
    const request = dto.id_document || dto.photo
      ? this.http.post<ApiEnvelope<ClubOfficialResource>>(url, this.officialForm(dto))
      : this.http.post<ApiEnvelope<ClubOfficialResource>>(url, this.officialBody(dto));

    return request.pipe(map((res) => res.data!));
  }

  /**
   * PATCH /clubs/{club}/officials/{officialId}. Same PHP constraint as the
   * club update: a new photo or ID document forces a POST carrying `_method=PATCH`.
   */
  updateOfficial(
    clubId: number,
    officialId: number,
    dto: SaveOfficialDto,
  ): Observable<ClubOfficialResource> {
    const url = `${this.baseUrl}/${clubId}/officials/${officialId}`;
    const request = dto.id_document || dto.photo
      ? this.http.post<ApiEnvelope<ClubOfficialResource>>(url, this.officialForm(dto, 'PATCH'))
      : this.http.patch<ApiEnvelope<ClubOfficialResource>>(url, this.officialBody(dto));

    return request.pipe(map((res) => res.data!));
  }

  /** DELETE /clubs/{club}/officials/{officialId} */
  removeOfficial(clubId: number, officialId: number): Observable<void> {
    return this.http
      .delete<ApiEnvelope<null>>(`${this.baseUrl}/${clubId}/officials/${officialId}`)
      .pipe(map(() => undefined));
  }

  /** POST /clubs/import — a club-only file (name, state, address, chairman_name). */
  import(file: File): Observable<ImportReport> {
    const form = new FormData();
    form.append('file', file, file.name);

    return this.http
      .post<ApiEnvelope<ImportReport>>(`${this.baseUrl}/import`, form)
      .pipe(map((res) => res.data!));
  }

  /** GET /clubs/{club}/officials/{officialId}/media/id-document/base64 */
  officialIdDocument(clubId: number, officialId: number): Observable<string> {
    return this.http
      .get<ApiEnvelope<string>>(
        `${this.baseUrl}/${clubId}/officials/${officialId}/media/id-document/base64`,
      )
      .pipe(map((res) => res.data!));
  }

  /** JSON body for an official — undefined keys are dropped, nulls are kept. */
  private officialBody(dto: SaveOfficialDto): Record<string, unknown> {
    const body: Record<string, unknown> = {name: dto.name, role: dto.role};

    if (dto.title !== undefined) {
      body['title'] = dto.title;
    }

    if (dto.phone !== undefined) {
      body['phone'] = dto.phone;
    }

    if (dto.address !== undefined) {
      body['address'] = dto.address;
    }

    if (dto.sort_order !== undefined) {
      body['sort_order'] = dto.sort_order;
    }

    if (dto.show_publicly !== undefined) {
      body['show_publicly'] = dto.show_publicly;
    }

    return body;
  }

  /** Multipart body for an official — used whenever a photo or ID document rides along. */
  private officialForm(dto: SaveOfficialDto, method?: 'PATCH'): FormData {
    const form = new FormData();

    if (method) {
      form.append('_method', method);
    }

    form.append('name', dto.name);
    form.append('role', dto.role);

    if (dto.title !== undefined) {
      form.append('title', dto.title ?? '');
    }

    if (dto.phone !== undefined) {
      form.append('phone', dto.phone ?? '');
    }

    if (dto.address !== undefined) {
      form.append('address', dto.address ?? '');
    }

    if (dto.sort_order !== undefined) {
      form.append('sort_order', String(dto.sort_order));
    }

    if (dto.show_publicly !== undefined) {
      form.append('show_publicly', dto.show_publicly ? '1' : '0');
    }

    if (dto.photo) {
      form.append('photo', dto.photo, dto.photo.name);
    }

    if (dto.id_document) {
      form.append('id_document', dto.id_document, dto.id_document.name);
    }

    return form;
  }
}
