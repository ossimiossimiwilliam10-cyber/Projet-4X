import type { Cap, EventKind } from '../contract';

// Records rather than arrays, so that tsc refuses a kind or a course forgotten here.
const EVENT_KIND_SET: Readonly<Record<EventKind, true>> = {
  Born: true, Died: true, FellIll: true, Recovered: true, Expecting: true, Married: true,
  ProposalAnswered: true, ComingOfAge: true, TraitGained: true, RenownMilestone: true,
  BecameNotable: true, LeftRecord: true, Succession: true, LineExtinct: true,
};
const CAP_SET: Readonly<Record<Cap, true>> = { quiet: true, family: true, health: true, renown: true };

/** Every kind of life event, in the contract's order. */
export const EVENT_KINDS = Object.keys(EVENT_KIND_SET) as readonly EventKind[];
/** Every course, in the contract's order. */
export const CAPS_LIST = Object.keys(CAP_SET) as readonly Cap[];

export function isEventKind(value: unknown): value is EventKind {
  return typeof value === 'string' && Object.hasOwn(EVENT_KIND_SET, value);
}

export function isCap(value: unknown): value is Cap {
  return typeof value === 'string' && Object.hasOwn(CAP_SET, value);
}
