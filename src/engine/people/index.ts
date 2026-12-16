import { produce } from 'immer';
import type { Cap, CharacterChoice, DomainId, GameState, Person, PersonId } from '../contract';
import { isCap } from '../life/kinds';
import { isAlive, personById } from '../life/lookup';
import type { Happenings, LifeStep } from '../life/step';
import { PEOPLES } from '../rules/peoples';
import { CHARACTER, RENOWN } from '../rules/life';
import { DAYS_PER_YEAR } from '../rules/calendar';

/*
 * The life of people (F3): Codex's module. Each function below is a stub that keeps the game
 * running while the real rules are written; its contract is in its comment and does not change.
 * Everything here is pure: same state in, same state out, randomness from src/engine/random.ts.
 */

const NO_SKILLS: Record<DomainId, number> = {
  politics: 0, science: 0, military: 0, commerce: 0, medicine: 0, arts: 0, crafts: 0,
};
const EVEN_APTITUDES: Record<DomainId, number> = {
  politics: 1, science: 1, military: 1, commerce: 1, medicine: 1, arts: 1, crafts: 1,
};

/**
 * Fills the record with the notables of every city (rules/life.ts, NOTABLES) and their households,
 * born before day 0, as FERTILITY and MORTALITY would have made them. Deterministic from the seed.
 * Called once, on a frozen decor with an empty record.
 *
 * Stub: nobody.
 */
export function populateWorld(state: GameState): GameState {
  return state;
}

/**
 * Creates the player's character (rules/life.ts, CHARACTER) in the first city of player 0, with
 * their parents and brothers and sisters, honouring `choice`, and makes them the character.
 *
 * Stub: one person of 18, of the people of player 0, alone in the world.
 */
export function createCharacter(state: GameState, choice: CharacterChoice): GameState {
  const city = state.cities.find((candidate) => candidate.owner === 0) ?? state.cities[0];
  if (city === undefined) throw new Error('A life needs a city: the decor has none');
  const peopleId = state.players[0]?.people ?? PEOPLES[0]?.id ?? 'aveloriens';
  return produce(state, (draft) => {
    const id = draft.nextPersonId;
    const birthDay = draft.time.day - CHARACTER.startAge * DAYS_PER_YEAR;
    const person: Person = {
      id,
      givenName: 'Personne',
      familyName: city.name,
      sex: choice.sex ?? 'female',
      peopleId,
      birthDay,
      deathDay: null,
      deathCause: null,
      cityId: city.id,
      fatherId: null,
      motherId: null,
      spouseId: null,
      notable: false,
      domain: choice.domain ?? 'crafts',
      aptitudes: { ...EVEN_APTITUDES },
      skills: { ...NO_SKILLS },
      renown: RENOWN.start,
      temperament: { probity: 0, composure: 0, drive: 0, concord: 0, discipline: 0, curiosity: 0 },
      traits: [],
      health: {
        vitality: 1,
        illness: null,
        immuneUntil: { childFever: birthDay, fever: birthDay, winterCough: birthDay, flux: birthDay, wound: birthDay },
        pregnancy: null,
        lastDelivery: null,
      },
    };
    draft.persons.push(person);
    draft.nextPersonId = id + 1;
    draft.life.characterId = id;
  });
}

/**
 * One day of life for everyone in the record, on day `state.time.day` (already counted by time):
 * illnesses, deaths, conceptions and births, marriages, coming of age, and on the first day of a
 * month the skills, renown and notables. Returns every event, to anyone.
 *
 * Stub: nothing happens.
 */
export function liveOneDay(state: GameState): Happenings {
  return { state, events: [] };
}

/**
 * If the character has died, the player goes on as the heir (Succession), or the line ends
 * (LineExtinct, characterId null). Otherwise nothing.
 *
 * Stub: no heir ever.
 */
export function succeed(state: GameState): Happenings {
  const characterId = state.life.characterId;
  const character = personById(state.persons, characterId);
  if (characterId === null || character === undefined || isAlive(character)) return { state, events: [] };
  const next = produce(state, (draft) => {
    draft.life.characterId = null;
    draft.life.heirId = null;
  });
  return { state: next, events: [{ kind: 'LineExtinct', lastId: characterId }] };
}

/** Who would succeed the character today: the designated heir if alive, else rules/life.ts, SUCCESSION. Stub: no one. */
export function presumptiveHeir(state: GameState): PersonId | null {
  void state;
  return null;
}

/** Whom the character could ask in marriage today (rules/life.ts, MARRIAGE), most renowned first. Stub: no one. */
export function marriageCandidates(state: GameState): PersonId[] {
  void state;
  return [];
}

/** SetCap. */
export function setCap(state: GameState, cap: Cap): LifeStep {
  if (!isCap(cap)) return { ok: false, reason: 'InvalidCap' };
  return {
    ok: true,
    state: produce(state, (draft) => {
      draft.life.cap = cap;
    }),
    events: [],
  };
}

/** ProposeMarriage: refusals in LifeRefusal's order of checks; the answer from MARRIAGE.proposal. Stub: never eligible. */
export function proposeMarriage(state: GameState, personId: PersonId): LifeStep {
  void state;
  void personId;
  return { ok: false, reason: 'NotEligible' };
}

/** DesignateHeir: a living descendant of the character, or null to go back to the rule. Stub: only null. */
export function designateHeir(state: GameState, personId: PersonId | null): LifeStep {
  if (personId !== null) return { ok: false, reason: 'NotAnHeir' };
  return {
    ok: true,
    state: produce(state, (draft) => {
      draft.life.heirId = null;
    }),
    events: [],
  };
}
