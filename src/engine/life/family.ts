import type { Kinship, Person, PersonId } from '../contract';
import { personById } from './lookup';

/**
 * How everyone close to `egoId` is related to them, dead or alive: the family that the character
 * knows. People who are not in the map are 'none'. One pass per degree over the record: cheap
 * enough to run for every frame of the screen.
 *
 * 'spouse' covers the living spouse and every late spouse: the other parent of one of ego's children.
 * Siblings share at least one parent; nephews are children of a sibling.
 */
export function familyOf(persons: readonly Person[], egoId: PersonId): Map<PersonId, Kinship> {
  const family = new Map<PersonId, Kinship>();
  const ego = personById(persons, egoId);
  if (ego === undefined) return family;
  const note = (id: PersonId | null, kinship: Kinship) => {
    if (id !== null && id !== egoId && !family.has(id) && personById(persons, id) !== undefined) family.set(id, kinship);
  };
  family.set(egoId, 'self');
  note(ego.spouseId, 'spouse');

  const parents = [ego.fatherId, ego.motherId].filter((id): id is PersonId => id !== null);
  for (const id of parents) note(id, 'parent');
  for (const id of parents) {
    const parent = personById(persons, id);
    if (parent !== undefined) {
      note(parent.fatherId, 'grandparent');
      note(parent.motherId, 'grandparent');
    }
  }

  const children = new Set<PersonId>();
  const siblings = new Set<PersonId>();
  for (const person of persons) {
    if (person.id === egoId) continue;
    if (person.fatherId === egoId || person.motherId === egoId) {
      children.add(person.id);
      note(person.id, 'child');
      note(person.fatherId === egoId ? person.motherId : person.fatherId, 'spouse');
    } else if (
      (person.fatherId !== null && parents.includes(person.fatherId))
      || (person.motherId !== null && parents.includes(person.motherId))
    ) {
      siblings.add(person.id);
      note(person.id, 'sibling');
    }
  }
  for (const person of persons) {
    const fromChild = (person.fatherId !== null && children.has(person.fatherId))
      || (person.motherId !== null && children.has(person.motherId));
    if (fromChild) {
      note(person.id, 'grandchild');
      continue;
    }
    const fromSibling = (person.fatherId !== null && siblings.has(person.fatherId))
      || (person.motherId !== null && siblings.has(person.motherId));
    if (fromSibling) note(person.id, 'nephew');
  }
  return family;
}

/** How `otherId` is related to `egoId` ('none' if not close family). */
export function kinshipOf(persons: readonly Person[], egoId: PersonId, otherId: PersonId): Kinship {
  return familyOf(persons, egoId).get(otherId) ?? 'none';
}
