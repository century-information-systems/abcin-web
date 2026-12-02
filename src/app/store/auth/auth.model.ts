import {UserResource} from '../../api/models/auth.model';

// The slice of AuthResource (api/models/auth.model.ts) that the rest of
// the app needs to read synchronously from the store.
export type CurrentUser = UserResource;
