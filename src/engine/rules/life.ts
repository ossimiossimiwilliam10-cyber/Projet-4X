import type { Cap, DomainId, EventKind, IllnessId, Kinship, Season, Sex, TemperamentAxis, TraitId } from '../contract';

/*
 * The numbers of a life: William's settings. Rates are per year unless the name says otherwise;
 * the engine turns a yearly rate r into a daily chance 1 - exp(-r / DAYS_PER_YEAR).
 *
 * The mortality and illness values were chosen with a life table (16/12/2026) for a town before
 * medicine: about 35 years of life expectancy at birth, seven children in ten alive at five, and
 * for those who reach twenty, half dead by about sixty. LIFE_TARGETS says what the engine must
 * give; a cohort test checks it, day by day.
 */

// --- Who lives how long --------------------------------------------------------------------------

/**
 * The risk of dying from no illness, per year, at age x in years (a Siler curve):
 *   infant * exp(-infantDecay * x) + background + senescence * exp(senescenceGrowth * x),
 * divided by the person's vitality. The illnesses below come on top.
 * The cause: 'infancy' under 5, 'oldAge' from 60, 'sudden' in between.
 */
export const MORTALITY = {
  infant: 0.22,
  infantDecay: 1.0,
  background: 0.006,
  senescence: 0.00005,
  senescenceGrowth: 0.09,
  /** Under this age a death from no illness is 'infancy'. */
  infancyUntil: 5,
  /** From this age a death from no illness is 'oldAge'. */
  oldAgeFrom: 60,
  /** Nobody lives past this age. */
  maxAge: 105,
} as const;

/**
 * How much harder an illness hits by age: its daily risk of death is multiplied by the factor of
 * the first band whose `under` is above the person's age.
 */
export const FRAILTY: readonly { readonly under: number; readonly factor: number }[] = [
  { under: 5, factor: 2.0 },
  { under: 15, factor: 0.5 },
  { under: 50, factor: 1.0 },
  { under: 65, factor: 2.0 },
  { under: Number.POSITIVE_INFINITY, factor: 3.5 },
];

export interface IllnessRule {
  /** Chance per year of falling ill, at ages from `ages[0]` (included) to `ages[1]` (excluded). */
  readonly incidence: number;
  readonly ages: readonly [number, number];
  /** The incidence is multiplied by this in each season (1 when absent). */
  readonly seasons?: Partial<Record<Season, number>>;
  /** How long it lasts, in days, drawn evenly between the two (both included). */
  readonly days: readonly [number, number];
  /**
   * The chance that a case kills an adult of 15 to 50 with vitality 1, over the whole illness;
   * FRAILTY scales it by age. The engine spreads it evenly over the days of the illness.
   */
  readonly lethality: number;
  /** After recovering, the person cannot catch it again for this many days. */
  readonly immunityDays: number;
}

export const ILLNESSES: Readonly<Record<IllnessId, IllnessRule>> = {
  /** A fever of childhood that spreads from child to child. */
  childFever: { incidence: 0.15, ages: [0, 12], days: [7, 14], lethality: 0.04, immunityDays: 3600 },
  /** A long fever, at any age. */
  fever: { incidence: 0.04, ages: [0, 200], days: [10, 25], lethality: 0.05, immunityDays: 720 },
  /** A cough of the cold months, hard on the old. */
  winterCough: {
    incidence: 0.08, ages: [0, 200], seasons: { winter: 3.2, spring: 0.4, summer: 0, autumn: 0.4 },
    days: [7, 20], lethality: 0.02, immunityDays: 180,
  },
  /** A flux of the hot months, from bad water. */
  flux: {
    incidence: 0.05, ages: [0, 200], seasons: { summer: 2.6, spring: 0.6, autumn: 0.8, winter: 0 },
    days: [5, 15], lethality: 0.03, immunityDays: 360,
  },
  /** A bad wound at work, on the road or in a brawl. */
  wound: { incidence: 0.02, ages: [12, 70], days: [10, 40], lethality: 0.06, immunityDays: 0 },
};

/** The bands the cohort test must land in. They describe the town, not one family. */
export const LIFE_TARGETS = {
  /** Life expectancy at birth, in years. */
  lifeExpectancy: [30, 42],
  /** Share of newborns alive at five. */
  aliveAtFive: [0.6, 0.76],
  /** Among those alive at twenty, the median age at death. */
  medianDeathAfterTwenty: [55, 66],
  /** Share of deaths due to an illness. */
  illnessShare: [0.25, 0.45],
  /** Children born to a woman married by 22 who lives to 45. */
  completedFertility: [4, 8],
  /** Mothers who die giving birth, per birth. */
  childbirthDeaths: [0.005, 0.015],
} as const;

// --- Who is born -------------------------------------------------------------------------------

export const FERTILITY = {
  /**
   * The daily chance that a married woman conceives, by her age: the first band whose `under` is
   * above her age; 0 under the first band's start and from the last band's end.
   */
  dailyConception: [
    { from: 15, under: 20, chance: 0.0025 },
    { from: 20, under: 30, chance: 0.004 },
    { from: 30, under: 35, chance: 0.0033 },
    { from: 35, under: 40, chance: 0.0025 },
    { from: 40, under: 45, chance: 0.0012 },
    { from: 45, under: 50, chance: 0.0003 },
  ],
  /** Days from conception to birth. */
  pregnancyDays: 270,
  /** Days after a birth before a mother can conceive again (nursing). */
  nursingDays: 360,
  /** The chance that a mother dies giving birth (before her vitality). */
  childbirthDeath: 0.01,
  /** The share of girls at birth. */
  femaleShare: 0.49,
} as const;

// --- Who marries whom ------------------------------------------------------------------------------

export const MARRIAGE = {
  /** No one marries, or is asked, younger than this. */
  minAge: { female: 16, male: 18 } satisfies Record<Sex, number>,
  /** The greatest gap in age between spouses, in years. */
  maxAgeGap: 15,
  /** Whether two people of the same sex may marry. A setting, like the rest: off for now. */
  sameSex: false,
  /** These relatives of a person can never marry them. */
  forbiddenKinship: ['self', 'spouse', 'parent', 'child', 'sibling', 'grandparent', 'grandchild', 'nephew'] satisfies readonly Kinship[],
  /** A widow or widower waits this many days before marrying again. */
  mourningDays: 180,
  /**
   * The chance per year that an unmarried person of the record marries, by age (first band whose
   * `under` is above the age), when someone eligible lives in the same city.
   */
  yearlyChance: [
    { under: 20, chance: 0.25 },
    { under: 30, chance: 0.45 },
    { under: 40, chance: 0.2 },
    { under: 50, chance: 0.08 },
    { under: Number.POSITIVE_INFINITY, chance: 0.02 },
  ],
  /** The answer to the character's proposal: the chance of a yes, before the bounds. */
  proposal: {
    base: 0.55,
    /** Added per point of renown the character has above the person asked (removed below). */
    perRenownPoint: 0.01,
    /** Removed per year of age gap beyond `freeGap`. */
    perGapYear: 0.03,
    freeGap: 5,
    bounds: [0.05, 0.95],
  },
} as const;

// --- What people are like ------------------------------------------------------------------------

/**
 * The six axes of temperament. A newborn's value on an axis is
 *   heritability * (mean of the parents) + noise of variance sd² (1 - heritability² / 2),
 * so the town keeps the same spread from one generation to the next (Falconer's regression). A
 * person with no known parents draws sd * a normal draw. Then bounded to [-100, 100].
 */
export const TEMPERAMENT: { readonly sd: number; readonly heritability: Readonly<Record<TemperamentAxis, number>> } = {
  sd: 35,
  heritability: { probity: 0.4, composure: 0.45, drive: 0.4, concord: 0.35, discipline: 0.45, curiosity: 0.5 },
};

/** Inborn robustness (Health.vitality): same rule as the temperament, around 1. */
export const VITALITY = { mean: 1, sd: 0.15, heritability: 0.3, bounds: [0.6, 1.4] } as const;

/** Inborn gifts (Person.aptitudes), one per field: same rule, around 1. */
export const APTITUDE = { mean: 1, sd: 0.18, heritability: 0.5, bounds: [0.5, 1.5] } as const;

/** The fields of work, and the share of the notables that work in each. The shares sum to 1. */
export const DOMAINS: readonly { readonly id: DomainId; readonly notableShare: number }[] = [
  { id: 'politics', notableShare: 0.12 },
  { id: 'science', notableShare: 0.1 },
  { id: 'military', notableShare: 0.12 },
  { id: 'commerce', notableShare: 0.2 },
  { id: 'medicine', notableShare: 0.1 },
  { id: 'arts', notableShare: 0.12 },
  { id: 'crafts', notableShare: 0.24 },
];

export const COMING_OF_AGE = {
  /** At this age a person chooses a field: one of the parents' fields more often than not. */
  age: 16,
  /** The chance of following the father's or the mother's field, when a parent has one. */
  followParent: 0.5,
} as const;

/**
 * Skills grow every month (on the first day of the month), by the person's aptitude for the field:
 *  - before coming of age, every skill by `childhood`;
 *  - after, the person's own field by `domain`, the others by `other`;
 * each times the factor of the person's age band (negative: skills fade). Bounded to [0, 100].
 */
export const SKILLS = {
  childhood: 0.08,
  domain: 0.25,
  other: 0.03,
  byAge: [
    { under: 30, factor: 1 },
    { under: 45, factor: 0.6 },
    { under: 60, factor: 0.3 },
    { under: Number.POSITIVE_INFINITY, factor: -0.2 },
  ],
} as const;

/**
 * Renown, from 0 to 100, changes every month: it grows with the skill of the person's own field
 * above `skillFloor`, more for a notable, and fades by `fade` of its value.
 */
export const RENOWN = {
  skillFloor: 40,
  perSkillPoint: 0.02,
  notableBonus: 0.15,
  fade: 0.01,
  /** Crossing one of these upward is an event (RenownMilestone). */
  milestones: [25, 50, 75],
  /** The renown of a person who comes of age, and of the character at the start. */
  start: 5,
} as const;

/** The marks of life (Person.traits): at most `max`, never lost. When each is gained: */
export const TRAITS: { readonly max: number; readonly when: Readonly<Record<TraitId, string>> } = {
  max: 4,
  when: {
    bereaved: 'one of their children dies',
    widowed: 'their spouse dies',
    orphan: 'a parent dies before they come of age',
    survivor: 'they recover from an illness of lethality 0.05 or more, from age 5',
  },
};

// --- The notables --------------------------------------------------------------------------------

/**
 * How many notables a city keeps: round(sqrt(inhabitants) / perSqrtInhabitant), within `bounds`.
 * Below it, on the first day of a month, the most renowned adult of the record in that city who is
 * not a notable becomes one; if there is none, a new notable and their household come out of the
 * crowd. A young adult of the record who is neither a notable nor of the character's family goes
 * back to the crowd at coming of age (LeftRecord).
 */
export const NOTABLES = {
  perSqrtInhabitant: 6,
  bounds: [4, 40],
  /** The age of a notable drawn at the start or out of the crowd. */
  ages: [25, 65],
  /** The share of those who are married, with children born as FERTILITY would have it. */
  marriedShare: 0.85,
} as const;

/** The player's first character. */
export const CHARACTER = {
  /** Their age on day 0, in years. */
  startAge: 18,
  /** Their parents are of the crowd, not notables; each is alive at the start with this chance. */
  parentAlive: 0.75,
  /** How many brothers and sisters they have, drawn evenly between the two (both included). */
  siblings: [0, 3],
} as const;

/** When the character dies, the heir: the designated one if alive, else the eldest of the first group with a living member. */
export const SUCCESSION: { readonly order: readonly Kinship[] } = {
  order: ['child', 'grandchild', 'sibling', 'nephew'],
};

// --- The course ----------------------------------------------------------------------------------

/** What the character's course changes: multipliers for the character, and their wife if any for conception. */
export const CAPS: Readonly<Record<Cap, {
  readonly death: number;
  readonly illness: number;
  readonly conception: number;
  readonly renown: number;
  readonly proposal: number;
}>> = {
  quiet: { death: 1, illness: 1, conception: 1, renown: 1, proposal: 0 },
  family: { death: 1, illness: 1, conception: 1.25, renown: 0.8, proposal: 0.15 },
  health: { death: 0.8, illness: 0.8, conception: 1, renown: 0.8, proposal: 0 },
  renown: { death: 1, illness: 1.1, conception: 0.9, renown: 1.5, proposal: 0.05 },
};

// --- What the character learns -------------------------------------------------------------------

/**
 * The events that stop fast-forward at the start of a life, when they touch the character or
 * their close family. The player changes them (SetStops); Succession and LineExtinct always stop.
 */
export const DEFAULT_STOPS: readonly EventKind[] = [
  'Born', 'Died', 'FellIll', 'Expecting', 'Married', 'ProposalAnswered', 'ComingOfAge', 'BecameNotable',
  'Succession', 'LineExtinct',
];

/**
 * The character learns everything that happens to their close family (Kinship other than 'none'),
 * and these events when they happen to a notable of their own city. Nothing else, in F3.
 */
export const PUBLIC_EVENTS: readonly EventKind[] = ['Died', 'Married', 'Born', 'FellIll', 'BecameNotable', 'RenownMilestone'];

export const RECORD = {
  /** The chronicle keeps what the character learned over this many days. */
  chronicleDays: 720,
  /** A dead person outside the character's family leaves the record this many days after dying. */
  forgetDeadAfterDays: 360,
} as const;
