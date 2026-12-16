import { describe, expect, it } from 'vitest';
import { lifeEngine, lifeFromWorld } from './index';
import { freezeDecor, growDecor, inhabitantsOf } from './decor';
import { personById } from './lookup';
import { lifeTestState, testPerson } from './test-utils';
import { newGame as newWorld } from '../state';
import { DEFAULT_STOPS } from '../rules/life';
import { INHABITANTS_BY_SIZE, INHABITANTS_PAST_TABLE } from '../rules/decor';

describe('le squelette d’une vie', () => {
  it('fait pousser le décor par l’IA, pour chaque peuple, puis le gèle sans une unité', () => {
    const decor = growDecor({ seed: 7, mapSize: 'small', opponents: 1 }, 12);
    expect(decor.turn).toBe(13);
    expect(decor.units).toEqual([]);
    expect(decor.cities.some((city) => city.owner === 0)).toBe(true);
    expect(decor.cities.some((city) => city.owner === 1)).toBe(true);
    expect(decor.persons).toEqual([]);
  });

  it('donne une vie à un monde : un personnage dans une ville du joueur', () => {
    const state = lifeFromWorld(growDecor({ seed: 7, mapSize: 'small', opponents: 1 }, 12), { sex: 'male', domain: 'science' });
    const character = personById(state.persons, state.life.characterId);
    expect(character).toBeDefined();
    expect(character?.sex).toBe('male');
    expect(character?.domain).toBe('science');
    expect(state.cities.find((city) => city.id === character?.cityId)?.owner).toBe(0);
    expect(state.life.stops).toEqual([...DEFAULT_STOPS]);
  });

  it('passe un jour par ordre et refuse tout quand il n’y a plus de personnage', () => {
    const state = lifeTestState({ persons: [testPerson({ id: 1 })] });
    const result = lifeEngine.applyCommand(state, { type: 'AdvanceDay' });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.state.time.day).toBe(1);
    expect(state.time.day).toBe(0);

    const extinct = lifeTestState({ persons: [testPerson({ id: 1, deathDay: 0 })], characterId: null });
    expect(lifeEngine.applyCommand(extinct, { type: 'AdvanceDay' })).toEqual({ ok: false, reason: 'NoCharacter' });
  });

  it('change le cap et les arrêts, et refuse ce qui n’existe pas', () => {
    const state = lifeTestState({ persons: [testPerson({ id: 1 })] });
    const cap = lifeEngine.applyCommand(state, { type: 'SetCap', cap: 'family' });
    expect(cap.ok && cap.state.life.cap).toBe('family');
    const stops = lifeEngine.applyCommand(state, { type: 'SetStops', stops: ['Died'] });
    expect(stops.ok && stops.state.life.stops).toEqual(['Died']);
    expect(lifeEngine.applyCommand(state, { type: 'SetStops', stops: ['Died', 'Died'] })).toEqual({ ok: false, reason: 'InvalidStops' });
    // A command from outside TypeScript (a save, a bug) is judged too.
    const unknownCap = JSON.parse('{"type":"SetCap","cap":"glory"}') as Parameters<typeof lifeEngine.applyCommand>[1];
    expect(lifeEngine.applyCommand(state, unknownCap)).toEqual({ ok: false, reason: 'InvalidCap' });
  });

  it('compte les habitants d’une ville selon sa taille de F2', () => {
    const base = lifeTestState().cities[0];
    if (base === undefined) throw new Error('The test world has a city');
    expect(inhabitantsOf({ ...base, population: 1 })).toBe(INHABITANTS_BY_SIZE[1]);
    const last = INHABITANTS_BY_SIZE.length - 1;
    expect(inhabitantsOf({ ...base, population: last + 2 })).toBe((INHABITANTS_BY_SIZE[last] ?? 0) + 2 * INHABITANTS_PAST_TABLE);
  });

  it('gèle un monde sans toucher à ses villes', () => {
    const world = newWorld({ seed: 3, mapSize: 'small', opponents: 1 });
    const frozen = freezeDecor(world);
    expect(frozen.units).toEqual([]);
    expect(frozen.cities).toBe(world.cities);
    expect(world.units.length).toBeGreaterThan(0);
  });
});

describe('la naissance d’une vie, tour par tour', () => {
  it('fait pousser le décor un tour à la fois, puis donne la même vie que newGame', () => {
    const options = { seed: 11, mapSize: 'small' as const, opponents: 1 };
    let growth = lifeEngine.startDecor(options);
    expect(growth.turnsDone).toBe(0);
    growth = lifeEngine.growDecor(growth);
    growth = lifeEngine.growDecor(growth);
    expect(growth.turnsDone).toBe(2);
    expect(growth.world.turn).toBe(3);
    expect(lifeEngine.finishDecor(growth)).toEqual(lifeEngine.newGame(options));
  }, 60000);
});
