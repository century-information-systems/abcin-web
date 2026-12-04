import {Injectable} from '@angular/core';
import {Observable, of} from 'rxjs';
import {TournamentResource} from '../models/tournament.model';

const TOURNAMENTS: TournamentResource[] = [
  {slug: 'national-open', day: '18', month: 'Jul', location: 'Abuja · National Stadium', name: 'ABCIN National Open 2026'},
  {slug: 'lagos-junior-open', day: '02', month: 'Aug', location: 'Lagos · Teslim Balogun', name: 'Lagos Junior Open'},
];

@Injectable({providedIn: 'root'})
export class TournamentEndpoint {
  list(): Observable<{data: TournamentResource[]}> {
    return of({data: TOURNAMENTS});
  }

  details(slug: string): Observable<{data: TournamentResource | null}> {
    return of({data: TOURNAMENTS.find((tournament) => tournament.slug === slug) ?? null});
  }
}
