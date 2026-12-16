import { produce } from 'immer';
import type { GameState, NewGameOptions, Unit, UnitId, Visibility } from './contract';
import { chooseStartingPositions, generateMap } from './map/generate';
import { createRng, nextInt } from './rng';
import { PEOPLES } from './rules/peoples';
import { UNIT_RULES } from './rules/units';
import { updateVisibility } from './fog';
import { emptyLife } from './life/empty';

/**
 * 3 since F3: the life (time, persons, life, chronicle) beside the world. 2 was F2's world (tiles with
 * improvements, units with works, cities with their life), 1 F1's. `deserialize` upgrades 1 and 2.
 */
export const SAVE_VERSION = 3;

function shuffledPeople(seed: number): { indices: number[]; rng: number } {
  const indices = PEOPLES.map((_, index) => index);
  let rng = createRng(seed ^ 0x5f3759df);
  for (let index = indices.length - 1; index > 0; index--) {
    const [other, next] = nextInt(rng, 0, index + 1);
    [indices[index], indices[other]] = [indices[other] as number, indices[index] as number];
    rng = next;
  }
  return { indices, rng };
}

export function newGame(options: NewGameOptions): GameState {
  if (!Number.isInteger(options.opponents) || options.opponents < 1 || options.opponents > 4) {
    throw new RangeError('opponents must be an integer from 1 to 4');
  }
  const map = generateMap({ seed: options.seed, size: options.mapSize, landRatio: options.landRatio });
  const startingPositions = chooseStartingPositions(map, options.opponents + 1, options.seed);
  const { indices: peopleIndices, rng } = shuffledPeople(options.seed);
  const players = Array.from({ length: options.opponents + 1 }, (_, index) => {
    const people = PEOPLES[peopleIndices[index] as number];
    if (people === undefined) throw new Error('No unused people are available');
    return {
      id: index,
      kind: index === 0 ? 'human' as const : 'ai' as const,
      people: people.id,
      peopleName: people.name,
      visibility: new Array<Visibility>(map.tiles.length).fill(0),
      citiesFounded: 0,
    };
  });
  let nextUnitId: UnitId = 1;
  const units: Unit[] = [];
  for (let playerId = 0; playerId < players.length; playerId++) {
    const tile = startingPositions[playerId];
    if (tile === undefined) throw new Error('A player has no starting position');
    for (const type of ['settlers', 'scout', 'militia'] as const) {
      units.push({
        id: nextUnitId,
        type,
        owner: playerId,
        tile,
        movesLeft: UNIT_RULES[type].moves,
        destination: null,
        skipped: false,
        work: null,
      });
      nextUnitId++;
    }
  }
  const initial: GameState = {
    version: SAVE_VERSION,
    seed: options.seed,
    rng,
    turn: 1,
    currentPlayer: 0,
    map,
    players,
    units,
    cities: [],
    nextUnitId,
    nextCityId: 1,
    ...emptyLife(),
  };
  const withData = produce(initial, (draft) => {
    draft.map.tiles = draft.map.tiles.map((tile) => ({ ...tile }));
  });
  return updateVisibility(withData);
}
