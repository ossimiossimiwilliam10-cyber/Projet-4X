import type { GameState, LifeEvent, LifeRefusal } from '../contract';

/** All that happened: what a rule that cannot be refused gives back. */
export interface Happenings {
  state: GameState;
  /** Everything that happened, to anyone: the character's knowledge sorts it afterwards. */
  events: LifeEvent[];
}

/** What one of the player's orders did, before the character's knowledge sorts the events. */
export type LifeStep = ({ ok: true } & Happenings) | { ok: false; reason: LifeRefusal };
