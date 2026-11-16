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
