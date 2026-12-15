import { useEffect, useRef, useState } from 'react';
import type { GameState, PathPlan, TileIndex, UnitId } from '../engine/contract';
import { WorldRenderer, type FpsStats } from './WorldRenderer';

export interface MapViewProps {
  gameState: GameState;
  selectedUnitId: UnitId | null;
  reachableTiles: readonly TileIndex[];
  hoveredTile: TileIndex | null;
  pathPlan: PathPlan | null;
  cameraFocusKey: number;
  focusedTile: TileIndex | null;
  tileFocusKey: number;
  showFps: boolean;
  onHoverTile(tile: TileIndex | null): void;
  onLeftClickTile(tile: TileIndex): void;
  onRightClickTile(tile: TileIndex): void;
}

export default function MapView({
  gameState,
  selectedUnitId,
  reachableTiles,
  hoveredTile,
  pathPlan,
  cameraFocusKey,
  focusedTile,
  tileFocusKey,
  showFps,
  onHoverTile,
  onLeftClickTile,
  onRightClickTile,
}: MapViewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<WorldRenderer | null>(null);
  const [fpsStats, setFpsStats] = useState<FpsStats | null>(null);

  const callbacksRef = useRef({ onHoverTile, onLeftClickTile, onRightClickTile });
  useEffect(() => {
    callbacksRef.current = { onHoverTile, onLeftClickTile, onRightClickTile };
  }, [onHoverTile, onLeftClickTile, onRightClickTile]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const renderer = new WorldRenderer(host, {
      onHoverTile: (tile) => callbacksRef.current.onHoverTile(tile),
      onLeftClickTile: (tile) => callbacksRef.current.onLeftClickTile(tile),
      onRightClickTile: (tile) => callbacksRef.current.onRightClickTile(tile),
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
      reachableTiles,
      hoveredTile,
      pathPlan,
    });
  }, [selectedUnitId, reachableTiles, hoveredTile, pathPlan]);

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
        </div>
      )}
    </div>
  );
}
