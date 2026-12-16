import type { ChronicleEntry, LifeState, Person, PersonId, TimeState } from '../contract';
import { DEFAULT_STOPS } from '../rules/life';

/** The slices of the life in a world with no life yet: a bare F2 world, or an old save. */
export function emptyLife(): {
  time: TimeState;
  persons: Person[];
  nextPersonId: PersonId;
  life: LifeState;
  chronicle: ChronicleEntry[];
} {
  return {
    time: { day: 0 },
    persons: [],
    nextPersonId: 1,
    life: { characterId: null, heirId: null, cap: 'quiet', stops: [...DEFAULT_STOPS] },
    chronicle: [],
  };
}
