import { useCallback, useEffect, useMemo, useState } from 'react';
import { engine } from '../app/engine';
import type { FeedMessage } from '../app/session';
import type { SaveDrawer } from '../app/vault';
import {
  Visibility,
  type CityId,
  type Command,
  type GameState,
  type PathPlan,
  type ProductionOption,
  type TileIndex,
  type UnitId,
  type WorkOption,
} from '../engine/contract';
import MapView from '../render/MapView';
import type { CityOverlayData } from '../render/WorldRenderer';
import CityPanel from './CityPanel';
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
import SaveDrawers from './SaveDrawers';
import TopBar from './TopBar';
import UnitPanel from './UnitPanel';

const EMPTY_TILES: readonly TileIndex[] = [];
const EMPTY_COMMANDS: readonly Command[] = [];
const EMPTY_WORK_OPTIONS: readonly WorkOption[] = [];
const EMPTY_PRODUCTION_OPTIONS: readonly ProductionOption[] = [];

export interface GameScreenProps {
  gameState: GameState;
  selectedUnitId: UnitId | null;
  selectedCityId: CityId | null;
  messages: readonly FeedMessage[];
  drawers: readonly SaveDrawer[];
  cameraFocusKey: number;
  focusedTile: TileIndex | null;
  tileFocusKey: number;
  onCommand(command: Command): void;
  onSelectCity(cityId: CityId | null): void;
  onClearSelection(): void;
  onSelectOnTile(tile: TileIndex): void;
  onSelectNextAwaiting(): void;
  onSaveManual(): Promise<boolean>;
  onLoadDrawer(id: number): Promise<boolean>;
  onDeleteDrawer(id: number): Promise<boolean>;
  onExportFile(): void;
  onImportFile(file: File): Promise<boolean>;
  onReturnHome(): void;
}

export default function GameScreen({
  gameState,
  selectedUnitId,
  selectedCityId,
  messages,
  drawers,
  cameraFocusKey,
  focusedTile,
  tileFocusKey,
  onCommand,
  onSelectCity,
  onClearSelection,
  onSelectOnTile,
  onSelectNextAwaiting,
  onSaveManual,
  onLoadDrawer,
  onDeleteDrawer,
  onExportFile,
  onImportFile,
  onReturnHome,
}: GameScreenProps) {
  const [hoveredTile, setHoveredTile] = useState<TileIndex | null>(null);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [drawersOpen, setDrawersOpen] = useState<boolean>(false);
  const [showFps, setShowFps] = useState<boolean>(false);
  const [devRevealAll, setDevRevealAll] = useState<boolean>(false);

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

  const workOptions = useMemo(
    () => (selectedUnit ? engine.workOptions(gameState, selectedUnit.id) : EMPTY_WORK_OPTIONS),
    [gameState, selectedUnit],
  );

  const selectedCity = useMemo(
    () =>
      selectedCityId !== null
        ? (gameState.cities.find((c) => c.id === selectedCityId && c.owner === 0) ?? null)
        : null,
    [gameState.cities, selectedCityId],
  );

  const selectedCityReport = useMemo(
    () => (selectedCity ? engine.cityReport(gameState, selectedCity.id) : null),
    [gameState, selectedCity],
  );

  const selectedCityProductionOptions = useMemo(
    () =>
      selectedCity
        ? engine.productionOptions(gameState, selectedCity.id)
        : EMPTY_PRODUCTION_OPTIONS,
    [gameState, selectedCity],
  );

  const selectedCityOverlay = useMemo<CityOverlayData | null>(() => {
    if (!selectedCity || !selectedCityReport) return null;
    const workedSet = new Set(selectedCityReport.workedTiles);
    return {
      cityId: selectedCity.id,
      cityTile: selectedCity.tile,
      tiles: selectedCityReport.workableTiles.map((tile) => ({
        tile,
        worked: workedSet.has(tile),
        yield: engine.tileYield(gameState, tile),
      })),
    };
  }, [gameState, selectedCity, selectedCityReport]);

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
    const vis =
      import.meta.env.DEV && devRevealAll
        ? Visibility.Visible
        : (humanPlayer?.visibility[hoveredTile] ?? Visibility.Unknown);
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
  }, [devRevealAll, gameState, hoveredTile, humanPlayer, pathPlan, selectedUnit]);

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

      if (import.meta.env.DEV && (event.code === 'F9' || event.key === 'F9')) {
        event.preventDefault();
        setDevRevealAll((prev) => !prev);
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

  const handleMenuOpenLoad = () => {
    setMenuOpen(false);
    setDrawersOpen(true);
  };

  const handleDrawerLoad = (id: number) => {
    void onLoadDrawer(id).then((loaded) => {
      if (loaded) {
        setDrawersOpen(false);
        setMenuOpen(false);
      }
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
          selectedCityOverlay={selectedCityOverlay}
          reachableTiles={reachableTiles}
          hoveredTile={hoveredTile}
          pathPlan={pathPlan}
          cameraFocusKey={cameraFocusKey}
          focusedTile={focusedTile}
          tileFocusKey={tileFocusKey}
          showFps={showFps}
          devRevealAll={devRevealAll}
          onHoverTile={setHoveredTile}
          onLeftClickTile={onSelectOnTile}
          onRightClickTile={handleRightClickTile}
          onClickCityBanner={onSelectCity}
        />

        <EventFeed messages={messages} />

        {selectedUnit && selectedUnitInfo && (
          <UnitPanel
            unit={selectedUnit}
            unitInfo={selectedUnitInfo}
            legalCommands={legalCommands}
            workOptions={workOptions}
            onCommand={onCommand}
          />
        )}

        {selectedCity && selectedCityReport && (
          <CityPanel
            city={selectedCity}
            report={selectedCityReport}
            productionOptions={selectedCityProductionOptions}
            onCommand={onCommand}
            onClose={onClearSelection}
          />
        )}

        <div className="status-strip">
          {hoveredDescription && <span className="tile-readout">{hoveredDescription}</span>}
          <span className="shortcut-readout">
            Entrée : Fin du tour · Tab : Ordre suiv. · F3 : IPS
            {import.meta.env.DEV ? ' · F9 : Carte (dev)' : ''}
          </span>
        </div>
      </div>

      {menuOpen && (
        <GameMenu
          onSave={handleMenuSave}
          onOpenLoad={handleMenuOpenLoad}
          onExport={handleMenuExport}
          onImport={handleMenuImport}
          onReturnHome={handleMenuReturnHome}
          onClose={() => setMenuOpen(false)}
        />
      )}

      {drawersOpen && (
        <SaveDrawers
          drawers={drawers}
          onLoad={handleDrawerLoad}
          onDelete={(id) => {
            void onDeleteDrawer(id);
          }}
          onClose={() => setDrawersOpen(false)}
        />
      )}
    </div>
  );
}
