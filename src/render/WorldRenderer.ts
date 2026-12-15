import {
  Application,
  Container,
  Graphics,
  GraphicsContext,
  Text,
  type Ticker,
} from 'pixi.js';
import {
  Visibility,
  type City,
  type CityId,
  type GameMap,
  type GameState,
  type Improvement,
  type PathPlan,
  type Relief,
  type Tile,
  type TileIndex,
  type Unit,
  type UnitId,
  type Vegetation,
  type Yield,
} from '../engine/contract';
import { DIRECTIONS, neighbor } from '../engine/hex';
import { formatPathTurnMarker, UNIT_SYMBOLS } from '../ui/labels';
import {
  computeTilesCentroid,
  HEX_ROW_STEP,
  HEX_SIZE,
  HEX_WIDTH,
  hexEdgeEndpoints,
  hexPolygonPoints,
  mapWorldSpan,
  pixelToTile,
  tileCenter,
  tileIndexCenter,
  unwrapPathNodes,
  wrapWorldX,
} from './hexGeometry';
import {
  EXPLORED_DIM_FACTOR,
  FOG_UNKNOWN_COLOR,
  getPlayerColors,
  HEX_GRID_LINE_ALPHA,
  HEX_GRID_LINE_COLOR,
  IMPROVEMENT_COLORS,
  OVERLAY_COLORS,
  RELIEF_COLORS,
  scaleColor,
  TERRAIN_COLORS,
  VEGETATION_COLORS,
} from './palette';

const CHUNK_COLS = 16;
const CHUNK_ROWS = 16;
const WRAP_COPIES = [-1, 0, 1] as const;
const DRAG_THRESHOLD_PX = 6;
const KEY_PAN_SPEED_PX_PER_SEC = 760;
const MAX_ZOOM = 2.4;
const DEFAULT_ZOOM = 1.05;

interface TerrainChunk {
  chunkCol: number;
  chunkRow: number;
  startCol: number;
  endCol: number;
  startRow: number;
  endRow: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  context: GraphicsContext;
  instances: Graphics[];
  cachedKeys: Int32Array;
  isEmpty: boolean;
}

interface CityVisual {
  cityId: CityId;
  owner: number;
  tile: TileIndex;
  baseX: number;
  baseY: number;
  bannerWidth: number;
  bannerHeight: number;
  copies: Array<{
    root: Container;
    marker: Graphics;
    labelRoot: Container;
    banner: Graphics;
    text: Text;
  }>;
  lastSignature: string;
}

interface UnitStackVisual {
  tile: TileIndex;
  baseX: number;
  baseY: number;
  copies: Array<{
    root: Container;
    disc: Graphics;
    symbol: Text;
    workBadge: Graphics;
    countBadge: Container;
    countBg: Graphics;
    countText: Text;
  }>;
  lastSignature: string;
}

export interface FpsStats {
  fps: number;
  frameMs: number;
  visibleChunks: number;
  totalChunks: number;
}

export interface CityTileYieldOverlay {
  tile: TileIndex;
  worked: boolean;
  yield: Yield;
}

export interface CityOverlayData {
  cityId: CityId;
  cityTile: TileIndex;
  tiles: readonly CityTileYieldOverlay[];
}

export interface WorldRendererCallbacks {
  onHoverTile(tile: TileIndex | null): void;
  onLeftClickTile(tile: TileIndex): void;
  onRightClickTile(tile: TileIndex): void;
  onClickCityBanner?(cityId: CityId): void;
  onFpsSample?(stats: FpsStats): void;
}

export interface OverlayRenderData {
  selectedUnitId: UnitId | null;
  selectedCityOverlay: CityOverlayData | null;
  reachableTiles: readonly TileIndex[];
  hoveredTile: TileIndex | null;
  pathPlan: PathPlan | null;
}

function maybeDim(color: number, exploredOnly: boolean): number {
  return exploredOnly ? scaleColor(color, EXPLORED_DIM_FACTOR) : color;
}

function encodeVegetation(v: Vegetation): number {
  if (v === 'forest') return 1;
  if (v === 'jungle') return 2;
  if (v === 'marsh') return 3;
  return 0;
}

function encodeImprovement(imp: Improvement | null): number {
  if (imp === 'farm') return 1;
  if (imp === 'mine') return 2;
  return 0;
}

function encodeTileChunkKey(vis: Visibility, tile: Tile | undefined): number {
  if (!tile || vis === Visibility.Unknown) return 0;
  return (vis & 0x3) | (encodeVegetation(tile.vegetation) << 2) | (encodeImprovement(tile.improvement) << 5);
}

function drawImprovement(
  ctx: GraphicsContext,
  cx: number,
  cy: number,
  improvement: Improvement,
  onHills: boolean,
  dimmed: boolean,
): void {
  const iy = onHills ? cy + 5 : cy + 1;

  if (improvement === 'farm') {
    const gold = maybeDim(IMPROVEMENT_COLORS.farmCropGold, dimmed);
    const green = maybeDim(IMPROVEMENT_COLORS.farmCropGreen, dimmed);
    const furrow = maybeDim(IMPROVEMENT_COLORS.farmFurrow, dimmed);

    // Three tilted agricultural strips inside a neat cultivated parcel
    const strips = [
      { y0: iy - 6, y1: iy - 2, color: gold, skew: -2 },
      { y0: iy - 2, y1: iy + 2, color: green, skew: 0 },
      { y0: iy + 2, y1: iy + 6, color: gold, skew: 2 },
    ] as const;

    for (const s of strips) {
      ctx
        .poly([
          cx - 10 + s.skew,
          s.y0,
          cx + 9 + s.skew,
          s.y0,
          cx + 11 + s.skew,
          s.y1,
          cx - 8 + s.skew,
          s.y1,
        ])
        .fill({ color: s.color, alpha: 0.92 })
        .stroke({ color: furrow, width: 1, alpha: 0.78 });
    }
    return;
  }

  // Mine: timbered adit portal + angular ore heaps
  const timber = maybeDim(IMPROVEMENT_COLORS.mineTimber, dimmed);
  const shaft = maybeDim(IMPROVEMENT_COLORS.mineShaft, dimmed);
  const ore = maybeDim(IMPROVEMENT_COLORS.mineOre, dimmed);
  const outline = maybeDim(IMPROVEMENT_COLORS.mineOutline, dimmed);

  // Timbered tunnel portal
  ctx
    .poly([cx - 8, iy + 6, cx - 6, iy - 4, cx + 3, iy - 4, cx + 5, iy + 6])
    .fill({ color: timber })
    .stroke({ color: outline, width: 1.1 });
  ctx
    .poly([cx - 5.2, iy + 6, cx - 3.8, iy - 1.5, cx + 0.8, iy - 1.5, cx + 2.2, iy + 6])
    .fill({ color: shaft });

  // Ore heaps beside the shaft
  ctx
    .poly([cx + 4, iy + 6, cx + 8, iy + 0.5, cx + 12, iy + 6])
    .fill({ color: ore })
    .stroke({ color: outline, width: 1 });
  ctx
    .poly([cx + 1.5, iy + 6.5, cx + 5, iy + 2.2, cx + 8.5, iy + 6.5])
    .fill({ color: ore, alpha: 0.9 })
    .stroke({ color: outline, width: 0.9 });
}

function drawTileFeatures(
  ctx: GraphicsContext,
  cx: number,
  cy: number,
  relief: Relief,
  vegetation: Vegetation,
  improvement: Improvement | null,
  dimmed: boolean,
): void {
  const shiftHillsUp = relief === 'hills' && (vegetation !== 'none' || improvement !== null);
  const reliefY = shiftHillsUp ? cy - 5.5 : cy;
  const vegY = relief === 'hills' ? cy + 5.5 : cy;

  if (relief === 'mountains') {
    const shadow = maybeDim(RELIEF_COLORS.mountainShadow, dimmed);
    const main = maybeDim(RELIEF_COLORS.mountainFill, dimmed);
    const cap = maybeDim(RELIEF_COLORS.mountainCap, dimmed);

    ctx
      .poly([cx - 1, cy + 9, cx + 8, cy - 7, cx + 16, cy + 9])
      .fill({ color: shadow });
    ctx
      .poly([cx + 8, cy - 7, cx + 4.8, cy - 1.3, cx + 11.2, cy - 1.3])
      .fill({ color: cap, alpha: 0.85 });

    ctx
      .poly([cx - 15, cy + 10, cx - 4, cy - 11, cx + 7, cy + 10])
      .fill({ color: main });
    ctx
      .poly([cx - 4, cy - 11, cx - 8.2, cy - 3, cx + 0.2, cy - 3])
      .fill({ color: cap });
    return;
  }

  if (relief === 'hills') {
    const stroke = maybeDim(RELIEF_COLORS.hillsStroke, dimmed);
    const highlight = maybeDim(RELIEF_COLORS.hillsHighlight, dimmed);

    ctx
      .moveTo(cx - 12, reliefY + 3)
      .quadraticCurveTo(cx - 5, reliefY - 7, cx + 2, reliefY + 3)
      .stroke({ color: highlight, width: 2.4, alpha: 0.35 });
    ctx
      .moveTo(cx - 12, reliefY + 4)
      .quadraticCurveTo(cx - 5, reliefY - 6, cx + 2, reliefY + 4)
      .stroke({ color: stroke, width: 2, alpha: 0.72 });

    ctx
      .moveTo(cx - 1, reliefY + 5)
      .quadraticCurveTo(cx + 6, reliefY - 4, cx + 13, reliefY + 5)
      .stroke({ color: stroke, width: 1.9, alpha: 0.68 });
  }

  if (improvement !== null) {
    drawImprovement(ctx, cx, cy, improvement, relief === 'hills', dimmed);
    return;
  }

  if (vegetation === 'forest') {
    const fill = maybeDim(VEGETATION_COLORS.forestFill, dimmed);
    const stroke = maybeDim(VEGETATION_COLORS.forestStroke, dimmed);
    const offsets: ReadonlyArray<readonly [number, number]> = [
      [0, -4],
      [-6.5, 2.5],
      [6.5, 2.5],
    ];
    for (const [ox, oy] of offsets) {
      const tx = cx + ox;
      const ty = vegY + oy;
      ctx
        .poly([tx, ty - 6, tx - 4.5, ty + 3, tx + 4.5, ty + 3])
        .fill({ color: fill })
        .stroke({ color: stroke, width: 1, alpha: 0.7 });
    }
  } else if (vegetation === 'jungle') {
    const dark = maybeDim(VEGETATION_COLORS.jungleFill, dimmed);
    const bright = maybeDim(VEGETATION_COLORS.jungleAccent, dimmed);
    ctx.circle(cx - 5.5, vegY + 1.5, 4.4).fill({ color: dark });
    ctx.circle(cx + 5.5, vegY + 1.5, 4.4).fill({ color: dark });
    ctx.circle(cx, vegY - 3, 4.8).fill({ color: bright });
    ctx.circle(cx + 1, vegY + 3, 4.0).fill({ color: bright, alpha: 0.9 });
  } else if (vegetation === 'marsh') {
    const water = maybeDim(VEGETATION_COLORS.marshWater, dimmed);
    const reed = maybeDim(VEGETATION_COLORS.marshReed, dimmed);

    ctx
      .moveTo(cx - 10, vegY + 3)
      .lineTo(cx + 4, vegY + 3)
      .moveTo(cx - 4, vegY + 7)
      .lineTo(cx + 10, vegY + 7)
      .stroke({ color: water, width: 1.8, alpha: 0.85 });

    ctx
      .moveTo(cx - 5, vegY + 2)
      .lineTo(cx - 7, vegY - 5)
      .moveTo(cx - 5, vegY + 2)
      .lineTo(cx - 3, vegY - 5)
      .moveTo(cx + 5, vegY + 5)
      .lineTo(cx + 5, vegY - 2)
      .stroke({ color: reed, width: 1.5, alpha: 0.9 });
  }
}

export class WorldRenderer {
  private readonly host: HTMLElement;
  private readonly callbacks: WorldRendererCallbacks;
  private readonly app: Application;

  private readonly worldRoot = new Container();
  private readonly terrainLayer = new Container();
  private readonly bordersLayer = new Container();
  private readonly overlayLayer = new Container();
  private readonly citiesLayer = new Container();
  private readonly unitsLayer = new Container();

  private readonly bordersContext = new GraphicsContext();
  private readonly bordersInstances: Graphics[] = [];

  private readonly overlayContext = new GraphicsContext();
  private readonly overlayInstances: Graphics[] = [];
  private readonly turnBadgeContainers: Container[] = [];
  private readonly turnBadgePools: Array<Array<{ bg: Graphics; text: Text; group: Container }>> = [
    [],
    [],
    [],
  ];

  private chunks: TerrainChunk[] = [];
  private mapWidth = 0;
  private mapHeight = 0;
  private wrapWidth = 1;
  private minWorldY = 0;
  private maxWorldY = 1;

  private lastBordersSignature = '';
  private cityVisuals = new Map<CityId, CityVisual>();
  private unitStackVisuals = new Map<TileIndex, UnitStackVisual>();

  private currentState: GameState | null = null;
  private overlayData: OverlayRenderData = {
    selectedUnitId: null,
    selectedCityOverlay: null,
    reachableTiles: [],
    hoveredTile: null,
    pathPlan: null,
  };

  private devRevealAll = false;

  private cameraX = 0;
  private cameraY = 0;
  private zoom = DEFAULT_ZOOM;
  private visibleChunkCount = 0;

  private activeKeys = new Set<string>();
  private pointerDown = false;
  private pointerButton = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private isDragging = false;
  private lastHoveredTile: TileIndex | null = null;

  private fpsEnabled = false;
  private fpsAccumFrames = 0;
  private fpsAccumMs = 0;

  private initialized = false;
  private disposed = false;

  constructor(host: HTMLElement, callbacks: WorldRendererCallbacks) {
    this.host = host;
    this.callbacks = callbacks;
    this.app = new Application();

    this.bordersContext.batchMode = 'batch';
    for (let i = 0; i < WRAP_COPIES.length; i++) {
      const bInst = new Graphics({ context: this.bordersContext });
      this.bordersInstances.push(bInst);
      this.bordersLayer.addChild(bInst);

      const oInst = new Graphics({ context: this.overlayContext });
      this.overlayInstances.push(oInst);
      this.overlayLayer.addChild(oInst);

      const badgeCont = new Container();
      this.turnBadgeContainers.push(badgeCont);
      this.overlayLayer.addChild(badgeCont);
    }

    this.worldRoot.addChild(
      this.terrainLayer,
      this.bordersLayer,
      this.overlayLayer,
      this.citiesLayer,
      this.unitsLayer,
    );
  }

  async init(): Promise<void> {
    await this.app.init({
      background: FOG_UNKNOWN_COLOR,
      antialias: true,
      autoDensity: true,
      resolution: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      resizeTo: this.host,
      preference: 'webgl',
      powerPreference: 'high-performance',
    });

    this.initialized = true;
    if (this.disposed) {
      this.destroyPixiApp();
      return;
    }

    this.app.canvas.style.display = 'block';
    this.app.canvas.style.width = '100%';
    this.app.canvas.style.height = '100%';
    this.host.appendChild(this.app.canvas);
    this.app.stage.addChild(this.worldRoot);

    this.attachListeners();
    this.app.ticker.add(this.onTick);

    if (this.currentState) {
      this.syncState(this.currentState);
      this.centerOnHuman();
      this.redrawOverlay();
      this.applyCameraTransform();
    }
  }

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.detachListeners();
    if (this.initialized) {
      this.app.ticker.remove(this.onTick);
      this.destroyChunks();
      this.bordersContext.destroy();
      this.overlayContext.destroy();
      this.destroyPixiApp();
    }
  }

  private destroyPixiApp(): void {
    this.app.destroy(
      { removeView: true },
      { children: true, texture: true, textureSource: true, context: true },
    );
  }

  setFpsEnabled(enabled: boolean): void {
    this.fpsEnabled = enabled;
    this.fpsAccumFrames = 0;
    this.fpsAccumMs = 0;
  }

  setDevRevealAll(enabled: boolean): void {
    const next = import.meta.env.DEV ? enabled : false;
    if (this.devRevealAll === next) return;
    this.devRevealAll = next;
    if (this.initialized && !this.disposed && this.currentState) {
      this.syncState(this.currentState);
      this.applyCameraTransform();
    }
  }

  setState(state: GameState): void {
    this.currentState = state;
    if (!this.initialized || this.disposed) return;
    this.syncState(state);
    this.applyCameraTransform();
  }

  setOverlay(data: OverlayRenderData): void {
    this.overlayData = data;
    if (!this.initialized || this.disposed) return;
    if (this.currentState) {
      const humanVis = this.currentState.players[0]?.visibility ?? [];
      this.syncCities(this.currentState, humanVis);
      this.syncUnits(this.currentState, humanVis);
    }
    this.redrawOverlay();
    this.applyCameraTransform();
  }

  centerOnHuman(): void {
    const state = this.currentState;
    if (!state) return;
    const ownUnits = state.units.filter((u) => u.owner === 0).map((u) => u.tile);
    const ownCities = state.cities.filter((c) => c.owner === 0).map((c) => c.tile);
    const targets = ownUnits.length > 0 ? ownUnits : ownCities;
    const center = computeTilesCentroid(state.map, targets);
    const span = mapWorldSpan(state.map);
    this.wrapWidth = span.wrapWidth;
    this.minWorldY = span.minY;
    this.maxWorldY = span.maxY;
    this.cameraX = wrapWorldX(center.x, this.wrapWidth);
    this.cameraY = center.y;
    this.zoom = this.clampZoom(DEFAULT_ZOOM);
    if (this.initialized && !this.disposed) {
      this.applyCameraTransform();
    }
  }

  focusTile(tile: TileIndex): void {
    const state = this.currentState;
    if (!state) return;
    const pos = tileIndexCenter(state.map, tile);
    this.cameraX = wrapWorldX(pos.x, this.wrapWidth);
    this.cameraY = this.clampCameraY(pos.y);
    if (this.initialized && !this.disposed) {
      this.applyCameraTransform();
    }
  }

  private tileVisibility(humanVis: readonly Visibility[], tileIdx: TileIndex): Visibility {
    if (this.devRevealAll && import.meta.env.DEV) {
      return Visibility.Visible;
    }
    return humanVis[tileIdx] ?? Visibility.Unknown;
  }

  private getMinZoom(): number {
    if (!this.initialized || this.disposed) return 0.2;
    const vw = Math.max(320, this.app.screen.width);
    const vh = Math.max(240, this.app.screen.height);
    const totalH = Math.max(1, this.maxWorldY - this.minWorldY);
    const fitW = vw / Math.max(1, this.wrapWidth * 1.06);
    const fitH = vh / (totalH * 1.08);
    const fitWholeMap = Math.min(fitW, fitH);
    const threeCopyFloor = vw / Math.max(1, this.wrapWidth * 1.95);
    return Math.max(threeCopyFloor, Math.min(0.45, fitWholeMap * 0.92));
  }

  private clampZoom(z: number): number {
    return Math.min(MAX_ZOOM, Math.max(this.getMinZoom(), z));
  }

  private clampCameraY(y: number): number {
    const margin = HEX_SIZE * 2;
    return Math.min(this.maxWorldY + margin, Math.max(this.minWorldY - margin, y));
  }

  private syncState(state: GameState): void {
    const { map } = state;
    if (map.width !== this.mapWidth || map.height !== this.mapHeight) {
      this.rebuildChunkGrid(map);
    }

    const humanVis = state.players[0]?.visibility ?? [];
    this.updateDirtyTerrainChunks(map, humanVis);
    this.syncBorders(map, humanVis);
    this.syncCities(state, humanVis);
    this.syncUnits(state, humanVis);
    this.updateWrapOffsets();
  }

  private destroyChunks(): void {
    for (const chunk of this.chunks) {
      for (const inst of chunk.instances) {
        inst.destroy();
      }
      chunk.context.destroy();
    }
    this.chunks = [];
    this.terrainLayer.removeChildren();
  }

  private rebuildChunkGrid(map: GameMap): void {
    this.destroyChunks();
    this.clearCityVisuals();
    this.clearUnitVisuals();
    this.lastBordersSignature = '';

    this.mapWidth = map.width;
    this.mapHeight = map.height;
    const span = mapWorldSpan(map);
    this.wrapWidth = span.wrapWidth;
    this.minWorldY = span.minY;
    this.maxWorldY = span.maxY;

    const colsCount = Math.ceil(map.width / CHUNK_COLS);
    const rowsCount = Math.ceil(map.height / CHUNK_ROWS);

    for (let cr = 0; cr < rowsCount; cr++) {
      const startRow = cr * CHUNK_ROWS;
      const endRow = Math.min(map.height, startRow + CHUNK_ROWS);
      for (let cc = 0; cc < colsCount; cc++) {
        const startCol = cc * CHUNK_COLS;
        const endCol = Math.min(map.width, startCol + CHUNK_COLS);

        const minX = startCol * HEX_WIDTH - HEX_WIDTH;
        const maxX = endCol * HEX_WIDTH + HEX_WIDTH;
        const minY = startRow * HEX_ROW_STEP - HEX_SIZE * 1.2;
        const maxY = (endRow - 1) * HEX_ROW_STEP + HEX_SIZE * 1.2;

        const context = new GraphicsContext();
        context.batchMode = 'batch';

        const instances: Graphics[] = [];
        for (const k of WRAP_COPIES) {
          const g = new Graphics({ context });
          g.position.set(k * this.wrapWidth, 0);
          g.visible = false;
          this.terrainLayer.addChild(g);
          instances.push(g);
        }

        const tileCapacity = (endRow - startRow) * (endCol - startCol);
        const cachedKeys = new Int32Array(tileCapacity);
        cachedKeys.fill(-1);

        this.chunks.push({
          chunkCol: cc,
          chunkRow: cr,
          startCol,
          endCol,
          startRow,
          endRow,
          minX,
          maxX,
          minY,
          maxY,
          context,
          instances,
          cachedKeys,
          isEmpty: true,
        });
      }
    }
  }

  private updateWrapOffsets(): void {
    for (let i = 0; i < WRAP_COPIES.length; i++) {
      const offsetX = WRAP_COPIES[i]! * this.wrapWidth;
      this.bordersInstances[i]?.position.set(offsetX, 0);
      this.overlayInstances[i]?.position.set(offsetX, 0);
      this.turnBadgeContainers[i]?.position.set(offsetX, 0);
    }
  }

  private updateDirtyTerrainChunks(map: GameMap, humanVis: readonly Visibility[]): void {
    for (const chunk of this.chunks) {
      let dirty = false;
      let cursor = 0;
      for (let row = chunk.startRow; row < chunk.endRow; row++) {
        const rowBase = row * map.width;
        for (let col = chunk.startCol; col < chunk.endCol; col++) {
          const idx = rowBase + col;
          const vis = this.tileVisibility(humanVis, idx);
          const key = encodeTileChunkKey(vis, map.tiles[idx]);
          if (chunk.cachedKeys[cursor] !== key) {
            chunk.cachedKeys[cursor] = key;
            dirty = true;
          }
          cursor++;
        }
      }

      if (dirty) {
        this.redrawTerrainChunk(chunk, map, humanVis);
      }
    }
  }

  private redrawTerrainChunk(
    chunk: TerrainChunk,
    map: GameMap,
    humanVis: readonly Visibility[],
  ): void {
    const ctx = chunk.context;
    ctx.clear();
    let drawnCount = 0;

    for (let row = chunk.startRow; row < chunk.endRow; row++) {
      const rowBase = row * map.width;
      for (let col = chunk.startCol; col < chunk.endCol; col++) {
        const idx = rowBase + col;
        const vis = this.tileVisibility(humanVis, idx);
        if (vis === Visibility.Unknown) continue;

        const tile = map.tiles[idx];
        if (!tile) continue;

        const dimmed = vis === Visibility.Explored;
        const baseColor = maybeDim(TERRAIN_COLORS[tile.terrain], dimmed);
        const { x, y } = tileCenter(col, row);
        const pts = hexPolygonPoints(x, y, HEX_SIZE);

        ctx
          .poly(pts)
          .fill({ color: baseColor })
          .stroke({
            color: HEX_GRID_LINE_COLOR,
            width: 1,
            alpha: dimmed ? HEX_GRID_LINE_ALPHA * 0.65 : HEX_GRID_LINE_ALPHA,
          });

        if (tile.relief !== 'flat' || tile.vegetation !== 'none' || tile.improvement !== null) {
          drawTileFeatures(ctx, x, y, tile.relief, tile.vegetation, tile.improvement, dimmed);
        }

        drawnCount++;
      }
    }

    chunk.isEmpty = drawnCount === 0;
  }

  private syncBorders(map: GameMap, humanVis: readonly Visibility[]): void {
    const ownedParts: string[] = [];
    for (let idx = 0; idx < map.tiles.length; idx++) {
      const vis = this.tileVisibility(humanVis, idx);
      if (vis === Visibility.Unknown) continue;
      const owner = map.tiles[idx]?.owner ?? null;
      if (owner !== null) {
        ownedParts.push(`${idx}:${owner}:${vis}`);
      }
    }
    const signature = ownedParts.join('|');
    if (signature === this.lastBordersSignature) return;
    this.lastBordersSignature = signature;

    this.bordersContext.clear();
    const borderRadius = HEX_SIZE - 2.2;

    for (let row = 0; row < map.height; row++) {
      const rowBase = row * map.width;
      for (let col = 0; col < map.width; col++) {
        const idx = rowBase + col;
        const vis = this.tileVisibility(humanVis, idx);
        if (vis === Visibility.Unknown) continue;

        const owner = map.tiles[idx]?.owner ?? null;
        if (owner === null) continue;

        const scheme = getPlayerColors(owner);
        const dimmed = vis === Visibility.Explored;
        const strokeColor = maybeDim(scheme.border, dimmed);
        const { x, y } = tileCenter(col, row);

        for (const dir of DIRECTIONS) {
          const adj = neighbor(map, idx, dir);
          const adjOwner = adj !== null ? (map.tiles[adj]?.owner ?? null) : null;
          if (adjOwner !== owner) {
            const [p0, p1] = hexEdgeEndpoints(x, y, dir, borderRadius);
            this.bordersContext
              .moveTo(p0.x, p0.y)
              .lineTo(p1.x, p1.y)
              .stroke({
                color: strokeColor,
                width: 3.2,
                alpha: dimmed ? 0.72 : 0.95,
              });
          }
        }
      }
    }
  }

  private clearCityVisuals(): void {
    for (const visual of this.cityVisuals.values()) {
      for (const copy of visual.copies) {
        copy.root.destroy({ children: true });
      }
    }
    this.cityVisuals.clear();
    this.citiesLayer.removeChildren();
  }

  private syncCities(state: GameState, humanVis: readonly Visibility[]): void {
    const activeIds = new Set<CityId>();
    const selectedCityId = this.overlayData.selectedCityOverlay?.cityId ?? null;

    for (const city of state.cities) {
      const vis = this.tileVisibility(humanVis, city.tile);
      if (vis === Visibility.Unknown) continue;
      activeIds.add(city.id);

      let visual = this.cityVisuals.get(city.id);
      if (!visual) {
        visual = this.createCityVisual(state.map, city);
        this.cityVisuals.set(city.id, visual);
      }

      const pos = tileIndexCenter(state.map, city.tile);
      visual.owner = city.owner;
      visual.tile = city.tile;
      visual.baseX = pos.x;
      visual.baseY = pos.y;

      const isSelected = city.id === selectedCityId;
      const sig = `${city.owner}:${city.name}:${city.population}:${vis}:${city.tile}:${isSelected ? 1 : 0}`;
      if (visual.lastSignature !== sig) {
        visual.lastSignature = sig;
        this.styleCityVisual(visual, city, vis === Visibility.Explored, isSelected);
      }
    }

    for (const [cityId, visual] of this.cityVisuals) {
      if (!activeIds.has(cityId)) {
        for (const copy of visual.copies) {
          copy.root.destroy({ children: true });
        }
        this.cityVisuals.delete(cityId);
      }
    }

    this.updateCityLabelScales();
  }

  private createCityVisual(map: GameMap, city: City): CityVisual {
    const pos = tileIndexCenter(map, city.tile);
    const copies: CityVisual['copies'] = [];

    for (let i = 0; i < WRAP_COPIES.length; i++) {
      const root = new Container();
      const marker = new Graphics();
      const labelRoot = new Container();
      labelRoot.position.set(0, -HEX_SIZE * 0.78);

      const banner = new Graphics();
      const text = new Text({
        text: `${city.name} · ${city.population}`,
        style: {
          fontFamily: "system-ui, 'Segoe UI', sans-serif",
          fontSize: 13,
          fontWeight: '600',
          fill: OVERLAY_COLORS.cityBannerText,
        },
        resolution: 2,
      });
      text.anchor.set(0.5, 0.5);

      labelRoot.addChild(banner, text);
      root.addChild(marker, labelRoot);
      this.citiesLayer.addChild(root);
      copies.push({ root, marker, labelRoot, banner, text });
    }

    return {
      cityId: city.id,
      owner: city.owner,
      tile: city.tile,
      baseX: pos.x,
      baseY: pos.y,
      bannerWidth: 60,
      bannerHeight: 22,
      copies,
      lastSignature: '',
    };
  }

  private styleCityVisual(
    visual: CityVisual,
    city: City,
    dimmed: boolean,
    isSelected: boolean,
  ): void {
    const scheme = getPlayerColors(city.owner);
    const fillColor = maybeDim(scheme.fill, dimmed);
    const borderColor = isSelected
      ? OVERLAY_COLORS.selectedStroke
      : maybeDim(scheme.border, dimmed);
    const labelText = `${city.name} · ${city.population}`;

    for (const copy of visual.copies) {
      copy.marker.clear();
      copy.marker
        .regularPoly(0, 0, HEX_SIZE * 0.56, 6, Math.PI / 6)
        .fill({ color: 0x10141c, alpha: 0.92 })
        .stroke({ color: borderColor, width: isSelected ? 2.6 : 2.2 });
      copy.marker
        .rect(-6.5, -6.5, 13, 13)
        .fill({ color: fillColor })
        .stroke({ color: 0xf4f6fa, width: 1.3, alpha: dimmed ? 0.6 : 0.9 });

      copy.text.text = labelText;
      copy.text.alpha = dimmed ? 0.82 : 1;

      const padX = 9;
      const padY = 3.5;
      const w = Math.max(48, copy.text.width + padX * 2);
      const h = copy.text.height + padY * 2;
      visual.bannerWidth = w;
      visual.bannerHeight = h;

      copy.banner.clear();
      copy.banner
        .roundRect(-w / 2, -h / 2, w, h, 4)
        .fill({ color: OVERLAY_COLORS.cityBannerFill, alpha: 0.9 })
        .stroke({
          color: borderColor,
          width: isSelected ? 2.1 : 1.5,
          alpha: dimmed ? 0.65 : 0.96,
        });
    }
  }

  private getCityLabelInvScale(): number {
    return Math.min(2.35, Math.max(0.72, 1 / Math.pow(this.zoom, 0.58)));
  }

  private updateCityLabelScales(): void {
    const invScale = this.getCityLabelInvScale();
    for (const visual of this.cityVisuals.values()) {
      for (const copy of visual.copies) {
        copy.labelRoot.scale.set(invScale);
      }
    }
  }

  private hitTestOwnCityBanner(localX: number, localY: number): CityId | null {
    if (!this.initialized || this.disposed) return null;
    const vw = this.app.screen.width;
    const vh = this.app.screen.height;
    const invScale = this.getCityLabelInvScale();

    for (const visual of this.cityVisuals.values()) {
      if (visual.owner !== 0) continue;
      const halfW = (visual.bannerWidth * invScale * this.zoom) * 0.5 + 4;
      const halfH = (visual.bannerHeight * invScale * this.zoom) * 0.5 + 4;
      const bannerWorldY = visual.baseY - HEX_SIZE * 0.78;
      const screenY = vh * 0.5 + (bannerWorldY - this.cameraY) * this.zoom;
      if (Math.abs(localY - screenY) > halfH) continue;

      for (const k of WRAP_COPIES) {
        const worldX = visual.baseX + k * this.wrapWidth;
        const screenX = vw * 0.5 + (worldX - this.cameraX) * this.zoom;
        if (Math.abs(localX - screenX) <= halfW) {
          return visual.cityId;
        }
      }
    }
    return null;
  }

  private clearUnitVisuals(): void {
    for (const visual of this.unitStackVisuals.values()) {
      for (const copy of visual.copies) {
        copy.root.destroy({ children: true });
      }
    }
    this.unitStackVisuals.clear();
    this.unitsLayer.removeChildren();
  }

  private syncUnits(state: GameState, humanVis: readonly Visibility[]): void {
    const stacks = new Map<TileIndex, Unit[]>();

    for (const unit of state.units) {
      if (unit.owner !== 0 && this.tileVisibility(humanVis, unit.tile) !== Visibility.Visible) {
        continue;
      }
      const list = stacks.get(unit.tile);
      if (list) {
        list.push(unit);
      } else {
        stacks.set(unit.tile, [unit]);
      }
    }

    const selectedId = this.overlayData.selectedUnitId;

    for (const [tileIdx, stack] of stacks) {
      let visual = this.unitStackVisuals.get(tileIdx);
      if (!visual) {
        visual = this.createUnitStackVisual(state.map, tileIdx);
        this.unitStackVisuals.set(tileIdx, visual);
      }

      const primary =
        stack.find((u) => u.id === selectedId) ??
        stack.find((u) => u.owner === 0 && u.movesLeft > 0 && !u.skipped && u.work === null) ??
        stack[0]!;
      const isSelected = stack.some((u) => u.id === selectedId);
      const isWorking = primary.work !== null || stack.some((u) => u.work !== null);
      const hasReady =
        primary.owner === 0
          ? primary.movesLeft > 0 && !primary.skipped && primary.work === null
          : true;
      const sig = `${primary.id}:${primary.owner}:${primary.type}:${stack.length}:${isSelected ? 1 : 0}:${hasReady ? 1 : 0}:${isWorking ? 1 : 0}`;

      if (visual.lastSignature !== sig) {
        visual.lastSignature = sig;
        this.styleUnitStackVisual(visual, primary, stack.length, isSelected, hasReady, isWorking);
      }
    }

    for (const [tileIdx, visual] of this.unitStackVisuals) {
      if (!stacks.has(tileIdx)) {
        for (const copy of visual.copies) {
          copy.root.destroy({ children: true });
        }
        this.unitStackVisuals.delete(tileIdx);
      }
    }
  }

  private createUnitStackVisual(map: GameMap, tileIdx: TileIndex): UnitStackVisual {
    const pos = tileIndexCenter(map, tileIdx);
    const copies: UnitStackVisual['copies'] = [];

    for (let i = 0; i < WRAP_COPIES.length; i++) {
      const root = new Container();
      const disc = new Graphics();
      const symbol = new Text({
        text: '',
        style: {
          fontFamily: "system-ui, 'Segoe UI', sans-serif",
          fontSize: 13,
          fontWeight: '700',
          fill: 0xffffff,
        },
        resolution: 2,
      });
      symbol.anchor.set(0.5, 0.5);

      const workBadge = new Graphics();
      workBadge.visible = false;

      const countBadge = new Container();
      countBadge.position.set(10.5, 9.5);
      const countBg = new Graphics();
      const countText = new Text({
        text: '',
        style: {
          fontFamily: "system-ui, 'Segoe UI', sans-serif",
          fontSize: 10,
          fontWeight: '700',
          fill: 0xf2f4f8,
        },
        resolution: 2,
      });
      countText.anchor.set(0.5, 0.5);
      countBadge.addChild(countBg, countText);

      root.addChild(disc, symbol, workBadge, countBadge);
      this.unitsLayer.addChild(root);
      copies.push({ root, disc, symbol, workBadge, countBadge, countBg, countText });
    }

    return {
      tile: tileIdx,
      baseX: pos.x,
      baseY: pos.y,
      copies,
      lastSignature: '',
    };
  }

  private styleUnitStackVisual(
    visual: UnitStackVisual,
    primary: Unit,
    count: number,
    isSelected: boolean,
    hasReady: boolean,
    isWorking: boolean,
  ): void {
    const scheme = getPlayerColors(primary.owner);
    const hasCityHere =
      this.currentState?.cities.some((c) => c.tile === visual.tile) ?? false;
    const offsetY = hasCityHere ? 6 : 0;
    const radius = HEX_SIZE * 0.48;
    const fillColor = hasReady || isWorking ? scheme.fill : scaleColor(scheme.fill, 0.72);
    const rimColor = isSelected
      ? OVERLAY_COLORS.selectedStroke
      : isWorking
        ? OVERLAY_COLORS.workerActiveRing
        : scheme.border;

    for (const copy of visual.copies) {
      copy.disc.position.set(0, offsetY);
      copy.symbol.position.set(0, offsetY);
      copy.workBadge.position.set(10.5, -9.5 + offsetY);
      copy.countBadge.position.set(10.5, 9.5 + offsetY);

      copy.disc.clear();
      copy.disc
        .circle(0, 0, radius + 1.8)
        .fill({ color: 0x0b0e14, alpha: 0.94 });
      copy.disc
        .circle(0, 0, radius)
        .fill({ color: fillColor })
        .stroke({ color: rimColor, width: isSelected ? 2.6 : 1.9 });

      copy.symbol.text = UNIT_SYMBOLS[primary.type];
      copy.symbol.style.fill = scheme.ink;

      if (isWorking) {
        copy.workBadge.visible = true;
        copy.workBadge.clear();
        copy.workBadge
          .circle(0, 0, 6.8)
          .fill({ color: 0x141821 })
          .stroke({ color: OVERLAY_COLORS.workerActiveRing, width: 1.5 });
        // Crossed pick/spade geometric glyph showing active construction
        copy.workBadge
          .moveTo(-3.1, 3.1)
          .lineTo(2.4, -2.4)
          .moveTo(-0.5, -3.4)
          .lineTo(3.4, 0.5)
          .stroke({ color: OVERLAY_COLORS.workerGlyph, width: 1.7 });
      } else {
        copy.workBadge.visible = false;
      }

      if (count > 1) {
        copy.countBadge.visible = true;
        copy.countText.text = String(count);
        copy.countBg.clear();
        copy.countBg
          .circle(0, 0, 7.2)
          .fill({ color: 0x12161f })
          .stroke({ color: rimColor, width: 1.4 });
      } else {
        copy.countBadge.visible = false;
      }
    }
  }

  private redrawOverlay(): void {
    this.overlayContext.clear();
    this.hideAllTurnBadges();

    const state = this.currentState;
    if (!state) return;

    const { selectedUnitId, selectedCityOverlay, reachableTiles, hoveredTile, pathPlan } =
      this.overlayData;

    if (selectedCityOverlay) {
      this.drawSelectedCityOverlay(state, selectedCityOverlay);
    }

    for (const tileIdx of reachableTiles) {
      const { x, y } = tileIndexCenter(state.map, tileIdx);
      const pts = hexPolygonPoints(x, y, HEX_SIZE - 2.4);
      this.overlayContext
        .poly(pts)
        .fill({ color: OVERLAY_COLORS.reachableFill, alpha: 0.14 })
        .stroke({ color: OVERLAY_COLORS.reachableStroke, width: 1.6, alpha: 0.55 });
    }

    if (selectedUnitId !== null) {
      const selectedUnit = state.units.find((u) => u.id === selectedUnitId);
      if (selectedUnit) {
        const { x, y } = tileIndexCenter(state.map, selectedUnit.tile);
        const pts = hexPolygonPoints(x, y, HEX_SIZE - 1.6);
        this.overlayContext
          .poly(pts)
          .stroke({ color: OVERLAY_COLORS.selectedStroke, width: 2.8, alpha: 0.95 });

        if (pathPlan && pathPlan.tiles.length > 0) {
          this.drawPathOverlay(state, selectedUnit.tile, pathPlan);
        }
      }
    }

    if (hoveredTile !== null) {
      const { x, y } = tileIndexCenter(state.map, hoveredTile);
      const pts = hexPolygonPoints(x, y, HEX_SIZE - 1.2);
      this.overlayContext
        .poly(pts)
        .stroke({ color: OVERLAY_COLORS.hoverStroke, width: 2.1, alpha: 0.85 });
    }
  }

  private drawSelectedCityOverlay(state: GameState, cityOverlay: CityOverlayData): void {
    for (const item of cityOverlay.tiles) {
      const { x, y } = tileIndexCenter(state.map, item.tile);
      if (item.worked) {
        const pts = hexPolygonPoints(x, y, HEX_SIZE - 2.4);
        this.overlayContext
          .poly(pts)
          .fill({ color: OVERLAY_COLORS.workedFill, alpha: 0.14 })
          .stroke({ color: OVERLAY_COLORS.workedStroke, width: 2.3, alpha: 0.92 });
      } else {
        const pts = hexPolygonPoints(x, y, HEX_SIZE - 3.0);
        this.overlayContext
          .poly(pts)
          .stroke({ color: OVERLAY_COLORS.workableStroke, width: 1.4, alpha: 0.52 });
      }

      const foodCount = Math.min(6, Math.max(0, item.yield.food));
      const prodCount = Math.min(6, Math.max(0, item.yield.production));
      const totalPips = foodCount + prodCount;
      if (totalPips <= 0) continue;

      const step = 7.4;
      const groupGap = foodCount > 0 && prodCount > 0 ? 3.2 : 0;
      const contentWidth = (totalPips - 1) * step + groupGap;
      const pillW = contentWidth + 13;
      const pillH = 12.5;
      const pillY = item.tile === cityOverlay.cityTile ? y + 15 : y + 10.5;

      this.overlayContext
        .roundRect(x - pillW * 0.5, pillY - pillH * 0.5, pillW, pillH, 6)
        .fill({ color: OVERLAY_COLORS.yieldPillFill, alpha: item.worked ? 0.9 : 0.72 })
        .stroke({
          color: item.worked ? OVERLAY_COLORS.workedStroke : OVERLAY_COLORS.workableStroke,
          width: 1,
          alpha: item.worked ? 0.85 : 0.45,
        });

      let cursorX = x - contentWidth * 0.5;
      for (let f = 0; f < foodCount; f++) {
        this.overlayContext
          .circle(cursorX, pillY, 2.8)
          .fill({ color: OVERLAY_COLORS.yieldFoodPip, alpha: item.worked ? 1 : 0.82 });
        cursorX += step;
      }
      if (groupGap > 0) {
        cursorX += groupGap;
      }
      for (let p = 0; p < prodCount; p++) {
        this.overlayContext
          .regularPoly(cursorX, pillY, 3.4, 4)
          .fill({ color: OVERLAY_COLORS.yieldProdPip, alpha: item.worked ? 1 : 0.82 });
        cursorX += step;
      }
    }
  }

  private hideAllTurnBadges(): void {
    for (const pool of this.turnBadgePools) {
      for (const item of pool) {
        item.group.visible = false;
      }
    }
  }

  private getOrCreateTurnBadge(
    copyIdx: number,
    badgeIdx: number,
  ): { bg: Graphics; text: Text; group: Container } {
    const pool = this.turnBadgePools[copyIdx]!;
    let entry = pool[badgeIdx];
    if (!entry) {
      const group = new Container();
      const bg = new Graphics();
      const text = new Text({
        text: '',
        style: {
          fontFamily: "system-ui, 'Segoe UI', sans-serif",
          fontSize: 10,
          fontWeight: '700',
          fill: OVERLAY_COLORS.turnBadgeText,
        },
        resolution: 2,
      });
      text.anchor.set(0.5, 0.5);
      group.addChild(bg, text);
      this.turnBadgeContainers[copyIdx]?.addChild(group);
      entry = { bg, text, group };
      pool.push(entry);
    }
    return entry;
  }

  private drawPathOverlay(state: GameState, startTile: TileIndex, plan: PathPlan): void {
    const nodes = unwrapPathNodes(state.map, startTile, plan.tiles);
    if (nodes.length < 2) return;

    const first = nodes[0]!;
    this.overlayContext.moveTo(first.x, first.y);
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i]!;
      this.overlayContext.lineTo(n.x, n.y);
    }
    this.overlayContext.stroke({
      color: OVERLAY_COLORS.pathOutline,
      width: 5.2,
      alpha: 0.78,
    });

    this.overlayContext.moveTo(first.x, first.y);
    for (let i = 1; i < nodes.length; i++) {
      const n = nodes[i]!;
      this.overlayContext.lineTo(n.x, n.y);
    }
    this.overlayContext.stroke({
      color: OVERLAY_COLORS.pathLine,
      width: 2.8,
      alpha: 0.95,
    });

    let badgeIdx = 0;
    for (let stepIdx = 0; stepIdx < plan.tiles.length; stepIdx++) {
      const node = nodes[stepIdx + 1];
      if (!node) continue;
      const turnHere = plan.turnAt[stepIdx] ?? 1;
      const nextTurn = plan.turnAt[stepIdx + 1];
      const isTurnEnd = stepIdx === plan.tiles.length - 1 || turnHere !== nextTurn;

      if (isTurnEnd) {
        const label = formatPathTurnMarker(turnHere);
        for (let copyIdx = 0; copyIdx < WRAP_COPIES.length; copyIdx++) {
          const badge = this.getOrCreateTurnBadge(copyIdx, badgeIdx);
          badge.group.visible = true;
          badge.group.position.set(node.x, node.y);
          badge.text.text = label;
          const w = Math.max(34, badge.text.width + 10);
          const h = 16;
          badge.bg.clear();
          badge.bg
            .roundRect(-w * 0.5, -h * 0.5, w, h, 8)
            .fill({ color: OVERLAY_COLORS.turnBadgeFill, alpha: 0.95 })
            .stroke({ color: OVERLAY_COLORS.turnBadgeStroke, width: 1.6 });
        }
        badgeIdx++;
      } else {
        this.overlayContext
          .circle(node.x, node.y, 3.6)
          .fill({ color: OVERLAY_COLORS.pathLine })
          .stroke({ color: OVERLAY_COLORS.pathOutline, width: 1.4 });
      }
    }
  }

  private applyCameraTransform(): void {
    if (!this.initialized || this.disposed) return;

    this.zoom = this.clampZoom(this.zoom);
    this.cameraX = wrapWorldX(this.cameraX, this.wrapWidth);
    this.cameraY = this.clampCameraY(this.cameraY);

    const vw = this.app.screen.width;
    const vh = this.app.screen.height;

    this.worldRoot.scale.set(this.zoom);
    this.worldRoot.position.set(
      vw * 0.5 - this.cameraX * this.zoom,
      vh * 0.5 - this.cameraY * this.zoom,
    );

    this.updateCityLabelScales();
    this.updateViewportCulling(vw, vh);
  }

  private updateViewportCulling(vw: number, vh: number): void {
    const halfW = vw / (2 * this.zoom);
    const halfH = vh / (2 * this.zoom);
    const margin = HEX_SIZE * 2.5;
    const viewLeft = this.cameraX - halfW - margin;
    const viewRight = this.cameraX + halfW + margin;
    const viewTop = this.cameraY - halfH - margin;
    const viewBottom = this.cameraY + halfH + margin;

    let visibleChunks = 0;
    for (const chunk of this.chunks) {
      if (chunk.isEmpty || chunk.maxY < viewTop || chunk.minY > viewBottom) {
        for (const inst of chunk.instances) {
          inst.visible = false;
        }
        continue;
      }

      for (let i = 0; i < WRAP_COPIES.length; i++) {
        const offsetX = WRAP_COPIES[i]! * this.wrapWidth;
        const left = chunk.minX + offsetX;
        const right = chunk.maxX + offsetX;
        const vis = right >= viewLeft && left <= viewRight;
        const inst = chunk.instances[i];
        if (inst) {
          inst.visible = vis;
          if (vis) visibleChunks++;
        }
      }
    }
    this.visibleChunkCount = visibleChunks;

    for (let i = 0; i < WRAP_COPIES.length; i++) {
      const copyMinX = WRAP_COPIES[i]! * this.wrapWidth - HEX_WIDTH;
      const copyMaxX = (WRAP_COPIES[i]! + 1) * this.wrapWidth + HEX_WIDTH;
      const copyVisible = copyMaxX >= viewLeft && copyMinX <= viewRight;
      if (this.bordersInstances[i]) {
        this.bordersInstances[i]!.visible = copyVisible;
      }
      if (this.overlayInstances[i]) {
        this.overlayInstances[i]!.visible = copyVisible;
      }
      if (this.turnBadgeContainers[i]) {
        this.turnBadgeContainers[i]!.visible = copyVisible;
      }
    }

    for (const cityVis of this.cityVisuals.values()) {
      const yVisible = cityVis.baseY >= viewTop && cityVis.baseY <= viewBottom;
      for (let i = 0; i < WRAP_COPIES.length; i++) {
        const copy = cityVis.copies[i]!;
        const x = cityVis.baseX + WRAP_COPIES[i]! * this.wrapWidth;
        copy.root.position.set(x, cityVis.baseY);
        copy.root.visible = yVisible && x >= viewLeft && x <= viewRight;
      }
    }

    for (const unitVis of this.unitStackVisuals.values()) {
      const yVisible = unitVis.baseY >= viewTop && unitVis.baseY <= viewBottom;
      for (let i = 0; i < WRAP_COPIES.length; i++) {
        const copy = unitVis.copies[i]!;
        const x = unitVis.baseX + WRAP_COPIES[i]! * this.wrapWidth;
        copy.root.position.set(x, unitVis.baseY);
        copy.root.visible = yVisible && x >= viewLeft && x <= viewRight;
      }
    }
  }

  private screenToTile(clientX: number, clientY: number): TileIndex | null {
    if (!this.currentState || !this.initialized || this.disposed) return null;
    const rect = this.app.canvas.getBoundingClientRect();
    const localX = clientX - rect.left;
    const localY = clientY - rect.top;
    const worldX = this.cameraX + (localX - rect.width * 0.5) / this.zoom;
    const worldY = this.cameraY + (localY - rect.height * 0.5) / this.zoom;
    return pixelToTile(this.currentState.map, worldX, worldY);
  }

  private readonly onContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (event.button !== 0 && event.button !== 1 && event.button !== 2) return;
    this.pointerDown = true;
    this.pointerButton = event.button;
    this.pointerDownX = event.clientX;
    this.pointerDownY = event.clientY;
    this.lastPointerX = event.clientX;
    this.lastPointerY = event.clientY;
    this.isDragging = false;
    this.app.canvas.setPointerCapture(event.pointerId);
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (this.pointerDown) {
      const totalDist = Math.hypot(
        event.clientX - this.pointerDownX,
        event.clientY - this.pointerDownY,
      );
      if (!this.isDragging && totalDist >= DRAG_THRESHOLD_PX) {
        this.isDragging = true;
      }

      if (this.isDragging) {
        const dx = event.clientX - this.lastPointerX;
        const dy = event.clientY - this.lastPointerY;
        this.lastPointerX = event.clientX;
        this.lastPointerY = event.clientY;
        this.cameraX = wrapWorldX(this.cameraX - dx / this.zoom, this.wrapWidth);
        this.cameraY = this.clampCameraY(this.cameraY - dy / this.zoom);
        this.applyCameraTransform();
        return;
      }
    }

    const tile = this.screenToTile(event.clientX, event.clientY);
    if (tile !== this.lastHoveredTile) {
      this.lastHoveredTile = tile;
      this.callbacks.onHoverTile(tile);
    }
  };

  private readonly onPointerUp = (event: PointerEvent): void => {
    if (!this.pointerDown) return;
    const wasDragging = this.isDragging;
    const button = this.pointerButton;
    this.pointerDown = false;
    this.isDragging = false;
    if (this.app.canvas.hasPointerCapture(event.pointerId)) {
      this.app.canvas.releasePointerCapture(event.pointerId);
    }

    if (!wasDragging) {
      if (button === 0 && this.callbacks.onClickCityBanner) {
        const rect = this.app.canvas.getBoundingClientRect();
        const hitCityId = this.hitTestOwnCityBanner(
          event.clientX - rect.left,
          event.clientY - rect.top,
        );
        if (hitCityId !== null) {
          this.callbacks.onClickCityBanner(hitCityId);
          return;
        }
      }

      const tile = this.screenToTile(event.clientX, event.clientY);
      if (tile !== null) {
        if (button === 0) {
          this.callbacks.onLeftClickTile(tile);
        } else if (button === 2) {
          this.callbacks.onRightClickTile(tile);
        }
      }
    }
  };

  private readonly onPointerLeave = (): void => {
    if (!this.pointerDown && this.lastHoveredTile !== null) {
      this.lastHoveredTile = null;
      this.callbacks.onHoverTile(null);
    }
  };

  private readonly onWheel = (event: WheelEvent): void => {
    event.preventDefault();
    if (!this.initialized || this.disposed) return;

    const rect = this.app.canvas.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    const localY = event.clientY - rect.top;
    const offsetX = localX - rect.width * 0.5;
    const offsetY = localY - rect.height * 0.5;

    const worldBeforeX = this.cameraX + offsetX / this.zoom;
    const worldBeforeY = this.cameraY + offsetY / this.zoom;

    const zoomFactor = event.deltaY < 0 ? 1.14 : 1 / 1.14;
    const nextZoom = this.clampZoom(this.zoom * zoomFactor);
    this.zoom = nextZoom;

    this.cameraX = wrapWorldX(worldBeforeX - offsetX / nextZoom, this.wrapWidth);
    this.cameraY = this.clampCameraY(worldBeforeY - offsetY / nextZoom);
    this.applyCameraTransform();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT')
    ) {
      return;
    }

    if (
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'KeyW' ||
      event.code === 'KeyA' ||
      event.code === 'KeyS' ||
      event.code === 'KeyD'
    ) {
      this.activeKeys.add(event.code);
    }
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.activeKeys.delete(event.code);
  };

  private readonly onWindowBlur = (): void => {
    this.activeKeys.clear();
  };

  private readonly onResize = (): void => {
    this.applyCameraTransform();
  };

  private readonly onTick = (ticker: Ticker): void => {
    if (this.disposed) return;

    const dtSec = ticker.deltaMS / 1000;
    let dirX = 0;
    let dirY = 0;
    if (this.activeKeys.has('ArrowLeft') || this.activeKeys.has('KeyA')) dirX -= 1;
    if (this.activeKeys.has('ArrowRight') || this.activeKeys.has('KeyD')) dirX += 1;
    if (this.activeKeys.has('ArrowUp') || this.activeKeys.has('KeyW')) dirY -= 1;
    if (this.activeKeys.has('ArrowDown') || this.activeKeys.has('KeyS')) dirY += 1;

    if (dirX !== 0 || dirY !== 0) {
      const norm = dirX !== 0 && dirY !== 0 ? Math.SQRT1_2 : 1;
      const worldStep = (KEY_PAN_SPEED_PX_PER_SEC * dtSec) / this.zoom;
      this.cameraX = wrapWorldX(this.cameraX + dirX * norm * worldStep, this.wrapWidth);
      this.cameraY = this.clampCameraY(this.cameraY + dirY * norm * worldStep);
      this.applyCameraTransform();
    }

    if (this.fpsEnabled && this.callbacks.onFpsSample) {
      this.fpsAccumFrames += 1;
      this.fpsAccumMs += ticker.deltaMS;
      if (this.fpsAccumMs >= 250) {
        const fps = Math.round((this.fpsAccumFrames * 1000) / this.fpsAccumMs);
        const frameMs = Number((this.fpsAccumMs / this.fpsAccumFrames).toFixed(1));
        this.fpsAccumFrames = 0;
        this.fpsAccumMs = 0;
        this.callbacks.onFpsSample({
          fps,
          frameMs,
          visibleChunks: this.visibleChunkCount,
          totalChunks: this.chunks.length * WRAP_COPIES.length,
        });
      }
    }
  };

  private attachListeners(): void {
    const canvas = this.app.canvas;
    canvas.addEventListener('contextmenu', this.onContextMenu);
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerUp);
    canvas.addEventListener('pointerleave', this.onPointerLeave);
    canvas.addEventListener('wheel', this.onWheel, { passive: false });
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('resize', this.onResize);
  }

  private detachListeners(): void {
    if (this.initialized) {
      const canvas = this.app.canvas;
      canvas.removeEventListener('contextmenu', this.onContextMenu);
      canvas.removeEventListener('pointerdown', this.onPointerDown);
      canvas.removeEventListener('pointermove', this.onPointerMove);
      canvas.removeEventListener('pointerup', this.onPointerUp);
      canvas.removeEventListener('pointercancel', this.onPointerUp);
      canvas.removeEventListener('pointerleave', this.onPointerLeave);
      canvas.removeEventListener('wheel', this.onWheel);
    }
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('resize', this.onResize);
  }
}
