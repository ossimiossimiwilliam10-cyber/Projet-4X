import type { PlayerId, Terrain } from '../engine/contract';

export const FOG_UNKNOWN_COLOR = 0x090b10;
export const EXPLORED_DIM_FACTOR = 0.46;

/** Serious, muted cartographic colours for each terrain type. */
export const TERRAIN_COLORS: Record<Terrain, number> = {
  ocean: 0x152e4a,
  coast: 0x254f73,
  grassland: 0x4b6a43,
  plains: 0x897848,
  desert: 0xb69762,
  tundra: 0x5d676b,
  snow: 0xcad4da,
};

export const HEX_GRID_LINE_COLOR = 0x0d121a;
export const HEX_GRID_LINE_ALPHA = 0.28;

export const RELIEF_COLORS = {
  hillsStroke: 0x2b2418,
  hillsHighlight: 0xd8ccb4,
  mountainFill: 0x525861,
  mountainShadow: 0x343940,
  mountainCap: 0xdce4ea,
} as const;

export const VEGETATION_COLORS = {
  forestFill: 0x244629,
  forestStroke: 0x162d1a,
  jungleFill: 0x1d5935,
  jungleAccent: 0x357a4b,
  marshWater: 0x27585c,
  marshReed: 0x394f2d,
} as const;

export const IMPROVEMENT_COLORS = {
  farmCropGold: 0xcfa74a,
  farmCropGreen: 0x678f3f,
  farmFurrow: 0x2d2417,
  mineTimber: 0xb08046,
  mineShaft: 0x14171f,
  mineOre: 0x8b98a6,
  mineOutline: 0x262c35,
} as const;

export interface PlayerColorScheme {
  fill: number;
  border: number;
  ink: number;
  css: string;
}

/**
 * Five high-contrast, colourblind-distinguishable schemes (Okabe-Ito inspired).
 * Player 0 is always the human player.
 */
export const PLAYER_PALETTE: readonly PlayerColorScheme[] = [
  {
    // Player 0 (Human): Royal Cobalt
    fill: 0x2472b2,
    border: 0x59aaf0,
    ink: 0xf5f8fc,
    css: '#3b8ed0',
  },
  {
    // Player 1: Terracotta Vermilion
    fill: 0xc4512d,
    border: 0xf07854,
    ink: 0xfdf7f5,
    css: '#dc623c',
  },
  {
    // Player 2: Golden Amber (dark ink for strong luminance contrast)
    fill: 0xd69e22,
    border: 0xf5c44d,
    ink: 0x16181d,
    css: '#e3ad31',
  },
  {
    // Player 3: Imperial Plum
    fill: 0x8d4383,
    border: 0xc774bc,
    ink: 0xfaf5f9,
    css: '#ab5ba0',
  },
  {
    // Player 4: Seafoam Teal (dark ink for strong luminance contrast)
    fill: 0x269d8c,
    border: 0x56d1be,
    ink: 0x101819,
    css: '#36b5a3',
  },
];

export function getPlayerColors(playerId: PlayerId): PlayerColorScheme {
  const idx = ((playerId % PLAYER_PALETTE.length) + PLAYER_PALETTE.length) % PLAYER_PALETTE.length;
  return PLAYER_PALETTE[idx] ?? PLAYER_PALETTE[0]!;
}

export const OVERLAY_COLORS = {
  hoverStroke: 0xf0ece1,
  selectedStroke: 0xffd66b,
  reachableFill: 0x7ec8f8,
  reachableStroke: 0x9cd8ff,
  pathLine: 0xf3cf68,
  pathOutline: 0x12161f,
  turnBadgeFill: 0x171c26,
  turnBadgeStroke: 0xf3cf68,
  turnBadgeText: 0xf7e7b4,
  cityBannerFill: 0x12161f,
  cityBannerText: 0xedeff4,
  workableStroke: 0xc5d2e4,
  workedFill: 0x7ad67a,
  workedStroke: 0x95ec8e,
  yieldPillFill: 0x0b0f17,
  yieldFoodPip: 0x6ce06c,
  yieldProdPip: 0xf0a23b,
  workerActiveRing: 0xf0b84a,
  workerGlyph: 0xffe39e,
} as const;

export function scaleColor(rgb: number, factor: number): number {
  const r = Math.min(255, Math.max(0, Math.round(((rgb >> 16) & 0xff) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(((rgb >> 8) & 0xff) * factor)));
  const b = Math.min(255, Math.max(0, Math.round((rgb & 0xff) * factor)));
  return (r << 16) | (g << 8) | b;
}
