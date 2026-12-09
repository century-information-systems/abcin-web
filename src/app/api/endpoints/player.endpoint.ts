import {Injectable, inject} from '@angular/core';
import {Store} from '@ngrx/store';
import {Observable, delay, forkJoin, map, of, switchMap, take, throwError} from 'rxjs';
import {
  ListPlayersParams,
  PlayerCategory,
  PlayerMembershipResource,
  PlayerResource,
  PlayerStats,
  RegisterPlayerDto,
  membershipOf,
} from '../models/player.model';
import {PaginationMeta} from '../models/api-envelope.model';
import {PlayerRanking} from '../models/ranking.model';
import {AuthEndpoint} from './auth.endpoint';
import {AuditLogEndpoint} from './audit-log.endpoint';
import {GameResultEndpoint} from './game-result.endpoint';
import {NotificationEndpoint} from './notification.endpoint';
import {RankingEndpoint} from './ranking.endpoint';
import {selectUser} from '../../store/auth/auth.reducer';

/**
 * M4 player endpoints. The player directory does not exist on abcin-api yet,
 * so every call here answers from a module-scope fixture and carries the
 * TODO below. Fixture state resets on a full page load, exactly like the other
 * M6/M9/M10 endpoints.
 *
 * TODO(M4-backend): POST /players, PATCH /players/{id}/club-selection,
 * PATCH /players/{id}/category, GET /players/{id}, GET /players (status, club,
 * category + pagination) and GET /players/{id}/stats.
 *
 * The fixture player ids line up with RankingEndpoint's player ids (1-16), so
 * a ranked player shows the same board row here as on /ranking.
 */

const MS = 260;

/** Club ids used by the fixture roster. The wizard reads the real club list. */
const CLUB_NAMES: Record<number, string> = {
  1: 'Lagos Badminton Club',
  2: 'Port Harcourt Stars',
  3: 'Abuja Racquets',
  4: 'Ibadan Racquets',
  5: 'Kano Blades',
  6: 'All Stars Badminton Club',
  7: 'Compass Badminton Club',
};

interface Seed {
  id: number;
  name: string;
  club: string;
  gender: 'male' | 'female';
  category: PlayerCategory;
  status: PlayerResource['status'];
  dob: string;
  secondary?: string;
}

const SEEDS: Seed[] = [
  {id: 1, name: 'Adeleke Okonkwo', club: 'Lagos Badminton Club', gender: 'male', category: 'active', status: 'active', dob: '1998-03-12'},
  {id: 2, name: 'Taiwo Musa', club: 'Kano Blades', gender: 'male', category: 'active', status: 'active', dob: '1997-09-02'},
  {id: 3, name: 'Chinedu Ibe', club: 'Port Harcourt Stars', gender: 'male', category: 'veteran', status: 'active', dob: '1988-06-21'},
  {id: 4, name: 'Emeka Nwankwo', club: 'Abuja Racquets', gender: 'male', category: 'active', status: 'pending', dob: '2002-01-30'},
  {id: 5, name: 'Samuel Adeyemi', club: 'Ibadan Racquets', gender: 'male', category: 'veteran', status: 'active', dob: '1985-11-09'},
  {id: 6, name: 'Fatima Nwosu', club: 'Abuja Racquets', gender: 'female', category: 'active', status: 'active', dob: '2000-07-14', secondary: 'All Stars Badminton Club'},
  {id: 7, name: 'Aiseli Sheu', club: 'All Stars Badminton Club', gender: 'female', category: 'active', status: 'active', dob: '2001-02-25'},
  {id: 8, name: 'Meriem Ennes Bolaji', club: 'Compass Badminton Club', gender: 'female', category: 'junior', status: 'pending', dob: '2009-05-18'},
  {id: 9, name: 'Ngozi Eze', club: 'Lagos Badminton Club', gender: 'female', category: 'active', status: 'active', dob: '1999-12-01', secondary: 'Compass Badminton Club'},
  {id: 10, name: 'Halima Bello', club: 'Kano Blades', gender: 'female', category: 'veteran', status: 'active', dob: '1989-08-27'},
  {id: 11, name: 'Ifeanyi Obi', club: 'Lagos Badminton Club', gender: 'male', category: 'active', status: 'active', dob: '1996-04-05'},
  {id: 12, name: 'Blessing Otu', club: 'Abuja Racquets', gender: 'female', category: 'junior', status: 'pending', dob: '2008-10-11'},
  {id: 13, name: 'Musa Danjuma', club: 'Kano Blades', gender: 'male', category: 'active', status: 'suspended', dob: '1995-03-23'},
  {id: 14, name: 'Kelechi Umeh', club: 'Ibadan Racquets', gender: 'male', category: 'veteran', status: 'active', dob: '1984-01-17'},
  {id: 15, name: 'Zainab Yusuf', club: 'Compass Badminton Club', gender: 'female', category: 'active', status: 'active', dob: '2003-06-08'},
  // The demo player account (player@abcin.test, "Chidi Okafor" in the API
  // seeder). Id 16 is the one player id RankingEndpoint leaves unranked, so the
  // dashboard and /ranking agree that he has no board row yet.
  {id: 16, name: 'Chidi Okafor', club: 'Lagos Badminton Club', gender: 'male', category: 'active', status: 'active', dob: '2001-04-18'},
];

const clubIdOf = (name: string): number =>
  Number(Object.keys(CLUB_NAMES).find((id) => CLUB_NAMES[Number(id)] === name) ?? 1);

const ninFor = (id: number): string => `10${String(234567890 + id).slice(-9)}`;

function seedMemberships(seed: Seed, firstMembershipId: number): PlayerMembershipResource[] {
  const rows: PlayerMembershipResource[] = [
    {
      id: firstMembershipId,
      club_id: clubIdOf(seed.club),
      club_name: seed.club,
      type: 'primary',
      status: seed.status === 'active' ? 'approved' : 'pending',
      joined_at: `2026-0${(seed.id % 9) + 1}-14`,
      approved_at: seed.status === 'active' ? `2026-0${(seed.id % 9) + 1}-21` : null,
    },
  ];

  if (seed.secondary) {
    rows.push({
      id: firstMembershipId + 1,
      club_id: clubIdOf(seed.secondary),
      club_name: seed.secondary,
      type: 'secondary',
      status: 'pending',
      joined_at: `2026-0${(seed.id % 9) + 1}-18`,
      approved_at: null,
    });
  }

  return rows;
}

let nextPlayerId = 17;
let nextMembershipId = 40;

const PLAYERS: PlayerResource[] = SEEDS.map((seed) => ({
  id: seed.id,
  user_id: seed.id === 16 ? 3 : null,
  player_code: `P-2026-${String(seed.id).padStart(3, '0')}`,
  name: seed.name,
  email: seed.id === 16 ? 'player@abcin.test' : `${seed.name.toLowerCase().replace(/\s+/g, '.')}@example.com`,
  phone: `+23480300${String(10000 + seed.id).slice(-5)}`,
  gender: seed.gender,
  date_of_birth: seed.dob,
  nin: ninFor(seed.id),
  category: seed.category,
  status: seed.status,
  preferred_events: seed.category === 'junior' ? ["Boy's Singles"] : ["Men's Singles"],
  emergency_contact: `+23480900${String(20000 + seed.id).slice(-5)}`,
  medical_notes: null,
  memberships: seedMemberships(seed, seed.id * 2),
  registered_at: `2026-0${(seed.id % 9) + 1}-10`,
}));

@Injectable({providedIn: 'root'})
export class PlayerEndpoint {
  private readonly store = inject(Store);
  private readonly auth = inject(AuthEndpoint);
  private readonly audit = inject(AuditLogEndpoint);
  private readonly notifications = inject(NotificationEndpoint);
  private readonly results = inject(GameResultEndpoint);
  private readonly rankings = inject(RankingEndpoint);

  /**
   * The player record behind the signed-in account: GET /players/me on the
   * real API. Null means the account has not finished the M4 wizard yet, which
   * is what sends /player to the registration CTA.
   */
  me(): Observable<PlayerResource | null> {
    return this.store.select(selectUser).pipe(
      take(1),
      switchMap((user) =>
        user
          ? of(user.email)
          : this.auth.me().pipe(map(({user: account}) => account.email)),
      ),
      map((email) => {
        const found = PLAYERS.find(
          (player) => player.email?.toLowerCase() === email.toLowerCase(),
        );

        return found ? {...found} : null;
      }),
      delay(MS),
    );
  }

  /**
   * The clubs a player may join. Deliberately not ClubEndpoint.list(): that is
   * the Super Admin / Secretary directory and is role-gated on the API, so a
   * player calling it gets a 403 and an empty wizard step.
   *
   * TODO(M4-backend): GET /clubs?status=active, open to the player role.
   */
  clubOptions(): Observable<{id: number; name: string}[]> {
    return of(
      Object.entries(CLUB_NAMES)
        .map(([id, name]) => ({id: Number(id), name}))
        .sort((a, b) => a.name.localeCompare(b.name)),
    ).pipe(delay(MS));
  }

  /**
   * The wizard submit. On the real API this is three calls in a row; here the
   * three steps happen against the same row so a half-finished registration
   * cannot exist.
   */
  register(dto: RegisterPlayerDto): Observable<PlayerResource> {
    const problem = this.clubSelectionProblem(dto.primary_club_id, dto.secondary_club_id);

    if (problem) {
      return throwError(() => ({error: {message: problem}}));
    }

    return of(dto).pipe(
      delay(MS),
      map((payload) => {
        const email = payload.email.toLowerCase();
        const existing = PLAYERS.find((player) => player.email?.toLowerCase() === email);
        const today = new Date().toISOString().slice(0, 10);
        const primaryName = payload.primary_club_name ?? CLUB_NAMES[payload.primary_club_id] ?? `Club #${payload.primary_club_id}`;
        const secondaryName = payload.secondary_club_id
          ? (payload.secondary_club_name ?? CLUB_NAMES[payload.secondary_club_id] ?? `Club #${payload.secondary_club_id}`)
          : null;

        const memberships: PlayerMembershipResource[] = [
          {
            id: nextMembershipId++,
            club_id: payload.primary_club_id,
            club_name: primaryName,
            type: 'primary',
            status: 'pending',
            joined_at: today,
            approved_at: null,
          },
        ];

        if (secondaryName && payload.secondary_club_id) {
          memberships.push({
            id: nextMembershipId++,
            club_id: payload.secondary_club_id,
            club_name: secondaryName,
            type: 'secondary',
            status: 'pending',
            joined_at: today,
            approved_at: null,
          });
        }

        const row: PlayerResource = {
          id: existing?.id ?? nextPlayerId++,
          user_id: existing?.user_id ?? null,
          player_code: existing?.player_code ?? `P-2026-${String(nextPlayerId - 1).padStart(3, '0')}`,
          name: payload.name.trim(),
          email: payload.email,
          phone: payload.phone,
          gender: payload.gender,
          date_of_birth: payload.date_of_birth,
          nin: payload.nin,
          category: payload.category,
          // A re-submission puts the profile back in front of the clubs and the
          // secretariat, so it cannot keep an earlier "active" status.
          status: existing?.status === 'active' && existing?.memberships.length > 0 ? existing.status : 'pending',
          preferred_events: payload.preferred_events,
          emergency_contact: payload.emergency_contact ?? null,
          medical_notes: payload.medical_notes ?? null,
          memberships,
          registered_at: existing?.registered_at ?? today,
        };

        if (existing) {
          PLAYERS.splice(PLAYERS.indexOf(existing), 1, row);
        } else {
          PLAYERS.push(row);
        }

        this.audit.record({
          action: existing ? 'player.updated' : 'player.registered',
          subject_type: 'player',
          subject_id: row.id,
          subject_label: `${row.name} ${existing ? 'updated their registration' : 'registered'}`,
          metadata: {player_code: row.player_code, category: row.category, club: primaryName},
        });
        this.notifications.push({
          audiences: ['admin'],
          title: existing ? 'Player registration updated' : 'New player registration',
          body: `${row.name} submitted ${primaryName} as a primary club.`,
          href: '/admin/players',
        });

        return {...row};
      }),
    );
  }

  /** PATCH /players/{id}/club-selection */
  clubSelection(
    playerId: number,
    primaryClubId: number,
    secondaryClubId: number | null,
    names: {primary: string; secondary?: string | null} = {primary: ''},
  ): Observable<PlayerResource> {
    const problem = this.clubSelectionProblem(primaryClubId, secondaryClubId);

    if (problem) {
      return throwError(() => ({error: {message: problem}}));
    }

    const player = PLAYERS.find((candidate) => candidate.id === playerId);

    if (!player) {
      return throwError(() => ({error: {message: 'That player does not exist.'}}));
    }

    const today = new Date().toISOString().slice(0, 10);
    const memberships: PlayerMembershipResource[] = [
      {
        id: membershipOf(player, 'primary')?.id ?? nextMembershipId++,
        club_id: primaryClubId,
        club_name: names.primary || CLUB_NAMES[primaryClubId] || `Club #${primaryClubId}`,
        type: 'primary',
        status: 'pending',
        joined_at: today,
        approved_at: null,
      },
    ];

    if (secondaryClubId) {
      memberships.push({
        id: membershipOf(player, 'secondary')?.id ?? nextMembershipId++,
        club_id: secondaryClubId,
        club_name: names.secondary || CLUB_NAMES[secondaryClubId] || `Club #${secondaryClubId}`,
        type: 'secondary',
        status: 'pending',
        joined_at: today,
        approved_at: null,
      });
    }

    player.memberships = memberships;
    this.audit.record({
      action: 'player.club_selected',
      subject_type: 'player',
      subject_id: player.id,
      subject_label: `${player.name} → ${memberships[0].club_name}`,
      metadata: {secondary: memberships[1]?.club_name ?? null},
    });

    return of({...player}).pipe(delay(MS));
  }

  /** PATCH /players/{id}/category */
  category(playerId: number, category: PlayerCategory): Observable<PlayerResource> {
    const player = PLAYERS.find((candidate) => candidate.id === playerId);

    if (!player) {
      return throwError(() => ({error: {message: 'That player does not exist.'}}));
    }

    player.category = category;
    this.audit.record({
      action: 'player.category_updated',
      subject_type: 'player',
      subject_id: player.id,
      subject_label: `${player.name} moved to ${category}`,
      metadata: {category},
    });

    return of({...player}).pipe(delay(MS));
  }

  /** GET /players/{id} */
  getById(playerId: number): Observable<PlayerResource> {
    const player = PLAYERS.find((candidate) => candidate.id === playerId);

    return player
      ? of({...player}).pipe(delay(MS))
      : throwError(() => ({error: {message: 'That player does not exist.'}}));
  }

  /** GET /players — Super Admin / Secretary listing. */
  list(params: ListPlayersParams = {}): Observable<{data: PlayerResource[]; meta: PaginationMeta}> {
    const search = (params.search ?? '').trim().toLowerCase();
    const page = params.page ?? 1;
    const perPage = params.per_page ?? 12;

    const filtered = PLAYERS.filter((player) => {
      if (search && !`${player.name} ${player.email} ${player.player_code}`.toLowerCase().includes(search)) {
        return false;
      }

      if (params.status && player.status !== params.status) {
        return false;
      }

      if (params.category && player.category !== params.category) {
        return false;
      }

      if (params.club_id && !player.memberships.some((membership) => membership.club_id === params.club_id)) {
        return false;
      }

      return true;
    });

    const start = (page - 1) * perPage;

    return of({
      data: filtered.slice(start, start + perPage).map((player) => ({...player})),
      meta: {
        current_page: page,
        per_page: perPage,
        total: filtered.length,
        last_page: Math.max(1, Math.ceil(filtered.length / perPage)),
      },
    }).pipe(delay(MS));
  }

  /**
   * GET /players/{id}/stats. Matches and wins are counted off the result book
   * (M10c), which already records the demo player's final.
   */
  stats(playerId: number): Observable<PlayerStats> {
    const player = PLAYERS.find((candidate) => candidate.id === playerId);

    if (!player) {
      return throwError(() => ({error: {message: 'That player does not exist.'}}));
    }

    return this.results.list().pipe(
      map(({data}) => {
        const mine = data.filter(
          (result) =>
            result.side_a.names.includes(player.name) || result.side_b.names.includes(player.name),
        );
        const wins = mine.filter((result) =>
          (result.winner === 'a' ? result.side_a : result.side_b).names.includes(player.name),
        ).length;

        return {matches: mine.length, wins, losses: mine.length - wins};
      }),
    );
  }

  /**
   * Everything the dashboard needs in one shot: the profile, its numbers, the
   * per-category rank and the events that are open. Kept here rather than in
   * the component so the same call serves the admin "Players" drawer.
   */
  dashboard(player: PlayerResource): Observable<PlayerDashboard> {
    return forkJoin({
      stats: this.stats(player.id),
      ranking: this.rankings.forPlayer(player.id),
    }).pipe(map(({stats, ranking}) => ({stats, ranking: ranking.data})));
  }

  /** The one rule the plan calls out twice: never the same club twice. */
  private clubSelectionProblem(primaryClubId: number, secondaryClubId: number | null): string | null {
    if (!primaryClubId) {
      return 'A primary club is required.';
    }

    if (secondaryClubId !== null && secondaryClubId === primaryClubId) {
      return 'The secondary club must be different from the primary club.';
    }

    return null;
  }
}

/** Kept in its own type so the dashboard's shape cannot drift from the calls. */
export interface PlayerDashboard {
  stats: PlayerStats;
  ranking: PlayerRanking[];
}
