# Lancering – det, der mangler

Status 23. november 2026: **Koden og databasen er klar.** Alle SQL-filer til og med `0036` er kørt,
`supabase/launch.sql` er kørt (testbrugerne er skjult), og "Confirm email" er slået fra.

Tilbage er de indstillinger, kun du kan klikke dig igennem. Gør dem i rækkefølge – hvert trin tager et par minutter.

- [ ] 1. Mails gennem Resend (Supabase)
- [ ] 2. Adresser og adgangskoder (Supabase)
- [ ] 3. Din profil som admin
- [ ] 4. Ryd op i testbrugere
- [ ] 5. Supportadressen (Namecheap)
- [ ] 6. Databehandleraftaler (GDPR)
- [ ] 7. Udgiv web-udgaven (Netlify)
- [ ] 8. Landingssiden
- [ ] 9. Tjek efter lancering

---

## 1. Mails gennem Resend (Supabase)

Supabase' egen mailafsender må kun sende ganske få mails i timen. Mails om ny adgangskode skal derfor
sendes gennem Resend.

1. Supabase → **Authentication → Emails → SMTP Settings** → slå **Enable custom SMTP** til.
2. Udfyld:
   - Sender email: `besked@musiclinq.me`
   - Sender name: `Musiclinq`
   - Host: `smtp.resend.com`
   - Port: `465`
   - Username: `resend`
   - Password: din Resend API-nøgle (den samme som i Vault – eller lav en ny i Resend). **Skriv den aldrig i en chat.**
3. **Authentication → Emails → Templates → Reset password**:
   - Emne: `Vælg en ny adgangskode til Musiclinq`
   - Indhold: kopiér fra `supabase/email-templates/reset-password.html`

> "Confirm signup"-skabelonen bruges ikke længere – folk bekræfter deres e-mail senere fra Min profil
> (vores egen mail, migration 0036).

## 2. Adresser og adgangskoder (Supabase)

1. **Authentication → URL Configuration**:
   - Site URL: `https://app.musiclinq.me`
   - Redirect URLs: tilføj `https://app.musiclinq.me/**`, `musiclinq://**` og (til test) `http://localhost:8081/**`
2. **Authentication → Sign In / Providers → Email**:
   - **Confirm email**: skal være **fra** (det er det allerede ✓)
   - **Minimum password length**: `8`

## 3. Din profil som admin

Så får du mails om fejlrapporter, ønsker og anmeldt indhold, og du kan bruge `/admin` (også til nyheder).

Kør i **SQL Editor** (ret brugernavnet, hvis det ikke er dit):

```sql
update public.profiles set is_admin = true where username = 'jonathanholm';
select name, username, is_admin, email_verified_at from public.profiles where is_admin;
```

Har `email_verified_at` ingen dato, så log ind i appen og tryk **"Send bekræftelsesmail"** på Min profil –
ellers får du ingen mails.

## 4. Ryd op i testbrugere

Supabase → **Authentication → Users** → slet `delivered+bekraeft2@resend.dev`.

(Testbrugerne `test1@`/`test2@musiclinq.me` er skjult og kan blive liggende til test.)

## 5. Supportadressen (Namecheap)

Appen og privatlivspolitikken henviser til `support@musiclinq.me`.
Namecheap → **Domain List → musiclinq.me → Manage → Redirect Email** → videresend `support` til din egen mail.
Send en testmail til support@musiclinq.me bagefter.

## 6. Databehandleraftaler (GDPR)

Loven kræver en databehandleraftale (DPA) med de tjenester, der behandler brugernes data for jer:

- **Supabase:** Dashboard → Organization → **Settings → Legal Documents** → DPA
- **Resend:** resend.com/legal/dpa
- **Netlify:** netlify.com/legal (DPA)

Gem en kopi/et skærmbillede af hver – det er godt at kunne vise i projektrapporten.

## 7. Udgiv web-udgaven (Netlify)

1. Skriv **"lav en ny dist"** til Claude. Så bygges den nyeste udgave i mappen `dist`.
2. Gå til **app.netlify.com/drop** (opret en gratis konto), og træk mappen `dist` ind.
3. På sitet: **Domain management → Add a domain** → `app.musiclinq.me`.
4. Namecheap → **Advanced DNS** → tilføj en **CNAME Record**: Host `app`, Value `<dit-site>.netlify.app`.
5. Vent 5–30 minutter. Netlify laver selv HTTPS.

## 8. Landingssiden

Knappen "Log ind" til app.musiclinq.me ligger klar på branchen `lancering` i jeffhub1234.github.io.
Merge den til `main`, når appen virker på adressen.

## 9. Tjek efter lancering

Med to profiler (din egen + fx `din-mail+test@hotmail.com`):

- [ ] Opret en profil – du skal komme direkte ind, uden at bekræfte først.
- [ ] Tryk "Send bekræftelsesmail" på Min profil, og bekræft via linket i mailen.
- [ ] Lav et opslag med et billede og et SoundCloud-link.
- [ ] Skriv til opslaget fra den anden profil, og lav en aftale.
- [ ] Foreslå en ændring, og acceptér den.
- [ ] Glemt adgangskode: få en mail, og vælg en ny.
- [ ] Send et ønske under "Ønsker & idéer" – du skal få en mail.
- [ ] Skriv en nyhed under `/admin` → Nyheder, og se den på forsiden.

---

## Efter lancering

**Ændringer:** Bed Claude om dem og test på dev-serveren (`npx expo start`). Når en samling ændringer er klar:

1. Kør eventuelle nye SQL-filer i `supabase/migrations/` (Claude siger til) – **før** du udgiver.
2. Skriv "lav en ny dist", og træk `dist` ind under **Deploys** på Netlify.
3. Går noget galt: Netlify → Deploys → vælg den forrige udgave → **Publish deploy**.

Udgiv gerne samlet 1–2 gange om ugen – hver udgivelse koster 15 af de 300 gratis Netlify-credits om måneden.

**Hold øje med:**

- **Supabase pauser** gratis projekter efter 7 dage uden aktivitet – log ind en gang om ugen i stille perioder.
- **Forbrug:** Supabase → Settings → **Usage** (trafik og filer er det første, der slår til, ved ca. 100–300 aktive brugere).
- **Resend:** højst 100 mails om dagen og 3.000 om måneden på gratisplanen.
- **`/admin`**: anmeldt indhold, fejl og ønsker (du får også mails om dem).

## Senere

- **Google-login:** kræver et OAuth-klient-id i Google Cloud og ekstra kode til appen.
- **Facebook-login:** kræver en Facebook-app, som Meta skal godkende. Det tager typisk dage.
- **App Store / Google Play:** kræver udviklerkonti (Apple 99 $ om året, Google 25 $ én gang) og en EAS-build.
