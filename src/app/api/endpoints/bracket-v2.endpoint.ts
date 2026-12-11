import {HttpClient} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope} from '../models/api-envelope.model';

export interface BracketMatchV2 {
  id: number; side: 'winners' | 'losers' | 'grand_final' | 'group'; round: number; slot: number;
  group_name: string | null; entry_a_id: number | null; entry_b_id: number | null;
  winner_entry_id: number | null; score: string | null; outcome: string | null;
  is_bye: boolean;
}
export interface BracketViewV2 {
  bracket: {id: number; tournament_event_id: number; format: string; status: 'draft' | 'published'; knockout_seeded: boolean};
  entrants: {id: number; name: string}[];
  matches: BracketMatchV2[];
  standings: Record<string, {entry_id: number; played: number; won: number; lost: number; points: number}[]>;
}
@Injectable({providedIn: 'root'})
export class BracketV2Endpoint {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;
  publicView(eventId: number): Observable<BracketViewV2 | null> { return this.http.get<ApiEnvelope<BracketViewV2 | null>>(`${this.base}/tournament-events/${eventId}/bracket`).pipe(map(r => r.data ?? null)); }
  adminView(eventId: number): Observable<BracketViewV2 | null> { return this.http.get<ApiEnvelope<BracketViewV2 | null>>(`${this.base}/admin/tournament-events/${eventId}/bracket`).pipe(map(r => r.data ?? null)); }
  generate(eventId: number, seeding: 'manual' | 'random'): Observable<BracketViewV2> { return this.http.post<ApiEnvelope<BracketViewV2>>(`${this.base}/admin/tournament-events/${eventId}/bracket`, {seeding}).pipe(map(r => r.data!)); }
  publish(id: number): Observable<BracketViewV2> { return this.http.post<ApiEnvelope<BracketViewV2>>(`${this.base}/admin/brackets/${id}/publish`, {}).pipe(map(r => r.data!)); }
  seedKnockout(id: number): Observable<BracketViewV2> { return this.http.post<ApiEnvelope<BracketViewV2>>(`${this.base}/admin/brackets/${id}/seed-knockout`, {}).pipe(map(r => r.data!)); }
  reseed(id: number): Observable<BracketViewV2> { return this.http.post<ApiEnvelope<BracketViewV2>>(`${this.base}/admin/brackets/${id}/reseed`, {seeding: 'random'}).pipe(map(r => r.data!)); }
  record(id: number, winner_entry_id: number, score: string, outcome: 'played' | 'walkover' | 'retirement'): Observable<BracketViewV2> { return this.http.patch<ApiEnvelope<BracketViewV2>>(`${this.base}/admin/bracket-matches/${id}/result`, {winner_entry_id, score, outcome}).pipe(map(r => r.data!)); }
  correct(id: number, reason: string): Observable<BracketViewV2> { return this.http.patch<ApiEnvelope<BracketViewV2>>(`${this.base}/admin/bracket-matches/${id}/correction`, {reason}).pipe(map(r => r.data!)); }
  correctionImpact(id: number): Observable<{id: number; side: string; round: number; slot: number; has_result: boolean}[]> { return this.http.get<ApiEnvelope<{id: number; side: string; round: number; slot: number; has_result: boolean}[]>>(`${this.base}/admin/bracket-matches/${id}/correction-impact`).pipe(map(r => r.data ?? [])); }
}
