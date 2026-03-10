// CityEngine.js — Arbitrum Metropolis engine
// 115x86 grid, 15 neighborhoods, 150+ protocol buildings, pedestrian/vehicle systems

import { getPersonality, MOVEMENT } from './DistrictPersonality.js';
import { computeVehicleRoutes, getVehicleRoutes } from './VehicleRoutes.js';
import { computeShippingLanes, getShippingLanes, getDockZone } from './ShippingLanes.js';

// Grid dimensions — true spatial grid (115×86) where buildings occupy real cell footprints
export const GRID_COLS = 115;
export const GRID_ROWS = 86;

// Road hierarchy — SACRED, no buildings ever placed here
// Derived dynamically from neighborhood boundaries by computeRoads()
// Tier 1: Arterial avenues at district boundaries (major corridors)
export let ARTERIAL_ROWS = new Set();
export let ARTERIAL_COLS = new Set();

// Tier 2: Collector streets within districts (subdivide into blocks)
export let COLLECTOR_ROWS = new Set();
export let COLLECTOR_COLS = new Set();

// Combined road sets for collision/placement
export let ROAD_ROWS = new Set();
export let ROAD_COLS = new Set();

// Road cell queries — use cell types directly
export function isRoadCell(gx, gy) {
  const type = getCellType(gx, gy);
  return type === CELL.ROAD_LANE || type === CELL.ROAD_WALK || type === CELL.PLAZA;
}

export function isArterialCell(gx, gy) {
  // An arterial is a ROAD_LANE cell (center lane of 3-wide road)
  return getCellType(gx, gy) === CELL.ROAD_LANE;
}

export function isSidewalkCell(gx, gy) {
  return getCellType(gx, gy) === CELL.ROAD_WALK;
}

// Footprint clearance — checks if footprint cells are CELL.EMPTY
// Returns false if any cell in the footprint is not empty (occupied, road, water, etc.)
export function isFootprintClear(gx, gy, tier) {
  const fp = SIZE_TIERS[tier].footprint;
  const half = Math.floor(fp / 2);
  for (let dy = -half; dy < fp - half; dy++) {
    for (let dx = -half; dx < fp - half; dx++) {
      const type = getCellType(gx + dx, gy + dy);
      if (type !== CELL.EMPTY) return false;
    }
  }
  return true;
}

// Mark the centered footprint as occupied after placing a building
export function markFootprint(gx, gy, building, sizeTier) {
  const fp = SIZE_TIERS[sizeTier].footprint;
  const half = Math.floor(fp / 2);
  for (let dy = -half; dy < fp - half; dy++) {
    for (let dx = -half; dx < fp - half; dx++) {
      const fx = gx + dx, fy = gy + dy;
      if (fx >= 0 && fx < GRID_COLS && fy >= 0 && fy < GRID_ROWS) {
        setCellType(fx, fy, CELL.OCCUPIED);
        buildingGrid[fy * GRID_COLS + fx] = building;
      }
    }
  }
}

// Isometric tile dimensions (screen pixels) — smaller for true grid
export const TILE_W = 32;
export const TILE_H = 16;

// ── Cell Type System ──
// Each grid cell has a type that determines rendering and pathfinding
export const CELL = {
  EMPTY:       0,   // buildable land
  OCCUPIED:    1,   // building footprint
  ROAD_LANE:   2,   // vehicle driving surface
  ROAD_WALK:   3,   // pedestrian sidewalk
  PLAZA:       4,   // open intersection square
  WATER_DEEP:  5,   // deep ocean (boats only)
  WATER_MID:   6,   // mid-depth ocean
  WATER_SHLW:  7,   // shallow water near shore
  WATER_FOAM:  8,   // surf/whitecap at coastline
  COAST_DOCK:  9,   // pier/wharf (boat docking)
  COAST_SHORE: 10,  // beach/rocky shore transition
  ISLAND:      11,  // chain island landmass
};

// Cell type queries
export function isWaterCell(type) {
  return type >= CELL.WATER_DEEP && type <= CELL.WATER_FOAM;
}
export function isRoadCellType(type) {
  return type === CELL.ROAD_LANE || type === CELL.ROAD_WALK || type === CELL.PLAZA;
}
export function isLandCell(type) {
  return type === CELL.EMPTY || type === CELL.OCCUPIED;
}

// ── Zone Layout ──
// The city is an island in an ocean with water surrounding it
export const WATER_DEPTH = 8;         // cells of ocean on each side
export const COAST_DEPTH = 2;         // coastline transition cells
export const CITY_ORIGIN_X = WATER_DEPTH + COAST_DEPTH;  // 10
export const CITY_ORIGIN_Y = WATER_DEPTH + COAST_DEPTH;  // 10
export const CITY_COLS = GRID_COLS - 2 * (WATER_DEPTH + COAST_DEPTH);  // 95
export const CITY_ROWS = GRID_ROWS - 2 * (WATER_DEPTH + COAST_DEPTH);  // 66

// Helpers to convert city-local coords to grid coords
export function cityToGrid(cx, cy) {
  return { gx: cx + CITY_ORIGIN_X, gy: cy + CITY_ORIGIN_Y };
}
export function gridToCity(gx, gy) {
  return { cx: gx - CITY_ORIGIN_X, cy: gy - CITY_ORIGIN_Y };
}
export function isInCity(gx, gy) {
  return gx >= CITY_ORIGIN_X && gx < CITY_ORIGIN_X + CITY_COLS &&
         gy >= CITY_ORIGIN_Y && gy < CITY_ORIGIN_Y + CITY_ROWS;
}

// Chain island positions (4×4 cell blocks in ocean corners)
export const CHAIN_ISLANDS = [
  { chain: 'ETH',  color: [100, 120, 255], gx: GRID_COLS - 6,  gy: 2,             label: 'Ethereum' },
  { chain: 'BASE', color: [0, 82, 255],    gx: 2,              gy: 2,             label: 'Base' },
  { chain: 'OP',   color: [255, 4, 32],    gx: GRID_COLS - 6,  gy: GRID_ROWS - 6, label: 'Optimism' },
  { chain: 'POLY', color: [130, 71, 229],  gx: 2,              gy: GRID_ROWS - 6, label: 'Polygon' },
];

// Building visual heights for procedural fallback
export const BUILDING_HEIGHTS = {
  residential: 48,
  commercial: 72,
  office: 110,
  skyscraper: 160,
  landmark: 200,
};

// ── Metropolis Size Tiers ──
// Footprint IS the scale. No spriteScale needed — sprites sized by footprint.
// footprint = N×N cells the building occupies. Sprite fits exactly within.
export const SIZE_TIERS = {
  tiny:       { footprint: 1 },   // 1×1 cell  = 32×16 iso px (fillers only)
  small:      { footprint: 2 },   // 2×2 cells = 64×32 iso px
  medium:     { footprint: 3 },   // 3×3 cells = 96×48 iso px
  large:      { footprint: 4 },   // 4×4 cells = 128×64 iso px
  skyscraper: { footprint: 6 },   // 6×6 cells = 192×96 iso px
  mega:       { footprint: 8 },   // 8×8 cells = 256×128 iso px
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
// Dynamic neighborhood bounds computation
// Sizes neighborhoods proportionally to protocol footprint area * densityMultiplier
// ---------------------------------------------------------------------------

// Map PROTOCOL_BUILDINGS sector values to neighborhood ids
// PROTOCOL_BUILDINGS already use lowercase ids ('defi', 'lending', 'infra', 'perps', etc.)
// but handle any capitalized forms from NEIGHBORHOODS.sector just in case
const _sectorToId = {
  'defi': 'defi', 'DeFi': 'defi',
  'lending': 'lending', 'Lending': 'lending',
  'derivatives': 'derivatives', 'Derivatives': 'derivatives',
  'options': 'options', 'Options': 'options',
  'yield': 'yield', 'Yield': 'yield',
  'bridge': 'bridge', 'Bridge': 'bridge',
  'gaming': 'gaming', 'Gaming': 'gaming',
  'infra': 'infra', 'infrastructure': 'infra', 'Infrastructure': 'infra',
  'rwa': 'rwa', 'RWA': 'rwa',
  'governance': 'governance', 'Governance': 'governance',
  'staking': 'staking', 'Staking': 'staking',
  'aggregator': 'aggregator', 'Aggregator': 'aggregator',
  'social': 'social', 'Social': 'social',
  'ai': 'ai', 'AI': 'ai',
  'perps': 'perps', 'perpetuals': 'perps', 'Perpetuals': 'perps',
};

// ---------------------------------------------------------------------------
// Neighborhoods — fifteen districts that partition the city island (95×66)
// Bounds are in absolute grid coordinates (include CITY_ORIGIN offset)
// City area: (10,10) to (104,75)
// ---------------------------------------------------------------------------
export const NEIGHBORHOODS = [
  // Row 0: financial core (y: 10-22)
  { id: 'defi',        name: 'DeFi District',        sector: 'DeFi',          bounds: { x1: 10,  y1: 10, x2: 33,  y2: 22  }, color: '#12AAFF', densityMultiplier: 3 },
  { id: 'lending',     name: 'Lending Quarter',       sector: 'Lending',       bounds: { x1: 34,  y1: 10, x2: 57,  y2: 22  }, color: '#9B59B6', densityMultiplier: 3 },
  { id: 'derivatives', name: 'Derivatives Row',       sector: 'Derivatives',   bounds: { x1: 58,  y1: 10, x2: 80,  y2: 22  }, color: '#FFCF46', densityMultiplier: 3 },
  { id: 'options',     name: 'Options Alley',         sector: 'Options',       bounds: { x1: 81,  y1: 10, x2: 104, y2: 22  }, color: '#E74C3C', densityMultiplier: 5 },
  // Row 1: mixed use (y: 23-35)
  { id: 'yield',       name: 'Yield Gardens',         sector: 'Yield',         bounds: { x1: 10,  y1: 23, x2: 33,  y2: 35  }, color: '#2BC672', densityMultiplier: 4 },
  { id: 'bridge',      name: 'Bridge District',       sector: 'Bridge',        bounds: { x1: 34,  y1: 23, x2: 57,  y2: 35  }, color: '#00D4FF', densityMultiplier: 4 },
  { id: 'gaming',      name: 'NFT & Gaming Zone',     sector: 'Gaming',        bounds: { x1: 58,  y1: 23, x2: 80,  y2: 35  }, color: '#FF007A', densityMultiplier: 4 },
  { id: 'infra',       name: 'Infrastructure Hub',    sector: 'Infrastructure', bounds: { x1: 81,  y1: 23, x2: 104, y2: 35  }, color: '#9DCCED', densityMultiplier: 4 },
  // Row 2: institutional (y: 36-48)
  { id: 'rwa',         name: 'RWA Boulevard',         sector: 'RWA',           bounds: { x1: 10,  y1: 36, x2: 57,  y2: 48  }, color: '#DAA520', densityMultiplier: 4 },
  { id: 'governance',  name: 'Governance Plaza',      sector: 'Governance',    bounds: { x1: 58,  y1: 36, x2: 104, y2: 48  }, color: '#213147', densityMultiplier: 5 },
  // Row 3: staking + exchange (y: 49-59)
  { id: 'staking',     name: 'Staking Heights',       sector: 'Staking',       bounds: { x1: 10,  y1: 49, x2: 57,  y2: 59  }, color: '#4DA6FF', densityMultiplier: 4 },
  { id: 'aggregator',  name: 'Aggregator Strip',      sector: 'Aggregator',    bounds: { x1: 58,  y1: 49, x2: 104, y2: 59  }, color: '#FF9966', densityMultiplier: 4 },
  // Row 4: southern expansion (y: 60-75)
  { id: 'social',      name: 'Social Hub',            sector: 'Social',        bounds: { x1: 10,  y1: 60, x2: 41,  y2: 75  }, color: '#FF69B4', densityMultiplier: 5 },
  { id: 'ai',          name: 'AI & Analytics',        sector: 'AI',            bounds: { x1: 42,  y1: 60, x2: 72,  y2: 75  }, color: '#00E5CC', densityMultiplier: 5 },
  { id: 'perps',       name: 'Perpetuals Row',        sector: 'Perpetuals',    bounds: { x1: 73,  y1: 60, x2: 104, y2: 75  }, color: '#C490FF', densityMultiplier: 5 },
];

// Pre-computed neighborhood lookup grid (avoids linear scan per tile)
const _neighborhoodGrid = new Array(GRID_COLS * GRID_ROWS);
function _rebuildNeighborhoodGrid() {
  _neighborhoodGrid.fill(null);
  for (const n of NEIGHBORHOODS) {
    const { x1, y1, x2, y2 } = n.bounds;
    for (let gy = y1; gy <= y2; gy++) {
      for (let gx = x1; gx <= x2; gx++) {
        _neighborhoodGrid[gy * GRID_COLS + gx] = n;
      }
    }
  }
}
_rebuildNeighborhoodGrid();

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
  { protocol: 'GMX',         type: 'landmark',   gridX: 69, gridY: 13, tint: [46, 66, 248],    sector: 'derivatives', sprite: 'gmx', isSponsor: true },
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
  { protocol: 'LayerZero',   type: 'landmark',   gridX: 45, gridY: 27, tint: [255, 255, 255],  sector: 'bridge', sprite: 'layerzero', isSponsor: true },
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

  // === SPONSOR LANDMARKS — Premium positions (scaled to 115×86 grid) ===
  { protocol: 'Alchemy',         type: 'landmark', gridX: 93,  gridY: 27, tint: [18, 170, 255],    sector: 'infra',      sprite: 'alchemy',      isSponsor: true },
  { protocol: 'Dune',            type: 'landmark', gridX: 85,  gridY: 25, tint: [255, 140, 50],    sector: 'infra',      sprite: 'dune',         isSponsor: true },
  { protocol: 'Robinhood Chain', type: 'landmark', gridX: 28,  gridY: 40, tint: [0, 200, 80],      sector: 'rwa',        sprite: 'robinhood',    isSponsor: true },
  { protocol: 'Fhenix',          type: 'landmark', gridX: 93,  gridY: 14, tint: [148, 0, 211],     sector: 'options',    sprite: 'fhenix',       isSponsor: true },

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

// ---------------------------------------------------------------------------
// Neighborhood-themed filler buildings — city planner mindset
// Each neighborhood gets thematic building names that match its district identity.
// Fillers use procedural rendering with neighborhood tint, so these names drive
// the tooltip/label and the buildingStyle variant for visual variety.
// ---------------------------------------------------------------------------
const NEIGHBORHOOD_FILLERS = {
  defi: [
    'Small Trading Desk', 'Swap Kiosk', 'Liquidity Booth', 'Token Exchange',
    'DEX Terminal', 'Price Feed Office', 'AMM Station', 'Order Book Annex',
  ],
  lending: [
    'Credit Union', 'Loan Office', 'Collateral Vault', 'Interest Rate Bureau',
    'Deposit Counter', 'Lending Booth', 'Flash Loan Kiosk', 'Borrow Desk',
  ],
  derivatives: [
    'Futures Kiosk', 'Options Desk', 'Margin Office', 'Hedge Fund Annex',
    'Leverage Booth', 'Contract Terminal', 'Risk Assessment Office', 'Swap Desk',
  ],
  options: [
    'Call/Put Booth', 'Strike Price Kiosk', 'Expiry Desk', 'Premium Office',
    'Volatility Station', 'Greeks Calculator', 'Covered Call Shop', 'Options Clerk',
  ],
  yield: [
    'Greenhouse', 'Growth Lab', 'Compost Station', 'Harvest Shed',
    'Yield Nursery', 'Farm Stand', 'Seed Vault', 'Irrigation Office',
  ],
  bridge: [
    'Customs House', 'Small Dock', 'Cargo Shed', 'Transit Booth',
    'Ferry Terminal', 'Port Office', 'Relay Station', 'Cross-Chain Kiosk',
  ],
  gaming: [
    'Arcade Cabinet', 'Game Studio', 'NFT Gallery', 'Pixel Art Shop',
    'Loot Box Vendor', 'Quest Board', 'Item Forge', 'Achievement Hall',
  ],
  infra: [
    'Server Rack', 'Antenna Tower', 'Node Station', 'API Gateway',
    'Cache Server', 'Load Balancer', 'Monitoring Post', 'RPC Relay',
  ],
  rwa: [
    'Insurance Office', 'Real Estate Desk', 'Title Registry', 'Escrow Booth',
    'Appraisal Office', 'Asset Clerk', 'Compliance Desk', 'Deed Office',
  ],
  governance: [
    'Town Hall Annex', 'Voting Booth', 'Proposal Desk', 'Council Chamber',
    'Delegate Office', 'Quorum Room', 'DAO Registry', 'Governance Kiosk',
  ],
  staking: [
    'Security Booth', 'Lock House', 'Validator Station', 'Stake Desk',
    'Reward Office', 'Delegation Kiosk', 'Slashing Monitor', 'Epoch Counter',
  ],
  aggregator: [
    'Routing Station', 'Price Router', 'Multi-DEX Terminal', 'Path Optimizer',
    'Fee Comparator', 'Aggregation Kiosk', 'Split Order Desk', 'Best Rate Booth',
  ],
  social: [
    'Community Center', 'Chat Lounge', 'Forum Hall', 'Social Club',
    'Member Lounge', 'Event Space', 'Meetup Room', 'Profile Registry',
  ],
  ai: [
    'Data Center', 'ML Lab', 'Neural Hub', 'Inference Server',
    'Training Pod', 'Analytics Desk', 'Prediction Booth', 'Model Registry',
  ],
  perps: [
    'Futures Office', 'Perpetual Desk', 'Funding Rate Kiosk', 'Liquidation Monitor',
    'Open Interest Booth', 'Mark Price Terminal', 'Leverage Clerk', 'PnL Office',
  ],
};

// Filler building types per sector — determines building height class for procedural rendering
// Each sector gets a type that matches its character (office = taller, commercial = mid, residential = low)
const FILLER_BUILDING_TYPES = {
  defi: 'commercial', lending: 'office', derivatives: 'commercial',
  options: 'commercial', yield: 'residential', bridge: 'commercial',
  gaming: 'commercial', infra: 'office', rwa: 'office',
  governance: 'office', staking: 'office', aggregator: 'commercial',
  social: 'residential', ai: 'office', perps: 'commercial',
};

// Park / plaza / fountain sprites for open spaces between buildings
const OPEN_SPACE_SPRITES = ['park_0', 'park_1', 'park_2', 'park_3'];

// ── Neighborhood-specific attractions (landmarks, props, themed trees) ──
export const NEIGHBORHOOD_ATTRACTIONS = {
  defi: {
    landmark: { sprite: 'defi_landmark_fountain', name: 'Trading Floor Fountain' },
    props: [
      { sprite: 'defi_prop_terminal', name: 'Swap Terminal' },
      { sprite: 'defi_prop_sculpture', name: 'Liquidity Pool Sculpture' },
    ],
    tree: 'defi_tree_holographic',
  },
  lending: {
    landmark: { sprite: 'lending_landmark_bank', name: 'Grand Bank' },
    props: [
      { sprite: 'lending_prop_atm', name: 'ATM Booth' },
      { sprite: 'lending_prop_vault', name: 'Safety Deposit Monument' },
    ],
    tree: 'lending_tree_hedge',
  },
  derivatives: {
    landmark: { sprite: 'derivatives_landmark_pit', name: 'Futures Pit' },
    props: [
      { sprite: 'derivatives_prop_meter', name: 'Risk Meter' },
      { sprite: 'derivatives_prop_alarm', name: 'Margin Call Alarm' },
    ],
    tree: 'derivatives_tree_candle',
  },
  options: {
    landmark: { sprite: 'options_landmark_pavilion', name: 'Options Garden Pavilion' },
    props: [
      { sprite: 'options_prop_vane', name: 'Volatility Wind Vane' },
      { sprite: 'options_prop_board', name: 'Premium Pricing Board' },
    ],
    tree: 'options_tree_bonsai',
  },
  yield: {
    landmark: { sprite: 'yield_landmark_greenhouse', name: 'Botanical Greenhouse' },
    props: [
      { sprite: 'yield_prop_basket', name: 'Harvest Basket Stand' },
      { sprite: 'yield_prop_compost', name: 'Compost Bin' },
      { sprite: 'yield_prop_watering', name: 'Watering Can Station' },
    ],
    tree: 'yield_tree_fruit',
  },
  bridge: {
    landmark: { sprite: 'bridge_landmark_lighthouse', name: 'Harbor Lighthouse' },
    props: [
      { sprite: 'bridge_prop_anchor', name: 'Anchor Monument' },
      { sprite: 'bridge_prop_crates', name: 'Cargo Crate Stack' },
      { sprite: 'bridge_prop_buoy', name: 'Navigation Buoy' },
    ],
    tree: 'bridge_tree_driftwood',
  },
  gaming: {
    landmark: { sprite: 'gaming_landmark_arcade', name: 'Pixel Arcade' },
    props: [
      { sprite: 'gaming_prop_cabinet', name: 'Arcade Cabinet' },
      { sprite: 'gaming_prop_joystick', name: 'Joystick Sculpture' },
      { sprite: 'gaming_prop_easel', name: 'Pixel Art Easel' },
    ],
    tree: 'gaming_tree_neon_palm',
  },
  infra: {
    landmark: { sprite: 'infra_landmark_server', name: 'Server Tower' },
    props: [
      { sprite: 'infra_prop_dish', name: 'Satellite Dish' },
      { sprite: 'infra_prop_junction', name: 'Cable Junction Box' },
      { sprite: 'infra_prop_cooling', name: 'Cooling Unit' },
    ],
    tree: 'infra_tree_circuit',
  },
  rwa: {
    landmark: { sprite: 'rwa_landmark_courthouse', name: 'Courthouse' },
    props: [
      { sprite: 'rwa_prop_deed', name: 'Property Deed Monument' },
      { sprite: 'rwa_prop_gold', name: 'Gold Bar Stack' },
    ],
    tree: 'rwa_tree_oak',
  },
  governance: {
    landmark: { sprite: 'governance_landmark_hall', name: 'Town Hall' },
    props: [
      { sprite: 'governance_prop_ballot', name: 'Ballot Box' },
      { sprite: 'governance_prop_podium', name: 'Podium Stand' },
      { sprite: 'governance_prop_flag', name: 'Flag Pole' },
    ],
    tree: 'governance_tree_olive',
  },
  staking: {
    landmark: { sprite: 'staking_landmark_vault', name: 'Validator Vault' },
    props: [
      { sprite: 'staking_prop_chest', name: 'Reward Chest' },
      { sprite: 'staking_prop_epoch', name: 'Epoch Countdown' },
    ],
    tree: 'staking_tree_crystal',
  },
  aggregator: {
    landmark: { sprite: 'aggregator_landmark_bazaar', name: 'Market Bazaar' },
    props: [
      { sprite: 'aggregator_prop_comparison', name: 'Price Comparison Board' },
      { sprite: 'aggregator_prop_signpost', name: 'Routing Signpost' },
    ],
    tree: 'aggregator_tree_lantern',
  },
  social: {
    landmark: { sprite: 'social_landmark_amphitheater', name: 'Community Amphitheater' },
    props: [
      { sprite: 'social_prop_bubble', name: 'Chat Bubble Sculpture' },
      { sprite: 'social_prop_board', name: 'Event Board' },
      { sprite: 'social_prop_selfie', name: 'Selfie Spot Frame' },
    ],
    tree: 'social_tree_cherry',
  },
  ai: {
    landmark: { sprite: 'ai_landmark_lab', name: 'Neural Lab' },
    props: [
      { sprite: 'ai_prop_robot', name: 'Robot Planter' },
      { sprite: 'ai_prop_hologram', name: 'Hologram Projector' },
      { sprite: 'ai_prop_crystal', name: 'Data Crystal' },
    ],
    tree: 'ai_tree_binary',
  },
  perps: {
    landmark: { sprite: 'perps_landmark_colosseum', name: 'Trading Colosseum' },
    props: [
      { sprite: 'perps_prop_bell', name: 'Liquidation Bell' },
      { sprite: 'perps_prop_gauge', name: 'Leverage Gauge' },
      { sprite: 'perps_prop_ticker', name: 'Funding Rate Ticker' },
    ],
    tree: 'perps_tree_flame',
  },
};

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
// Grid is a typed Uint8Array of cell types (all start as CELL.EMPTY = 0)
let grid = new Uint8Array(GRID_COLS * GRID_ROWS);

// Cell access functions
export function getCellType(gx, gy) {
  if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return CELL.WATER_DEEP;
  return grid[gy * GRID_COLS + gx];
}

export function setCellType(gx, gy, type) {
  if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return;
  grid[gy * GRID_COLS + gx] = type;
}

export function setCellBlock(x1, y1, x2, y2, type) {
  for (let gy = y1; gy <= y2; gy++) {
    for (let gx = x1; gx <= x2; gx++) {
      setCellType(gx, gy, type);
    }
  }
}

// Building reference grid (separate from cell types — stores building objects)
let buildingGrid = new Array(GRID_COLS * GRID_ROWS).fill(null);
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
  return Math.min(250, 100 + _lastTxCount * 0.3);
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

// Vehicle system — cars moving on roads
let vehicles = [];
const MAX_VEHICLES = 80;

// ---------------------------------------------------------------------------
// Boat system — ferry boats on the water representing bridge traffic
// ---------------------------------------------------------------------------
let boats = [];
const MAX_BOATS = 20;

// ---------------------------------------------------------------------------
// Building activity tracking — rolling 3-block window per protocol
// ---------------------------------------------------------------------------
const ACTIVITY_WINDOW = 3; // blocks
const protocolActivityHistory = {}; // { protocolName: [count, count, count] }
const buildingActivityState = {};   // { protocolName: 'dormant' | 'active' | 'hot' }

/** Update protocol activity from a new block's tx counts */
function updateProtocolActivity(protocolTxCounts) {
  // Push new counts, trim to window size
  for (const pb of PROTOCOL_BUILDINGS) {
    const name = pb.protocol;
    if (!protocolActivityHistory[name]) {
      protocolActivityHistory[name] = [];
    }
    const count = (protocolTxCounts && protocolTxCounts[name]) || 0;
    protocolActivityHistory[name].push(count);
    if (protocolActivityHistory[name].length > ACTIVITY_WINDOW) {
      protocolActivityHistory[name].shift();
    }

    // Compute total activity over window
    const totalActivity = protocolActivityHistory[name].reduce((sum, c) => sum + c, 0);

    // Determine state
    if (totalActivity === 0) {
      buildingActivityState[name] = 'dormant';
    } else if (totalActivity >= 10) {
      buildingActivityState[name] = 'hot';
    } else {
      buildingActivityState[name] = 'active';
    }
  }
}

/** Get activity state for a protocol */
function getBuildingActivity(protocolName) {
  return buildingActivityState[protocolName] || 'dormant';
}

/** Get all building activity states (for rendering) */
function getAllBuildingActivity() {
  return buildingActivityState;
}

const BOAT_TYPES = [
  { id: 'layerzero', color: [75, 0, 130],   glowColor: [140, 100, 255], size: 10, speed: 0.6, label: 'LZ' },
  { id: 'stargate',  color: [255, 200, 0],  glowColor: [255, 230, 100], size: 14, speed: 0.4, label: 'STG' },
  { id: 'generic',   color: [150, 150, 160], glowColor: [200, 200, 180], size: 8,  speed: 0.5, label: '' },
];

// Destination "islands" at different angles around the city perimeter
const DESTINATIONS = [
  { chain: 'ETH',  angle: Math.PI * 0.25,  color: [100, 120, 255], label: 'Ethereum',
    islandGx: GRID_COLS + 25, islandGy: -20 },  // northeast
  { chain: 'BASE', angle: Math.PI * 0.75,  color: [0, 82, 255],   label: 'Base',
    islandGx: -25, islandGy: -20 },              // northwest
  { chain: 'POLY', angle: Math.PI * 1.25,  color: [130, 71, 229],  label: 'Polygon',
    islandGx: -25, islandGy: GRID_ROWS + 20 },   // southwest
  { chain: 'OP',   angle: Math.PI * 1.75,  color: [255, 4, 32],    label: 'Optimism',
    islandGx: GRID_COLS + 25, islandGy: GRID_ROWS + 20 }, // southeast
];

const VEHICLE_TYPES = [
  { id: 'sedan',  bodyColor: '#44AAFF', size: 12, speed: [0.8, 1.2] },
  { id: 'taxi',   bodyColor: '#FFCC00', size: 12, speed: [0.6, 0.9] },
  { id: 'van',    bodyColor: '#888888', size: 14, speed: [0.5, 0.8] },
  { id: 'sports', bodyColor: '#FF4444', size: 10, speed: [1.2, 1.8] },
  { id: 'bus',    bodyColor: '#33AA55', size: 16, speed: [0.4, 0.6] },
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
    activeBoats: boats.length,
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
        if (grid[gy * GRID_COLS + gx] === CELL.OCCUPIED) occupied++;
      }
    }
    stats[n.id] = { total, occupied, empty: total - occupied };
  }
  return stats;
}

// ---------------------------------------------------------------------------
// Building type selection
// ---------------------------------------------------------------------------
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

/** Find the nearest sidewalk (ROAD_WALK) cell to a given grid position.
 *  Pedestrians should only walk on sidewalks, not in traffic lanes.
 */
function findNearestRoadCell(gx, gy) {
  // Search in expanding rings for a ROAD_WALK or PLAZA cell
  for (let r = 0; r <= 20; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = gx + dx, ny = gy + dy;
        if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS) continue;
        const cellType = getCellType(nx, ny);
        // Pedestrians can walk on sidewalks and plazas
        if (cellType === CELL.ROAD_WALK || cellType === CELL.PLAZA) {
          return { gx: nx, gy: ny };
        }
      }
    }
  }
  // Fallback: use old behavior if no sidewalk found
  let bestDist = Infinity;
  let bestGx = gx;
  let bestGy = gy;
  for (const ry of ROAD_ROW_ARR) {
    const d = Math.abs(gy - ry);
    if (d < bestDist) { bestDist = d; bestGx = gx; bestGy = ry; }
  }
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
    // (Buildings are already on OCCUPIED cells, never on roads — no road filter needed)
    const weightedBuildings = buildings.filter(b => b !== from);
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

  // Movement is handled by tickPedestrians() called every frame from the draw loop.
  // This function only spawns; per-frame tick handles position updates.
}

// ---------------------------------------------------------------------------
// Vehicle system
// ---------------------------------------------------------------------------

// Road arrays for indexed access — recomputed after computeRoads()
let ROAD_ROW_ARR = [];
let ROAD_COL_ARR = [];

/** Build a waypoint path for a vehicle along road corridors */
function buildVehicleWaypoints(startGx, startGy, isHorizontal) {
  const waypoints = [];
  const startPos = worldToScreen(startGx, startGy);
  waypoints.push({ x: startPos.x, y: startPos.y });

  let currentGx = startGx;
  let currentGy = startGy;
  let horizontal = isHorizontal;
  const direction = Math.random() > 0.5 ? 1 : -1;
  let dirX = horizontal ? direction : 0;
  let dirY = horizontal ? 0 : direction;

  for (let step = 0; step < 8; step++) {
    let nextGx = currentGx;
    let nextGy = currentGy;
    let foundIntersection = false;

    if (horizontal) {
      const sortedCols = dirX > 0
        ? ROAD_COL_ARR.filter(c => c > currentGx)
        : ROAD_COL_ARR.filter(c => c < currentGx).reverse();
      if (sortedCols.length > 0) {
        nextGx = sortedCols[0];
        nextGy = currentGy;
        foundIntersection = true;
      }
    } else {
      const sortedRows = dirY > 0
        ? ROAD_ROW_ARR.filter(r => r > currentGy)
        : ROAD_ROW_ARR.filter(r => r < currentGy).reverse();
      if (sortedRows.length > 0) {
        nextGx = currentGx;
        nextGy = sortedRows[0];
        foundIntersection = true;
      }
    }

    if (!foundIntersection) break;

    const pos = worldToScreen(nextGx, nextGy);
    waypoints.push({ x: pos.x, y: pos.y });
    currentGx = nextGx;
    currentGy = nextGy;

    // At intersection, 40% chance to turn
    if (Math.random() < 0.4) {
      horizontal = !horizontal;
      dirX = horizontal ? (Math.random() > 0.5 ? 1 : -1) : 0;
      dirY = horizontal ? 0 : (Math.random() > 0.5 ? 1 : -1);
    }
  }

  // Exit at grid edge
  const exitGx = horizontal ? (dirX > 0 ? GRID_COLS + 2 : -2) : currentGx;
  const exitGy = horizontal ? currentGy : (dirY > 0 ? GRID_ROWS + 2 : -2);
  const exitPos = worldToScreen(exitGx, exitGy);
  waypoints.push({ x: exitPos.x, y: exitPos.y });

  return waypoints;
}

// Map VEHICLE_TYPES by id for personality-based lookup
const _vehTypeById = {};
for (const vt of VEHICLE_TYPES) _vehTypeById[vt.id] = vt;

/** Convert [r,g,b] array to hex color string */
function rgbToHex(rgb) {
  return '#' + rgb.map(c => Math.max(0, Math.min(255, c)).toString(16).padStart(2, '0')).join('');
}

/** Spawn vehicles ONLY on road corridors (ROAD_ROWS / ROAD_COLS). */
function updateVehicles(tps) {
  // Route-based vehicle spawning
  const routes = getVehicleRoutes();
  if (!routes || routes.length === 0) return;

  // Guarantee minimum vehicle presence for visual interest
  const MIN_VEHICLES = 25;
  const baseSpawn = vehicles.length < MIN_VEHICLES ? 6 : 2;
  const spawnCount = Math.min(Math.floor(tps / 3) + baseSpawn, 15);

  for (let i = 0; i < spawnCount && vehicles.length < MAX_VEHICLES; i++) {
    // Pick a random route
    const route = routes[Math.floor(Math.random() * routes.length)];
    if (!route.cells || route.cells.length < 2) continue;

    // Pick a random start position on the route
    const startIdx = Math.floor(Math.random() * route.cells.length);
    const cell = route.cells[startIdx];

    // Determine which neighborhood this cell is in
    const spawnNeighborhood = getNeighborhoodForCell(cell.gx, cell.gy);
    const personality = spawnNeighborhood ? getPersonality(spawnNeighborhood.id) : null;

    // Skip no-vehicle districts (Yield, Staking)
    if (personality && personality.hasVehicles === false) continue;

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
      x: cell.x,
      y: cell.y,
      routeName: route.name,
      routeIdx: startIdx,
      speed: baseSpeed * speedMul,
      color: vehicleColor,
      size: vehType.size,
      spawnTime: Date.now(),
      vehType,
      districtId: spawnNeighborhood ? spawnNeighborhood.id : null,
      heading: cell.dir * (Math.PI / 4), // DIR enum to radians
      laps: 0, // Track completed laps for cleanup
    });
  }

  // Movement is handled by tickVehicles() called every frame from the draw loop.
}

// ---------------------------------------------------------------------------
// Boat system — ferry boats sailing on water around city edges
// ---------------------------------------------------------------------------

// Spawn boat using shipping lanes from dock zone to chain islands
function spawnBoat(isIdle) {
  const lanes = getShippingLanes();
  const dock = getDockZone();

  if (!lanes || lanes.length === 0) return null;

  const boatType = BOAT_TYPES[Math.floor(Math.random() * BOAT_TYPES.length)];
  const lane = lanes[Math.floor(Math.random() * lanes.length)];
  const dockPos = worldToScreen(dock.gx, dock.gy);

  // Slight random offset at dock for visual variety
  const startX = dockPos.x + (Math.random() - 0.5) * 30;
  const startY = dockPos.y + (Math.random() - 0.5) * 20;

  if (isIdle) {
    return {
      x: startX, y: startY,
      speed: 0,
      boatType,
      chain: lane.chain,
      idle: true,
      spawnTime: Date.now(),
      bobPhase: Math.random() * Math.PI * 2,
      heading: Math.PI * 0.25, // Default heading
      returning: false,
      destColor: lane.color,
      lane: lane,
      waypointIdx: 0,
    };
  }

  // Compute initial heading toward first waypoint
  const firstWp = lane.waypoints[1] || lane.waypoints[0];
  const heading = Math.atan2(firstWp.y - startY, firstWp.x - startX);

  return {
    x: startX, y: startY,
    speed: boatType.speed * (0.8 + Math.random() * 0.4),
    boatType,
    chain: lane.chain,
    idle: false,
    spawnTime: Date.now(),
    bobPhase: Math.random() * Math.PI * 2,
    heading,
    returning: false,
    dockTimer: 0,
    destColor: lane.color,
    lane: lane,
    waypointIdx: 0,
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
  let idleCount = 0;
  for (const b of boats) if (b.idle) idleCount++;
  if (idleCount < 4 && boats.length < MAX_BOATS) {
    boats.push(spawnBoat(true));
  }

  // Movement is handled by tickBoats() called every frame from the draw loop.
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
// Deferred neighborhood bounds computation
// Now that PROTOCOL_BUILDINGS, CAMPUS_BUILDINGS, and PROTOCOL_TIER_MAP are all defined,
// compute the dynamic bounds and patch NEIGHBORHOODS in place.
// ---------------------------------------------------------------------------

/**
 * Compute neighborhood bounds dynamically based on protocol footprint areas.
 *
 * 1. Groups protocols by sector -> neighborhood id
 * 2. Sums footprint areas (from SIZE_TIERS via PROTOCOL_TIER_MAP) per neighborhood
 * 3. Multiplies by densityMultiplier to get targetArea
 * 4. Arranges neighborhoods in a 5-row geographic layout
 * 5. Allocates column widths proportionally (min 8 cols each)
 * 6. Allocates row heights proportionally (min 8 rows each)
 * 7. Normalizes to fill exactly GRID_COLS x GRID_ROWS
 *
 * @returns {Object} Map of neighborhood id -> {x1, y1, x2, y2}
 */
function computeNeighborhoodBounds() {
  // Step 1: Sum footprint areas per neighborhood id
  const allIds = NEIGHBORHOODS.map(n => n.id);
  const footprintAreas = {};
  for (const id of allIds) {
    footprintAreas[id] = 0;
  }

  // Count PROTOCOL_BUILDINGS footprints
  for (const pb of PROTOCOL_BUILDINGS) {
    const nhId = _sectorToId[pb.sector] || pb.sector;
    if (!(nhId in footprintAreas)) continue;
    // Look up size tier from PROTOCOL_TIER_MAP, else default to 'medium'
    const tier = PROTOCOL_TIER_MAP[pb.protocol] || 'medium';
    const tierData = SIZE_TIERS[tier] || SIZE_TIERS.medium;
    const fp = tierData.footprint;
    footprintAreas[nhId] += fp * fp;
  }

  // Also count CAMPUS_BUILDINGS footprints
  for (const cb of CAMPUS_BUILDINGS) {
    const nhId = _sectorToId[cb.sector] || cb.sector;
    if (!(nhId in footprintAreas)) continue;
    const tierData = SIZE_TIERS[cb.sizeTier] || SIZE_TIERS.medium;
    const fp = tierData.footprint;
    footprintAreas[nhId] += fp * fp;
  }

  // Step 2: Compute target areas (footprint * densityMultiplier)
  // Ensure minimum base area so empty neighborhoods still get space
  const densityByNhId = {};
  for (const n of NEIGHBORHOODS) {
    densityByNhId[n.id] = n.densityMultiplier || 1;
  }
  const targetAreas = {};
  for (const id of allIds) {
    const rawArea = footprintAreas[id] || 1;
    targetAreas[id] = rawArea * (densityByNhId[id] || 1);
  }

  // Step 3: Geographic layout -- 5 rows preserving city planner logic
  const rowLayout = [
    ['defi', 'lending', 'derivatives', 'options'],        // Row 0: financial core
    ['yield', 'bridge', 'gaming', 'infra'],                // Row 1: mixed use
    ['rwa', 'governance'],                                  // Row 2: institutional
    ['staking', 'aggregator'],                              // Row 3: staking + exchange
    ['social', 'ai', 'perps'],                              // Row 4: southern expansion
  ];

  // Step 4: Compute proportional row heights
  const rowTotalAreas = rowLayout.map(row =>
    row.reduce((sum, id) => sum + targetAreas[id], 0)
  );
  const grandTotalArea = rowTotalAreas.reduce((a, b) => a + b, 0);

  // Allocate row heights proportionally, with minimum 8
  const MIN_DIM = 8;
  const rawRowHeights = rowTotalAreas.map(area =>
    Math.max(MIN_DIM, Math.round((area / grandTotalArea) * GRID_ROWS))
  );

  // Normalize row heights to sum to exactly GRID_ROWS
  let heightSum = rawRowHeights.reduce((a, b) => a + b, 0);
  let diff = GRID_ROWS - heightSum;
  while (diff !== 0) {
    let bestIdx = 0;
    let bestScore = -Infinity;
    for (let i = 0; i < rawRowHeights.length; i++) {
      const ideal = (rowTotalAreas[i] / grandTotalArea) * GRID_ROWS;
      const score = diff > 0
        ? (ideal - rawRowHeights[i])
        : (rawRowHeights[i] - ideal);
      if (score > bestScore && (diff > 0 || rawRowHeights[i] > MIN_DIM)) {
        bestScore = score;
        bestIdx = i;
      }
    }
    rawRowHeights[bestIdx] += diff > 0 ? 1 : -1;
    diff += diff > 0 ? -1 : 1;
  }

  // Step 5: For each row, allocate column widths proportionally
  const boundsMap = {};
  let currentY = 0;

  for (let ri = 0; ri < rowLayout.length; ri++) {
    const row = rowLayout[ri];
    const rowHeight = rawRowHeights[ri];
    const rowArea = rowTotalAreas[ri];

    const rawColWidths = row.map(id =>
      Math.max(MIN_DIM, Math.round((targetAreas[id] / rowArea) * GRID_COLS))
    );

    // Normalize column widths to sum to exactly GRID_COLS
    let colSum = rawColWidths.reduce((a, b) => a + b, 0);
    let colDiff = GRID_COLS - colSum;
    while (colDiff !== 0) {
      let bestIdx = 0;
      let bestScore = -Infinity;
      for (let ci = 0; ci < rawColWidths.length; ci++) {
        const ideal = (targetAreas[row[ci]] / rowArea) * GRID_COLS;
        const score = colDiff > 0
          ? (ideal - rawColWidths[ci])
          : (rawColWidths[ci] - ideal);
        if (score > bestScore && (colDiff > 0 || rawColWidths[ci] > MIN_DIM)) {
          bestScore = score;
          bestIdx = ci;
        }
      }
      rawColWidths[bestIdx] += colDiff > 0 ? 1 : -1;
      colDiff += colDiff > 0 ? -1 : 1;
    }

    // Assign bounds
    let currentX = 0;
    for (let ci = 0; ci < row.length; ci++) {
      const id = row[ci];
      const w = rawColWidths[ci];
      boundsMap[id] = {
        x1: currentX,
        y1: currentY,
        x2: currentX + w - 1,
        y2: currentY + rowHeight - 1,
      };
      currentX += w;
    }

    currentY += rowHeight;
  }

  return boundsMap;
}

// ---------------------------------------------------------------------------
// Compute roads by marking cell types
// ---------------------------------------------------------------------------

/**
 * Compute roads by marking cell types directly on the grid.
 * Roads are placed at neighborhood boundaries (arterials) and midpoints (collectors).
 *
 * Arterials: 3-cell wide (ROAD_WALK | ROAD_LANE | ROAD_WALK)
 * Collectors: 2-cell wide (ROAD_WALK | ROAD_LANE)
 * Plazas: 4×4 at major intersections
 *
 * Only marks cells that are currently CELL.EMPTY (city land).
 */
function computeRoads() {
  const MIN_NH_SIZE_FOR_COLLECTOR = 18; // Neighborhood must be >= 18 cells in a dimension to get a collector

  // Track road centerlines for intersection detection
  const arterialRows = new Set();
  const arterialCols = new Set();

  // --- Pass 1: Place arterial roads at neighborhood boundaries ---
  for (const hood of NEIGHBORHOODS) {
    const b = hood.bounds;

    // Horizontal arterial at bottom edge of neighborhood (3-cell wide)
    const artY = b.y2 + 1;
    if (artY + 2 < CITY_ORIGIN_Y + CITY_ROWS) {
      arterialRows.add(artY + 1); // centerline
      for (let gx = b.x1; gx <= b.x2; gx++) {
        if (getCellType(gx, artY) === CELL.EMPTY) setCellType(gx, artY, CELL.ROAD_WALK);
        if (getCellType(gx, artY + 1) === CELL.EMPTY) setCellType(gx, artY + 1, CELL.ROAD_LANE);
        if (getCellType(gx, artY + 2) === CELL.EMPTY) setCellType(gx, artY + 2, CELL.ROAD_WALK);
      }
    }

    // Vertical arterial at right edge of neighborhood (3-cell wide)
    const artX = b.x2 + 1;
    if (artX + 2 < CITY_ORIGIN_X + CITY_COLS) {
      arterialCols.add(artX + 1); // centerline
      for (let gy = b.y1; gy <= b.y2; gy++) {
        if (getCellType(artX, gy) === CELL.EMPTY) setCellType(artX, gy, CELL.ROAD_WALK);
        if (getCellType(artX + 1, gy) === CELL.EMPTY) setCellType(artX + 1, gy, CELL.ROAD_LANE);
        if (getCellType(artX + 2, gy) === CELL.EMPTY) setCellType(artX + 2, gy, CELL.ROAD_WALK);
      }
    }
  }

  // --- Pass 2: Place collector roads at neighborhood midpoints (2-cell wide) ---
  for (const hood of NEIGHBORHOODS) {
    const b = hood.bounds;
    const width = b.x2 - b.x1;
    const height = b.y2 - b.y1;

    // Horizontal collector at midpoint (if neighborhood tall enough)
    if (height > MIN_NH_SIZE_FOR_COLLECTOR) {
      const collY = Math.floor((b.y1 + b.y2) / 2);
      // Check not too close to arterial
      const tooCloseToArterial = [...arterialRows].some(r => Math.abs(r - collY) < 5);
      if (!tooCloseToArterial) {
        for (let gx = b.x1; gx <= b.x2; gx++) {
          if (getCellType(gx, collY) === CELL.EMPTY) setCellType(gx, collY, CELL.ROAD_WALK);
          if (getCellType(gx, collY + 1) === CELL.EMPTY) setCellType(gx, collY + 1, CELL.ROAD_LANE);
        }
      }
    }

    // Vertical collector at midpoint (if neighborhood wide enough)
    if (width > MIN_NH_SIZE_FOR_COLLECTOR) {
      const collX = Math.floor((b.x1 + b.x2) / 2);
      // Check not too close to arterial
      const tooCloseToArterial = [...arterialCols].some(c => Math.abs(c - collX) < 5);
      if (!tooCloseToArterial) {
        for (let gy = b.y1; gy <= b.y2; gy++) {
          if (getCellType(collX, gy) === CELL.EMPTY) setCellType(collX, gy, CELL.ROAD_WALK);
          if (getCellType(collX + 1, gy) === CELL.EMPTY) setCellType(collX + 1, gy, CELL.ROAD_LANE);
        }
      }
    }
  }

  // --- Pass 3: Place plazas at arterial intersections (4×4 blocks) ---
  for (const row of arterialRows) {
    for (const col of arterialCols) {
      // Mark 4×4 block centered roughly on intersection
      for (let dy = -1; dy <= 2; dy++) {
        for (let dx = -1; dx <= 2; dx++) {
          const gx = col + dx, gy = row + dy;
          const type = getCellType(gx, gy);
          if (type === CELL.EMPTY || type === CELL.ROAD_WALK || type === CELL.ROAD_LANE) {
            setCellType(gx, gy, CELL.PLAZA);
          }
        }
      }
    }
  }

  // Log road coverage
  let roadCellCount = 0;
  for (let gy = CITY_ORIGIN_Y; gy < CITY_ORIGIN_Y + CITY_ROWS; gy++) {
    for (let gx = CITY_ORIGIN_X; gx < CITY_ORIGIN_X + CITY_COLS; gx++) {
      const t = getCellType(gx, gy);
      if (t === CELL.ROAD_LANE || t === CELL.ROAD_WALK || t === CELL.PLAZA) roadCellCount++;
    }
  }
  const totalCityCells = CITY_COLS * CITY_ROWS;
  const roadPct = ((roadCellCount / totalCityCells) * 100).toFixed(1);
  console.log(`[CityEngine] Road coverage: ${roadCellCount}/${totalCityCells} city cells = ${roadPct}%`);
}

// Compute bounds dynamically (optional) and rebuild neighborhood grid
// Note: We use static bounds from NEIGHBORHOODS definition now
_rebuildNeighborhoodGrid();

// Road computation is now done in initCity() via computeRoads()
// which marks cell types directly. The old Set-based system is deprecated.
// ROAD_ROWS/ROAD_COLS are computed from cell types for backwards compatibility.

/**
 * Rebuild ROAD_ROWS/ROAD_COLS Sets from cell types (for backwards compatibility).
 * Called after computeRoads() marks cell types.
 */
function rebuildRoadSetsFromCellTypes() {
  ROAD_ROWS = new Set();
  ROAD_COLS = new Set();
  ARTERIAL_ROWS = new Set();
  ARTERIAL_COLS = new Set();

  for (let gy = CITY_ORIGIN_Y; gy < CITY_ORIGIN_Y + CITY_ROWS; gy++) {
    for (let gx = CITY_ORIGIN_X; gx < CITY_ORIGIN_X + CITY_COLS; gx++) {
      const type = getCellType(gx, gy);
      if (type === CELL.ROAD_LANE || type === CELL.ROAD_WALK || type === CELL.PLAZA) {
        ROAD_ROWS.add(gy);
        ROAD_COLS.add(gx);
        if (type === CELL.ROAD_LANE) {
          ARTERIAL_ROWS.add(gy);
          ARTERIAL_COLS.add(gx);
        }
      }
    }
  }

  ROAD_ROW_ARR = [...ROAD_ROWS].sort((a, b) => a - b);
  ROAD_COL_ARR = [...ROAD_COLS].sort((a, b) => a - b);
}

// Recompute NEIGHBORHOOD_LANDMARKS positions with updated bounds
for (const lm of NEIGHBORHOOD_LANDMARKS) {
  const nh = NEIGHBORHOODS.find(n => n.id === lm.neighborhoodId);
  if (nh) {
    lm.cx = Math.floor((nh.bounds.x1 + nh.bounds.x2) / 2);
    lm.cy = Math.floor((nh.bounds.y1 + nh.bounds.y2) / 2);
  }
}

// Verification log -- print computed bounds and areas
console.log('[CityEngine] Dynamic neighborhood bounds:');
for (const n of NEIGHBORHOODS) {
  const { x1, y1, x2, y2 } = n.bounds;
  const area = (x2 - x1 + 1) * (y2 - y1 + 1);
  console.log(`  ${n.id}: (${x1},${y1})-(${x2},${y2}) = ${area} cells`);
}

// Road positions are computed at runtime in initCity() via computeRoads()
// Logging happens inside computeRoads()

// ---------------------------------------------------------------------------
// Importance scoring & tier assignment
// ---------------------------------------------------------------------------

function calculateImportanceScore(protocolName, isSponsor) {
  // Simplified — score is now just for data-driven effects, not tier assignment
  const tvl = liveTvlData[protocolName] || DEFAULT_TVL[protocolName] || 10;
  return Math.min(tvl / 2000, 1);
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
// City center ≈ grid position (57, 43)
// ---------------------------------------------------------------------------
const CITY_CENTER_X = Math.floor(GRID_COLS / 2);  // 57
const CITY_CENTER_Y = Math.floor(GRID_ROWS / 2);  // 43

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

// ---------------------------------------------------------------------------
// Zone initialization — fills grid with water, coast, and city land cells
// ---------------------------------------------------------------------------
function initZones() {
  // Fill entire grid with water depth based on distance from shore
  for (let gy = 0; gy < GRID_ROWS; gy++) {
    for (let gx = 0; gx < GRID_COLS; gx++) {
      const distFromEdgeX = Math.min(gx, GRID_COLS - 1 - gx);
      const distFromEdgeY = Math.min(gy, GRID_ROWS - 1 - gy);
      const distFromEdge = Math.min(distFromEdgeX, distFromEdgeY);

      if (distFromEdge < WATER_DEPTH - 2) {
        setCellType(gx, gy, CELL.WATER_DEEP);
      } else if (distFromEdge < WATER_DEPTH) {
        setCellType(gx, gy, CELL.WATER_MID);
      } else if (distFromEdge < WATER_DEPTH + 1) {
        setCellType(gx, gy, CELL.WATER_FOAM);
      } else if (distFromEdge < WATER_DEPTH + COAST_DEPTH) {
        setCellType(gx, gy, CELL.COAST_SHORE);
      } else {
        setCellType(gx, gy, CELL.EMPTY); // city land
      }
    }
  }

  // Place dock zone near bridge district (south coast)
  // Bridge district is at the south edge of the city island
  const dockCenterX = CITY_ORIGIN_X + Math.floor(CITY_COLS * 0.3);
  const dockY = CITY_ORIGIN_Y + CITY_ROWS; // just below city
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      setCellType(dockCenterX + dx, dockY + dy, CELL.COAST_DOCK);
    }
  }
}

function placeChainIslands() {
  for (const island of CHAIN_ISLANDS) {
    setCellBlock(island.gx, island.gy, island.gx + 3, island.gy + 3, CELL.ISLAND);
    // Add dock cell on the side facing the city
    const dockX = island.gx < GRID_COLS / 2 ? island.gx + 4 : island.gx - 1;
    const dockY = island.gy + 1;
    setCellType(dockX, dockY, CELL.COAST_DOCK);
  }
}

// Init — place protocol buildings + fill grid with spacing
// ---------------------------------------------------------------------------
function initCity() {
  // Initialize zones first: water, coast, city land, chain islands
  initZones();
  placeChainIslands();

  // Compute roads (marks ROAD_LANE, ROAD_WALK, PLAZA cell types)
  computeRoads();
  rebuildRoadSetsFromCellTypes();

  // Compute vehicle routes along arterials
  computeVehicleRoutes();

  // Compute shipping lanes from dock to chain islands
  computeShippingLanes();

  // Minimal additional spacing — the footprints already provide breathing room
  // These are the minimum additional gap (in cells) between footprint edges
  const TIER_MIN_SPACING = { mega: 1, skyscraper: 1, large: 1, medium: 1, small: 0 };

  // Track placed protocol positions for spacing enforcement
  const placedProtocols = []; // { gx, gy, tier }

  // Get neighborhood bounds for a sector name
  function getNeighborhoodBounds(sector) {
    const nhId = _sectorToId[sector] || sector?.toLowerCase();
    const nh = NEIGHBORHOODS.find(n =>
      n.id === nhId || n.sector.toLowerCase() === (sector || '').toLowerCase()
    );
    return nh ? nh.bounds : null;
  }

  // Check if a cell is within a neighborhood's bounds
  function isInBounds(gx, gy, bounds) {
    if (!bounds) return true; // no bounds = allow anywhere
    return gx >= bounds.x1 && gx <= bounds.x2 && gy >= bounds.y1 && gy <= bounds.y2;
  }

  function findSpacedCell(startGx, startGy, tier, sector) {
    const minDist = TIER_MIN_SPACING[tier] ?? 0;
    const bounds = getNeighborhoodBounds(sector);

    // Calculate min edge-to-edge gap from already-placed buildings
    // With square footprints, we measure gap between footprint edges, not center distance
    const curFp = SIZE_TIERS[tier].footprint;
    const curHalf = Math.floor(curFp / 2);
    const isTooClose = (cx, cy) => {
      for (const placed of placedProtocols) {
        const placedMinDist = TIER_MIN_SPACING[placed.tier] || 0;
        const requiredGap = Math.max(minDist, placedMinDist);
        const pFp = SIZE_TIERS[placed.tier].footprint;
        const pHalf = Math.floor(pFp / 2);
        // Edge-to-edge gap on each axis (Chebyshev-style)
        const gapX = Math.abs(cx - placed.gx) - curHalf - pHalf;
        const gapY = Math.abs(cy - placed.gy) - curHalf - pHalf;
        // If either axis gap is negative, footprints overlap (isFootprintClear handles this)
        // Check if the minimum edge gap in both axes is less than required
        if (gapX < requiredGap && gapY < requiredGap) return true;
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

  // Phase 0: Recenter protocol buildings to the center of their computed neighborhood
  // The placement engine (findSpacedCell) will find valid cells from these center coordinates
  // SKIP sponsors — they have handpicked positions that must be respected
  for (const pb of PROTOCOL_BUILDINGS) {
    if (pb.isSponsor) continue; // Sponsors keep their hardcoded positions
    const nhId = _sectorToId[pb.sector] || pb.sector;
    const hood = NEIGHBORHOODS.find(n => n.id === nhId);
    if (hood) {
      pb.gridX = Math.floor((hood.bounds.x1 + hood.bounds.x2) / 2);
      pb.gridY = Math.floor((hood.bounds.y1 + hood.bounds.y2) / 2);
    }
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

  // ── Phase 1.75: Neighborhood attractions (landmarks + props) ──
  for (const nh of NEIGHBORHOODS) {
    const attractions = NEIGHBORHOOD_ATTRACTIONS[nh.id];
    if (!attractions) continue;
    const { bounds } = nh;

    // Place landmark near neighborhood center (3x3 footprint via 'medium' tier)
    const lmCenterX = Math.floor((bounds.x1 + bounds.x2) / 2);
    const lmCenterY = Math.floor((bounds.y1 + bounds.y2) / 2);
    const lmPlaced = findSpacedCell(lmCenterX, lmCenterY, 'medium', nh.id);

    if (lmPlaced && isFootprintClear(lmPlaced.gx, lmPlaced.gy, 'medium')) {
      const lmBuilding = {
        id: `attraction-${nh.id}-landmark`,
        gridX: lmPlaced.gx,
        gridY: lmPlaced.gy,
        type: 'commercial',
        tint: hexToRgb(nh.color).map(c => Math.min(255, c + 40)),
        txCount: 0, gasPrice: 0,
        spawnTime: Date.now(),
        isDamaged: false, damageTime: null,
        variant: 0, buildingStyle: 0,
        protocol: null, permanent: true,
        activity: 0.3,
        sector: nh.id,
        sprite: attractions.landmark.sprite,
        fillerName: attractions.landmark.name,
        isSponsor: false, importanceScore: 0,
        sizeTier: 'medium', isOpenSpace: false, scaleMod: 1.0,
        isAttraction: true,
      };
      markFootprint(lmPlaced.gx, lmPlaced.gy, lmBuilding, 'medium');
      buildings.push(lmBuilding);
      placedProtocols.push({ gx: lmPlaced.gx, gy: lmPlaced.gy, tier: 'medium' });
    }

    // Place props near landmark (1x1 footprint)
    const propAnchor = lmPlaced || { gx: lmCenterX, gy: lmCenterY };
    for (const prop of attractions.props) {
      let propPlaced = null;
      for (let r = 2; r <= 6 && !propPlaced; r++) {
        for (let dx = -r; dx <= r && !propPlaced; dx++) {
          for (let dy = -r; dy <= r && !propPlaced; dy++) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            const px = propAnchor.gx + dx, py = propAnchor.gy + dy;
            if (!isInBounds(px, py, bounds)) continue;
            if (px < 0 || px >= GRID_COLS || py < 0 || py >= GRID_ROWS) continue;
            if (getCellType(px, py) !== CELL.EMPTY) continue;
            propPlaced = { gx: px, gy: py };
          }
        }
      }

      if (propPlaced) {
        const propBuilding = {
          id: `attraction-${nh.id}-${prop.sprite}`,
          gridX: propPlaced.gx,
          gridY: propPlaced.gy,
          type: 'residential',
          tint: hexToRgb(nh.color).map(c => Math.min(255, c + 50)),
          txCount: 0, gasPrice: 0,
          spawnTime: Date.now(),
          isDamaged: false, damageTime: null,
          variant: 0, buildingStyle: 0,
          protocol: null, permanent: true,
          activity: 0.2,
          sector: nh.id,
          sprite: prop.sprite,
          fillerName: prop.name,
          isSponsor: false, importanceScore: 0,
          sizeTier: 'tiny', isOpenSpace: false, scaleMod: 0.9,
          isAttraction: true,
        };
        setCellType(propPlaced.gx, propPlaced.gy, CELL.OCCUPIED);
        buildingGrid[propPlaced.gy * GRID_COLS + propPlaced.gx] = propBuilding;
        buildings.push(propBuilding);
      }
    }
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

  // ── SPACED FILLERS: fill empty city blocks with neighborhood-themed buildings ──
  // City planner mindset: fillers make the city feel dense and alive.
  // Each filler is themed to its neighborhood — bank-like for lending, arcade-like for gaming.
  // Mix of tiny (1x1) and medium (3x3) tiers for visual variety.
  // Parks/open spaces provide breathing room (15% of fillers).

  // Step 1: Build a "no-filler zone" around every protocol building
  // Reduced buffers from previous values — protocols already have footprint clearance.
  // The city should feel PACKED, not sparse. Protocols stand out via size, not empty space.
  const PROTOCOL_BUFFER = 1;  // 1 cell of clear space around protocol buildings (tight city)
  const SPONSOR_BUFFER = 2;   // 2 cells around sponsors (prominence, not emptiness)
  const noFillerZone = new Set();
  for (const b of buildings) {
    if (!b.protocol) continue; // only protocol buildings get buffers
    const buffer = b.isSponsor ? SPONSOR_BUFFER : PROTOCOL_BUFFER;
    const tier = b.sizeTier || 'medium';
    const td = SIZE_TIERS[tier] || SIZE_TIERS.medium;
    const fp = td.footprint;
    const half = Math.floor(fp / 2) + buffer;
    for (let dy = -half; dy <= half; dy++) {
      for (let dx = -half; dx <= half; dx++) {
        const fx = b.gridX + dx, fy = b.gridY + dy;
        if (fx >= 0 && fx < GRID_COLS && fy >= 0 && fy < GRID_ROWS) {
          noFillerZone.add(fy * GRID_COLS + fx);
        }
      }
    }
  }

  // Step 2: Place fillers — dense city blocks with themed buildings
  // Target: 150-200 fillers to fill ~30-40% of buildable cells (115×86 grid)
  const MAX_FILLERS = 200;
  const FILLER_BUFFER = 1;  // 1 cell between fillers — tight urban fabric
  let fillerCount = 0;

  for (const cell of validFillerCells) {
    if (fillerCount >= MAX_FILLERS) break;
    const { gx, gy } = cell;
    const cellIdx = gy * GRID_COLS + gx;

    if (grid[cellIdx]) continue;
    if (noFillerZone.has(cellIdx)) continue; // respect protocol + filler buffers

    const neighborhood = getNeighborhoodForCell(gx, gy);
    if (!neighborhood) continue;

    // Size tier: 75% tiny (1x1), 25% medium (3x3) for visual variety
    // Medium fillers need footprint clearance — they occupy 3x3 cells
    const wantMedium = Math.random() < 0.25;
    let sizeTier = 'tiny';
    if (wantMedium && isFootprintClear(gx, gy, 'medium')) {
      sizeTier = 'medium';
    }

    // 15% parks/open spaces, 85% themed buildings
    const isOpenSpace = Math.random() < 0.15;

    // Themed building names from NEIGHBORHOOD_FILLERS
    const fillerNames = NEIGHBORHOOD_FILLERS[neighborhood.id] || NEIGHBORHOOD_FILLERS.defi;
    const nameIdx = (gx * 7 + gy * 13 + fillerCount) % fillerNames.length;
    const fillerName = isOpenSpace ? 'Open Space' : fillerNames[nameIdx];

    // Building type matches neighborhood character (not always 'residential')
    const buildingType = isOpenSpace ? 'residential' : (FILLER_BUILDING_TYPES[neighborhood.id] || 'commercial');

    // Sprite key: try district generic for medium, numbered variants for tiny
    let spriteKey;
    if (isOpenSpace) {
      spriteKey = OPEN_SPACE_SPRITES[(gx * 7 + gy * 3) % OPEN_SPACE_SPRITES.length];
    } else if (sizeTier === 'medium') {
      spriteKey = GENERIC_DISTRICT_SPRITES[neighborhood.id] || `${neighborhood.id}_medium_0`;
    } else {
      const variantIdx = (gx * 7 + gy * 13) % 8;
      spriteKey = `${neighborhood.id}_tiny_${variantIdx}`;
    }

    // Tint derived from neighborhood color — each filler gets slight variation
    const nColor = neighborhood.color;
    const baseTint = hexToRgb(nColor);
    const boost = 30 + Math.floor(Math.random() * 30);
    const tint = baseTint.map(c => Math.max(40, Math.min(255, c + boost + Math.floor(Math.random() * 50 - 25))));

    const building = {
      id: `filler-${gx}-${gy}`,
      gridX: gx, gridY: gy,
      type: buildingType, tint,
      txCount: 0, gasPrice: 0,
      spawnTime: Date.now() - Math.random() * 10000,
      isDamaged: false, damageTime: null,
      variant: Math.floor(Math.random() * 4),
      buildingStyle: Math.floor(Math.random() * 4), // visual variant for procedural rendering
      protocol: null, permanent: false,
      activity: Math.random() * 0.15,
      sector: neighborhood.id,
      sprite: spriteKey,
      fillerName,
      isSponsor: false, importanceScore: 0,
      sizeTier, isOpenSpace, scaleMod: 0.85,
    };

    // Mark footprint on grid
    if (sizeTier === 'medium') {
      markFootprint(gx, gy, building, sizeTier);
    } else {
      grid[cellIdx] = building;
    }
    buildings.push(building);
    fillerCount++;

    // Mark buffer zone around this filler so next filler stays spaced
    const bufferRadius = sizeTier === 'medium' ? 2 : FILLER_BUFFER;
    for (let dy = -bufferRadius; dy <= bufferRadius; dy++) {
      for (let dx = -bufferRadius; dx <= bufferRadius; dx++) {
        if (dx === 0 && dy === 0) continue;
        const fx = gx + dx, fy = gy + dy;
        if (fx >= 0 && fx < GRID_COLS && fy >= 0 && fy < GRID_ROWS) {
          noFillerZone.add(fy * GRID_COLS + fx);
        }
      }
    }
  }

  // Building territory is now handled by cell types (CELL.OCCUPIED)
  // No need for separate territory computation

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

  // Seed initial pedestrians (150 iterations to reach floor of 100+)
  for (let i = 0; i < 150; i++) {
    updatePedestrians(100);
  }
  console.log(`[CityEngine] Seeded ${pedestrians.length} pedestrians (buildings: ${buildings.length}, dynamicMax: ${getDynamicPedMax()})`);

  // Seed initial vehicles — city streets should have traffic from the start
  for (let i = 0; i < 20; i++) {
    updateVehicles(50);
  }

  // Seed initial boats — harbor should have some activity
  for (let i = 0; i < 5; i++) {
    updateBoats(10);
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

  // Update building activity states
  updateProtocolActivity(blockData.protocolTxCounts);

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
          const neighbor = buildingGrid[ny * GRID_COLS + nx];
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
  grid = new Uint8Array(GRID_COLS * GRID_ROWS); // Uint8Array defaults to all zeros (CELL.EMPTY)
  buildingGrid = new Array(GRID_COLS * GRID_ROWS).fill(null);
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

// ---------------------------------------------------------------------------
// Per-frame tick — moves pedestrians, vehicles, boats WITHOUT spawning new ones.
// Call this every frame from the draw loop for smooth animation.
// processBlock() handles spawning on each new block.
// ---------------------------------------------------------------------------
function tickPedestrians() {
  pedestrians = pedestrians.filter(p => {
    p.age = (p.age || 0) + 1;

    // Walk frame animation (advance every ~8 frames)
    if (p.age % 8 === 0) p.walkFrame = ((p.walkFrame || 0) + 1) % 6;

    // ── STATIC movement: near-zero speed, random drift, never despawn ──
    if (p.movementType === MOVEMENT.STATIC) {
      p.x += (Math.random() - 0.5) * 2;
      p.y += (Math.random() - 0.5) * 2;
      return true;
    }

    // ── DELIBERATE movement: periodic stops ──
    if (p.movementType === MOVEMENT.DELIBERATE) {
      if (p.deliberateStopFrames > 0) {
        p.deliberateStopFrames--;
        return true;
      }
      p.deliberateNextStop--;
      if (p.deliberateNextStop <= 0) {
        p.deliberateStopFrames = 30;
        p.deliberateNextStop = 90 + Math.floor(Math.random() * 30);
        return true;
      }
    }

    // ── Base movement toward current waypoint target ──
    let effTargetX = p.targetX;
    let effTargetY = p.targetY;

    // ── ERRATIC movement: random offset every 30-60 frames ──
    if (p.movementType === MOVEMENT.ERRATIC) {
      p.erraticNextChange--;
      if (p.erraticNextChange <= 0) {
        p.erraticOffsetX = (Math.random() - 0.5) * 40;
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
      const dx0 = p.targetX - p.x;
      const dy0 = p.targetY - p.y;
      const len = Math.sqrt(dx0 * dx0 + dy0 * dy0);
      if (len > 0.1) {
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
      p.waypointIdx++;
      if (p.waypointIdx >= p.waypoints.length) return false;
      p.targetX = p.waypoints[p.waypointIdx].x;
      p.targetY = p.waypoints[p.waypointIdx].y;
      p.erraticOffsetX = 0;
      p.erraticOffsetY = 0;
    }

    return true;
  });
}

function tickVehicles() {
  const routes = getVehicleRoutes();
  const routeMap = {};
  for (const r of routes) routeMap[r.name] = r;

  vehicles = vehicles.filter(v => {
    // Get the route this vehicle is on
    const route = routeMap[v.routeName];
    if (!route || !route.cells || route.cells.length < 2) return false;

    // Get target cell on the route
    const targetIdx = (v.routeIdx + 1) % route.cells.length;
    const target = route.cells[targetIdx];

    const dx = target.x - v.x;
    const dy = target.y - v.y;
    const d = Math.sqrt(dx * dx + dy * dy);

    // Reached target cell — advance to next
    if (d < 3) {
      v.routeIdx = targetIdx;
      v.heading = target.dir * (Math.PI / 4);

      // Track laps for cleanup (remove after 3 laps to refresh traffic)
      if (targetIdx === 0) {
        v.laps = (v.laps || 0) + 1;
        if (v.laps >= 3) return false;
      }
      return true;
    }

    // Slow down when approaching target
    let speedMul = 1.0;
    if (d < 30) speedMul = 0.5 + 0.5 * (d / 30);

    v.x += (dx / d) * v.speed * speedMul;
    v.y += (dy / d) * v.speed * speedMul;
    return true;
  });
}

function tickBoats() {
  let activeCount = 0;
  for (const b of boats) if (!b.idle) activeCount++;

  boats = boats.filter(b => {
    // Idle boats can become active
    if (b.idle) {
      if (activeCount < 3 && Date.now() - b.spawnTime > 8000 && Math.random() < 0.001) {
        b.idle = false;
        b.waypointIdx = 0;
        b.returning = false;
        b.dockTimer = 0;
        b.speed = b.boatType.speed * (0.8 + Math.random() * 0.4);
        activeCount++;
      }
      return true;
    }

    // Docked at island — wait then return
    if (b.dockTimer > 0) {
      b.dockTimer--;
      if (b.dockTimer <= 0) {
        b.returning = true;
        b.waypointIdx = 0;
      }
      return true;
    }

    // Follow shipping lane waypoints
    if (!b.lane || !b.lane.waypoints) return false;

    const waypoints = b.lane.waypoints;
    const wpIdx = b.returning
      ? waypoints.length - 1 - b.waypointIdx
      : b.waypointIdx;

    if (wpIdx < 0 || wpIdx >= waypoints.length) return false;

    const wp = waypoints[wpIdx];
    const dx = wp.x - b.x;
    const dy = wp.y - b.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 10) {
      // Reached waypoint
      if (b.waypointIdx >= waypoints.length - 1) {
        if (b.returning) {
          return false; // Arrived home, despawn
        } else {
          // Arrived at island — dock
          b.dockTimer = 90 + Math.floor(Math.random() * 60);
        }
      } else {
        b.waypointIdx++;
        // Update heading for next waypoint
        const nextIdx = b.returning
          ? waypoints.length - 1 - b.waypointIdx
          : b.waypointIdx;
        if (nextIdx >= 0 && nextIdx < waypoints.length) {
          const nextWp = waypoints[nextIdx];
          b.heading = Math.atan2(nextWp.y - b.y, nextWp.x - b.x);
        }
      }
    } else {
      b.x += (dx / dist) * b.speed;
      b.y += (dy / dist) * b.speed;
      b.heading = Math.atan2(dy, dx);
    }

    return true;
  });
}

export function tickDynamicLayer() {
  tickPedestrians();
  tickVehicles();
  tickBoats();

  // Update stats
  cityStats.activePedestrians = pedestrians.length;
  cityStats.activeVehicles = vehicles.length;
}

// Initialize on module load
reset();

// Additional named exports for tier system
export { recalculateTiers, calculateImportanceScore, getBuildingActivity, getAllBuildingActivity };
