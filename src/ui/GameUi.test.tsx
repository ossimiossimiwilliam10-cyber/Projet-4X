// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { engine } from '../app/engine';
import type { KeyValueStorage } from '../app/storage';
import { Visibility, type Command, type Unit } from '../engine/contract';
import {
  DEFAULT_REFUSAL_MESSAGE,
  formatGameEvents,
  formatRefusalReason,
  REFUSAL_MESSAGES,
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

describe('TopBar', () => {
  it('shows the turn and people name, and dispatches EndTurn when clicking Fin du tour', () => {
    const onEndTurn = vi.fn();
    render(
      <TopBar
        turn={7}
        peopleName="Peuple de Valorie"
        awaitingUnitsCount={2}
        awaitingCitiesCount={1}
        onSelectNextAwaiting={() => {}}
        onEndTurn={onEndTurn}
        onToggleMenu={() => {}}
      />,
    );

    expect(screen.getByText('Peuple de Valorie')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Fin du tour' }));
    expect(onEndTurn).toHaveBeenCalledTimes(1);
  });
});

describe('UnitPanel', () => {
  it('renders movement points and only the legalCommands, sending the exact Command', () => {
    const unit: Unit = {
      id: 11,
      type: 'settlers',
      owner: 0,
      tile: 42,
      movesLeft: 2,
      destination: null,
      skipped: false,
      work: null,
    };
    const legalCommands: Command[] = [
      { type: 'FoundCity', unitId: 11 },
      { type: 'SkipUnit', unitId: 11 },
    ];
    const onCommand = vi.fn();

    render(
      <UnitPanel
        unit={unit}
        unitInfo={{ moves: 2, sight: 2, foundsCity: true, doesWork: false, cost: 35, populationCost: 1 }}
        legalCommands={legalCommands}
        onCommand={onCommand}
      />,
    );

    expect(screen.getByText('Pionniers')).toBeTruthy();
    expect(screen.getByText('2 / 2')).toBeTruthy();

    const foundBtn = screen.getByRole('button', { name: /Fonder une ville/i });
    const skipBtn = screen.getByRole('button', { name: /Passer/i });

    fireEvent.click(foundBtn);
    expect(onCommand).toHaveBeenCalledWith({ type: 'FoundCity', unitId: 11 });

    fireEvent.click(skipBtn);
    expect(onCommand).toHaveBeenCalledWith({ type: 'SkipUnit', unitId: 11 });
  });
});

describe('Refusal messages and fog-filtered event feed', () => {
  it('translates every RefusalReason into French with a fallback sentence', () => {
    for (const [reason, expected] of Object.entries(REFUSAL_MESSAGES)) {
      expect(formatRefusalReason(reason)).toBe(expected);
      expect(expected.length).toBeGreaterThan(5);
    }
    expect(formatRefusalReason('UnknownFutureEngineReason')).toBe(DEFAULT_REFUSAL_MESSAGE);
  });

  it('shows a French refusal message in the UI when the engine refuses an order', () => {
    const storage = createMemoryStorage();
    render(<App sessionDeps={{ storage }} />);

    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }));

    // Tab switches from Pionniers (id 1) to Éclaireur (id 2), which cannot found a city.
    fireEvent.keyDown(window, { key: 'Tab', code: 'Tab' });
    expect(screen.getByText('Éclaireur')).toBeTruthy();

    // Pressing F sends FoundCity on the selected scout -> engine refuses with CannotFoundCity.
    fireEvent.keyDown(window, { key: 'f', code: 'KeyF' });
    expect(screen.getByText(REFUSAL_MESSAGES.CannotFoundCity)).toBeTruthy();
  });

  it('hides AI events occurring outside player 0 visibility', () => {
    const state = engine.newGame({ seed: 55, mapSize: 'small', opponents: 1 });
    const aiCityState = {
      ...state,
      cities: [
        {
          id: 9,
          owner: 1,
          name: 'Cité Cachée',
          tile: 0,
          founded: 1,
          population: 1,
          foodStored: 0,
          productionStored: 0,
          producing: null,
          buildings: [],
          focus: 'balanced' as const,
          borderProgress: 0,
        },
      ],
    };
    aiCityState.players = state.players.map((p, idx) =>
      idx === 0
        ? {
            ...p,
            visibility: p.visibility.map((_, t) =>
              t === 0 ? Visibility.Unknown : Visibility.Explored,
            ),
          }
        : p,
    );

    const hiddenDrafts = formatGameEvents(aiCityState, [
      { type: 'CityFounded', player: 1, cityId: 9 },
    ]);
    expect(hiddenDrafts).toHaveLength(0);

    aiCityState.players[0]!.visibility[0] = Visibility.Visible;
    const visibleDrafts = formatGameEvents(aiCityState, [
      { type: 'CityFounded', player: 1, cityId: 9 },
    ]);
    expect(visibleDrafts).toHaveLength(1);
    expect(visibleDrafts[0]?.text).toContain('Cité Cachée');
  });
});

describe('In-game keyboard shortcuts (Entrée, Échap, F, Espace, Tab)', () => {
  it('handles Tab (with preventDefault), Espace, F, Échap, and Entrée', async () => {
    const storage = createMemoryStorage();
    const applySpy = vi.spyOn(engine, 'applyCommand');

    render(<App sessionDeps={{ storage }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Nouvelle partie' }));

    // Initially, the first unit awaiting orders (Pionniers) is selected.
    expect(screen.getByText('Pionniers')).toBeTruthy();

    // Tab cycles to Éclaireur and prevents browser focus movement.
    const tabEvent = new KeyboardEvent('keydown', {
      key: 'Tab',
      code: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    window.dispatchEvent(tabEvent);
    expect(tabEvent.defaultPrevented).toBe(true);
    await waitFor(() => {
      expect(screen.getByText('Éclaireur')).toBeTruthy();
    });

    // Space sends SkipUnit for Éclaireur, then advances forward to Milice, and Tab cycles back to Pionniers.
    fireEvent.keyDown(window, { key: ' ', code: 'Space' });
    expect(applySpy).toHaveBeenCalledWith(
      expect.anything(),
      0,
      expect.objectContaining({ type: 'SkipUnit' }),
    );
    expect(screen.getByText('Milice')).toBeTruthy();

    fireEvent.keyDown(window, { key: 'Tab', code: 'Tab' });
    expect(screen.getByText('Pionniers')).toBeTruthy();

    // F sends FoundCity for Pionniers, founding the capital and selecting Milice.
    fireEvent.keyDown(window, { key: 'f', code: 'KeyF' });
    expect(applySpy).toHaveBeenCalledWith(
      expect.anything(),
      0,
      expect.objectContaining({ type: 'FoundCity' }),
    );
    expect(screen.getByText(/Ville fondée/i)).toBeTruthy();
    expect(screen.getByText('Milice')).toBeTruthy();

    // Escape deselects the current unit.
    fireEvent.keyDown(window, { key: 'Escape', code: 'Escape' });
    expect(screen.queryByLabelText('Unité sélectionnée')).toBeNull();

    // Enter sends EndTurn, advances to Turn 2, and re-selects an awaiting unit.
    fireEvent.keyDown(window, { key: 'Enter', code: 'Enter' });
    expect(applySpy).toHaveBeenCalledWith(
      expect.anything(),
      0,
      { type: 'EndTurn' },
    );
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByLabelText('Unité sélectionnée')).toBeTruthy();
  });
});
