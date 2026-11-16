-- Sikkerhed: Postgres giver som udgangspunkt PUBLIC lov til at kalde alle funktioner.
-- "revoke ... from anon" fjerner ikke den regel, så interne funktioner kunne kaldes af alle via API'et.
-- Her lukkes alt ned, og kun de funktioner, appen skal bruge, åbnes igen for indloggede.

-- Interne hjælpefunktioner: må kun bruges inde fra databasen
revoke execute on function public.agreement_message(public.agreements, uuid, text) from public, anon, authenticated;
revoke execute on function public.refresh_rating(uuid) from public, anon, authenticated;
revoke execute on function public.review_is_visible(public.reviews) from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.on_message_insert() from public, anon, authenticated;
revoke execute on function public.check_audio_limit() from public, anon, authenticated;
revoke execute on function public.set_listing_expiry() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- Funktioner appen kalder: kun for indloggede
revoke execute on function public.start_conversation(uuid, uuid) from public, anon;
revoke execute on function public.mark_conversation_read(uuid) from public, anon;
revoke execute on function public.propose_agreement(uuid, text, text, text, integer, date) from public, anon;
revoke execute on function public.respond_agreement(uuid, boolean) from public, anon;
revoke execute on function public.mark_agreement_done(uuid) from public, anon;
revoke execute on function public.cancel_agreement(uuid, text) from public, anon;
revoke execute on function public.submit_review(uuid, integer, text) from public, anon;

grant execute on function public.start_conversation(uuid, uuid) to authenticated;
grant execute on function public.mark_conversation_read(uuid) to authenticated;
grant execute on function public.propose_agreement(uuid, text, text, text, integer, date) to authenticated;
grant execute on function public.respond_agreement(uuid, boolean) to authenticated;
grant execute on function public.mark_agreement_done(uuid) to authenticated;
grant execute on function public.cancel_agreement(uuid, text) to authenticated;
grant execute on function public.submit_review(uuid, integer, text) to authenticated;

-- public_reviews-viewet bruger review_is_visible og kører som ejeren, så det virker stadig for alle.

-- Fremtidige funktioner i public-skemaet må ikke automatisk kunne kaldes af alle
alter default privileges in schema public revoke execute on functions from public, anon;
