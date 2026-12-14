import {Injectable, signal} from '@angular/core';

/**
 * Controls the full-screen ABCIN logo loader shown between a successful
 * login and the user's dashboard.
 */
@Injectable({providedIn: 'root'})
export class LoginLoaderService {
  private readonly visibleState = signal(false);

  readonly visible = this.visibleState.asReadonly();

  show(): void {
    this.visibleState.set(true);
  }

  hide(): void {
    this.visibleState.set(false);
  }
}
