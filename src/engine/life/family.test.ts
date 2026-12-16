import { describe, expect, it } from 'vitest';
import { familyOf, kinshipOf } from './family';
import { testPerson } from './test-utils';

// Three generations around person 10 (the ego):
//   1 + 2 -> 10, 11 (siblings) ; 3 + 4 -> 2 (grandparents through the mother)
//   10 + 20 (spouse) -> 30 ; 10 + 21 (late spouse) -> 31 ; 30 -> 40 (grandchild) ; 11 -> 41 (nephew)
//   99 is a stranger ; 12 is a half-sibling (same father, another mother 5)
const persons = [
  testPerson({ id: 1, sex: 'male' }),
  testPerson({ id: 2, fatherId: 4, motherId: 3 }),
  testPerson({ id: 3 }),
  testPerson({ id: 4, sex: 'male' }),
  testPerson({ id: 5 }),
  testPerson({ id: 10, sex: 'male', fatherId: 1, motherId: 2, spouseId: 20 }),
  testPerson({ id: 11, fatherId: 1, motherId: 2 }),
  testPerson({ id: 12, sex: 'male', fatherId: 1, motherId: 5 }),
  testPerson({ id: 20, spouseId: 10 }),
  testPerson({ id: 21, deathDay: -100, deathCause: 'childbirth' }),
  testPerson({ id: 30, fatherId: 10, motherId: 20 }),
  testPerson({ id: 31, sex: 'male', fatherId: 10, motherId: 21 }),
  testPerson({ id: 40, motherId: 30 }),
  testPerson({ id: 41, motherId: 11 }),
  testPerson({ id: 99 }),
];

describe('la famille du personnage', () => {
  it('nomme chaque proche, vivant ou mort, et personne d’autre', () => {
    const family = familyOf(persons, 10);
    expect(Object.fromEntries(family)).toEqual({
      10: 'self',
      20: 'spouse',
      21: 'spouse',
      1: 'parent',
      2: 'parent',
      3: 'grandparent',
      4: 'grandparent',
      11: 'sibling',
      12: 'sibling',
      30: 'child',
      31: 'child',
      40: 'grandchild',
      41: 'nephew',
    });
    expect(kinshipOf(persons, 10, 99)).toBe('none');
    expect(kinshipOf(persons, 10, 5)).toBe('none');
  });

  it('voit la famille depuis chacun : l’enfant de 10 a pour grand-parent le père de 10', () => {
    expect(kinshipOf(persons, 30, 1)).toBe('grandparent');
    expect(kinshipOf(persons, 30, 31)).toBe('sibling');
    expect(kinshipOf(persons, 41, 11)).toBe('parent');
  });

  it('ignore les identifiants absents du registre, sans erreur', () => {
    const forgotten = persons.filter((person) => person.id !== 1 && person.id !== 3);
    const family = familyOf(forgotten, 10);
    expect(family.has(1)).toBe(false);
    expect(family.get(4)).toBe('grandparent');
    expect(family.get(11)).toBe('sibling');
    expect(familyOf(forgotten, 1).size).toBe(0);
  });
});
