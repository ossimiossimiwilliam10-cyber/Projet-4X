import { useEffect, useRef, useState } from 'react';
import type { CityId, GameState, PathPlan, TileIndex, UnitId } from '../engine/contract';
import { WorldRenderer, type CityOverlayData, type FpsStats } from './WorldRenderer';

export interface MapViewProps {
  gameState: GameState;
  selectedUnitId: UnitId | null;
  selectedCityOverlay?: CityOverlayData | null;
  reachableTiles: readonly TileIndex[];
  hoveredTile: TileIndex | null;
  pathPlan: PathPlan | null;
  cameraFocusKey: number;
  focusedTile: TileIndex | null;
  tileFocusKey: number;
  showFps: boolean;
  devRevealAll?: boolean;
  onHoverTile(tile: TileIndex | null): void;
  onLeftClickTile(tile: TileIndex): void;
  onRightClickTile(tile: TileIndex): void;
  onClickCityBanner?(cityId: CityId): void;
}

export default function MapView({
  gameState,
  selectedUnitId,
  selectedCityOverlay = null,
  reachableTiles,
  hoveredTile,
  pathPlan,
  cameraFocusKey,
  focusedTile,
  tileFocusKey,
  showFps,
  devRevealAll = false,
  onHoverTile,
  onLeftClickTile,
  onRightClickTile,
  onClickCityBanner,
}: MapViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<WorldRenderer | null>(null);
  const [fpsStats, setFpsStats] = useState<FpsStats | null>(null);

  const callbacksRef = useRef({
    onHoverTile,
    onLeftClickTile,
    onRightClickTile,
    onClickCityBanner,
  });
  useEffect(() => {
    callbacksRef.current = {
      onHoverTile,
      onLeftClickTile,
      onRightClickTile,
      onClickCityBanner,
    };
  }, [onHoverTile, onLeftClickTile, onRightClickTile, onClickCityBanner]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new WorldRenderer(host, {
      onHoverTile: (tile) => callbacksRef.current.onHoverTile(tile),
      onLeftClickTile: (tile) => callbacksRef.current.onLeftClickTile(tile),
      onRightClickTile: (tile) => callbacksRef.current.onRightClickTile(tile),
      onClickCityBanner: (cityId) => callbacksRef.current.onClickCityBanner?.(cityId),
      onFpsSample: (stats) => setFpsStats(stats),
    });
    rendererRef.current = renderer;

    void renderer.init();

    return () => {
      renderer.destroy();
      if (rendererRef.current === renderer) {
        rendererRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    rendererRef.current?.setState(gameState);
  }, [gameState]);

  useEffect(() => {
    rendererRef.current?.setOverlay({
      selectedUnitId,
      selectedCityOverlay,
      reachableTiles,
      hoveredTile,
      pathPlan,
    });
  }, [selectedUnitId, selectedCityOverlay, reachableTiles, hoveredTile, pathPlan]);

  useEffect(() => {
    rendererRef.current?.centerOnHuman();
  }, [cameraFocusKey]);

  useEffect(() => {
    if (focusedTile !== null && tileFocusKey > 0) {
      rendererRef.current?.focusTile(focusedTile);
    }
  }, [focusedTile, tileFocusKey]);

  useEffect(() => {
    rendererRef.current?.setFpsEnabled(showFps);
  }, [showFps]);

  useEffect(() => {
    rendererRef.current?.setDevRevealAll(devRevealAll);
  }, [devRevealAll]);

  return (
    <div className="map-viewport" ref={hostRef}>
      {showFps && (
        <div className="fps-badge" aria-live="off">
          <span>{fpsStats ? `${fpsStats.fps} IPS` : '… IPS'}</span>
          {fpsStats && (
            <span className="fps-detail">
              {fpsStats.frameMs} ms · blocs {fpsStats.visibleChunks}/{fpsStats.totalChunks}
            </span>
          )}
          {import.meta.env.DEV && devRevealAll && (
            <span className="fps-dev-note">DEV (F9) : carte entière</span>
          )}
        </div>
      )}
    </div>
  );
}
