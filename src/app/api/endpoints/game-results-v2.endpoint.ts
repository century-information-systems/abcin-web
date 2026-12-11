import {HttpClient} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope} from '../models/api-envelope.model';

export interface GameResultV2 { id: number; bracket_match_id: number | null; tournament_event_id: number | null; tournament_id: number | null; tournament_name: string | null; event_name: string; category: string; side_a: string[]; side_b: string[]; side_a_clubs: string[]; side_b_clubs: string[]; winner: 'a' | 'b'; score: string; outcome: string; played_on: string; }
@Injectable({providedIn: 'root'})
export class GameResultsV2Endpoint {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiBaseUrl}/admin/game-results`;
  list(): Observable<GameResultV2[]> { return this.http.get<ApiEnvelope<GameResultV2[]>>(this.base).pipe(map(r => r.data ?? [])); }
  create(data: {category: string; side_a: string[]; side_b: string[]; winner: 'a' | 'b'; score: string; played_on: string}): Observable<GameResultV2> { return this.http.post<ApiEnvelope<GameResultV2>>(this.base, data).pipe(map(r => r.data!)); }
}
