import { StyleSheet, View } from 'react-native';

import { PageHead } from '@/components/PageHead';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';

// Privatlivspolitik for selve platformen (app.musiclinq.me og appen)
export default function PrivacyScreen() {
  return (
    <Screen contentStyle={styles.content}>
      <PageHead title="Privatlivspolitik" back="/" backLabel="Forside" />

      <Text>
        Musiclinq er et studieprojekt i faget Innovation og ny teknologi på HA(it.) ved Copenhagen Business School (CBS). Musiclinq er ikke en registreret
        virksomhed.
      </Text>

      <Section title="Hvem er ansvarlig for dine data?">
        <Text>Dataansvarlige er de tre studerende bag projektet: Jonathan Holm, Christian Striboldt og Axel Neergaard Ovesen.</Text>
        <Text>Kontakt: support@musiclinq.me</Text>
      </Section>

      <Section title="Hvilke oplysninger gemmer vi?">
        <Bullet>Din e-mail og adgangskode (adgangskoden gemmes krypteret – vi kan ikke se den).</Bullet>
        <Bullet>Det, du selv skriver på din profil: navn, brugernavn, billede, beskrivelse, postnummer, genrer, links og portefølje.</Bullet>
        <Bullet>Dine opslag, beskeder, tilbud, aftaler, anmeldelser og optagede dage.</Bullet>
        <Bullet>Dine indstillinger for mails og påmindelser.</Bullet>
      </Section>

      <Section title="Hvad bruger vi dem til?">
        <Bullet>At vise din profil og dine opslag, så andre kan finde dig.</Bullet>
        <Bullet>At levere beskeder og sende mails om nye beskeder, aftaler og påmindelser (kan slås fra under Indstillinger).</Bullet>
        <Bullet>At beskytte platformen mod spam og misbrug.</Bullet>
      </Section>

      <Section title="Anonym statistik">
        <Text>
          Vi tæller, hvor mange gange opslag bliver vist, hvad der søges efter, hvor ofte der trykkes på “Skriv til”, og hvor mange profiler og opslag der
          oprettes. Statistikken gemmes uden navn, e-mail eller bruger-id og kan ikke føres tilbage til dig. Vi bruger den til at forbedre Musiclinq og i vores
          projektrapport og dashboards – kun som samlede tal.
        </Text>
      </Section>

      <Section title="Hvad kan andre se?">
        <Text>
          Din profil og dine opslag er offentlige. Din e-mail vises aldrig. Beskeder og aftaler kan kun ses af dig og den, du skriver med. Anmeldelser vises på
          profilen hos den, der har udført arbejdet.
        </Text>
      </Section>

      <Section title="Retsgrundlag">
        <Text>
          Vi behandler dine oplysninger for at kunne levere den tjeneste, du har oprettet en profil til (GDPR art. 6, stk. 1, litra b), og den anonyme statistik
          på baggrund af vores legitime interesse i at forbedre platformen (litra f).
        </Text>
      </Section>

      <Section title="Hvor længe gemmer vi dem?">
        <Text>
          Så længe du har en profil. Sletter du din profil under Indstillinger og konto, slettes dine oplysninger, opslag, portefølje og billeder med det samme.
          Beskeder, du har sendt, står tilbage hos modtageren som fra “Slettet bruger”.
        </Text>
      </Section>

      <Section title="Hvem hjælper os med at drive siden?">
        <Bullet>Supabase – database, login og filer.</Bullet>
        <Bullet>Resend – udsendelse af mails.</Bullet>
        <Bullet>Netlify – hosting af hjemmesiden.</Bullet>
        <Text>Vi sælger eller deler aldrig dine oplysninger med andre.</Text>
      </Section>

      <Section title="Dine rettigheder">
        <Text>
          Du kan til enhver tid få indsigt i, rette eller slette dine oplysninger. Det meste kan du selv gøre på din profil. Skriv ellers til
          support@musiclinq.me. Du kan klage til Datatilsynet (datatilsynet.dk).
        </Text>
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="h3">{title}</Text>
      {children}
    </View>
  );
}

function Bullet({ children }: { children: React.ReactNode }) {
  return (
    <View style={styles.bullet}>
      <Text>•</Text>
      <Text style={styles.flex}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { maxWidth: 720, gap: 18 },
  section: { gap: 8 },
  bullet: { flexDirection: 'row', gap: 8 },
  flex: { flex: 1 },
});
