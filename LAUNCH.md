# Lancering – det, der mangler

Status 23. november 2026: **Musiclinq er live på https://musiclinq.me.** Alle trin er gjort og testet – kun ventelisten mangler.
Kør også `supabase/migrations/0037_contact_not_links.sql`, hvis den ikke er kørt.

Tilbage er de indstillinger, kun du kan klikke dig igennem. Gør dem i rækkefølge – hvert trin tager et par minutter.

- [x] 1. Mails gennem Resend (Supabase)
- [x] 2. Adresser og adgangskoder (Supabase)
- [x] 3. Din profil som admin
- [x] 4. Slet testdata (alle brugere og opslag undtagen admin)
- [x] 5. Supportadressen (Namecheap)
- [x] 6. Databehandleraftaler (GDPR)
- [x] 7. Udgiv appen på musiclinq.me (Netlify) og luk landingssiden
- [ ] 8. Ventelisten (GDPR)
- [x] 9. Tjek efter lancering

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
   - Site URL: `https://musiclinq.me`
   - Redirect URLs: `https://musiclinq.me/**`, `musiclinq://**` og (til test) `http://localhost:8081/**`
   - **Husk `**` til sidst.** Uden dem passer adressen kun til forsiden – så lander linket fra "glemt adgangskode"
     på forsiden i stedet for på siden, hvor man vælger en ny adgangskode.
2. **SQL Editor** – så links i mails peger på musiclinq.me:
   ```sql
   select vault.update_secret((select id from vault.secrets where name = 'app_url'), 'https://musiclinq.me');
   select decrypted_secret from vault.decrypted_secrets where name = 'app_url';
   ```
3. **Authentication → Sign In / Providers → Email**:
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

## 4. Slet testdata (alle brugere og opslag undtagen admin)

Gør det **efter trin 3**, så scriptet ved, hvem der er admin. **Det kan ikke fortrydes.**

1. Åbn `supabase/reset-before-launch.sql`, og kopiér det hele ind i **SQL Editor** → **Run**.
   - Det sletter alle andre brugere, alle opslag, samtaler, aftaler, anmeldelser, rapporter og statistik.
   - Admin-profilen (navn, billede, beskrivelse, portefølje), nyheder og demo-tallene til dashboardet bliver.
   - Til sidst viser det en kontrol: 1 profil, 0 opslag.
2. Filerne skal slettes i **Storage** (Supabase tillader ikke, at de slettes med SQL):
   - **listing-media**: slet alle mapper.
   - **avatars** og **portfolio**: slet alle mapper **undtagen** den, der hedder admins id (scriptet viser id'et øverst).

Bagefter virker `npm run test:db` ikke længere fuldt, fordi testbrugerne er væk. Det er forventet.

## 5. Supportadressen (Namecheap)

Der er to forskellige adresser:

- **besked@musiclinq.me** er *afsenderen* på de mails, appen sender (beskeder, aftaler, ny adgangskode). Den sendes
  gennem Resend og skal ikke kunne modtage noget – svarer folk på den, går svaret ingen steder hen.
- **support@musiclinq.me** er adressen, folk *skriver til* (står i privatlivspolitikken og appen). Den skal sendes
  videre til din egen mail.

Namecheap → **Domain List → musiclinq.me → Manage → Redirect Email** → videresend `support` til din egen mail.
Send en testmail til support@musiclinq.me bagefter.

## 6. Databehandleraftaler (GDPR)

Hos alle tre er databehandleraftalen en del af de vilkår, du accepterede ved oprettelsen – **du skal ikke underskrive noget**.
Download dem bare, så du kan vise dem:

- **Supabase:** Dashboard → Organization → **Settings → Legal Documents** → **View DPA** (gem som PDF) og **Download TIA**.
- **Resend:** resend.com/legal/dpa
- **Netlify:** netlify.com/legal

Gem en kopi af alle tre – det er godt at kunne vise i projektrapporten.

## 7. Udgiv appen på musiclinq.me (Netlify) og luk landingssiden

Appen ligger direkte på **musiclinq.me** og erstatter landingssiden.

1. Gå til **app.netlify.com/drop** (opret en gratis konto), og træk mappen `dist` ind.
2. På sitet: **Domain management → Add a domain** → `musiclinq.me` (vælg, at du selv styrer DNS).
   Tilføj også `www.musiclinq.me`. Sæt **musiclinq.me** som *Primary domain*.
3. Namecheap → **Domain List → musiclinq.me → Manage → Advanced DNS**:
   - **Slet** de fire **A Records** for `@`, der peger på GitHub (185.199.108.153, …109…, …110…, …111…).
   - **Slet** CNAME-recorden for `www`, der peger på `jeffhub1234.github.io`.
   - **Tilføj** **A Record**: Host `@`, Value `75.2.60.5` (Netlify).
   - **Tilføj** **CNAME Record**: Host `www`, Value `<dit-site>.netlify.app`.
4. GitHub → repoet jeffhub1234.github.io → **Settings → Pages** → slå Pages fra.
5. Vent 5–60 minutter. Netlify laver selv HTTPS (tryk evt. **Verify DNS** / **Provision certificate**).

## 8. Ventelisten (GDPR)

Tilmeldingerne ligger i et *andet* Supabase-projekt end appen. Når appen er live: send en mail til dem på ventelisten
om, at Musiclinq er åbent (med link), og **slet derefter ventelisten** – eller hele det gamle Supabase-projekt.
I lovede kun at bruge mailen til at give besked om lanceringen.

## 9. Tjek efter lancering

Med to profiler (din egen + fx `din-mail+test@hotmail.com`):

- [ ] Gå til **musiclinq.me** og **www.musiclinq.me** – begge skal vise appen.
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
