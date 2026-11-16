-- public_reviews kalder review_is_visible med den besøgendes rettigheder.
-- Funktionen svarer kun ja/nej på, om en anmeldelse må vises, så den er ufarlig at åbne.
grant execute on function public.review_is_visible(public.reviews) to anon, authenticated;
