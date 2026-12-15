import { useCallback, useEffect, useMemo, useState } from 'react';
import { engine } from '../app/engine';
import type { FeedMessage } from '../app/session';
import {
  Visibility,
  type CityId,
  type Command,
  type GameState,
  type PathPlan,
  type TileIndex,
  type UnitId,
} from '../engine/contract';
import MapView from '../render/MapView';
import EventFeed from './EventFeed';
import GameMenu from './GameMenu';
import {
  formatPathArrival,
  IMPROVEMENT_LABELS,
  RELIEF_LABELS,
  TERRAIN_LABELS,
  UI_LABELS,
  VEGETATION_LABELS,
} from './labels';
import TopBar from './TopBar';
import UnitPanel from './UnitPanel';

const EMPTY_TILES: readonly TileIndex[] = [];
const EMPTY_COMMANDS: readonly Command[] = [];

export interface GameScreenProps {
  gameState: GameState;
  selectedUnitId: UnitId | null;
  selectedCityId: CityId | null;
  messages: readonly FeedMessage[];
  hasManualSave: boolean;
  cameraFocusKey: number;
  focusedTile: TileIndex | null;
  tileFocusKey: number;
  onCommand(command: Command): void;
  onSelectCity(cityId: CityId | null): void;
  onClearSelection(): void;
  onSelectOnTile(tile: TileIndex): void;
  onSelectNextAwaiting(): void;
  onSaveManual(): Promise<boolean>;
  onLoadManual(): Promise<boolean>;
  onExportFile(): void;
  onImportFile(file: File): Promise<boolean>;
  onReturnHome(): void;
}

export default function GameScreen({
  gameState,
  selectedUnitId,
  selectedCityId: _selectedCityId,
  messages,
  hasManualSave,
  cameraFocusKey,
  focusedTile,
  tileFocusKey,
  onCommand,
  onSelectCity: _onSelectCity,
  onClearSelection,
  onSelectOnTile,
  onSelectNextAwaiting,
  onSaveManual,
  onLoadManual,
  onExportFile,
  onImportFile,
  onReturnHome,
}: GameScreenProps) {
  void _selectedCityId;
  void _onSelectCity;
  const [hoveredTile, setHoveredTile] = useState<TileIndex | null>(null);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [showFps, setShowFps] = useState<boolean>(false);

  const humanPlayer = gameState.players[0];
  const peopleName = humanPlayer?.peopleName ?? 'Peuple';

  const awaitingUnits = useMemo(
    () => engine.unitsAwaitingOrders(gameState, 0),
    [gameState],
  );

  const awaitingCities = useMemo(
    () => engine.citiesAwaitingOrders(gameState, 0),
    [gameState],
  );

  const selectedUnit = useMemo(
    () =>
      selectedUnitId !== null
        ? (gameState.units.find((u) => u.id === selectedUnitId && u.owner === 0) ?? null)
        : null,
    [gameState.units, selectedUnitId],
  );

  const selectedUnitInfo = useMemo(
    () => (selectedUnit ? engine.unitTypeInfo(selectedUnit.type) : null),
    [selectedUnit],
  );

  const reachableTiles = useMemo(
    () => (selectedUnit ? engine.reachableTiles(gameState, selectedUnit.id) : EMPTY_TILES),
    [gameState, selectedUnit],
  );

  const legalCommands = useMemo(
    () => (selectedUnit ? engine.legalCommands(gameState, selectedUnit.id) : EMPTY_COMMANDS),
    [gameState, selectedUnit],
  );

  const pathPlan = useMemo<PathPlan | null>(() => {
    if (!selectedUnit) return null;
    const target =
      hoveredTile !== null && hoveredTile !== selectedUnit.tile
        ? hoveredTile
        : selectedUnit.destination !== null && selectedUnit.destination !== selectedUnit.tile
          ? selectedUnit.destination
          : null;
    if (target === null) return null;
    return engine.findPath(gameState, selectedUnit.id, target);
  }, [gameState, hoveredTile, selectedUnit]);

  const hoveredDescription = useMemo<string | null>(() => {
    if (hoveredTile === null) return null;
    const vis = humanPlayer?.visibility[hoveredTile] ?? Visibility.Unknown;
    if (vis === Visibility.Unknown) {
      return UI_LABELS.unknownTile;
    }
    const tile = gameState.map.tiles[hoveredTile];
    if (!tile) return null;

    const parts: string[] = [TERRAIN_LABELS[tile.terrain]];
    if (tile.relief !== 'flat') {
      parts.push(RELIEF_LABELS[tile.relief]);
    }
    if (tile.vegetation !== 'none') {
      parts.push(VEGETATION_LABELS[tile.vegetation]);
    }
    if (tile.improvement !== null) {
      parts.push(IMPROVEMENT_LABELS[tile.improvement]);
    }
    const city = gameState.cities.find((c) => c.tile === hoveredTile);
    if (city) {
      parts.push(`${city.name} · ${city.population}`);
    } else if (tile.owner !== null) {
      const ownerName = gameState.players[tile.owner]?.peopleName;
      if (ownerName) parts.push(ownerName);
    }
    if (pathPlan && hoveredTile !== selectedUnit?.tile) {
      parts.push(formatPathArrival(pathPlan.turns));
    }
    return parts.join(' · ');
  }, [gameState, hoveredTile, humanPlayer, pathPlan, selectedUnit]);

  const handleRightClickTile = useCallback(
    (tile: TileIndex) => {
      if (selectedUnitId === null) return;
      onCommand({ type: 'MoveUnit', unitId: selectedUnitId, to: tile });
    },
    [onCommand, selectedUnitId],
  );

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isFormField =
        target !== null &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT');

      if (event.code === 'F3' || event.key === 'F3') {
        event.preventDefault();
        setShowFps((prev) => !prev);
        return;
      }

      if (event.key === 'Escape' || event.code === 'Escape') {
        event.preventDefault();
        if (menuOpen) {
          setMenuOpen(false);
        } else {
          onClearSelection();
        }
        return;
      }

      if (menuOpen || isFormField) return;

      if (event.key === 'Tab' || event.code === 'Tab') {
        event.preventDefault();
        onSelectNextAwaiting();
        return;
      }

      if (
        event.key === 'Enter' ||
        event.code === 'Enter' ||
        event.code === 'NumpadEnter'
      ) {
        event.preventDefault();
        onCommand({ type: 'EndTurn' });
        return;
      }

      if (
        !event.ctrlKey &&
        !event.metaKey &&
        !event.altKey &&
        (event.code === 'KeyF' || event.key === 'f' || event.key === 'F')
      ) {
        if (selectedUnitId !== null) {
          event.preventDefault();
          onCommand({ type: 'FoundCity', unitId: selectedUnitId });
        }
        return;
      }

      if (event.code === 'Space' || event.key === ' ') {
        if (selectedUnitId !== null) {
          event.preventDefault();
          onCommand({ type: 'SkipUnit', unitId: selectedUnitId });
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen, onClearSelection, onCommand, onSelectNextAwaiting, selectedUnitId]);

  const handleMenuSave = () => {
    void onSaveManual().then((saved) => {
      if (saved) setMenuOpen(false);
    });
  };

  const handleMenuLoad = () => {
    void onLoadManual().then((loaded) => {
      if (loaded) setMenuOpen(false);
    });
  };

  const handleMenuExport = () => {
    onExportFile();
    setMenuOpen(false);
  };

  const handleMenuImport = (file: File) => {
    void onImportFile(file).then((loaded) => {
      if (loaded) setMenuOpen(false);
    });
  };

  const handleMenuReturnHome = () => {
    setMenuOpen(false);
    onReturnHome();
  };

  return (
    <div className="game-shell">
      <TopBar
        turn={gameState.turn}
        peopleName={peopleName}
        awaitingUnitsCount={awaitingUnits.length}
        awaitingCitiesCount={awaitingCities.length}
        onSelectNextAwaiting={onSelectNextAwaiting}
        onEndTurn={() => onCommand({ type: 'EndTurn' })}
        onToggleMenu={() => setMenuOpen((prev) => !prev)}
      />

      <div className="game-stage">
        <MapView
          gameState={gameState}
          selectedUnitId={selectedUnit?.id ?? null}
          reachableTiles={reachableTiles}
          hoveredTile={hoveredTile}
          pathPlan={pathPlan}
          cameraFocusKey={cameraFocusKey}
          focusedTile={focusedTile}
          tileFocusKey={tileFocusKey}
          showFps={showFps}
          onHoverTile={setHoveredTile}
          onLeftClickTile={onSelectOnTile}
          onRightClickTile={handleRightClickTile}
        />

        <EventFeed messages={messages} />

        {selectedUnit && selectedUnitInfo && (
          <UnitPanel
            unit={selectedUnit}
            unitInfo={selectedUnitInfo}
            legalCommands={legalCommands}
            onCommand={onCommand}
          />
        )}

        <div className="status-strip">
          {hoveredDescription && <span className="tile-readout">{hoveredDescription}</span>}
          <span className="shortcut-readout">
            Entrée : Fin du tour · Tab : Ordre suiv. · F3 : IPS
          </span>
        </div>
      </div>

      {menuOpen && (
        <GameMenu
          hasManualSave={hasManualSave}
          onSave={handleMenuSave}
          onLoad={handleMenuLoad}
          onExport={handleMenuExport}
          onImport={handleMenuImport}
          onReturnHome={handleMenuReturnHome}
          onClose={() => setMenuOpen(false)}
        />
      )}
    </div>
  );
}
