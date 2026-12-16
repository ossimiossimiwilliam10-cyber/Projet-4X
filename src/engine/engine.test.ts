/// <reference types="node" />
import { hrtime } from 'node:process';
import { describe, expect, it } from 'vitest';
import type { GameState, TileIndex } from './contract';
import { applyCommand, findPathForUnit, legalCommands, reachableTiles, unitsAwaitingOrders } from './commands';
import { calculateVisibility, updateVisibility } from './fog';
import { distance, toIndex } from './hex';
import { engine } from './index';
import { findPath } from './pathfinding';
import { deserialize, serialize } from './save';
import { tileBlocksSight, tileMoveCost } from './rules/terrain';
import { UNIT_RULES } from './rules/units';
import { SAVE_VERSION } from './state';
import { makeState } from './test-utils';
import { chooseAiCommand } from './ai/basic';
import { PEOPLES } from './rules/peoples';
import { newCityFields } from './cities';

function tileAt(state: GameState, col: number, row: number): TileIndex {
  const index = toIndex(state.map, col, row);
  if (index === null) throw new Error('Tile is outside the fixture map');
  return index;
}

function expectRefusal(result: ReturnType<typeof applyCommand>, reason: string): void {
  expect(result).toEqual({ ok: false, reason });
}

describe('terrain and unit rules', () => {
  it('stores movement and sight rules in data tables', () => {
    expect(tileMoveCost('grassland', 'flat', 'none')).toBe(1);
    expect(tileMoveCost('plains', 'hills', 'none')).toBe(2);
    expect(tileMoveCost('grassland', 'flat', 'forest')).toBe(2);
    expect(tileMoveCost('grassland', 'flat', 'jungle')).toBe(2);
    expect(tileMoveCost('grassland', 'flat', 'marsh')).toBe(2);
    expect(tileMoveCost('grassland', 'mountains', 'none')).toBe(Number.POSITIVE_INFINITY);
    expect(tileMoveCost('coast', 'flat', 'none')).toBe(Number.POSITIVE_INFINITY);
    expect(tileBlocksSight('mountains', 'none')).toBe(true);
    expect(tileBlocksSight('flat', 'forest')).toBe(true);
    expect(tileBlocksSight('flat', 'jungle')).toBe(true);
    expect(tileBlocksSight('flat', 'marsh')).toBe(false);
    expect(UNIT_RULES).toEqual({
      settlers: { moves: 2, sight: 2, foundsCity: true, doesWork: false, cost: 35, populationCost: 1 },
      scout: { moves: 3, sight: 3, foundsCity: false, doesWork: false, cost: 15, populationCost: 0 },
      militia: { moves: 2, sight: 2, foundsCity: false, doesWork: false, cost: 20, populationCost: 0 },
      workers: { moves: 2, sight: 2, foundsCity: false, doesWork: true, cost: 25, populationCost: 0 },
    });
  });
});

describe('pathfinding', () => {
  it('uses the least-cost route and avoids costly terrain when useful', () => {
    const state = makeState({ width: 9, height: 7, units: [{ id: 1, tile: 3 * 9 + 2 }] });
    const expensive = state.map.tiles[tileAt(state, 3, 3)];
    if (expensive === undefined) throw new Error('Missing fixture tile');
    expensive.vegetation = 'forest';
    expensive.relief = 'hills';
    const plan = findPath(state, state.units[0] as NonNullable<typeof state.units[0]>, tileAt(state, 4, 3));
    expect(plan).not.toBeNull();
    expect(plan?.tiles).not.toContain(tileAt(state, 3, 3));
    const cost = plan?.tiles.reduce((total, index) => {
      const tile = state.map.tiles[index];
      return tile === undefined ? total : total + tileMoveCost(tile.terrain, tile.relief, tile.vegetation);
    }, 0);
    expect(cost).toBe(3);
  });

  it('wraps around the map and assigns the turn each tile is reached', () => {
    const seam = makeState({ width: 9, height: 7, units: [{ id: 1, tile: tileAt(makeState({ width: 9, height: 7 }), 0, 3) }] });
    const seamPlan = findPath(seam, seam.units[0] as NonNullable<typeof seam.units[0]>, tileAt(seam, 8, 3));
    expect(seamPlan?.tiles).toEqual([tileAt(seam, 8, 3)]);
    expect(distance(seam.map, seam.units[0]?.tile ?? 0, tileAt(seam, 8, 3))).toBe(1);

    const state = makeState({ width: 9, height: 7, units: [{ id: 1, tile: tileAt(makeState({ width: 9, height: 7 }), 2, 3) }] });
    const plan = findPath(state, state.units[0] as NonNullable<typeof state.units[0]>, tileAt(state, 5, 3));
    expect(plan?.tiles).toHaveLength(3);
    expect(plan?.turnAt).toEqual([1, 1, 2]);
    expect(plan?.turns).toBe(2);
  });

  it('does not cross mountains or unexplored tiles and permits a final expensive step', () => {
    const state = makeState({ units: [{ id: 1, movesLeft: 1 }] });
    const unit = state.units[0];
    if (unit === undefined) throw new Error('Missing fixture unit');
    const mountain = tileAt(state, 4, 3);
    const mountainTile = state.map.tiles[mountain];
    if (mountainTile === undefined) throw new Error('Missing fixture tile');
    mountainTile.relief = 'mountains';
    expect(findPath(state, unit, mountain)).toBeNull();
    const forest = state.map.tiles[tileAt(state, 4, 4)];
    if (forest === undefined) throw new Error('Missing fixture tile');
    forest.vegetation = 'forest';
    expect(reachableTiles(state, unit.id)).toContain(tileAt(state, 4, 4));

    const hidden = makeState({ allVisible: false });
    const hiddenUnit = hidden.units[0];
    if (hiddenUnit === undefined) throw new Error('Missing fixture unit');
    expect(findPath(hidden, hiddenUnit, tileAt(hidden, 4, 3))).toBeNull();
  });

  it('exposes the contract reads for reachability and path plans', () => {
    const state = makeState();
    const unit = state.units[0];
    if (unit === undefined) throw new Error('Missing fixture unit');
    expect(findPathForUnit(state, unit.id, tileAt(state, 4, 3))?.tiles).toEqual([tileAt(state, 4, 3)]);
    expect(reachableTiles(state, unit.id)).toContain(tileAt(state, 4, 3));
    expect(legalCommands(state, unit.id)).toContainEqual({ type: 'FoundCity', unitId: unit.id });
    expect(legalCommands(state, unit.id)).toContainEqual({ type: 'SkipUnit', unitId: unit.id });
    expect(unitsAwaitingOrders(state, 0)).toEqual([unit.id]);
  });

  it('reaches exactly the tiles the movement points allow this turn', () => {
    // Two points on open flat land: the 18 tiles one or two steps away, and nothing beyond.
    const centre = 5 * 15 + 7;
    const open = makeState({ width: 15, height: 11, units: [{ id: 1, type: 'militia', tile: centre, movesLeft: 2 }] });
    const reach = reachableTiles(open, 1);
    expect(reach).toHaveLength(18);
    for (const tile of reach) {
      expect(distance(open.map, centre, tile)).toBeLessThanOrEqual(2);
      expect(findPathForUnit(open, 1, tile)?.turns).toBe(1);
    }

    // One point left: a costly neighbour can still be entered, but nothing past it.
    const tired = makeState({ units: [{ id: 1, movesLeft: 1 }] });
    const hills = tired.map.tiles[tileAt(tired, 4, 3)];
    if (hills === undefined) throw new Error('Missing fixture tile');
    hills.relief = 'hills';
    const tiredReach = reachableTiles(tired, 1);
    expect(tiredReach).toContain(tileAt(tired, 4, 3));
    expect(tiredReach).not.toContain(tileAt(tired, 5, 3));
    expect(tiredReach).toHaveLength(6);
  });
});

describe('visibility', () => {
  it('reveals tiles within sight, keeps old discoveries, and hides beyond blockers', () => {
    const state = makeState({ width: 9, height: 7, allVisible: false, units: [{ id: 1, tile: 3 * 9 + 4 }] });
    const blockerIndex = tileAt(state, 5, 3);
    const blocker = state.map.tiles[blockerIndex];
    if (blocker === undefined) throw new Error('Missing fixture tile');
    blocker.relief = 'mountains';
    const visibility = calculateVisibility(state, 0);
    expect(visibility[blockerIndex]).toBe(2);
    expect(visibility[tileAt(state, 6, 3)]).toBe(0);
    expect(visibility[tileAt(state, 4, 3)]).toBe(2);

    const knownState = structuredClone(state);
    const observer = knownState.players[0];
    if (observer === undefined) throw new Error('Missing fixture player');
    observer.visibility = visibility;
    const moved = knownState;
    const unit = moved.units[0];
    if (unit === undefined) throw new Error('Missing fixture unit');
    unit.tile = tileAt(moved, 1, 3);
    const updated = updateVisibility(moved);
    expect(updated.players[0]?.visibility[tileAt(updated, 4, 3)]).toBe(1);
    expect(updated.players[0]?.visibility[tileAt(updated, 1, 3)]).toBe(2);
  });
});

describe('command validation and effects', () => {
  it('has a test for every refusal reason in the contract', () => {
    const state = makeState();
    expectRefusal(applyCommand(state, 1, { type: 'EndTurn' }), 'NotYourTurn');
    expectRefusal(applyCommand(state, 0, { type: 'SkipUnit', unitId: 99 }), 'UnknownUnit');
    const foreign = makeState({ units: [{ id: 1 }, { id: 2, owner: 1 }] });
    expectRefusal(applyCommand(foreign, 0, { type: 'SkipUnit', unitId: 2 }), 'NotYourUnit');
    expectRefusal(applyCommand(makeState({ units: [{ id: 1, movesLeft: 0 }] }), 0, { type: 'SkipUnit', unitId: 1 }), 'NoMovesLeft');
    expectRefusal(applyCommand(state, 0, { type: 'MoveUnit', unitId: 1, to: state.map.tiles.length }), 'InvalidTile');

    const blocked = makeState();
    const mountain = blocked.map.tiles[tileAt(blocked, 4, 3)];
    if (mountain === undefined) throw new Error('Missing fixture tile');
    mountain.relief = 'mountains';
    expectRefusal(applyCommand(blocked, 0, { type: 'MoveUnit', unitId: 1, to: tileAt(blocked, 4, 3) }), 'Unreachable');
    expectRefusal(applyCommand(makeState({ allVisible: false }), 0, { type: 'MoveUnit', unitId: 1, to: tileAt(state, 4, 3) }), 'Unreachable');

    const occupied = makeState({ units: [{ id: 1 }, { id: 2, owner: 1, tile: tileAt(makeState(), 4, 3) }] });
    expectRefusal(applyCommand(occupied, 0, { type: 'MoveUnit', unitId: 1, to: tileAt(occupied, 4, 3) }), 'TileOccupied');
    expectRefusal(applyCommand(makeState({ units: [{ id: 1, type: 'scout' }] }), 0, { type: 'FoundCity', unitId: 1 }), 'CannotFoundCity');

    const badSite = makeState();
    const badSiteUnit = badSite.units[0];
    const badSiteTile = badSiteUnit === undefined ? undefined : badSite.map.tiles[badSiteUnit.tile];
    if (badSiteTile === undefined) throw new Error('Missing fixture tile');
    badSiteTile.relief = 'mountains';
    expectRefusal(applyCommand(badSite, 0, { type: 'FoundCity', unitId: 1 }), 'BadCitySite');

    const close = makeState();
    close.cities.push({ id: 1, owner: 1, name: 'Riveclaire', tile: tileAt(close, 4, 3), founded: 1, ...newCityFields() });
    expectRefusal(applyCommand(close, 0, { type: 'FoundCity', unitId: 1 }), 'TooCloseToCity');
  });

  it('moves over several turns, resumes the route, and emits events', () => {
    const state = makeState({ units: [{ id: 1, tile: tileAt(makeState(), 3, 3) }] });
    const destination = tileAt(state, 6, 3);
    const moved = applyCommand(state, 0, { type: 'MoveUnit', unitId: 1, to: destination });
    expect(moved.ok).toBe(true);
    if (!moved.ok) return;
    expect(moved.state.units[0]?.destination).toBe(destination);
    expect(moved.events[0]).toMatchObject({ type: 'UnitMoved' });
    const nextTurn = applyCommand(moved.state, 0, { type: 'EndTurn' });
    expect(nextTurn.ok).toBe(true);
    if (!nextTurn.ok) return;
    expect(nextTurn.state.units[0]?.tile).toBe(destination);
    expect(nextTurn.state.units[0]?.destination).toBeNull();
    expect(nextTurn.events.some((event) => event.type === 'TurnStarted')).toBe(true);
  });

  it('finds a new route when a multi-turn path becomes blocked', () => {
    const state = makeState({ units: [{ id: 1, tile: tileAt(makeState(), 3, 3) }] });
    const destination = tileAt(state, 7, 3);
    const started = applyCommand(state, 0, { type: 'MoveUnit', unitId: 1, to: destination });
    expect(started.ok).toBe(true);
    if (!started.ok) return;
    expect(started.state.units[0]?.tile).toBe(tileAt(state, 5, 3));
    const blockedState = structuredClone(started.state);
    const blocker = blockedState.map.tiles[tileAt(state, 6, 3)];
    if (blocker === undefined) throw new Error('Missing fixture tile');
    blocker.relief = 'mountains';
    const nextTurn = applyCommand(blockedState, 0, { type: 'EndTurn' });
    expect(nextTurn.ok).toBe(true);
    if (!nextTurn.ok) return;
    expect(nextTurn.state.units[0]?.tile).not.toBe(tileAt(state, 5, 3));
    expect(nextTurn.state.units[0]?.destination).toBe(destination);
    expect(nextTurn.events).not.toContainEqual({ type: 'MoveInterrupted', player: 0, unitId: 1 });
    const arrived = applyCommand(nextTurn.state, 0, { type: 'EndTurn' });
    expect(arrived.ok).toBe(true);
    if (!arrived.ok) return;
    expect(arrived.state.units[0]?.tile).toBe(destination);
    expect(arrived.state.units[0]?.destination).toBeNull();
  });

  it('interrupts a route at an unseen foreign unit without counting it as visible', () => {
    const state = makeState({ units: [{ id: 1 }, { id: 2, owner: 1, tile: tileAt(makeState(), 4, 3) }] });
    const hiddenUnitTile = tileAt(state, 4, 3);
    const human = state.players[0];
    if (human === undefined) throw new Error('Missing fixture player');
    human.visibility[hiddenUnitTile] = 1;
    const result = applyCommand(state, 0, { type: 'MoveUnit', unitId: 1, to: tileAt(state, 5, 3) });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.events).toContainEqual({ type: 'MoveInterrupted', player: 0, unitId: 1 });
    expect(result.state.units[0]?.tile).toBe(tileAt(state, 3, 3));
  });

  it('founding claims unowned nearby tiles and removes the settlers', () => {
    const state = makeState();
    const center = state.units[0]?.tile ?? 0;
    const alreadyOwned = state.map.tiles[tileAt(state, 4, 3)];
    if (alreadyOwned === undefined) throw new Error('Missing fixture tile');
    alreadyOwned.owner = 1;
    const result = applyCommand(state, 0, { type: 'FoundCity', unitId: 1 });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.units).toHaveLength(0);
    expect(result.state.cities).toEqual([{ id: 1, owner: 0, name: 'Aubéclat', tile: center, founded: 1, ...newCityFields() }]);
    expect(result.state.map.tiles.filter((tile) => tile.owner === 0)).toHaveLength(6);
    expect(result.state.map.tiles[tileAt(state, 4, 3)]?.owner).toBe(1);
    expect(result.events).toEqual([{ type: 'CityFounded', player: 0, cityId: 1 }]);
  });

  it('passes a unit and restores its movement next turn', () => {
    const state = makeState();
    const skipped = applyCommand(state, 0, { type: 'SkipUnit', unitId: 1 });
    expect(skipped.ok).toBe(true);
    if (!skipped.ok) return;
    expect(skipped.state.units[0]?.skipped).toBe(true);
    expect(skipped.state.units[0]?.movesLeft).toBe(0);
    const next = applyCommand(skipped.state, 0, { type: 'EndTurn' });
    expect(next.ok).toBe(true);
    if (!next.ok) return;
    expect(next.state.units[0]?.skipped).toBe(false);
    expect(next.state.units[0]?.movesLeft).toBe(2);
  });
});

describe('new games and saves', () => {
  it('creates five distinct peoples and three starting units per player', () => {
    const state = engine.newGame({ seed: 777, mapSize: 'small', opponents: 4 });
    expect(state.players).toHaveLength(5);
    expect(new Set(state.players.map((player) => player.people)).size).toBe(5);
    expect(state.units).toHaveLength(15);
    expect(PEOPLES).toHaveLength(8);
    expect(PEOPLES.every((people) => people.cityNames.length >= 15)).toBe(true);
    for (const player of state.players) {
      expect(state.units.filter((unit) => unit.owner === player.id).map((unit) => unit.type)).toEqual(['settlers', 'scout', 'militia']);
      expect(player.visibility.some((visibility) => visibility === 2)).toBe(true);
    }
    for (let left = 0; left < state.players.length; left++) {
      const leftUnit = state.units.find((unit) => unit.owner === left);
      if (leftUnit === undefined) throw new Error('Missing starting unit');
      for (let right = left + 1; right < state.players.length; right++) {
        const rightUnit = state.units.find((unit) => unit.owner === right);
        if (rightUnit === undefined) throw new Error('Missing starting unit');
        expect(distance(state.map, leftUnit.tile, rightUnit.tile)).toBeGreaterThan(7);
      }
    }
  });

  it('gives AI capitals on the first turn and uses a French fallback city name', () => {
    const initial = engine.newGame({ seed: 777, mapSize: 'small', opponents: 4 });
    const ended = engine.applyCommand(initial, 0, { type: 'EndTurn' });
    expect(ended.ok).toBe(true);
    if (!ended.ok) return;
    expect(ended.state.cities.filter((city) => city.owner !== 0)).toHaveLength(4);

    const state = makeState();
    const human = state.players[0];
    if (human === undefined) throw new Error('Missing fixture player');
    human.citiesFounded = 15;
    const founded = applyCommand(state, 0, { type: 'FoundCity', unitId: 1 });
    expect(founded.ok && founded.state.cities[0]?.name).toBe('Avéloriens 16');
  });

  it('round-trips JSON exactly and distinguishes bad text from a wrong version', () => {
    const state = engine.newGame({ seed: 5, mapSize: 'small', opponents: 1 });
    const text = serialize(state);
    const restored = deserialize(text);
    expect(restored).toEqual({ ok: true, state: JSON.parse(text) as GameState });
    if (restored.ok) expect(serialize(restored.state)).toBe(text);
    expect(deserialize('{')).toEqual({ ok: false, reason: 'Unreadable' });
    expect(deserialize('{"version":99}')).toEqual({ ok: false, reason: 'WrongVersion', found: 99, expected: SAVE_VERSION });
    expect(deserialize('{"version":2,"map":[]}')).toEqual({ ok: false, reason: 'Unreadable' });
    expect(deserialize('{"version":1,"map":[]}')).toEqual({ ok: false, reason: 'Unreadable' });
  });

  it('exports the complete typed contract and is deterministic under the same orders', () => {
    const play = (): GameState => {
      let state = engine.newGame({ seed: 87, mapSize: 'small', opponents: 2 });
      for (let turn = 0; turn < 8; turn++) {
        for (const unitId of [...engine.unitsAwaitingOrders(state, 0)]) {
          const skipped = engine.applyCommand(state, 0, { type: 'SkipUnit', unitId });
          if (!skipped.ok) throw new Error(`Unexpected refusal: ${skipped.reason}`);
          state = skipped.state;
        }
        const ended = engine.applyCommand(state, 0, { type: 'EndTurn' });
        if (!ended.ok) throw new Error(`Unexpected refusal: ${ended.reason}`);
        state = ended.state;
      }
      return state;
    };
    expect(serialize(play())).toBe(serialize(play()));
  });

  it('lets the same AI play player 0 for 200 turns and measures EndTurn time', () => {
    let state = engine.newGame({ seed: 610_2026, mapSize: 'large', opponents: 4 });
    const samples: number[] = [];
    for (let turn = 0; turn < 200; turn++) {
      for (const unitId of [...engine.unitsAwaitingOrders(state, 0)]) {
        const unit = state.units.find((candidate) => candidate.id === unitId);
        if (unit === undefined) throw new Error('Waiting unit vanished');
        const result = engine.applyCommand(state, 0, chooseAiCommand(state, unit));
        if (!result.ok) throw new Error(`Player 0 AI order refused: ${result.reason}`);
        state = result.state;
      }
      const start = hrtime.bigint();
      const result = engine.applyCommand(state, 0, { type: 'EndTurn' });
      const elapsed = Number(hrtime.bigint() - start) / 1_000_000;
      samples.push(elapsed);
      if (!result.ok) throw new Error(`EndTurn refused: ${result.reason}`);
      state = result.state;
      expect(state.currentPlayer).toBe(0);
      expect(state.turn).toBe(turn + 2);
    }
    const mean = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    const longest = Math.max(...samples);
    console.info(`Mesure EndTurn (200 tours, grande carte, 4 IA) : moyenne ${mean.toFixed(2)} ms, maximum ${longest.toFixed(2)} ms`);
    // The budget is 100 ms a turn on William's PC. The mean holds it with a wide margin; a single
    // turn can spike when the other test files run alongside, so the longest one only guards
    // against a real regression.
    expect(mean).toBeLessThan(100);
    expect(longest).toBeLessThan(500);
  }, 30_000);
});
