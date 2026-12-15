import type { HouseStyle, NeighbourhoodId } from './game';

export type VerificationStatus = 'unclaimed' | 'verified' | 'suspended';

export interface ProfileRow {
  id: string;
  username: string;
  username_normalized: string;
  instagram_url: string;
  verification_status: VerificationStatus;
  auth_user_id: string | null;
  created_at: string;
}

export interface HouseRow {
  id: string;
  resident_id: string;
  plot_index: number;
  plot_id: string;
  neighbourhood_id: NeighbourhoodId;
  position_x: number;
  position_z: number;
  house_style: HouseStyle;
  created_at: string;
}

export interface AvatarSettingsRow {
  id: string;
  resident_id: string;
  body_color: string;
  hat_style: string;
  scarf_color: string;
  accessories: string[];
  updated_at: string;
}
