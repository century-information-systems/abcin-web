import {createActionGroup, emptyProps, props} from '@ngrx/store';
import {NotificationLevel} from './notification.model';

export const NotificationActions = createActionGroup({
  source: 'Notification',
  events: {
    Show: props<{level: NotificationLevel; message: string}>(),
    Dismiss: props<{id: string}>(),
    'Dismiss All': emptyProps(),
  },
});
