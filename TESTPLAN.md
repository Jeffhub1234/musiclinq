# Testplan – Musiclinq

Gå testene igennem i rækkefølge. Hver test har trin og det, der **skal** ske. Sæt et kryds, når det virker,
og skriv ned, hvad der skete, hvis det ikke gør.

**Før du starter**

- Du skal bruge **to brugere** for at teste beskeder, aftaler og anmeldelser. Brug et almindeligt browservindue
  til den ene og et **inkognitovindue** (Ctrl+Shift+N) til den anden. Kald dem **A** og **B** herunder.
- Brug rigtige e-mailadresser, du kan læse, hvis du vil teste e-mails. Fx din egen og en ekstra.
- Test både på computeren (http://localhost:8081) og på telefonen i Expo Go.

---

## 1. Uden login

- [ ] **1.1** Åbn forsiden uden at være logget ind.
  → De fire afdelinger står side om side i én bjælke. Topmenuen viser "Log ind".
- [ ] **1.2** Tryk på **Livemusik**.
  → Du ser kun opslag fra Livemusik. Ingen opslag fra andre afdelinger.
- [ ] **1.3** Åbn et opslag.
  → Du kan læse det hele: "Det får du", beskrivelse, billeder og profilkortet med tryghed.
- [ ] **1.4** Tryk **Skriv til …** eller **Send tilbud**.
  → Du bliver sendt til login.
- [ ] **1.5** Tryk **Min kalender** i menuen.
  → Der står, at du skal logge ind. Ingen fejl.

## 2. Opret profil og onboarding (bruger A)

- [ ] **2.1** Opret en profil med en e-mail og en adgangskode på **under 8 tegn**.
  → Du får en dansk fejlbesked.
- [ ] **2.2** Opret profilen med en gyldig adgangskode.
  → Du lander på "Fortæl lidt om dig" og kan ikke springe den over.
- [ ] **2.3** Skriv et postnummer, der ikke findes, fx **0000**.
  → Der står, at postnummeret ikke findes.
- [ ] **2.4** Skriv **8000**.
  → Der står "Aarhus C".
- [ ] **2.5** Udfyld resten og tryk **Gem og kom i gang**.
  → Du kommer ind i appen. Din profil har et brugernavn.

## 3. Profil og tryghed (bruger A)

- [ ] **3.1** Gå til **Min profil → Se min offentlige profil**.
  → Tryghedsboksen siger "Ny profil". Kun "E-mail bekræftet" har flueben.
- [ ] **3.2** Tryk **Tilføj et profilbillede** i tryghedsboksen og upload et billede.
  → Billedet vises på profilen.
- [ ] **3.3** Skriv en beskrivelse på mindst 20 tegn og tilføj et link til fx Spotify.
  → Tilbage på profilen har "Profilbillede og beskrivelse" og "Links" fået flueben.
- [ ] **3.4** Gå til **Min portefølje** og upload et billede og et lydklip.
  → Begge vises. Lydklippet kan afspilles.
- [ ] **3.5** Prøv at uploade et **6. lydklip**.
  → Det bliver afvist med en besked om, at grænsen er 5.
- [ ] **3.6** Se din profil igen.
  → Bjælken er fyldt mere op, og der står "God profil".
- [ ] **3.7** Gå til **Mine optagede dage** og markér to dage.
  → På din offentlige profil vises sektionen "Optagede dage" med de to dage.

## 4. Opret opslag (bruger A)

- [ ] **4.1** Gå til **Undervisning** og tryk **+ Opret opslag i undervisning**.
  → Siden er grøn og hedder "Nyt opslag i Undervisning". Der står "Jeg underviser" og "Jeg søger en underviser".
- [ ] **4.2** Skift mellem de to valg øverst.
  → Spørgsmålet over kategorierne skifter fra "Hvad underviser du i?" til "Hvad vil du lære?".
- [ ] **4.3** Tryk **Slå opslaget op** uden at vælge kategori.
  → Der står "Vælg en kategori".
- [ ] **4.4** Udfyld et tilbud med kategori, titel, pris pr. lektion og **2 billeder**, og slå det op.
  → Du lander på opslaget. "Det får du" står øverst, og billederne er små og står under beskrivelsen.
- [ ] **4.5** Prøv at tilføje et **6. billede** på et opslag.
  → Det kan ikke lade sig gøre.
- [ ] **4.6** Gå til **Mine opslag → + Opret nyt opslag**.
  → Du skal først vælge afdeling på en side med fire farvede felter.
- [ ] **4.7** Lav et **søger-opslag** i **Livemusik** med en dato **i går**.
  → Der står, at datoen er passeret.
- [ ] **4.8** Ret datoen til næste måned og slå det op.
  → Opslaget vises under Livemusik med "Søger".
- [ ] **4.9** Redigér tilbuddet og tryk **Sæt på pause**.
  → Opslaget forsvinder fra afdelingen. På selve opslaget står der "På pause – kun du kan se det".

## 5. Søg og find (bruger B)

- [ ] **5.1** Gå til **Undervisning**, og søg på et ord fra A's titel.
  → A's opslag kommer frem, når det er aktivt.
- [ ] **5.2** Sortér efter **Billigste** og derefter **Dyreste**.
  → Rækkefølgen vender.
- [ ] **5.3** Filtrér på en landsdel, hvor der ikke er opslag.
  → Der står "Ingen tilbud her endnu" og ikke en fejl.
- [ ] **5.4** Tryk **♡** på et opslag og gå til **Min profil → Gemte opslag**.
  → Opslaget står der. Tryk ♡ igen, så forsvinder det.

## 6. Beskeder (A og B samtidig)

- [ ] **6.1** B åbner A's tilbud og trykker **Skriv til …**.
  → En samtale åbner, og opslagets titel står øverst.
- [ ] **6.2** B sender en besked. Kig i A's vindue uden at genindlæse.
  → Beskeden dukker op hos A af sig selv. "Beskeder" i menuen viser et tal.
- [ ] **6.3** A åbner samtalen.
  → Tallet i menuen forsvinder.
- [ ] **6.4** Tjek A's e-mail efter et par minutter.
  → A har fået en mail fra Musiclinq om den nye besked. Der kommer højst én mail i timen pr. samtale.
- [ ] **6.5** A slår e-mails fra under **Indstillinger og konto**. B skriver i en ny samtale.
  → A får ingen mail.

## 7. Tilbud på søger-opslag (A og B)

- [ ] **7.1** B åbner A's søger-opslag i Livemusik og trykker **Send tilbud** med en pris og en besked.
  → Der åbner en samtale med tilbuddet.
- [ ] **7.2** A åbner sit søger-opslag.
  → B's tilbud står i en liste på opslaget.

## 8. Aftale og kalender (A og B)

- [ ] **8.1** I samtalen trykker B **+ Lav aftale**. Sæt **Til kl.** før **Fra kl.**.
  → Der står, at sluttidspunktet skal være efter starttidspunktet.
- [ ] **8.2** Send en aftale med dato i denne uge fra kl. 14:00 til 16:00.
  → Aftalekortet står i samtalen med "Afventer svar".
- [ ] **8.3** Begge åbner **Min kalender**.
  → Aftalen står stiplet i ugeskemaet kl. 14–16.
- [ ] **8.4** A trykker **Acceptér aftalen**.
  → Kortet skifter til "Aftalt" hos begge. I kalenderen er aftalen ikke længere stiplet.
- [ ] **8.5** Tryk **Næste uge →** og **Denne uge** i kalenderen.
  → Ugerne skifter, og du kommer tilbage til den rigtige uge.
- [ ] **8.6** Åbn kalenderen på telefonen.
  → Aftalerne vises som en liste pr. dag.

## 9. Udført og anmeldelser (A og B)

- [ ] **9.1** A trykker **Markér som udført**.
  → Hos B står der, at A har markeret den som udført. Der kan ikke anmeldes endnu.
- [ ] **9.2** B trykker **Markér som udført**.
  → Aftalen er "Gennemført", og begge kan anmelde.
- [ ] **9.3** B anmelder A med 5 stjerner og en tekst.
  → Der står "Tak for din anmeldelse". Anmeldelsen er **ikke** synlig på A's profil endnu.
- [ ] **9.4** A anmelder B.
  → Nu er begge anmeldelser synlige på profilerne.
- [ ] **9.5** Se A's profil.
  → Tryghedsboksen viser "1 gennemført aftale" og "★ 5,0 fra 1 anmeldelse" med flueben.
- [ ] **9.6** Se A's opslag.
  → Under navnet står "✓ … · 1 gennemført aftale".

## 10. Annullering

- [ ] **10.1** Lav en ny aftale og acceptér den. Tryk **Annullér aftalen** og skriv en begrundelse.
  → Aftalen står som annulleret med begrundelsen. Den forsvinder fra kalenderen.

## 11. Rapportér og admin

- [ ] **11.1** B trykker **Rapportér opslaget** på A's opslag og vælger "Spam".
  → Der står, at rapporten er sendt.
- [ ] **11.2** Log ind som admin og gå til **Min profil → Admin**.
  → Rapporten står under "Åbne".
- [ ] **11.3** Tryk **Skjul indholdet** og derefter **Luk sag**.
  → Opslaget er væk for andre. Sagen står under "Lukkede".

## 12. Konto

- [ ] **12.1** Skift adgangskode under **Indstillinger og konto**, log ud og ind igen med den nye.
  → Det virker.
- [ ] **12.2** Tryk **Glemt adgangskode** på login-siden.
  → Du får en mail med et link til at vælge en ny.
- [ ] **12.3** Genindlæs en side, der kræver login, fx **Redigér profil**, med F5.
  → Siden vises igen. Der står ikke "Unmatched Route".
- [ ] **12.4** Slet en testbruger under **Slet profil**.
  → Brugeren er logget ud. Profilen og opslagene er væk. Samtaler viser "Slettet bruger" og kan ikke besvares.

## 13. Telefon og smal skærm

- [ ] **13.1** Åbn appen i Expo Go.
  → Menuen ligger i bunden med Forside, Beskeder, Min kalender og Min profil.
- [ ] **13.2** Gør browservinduet smalt på computeren.
  → Topmenuen lægger sig under logoet. Intet bliver skåret af.
- [ ] **13.3** Opret et opslag på telefonen med et billede fra kamerarullen.
  → Billedet bliver uploadet og vist på opslaget.

---

**Fandt du en fejl?** Skriv testens nummer, hvad du gjorde, og hvad der skete. Et skærmbillede hjælper meget.
