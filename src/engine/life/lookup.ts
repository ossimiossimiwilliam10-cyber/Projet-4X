import type { Person, PersonId } from '../contract';

/**
 * The person with this id, or undefined if no one in the record has it (never born, or forgotten).
 * The record is sorted by id: a binary search, no index to keep in step.
 */
export function personById(persons: readonly Person[], id: PersonId | null): Person | undefined {
  if (id === null) return undefined;
  let low = 0;
  let high = persons.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    const person = persons[middle] as Person;
    if (person.id === id) return person;
    if (person.id < id) low = middle + 1;
    else high = middle - 1;
  }
  return undefined;
}

export function isAlive(person: Person): boolean {
  return person.deathDay === null;
}
