import {HttpClient} from '@angular/common/http';
import {Injectable, inject} from '@angular/core';
import {Observable, map} from 'rxjs';
import {environment} from '../../../environments/environment';
import {ApiEnvelope} from '../models/api-envelope.model';
import {EventDefinition, EventEntryV2, TournamentDraft, TournamentV2} from '../models/tournament-v2.model';

function lagosMinute(value: string): string {
  const parts = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'}).format(new Date(value));
  return parts.replace(' ', 'T');
}

function normalize(tournament: TournamentV2): TournamentV2 {
  return {...tournament, start_date: tournament.start_date.slice(0, 10), end_date: tournament.end_date.slice(0, 10),
    registration_opens_at: lagosMinute(tournament.registration_opens_at),
    registration_closes_at: lagosMinute(tournament.registration_closes_at)};
}

function wire(draft: TournamentDraft): TournamentDraft {
  return {...draft, registration_opens_at: `${draft.registration_opens_at}+01:00`, registration_closes_at: `${draft.registration_closes_at}+01:00`};
}

@Injectable({providedIn: 'root'})
export class TournamentV2Endpoint {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiBaseUrl;

  catalog(): Observable<Record<string, EventDefinition>> {
    return this.http.get<ApiEnvelope<Record<string, EventDefinition>>>(`${this.base}/tournament-events/catalog`).pipe(map(r => r.data ?? {}));
  }
  publicList(): Observable<TournamentV2[]> {
    return this.http.get<ApiEnvelope<TournamentV2[]>>(`${this.base}/tournaments`).pipe(map(r => (r.data ?? []).map(normalize)));
  }
  publicDetails(slug: string): Observable<TournamentV2> {
    return this.http.get<ApiEnvelope<TournamentV2>>(`${this.base}/tournaments/${slug}`).pipe(map(r => normalize(r.data!)));
  }
  adminList(): Observable<TournamentV2[]> {
    return this.http.get<ApiEnvelope<TournamentV2[]>>(`${this.base}/admin/tournaments`).pipe(map(r => (r.data ?? []).map(normalize)));
  }
  adminDetails(id: number): Observable<TournamentV2> {
    return this.http.get<ApiEnvelope<TournamentV2>>(`${this.base}/admin/tournaments/${id}`).pipe(map(r => normalize(r.data!)));
  }
  create(draft: TournamentDraft): Observable<TournamentV2> {
    return this.http.post<ApiEnvelope<TournamentV2>>(`${this.base}/admin/tournaments`, wire(draft)).pipe(map(r => normalize(r.data!)));
  }
  update(id: number, draft: TournamentDraft): Observable<TournamentV2> {
    return this.http.patch<ApiEnvelope<TournamentV2>>(`${this.base}/admin/tournaments/${id}`, wire(draft)).pipe(map(r => normalize(r.data!)));
  }
  publish(id: number): Observable<TournamentV2> {
    return this.http.post<ApiEnvelope<TournamentV2>>(`${this.base}/admin/tournaments/${id}/publish`, {}).pipe(map(r => normalize(r.data!)));
  }
  closeRegistration(id: number): Observable<TournamentV2> {
    return this.http.post<ApiEnvelope<TournamentV2>>(`${this.base}/admin/tournaments/${id}/close-registration`, {}).pipe(map(r => normalize(r.data!)));
  }
  complete(id: number): Observable<TournamentV2> {
    return this.http.post<ApiEnvelope<TournamentV2>>(`${this.base}/admin/tournaments/${id}/complete`, {}).pipe(map(r => normalize(r.data!)));
  }
  upload(id: number, banner: File | null, rules: File | null): Observable<TournamentV2> {
    const data = new FormData();
    if (banner) data.append('banner', banner);
    if (rules) data.append('rules', rules);
    return this.http.post<ApiEnvelope<TournamentV2>>(`${this.base}/admin/tournaments/${id}/assets`, data).pipe(map(r => normalize(r.data!)));
  }
  entries(id: number): Observable<EventEntryV2[]> {
    return this.http.get<ApiEnvelope<EventEntryV2[]>>(`${this.base}/admin/tournaments/${id}/entries`).pipe(map(r => r.data ?? []));
  }
  review(entryId: number, decision: 'approve' | 'reject', reason?: string): Observable<EventEntryV2> {
    return this.http.patch<ApiEnvelope<EventEntryV2>>(`${this.base}/admin/event-entries/${entryId}/review`, {decision, reason}).pipe(map(r => r.data!));
  }
  myEntries(): Observable<EventEntryV2[]> {
    return this.http.get<ApiEnvelope<EventEntryV2[]>>(`${this.base}/my-tournament-entries`).pipe(map(r => r.data ?? []));
  }
  enter(eventId: number, partnerId?: number): Observable<EventEntryV2> {
    return this.http.post<ApiEnvelope<EventEntryV2>>(`${this.base}/tournament-events/${eventId}/enter`, {partner_id: partnerId ?? null}).pipe(map(r => r.data!));
  }
  accept(entryId: number): Observable<EventEntryV2> {
    return this.http.post<ApiEnvelope<EventEntryV2>>(`${this.base}/event-entries/${entryId}/accept`, {}).pipe(map(r => r.data!));
  }
  players(search: string): Observable<{id: number; name: string; player_code: string | null}[]> {
    return this.http.get<ApiEnvelope<{id: number; name: string; player_code: string | null}[]>>(`${this.base}/tournament-players`, {params: {search}}).pipe(map(r => r.data ?? []));
  }
  withdraw(entryId: number): Observable<EventEntryV2> {
    return this.http.post<ApiEnvelope<EventEntryV2>>(`${this.base}/event-entries/${entryId}/withdraw`, {}).pipe(map(r => r.data!));
  }
  pay(entryId: number, callbackUrl: string): Observable<{payment_id: number; authorization_url: string}> {
    return this.http.post<ApiEnvelope<{payment_id: number; authorization_url: string}>>(`${this.base}/event-entries/${entryId}/pay`, {callback_url: callbackUrl}).pipe(map(r => r.data!));
  }
  verify(paymentId: number): Observable<{status: string}> {
    return this.http.post<ApiEnvelope<{status: string}>>(`${this.base}/tournament-payments/${paymentId}/verify`, {}).pipe(map(r => r.data!));
  }
}
