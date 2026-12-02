import {createFeature, createReducer, on} from '@ngrx/store';
import {NotificationActions} from './notification.actions';
import {ToastNotification} from './notification.model';

export interface NotificationState {
  toasts: ToastNotification[];
}

export const initialState: NotificationState = {
  toasts: [],
};

let nextId = 0;

export const notificationFeature = createFeature({
  name: 'notification',
  reducer: createReducer(
    initialState,
    on(NotificationActions.show, (state, {level, message}) => ({
      toasts: [...state.toasts, {id: `toast-${++nextId}`, level, message}],
    })),
    on(NotificationActions.dismiss, (state, {id}) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),
    on(NotificationActions.dismissAll, () => initialState),
  ),
});

export const {name: notificationFeatureKey, reducer: notificationReducer, selectToasts} = notificationFeature;
