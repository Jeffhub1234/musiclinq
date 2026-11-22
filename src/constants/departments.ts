// De fire afdelinger, deres underkategorier og de pris-enheder, man kan vælge i et opslag.
// Listerne stammer fra demoen på musiclinq.me.

export type DepartmentKey = 'undervisning' | 'livemusik' | 'produktion' | 'band';

export type PriceUnit =
  | 'lesson'
  | 'show'
  | 'hour'
  | 'song'
  | 'beat'
  | 'fixed'
  | 'rehearsal'
  | 'none'
  /** Egen enhed, fx "pr. EP" (price_unit_label) */
  | 'custom';

export const priceUnitLabel: Record<PriceUnit, string> = {
  lesson: 'pr. lektion',
  show: 'pr. arrangement',
  hour: 'pr. time',
  song: 'pr. sang',
  beat: 'pr. beat',
  fixed: 'samlet pris',
  rehearsal: 'pr. øvegang eller koncert',
  none: 'ingen betaling',
  custom: 'andet …',
};

export type Department = {
  key: DepartmentKey;
  name: string;
  color: string;
  title: string;
  lead: string;
  card: string;
  examples: string;
  placeholder: string;
  subs: string[];
  moreSubs: string[];
  priceUnits: PriceUnit[];
  /** Tekster til afdelingens egen opret-side */
  form: Record<'offer' | 'request', FormText>;
};

type FormText = {
  /** Valget øverst: hvad vil du? */
  label: string;
  /** Kort forklaring under valget */
  intro: string;
  /** Spørgsmål over kategorierne */
  category: string;
  /** Eksempel i titel-feltet */
  title: string;
  /** Eksempel i beskrivelses-feltet */
  description: string;
};

export const departments: Department[] = [
  {
    key: 'undervisning',
    name: 'Undervisning',
    color: '#3c7a4f',
    title: 'Lær at spille, synge eller producere',
    lead: 'Find en underviser til dit instrument og dit niveau – online eller hos dig i nærheden.',
    card: 'Find en underviser til sang, instrument eller produktion – online eller i nærheden af dig.',
    examples: 'Sang · Klaver · Guitar · Produktion',
    placeholder: 'Fx “sangtimer for begyndere”',
    subs: ['Sang', 'Klaver', 'Guitar', 'Produktion'],
    moreSubs: [
      'Trommer',
      'Bas',
      'Violin',
      'Cello',
      'Saxofon',
      'Trompet',
      'Fløjte',
      'Ukulele',
      'Musikteori & hørelære',
      'Sangskrivning',
      'DJ',
      'Klassisk sang',
      'Musik for børn',
      'Optagelsesprøver (MGK & konservatorie)',
      'Kor & ensemble',
    ],
    priceUnits: ['lesson'],
    form: {
      offer: {
        label: 'Jeg underviser',
        intro: 'Du giver timer i det, du er god til – til begyndere, øvede eller begge dele.',
        category: 'Hvad underviser du i?',
        title: 'Fx “Sangtimer for begyndere og øvede”',
        description: 'Hvem passer timerne til, hvordan foregår de, og hvad er din baggrund?',
      },
      request: {
        label: 'Jeg søger en underviser',
        intro: 'Du vil gerne lære noget og leder efter den rette lærer.',
        category: 'Hvad vil du lære?',
        title: 'Fx “Guitartimer til nybegynder i Odense”',
        description: 'Hvad er dit niveau, hvad vil du gerne kunne, og hvornår passer det dig?',
      },
    },
  },
  {
    key: 'livemusik',
    name: 'Livemusik',
    color: '#7a3c7a',
    title: 'Musik til dit arrangement',
    lead: 'Book et band, en duo, en DJ eller en lydtekniker til bryllup, firmafest, fødselsdag eller koncert.',
    card: 'Book band, duo, DJ eller lydtekniker til bryllup, firmafest eller koncert.',
    examples: 'Band · Duo & solo · DJ · Lydtekniker',
    placeholder: 'Fx “band til bryllup i juni”',
    subs: ['Band', 'Duo & solo', 'DJ', 'Lydtekniker'],
    moreSubs: [
      'Pianist',
      'Jazzband',
      'Bigband',
      'Strygekvartet',
      'Kor & gospel',
      'Blæsere',
      'Folkemusik & spillemænd',
      'Tribute- & coverband',
      'Kirkemusik',
      'Børnekoncert',
      'Trubadur',
      'Lys & scene',
    ],
    priceUnits: ['show', 'hour'],
    form: {
      offer: {
        label: 'Jeg spiller til arrangementer',
        intro: 'Du kan bookes til fester, bryllupper, firmaarrangementer eller koncerter.',
        category: 'Hvad kan man booke dig som?',
        title: 'Fx “Akustisk duo til bryllup og reception”',
        description: 'Hvad spiller I, hvor længe, hvad er med i prisen, og hvor har I spillet før?',
      },
      request: {
        label: 'Jeg søger musik til et arrangement',
        intro: 'Du står for et arrangement og mangler musik eller lyd.',
        category: 'Hvad mangler du?',
        title: 'Fx “Band til bryllup i Vejle den 14. juni”',
        description: 'Hvad er det for et arrangement, hvor mange gæster kommer der, hvor længe skal der spilles, og hvilken stemning ønsker du?',
      },
    },
  },
  {
    key: 'produktion',
    name: 'Produktion',
    color: '#2f4fd1',
    title: 'Få din musik færdig',
    lead: 'Mix, mastering, beats og sangskrivning. Find den rette til at gøre dit nummer klar til udgivelse.',
    card: 'Mix, mastering, beats og sangskrivning – få dit nummer klar til udgivelse.',
    examples: 'Mix & master · Beats · Sangskrivning',
    placeholder: 'Fx “mix og master af min single”',
    subs: ['Mix & master', 'Beats & produktion', 'Sangskrivning'],
    moreSubs: [
      'Indspilning & studie',
      'Vokalproduktion & tuning',
      'Arrangement',
      'Strygerarrangementer',
      'Remix',
      'Lyd til film & spil',
      'Podcast & lydredigering',
      'Jingles & reklame',
      'Noder & transskription',
      'Musikvideo',
      'Coverart & grafik',
      'Promovering & PR',
    ],
    priceUnits: ['song', 'beat', 'hour', 'fixed'],
    form: {
      offer: {
        label: 'Jeg producerer',
        intro: 'Du hjælper andre med at gøre deres musik færdig – fx mix, beats eller sangskrivning.',
        category: 'Hvad hjælper du med?',
        title: 'Fx “Mix og master af singler og EP’er”',
        description: 'Hvad laver du, hvilke genrer, hvad er med i prisen, og hvor lang tid tager det?',
      },
      request: {
        label: 'Jeg søger hjælp til min musik',
        intro: 'Du har et nummer eller en idé og mangler nogen til at gøre det færdigt.',
        category: 'Hvad skal du have hjælp til?',
        title: 'Fx “Mix og master af min første single”',
        description: 'Hvad har du allerede, hvad skal laves, hvilken lyd går du efter, og hvornår skal det være færdigt?',
      },
    },
  },
  {
    key: 'band',
    name: 'Band',
    color: '#8a5a1f',
    title: 'Musikere til dit band – fast eller til ét job',
    lead: 'Find et fast medlem – eller hyr en musiker til én koncert, et bryllup eller en indspilning, når jeres egen er forhindret.',
    card: 'Faste medlemmer – eller en musiker til bare én koncert eller indspilning.',
    examples: 'Guitar · Bas · Trommer · Keys · Vokal',
    placeholder: 'Fx “bassist til indie-band i Aarhus”',
    subs: ['Guitar', 'Bas', 'Trommer', 'Keys', 'Vokal'],
    moreSubs: [
      'Kor',
      'Kontrabas',
      'Synth',
      'Percussion',
      'Saxofon',
      'Trompet',
      'Trombone',
      'Violin',
      'Cello',
      'Fløjte',
      'Harmonika',
      'Banjo & mandolin',
      'Rapper',
      'DJ & elektronik',
      'Producer i bandet',
    ],
    priceUnits: ['none', 'rehearsal'],
    form: {
      offer: {
        label: 'Jeg vil spille i et band',
        intro: 'Du spiller eller synger – som fast medlem, eller du kan hyres til enkelte koncerter og indspilninger.',
        category: 'Hvad spiller du?',
        title: 'Fx “Trommeslager søger rockband i Aarhus”',
        description: 'Hvad spiller du, hvilken genre, hvor meget erfaring har du – og vil du være fast med eller hyres til enkelte jobs?',
      },
      request: {
        label: 'Vi mangler en musiker',
        intro: 'Et fast medlem – eller en, der kan træde til ved én koncert, et bryllup eller en indspilning.',
        category: 'Hvem mangler I?',
        title: 'Fx “Bassist til indie-band i Aarhus”',
        description: 'Hvad spiller I, hvad er jobbet eller planen, og hvad søger I hos musikeren?',
      },
    },
  },
];

export const departmentByKey = Object.fromEntries(departments.map((d) => [d.key, d])) as Record<
  DepartmentKey,
  Department
>;

export const genres = [
  'Pop',
  'Rock',
  'Jazz',
  'Hiphop',
  'R&B',
  'Elektronisk',
  'Klassisk',
  'Folk',
  'Metal',
  'Country',
  'Soul/Funk',
  'Latin',
  'Gospel',
  'Børnemusik',
  'Andet',
] as const;

export const regions = [
  'København og omegn',
  'Nordsjælland',
  'Bornholm',
  'Sjælland og øerne',
  'Fyn',
  'Sydjylland',
  'Midt- og Vestjylland',
  'Østjylland',
  'Nordjylland',
] as const;
