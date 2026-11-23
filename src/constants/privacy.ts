// Privatlivspolitik for selve platformen (musiclinq.me og appen).
// Teksten bruges både på siden /privatliv og i privatlivspolitik.txt (scripts/write-privacy.mjs).
// Ret versionen, når indholdet ændres væsentligt – brugere accepterer en bestemt version, når de opretter profil.

export const PRIVACY_VERSION = '2026-11-22';
export const PRIVACY_UPDATED = '22. november 2026';

type PrivacyBlock = { p: string } | { list: string[] };
export type PrivacySection = { title: string; blocks: PrivacyBlock[] };

export const privacyIntro =
  'Her kan du læse, hvilke oplysninger Musiclinq gemmer om dig, når du bruger platformen, hvorfor vi gør det, og hvilke rettigheder du har. ' +
  'Politikken gælder for musiclinq.me og Musiclinq-appen.';

export const privacySections: PrivacySection[] = [
  {
    title: '1. Hvem er ansvarlig for dine oplysninger?',
    blocks: [
      {
        p: 'Musiclinq er et studieprojekt i faget Innovation og ny teknologi på HA(it.) ved Copenhagen Business School (CBS). Musiclinq er ikke en registreret virksomhed.',
      },
      { p: 'Dataansvarlige er de tre studerende bag projektet: Jonathan Holm, Christian Striboldt og Axel Neergaard Ovesen.' },
      { p: 'Kontakt: support@musiclinq.me' },
    ],
  },
  {
    title: '2. Hvilke oplysninger gemmer vi?',
    blocks: [
      { p: 'Oplysninger, du selv giver os:' },
      {
        list: [
          'Din e-mailadresse og en adgangskode. Adgangskoden gemmes krypteret, så ingen – heller ikke vi – kan læse den.',
          'Det, du skriver på din profil: navn, brugernavn, profilbillede, hvad du laver, beskrivelse, postnummer og by, genrer og links til fx Spotify eller YouTube – og, hvis du selv vælger det, en kontakt-mail og et telefonnummer.',
          'Din portefølje: lydklip, billeder og links, du lægger op.',
          'Dine opslag med tekst, billeder, videolinks, pris og sted.',
          'Beskeder, tilbud og aftaler, du sender og modtager, herunder pris, datoer og tidspunkter og det, I skriver i aftalen – fx sted og adresse, en kontaktperson på dagen, hvad der leveres og links til filer.',
          'Anmeldelser, du skriver.',
          'Rapporter om indhold og fejlrapporter, du sender til os – og din e-mail, hvis du skriver den i en fejlrapport uden at være logget ind.',
          'Dine indstillinger, fx om du vil have mails og påmindelser.',
        ],
      },
      { p: 'Oplysninger, der opstår, når du bruger platformen:' },
      {
        list: [
          'Hvornår din profil er oprettet, og hvornår du har accepteret denne privatlivspolitik.',
          'Hvornår du sidst har læst en samtale (så vi kan vise ulæste beskeder).',
          'En log over mails, vi har sendt (modtager, emne og tidspunkt), så vi kan rette fejl.',
          'Tekniske oplysninger, der er nødvendige for at logge dig ind og holde dig logget ind.',
        ],
      },
      { p: 'Vi gemmer ikke CPR-nummer, betalingsoplysninger eller andre følsomme oplysninger, og vi beder dig om ikke at skrive dem i beskeder eller opslag.' },
    ],
  },
  {
    title: '3. Hvad bruger vi oplysningerne til – og med hvilken ret?',
    blocks: [
      {
        list: [
          'At oprette og drive din profil, vise dine opslag og din portefølje, levere beskeder og holde styr på aftaler. Det er nødvendigt for at levere den tjeneste, du har bedt om (GDPR art. 6, stk. 1, litra b).',
          'At sende mails om tilbud og aftaler, én samlet mail om dagen, hvis du har ulæste beskeder, påmindelser dagen før en aftale (med tidspunkt, sted og kontakt, hvis det står i aftalen), en opfordring til at anmelde efter en aftale og besked, før et opslag udløber. Det er en del af tjenesten (litra b). Du kan slå mails og påmindelser fra under Indstillinger og konto. Vi sender kun mails, når du selv har bekræftet din e-mail – så ingen kan bruge din adresse uden dit samtykke.',
          'At vise anmeldelser og tryghedsoplysninger (fx hvor mange personer du har arbejdet for, og hvor mange lektioner du har givet, pr. afdeling), så andre kan vurdere, om de vil handle med dig. Det er en del af tjenesten (litra b) og vores legitime interesse i en tryg platform (litra f).',
          'At vise den, du skriver med, hvilke dage du har andre aftaler, når I laver en aftale – så I undgår dobbeltbooking. Det er en del af tjenesten (litra b).',
          'At beskytte platformen mod spam, svindel og misbrug, fx med grænser for, hvor mange beskeder der kan sendes, og ved at behandle rapporter. Det er vores legitime interesse (litra f).',
          'At føre anonym statistik over brugen, så vi kan forbedre Musiclinq og bruge tallene i vores projektrapport og dashboards. Se punkt 4. Det er vores legitime interesse (litra f).',
          'At besvare dine henvendelser og fejlrapporter (litra f).',
        ],
      },
      { p: 'Vi bruger ikke dine oplysninger til reklame, vi sælger dem ikke, og vi træffer ingen automatiske afgørelser om dig.' },
    ],
  },
  {
    title: '4. Anonym statistik',
    blocks: [
      {
        p: 'Vi tæller, hvor mange gange opslag bliver vist, hvad der søges efter, hvor ofte der trykkes på “Skriv til”, og hvor mange profiler og opslag der oprettes. Statistikken gemmes uden navn, e-mail eller bruger-id og kan ikke føres tilbage til dig. Til analyse af platformen bruger vi desuden tal om opslag, aftaler og anmeldelser, hvor brugerne er erstattet af en anonym kode. Statistikken bruges kun som samlede tal.',
      },
    ],
  },
  {
    title: '5. Hvad kan andre se?',
    blocks: [
      {
        list: [
          'Din profil (navn, brugernavn, billede, hvad du laver, beskrivelse, by og landsdel, genrer, links, kontakt-mail og telefon, hvis du har skrevet dem, portefølje og tryghedsoplysninger) er offentlig – også for folk uden en profil.',
          'Dine aktive opslag er offentlige.',
          'Anmeldelser vises på profilen hos den, der har udført arbejdet, sammen med anmelderens navn og billede og hvad aftalen gik ud på (titel, opslag og måned).',
          'Beskeder, tilbud og aftaler kan kun ses af dig og den, du skriver med.',
          'Når nogen, du har en samtale med, laver en aftale med dig, kan de se, hvilke dage du har andre aftaler. De kan ikke se tidspunkt, hvad aftalen handler om, eller hvem den er med.',
          'Din e-mail vises aldrig for andre brugere.',
        ],
      },
    ],
  },
  {
    title: '6. Hvem hjælper os med at drive platformen?',
    blocks: [
      { p: 'Vi bruger disse tjenester, der behandler oplysninger på vores vegne (databehandlere):' },
      {
        list: [
          'Supabase – database, login og opbevaring af filer. Databasen står i EU (Irland).',
          'Resend – udsendelse af mails. Resend er en amerikansk virksomhed.',
          'Netlify – hosting af hjemmesiden. Netlify er en amerikansk virksomhed.',
          'Namecheap – videresendelse af mails, du sender til support@musiclinq.me. Namecheap er en amerikansk virksomhed.',
        ],
      },
      {
        p: 'Når oplysninger behandles i USA, sker det på grundlag af EU-Kommissionens beslutning om EU-US Data Privacy Framework eller EU-Kommissionens standardkontraktbestemmelser.',
      },
      { p: 'Vi deler ikke dine oplysninger med andre, medmindre vi er forpligtet til det ved lov.' },
    ],
  },
  {
    title: '7. Cookies og lokal lagring',
    blocks: [
      {
        p: 'Vi bruger ikke cookies til reklame eller sporing. For at holde dig logget ind gemmer din browser eller telefon en login-nøgle lokalt. Det er nødvendigt for, at platformen virker, og kræver derfor ikke samtykke. Profiler og opslag kan vise afspillere fra SoundCloud, Spotify, YouTube og Vimeo, som brugerne selv har linket til. Afspillerne hentes fra de tjenester, og de kan sætte deres egne cookies efter deres egne regler. Vi bruger YouTubes udgave uden sporingscookies.',
      },
    ],
  },
  {
    title: '8. Hvor længe gemmer vi oplysningerne?',
    blocks: [
      {
        list: [
          'Så længe du har en profil. Du kan slette din profil når som helst under Indstillinger og konto. Så slettes din profil, dine opslag, din portefølje, dine billeder og dine indstillinger med det samme.',
          'Beskeder, du har sendt, bliver stående hos modtageren, men vises som fra “Slettet bruger”. Aftaler og anmeldelser, du har været part i, bliver stående uden kobling til dig, så den anden parts historik ikke forsvinder.',
          'Søger-opslag udløber efter 60 dage og tilbyder-opslag efter 6 måneder, medmindre du forlænger dem. Udløbne opslag kan kun ses af dig.',
          'Musiclinq er et studieprojekt. Lukker vi platformen, giver vi besked på mail mindst 30 dage før og sletter derefter alle oplysninger.',
        ],
      },
    ],
  },
  {
    title: '9. Dine rettigheder',
    blocks: [
      { p: 'Du har ret til at:' },
      {
        list: [
          'få indsigt i de oplysninger, vi har om dig,',
          'få rettet forkerte oplysninger – det meste kan du selv rette på din profil,',
          'få slettet dine oplysninger – du kan selv slette din profil,',
          'få dine oplysninger udleveret i et almindeligt format (dataportabilitet),',
          'gøre indsigelse mod behandling, der sker på grundlag af vores legitime interesse, fx statistik,',
          'få begrænset behandlingen af dine oplysninger.',
        ],
      },
      { p: 'Skriv til support@musiclinq.me, hvis du vil bruge dine rettigheder. Vi svarer inden for en måned.' },
      { p: 'Du kan klage til Datatilsynet, Carl Jacobsens Vej 35, 2500 Valby, www.datatilsynet.dk.' },
    ],
  },
  {
    title: '10. Alder',
    blocks: [{ p: 'Du skal være mindst 13 år for at oprette en profil på Musiclinq.' }],
  },
  {
    title: '11. Ændringer',
    blocks: [
      {
        p: 'Hvis vi ændrer politikken væsentligt, giver vi besked på mail eller i appen, før ændringerne træder i kraft. Datoen øverst viser, hvornår politikken sidst er ændret.',
      },
    ],
  },
];
