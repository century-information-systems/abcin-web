// M12 Notifications — the bell's persisted feed, distinct from the toast slice
// in store/notification (which stays a transient "saved / failed" banner).
//
// TODO(M12-backend): Laravel's DatabaseNotification behind
//   GET  /notifications              (current user, unread count)
//   POST /notifications/{id}/read
//   POST /notifications/read-all

import {Role} from '../../auth/role';

/** Which portal a notification belongs to. A row may address several. */
export type NotificationAudience = 'admin' | 'content' | 'finance' | 'club' | 'player';

export interface NotificationResource {
  id: number;
  audiences: NotificationAudience[];
  title: string;
  body: string;
  /** Router link to open when the row is clicked, if anywhere. */
  href: string | null;
  /** Full ISO timestamp. */
  created_at: string;
  /** Null while unread. */
  read_at: string | null;
}

export interface NotificationFeed {
  data: NotificationResource[];
  meta: {unread: number; total: number};
}

export interface PushNotificationDto {
  audiences: NotificationAudience[];
  title: string;
  body: string;
  href?: string | null;
}

/** The portal a signed-in role reads from. */
export const AUDIENCE_FOR_ROLE: Record<Role, NotificationAudience> = {
  super_admin: 'admin',
  secretary: 'admin',
  technical: 'admin',
  content_manager: 'content',
  financial_secretary: 'finance',
  club: 'club',
  player: 'player',
  coordinator: 'admin',
};

/** "just now" · "6m ago" · "3h ago" · "2d ago" — the bell's relative stamps. */
export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));

  if (minutes < 1) {
    return 'just now';
  }

  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.round(minutes / 60);

  if (hours < 24) {
    return `${hours}h ago`;
  }

  return `${Math.round(hours / 24)}d ago`;
}
