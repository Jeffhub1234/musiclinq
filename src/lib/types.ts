// Håndskrevne typer for databasen. Holdes i sync med supabase/migrations.

export type ProfileLinks = {
  spotify?: string;
  soundcloud?: string;
  youtube?: string;
  instagram?: string;
  website?: string;
};

export type Profile = {
  id: string;
  username: string | null;
  name: string;
  avatar_url: string | null;
  headline: string | null;
  bio: string | null;
  postal_code: string | null;
  city: string | null;
  region: string | null;
  genres: string[];
  links: ProfileLinks;
  rating_avg: number | null;
  rating_count: number;
  is_admin: boolean;
  hidden: boolean;
  onboarded: boolean;
  created_at: string;
  updated_at: string;
};

export type PostalCode = {
  code: string;
  city: string;
  region: string;
};

export type PortfolioKind = 'audio' | 'image' | 'link';
export type LinkProvider = 'spotify' | 'soundcloud' | 'youtube' | 'other';

export type PortfolioItem = {
  id: string;
  profile_id: string;
  kind: PortfolioKind;
  title: string;
  url: string;
  provider: LinkProvider | null;
  storage_path: string | null;
  sort: number;
  created_at: string;
};

export type AvailabilityBlock = {
  profile_id: string;
  date: string; // YYYY-MM-DD
};

export type ListingType = 'offer' | 'request';
export type ListingStatus = 'active' | 'paused' | 'closed' | 'filled';

export type Listing = {
  id: string;
  profile_id: string;
  type: ListingType;
  department: import('@/constants/departments').DepartmentKey;
  subcategory: string;
  title: string;
  description: string;
  genres: string[];
  /** Hele kroner. Tilbyder: pris. Søger: budget. null = aftales */
  price: number | null;
  price_unit: import('@/constants/departments').PriceUnit;
  price_from: boolean;
  event_date: string | null;
  online: boolean;
  postal_code: string | null;
  city: string | null;
  region: string | null;
  status: ListingStatus;
  expires_at: string | null;
  hidden: boolean;
  created_at: string;
  updated_at: string;
};

/** Række fra listings_feed: opslag + ejerens navn og bedømmelse */
export type FeedListing = Listing & {
  owner_name: string;
  owner_username: string | null;
  owner_avatar_url: string | null;
  owner_rating_avg: number | null;
  owner_rating_count: number;
};
