# Lancering – det, der mangler

Status 23. november 2026: **Koden og databasen er klar.** Alle SQL-filer til og med `0036` er kørt,
`supabase/launch.sql` er kørt (testbrugerne er skjult), og "Confirm email" er slået fra.

Tilbage er de indstillinger, kun du kan klikke dig igennem. Gør dem i rækkefølge – hvert trin tager et par minutter.

- [tror jeg har gjort det ] 1. Mails gennem Resend (Supabase)
- [ ] 2. Adresser og adgangskoder (Supabase)
- [ ] 3. Din profil som admin
- [ ] 4. Slet testdata (alle brugere og opslag undtagen admin)
- [ ] 5. Supportadressen (Namecheap)
- [ ] 6. Databehandleraftaler (GDPR)
- [ ] 7. Udgiv web-udgaven (Netlify)
- [ ] 8. Luk landingssiden – musiclinq.me sender videre til appen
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
   - Redirect URLs: `https://app.musiclinq.me/**`, `musiclinq://**` og (til test) `http://localhost:8081/**`
   - **Husk `**` til sidst.** Uden dem passer adressen kun til forsiden – så lander linket fra "glemt adgangskode"
     på forsiden i stedet for på siden, hvor man vælger en ny adgangskode.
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
  videre til din egen mail:
Namecheap → **Domain List → musiclinq.me → Manage → Redirect Email** → videresend `support` til din egen mail.
Send en testmail til support@musiclinq.me bagefter.

## 6. Databehandleraftaler (GDPR)

Nej, de går ingen steder – men GDPR kræver, at aftalen er *på plads*, før rigtige brugere kommer på. Det er en
formalitet, der tager et par minutter:

- **Resend** og **Netlify**: deres databehandleraftale er en del af de vilkår, du accepterede ved oprettelsen. Du skal
  ikke gøre noget – men download/gem den gerne (resend.com/legal/dpa og netlify.com/legal).
- **Supabase**: aftalen skal *underskrives*. Dashboard → Organization → **Settings → Legal Documents** → DPA → udfyld og
  underskriv (det er gratis og sker online).

Gem en kopi af alle tre – det er godt at kunne vise i projektrapporten.

## 7. Udgiv web-udgaven (Netlify)

1. Skriv **"lav en ny dist"** til Claude. Så bygges den nyeste udgave i mappen `dist`.
2. Gå til **app.netlify.com/drop** (opret en gratis konto), og træk mappen `dist` ind.
3. På sitet: **Domain management → Add a domain** → `app.musiclinq.me`.
4. Namecheap → **Advanced DNS** → tilføj en **CNAME Record**: Host `app`, Value `<dit-site>.netlify.app`.
5. Vent 5–30 minutter. Netlify laver selv HTTPS.

## 8. Luk landingssiden – musiclinq.me sender videre til appen

Landingssiden (GitHub Pages fra jeffhub1234.github.io) lukkes. Alle, der skriver **musiclinq.me** eller
**www.musiclinq.me**, sendes direkte til **app.musiclinq.me**. Gør det, når trin 7 virker.

1. Netlify → dit site → **Domain management → Add domain alias** → `musiclinq.me` og `www.musiclinq.me`.
   Sørg for, at **app.musiclinq.me** står som *Primary domain* – så sender Netlify selv de andre videre dertil.
2. Namecheap → **Advanced DNS** for musiclinq.me:
   - **Slet** de fire **A Records** for `@`, der peger på GitHub (185.199.108.153, …109…, …110…, …111…).
   - **Slet** CNAME-recorden for `www`, der peger på `jeffhub1234.github.io`.
   - **Tilføj** en **A Record**: Host `@`, Value `75.2.60.5` (Netlify).
   - **Tilføj** en **CNAME Record**: Host `www`, Value `<dit-site>.netlify.app`.
3. GitHub → repoet jeffhub1234.github.io → **Settings → Pages** → slå Pages fra (eller fjern det tilpassede domæne).
4. Vent op til en time, og tjek, at musiclinq.me sender dig til appen.

**Ventelisten (GDPR):** Tilmeldingerne ligger i et *andet* Supabase-projekt end appen. Når appen er live:
send en mail til dem på ventelisten om, at Musiclinq er åbent (med link), og **slet derefter ventelisten** – eller hele
det gamle Supabase-projekt. I lovede kun at bruge mailen til at give besked om lanceringen.

## 9. Tjek efter lancering

Med to profiler (din egen + fx `din-mail+test@hotmail.com`):

- [ ] Gå til **musiclinq.me** – du skal lande på appen.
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
