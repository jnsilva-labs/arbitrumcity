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
// Scale factors are dramatic — skyscrapers should TOWER over the city
export const SIZE_TIERS = {
  tiny:       { spriteScale: 0.5,  gridFootprint: [1, 1], minScore: 0 },
  medium:     { spriteScale: 1.0,  gridFootprint: [1, 1], minScore: 0.10 },
  large:      { spriteScale: 1.8,  gridFootprint: [1, 1], minScore: 0.30 },
  skyscraper: { spriteScale: 2.8,  gridFootprint: [2, 2], minScore: 0.50 },
  mega:       { spriteScale: 4.0,  gridFootprint: [2, 2], minScore: 0.85 },
};

// Sponsor protocols — guaranteed prominence
const SPONSORS = ['Alchemy', 'Dune', 'LayerZero', 'GMX', 'Robinhood Chain', 'Fhenix'];

// Default TVL estimates (millions USD) until live Dune data arrives
// TVL in $M — drives building size. Higher = more massive skyscraper
const DEFAULT_TVL = {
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
const MAX_PEDESTRIANS = 500;

const PED_TYPES = [
  { id: 'business', bodyColor: '#334155', headColor: '#fbbf24', hasHat: false, charType: 'business-person' },
  { id: 'hoodie',   bodyColor: '#7c3aed', headColor: '#fde68a', hasHat: true,  charType: 'developer' },
  { id: 'hardhat',  bodyColor: '#f97316', headColor: '#fde68a', hasHat: true,  charType: 'trader' },
  { id: 'casual',   bodyColor: '#06b6d4', headColor: '#fbbf24', hasHat: false, charType: 'tourist' },
  { id: 'runner',   bodyColor: '#ef4444', headColor: '#fde68a', hasHat: false, charType: 'robot' },
  { id: 'tourist',  bodyColor: '#22c55e', headColor: '#fbbf24', hasHat: true,  charType: 'farmer' },
];

// Vehicle system — cars moving on roads
let vehicles = [];
const MAX_VEHICLES = 120;

// ---------------------------------------------------------------------------
// Boat system — ferry boats on the water representing bridge traffic
// ---------------------------------------------------------------------------
let boats = [];
const MAX_BOATS = 20;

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
  { id: 'sedan',  bodyColor: '#44AAFF', size: 4, speed: [0.8, 1.2] },
  { id: 'taxi',   bodyColor: '#FFCC00', size: 4, speed: [0.6, 0.9] },
  { id: 'van',    bodyColor: '#888888', size: 6, speed: [0.5, 0.8] },
  { id: 'sports', bodyColor: '#FF4444', size: 3, speed: [1.2, 1.8] },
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
      pedType: PED_TYPES[Math.floor(Math.random() * PED_TYPES.length)],
      walkFrame: 0,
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

    const vehType = VEHICLE_TYPES[Math.floor(Math.random() * VEHICLE_TYPES.length)];
    const [minSpd, maxSpd] = vehType.speed;

    vehicles.push({
      x: startPos.x,
      y: startPos.y,
      targetX: endPos.x,
      targetY: endPos.y,
      speed: minSpd + Math.random() * (maxSpd - minSpd),
      color: vehType.bodyColor,
      size: vehType.size,
      spawnTime: Date.now(),
      vehType,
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
  const spawnCount = Math.min(Math.floor(txCount / 20) + 1, 3);
  for (let i = 0; i < spawnCount && boats.length < MAX_BOATS; i++) {
    boats.push(spawnBoat(false));
  }

  // Maintain 2-3 idle boats docked near shore when population is low
  const idleCount = boats.filter(b => b.idle).length;
  const activeCount = boats.filter(b => !b.idle).length;
  if (idleCount < 2 && boats.length < MAX_BOATS) {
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
// Importance scoring & tier assignment
// ---------------------------------------------------------------------------

function calculateImportanceScore(protocolName, isSponsor) {
  const tvl = liveTvlData[protocolName] || DEFAULT_TVL[protocolName] || 10;
  const maxTvl = 2000;  // Scale for the biggest protocols
  const normalizedTvl = Math.min(tvl / maxTvl, 1);

  const txVol = liveTxVolume[protocolName] || 0;
  const maxTx = 500;
  const normalizedTx = Math.min(txVol / maxTx, 1);

  // TVL is the primary driver of building scale
  let score = (normalizedTvl * 0.90) + (normalizedTx * 0.10);

  // Sponsors are ALWAYS mega — they're the hackathon judges
  if (isSponsor) score = Math.max(score, 0.92);
  return Math.min(score, 1);
}

function assignTier(score) {
  if (score >= SIZE_TIERS.mega.minScore) return 'mega';
  if (score >= SIZE_TIERS.skyscraper.minScore) return 'skyscraper';
  if (score >= SIZE_TIERS.large.minScore) return 'large';
  if (score >= SIZE_TIERS.medium.minScore) return 'medium';
  return 'tiny';
}

function recalculateTiers() {
  for (const b of buildings) {
    if (!b.protocol) continue;
    b.importanceScore = calculateImportanceScore(b.protocol, b.isSponsor);
    const newTier = assignTier(b.importanceScore);
    if (newTier !== b.sizeTier) {
      b.sizeTier = newTier;
      b.tierChangeTime = Date.now(); // For growth animation
    }
  }
}

export function getTierConfig(tierName) {
  return SIZE_TIERS[tierName] || SIZE_TIERS.medium;
}

// ---------------------------------------------------------------------------
// Init — place protocol buildings + fill entire grid
// ---------------------------------------------------------------------------
function initCity() {
  // Phase 1: Place all protocol buildings
  for (const proto of PROTOCOL_BUILDINGS) {
    const isSponsor = proto.isSponsor || SPONSORS.includes(proto.protocol);
    const importanceScore = calculateImportanceScore(proto.protocol, isSponsor);
    const sizeTier = assignTier(importanceScore);

    const building = {
      id: `proto-${proto.protocol}`,
      gridX: proto.gridX,
      gridY: proto.gridY,
      type: proto.type,
      tint: [...proto.tint],
      txCount: 0,
      gasPrice: 0,
      spawnTime: Date.now() - Math.random() * 10000, // Stagger for visual variety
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

    grid[proto.gridY * GRID_COLS + proto.gridX] = building;
    buildings.push(building);
  }

  // Buffer zone: reserve 8-neighbor cells around sponsor & skyscraper/mega buildings
  // so filler buildings never crowd or visually block important protocol buildings.
  const reservedCells = new Set();
  const bufferDirs = [
    [-1, -1], [0, -1], [1, -1],
    [-1,  0],          [1,  0],
    [-1,  1], [0,  1], [1,  1],
  ];
  for (const b of buildings) {
    if (b.isSponsor || b.sizeTier === 'skyscraper' || b.sizeTier === 'mega') {
      for (const [dx, dy] of bufferDirs) {
        const rx = b.gridX + dx;
        const ry = b.gridY + dy;
        if (rx >= 0 && rx < GRID_COLS && ry >= 0 && ry < GRID_ROWS) {
          const idx = ry * GRID_COLS + rx;
          if (!grid[idx]) {
            reservedCells.add(idx);
          }
        }
      }
    }
  }

  // Phase 2: Fill ALL remaining empty cells with generic filler buildings
  const tierVariantCounts = { tiny: 8, medium: 6, large: 4, skyscraper: 4 };
  for (let gy = 0; gy < GRID_ROWS; gy++) {
    for (let gx = 0; gx < GRID_COLS; gx++) {
      const cellIdx = gy * GRID_COLS + gx;
      if (grid[cellIdx]) continue; // Already occupied
      if (reservedCells.has(cellIdx)) continue; // Buffer zone — keep clear

      const neighborhood = getNeighborhoodForCell(gx, gy);
      const nColor = neighborhood ? neighborhood.color : '#888888';

      // Parse neighborhood color for tint
      const hexToRgb = (hex) => {
        const r = parseInt(hex.slice(1, 3), 16);
        const g = parseInt(hex.slice(3, 5), 16);
        const b = parseInt(hex.slice(5, 7), 16);
        return [r, g, b];
      };
      const baseTint = hexToRgb(nColor);

      // Vary the tint slightly for visual variety
      const tint = baseTint.map(c => Math.max(0, Math.min(255, c + Math.floor(Math.random() * 40 - 20))));

      // Mixed skyline for depth — some taller filler buildings create realistic city feel
      const roll = Math.random();
      let sizeTier, type;
      if (roll < 0.02) {
        sizeTier = 'skyscraper'; type = 'office';        // 2% — rare tall towers
      } else if (roll < 0.08) {
        sizeTier = 'large'; type = 'office';              // 6% — office towers
      } else if (roll < 0.30) {
        sizeTier = 'medium'; type = 'commercial';         // 22% — mid-rise
      } else {
        sizeTier = 'tiny'; type = 'residential';          // 70% — low-rise base
      }

      // Assign neighborhood sprite based on tier and random variant
      const variantCount = tierVariantCounts[sizeTier] || 8;
      const variantIdx = Math.floor(Math.random() * variantCount);
      const spriteKey = neighborhood ? `${neighborhood.id}_${sizeTier}_${variantIdx}` : null;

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
        activity: Math.random() * 0.15, // Low ambient activity for filler
        sector: neighborhood ? neighborhood.id : null,
        sprite: spriteKey,
        isSponsor: false,
        importanceScore: 0,
        sizeTier,
        buildingStyle: Math.floor(Math.random() * 4), // 0-3 for within-neighborhood variety
      };

      grid[gy * GRID_COLS + gx] = building;
      buildings.push(building);
    }
  }

  cityStats.totalBuildings = buildings.length;
  cityStats.totalProtocols = PROTOCOL_BUILDINGS.length;
  cityStats.neighborhoodStats = getNeighborhoodStats();

  // Seed initial pedestrians (more now since we have a full city)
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
