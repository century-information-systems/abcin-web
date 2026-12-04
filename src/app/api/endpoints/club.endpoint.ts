import {Injectable} from '@angular/core';
import {Observable, of} from 'rxjs';
import {
  ClubMemberResource,
  ClubResource,
  RegisterClubDto,
  SaveClubMemberDto,
} from '../models/club.model';

// TODO(M3): every method below returns of(...) per the working agreement.
// Swap each one for an HttpClient call once abcin-api ships
// POST /clubs, GET /clubs, GET|PATCH /clubs/{id} and
// GET|POST|PATCH|DELETE /clubs/{id}/members.

let club: ClubResource = {
  id: '1',
  clubId: 'LBC-001',
  name: 'Lagos Badminton Club',
  address: '12 Awolowo Road, Ikoyi, Lagos',
  logoUrl: null,
  cacDocumentUrl: null,
  chairmanName: 'Adeleke Okonkwo',
  registrationDate: '2026-01-18',
  status: 'active',
};

let members: ClubMemberResource[] = [
  {id: 'm1', playerId: 'P-2026-014', name: 'Fatima Nwosu', initials: 'FN', category: 'active', status: 'approved'},
  {id: 'm2', playerId: 'P-2026-021', name: 'Taiwo Musa', initials: 'TM', category: 'active', status: 'approved'},
  {id: 'm3', playerId: 'P-2026-037', name: 'Chinedu Ibe', initials: 'CI', category: 'junior', status: 'pending'},
  {id: 'm4', playerId: 'P-2026-042', name: 'Ngozi Eze', initials: 'NE', category: 'veteran', status: 'approved'},
];

let memberSeq = 100;

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

@Injectable({providedIn: 'root'})
export class ClubEndpoint {
  list(): Observable<{data: ClubResource[]}> {
    return of({data: [club]});
  }

  details(id: string): Observable<{data: ClubResource | null}> {
    return of({data: id === club.id ? club : null});
  }

  register(dto: RegisterClubDto): Observable<{data: ClubResource}> {
    club = {
      ...club,
      name: dto.name,
      address: dto.address,
      chairmanName: dto.chairmanName,
      status: 'pending',
      clubId: 'LBC-002',
      registrationDate: new Date().toISOString().slice(0, 10),
    };
    return of({data: club});
  }

  update(id: string, dto: Partial<RegisterClubDto>): Observable<{data: ClubResource}> {
    club = {...club, ...dto, id};
    return of({data: club});
  }

  members(clubId: string): Observable<{data: ClubMemberResource[]}> {
    return of({data: clubId === club.id ? members : []});
  }

  addMember(clubId: string, dto: SaveClubMemberDto): Observable<{data: ClubMemberResource}> {
    const member: ClubMemberResource = {
      id: `m${++memberSeq}`,
      playerId: `P-2026-${memberSeq}`,
      name: dto.name,
      initials: initialsOf(dto.name),
      category: dto.category,
      status: 'pending',
    };
    members = [...members, member];
    return of({data: member});
  }

  updateMember(
    clubId: string,
    memberId: string,
    dto: SaveClubMemberDto,
  ): Observable<{data: ClubMemberResource | null}> {
    let updated: ClubMemberResource | null = null;
    members = members.map((member) => {
      if (member.id !== memberId) {
        return member;
      }
      updated = {...member, name: dto.name, initials: initialsOf(dto.name), category: dto.category};
      return updated;
    });
    return of({data: updated});
  }

  removeMember(clubId: string, memberId: string): Observable<{data: {removed: boolean}}> {
    members = members.filter((member) => member.id !== memberId);
    return of({data: {removed: true}});
  }
}
