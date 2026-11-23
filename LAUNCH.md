# Lancering – trin for trin

Gør trinene i rækkefølge. Hvert trin tager et par minutter.

## 1. Databasen

1. Kør `supabase/migrations/0015_launch_hardening.sql` i Supabase → **SQL Editor**.
2. Kør `npm run test:db` i musiclinq-mappen. Alle tests skal være grønne.
3. Kør `supabase/launch.sql` i **SQL Editor**. Den retter adressen i mails og skjuler testbrugerne.

## 2. Mails fra Supabase (vigtigt)

Supabase' indbyggede mailafsender må kun sende ganske få mails i timen. Ved lancering skal bekræftelsesmails
sendes gennem Resend i stedet:

1. Supabase → **Authentication → Emails → SMTP Settings** → slå **Enable custom SMTP** til.
2. Udfyld:
   - Sender email: `besked@musiclinq.me`
   - Sender name: `Musiclinq`
   - Host: `smtp.resend.com`
   - Port: `465`
   - Username: `resend`
   - Password: din Resend API-nøgle (den samme som i Vault – lav evt. en ny i Resend)
3. **Authentication → Emails → Templates**:
   - *Confirm signup*: emne `Bekræft din e-mail til Musiclinq`, indhold fra `supabase/email-templates/confirm-signup.html`
   - *Reset password*: emne `Vælg en ny adgangskode til Musiclinq`, indhold fra `supabase/email-templates/reset-password.html`
4. **Authentication → Sign In / Providers → Email**: slå **Confirm email** FRA. Så kommer man ind med det samme og bekræfter sin e-mail senere fra Min profil (migration 0036). Det spreder mailene ud, så Resend ikke rammer grænsen på launchdagen. Ubekræftede adresser får ingen mails.
5. **Authentication → URL Configuration**:
   - Site URL: `https://app.musiclinq.me`
   - Redirect URLs: tilføj `https://app.musiclinq.me/**` og `musiclinq://**`

## 3. Web-udgaven online

1. Byg den nyeste udgave: `npx expo export --platform web --output-dir dist`
2. Gå til **app.netlify.com/drop** (opret gratis konto) og træk mappen `dist` ind.
3. På siden: **Domain management → Add a domain** → `app.musiclinq.me`.
4. Namecheap → **Advanced DNS** → tilføj en **CNAME Record**: Host `app`, Value `<dit-site>.netlify.app`.
5. Vent 5–30 minutter. Netlify laver selv HTTPS.

Ved senere opdateringer: byg igen og træk `dist` ind under **Deploys** på samme site.

## 4. Supportadressen

Appen henviser til `support@musiclinq.me`. Namecheap → **Domain → Redirect Email** → videresend `support` til din egen mail.

## 5. Landingssiden

Knappen "Log ind" til app.musiclinq.me ligger klar på branchen `lancering` i jeffhub1234.github.io.
Merge den til `main`, når appen virker på adressen.

## 6. Tjek efter lancering

- Opret en rigtig profil med din egen mail, og bekræft mailen.
- Lav et opslag med et billede, og skriv til dig selv fra en anden profil.
- Tjek, at mailen om den nye besked kommer frem og har et link til at slå mails fra.

## Senere

- **Google-login:** kræver et OAuth-klient-id i Google Cloud og ekstra kode til appen.
- **Facebook-login:** kræver en Facebook-app, som Meta skal godkende. Det tager typisk dage.
- **App Store / Google Play:** kræver udviklerkonti (Apple 99 $ om året, Google 25 $ én gang) og en EAS-build.
