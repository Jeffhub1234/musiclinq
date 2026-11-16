-- Adgangsreglerne for profiler og opslag kalder is_admin(), også for besøgende uden login.
-- Funktionen svarer altid false for dem, så den er ufarlig at åbne.
grant execute on function public.is_admin() to anon;
