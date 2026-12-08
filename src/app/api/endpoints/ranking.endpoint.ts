import {Injectable, inject} from '@angular/core';
import {Observable, delay, of, throwError} from 'rxjs';
import {
  PlayerRanking,
  RankingBoard,
  RankingCategory,
  RankingEntryResource,
  RankingRowDraft,
  UpdateRankingsDto,
  initialsOf,
} from '../models/ranking.model';
import {AuditLogEndpoint} from './audit-log.endpoint';

/**
 * M9 Rankings, fixture-backed until the API grows ranking_categories and
 * rankings tables.
 *
 * TODO(M9-backend): replace the store below with
 *   GET   /rankings?category=      (public, published leaderboard)
 *   GET   /admin/rankings?category= (Content Manager, all rows)
 *   PATCH /admin/rankings           (bulk re-rank; one transaction, so a single
 *                                    bad row rejects the whole payload)
 *   GET   /players/{id}/ranking     (player dashboard stat tiles)
 * The bulk call is already all-or-nothing here: every row is validated before
 * any row is written, matching the plan's "no partial-save state".
 */
const LATENCY_MS = 180;
const PERIOD = '2026 Season';

interface PlayerRow {
  id: number;
  name: string;
  club: string;
}

const PLAYERS: PlayerRow[] = [
  {id: 1, name: 'Adeleke Okonkwo', club: 'Lagos Badminton Club'},
  {id: 2, name: 'Taiwo Musa', club: 'Kano Blades'},
  {id: 3, name: 'Chinedu Ibe', club: 'Port Harcourt Stars'},
  {id: 4, name: 'Emeka Nwankwo', club: 'Abuja Racquets'},
  {id: 5, name: 'Samuel Adeyemi', club: 'Ibadan Racquets'},
  {id: 6, name: 'Fatima Nwosu', club: 'Abuja Racquets'},
  {id: 7, name: 'Aiseli Sheu', club: 'All Stars Badminton Club'},
  {id: 8, name: 'Meriem Ennes Bolaji', club: 'Compass Badminton Club'},
  {id: 9, name: 'Ngozi Eze', club: 'Lagos Badminton Club'},
  {id: 10, name: 'Halima Bello', club: 'Kano Blades'},
  {id: 11, name: 'Ifeanyi Obi', club: 'Lagos Badminton Club'},
  {id: 12, name: 'Blessing Otu', club: 'Abuja Racquets'},
  {id: 13, name: 'Musa Danjuma', club: 'Kano Blades'},
  {id: 14, name: 'Kelechi Umeh', club: 'Ibadan Racquets'},
  {id: 15, name: 'Zainab Yusuf', club: 'Compass Badminton Club'},
  {id: 16, name: 'Chidi Okafor', club: 'Lagos Badminton Club'},
];

const CATEGORIES: RankingCategory[] = [
  {id: 1, name: "Men's Singles", discipline: 'badminton', period: PERIOD},
  {id: 2, name: "Women's Doubles", discipline: 'badminton', period: PERIOD},
  {id: 3, name: 'Para-Badminton', discipline: 'para', period: PERIOD},
];

let nextEntryId = 14;

let ENTRIES: RankingEntryResource[] = [
  {id: 1, category_id: 1, player_id: 1, player_name: 'Adeleke Okonkwo', club_name: 'Lagos Badminton Club', initials: 'AO', rank: 1, points: 2840, points_change: 40},
  {id: 2, category_id: 1, player_id: 2, player_name: 'Taiwo Musa', club_name: 'Kano Blades', initials: 'TM', rank: 2, points: 2610, points_change: 15},
  {id: 3, category_id: 1, player_id: 3, player_name: 'Chinedu Ibe', club_name: 'Port Harcourt Stars', initials: 'CI', rank: 3, points: 2455, points_change: -20},
  {id: 4, category_id: 1, player_id: 4, player_name: 'Emeka Nwankwo', club_name: 'Abuja Racquets', initials: 'EN', rank: 4, points: 2210, points_change: 5},
  {id: 5, category_id: 1, player_id: 5, player_name: 'Samuel Adeyemi', club_name: 'Ibadan Racquets', initials: 'SA', rank: 5, points: 1980, points_change: 0},
  {id: 6, category_id: 2, player_id: 6, player_name: 'Fatima Nwosu', club_name: 'Abuja Racquets', initials: 'FN', rank: 1, points: 2790, points_change: 30},
  {id: 7, category_id: 2, player_id: 7, player_name: 'Aiseli Sheu', club_name: 'All Stars Badminton Club', initials: 'AS', rank: 2, points: 2650, points_change: 10},
  {id: 8, category_id: 2, player_id: 8, player_name: 'Meriem Ennes Bolaji', club_name: 'Compass Badminton Club', initials: 'MB', rank: 3, points: 2510, points_change: -5},
  {id: 9, category_id: 2, player_id: 9, player_name: 'Ngozi Eze', club_name: 'Lagos Badminton Club', initials: 'NE', rank: 4, points: 2340, points_change: 25},
  {id: 10, category_id: 2, player_id: 10, player_name: 'Halima Bello', club_name: 'Kano Blades', initials: 'HB', rank: 5, points: 2120, points_change: 0},
  {id: 11, category_id: 3, player_id: 11, player_name: 'Ifeanyi Obi', club_name: 'Lagos Badminton Club', initials: 'IO', rank: 1, points: 1840, points_change: 20},
  {id: 12, category_id: 3, player_id: 12, player_name: 'Blessing Otu', club_name: 'Abuja Racquets', initials: 'BO', rank: 2, points: 1705, points_change: 5},
  {id: 13, category_id: 3, player_id: 13, player_name: 'Musa Danjuma', club_name: 'Kano Blades', initials: 'MD', rank: 3, points: 1590, points_change: -10},
];

@Injectable({providedIn: 'root'})
export class RankingEndpoint {
  private readonly audit = inject(AuditLogEndpoint);

  categories(): Observable<{data: RankingCategory[]}> {
    return of({data: CATEGORIES}).pipe(delay(LATENCY_MS));
  }

  boards(): Observable<{data: RankingBoard[]}> {
    return of({data: CATEGORIES.map((category) => this.boardFor(category))}).pipe(delay(LATENCY_MS));
  }

  board(categoryId: number): Observable<{data: RankingBoard}> {
    const category = CATEGORIES.find((candidate) => candidate.id === categoryId);

    if (!category) {
      return throwError(() => ({error: {message: 'That ranking category does not exist.'}}));
    }

    return of({data: this.boardFor(category)}).pipe(delay(LATENCY_MS));
  }

  /**
   * Bulk re-rank. Validates the whole payload first and only then writes, so a
   * rejected row leaves the category exactly as it was.
   */
  save(categoryId: number, dto: UpdateRankingsDto): Observable<{data: RankingBoard}> {
    const category = CATEGORIES.find((candidate) => candidate.id === categoryId);

    if (!category) {
      return this.reject('That ranking category does not exist.');
    }

    const rows = dto.rows ?? [];
    const problem = this.validate(rows);

    if (problem) {
      return this.reject(problem);
    }

    const previousIds = new Map(
      ENTRIES.filter((row) => row.category_id === categoryId).map((row) => [row.player_id, row]),
    );

    ENTRIES = ENTRIES.filter((row) => row.category_id !== categoryId);

    for (const row of rows) {
      const player = PLAYERS.find((candidate) => candidate.id === row.player_id);
      const previous = previousIds.get(row.player_id);

      ENTRIES.push({
        id: previous?.id ?? nextEntryId++,
        category_id: categoryId,
        player_id: row.player_id,
        player_name: player?.name ?? 'Unknown player',
        club_name: player?.club ?? '—',
        initials: initialsOf(player?.name ?? 'Unknown player'),
        rank: row.rank,
        points: row.points,
        points_change: previous ? row.points - previous.points : 0,
      });
    }

    this.audit.record({
      action: 'ranking.published',
      subject_type: 'ranking',
      subject_id: categoryId,
      subject_label: `${category.name} leaderboard re-ranked`,
      metadata: {rows: rows.length},
    });

    return of({data: this.boardFor(category)}).pipe(delay(LATENCY_MS));
  }

  /** GET /players/{id}/ranking — a null rank means the player is unranked. */
  forPlayer(playerId: number): Observable<{data: PlayerRanking[]}> {
    return of({
      data: CATEGORIES.map((category) => {
        const row = ENTRIES.find(
          (candidate) => candidate.category_id === category.id && candidate.player_id === playerId,
        );

        return {
          category_id: category.id,
          category_name: category.name,
          rank: row?.rank ?? null,
          points: row?.points ?? null,
        };
      }),
    }).pipe(delay(LATENCY_MS));
  }

  private boardFor(category: RankingCategory): RankingBoard {
    const entries = ENTRIES.filter((row) => row.category_id === category.id).sort((a, b) => a.rank - b.rank);
    const ranked = new Set(entries.map((row) => row.player_id));

    return {
      category,
      entries,
      unranked: PLAYERS.filter((player) => !ranked.has(player.id)).map((player) => ({
        player_id: player.id,
        player_name: player.name,
        club_name: player.club,
        initials: initialsOf(player.name),
      })),
    };
  }

  private validate(rows: RankingRowDraft[]): string | null {
    if (rows.length === 0) {
      return 'A category needs at least one ranked player.';
    }

    if (rows.some((row) => !Number.isInteger(row.rank) || row.rank < 1 || row.rank > rows.length)) {
      return `Ranks must be whole numbers from 1 to ${rows.length}.`;
    }

    if (new Set(rows.map((row) => row.rank)).size !== rows.length) {
      return 'Two players cannot share a rank.';
    }

    if (new Set(rows.map((row) => row.player_id)).size !== rows.length) {
      return 'A player can only appear once in a category.';
    }

    if (rows.some((row) => !PLAYERS.some((player) => player.id === row.player_id))) {
      return 'The re-rank payload names a player that does not exist.';
    }

    if (rows.some((row) => !Number.isInteger(row.points) || row.points < 0 || row.points > 100_000)) {
      return 'Points must be whole numbers between 0 and 100,000.';
    }

    return null;
  }

  private reject(message: string): Observable<never> {
    return throwError(() => ({error: {message}})).pipe(delay(LATENCY_MS));
  }
}
