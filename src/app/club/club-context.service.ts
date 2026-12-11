import {Injectable, signal} from '@angular/core';
import {ClubResource} from '../api/models/club.model';

/**
 * The club the signed-in account owns, shared between the club shell (which
 * prints its name in the sidebar) and whichever page loaded it. Route-scoped
 * on CLUB_ROUTES rather than app-wide: it exists for the duration of the club
 * portal only. The dashboard writes, the shell reads.
 */
@Injectable()
export class ClubContext {
  readonly club = signal<ClubResource | null>(null);

  set(club: ClubResource | null): void {
    this.club.set(club);
  }
}
