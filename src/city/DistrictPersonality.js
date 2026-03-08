/**
 * District Personality Engine
 * Each district has unique pedestrian behavior, vehicle types,
 * ambient particles, and lighting character.
 */

// Movement pattern types
export const MOVEMENT = {
  STRAIGHT: 'straight',     // Direct A→B (DeFi, Bridge)
  ERRATIC: 'erratic',       // Random direction changes (Derivatives, Aggregator)
  MEANDERING: 'meandering', // Sinusoidal drift (Yield)
  DELIBERATE: 'deliberate', // Slow with stops (Options, RWA, Governance)
  STATIC: 'static',         // Barely move, "staking" in place (Staking)
};

// Ambient particle types
export const AMBIENT = {
  TICKER_TAPE: 'ticker_tape',
  GOLD_COINS: 'gold_coins',
  PRICE_ARROWS: 'price_arrows',
  CHART_LINES: 'chart_lines',
  LEAVES: 'leaves',
  PORTAL_PULSES: 'portal_pulses',
  SPARKLES: 'sparkles',
  BLUEPRINT: 'blueprint',
  GOLDEN_SHIMMER: 'golden_shimmer',
  SONAR_RINGS: 'sonar_rings',
  DATA_STREAMS: 'data_streams',
  NONE: 'none',
};

export const DISTRICT_PERSONALITY = {
  defi: {
    pedTypes: ['trader'],
    pedTypeFallback: ['business', 'developer'],
    movement: MOVEMENT.STRAIGHT,
    speedMul: 1.4,
    vehicleType: 'sedan',
    vehicleColor: [30, 30, 40],
    vehicleSpeed: 1.4,
    hasVehicles: true,
    crowdMul: 1.5,
    ambient: AMBIENT.TICKER_TAPE,
    ambientColor: [0, 200, 100],
    ambientRate: 8,  // particles per second
    lightR: 18, lightG: 170, lightB: 255,  // cool blue-green
  },
  lending: {
    pedTypes: ['business'],
    pedTypeFallback: ['developer', 'trader'],
    movement: MOVEMENT.DELIBERATE,
    speedMul: 0.9,
    vehicleType: 'sedan',
    vehicleColor: [60, 60, 70],
    vehicleSpeed: 1.0,
    hasVehicles: true,
    crowdMul: 1.0,
    ambient: AMBIENT.GOLD_COINS,
    ambientColor: [218, 165, 32],
    ambientRate: 5,
    lightR: 218, lightG: 165, lightB: 32,  // warm gold
  },
  derivatives: {
    pedTypes: ['trader'],
    pedTypeFallback: ['business', 'robot'],
    movement: MOVEMENT.ERRATIC,
    speedMul: 1.6,
    vehicleType: 'sports',
    vehicleColor: [200, 30, 30],
    vehicleSpeed: 1.8,
    hasVehicles: true,
    crowdMul: 1.2,
    ambient: AMBIENT.PRICE_ARROWS,
    ambientColor: [255, 100, 100],  // dynamic: red or green based on gas direction
    ambientRate: 10,
    lightR: 240, lightG: 240, lightB: 255,  // high contrast white
  },
  options: {
    pedTypes: ['developer'],
    pedTypeFallback: ['business', 'trader'],
    movement: MOVEMENT.DELIBERATE,
    speedMul: 0.7,
    vehicleType: 'sedan',
    vehicleColor: [70, 70, 80],
    vehicleSpeed: 0.9,
    hasVehicles: true,
    crowdMul: 0.9,
    ambient: AMBIENT.CHART_LINES,
    ambientColor: [232, 135, 26],
    ambientRate: 4,
    lightR: 232, lightG: 135, lightB: 26,  // amber
  },
  yield: {
    pedTypes: ['farmer'],
    pedTypeFallback: ['tourist', 'developer'],
    movement: MOVEMENT.MEANDERING,
    speedMul: 0.5,
    vehicleType: null,
    vehicleColor: null,
    vehicleSpeed: 0,
    hasVehicles: false,  // pedestrian-only
    crowdMul: 0.7,
    ambient: AMBIENT.LEAVES,
    ambientColor: [80, 200, 80],
    ambientRate: 6,
    lightR: 80, lightG: 180, lightB: 60,  // soft green
    calmOverride: true,  // ignores gas-driven speed multipliers
  },
  bridge: {
    pedTypes: ['tourist'],
    pedTypeFallback: ['business', 'robot'],
    movement: MOVEMENT.STRAIGHT,
    speedMul: 1.3,
    vehicleType: 'van',
    vehicleColor: [100, 100, 120],
    vehicleSpeed: 1.1,
    hasVehicles: true,
    crowdMul: 1.3,
    ambient: AMBIENT.PORTAL_PULSES,
    ambientColor: [0, 180, 255],
    ambientRate: 3,
    lightR: 0, lightG: 180, lightB: 255,  // electric blue
  },
  gaming: {
    pedTypes: ['robot'],
    pedTypeFallback: ['tourist', 'trader'],
    movement: MOVEMENT.STRAIGHT,
    speedMul: 0.8,
    groupSize: [2, 4],  // spawn in groups
    vehicleType: 'taxi',
    vehicleColor: [255, 100, 200],
    vehicleSpeed: 0.7,
    hasVehicles: true,
    crowdMul: 1.8,
    ambient: AMBIENT.SPARKLES,
    ambientColor: [255, 100, 200],
    ambientRate: 12,
    lightR: 255, lightG: 0, lightB: 122,  // cycling hues (base pink)
    confettiOnWhale: true,
  },
  infra: {
    pedTypes: ['developer'],
    pedTypeFallback: ['robot', 'business'],
    movement: MOVEMENT.STRAIGHT,  // grid-aligned is handled via 90° constraint
    gridAligned: true,  // 90° angles only
    speedMul: 0.9,
    vehicleType: 'van',
    vehicleColor: [120, 130, 140],
    vehicleSpeed: 0.8,
    hasVehicles: true,
    crowdMul: 0.8,
    ambient: AMBIENT.BLUEPRINT,
    ambientColor: [100, 150, 200],
    ambientRate: 2,
    lightR: 157, lightG: 204, lightB: 237,  // industrial white-blue
  },
  rwa: {
    pedTypes: ['business'],
    pedTypeFallback: ['developer', 'trader'],
    movement: MOVEMENT.DELIBERATE,
    speedMul: 0.6,
    vehicleType: 'sedan',
    vehicleColor: [50, 50, 60],
    vehicleSpeed: 0.6,
    hasVehicles: true,
    crowdMul: 1.0,
    ambient: AMBIENT.GOLDEN_SHIMMER,
    ambientColor: [218, 165, 32],
    ambientRate: 5,
    lightR: 218, lightG: 165, lightB: 32,  // warm gold
  },
  governance: {
    pedTypes: ['business'],
    pedTypeFallback: ['developer', 'tourist'],
    movement: MOVEMENT.DELIBERATE,
    speedMul: 0.8,
    vehicleType: 'sedan',
    vehicleColor: [40, 50, 60],
    vehicleSpeed: 0.9,
    hasVehicles: true,
    crowdMul: 0.9,
    ambient: AMBIENT.NONE,
    ambientColor: [33, 49, 71],
    ambientRate: 0,
    lightR: 33, lightG: 49, lightB: 71,  // deep navy
  },
  staking: {
    pedTypes: ['developer'],
    pedTypeFallback: ['robot', 'business'],
    movement: MOVEMENT.STATIC,
    speedMul: 0.2,
    vehicleType: null,
    vehicleColor: null,
    vehicleSpeed: 0,
    hasVehicles: false,  // no vehicles
    crowdMul: 0.3,
    ambient: AMBIENT.SONAR_RINGS,
    ambientColor: [30, 144, 255],
    ambientRate: 2,
    lightR: 30, lightG: 100, lightB: 200,  // deep blue
  },
  aggregator: {
    pedTypes: ['trader'],
    pedTypeFallback: ['developer', 'robot'],
    movement: MOVEMENT.ERRATIC,
    speedMul: 1.5,
    vehicleType: 'sedan',
    vehicleColor: [60, 70, 60],
    vehicleSpeed: 1.3,
    hasVehicles: true,
    crowdMul: 1.1,
    ambient: AMBIENT.DATA_STREAMS,
    ambientColor: [0, 255, 100],
    ambientRate: 6,
    lightR: 0, lightG: 200, lightB: 80,  // matrix green
  },
  social: {
    pedTypes: ['tourist'],
    pedTypeFallback: ['developer', 'business'],
    movement: MOVEMENT.MEANDERING,
    speedMul: 0.9,
    vehicleType: null,
    vehicleColor: [255, 120, 180],
    vehicleSpeed: 0.8,
    hasVehicles: false,
    crowdMul: 1.3,
    ambient: AMBIENT.SPARKLES,
    ambientColor: [255, 100, 180],
    ambientRate: 4,
    lightR: 255, lightG: 120, lightB: 180,  // hot pink
  },
  ai: {
    pedTypes: ['robot'],
    pedTypeFallback: ['developer', 'business'],
    movement: MOVEMENT.STRAIGHT,
    speedMul: 1.2,
    vehicleType: 'sedan',
    vehicleColor: [0, 200, 180],
    vehicleSpeed: 1.1,
    hasVehicles: true,
    crowdMul: 0.8,
    ambient: AMBIENT.DATA_STREAMS,
    ambientColor: [0, 230, 200],
    ambientRate: 8,
    lightR: 0, lightG: 220, lightB: 200,  // teal
  },
  perps: {
    pedTypes: ['trader'],
    pedTypeFallback: ['business', 'developer'],
    movement: MOVEMENT.ERRATIC,
    speedMul: 1.6,
    vehicleType: 'sports',
    vehicleColor: [160, 100, 255],
    vehicleSpeed: 1.5,
    hasVehicles: true,
    crowdMul: 1.2,
    ambient: AMBIENT.TICKER_TAPE,
    ambientColor: [180, 130, 255],
    ambientRate: 7,
    lightR: 160, lightG: 100, lightB: 255,  // purple
  },
};

/**
 * Get the personality config for a given neighborhood ID.
 * Falls back to DeFi defaults if not found.
 */
export function getPersonality(neighborhoodId) {
  return DISTRICT_PERSONALITY[neighborhoodId] || DISTRICT_PERSONALITY.defi;
}
