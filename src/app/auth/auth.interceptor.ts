import {HttpInterceptorFn} from '@angular/common/http';
import {tokenStorage} from './token-storage';

// Reads straight from storage rather than the (memory-only) auth store, so
// the very first request after a page reload — the session-restore `me()`
// call itself — still carries the token.
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = tokenStorage.get();

  return next(token ? req.clone({setHeaders: {Authorization: `Bearer ${token}`}}) : req);
};
