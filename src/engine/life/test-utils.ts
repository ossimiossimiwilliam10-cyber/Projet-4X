import type { DomainId, GameState, Person, PersonId } from '../contract';
import { makeState } from '../test-utils';
import { DAYS_PER_YEAR } from '../rules/calendar';
import { produce } from 'immer';

const ZERO_SKILLS: Record<DomainId, number> = {
  politics: 0, science: 0, military: 0, commerce: 0, medicine: 0, arts: 0, crafts: 0,
};
const EVEN_APTITUDES: Record<DomainId, number> = {
  politics: 1, science: 1, military: 1, commerce: 1, medicine: 1, arts: 1, crafts: 1,
};

/**
 * A valid person for a test: a woman of 30 on day 0, in city 1, unmarried, no parents known,
 * average in everything. Give the fields that matter to the test.
 */
export function testPerson(fields: Partial<Person> & { id: PersonId }): Person {
  const birthDay = fields.birthDay ?? -30 * DAYS_PER_YEAR;
  return {
    givenName: `Personne ${fields.id}`,
    familyName: 'Essai',
    sex: 'female',
    peopleId: 'aveloriens',
    birthDay,
    deathDay: null,
    deathCause: null,
    cityId: 1,
    fatherId: null,
    motherId: null,
    spouseId: null,
    notable: false,
    domain: 'crafts',
    aptitudes: { ...EVEN_APTITUDES },
    skills: { ...ZERO_SKILLS },
    renown: 5,
    temperament: { probity: 0, composure: 0, drive: 0, concord: 0, discipline: 0, curiosity: 0 },
    traits: [],
    health: {
      vitality: 1,
      illness: null,
      immuneUntil: { childFever: birthDay, fever: birthDay, winterCough: birthDay, flux: birthDay, wound: birthDay },
      pregnancy: null,
      lastDelivery: null,
    },
    ...fields,
  };
}

/**
 * A small frozen world for the tests of a life: two cities (1 of player 0, 2 of player 1), no
 * units, the persons given (sorted by id) and the character.
 */
export function lifeTestState(options: {
  readonly persons?: readonly Person[];
  readonly characterId?: PersonId | null;
  readonly day?: number;
  readonly seed?: number;
} = {}): GameState {
  const world = makeState({ units: [] });
  const persons = [...(options.persons ?? [])].sort((a, b) => a.id - b.id);
  return produce(world, (draft) => {
    draft.seed = options.seed ?? 1;
    draft.cities = [
      {
        id: 1, owner: 0, name: 'Aubéclat', tile: 10, founded: 1, population: 6, foodStored: 0, productionStored: 0,
        borderProgress: 0, focus: 'balanced', buildings: [], producing: null,
      },
      {
        id: 2, owner: 1, name: 'Brumelac', tile: 50, founded: 1, population: 3, foodStored: 0, productionStored: 0,
        borderProgress: 0, focus: 'balanced', buildings: [], producing: null,
      },
    ];
    draft.nextCityId = 3;
    draft.time.day = options.day ?? 0;
    draft.persons = persons;
    draft.nextPersonId = persons.reduce((max, person) => Math.max(max, person.id), 0) + 1;
    draft.life.characterId = options.characterId === undefined ? (persons[0]?.id ?? null) : options.characterId;
  });
}
