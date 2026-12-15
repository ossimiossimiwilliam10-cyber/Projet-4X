import { useCallback, useRef, useState } from 'react';
import type {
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

const MAX_FEED_MESSAGES = 7;

export interface SessionDependencies {
  storage?: KeyValueStorage | null;
}

export interface GameSession {
  screen: ScreenMode;
  gameState: GameState | null;
  selectedUnitId: UnitId | null;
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
  selectUnitOnTile(tileIndex: TileIndex): void;
  selectNextAwaitingUnit(): void;
  saveManual(): Promise<boolean>;
  loadManual(): Promise<boolean>;
  continueAuto(): Promise<boolean>;
  exportFile(): void;
  importFile(file: File): Promise<boolean>;
  returnHome(): void;
  clearHomeError(): void;
}

export function useGameSession(deps?: SessionDependencies): GameSession {
  const customStorage = deps?.storage;
  const resolveHasSave = (slot: 'auto' | 'manual') =>
    customStorage !== undefined ? hasSavedGame(slot, customStorage) : hasSavedGame(slot);

  const [screen, setScreen] = useState<ScreenMode>('home');
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [selectedUnitId, setSelectedUnitId] = useState<UnitId | null>(null);
  const [messages, setMessages] = useState<readonly FeedMessage[]>([]);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [hasAutoSave, setHasAutoSave] = useState<boolean>(() => resolveHasSave('auto'));
  const [hasManualSave, setHasManualSave] = useState<boolean>(() => resolveHasSave('manual'));
  const [cameraFocusKey, setCameraFocusKey] = useState<number>(0);
  const [focusedTile, setFocusedTile] = useState<TileIndex | null>(null);
  const [tileFocusKey, setTileFocusKey] = useState<number>(0);

  const nextMessageIdRef = useRef<number>(1);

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
      const firstUnit = engine.unitsAwaitingOrders(loadedState, 0)[0] ?? null;
      setGameState(loadedState);
      setSelectedUnitId(firstUnit);
      setHomeError(null);
      setFocusedTile(null);
      setCameraFocusKey((k) => k + 1);
      pushDrafts([{ tone: 'info', text: announcement }], true);
      setScreen('game');
    },
    [pushDrafts],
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
      if (!gameState) return null;

      const result = engine.applyCommand(gameState, 0, command);
      if (!result.ok) {
        pushDrafts([{ tone: 'warning', text: formatRefusalReason(result.reason) }]);
        return result;
      }

      const nextState = result.state;
      setGameState(nextState);

      const eventDrafts = formatGameEvents(nextState, result.events);
      if (eventDrafts.length > 0) {
        pushDrafts(eventDrafts);
      }

      if (command.type === 'EndTurn') {
        const firstAwaiting = engine.unitsAwaitingOrders(nextState, 0)[0] ?? null;
        setSelectedUnitId(firstAwaiting);
        const savePromise =
          customStorage !== undefined
            ? saveToSlot('auto', nextState, customStorage)
            : saveToSlot('auto', nextState);
        void savePromise.then((saved) => {
          if (saved) setHasAutoSave(true);
        });
      } else if (command.type === 'FoundCity' || command.type === 'SkipUnit') {
        const nextAwaiting = engine.unitsAwaitingOrders(nextState, 0)[0] ?? null;
        setSelectedUnitId(nextAwaiting);
      } else if (command.type === 'MoveUnit') {
        const stillExists = nextState.units.some((u) => u.id === command.unitId && u.owner === 0);
        setSelectedUnitId(stillExists ? command.unitId : null);
      }

      return result;
    },
    [customStorage, gameState, pushDrafts],
  );

  const selectUnit = useCallback((unitId: UnitId | null) => {
    setSelectedUnitId(unitId);
  }, []);

  const selectUnitOnTile = useCallback(
    (tileIndex: TileIndex) => {
      if (!gameState) return;
      const ownUnits = gameState.units.filter((u) => u.owner === 0 && u.tile === tileIndex);
      if (ownUnits.length === 0) return;

      const currentIdx = ownUnits.findIndex((u) => u.id === selectedUnitId);
      if (currentIdx !== -1 && ownUnits.length > 1) {
        const nextUnit = ownUnits[(currentIdx + 1) % ownUnits.length];
        if (nextUnit) setSelectedUnitId(nextUnit.id);
        return;
      }

      const awaitingSet = new Set(engine.unitsAwaitingOrders(gameState, 0));
      const preferred = ownUnits.find((u) => awaitingSet.has(u.id)) ?? ownUnits[0];
      if (preferred) {
        setSelectedUnitId(preferred.id);
      }
    },
    [gameState, selectedUnitId],
  );

  const selectNextAwaitingUnit = useCallback(() => {
    if (!gameState) return;
    const awaiting = engine.unitsAwaitingOrders(gameState, 0);
    if (awaiting.length === 0) return;

    const currentIdx = selectedUnitId !== null ? awaiting.indexOf(selectedUnitId) : -1;
    const nextId = awaiting[(currentIdx + 1) % awaiting.length] ?? awaiting[0] ?? null;
    setSelectedUnitId(nextId);

    if (nextId !== null) {
      const unit = gameState.units.find((u) => u.id === nextId);
      if (unit) {
        setFocusedTile(unit.tile);
        setTileFocusKey((k) => k + 1);
      }
    }
  }, [gameState, selectedUnitId]);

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
    if (!gameState) return false;
    const ok =
      customStorage !== undefined
        ? await saveToSlot('manual', gameState, customStorage)
        : await saveToSlot('manual', gameState);
    if (ok) {
      setHasManualSave(true);
      pushDrafts([{ tone: 'success', text: UI_LABELS.saveSuccess }]);
    } else {
      pushDrafts([{ tone: 'warning', text: UI_LABELS.saveError }]);
    }
    return ok;
  }, [customStorage, gameState, pushDrafts]);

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
    if (!gameState) return;
    downloadSaveFile(gameState);
    pushDrafts([{ tone: 'info', text: UI_LABELS.exportSuccess }]);
  }, [gameState, pushDrafts]);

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
    selectUnitOnTile,
    selectNextAwaitingUnit,
    saveManual,
    loadManual,
    continueAuto,
    exportFile,
    importFile,
    returnHome,
    clearHomeError,
  };
}
