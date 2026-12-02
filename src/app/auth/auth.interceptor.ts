import {HttpInterceptorFn} from '@angular/common/http';
import {inject} from '@angular/core';
import {Store} from '@ngrx/store';
import {switchMap, take} from 'rxjs';
import {selectToken} from '../store/auth/auth.reducer';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const store = inject(Store);

  return store.select(selectToken).pipe(
    take(1),
    switchMap((token) => next(token ? req.clone({setHeaders: {Authorization: `Bearer ${token}`}}) : req)),
  );
};
