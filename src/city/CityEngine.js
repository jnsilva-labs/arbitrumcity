// CityEngine.js — Arbitrum Metropolis engine
// 95x76 grid, 15 neighborhoods, 150+ protocol buildings, pedestrian/vehicle systems

import { getPersonality, MOVEMENT } from './DistrictPersonality.js';

// Grid dimensions — expanded to fill visible canvas edge-to-edge
export const GRID_COLS = 95;
export const GRID_ROWS = 76;

// Road hierarchy — SACRED, no buildings ever placed here
// Tier 1: Arterial avenues at district boundaries (major corridors)
export const ARTERIAL_ROWS = new Set([15, 30, 45, 60]);  // Between row 1/2, 2/3, 3/4, 4/5 districts
export const ARTERIAL_COLS = new Set([18, 36, 54, 75]);   // Between vertical district boundaries

// Tier 2: Collector streets within districts (subdivide into blocks)
export const COLLECTOR_ROWS = new Set([7, 22, 37, 52, 67]);   // ~midpoint of each district row
export const COLLECTOR_COLS = new Set([9, 27, 45, 63, 84]);    // ~midpoint of each district col pair

// Combined road sets for collision/placement
export const ROAD_ROWS = new Set([...ARTERIAL_ROWS, ...COLLECTOR_ROWS]);
export const ROAD_COLS = new Set([...ARTERIAL_COLS, ...COLLECTOR_COLS]);

export function isRoadCell(gx, gy) {
  return ROAD_ROWS.has(gy) || ROAD_COLS.has(gx);
}

export function isArterialCell(gx, gy) {
  return ARTERIAL_ROWS.has(gy) || ARTERIAL_COLS.has(gx);
}

// Sidewalk cells — 1-cell buffer on each side of arterial roads only
// Collector streets use building setbacks instead of dedicated sidewalks
function computeSidewalks(roadSet, maxVal) {
  const sw = new Set();
  for (const r of roadSet) {
    if (r - 1 >= 0) sw.add(r - 1);
    if (r + 1 < maxVal) sw.add(r + 1);
  }
  // Remove cells that are themselves roads
  for (const r of ROAD_ROWS) sw.delete(r);
  for (const r of ROAD_COLS) sw.delete(r);
  return sw;
}
export const SIDEWALK_ROWS = computeSidewalks(ARTERIAL_ROWS, GRID_ROWS);
export const SIDEWALK_COLS = computeSidewalks(ARTERIAL_COLS, GRID_COLS);

export function isSidewalkCell(gx, gy) {
  const isRoad = ROAD_ROWS.has(gy) || ROAD_COLS.has(gx);
  return !isRoad && (SIDEWALK_ROWS.has(gy) || SIDEWALK_COLS.has(gx));
}

// Footprint clearance — checks that the ENTIRE centered footprint is free of roads & other buildings
// This replaces the old fixed-buffer isNearRoad approach with geometry-aware checking:
// A mega building at (gx,gy) with footprint [5,5] checks 25 cells centered on anchor
// If ANY cell in the footprint is a road cell or already occupied, the position is invalid
export function isFootprintClear(gx, gy, tier) {
  const [fw, fh] = SIZE_TIERS[tier].gridFootprint;
  const halfW = Math.floor(fw / 2);
  const halfH = Math.floor(fh / 2);
  for (let dy = -halfH; dy <= halfH; dy++) {
    for (let dx = -halfW; dx <= halfW; dx++) {
      const fx = gx + dx, fy = gy + dy;
      if (fx < 0 || fx >= GRID_COLS || fy < 0 || fy >= GRID_ROWS) return false;
      if (isRoadCell(fx, fy)) return false;
      if (grid[fy * GRID_COLS + fx]) return false;
    }
  }
  return true;
}

// Mark the centered footprint as occupied after placing a building
export function markFootprint(gx, gy, building, sizeTier) {
  grid[gy * GRID_COLS + gx] = building;
  const [fw, fh] = SIZE_TIERS[sizeTier].gridFootprint;
  const halfW = Math.floor(fw / 2);
  const halfH = Math.floor(fh / 2);
  for (let dy = -halfH; dy <= halfH; dy++) {
    for (let dx = -halfW; dx <= halfW; dx++) {
      if (dx === 0 && dy === 0) continue; // anchor already set
      const fx = gx + dx, fy = gy + dy;
      if (fx >= 0 && fx < GRID_COLS && fy >= 0 && fy < GRID_ROWS && !grid[fy * GRID_COLS + fx]) {
        grid[fy * GRID_COLS + fx] = building;
      }
    }
  }
}

// Isometric tile dimensions (screen pixels)
export const TILE_W = 64;
export const TILE_H = 32;

// Building visual heights for procedural fallback
export const BUILDING_HEIGHTS = {
  residential: 48,
  commercial: 72,
  office: 110,
  skyscraper: 160,
  landmark: 200,
};

const BUILDING_TIERS = {
  residential: 0,
  commercial: 1,
  office: 2,
  skyscraper: 3,
  landmark: 4,
};

// ── Metropolis Size Tiers ──
// spriteScale = MULTIPLIER on native sprite dimensions
// Manhattan constraint: sponsor base (96px) fits one city block (~448px)
// gridFootprint = centered area marked as OCCUPIED after placement (prevents overlap)
//   [5,5] = radius-2 from anchor, [3,3] = radius-1, [1,1] = anchor only
// The footprint ensures no two buildings share the same cells AND no footprint cell is a road
export const SIZE_TIERS = {
  tiny:       { spriteScale: 3.8,  gridFootprint: [1, 1] },
  medium:     { spriteScale: 4.69, gridFootprint: [3, 3] },
  large:      { spriteScale: 5.70, gridFootprint: [3, 3] },
  skyscraper: { spriteScale: 5.0,  gridFootprint: [3, 3] },
  mega:       { spriteScale: 4.67, gridFootprint: [5, 5] },
};

// Sponsor protocols — guaranteed prominence
const SPONSORS = ['Alchemy', 'Dune', 'LayerZero', 'GMX', 'Robinhood Chain', 'Fhenix'];

// Default TVL estimates (millions USD) until live Dune data arrives
// TVL in $M — drives building size. Higher = more massive skyscraper
export const DEFAULT_TVL = {
  // ── Titans (mega-skyscrapers) ──
  'Aave': 1800, 'Uniswap': 1500, 'Lido': 1600, 'GMX': 1400,
  'Arbitrum DAO': 2000, 'EigenLayer': 1400, 'Pendle': 1200,
  // ── Major Skyscrapers ──
  'Compound': 800, 'Chainlink': 900, 'LayerZero': 700, 'Camelot': 600,
  'Curve': 650, 'Rocket Pool': 700, 'Ondo': 600, 'Stargate': 550,
  // ── Sponsors (always prominent) ──
  'Alchemy': 900, 'Dune': 500, 'Robinhood Chain': 700, 'Fhenix': 400,
  // ── Large buildings ──
  'Radiant': 300, 'Trader Joe': 250, 'Gains': 250, 'Vertex': 200,
  'Balancer': 280, 'SushiSwap': 220, 'Beefy': 200, 'Yearn': 250,
  'Wormhole': 300, '1inch': 200, 'The Graph': 350,
  // ── Medium ──
  'Stryke': 100, 'Premia': 80, 'Jones DAO': 120, 'Treasure': 150,
  'Xai': 120, 'Hop': 100, 'Synapse': 90, 'Snapshot': 60,
  'Livepeer': 80, 'Safe': 150, 'Frax': 200, 'Synthetix': 180,
};

let liveTvlData = {};
let liveTxVolume = {};

export function updateTvlData(tvlMap) {
  liveTvlData = { ...tvlMap };
  recalculateTiers();
}

export function updateTxVolume(protocolName, count) {
  liveTxVolume[protocolName] = (liveTxVolume[protocolName] || 0) + count;
}

// Generic building types for filling the city
const FILLER_TYPES = [
  { type: 'residential', sprite: null, sizeTier: 'tiny' },
  { type: 'residential', sprite: null, sizeTier: 'tiny' },
  { type: 'residential', sprite: null, sizeTier: 'tiny' },
  { type: 'commercial', sprite: null, sizeTier: 'tiny' },
  { type: 'commercial', sprite: null, sizeTier: 'medium' },
  { type: 'residential', sprite: null, sizeTier: 'medium' },
];

// Architectural styles per neighborhood — affects procedural building rendering
export const NEIGHBORHOOD_STYLES = {
  defi:        { roofStyle: 'pointed', windowDensity: 'high',  accentGlow: true,  baseHeight: 1.0 },
  lending:     { roofStyle: 'flat',    windowDensity: 'high',  accentGlow: true,  baseHeight: 0.9 },
  derivatives: { roofStyle: 'antenna', windowDensity: 'high',  accentGlow: true,  baseHeight: 1.1 },
  options:     { roofStyle: 'pointed', windowDensity: 'medium', accentGlow: false, baseHeight: 0.85 },
  yield:       { roofStyle: 'garden',  windowDensity: 'low',   accentGlow: false, baseHeight: 0.7 },
  bridge:      { roofStyle: 'antenna', windowDensity: 'medium', accentGlow: true,  baseHeight: 1.0 },
  gaming:      { roofStyle: 'neon',    windowDensity: 'high',  accentGlow: true,  baseHeight: 0.9 },
  infra:       { roofStyle: 'flat',    windowDensity: 'medium', accentGlow: false, baseHeight: 1.1 },
  rwa:         { roofStyle: 'flat',    windowDensity: 'low',   accentGlow: false, baseHeight: 0.8 },
  governance:  { roofStyle: 'dome',    windowDensity: 'medium', accentGlow: false, baseHeight: 1.0 },
  staking:     { roofStyle: 'pointed', windowDensity: 'medium', accentGlow: true,  baseHeight: 1.0 },
  aggregator:  { roofStyle: 'neon',    windowDensity: 'high',  accentGlow: true,  baseHeight: 0.95 },
  social:      { roofStyle: 'garden',  windowDensity: 'high',  accentGlow: true,  baseHeight: 0.9 },
  ai:          { roofStyle: 'antenna', windowDensity: 'high',  accentGlow: true,  baseHeight: 1.1 },
  perps:       { roofStyle: 'pointed', windowDensity: 'high',  accentGlow: true,  baseHeight: 1.05 },
};

// ---------------------------------------------------------------------------
// District Zoning — determines building types, sizes, and morphology per district
// Based on urban planning principles: each district has a recognizable layout
// ---------------------------------------------------------------------------
export const DISTRICT_ZONING = {
  defi: {
    // Manhattan CBD — tall, dense, glass/steel — MEGA-capable financial core
    allowedTypes: ['commercial', 'office', 'skyscraper'],
    sizeWeights: { tiny: 0.05, medium: 0.15, large: 0.30, skyscraper: 0.40, mega: 0.10 },
    maxHeight: 'skyscraper',
    cornerPreference: 'skyscraper',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  lending: {
    // Established financial — uniform cornice line + occasional mega tower
    allowedTypes: ['commercial', 'office'],
    sizeWeights: { tiny: 0.10, medium: 0.25, large: 0.35, skyscraper: 0.25, mega: 0.05 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  derivatives: {
    // Dense commercial strip — mid-high with mega anchors
    allowedTypes: ['commercial', 'office'],
    sizeWeights: { tiny: 0.05, medium: 0.20, large: 0.40, skyscraper: 0.28, mega: 0.07 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'commercial',
    interiorPreference: 'commercial',
  },
  options: {
    // Trading floor cluster — mid-rise with some tall landmarks
    allowedTypes: ['commercial', 'office'],
    sizeWeights: { tiny: 0.12, medium: 0.30, large: 0.35, skyscraper: 0.18, mega: 0.05 },
    maxHeight: 'office',
    cornerPreference: 'office',
    edgePreference: 'commercial',
    interiorPreference: 'commercial',
  },
  yield: {
    // Garden district — low-rise, open, green gaps (no mega)
    allowedTypes: ['residential', 'commercial'],
    sizeWeights: { tiny: 0.50, medium: 0.30, large: 0.15, skyscraper: 0.05 },
    maxHeight: 'commercial',
    cornerPreference: 'commercial',
    edgePreference: 'residential',
    interiorPreference: 'residential',
  },
  bridge: {
    // Port authority — warehouses + terminals + mega gateway tower
    allowedTypes: ['commercial', 'office', 'skyscraper'],
    sizeWeights: { tiny: 0.10, medium: 0.25, large: 0.33, skyscraper: 0.25, mega: 0.07 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'commercial',
    interiorPreference: 'commercial',
  },
  gaming: {
    // Entertainment district — mixed, colorful, variety
    allowedTypes: ['residential', 'commercial', 'office'],
    sizeWeights: { tiny: 0.22, medium: 0.32, large: 0.25, skyscraper: 0.16, mega: 0.05 },
    maxHeight: 'office',
    cornerPreference: 'commercial',
    edgePreference: 'commercial',
    interiorPreference: 'residential',
  },
  infra: {
    // Data center campus — large footprint + mega datacenter towers
    allowedTypes: ['office', 'commercial'],
    sizeWeights: { tiny: 0.08, medium: 0.22, large: 0.35, skyscraper: 0.27, mega: 0.08 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  rwa: {
    // Institutional boulevard — imposing facades + mega treasury
    allowedTypes: ['office', 'commercial'],
    sizeWeights: { tiny: 0.08, medium: 0.25, large: 0.37, skyscraper: 0.24, mega: 0.06 },
    maxHeight: 'office',
    cornerPreference: 'office',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  governance: {
    // Capitol hill — central landmark, radiating
    allowedTypes: ['office', 'commercial'],
    sizeWeights: { tiny: 0.12, medium: 0.25, large: 0.33, skyscraper: 0.24, mega: 0.06 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  staking: {
    // Staking district — mid-rise institutional + mega vault towers
    allowedTypes: ['commercial', 'office'],
    sizeWeights: { tiny: 0.12, medium: 0.30, large: 0.28, skyscraper: 0.24, mega: 0.06 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'commercial',
    interiorPreference: 'commercial',
  },
  aggregator: {
    // Commercial strip — neon-lit variety + mega exchange
    allowedTypes: ['commercial', 'office'],
    sizeWeights: { tiny: 0.12, medium: 0.30, large: 0.28, skyscraper: 0.24, mega: 0.06 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'commercial',
    interiorPreference: 'commercial',
  },
  social: {
    // Social hub — vibrant mixed use + occasional mega tower
    allowedTypes: ['commercial', 'office', 'residential'],
    sizeWeights: { tiny: 0.18, medium: 0.30, large: 0.25, skyscraper: 0.22, mega: 0.05 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'commercial',
    interiorPreference: 'residential',
  },
  ai: {
    // AI campus — modern research park + mega research tower
    allowedTypes: ['office', 'commercial'],
    sizeWeights: { tiny: 0.08, medium: 0.25, large: 0.32, skyscraper: 0.27, mega: 0.08 },
    maxHeight: 'skyscraper',
    cornerPreference: 'skyscraper',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  perps: {
    // Perpetuals trading — financial intensity + mega exchange tower
    allowedTypes: ['commercial', 'office', 'skyscraper'],
    sizeWeights: { tiny: 0.08, medium: 0.20, large: 0.30, skyscraper: 0.32, mega: 0.10 },
    maxHeight: 'skyscraper',
    cornerPreference: 'skyscraper',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
};

// ---------------------------------------------------------------------------
// Neighborhoods — twelve districts that partition the 75x60 grid
// ---------------------------------------------------------------------------
export const NEIGHBORHOODS = [
  // Row 1 (y: 0-14)
  { id: 'defi',        name: 'DeFi District',        sector: 'DeFi',          bounds: { x1: 0,  y1: 0,  x2: 17, y2: 14 }, color: '#12AAFF' },
  { id: 'lending',     name: 'Lending Quarter',       sector: 'Lending',       bounds: { x1: 18, y1: 0,  x2: 35, y2: 14 }, color: '#9B59B6' },
  { id: 'derivatives', name: 'Derivatives Row',       sector: 'Derivatives',   bounds: { x1: 36, y1: 0,  x2: 53, y2: 14 }, color: '#FFCF46' },
  { id: 'options',     name: 'Options Alley',         sector: 'Options',       bounds: { x1: 54, y1: 0,  x2: 94, y2: 14 }, color: '#E74C3C' },
  // Row 2 (y: 15-29)
  { id: 'yield',       name: 'Yield Gardens',         sector: 'Yield',         bounds: { x1: 0,  y1: 15, x2: 17, y2: 29 }, color: '#2BC672' },
  { id: 'bridge',      name: 'Bridge District',       sector: 'Bridge',        bounds: { x1: 18, y1: 15, x2: 35, y2: 29 }, color: '#00D4FF' },
  { id: 'gaming',      name: 'NFT & Gaming Zone',     sector: 'Gaming',        bounds: { x1: 36, y1: 15, x2: 53, y2: 29 }, color: '#FF007A' },
  { id: 'infra',       name: 'Infrastructure Hub',    sector: 'Infrastructure', bounds: { x1: 54, y1: 15, x2: 94, y2: 29 }, color: '#9DCCED' },
  // Row 3 (y: 30-44)
  { id: 'rwa',         name: 'RWA Boulevard',         sector: 'RWA',           bounds: { x1: 0,  y1: 30, x2: 35, y2: 44 }, color: '#DAA520' },
  { id: 'governance',  name: 'Governance Plaza',      sector: 'Governance',    bounds: { x1: 36, y1: 30, x2: 94, y2: 44 }, color: '#213147' },
  // Row 4 (y: 45-59)
  { id: 'staking',     name: 'Staking Heights',       sector: 'Staking',       bounds: { x1: 0,  y1: 45, x2: 35, y2: 59 }, color: '#4DA6FF' },
  { id: 'aggregator',  name: 'Aggregator Strip',      sector: 'Aggregator',    bounds: { x1: 36, y1: 45, x2: 94, y2: 59 }, color: '#FF9966' },
  // Row 5 (y: 60-75) — southern expansion districts
  { id: 'social',      name: 'Social Hub',            sector: 'Social',        bounds: { x1: 0,  y1: 60, x2: 35, y2: 75 }, color: '#FF69B4' },
  { id: 'ai',          name: 'AI & Analytics',        sector: 'AI',            bounds: { x1: 36, y1: 60, x2: 64, y2: 75 }, color: '#00E5CC' },
  { id: 'perps',       name: 'Perpetuals Row',        sector: 'Perpetuals',    bounds: { x1: 65, y1: 60, x2: 94, y2: 75 }, color: '#C490FF' },
];

// Pre-computed neighborhood lookup grid (avoids linear scan per tile)
const _neighborhoodGrid = new Array(GRID_COLS * GRID_ROWS);
for (const n of NEIGHBORHOODS) {
  const { x1, y1, x2, y2 } = n.bounds;
  for (let gy = y1; gy <= y2; gy++) {
    for (let gx = x1; gx <= x2; gx++) {
      _neighborhoodGrid[gy * GRID_COLS + gx] = n;
    }
  }
}

// Landmark open spaces — one per neighborhood, reserved for plazas/parks
export const NEIGHBORHOOD_LANDMARKS = NEIGHBORHOODS.map(n => {
  const cx = Math.floor((n.bounds.x1 + n.bounds.x2) / 2);
  const cy = Math.floor((n.bounds.y1 + n.bounds.y2) / 2);
  const size = (n.id === 'yield' || n.id === 'gaming') ? 3 : 2;
  return {
    neighborhoodId: n.id,
    cx, cy,
    size,
    type: {
      defi: 'trading-floor', lending: 'bank-plaza', derivatives: 'futures-pit',
      options: 'options-garden', yield: 'botanical-garden', bridge: 'harbor',
      gaming: 'arcade-park', infra: 'server-farm', rwa: 'financial-plaza',
      governance: 'town-hall', staking: 'staking-garden', aggregator: 'market-bazaar',
      social: 'community-center', ai: 'research-lab', perps: 'trading-arena',
    }[n.id] || 'plaza',
  };
});

// ---------------------------------------------------------------------------
// Protocol Buildings — 80+ permanent landmarks
// Each has: protocol name, building type, grid position, tint color, sector,
// and an optional sprite key for PixelLab-generated assets
// ---------------------------------------------------------------------------
export const PROTOCOL_BUILDINGS = [
  // === DeFi District (0-17, 0-14) ===
  { protocol: 'Uniswap',     type: 'skyscraper', gridX: 3,  gridY: 3,  tint: [255, 0, 122],   sector: 'defi',    sprite: 'uniswap' },
  { protocol: 'Camelot',     type: 'skyscraper', gridX: 8,  gridY: 2,  tint: [255, 175, 29],   sector: 'defi',    sprite: 'camelot' },
  { protocol: 'SushiSwap',   type: 'office',     gridX: 13, gridY: 3,  tint: [241, 79, 155],   sector: 'defi',    sprite: 'sushiswap' },
  { protocol: 'Curve',       type: 'office',     gridX: 3,  gridY: 7,  tint: [0, 55, 255],     sector: 'defi',    sprite: 'curve' },
  { protocol: 'Balancer',    type: 'office',     gridX: 9,  gridY: 7,  tint: [120, 100, 255],  sector: 'defi',    sprite: 'balancer' },
  { protocol: 'Trader Joe',  type: 'commercial', gridX: 14, gridY: 7,  tint: [232, 65, 66],    sector: 'defi',    sprite: 'trader_joe' },
  { protocol: 'Ramses',      type: 'commercial', gridX: 1,  gridY: 13, tint: [255, 215, 0],    sector: 'defi',    sprite: 'ramses' },
  { protocol: 'PancakeSwap', type: 'commercial', gridX: 13, gridY: 13, tint: [210, 160, 60],   sector: 'defi',    sprite: 'pancakeswap' },
  { protocol: 'Chronos',    type: 'office',     gridX: 7,  gridY: 10, tint: [0, 200, 255],    sector: 'defi',    sprite: 'chronos' },
  { protocol: 'DODO',       type: 'commercial', gridX: 16, gridY: 10, tint: [255, 230, 0],    sector: 'defi',    sprite: 'dodo' },

  // === Lending Quarter (18-35, 0-14) ===
  { protocol: 'Aave',        type: 'skyscraper', gridX: 21, gridY: 3,  tint: [182, 80, 158],   sector: 'lending', sprite: 'aave' },
  { protocol: 'Compound',    type: 'office',     gridX: 26, gridY: 2,  tint: [0, 211, 149],    sector: 'lending', sprite: 'compound' },
  { protocol: 'Radiant',     type: 'office',     gridX: 31, gridY: 3,  tint: [29, 184, 224],   sector: 'lending', sprite: 'radiant' },
  { protocol: 'Morpho',      type: 'office',     gridX: 21, gridY: 7,  tint: [0, 82, 255],     sector: 'lending', sprite: 'morpho' },
  { protocol: 'Silo',        type: 'commercial', gridX: 33, gridY: 9,  tint: [59, 130, 246],   sector: 'lending', sprite: 'silo' },
  { protocol: 'Dolomite',    type: 'commercial', gridX: 25, gridY: 9,  tint: [100, 200, 255],  sector: 'lending', sprite: 'dolomite' },
  { protocol: 'Euler',       type: 'commercial', gridX: 19, gridY: 13, tint: [232, 69, 69],    sector: 'lending', sprite: 'euler' },
  { protocol: 'Fluid',       type: 'office',     gridX: 31, gridY: 13, tint: [0, 150, 255],    sector: 'lending', sprite: 'fluid' },
  { protocol: 'Lodestar',    type: 'commercial', gridX: 28, gridY: 11, tint: [0, 128, 200],    sector: 'lending', sprite: 'lodestar' },
  { protocol: 'Abracadabra', type: 'office',     gridX: 22, gridY: 11, tint: [120, 60, 200],   sector: 'lending', sprite: 'abracadabra' },

  // === Derivatives Row (36-53, 0-14) ===
  { protocol: 'GMX',         type: 'landmark',   gridX: 39, gridY: 3,  tint: [46, 66, 248],    sector: 'derivatives', sprite: 'gmx', isSponsor: true },
  { protocol: 'Gains',       type: 'office',     gridX: 44, gridY: 2,  tint: [90, 224, 108],   sector: 'derivatives', sprite: 'gains' },
  { protocol: 'Vertex',      type: 'office',     gridX: 49, gridY: 3,  tint: [99, 102, 241],   sector: 'derivatives', sprite: 'vertex' },
  { protocol: 'Vela',        type: 'commercial', gridX: 39, gridY: 7,  tint: [168, 85, 247],   sector: 'derivatives', sprite: 'vela' },
  { protocol: 'MUX',         type: 'commercial', gridX: 50, gridY: 7,  tint: [255, 165, 0],    sector: 'derivatives', sprite: 'mux' },
  { protocol: 'HMX',         type: 'commercial', gridX: 43, gridY: 9,  tint: [50, 205, 50],    sector: 'derivatives', sprite: 'hmx' },
  { protocol: 'Synthetix',   type: 'office',     gridX: 37, gridY: 13, tint: [0, 217, 254],    sector: 'derivatives', sprite: 'synthetix' },
  { protocol: 'Orderly',     type: 'commercial', gridX: 49, gridY: 13, tint: [128, 0, 255],    sector: 'derivatives', sprite: 'orderly' },
  { protocol: 'Ostium',      type: 'commercial', gridX: 46, gridY: 12, tint: [255, 100, 0],    sector: 'derivatives', sprite: 'ostium' },

  // === Options Alley (54-74, 0-14) ===
  { protocol: 'Stryke',      type: 'skyscraper', gridX: 57, gridY: 3,  tint: [220, 20, 60],    sector: 'options', sprite: 'stryke' },
  { protocol: 'Premia',      type: 'office',     gridX: 62, gridY: 2,  tint: [82, 148, 254],   sector: 'options', sprite: 'premia' },
  { protocol: 'Jones DAO',   type: 'office',     gridX: 67, gridY: 3,  tint: [255, 140, 0],    sector: 'options', sprite: 'jones' },
  { protocol: 'Y2K',         type: 'commercial', gridX: 57, gridY: 7,  tint: [148, 0, 211],    sector: 'options', sprite: 'y2k' },
  { protocol: 'Lyra',        type: 'commercial', gridX: 69, gridY: 7,  tint: [0, 255, 190],    sector: 'options', sprite: 'lyra' },
  { protocol: 'Rysk',        type: 'commercial', gridX: 61, gridY: 9,  tint: [255, 99, 71],    sector: 'options', sprite: 'rysk' },
  { protocol: 'Hegic',       type: 'commercial', gridX: 64, gridY: 12, tint: [0, 100, 255],    sector: 'options', sprite: 'hegic' },
  { protocol: 'Aevo',        type: 'office',     gridX: 72, gridY: 5,  tint: [200, 200, 255],  sector: 'options', sprite: 'aevo' },

  // === Yield Gardens (0-17, 15-29) ===
  { protocol: 'Pendle',      type: 'skyscraper', gridX: 2,  gridY: 19, tint: [27, 227, 194],   sector: 'yield',  sprite: 'pendle' },
  { protocol: 'Beefy',       type: 'office',     gridX: 7,  gridY: 15, tint: [89, 167, 62],    sector: 'yield',  sprite: 'beefy' },
  { protocol: 'Yearn',       type: 'office',     gridX: 9,  gridY: 19, tint: [0, 105, 217],    sector: 'yield',  sprite: 'yearn' },
  { protocol: 'Convex',      type: 'commercial', gridX: 14, gridY: 21, tint: [59, 62, 64],     sector: 'yield',  sprite: 'convex_sky' },
  { protocol: 'Plutus',      type: 'office',     gridX: 3,  gridY: 25, tint: [100, 0, 200],    sector: 'yield',  sprite: 'plutus' },
  { protocol: 'Aura',        type: 'commercial', gridX: 9,  gridY: 25, tint: [123, 97, 255],   sector: 'yield',  sprite: 'aura' },
  { protocol: 'Contango',    type: 'commercial', gridX: 14, gridY: 27, tint: [255, 223, 0],    sector: 'yield',  sprite: 'contango' },
  { protocol: 'Umami',       type: 'office',     gridX: 15, gridY: 17, tint: [100, 50, 200],   sector: 'yield',  sprite: 'umami' },

  // === Bridge District (18-35, 15-29) ===
  { protocol: 'Stargate',    type: 'skyscraper', gridX: 20, gridY: 19, tint: [183, 196, 211],  sector: 'bridge', sprite: 'stargate' },
  { protocol: 'LayerZero',   type: 'landmark',   gridX: 25, gridY: 15, tint: [255, 255, 255],  sector: 'bridge', sprite: 'layerzero', isSponsor: true },
  { protocol: 'Hop',         type: 'office',     gridX: 31, gridY: 19, tint: [199, 126, 255],  sector: 'bridge', sprite: 'hop' },
  { protocol: 'Across',      type: 'commercial', gridX: 19, gridY: 21, tint: [106, 207, 105],  sector: 'bridge', sprite: 'across_sky' },
  { protocol: 'Synapse',     type: 'commercial', gridX: 32, gridY: 21, tint: [180, 70, 255],   sector: 'bridge', sprite: 'synapse' },
  { protocol: 'Wormhole',    type: 'office',     gridX: 25, gridY: 25, tint: [0, 198, 255],    sector: 'bridge', sprite: 'wormhole' },
  { protocol: 'Celer',       type: 'commercial', gridX: 27, gridY: 25, tint: [255, 255, 255],  sector: 'bridge', sprite: 'celer' },
  { protocol: 'Axelar',      type: 'commercial', gridX: 31, gridY: 25, tint: [25, 30, 41],     sector: 'bridge', sprite: 'axelar' },
  { protocol: 'Orbiter',     type: 'commercial', gridX: 21, gridY: 27, tint: [100, 180, 255],  sector: 'bridge', sprite: 'orbiter' },

  // === NFT & Gaming Zone (36-53, 15-29) ===
  { protocol: 'Treasure',    type: 'skyscraper', gridX: 38, gridY: 19, tint: [220, 38, 38],    sector: 'gaming', sprite: 'treasure' },
  { protocol: 'Pirate Nation',type:'office',     gridX: 43, gridY: 15, tint: [59, 130, 246],   sector: 'gaming', sprite: 'pirate_nation' },
  { protocol: 'Xai',         type: 'skyscraper', gridX: 45, gridY: 19, tint: [239, 68, 68],    sector: 'gaming', sprite: 'xai' },
  { protocol: 'Sanko',       type: 'commercial', gridX: 50, gridY: 21, tint: [34, 197, 94],    sector: 'gaming', sprite: 'sanko' },
  { protocol: 'Magic Eden',  type: 'office',     gridX: 39, gridY: 25, tint: [229, 66, 255],   sector: 'gaming', sprite: 'magic_eden' },
  { protocol: 'Smol Brains', type: 'commercial', gridX: 45, gridY: 26, tint: [147, 51, 234],   sector: 'gaming', sprite: 'smol_brains' },
  { protocol: 'GAM3S',       type: 'commercial', gridX: 50, gridY: 27, tint: [0, 255, 127],    sector: 'gaming', sprite: 'gam3s' },

  // === Infrastructure Hub (54-74, 15-29) ===
  { protocol: 'Chainlink',   type: 'skyscraper', gridX: 57, gridY: 19, tint: [55, 91, 210],    sector: 'infra',  sprite: 'chainlink' },
  { protocol: 'The Graph',   type: 'office',     gridX: 61, gridY: 15, tint: [108, 63, 220],   sector: 'infra',  sprite: 'thegraph' },
  { protocol: 'Livepeer',    type: 'office',     gridX: 69, gridY: 20, tint: [0, 235, 136],    sector: 'infra',  sprite: 'livepeer' },
  { protocol: 'Pyth',        type: 'commercial', gridX: 55, gridY: 21, tint: [110, 69, 226],   sector: 'infra',  sprite: 'pyth' },
  { protocol: 'Safe',        type: 'office',     gridX: 73, gridY: 20, tint: [18, 255, 128],   sector: 'infra',  sprite: 'safe' },
  { protocol: 'Forta',       type: 'commercial', gridX: 61, gridY: 26, tint: [107, 63, 244],   sector: 'infra',  sprite: 'forta' },
  { protocol: 'Gelato',      type: 'commercial', gridX: 65, gridY: 22, tint: [255, 120, 180],  sector: 'infra',  sprite: 'gelato' },
  { protocol: 'Orbit',       type: 'landmark',   gridX: 67, gridY: 25, tint: [18, 170, 255],   sector: 'infra',  sprite: 'orbit' },

  // === SPONSOR LANDMARKS — Premium positions ===
  { protocol: 'Alchemy',         type: 'landmark', gridX: 69, gridY: 19, tint: [18, 170, 255],    sector: 'infra',      sprite: 'alchemy',      isSponsor: true },
  { protocol: 'Dune',            type: 'landmark', gridX: 57, gridY: 21, tint: [255, 140, 50],    sector: 'infra',      sprite: 'dune',         isSponsor: true },
  { protocol: 'Robinhood Chain', type: 'landmark', gridX: 15, gridY: 38, tint: [0, 200, 80],      sector: 'rwa',        sprite: 'robinhood',    isSponsor: true },
  { protocol: 'Fhenix',          type: 'landmark', gridX: 69, gridY: 9,  tint: [148, 0, 211],     sector: 'options',    sprite: 'fhenix',       isSponsor: true },

  // === RWA Boulevard (0-35, 30-44) ===
  { protocol: 'Ondo',        type: 'skyscraper', gridX: 3,  gridY: 32, tint: [0, 60, 120],     sector: 'rwa',    sprite: 'ondo' },
  { protocol: 'Spiko',       type: 'office',     gridX: 9,  gridY: 31, tint: [0, 120, 200],    sector: 'rwa',    sprite: 'spiko' },
  { protocol: 'BUIDL',       type: 'skyscraper', gridX: 13, gridY: 33, tint: [0, 0, 0],        sector: 'rwa',    sprite: 'buidl' },
  { protocol: 'OpenEden',    type: 'commercial', gridX: 21, gridY: 37, tint: [0, 200, 100],    sector: 'rwa',    sprite: 'openeden' },
  { protocol: 'Centrifuge',  type: 'office',     gridX: 27, gridY: 32, tint: [207, 179, 0],    sector: 'rwa',    sprite: 'centrifuge' },
  { protocol: 'Maple',       type: 'commercial', gridX: 32, gridY: 38, tint: [180, 60, 60],    sector: 'rwa',     sprite: 'maple' },
  { protocol: 'Frax',        type: 'office',     gridX: 7,  gridY: 39, tint: [0, 0, 0],        sector: 'rwa',    sprite: 'frax' },
  { protocol: 'Overnight',   type: 'commercial', gridX: 25, gridY: 39, tint: [28, 76, 246],    sector: 'rwa',    sprite: 'overnight' },
  { protocol: 'Ethena',      type: 'office',     gridX: 18, gridY: 35, tint: [0, 0, 0],        sector: 'rwa',    sprite: 'ethena_sky' },
  { protocol: 'Circle',      type: 'skyscraper', gridX: 30, gridY: 34, tint: [38, 161, 123],   sector: 'rwa',    sprite: 'circle_sky' },
  { protocol: 'Tether',      type: 'office',     gridX: 11, gridY: 36, tint: [0, 150, 100],    sector: 'rwa',    sprite: 'tether' },

  // === Governance Plaza (36-74, 30-44) ===
  { protocol: 'Arbitrum DAO',type:'landmark',    gridX: 56, gridY: 37, tint: [33, 49, 71],     sector: 'governance', sprite: 'arbitrum_dao' },
  { protocol: 'Tally',       type: 'office',     gridX: 44, gridY: 33, tint: [38, 39, 50],     sector: 'governance', sprite: 'tally' },
  { protocol: 'Snapshot',    type: 'office',     gridX: 50, gridY: 32, tint: [255, 176, 46],   sector: 'governance', sprite: 'snapshot' },
  { protocol: 'Galxe',       type: 'commercial', gridX: 61, gridY: 33, tint: [255, 255, 255],  sector: 'governance', sprite: 'galxe' },
  { protocol: 'Sperax',      type: 'commercial', gridX: 39, gridY: 38, tint: [2, 112, 255],    sector: 'governance', sprite: 'sperax' },
  { protocol: 'Layer3',      type: 'commercial', gridX: 67, gridY: 38, tint: [155, 89, 182],   sector: 'governance', sprite: 'layer3' },

  // === Staking Heights (0-35, 45-59) ===
  { protocol: 'Lido',        type: 'skyscraper', gridX: 3,  gridY: 49, tint: [0, 163, 255],    sector: 'staking', sprite: 'lido' },
  { protocol: 'Rocket Pool', type: 'office',     gridX: 8,  gridY: 45, tint: [255, 122, 45],   sector: 'staking', sprite: 'rocketpool' },
  { protocol: 'Ether.fi',    type: 'office',     gridX: 15, gridY: 50, tint: [120, 90, 255],   sector: 'staking', sprite: 'etherfi' },
  { protocol: 'Renzo',       type: 'commercial', gridX: 21, gridY: 50, tint: [77, 255, 136],   sector: 'staking', sprite: 'renzo' },
  { protocol: 'Kelp',        type: 'commercial', gridX: 27, gridY: 49, tint: [0, 200, 130],    sector: 'staking', sprite: 'kelp' },
  { protocol: 'EigenLayer',  type: 'landmark',   gridX: 31, gridY: 51, tint: [22, 30, 72],     sector: 'staking', sprite: 'eigenlayer' },
  { protocol: 'KernelDAO',   type: 'commercial', gridX: 7,  gridY: 55, tint: [244, 196, 48],   sector: 'staking', sprite: 'kerneldao' },

  // === Aggregator Strip (36-74, 45-59) ===
  { protocol: '1inch',       type: 'office',     gridX: 39, gridY: 49, tint: [255, 0, 0],      sector: 'aggregator', sprite: '1inch' },
  { protocol: 'Paraswap',    type: 'commercial', gridX: 45, gridY: 45, tint: [0, 115, 255],    sector: 'aggregator', sprite: 'paraswap' },
  { protocol: 'Odos',        type: 'commercial', gridX: 51, gridY: 49, tint: [138, 43, 226],   sector: 'aggregator', sprite: 'odos' },
  { protocol: 'KyberSwap',   type: 'office',     gridX: 61, gridY: 50, tint: [49, 203, 158],   sector: 'aggregator', sprite: 'kyberswap' },
  { protocol: 'OpenOcean',   type: 'commercial', gridX: 67, gridY: 49, tint: [0, 119, 255],    sector: 'aggregator', sprite: 'openocean' },
  { protocol: 'WOOFi',       type: 'commercial', gridX: 43, gridY: 55, tint: [0, 105, 80],     sector: 'aggregator', sprite: 'woofi' },
  { protocol: 'Bebop',       type: 'commercial', gridX: 69, gridY: 51, tint: [255, 100, 150],  sector: 'aggregator', sprite: 'bebop' },

  // === More Staking (extended y:45-59 fill) ===
  { protocol: 'Swell',        type: 'office',     gridX: 20, gridY: 47, tint: [50, 180, 255],   sector: 'staking',  sprite: 'swell' },
  { protocol: 'Mantle LSP',   type: 'commercial', gridX: 30, gridY: 52, tint: [100, 200, 255],  sector: 'staking',  sprite: 'mantle_lsp' },
  { protocol: 'Ankr',         type: 'office',     gridX: 12, gridY: 47, tint: [0, 120, 255],    sector: 'staking',  sprite: 'ankr' },
  { protocol: 'Stakewise',    type: 'commercial', gridX: 33, gridY: 47, tint: [0, 200, 180],    sector: 'staking',  sprite: 'stakewise' },
  { protocol: 'Puffer',       type: 'office',     gridX: 25, gridY: 55, tint: [160, 220, 255],  sector: 'staking',  sprite: 'puffer' },

  // === More Aggregator (extended y:45-59 fill) ===
  { protocol: 'Socket',       type: 'office',     gridX: 55, gridY: 47, tint: [230, 130, 70],   sector: 'aggregator', sprite: 'socket' },
  { protocol: 'LI.FI',        type: 'commercial', gridX: 75, gridY: 49, tint: [255, 180, 100],  sector: 'aggregator', sprite: 'lifi' },
  { protocol: 'Matcha',       type: 'office',     gridX: 80, gridY: 47, tint: [120, 220, 90],   sector: 'aggregator', sprite: 'matcha' },
  { protocol: 'CoW Protocol', type: 'office',     gridX: 88, gridY: 50, tint: [170, 120, 80],   sector: 'aggregator', sprite: 'cow_protocol' },
  { protocol: 'Zapper',       type: 'commercial', gridX: 50, gridY: 55, tint: [120, 80, 255],   sector: 'aggregator', sprite: 'zapper' },
  { protocol: 'DeBank',       type: 'commercial', gridX: 60, gridY: 55, tint: [255, 190, 80],   sector: 'aggregator', sprite: 'debank' },
  { protocol: 'DeBridge',     type: 'office',     gridX: 85, gridY: 55, tint: [100, 200, 255],  sector: 'aggregator', sprite: 'debridge' },

  // === Social Hub (0-35, 60-75) ===
  { protocol: 'Lens',         type: 'skyscraper', gridX: 5,  gridY: 63, tint: [0, 210, 120],    sector: 'social',  sprite: 'lens_sky' },
  { protocol: 'Farcaster',    type: 'skyscraper', gridX: 12, gridY: 62, tint: [130, 90, 255],   sector: 'social',  sprite: 'farcaster_sky' },
  { protocol: 'POAP',         type: 'office',     gridX: 20, gridY: 63, tint: [255, 100, 200],  sector: 'social',  sprite: 'poap' },
  { protocol: 'ENS',          type: 'landmark',   gridX: 27, gridY: 62, tint: [90, 130, 255],   sector: 'social',  sprite: 'ens_sky' },
  { protocol: 'DegenScore',   type: 'commercial', gridX: 8,  gridY: 67, tint: [255, 200, 0],    sector: 'social',  sprite: 'degenscore' },
  { protocol: 'Guild',        type: 'office',     gridX: 15, gridY: 68, tint: [220, 80, 200],   sector: 'social',  sprite: 'guild' },
  { protocol: 'Gitcoin',      type: 'office',     gridX: 30, gridY: 67, tint: [0, 180, 120],    sector: 'social',  sprite: 'gitcoin' },
  { protocol: 'Collab.Land',  type: 'commercial', gridX: 22, gridY: 70, tint: [255, 150, 80],   sector: 'social',  sprite: 'collab_land' },
  { protocol: 'Mask',         type: 'commercial', gridX: 33, gridY: 72, tint: [0, 120, 255],    sector: 'social',  sprite: 'mask' },
  { protocol: 'Mirror',       type: 'office',     gridX: 5,  gridY: 72, tint: [100, 200, 255],  sector: 'social',  sprite: 'mirror' },

  // === AI & Analytics (36-64, 60-75) ===
  { protocol: 'Chainlink AI', type: 'skyscraper', gridX: 40, gridY: 63, tint: [55, 200, 210],   sector: 'ai', sprite: 'chainlink_ai' },
  { protocol: 'Arkham',       type: 'office',     gridX: 47, gridY: 62, tint: [0, 180, 200],    sector: 'ai', sprite: 'arkham' },
  { protocol: 'Nansen',       type: 'office',     gridX: 53, gridY: 63, tint: [0, 220, 180],    sector: 'ai', sprite: 'nansen' },
  // Dune Analytics removed — duplicate of sponsor 'Dune' in infra district
  { protocol: 'DefiLlama',    type: 'office',     gridX: 42, gridY: 67, tint: [100, 255, 200],  sector: 'ai', sprite: 'defillama' },
  { protocol: 'Token Terminal',type:'commercial',  gridX: 50, gridY: 68, tint: [0, 230, 160],    sector: 'ai', sprite: 'token_terminal' },
  { protocol: 'Parsec',       type: 'office',     gridX: 57, gridY: 67, tint: [0, 200, 220],    sector: 'ai', sprite: 'parsec' },
  { protocol: 'Messari',      type: 'commercial', gridX: 63, gridY: 70, tint: [0, 190, 190],    sector: 'ai', sprite: 'messari' },
  { protocol: 'Flipside',     type: 'commercial', gridX: 38, gridY: 72, tint: [100, 220, 200],  sector: 'ai', sprite: 'flipside' },

  // === Perpetuals Row (65-94, 60-75) ===
  { protocol: 'dYdX',         type: 'landmark',   gridX: 70, gridY: 63, tint: [100, 50, 255],   sector: 'perps', sprite: 'dydx' },
  { protocol: 'Hyperliquid',  type: 'skyscraper', gridX: 77, gridY: 62, tint: [0, 200, 150],    sector: 'perps', sprite: 'hyperliquid' },
  { protocol: 'Drift',        type: 'office',     gridX: 84, gridY: 63, tint: [200, 130, 255],  sector: 'perps', sprite: 'drift' },
  { protocol: 'Level',        type: 'office',     gridX: 90, gridY: 62, tint: [100, 180, 255],  sector: 'perps', sprite: 'level' },
  { protocol: 'Kwenta',       type: 'office',     gridX: 68, gridY: 67, tint: [255, 200, 0],    sector: 'perps', sprite: 'kwenta' },
  { protocol: 'Rage Trade',   type: 'commercial', gridX: 75, gridY: 68, tint: [255, 80, 100],   sector: 'perps', sprite: 'rage_trade' },
  { protocol: 'Contango V2',  type: 'office',     gridX: 82, gridY: 67, tint: [200, 150, 255],  sector: 'perps', sprite: 'contango' },
  { protocol: 'Cap Finance',  type: 'commercial', gridX: 92, gridY: 70, tint: [100, 100, 255],  sector: 'perps', sprite: 'cap_finance' },
  { protocol: 'Mycelium',     type: 'commercial', gridX: 70, gridY: 72, tint: [160, 100, 255],  sector: 'perps', sprite: 'mycelium' },
  { protocol: 'Buffer',       type: 'commercial', gridX: 85, gridY: 72, tint: [200, 180, 255],  sector: 'perps', sprite: 'buffer' },

  // === Themed Neighborhood Landmarks (PixelLab custom sprites) ===
  { protocol: 'DeFi Tower',       type: 'skyscraper', gridX: 11, gridY: 5,  tint: [18, 170, 255],  sector: 'defi',       sprite: 'defi_themed_skyscraper' },
  { protocol: 'Arcade Hall',      type: 'office',     gridX: 40, gridY: 20, tint: [255, 0, 122],   sector: 'gaming',     sprite: 'gaming_themed_arcade' },
  { protocol: 'Node Center',      type: 'office',     gridX: 70, gridY: 20, tint: [157, 204, 237], sector: 'infra',      sprite: 'infra_themed_datacenter' },
  { protocol: 'Capitol',          type: 'landmark',   gridX: 55, gridY: 35, tint: [33, 49, 71],    sector: 'governance', sprite: 'governance_themed_capitol' },
  { protocol: 'Staking Vault',    type: 'office',     gridX: 15, gridY: 55, tint: [30, 144, 255],  sector: 'staking',    sprite: 'staking_themed_vault' },
  { protocol: 'Yield Garden',     type: 'office',     gridX: 8,  gridY: 20, tint: [43, 198, 114],  sector: 'yield',      sprite: 'yield_themed_garden' },
  { protocol: 'Bridge Terminal',  type: 'office',     gridX: 25, gridY: 20, tint: [0, 212, 255],   sector: 'bridge',     sprite: 'bridge_themed_harbor' },
  { protocol: 'Trading Floor',    type: 'office',     gridX: 44, gridY: 5,  tint: [255, 207, 70],  sector: 'derivatives', sprite: 'derivatives_themed_exchange' },
  { protocol: 'Lending Hall',     type: 'office',     gridX: 24, gridY: 5,  tint: [155, 89, 182],  sector: 'lending',    sprite: 'lending_themed_bank' },
  { protocol: 'Treasury',         type: 'office',     gridX: 15, gridY: 35, tint: [218, 165, 32],  sector: 'rwa',        sprite: 'rwa_themed_treasury' },
  // Note: Remaining null sprites will use procedural fallback rendering
];

// ── Protocol Campus Buildings ──────────────────────────────────────────────
// Secondary buildings near major protocols, using _sky and _mega variant sprites.
// Like corporate campuses — major companies have multiple nearby buildings.
// This ensures every _sky and _mega variant sprite is used in the city.
const CAMPUS_BUILDINGS = [
  // _sky variants — tall skyscraper-style annexes near parent protocols
  { parent: 'Aave',         sprite: 'aave_sky',          dx: 2,  dy: 1,  sizeTier: 'large',      sector: 'lending' },
  { parent: 'Arbitrum DAO', sprite: 'arbitrum_dao_sky',   dx: -2, dy: -1, sizeTier: 'large',      sector: 'governance' },
  { parent: 'Camelot',      sprite: 'camelot_sky',        dx: -2, dy: 1,  sizeTier: 'large',      sector: 'defi' },
  { parent: 'Chainlink',    sprite: 'chainlink_sky',      dx: 2,  dy: -1, sizeTier: 'large',      sector: 'infra' },
  { parent: 'Compound',     sprite: 'compound_sky',       dx: -2, dy: 1,  sizeTier: 'large',      sector: 'lending' },
  { parent: 'dYdX',         sprite: 'dydx_sky',           dx: 2,  dy: 1,  sizeTier: 'large',      sector: 'perps' },
  { parent: 'EigenLayer',   sprite: 'eigenlayer_sky',     dx: -2, dy: 1,  sizeTier: 'large',      sector: 'staking' },
  { parent: 'Hyperliquid',  sprite: 'hyperliquid_sky',    dx: 2,  dy: -1, sizeTier: 'large',      sector: 'perps' },
  { parent: 'Lido',         sprite: 'lido_sky',           dx: -2, dy: 1,  sizeTier: 'large',      sector: 'staking' },
  { parent: 'Pendle',       sprite: 'pendle_sky',         dx: 2,  dy: 1,  sizeTier: 'large',      sector: 'yield' },
  { parent: 'Stargate',     sprite: 'stargate_sky',       dx: -2, dy: -1, sizeTier: 'large',      sector: 'bridge' },
  { parent: 'Uniswap',      sprite: 'uniswap_sky',        dx: 2,  dy: -1, sizeTier: 'large',      sector: 'defi' },
  // _mega variants — sponsor campus annexes (rendered at skyscraper scale)
  { parent: 'Alchemy',          sprite: 'alchemy_mega',    dx: -2, dy: 1,  sizeTier: 'skyscraper', sector: 'infra' },
  { parent: 'Dune',             sprite: 'dune_mega',       dx: 2,  dy: 1,  sizeTier: 'skyscraper', sector: 'infra' },
  { parent: 'Fhenix',           sprite: 'fhenix_mega',     dx: -2, dy: -1, sizeTier: 'skyscraper', sector: 'options' },
  { parent: 'GMX',              sprite: 'gmx_mega',        dx: -2, dy: 1,  sizeTier: 'skyscraper', sector: 'derivatives' },
  { parent: 'LayerZero',        sprite: 'layerzero_mega',  dx: 2,  dy: 1,  sizeTier: 'skyscraper', sector: 'bridge' },
  { parent: 'Robinhood Chain',  sprite: 'robinhood_mega',  dx: -2, dy: 1,  sizeTier: 'skyscraper', sector: 'rwa' },
];

// Generic district sprites — used as filler variety in matching districts
const GENERIC_DISTRICT_SPRITES = {
  bridge: 'bridge_generic',
  derivatives: 'derivatives_generic',
  options: 'options_generic',
  governance: 'governance_generic',
  lending: 'lending_generic',
  yield: 'yield_generic',
  staking: 'staking_generic',
  gaming: 'gaming_generic',
  rwa: 'rwa_generic',
  aggregator: 'aggregator_generic',
  social: 'bridge_generic',      // Social uses bridge generic (closest match)
  ai: 'governance_generic',      // AI uses governance generic (institutional look)
  perps: 'derivatives_generic',  // Perps uses derivatives generic (trading)
};

// Old building sprites — mixed into filler pool for skyline variety
// These are TALL (building_skyscraper_a = 64×256px!) and add visual depth
const OLD_FILLER_SPRITES = {
  tiny: ['old_residential_a', 'old_residential_b'],
  medium: ['old_commercial_a', 'old_commercial_b'],
  large: ['old_office_a', 'old_office_b'],
  skyscraper: ['old_skyscraper_a'],
};

// Generic fallback sprites for additional infill variety
const GENERIC_FALLBACK_SPRITES = ['residential_a', 'commercial_a', 'office_a', 'skyscraper_a', 'damaged'];

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let grid = new Array(GRID_COLS * GRID_ROWS).fill(null);
let buildings = [];

// Pedestrian system — tiny people walking between buildings
let pedestrians = [];

const PED_TYPES = [
  { id: 'business', bodyColor: '#334155', headColor: '#fbbf24', hasHat: false, charType: 'business-person' },
  { id: 'hoodie',   bodyColor: '#7c3aed', headColor: '#fde68a', hasHat: true,  charType: 'developer' },
  { id: 'hardhat',  bodyColor: '#f97316', headColor: '#fde68a', hasHat: true,  charType: 'trader' },
  { id: 'casual',   bodyColor: '#06b6d4', headColor: '#fbbf24', hasHat: false, charType: 'tourist' },
  { id: 'runner',   bodyColor: '#ef4444', headColor: '#fde68a', hasHat: false, charType: 'robot' },
  { id: 'tourist',  bodyColor: '#22c55e', headColor: '#fbbf24', hasHat: true,  charType: 'farmer' },
];

// Map district personality type names to PED_TYPES entries
// Personality uses: 'trader', 'business', 'developer', 'tourist', 'robot', 'farmer'
// PED_TYPES charTypes: 'business-person', 'developer', 'trader', 'tourist', 'robot', 'farmer'
const _pedTypeByCharName = {};
for (const pt of PED_TYPES) {
  // Map both the charType and a simplified alias
  _pedTypeByCharName[pt.charType] = pt;
  _pedTypeByCharName[pt.id] = pt;
}
// Add aliases so personality type names resolve correctly
_pedTypeByCharName['business'] = PED_TYPES.find(p => p.charType === 'business-person');
_pedTypeByCharName['trader']   = PED_TYPES.find(p => p.charType === 'trader');
_pedTypeByCharName['developer']= PED_TYPES.find(p => p.charType === 'developer');
_pedTypeByCharName['tourist']  = PED_TYPES.find(p => p.charType === 'tourist');
_pedTypeByCharName['robot']    = PED_TYPES.find(p => p.charType === 'robot');
_pedTypeByCharName['farmer']   = PED_TYPES.find(p => p.charType === 'farmer');

function lookupPedType(charName) {
  return _pedTypeByCharName[charName] || PED_TYPES[Math.floor(Math.random() * PED_TYPES.length)];
}

/** Dynamic pedestrian cap based on txCount */
let _lastTxCount = 0;
function getDynamicPedMax() {
  return Math.min(250, 40 + _lastTxCount * 0.5);
}

// TVL → district density tracking
let _tvlRolling = [];
let _tvlHigh = false;

export function updateTVL(tvlEstimate) {
  _tvlRolling.push(tvlEstimate);
  if (_tvlRolling.length > 20) _tvlRolling.shift();
  const avg = _tvlRolling.reduce((a, b) => a + b, 0) / _tvlRolling.length;
  _tvlHigh = tvlEstimate > avg;
}

export function isTVLHigh() { return _tvlHigh; }

// Vehicle system — cars moving on roads
let vehicles = [];
const MAX_VEHICLES = 120;

// ---------------------------------------------------------------------------
// Boat system — ferry boats on the water representing bridge traffic
// ---------------------------------------------------------------------------
let boats = [];
const MAX_BOATS = 30;

const BOAT_TYPES = [
  { id: 'layerzero', color: [75, 0, 130],   glowColor: [140, 100, 255], size: 10, speed: 0.6, label: 'LZ' },
  { id: 'stargate',  color: [255, 200, 0],  glowColor: [255, 230, 100], size: 14, speed: 0.4, label: 'STG' },
  { id: 'generic',   color: [150, 150, 160], glowColor: [200, 200, 180], size: 8,  speed: 0.5, label: '' },
];

// Destination "islands" at different angles around the city perimeter
const DESTINATIONS = [
  { chain: 'ETH',  angle: Math.PI * 0.25 },   // upper-right
  { chain: 'BASE', angle: Math.PI * 0.75 },   // upper-left
  { chain: 'POLY', angle: Math.PI * 1.25 },   // lower-left
  { chain: 'OP',   angle: Math.PI * 1.75 },   // lower-right
];

const VEHICLE_TYPES = [
  { id: 'sedan',  bodyColor: '#44AAFF', size: 12, speed: [0.8, 1.2] },
  { id: 'taxi',   bodyColor: '#FFCC00', size: 12, speed: [0.6, 0.9] },
  { id: 'van',    bodyColor: '#888888', size: 14, speed: [0.5, 0.8] },
  { id: 'sports', bodyColor: '#FF4444', size: 10, speed: [1.2, 1.8] },
];

const cityStats = {
  totalBuildings: 0,
  population: 0,
  richestBlock: null,
  richestBlockTxs: 0,
  totalTxCount: 0,
  totalProtocols: 0,
  neighborhoodStats: {},
  activePedestrians: 0,
  activeVehicles: 0,
};

// ---------------------------------------------------------------------------
// Accessors
// ---------------------------------------------------------------------------
export function getGridSize() {
  return { cols: GRID_COLS, rows: GRID_ROWS };
}

export function getBuildings() {
  return buildings;
}

export function getPedestrians() {
  return pedestrians;
}

export function getVehicles() {
  return vehicles;
}

export function getBoats() {
  return boats;
}

export function getCityStats() {
  const nStats = getNeighborhoodStats();
  const namedStats = {};
  for (const n of NEIGHBORHOODS) {
    namedStats[n.name] = { buildings: nStats[n.id].occupied };
  }
  return {
    ...cityStats,
    neighborhoodStats: namedStats,
    activeProtocols: PROTOCOL_BUILDINGS.length,
    activePedestrians: pedestrians.length,
    activeVehicles: vehicles.length,
    totalTvl: Object.values(liveTvlData).reduce((sum, v) => sum + (v || 0), 0),
  };
}

// ---------------------------------------------------------------------------
// Isometric projection
// ---------------------------------------------------------------------------
export function isoToScreen(gx, gy, canvasW, canvasH) {
  const centerX = canvasW / 2;
  const startY = canvasH * 0.15;
  return {
    x: centerX + (gx - gy) * (TILE_W / 2),
    y: startY + (gx + gy) * (TILE_H / 2),
  };
}

/** World-space iso projection (no canvas dependency — used with camera transform) */
export function worldToScreen(gx, gy) {
  return {
    x: (gx - gy) * (TILE_W / 2),
    y: (gx + gy) * (TILE_H / 2),
  };
}

// ---------------------------------------------------------------------------
// Neighborhood helpers
// ---------------------------------------------------------------------------
export function getNeighborhoodForCell(gx, gy) {
  if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return null;
  return _neighborhoodGrid[gy * GRID_COLS + gx] || null;
}

export function getNeighborhoodStats() {
  const stats = {};
  for (const n of NEIGHBORHOODS) {
    const { x1, y1, x2, y2 } = n.bounds;
    const total = (x2 - x1 + 1) * (y2 - y1 + 1);
    let occupied = 0;
    for (let gy = y1; gy <= y2; gy++) {
      for (let gx = x1; gx <= x2; gx++) {
        if (grid[gy * GRID_COLS + gx]) occupied++;
      }
    }
    stats[n.id] = { total, occupied, empty: total - occupied };
  }
  return stats;
}

// ---------------------------------------------------------------------------
// Building type selection
// ---------------------------------------------------------------------------
function selectBuildingType(txCount) {
  if (txCount <= 20) return 'residential';
  if (txCount <= 100) return 'commercial';
  if (txCount <= 500) return 'office';
  return 'skyscraper';
}

// ---------------------------------------------------------------------------
// Gas tint — Arbitrum brand colors
// ---------------------------------------------------------------------------
function getGasTint(gasPrice) {
  if (gasPrice < 0.05) return [18, 170, 255];
  if (gasPrice < 0.2) return [157, 204, 237];
  if (gasPrice < 0.5) return [255, 207, 70];
  return [229, 115, 16];
}

// ---------------------------------------------------------------------------
// Cell finding — organic growth
// ---------------------------------------------------------------------------
function findEmptyCell(targetNeighborhoodId) {
  const empties = [];
  const bounds = targetNeighborhoodId
    ? NEIGHBORHOODS.find(n => n.id === targetNeighborhoodId)?.bounds
    : null;

  const x1 = bounds ? bounds.x1 : 0;
  const y1 = bounds ? bounds.y1 : 0;
  const x2 = bounds ? bounds.x2 : GRID_COLS - 1;
  const y2 = bounds ? bounds.y2 : GRID_ROWS - 1;

  for (let gy = y1; gy <= y2; gy++) {
    for (let gx = x1; gx <= x2; gx++) {
      if (!grid[gy * GRID_COLS + gx]) empties.push({ gx, gy });
    }
  }

  if (empties.length === 0) return null;

  const scored = empties.map(cell => {
    let adjacency = 0;
    const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]];
    for (const [dx, dy] of dirs) {
      const nx = cell.gx + dx;
      const ny = cell.gy + dy;
      if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS) {
        if (grid[ny * GRID_COLS + nx]) adjacency++;
      }
    }
    return { ...cell, adjacency };
  });

  scored.sort((a, b) => b.adjacency - a.adjacency);
  const topCount = Math.max(3, Math.ceil(scored.length * 0.2));
  const candidates = scored.slice(0, topCount);
  return candidates[Math.floor(Math.random() * candidates.length)];
}

function findNeighborhoodWithMostSpace() {
  const stats = getNeighborhoodStats();
  let bestId = null;
  let bestEmpty = -1;
  for (const n of NEIGHBORHOODS) {
    if (stats[n.id].empty > bestEmpty) {
      bestEmpty = stats[n.id].empty;
      bestId = n.id;
    }
  }
  return bestId;
}

function findWeakestBuilding(newType) {
  const newTier = BUILDING_TIERS[newType];
  let weakest = null;
  let weakestTier = Infinity;
  for (const b of buildings) {
    if (b.permanent) continue;
    const tier = BUILDING_TIERS[b.type];
    if (tier < newTier && tier < weakestTier) {
      weakestTier = tier;
      weakest = b;
    }
  }
  return weakest;
}

// ---------------------------------------------------------------------------
// Activity decay
// ---------------------------------------------------------------------------
function decayAllActivity() {
  for (const b of buildings) {
    if (b.activity > 0) {
      b.activity = Math.max(0, b.activity - 0.02); // Slower decay for bigger city
    }
  }
}

// ---------------------------------------------------------------------------
// Pedestrian system
// ---------------------------------------------------------------------------

/**
 * Build a waypoint path along roads from a building to the nearest road,
 * then along the road to the destination's nearest road cell, then to the dest.
 * Returns array of {x,y} screen-space waypoints.
 */
function buildRoadPath(fromGx, fromGy, toGx, toGy) {
  // Find nearest road cell to 'from'
  const nearRoadFrom = findNearestRoadCell(fromGx, fromGy);
  // Find nearest road cell to 'to'
  const nearRoadTo = findNearestRoadCell(toGx, toGy);

  // Waypoints: from → nearRoadFrom → road travel → nearRoadTo → to
  const waypoints = [];
  waypoints.push(worldToScreen(fromGx, fromGy));
  waypoints.push(worldToScreen(nearRoadFrom.gx, nearRoadFrom.gy));

  // Travel along roads: go horizontal first (along road row), then vertical (along road col)
  // Simple L-shaped path on the road grid
  if (nearRoadFrom.gx !== nearRoadTo.gx || nearRoadFrom.gy !== nearRoadTo.gy) {
    // Go to intersection: same x as destination road, same y as origin road
    waypoints.push(worldToScreen(nearRoadTo.gx, nearRoadFrom.gy));
    if (nearRoadFrom.gy !== nearRoadTo.gy) {
      waypoints.push(worldToScreen(nearRoadTo.gx, nearRoadTo.gy));
    }
  }

  waypoints.push(worldToScreen(toGx, toGy));
  return waypoints;
}

/** Find the nearest road cell to a given grid position. */
function findNearestRoadCell(gx, gy) {
  let bestDist = Infinity;
  let bestGx = gx;
  let bestGy = gy;

  // Check road rows
  for (const ry of ROAD_ROW_ARR) {
    const d = Math.abs(gy - ry);
    if (d < bestDist) { bestDist = d; bestGx = gx; bestGy = ry; }
  }
  // Check road cols
  for (const cx of ROAD_COL_ARR) {
    const d = Math.abs(gx - cx);
    if (d < bestDist) { bestDist = d; bestGx = cx; bestGy = gy; }
  }
  return { gx: bestGx, gy: bestGy };
}

/** Spawn pedestrians proportional to activity. Called each block. */
function updatePedestrians(txCount) {
  _lastTxCount = txCount;
  const dynamicMax = getDynamicPedMax();

  // Spawn new pedestrians based on tx volume
  const baseSpawnCount = Math.min(Math.floor(txCount / 2) + 3, 20);
  for (let i = 0; i < baseSpawnCount && pedestrians.length < dynamicMax; i++) {
    if (buildings.length < 2) continue;
    const fromIdx = Math.floor(Math.random() * buildings.length);
    const from = buildings[fromIdx];

    // Weight building selection toward high-activity protocols
    const weightedBuildings = buildings.filter(b => b !== from && !(ROAD_ROWS.has(b.gridY) || ROAD_COLS.has(b.gridX)));
    if (weightedBuildings.length === 0) continue;

    let totalWeight = 0;
    const weights = weightedBuildings.map(b => {
      const w = 0.1 + (b.activity || 0) + (b.importanceScore || 0) * 2;
      totalWeight += w;
      return w;
    });

    let roll = Math.random() * totalWeight;
    let to = weightedBuildings[0];
    for (let wi = 0; wi < weightedBuildings.length; wi++) {
      roll -= weights[wi];
      if (roll <= 0) { to = weightedBuildings[wi]; break; }
    }

    // Get district personality for the destination building
    const destNeighborhood = getNeighborhoodForCell(to.gridX, to.gridY);
    const personality = destNeighborhood ? getPersonality(destNeighborhood.id) : getPersonality('defi');

    // Apply crowdMul — skip this spawn if crowd multiplier culls it
    // TVL density modifier for DeFi, Lending, and RWA districts
    let effectiveCrowdMul = personality.crowdMul;
    const neighborhoodId = destNeighborhood ? destNeighborhood.id : '';
    if (['defi', 'lending', 'rwa'].includes(neighborhoodId)) {
      effectiveCrowdMul *= _tvlHigh ? 1.5 : 0.7;
    }
    if (effectiveCrowdMul < 1 && Math.random() > effectiveCrowdMul) continue;
    // If effectiveCrowdMul > 1, we may get extra spawns (handled by not skipping)

    // Build waypoint path along roads
    const waypoints = buildRoadPath(from.gridX, from.gridY, to.gridX, to.gridY);
    if (waypoints.length < 2) continue;

    // Compute total path distance
    let totalDist = 0;
    for (let w = 1; w < waypoints.length; w++) {
      const dx = waypoints[w].x - waypoints[w - 1].x;
      const dy = waypoints[w].y - waypoints[w - 1].y;
      totalDist += Math.sqrt(dx * dx + dy * dy);
    }

    const fromNeighborhood = getNeighborhoodForCell(from.gridX, from.gridY);
    const color = fromNeighborhood ? fromNeighborhood.color : '#FFFFFF';

    // Choose character type: 80% from pedTypes, 20% from pedTypeFallback
    let charName;
    if (Math.random() < 0.8) {
      charName = personality.pedTypes[Math.floor(Math.random() * personality.pedTypes.length)];
    } else {
      charName = personality.pedTypeFallback[Math.floor(Math.random() * personality.pedTypeFallback.length)];
    }
    const pedType = lookupPedType(charName);

    // Set speed with personality multiplier
    const baseSpeed = 0.3 + Math.random() * 0.4;
    const speed = baseSpeed * personality.speedMul;

    // Store movement pattern and calmOverride on the pedestrian
    const movementType = personality.movement || MOVEMENT.STRAIGHT;
    const calmOverride = personality.calmOverride || false;

    pedestrians.push({
      x: waypoints[0].x,
      y: waypoints[0].y,
      targetX: waypoints[1].x,
      targetY: waypoints[1].y,
      waypoints,
      waypointIdx: 1,
      speed,
      baseSpeed: speed, // preserve for DELIBERATE pattern resume
      progress: 0,
      totalDist,
      color,
      size: 2 + Math.random() * 2,
      spawnTime: Date.now(),
      pedType,
      walkFrame: 0,
      // District personality fields
      movementType,
      calmOverride,
      age: 0,
      // ERRATIC: next direction-change frame
      erraticNextChange: movementType === MOVEMENT.ERRATIC ? 30 + Math.floor(Math.random() * 30) : 0,
      erraticOffsetX: 0,
      erraticOffsetY: 0,
      // DELIBERATE: stop timer
      deliberateNextStop: movementType === MOVEMENT.DELIBERATE ? 90 + Math.floor(Math.random() * 30) : 0,
      deliberateStopFrames: 0,
    });

    // If effectiveCrowdMul > 1, spawn extra pedestrians probabilistically
    if (effectiveCrowdMul > 1 && Math.random() < (effectiveCrowdMul - 1) && pedestrians.length < dynamicMax) {
      // Re-run for one extra spawn in this district (handled by the outer loop continuing)
    }
  }

  // Update existing pedestrians with movement pattern behaviors
  pedestrians = pedestrians.filter(p => {
    p.age = (p.age || 0) + 1;

    // ── STATIC movement: near-zero speed, random drift, never despawn ──
    if (p.movementType === MOVEMENT.STATIC) {
      p.x += (Math.random() - 0.5) * 2;  // ±1px random drift
      p.y += (Math.random() - 0.5) * 2;
      return true; // never despawn from reaching destination
    }

    // ── DELIBERATE movement: periodic stops ──
    if (p.movementType === MOVEMENT.DELIBERATE) {
      if (p.deliberateStopFrames > 0) {
        p.deliberateStopFrames--;
        return true; // stopped, don't move
      }
      p.deliberateNextStop--;
      if (p.deliberateNextStop <= 0) {
        p.deliberateStopFrames = 30; // stop for 30 frames
        p.deliberateNextStop = 90 + Math.floor(Math.random() * 30); // next stop in 90-120 frames
        return true;
      }
    }

    // ── Base movement toward current waypoint target ──
    let effTargetX = p.targetX;
    let effTargetY = p.targetY;

    // ── ERRATIC movement: random offset to target every 30-60 frames ──
    if (p.movementType === MOVEMENT.ERRATIC) {
      p.erraticNextChange--;
      if (p.erraticNextChange <= 0) {
        p.erraticOffsetX = (Math.random() - 0.5) * 40; // ±20px
        p.erraticOffsetY = (Math.random() - 0.5) * 40;
        p.erraticNextChange = 30 + Math.floor(Math.random() * 30);
      }
      effTargetX += p.erraticOffsetX;
      effTargetY += p.erraticOffsetY;
    }

    // ── MEANDERING movement: sinusoidal perpendicular offset ──
    let meanderOffX = 0;
    let meanderOffY = 0;
    if (p.movementType === MOVEMENT.MEANDERING) {
      const amplitude = Math.sin(p.age * 0.05) * 12;
      // Perpendicular to movement direction
      const dx0 = p.targetX - p.x;
      const dy0 = p.targetY - p.y;
      const len = Math.sqrt(dx0 * dx0 + dy0 * dy0);
      if (len > 0.1) {
        // Perpendicular unit vector: (-dy, dx) normalized
        meanderOffX = (-dy0 / len) * amplitude;
        meanderOffY = (dx0 / len) * amplitude;
      }
    }

    const dx = effTargetX - p.x + meanderOffX;
    const dy = effTargetY - p.y + meanderOffY;
    const d = Math.sqrt(dx * dx + dy * dy);

    if (d > 1) {
      p.x += (dx / d) * p.speed;
      p.y += (dy / d) * p.speed;
      p.progress += p.speed;
    } else {
      // Reached current waypoint — advance to next
      p.waypointIdx++;
      if (p.waypointIdx >= p.waypoints.length) return false; // Arrived at destination
      p.targetX = p.waypoints[p.waypointIdx].x;
      p.targetY = p.waypoints[p.waypointIdx].y;
      // Reset erratic offset on waypoint change
      p.erraticOffsetX = 0;
      p.erraticOffsetY = 0;
    }

    return true;
  });
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

// ---------------------------------------------------------------------------
// Vehicle system
// ---------------------------------------------------------------------------

// Road arrays for indexed access (vehicles pick a specific road)
const ROAD_ROW_ARR = [...ROAD_ROWS].sort((a, b) => a - b);
const ROAD_COL_ARR = [...ROAD_COLS].sort((a, b) => a - b);

// Map VEHICLE_TYPES by id for personality-based lookup
const _vehTypeById = {};
for (const vt of VEHICLE_TYPES) _vehTypeById[vt.id] = vt;

/** Convert [r,g,b] array to hex color string */
function rgbToHex(rgb) {
  return '#' + rgb.map(c => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('');
}

/** Spawn vehicles ONLY on road corridors (ROAD_ROWS / ROAD_COLS). */
function updateVehicles(tps) {
  // Spawn new vehicles based on TPS
  // Guarantee minimum vehicle presence for visual interest
  // Higher minimum vehicle presence — city streets should always have traffic
  const MIN_VEHICLES = 40;
  const baseSpawn = vehicles.length < MIN_VEHICLES ? 6 : 2;
  const spawnCount = Math.min(Math.floor(tps / 3) + baseSpawn, 15);
  for (let i = 0; i < spawnCount && vehicles.length < MAX_VEHICLES; i++) {
    const isHorizontal = Math.random() > 0.5;
    let startGx, startGy, endGx, endGy;

    if (isHorizontal) {
      // Pick a road ROW, travel full width
      const roadRow = ROAD_ROW_ARR[Math.floor(Math.random() * ROAD_ROW_ARR.length)];
      const goRight = Math.random() > 0.5;
      startGx = goRight ? 0 : GRID_COLS - 1;
      startGy = roadRow;
      endGx = goRight ? GRID_COLS - 1 : 0;
      endGy = roadRow;
    } else {
      // Pick a road COL, travel full height
      const roadCol = ROAD_COL_ARR[Math.floor(Math.random() * ROAD_COL_ARR.length)];
      const goDown = Math.random() > 0.5;
      startGx = roadCol;
      startGy = goDown ? 0 : GRID_ROWS - 1;
      endGx = roadCol;
      endGy = goDown ? GRID_ROWS - 1 : 0;
    }

    // Determine which neighborhood the spawn road cell is in
    const spawnNeighborhood = getNeighborhoodForCell(startGx, startGy);
    const personality = spawnNeighborhood ? getPersonality(spawnNeighborhood.id) : null;

    // Skip no-vehicle districts (Yield, Staking)
    if (personality && personality.hasVehicles === false) continue;

    const startPos = worldToScreen(startGx, startGy);
    const endPos = worldToScreen(endGx, endGy);

    // Use district personality for vehicle type/color/speed, or fall back to random
    let vehType, vehicleColor, speedMul;
    if (personality && personality.vehicleType) {
      vehType = _vehTypeById[personality.vehicleType] || VEHICLE_TYPES[Math.floor(Math.random() * VEHICLE_TYPES.length)];
      vehicleColor = personality.vehicleColor ? rgbToHex(personality.vehicleColor) : vehType.bodyColor;
      speedMul = personality.vehicleSpeed || 1.0;
    } else {
      vehType = VEHICLE_TYPES[Math.floor(Math.random() * VEHICLE_TYPES.length)];
      vehicleColor = vehType.bodyColor;
      speedMul = 1.0;
    }

    const [minSpd, maxSpd] = vehType.speed;
    const baseSpeed = minSpd + Math.random() * (maxSpd - minSpd);

    vehicles.push({
      x: startPos.x,
      y: startPos.y,
      targetX: endPos.x,
      targetY: endPos.y,
      speed: baseSpeed * speedMul,
      color: vehicleColor,
      size: vehType.size,
      spawnTime: Date.now(),
      vehType,
      districtId: spawnNeighborhood ? spawnNeighborhood.id : null,
    });
  }

  // Update vehicles
  vehicles = vehicles.filter(v => {
    const dx = v.targetX - v.x;
    const dy = v.targetY - v.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 2) return false;
    v.x += (dx / d) * v.speed;
    v.y += (dy / d) * v.speed;
    return true;
  });
}

// ---------------------------------------------------------------------------
// Boat system — ferry boats sailing on water around city edges
// ---------------------------------------------------------------------------

function spawnBoat(isIdle) {
  const boatType = BOAT_TYPES[Math.floor(Math.random() * BOAT_TYPES.length)];
  const dest = DESTINATIONS[Math.floor(Math.random() * DESTINATIONS.length)];

  // Pick a random shore position along the city edge
  const side = Math.floor(Math.random() * 4); // 0=top, 1=right, 2=bottom, 3=left
  let startGx, startGy;
  switch (side) {
    case 0: startGx = Math.random() * GRID_COLS; startGy = -2; break;
    case 1: startGx = GRID_COLS + 2; startGy = Math.random() * GRID_ROWS; break;
    case 2: startGx = Math.random() * GRID_COLS; startGy = GRID_ROWS + 2; break;
    default: startGx = -2; startGy = Math.random() * GRID_ROWS; break;
  }

  const startPos = worldToScreen(startGx, startGy);

  if (isIdle) {
    // Idle boats dock near shore — stay put
    return {
      x: startPos.x,
      y: startPos.y,
      targetX: startPos.x,
      targetY: startPos.y,
      speed: 0,
      boatType,
      chain: dest.chain,
      idle: true,
      spawnTime: Date.now(),
      bobPhase: Math.random() * Math.PI * 2,
      heading: dest.angle, // direction the boat faces
    };
  }

  // Sailing boats head outward toward distant destination
  const travelDist = 600 + Math.random() * 400; // pixels in world space
  const targetX = startPos.x + Math.cos(dest.angle) * travelDist * 0.7;
  const targetY = startPos.y + Math.sin(dest.angle) * travelDist * 0.35; // iso foreshortened

  const dx = targetX - startPos.x;
  const dy = targetY - startPos.y;
  const heading = Math.atan2(dy, dx);

  return {
    x: startPos.x,
    y: startPos.y,
    targetX,
    targetY,
    speed: boatType.speed * (0.8 + Math.random() * 0.4),
    boatType,
    chain: dest.chain,
    idle: false,
    spawnTime: Date.now(),
    bobPhase: Math.random() * Math.PI * 2,
    heading,
  };
}

function updateBoats(bridgeTxCount) {
  const txCount = bridgeTxCount || 0;

  // Spawn new sailing boats based on bridge TX count
  // Always spawn at least 2 boats per update for visual interest
  const spawnCount = Math.min(Math.floor(txCount / 10) + 2, 5);
  for (let i = 0; i < spawnCount && boats.length < MAX_BOATS; i++) {
    boats.push(spawnBoat(false));
  }

  // Maintain 4-5 idle boats docked near shore for a lively harbor feel
  const idleCount = boats.filter(b => b.idle).length;
  const activeCount = boats.filter(b => !b.idle).length;
  if (idleCount < 4 && boats.length < MAX_BOATS) {
    boats.push(spawnBoat(true));
  }

  // Update sailing boats — move toward target, remove when arrived
  boats = boats.filter(b => {
    if (b.idle) {
      // Idle boats bob gently but don't move
      // Convert back to sailing if we have few active boats and some time has passed
      if (activeCount < 3 && Date.now() - b.spawnTime > 8000 && Math.random() < 0.01) {
        b.idle = false;
        const dest = DESTINATIONS[Math.floor(Math.random() * DESTINATIONS.length)];
        const travelDist = 600 + Math.random() * 400;
        b.targetX = b.x + Math.cos(dest.angle) * travelDist * 0.7;
        b.targetY = b.y + Math.sin(dest.angle) * travelDist * 0.35;
        b.speed = b.boatType.speed * (0.8 + Math.random() * 0.4);
        b.chain = dest.chain;
        const dx = b.targetX - b.x;
        const dy = b.targetY - b.y;
        b.heading = Math.atan2(dy, dx);
      }
      return true;
    }

    // Move toward target
    const dx = b.targetX - b.x;
    const dy = b.targetY - b.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d < 5) return false; // Arrived at destination, remove

    b.x += (dx / d) * b.speed;
    b.y += (dy / d) * b.speed;
    return true;
  });
}

// ---------------------------------------------------------------------------
// Rank-based tier assignment — protocols sorted by DEFAULT_TVL, assigned by percentile
// Guarantees: every protocol >= medium (64px), sponsors always mega
// ---------------------------------------------------------------------------
const PROTOCOL_TIER_MAP = (() => {
  const map = {};

  // Sponsors are always mega
  for (const s of SPONSORS) map[s] = 'mega';

  // Sort non-sponsor protocols by TVL descending
  const nonSponsors = PROTOCOL_BUILDINGS
    .filter(p => !SPONSORS.includes(p.protocol))
    .map(p => ({ name: p.protocol, tvl: DEFAULT_TVL[p.protocol] || 10 }))
    .sort((a, b) => b.tvl - a.tvl);

  // Assign tiers by rank position
  nonSponsors.forEach((p, i) => {
    if (i < 2) map[p.name] = 'mega';              // Top 2 non-sponsors (Arb DAO, Aave)
    else if (i < 16) map[p.name] = 'skyscraper';  // Next ~14
    else if (i < 52) map[p.name] = 'large';        // Next ~36
    else map[p.name] = 'medium';                   // Rest — still 64px, always visible
  });

  return map;
})();

// ---------------------------------------------------------------------------
// Importance scoring & tier assignment
// ---------------------------------------------------------------------------

function calculateImportanceScore(protocolName, isSponsor) {
  // Simplified — score is now just for data-driven effects, not tier assignment
  const tvl = liveTvlData[protocolName] || DEFAULT_TVL[protocolName] || 10;
  return Math.min(tvl / 2000, 1);
}

function assignTier(score, protocolName, isSponsor) {
  // Rank-based: ignore score, use precomputed map
  return PROTOCOL_TIER_MAP[protocolName] || 'medium';
}

function recalculateTiers() {
  for (const b of buildings) {
    if (!b.protocol) continue;
    b.importanceScore = calculateImportanceScore(b.protocol, b.isSponsor);
    // Tier is fixed by rank — doesn't change with live data
    // (building SIZE stays constant; EFFECTS like glow scale with data)
  }
}

export function getTierConfig(tierName) {
  return SIZE_TIERS[tierName] || SIZE_TIERS.medium;
}

// ---------------------------------------------------------------------------
// Find nearest valid cell where the full footprint is clear of roads and occupied cells
function findNearestValidCell(gx, gy, tier = 'medium') {
  for (let r = 1; r <= 15; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = gx + dx;
        const ny = gy + dy;
        if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS &&
            isFootprintClear(nx, ny, tier)) {
          return { gx: nx, gy: ny };
        }
      }
    }
  }
  return { gx, gy };
}

// Fisher-Yates shuffle
function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
}

// Parse hex color to RGB array
function hexToRgb(hex) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return [r, g, b];
}

// ---------------------------------------------------------------------------
// Skyline gradient — height increases toward city center, decreases toward edges
// City center ≈ grid position (37, 30)
// ---------------------------------------------------------------------------
const CITY_CENTER_X = Math.floor(GRID_COLS / 2);  // 37
const CITY_CENTER_Y = Math.floor(GRID_ROWS / 2);  // 30

const TIER_RANK = { residential: 0, commercial: 1, office: 2, skyscraper: 3, landmark: 4 };

function getMaxAllowedTier(gx, gy) {
  const dx = gx - CITY_CENTER_X;
  const dy = gy - CITY_CENTER_Y;
  const dist = Math.sqrt(dx * dx + dy * dy);

  if (dist < 15) return 'landmark';      // inner core — anything goes
  if (dist < 22) return 'skyscraper';    // mid-ring
  if (dist < 30) return 'office';        // outer ring
  if (dist < 40) return 'commercial';    // suburban — shops and low-rise
  return 'commercial';                    // edge — still allow commercial (not empty!)
}

function clampTierToSkyline(desiredTier, gx, gy) {
  const maxTier = getMaxAllowedTier(gx, gy);
  const maxRank = TIER_RANK[maxTier] || 0;
  const desiredRank = TIER_RANK[desiredTier] || 0;
  if (desiredRank <= maxRank) return desiredTier;
  // Downgrade to max allowed
  const tiersByRank = ['residential', 'commercial', 'office', 'skyscraper', 'landmark'];
  return tiersByRank[maxRank];
}

// ---------------------------------------------------------------------------
// Plot position — classify cell as corner/edge/interior of its road-bounded block
// Used to determine building type preference (corners = commercial, interior = residential)
// ---------------------------------------------------------------------------
function getPlotPosition(gx, gy) {
  // Find nearest roads in each direction
  let nearestRoadUp = -1, nearestRoadDown = GRID_ROWS;
  let nearestRoadLeft = -1, nearestRoadRight = GRID_COLS;

  for (const ry of ROAD_ROWS) {
    if (ry < gy && ry > nearestRoadUp) nearestRoadUp = ry;
    if (ry > gy && ry < nearestRoadDown) nearestRoadDown = ry;
  }
  for (const rx of ROAD_COLS) {
    if (rx < gx && rx > nearestRoadLeft) nearestRoadLeft = rx;
    if (rx > gx && rx < nearestRoadRight) nearestRoadRight = rx;
  }

  const distUp = gy - nearestRoadUp;
  const distDown = nearestRoadDown - gy;
  const distLeft = gx - nearestRoadLeft;
  const distRight = nearestRoadRight - gx;

  // "Near road" = within 2 cells of a road
  const nearH = distUp <= 2 || distDown <= 2;
  const nearV = distLeft <= 2 || distRight <= 2;

  if (nearH && nearV) return 'corner';   // near both H and V roads
  if (nearH || nearV) return 'edge';      // near one road
  return 'interior';                       // deep inside block
}

// ---------------------------------------------------------------------------
// Transition zone — no skyscraper directly adjacent to residential
// ---------------------------------------------------------------------------
function hasAdjacentResidential(gx, gy) {
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (dx === 0 && dy === 0) continue;
      const nx = gx + dx, ny = gy + dy;
      if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS) {
        const neighbor = grid[ny * GRID_COLS + nx];
        if (neighbor && neighbor.type === 'residential') return true;
      }
    }
  }
  return false;
}

// Init — place protocol buildings + fill grid with spacing
// ---------------------------------------------------------------------------
function initCity() {
  // Generous spacing — city planner approach: maximize breathing room
  // These are MANHATTAN distances between building centers
  // Must be > sum of both buildings' visual half-widths to prevent visual overlap
  const TIER_MIN_SPACING = { mega: 12, skyscraper: 9, large: 7, medium: 5, tiny: 3 };

  // Track placed protocol positions for spacing enforcement
  const placedProtocols = []; // { gx, gy, tier }

  // Get neighborhood bounds for a sector name
  function getNeighborhoodBounds(sector) {
    const aliases = { perps: 'derivatives', social: 'governance', ai: 'infra' };
    const sectorId = sector?.toLowerCase();
    const nh = NEIGHBORHOODS.find(n =>
      n.id === sectorId || n.sector.toLowerCase() === sectorId ||
      n.id === aliases[sectorId]
    );
    return nh ? nh.bounds : null;
  }

  // Check if a cell is within a neighborhood's bounds
  function isInBounds(gx, gy, bounds) {
    if (!bounds) return true; // no bounds = allow anywhere
    return gx >= bounds.x1 && gx <= bounds.x2 && gy >= bounds.y1 && gy <= bounds.y2;
  }

  function findSpacedCell(startGx, startGy, tier, sector) {
    const minDist = TIER_MIN_SPACING[tier] || 2;
    const bounds = getNeighborhoodBounds(sector);

    // Calculate min distance from already-placed buildings
    const isTooClose = (cx, cy) => {
      for (const placed of placedProtocols) {
        const placedMinDist = TIER_MIN_SPACING[placed.tier] || 2;
        const requiredDist = Math.max(minDist, placedMinDist);
        const dist = Math.abs(cx - placed.gx) + Math.abs(cy - placed.gy); // Manhattan
        if (dist < requiredDist) return true;
      }
      return false;
    };

    // Calculate sum of distances from all placed buildings (higher = more breathing room)
    const totalSpacing = (cx, cy) => {
      let sum = 0;
      for (const placed of placedProtocols) {
        sum += Math.abs(cx - placed.gx) + Math.abs(cy - placed.gy);
      }
      return sum;
    };

    const isValidCell = (cx, cy) =>
      cx >= 0 && cx < GRID_COLS && cy >= 0 && cy < GRID_ROWS &&
      isFootprintClear(cx, cy, tier) &&
      isInBounds(cx, cy, bounds) && !isTooClose(cx, cy);

    // Try original position first
    if (isValidCell(startGx, startGy)) {
      return { gx: startGx, gy: startGy };
    }

    // Collect ALL valid candidates in the neighborhood, pick the one with most breathing room
    let bestCell = null;
    let bestSpacing = -1;
    const searchRadius = 15; // generous search

    for (let r = 1; r <= searchRadius; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const nx = startGx + dx, ny = startGy + dy;
          if (!isValidCell(nx, ny)) continue;
          const spacing = totalSpacing(nx, ny);
          if (spacing > bestSpacing) {
            bestSpacing = spacing;
            bestCell = { gx: nx, gy: ny };
          }
        }
      }
      // If we found a valid cell with good spacing, use it (don't keep searching forever)
      if (bestCell && r >= 3) break;
    }
    if (bestCell) return bestCell;

    // Fallback: relax spacing but enforce footprint clearance
    for (let r = 1; r <= searchRadius; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dy = -r; dy <= r; dy++) {
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
          const nx = startGx + dx, ny = startGy + dy;
          if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS) continue;
          if (!isFootprintClear(nx, ny, tier)) continue;
          if (isInBounds(nx, ny, bounds)) return { gx: nx, gy: ny };
        }
      }
    }

    // Last resort: find nearest cell with clear footprint
    return findNearestValidCell(startGx, startGy, tier);
  }

  // Phase 1: Place all protocol buildings (sponsors first for priority)
  const sortedProtos = [...PROTOCOL_BUILDINGS].sort((a, b) => {
    const aS = a.isSponsor || SPONSORS.includes(a.protocol) ? 1 : 0;
    const bS = b.isSponsor || SPONSORS.includes(b.protocol) ? 1 : 0;
    if (bS !== aS) return bS - aS; // Sponsors placed first
    // Then by tier importance
    const tierOrder = { mega: 4, skyscraper: 3, large: 2, medium: 1, tiny: 0 };
    const aT = tierOrder[PROTOCOL_TIER_MAP[a.protocol] || 'medium'] || 0;
    const bT = tierOrder[PROTOCOL_TIER_MAP[b.protocol] || 'medium'] || 0;
    return bT - aT; // Biggest tiers placed first
  });

  for (const proto of sortedProtos) {
    const isSponsor = proto.isSponsor || SPONSORS.includes(proto.protocol);
    const importanceScore = calculateImportanceScore(proto.protocol, isSponsor);
    const sizeTier = PROTOCOL_TIER_MAP[proto.protocol] || 'medium';

    // Find a cell that respects spacing from other large buildings
    const placed = findSpacedCell(proto.gridX, proto.gridY, sizeTier, proto.sector);
    let gx = placed.gx;
    let gy = placed.gy;

    // Skip if cell is already occupied (shouldn't happen, but safety check)
    if (grid[gy * GRID_COLS + gx]) continue;

    const building = {
      id: `proto-${proto.protocol}`,
      gridX: gx,
      gridY: gy,
      type: proto.type,
      tint: [...proto.tint],
      txCount: 0,
      gasPrice: 0,
      spawnTime: Date.now() - Math.random() * 10000,
      isDamaged: false,
      damageTime: null,
      variant: Math.floor(Math.random() * 4),
      protocol: proto.protocol,
      permanent: true,
      activity: 0.1 + Math.random() * 0.3,
      sector: proto.sector,
      sprite: proto.sprite || null,
      isSponsor: isSponsor,
      importanceScore,
      sizeTier,
    };

    // Mark centered footprint as occupied (prevents nearby buildings from overlapping)
    markFootprint(gx, gy, building, sizeTier);
    buildings.push(building);
    placedProtocols.push({ gx, gy, tier: sizeTier });
  }

  // Phase 1.5: Place campus buildings — _sky and _mega variant annexes near parent protocols
  // This ensures every _sky and _mega sprite variant is used in the city
  const parentLookup = {};
  for (const b of buildings) {
    if (b.protocol) parentLookup[b.protocol] = b;
  }
  for (const campus of CAMPUS_BUILDINGS) {
    const parentBuilding = parentLookup[campus.parent];
    if (!parentBuilding) continue;

    let gx = parentBuilding.gridX + campus.dx;
    let gy = parentBuilding.gridY + campus.dy;
    // Clamp to grid
    gx = Math.max(0, Math.min(GRID_COLS - 1, gx));
    gy = Math.max(0, Math.min(GRID_ROWS - 1, gy));
    // Use spacing-aware placement (keeps in neighborhood, avoids roads)
    const campusPlaced = findSpacedCell(gx, gy, campus.sizeTier, campus.sector);
    gx = campusPlaced.gx;
    gy = campusPlaced.gy;
    // Skip if occupied
    if (grid[gy * GRID_COLS + gx]) continue;

    const building = {
      id: `campus-${campus.parent}-${campus.sprite}`,
      gridX: gx,
      gridY: gy,
      type: campus.sizeTier === 'skyscraper' ? 'skyscraper' : 'office',
      tint: [...(parentBuilding.tint || [180, 180, 200])],
      txCount: 0,
      gasPrice: 0,
      spawnTime: Date.now() - Math.random() * 10000,
      isDamaged: false,
      damageTime: null,
      variant: Math.floor(Math.random() * 4),
      protocol: `${campus.parent} Annex`,
      permanent: true,
      activity: 0.1 + Math.random() * 0.2,
      sector: campus.sector,
      sprite: campus.sprite,
      isSponsor: false,
      importanceScore: parentBuilding.importanceScore * 0.5,
      sizeTier: campus.sizeTier,
    };

    // Mark centered footprint as occupied
    markFootprint(gx, gy, building, campus.sizeTier);
    buildings.push(building);
    placedProtocols.push({ gx, gy, tier: campus.sizeTier });
  }

  // Phase 2: Reserve cells — roads + sponsor clear zones + important building buffers
  const reservedCells = new Set();

  // All road cells are reserved
  for (let gy = 0; gy < GRID_ROWS; gy++) {
    for (let gx = 0; gx < GRID_COLS; gx++) {
      if (isRoadCell(gx, gy)) {
        reservedCells.add(gy * GRID_COLS + gx);
      }
    }
  }

  // Sponsor clear zones: 1-cell radius (small breathing room, not excessive)
  for (const b of buildings) {
    if (b.isSponsor) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (dx === 0 && dy === 0) continue;
          const rx = b.gridX + dx;
          const ry = b.gridY + dy;
          if (rx >= 0 && rx < GRID_COLS && ry >= 0 && ry < GRID_ROWS) {
            const idx = ry * GRID_COLS + rx;
            if (!grid[idx]) reservedCells.add(idx);
          }
        }
      }
    }
    // No buffer around skyscrapers — let the city feel packed
  }

  // Sidewalk cells are no longer reserved — small buildings can share sidewalk space
  // Street furniture (trees, lamps) will render between buildings regardless

  // Landmark open spaces — reserved per neighborhood
  for (const lm of NEIGHBORHOOD_LANDMARKS) {
    const half = Math.floor(lm.size / 2);
    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        const rx = lm.cx + dx;
        const ry = lm.cy + dy;
        if (rx >= 0 && rx < GRID_COLS && ry >= 0 && ry < GRID_ROWS) {
          const isRoad = ROAD_ROWS.has(ry) || ROAD_COLS.has(rx);
          if (!isRoad) {
            reservedCells.add(ry * GRID_COLS + rx);
          }
        }
      }
    }
  }

  // Phase 3: Fill city blocks with zoning-driven buildings
  // Urban planning rules:
  // 1. Building type determined by district zoning + plot position
  // 2. Building size constrained by skyline gradient (tall center, low edges)
  // 3. Minimum 2-cell spacing between all buildings
  // 4. Sprite selected by neighborhood + tier (intentional, not random)
  // 5. No skyscraper adjacent to residential (transition zone)

  // Build list of valid cells (not road, not reserved, not occupied)
  const validFillerCells = [];
  for (let gy = 0; gy < GRID_ROWS; gy++) {
    for (let gx = 0; gx < GRID_COLS; gx++) {
      const cellIdx = gy * GRID_COLS + gx;
      if (grid[cellIdx]) continue;
      if (reservedCells.has(cellIdx)) continue;
      if (isRoadCell(gx, gy)) continue;
      validFillerCells.push({ gx, gy });
    }
  }

  // Sort by distance from city center (place central buildings first for gradient)
  validFillerCells.sort((a, b) => {
    const dA = Math.sqrt((a.gx - CITY_CENTER_X) ** 2 + (a.gy - CITY_CENTER_Y) ** 2);
    const dB = Math.sqrt((b.gx - CITY_CENTER_X) ** 2 + (b.gy - CITY_CENTER_Y) ** 2);
    return dA - dB;
  });

  const MAX_FILLERS = 0;  // Phase 1: protocols only — no fillers until scale approved
  let fillerCount = 0;
  const tierVariantCounts = { tiny: 8, medium: 6, large: 4, skyscraper: 4, mega: 4 };
  const usedSpritesNearby = new Map();  // Track sprites to prevent adjacent duplicates

  for (const cell of validFillerCells) {
    if (fillerCount >= MAX_FILLERS) break;
    const { gx, gy } = cell;

    // Skip cells already occupied by multi-cell footprints
    if (grid[gy * GRID_COLS + gx]) continue;

    // Sponsor prominence: no large/skyscraper fillers directly adjacent to sponsors
    // Small fillers OK — they frame the sponsor like an urban plaza
    let adjacentSponsor = false;
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (dx === 0 && dy === 0) continue;
        const nx = gx + dx, ny = gy + dy;
        if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS) {
          const nb = grid[ny * GRID_COLS + nx];
          if (nb && nb.isSponsor) { adjacentSponsor = true; break; }
        }
      }
      if (adjacentSponsor) break;
    }

    const neighborhood = getNeighborhoodForCell(gx, gy);
    if (!neighborhood) continue;

    const zoning = DISTRICT_ZONING[neighborhood.id];
    if (!zoning) continue;

    // Determine building type from plot position + zoning
    const plotPos = getPlotPosition(gx, gy);
    let preferredType;
    if (plotPos === 'corner') preferredType = zoning.cornerPreference;
    else if (plotPos === 'edge') preferredType = zoning.edgePreference;
    else preferredType = zoning.interiorPreference;

    // Determine size tier from zoning weights — varied heights create skyline
    const roll = Math.random();
    let cumulative = 0;
    let sizeTier = 'tiny';
    for (const [tier, weight] of Object.entries(zoning.sizeWeights)) {
      cumulative += weight;
      if (roll < cumulative) { sizeTier = tier; break; }
    }

    // Apply skyline gradient constraint
    sizeTier = clampTierToSkyline(sizeTier, gx, gy);

    // Sponsor prominence: cap fillers near sponsors so sponsors tower above
    if (adjacentSponsor && (sizeTier === 'mega' || sizeTier === 'skyscraper' || sizeTier === 'large')) {
      sizeTier = 'medium';  // Small shops frame the sponsor like an urban plaza
    }

    // Map size tier to building type
    let type = preferredType;
    if (sizeTier === 'skyscraper') type = 'skyscraper';
    else if (sizeTier === 'large') type = 'office';
    else if (sizeTier === 'tiny') type = 'residential';

    // Enforce zoning: if type not allowed, pick closest allowed type
    if (!zoning.allowedTypes.includes(type)) {
      type = zoning.allowedTypes[0];
    }

    // Use centered footprint clearance — checks ALL cells in the building's footprint
    // against roads, sidewalks, occupied cells, and reserved cells
    if (sizeTier === 'mega' || sizeTier === 'skyscraper' || sizeTier === 'large' || sizeTier === 'medium') {
      if (!isFootprintClear(gx, gy, sizeTier)) {
        // Downgrade: mega→skyscraper→large→medium→tiny
        if (sizeTier === 'mega') {
          sizeTier = 'skyscraper'; type = 'skyscraper';
          if (!isFootprintClear(gx, gy, sizeTier)) {
            sizeTier = 'large'; type = 'office';
            if (!isFootprintClear(gx, gy, sizeTier)) {
              sizeTier = 'medium'; type = 'commercial';
              if (!isFootprintClear(gx, gy, sizeTier)) {
                sizeTier = 'tiny'; type = 'residential';
              }
            }
          }
        } else if (sizeTier === 'skyscraper') {
          sizeTier = 'large'; type = 'office';
          if (!isFootprintClear(gx, gy, sizeTier)) {
            sizeTier = 'medium'; type = 'commercial';
            if (!isFootprintClear(gx, gy, sizeTier)) {
              sizeTier = 'tiny'; type = 'residential';
            }
          }
        } else if (sizeTier === 'large') {
          sizeTier = 'medium'; type = 'commercial';
          if (!isFootprintClear(gx, gy, sizeTier)) {
            sizeTier = 'tiny'; type = 'residential';
          }
        } else {
          sizeTier = 'tiny'; type = 'residential';
        }
      }
    }

    // Select sprite: maximize variety — no two adjacent buildings share same sprite
    // Mix in generic district sprites, old building sprites, and neighborhood variants
    const variantCount = tierVariantCounts[sizeTier] || 8;
    // Check actual neighboring cells (not grid chunks) for used sprites
    const usedNearby = new Set();
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        if (dx === 0 && dy === 0) continue;
        const nx = gx + dx, ny = gy + dy;
        if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS) {
          const neighbor = grid[ny * GRID_COLS + nx];
          if (neighbor && neighbor.sprite) usedNearby.add(neighbor.sprite);
        }
      }
    }

    // Sprite selection: 10% generic district, 12% old building, 78% neighborhood variant
    const spriteRoll = Math.random();
    let spriteKey;

    if (spriteRoll < 0.10 && GENERIC_DISTRICT_SPRITES[neighborhood.id]) {
      // Use generic district sprite (e.g., bridge_generic, derivatives_generic)
      spriteKey = GENERIC_DISTRICT_SPRITES[neighborhood.id];
    } else if (spriteRoll < 0.22 && OLD_FILLER_SPRITES[sizeTier]) {
      // Use old building sprite — tall originals add skyline depth
      const oldPool = OLD_FILLER_SPRITES[sizeTier];
      const oldIdx = (gx * 11 + gy * 7) % oldPool.length;
      spriteKey = oldPool[oldIdx];
    } else {
      // Standard neighborhood variant
      const positionSeed = (gx * 7 + gy * 13) % variantCount;
      let variantIdx = positionSeed;
      for (let attempt = 0; attempt < variantCount; attempt++) {
        const candidate = (positionSeed + attempt) % variantCount;
        const candidateKey = `${neighborhood.id}_${sizeTier}_${candidate}`;
        if (!usedNearby.has(candidateKey)) {
          variantIdx = candidate;
          break;
        }
      }
      spriteKey = `${neighborhood.id}_${sizeTier}_${variantIdx}`;
    }

    const nColor = neighborhood.color;
    const baseTint = hexToRgb(nColor);
    // Wide color variance + brightness boost so fillers aren't monotone dark
    const brightnessBoost = 30 + Math.floor(Math.random() * 30); // +30 to +60
    const tint = baseTint.map(c => Math.max(40, Math.min(255, c + brightnessBoost + Math.floor(Math.random() * 50 - 25))));

    const building = {
      id: `filler-${gx}-${gy}`,
      gridX: gx,
      gridY: gy,
      type,
      tint,
      txCount: 0,
      gasPrice: 0,
      spawnTime: Date.now() - Math.random() * 10000,
      isDamaged: false,
      damageTime: null,
      variant: Math.floor(Math.random() * 4),
      protocol: null,
      permanent: false,
      activity: Math.random() * 0.15,
      sector: neighborhood.id,
      sprite: spriteKey,
      isSponsor: false,
      importanceScore: 0,
      sizeTier,
    };

    // Mark centered footprint as occupied
    markFootprint(gx, gy, building, sizeTier);

    buildings.push(building);
    fillerCount++;
  }

  // Phase 4: Light infill — small shops and row houses in remaining gaps
  // Phase 1: disabled until scale approved
  const MAX_INFILL = 0;
  let infillCount = 0;
  for (let gy = 0; gy < GRID_ROWS; gy++) {
    for (let gx = 0; gx < GRID_COLS; gx++) {
      if (infillCount >= MAX_INFILL) break;
      const cellIdx = gy * GRID_COLS + gx;
      if (grid[cellIdx]) continue;
      if (isRoadCell(gx, gy)) continue;

      const neighborhood = getNeighborhoodForCell(gx, gy);
      if (!neighborhood) continue;

      // Dense packing: infill everywhere — protocol buildings are already tall enough to stand out

      const zoning = DISTRICT_ZONING[neighborhood.id];
      if (!zoning) continue;

      const infillType = zoning.allowedTypes.includes('residential') ? 'residential' : zoning.allowedTypes[0];
      const nColor = neighborhood.color;
      const baseTint = hexToRgb(nColor);
      const infillBoost = 20 + Math.floor(Math.random() * 40);
      const tint = baseTint.map(c => Math.max(40, Math.min(255, c + infillBoost + Math.floor(Math.random() * 50 - 25))));
      // 20% chance of medium-sized infill for variety
      const useMedium = (gx + gy) % 5 === 0;
      const infillTier = useMedium ? 'medium' : 'tiny';
      const infillVariantCount = useMedium ? 6 : 8;
      const variantIdx = (gx * 11 + gy * 17) % infillVariantCount;

      // Infill sprite: 8% generic fallback, 10% old building, 82% standard
      const infillSpriteRoll = Math.random();
      let infillSprite;
      if (infillSpriteRoll < 0.08) {
        // Generic fallback (residential_a, commercial_a, office_a, etc.)
        infillSprite = GENERIC_FALLBACK_SPRITES[(gx * 3 + gy * 5) % GENERIC_FALLBACK_SPRITES.length];
      } else if (infillSpriteRoll < 0.18 && OLD_FILLER_SPRITES[infillTier]) {
        // Old building sprite for variety
        const pool = OLD_FILLER_SPRITES[infillTier];
        infillSprite = pool[(gx * 7 + gy * 3) % pool.length];
      } else {
        infillSprite = `${neighborhood.id}_${infillTier}_${variantIdx}`;
      }

      const building = {
        id: `infill-${gx}-${gy}`,
        gridX: gx,
        gridY: gy,
        type: infillType,
        tint,
        txCount: 0,
        gasPrice: 0,
        spawnTime: Date.now() - Math.random() * 10000,
        isDamaged: false,
        damageTime: null,
        variant: Math.floor(Math.random() * 4),
        protocol: null,
        permanent: false,
        activity: Math.random() * 0.1,
        sector: neighborhood.id,
        sprite: infillSprite,
        isSponsor: false,
        importanceScore: 0,
        sizeTier: infillTier,
      };

      grid[cellIdx] = building;
      buildings.push(building);
      infillCount++;
    }
    if (infillCount >= MAX_INFILL) break;
  }
  fillerCount += infillCount;

  // ── AUDIT: Road collision check ──
  const occupied = new Set();
  for (const b of buildings) occupied.add(`${b.gridX},${b.gridY}`);

  let roadConflicts = 0;
  for (const b of buildings) {
    if (ROAD_ROWS.has(b.gridY) || ROAD_COLS.has(b.gridX)) {
      console.warn(`[AUDIT] Building "${b.protocol || b.id}" at (${b.gridX},${b.gridY}) is on a road — relocating`);
      roadConflicts++;
      occupied.delete(`${b.gridX},${b.gridY}`);
      // Remove from grid
      grid[b.gridY * GRID_COLS + b.gridX] = null;
      // Find nearest valid cell
      let relocated = false;
      for (let radius = 1; radius < 10 && !relocated; radius++) {
        for (let dy = -radius; dy <= radius && !relocated; dy++) {
          for (let dx = -radius; dx <= radius && !relocated; dx++) {
            const nx = b.gridX + dx, ny = b.gridY + dy;
            if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS
                && !ROAD_ROWS.has(ny) && !ROAD_COLS.has(nx)
                && !occupied.has(`${nx},${ny}`)
                && !grid[ny * GRID_COLS + nx]) {
              b.gridX = nx; b.gridY = ny;
              grid[ny * GRID_COLS + nx] = b;
              occupied.add(`${nx},${ny}`);
              relocated = true;
            }
          }
        }
      }
      if (!relocated) {
        console.error(`[AUDIT] FAILED to relocate "${b.protocol || b.id}" off road!`);
      }
    }
  }

  // ── AUDIT: Overlap check ──
  let overlaps = 0;
  const positions = new Map();
  for (const b of buildings) {
    const key = `${b.gridX},${b.gridY}`;
    if (positions.has(key)) {
      overlaps++;
      console.warn(`[AUDIT] Overlap at (${b.gridX},${b.gridY}): "${b.protocol || b.id}" and "${positions.get(key)}"`);
      // Relocate the duplicate
      let relocated = false;
      for (let radius = 1; radius < 10 && !relocated; radius++) {
        for (let dy = -radius; dy <= radius && !relocated; dy++) {
          for (let dx = -radius; dx <= radius && !relocated; dx++) {
            const nx = b.gridX + dx, ny = b.gridY + dy;
            if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS
                && !ROAD_ROWS.has(ny) && !ROAD_COLS.has(nx)
                && !positions.has(`${nx},${ny}`)
                && !grid[ny * GRID_COLS + nx]) {
              b.gridX = nx; b.gridY = ny;
              grid[ny * GRID_COLS + nx] = b;
              positions.set(`${nx},${ny}`, b.protocol || b.id);
              relocated = true;
            }
          }
        }
      }
      if (!relocated) {
        console.error(`[AUDIT] FAILED to resolve overlap for "${b.protocol || b.id}"`);
      }
    } else {
      positions.set(key, b.protocol || b.id);
    }
  }

  // Audit
  const roadCount2 = [...Array(GRID_COLS * GRID_ROWS).keys()].filter(i => {
    const gx2 = i % GRID_COLS, gy2 = Math.floor(i / GRID_COLS);
    return isRoadCell(gx2, gy2);
  }).length;
  const sidewalkCount = [...Array(GRID_COLS * GRID_ROWS).keys()].filter(i => {
    const gx2 = i % GRID_COLS, gy2 = Math.floor(i / GRID_COLS);
    return isSidewalkCell(gx2, gy2);
  }).length;
  const protoCount = buildings.filter(b => b.protocol).length;
  const tierCounts = {};
  for (const b of buildings) tierCounts[b.sizeTier] = (tierCounts[b.sizeTier] || 0) + 1;

  console.log(`[City] Grid ${GRID_COLS}×${GRID_ROWS} = ${GRID_COLS * GRID_ROWS} cells`);
  console.log(`[City] Roads: ${roadCount2} (${(roadCount2 / (GRID_COLS * GRID_ROWS) * 100).toFixed(1)}%) | Sidewalks: ${sidewalkCount}`);
  console.log(`[City] Protocol buildings: ${protoCount} | Fillers: ${fillerCount} | Total: ${buildings.length}`);
  console.log(`[City] Tiers:`, tierCounts);
  console.log(`[City] Density: ${(buildings.length / (GRID_COLS * GRID_ROWS) * 100).toFixed(1)}%`);

  cityStats.totalBuildings = buildings.length;
  cityStats.totalProtocols = PROTOCOL_BUILDINGS.length;
  cityStats.neighborhoodStats = getNeighborhoodStats();

  // Seed initial pedestrians
  for (let i = 0; i < 80; i++) {
    updatePedestrians(100);
  }
}

// ---------------------------------------------------------------------------
// Process a new block
// ---------------------------------------------------------------------------
export function processBlock(blockData) {
  const { blockNumber, transactionCount, gasPrice } = blockData;

  // Decay all building activity
  decayAllActivity();

  // Update pedestrians, vehicles, and boats based on activity
  updatePedestrians(transactionCount);
  updateVehicles(transactionCount);
  updateBoats(transactionCount);

  // Update protocol building activity from TX counts
  if (blockData.protocolTxCounts) {
    for (const [protocol, count] of Object.entries(blockData.protocolTxCounts)) {
      const building = buildings.find(b => b.protocol === protocol);
      if (building && count > 0) {
        building.activity = Math.min(1, building.activity + count * 0.1);
        building.txCount += count;
      }
    }
  }

  // Update live TX volume for tier recalculation
  if (blockData.protocolTxCounts) {
    for (const [protocol, count] of Object.entries(blockData.protocolTxCounts)) {
      updateTxVolume(protocol, count);
    }
  }

  // Update city stats
  cityStats.totalTxCount += transactionCount;
  cityStats.population = cityStats.totalTxCount * 100;
  if (transactionCount > cityStats.richestBlockTxs) {
    cityStats.richestBlock = blockNumber;
    cityStats.richestBlockTxs = transactionCount;
  }

  // Boost activity on nearby filler buildings when protocol buildings are active
  for (const b of buildings) {
    if (b.protocol && b.activity > 0.3) {
      // Spread activity to adjacent filler buildings
      const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1]];
      for (const [dx, dy] of dirs) {
        const nx = b.gridX + dx;
        const ny = b.gridY + dy;
        if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS) {
          const neighbor = grid[ny * GRID_COLS + nx];
          if (neighbor && !neighbor.protocol) {
            neighbor.activity = Math.min(0.5, neighbor.activity + b.activity * 0.05);
          }
        }
      }
    }
  }

  return null; // No longer returns a building — city is static
}

// ---------------------------------------------------------------------------
// Pulse a protocol building
// ---------------------------------------------------------------------------
export function pulseProtocol(protocolName, intensity) {
  const building = buildings.find(b => b.protocol === protocolName);
  if (!building) return null;
  building.activity = Math.min(1, Math.max(0, intensity));
  return building;
}

// ---------------------------------------------------------------------------
// Damage a random non-permanent building
// ---------------------------------------------------------------------------
export function damageRandomBuilding() {
  // "Power outage" effect — dims lights in a section of the city
  const candidates = buildings.filter(b => !b.isDamaged && b.activity > 0);
  if (candidates.length === 0) return null;
  const target = candidates[Math.floor(Math.random() * candidates.length)];
  target.isDamaged = true;
  target.damageTime = Date.now();
  target.activity = 0; // Lights out
  // Also dim nearby buildings
  const dirs = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1]];
  for (const [dx, dy] of dirs) {
    const nx = target.gridX + dx;
    const ny = target.gridY + dy;
    if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS) {
      const neighbor = grid[ny * GRID_COLS + nx];
      if (neighbor) {
        neighbor.activity = Math.max(0, neighbor.activity * 0.3);
      }
    }
  }
  return target;
}

// ---------------------------------------------------------------------------
// Reset + init
// ---------------------------------------------------------------------------
export function reset() {
  grid = new Array(GRID_COLS * GRID_ROWS).fill(null);
  buildings = [];
  pedestrians = [];
  vehicles = [];
  boats = [];
  cityStats.totalBuildings = 0;
  cityStats.population = 0;
  cityStats.richestBlock = null;
  cityStats.richestBlockTxs = 0;
  cityStats.totalTxCount = 0;
  cityStats.totalProtocols = 0;
  cityStats.neighborhoodStats = {};
  initCity();
}

// Initialize on module load
reset();

// Additional named exports for tier system
export { recalculateTiers, calculateImportanceScore, assignTier };
