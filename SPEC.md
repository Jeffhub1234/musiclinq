# Musiclinq – spec

Platform, hvor man finder den musiker man mangler – eller bliver fundet.
Dette dokument er det, vi har aftalt. Ret i det, når vi ændrer mening.

## 1. Principper

- **Man vælger ikke side.** En profil er bare en person. Det er *opslagene*, der er enten
  "Tilbyder" eller "Søger". Samme person kan have begge slags på én gang.
- **Opslag er det centrale.** Man browser opslag, ikke profiler. Profilen ligger bag opslaget
  og viser alle personens opslag, portefølje og anmeldelser.
- **Troværdighed:** anmeldelser kan kun skrives efter et afsluttet job, og porteføljen er synlig.
- **Betaling er et tilvalg** (senere). Som udgangspunkt aftaler man selv betaling. Platformen
  kan på sigt holde pengene, indtil begge parter har godkendt. Bygges ikke nu, men datamodellen
  er klar til det.
- **Stil:** samme som landingssiden – papir (#efe9dd), blæk (#161513), blå (#2f4fd1),
  gul (#ffcf3f), Archivo (condensed, 900) + DM Mono, hårde kanter, 2 px streger, blå offset-skygge.

## 2. Teknik

| Del | Valg |
|---|---|
| App + web | Én kodebase: Expo SDK 58, Expo Router, TypeScript. Kører i Expo Go (iOS/Android) og i browseren. |
| Backend | Supabase (nyt projekt, EU): Auth, Postgres, Storage, Realtime, Edge Functions. |
| Login | E-mail + adgangskode. Derefter Facebook og Google (gratis via Supabase OAuth). Apple-login tilføjes, når appen skal i App Store. |
| E-mails | Supabase sender login-mails. Notifikations-mails via Resend (gratis op til 3.000/md) fra en Edge Function. |
| Web-hosting | app.musiclinq.me på Vercel eller Netlify. Landingssiden bliver på musiclinq.me og får en "Log ind"-knap. |
| Betaling (senere) | Stripe Connect med forsinket udbetaling. |
| Kode | Privat GitHub-repo `musiclinq`. Pushes løbende. |

## 3. Afdelinger, underkategorier og pris-enheder

Fire afdelinger som i demoen. Hvert opslag har én afdeling og én underkategori.

| Afdeling | Underkategorier (de vigtigste – fuld liste i koden) | Pris-enheder man kan vælge |
|---|---|---|
| Undervisning | Sang, Klaver, Guitar, Produktion, Trommer, Bas, … | pr. lektion, pr. time |
| Livemusik | Band, Duo & solo, DJ, Lydtekniker, Pianist, Strygekvartet, … | pr. show, pr. time |
| Produktion | Mix & master, Beats & produktion, Sangskrivning, Indspilning, … | pr. sang, pr. beat, pr. time, fast pris |
| Band | Guitar, Bas, Trommer, Keys, Vokal, … | ingen pris (standard), pr. øver/koncert hvis det er betalt |

**Én pris pr. opslag – ingen pakker.** Antal timer/lektioner aftaler parterne selv. Mængderabat kan komme senere.
På alle opslag kan man i stedet vælge **"Pris aftales"**, og man kan sætte **"fra"** foran prisen.
Søger-opslag har et valgfrit **budget** i stedet for pris (samme kolonne, `price`).

**Opslagskort i listen (kompakt):** afdeling/kategori · type, titel, pris + enhed, sted/online (+ dato), ejer + bedømmelse, ♡.
**Sortering:** nyeste (standard), billigste, dyreste, bedst bedømt.

**Genrer** (fast liste, flere kan vælges) på både profil og opslag: Pop, Rock, Jazz, Hiphop, R&B,
Elektronisk, Klassisk, Folk, Metal, Country, Soul/Funk, Latin, Gospel, Børnemusik, Andet.

## 4. Skærme (brugerflow)

**Uden login** kan man browse og læse alt. Login kræves for at skrive, oprette opslag, gemme og sende aftaler.

1. **Forside** – fire afdelingsbjælker i fuld bredde. Der findes ingen samlet opslagsside: opslag ses kun under deres afdeling.
2. **Afdeling** – underkategori-chips, søgefelt, filtre (landsdel, online, pris, genre),
   to faner: **Tilbyder** / **Søger**. Resultater er opslagskort.
3. **Opslag** – titel, afdeling/underkategori, pris + enhed, sted/online, beskrivelse, genrer,
   evt. dato (livemusik/søger), ejerens navn + bedømmelse. Knapper: *Send forespørgsel*
   (tilbyder) / *Send tilbud* (søger), *Skriv til …*, *Gem*, *Anmeld*.
4. **Profil** – avatar, navn, rolle (fx "Guitarist, Odense"), bio, genrer, links, samlet
   bedømmelse, faner: *Opslag* · *Portefølje* · *Anmeldelser*. Livemusik: *Kalender* med
   optagede datoer (alle dage er ledige, medmindre de er markeret optaget).
5. **Opret/redigér opslag** – hver afdeling har sin egen opret-side (`/profil/opslag/ny/[dept]`) i afdelingens farve.
   Fra "Mine opslag" vælger man først afdeling (`/profil/opslag/ny`). På siden: type med afdelingens egne ord
   (fx "Jeg underviser" / "Jeg søger en underviser") → kun afdelingens underkategorier → felter med afdelingens
   eksempler. Afdelingen kan ikke skiftes i formularen – heller ikke ved redigering.
6. **Samtaler** – liste med ulæst-tæller. Samtale: beskeder i realtid, evt. knyttet til et
   opslag (vises øverst). Herfra: *Send aftale*.
7. **Aftale/job** – kort i samtalen: hvad, pris, dato. Den anden part *Accepterer* eller
   *Afviser*. Efter accept: begge kan trykke *Udført*. Når begge har, kan begge *Anmelde*.
8. **Kalender** (fane) – personligt ugeskema med mine aftaler (dato + evt. tidspunkt) og optagede dage. Telefon: dag for dag.
9. **Mine sider** – egne opslag (aktiv/pause/lukket), gemte, jobs, indstillinger, log ud.
9. **Onboarding** – efter oprettelse: navn, postnummer, avatar (valgfrit), "hvad laver du?".
10. **Admin** (kun admins) – indberetninger, skjul/slet opslag/profil/anmeldelse.

## 5. Datamodel (Postgres i Supabase)

Alle tabeller har `id uuid`, `created_at`, `updated_at`. Row Level Security slås til på alt.

- **profiles** – `id` (= auth.users.id), `username` (unikt, `[a-z0-9_]{3,30}`, giver adressen
  `/p/<username>`), `name`, `avatar_url`, `headline` (fx "Guitarist"),
  `bio`, `postal_code`, `city` (udledt), `region` (udledt), `genres text[]`, `links jsonb`
  (spotify, soundcloud, youtube, instagram, website), `rating_avg`, `rating_count`,
  `is_admin`, `hidden`.
- **listings** – `profile_id`, `type` ('offer' | 'request'), `department`, `subcategory`,
  `title`, `description`, `genres text[]`, `price` (hele kroner, null = aftales; budget for
  request), `price_unit` (lesson | show | hour | song | beat | fixed | rehearsal | none),
  `price_from bool`, `event_date` (nullable),
  `online bool`, `postal_code`, `city`, `region`, `status` ('active' | 'paused' |
  'closed' | 'filled'), `expires_at` (request: dagen efter `event_date`, ellers +60 dage),
  `hidden`.
- Opslag har `images text[]` (max 5, bucket `listing-media`). Det første er forsidebillede og vises stort på kortet.
- **portfolio_items** – `profile_id`, `kind` ('audio' | 'image' | 'link'), `title`, `url`
  (Storage eller eksternt), `provider` (spotify | soundcloud | youtube | other), `sort`.
  Max 5 uploadede lydklip à 10 MB.
- **availability_blocks** – `profile_id`, `date` – kun optagede datoer. Alle profiler kan bruge
  kalenderen; fanen vises kun på profiler, der har markeret mindst én kommende dag.
- **conversations** – `listing_id` (nullable = direkte samtale fra profil), `participant_a` < `participant_b`,
  `last_message_at`, `last_message_preview`, `last_sender_id`, `a_read_at`, `b_read_at`.
  Én samtale pr. par pr. opslag (+ én direkte). Oprettes kun via RPC `start_conversation(other, listing)`.
- **messages** – `conversation_id`, `sender_id`, `kind` ('text' | 'offer' | 'system'), `body`,
  `offer_price` (kun på tilbud). Realtime er slået til.
- **Tilbud** på søger-opslag er en besked med `kind = 'offer'` og en pris, der starter en samtale med ejeren.
  Ejeren ser alle tilbud samlet på opslaget (view `listing_offers`).
- **my_conversations** (view) – mine samtaler med den anden part, opslagets titel og `unread`.
- Man kan også skrive direkte fra en profil – fx med en forespørgsel på noget, personen ikke har slået op.
- **agreements** (jobs) – `conversation_id`, `listing_id` (nullable), `buyer_id`,
  `seller_id`, `title`, `description`, `price`, `date`, `status`
  ('proposed' | 'accepted' | 'declined' | 'cancelled' | 'completed'),
  `start_time`, `end_time` (valgfri, til ugeskemaet), `buyer_done_at`, `seller_done_at`, `payment_mode` ('direct' | 'escrow' – kun 'direct'
  nu), `stripe_payment_intent` (tom indtil videre).
- **reviews** – `agreement_id`, `from_profile_id`, `to_profile_id`, `rating` 1–5, `body`, `hidden`.
  Én pr. retning pr. aftale, kun efter 'completed' og senest 60 dage efter. Oprettes via RPC `submit_review`.
  **Synlig, når begge har anmeldt, eller 14 dage efter aftalen blev gennemført** (view `public_reviews`).
  Profilens gennemsnit regnes kun på synlige anmeldelser (opdateres ved ny anmeldelse + dagligt pg_cron-job).
- **favorites** – `profile_id`, `listing_id`.
- **listings_feed** (view) – opslag + ejerens navn, brugernavn, billede og bedømmelse.
- **reports** – `reporter_id`, `target_type` ('listing' | 'profile' | 'review' | 'message'),
  `target_id`, `reason`, `status` ('open' | 'resolved').
- **notifications** – `profile_id`, `kind`, `payload jsonb`, `read_at`, `emailed_at`.

**Storage-buckets:** `avatars` (offentlig), `portfolio` (offentlig), `listing-media` (offentlig).

**Postnumre:** fast tabel `postal_codes` (postnr → by → landsdel) importeret fra GeoNames (CC BY 4.0).
Landsdel udledes af nummerserien (1000–2999 København og omegn, 3000–3699 Nordsjælland, 3700–3799 Bornholm,
4000–4999 Sjælland og øerne, 5000–5999 Fyn, 6000–6999 Sydjylland, 7000–7999 Midt- og Vestjylland,
8000–8999 Østjylland, 9000–9999 Nordjylland).

## 6. Job-flow (status på en aftale)

```
proposed ──accept──▶ accepted ──begge trykker Udført──▶ completed ──▶ anmeldelser åbnes
    │                    │
  decline            cancelled (hver part kan annullere med begrundelse, indtil aftalen er gennemført)
```

- Forespørgsel på et tilbyder-opslag → aftale med opslagets pris udfyldt (kan rettes inden accept).
- Tilbud på et søger-opslag, der accepteres → aftale med tilbuddets pris.
- Fri aftale fra chatten → aftale med det, man skriver. Begge parter kan foreslå ("Jeg udfører" / "Jeg køber").
- Aftaler ændres kun via RPC: `propose_agreement`, `respond_agreement`, `mark_agreement_done`, `cancel_agreement`.
  Hver handling lægger en besked i samtalen.
- Senere: ved `payment_mode = 'escrow'` reserveres beløbet ved accept og udbetales ved completed.

## 7. Notifikationer

- I appen: ulæst-tæller på Beskeder-fanen (realtid).
- E-mail via Resend, sendt direkte fra databasen med pg_net (ingen Edge Function). Nøglen ligger i Supabase Vault
  som `resend_api_key`; uden nøgle springes mails over og logges i `email_log`.
  Sendes ved: ny besked (max én pr. samtale pr. time), nyt tilbud, enhver ændring af en aftale.
  Afsender: `Musiclinq <besked@musiclinq.me>`. Kan slås fra under Mig → Indstillinger (`profiles.email_notifications`).
- Push på telefonen: senere (kræver rigtig build, ikke Expo Go).

## 8. Moderation og konto

- "Rapportér"-link på opslag, profiler og anmeldelser → `reports` (spam, svindel, stødende, falsk, andet).
- Admin-side `/admin` for `is_admin`: åbne/lukkede indberetninger, skjul/vis indhold, luk sag (RPC
  `admin_set_hidden`, `admin_resolve_report`). Admins ser skjulte profiler og opslag. Admin sættes kun via SQL.
- Indstillinger: e-mails til/fra, skift adgangskode, log ud, slet profil.
- **Slet profil** sletter alt med det samme (filer via Storage-API, derefter RPC `delete_my_account`).
  Samtaler bevares hos den anden part med "Slettet bruger", og man kan ikke længere svare.
- "Glemt adgangskode" lander på `/reset`, hvor man vælger en ny.

## 9. Senere (ikke nu)

- Betaling gennem platformen (Stripe Connect, escrow-lignende).
- Push-notifikationer, Apple-login, App Store / Google Play (EAS Build).
- Verificeret-badge. Kort/radius-søgning. Flere lande/sprog.

## 10. Det, Jonathan skal oprette

1. **Supabase-projekt** (nyt): supabase.com → New project → navn `musiclinq`, region
   *West EU (Ireland)* eller *Central EU (Frankfurt)*. Gem database-adgangskoden.
   Send mig derefter **Project URL** og **anon/publishable key** (Settings → API).
2. **GitHub CLI login**: åbn en terminal og kør `gh auth login` (vælg GitHub.com, HTTPS,
   login via browser). Så kan jeg oprette det private repo.
3. Senere: Meta-app (Facebook-login), Google Cloud-projekt (Google-login), Resend-konto
   (e-mails), Vercel/Netlify-konto (web), DNS for app.musiclinq.me.

## 11. Byggeplan

1. Grundstruktur: tema, fonte, navigation, Supabase-klient, login/opret/glemt adgangskode, onboarding.
2. Database-skema + RLS + postnumre. Profil (vis/redigér), portefølje, kalender.
3. Opslag: opret/redigér, afdelingssider, søgning og filtre, opslagsside, favoritter.
4. Samtaler + beskeder i realtid. Tilbud på søger-opslag.
5. Aftaler/jobs + anmeldelser.
6. Notifikationer (app + e-mail), indberetninger + admin.
7. Facebook/Google-login. Web-deploy på app.musiclinq.me. Landingsside får "Log ind".

## 12. Tryghed (fokus)

Musiclinq skal være et tryggere sted end fx Facebook-grupper. Det, der gør en profil troværdig, vises tydeligt
på profilen (stor boks øverst + mærke i toppen) og på opslag (i profilkortet + linje under navnet):
gennemførte aftaler, anmeldelser (kun fra gennemførte aftaler), bekræftet e-mail, portefølje, links og
profilbillede + beskrivelse. 0–2 = "Ny profil", 3–4 = "God profil", 5–6 = "Stærk profil". Ejeren ser "Ret det"
ved det, der mangler. Data fra RPC `profile_trust(p)` (migration 0013), der kun afslører tal og ja/nej.

## 13. Ændringer efter første testrunde (19. nov 2026)

- Uden login viser menuen kun Forside, Log ind og Opret profil.
- Afdelinger viser Alle/Tilbyder/Søger – på computeren i to kolonner. Landsdel filtrerer hårdt. Søgning tåler stavefejl (`search_listing_ids`).
- Opslag: fast pris eller efter aftale, lektionslængde (undervisning kun pr. lektion), prisbeskrivelse, videolinks (YouTube/Vimeo),
  udstyr og kørsel i livemusik. Online kun i undervisning og produktion. Dato kun på søger-opslag i livemusik.
- Aftaler: rollen følger af opslaget, opslagets pris foreslås, flere lektioner (`lesson_count`, samme tid hver uge).
- Anmeldelser: kun køberen anmelder den, der har udført arbejdet. Vises med det samme.
- Mails: link til at slå mails fra, kvittering ved annullering, påmindelse dagen før (pg_cron `send-reminders`, kl. 15 UTC).
