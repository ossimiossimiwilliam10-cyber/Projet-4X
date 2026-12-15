import { produce } from 'immer';
import type { GameState, PlayerId, Visibility } from './contract';
import { line, tilesInRange } from './hex';
import { tileBlocksSight } from './rules/terrain';
import { unitTypeInfo } from './rules/units';

function hasLineOfSight(state: GameState, from: number, to: number): boolean {
  const route = line({ width: state.map.width, height: state.map.height }, from, to);
  return route.slice(1, -1).every((index) => {
    const tile = state.map.tiles[index];
    return tile !== undefined && !tileBlocksSight(tile.relief, tile.vegetation);
  });
}

export function calculateVisibility(state: GameState, playerId: PlayerId): Visibility[] {
  const player = state.players[playerId];
  if (player === undefined) return [];
  const visibility: Visibility[] = player.visibility.map((value) => value === 2 ? 1 : value);
  const reveal = (center: number, sight: number): void => {
    for (const target of tilesInRange({ width: state.map.width, height: state.map.height }, center, sight)) {
      if (!hasLineOfSight(state, center, target)) continue;
      visibility[target] = 2;
    }
  };
  for (const unit of state.units) {
    if (unit.owner === playerId) reveal(unit.tile, unitTypeInfo(unit.type).sight);
  }
  for (const city of state.cities) {
    if (city.owner === playerId) reveal(city.tile, 2);
  }
  return visibility;
}

export function updateVisibility(state: GameState): GameState {
  return produce(state, (draft) => {
    for (const player of draft.players) player.visibility = calculateVisibility(state, player.id);
  });
}

export function updatePlayerVisibility(state: GameState, playerId: PlayerId): GameState {
  return produce(state, (draft) => {
    const player = draft.players[playerId];
    if (player !== undefined) player.visibility = calculateVisibility(state, playerId);
  });
}
