import { produce } from 'immer';
import { applyCommand, runAiTurn } from '../commands';
import type { City, GameState, NewGameOptions } from '../contract';
import { DECOR, INHABITANTS_BY_SIZE, INHABITANTS_PAST_TABLE } from '../rules/decor';
import { newGame as newWorld } from '../state';

/**
 * The decor of a new life: an F2 world where the AI plays every people, the player's included,
 * for `turns` turns; then frozen (freezeDecor).
 */
export function growDecor(options: NewGameOptions, turns: number = DECOR.turns): GameState {
  let state = newWorld(options);
  for (let turn = 0; turn < turns; turn++) state = playDecorTurn(state);
  return freezeDecor(state);
}

/** One F2 turn of the decor: the AI plays every people, the player's included. */
export function playDecorTurn(world: GameState): GameState {
  const played = runAiTurn(world, 0).state;
  const ended = applyCommand(played, 0, { type: 'EndTurn' });
  if (!ended.ok) throw new Error(`The decor could not end turn ${played.turn}: ${ended.reason}`);
  return ended.state;
}

/**
 * Freezes an F2 world into a decor: its units leave (settlers, workers, scouts and soldiers have no
 * place in a life) and nothing is under way any more. Cities, borders and improvements stay.
 */
export function freezeDecor(world: GameState): GameState {
  return produce(world, (draft) => {
    draft.units = [];
    draft.currentPlayer = 0;
  });
}

/** How many people live in a city: the crowd, a number. */
export function inhabitantsOf(city: City): number {
  const size = Math.max(0, Math.floor(city.population));
  const last = INHABITANTS_BY_SIZE.length - 1;
  if (size <= last) return INHABITANTS_BY_SIZE[size] ?? 0;
  return (INHABITANTS_BY_SIZE[last] ?? 0) + (size - last) * INHABITANTS_PAST_TABLE;
}
