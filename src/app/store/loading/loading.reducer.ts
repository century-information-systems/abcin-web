import {createFeature, createReducer, createSelector, on} from '@ngrx/store';
import {LoadingActions} from './loading.actions';

export interface LoadingState {
  activeKeys: string[];
}

export const initialState: LoadingState = {
  activeKeys: [],
};

export const loadingFeature = createFeature({
  name: 'loading',
  reducer: createReducer(
    initialState,
    on(LoadingActions.start, (state, {key}) => ({
      activeKeys: state.activeKeys.includes(key) ? state.activeKeys : [...state.activeKeys, key],
    })),
    on(LoadingActions.stop, (state, {key}) => ({
      activeKeys: state.activeKeys.filter((k) => k !== key),
    })),
    on(LoadingActions.resetAll, () => initialState),
  ),
  extraSelectors: ({selectActiveKeys}) => ({
    selectIsLoading: createSelector(selectActiveKeys, (activeKeys) => activeKeys.length > 0),
  }),
});

export const {name: loadingFeatureKey, reducer: loadingReducer, selectActiveKeys, selectIsLoading} = loadingFeature;
