import { describe, expect, it } from 'vitest';
import { Visibility } from '../engine/contract';
import { doublure } from './doublure';

describe('doublure (temporary EngineApi)', () => {
  it('creates a valid new game and advances turns with EndTurn without mutating input', () => {
    const initial = doublure.newGame({
      seed: 123456,
      mapSize: 'small',
      opponents: 2,
    });

    expect(initial.turn).toBe(1);
    expect(initial.currentPlayer).toBe(0);
    expect(initial.map.width).toBe(60);
    expect(initial.map.height).toBe(38);
    expect(initial.players).toHaveLength(3);
    expect(initial.players[0]?.kind).toBe('human');
    expect(initial.units.filter((u) => u.owner === 0)).toHaveLength(3);

    const humanVis = initial.players[0]?.visibility ?? [];
    expect(humanVis.some((v) => v === Visibility.Visible)).toBe(true);
    expect(humanVis.some((v) => v === Visibility.Unknown)).toBe(true);

    const result = doublure.applyCommand(initial, 0, { type: 'EndTurn' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(initial.turn).toBe(1);
    expect(result.state.turn).toBe(2);
    expect(result.state.currentPlayer).toBe(0);
    expect(result.events.some((e) => e.type === 'TurnStarted' && e.turn === 2)).toBe(true);
  });

  it('generates varied terrain, relief, and vegetation on a standard map', () => {
    const state = doublure.newGame({
      seed: 424242,
      mapSize: 'standard',
      opponents: 3,
    });

    const terrains = new Set(state.map.tiles.map((t) => t.terrain));
    const reliefs = new Set(state.map.tiles.map((t) => t.relief));
    const vegetations = new Set(state.map.tiles.map((t) => t.vegetation));

    expect(terrains.has('ocean')).toBe(true);
    expect(terrains.has('coast')).toBe(true);
    expect(terrains.size).toBeGreaterThanOrEqual(5);
    expect(reliefs.has('hills')).toBe(true);
    expect(reliefs.has('mountains')).toBe(true);
    expect(vegetations.has('forest')).toBe(true);
  });

  it('founds a city with settlers and refuses invalid city founding commands', () => {
    const state = doublure.newGame({
      seed: 98765,
      mapSize: 'small',
      opponents: 1,
    });

    const militia = state.units.find((u) => u.owner === 0 && u.type === 'militia');
    expect(militia).toBeDefined();
    const badUnitRes = doublure.applyCommand(state, 0, {
      type: 'FoundCity',
      unitId: militia!.id,
    });
    expect(badUnitRes).toEqual({ ok: false, reason: 'CannotFoundCity' });

    const settlers = state.units.find((u) => u.owner === 0 && u.type === 'settlers');
    expect(settlers).toBeDefined();
    const legal = doublure.legalCommands(state, settlers!.id);
    expect(legal.some((c) => c.type === 'FoundCity')).toBe(true);

    const foundRes = doublure.applyCommand(state, 0, {
      type: 'FoundCity',
      unitId: settlers!.id,
    });
    expect(foundRes.ok).toBe(true);
    if (!foundRes.ok) return;

    expect(foundRes.state.cities.filter((c) => c.owner === 0)).toHaveLength(1);
    expect(foundRes.state.units.some((u) => u.id === settlers!.id)).toBe(false);
    expect(foundRes.state.map.tiles[settlers!.tile]?.owner).toBe(0);
  });

  it('serializes and deserializes states and refuses bad inputs', () => {
    const state = doublure.newGame({
      seed: 777,
      mapSize: 'small',
      opponents: 1,
    });

    const raw = doublure.serialize(state);
    const loaded = doublure.deserialize(raw);
    expect(loaded).toEqual({ ok: true, state });

    expect(doublure.deserialize('not-json')).toEqual({
      ok: false,
      reason: 'Unreadable',
    });

    const wrongVersionJson = JSON.stringify({ ...state, version: 99 });
    expect(doublure.deserialize(wrongVersionJson)).toEqual({
      ok: false,
      reason: 'WrongVersion',
      found: 99,
      expected: 1,
    });
  });
});
