import {Injectable} from '@angular/core';
import {Observable, Subject, delay, of} from 'rxjs';
import {
  NotificationAudience,
  NotificationFeed,
  NotificationResource,
  PushNotificationDto,
} from '../models/notification.model';

/**
 * M12 notification feed, fixture-backed.
 *
 * TODO(M12-backend): replace with GET /notifications, POST
 * /notifications/{id}/read and POST /notifications/read-all, and have the API
 * fire a notification class from each event point (payment confirmed, event
 * published, registration created, club approved, result recorded).
 *
 * Read state lives in localStorage because the fixture store itself reseeds on
 * a full page load — the plan's DoD asks that "mark all as read" survive a
 * refresh, which the real table gives us server-side for free.
 */
const LATENCY_MS = 140;
const READ_KEY = 'abcin.notifications.read';

const now = Date.now();
const minutesAgo = (minutes: number) => new Date(now - minutes * 60_000).toISOString();

/** Pushes start above the seeded ids so a read id can never collide. */
let nextNotificationId = 1000;

let NOTIFICATIONS: NotificationResource[] = [
  {
    id: 6,
    audiences: ['admin', 'finance'],
    title: 'Payment confirmed',
    body: 'Bank transfer of ₦45,000 from Lagos Badminton Club was confirmed.',
    href: '/admin/payments',
    created_at: minutesAgo(35),
    read_at: null,
  },
  {
    id: 5,
    audiences: ['club'],
    title: 'Dues reminder',
    body: 'Annual member dues are due on 31 January. Settle them from the Pay Dues page.',
    href: '/club/dues',
    created_at: minutesAgo(140),
    read_at: null,
  },
  {
    id: 4,
    audiences: ['content', 'admin'],
    title: 'Tournament published',
    body: 'Lagos Junior Open is live on the public calendar.',
    href: '/tournaments/lagos-junior-open',
    created_at: minutesAgo(60 * 5),
    read_at: null,
  },
  {
    id: 3,
    audiences: ['admin', 'content'],
    title: 'New event registration',
    body: 'Uche Nnamdi registered for Men\'s Singles at ABCIN Masters 2027.',
    href: '/content-manager/tournaments',
    created_at: minutesAgo(60 * 22),
    read_at: null,
  },
  {
    id: 2,
    audiences: ['club'],
    title: 'Club approved',
    body: 'Lagos Badminton Club was approved. Your dashboard is live.',
    href: '/club',
    created_at: minutesAgo(60 * 32),
    read_at: minutesAgo(60 * 30),
  },
  {
    id: 1,
    audiences: ['player'],
    title: 'Result recorded',
    body: 'Your Men\'s Singles result at the National Open was recorded.',
    href: '/player',
    created_at: minutesAgo(60 * 50),
    read_at: null,
  },
];

function readIds(): Set<number> {
  try {
    const raw = localStorage.getItem(READ_KEY);

    return new Set(raw ? (JSON.parse(raw) as number[]) : []);
  } catch {
    return new Set();
  }
}

function persistRead(ids: Set<number>): void {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify([...ids]));
  } catch {
    // Private-mode storage failures must not break the bell.
  }
}

@Injectable({providedIn: 'root'})
export class NotificationEndpoint {
  /** Fires whenever this tab writes, so an open bell updates without a poll. */
  readonly changes = new Subject<void>();

  /** GET /notifications — newest first, unread count for the badge. */
  feed(audience: NotificationAudience): Observable<NotificationFeed> {
    const read = readIds();
    const rows = NOTIFICATIONS.filter((row) => row.audiences.includes(audience)).map((row) => ({
      ...row,
      read_at: row.read_at ?? (read.has(row.id) ? new Date().toISOString() : null),
    }));

    return of({
      data: rows,
      meta: {unread: rows.filter((row) => row.read_at === null).length, total: rows.length},
    }).pipe(delay(LATENCY_MS));
  }

  /** POST /notifications/{id}/read */
  markRead(id: number): Observable<void> {
    const read = readIds();
    read.add(id);
    persistRead(read);

    NOTIFICATIONS = NOTIFICATIONS.map((row) =>
      row.id === id ? {...row, read_at: row.read_at ?? new Date().toISOString()} : row,
    );
    this.changes.next();

    return of(undefined).pipe(delay(LATENCY_MS));
  }

  /** POST /notifications/read-all */
  markAllRead(audience: NotificationAudience): Observable<void> {
    const read = readIds();

    NOTIFICATIONS = NOTIFICATIONS.map((row) => {
      if (!row.audiences.includes(audience)) {
        return row;
      }

      read.add(row.id);

      return {...row, read_at: row.read_at ?? new Date().toISOString()};
    });

    persistRead(read);
    this.changes.next();

    return of(undefined).pipe(delay(LATENCY_MS));
  }

  /**
   * Called by the event's own write path (payment confirm, tournament publish,
   * registration, club approval, bracket result) — never by a component.
   */
  push(dto: PushNotificationDto): NotificationResource {
    const saved: NotificationResource = {
      id: nextNotificationId++,
      audiences: [...dto.audiences],
      title: dto.title,
      body: dto.body,
      href: dto.href ?? null,
      created_at: new Date().toISOString(),
      read_at: null,
    };

    NOTIFICATIONS = [saved, ...NOTIFICATIONS];
    this.changes.next();

    return saved;
  }
}
