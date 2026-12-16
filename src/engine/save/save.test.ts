/// <reference types="node" />
import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chooseAiCityCommand, chooseAiCommand } from '../ai/basic';
import type { GameState } from '../contract';
import { engine } from '../index';
import { SAVE_VERSION } from '../state';
import { deserialize, serialize } from './index';
import { MIGRATIONS } from './migrations';

// The reference saves are read as text, never imported: tsc would strain on big JSON files.
const V1_TEXT = readFileSync(new URL('../fixtures/v1.json', import.meta.url), 'utf8');
const V2_TEXT = readFileSync(new URL('../fixtures/v2.json', import.meta.url), 'utf8');

function expectLoadable(text: string): GameState {
  const result = deserialize(text);
  expect(result.ok).toBe(true);
  if (!result.ok) throw new Error('La sauvegarde de référence doit se charger');
  return result.state;
}

function playPlayerAiTurn(state: ReturnType<typeof engine.newGame>, playerId: number): ReturnType<typeof engine.newGame> {
  let nextState = state;
  for (const cityId of [...engine.citiesAwaitingOrders(nextState, playerId)]) {
    const result = engine.applyCommand(nextState, playerId, chooseAiCityCommand(nextState, cityId));
    if (!result.ok) throw new Error(`L’IA du joueur ${playerId} a reçu un refus pour sa ville : ${result.reason}`);
    nextState = result.state;
  }
  for (;;) {
    const unitId = engine.unitsAwaitingOrders(nextState, playerId)[0];
    if (unitId === undefined) break;
    const unit = nextState.units.find((candidate) => candidate.id === unitId);
    if (unit === undefined) throw new Error(`Unité ${unitId} manquante`);
    const result = engine.applyCommand(nextState, playerId, chooseAiCommand(nextState, unit));
    if (!result.ok) throw new Error(`L’IA du joueur ${playerId} a reçu un refus pour son unité : ${result.reason}`);
    nextState = result.state;
  }
  return nextState;
}

function playTurns(state: ReturnType<typeof engine.newGame>, turns: number): ReturnType<typeof engine.newGame> {
  let nextState = state;
  for (let turn = 0; turn < turns; turn++) {
    // The human player is played by the AI too, as in ai/simulation.test.ts; the AIs play inside EndTurn.
    nextState = playPlayerAiTurn(nextState, 0);
    const result = engine.applyCommand(nextState, 0, { type: 'EndTurn' });
    if (!result.ok) throw new Error(`Fin de tour refusée : ${result.reason}`);
    nextState = result.state;
  }
  return nextState;
}

describe('la chaîne de migrations', () => {
  it('couvre chaque marche de 1 à SAVE_VERSION, sans trou ni doublon', () => {
    for (let from = 1; from < SAVE_VERSION; from++) {
      const matches = MIGRATIONS.filter((migration) => migration.from === from);
      expect(matches).toHaveLength(1);
      expect(matches[0]?.to).toBe(from + 1);
    }
    for (const migration of MIGRATIONS) {
      expect(migration.to).toBe(migration.from + 1);
    }
  });
});

describe('les sauvegardes de référence', () => {
  it('a sa sauvegarde de référence pour chaque format, de 1 à SAVE_VERSION, et chacune se charge', () => {
    for (let format = 1; format <= SAVE_VERSION; format++) {
      const url = new URL(`../fixtures/v${format}.json`, import.meta.url);
      if (!existsSync(url)) {
        throw new Error(
          `Le format ${format} n’a pas de sauvegarde de référence (v${format}.json) : ` +
            'produis-la avec le code qui introduit ce format (voir src/engine/fixtures/LISEZMOI.md).',
        );
      }
      const text = readFileSync(url, 'utf8');
      // The file must really be of its format: a newer game saved under an old name proves nothing.
      expect((JSON.parse(text) as { version?: unknown }).version).toBe(format);
      expect(expectLoadable(text).version).toBe(SAVE_VERSION);
    }
  });

  it('charge v1.json, la migre au format courant et donne un état valide', () => {
    const state = expectLoadable(V1_TEXT);
    expect(state.version).toBe(SAVE_VERSION);
    expect(state.cities.length).toBeGreaterThan(0);
    for (const unit of state.units) expect(unit.work).toBeNull();
    for (const tile of state.map.tiles) expect(tile.improvement).toBeNull();
    // The migrated game is a real, playable one: it round-trips again.
    expect(deserialize(serialize(state))).toEqual({ ok: true, state });
  });

  it('charge v2.json telle quelle', () => {
    const state = expectLoadable(V2_TEXT);
    expect(state.version).toBe(SAVE_VERSION);
    expect(state.cities.length).toBeGreaterThan(0);
    expect(deserialize(serialize(state))).toEqual({ ok: true, state });
  });

  it('rejoue 30 tours sur chaque sauvegarde rechargée, l’IA tenant chaque joueur, sans un refus', () => {
    for (const [name, text] of [['v1', V1_TEXT], ['v2', V2_TEXT]] as const) {
      const state = expectLoadable(text);
      const after = playTurns(state, 30);
      expect(after.turn).toBe(state.turn + 30);
      expect(after.currentPlayer).toBe(0);
      console.info(`Partie rechargée ${name} : 30 tours rejoués, tour ${after.turn}`);
    }
  }, 120_000);
});

describe('serialize puis deserialize', () => {
  it('redonne exactement le même état, et le JSON n’est pas réécrit', () => {
    let state = engine.newGame({ seed: 20261216, mapSize: 'standard', opponents: 4 });
    state = playTurns(state, 5);
    const text = serialize(state);
    expect(deserialize(text)).toEqual({ ok: true, state });
    expect(serialize(state)).toBe(text);
  });
});

describe('les refus', () => {
  it('refuse une sauvegarde coupée en deux', () => {
    expect(deserialize(V2_TEXT.slice(0, Math.floor(V2_TEXT.length / 2)))).toEqual({
      ok: false,
      reason: 'Unreadable',
    });
    expect(deserialize(V2_TEXT.slice(0, 50))).toEqual({ ok: false, reason: 'Unreadable' });
  });

  it('refuse une sauvegarde d’une version plus récente que le jeu, avec la bonne raison', () => {
    expect(deserialize('{"version":99}')).toEqual({
      ok: false,
      reason: 'WrongVersion',
      found: 99,
      expected: SAVE_VERSION,
    });
    const future = JSON.parse(V2_TEXT) as Record<string, unknown>;
    future.version = SAVE_VERSION + 1;
    const result = deserialize(JSON.stringify(future));
    expect(result).toEqual({ ok: false, reason: 'WrongVersion', found: SAVE_VERSION + 1, expected: SAVE_VERSION });
  });

  it('refuse une unité hors de la carte', () => {
    const state = expectLoadable(V2_TEXT);
    const damaged = structuredClone(state);
    const unit = damaged.units[0];
    if (unit === undefined) throw new Error('Unité manquante');
    unit.tile = damaged.map.tiles.length;
    expect(deserialize(serialize(damaged))).toEqual({ ok: false, reason: 'Unreadable' });
  });

  it('refuse deux villes au même identifiant', () => {
    const state = expectLoadable(V2_TEXT);
    const damaged = structuredClone(state);
    const second = damaged.cities[1];
    if (second === undefined) throw new Error('Ville manquante');
    second.id = damaged.cities[0]!.id;
    expect(deserialize(serialize(damaged))).toEqual({ ok: false, reason: 'Unreadable' });
  });

  it('refuse deux unités au même identifiant', () => {
    const state = expectLoadable(V2_TEXT);
    const damaged = structuredClone(state);
    const second = damaged.units[1];
    if (second === undefined) throw new Error('Unité manquante');
    second.id = damaged.units[0]!.id;
    expect(deserialize(serialize(damaged))).toEqual({ ok: false, reason: 'Unreadable' });
  });

  it('refuse un propriétaire qui n’existe pas', () => {
    const state = expectLoadable(V2_TEXT);
    const damaged = structuredClone(state);
    const unit = damaged.units[0];
    if (unit === undefined) throw new Error('Unité manquante');
    unit.owner = damaged.players.length;
    expect(deserialize(serialize(damaged))).toEqual({ ok: false, reason: 'Unreadable' });
  });

  it('refuse un nextUnitId ou un nextCityId pas plus grand que tous les identifiants en place', () => {
    const state = expectLoadable(V2_TEXT);
    const maxUnitId = Math.max(...state.units.map((unit) => unit.id));
    const maxCityId = Math.max(...state.cities.map((city) => city.id));

    const smallUnit = structuredClone(state);
    smallUnit.nextUnitId = maxUnitId;
    expect(deserialize(serialize(smallUnit))).toEqual({ ok: false, reason: 'Unreadable' });

    const smallCity = structuredClone(state);
    smallCity.nextCityId = maxCityId;
    expect(deserialize(serialize(smallCity))).toEqual({ ok: false, reason: 'Unreadable' });
  });
});
