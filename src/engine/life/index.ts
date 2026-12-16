import { dateOf, nextBoundary } from '../calendar';
import type { CharacterChoice, GameState, LifeApi, LifeCommand, LifeResult, NewLifeOptions } from '../contract';
import { createCharacter, designateHeir, populateWorld, proposeMarriage, setCap } from '../people';
import { advanceDay, learn, perceive, setStops } from '../time';
import { freezeDecor, growDecor } from './decor';
import type { LifeStep } from './step';

/**
 * Turns an F2 world into the decor of a life: frozen, peopled with its notables, and given the
 * player's character. Used by a new life and, on loading, by a world saved before F3.
 */
export function lifeFromWorld(world: GameState, choice: CharacterChoice = {}): GameState {
  return createCharacter(populateWorld(freezeDecor(world)), choice);
}

function newGame(options: NewLifeOptions): GameState {
  const { character, ...worldOptions } = options;
  return lifeFromWorld(growDecor(worldOptions), character ?? {});
}

function step(state: GameState, command: LifeCommand): LifeStep {
  switch (command.type) {
    case 'AdvanceDay':
      return advanceDay(state);
    case 'SetCap':
      return setCap(state, command.cap);
    case 'ProposeMarriage':
      return proposeMarriage(state, command.personId);
    case 'DesignateHeir':
      return designateHeir(state, command.personId);
    case 'SetStops':
      return setStops(state, command.stops);
  }
}

function applyCommand(state: GameState, command: LifeCommand): LifeResult {
  if (state.life.characterId === null) return { ok: false, reason: 'NoCharacter' };
  const result = step(state, command);
  if (!result.ok) return result;
  const known = learn(state, result.state, result.events);
  return { ok: true, state: known.state, events: known.learned, stop: known.stop };
}

/** The life, for the screen (contract.ts, LifeApi). */
export const lifeEngine: LifeApi = { newGame, applyCommand, perceive, dateOf, nextBoundary };
