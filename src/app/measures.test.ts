/// <reference types="node" />
import { hrtime } from 'node:process';
import { IDBFactory } from 'fake-indexeddb';
import { beforeEach, describe, expect, it } from 'vitest';
import type { GameState, MapSize } from '../engine/contract';
import { chooseAiCityCommand, chooseAiCommand } from '../engine/ai/basic';
import { emptyLife } from '../engine/life/empty';
import { SAVE_VERSION } from '../engine/state';
import { engine } from './engine';
import { gzipText } from './storage';
import { vault } from './vault';

// The measures of the account report: one test per map size after 100 AI turns with
// 4 opponents, then the very big game. The thresholds stay wide on purpose, so they
// never fail on a slower PC; the point is the numbers, printed with console.info.

function playPlayerAiTurn(state: GameState, playerId: number): GameState {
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

function playTurns(state: GameState, turns: number): GameState {
  let nextState = state;
  for (let turn = 0; turn < turns; turn++) {
    nextState = playPlayerAiTurn(nextState, 0);
    const result = engine.applyCommand(nextState, 0, { type: 'EndTurn' });
    if (!result.ok) throw new Error(`Fin de tour refusée : ${result.reason}`);
    nextState = result.state;
  }
  return nextState;
}

/** A state with 400 × 250 = 100 000 tiles and visibility arrays of the right size: a storage test, not a playable game. */
function buildHugeState(): GameState {
  const width = 400;
  const height = 250;
  const tileCount = width * height;
  const grounds = ['grassland', 'plains', 'desert'] as const;
  const tiles = Array.from({ length: tileCount }, (_, index) => ({
    terrain: grounds[index % grounds.length]!,
    relief: 'flat' as const,
    vegetation: 'none' as const,
    owner: null,
    improvement: null,
  }));
  const visibility = new Array<0 | 1 | 2>(tileCount).fill(2);
  return {
    version: SAVE_VERSION,
    seed: 1,
    rng: 1,
    turn: 1,
    currentPlayer: 0,
    map: { width, height, tiles },
    players: [
      { id: 0, kind: 'human', people: 'aveloriens', peopleName: 'Avéloriens', visibility: [...visibility], citiesFounded: 0 },
      { id: 1, kind: 'ai', people: 'brumelins', peopleName: 'Brumelins', visibility: [...visibility], citiesFounded: 0 },
    ],
    units: [{ id: 1, type: 'settlers', owner: 0, tile: 0, movesLeft: 2, destination: null, skipped: false, work: null }],
    cities: [],
    nextUnitId: 2,
    nextCityId: 1,
    ...emptyLife(),
  };
}

async function measure(label: string, state: GameState): Promise<void> {
  const json = engine.serialize(state);
  const compressed = await gzipText(json);

  const saveStart = hrtime.bigint();
  const saved = await vault.saveDrawer(state, { type: 'manual', name: label });
  const saveMs = Number(hrtime.bigint() - saveStart) / 1_000_000;
  expect(saved.ok).toBe(true);
  if (!saved.ok) throw new Error('La sauvegarde de mesure a échoué');

  const loadStart = hrtime.bigint();
  const game = await vault.loadDrawer(saved.drawer.id);
  const loadMs = Number(hrtime.bigint() - loadStart) / 1_000_000;
  expect(game?.result.ok).toBe(true);
  if (!game?.result.ok) throw new Error('Le chargement de mesure a échoué');
  expect(game.result.state).toEqual(state);

  console.info(
    `Mesure ${label} : tour ${state.turn}, JSON ${json.length} octets, gzip ${compressed.length} octets, `
    + `sauvegarde ${saveMs.toFixed(1)} ms, chargement ${loadMs.toFixed(1)} ms`,
  );
  // Wide thresholds: these guard against regressions, never against a slower PC.
  expect(saveMs).toBeLessThan(15_000);
  expect(loadMs).toBeLessThan(15_000);
}

beforeEach(() => {
  (globalThis as { indexedDB?: IDBFactory }).indexedDB = new IDBFactory();
});

// Run on demand only (about 10 s): $env:MESURES="1"; npx vitest run src/app/measures.test.ts
// The 100 000-tile round trip stays guarded by vault.test.ts in every `npm run check`.
describe.skipIf(process.env.MESURES !== '1')('les mesures des sauvegardes', () => {
  it('mesure chaque taille de carte après 100 tours d’IA avec 4 adversaires', async () => {
    const sizes: readonly MapSize[] = ['small', 'standard', 'large'];
    for (const size of sizes) {
      const state = engine.newGame({ seed: 20261216, mapSize: size, opponents: 4 });
      const played = playTurns(state, 100);
      await measure(`carte ${size}`, played);
    }
  }, 180_000);

  it('mesure la très grosse partie de 100 000 cases', async () => {
    await measure('très grosse partie (400 × 250)', buildHugeState());
  }, 120_000);
});
