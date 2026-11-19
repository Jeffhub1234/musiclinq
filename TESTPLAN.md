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
  → De fire afdelinger står side om side i én bjælke. Topmenuen viser "Log ind".: 
  
  Der står login på forsiden, men når man trykker ind på en kategori står der min profil. på forsiden står der også min kalender og beskder det skal ikke vlære der når man ikke er logget ind.

  Der skal også være tydeligere opret profil lige nu er det meget bar log ind.

- [ ] **1.2** Tryk på **Livemusik**.
  → Du ser kun opslag fra Livemusik. Ingen opslag fra andre afdelinger.

  tjek, men det er lidt akavet at man altid bare kommer ind på tilbyder, jeg syntes man skal kunne se begge dele fordi det kan være man bliver inspireret af et oplsag som man ikke lige ledte efter, kan de være side om side?

- [ ] **1.3** Åbn et opslag.
  → Du kan læse det hele: "Det får du", beskrivelse, billeder og profilkortet med tryghed.

  yes den er god

- [ ] **1.4** Tryk **Skriv til …** eller **Send tilbud**.
  → Du bliver sendt til login.

  yes 

- [ ] **1.5** Tryk **Min kalender** i menuen.
  → Der står, at du skal logge ind. Ingen fejl.

ja men det er en akavet knap at have når man ikke er logget ind
## 2. Opret profil og onboarding (bruger A)

- [ ] **2.1** Opret en profil med en e-mail og en adgangskode på **under 8 tegn**.
  → Du får en dansk fejlbesked.

  vil du tilføje at man skal skrive adgangskoden 2 gange og de skal være ens når man opretter profil + mulidheg for at gøre adgangskoden synlig.

  man har lige skrevet sit navn i opret profil og så skal man gøre det igen i fortæl lidt om dig?

  Det er en underlig funktion at brugernavn bliver lavet automatisk.

  hvad laver du skal også være valgfrit

- [ ] **2.2** Opret profilen med en gyldig adgangskode.
  → Du lander på "Fortæl lidt om dig" og kan ikke springe den over.
- [ ] **2.3** Skriv et postnummer, der ikke findes, fx **0000**.
  → Der står, at postnummeret ikke findes.

  der stod bare ingenting

- [ ] **2.4** Skriv **8000**.
  → Der står "Aarhus C".
- [ ] **2.5** Udfyld resten og tryk **Gem og kom i gang**.
  → Du kommer ind i appen. Din profil har et brugernavn.

## 3. Profil og tryghed (bruger A)

- [ ] **3.1** Gå til **Min profil → Se min offentlige profil**.
  → Tryghedsboksen siger "Ny profil". Kun "E-mail bekræftet" har flueben.

  det virker

- [ ] **3.2** Tryk **Tilføj et profilbillede** i tryghedsboksen og upload et billede.


der hvor man vælger genre skal "andet" knappen lave et tekstfelt hvor man selv kan skrive en genre, der ikke er på listen

  → Billedet vises på profilen.
- [ ] **3.3** Skriv en beskrivelse på mindst 20 tegn og tilføj et link til fx Spotify.

  → Tilbage på profilen har "Profilbillede og beskrivelse" og "Links" fået flueben.

det virker

- [ ] **3.4** Gå til **Min portefølje** og upload et billede og et lydklip.
der skal være et link til portefølje, andmeldelser og opslag når man ser sin offentlige profil lige nu står der en lile guide til hvordan man kommer derhen,

  → Begge vises. Lydklippet kan afspilles.
- [ ] **3.5** Prøv at uploade et **6. lydklip**.
  → Det bliver afvist med en besked om, at grænsen er 5.
- [ ] **3.6** Se din profil igen.
  → Bjælken er fyldt mere op, og der står "God profil".


  Det er nice når man ser sin egen profil, men den fylder for meget når man kigger på en anden persons profil - kan du gøre den lille når man ser på en anden persons profil den dominerer for meget 

- [ ] **3.7** Gå til **Mine optagede dage** og markér to dage.
  → På din offentlige profil vises sektionen "Optagede dage" med de to dage.
   det er godt

## 4. Opret opslag (bruger A)

- [ +] **4.1** Gå til **Undervisning** og tryk **+ Opret opslag i undervisning**.
  → Siden er grøn og hedder "Nyt opslag i Undervisning". Der står "Jeg underviser" og "Jeg søger en underviser".
- [+ ] **4.2** Skift mellem de to valg øverst.
  → Spørgsmålet over kategorierne skifter fra "Hvad underviser du i?" til "Hvad vil du lære?".
- [ ] **4.3** Tryk **Slå opslaget op** uden at vælge kategori.
  → Der står "Vælg en kategori".
- [ ] **4.4** Udfyld et tilbud med kategori, titel, pris pr. lektion og **2 billeder**, og slå det op.
  → Du lander på opslaget. "Det får du" står øverst, og billederne er små og står under beskrivelsen.
- [ ] **4.5** Prøv at tilføje et **6. billede** på et opslag.
  → Det kan ikke lade sig gøre.


  pris delen er underlig - pr lektion eller pr time giver ikke mening det skal bare være pr lektion og så må man selv skrive hvor lang en lektion er så man vælger bare hvor lang lektionen er.

  det føles som om at pris aftales og vis som fra pris er noget man skal tage stilling til.

- [ ] **4.6** Gå til **Mine opslag → + Opret nyt opslag**.
  → Du skal først vælge afdeling på en side med fire farvede felter.

  det er lidt svært at finde min opslag.
   k


- [ ] **4.7** Lav et **søger-opslag** i **Livemusik** med en dato **i går**.
  → Der står, at datoen er passeret.

  kan foregå online giver ikke mening i livemusik... der skal også være sådan noget med om man medbringer eget gear og hvad man har brug for og hvor lang man vil køre osv.

- [ ] **4.8** Ret datoen til næste måned og slå det op.
  → Opslaget vises under Livemusik med "Søger".
- [ ] **4.9** Redigér tilbuddet og tryk **Sæt på pause**.
  → Opslaget forsvinder fra afdelingen. På selve opslaget står der "På pause – kun du kan se det".

  det er mærkeligt at man kan vælge en specifik dato hvis man tilbyder livemusik. 

  der skal ligges op til at man tilføjer lydklip og videoer hvis man tilbyder noget. er det muligt at man kan ligge videoer op?

  der står altdi hvor og hvornår i bunden også selvom man ikke har muluighed for at vælge en dato.

  igen pris skal være mere passende til det man tilbyder så fx i produktion kan det være meget forskellig hvad men tilbyder og der skal man bare selv beskrive det og så skal der være forlsag til hvad man kunne skrive - efter aftale skal være mere tydeligt at det er et alternativ til at skrive en pris så opslagene kan være mere alsidige.

  kan foregå online er også åndssvag at have i band opslag. der er også åndssvagt at have én bestemt dato i band opslagene 

## 5. Søg og find (bruger B)

- [ ] **5.1** Gå til **Undervisning**, og søg på et ord fra A's titel.


  → A's opslag kommer frem, når det er aktivt.

  det virker, men man skal skrive præcist det, som står i titlen er det muligt at gøre søgefunktionen mere forgiving
   
   filtre knappen er lidt gemt væk ude i siden.

   der er noget med filtrene, hvis man har kan også foregå online og københavn og omegn dukker der et opslag op fra århus. jeg forstår godt logikken, men hvis jeg aktivt vælger at det skal være i købehhavn skal århus opslaget ikke komme frem

- [ ] **5.2** Sortér efter **Billigste** og derefter 

**Dyreste**.
  → Rækkefølgen vender.
- [ ] **5.3** Filtrér på en landsdel, hvor der ikke er opslag.
  → Der står "Ingen tilbud her endnu" og ikke en fejl.
- [ ] **5.4** Tryk **♡** på et opslag og gå til **Min profil → Gemte opslag**.
  → Opslaget står der. Tryk ♡ igen, så forsvinder det.
kan der komme nogle ikoner på kanpperne inde på min profil, det er lidt svært at finde rundt i når de alle sammen ligner hinanden.

## 6. Beskeder (A og B samtidig)
når man går ind på opslag og også kan se sit eget opslag står der ikke noget om at det er ens eget. vil du gøre det tydeligt.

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

  opkay det spiller udover at der nogle gange kommer en fejl når jeg går ind på beskeder.

  i mailen man får skal der være et link til der hvor man slår det fra.

  man skal kunne søge på personer under beskeder

  det skal være mere tydeligt hvilket opslag man taler ud fra.

  selve chatten er virkelig grim.

  når man  trykker lav aftale skal man ikke kunne vælge mellem om man tilbyder eller søger det har man jo allerede fået på plads ud fra opslaget, hvis det er undervisning skal man kunne aftale flere lektionernpå en gang. prisen fra opslaget skal stå  i tilbudsdelen så man kan se hvad de forventer, men man skal også kunne tiulbyde en pris selv.

  

## 7. Tilbud på søger-opslag (A og B)

- [ ] **7.1** B åbner A's søger-opslag i Livemusik og trykker **Send tilbud** med en pris og en besked.
  → Der åbner en samtale med tilbuddet.

- [ ] **7.2** A åbner sit søger-opslag.
  → B's tilbud står i en liste på opslaget.
jeg forstår ikke hvad du mener med står i en liste på opslaget? der står ikke noget om tilbuddet inde på opslaget
  der hvor man vælger fra og til tidspunkt i send tilbud er tidsformatet mega mærkeligt.

beskeder siden er lidt cooked man får fejl næsten hver gang man går derind men man kan reloade siden og så virker den.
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

  det er godt vil du lave en knap som springer en hen til næste aftale og måske et form for reminder system.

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

  det spiller, det er dog lidt underligt at man kan se folks anmeldeser for det job de har modtaget, gør måske så man bare kun andmelder den, som har tilbudt ydelsen altså spillet koncerten eller undevist timen, ellers ender man med at forveksle gode andmeldelser for god undervising med anmelderser fot at man er en god eleev 

## 10. Annullering

- [ ] **10.1** Lav en ny aftale og acceptér den. Tryk **Annullér aftalen** og skriv en begrundelse.
  → Aftalen står som annulleret med begrundelsen. Den forsvinder fra kalenderen.

okay send en mail med aftale er annuleret. 

når man trykker annuler aftale skal man komme væk fra aftale skræmen ellers tror man at knappen ikke virkede.

## 11. Rapportér og admin

- [ ] **11.1** B trykker **Rapportér opslaget** på A's opslag og vælger "Spam".
  → Der står, at rapporten er sendt.
- [ ] **11.2** Log ind som admin og gå til **Min profil → Admin**.
  → Rapporten står under "Åbne".
- [ ] **11.3** Tryk **Skjul indholdet** og derefter **Luk sag**.
skul indholdet og luk sag osv det er nogle mærkelige beskrivelser jeg fatter ikke hvad knapperne gør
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
