# Power BI over Musiclinq

Data fra platformen ligger i skemaet `analytics` som en stjernemodel. Brugere er pseudonymiserede
(`profile_key` kan ikke føres tilbage til en person), og der er ingen navne, mails eller beskedtekster.

Hver tabel har kolonnen `source`:
- `live` = rigtige data fra siden
- `demo` = simulerede data (ca. 300 brugere og et halvt års aktivitet). Brug dem til at bygge og øve – og kald dem
  simulerede, når du viser dashboardet frem.

## 1. Gør databasen klar (én gang)

Kør i Supabase → **SQL Editor**:

1. Filen `supabase/migrations/0016_analytics.sql`
2. En adgangskode til Power BI-brugeren (find på en lang, tilfældig):
   ```sql
   alter role powerbi_reader with password 'DIN-LANGE-ADGANGSKODE';
   ```
3. De simulerede data (kan køres igen, hvis du vil have nye):
   ```sql
   select analytics.generate_demo();
   ```

## 2. Forbind Power BI Desktop

1. Supabase → knappen **Connect** øverst → fanen **Connection string** → vælg **Session pooler**.
   Notér *host* (fx `aws-0-eu-central-1.pooler.supabase.com`) og *port* `5432`.
2. Power BI Desktop → **Hent data → PostgreSQL-database**
   - Server: `<host>:5432`
   - Database: `postgres`
   - Dataforbindelsestilstand: **Importér**
3. Log ind med **Database**:
   - Brugernavn: `powerbi_reader.mwrrxocukbmtcgqobxfe`
   - Adgangskode: den fra trin 1.2
4. Vælg alle tabeller under `analytics` (ikke `demo_*` – de er allerede med i fakta-tabellerne via `source`).

## 3. Datamodellen

| Tabel | Indhold | Kobles til |
|---|---|---|
| `dim_date` | Én række pr. dag 2026–2027 | `created_date` / `started_date` i alle fakta |
| `dim_department` | De fire afdelinger + farve | `department` |
| `dim_region` | Landsdele | `region` i `dim_profile` og `fact_listings` |
| `dim_profile` | Brugere (anonyme) | `profile_key` → `fact_listings`, `seller_key` → `fact_agreements` |
| `fact_listings` | Opslag: type, kategori, pris, status | `listing_key` → `fact_conversations` |
| `fact_conversations` | Henvendelser, tid til første svar | `conversation_key` → `fact_agreements` |
| `fact_agreements` | Aftaler: status, pris, lektioner | |
| `fact_reviews` | Anmeldelser (1–5) | `agreement_key` |
| `fact_events` | Visninger, søgninger, klik, oprettelser | |

Lav desuden en tabel til live/demo (**Modellering → Ny tabel**) og forbind den til `source` i alle tabeller:

```dax
Kilde = DATATABLE("source", STRING, {{"live"}, {"demo"}})
```

## 4. Forslag til DAX-mål

```dax
Brugere = DISTINCTCOUNT(dim_profile[profile_key])

Aktive opslag = CALCULATE(COUNTROWS(fact_listings), fact_listings[status] = "active")

Tilbud = CALCULATE(COUNTROWS(fact_listings), fact_listings[type] = "offer")
Søgere = CALCULATE(COUNTROWS(fact_listings), fact_listings[type] = "request")
Udbud pr. efterspørgsel = DIVIDE([Tilbud], [Søgere])

Visninger = CALCULATE(COUNTROWS(fact_events), fact_events[event] = "listing_view")
Klik på Skriv til = CALCULATE(COUNTROWS(fact_events), fact_events[event] = "contact_click")
Visning til kontakt % = DIVIDE([Klik på Skriv til], [Visninger])

Henvendelser = COUNTROWS(fact_conversations)
Henvendelse til aftale % = DIVIDE(COUNTROWS(fact_agreements), [Henvendelser])
Gennemført % =
    DIVIDE(
        CALCULATE(COUNTROWS(fact_agreements), fact_agreements[status] = "completed"),
        CALCULATE(COUNTROWS(fact_agreements), fact_agreements[status] IN {"completed", "accepted", "cancelled", "declined"})
    )

Svarprocent = DIVIDE(COUNT(fact_conversations[first_reply_minutes]), [Henvendelser])
Median svartid (timer) = MEDIAN(fact_conversations[first_reply_minutes]) / 60

Gns. bedømmelse = AVERAGE(fact_reviews[rating])

Søgninger uden resultat =
    CALCULATE(COUNTROWS(fact_events), fact_events[event] = "search", fact_events[result_count] = 0)

Median pris pr. lektion =
    CALCULATE(MEDIAN(fact_listings[price]), fact_listings[price_unit] = "lesson", NOT ISBLANK(fact_listings[price]))

Nye brugere = COUNTROWS(dim_profile)
Nye brugere forrige måned = CALCULATE([Nye brugere], DATEADD(dim_date[date], -1, MONTH))
Vækst i forhold til sidste måned % = DIVIDE([Nye brugere] - [Nye brugere forrige måned], [Nye brugere forrige måned])
```

## 5. Fire dashboards

1. **Overblik** – kort med Brugere, Aktive opslag, Vækst %; linjediagram over nye brugere og opslag pr. uge;
   tragt: oprettet → profil udfyldt (`onboarded`) → første opslag.
2. **Udbud og efterspørgsel** – søjler med Tilbud mod Søgere pr. afdeling og kategori; kort/søjler pr. landsdel;
   boksplot eller søjler over priser pr. enhed; tabel over søgninger uden resultat (efterspørgsel, siden ikke dækker).
3. **Fra opslag til aftale** – tragt: visninger → klik → henvendelser → aftaler → gennemførte → anmeldelser;
   svarprocent og median svartid pr. afdeling.
4. **Tryghed og kvalitet** – fordeling af bedømmelser, gennemsnit over tid, gennemført % og annullerede aftaler.

## Til CV og jobsamtaler

> Byggede en Power BI-rapport over min egen platform Musiclinq (studieprojekt, CBS): datamodel i stjerneskema
> direkte på en PostgreSQL-database, DAX-mål for konvertering, svartider og vækst, og dashboards over udbud og
> efterspørgsel. Udviklet på simulerede data og koblet til live-data ved lancering.
