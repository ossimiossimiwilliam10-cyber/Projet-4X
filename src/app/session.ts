import { useCallback, useRef, useState } from 'react';
import type {
  CityId,
  Command,
  CommandResult,
  GameState,
  LoadResult,
  NewGameOptions,
  TileIndex,
  UnitId,
} from '../engine/contract';
import {
  formatGameEvents,
  formatLoadError,
  formatRefusalReason,
  UI_LABELS,
  type FeedDraft,
  type MessageTone,
} from '../ui/labels';
import { engine } from './engine';
import {
  downloadSaveFile,
  hasSavedGame,
  importSaveFile,
  loadFromSlot,
  saveToSlot,
  type KeyValueStorage,
} from './storage';

export type ScreenMode = 'home' | 'game';

export interface FeedMessage {
  id: number;
  tone: MessageTone;
  text: string;
}

export type ActiveSelection =
  | { kind: 'unit'; unitId: UnitId }
  | { kind: 'city'; cityId: CityId }
  | null;

const MAX_FEED_MESSAGES = 7;

export interface SessionDependencies {
  storage?: KeyValueStorage | null;
}

export interface GameSession {
  screen: ScreenMode;
  gameState: GameState | null;
  selectedUnitId: UnitId | null;
  selectedCityId: CityId | null;
  messages: readonly FeedMessage[];
  homeError: string | null;
  hasAutoSave: boolean;
  hasManualSave: boolean;
  cameraFocusKey: number;
  focusedTile: TileIndex | null;
  tileFocusKey: number;
  startNewGame(options: NewGameOptions): void;
  dispatchCommand(command: Command): CommandResult | null;
  selectUnit(unitId: UnitId | null): void;
  selectCity(cityId: CityId | null): void;
  clearSelection(): void;
  selectOnTile(tileIndex: TileIndex): void;
  selectNextAwaiting(): void;
  saveManual(): Promise<boolean>;
  loadManual(): Promise<boolean>;
  continueAuto(): Promise<boolean>;
  exportFile(): void;
  importFile(file: File): Promise<boolean>;
  returnHome(): void;
  clearHomeError(): void;
}

function buildAwaitingQueue(state: GameState): NonNullable<ActiveSelection>[] {
  const units = engine
    .unitsAwaitingOrders(state, 0)
    .map((unitId): NonNullable<ActiveSelection> => ({ kind: 'unit', unitId }));
  const cities = engine
    .citiesAwaitingOrders(state, 0)
    .map((cityId): NonNullable<ActiveSelection> => ({ kind: 'city', cityId }));
  return [...units, ...cities];
}

function selectionEquals(a: ActiveSelection, b: ActiveSelection): boolean {
  if (a === null || b === null) return a === b;
  if (a.kind === 'unit' && b.kind === 'unit') return a.unitId === b.unitId;
  if (a.kind === 'city' && b.kind === 'city') return a.cityId === b.cityId;
  return false;
}

function pickSelectionAfterUnitOrder(
  prevState: GameState,
  nextState: GameState,
  actedUnitId: UnitId,
): ActiveSelection {
  const nextUnits = engine.unitsAwaitingOrders(nextState, 0);
  if (nextUnits.includes(actedUnitId)) {
    return { kind: 'unit', unitId: actedUnitId };
  }

  if (nextUnits.length > 0) {
    const prevUnits = engine.unitsAwaitingOrders(prevState, 0);
    const prevIdx = prevUnits.indexOf(actedUnitId);
    if (prevIdx !== -1) {
      const nextSet = new Set(nextUnits);
      for (let offset = 1; offset <= prevUnits.length; offset++) {
        const candidate = prevUnits[(prevIdx + offset) % prevUnits.length];
        if (candidate !== undefined && nextSet.has(candidate)) {
          return { kind: 'unit', unitId: candidate };
        }
      }
    }
    return { kind: 'unit', unitId: nextUnits[0]! };
  }

  const nextCities = engine.citiesAwaitingOrders(nextState, 0);
  if (nextCities.length > 0) {
    return { kind: 'city', cityId: nextCities[0]! };
  }

  return null;
}

export function useGameSession(deps?: SessionDependencies): GameSession {
  const customStorage = deps?.storage;
  const resolveHasSave = (slot: 'auto' | 'manual') =>
    customStorage !== undefined ? hasSavedGame(slot, customStorage) : hasSavedGame(slot);

  const [screen, setScreen] = useState<ScreenMode>('home');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<UnitId | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<CityId | null>(null);
  const [messages, setMessages] = useState<readonly FeedMessage[]>([]);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [hasAutoSave, setHasAutoSave] = useState<boolean>(() => resolveHasSave('auto'));
  const [hasManualSave, setHasManualSave] = useState<boolean>(() => resolveHasSave('manual'));
  const [cameraFocusKey, setCameraFocusKey] = useState<number>(0);
  const [focusedTile, setFocusedTile] = useState<TileIndex | null>(null);
  const [tileFocusKey, setTileFocusKey] = useState<number>(0);

  // Refs hold the latest state and selection synchronously so rapid back-to-back calls never read stale closures.
  const gameStateRef = useRef<GameState | null>(null);
  const selectionRef = useRef<ActiveSelection>(null);
  const nextMessageIdRef = useRef<number>(1);

  const applySelection = useCallback((next: ActiveSelection) => {
    selectionRef.current = next;
    if (next === null) {
      setSelectedUnitId(null);
      setSelectedCityId(null);
    } else if (next.kind === 'unit') {
      setSelectedUnitId(next.unitId);
      setSelectedCityId(null);
    } else {
      setSelectedUnitId(null);
      setSelectedCityId(next.cityId);
    }
  }, []);

  const pushDrafts = useCallback((drafts: readonly FeedDraft[], reset = false) => {
    if (drafts.length === 0 && !reset) return;
    setMessages((prev) => {
      const base = reset ? [] : prev;
      const added: FeedMessage[] = drafts.map((d) => ({
        id: nextMessageIdRef.current++,
        tone: d.tone,
        text: d.text,
      }));
      const combined = [...base, ...added];
      return combined.slice(Math.max(0, combined.length - MAX_FEED_MESSAGES));
    });
  }, []);

  const openLoadedState = useCallback(
    (loadedState: GameState, announcement: string) => {
      const firstAwaiting = buildAwaitingQueue(loadedState)[0] ?? null;
      gameStateRef.current = loadedState;
      setGameState(loadedState);
      applySelection(firstAwaiting);
      setHomeError(null);
      setFocusedTile(null);
      setCameraFocusKey((k) => k + 1);
      pushDrafts([{ tone: 'info', text: announcement }], true);
      setScreen('game');
    },
    [applySelection, pushDrafts],
  );

  const startNewGame = useCallback(
    (options: NewGameOptions) => {
      const freshState = engine.newGame(options);
      const peopleName = freshState.players[0]?.peopleName ?? '';
      openLoadedState(
        freshState,
        peopleName ? `Tour 1 — ${peopleName}` : 'Tour 1',
      );
    },
    [openLoadedState],
  );

  // Single entry point to engine.applyCommand in the entire application.
  const dispatchCommand = useCallback(
    (command: Command): CommandResult | null => {
      const currentState = gameStateRef.current;
      if (!currentState) return null;

      const result = engine.applyCommand(currentState, 0, command);
      if (!result.ok) {
        pushDrafts([{ tone: 'warning', text: formatRefusalReason(result.reason) }]);
        return result;
      }

      const nextState = result.state;
      gameStateRef.current = nextState;
      setGameState(nextState);

      const eventDrafts = formatGameEvents(nextState, result.events);
      if (eventDrafts.length > 0) {
        pushDrafts(eventDrafts);
      }

      if (command.type === 'EndTurn') {
        const firstAwaiting = buildAwaitingQueue(nextState)[0] ?? null;
        applySelection(firstAwaiting);
        const savePromise =
          customStorage !== undefined
            ? saveToSlot('auto', nextState, customStorage)
            : saveToSlot('auto', nextState);
        void savePromise.then((saved) => {
          if (saved) setHasAutoSave(true);
        });
      } else if ('unitId' in command) {
        const nextSelection = pickSelectionAfterUnitOrder(
          currentState,
          nextState,
          command.unitId,
        );
        applySelection(nextSelection);
      } else if ('cityId' in command) {
        const cityExists = nextState.cities.some(
          (c) => c.id === command.cityId && c.owner === 0,
        );
        applySelection(cityExists ? { kind: 'city', cityId: command.cityId } : null);
      }

      return result;
    },
    [applySelection, customStorage, pushDrafts],
  );

  const selectUnit = useCallback(
    (unitId: UnitId | null) => {
      applySelection(unitId === null ? null : { kind: 'unit', unitId });
    },
    [applySelection],
  );

  const selectCity = useCallback(
    (cityId: CityId | null) => {
      applySelection(cityId === null ? null : { kind: 'city', cityId });
    },
    [applySelection],
  );

  const clearSelection = useCallback(() => {
    applySelection(null);
  }, [applySelection]);

  const selectOnTile = useCallback(
    (tileIndex: TileIndex) => {
      const state = gameStateRef.current;
      if (!state) return;
      const currentSel = selectionRef.current;

      const ownUnits = state.units.filter((u) => u.owner === 0 && u.tile === tileIndex);
      const ownCity = state.cities.find((c) => c.owner === 0 && c.tile === tileIndex) ?? null;
      if (ownUnits.length === 0 && ownCity === null) return;

      const awaitingIds = new Set(engine.unitsAwaitingOrders(state, 0));
      const awaitingHere = ownUnits.filter((u) => awaitingIds.has(u.id));

      if (currentSel?.kind === 'unit') {
        const idx = ownUnits.findIndex((u) => u.id === currentSel.unitId);
        if (idx !== -1) {
          if (idx + 1 < ownUnits.length) {
            applySelection({ kind: 'unit', unitId: ownUnits[idx + 1]!.id });
            return;
          }
          if (ownCity !== null) {
            applySelection({ kind: 'city', cityId: ownCity.id });
            return;
          }
          if (ownUnits.length > 1) {
            applySelection({ kind: 'unit', unitId: ownUnits[0]!.id });
            return;
          }
          return;
        }
      }

      if (currentSel?.kind === 'city' && ownCity !== null && currentSel.cityId === ownCity.id) {
        if (ownUnits.length > 0) {
          const preferred = awaitingHere[0] ?? ownUnits[0]!;
          applySelection({ kind: 'unit', unitId: preferred.id });
        }
        return;
      }

      // Clicking a city tile opens the city unless one of your units awaits an order there.
      if (awaitingHere.length > 0) {
        applySelection({ kind: 'unit', unitId: awaitingHere[0]!.id });
        return;
      }
      if (ownCity !== null) {
        applySelection({ kind: 'city', cityId: ownCity.id });
        return;
      }
      if (ownUnits.length > 0) {
        applySelection({ kind: 'unit', unitId: ownUnits[0]!.id });
      }
    },
    [applySelection],
  );

  const selectNextAwaiting = useCallback(() => {
    const state = gameStateRef.current;
    if (!state) return;
    const queue = buildAwaitingQueue(state);
    if (queue.length === 0) return;

    const currentSel = selectionRef.current;
    const currentIdx = queue.findIndex((item) => selectionEquals(item, currentSel));
    const nextItem = queue[(currentIdx + 1) % queue.length] ?? queue[0]!;
    applySelection(nextItem);

    const tile =
      nextItem.kind === 'unit'
        ? state.units.find((u) => u.id === nextItem.unitId)?.tile
        : state.cities.find((c) => c.id === nextItem.cityId)?.tile;
    if (tile !== undefined) {
      setFocusedTile(tile);
      setTileFocusKey((k) => k + 1);
    }
  }, [applySelection]);

  const handleLoadResult = useCallback(
    (result: LoadResult, successMessage: string): boolean => {
      if (!result.ok) {
        const errText = formatLoadError(result);
        if (screen === 'home') {
          setHomeError(errText);
        } else {
          pushDrafts([{ tone: 'warning', text: errText }]);
        }
        return false;
      }
      openLoadedState(result.state, successMessage);
      return true;
    },
    [openLoadedState, pushDrafts, screen],
  );

  const saveManual = useCallback(async (): Promise<boolean> => {
    const state = gameStateRef.current;
    if (!state) return false;
    const ok =
      customStorage !== undefined
        ? await saveToSlot('manual', state, customStorage)
        : await saveToSlot('manual', state);
    if (ok) {
      setHasManualSave(true);
      pushDrafts([{ tone: 'success', text: UI_LABELS.saveSuccess }]);
    } else {
      pushDrafts([{ tone: 'warning', text: UI_LABELS.saveError }]);
    }
    return ok;
  }, [customStorage, pushDrafts]);

  const loadManual = useCallback(async (): Promise<boolean> => {
    const result =
      customStorage !== undefined
        ? await loadFromSlot('manual', customStorage)
        : await loadFromSlot('manual');
    return handleLoadResult(result, UI_LABELS.loadSuccess);
  }, [customStorage, handleLoadResult]);

  const continueAuto = useCallback(async (): Promise<boolean> => {
    const result =
      customStorage !== undefined
        ? await loadFromSlot('auto', customStorage)
        : await loadFromSlot('auto');
    return handleLoadResult(result, UI_LABELS.loadSuccess);
  }, [customStorage, handleLoadResult]);

  const exportFile = useCallback(() => {
    const state = gameStateRef.current;
    if (!state) return;
    downloadSaveFile(state);
    pushDrafts([{ tone: 'info', text: UI_LABELS.exportSuccess }]);
  }, [pushDrafts]);

  const importFile = useCallback(
    async (file: File): Promise<boolean> => {
      const result = await importSaveFile(file);
      return handleLoadResult(result, UI_LABELS.importSuccess);
    },
    [handleLoadResult],
  );

  const returnHome = useCallback(() => {
    setHasAutoSave(
      customStorage !== undefined ? hasSavedGame('auto', customStorage) : hasSavedGame('auto'),
    );
    setHasManualSave(
      customStorage !== undefined ? hasSavedGame('manual', customStorage) : hasSavedGame('manual'),
    );
    setHomeError(null);
    setScreen('home');
  }, [customStorage]);

  const clearHomeError = useCallback(() => {
    setHomeError(null);
  }, []);

  return {
    screen,
    gameState,
    selectedUnitId,
    selectedCityId,
    messages,
    homeError,
    hasAutoSave,
    hasManualSave,
    cameraFocusKey,
    focusedTile,
    tileFocusKey,
    startNewGame,
    dispatchCommand,
    selectUnit,
    selectCity,
    clearSelection,
    selectOnTile,
    selectNextAwaiting,
    saveManual,
    loadManual,
    continueAuto,
    exportFile,
    importFile,
    returnHome,
    clearHomeError,
  };
}
