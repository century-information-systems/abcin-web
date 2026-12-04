export type ClubStatus = 'pending' | 'active' | 'suspended';
export type MemberCategory = 'active' | 'veteran' | 'junior';
export type MemberStatus = 'pending' | 'approved' | 'rejected';

/**
 * Mirrors the `clubs` table in the M3 spec: club_id is the generated public
 * identifier (e.g. LBC-001), not the database key.
 */
export interface ClubResource {
  id: string;
  clubId: string;
  name: string;
  address: string;
  logoUrl: string | null;
  cacDocumentUrl: string | null;
  chairmanName: string;
  registrationDate: string;
  status: ClubStatus;
}

export interface ClubMemberResource {
  id: string;
  playerId: string;
  name: string;
  initials: string;
  category: MemberCategory;
  status: MemberStatus;
}

export interface RegisterClubDto {
  name: string;
  address: string;
  chairmanName: string;
}

export interface SaveClubMemberDto {
  name: string;
  category: MemberCategory;
}
