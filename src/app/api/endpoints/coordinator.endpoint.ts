import {Injectable} from '@angular/core';
import {Observable, delay, of, throwError} from 'rxjs';
import {
  ContactCoordinatorDto,
  CoordinatorResource,
  ListCoordinatorsParams,
  SaveCoordinatorDto,
} from '../models/coordinator.model';

/**
 * M6 coordinators. The real endpoints exist on abcin-api's
 * feature/m6-coordinators branch (GET/POST /coordinators, PATCH/DELETE
 * /coordinators/{id}, POST /coordinators/{id}/message, all behind
 * auth:sanctum + super_admin), but that branch is not on feature/m3-clubs yet,
 * so this endpoint still runs on an in-memory store and the screen is
 * demonstrable today.
 *
 * TODO(M6-backend): swap each body for the documented call. Three things to
 * carry over when that happens — responses are enveloped as {success, data},
 * the API filters on zone/state only (so `search` stays client-side), and it
 * does not enforce email uniqueness yet.
 *
 * The store lives in the module scope so a list() after an edit returns what
 * the edit wrote, which is what keeps the page honest without a backend.
 */
const LATENCY_MS = 160;

let nextId = 7;

let store: CoordinatorResource[] = [
  {
    id: 1,
    name: 'Amina Yusuf',
    role: 'Zonal Rep',
    zone: 'North West',
    state: 'Kaduna',
    email: 'amina.yusuf@abcin.org',
    phone: '+2348031234567',
    bio: 'Represents the North West zone and coordinates club onboarding across Kaduna, Kano and Katsina.',
    created_at: '2026-11-02',
  },
  {
    id: 2,
    name: 'Emeka Nwosu',
    role: 'Zonal Rep',
    zone: 'South East',
    state: 'Enugu',
    email: 'emeka.nwosu@abcin.org',
    phone: '+2348062345678',
    bio: 'Runs the South East league calendar and the annual Enugu Open.',
    created_at: '2026-10-18',
  },
  {
    id: 3,
    name: 'Funmi Adebayo',
    role: 'State Coordinator',
    zone: 'South West',
    state: 'Lagos',
    email: 'funmi.adebayo@abcin.org',
    phone: '+2348073456789',
    bio: 'Coordinates Lagos clubs and the National Stadium junior programme.',
    created_at: '2026-09-30',
  },
  {
    id: 4,
    name: 'Danladi Bako',
    role: 'State Coordinator',
    zone: 'North Central',
    state: 'Plateau',
    email: 'danladi.bako@abcin.org',
    phone: '+2348084567890',
    bio: 'Hosted the 2026 Plateau State Governor’s Cup and manages Jos club registrations.',
    created_at: '2026-09-12',
  },
  {
    id: 5,
    name: 'Blessing Etim',
    role: 'Assistant State Coordinator',
    zone: 'South South',
    state: 'Akwa Ibom',
    email: 'blessing.etim@abcin.org',
    phone: '+2348095678901',
    bio: 'Supports state registration drives and school outreach in Akwa Ibom.',
    created_at: '2026-08-24',
  },
  {
    id: 6,
    name: 'Ibrahim Musa',
    role: 'State Coordinator',
    zone: 'North East',
    state: 'Adamawa',
    email: 'ibrahim.musa@abcin.org',
    phone: '+2348026789012',
    bio: null,
    created_at: '2026-08-05',
  },
];

@Injectable({providedIn: 'root'})
export class CoordinatorEndpoint {
  /** GET /coordinators — the whole list, filtered by search term and zone. */
  list(params: ListCoordinatorsParams = {}): Observable<CoordinatorResource[]> {
    const term = (params.search ?? '').trim().toLowerCase();

    const matches = store.filter((coordinator) => {
      const zoneMatch = !params.zone || coordinator.zone === params.zone;
      const termMatch =
        !term ||
        [coordinator.name, coordinator.email, coordinator.state, coordinator.role]
          .join(' ')
          .toLowerCase()
          .includes(term);

      return zoneMatch && termMatch;
    });

    return of(matches.map((coordinator) => ({...coordinator}))).pipe(delay(LATENCY_MS));
  }

  /** POST /coordinators */
  create(dto: SaveCoordinatorDto): Observable<CoordinatorResource> {
    const email = dto.email.trim().toLowerCase();

    if (store.some((coordinator) => coordinator.email.toLowerCase() === email)) {
      return throwError(() => ({
        error: {message: 'Another coordinator already uses that email address.'},
      })).pipe(delay(LATENCY_MS));
    }

    const created: CoordinatorResource = {
      id: nextId++,
      name: dto.name.trim(),
      role: dto.role,
      zone: dto.zone,
      state: dto.state,
      email,
      phone: dto.phone.trim(),
      bio: dto.bio?.trim() || null,
      created_at: new Date().toISOString().slice(0, 10),
    };

    store = [created, ...store];

    return of({...created}).pipe(delay(LATENCY_MS));
  }

  /** PATCH /coordinators/{id} */
  update(id: number, dto: SaveCoordinatorDto): Observable<CoordinatorResource> {
    const email = dto.email.trim().toLowerCase();

    if (store.some((other) => other.id !== id && other.email.toLowerCase() === email)) {
      return throwError(() => ({
        error: {message: 'Another coordinator already uses that email address.'},
      })).pipe(delay(LATENCY_MS));
    }

    const index = store.findIndex((coordinator) => coordinator.id === id);

    if (index === -1) {
      return throwError(() => ({error: {message: 'That coordinator no longer exists.'}})).pipe(
        delay(LATENCY_MS),
      );
    }

    const updated: CoordinatorResource = {
      ...store[index],
      name: dto.name.trim(),
      role: dto.role,
      zone: dto.zone,
      state: dto.state,
      email,
      phone: dto.phone.trim(),
      bio: dto.bio?.trim() || null,
    };

    store = store.map((coordinator) => (coordinator.id === id ? updated : coordinator));

    return of({...updated}).pipe(delay(LATENCY_MS));
  }

  /** DELETE /coordinators/{id} */
  remove(id: number): Observable<void> {
    store = store.filter((coordinator) => coordinator.id !== id);

    return of(undefined).pipe(delay(LATENCY_MS));
  }

  /**
   * POST /coordinators/{id}/message — subject + body queued to the
   * coordinator's email. The real delivery is the API's job (Mailable);
   * abcin-api has no mail catcher configured yet, so this resolves once the
   * message is accepted.
   */
  sendMessage(id: number, dto: ContactCoordinatorDto): Observable<{queued: boolean}> {
    const exists = store.some((coordinator) => coordinator.id === id);

    if (!exists) {
      return throwError(() => ({error: {message: 'That coordinator no longer exists.'}})).pipe(
        delay(LATENCY_MS),
      );
    }

    return of({queued: Boolean(dto.subject.trim() && dto.body.trim())}).pipe(delay(LATENCY_MS));
  }
}
