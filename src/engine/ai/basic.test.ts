import { describe, expect, it } from 'vitest';
import { AI_RULES } from '../rules/ai';
import { cityReport, newCityFields } from '../cities';
import type { GameState } from '../contract';
import { neighbors } from '../hex';
import { findPath } from '../pathfinding';
import { makeState } from '../test-utils';
import { chooseAiCityCommand, chooseAiCommand } from './basic';

function addCity(state: GameState, tile: number, population = 1): GameState {
  const city = {
    id: state.nextCityId,
    owner: 0,
    name: 'Essai',
    tile,
    founded: state.turn,
    ...newCityFields(),
    population,
  };
  const center = state.map.tiles[tile];
  if (center !== undefined) center.owner = 0;
  state.cities.push(city);
  state.nextCityId++;
  return state;
}

describe('F2 AI decisions', () => {
  it('chooses settlers, workers, militia, then buildings as the empire needs them', () => {
    const state = addCity(makeState(), 30, 2);
    expect(chooseAiCityCommand(state, 1)).toEqual({
      type: 'SetProduction', cityId: 1, item: { kind: 'unit', unitType: 'settlers' },
    });

    const noPopulation = { ...state, cities: state.cities.map((city) => ({ ...city, population: 1 })) };
    expect(chooseAiCityCommand(noPopulation, 1)).toEqual({
      type: 'SetProduction', cityId: 1, item: { kind: 'unit', unitType: 'workers' },
    });

    const staffed = {
      ...state,
      cities: [...state.cities, { ...state.cities[0]!, id: 2, tile: 40 }],
      // Enough settlers on the way to reach the city target, so the city moves on to buildings.
      units: [...Array<'settlers'>(AI_RULES.settlerCityTarget - 2).fill('settlers'), 'workers', 'workers', 'militia', 'militia'].map((type, index) => ({
        id: index + 1,
        type: type as 'settlers' | 'workers' | 'militia',
        owner: 0,
        tile: 30 + index,
        movesLeft: 2,
        destination: null,
        skipped: false,
        work: null,
      })),
    };
    expect(chooseAiCityCommand(staffed, 1)).toEqual({
      type: 'SetProduction', cityId: 1, item: { kind: 'building', building: 'granary' },
    });
    const granary = { ...staffed, cities: staffed.cities.map((city) => ({ ...city, buildings: ['granary' as const] })) };
    expect(chooseAiCityCommand(granary, 1)).toEqual({
      type: 'SetProduction', cityId: 1, item: { kind: 'building', building: 'workshop' },
    });
  });

  it('settles immediately on a suitable known site', () => {
    const state = makeState();
    const settler = state.units[0];
    if (settler === undefined) throw new Error('Missing fixture settler');
    expect(chooseAiCommand(state, settler)).toEqual({ type: 'FoundCity', unitId: settler.id });
  });

  it('sends the scout to a known frontier beyond its immediate movement range', () => {
    const state = makeState({ width: 21, height: 7, units: [{ id: 1, type: 'scout', tile: 3 * 21 + 3 }] });
    const scout = state.units[0];
    if (scout === undefined) throw new Error('Missing fixture scout');
    const unknown = state.players[0]?.visibility;
    if (unknown === undefined) throw new Error('Missing fixture visibility');
    unknown[3 * 21 + 13] = 0;

    const command = chooseAiCommand(state, scout);
    expect(command).toMatchObject({ type: 'MoveUnit', unitId: scout.id });
    if (command.type !== 'MoveUnit') return;
    expect(findPath(state, scout, command.to)?.turns).toBeGreaterThan(1);
  });

  it('sends a worker to improve a city tile, clearing vegetation first', () => {
    const state = makeState({ units: [{ id: 1, type: 'settlers' }, { id: 2, type: 'workers' }] });
    const center = state.units[0]?.tile ?? 30;
    const around = neighbors(state.map, center);
    for (const tileIndex of around) {
      const tile = state.map.tiles[tileIndex];
      if (tile !== undefined) tile.owner = 0;
    }
    const worked = addCity(state, center, 2);
    const report = cityReport(worked, 1);
    const target = report?.workedTiles.find((tile) => tile !== center);
    if (target === undefined) throw new Error('Fixture city has no worked tile');
    const land = worked.map.tiles[target];
    const worker = worked.units.find((unit) => unit.id === 2);
    if (land === undefined || worker === undefined) throw new Error('Missing fixture work tile or worker');
    land.vegetation = 'forest';
    worker.tile = target;
    expect(chooseAiCommand(worked, worker)).toEqual({ type: 'StartWork', unitId: worker.id, work: 'clear' });
  });
});
