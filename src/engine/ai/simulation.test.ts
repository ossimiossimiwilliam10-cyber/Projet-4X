/// <reference types="node" />
import { hrtime } from 'node:process';
import { describe, expect, it } from 'vitest';
import { chooseAiCityCommand, chooseAiCommand } from './basic';
import { engine } from '../index';

function playPlayerAiTurn(state: ReturnType<typeof engine.newGame>, playerId: number): ReturnType<typeof engine.newGame> {
  let nextState = state;
  for (const cityId of [...engine.citiesAwaitingOrders(nextState, playerId)]) {
    const result = engine.applyCommand(nextState, playerId, chooseAiCityCommand(nextState, cityId));
    if (!result.ok) throw new Error(`L’IA du joueur ${playerId} a reçu un refus pour sa ville : ${result.reason}`);
    nextState = result.state;
  }
  while (true) {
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

describe('150 tours d’IA avec les villes F2', () => {
  it('joue avec cinq IA sur une carte standard, sans refus et développe chaque peuple', () => {
    let state = engine.newGame({ seed: 15_122_026, mapSize: 'standard', opponents: 4 });
    const samples: number[] = [];

    for (let turn = 0; turn < 150; turn++) {
      const start = hrtime.bigint();
      state = playPlayerAiTurn(state, 0);
      const result = engine.applyCommand(state, 0, { type: 'EndTurn' });
      if (!result.ok) throw new Error(`Fin de tour refusée : ${result.reason}`);
      state = result.state;
      samples.push(Number(hrtime.bigint() - start) / 1_000_000);
      expect(state.currentPlayer).toBe(0);
      expect(state.turn).toBe(turn + 2);
    }

    const report = state.players.map((player) => {
      const cities = state.cities.filter((city) => city.owner === player.id);
      const improvements = state.map.tiles.filter((tile) => tile.owner === player.id && tile.improvement !== null);
      return {
        player: player.id,
        cities: cities.length,
        population: cities.reduce((total, city) => total + city.population, 0),
        workers: state.units.filter((unit) => unit.owner === player.id && unit.type === 'workers').length,
        farms: improvements.filter((tile) => tile.improvement === 'farm').length,
        mines: improvements.filter((tile) => tile.improvement === 'mine').length,
      };
    });
    const average = samples.reduce((sum, value) => sum + value, 0) / samples.length;
    const longest = Math.max(...samples);
    console.info(`Résultat IA (150 tours, carte standard, graine 15122026) : ${JSON.stringify(report)}`);
    console.info(`Temps d’un tour complet : moyenne ${average.toFixed(2)} ms, maximum ${longest.toFixed(2)} ms`);

    expect(report.every((player) => player.cities >= 3)).toBe(true);
    expect(report.every((player) => player.farms + player.mines > 0)).toBe(true);
    expect(average).toBeLessThan(100);
  }, 120_000);
});
