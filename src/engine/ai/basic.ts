import type { Command, GameState, TileIndex, Unit } from '../contract';
import { distance, tilesInRange } from '../hex';
import { reachableTiles } from '../pathfinding';
import { tileMoveCost } from '../rules/terrain';

function unseenNear(state: GameState, playerId: number, tile: TileIndex, radius: number): number {
  const player = state.players[playerId];
  if (player === undefined) return 0;
  return tilesInRange({ width: state.map.width, height: state.map.height }, tile, radius)
    .filter((index) => player.visibility[index] === 0).length;
}

function chooseScoutOrder(state: GameState, unit: Unit): Command {
  const candidates = reachableTiles(state, unit).filter((tile) => tile !== unit.tile);
  let best: { tile: number; score: number } | null = null;
  for (const tile of candidates) {
    const newSight = unseenNear(state, unit.owner, tile, 3);
    const frontier = unseenNear(state, unit.owner, tile, 1);
    const score = newSight + frontier * 3;
    if (best === null || score > best.score || (score === best.score && tile < best.tile)) best = { tile, score };
  }
  return best !== null && best.score > 0
    ? { type: 'MoveUnit', unitId: unit.id, to: best.tile }
    : { type: 'SkipUnit', unitId: unit.id };
}

function chooseSettlerOrder(state: GameState, unit: Unit): Command {
  const knownCities = state.cities.filter((city) => {
    const visibility = state.players[unit.owner]?.visibility[city.tile];
    return city.owner === unit.owner || visibility !== undefined && visibility > 0;
  });
  const legalSites = [unit.tile, ...reachableTiles(state, unit)].filter((tile) => {
    const ground = state.map.tiles[tile];
    const grid = { width: state.map.width, height: state.map.height };
    return ground !== undefined
      && tileMoveCost(ground.terrain, ground.relief, ground.vegetation) !== Number.POSITIVE_INFINITY
      && knownCities.every((city) => distance(grid, city.tile, tile) > 3);
  });
  if (legalSites.includes(unit.tile)) return { type: 'FoundCity', unitId: unit.id };
  const site = legalSites[0];
  if (site !== undefined) return { type: 'MoveUnit', unitId: unit.id, to: site };
  return { type: 'SkipUnit', unitId: unit.id };
}

export function chooseAiCommand(state: GameState, unit: Unit): Command {
  if (unit.type === 'settlers') return chooseSettlerOrder(state, unit);
  if (unit.type === 'scout') return chooseScoutOrder(state, unit);
  return { type: 'SkipUnit', unitId: unit.id };
}
