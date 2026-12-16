import { dateOf, nextBoundary } from '../calendar';
import type { CharacterChoice, DecorGrowth, GameState, LifeApi, LifeCommand, LifeResult, NewLifeOptions } from '../contract';
import { createCharacter, designateHeir, populateWorld, proposeMarriage, setCap } from '../people';
import { advanceDay, learn, perceive, setStops } from '../time';
import { DECOR } from '../rules/decor';
import { newGame as newWorld } from '../state';
import { freezeDecor, playDecorTurn } from './decor';
import type { LifeStep } from './step';

/**
 * Turns an F2 world into the decor of a life: frozen, peopled with its notables, and given the
 * player's character. Used by a new life and, on loading, by a world saved before F3.
 */
export function lifeFromWorld(world: GameState, choice: CharacterChoice = {}): GameState {
  return createCharacter(populateWorld(freezeDecor(world)), choice);
}

function startDecor(options: NewLifeOptions): DecorGrowth {
  const { character, ...worldOptions } = options;
  return { world: newWorld(worldOptions), turnsDone: 0, turnsTotal: DECOR.turns, character: character ?? {} };
}

function growDecor(growth: DecorGrowth): DecorGrowth {
  if (growth.turnsDone >= growth.turnsTotal) return growth;
  return { ...growth, world: playDecorTurn(growth.world), turnsDone: growth.turnsDone + 1 };
}

function finishDecor(growth: DecorGrowth): GameState {
  let current = growth;
  while (current.turnsDone < current.turnsTotal) current = growDecor(current);
  return lifeFromWorld(current.world, current.character);
}

function newGame(options: NewLifeOptions): GameState {
  return finishDecor(startDecor(options));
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
export const lifeEngine: LifeApi = { newGame, startDecor, growDecor, finishDecor, applyCommand, perceive, dateOf, nextBoundary };
