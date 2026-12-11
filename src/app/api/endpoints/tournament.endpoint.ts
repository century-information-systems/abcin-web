import {Injectable, inject} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {Observable, delay, of, throwError} from 'rxjs';
import {
  CreateTournamentDto,
  EventRegistrationResource,
  RegisterEventDto,
  RegistrationStatus,
  RegistrantType,
  TOURNAMENT_CATEGORIES,
  TournamentResource,
  UpdateTournamentDto,
  slugify,
} from '../models/tournament.model';
import {AuditLogEndpoint} from './audit-log.endpoint';
import {NotificationEndpoint} from './notification.endpoint';
import {environment} from '../../../environments/environment';
import {map} from 'rxjs';
import {ApiEnvelope} from '../models/api-envelope.model';
import {TournamentV2} from '../models/tournament-v2.model';

/**
 * M10a Tournaments, fixture-backed until the API grows tournaments and
 * event_registrations tables.
 *
 * TODO(M10-backend): replace the store below with
 *   GET   /tournaments                (public: published only)
 *   POST  /tournaments                (Content Manager)
 *   GET   /tournaments/{id}           (slug or id)
 *   PATCH /tournaments/{id}
 *   POST  /tournaments/{id}/register  (club or player, from the token)
 *   GET   /tournaments/{id}/registrations
 * The public list must never return a draft — the same rule the plan sets for
 * news: a draft is invisible until it is published.
 */
const LATENCY_MS = 200;

let nextTournamentId = 4;
let nextRegistrationId = 20;

let TOURNAMENTS: TournamentResource[] = [
  {
    id: 1,
    slug: 'national-open',
    name: 'ABCIN National Open 2027',
    prize_pool: 15_000_000,
    location: 'Abuja · National Stadium',
    start_date: '2027-07-18',
    end_date: '2027-07-24',
    registration_deadline: '2027-07-01',
    status: 'published',
    format: 'single_elim',
    categories: ["Men's Singles", "Women's Doubles", 'Mixed Doubles'],
  },
  {
    id: 2,
    slug: 'lagos-junior-open',
    name: 'Lagos Junior Open',
    prize_pool: 5_000_000,
    location: 'Lagos · Teslim Balogun',
    start_date: '2027-08-02',
    end_date: '2027-08-05',
    registration_deadline: '2027-07-20',
    status: 'published',
    format: 'round_robin',
    categories: ["Men's Singles", "Women's Singles"],
  },
  {
    id: 3,
    slug: 'abcin-masters',
    name: 'ABCIN Masters 2027',
    prize_pool: 25_000_000,
    location: 'National Stadium MKO Abiola, Abuja',
    start_date: '2027-01-07',
    end_date: '2027-01-12',
    registration_deadline: '2026-12-20',
    status: 'draft',
    format: 'double_elim',
    categories: ["Men's Singles", "Women's Singles", "Men's Doubles", "Women's Doubles"],
  },
];

/**
 * Approved entries are what the draw engine consumes. The National Open holds
 * six Men's Singles entries — enough to pad an eight-slot draw with two byes —
 * the Lagos group stage holds four, and the Masters holds four for a four-player
 * double-elimination draw. The pending and rejected rows keep the two states
 * the Content Manager has to reason about visible.
 */
let REGISTRATIONS: EventRegistrationResource[] = [
  registration(1, 1, 'club', 1, 'Lagos Badminton Club', "Men's Singles", 'approved', '2026-11-20'),
  registration(2, 1, 'player', 1, 'Chidi Okafor', "Men's Singles", 'approved', '2026-11-22'),
  registration(3, 1, 'club', 2, 'Abuja Racquets', 'Mixed Doubles', 'pending', '2026-11-28'),
  registration(4, 1, 'player', 2, 'Adeleke Okonkwo', "Men's Singles", 'approved', '2026-11-24'),
  registration(5, 1, 'player', 3, 'Taiwo Musa', "Men's Singles", 'approved', '2026-11-24'),
  registration(6, 1, 'player', 4, 'Chinedu Ibe', "Men's Singles", 'approved', '2026-11-25'),
  registration(7, 1, 'player', 5, 'Emeka Nwankwo', "Men's Singles", 'approved', '2026-11-26'),
  registration(8, 2, 'player', 6, 'Ibrahim Sule', "Men's Singles", 'approved', '2026-11-21'),
  registration(9, 2, 'player', 7, 'Tunde Bakare', "Men's Singles", 'approved', '2026-11-21'),
  registration(10, 2, 'player', 8, 'Kelechi Umeh', "Men's Singles", 'approved', '2026-11-22'),
  registration(11, 2, 'player', 9, 'Musa Danjuma', "Men's Singles", 'approved', '2026-11-22'),
  registration(12, 2, 'player', 10, 'Halima Bello', "Women's Singles", 'approved', '2026-11-25'),
  registration(13, 2, 'player', 11, 'Zainab Yusuf', "Women's Singles", 'approved', '2026-11-25'),
  registration(14, 2, 'player', 12, 'Aiseli Sheu', "Women's Singles", 'approved', '2026-11-26'),
  registration(15, 2, 'player', 13, 'Fatima Nwosu', "Women's Singles", 'rejected', '2026-11-27'),
  registration(16, 3, 'player', 14, 'Solomon Idris', "Men's Singles", 'approved', '2026-11-18'),
  registration(17, 3, 'player', 15, 'Bashir Lawal', "Men's Singles", 'approved', '2026-11-18'),
  registration(18, 3, 'player', 16, 'Peter Eke', "Men's Singles", 'approved', '2026-11-19'),
  registration(19, 3, 'player', 17, 'Uche Nnamdi', "Men's Singles", 'approved', '2026-11-19'),
];

function registration(
  id: number,
  tournamentId: number,
  registrantType: RegistrantType,
  registrantId: number,
  name: string,
  category: string,
  status: RegistrationStatus,
  createdAt: string,
): EventRegistrationResource {
  return {
    id,
    tournament_id: tournamentId,
    registrant_type: registrantType,
    registrant_id: registrantId,
    registrant_name: name,
    category,
    status,
    created_at: createdAt,
  };
}

@Injectable({providedIn: 'root'})
export class TournamentEndpoint {
  private readonly http = inject(HttpClient);
  private readonly audit = inject(AuditLogEndpoint);
  private readonly notifications = inject(NotificationEndpoint);

  /** Public list: drafts are never returned. */
  list(): Observable<{data: TournamentResource[]}> {
    return this.http.get<ApiEnvelope<TournamentV2[]>>(`${environment.apiBaseUrl}/tournaments`).pipe(
      map(response => ({data: (response.data ?? []).map(tournament => ({
        id: tournament.id, slug: tournament.slug, name: tournament.name,
        prize_pool: tournament.prize_pool_kobo,
        location: [tournament.venue, tournament.state].filter(Boolean).join(', '),
        start_date: tournament.start_date.slice(0, 10), end_date: tournament.end_date.slice(0, 10),
        registration_deadline: tournament.registration_closes_at.slice(0, 10),
        status: tournament.status, format: tournament.events[0]?.format ?? 'single_elim',
        categories: tournament.events.map(event => event.name),
      } as TournamentResource))})),
    );
  }

  /** Content Manager list: every status, newest first. */
  adminList(): Observable<{data: TournamentResource[]}> {
    return of({data: [...TOURNAMENTS]}).pipe(delay(LATENCY_MS));
  }

  /** Public detail page: a draft is invisible here, exactly as it is in the list. */
  details(identifier: string): Observable<{data: TournamentResource | null}> {
    const tournament = this.find(identifier);

    return of({data: tournament?.status === 'published' ? tournament : null}).pipe(delay(LATENCY_MS));
  }

  /** Content Manager: any status, so a draft's own pages still resolve. */
  adminDetails(identifier: string): Observable<{data: TournamentResource | null}> {
    return of({data: this.find(identifier)}).pipe(delay(LATENCY_MS));
  }

  find(identifier: string): TournamentResource | null {
    return (
      TOURNAMENTS.find((tournament) => String(tournament.id) === identifier) ??
      TOURNAMENTS.find((tournament) => tournament.slug === identifier) ??
      null
    );
  }

  create(dto: CreateTournamentDto): Observable<{data: TournamentResource}> {
    const problem = this.validate(dto);

    if (problem) {
      return this.reject(problem);
    }

    const tournament: TournamentResource = {
      ...dto,
      id: nextTournamentId++,
      slug: this.uniqueSlug(slugify(dto.name)),
      categories: [...dto.categories],
    };

    TOURNAMENTS = [tournament, ...TOURNAMENTS];

    this.audit.record({
      action: 'tournament.created',
      subject_type: 'tournament',
      subject_id: tournament.id,
      subject_label: `${tournament.name} created as a ${tournament.status}`,
      metadata: {format: tournament.format, prize_pool: tournament.prize_pool},
    });

    return of({data: tournament}).pipe(delay(LATENCY_MS));
  }

  update(id: number, dto: UpdateTournamentDto): Observable<{data: TournamentResource}> {
    const existing = TOURNAMENTS.find((tournament) => tournament.id === id);

    if (!existing) {
      return this.reject('That tournament does not exist.');
    }

    const merged: CreateTournamentDto = {
      name: dto.name ?? existing.name,
      prize_pool: dto.prize_pool ?? existing.prize_pool,
      location: dto.location ?? existing.location,
      start_date: dto.start_date ?? existing.start_date,
      end_date: dto.end_date ?? existing.end_date,
      registration_deadline: dto.registration_deadline ?? existing.registration_deadline,
      status: dto.status ?? existing.status,
      format: dto.format ?? existing.format,
      categories: dto.categories ?? existing.categories,
    };

    const problem = this.validate(merged);

    if (problem) {
      return this.reject(problem);
    }

    const updated: TournamentResource = {
      ...existing,
      ...merged,
      slug: merged.name === existing.name ? existing.slug : this.uniqueSlug(slugify(merged.name), id),
      categories: [...merged.categories],
    };

    TOURNAMENTS = TOURNAMENTS.map((tournament) => (tournament.id === id ? updated : tournament));

    // One entry per accepted write: publish() routes through here, so a
    // draft → published switch logs once, as published, never twice.
    const published = existing.status !== 'published' && updated.status === 'published';

    this.audit.record({
      action: published ? 'tournament.published' : 'tournament.updated',
      subject_type: 'tournament',
      subject_id: updated.id,
      subject_label: `${updated.name} ${published ? 'published' : 'updated'}`,
      metadata: {status: updated.status, format: updated.format},
    });

    if (published) {
      this.notifications.push({
        audiences: ['club', 'player', 'content', 'admin'],
        title: 'New tournament published',
        body: `${updated.name} is open for entry — registration closes ${updated.registration_deadline}.`,
        href: `/tournaments/${updated.slug}`,
      });
    }

    return of({data: updated}).pipe(delay(LATENCY_MS));
  }

  /** Draft → published, the Content Manager's one-click switch. */
  publish(id: number): Observable<{data: TournamentResource}> {
    return this.update(id, {status: 'published'});
  }

  registrations(tournamentId: number): Observable<{data: EventRegistrationResource[]}> {
    return of({
      data: REGISTRATIONS.filter((registration) => registration.tournament_id === tournamentId),
    }).pipe(delay(LATENCY_MS));
  }

  register(tournamentId: number, dto: RegisterEventDto): Observable<{data: EventRegistrationResource}> {
    const tournament = TOURNAMENTS.find((candidate) => candidate.id === tournamentId);

    if (!tournament) {
      return this.reject('That tournament does not exist.');
    }

    if (tournament.status !== 'published') {
      return this.reject('That tournament is not open for registration.');
    }

    if (new Date(tournament.registration_deadline).getTime() < Date.now()) {
      return this.reject('Registration for that tournament has closed.');
    }

    if (!tournament.categories.includes(dto.category)) {
      return this.reject('That category is not offered at this tournament.');
    }

    const duplicate = REGISTRATIONS.some(
      (registration) =>
        registration.tournament_id === tournamentId &&
        registration.registrant_type === dto.registrant_type &&
        registration.registrant_id === dto.registrant_id &&
        registration.category === dto.category,
    );

    if (duplicate) {
      return this.reject(`You are already registered for ${dto.category} at this tournament.`);
    }

    const registration: EventRegistrationResource = {
      id: nextRegistrationId++,
      tournament_id: tournamentId,
      registrant_type: dto.registrant_type,
      registrant_id: dto.registrant_id,
      registrant_name: dto.registrant_name,
      category: dto.category,
      status: 'pending',
      created_at: new Date().toISOString().slice(0, 10),
    };

    REGISTRATIONS = [...REGISTRATIONS, registration];

    this.audit.record({
      action: 'registration.created',
      subject_type: 'registration',
      subject_id: registration.id,
      subject_label: `${registration.registrant_name} registered for ${registration.category} at ${tournament.name}`,
      metadata: {status: registration.status, registrant_type: registration.registrant_type},
    });
    this.notifications.push({
      audiences: ['admin', 'content'],
      title: 'New event registration',
      body: `${registration.registrant_name} registered for ${registration.category} at ${tournament.name}.`,
      href: '/content-manager/tournaments',
    });

    return of({data: registration}).pipe(delay(LATENCY_MS));
  }

  private validate(dto: CreateTournamentDto): string | null {
    if (dto.name.trim().length < 3) {
      return 'Give the tournament a name of at least three characters.';
    }

    if (dto.location.trim().length < 3) {
      return 'Give the tournament a venue.';
    }

    if (!Number.isInteger(dto.prize_pool) || dto.prize_pool < 0) {
      return 'The prize pool must be a whole number of kobo.';
    }

    if (!dto.start_date || !dto.end_date) {
      return 'Both the start and end dates are required.';
    }

    if (dto.end_date < dto.start_date) {
      return 'The tournament cannot end before it starts.';
    }

    if (dto.registration_deadline > dto.start_date) {
      return 'Registration must close on or before the first day.';
    }

    if (dto.categories.length === 0) {
      return 'Pick at least one category for the tournament.';
    }

    if (dto.categories.some((category) => !TOURNAMENT_CATEGORIES.includes(category))) {
      return 'One of those categories is not a recognised event.';
    }

    return null;
  }

  private uniqueSlug(base: string, exceptId?: number): string {
    const taken = (slug: string): boolean =>
      TOURNAMENTS.some((tournament) => tournament.slug === slug && tournament.id !== exceptId);

    if (!taken(base)) {
      return base;
    }

    let suffix = 2;

    while (taken(`${base}-${suffix}`)) {
      suffix += 1;
    }

    return `${base}-${suffix}`;
  }

  private reject(message: string): Observable<never> {
    return throwError(() => ({error: {message}})).pipe(delay(LATENCY_MS));
  }
}
