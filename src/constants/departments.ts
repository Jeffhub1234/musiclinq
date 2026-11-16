// De fire afdelinger, deres underkategorier og de pris-enheder, man kan vælge i et opslag.
// Listerne stammer fra demoen på musiclinq.me.

export type DepartmentKey = 'undervisning' | 'livemusik' | 'produktion' | 'band';

export type PriceUnit =
  | 'lesson'
  | 'course'
  | 'show'
  | 'hour'
  | 'song'
  | 'beat'
  | 'fixed'
  | 'rehearsal'
  | 'none';

export const priceUnitLabel: Record<PriceUnit, string> = {
  lesson: 'pr. lektion',
  course: 'pr. forløb',
  show: 'pr. show',
  hour: 'pr. time',
  song: 'pr. sang',
  beat: 'pr. beat',
  fixed: 'fast pris',
  rehearsal: 'pr. øver/koncert',
  none: 'ingen pris',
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
    priceUnits: ['lesson', 'course'],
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
  },
  {
    key: 'band',
    name: 'Band',
    color: '#8a5a1f',
    title: 'Find musikere til dit band',
    lead: 'Mangler du en bassist til koncerten, en trommeslager til indspilningen eller et fast medlem? Find musikere, der passer til din genre og dit niveau.',
    card: 'Find musikere til dit band eller projekt – til én indspilning, en koncert eller som fast medlem.',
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
