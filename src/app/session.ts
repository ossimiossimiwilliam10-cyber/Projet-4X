import { useCallback, useEffect, useRef, useState } from 'react';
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
  formatSaveFailure,
  formatSaveSuccess,
  UI_LABELS,
  type FeedDraft,
  type MessageTone,
} from '../ui/labels';
import { engine } from './engine';
import {
  downloadSaveFile,
  getDefaultStorage,
  importSaveFile,
  type KeyValueStorage,
} from './storage';
import { vault, type SaveDrawer, type SaveVault } from './vault';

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
  /** The old localStorage, for the one-time recovery of the old saves; the tests inject one. */
  storage?: KeyValueStorage | null;
  /** The vault that keeps the drawers; the tests inject their own. */
  vault?: SaveVault;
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
  vaultAvailable: boolean;
  drawers: readonly SaveDrawer[];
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
  loadDrawer(id: number): Promise<boolean>;
  deleteDrawer(id: number): Promise<boolean>;
  refreshDrawers(): Promise<void>;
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

function latestManualDrawerName(drawers: readonly SaveDrawer[]): SaveDrawer | null {
  const manual = drawers.filter((drawer) => drawer.type === 'manual');
  return manual[0] ?? null;
}

export function useGameSession(deps?: SessionDependencies): GameSession {
  const customStorage = deps?.storage;
  const activeVault: SaveVault = deps?.vault ?? vault;

  const [screen, setScreen] = useState<ScreenMode>('home');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<UnitId | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<CityId | null>(null);
  const [messages, setMessages] = useState<readonly FeedMessage[]>([]);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [drawers, setDrawers] = useState<readonly SaveDrawer[]>([]);
  const [vaultAvailable, setVaultAvailable] = useState<boolean>(false);
  const [cameraFocusKey, setCameraFocusKey] = useState<number>(0);
  const [focusedTile, setFocusedTile] = useState<TileIndex | null>(null);
  const [tileFocusKey, setTileFocusKey] = useState<number>(0);

  // Refs hold the latest state and selection synchronously so rapid back-to-back calls never read stale closures.
  const gameStateRef = useRef<GameState | null>(null);
  const selectionRef = useRef<ActiveSelection>(null);
  const nextMessageIdRef = useRef<number>(1);
  const autoSaveFailureShownRef = useRef<boolean>(false);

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
      autoSaveFailureShownRef.current = false;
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

  const refreshDrawers = useCallback(async (): Promise<void> => {
    setDrawers(await activeVault.listDrawers());
  }, [activeVault]);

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
        void (async () => {
          const saved = await activeVault.saveAutoDrawer(nextState);
          if (saved.ok) {
            await refreshDrawers();
            return;
          }
          // A failed automatic save is said once per session, not every turn, with what to do.
          if (!autoSaveFailureShownRef.current) {
            autoSaveFailureShownRef.current = true;
            pushDrafts([{ tone: 'warning', text: UI_LABELS.autoSaveError }]);
          }
        })();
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
    [activeVault, applySelection, pushDrafts, refreshDrawers],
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

  // At launch: ask the browser to keep the data, recover the old localStorage saves once,
  // and say on the home screen when there is no IndexedDB at all.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const available = await activeVault.available();
      if (cancelled) return;
      setVaultAvailable(available);
      if (!available) return;
      const legacyStorage = customStorage !== undefined ? customStorage : getDefaultStorage();
      await activeVault.migrateLegacySaves(legacyStorage);
      await refreshDrawers();
      void activeVault.requestPersistence();
    })();
    return () => {
      cancelled = true;
    };
  }, [activeVault, customStorage, refreshDrawers]);

  const saveManual = useCallback(async (): Promise<boolean> => {
    const state = gameStateRef.current;
    if (!state) return false;
    const result = await activeVault.saveDrawer(state, { type: 'manual' });
    if (result.ok) {
      await refreshDrawers();
      pushDrafts([{ tone: 'success', text: formatSaveSuccess(result.drawer.name) }]);
      return true;
    }
    pushDrafts([{ tone: 'warning', text: formatSaveFailure(result.reason) }]);
    return false;
  }, [activeVault, pushDrafts, refreshDrawers]);

  const loadManual = useCallback(async (): Promise<boolean> => {
    const list = await activeVault.listDrawers();
    const latest = latestManualDrawerName(list);
    if (latest === null) {
      pushDrafts([{ tone: 'warning', text: UI_LABELS.noManualSave }]);
      return false;
    }
    const game = await activeVault.loadDrawer(latest.id);
    if (game === null) {
      return handleLoadResult({ ok: false, reason: 'Unreadable' }, UI_LABELS.loadSuccess);
    }
    return handleLoadResult(game.result, UI_LABELS.loadSuccess);
  }, [activeVault, handleLoadResult, pushDrafts]);

  const loadDrawer = useCallback(
    async (id: number): Promise<boolean> => {
      const game = await activeVault.loadDrawer(id);
      if (game === null) {
        return handleLoadResult({ ok: false, reason: 'Unreadable' }, UI_LABELS.loadSuccess);
      }
      return handleLoadResult(game.result, UI_LABELS.loadSuccess);
    },
    [activeVault, handleLoadResult],
  );

  const deleteDrawer = useCallback(
    async (id: number): Promise<boolean> => {
      const deleted = await activeVault.deleteDrawer(id);
      await refreshDrawers();
      if (!deleted) {
        pushDrafts([{ tone: 'warning', text: UI_LABELS.deleteError }]);
      }
      return deleted;
    },
    [activeVault, pushDrafts, refreshDrawers],
  );

  const continueAuto = useCallback(async (): Promise<boolean> => {
    const latest = await activeVault.loadLatestAuto();
    if (latest === null) {
      setHomeError(UI_LABELS.noAutoSave);
      return false;
    }
    if (!latest.game.result.ok) {
      return handleLoadResult(latest.game.result, UI_LABELS.loadSuccess);
    }
    // « Continuer » takes the most recent save that loads; if one was skipped, say it.
    const skipped = latest.skipped;
    const announcement =
      skipped > 0
        ? `La sauvegarde automatique la plus récente est illisible : reprise de la précédente (${skipped} ignorée${skipped > 1 ? 's' : ''}).`
        : UI_LABELS.loadSuccess;
    return handleLoadResult(latest.game.result, announcement);
  }, [activeVault, handleLoadResult]);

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
    setHomeError(null);
    setScreen('home');
    void refreshDrawers();
  }, [refreshDrawers]);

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
    hasAutoSave: drawers.some((drawer) => drawer.type === 'auto'),
    hasManualSave: drawers.some((drawer) => drawer.type === 'manual'),
    vaultAvailable,
    drawers,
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
    loadDrawer,
    deleteDrawer,
    refreshDrawers,
    exportFile,
    importFile,
    returnHome,
    clearHomeError,
  };
}
