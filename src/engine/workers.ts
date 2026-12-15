import { produce } from 'immer';
import type { GameEvent, GameState, PlayerId, UnitId } from './contract';

export interface WorkerTurnResult {
  state: GameState;
  events: GameEvent[];
}

/** Advances a player's ongoing work and applies completed work before that player's cities act. */
export function advanceWorkerWork(state: GameState, playerId: PlayerId): WorkerTurnResult {
  let nextState = state;
  const events: GameEvent[] = [];
  const workingUnits: UnitId[] = state.units
    .filter((unit) => unit.owner === playerId && unit.work !== null)
    .map((unit) => unit.id)
    .sort((a, b) => a - b);

  for (const unitId of workingUnits) {
    const unit = nextState.units.find((candidate) => candidate.id === unitId);
    if (unit === undefined || unit.work === null) continue;
    const turnsLeft = Math.max(0, unit.work.turnsLeft - 1);
    const work = unit.work.work;
    const tileIndex = unit.tile;
    nextState = produce(nextState, (draft) => {
      const worker = draft.units.find((candidate) => candidate.id === unitId);
      const tile = draft.map.tiles[tileIndex];
      if (worker === undefined || worker.work === null) return;
      if (turnsLeft > 0) {
        worker.work.turnsLeft = turnsLeft;
        return;
      }
      if (tile !== undefined) {
        if (work === 'clear') tile.vegetation = 'none';
        else tile.improvement = work;
      }
      worker.work = null;
    });
    if (turnsLeft === 0) events.push({ type: 'WorkCompleted', player: playerId, unitId, tile: tileIndex, work });
  }

  return { state: nextState, events };
}
