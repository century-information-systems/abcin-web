// UI toast/banner shown for the current action (validation failed, saved,
// etc.) — not the persisted bell/dropdown notifications from M12, which
// live in `api/models/notification.model.ts` as `NotificationResource`.
export type NotificationLevel = 'success' | 'info' | 'warning' | 'error';

export interface ToastNotification {
  id: string;
  level: NotificationLevel;
  message: string;
}
