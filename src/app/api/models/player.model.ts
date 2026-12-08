// Mirrors the player resources on abcin-api exactly:
// App\Http\Resources\PlayerResource and PlayerService.

import {ClubMemberResource, MemberCategory, MembershipType} from './club.model';

export type PlayerStatus = 'pending' | 'active' | 'suspended';

export interface PlayerResource {
  id: number;
  player_code: string | null;
  name: string;
  email: string | null;
  phone: string | null;
  gender: 'male' | 'female' | null;
  date_of_birth: string | null;
  nin: string | null;
  category: MemberCategory | null;
  status: PlayerStatus;
  photo_url: string | null;
  verified_at: string | null;
  memberships?: ClubMemberResource[];
}

export interface ListPlayersParams {
  search?: string;
  status?: PlayerStatus | '';
  category?: MemberCategory | '';
  club_id?: number;
  page?: number;
  per_page?: number;
}

/** Field names match UpdatePlayerRequest — never status, player_code, verified_at/by. */
export interface UpdatePlayerDto {
  name?: string;
  phone?: string | null;
  gender?: 'male' | 'female' | null;
  date_of_birth?: string | null;
  category?: MemberCategory | null;
  photo?: File | null;
}

/** Field names match RequestMembershipRequest. */
export interface RequestMembershipDto {
  club_id: number;
  type?: MembershipType;
}
