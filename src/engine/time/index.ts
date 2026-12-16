import { produce } from 'immer';
import { ageOn, dateOf } from '../calendar';
import type { EventKind, GameState, LifeEvent, PerceivedState, Person, PersonView } from '../contract';
import { inhabitantsOf } from '../life/decor';
import { isEventKind } from '../life/kinds';
import { personById } from '../life/lookup';
import type { LifeStep } from '../life/step';
import { liveOneDay, marriageCandidates, presumptiveHeir, succeed } from '../people';

/*
 * Time, and what the character knows (F3): DeepSeek's module. Each function below is a stub that
 * keeps the game running; its contract is in its comment and does not change.
 */

/**
 * AdvanceDay: one day passes for everyone. The day is counted first, then the people live it
 * (people/liveOneDay), then the succession if the character died (people/succeed). Also keeps the
 * record within its rules (rules/life.ts, RECORD).
 *
 * Stub: no record keeping.
 */
export function advanceDay(state: GameState): LifeStep {
  const counted = produce(state, (draft) => {
    draft.time.day += 1;
  });
  const lived = liveOneDay(counted);
  const succeeded = succeed(lived.state);
  return { ok: true, state: succeeded.state, events: [...lived.events, ...succeeded.events] };
}

/**
 * What the character learns of `events` (everything that happened between `before` and `after`):
 * all that touches their close family, and PUBLIC_EVENTS of the notables of their city
 * (rules/life.ts). On the day the character dies, the knowledge is the dead character's;
 * Succession and LineExtinct are always learned. The learned events enter the chronicle, which
 * keeps RECORD.chronicleDays; `stop` is true when one of them is in `life.stops`, or is
 * Succession or LineExtinct.
 *
 * Stub: the character learns everything.
 */
export function learn(
  before: GameState,
  after: GameState,
  events: readonly LifeEvent[],
): { state: GameState; learned: LifeEvent[]; stop: boolean } {
  void before;
  const learned = [...events];
  const stops = after.life.stops;
  const stop = learned.some((event) => event.kind === 'Succession' || event.kind === 'LineExtinct' || stops.includes(event.kind));
  if (learned.length === 0) return { state: after, learned, stop };
  const state = produce(after, (draft) => {
    for (const event of learned) draft.chronicle.push({ day: draft.time.day, event });
  });
  return { state, learned, stop };
}

/** SetStops: every kind must be a known EventKind, without repeats. */
export function setStops(state: GameState, stops: readonly EventKind[]): LifeStep {
  if (!Array.isArray(stops) || !stops.every(isEventKind) || new Set(stops).size !== stops.length) {
    return { ok: false, reason: 'InvalidStops' };
  }
  return {
    ok: true,
    state: produce(state, (draft) => {
      draft.life.stops = [...stops];
    }),
    events: [],
  };
}

function viewOf(person: Person, day: number): PersonView {
  return {
    id: person.id,
    givenName: person.givenName,
    familyName: person.familyName,
    sex: person.sex,
    age: ageOn(person.birthDay, person.deathDay ?? day),
    alive: person.deathDay === null,
    deathDay: person.deathDay,
    deathCause: person.deathCause,
    cityId: person.cityId,
    kinship: 'self',
    notable: person.notable,
    domain: person.domain,
    renown: person.renown,
    spouseId: person.spouseId,
    fatherId: person.fatherId,
    motherId: person.motherId,
    illness: person.health.illness?.id ?? null,
    expecting: person.health.pregnancy !== null,
    temperament: { ...person.temperament },
    skills: { ...person.skills },
    traits: [...person.traits],
  };
}

/**
 * What the character knows today (contract.ts, PerceivedState): the screen's only door to the life.
 * Temperament, skills and traits show for the character and their close family only; `expecting`
 * for the family only; an illness shows to the whole city.
 *
 * Stub: the character alone.
 */
export function perceive(state: GameState): PerceivedState {
  const day = state.time.day;
  const character = personById(state.persons, state.life.characterId);
  const city = character === undefined ? undefined : state.cities.find((candidate) => candidate.id === character.cityId);
  return {
    day,
    date: dateOf(day),
    characterId: character?.id ?? null,
    cap: state.life.cap,
    heirId: state.life.heirId,
    presumptiveHeirId: presumptiveHeir(state),
    stops: [...state.life.stops],
    city: city === undefined ? null : { id: city.id, name: city.name, inhabitants: inhabitantsOf(city) },
    familyIds: character === undefined ? [] : [character.id],
    notableIds: [],
    candidateIds: marriageCandidates(state),
    chronicle: state.chronicle.map((entry) => ({ day: entry.day, event: entry.event })),
    persons: character === undefined ? [] : [viewOf(character, day)],
  };
}
