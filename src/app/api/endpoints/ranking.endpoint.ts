import {Injectable} from '@angular/core';
import {Observable, of} from 'rxjs';
import {RankingResource} from '../models/ranking.model';

@Injectable({providedIn: 'root'})
export class RankingEndpoint {
  list(): Observable<{data: RankingResource[]}> {
    return of({
      data: [
        {rank: 1, initials: 'AO', name: 'Adeleke Okonkwo', club: 'Lagos Badminton Club', points: '2,840'},
        {rank: 2, initials: 'FN', name: 'Fatima Nwosu', club: 'Abuja Racquets', points: '2,610'},
        {rank: 3, initials: 'TM', name: 'Taiwo Musa', club: 'Kano Blades', points: '2,455'},
        {rank: 4, initials: 'CI', name: 'Chinedu Ibe', club: 'Port Harcourt Stars', points: '2,220'},
      ],
    });
  }
}
