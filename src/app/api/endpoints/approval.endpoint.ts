import {HttpClient, HttpParams} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope, PaginationMeta} from '../models/api-envelope.model';
import {ListApprovalsParams} from '../models/approval.model';
import {ClubMemberResource} from '../models/club.model';
import {PlayerResource} from '../models/player.model';

/** M5 approval endpoints on abcin-api. */
@Injectable({providedIn: 'root'})
export class ApprovalEndpoint {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/approvals`;

  /** GET /approvals — the pending membership queue, or ?kind=player for the player queue. */
  queue(
    params: ListApprovalsParams = {},
  ): Observable<{data: (ClubMemberResource | PlayerResource)[]; meta: PaginationMeta}> {
    let query = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== '') {
        query = query.set(key, String(value));
      }
    }

    return this.http
      .get<ApiEnvelope<(ClubMemberResource | PlayerResource)[]>>(this.baseUrl, {params: query})
      .pipe(
        map((res) => ({
          data: res.data ?? [],
          meta: res.meta ?? {current_page: 1, per_page: res.data?.length ?? 0, total: res.data?.length ?? 0, last_page: 1},
        })),
      );
  }

  /** POST /approvals/memberships/{membership}/approve */
  approveMembership(membershipId: number): Observable<ClubMemberResource> {
    return this.http
      .post<ApiEnvelope<ClubMemberResource>>(`${this.baseUrl}/memberships/${membershipId}/approve`, {})
      .pipe(map((res) => res.data!));
  }

  /** POST /approvals/memberships/{membership}/reject */
  rejectMembership(membershipId: number, reason: string): Observable<ClubMemberResource> {
    return this.http
      .post<ApiEnvelope<ClubMemberResource>>(`${this.baseUrl}/memberships/${membershipId}/reject`, {reason})
      .pipe(map((res) => res.data!));
  }

  /** POST /approvals/players/{player}/approve */
  approvePlayer(playerId: number): Observable<PlayerResource> {
    return this.http
      .post<ApiEnvelope<PlayerResource>>(`${this.baseUrl}/players/${playerId}/approve`, {})
      .pipe(map((res) => res.data!));
  }
}
