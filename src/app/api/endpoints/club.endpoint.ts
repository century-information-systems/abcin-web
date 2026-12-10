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
  ImportReport,
  ListClubsParams,
  RegisterExistingClubDto,
  SaveClubMemberDto,
  SaveClubOfficialDto,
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
      // save can distinguish from "omitted"; strip them here rather than
      // sending an explicit `null` over JSON, which the backend's file
      // validation rule rejects (and would otherwise read as "clear it").
      const {logo, cac_document, ...rest} = dto;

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
    return this.http
      .post<ApiEnvelope<ClubMemberResource>>(`${this.baseUrl}/${clubId}/members`, dto)
      .pipe(map((res) => res.data!));
  }

  /** PATCH /clubs/{club}/members/{memberId} */
  updateMember(
    clubId: number,
    memberId: number,
    dto: SaveClubMemberDto,
  ): Observable<ClubMemberResource> {
    return this.http
      .patch<ApiEnvelope<ClubMemberResource>>(`${this.baseUrl}/${clubId}/members/${memberId}`, dto)
      .pipe(map((res) => res.data!));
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
  addOfficial(clubId: number, dto: SaveClubOfficialDto): Observable<ClubOfficialResource> {
    return this.http
      .post<ApiEnvelope<ClubOfficialResource>>(`${this.baseUrl}/${clubId}/officials`, this.officialForm(dto))
      .pipe(map((res) => res.data!));
  }

  /**
   * PATCH /clubs/{club}/officials/{officialId}. Same POST + `_method=PATCH`
   * workaround as update() above when a photo travels with the request.
   */
  updateOfficial(
    clubId: number,
    officialId: number,
    dto: SaveClubOfficialDto,
  ): Observable<ClubOfficialResource> {
    if (!dto.photo) {
      const {photo, ...rest} = dto;

      return this.http
        .patch<ApiEnvelope<ClubOfficialResource>>(`${this.baseUrl}/${clubId}/officials/${officialId}`, rest)
        .pipe(map((res) => res.data!));
    }

    const form = this.officialForm(dto);
    form.append('_method', 'PATCH');

    return this.http
      .post<ApiEnvelope<ClubOfficialResource>>(`${this.baseUrl}/${clubId}/officials/${officialId}`, form)
      .pipe(map((res) => res.data!));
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

  private officialForm(dto: SaveClubOfficialDto): FormData {
    const form = new FormData();

    for (const [key, value] of Object.entries(dto)) {
      if (key === 'photo') {
        if (value) {
          form.append('photo', value as File, (value as File).name);
        }

        continue;
      }

      if (value !== undefined && value !== null && value !== '') {
        form.append(key, String(value));
      }
    }

    return form;
  }
}
