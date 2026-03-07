// CityEngine.js — Arbitrum Metropolis engine
// 50x40 grid, 12 neighborhoods, 80+ protocol buildings, pedestrian/vehicle systems

// Grid dimensions
const GRID_COLS = 50;
const GRID_ROWS = 40;

// Isometric tile dimensions (screen pixels)
export const TILE_W = 64;
export const TILE_H = 32;

// Building visual heights for procedural fallback
export const BUILDING_HEIGHTS = {
  residential: 48,
  commercial: 72,
  office: 100,
  skyscraper: 140,
  landmark: 180,
};

const BUILDING_TIERS = {
  residential: 0,
  commercial: 1,
  office: 2,
  skyscraper: 3,
  landmark: 4,
};

// ---------------------------------------------------------------------------
// Neighborhoods — twelve districts that partition the 50x40 grid
// ---------------------------------------------------------------------------
export const NEIGHBORHOODS = [
  { id: 'defi',        name: 'DeFi District',        sector: 'DeFi',          bounds: { x1: 0,  y1: 0,  x2: 11, y2: 9  }, color: '#12AAFF' },
  { id: 'lending',     name: 'Lending Quarter',       sector: 'Lending',       bounds: { x1: 12, y1: 0,  x2: 23, y2: 9  }, color: '#9B59B6' },
  { id: 'derivatives', name: 'Derivatives Row',       sector: 'Derivatives',   bounds: { x1: 24, y1: 0,  x2: 35, y2: 9  }, color: '#FFCF46' },
  { id: 'options',     name: 'Options Alley',         sector: 'Options',       bounds: { x1: 36, y1: 0,  x2: 49, y2: 9  }, color: '#E74C3C' },
  { id: 'yield',       name: 'Yield Gardens',         sector: 'Yield',         bounds: { x1: 0,  y1: 10, x2: 12, y2: 19 }, color: '#2BC672' },
  { id: 'bridge',      name: 'Bridge District',       sector: 'Bridge',        bounds: { x1: 13, y1: 10, x2: 24, y2: 19 }, color: '#00D4FF' },
  { id: 'gaming',      name: 'NFT & Gaming Zone',     sector: 'Gaming',        bounds: { x1: 25, y1: 10, x2: 37, y2: 19 }, color: '#FF007A' },
  { id: 'infra',       name: 'Infrastructure Hub',    sector: 'Infrastructure', bounds: { x1: 38, y1: 10, x2: 49, y2: 19 }, color: '#9DCCED' },
  { id: 'rwa',         name: 'RWA Boulevard',         sector: 'RWA',           bounds: { x1: 0,  y1: 20, x2: 24, y2: 29 }, color: '#DAA520' },
  { id: 'governance',  name: 'Governance Plaza',      sector: 'Governance',    bounds: { x1: 25, y1: 20, x2: 49, y2: 29 }, color: '#213147' },
  { id: 'staking',     name: 'Staking Heights',       sector: 'Staking',       bounds: { x1: 0,  y1: 30, x2: 24, y2: 39 }, color: '#1E90FF' },
  { id: 'aggregator',  name: 'Aggregator Strip',      sector: 'Aggregator',    bounds: { x1: 25, y1: 30, x2: 49, y2: 39 }, color: '#FF6B35' },
];

// ---------------------------------------------------------------------------
// Protocol Buildings — 80+ permanent landmarks
// Each has: protocol name, building type, grid position, tint color, sector,
// and an optional sprite key for PixelLab-generated assets
// ---------------------------------------------------------------------------
export const PROTOCOL_BUILDINGS = [
  // === DeFi District (0-11, 0-9) ===
  { protocol: 'Uniswap',     type: 'skyscraper', gridX: 2,  gridY: 2,  tint: [255, 0, 122],   sector: 'defi',    sprite: 'uniswap' },
  { protocol: 'Camelot',     type: 'skyscraper', gridX: 5,  gridY: 1,  tint: [255, 175, 29],   sector: 'defi',    sprite: 'camelot' },
  { protocol: 'SushiSwap',   type: 'office',     gridX: 8,  gridY: 3,  tint: [241, 79, 155],   sector: 'defi',    sprite: 'sushiswap' },
  { protocol: 'Curve',       type: 'office',     gridX: 3,  gridY: 5,  tint: [0, 55, 255],     sector: 'defi',    sprite: 'curve' },
  { protocol: 'Balancer',    type: 'office',     gridX: 7,  gridY: 6,  tint: [120, 100, 255],  sector: 'defi',    sprite: 'balancer' },
  { protocol: 'Trader Joe',  type: 'commercial', gridX: 10, gridY: 4,  tint: [232, 65, 66],    sector: 'defi',    sprite: 'trader_joe' },
  { protocol: 'Ramses',      type: 'commercial', gridX: 1,  gridY: 8,  tint: [255, 215, 0],    sector: 'defi',    sprite: 'ramses' },
  { protocol: 'PancakeSwap', type: 'commercial', gridX: 9,  gridY: 8,  tint: [210, 160, 60],   sector: 'defi',    sprite: 'pancakeswap' },

  // === Lending Quarter (12-23, 0-9) ===
  { protocol: 'Aave',        type: 'skyscraper', gridX: 14, gridY: 2,  tint: [182, 80, 158],   sector: 'lending', sprite: 'aave' },
  { protocol: 'Compound',    type: 'office',     gridX: 17, gridY: 1,  tint: [0, 211, 149],    sector: 'lending', sprite: 'compound' },
  { protocol: 'Radiant',     type: 'office',     gridX: 20, gridY: 3,  tint: [29, 184, 224],   sector: 'lending', sprite: 'radiant' },
  { protocol: 'Morpho',      type: 'office',     gridX: 15, gridY: 5,  tint: [0, 82, 255],     sector: 'lending', sprite: 'morpho' },
  { protocol: 'Silo',        type: 'commercial', gridX: 22, gridY: 6,  tint: [59, 130, 246],   sector: 'lending', sprite: 'silo' },
  { protocol: 'Dolomite',    type: 'commercial', gridX: 18, gridY: 7,  tint: [100, 200, 255],  sector: 'lending', sprite: 'lending_generic' },
  { protocol: 'Euler',       type: 'commercial', gridX: 13, gridY: 8,  tint: [232, 69, 69],    sector: 'lending', sprite: 'lending_generic' },
  { protocol: 'Fluid',       type: 'office',     gridX: 21, gridY: 8,  tint: [0, 150, 255],    sector: 'lending', sprite: 'lending_generic' },

  // === Derivatives Row (24-35, 0-9) ===
  { protocol: 'GMX',         type: 'landmark',   gridX: 26, gridY: 2,  tint: [46, 66, 248],    sector: 'derivatives', sprite: 'gmx', isSponsor: true },
  { protocol: 'Gains',       type: 'office',     gridX: 29, gridY: 1,  tint: [90, 224, 108],   sector: 'derivatives', sprite: 'gains' },
  { protocol: 'Vertex',      type: 'office',     gridX: 32, gridY: 3,  tint: [99, 102, 241],   sector: 'derivatives', sprite: 'vertex' },
  { protocol: 'Vela',        type: 'commercial', gridX: 27, gridY: 5,  tint: [168, 85, 247],   sector: 'derivatives', sprite: 'derivatives_generic' },
  { protocol: 'MUX',         type: 'commercial', gridX: 34, gridY: 4,  tint: [255, 165, 0],    sector: 'derivatives', sprite: 'derivatives_generic' },
  { protocol: 'HMX',         type: 'commercial', gridX: 30, gridY: 7,  tint: [50, 205, 50],    sector: 'derivatives', sprite: 'derivatives_generic' },
  { protocol: 'Synthetix',   type: 'office',     gridX: 25, gridY: 8,  tint: [0, 217, 254],    sector: 'derivatives', sprite: 'synthetix' },
  { protocol: 'Orderly',     type: 'commercial', gridX: 33, gridY: 8,  tint: [128, 0, 255],    sector: 'derivatives', sprite: 'derivatives_generic' },

  // === Options Alley (36-49, 0-9) ===
  { protocol: 'Stryke',      type: 'skyscraper', gridX: 38, gridY: 2,  tint: [220, 20, 60],    sector: 'options', sprite: 'stryke' },
  { protocol: 'Premia',      type: 'office',     gridX: 41, gridY: 1,  tint: [82, 148, 254],   sector: 'options', sprite: 'premia' },
  { protocol: 'Jones DAO',   type: 'office',     gridX: 44, gridY: 3,  tint: [255, 140, 0],    sector: 'options', sprite: 'jones' },
  { protocol: 'Y2K',         type: 'commercial', gridX: 39, gridY: 5,  tint: [148, 0, 211],    sector: 'options', sprite: 'options_generic' },
  { protocol: 'Lyra',        type: 'commercial', gridX: 47, gridY: 4,  tint: [0, 255, 190],    sector: 'options', sprite: 'options_generic' },
  { protocol: 'Rysk',        type: 'commercial', gridX: 42, gridY: 7,  tint: [255, 99, 71],    sector: 'options', sprite: 'options_generic' },

  // === Yield Gardens (0-12, 10-19) ===
  { protocol: 'Pendle',      type: 'skyscraper', gridX: 2,  gridY: 12, tint: [27, 227, 194],   sector: 'yield',  sprite: 'pendle' },
  { protocol: 'Beefy',       type: 'office',     gridX: 5,  gridY: 11, tint: [89, 167, 62],    sector: 'yield',  sprite: 'beefy' },
  { protocol: 'Yearn',       type: 'office',     gridX: 8,  gridY: 13, tint: [0, 105, 217],    sector: 'yield',  sprite: 'yearn' },
  { protocol: 'Convex',      type: 'commercial', gridX: 11, gridY: 14, tint: [59, 62, 64],     sector: 'yield',  sprite: 'yield_generic' },
  { protocol: 'Plutus',      type: 'office',     gridX: 3,  gridY: 16, tint: [100, 0, 200],    sector: 'yield',  sprite: 'yield_generic' },
  { protocol: 'Aura',        type: 'commercial', gridX: 7,  gridY: 17, tint: [123, 97, 255],   sector: 'yield',  sprite: 'yield_generic' },
  { protocol: 'Contango',    type: 'commercial', gridX: 10, gridY: 18, tint: [255, 223, 0],    sector: 'yield',  sprite: 'yield_generic' },

  // === Bridge District (13-24, 10-19) ===
  { protocol: 'Stargate',    type: 'skyscraper', gridX: 15, gridY: 12, tint: [183, 196, 211],  sector: 'bridge', sprite: 'stargate' },
  { protocol: 'LayerZero',   type: 'landmark',   gridX: 18, gridY: 11, tint: [255, 255, 255],  sector: 'bridge', sprite: 'layerzero', isSponsor: true },
  { protocol: 'Hop',         type: 'office',     gridX: 21, gridY: 13, tint: [199, 126, 255],  sector: 'bridge', sprite: 'hop' },
  { protocol: 'Across',      type: 'commercial', gridX: 14, gridY: 15, tint: [106, 207, 105],  sector: 'bridge', sprite: 'bridge_generic' },
  { protocol: 'Synapse',     type: 'commercial', gridX: 23, gridY: 14, tint: [180, 70, 255],   sector: 'bridge', sprite: 'synapse' },
  { protocol: 'Wormhole',    type: 'office',     gridX: 17, gridY: 17, tint: [0, 198, 255],    sector: 'bridge', sprite: 'wormhole' },
  { protocol: 'Celer',       type: 'commercial', gridX: 20, gridY: 18, tint: [255, 255, 255],  sector: 'bridge', sprite: 'bridge_generic' },
  { protocol: 'Axelar',      type: 'commercial', gridX: 24, gridY: 16, tint: [25, 30, 41],     sector: 'bridge', sprite: 'bridge_generic' },

  // === NFT & Gaming Zone (25-37, 10-19) ===
  { protocol: 'Treasure',    type: 'skyscraper', gridX: 27, gridY: 12, tint: [220, 38, 38],    sector: 'gaming', sprite: 'treasure' },
  { protocol: 'Pirate Nation',type:'office',     gridX: 30, gridY: 11, tint: [59, 130, 246],   sector: 'gaming', sprite: 'gaming_generic' },
  { protocol: 'Xai',         type: 'skyscraper', gridX: 33, gridY: 13, tint: [239, 68, 68],    sector: 'gaming', sprite: 'xai' },
  { protocol: 'Sanko',       type: 'commercial', gridX: 36, gridY: 14, tint: [34, 197, 94],    sector: 'gaming', sprite: 'gaming_generic' },
  { protocol: 'Magic Eden',  type: 'office',     gridX: 28, gridY: 16, tint: [229, 66, 255],   sector: 'gaming', sprite: 'gaming_generic' },
  { protocol: 'Smol Brains', type: 'commercial', gridX: 31, gridY: 17, tint: [147, 51, 234],   sector: 'gaming', sprite: 'gaming_generic' },
  { protocol: 'GAM3S',       type: 'commercial', gridX: 35, gridY: 18, tint: [0, 255, 127],    sector: 'gaming', sprite: 'gaming_generic' },

  // === Infrastructure Hub (38-49, 10-19) ===
  { protocol: 'Chainlink',   type: 'skyscraper', gridX: 40, gridY: 12, tint: [55, 91, 210],    sector: 'infra',  sprite: 'chainlink' },
  { protocol: 'The Graph',   type: 'office',     gridX: 43, gridY: 11, tint: [108, 63, 220],   sector: 'infra',  sprite: 'thegraph' },
  { protocol: 'Livepeer',    type: 'office',     gridX: 46, gridY: 13, tint: [0, 235, 136],    sector: 'infra',  sprite: 'livepeer' },
  { protocol: 'Pyth',        type: 'commercial', gridX: 39, gridY: 15, tint: [110, 69, 226],   sector: 'infra',  sprite: 'pyth' },
  { protocol: 'Safe',        type: 'office',     gridX: 48, gridY: 14, tint: [18, 255, 128],   sector: 'infra',  sprite: 'safe' },
  { protocol: 'Forta',       type: 'commercial', gridX: 42, gridY: 17, tint: [107, 63, 244],   sector: 'infra',  sprite: 'safe' },
  { protocol: 'Orbit',       type: 'landmark',   gridX: 45, gridY: 16, tint: [18, 170, 255],   sector: 'infra',  sprite: 'orbit' },

  // === SPONSOR LANDMARKS — Premium positions ===
  { protocol: 'Alchemy',         type: 'landmark', gridX: 47, gridY: 12, tint: [18, 170, 255],    sector: 'infra',      sprite: 'alchemy',      isSponsor: true },
  { protocol: 'Dune',            type: 'landmark', gridX: 41, gridY: 15, tint: [255, 140, 50],    sector: 'infra',      sprite: 'dune',         isSponsor: true },
  { protocol: 'Robinhood Chain', type: 'landmark', gridX: 12, gridY: 25, tint: [0, 200, 80],      sector: 'rwa',        sprite: 'robinhood',    isSponsor: true },
  { protocol: 'Fhenix',          type: 'landmark', gridX: 46, gridY: 6,  tint: [148, 0, 211],     sector: 'options',    sprite: 'fhenix',       isSponsor: true },

  // === RWA Boulevard (0-24, 20-29) ===
  { protocol: 'Ondo',        type: 'skyscraper', gridX: 3,  gridY: 22, tint: [0, 60, 120],     sector: 'rwa',    sprite: 'ondo' },
  { protocol: 'Spiko',       type: 'office',     gridX: 7,  gridY: 21, tint: [0, 120, 200],    sector: 'rwa',    sprite: 'rwa_generic' },
  { protocol: 'BUIDL',       type: 'skyscraper', gridX: 11, gridY: 23, tint: [0, 0, 0],        sector: 'rwa',    sprite: 'rwa_generic' },
  { protocol: 'OpenEden',    type: 'commercial', gridX: 15, gridY: 24, tint: [0, 200, 100],    sector: 'rwa',    sprite: 'rwa_generic' },
  { protocol: 'Centrifuge',  type: 'office',     gridX: 19, gridY: 22, tint: [207, 179, 0],    sector: 'rwa',    sprite: 'rwa_generic' },
  { protocol: 'Maple',       type: 'commercial', gridX: 22, gridY: 25, tint: [180, 60, 60],    sector: 'lending', sprite: 'lending_generic' },
  { protocol: 'Frax',        type: 'office',     gridX: 5,  gridY: 26, tint: [0, 0, 0],        sector: 'rwa',    sprite: 'frax' },
  { protocol: 'Overnight',   type: 'commercial', gridX: 17, gridY: 27, tint: [28, 76, 246],    sector: 'rwa',    sprite: 'rwa_generic' },

  // === Governance Plaza (25-49, 20-29) ===
  { protocol: 'Arbitrum DAO',type:'landmark',    gridX: 37, gridY: 24, tint: [33, 49, 71],     sector: 'governance', sprite: 'arbitrum_dao' },
  { protocol: 'Tally',       type: 'office',     gridX: 30, gridY: 22, tint: [38, 39, 50],     sector: 'governance', sprite: 'governance_generic' },
  { protocol: 'Snapshot',    type: 'office',     gridX: 34, gridY: 21, tint: [255, 176, 46],   sector: 'governance', sprite: 'snapshot' },
  { protocol: 'Galxe',       type: 'commercial', gridX: 40, gridY: 23, tint: [255, 255, 255],  sector: 'governance', sprite: 'governance_generic' },
  { protocol: 'Sperax',      type: 'commercial', gridX: 27, gridY: 25, tint: [2, 112, 255],    sector: 'governance', sprite: 'governance_generic' },
  { protocol: 'Layer3',      type: 'commercial', gridX: 44, gridY: 26, tint: [155, 89, 182],   sector: 'governance', sprite: 'governance_generic' },

  // === Staking Heights (0-24, 30-39) ===
  { protocol: 'Lido',        type: 'skyscraper', gridX: 3,  gridY: 32, tint: [0, 163, 255],    sector: 'staking', sprite: 'lido' },
  { protocol: 'Rocket Pool', type: 'office',     gridX: 7,  gridY: 31, tint: [255, 122, 45],   sector: 'staking', sprite: 'rocketpool' },
  { protocol: 'Ether.fi',    type: 'office',     gridX: 11, gridY: 33, tint: [120, 90, 255],   sector: 'staking', sprite: 'staking_generic' },
  { protocol: 'Renzo',       type: 'commercial', gridX: 15, gridY: 34, tint: [77, 255, 136],   sector: 'staking', sprite: 'staking_generic' },
  { protocol: 'Kelp',        type: 'commercial', gridX: 19, gridY: 32, tint: [0, 200, 130],    sector: 'staking', sprite: 'staking_generic' },
  { protocol: 'EigenLayer',  type: 'landmark',   gridX: 22, gridY: 35, tint: [22, 30, 72],     sector: 'staking', sprite: 'eigenlayer' },
  { protocol: 'KernelDAO',   type: 'commercial', gridX: 5,  gridY: 36, tint: [244, 196, 48],   sector: 'staking', sprite: 'staking_generic' },

  // === Aggregator Strip (25-49, 30-39) ===
  { protocol: '1inch',       type: 'office',     gridX: 28, gridY: 32, tint: [255, 0, 0],      sector: 'aggregator', sprite: '1inch' },
  { protocol: 'Paraswap',    type: 'commercial', gridX: 32, gridY: 31, tint: [0, 115, 255],    sector: 'aggregator', sprite: 'aggregator_generic' },
  { protocol: 'Odos',        type: 'commercial', gridX: 36, gridY: 33, tint: [138, 43, 226],   sector: 'aggregator', sprite: 'aggregator_generic' },
  { protocol: 'KyberSwap',   type: 'office',     gridX: 40, gridY: 34, tint: [49, 203, 158],   sector: 'aggregator', sprite: 'aggregator_generic' },
  { protocol: 'OpenOcean',   type: 'commercial', gridX: 44, gridY: 32, tint: [0, 119, 255],    sector: 'aggregator', sprite: 'aggregator_generic' },
  { protocol: 'WOOFi',       type: 'commercial', gridX: 30, gridY: 36, tint: [0, 105, 80],     sector: 'aggregator', sprite: 'aggregator_generic' },
  { protocol: 'Bebop',       type: 'commercial', gridX: 47, gridY: 35, tint: [255, 100, 150],  sector: 'aggregator', sprite: 'aggregator_generic' },
  // Note: Remaining null sprites will use procedural fallback rendering
];

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------
let grid = new Array(GRID_COLS * GRID_ROWS).fill(null);
let buildings = [];

// Pedestrian system — tiny people walking between buildings
let pedestrians = [];
const MAX_PEDESTRIANS = 300;

// Vehicle system — cars moving on roads
let vehicles = [];
const MAX_VEHICLES = 60;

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
  for (const n of NEIGHBORHOODS) {
    const { x1, y1, x2, y2 } = n.bounds;
    if (gx >= x1 && gx <= x2 && gy >= y1 && gy <= y2) return n;
  }
  return null;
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

/** Spawn pedestrians proportional to activity. Called each block. */
function updatePedestrians(txCount) {
  // Spawn new pedestrians based on tx volume
  const spawnCount = Math.min(Math.floor(txCount / 10), 20);
  for (let i = 0; i < spawnCount && pedestrians.length < MAX_PEDESTRIANS; i++) {
    // Pick a random building to start from
    if (buildings.length < 2) continue;
    const fromIdx = Math.floor(Math.random() * buildings.length);
    const from = buildings[fromIdx];

    // Pick a different building in the same or adjacent neighborhood as destination
    let to;
    let attempts = 0;
    do {
      to = buildings[Math.floor(Math.random() * buildings.length)];
      attempts++;
    } while (to === from && attempts < 10);

    if (to === from) continue;

    const startPos = worldToScreen(from.gridX, from.gridY);
    const endPos = worldToScreen(to.gridX, to.gridY);
    const dx = endPos.x - startPos.x;
    const dy = endPos.y - startPos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    // Assign a color based on the origin neighborhood
    const neighborhood = getNeighborhoodForCell(from.gridX, from.gridY);
    const color = neighborhood ? neighborhood.color : '#FFFFFF';

    pedestrians.push({
      x: startPos.x,
      y: startPos.y,
      targetX: endPos.x,
      targetY: endPos.y,
      speed: 0.3 + Math.random() * 0.4, // pixels per frame
      progress: 0,
      totalDist: dist,
      color,
      size: 2 + Math.random() * 2,
      spawnTime: Date.now(),
    });
  }

  // Update existing pedestrians
  pedestrians = pedestrians.filter(p => {
    p.progress += p.speed;
    if (p.progress >= p.totalDist) return false; // Arrived, remove

    const t = p.progress / p.totalDist;
    p.x = lerp(p.x, p.targetX, 0.01);
    p.y = lerp(p.y, p.targetY, 0.01);

    // Actually move toward target
    const dx = p.targetX - p.x;
    const dy = p.targetY - p.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    if (d > 1) {
      p.x += (dx / d) * p.speed;
      p.y += (dy / d) * p.speed;
    } else {
      return false; // Close enough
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

/** Spawn vehicles on major "roads" (neighborhood borders) */
function updateVehicles(tps) {
  // Spawn new vehicles based on TPS
  const spawnCount = Math.min(Math.floor(tps / 50), 5);
  for (let i = 0; i < spawnCount && vehicles.length < MAX_VEHICLES; i++) {
    // Vehicles travel along neighborhood borders (horizontal or vertical lines)
    const isHorizontal = Math.random() > 0.5;
    const startGx = isHorizontal ? 0 : Math.floor(Math.random() * GRID_COLS);
    const startGy = isHorizontal ? Math.floor(Math.random() * GRID_ROWS) : 0;
    const endGx = isHorizontal ? GRID_COLS - 1 : startGx;
    const endGy = isHorizontal ? startGy : GRID_ROWS - 1;

    const startPos = worldToScreen(startGx, startGy);
    const endPos = worldToScreen(endGx, endGy);

    vehicles.push({
      x: startPos.x,
      y: startPos.y,
      targetX: endPos.x,
      targetY: endPos.y,
      speed: 0.8 + Math.random() * 0.6,
      color: ['#FF4444', '#44AAFF', '#FFCC00', '#44FF88', '#FF88FF'][Math.floor(Math.random() * 5)],
      size: 3,
      spawnTime: Date.now(),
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
// Init — place protocol buildings
// ---------------------------------------------------------------------------
function initCity() {
  for (const proto of PROTOCOL_BUILDINGS) {
    const building = {
      id: `proto-${proto.protocol}`,
      gridX: proto.gridX,
      gridY: proto.gridY,
      type: proto.type,
      tint: [...proto.tint],
      txCount: 0,
      gasPrice: 0,
      spawnTime: Date.now(),
      isDamaged: false,
      damageTime: null,
      variant: Math.floor(Math.random() * 4),
      protocol: proto.protocol,
      permanent: true,
      activity: 0.1 + Math.random() * 0.3, // Start with some ambient activity
      sector: proto.sector,
      sprite: proto.sprite || null,
      isSponsor: proto.isSponsor || false,
    };

    grid[proto.gridY * GRID_COLS + proto.gridX] = building;
    buildings.push(building);
  }

  cityStats.totalBuildings = buildings.length;
  cityStats.totalProtocols = PROTOCOL_BUILDINGS.length;
  cityStats.neighborhoodStats = getNeighborhoodStats();

  // Seed some initial pedestrians
  for (let i = 0; i < 50; i++) {
    updatePedestrians(100);
  }
}

// ---------------------------------------------------------------------------
// Process a new block
// ---------------------------------------------------------------------------
export function processBlock(blockData) {
  const { blockNumber, transactionCount, gasPrice } = blockData;
  const type = selectBuildingType(transactionCount);
  const tint = getGasTint(gasPrice);

  decayAllActivity();
  updatePedestrians(transactionCount);
  updateVehicles(transactionCount);

  const targetNeighborhood = findNeighborhoodWithMostSpace();
  let cell = findEmptyCell(targetNeighborhood);
  if (!cell) cell = findEmptyCell(null);

  if (!cell) {
    const weakest = findWeakestBuilding(type);
    if (weakest) {
      cell = { gx: weakest.gridX, gy: weakest.gridY };
      buildings = buildings.filter(b => b !== weakest);
      grid[cell.gy * GRID_COLS + cell.gx] = null;
    } else {
      cityStats.totalTxCount += transactionCount;
      cityStats.population = cityStats.totalTxCount * 100;
      return null;
    }
  }

  const neighborhood = getNeighborhoodForCell(cell.gx, cell.gy);
  const sector = neighborhood ? neighborhood.id : null;

  const building = {
    id: blockNumber,
    gridX: cell.gx,
    gridY: cell.gy,
    type,
    tint,
    txCount: transactionCount,
    gasPrice,
    spawnTime: Date.now(),
    isDamaged: false,
    damageTime: null,
    variant: Math.floor(Math.random() * 4),
    protocol: null,
    permanent: false,
    activity: 0,
    sector,
    sprite: null,
  };

  grid[cell.gy * GRID_COLS + cell.gx] = building;
  buildings.push(building);

  cityStats.totalBuildings = buildings.length;
  cityStats.totalTxCount += transactionCount;
  cityStats.population = cityStats.totalTxCount * 100;
  cityStats.neighborhoodStats = getNeighborhoodStats();
  if (transactionCount > cityStats.richestBlockTxs) {
    cityStats.richestBlock = blockNumber;
    cityStats.richestBlockTxs = transactionCount;
  }

  return building;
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
  const undamaged = buildings.filter(b => !b.isDamaged && !b.permanent);
  if (undamaged.length === 0) return null;
  const target = undamaged[Math.floor(Math.random() * undamaged.length)];
  target.isDamaged = true;
  target.damageTime = Date.now();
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
