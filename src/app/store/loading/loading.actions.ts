import {createActionGroup, emptyProps, props} from '@ngrx/store';

// A simple named-counter pattern: several in-flight requests can each
// `start` their own key (e.g. 'auth.login', 'clubs.list') and the global
// spinner stays visible until every started key has `stop`ped.
export const LoadingActions = createActionGroup({
  source: 'Loading',
  events: {
    Start: props<{key: string}>(),
    Stop: props<{key: string}>(),
    'Reset All': emptyProps(),
  },
});
