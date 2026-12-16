import type { GameState, Tile, Unit, UnitType, Visibility, WorkInProgress } from './contract';
import { emptyLife } from './life/empty';
import { SAVE_VERSION } from './state';

export interface FixtureUnit {
  readonly id: number;
  readonly owner?: number;
  readonly type?: UnitType;
  readonly tile?: number;
  readonly movesLeft?: number;
  readonly destination?: number | null;
  readonly skipped?: boolean;
  readonly work?: WorkInProgress | null;
}

export function makeState(options: {
  readonly width?: number;
  readonly height?: number;
  readonly units?: readonly FixtureUnit[];
  readonly currentPlayer?: number;
  readonly allVisible?: boolean;
} = {}): GameState {
  const width = options.width ?? 9;
  const height = options.height ?? 7;
  const tiles: Tile[] = Array.from({ length: width * height }, () => ({
    terrain: 'grassland',
    relief: 'flat',
    vegetation: 'none',
    owner: null,
    improvement: null,
  }));
  const units: Unit[] = (options.units ?? [{ id: 1 }]).map((unit) => ({
    id: unit.id,
    type: unit.type ?? 'settlers',
    owner: unit.owner ?? 0,
    tile: unit.tile ?? 3 * width + 3,
    movesLeft: unit.movesLeft ?? 2,
    destination: unit.destination ?? null,
    skipped: unit.skipped ?? false,
    work: unit.work ?? null,
  }));
  const visibility: Visibility[] = new Array<Visibility>(width * height).fill(options.allVisible === false ? 0 : 2);
  return {
    version: SAVE_VERSION,
    seed: 1,
    rng: 1,
    turn: 1,
    currentPlayer: options.currentPlayer ?? 0,
    map: { width, height, tiles },
    players: [0, 1].map((id) => ({
      id,
      kind: id === 0 ? 'human' as const : 'ai' as const,
      people: id === 0 ? 'aveloriens' : 'brumelins',
      peopleName: id === 0 ? 'Avéloriens' : 'Brumelins',
      visibility: [...visibility],
      citiesFounded: 0,
    })),
    units,
    cities: [],
    nextUnitId: Math.max(0, ...units.map((unit) => unit.id)) + 1,
    nextCityId: 1,
    ...emptyLife(),
  };
}
