import type {
  CalendarDate,
  Cap,
  DeathCause,
  DomainId,
  EventKind,
  IllnessId,
  Kinship,
  LifeRefusal,
  Season,
  Sex,
  TemperamentAxis,
  TraitId,
} from '../engine/contract';

// The words of a life (F3), shared by the person panel (Antigravity) and the calendar and chronicle
// (DeepSeek). Add the words you need in your own files; change these only with Claude. The game
// speaks to the player with « vous », as since F1.

/** The months, from the first (spring) to the twelfth (winter). */
export const MONTH_NAMES: readonly string[] = [
  'Éveil', 'Floraison', 'Verdure',
  'Fenaison', 'Moisson', 'Canicule',
  'Vendange', 'Brume', 'Feuillemorte',
  'Frimas', 'Neige', 'Dégel',
];

export const SEASON_LABELS: Readonly<Record<Season, string>> = {
  spring: 'Printemps',
  summer: 'Été',
  autumn: 'Automne',
  winter: 'Hiver',
};

/** « 1er Éveil 412 », « 12 Moisson 412 ». */
export function formatDate(date: CalendarDate): string {
  const day = date.dayOfMonth === 1 ? '1er' : String(date.dayOfMonth);
  return `${day} ${MONTH_NAMES[date.month - 1] ?? ''} ${date.year}`;
}

/** « moins d’un an », « 1 an », « 34 ans ». */
export function formatAge(age: number): string {
  if (age < 1) return 'moins d’un an';
  return age === 1 ? '1 an' : `${age} ans`;
}

export const DOMAIN_LABELS: Readonly<Record<DomainId, string>> = {
  politics: 'Politique',
  science: 'Sciences',
  military: 'Armée',
  commerce: 'Commerce',
  medicine: 'Médecine',
  arts: 'Arts',
  crafts: 'Métiers',
};

export const CAP_LABELS: Readonly<Record<Cap, string>> = {
  quiet: 'Vivre tranquille',
  family: 'Fonder une famille',
  health: 'Prendre soin de sa santé',
  renown: 'Se faire un nom',
};

export const ILLNESS_LABELS: Readonly<Record<IllnessId, string>> = {
  childFever: 'Fièvre des enfants',
  fever: 'Fièvre lente',
  winterCough: 'Toux d’hiver',
  flux: 'Flux de ventre',
  wound: 'Blessure grave',
};

export const DEATH_CAUSE_LABELS: Readonly<Record<DeathCause, string>> = {
  ...ILLNESS_LABELS,
  infancy: 'Mort en bas âge',
  oldAge: 'Vieillesse',
  sudden: 'Mort soudaine',
  childbirth: 'En couches',
};

export const TRAIT_LABELS: Readonly<Record<TraitId, Readonly<Record<Sex, string>>>> = {
  bereaved: { female: 'Endeuillée', male: 'Endeuillé' },
  widowed: { female: 'Veuve', male: 'Veuf' },
  orphan: { female: 'Orpheline', male: 'Orphelin' },
  survivor: { female: 'Rescapée', male: 'Rescapé' },
};

/** How a person is related to the character, by the person's sex. */
export const KINSHIP_LABELS: Readonly<Record<Kinship, Readonly<Record<Sex, string>>>> = {
  self: { female: 'Vous', male: 'Vous' },
  spouse: { female: 'Épouse', male: 'Époux' },
  parent: { female: 'Mère', male: 'Père' },
  child: { female: 'Fille', male: 'Fils' },
  sibling: { female: 'Sœur', male: 'Frère' },
  grandparent: { female: 'Grand-mère', male: 'Grand-père' },
  grandchild: { female: 'Petite-fille', male: 'Petit-fils' },
  nephew: { female: 'Nièce', male: 'Neveu' },
  none: { female: '', male: '' },
};

/** Each axis of temperament: its name, then its two poles (+100, then -100). */
export const TEMPERAMENT_LABELS: Readonly<Record<TemperamentAxis, { name: string; high: string; low: string }>> = {
  probity: { name: 'Rectitude', high: 'Probité', low: 'Opportunisme' },
  composure: { name: 'Sang-froid', high: 'Flegme', low: 'Sensibilité' },
  drive: { name: 'Élan', high: 'Ascendant', low: 'Retrait' },
  concord: { name: 'Concorde', high: 'Indulgence', low: 'Rancœur' },
  discipline: { name: 'Rigueur', high: 'Discipline', low: 'Impulsivité' },
  curiosity: { name: 'Curiosité', high: 'Ouverture', low: 'Conformisme' },
};

/** The kinds of events, as the stops settings name them. */
export const EVENT_KIND_LABELS: Readonly<Record<EventKind, string>> = {
  Born: 'Une naissance',
  Died: 'Une mort',
  FellIll: 'Une maladie',
  Recovered: 'Une guérison',
  Expecting: 'Une grossesse',
  Married: 'Un mariage',
  ProposalAnswered: 'La réponse à une demande en mariage',
  ComingOfAge: 'Une entrée dans l’âge adulte',
  TraitGained: 'Une épreuve qui marque',
  RenownMilestone: 'Un palier de renom',
  BecameNotable: 'Une entrée parmi les notables',
  LeftRecord: 'Un départ dans la foule',
  Succession: 'Une succession',
  LineExtinct: 'La fin de la lignée',
};

/** Why the engine refused an order of the life. */
export const LIFE_REFUSAL_LABELS: Readonly<Record<LifeRefusal, string>> = {
  NoCharacter: 'Votre lignée s’est éteinte : il n’y a plus personne à incarner.',
  UnknownPerson: 'Cette personne n’est plus là.',
  NotOfAge: 'Trop jeune pour se marier.',
  AlreadyMarried: 'L’un de vous deux est déjà marié.',
  NotEligible: 'Ce mariage est impossible : une autre ville, un parent trop proche ou trop d’écart d’âge.',
  NotAnHeir: 'Seul un descendant vivant peut être votre héritier.',
  InvalidCap: 'Ce cap n’existe pas.',
  InvalidStops: 'Ces arrêts ne sont pas valables.',
};
