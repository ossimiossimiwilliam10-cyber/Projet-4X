// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { engine } from '../app/engine';
import { useGameSession } from '../app/session';
import type { KeyValueStorage } from '../app/storage';
import {
  Visibility,
  type City,
  type CityReport,
  type ProductionOption,
  type Unit,
} from '../engine/contract';
import CityPanel from './CityPanel';
import {
  formatAwaitingSummary,
  formatGameEvents,
  formatPathArrival,
  formatPathTurnMarker,
} from './labels';
import TopBar from './TopBar';
import UnitPanel from './UnitPanel';

vi.mock('../render/MapView', () => ({
  default: () => <div data-testid="mock-map-view" />,
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function createMemoryStorage(): KeyValueStorage {
  const data = new Map<string, string>();
  return {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => {
      data.set(k, v);
    },
    removeItem: (k) => {
      data.delete(k);
    },
  };
}

function makeSampleCity(overrides?: Partial<City>): City {
  return {
    id: 1,
    owner: 0,
    name: 'Aubéclat',
    tile: 25,
    founded: 1,
    population: 3,
    foodStored: 8,
    productionStored: 10,
    producing: { kind: 'unit', unitType: 'workers' },
    buildings: ['granary'],
    focus: 'balanced',
    borderProgress: 4,
    ...overrides,
  };
}

function makeSampleReport(overrides?: Partial<CityReport>): CityReport {
  return {
    cityId: 1,
    workedTiles: [25, 26, 27, 28],
    workableTiles: [25, 26, 27, 28, 29, 30],
    yield: { food: 11, production: 4 },
    foodEaten: 6,
    foodSurplus: 5,
    foodToGrow: 27,
    turnsToGrow: 4,
    turnsToStarve: null,
    productionCost: 25,
    turnsToComplete: 4,
    blocked: null,
    ...overrides,
  };
}

const SAMPLE_PROD_OPTIONS: readonly ProductionOption[] = [
  { item: { kind: 'unit', unitType: 'scout' }, cost: 15, turns: 1 },
  { item: { kind: 'unit', unitType: 'workers' }, cost: 25, turns: 3 },
  { item: { kind: 'building', building: 'workshop' }, cost: 50, turns: 8 },
];

describe('CityPanel (with hand-crafted CityReport)', () => {
  it('displays growth turns, production turns, buildings, and dispatches exact SetProduction and SetCityFocus commands', () => {
    const onCommand = vi.fn();
    const onClose = vi.fn();

    render(
      <CityPanel
        city={makeSampleCity()}
        report={makeSampleReport()}
        productionOptions={SAMPLE_PROD_OPTIONS}
        onCommand={onCommand}
        onClose={onClose}
      />,
    );

    expect(screen.getByText('Aubéclat')).toBeTruthy();
    expect(screen.getByText('3 habitants')).toBeTruthy();
    expect(screen.getByText('grandit dans 4 tours')).toBeTruthy();
    expect(screen.getByText('+5 / tour')).toBeTruthy();
    expect(screen.getByText('+4 / tour')).toBeTruthy();
    expect(screen.getByText('4 tours')).toBeTruthy();
    expect(screen.getByText('Grenier')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Atelier/i }));
    expect(onCommand).toHaveBeenCalledWith({
      type: 'SetProduction',
      cityId: 1,
      item: { kind: 'building', building: 'workshop' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Nourriture' }));
    expect(onCommand).toHaveBeenCalledWith({
      type: 'SetCityFocus',
      cityId: 1,
      focus: 'food',
    });

    fireEvent.click(screen.getByRole('button', { name: 'Production' }));
    expect(onCommand).toHaveBeenCalledWith({
      type: 'SetCityFocus',
      cityId: 1,
      focus: 'production',
    });
  });

  it('displays starvation turns and population-blocked settlers notice', () => {
    render(
      <CityPanel
        city={makeSampleCity({
          population: 1,
          foodStored: 2,
          producing: { kind: 'unit', unitType: 'settlers' },
          buildings: [],
        })}
        report={makeSampleReport({
          foodSurplus: -2,
          turnsToGrow: null,
          turnsToStarve: 2,
          productionCost: 35,
          turnsToComplete: null,
          blocked: 'NeedsPopulation',
        })}
        productionOptions={SAMPLE_PROD_OPTIONS}
        onCommand={() => {}}
        onClose={() => {}}
      />,
    );

    expect(screen.getByText('famine dans 2 tours')).toBeTruthy();
    expect(screen.getByText('en attente : il faut un habitant de plus')).toBeTruthy();
    expect(screen.getByText('Aucun bâtiment')).toBeTruthy();
  });
});

describe('Workers UnitPanel', () => {
  it('lists possible works with turn counts and dispatches StartWork, and shows ongoing work', () => {
    const idleWorkers: Unit = {
      id: 7,
      type: 'workers',
      owner: 0,
      tile: 14,
      movesLeft: 2,
      destination: null,
      skipped: false,
      work: null,
    };
    const info = {
      moves: 2,
      sight: 2,
      foundsCity: false,
      doesWork: true,
      cost: 25,
      populationCost: 0,
    };
    const onCommand = vi.fn();

    const { rerender } = render(
      <UnitPanel
        unit={idleWorkers}
        unitInfo={info}
        legalCommands={[
          { type: 'StartWork', unitId: 7, work: 'farm' },
          { type: 'SkipUnit', unitId: 7 },
        ]}
        workOptions={[{ work: 'farm', turns: 5 }]}
        onCommand={onCommand}
      />,
    );

    expect(screen.getByText('Ouvriers')).toBeTruthy();
    const farmButton = screen.getByRole('button', { name: 'Bâtir une ferme (5 tours)' });
    fireEvent.click(farmButton);
    expect(onCommand).toHaveBeenCalledWith({
      type: 'StartWork',
      unitId: 7,
      work: 'farm',
    });

    rerender(
      <UnitPanel
        unit={{
          ...idleWorkers,
          movesLeft: 0,
          work: { work: 'farm', turnsLeft: 3 },
        }}
        unitInfo={info}
        legalCommands={[]}
        workOptions={[]}
        onCommand={onCommand}
      />,
    );

    expect(screen.getByText('Ferme en cours — 3 tours restants')).toBeTruthy();
  });
});

describe('TopBar counts and Tab order across units and cities', () => {
  it('formats awaiting units and cities accurately in TopBar', () => {
    expect(formatAwaitingSummary(2, 1)).toBe('2 unités et 1 ville attendent un ordre');
    expect(formatAwaitingSummary(1, 0)).toBe('1 unité attend un ordre');
    expect(formatAwaitingSummary(0, 1)).toBe('1 ville attend un ordre');
    expect(formatAwaitingSummary(0, 0)).toBe('Aucun ordre en attente');

    const onNext = vi.fn();
    render(
      <TopBar
        turn={3}
        peopleName="Peuple d'essai"
        awaitingUnitsCount={2}
        awaitingCitiesCount={1}
        onSelectNextAwaiting={onNext}
        onEndTurn={() => {}}
        onToggleMenu={() => {}}
      />,
    );

    const pill = screen.getByRole('button', { name: '2 unités et 1 ville attendent un ordre' });
    fireEvent.click(pill);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('cycles Tab through awaiting units first and then awaiting cities, and auto-advances selection', () => {
    const storage = createMemoryStorage();
    render(<App sessionDeps={{ storage }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }));

    // Turn 1 starts with Pionniers, Éclaireur, Milice awaiting orders.
    expect(screen.getByText('Pionniers')).toBeTruthy();

    // Founding a city removes Pionniers and creates a city with producing === null.
    // Remaining awaiting queue: [Éclaireur, Milice, City #1].
    // Selection automatically advances to Éclaireur!
    fireEvent.keyDown(window, { key: 'f', code: 'KeyF' });
    expect(screen.getByText('2 unités et 1 ville attendent un ordre')).toBeTruthy();
    expect(screen.getByText('Éclaireur')).toBeTruthy();

    // Tab advances to Milice, then Tab again advances to the awaiting City (opening CityPanel)!
    fireEvent.keyDown(window, { key: 'Tab', code: 'Tab' });
    expect(screen.getByText('Milice')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Tab', code: 'Tab' });
    expect(screen.getByLabelText(/Ville :/i)).toBeTruthy();

    // Tab wraps back to Éclaireur; skipping both remaining units auto-opens the awaiting city!
    fireEvent.keyDown(window, { key: 'Tab', code: 'Tab' });
    expect(screen.getByText('Éclaireur')).toBeTruthy();
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByText('Milice')).toBeTruthy();
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(screen.getByLabelText(/Ville :/i)).toBeTruthy();
  });

  it('auto-advances when a unit spends its last movement point moving', () => {
    const storage = createMemoryStorage();
    const { result } = renderHook(() => useGameSession({ storage }));

    act(() => {
      result.current.startNewGame({ seed: 4242, mapSize: 'small', opponents: 1 });
    });

    const state = result.current.gameState!;
    const militia = state.units.find((u) => u.owner === 0 && u.type === 'militia')!;
    act(() => {
      result.current.selectUnit(militia.id);
    });
    expect(result.current.selectedUnitId).toBe(militia.id);

    // Find a reachable tile that leaves 0 movement points (or send a multi-turn move).
    const reachable = engine.reachableTiles(state, militia.id);
    let exhaustingTarget = reachable[0]!;
    for (const candidate of reachable) {
      const moved = engine.applyCommand(state, 0, {
        type: 'MoveUnit',
        unitId: militia.id,
        to: candidate,
      });
      if (moved.ok) {
        const afterUnit = moved.state.units.find((u) => u.id === militia.id);
        if (afterUnit && afterUnit.movesLeft === 0) {
          exhaustingTarget = candidate;
          break;
        }
      }
    }

    act(() => {
      result.current.dispatchCommand({
        type: 'MoveUnit',
        unitId: militia.id,
        to: exhaustingTarget,
      });
    });

    // Once militia has 0 movement points left, selection advances to another awaiting unit.
    const updatedMilitia = result.current.gameState!.units.find((u) => u.id === militia.id)!;
    if (updatedMilitia.movesLeft === 0) {
      expect(result.current.selectedUnitId).not.toBe(militia.id);
      expect(result.current.selectedUnitId).not.toBeNull();
    }
  });
});

describe('Two rapid commands in the same synchronous tick', () => {
  it('applies the second command onto the state produced by the first command rather than a stale closure', () => {
    const storage = createMemoryStorage();
    const { result } = renderHook(() => useGameSession({ storage }));

    act(() => {
      result.current.startNewGame({ seed: 2026, mapSize: 'small', opponents: 1 });
    });

    const settlers = result.current.gameState!.units.find(
      (u) => u.owner === 0 && u.type === 'settlers',
    )!;

    // Fire FoundCity and SetProduction on the newly created city (cityId 1) back-to-back in one tick!
    act(() => {
      const r1 = result.current.dispatchCommand({ type: 'FoundCity', unitId: settlers.id });
      const r2 = result.current.dispatchCommand({
        type: 'SetProduction',
        cityId: 1,
        item: { kind: 'unit', unitType: 'workers' },
      });
      expect(r1?.ok).toBe(true);
      expect(r2?.ok).toBe(true);
    });

    const city = result.current.gameState!.cities.find((c) => c.id === 1);
    expect(city).toBeDefined();
    expect(city?.producing).toEqual({ kind: 'unit', unitType: 'workers' });
  });
});

describe('F2 event messages and path arrival phrasing', () => {
  it('formats path arrival phrasing and path turn badges consistently', () => {
    expect(formatPathArrival(1)).toBe('arrivée ce tour-ci');
    expect(formatPathArrival(2)).toBe('arrivée au prochain tour');
    expect(formatPathArrival(4)).toBe('arrivée dans 3 tours');

    expect(formatPathTurnMarker(1)).toBe('ce tour');
    expect(formatPathTurnMarker(2)).toBe('prochain');
    expect(formatPathTurnMarker(4)).toBe('dans 3 t.');
  });

  it('formats CityGrew, CityStarved, ProductionCompleted, TerritoryExpanded, and WorkCompleted while hiding unseen AI events', () => {
    const base = engine.newGame({ seed: 77, mapSize: 'small', opponents: 1 });
    const state = {
      ...base,
      cities: [
        makeSampleCity({ id: 1, owner: 0, name: 'Aubéclat', tile: 10 }),
        makeSampleCity({ id: 2, owner: 1, name: 'Ombrebourg', tile: 20 }),
      ],
      players: base.players.map((p, idx) =>
        idx === 0
          ? {
              ...p,
              visibility: p.visibility.map((_, t) =>
                t === 10 ? Visibility.Visible : Visibility.Unknown,
              ),
            }
          : p,
      ),
    };

    const drafts = formatGameEvents(state, [
      { type: 'CityGrew', player: 0, cityId: 1, population: 3 },
      { type: 'CityStarved', player: 0, cityId: 1, population: 2 },
      {
        type: 'ProductionCompleted',
        player: 0,
        cityId: 1,
        item: { kind: 'unit', unitType: 'workers' },
        unitId: 99,
      },
      { type: 'WorkCompleted', player: 0, unitId: 8, tile: 10, work: 'farm' },
      { type: 'TerritoryExpanded', player: 0, cityId: 1, tile: 11 },
      // Unseen AI events must remain hidden:
      { type: 'CityGrew', player: 1, cityId: 2, population: 4 },
      { type: 'TerritoryExpanded', player: 1, cityId: 2, tile: 21 },
      { type: 'WorkCompleted', player: 1, unitId: 50, tile: 20, work: 'mine' },
    ]);

    const texts = drafts.map((d) => d.text);
    expect(texts).toContain('Aubéclat compte maintenant 3 habitants.');
    expect(texts.some((t) => t.includes('Famine à Aubéclat'))).toBe(true);
    expect(texts).toContain('Aubéclat a terminé : Ouvriers.');
    expect(texts).toContain('Ferme terminée.');
    expect(texts).toContain("Le territoire de Aubéclat s'étend.");
    expect(texts.some((t) => t.includes('Ombrebourg'))).toBe(false);
    expect(texts.some((t) => t.includes('Mine terminée'))).toBe(false);
  });
});
