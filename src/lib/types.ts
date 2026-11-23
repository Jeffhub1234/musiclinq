// Håndskrevne typer for databasen. Holdes i sync med supabase/migrations.

export type ProfileLinks = {
  spotify?: string;
  soundcloud?: string;
  youtube?: string;
  instagram?: string;
  website?: string;
  /** Frivillig kontakt-mail, vises offentligt på profilen */
  email?: string;
  /** Frivilligt telefonnummer, vises offentligt på profilen */
  phone?: string;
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
  email_notifications: boolean;
  /** Bekræftet af brugeren selv via mail (migration 0036) – null = ikke bekræftet endnu */
  email_verified_at?: string | null;
  /** Mail dagen før en aftale (migration 0014) */
  reminder_emails?: boolean;
  created_at: string;
  updated_at: string;
};

export type PostalCode = {
  code: string;
  city: string;
  region: string;
};

type PortfolioKind = 'audio' | 'image' | 'link';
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

export type ListingType = 'offer' | 'request';
export type ListingStatus = 'active' | 'paused' | 'closed' | 'filled';

export type Listing = {
  id: string;
  profile_id: string;
  type: ListingType;
  department: import('@/constants/departments').DepartmentKey;
  subcategory: string;
  /** Alle kategorier – den første er hovedkategorien (migration 0032) */
  subcategories?: string[];
  title: string;
  description: string;
  genres: string[];
  /** Hele kroner. Tilbyder: pris. Søger: budget. null = aftales */
  price: number | null;
  price_unit: import('@/constants/departments').PriceUnit;
  /** Band: fast medlem, enkelt job eller begge dele (migration 0034) */
  commitment?: 'fast' | 'job' | 'begge' | null;
  /** Egen prisenhed, fx "EP" (migration 0033) */
  price_unit_label?: string | null;
  price_from: boolean;
  event_date: string | null;
  online: boolean;
  postal_code: string | null;
  city: string | null;
  region: string | null;
  status: ListingStatus;
  expires_at: string | null;
  hidden: boolean;
  /** Offentlige URL'er; det første er forsidebilledet */
  images: string[];
  /** Undervisning: lektionens længde i minutter */
  lesson_minutes: number | null;
  /** Fri tekst om prisen, fx "1.500 kr. for mix og master af en EP" */
  price_note: string | null;
  /** Livemusik: medbringer eget lydanlæg (tilbud) / musikerne skal medbringe (søger) */
  own_gear: boolean;
  /** Livemusik: hvad man har brug for på stedet / hvad der er på stedet */
  gear_needs: string | null;
  /** Livemusik: hvor langt man vil køre (km) */
  travel_km: number | null;
  /** Links til YouTube/Vimeo */
  videos: string[];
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

type MessageKind = 'text' | 'offer' | 'system' | 'agreement';

export type Message = {
  id: string;
  conversation_id: string;
  sender_id: string | null;
  kind: MessageKind;
  body: string;
  offer_price: number | null;
  agreement_id: string | null;
  created_at: string;
};

/** Række fra my_conversations */
export type ConversationRow = {
  id: string;
  listing_id: string | null;
  last_message_at: string | null;
  last_message_preview: string | null;
  last_sender_id: string | null;
  created_at: string;
  other_id: string;
  other_name: string;
  other_username: string | null;
  other_avatar_url: string | null;
  listing_title: string | null;
  listing_type: ListingType | null;
  listing_owner_id: string | null;
  unread: boolean;
};

export type AgreementStatus = 'proposed' | 'accepted' | 'declined' | 'cancelled' | 'completed';

export type Agreement = {
  id: string;
  conversation_id: string;
  listing_id: string | null;
  buyer_id: string;
  seller_id: string;
  proposed_by: string;
  title: string;
  description: string;
  price: number | null;
  date: string | null;
  start_time: string | null;
  end_time: string | null;
  /** Antal lektioner (samme tid hver uge fra date) */
  lesson_count: number;
  /** Aflyste lektioner i en serie (YYYY-MM-DD) */
  cancelled_dates: string[];
  /** Undervisning: 'per_lesson' = betales efter hver lektion; price er stadig det samlede beløb (migration 0022) */
  payment_plan: 'total' | 'per_lesson';
  /** 'weekly' = samme dag og tid hver uge; 'custom' = egen dato og tid til hver lektion (migration 0026) */
  schedule?: 'weekly' | 'custom';
  /** Et ændringsforslag peger på den aftale, det skal erstatte (migration 0028) */
  replaces?: string | null;
  /** Afdelingens egne felter: sted, spilletid, rettelser … (migration 0031) */
  extra?: import('./agreementExtras').AgreementExtra;
  /** Produktion: brugte rettelser */
  revisions_used?: number;
  /** Lægges på i appen fra agreement_deliveries og agreement_checklist */
  deliveries?: import('./agreementExtras').Delivery[];
  checklist?: import('./agreementExtras').ChecklistItem[];
  /** Lektionerne ved schedule = 'custom' – hentes fra agreement_lessons og lægges på i appen */
  lessons?: LessonSlot[];
  status: AgreementStatus;
  buyer_done_at: string | null;
  seller_done_at: string | null;
  completed_at: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  payment_mode: 'direct' | 'escrow';
  created_at: string;
  updated_at: string;
};

/** Én lektion i et forløb med egne datoer (agreement_lessons) */
export type LessonSlot = {
  agreement_id: string;
  lesson_no: number;
  date: string;
  start_time: string | null;
  end_time: string | null;
};

/** Række fra public_reviews */
export type PublicReview = {
  id: string;
  agreement_id: string;
  to_profile_id: string;
  from_profile_id: string;
  from_name: string;
  from_username: string | null;
  from_avatar_url: string | null;
  rating: number;
  body: string;
  agreement_title: string;
  created_at: string;
  /** Hvilket opslag aftalen kom fra (migration 0024) */
  listing_title?: string | null;
  department?: import('@/constants/departments').DepartmentKey | null;
  agreement_date?: string | null;
  lesson_count?: number | null;
  /** Kun sat, hvis opslaget stadig er aktivt */
  listing_id?: string | null;
};

/** Række fra my_schedule */
export type ScheduleRow = {
  id: string;
  conversation_id: string;
  title: string;
  price: number | null;
  date: string;
  start_time: string | null;
  end_time: string | null;
  status: AgreementStatus;
  lesson_no: number;
  lesson_count: number;
  my_role: 'buyer' | 'seller';
  other_name: string;
  department: import('@/constants/departments').DepartmentKey | null;
  /** Forslaget er en ændring af en eksisterende aftale (migration 0029) */
  is_change?: boolean;
};
