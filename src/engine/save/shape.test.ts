/// <reference types="node" />
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { chooseAiCityCommand, chooseAiCommand } from '../ai/basic';
import type { GameState } from '../contract';
import { engine } from '../index';
import { SAVE_VERSION } from '../state';
import { decodeShape, describeStateShape, diffShapes, shapeAt } from './shape';

// One recorded shape per format: a new SAVE_VERSION needs its own file, recorded on purpose.
const FORME_URL = new URL(`../fixtures/forme-v${SAVE_VERSION}.json`, import.meta.url);
const RICH_SEED = 20261216;

// Recording a shape is always a deliberate gesture: only this variable writes the file,
// and `npm run check` never sets it.
const WRITE_FORME = process.env.WRITE_FORME === '1';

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

/** A rich game: standard map, 4 opponents, 60 turns played by the AI, fixed seed.
 * The shape is sampled after player 0's orders of the 60th turn, so that destinations,
 * works under way, buildings and improvements are all present. */
function buildRichState(): GameState {
  let state = engine.newGame({ seed: RICH_SEED, mapSize: 'standard', opponents: 4 });
  let sampled = state;
  for (let turn = 0; turn < 60; turn++) {
    sampled = playPlayerAiTurn(state, 0);
    const result = engine.applyCommand(sampled, 0, { type: 'EndTurn' });
    if (!result.ok) throw new Error(`Fin de tour refusée : ${result.reason}`);
    state = result.state;
  }
  return sampled;
}

const RICH_STATE = buildRichState();

function formeMessage(changes: readonly string[]): string {
  const shown = changes.slice(0, 40);
  const rest = changes.length - shown.length;
  const lines = [
    `La forme de l’état a changé alors que SAVE_VERSION (${SAVE_VERSION}) n’a pas bougé.`,
    'Chemins modifiés :',
    ...shown.map((line) => `- ${line}`),
    ...(rest > 0 ? [`- … et ${rest} autres`] : []),
    '',
    'À faire : monter SAVE_VERSION, écrire la migration, produire vN.json (voir src/engine/fixtures/LISEZMOI.md),',
    'puis enregistrer la nouvelle forme, d’un geste voulu : $env:WRITE_FORME="1"; npx vitest run src/engine/save/shape.test.ts',
  ];
  return lines.join('\n');
}

describe('la forme d’un état', () => {
  it('décrit chaque chemin avec les types qu’on y trouve, sans compter les longueurs', () => {
    const small = engine.newGame({ seed: 1, mapSize: 'small', opponents: 1 });
    const big = engine.newGame({ seed: 1, mapSize: 'large', opponents: 4 });
    expect(describeStateShape(small)).toEqual(describeStateShape(big));

    const shape = describeStateShape(small);
    expect(shapeAt(shape, 'map.tiles')?.types).toEqual(['array']);
    expect(shapeAt(shape, 'map.tiles[]')?.types).toEqual(['object']);
    expect(shapeAt(shape, 'map.tiles[].terrain')?.types).toEqual(['string']);
    expect(shapeAt(shape, 'map.tiles[].owner')?.types).toEqual(['null']); // no city yet, no owner
    expect(shapeAt(shape, 'units[].work')?.types).toEqual(['null']);
    expect(shapeAt(shape, 'players[].visibility[]')?.types).toEqual(['number']);
  });

  it('note les deux types d’un chemin qui peut être null ou un objet', () => {
    let state = engine.newGame({ seed: 2, mapSize: 'small', opponents: 1 });
    for (let turn = 0; turn < 20; turn++) {
      state = playPlayerAiTurn(state, 0);
      const result = engine.applyCommand(state, 0, { type: 'EndTurn' });
      if (!result.ok) throw new Error(`Fin de tour refusée : ${result.reason}`);
      state = result.state;
    }
    // A worker working on a tile: work is an object for it, null for the others.
    const working = state.units.find((unit) => unit.work !== null);
    expect(working).toBeDefined();
    const shape = describeStateShape(state);
    expect(shapeAt(shape, 'units[].work')?.types).toEqual(['null', 'object']);
    expect(shapeAt(shape, 'units[].work.turnsLeft')?.types).toEqual(['number']);
  });
});

describe('le gardien de la forme', () => {
  it('la partie de référence est assez riche pour que rien ne reste vide', () => {
    const shape = describeStateShape(RICH_STATE);
    expect(shapeAt(shape, 'cities[]')?.types).toEqual(['object']);
    expect(shapeAt(shape, 'cities[].buildings[]')?.types).toEqual(['string']);
    expect(shapeAt(shape, 'units[].work')?.types).toEqual(['null', 'object']);
    expect(shapeAt(shape, 'units[].work.turnsLeft')?.types).toEqual(['number']);
    expect(shapeAt(shape, 'units[].destination')?.types).toEqual(['null', 'number']);
    expect(shapeAt(shape, 'map.tiles[].improvement')?.types).toEqual(['null', 'string']);
  });

  it('refuse tout changement de forme tant que SAVE_VERSION n’a pas bougé', () => {
    const current = describeStateShape(RICH_STATE);

    if (WRITE_FORME) {
      writeFileSync(FORME_URL, `${JSON.stringify(current, null, 2)}\n`);
      return;
    }

    if (!existsSync(FORME_URL)) {
      throw new Error([
        `Le format ${SAVE_VERSION} n’a pas encore de forme enregistrée (forme-v${SAVE_VERSION}.json).`,
        `Une fois la migration écrite et v${SAVE_VERSION}.json produite (voir src/engine/fixtures/LISEZMOI.md),`,
        'enregistre-la d’un geste voulu : $env:WRITE_FORME="1"; npx vitest run src/engine/save/shape.test.ts',
      ].join('\n'));
    }
    const recorded = decodeShape(JSON.parse(readFileSync(FORME_URL, 'utf8')) as unknown);
    const changes = diffShapes(recorded, current);
    if (changes.length > 0) throw new Error(formeMessage(changes));
  });
});
