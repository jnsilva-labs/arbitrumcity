import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import p5 from 'p5';
import {
  TILE_W, TILE_H, BUILDING_HEIGHTS, getGridSize,
  NEIGHBORHOODS, getNeighborhoodForCell, worldToScreen,
  getPedestrians, getVehicles, getBoats, SIZE_TIERS,
  NEIGHBORHOOD_STYLES, isSidewalkCell, NEIGHBORHOOD_LANDMARKS,
  ROAD_ROWS, ROAD_COLS, isArterialCell, isRoadCell,
  tickDynamicLayer, getAllBuildingActivity,
  CHAIN_ISLANDS, CELL, getCellType,
  CITY_ORIGIN_X, CITY_ORIGIN_Y, CITY_COLS, CITY_ROWS,
  GRID_COLS, GRID_ROWS, isWaterCell,
  NEIGHBORHOOD_ATTRACTIONS,
} from '../city/CityEngine';
import { getPersonality } from '../city/DistrictPersonality';
import { DayNightSystem, PHASES } from '../city/DayNightSystem';

// Pre-computed sector → [r,g,b] color map (avoids per-frame NEIGHBORHOODS scan)
const SECTOR_COLORS = {};
for (const n of NEIGHBORHOODS) {
  const hex = n.color || '#12AAFF';
  SECTOR_COLORS[n.id] = [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
}
import {
  getLampPositions, computeLampPositions,
  LAMP_LIGHT_COLOR, LAMP_LIGHT_RADIUS_X, LAMP_LIGHT_RADIUS_Y,
} from '../city/StreetLamps';
import { getVehicleRoutes } from '../city/VehicleRoutes';

// ── Gas price to glow color temperature ──
function gasToGlowColor(gasPrice) {
  if (gasPrice < 0.02) return { r: 40, g: 120, b: 255 };       // cool blue
  if (gasPrice < 0.05) return { r: 200, g: 200, b: 220 };      // neutral white
  if (gasPrice < 0.1)  return { r: 255, g: 200, b: 80 };       // warm gold
  return { r: 255, g: 120, b: 40 };                              // hot orange-red
}

// ── Character sprite types (Pixel Lab) ──
const CHARACTER_TYPES = ['business-person', 'developer', 'trader', 'tourist', 'robot', 'farmer'];
const WALK_DIRECTIONS = ['south', 'south-west', 'west', 'north-west', 'north', 'north-east', 'east', 'south-east'];
const WALK_FRAME_COUNT = 6;

// ── Environment object definitions (Pixel Lab) ──
const ENV_OBJECTS = [
  { id: 'oak-tree', file: 'oak-tree.png', w: 48, h: 64 },
  { id: 'pine-tree', file: 'pine-tree.png', w: 48, h: 64 },
  { id: 'cherry-blossom', file: 'cherry-blossom.png', w: 48, h: 48 },
  { id: 'street-lamp', file: 'street-lamp.png', w: 32, h: 48 },
  { id: 'bench', file: 'bench.png', w: 32, h: 32 },
  { id: 'food-cart', file: 'food-cart.png', w: 48, h: 48 },
];

// Tree sprites for deterministic selection
const TREE_SPRITES = ['oak-tree', 'pine-tree', 'cherry-blossom'];

// ── Protocol Sprite Loader ──────────────────────────────────────────
// Each protocol building has a `sprite` key in CityEngine.
// We attempt to load `/assets/buildings/iso_{key}.png`.
// Falls back to procedural rendering if sprite not found.
function buildSpriteMap() {
  const knownSprites = [
    'uniswap', 'camelot', 'sushiswap', 'curve', 'balancer',
    'aave', 'compound', 'radiant',
    'gmx', 'gains', 'vertex',
    'stryke', 'jones', 'premia',
    'pendle', 'beefy',
    'stargate', 'layerzero', 'hop', 'synapse',
    'treasure',
    'chainlink', 'thegraph', 'pyth',
    'lido', 'rocketpool',
    'arbitrum_dao',
    'trader_joe', 'xai', 'eigenlayer', 'ondo', '1inch',
    'ramses', 'pancakeswap', 'morpho', 'silo',
    // Batch 4 unique sprites
    'yearn', 'wormhole', 'livepeer', 'safe', 'synthetix', 'frax', 'orbit', 'snapshot',
    // Sponsor landmarks
    'alchemy', 'dune', 'robinhood', 'fhenix',
    // ── All-unique protocol sprites (Session 4-5) ──
    // DeFi
    'chronos', 'dydx', 'hyperliquid',
    // Lending
    'fluid', 'lodestar', 'abracadabra', 'euler', 'maple',
    // Derivatives
    'orderly', 'mux', 'vela', 'hmx', 'lyra',
    // Options
    'hegic', 'kwenta', 'rage_trade', 'aevo', 'mycelium',
    // Yield
    'y2k', 'umami', 'overnight', 'contango',
    // Bridge
    'celer', 'axelar', 'debridge', 'orbiter',
    // Gaming
    'pirate_nation', 'magic_eden', 'sanko', 'smol_brains', 'gam3s',
    // Infra
    'gelato', 'forta',
    // RWA
    'openeden', 'buidl', 'spiko', 'tether', 'circle_sky', 'ethena_sky', 'ondo',
    // Governance
    'tally', 'gitcoin', 'ens_sky', 'poap',
    // Staking
    'stakewise', 'kelp', 'puffer', 'renzo', 'etherfi', 'swell', 'ankr', 'mantle_lsp', 'convex_sky',
    // Aggregator
    'odos', 'kyberswap', 'matcha', 'paraswap', 'openocean', 'dodo', 'cow_protocol',
    'lifi', 'zapper', 'dolomite', 'bebop', 'socket', 'buffer',
    // Social
    'farcaster_sky', 'lens_sky', 'galxe', 'layer3', 'collab_land',
    'degenscore', 'mask', 'mirror', 'debank', 'guild',
    // AI
    'chainlink_ai', 'nansen', 'arkham', 'token_terminal', 'parsec',
    'messari', 'flipside', 'drift', 'defillama',
    // Perps
    'level', 'woofi', 'cap_finance', 'rysk', 'ostium',
    'sperax', 'kerneldao', 'centrifuge', 'plutus', 'aura',
    // Skyscraper tier (_sky suffix sprites — 48×48 variants)
    'across_sky',
    'aave_sky', 'arbitrum_dao_sky', 'camelot_sky', 'chainlink_sky',
    'compound_sky', 'dydx_sky', 'eigenlayer_sky', 'hyperliquid_sky',
    'lido_sky', 'pendle_sky', 'stargate_sky', 'uniswap_sky',
    // Mega variants (64×64 — sponsor close-up views)
    'alchemy_mega', 'dune_mega', 'fhenix_mega', 'gmx_mega',
    'layerzero_mega', 'robinhood_mega',
    // Generic category sprites (kept for filler fallback)
    'bridge_generic', 'derivatives_generic', 'options_generic', 'governance_generic',
    'lending_generic', 'yield_generic', 'staking_generic', 'gaming_generic',
    'rwa_generic', 'aggregator_generic',
    // Themed neighborhood landmarks (PixelLab generated)
    'gaming_themed_arcade', 'defi_themed_skyscraper', 'infra_themed_datacenter',
    'governance_themed_capitol', 'staking_themed_vault',
    'yield_themed_garden', 'bridge_themed_harbor', 'derivatives_themed_exchange',
    'lending_themed_bank', 'rwa_themed_treasury',
  ];
  const map = {};
  for (const key of knownSprites) {
    map[key] = `/assets/buildings/iso_${key}.png`;
  }
  // Neighborhood-specific building sprites (generated)
  const neighborhoods = ['defi', 'lending', 'derivatives', 'options', 'yield', 'bridge', 'gaming', 'infra', 'rwa', 'governance', 'staking', 'aggregator'];
  // Neighborhoods without their own sprite files — map to visually similar districts
  const neighborhoodAlias = { perps: 'derivatives', social: 'governance', ai: 'infra' };
  const allNeighborhoods = [...neighborhoods, ...Object.keys(neighborhoodAlias)];
  const tierVariants = { tiny: 8, medium: 6, large: 4, skyscraper: 4 };
  for (const nid of allNeighborhoods) {
    const spriteNid = neighborhoodAlias[nid] || nid; // Use alias for file path if no own sprites
    for (const [tier, count] of Object.entries(tierVariants)) {
      for (let v = 0; v < count; v++) {
        const key = `${nid}_${tier}_${v}`;
        map[key] = `/assets/buildings/iso_${spriteNid}_${tier}_${v}.png`;
      }
    }
    // Mega tier reuses skyscraper sprites (rendered at larger scale)
    for (let v = 0; v < 4; v++) {
      map[`${nid}_mega_${v}`] = `/assets/buildings/iso_${spriteNid}_skyscraper_${v}.png`;
    }
  }
  // Environment sprites
  for (let v = 0; v < 4; v++) map[`park_${v}`] = `/assets/buildings/iso_park_${v}.png`;
  for (let v = 0; v < 2; v++) map[`streetlamp_${v}`] = `/assets/buildings/iso_streetlamp_${v}.png`;

  // ── Neighborhood attraction sprites (landmarks, props, trees) ──
  const attractionKeys = [
    // Landmarks (15)
    'defi_landmark_fountain', 'lending_landmark_bank', 'derivatives_landmark_pit',
    'options_landmark_pavilion', 'yield_landmark_greenhouse', 'bridge_landmark_lighthouse',
    'gaming_landmark_arcade', 'infra_landmark_server', 'rwa_landmark_courthouse',
    'governance_landmark_hall', 'staking_landmark_vault', 'aggregator_landmark_bazaar',
    'social_landmark_amphitheater', 'ai_landmark_lab', 'perps_landmark_colosseum',
    // Props (38)
    'defi_prop_terminal', 'defi_prop_sculpture',
    'lending_prop_atm', 'lending_prop_vault',
    'derivatives_prop_meter', 'derivatives_prop_alarm',
    'options_prop_vane', 'options_prop_board',
    'yield_prop_basket', 'yield_prop_compost', 'yield_prop_watering',
    'bridge_prop_anchor', 'bridge_prop_crates', 'bridge_prop_buoy',
    'gaming_prop_cabinet', 'gaming_prop_joystick', 'gaming_prop_easel',
    'infra_prop_dish', 'infra_prop_junction', 'infra_prop_cooling',
    'rwa_prop_deed', 'rwa_prop_gold',
    'governance_prop_ballot', 'governance_prop_podium', 'governance_prop_flag',
    'staking_prop_chest', 'staking_prop_epoch',
    'aggregator_prop_comparison', 'aggregator_prop_signpost',
    'social_prop_bubble', 'social_prop_board', 'social_prop_selfie',
    'ai_prop_robot', 'ai_prop_hologram', 'ai_prop_crystal',
    'perps_prop_bell', 'perps_prop_gauge', 'perps_prop_ticker',
    // Trees (15)
    'defi_tree_holographic', 'lending_tree_hedge', 'derivatives_tree_candle',
    'options_tree_bonsai', 'yield_tree_fruit', 'bridge_tree_driftwood',
    'gaming_tree_neon_palm', 'infra_tree_circuit', 'rwa_tree_oak',
    'governance_tree_olive', 'staking_tree_crystal', 'aggregator_tree_lantern',
    'social_tree_cherry', 'ai_tree_binary', 'perps_tree_flame',
  ];
  for (const key of attractionKeys) {
    map[key] = `/assets/buildings/iso_${key}.png`;
  }

  // ── Character walk animation sprites (Pixel Lab) ──
  for (const charType of CHARACTER_TYPES) {
    for (let d = 0; d < WALK_DIRECTIONS.length; d++) {
      for (let f = 0; f < WALK_FRAME_COUNT; f++) {
        const key = `char_${charType}_${d}_${f}`;
        map[key] = `/assets/characters/${charType}/animations/walk/${WALK_DIRECTIONS[d]}/frame_00${f}.png`;
      }
    }
  }

  // ── Environment object sprites (Pixel Lab) ──
  for (const obj of ENV_OBJECTS) {
    map[`env_${obj.id}`] = `/assets/environment/${obj.file}`;
  }

  // ── Vehicle directional sprites (8 directions each) ──
  const vehSpriteTypes = ['taxi', 'sedan', 'van', 'sports', 'bus'];
  const dirSuffixes = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
  for (const type of vehSpriteTypes) {
    for (const dir of dirSuffixes) {
      map[`veh_${type}_${dir}`] = `/assets/vehicles/${type}_${dir}.png`;
    }
  }
  // Legacy single-sprite fallbacks
  map['veh_sedan'] = '/assets/vehicles/sedan.png';
  map['veh_taxi'] = '/assets/vehicles/taxi.png';
  map['veh_van'] = '/assets/vehicles/van.png';

  // ── Boat directional sprites (8 directions each) ──
  const boatSpriteTypes = ['cargo', 'speedboat'];
  for (const type of boatSpriteTypes) {
    for (const dir of dirSuffixes) {
      map[`boat_${type}_${dir}`] = `/assets/boats/${type}_${dir}.png`;
    }
  }
  // Legacy single-sprite fallbacks
  map['boat_ferry'] = '/assets/boats/ferry.png';
  map['boat_bridge'] = '/assets/boats/bridge.png';

  // ── Weather overlay sprites (PixelLab pixel art) ──
  map['weather_fog'] = '/assets/weather/fog_cloud.png';
  map['weather_sun'] = '/assets/weather/sun.png';
  map['weather_storm'] = '/assets/weather/storm_cloud.png';

  // ── Water tile sprites (PixelLab — 4 variants × 4 animation frames) ──
  const waterVariants = ['deep', 'mid', 'shallow', 'foam'];
  for (const variant of waterVariants) {
    for (let f = 0; f < 4; f++) {
      map[`water/${variant}_${f}`] = `/assets/water/${variant}_${f}.png`;
    }
  }

  // ── Coastline tile sprites (PixelLab) ──
  map['coast/dock_wood'] = '/assets/coast/dock_wood.png';
  map['coast/dock_stone'] = '/assets/coast/dock_stone.png';
  map['coast/beach_sand'] = '/assets/coast/beach_sand.png';
  map['coast/shore_rock'] = '/assets/coast/shore_rock.png';

  // ── Chain island sprites (PixelLab) ──
  map['islands/eth'] = '/assets/islands/eth_island.png';
  map['islands/base'] = '/assets/islands/base_island.png';
  map['islands/op'] = '/assets/islands/op_island.png';
  map['islands/poly'] = '/assets/islands/poly_island.png';

  return map;
}

const SPRITE_PATHS = buildSpriteMap();

/**
 * Map a screen-space movement vector (dx, dy) to one of 8 direction indices.
 * Index mapping: 0=south, 1=south-west, 2=west, 3=north-west,
 *                4=north, 5=north-east, 6=east, 7=south-east
 */
function movementToDirectionIndex(dx, dy) {
  const angle = Math.atan2(dy, dx); // range: -PI to PI
  // atan2: right=0, down=PI/2, left=PI/-PI, up=-PI/2
  // Map: east(0)=6, south-east(PI/4)=7, south(PI/2)=0, south-west(3PI/4)=1,
  //       west(PI)=2, north-west(-3PI/4)=3, north(-PI/2)=4, north-east(-PI/4)=5
  // Shift angle so south (PI/2) maps to index 0
  const shifted = angle - Math.PI / 2; // south=0, east=-PI/2, north=-PI, west=PI/2
  const normalized = ((shifted % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI); // 0 to 2PI
  const index = Math.round(normalized / (Math.PI / 4)) % 8;
  return index;
}

/**
 * Map a movement vector (nx, ny) to a compass direction suffix for sprite lookup.
 * Returns: 'n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'
 */
const _DIR_SUFFIXES_8 = ['e', 'se', 's', 'sw', 'w', 'nw', 'n', 'ne'];
function getDirectionSuffix(nx, ny) {
  const angle = Math.atan2(ny, nx);
  const norm = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const idx = Math.round(norm / (Math.PI / 4)) % 8;
  return _DIR_SUFFIXES_8[idx];
}

// ── Neighborhood ground tint (stronger, more saturated colors) ─────
const NEIGHBORHOOD_TINT = {
  defi:        [30, 120, 255],
  lending:     [170, 60, 220],
  derivatives: [240, 200, 50],
  options:     [240, 40, 60],
  yield:       [50, 220, 100],
  bridge:      [0, 220, 255],
  gaming:      [240, 20, 130],
  infra:       [100, 180, 230],
  rwa:         [230, 190, 50],
  governance:  [50, 70, 110],
  staking:     [80, 170, 255],
  aggregator:  [255, 160, 100],
  social:      [255, 120, 190],
  ai:          [50, 230, 210],
  perps:       [190, 150, 255],
};

// Road border rows/cols — imported from CityEngine (single source of truth)

// Pre-parsed neighborhood colors (avoids hex parsing per frame)
const NEIGHBORHOOD_RGB = {};
for (const n of NEIGHBORHOODS) {
  NEIGHBORHOOD_RGB[n.id] = [
    parseInt(n.color.slice(1, 3), 16),
    parseInt(n.color.slice(3, 5), 16),
    parseInt(n.color.slice(5, 7), 16),
  ];
}

// Hex color cache to avoid per-frame parseInt
const _hexCache = {};
function hexRgb(hex) {
  if (_hexCache[hex]) return _hexCache[hex];
  const rgb = [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ];
  _hexCache[hex] = rgb;
  return rgb;
}

// ── Isometric Diamond ───────────────────────────────────────────────
function drawIsoDiamond(p, cx, cy, w, h, fillColor, strokeColor) {
  p.fill(fillColor[0], fillColor[1], fillColor[2], fillColor[3] ?? 255);
  if (strokeColor) {
    p.stroke(strokeColor[0], strokeColor[1], strokeColor[2], strokeColor[3] ?? 255);
    p.strokeWeight(0.5);
  } else {
    p.noStroke();
  }
  p.beginShape();
  p.vertex(cx, cy - h / 2);
  p.vertex(cx + w / 2, cy);
  p.vertex(cx, cy + h / 2);
  p.vertex(cx - w / 2, cy);
  p.endShape(p.CLOSE);
  p.noStroke();
}

// ── Isometric Box (procedural building fallback) ────────────────────
function drawIsoBox(p, cx, cy, bh, tint, activity, windowMul, neighborhoodId, buildingStyle) {
  const hw = TILE_W / 2;
  const hh = TILE_H / 2;
  const boost = (activity || 0) * 40;
  const style = (neighborhoodId && NEIGHBORHOOD_STYLES[neighborhoodId]) || {};
  const variant = buildingStyle || 0;

  // Neighborhood-influenced color mixing — each district has a unique feel
  const lr = Math.min(255, tint[0] * 0.12 + 12 + boost);
  const lg = Math.min(255, tint[1] * 0.12 + 16 + boost);
  const lb = Math.min(255, tint[2] * 0.12 + 30 + boost);

  const rr = Math.min(255, tint[0] * 0.08 + 8 + boost * 0.6);
  const rg = Math.min(255, tint[1] * 0.08 + 11 + boost * 0.6);
  const rb = Math.min(255, tint[2] * 0.08 + 22 + boost * 0.6);

  const tr = Math.min(255, tint[0] * 0.15 + 16 + boost);
  const tg = Math.min(255, tint[1] * 0.15 + 20 + boost);
  const tb = Math.min(255, tint[2] * 0.15 + 38 + boost);

  p.noStroke();

  // Width variation based on variant — some buildings are narrower, creating silhouette variety
  const widthMod = [1.0, 0.75, 0.85, 0.65][variant];
  const adjHW = hw * widthMod;

  // Left face
  p.fill(lr, lg, lb);
  p.beginShape();
  p.vertex(cx - adjHW, cy);
  p.vertex(cx, cy + hh * widthMod);
  p.vertex(cx, cy + hh * widthMod - bh);
  p.vertex(cx - adjHW, cy - bh);
  p.endShape(p.CLOSE);

  // Right face
  p.fill(rr, rg, rb);
  p.beginShape();
  p.vertex(cx, cy + hh * widthMod);
  p.vertex(cx + adjHW, cy);
  p.vertex(cx + adjHW, cy - bh);
  p.vertex(cx, cy + hh * widthMod - bh);
  p.endShape(p.CLOSE);

  // Top face
  p.fill(tr, tg, tb);
  p.beginShape();
  p.vertex(cx, cy - hh * widthMod - bh);
  p.vertex(cx + adjHW, cy - bh);
  p.vertex(cx, cy + hh * widthMod - bh);
  p.vertex(cx - adjHW, cy - bh);
  p.endShape(p.CLOSE);

  // ── Roof decoration based on neighborhood style ──
  const roofStyle = style.roofStyle || 'flat';

  if (roofStyle === 'pointed' && bh > 20) {
    // Pointed spire on top
    p.fill(tint[0] * 0.3, tint[1] * 0.3, tint[2] * 0.3, 200);
    p.triangle(
      cx, cy - hh * widthMod - bh - 12,
      cx - 4, cy - hh * widthMod - bh + 2,
      cx + 4, cy - hh * widthMod - bh + 2
    );
  } else if (roofStyle === 'antenna' && bh > 20) {
    // Antenna/tower on top
    p.stroke(tint[0], tint[1], tint[2], 120);
    p.strokeWeight(1);
    p.line(cx, cy - hh * widthMod - bh, cx, cy - hh * widthMod - bh - 10);
    // Blinking light
    const blink = Math.sin(Date.now() * 0.005 + cx) > 0.3;
    if (blink) {
      p.noStroke();
      p.fill(255, 50, 50, 200);
      p.ellipse(cx, cy - hh * widthMod - bh - 10, 2, 2);
    }
    p.noStroke();
  } else if (roofStyle === 'dome' && bh > 20) {
    // Dome on top
    p.fill(tint[0] * 0.2 + 20, tint[1] * 0.2 + 20, tint[2] * 0.2 + 40, 180);
    p.arc(cx, cy - hh * widthMod - bh + 2, adjHW * 1.2, 10, p.PI, p.TWO_PI);
  } else if (roofStyle === 'garden' && bh > 15) {
    // Green rooftop garden
    p.fill(30, 120 + Math.random() * 30, 40, 180);
    p.beginShape();
    p.vertex(cx, cy - hh * widthMod - bh);
    p.vertex(cx + adjHW * 0.8, cy - bh + 1);
    p.vertex(cx, cy + hh * widthMod - bh);
    p.vertex(cx - adjHW * 0.8, cy - bh + 1);
    p.endShape(p.CLOSE);
  } else if (roofStyle === 'neon') {
    // Neon edge glow on top
    p.stroke(tint[0], tint[1], tint[2], 150 + boost * 2);
    p.strokeWeight(1);
    p.line(cx - adjHW, cy - bh, cx, cy - hh * widthMod - bh);
    p.line(cx, cy - hh * widthMod - bh, cx + adjHW, cy - bh);
    p.noStroke();
  }

  // Edge highlights
  p.stroke(tint[0], tint[1], tint[2], 35 + boost * 1.5);
  p.strokeWeight(1);
  p.line(cx - adjHW, cy, cx - adjHW, cy - bh);
  p.line(cx + adjHW, cy, cx + adjHW, cy - bh);
  p.line(cx, cy + hh * widthMod, cx, cy + hh * widthMod - bh);
  p.noStroke();

  // ── Windows — density and style vary by neighborhood ──
  const wm = windowMul ?? 1;
  const windowRows = Math.max(1, Math.floor(bh / 14));
  const glowAlpha = (100 + boost * 3) * wm;
  const density = style.windowDensity || 'medium';

  // Window arrangement varies by density
  const windowCols = density === 'high' ? 3 : density === 'low' ? 1 : 2;

  for (let i = 0; i < windowRows; i++) {
    const wy = cy + hh * widthMod - bh + 6 + i * 12;
    if (wy > cy + hh * widthMod - 6) break;

    // Left face windows
    for (let w = 0; w < windowCols; w++) {
      const wx = cx - adjHW + 6 + w * 10;
      if (wx < cx - 2) {
        p.fill(tint[0], tint[1], tint[2], glowAlpha * (0.7 + Math.sin(i * 2.3 + w * 1.7) * 0.3));
        p.rect(wx, wy, 3, 2);
      }
    }

    // Right face windows
    for (let w = 0; w < windowCols; w++) {
      const wx = cx + 4 + w * 10;
      if (wx < cx + adjHW - 4) {
        p.fill(tint[0], tint[1], tint[2], glowAlpha * 0.7 * (0.6 + Math.sin(i * 1.9 + w * 2.1) * 0.4));
        p.rect(wx, wy, 3, 2);
      }
    }
  }

  // ── Accent glow for high-tech neighborhoods ──
  if (style.accentGlow && activity > 0.1) {
    p.fill(tint[0], tint[1], tint[2], activity * 25);
    p.noStroke();
    p.ellipse(cx, cy - bh * 0.3, adjHW * 2, hh * 2);
  }
}

// ── Sponsor-Specific Visual Effects ─────────────────────────────────
function drawSponsorEffects(p, building, pos, bh, tierScale, fc, dn, zoomScale, blockData, tokenPrices) {
  // Sponsor effects always visible — they're the main attraction
  // Scale detail level with zoom: full effects at 0.3+, simplified below
  const protocol = building.protocol;
  const cx = pos.x;
  const cy = pos.y;
  const h = bh * tierScale;

  if (protocol === 'Alchemy') {
    // Power plant — MASSIVE energy streams flowing outward + data pipeline
    const scale = tierScale;

    // ── Core reactor glow (pulsing blue orb) ──
    const reactorY = cy - h * 0.5;
    const reactorPulse = 0.7 + Math.sin(fc * 0.04) * 0.3;
    // Outer energy field
    p.fill(18, 170, 255, reactorPulse * 20);
    p.noStroke();
    p.ellipse(cx, reactorY, 60 * scale, 36 * scale);
    // Inner core
    p.fill(18, 170, 255, reactorPulse * 50);
    p.ellipse(cx, reactorY, 30 * scale, 18 * scale);
    // Bright center
    p.fill(100, 200, 255, reactorPulse * 120);
    p.ellipse(cx, reactorY, 8 * scale, 5 * scale);

    // ── 8 energy streams radiating outward ──
    const streamCount = 8;
    for (let i = 0; i < streamCount; i++) {
      const angle = (fc * 0.02 + i * Math.PI * 2 / streamCount) % (Math.PI * 2);
      const maxDist = (25 + Math.sin(fc * 0.05 + i) * 10) * scale;

      // Stream line (energy flowing out from core)
      const endX = cx + Math.cos(angle) * maxDist;
      const endY = reactorY + Math.sin(angle) * maxDist * 0.5;
      p.stroke(18, 170, 255, 60);
      p.strokeWeight(1);
      p.line(cx, reactorY, endX, endY);
      p.noStroke();

      // Energy particle at stream end
      const alpha = 150 + Math.sin(fc * 0.1 + i * 2) * 80;
      p.fill(18, 170, 255, alpha);
      p.ellipse(endX, endY, 3 * scale, 3 * scale);

      // Trailing pulse traveling along stream
      const pulseT = (fc * 0.03 + i * 0.4) % 1;
      const px = cx + (endX - cx) * pulseT;
      const py = reactorY + (endY - reactorY) * pulseT;
      p.fill(100, 220, 255, alpha * (1 - pulseT));
      p.ellipse(px, py, 2, 2);
    }

    // ── API call counter display ──
    const counterY = cy - h * 0.8;
    const txCount = blockData?.transactionCount || 0;
    const rpcPerSec = Math.max(100, txCount * 4 + Math.floor(Math.random() * 50));
    p.fill(0, 10, 30, 200);
    p.noStroke();
    p.rect(cx - 18 * scale, counterY - 4 * scale, 36 * scale, 8 * scale, 1);
    p.fill(18, 170, 255, 200);
    p.textFont('monospace');
    p.textSize(Math.max(4, 3.5 * scale));
    p.textAlign(p.CENTER, p.CENTER);
    p.text(`${rpcPerSec} RPC/s`, cx, counterY);

    // ── Orbiting data nodes ──
    for (let i = 0; i < 4; i++) {
      const orbitAngle = fc * 0.025 + i * Math.PI / 2;
      const orbitR = 18 * scale;
      const ox = cx + Math.cos(orbitAngle) * orbitR;
      const oy = reactorY + Math.sin(orbitAngle) * orbitR * 0.5;
      p.fill(18, 170, 255, 180);
      p.noStroke();
      p.rect(ox - 1.5, oy - 1.5, 3, 3); // Square data blocks
      // Connect to core
      p.stroke(18, 170, 255, 40);
      p.strokeWeight(0.5);
      p.line(cx, reactorY, ox, oy);
      p.noStroke();
    }
  }

  else if (protocol === 'Dune') {
    // Observatory — FULL analytics dashboard + rotating satellite dish + data rings
    const scale = tierScale;

    // ── Rotating satellite dish on roof ──
    const dishCx = cx;
    const dishCy = cy - h - 5 * scale;
    const dishAngle = fc * 0.03;
    const dishLen = 14 * scale;
    // Dish arm
    p.stroke(255, 140, 50, 220);
    p.strokeWeight(2);
    p.line(dishCx, dishCy, dishCx + Math.cos(dishAngle) * dishLen, dishCy + Math.sin(dishAngle) * dishLen * 0.5);
    p.noStroke();
    // Dish tip glow
    const tipX = dishCx + Math.cos(dishAngle) * dishLen;
    const tipY = dishCy + Math.sin(dishAngle) * dishLen * 0.5;
    p.fill(255, 180, 80, 200);
    p.ellipse(tipX, tipY, 3, 3);

    // ── Signal pulse rings emanating from dish ──
    for (let r = 0; r < 4; r++) {
      const ringR = ((fc * 0.5 + r * 18) % 70) * scale;
      const ringAlpha = Math.max(0, 130 - ringR * 2);
      p.noFill();
      p.stroke(255, 140, 50, ringAlpha);
      p.strokeWeight(1);
      p.ellipse(dishCx, dishCy, ringR * 2, ringR);
      p.noStroke();
    }

    // ── Analytics dashboard panel ──
    const panelW = 44 * scale;
    const panelH = 16 * scale;
    const panelY = cy - h * 0.55;
    // Panel background
    p.fill(10, 5, 0, 220);
    p.stroke(255, 140, 50, 60);
    p.strokeWeight(1);
    p.rect(cx - panelW / 2, panelY - panelH / 2, panelW, panelH, 1);
    p.noStroke();

    // Mini bar chart (5 bars showing "query results")
    const chartX = cx - panelW / 2 + 3 * scale;
    const chartBottom = panelY + panelH / 2 - 2 * scale;
    for (let i = 0; i < 5; i++) {
      const barH = (3 + Math.abs(Math.sin(fc * 0.04 + i * 1.3)) * 8) * scale;
      const barW = 3 * scale;
      const bx = chartX + i * (barW + 1.5 * scale);
      p.fill(255, 140 + i * 15, 50, 200);
      p.rect(bx, chartBottom - barH, barW, barH);
    }

    // "QUERIES" label
    p.fill(255, 140, 50, 180);
    p.textFont('monospace');
    p.textSize(Math.max(3, 2.5 * scale));
    p.textAlign(p.LEFT, p.TOP);
    p.text('QUERIES', cx - panelW / 2 + 2, panelY - panelH / 2 + 1);

    // Query count
    const queries = 42000 + Math.floor(Math.sin(fc * 0.015) * 5000);
    p.textAlign(p.RIGHT, p.TOP);
    p.text(`${(queries / 1000).toFixed(0)}K`, cx + panelW / 2 - 2, panelY - panelH / 2 + 1);
    p.textAlign(p.CENTER, p.CENTER); // Reset

    // ── Data stream lines flowing into building ──
    for (let i = 0; i < 3; i++) {
      const streamPhase = (fc * 0.02 + i * 2.1) % 1;
      const startX = cx + (i - 1) * 30 * scale;
      const startY = cy - h * 1.2 - 10;
      const endX = cx;
      const endY = cy - h * 0.7;
      const sx = startX + (endX - startX) * streamPhase;
      const sy = startY + (endY - startY) * streamPhase;
      p.fill(255, 140, 50, 160 * (1 - streamPhase));
      p.noStroke();
      p.ellipse(sx, sy, 2, 2);
      // Faint line
      p.stroke(255, 140, 50, 20);
      p.strokeWeight(0.5);
      p.line(startX, startY, endX, endY);
      p.noStroke();
    }

    // ── Ambient orange glow ──
    p.fill(255, 140, 50, 15 + Math.sin(fc * 0.03) * 8);
    p.noStroke();
    p.ellipse(cx, cy - h * 0.4, 50 * scale, 30 * scale);
  }

  else if (protocol === 'LayerZero') {
    // Cross-chain bridge — MULTI-BEAM portal with chain destinations
    const scale = tierScale;
    const hubY = cy - h * 0.4;

    // ── Central portal ring (spinning) ──
    const portalPulse = 0.6 + Math.sin(fc * 0.04) * 0.4;
    p.noFill();
    p.stroke(255, 255, 255, portalPulse * 120);
    p.strokeWeight(2);
    p.ellipse(cx, hubY, 16 * scale, 10 * scale);
    p.stroke(200, 220, 255, portalPulse * 60);
    p.strokeWeight(1);
    p.ellipse(cx, hubY, 24 * scale, 14 * scale);
    p.noStroke();
    // Portal center glow
    p.fill(200, 220, 255, portalPulse * 80);
    p.ellipse(cx, hubY, 8 * scale, 5 * scale);
    p.fill(255, 255, 255, portalPulse * 150);
    p.ellipse(cx, hubY, 3 * scale, 2 * scale);

    // ── 4 cross-chain beams radiating to different "chains" ──
    const beamTargets = [
      { dx: -80, dy: 40, color: [0, 100, 255], label: 'ETH' },    // Ethereum (left)
      { dx: 80, dy: 40, color: [255, 100, 50], label: 'BASE' },    // Base (right)
      { dx: -50, dy: -30, color: [130, 71, 229], label: 'POLY' },  // Polygon (upper-left)
      { dx: 50, dy: -30, color: [255, 0, 100], label: 'OP' },      // Optimism (upper-right)
    ];

    for (let i = 0; i < beamTargets.length; i++) {
      const target = beamTargets[i];
      const endX = cx + target.dx * scale;
      const endY = hubY + target.dy * scale;

      // Beam line
      const beamAlpha = 60 + Math.sin(fc * 0.05 + i * 1.5) * 30;
      p.stroke(target.color[0], target.color[1], target.color[2], beamAlpha);
      p.strokeWeight(1.5);
      p.line(cx, hubY, endX, endY);
      p.noStroke();

      // Traveling message packet
      const packetT = (fc * 0.012 + i * 0.25) % 1;
      const px = cx + (endX - cx) * packetT;
      const py = hubY + (endY - hubY) * packetT;
      p.fill(target.color[0], target.color[1], target.color[2], 220 * (1 - packetT * 0.5));
      p.ellipse(px, py, 4, 4);
      // Packet trail
      const trailT = Math.max(0, packetT - 0.08);
      const tx = cx + (endX - cx) * trailT;
      const ty = hubY + (endY - hubY) * trailT;
      p.fill(target.color[0], target.color[1], target.color[2], 100 * (1 - trailT * 0.5));
      p.ellipse(tx, ty, 2, 2);

      // Return packet (opposite direction)
      const retT = (fc * 0.012 + i * 0.25 + 0.5) % 1;
      const rx = endX + (cx - endX) * retT;
      const ry = endY + (hubY - endY) * retT;
      p.fill(255, 255, 255, 150 * (1 - retT * 0.5));
      p.ellipse(rx, ry, 3, 3);

      // Destination label
      if (scale > 0.8) {
        p.fill(target.color[0], target.color[1], target.color[2], 140);
        p.textFont('monospace');
        p.textSize(Math.max(3, 3 * scale));
        p.textAlign(p.CENTER, p.CENTER);
        p.text(target.label, endX, endY + 6 * scale);
      }
    }
    p.textAlign(p.CENTER, p.CENTER); // Reset

    // ── "BRIDGE" label above portal ──
    p.fill(255, 255, 255, 160);
    p.textFont('monospace');
    p.textSize(Math.max(3, 3 * scale));
    p.textAlign(p.CENTER, p.CENTER);
    p.text('BRIDGE', cx, hubY - 10 * scale);

    // ── Ambient white glow ──
    p.fill(200, 220, 255, 12 + Math.sin(fc * 0.03) * 6);
    p.noStroke();
    p.ellipse(cx, hubY, 60 * scale, 35 * scale);
  }

  else if (protocol === 'GMX') {
    // Trading floor — MASSIVE LED ticker display + price charts
    const scale = tierScale;
    const tickerY = cy - h * 0.4;
    const tickerW = 50 * scale;
    const tickerH = 10 * scale;

    // Large ticker screen background
    p.fill(0, 0, 15, 220);
    p.stroke(46, 66, 248, 80);
    p.strokeWeight(1);
    p.rect(cx - tickerW / 2, tickerY - tickerH / 2, tickerW, tickerH, 1);
    p.noStroke();

    // Scrolling price bar — green/red based on real ETH price direction
    const ethUp = (blockData?.ethPriceChange24h || 0) >= 0;
    for (let i = 0; i < 20; i++) {
      const dotX = ((fc * 0.6 + i * tickerW / 20) % tickerW) + cx - tickerW / 2;
      // Mix of real direction + local variation for visual interest
      const isGreen = ethUp ? (i % 5 !== 0) : (i % 5 === 0);
      p.fill(isGreen ? 46 : 255, isGreen ? 230 : 50, isGreen ? 100 : 50, 220);
      p.rect(dotX, tickerY - tickerH / 2 + 1, Math.max(1.5, 2 * scale), tickerH - 2);
    }

    // Price chart sparkline below ticker
    const chartY = tickerY + tickerH / 2 + 2;
    const chartH = 8 * scale;
    p.fill(0, 0, 15, 180);
    p.noStroke();
    p.rect(cx - tickerW / 2, chartY, tickerW, chartH);

    // Draw sparkline using txCount as basis (real chain activity, not sine)
    const sparkColor = ethUp ? [46, 230, 100] : [255, 80, 60];
    p.stroke(sparkColor[0], sparkColor[1], sparkColor[2], 180);
    p.strokeWeight(0.8);
    p.noFill();
    p.beginShape();
    for (let i = 0; i < 20; i++) {
      const x = cx - tickerW / 2 + (i / 19) * tickerW;
      // Use block txCount to generate a deterministic but varied sparkline
      const seed = (blockData?.blockNumber || 0) + i;
      const val = 0.3 + ((seed * 7919 + i * 31) % 100) / 140; // pseudo-random from block number
      const y = chartY + chartH * (1 - val);
      p.vertex(x, y);
    }
    p.endShape();
    p.noStroke();

    // "ETH/USD" label on ticker
    p.fill(sparkColor[0], sparkColor[1], sparkColor[2], 200);
    p.textFont('monospace');
    p.textSize(Math.max(4, 3 * scale));
    p.textAlign(p.LEFT, p.TOP);
    p.text('ETH/USD', cx - tickerW / 2 + 2, tickerY - tickerH / 2 + 1);

    // REAL price display from Alchemy/CoinGecko data
    const realPrice = blockData?.ethPrice || 0;
    p.fill(ethUp ? 46 : 255, ethUp ? 230 : 50, ethUp ? 100 : 50, 230);
    p.textAlign(p.RIGHT, p.TOP);
    p.text(realPrice > 0 ? `$${Number(realPrice).toFixed(0)}` : '---', cx + tickerW / 2 - 2, tickerY - tickerH / 2 + 1);
    p.textAlign(p.CENTER, p.CENTER); // Reset

    // Trade flash burst — on high activity blocks
    const flashThreshold = (blockData?.transactionCount || 0) > 15;
    if (flashThreshold && fc % 60 < 3) {
      p.fill(46, 66, 248, 70);
      p.noStroke();
      p.ellipse(cx, cy - h * 0.4, 40 * scale, 25 * scale);
    }

    // Volume bars at building base
    const volY = cy + 4;
    for (let i = 0; i < 8; i++) {
      const barH = 2 + Math.abs(Math.sin(fc * 0.05 + i * 0.8)) * 6 * scale;
      const isUp = Math.sin(fc * 0.03 + i * 1.2) > 0;
      p.fill(isUp ? 46 : 255, isUp ? 200 : 50, isUp ? 80 : 50, 150);
      p.rect(cx - 16 * scale + i * 4 * scale, volY - barH, 2 * scale, barH);
    }
  }

  else if (protocol === 'Robinhood Chain') {
    // Times Square LED Billboard — 3-row wraparound ticker display
    const scale = tierScale;

    // ── LED Display dimensions ──
    const ledW = 56 * scale;
    const ledH = 36 * scale;
    const ledTop = cy - h * 0.85;
    const ledLeft = cx - ledW / 2;
    const rowH = ledH / 3;
    const bezelPad = 1.5 * scale;
    const sepH = 0.5 * scale;

    // ── Dark bezel frame ──
    p.fill(10, 10, 20, 240);
    p.noStroke();
    p.rect(ledLeft - bezelPad, ledTop - bezelPad, ledW + bezelPad * 2, ledH + bezelPad * 2, 2 * scale);

    // Inner screen background (very dark)
    p.fill(2, 4, 8, 250);
    p.rect(ledLeft, ledTop, ledW, ledH);

    // ── Row separators ──
    p.fill(20, 30, 20, 180);
    p.rect(ledLeft, ledTop + rowH - sepH / 2, ledW, sepH);
    p.rect(ledLeft, ledTop + rowH * 2 - sepH / 2, ledW, sepH);

    // ══════════════════════════════════════════════════════════════
    // ROW 1: Scrolling Ticker Tape
    // ══════════════════════════════════════════════════════════════
    // Real token prices from CoinGecko (fallback to reasonable defaults)
    const tp = tokenPrices || {};
    const tickerSymbols = [
      { sym: 'ETH',    price: (tp.ETH?.price || 1847).toFixed(2),   pct: (tp.ETH?.change24h ?? 2.41).toFixed(2) },
      { sym: 'ARB',    price: (tp.ARB?.price || 1.23).toFixed(2),    pct: (tp.ARB?.change24h ?? 5.17).toFixed(2) },
      { sym: 'GMX',    price: (tp.GMX?.price || 42.89).toFixed(2),   pct: (tp.GMX?.change24h ?? -1.33).toFixed(2) },
      { sym: 'MAGIC',  price: (tp.MAGIC?.price || 0.87).toFixed(2),  pct: (tp.MAGIC?.change24h ?? 0.92).toFixed(2) },
      { sym: 'RDNT',   price: (tp.RDNT?.price || 0.14).toFixed(4),   pct: (tp.RDNT?.change24h ?? -3.08).toFixed(2) },
      { sym: 'GNS',    price: (tp.GNS?.price || 3.56).toFixed(2),    pct: (tp.GNS?.change24h ?? 1.74).toFixed(2) },
      { sym: 'PENDLE', price: (tp.PENDLE?.price || 5.21).toFixed(2),  pct: (tp.PENDLE?.change24h ?? 8.05).toFixed(2) },
      { sym: 'GRAIL',  price: (tp.GRAIL?.price || 2891).toFixed(2),   pct: (tp.GRAIL?.change24h ?? -0.67).toFixed(2) },
    ];

    // Animate prices slightly so they feel alive
    const tickerData = tickerSymbols.map((t, i) => {
      const basePct = parseFloat(t.pct);
      const jitter = Math.sin(fc * 0.007 + i * 3.7) * 0.4;
      const livePct = basePct + jitter;
      const isUp = livePct >= 0;
      const pctStr = (isUp ? '+' : '') + livePct.toFixed(2) + '%';
      // Slightly jitter price too
      const basePrice = parseFloat(t.price);
      const priceJitter = basePrice * (Math.sin(fc * 0.005 + i * 2.1) * 0.002);
      const livePrice = (basePrice + priceJitter).toFixed(basePrice >= 100 ? 0 : 2);
      return { sym: t.sym, price: livePrice, pct: pctStr, isUp };
    });

    // Clipping region for row 1
    const r1Top = ledTop;
    const r1Bot = ledTop + rowH - sepH;

    p.textFont('monospace');
    const tickFontSize = Math.max(2.5, 3.2 * scale);
    p.textSize(tickFontSize);
    p.textAlign(p.LEFT, p.CENTER);

    // Each ticker item width
    const tickItemW = 28 * scale;
    const totalTickW = tickerData.length * tickItemW;
    const scrollSpeed = 0.35;
    const scrollOffset = (fc * scrollSpeed) % totalTickW;

    // Draw tickers twice for seamless wrap
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < tickerData.length; i++) {
        const td = tickerData[i];
        let tx = ledLeft + (i * tickItemW) - scrollOffset + pass * totalTickW;

        // Only draw if visible within LED panel
        if (tx + tickItemW < ledLeft || tx > ledLeft + ledW) continue;

        const tickCenterY = r1Top + rowH / 2;

        // Symbol in white/bright
        p.fill(220, 230, 255, 230);
        const symEndX = tx + p.textWidth(td.sym + ' ');
        if (tx >= ledLeft - tickItemW && symEndX <= ledLeft + ledW + tickItemW) {
          p.text(td.sym, Math.max(ledLeft, tx), tickCenterY - tickFontSize * 0.5);
        }

        // Price + percent below/beside
        const priceX = tx + p.textWidth(td.sym) + 2 * scale;
        const clr = td.isUp ? [0, 230, 80] : [255, 55, 55];
        p.fill(clr[0], clr[1], clr[2], 210);
        if (priceX >= ledLeft - 10 && priceX <= ledLeft + ledW + 10) {
          p.text('$' + td.price, Math.max(ledLeft, priceX), tickCenterY - tickFontSize * 0.5);
          const pctX = priceX + p.textWidth('$' + td.price) + 1.5 * scale;
          p.fill(clr[0], clr[1], clr[2], 180);
          p.text(td.pct, Math.max(ledLeft, pctX), tickCenterY - tickFontSize * 0.5);
        }
      }
    }

    // Mask overflow: redraw bezel edges over ticker overflow
    p.fill(10, 10, 20, 240);
    p.noStroke();
    p.rect(ledLeft - bezelPad - 1, ledTop - bezelPad, bezelPad + 1, ledH + bezelPad * 2);
    p.rect(ledLeft + ledW, ledTop - bezelPad, bezelPad + 1, ledH + bezelPad * 2);

    // ══════════════════════════════════════════════════════════════
    // ROW 2: Rotating Sparkline Chart
    // ══════════════════════════════════════════════════════════════
    const r2Top = ledTop + rowH;
    const chartAssets = ['ARB/USD', 'ETH/USD', 'GMX/USD'];
    const chartIdx = Math.floor(fc / 180) % chartAssets.length; // rotate every ~3s at 60fps
    const chartLabel = chartAssets[chartIdx];

    // Draw sparkline (sine-based with harmonics for realism)
    const chartLeft = ledLeft + 2 * scale;
    const chartRight = ledLeft + ledW - 2 * scale;
    const chartMidY = r2Top + rowH / 2;
    const chartAmp = rowH * 0.3;
    const chartPoints = 40;

    p.noFill();
    p.stroke(0, 220, 90, 200);
    p.strokeWeight(Math.max(0.8, 1.0 * scale));
    p.beginShape();
    for (let i = 0; i <= chartPoints; i++) {
      const t = i / chartPoints;
      const px = chartLeft + t * (chartRight - chartLeft);
      // Multi-frequency sine for natural-looking price chart
      const phase = fc * 0.015 + chartIdx * 5;
      const v = Math.sin(t * 4 + phase) * 0.5
              + Math.sin(t * 7 + phase * 1.3) * 0.25
              + Math.sin(t * 13 + phase * 0.7) * 0.15
              + Math.sin(t * 2 + phase * 0.5) * 0.1;
      const py = chartMidY - v * chartAmp;
      p.vertex(px, py);
    }
    p.endShape();
    p.noStroke();

    // Faint fill under the line
    p.fill(0, 200, 80, 20);
    p.beginShape();
    p.vertex(chartLeft, r2Top + rowH - 1);
    for (let i = 0; i <= chartPoints; i++) {
      const t = i / chartPoints;
      const px = chartLeft + t * (chartRight - chartLeft);
      const phase = fc * 0.015 + chartIdx * 5;
      const v = Math.sin(t * 4 + phase) * 0.5
              + Math.sin(t * 7 + phase * 1.3) * 0.25
              + Math.sin(t * 13 + phase * 0.7) * 0.15
              + Math.sin(t * 2 + phase * 0.5) * 0.1;
      const py = chartMidY - v * chartAmp;
      p.vertex(px, py);
    }
    p.vertex(chartRight, r2Top + rowH - 1);
    p.endShape(p.CLOSE);

    // Asset label in top-left corner of row 2
    p.fill(180, 200, 180, 180);
    p.textSize(Math.max(2, 2.5 * scale));
    p.textAlign(p.LEFT, p.TOP);
    p.text(chartLabel, ledLeft + 2 * scale, r2Top + 1 * scale);

    // ══════════════════════════════════════════════════════════════
    // ROW 3: Volume Bar Equalizer
    // ══════════════════════════════════════════════════════════════
    const r3Top = ledTop + rowH * 2;
    const barCount = 14;
    const barGap = 0.8 * scale;
    const totalBarW = ledW - 4 * scale;
    const barW = (totalBarW - (barCount - 1) * barGap) / barCount;
    const maxBarH = rowH - 3 * scale;
    const barBaseY = r3Top + rowH - 1.5 * scale;

    for (let i = 0; i < barCount; i++) {
      // Each bar bounces independently
      const freq = 0.06 + i * 0.013;
      const phase = i * 1.7;
      const bounce = (Math.sin(fc * freq + phase) * 0.5 + 0.5);
      const secondary = (Math.sin(fc * 0.04 + i * 2.9) * 0.5 + 0.5) * 0.3;
      const barVal = Math.min(1.0, bounce + secondary);
      const barH = maxBarH * (0.15 + barVal * 0.85);
      const bx = ledLeft + 2 * scale + i * (barW + barGap);

      // Color: green at low, yellow at high
      const r = Math.floor(barVal * 220);
      const g = Math.floor(200 + (1 - barVal) * 55);
      const b = Math.floor(20 + (1 - barVal) * 40);
      p.fill(r, g, b, 210);
      p.noStroke();
      p.rect(bx, barBaseY - barH, barW, barH);

      // Tiny bright cap on top of each bar
      p.fill(Math.min(255, r + 60), Math.min(255, g + 30), b, 255);
      p.rect(bx, barBaseY - barH, barW, Math.max(0.5, 0.8 * scale));
    }

    // ══════════════════════════════════════════════════════════════
    // Ambient green glow on ground (stronger at night)
    // ══════════════════════════════════════════════════════════════
    const nightMul = 0.3 + dn.night * 0.7;
    const glowAlpha = (20 + Math.sin(fc * 0.025) * 8) * nightMul;
    p.fill(0, 200, 80, glowAlpha);
    p.noStroke();
    p.ellipse(cx, cy + 4 * scale, 60 * scale, 18 * scale);

    // Reset text alignment
    p.textAlign(p.CENTER, p.CENTER);
  }

  else if (protocol === 'Fhenix') {
    // Encrypted fortress — MASSIVE shield dome + matrix rain + FHE indicators
    const scale = tierScale;
    const shieldCenterY = cy - h * 0.3;

    // ── Multi-layer shield dome ──
    const shieldPulse = Math.sin(fc * 0.04) * 0.3 + 0.7;
    const shieldR = 30 * scale;

    // Outer shield (faint)
    p.noFill();
    p.stroke(148, 0, 211, shieldPulse * 40);
    p.strokeWeight(1);
    p.arc(cx, shieldCenterY, shieldR * 2.4, shieldR * 1.8, Math.PI, 0);
    // Main shield dome
    p.stroke(148, 0, 211, shieldPulse * 90);
    p.strokeWeight(2);
    p.arc(cx, shieldCenterY, shieldR * 2, shieldR * 1.5, Math.PI, 0);
    // Inner shield (bright)
    p.stroke(200, 100, 255, shieldPulse * 60);
    p.strokeWeight(1);
    p.arc(cx, shieldCenterY, shieldR * 1.4, shieldR * 1.0, Math.PI, 0);
    p.noStroke();

    // ── Shield surface shimmer particles (more, brighter) ──
    for (let i = 0; i < 8; i++) {
      const shimAngle = (fc * 0.03 + i * 0.8) % Math.PI;
      const shimR = shieldR * (0.9 + Math.sin(i * 2.3) * 0.1);
      const shimX = cx + Math.cos(shimAngle) * shimR;
      const shimY = shieldCenterY - Math.sin(shimAngle) * shimR * 0.75;
      const shimAlpha = 150 + Math.sin(fc * 0.1 + i * 2) * 80;
      p.fill(200, 100, 255, shimAlpha);
      p.noStroke();
      p.ellipse(shimX, shimY, 2.5, 2.5);
      // Shimmer glow
      p.fill(200, 100, 255, shimAlpha * 0.3);
      p.ellipse(shimX, shimY, 6, 4);
    }

    // ── Matrix-style encrypted data rain ──
    const hexChars = '0123456789ABCDEF';
    p.textFont('monospace');
    p.textSize(Math.max(3, 3 * scale));
    for (let col = 0; col < 6; col++) {
      const colX = cx - 12 * scale + col * 5 * scale;
      const dropY = ((fc * 0.8 + col * 17) % (h * 0.6));
      const charIdx = (fc + col * 7) % hexChars.length;
      const fadeAlpha = 180 - dropY * 0.5;
      if (fadeAlpha > 20) {
        p.fill(148, 0, 211, fadeAlpha);
        p.textAlign(p.CENTER, p.CENTER);
        p.text(hexChars[Math.floor(charIdx)], colX, cy - h + dropY);
        // Trail chars above
        for (let t = 1; t < 3; t++) {
          const tAlpha = fadeAlpha * (1 - t * 0.35);
          if (tAlpha > 10) {
            const tCharIdx = (fc + col * 7 + t * 3) % hexChars.length;
            p.fill(148, 0, 211, tAlpha);
            p.text(hexChars[Math.floor(tCharIdx)], colX, cy - h + dropY - t * 5 * scale);
          }
        }
      }
    }

    // ── "FHE ENCRYPTED" status panel ──
    const panelY = cy - h * 0.75;
    const panelW = 36 * scale;
    const panelH = 7 * scale;
    p.fill(20, 0, 40, 200);
    p.stroke(148, 0, 211, 80);
    p.strokeWeight(1);
    p.rect(cx - panelW / 2, panelY - panelH / 2, panelW, panelH, 1);
    p.noStroke();

    // Lock icon (simple)
    const lockX = cx - panelW / 2 + 4 * scale;
    const lockY = panelY;
    p.fill(148, 0, 211, 200);
    p.rect(lockX - 1.5, lockY - 1, 3, 3);
    p.noFill();
    p.stroke(148, 0, 211, 200);
    p.strokeWeight(0.8);
    p.arc(lockX, lockY - 1.5, 3, 3, Math.PI, 0);
    p.noStroke();

    // Text
    p.fill(200, 100, 255, 200);
    p.textFont('monospace');
    p.textSize(Math.max(3, 2.5 * scale));
    p.textAlign(p.LEFT, p.CENTER);
    p.text('FHE ACTIVE', lockX + 4, panelY);
    p.textAlign(p.CENTER, p.CENTER); // Reset

    // ── Encryption pulse ring (expanding from base) ──
    const encRingT = (fc * 0.02) % 1;
    const encRingR = encRingT * 40 * scale;
    const encRingAlpha = (1 - encRingT) * 100;
    p.noFill();
    p.stroke(148, 0, 211, encRingAlpha);
    p.strokeWeight(1.5);
    p.ellipse(cx, cy, encRingR * 2, encRingR);
    p.noStroke();

    // ── Ambient purple glow ──
    p.fill(148, 0, 211, 15 + Math.sin(fc * 0.035) * 8);
    p.noStroke();
    p.ellipse(cx, shieldCenterY, 55 * scale, 35 * scale);

    // ── Ground-level FHE fog/mist (privacy shroud) ──
    p.noStroke();
    for (let fi = 0; fi < 12; fi++) {
      const fogSeed = fi * 1337;
      const fogDrift = Math.sin(fc * 0.006 + fogSeed * 0.01) * 20 * scale;
      const fogX = cx + Math.cos(fogSeed) * 35 * scale + fogDrift;
      const fogY = cy + Math.sin(fogSeed * 0.7) * 12 * scale + Math.sin(fc * 0.008 + fi) * 3;
      const fogAlpha = 18 + Math.sin(fc * 0.012 + fi * 1.9) * 12;
      const fogW = (18 + (fogSeed % 15)) * scale;
      const fogH = (8 + (fogSeed % 6)) * scale;
      p.fill(148, 0, 211, fogAlpha);
      p.ellipse(fogX, fogY, fogW, fogH);
    }
  }
}

// ── Data-Driven Building Effects ────────────────────────────────────
// Visual effects driven by real blockchain activity data
function drawDataEffects(p, building, pos, bh, tierScale, fc, dn, zoomScale) {
  // Data effects visible at all zoom levels for protocol buildings
  if (zoomScale < 0.15) return; // only skip at extreme zoom-out
  const activity = building.activity || 0;
  const tier = building.sizeTier || 'medium';
  const isProtocol = !!building.protocol;

  // ── 1. Rooftop beacon lights (skyscraper / mega / large) ──
  if (tier === 'mega' || tier === 'skyscraper' || tier === 'large') {
    const roofY = pos.y - bh * tierScale - 4;
    const beaconRate = tier === 'mega' ? 0.06 : tier === 'skyscraper' ? 0.05 : 0.04;
    const beaconOn = Math.sin(fc * beaconRate + building.gridX * 2.3) > 0.3;
    if (beaconOn) {
      // Red aviation warning light
      const beaconAlpha = 180 + Math.sin(fc * beaconRate * 2) * 75;
      p.fill(255, 30, 30, beaconAlpha);
      p.noStroke();
      p.ellipse(pos.x, roofY, 3, 3);
      // Glow halo at night
      if (dn.night > 0.2) {
        p.fill(255, 30, 30, dn.night * 40);
        p.ellipse(pos.x, roofY, 10, 8);
      }
    }
    // Secondary beacon for mega buildings
    if (tier === 'mega') {
      const b2On = Math.sin(fc * 0.04 + building.gridY * 1.7 + 1.5) > 0.2;
      if (b2On) {
        p.fill(255, 255, 255, 120 + Math.sin(fc * 0.08) * 60);
        p.noStroke();
        p.ellipse(pos.x + 5, roofY + 6, 2, 2);
        p.ellipse(pos.x - 5, roofY + 6, 2, 2);
      }
    }
  }

  // ── 2. Upward light beams (high-activity protocol buildings) ──
  if (activity > 0.4 && isProtocol) {
    const beamAlpha = (activity - 0.4) * 0.8; // 0→0.48
    const beamHeight = 30 + activity * 50 * tierScale;
    const beamWobble = Math.sin(fc * 0.03 + building.gridX) * 2;
    const roofY = pos.y - bh * tierScale;

    // Central light beam
    const tr = building.tint[0], tg = building.tint[1], tb = building.tint[2];
    p.noStroke();
    // Beam body (gradient upward)
    for (let i = 0; i < 6; i++) {
      const frac = i / 6;
      const w = (4 + tierScale * 3) * (1 - frac * 0.6);
      const a = beamAlpha * (1 - frac) * 50 * (0.7 + dn.night * 0.3);
      p.fill(tr, tg, tb, a);
      const yOff = roofY - frac * beamHeight;
      p.rect(pos.x - w / 2 + beamWobble * frac, yOff - beamHeight / 6, w, beamHeight / 6);
    }
  }

  // ── 3. Activity LED bar (protocol buildings) ──
  if (isProtocol && activity > 0.05) {
    const barW = 16 * tierScale;
    const barH = 2;
    const barY = pos.y + TILE_H / 2 + 2;

    // Background
    p.fill(10, 10, 20, 150);
    p.noStroke();
    p.rect(pos.x - barW / 2, barY, barW, barH);

    // Fill based on activity level
    const fillW = barW * activity;
    // Color: green→yellow→red based on activity
    let barR, barG;
    if (activity < 0.5) {
      barR = activity * 2 * 255;
      barG = 200;
    } else {
      barR = 255;
      barG = 200 * (1 - (activity - 0.5) * 2);
    }
    p.fill(barR, barG, 40, 200 + Math.sin(fc * 0.1) * 30);
    p.rect(pos.x - barW / 2, barY, fillW, barH);
  }

  // ── 4. Window flicker animation (procedural buildings at night) ──
  // This is handled inside drawIsoBox but we add external window glow for sprite buildings
  if (activity > 0.2 && dn.night > 0.3) {
    const windowCount = tier === 'mega' ? 8 : tier === 'skyscraper' ? 6 : tier === 'large' ? 4 : 2;
    const buildH = bh * tierScale;
    p.noStroke();
    for (let i = 0; i < windowCount; i++) {
      const wx = pos.x + (Math.sin(i * 3.7 + building.gridX) * TILE_W * 0.25);
      const wy = pos.y - buildH * 0.2 - (i / windowCount) * buildH * 0.6;
      const flicker = Math.sin(fc * 0.08 + i * 2.1 + building.gridY * 0.5) > 0 ? 1 : 0.3;
      const wAlpha = activity * dn.night * flicker * 120;
      // Warm window light
      p.fill(255, 220, 140, wAlpha);
      p.rect(wx - 1, wy - 1, 2, 2);
      // Window glow
      if (flicker > 0.5) {
        p.fill(255, 220, 140, wAlpha * 0.3);
        p.ellipse(wx, wy, 6, 4);
      }
    }
  }

  // ── 5. Neon edge glow (gaming / aggregator / social / perps neighborhoods) ──
  const neonSectors = { gaming: [255, 0, 200], aggregator: [255, 100, 50], social: [255, 100, 180], perps: [180, 100, 255], ai: [0, 220, 200] };
  if (neonSectors[building.sector] && dn.night > 0.2) {
    const neonPulse = 0.5 + Math.sin(fc * 0.06 + building.gridX * 1.3) * 0.5;
    const neonAlpha = dn.night * neonPulse * 60 * (0.5 + activity);
    const neonColor = neonSectors[building.sector];
    p.stroke(neonColor[0], neonColor[1], neonColor[2], neonAlpha);
    p.strokeWeight(1.5);
    p.noFill();
    const bw = TILE_W * 0.35 * tierScale;
    const buildH = bh * tierScale * 0.8;
    // Left edge
    p.line(pos.x - bw, pos.y, pos.x - bw, pos.y - buildH);
    // Right edge
    p.line(pos.x + bw, pos.y, pos.x + bw, pos.y - buildH);
    p.noStroke();
  }

  // ── 6. TX burst particles (when activity spikes) ──
  if (activity > 0.7) {
    const burstCount = Math.floor((activity - 0.7) * 10);
    for (let i = 0; i < burstCount; i++) {
      const angle = (fc * 0.02 + i * (Math.PI * 2 / burstCount)) % (Math.PI * 2);
      const dist = 8 + Math.sin(fc * 0.05 + i * 1.5) * 4;
      const bx = pos.x + Math.cos(angle) * dist * tierScale;
      const by = pos.y - bh * tierScale * 0.5 + Math.sin(angle) * dist * 0.5 * tierScale;
      const sparkAlpha = 100 + Math.sin(fc * 0.15 + i * 3) * 80;
      p.fill(building.tint[0], building.tint[1], building.tint[2], sparkAlpha);
      p.noStroke();
      p.rect(bx, by, 1.5, 1.5);
    }
  }
}

// ── Day/Night Cycle (EST-based via DayNightSystem) ──────────────────
const dayNight = new DayNightSystem();

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function getDayNight() {
  // Tick the real EST-based system
  dayNight.update();

  const day = dayNight.lightMultiplier;    // 0-1 where 1 = bright (noon)
  const night = dayNight.night;            // 0-1 where 1 = dark (midnight)
  const phaseLabel = dayNight.getPhaseLabel(); // 'DAY','NIGHT','DAWN','DUSK','EVENING'

  // Warm intensity — high during DAWN and DUSK, zero otherwise
  let warm = 0;
  if (dayNight.phase === PHASES.DAWN || dayNight.phase === PHASES.DUSK) {
    warm = Math.pow(Math.sin(dayNight.phaseProgress * Math.PI), 1.4);
  }

  // Sky background — Arbitrum navy palette, derived from lightMultiplier + skyTint
  const st = dayNight.skyTint;
  const bgR = lerp(22, 50, day) + warm * 20 + st[0] * dayNight.skyAlpha * 0.10;
  const bgG = lerp(42, 70, day) + warm * 10 + st[1] * dayNight.skyAlpha * 0.06;
  const bgB = lerp(69, 100, day) - warm * 5  + st[2] * dayNight.skyAlpha * 0.04;

  // Stars fade during day, bright at night
  const starAlpha = Math.pow(night, 0.6);

  // Ambient glow — Arbitrum Blue at night, warm orange at dawn/dusk
  const glowR = lerp(25, 70, day) + warm * 180;
  const glowG = lerp(140, 160, day) + warm * 70;
  const glowB = lerp(255, 200, day) - warm * 60;
  const glowIntensity = lerp(0.045, 0.025, day) + warm * 0.03;

  // Ground tile brightness
  const groundBoost = lerp(0.04, 0.10, day) + warm * 0.04;

  // Window glow in procedural buildings
  const windowMul = lerp(1.0, 0.25, day);

  // Map EVENING to NIGHT for existing HUD consumers expecting 4 phases
  const phase = phaseLabel === 'EVENING' ? 'NIGHT' : phaseLabel;

  return {
    // Original properties (preserved for all existing consumers)
    day, night, warm, phase,
    bgR, bgG, bgB,
    starAlpha,
    glowR, glowG, glowB, glowIntensity,
    groundBoost,
    windowMul,
    // New properties from DayNightSystem
    skyTint: dayNight.skyTint,
    skyAlpha: dayNight.skyAlpha,
    lampOn: dayNight.lampOn,
    estHour: dayNight.estHour,
    phaseIcon: dayNight.getPhaseIcon(),
  };
}

// ── Canvas HUD (drawn on canvas so NFT mints include HUD data) ──────
function drawCanvasHUD(p, blockData, cityStats, events) {
  if (!blockData) return;
  const W = p.width;
  const H = p.height;
  const pad = 12;
  const panelAlpha = 180;
  const borderAlpha = 60;

  p.textFont('monospace');
  p.noStroke();

  // ── Top-Left: ETH Price + Gas + Block ──
  const tlW = 160, tlH = 58;
  p.fill(8, 11, 20, panelAlpha);
  p.stroke(201, 168, 76, borderAlpha);
  p.strokeWeight(1);
  p.rect(pad, pad, tlW, tlH, 2);
  p.noStroke();

  p.fill(138, 155, 181);
  p.textSize(7);
  p.textAlign(p.LEFT, p.TOP);
  p.text('ETH PRICE', pad + 8, pad + 6);
  p.fill(201, 168, 76);
  p.textSize(14);
  p.text(`$${(blockData.ethPrice || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`, pad + 8, pad + 16);
  p.fill(138, 155, 181);
  p.textSize(7);
  p.text(`GAS: ${(blockData.gasPrice || 0).toFixed(3)} gwei`, pad + 8, pad + 35);
  p.text(`BLOCK: ${(blockData.blockNumber || 0).toLocaleString()}`, pad + 8, pad + 46);

  // ── Top-Right: TX Count + Residents + Vehicles ──
  const trW = 130, trH = 50;
  const trX = W - pad - trW;
  p.fill(8, 11, 20, panelAlpha);
  p.stroke(201, 168, 76, borderAlpha);
  p.strokeWeight(1);
  p.rect(trX, pad, trW, trH, 2);
  p.noStroke();

  p.fill(138, 155, 181);
  p.textSize(7);
  p.textAlign(p.LEFT, p.TOP);
  p.text('THIS BLOCK', trX + 8, pad + 6);
  p.fill(18, 170, 255);
  p.textSize(16);
  p.text(`${blockData.transactionCount || 0} TXs`, trX + 8, pad + 16);
  p.fill(138, 155, 181);
  p.textSize(7);
  p.text(`RES: ${cityStats?.activePedestrians || 0}  VEH: ${cityStats?.activeVehicles || 0}`, trX + 8, pad + 38);

  // ── Bottom-Left: Market Sentiment ──
  const blW = 140, blH = 36;
  const blY = H - pad - blH;
  p.fill(8, 11, 20, panelAlpha);
  p.stroke(201, 168, 76, borderAlpha);
  p.strokeWeight(1);
  p.rect(pad, blY, blW, blH, 2);
  p.noStroke();

  const ethChg = blockData.ethPriceChange24h || 0;
  const mood = ethChg >= 0 ? 'BULLISH' : 'BEARISH';
  const moodColor = ethChg >= 0 ? [39, 174, 96] : [255, 51, 102];
  p.fill(138, 155, 181);
  p.textSize(7);
  p.textAlign(p.LEFT, p.TOP);
  p.text('MARKET', pad + 8, blY + 6);
  p.fill(moodColor[0], moodColor[1], moodColor[2]);
  p.textSize(11);
  p.text(mood, pad + 8, blY + 16);

  // ── Bottom-Right: Live Events (latest 3) ──
  const evts = (events || []).slice(0, 3);
  if (evts.length > 0) {
    const brW = 180, brH = 10 + evts.length * 12;
    const brX = W - pad - brW;
    const brY = H - pad - brH;
    p.fill(8, 11, 20, panelAlpha);
    p.stroke(201, 168, 76, borderAlpha);
    p.strokeWeight(1);
    p.rect(brX, brY, brW, brH, 2);
    p.noStroke();

    p.textSize(7);
    p.textAlign(p.LEFT, p.TOP);
    for (let i = 0; i < evts.length; i++) {
      const evt = evts[i];
      const evtColors = {
        LARGE_TX: [201, 168, 76], WHALE_ALERT: [255, 215, 0], GAS_SPIKE: [232, 135, 26],
        SWAP_SURGE: [18, 170, 255], BRIDGE_ACTIVE: [0, 212, 170], DUNE_NFT: [255, 215, 0],
        DUNE_WALLETS: [148, 0, 211], PROTOCOL: [39, 174, 96],
      };
      const c = evtColors[evt.type] || [138, 155, 181];
      p.fill(c[0], c[1], c[2], 200 - i * 40);
      const msg = (evt.message || evt.type || '').slice(0, 28);
      p.text(msg, brX + 8, brY + 5 + i * 12);
    }
  }

  p.textAlign(p.CENTER, p.CENTER); // reset
}

// ── Starfield ───────────────────────────────────────────────────────
function createStars(width, height) {
  const stars = [];
  for (let i = 0; i < 400; i++) {
    stars.push({
      x: Math.random() * width * 1.5 - width * 0.25,
      y: Math.random() * height * 0.55,
      opacity: 0.08 + Math.random() * 0.35,
      size: Math.random() < 0.08 ? 2 : 1,
      twinkleSpeed: 0.003 + Math.random() * 0.008,
    });
  }
  return stars;
}

function drawStars(p, stars, fc) {
  p.noStroke();
  for (const star of stars) {
    const twinkle = star.opacity + Math.sin(fc * star.twinkleSpeed) * 0.12;
    p.fill(200, 220, 255, twinkle * 255);
    p.rect(star.x, star.y, star.size, star.size);
  }
}

// ── React Component ─────────────────────────────────────────────────
const CityCanvas = forwardRef(function CityCanvas({ buildings, particles, globalFlash, weather, blockData, cityStats, onHoverBuilding, futures, events, tokenPrices, dune }, ref) {
  const containerRef = useRef(null);
  const p5Ref = useRef(null);
  const p5ReadyRef = useRef(false);
  const starsRef = useRef(null);
  const frameCountRef = useRef(0);
  const spritesRef = useRef({});
  const spriteLoadedRef = useRef(new Set());
  const spriteLoadedOkRef = useRef(new Set());
  // Performance: cached sorted buildings + occupied cells (only recompute when buildings change)
  const sortedBuildingsRef = useRef([]);
  const occupiedCellsRef = useRef(new Set());
  const lastBuildingsRef = useRef(null);

  // Block pulse ripple — heartbeat effect on each new block
  const blockPulseRef = useRef({ active: false, startTime: 0, gasPrice: 0, blockNumber: 0 });
  const confettiRef = useRef([]);

  // Pre-rendered buffers (Layer 0 ground + Layer 1 buildings)
  const groundBufferRef = useRef(null);
  const buildingBufferRef = useRef(null);
  const worldBoundsRef = useRef({ minX: 0, minY: 0, w: 1, h: 1, bMinY: 0, bH: 1 });
  const needsBufferRebuildRef = useRef(true);
  const lastBufferRebuildRef = useRef(0);
  const lastSpriteCountRef = useRef(0);
  const waterFrameOffsetRef = useRef(0); // For water tile animation

  // Camera state (start zoomed out so user can see the full city)
  const camRef = useRef({ x: 0, y: 0 });
  const scaleRef = useRef(0.35); // Will be overridden by computed fit scale in setup
  const fitScaleRef = useRef(0.35); // Computed ideal scale to show full city
  const dragRef = useRef({
    active: false, potential: false, startX: 0, startY: 0, startCamX: 0, startCamY: 0,
  });
  // Camera animation target for smooth flyTo transitions
  const cameraTargetRef = useRef(null);
  // Auto-tour state
  const autoTourRef = useRef({ active: false, index: 0, lastSwitch: 0, paused: false });

  // Ref bridge — sync latest props into p5 draw loop
  const buildingsRef = useRef(buildings);
  const particlesRef = useRef(particles);
  const globalFlashRef = useRef(globalFlash);
  const weatherRef = useRef(weather);
  const blockDataRef = useRef(blockData);
  const cityStatsRef = useRef(cityStats);
  const onHoverBuildingRef = useRef(onHoverBuilding);
  const futuresRef = useRef(futures);
  const eventsRef = useRef(events);
  const tokenPricesRef = useRef(tokenPrices);
  const duneRef = useRef(dune);
  const hoveredGridRef = useRef({ gx: -1, gy: -1 });
  buildingsRef.current = buildings;
  particlesRef.current = particles;
  globalFlashRef.current = globalFlash;
  weatherRef.current = weather;
  blockDataRef.current = blockData;
  cityStatsRef.current = cityStats;
  onHoverBuildingRef.current = onHoverBuilding;
  futuresRef.current = futures;
  eventsRef.current = events;
  tokenPricesRef.current = tokenPrices;
  duneRef.current = dune;

  // Trigger block pulse on new block
  if (blockData?.blockNumber && blockData.blockNumber !== blockPulseRef.current.blockNumber) {
    blockPulseRef.current = {
      active: true,
      startTime: Date.now(),
      gasPrice: blockData.gasPrice || 0,
      transactionCount: blockData.transactionCount || 0,
      blockNumber: blockData.blockNumber,
    };
  }

  useImperativeHandle(ref, () => ({
    capture: (blockNumber) => {
      if (p5Ref.current) {
        p5Ref.current.saveCanvas(`arbitrum-city-block-${blockNumber}`, 'png');
      }
    },
    captureBlob: () => {
      return new Promise((resolve, reject) => {
        try {
          const canvas = p5Ref.current?.canvas || document.querySelector('canvas');
          if (!canvas) return reject(new Error('No canvas found'));
          canvas.toBlob((blob) => {
            if (blob) resolve(blob);
            else reject(new Error('Canvas toBlob failed'));
          }, 'image/png');
        } catch (err) {
          reject(err);
        }
      });
    },
    getCam: () => camRef.current,
    getScale: () => scaleRef.current,
    setCam: (x, y) => { camRef.current = { x, y }; },
    setScale: (s) => { scaleRef.current = Math.max(0.15, Math.min(8.0, s)); },
    flyTo: (worldX, worldY, targetScale, durationMs = 600) => {
      cameraTargetRef.current = {
        fromX: camRef.current.x, fromY: camRef.current.y,
        fromScale: scaleRef.current,
        toX: worldX, toY: worldY, toScale: targetScale,
        startTime: Date.now(), duration: durationMs,
      };
    },
    getFitScale: () => fitScaleRef.current,
    getGridSize: () => ({ cols: getGridSize().cols, rows: getGridSize().rows }),
    getCanvasSize: () => {
      if (!p5ReadyRef.current) return { w: 0, h: 0 };
      try { return { w: p5Ref.current.width, h: p5Ref.current.height }; }
      catch { return { w: 0, h: 0 }; }
    },
    startTour: () => { autoTourRef.current = { active: true, index: 0, lastSwitch: Date.now(), paused: false }; },
    stopTour: () => { autoTourRef.current.active = false; },
    isTourActive: () => autoTourRef.current.active,
  }));

  useEffect(() => {
    if (!containerRef.current) return;

    const { cols, rows } = getGridSize();
    const gridCenterGX = Math.floor(cols / 2);
    const gridCenterGY = Math.floor(rows / 2);

    const sketch = (p) => {
      // Lazy sprite loader — p5.js v2 loadImage() returns a Promise
      function getSprite(key) {
        if (!key) return null;

        // Already loaded — fast path
        if (spriteLoadedOkRef.current.has(key)) {
          return spritesRef.current[key]; // This is the resolved p5.Image
        }

        // Already attempted (loading in progress or failed)
        if (spriteLoadedRef.current.has(key)) return null;

        // First attempt — trigger async load
        const path = SPRITE_PATHS[key];
        if (!path) return null;

        spriteLoadedRef.current.add(key);

        // p5.js v2: loadImage returns Promise<p5.Image>
        p.loadImage(path).then((img) => {
          spritesRef.current[key] = img; // Store the resolved Image object
          spriteLoadedOkRef.current.add(key);
        }).catch(() => {
          console.warn(`[Sprite] Failed: ${key} → ${path}`);
        });

        return null; // Not loaded yet — use procedural fallback this frame
      }

      // ── Pre-render ground (Layer 0) to off-screen buffer ──
      function renderGroundToBuffer() {
        const wb = worldBoundsRef.current;
        const pg = groundBufferRef.current;
        if (!pg) return;

        pg.clear();
        pg.noSmooth();
        pg.pixelDensity(1);

        // Translate so world coords map to buffer coords
        pg.push();
        pg.translate(-wb.minX, -wb.minY);

        const roadRows = ROAD_ROWS;
        const roadCols = ROAD_COLS;

        // ── Fallback for any cells outside the grid (deep water) ──
        // The 115×86 grid includes water/coast via cell types, but we render
        // a small buffer of deep water outside the grid bounds for visual continuity
        const OUTSKIRT_MARGIN = 3;
        for (let gy = -OUTSKIRT_MARGIN; gy < rows + OUTSKIRT_MARGIN; gy++) {
          for (let gx = -OUTSKIRT_MARGIN; gx < cols + OUTSKIRT_MARGIN; gx++) {
            if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) continue;
            const pos = worldToScreen(gx, gy);
            const checker = (gx + gy) % 2 === 0;
            drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
              checker ? [6, 15, 40, 200] : [5, 12, 35, 200], null);
          }
        }

        // Get occupied cells from ref (populated by building placement)
        const occupiedCells = occupiedCellsRef.current;

        // Build landmark cell lookup
        const landmarkCells = new Map();
        for (const lm of NEIGHBORHOOD_LANDMARKS) {
          const half = Math.floor(lm.size / 2);
          const n = NEIGHBORHOODS.find(nb => nb.id === lm.neighborhoodId);
          const nrgb = n ? NEIGHBORHOOD_RGB[n.id] : [100, 100, 100];
          for (let dy = -half; dy <= half; dy++) {
            for (let dx = -half; dx <= half; dx++) {
              const rx = lm.cx + dx;
              const ry = lm.cy + dy;
              if (rx >= 0 && rx < cols && ry >= 0 && ry < rows) {
                landmarkCells.set(`${rx},${ry}`, { ...lm, nrgb });
              }
            }
          }
        }

        // ── All ground tiles (115×86 grid) ──
        for (let gy = 0; gy < rows; gy++) {
          for (let gx = 0; gx < cols; gx++) {
            const pos = worldToScreen(gx, gy);
            const checker = (gx + gy) % 2 === 0;
            const cellType = getCellType(gx, gy);

            // ── Water & Coast cells — PixelLab sprites with procedural fallback ──
            // Water animation: staggered frame + global offset = rippling wave effect
            const wfo = waterFrameOffsetRef.current;
            if (cellType === CELL.WATER_DEEP) {
              const frameIdx = 0; // Static base — animation handled in Layer 2
              const sprite = getSprite(`water/deep_${frameIdx}`);
              if (sprite) {
                pg.image(sprite, pos.x - TILE_W / 2, pos.y - TILE_H / 2, TILE_W, TILE_H);
              } else {
                drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
                  checker ? [8, 18, 45, 200] : [6, 15, 40, 200], null);
              }
              continue;
            }
            if (cellType === CELL.WATER_MID) {
              const frameIdx = 0; // Static base — animation handled in Layer 2
              const sprite = getSprite(`water/mid_${frameIdx}`);
              if (sprite) {
                pg.image(sprite, pos.x - TILE_W / 2, pos.y - TILE_H / 2, TILE_W, TILE_H);
              } else {
                drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
                  checker ? [12, 28, 58, 190] : [10, 24, 52, 190], null);
              }
              continue;
            }
            if (cellType === CELL.WATER_SHLW) {
              const frameIdx = 0; // Static base — animation handled in Layer 2
              const sprite = getSprite(`water/shallow_${frameIdx}`);
              if (sprite) {
                pg.image(sprite, pos.x - TILE_W / 2, pos.y - TILE_H / 2, TILE_W, TILE_H);
              } else {
                drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
                  checker ? [20, 45, 75, 180] : [16, 38, 65, 180], null);
              }
              continue;
            }
            if (cellType === CELL.WATER_FOAM) {
              const frameIdx = 0; // Static base — animation handled in Layer 2
              const sprite = getSprite(`water/foam_${frameIdx}`);
              if (sprite) {
                pg.image(sprite, pos.x - TILE_W / 2, pos.y - TILE_H / 2, TILE_W, TILE_H);
              } else {
                drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
                  checker ? [40, 70, 100, 170] : [35, 62, 90, 170], null);
              }
              continue;
            }
            if (cellType === CELL.COAST_DOCK) {
              const sprite = getSprite('coast/dock_wood');
              if (sprite) {
                pg.image(sprite, pos.x - TILE_W / 2, pos.y - TILE_H / 2, TILE_W, TILE_H);
              } else {
                drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H, [80, 60, 40, 220], null);
              }
              continue;
            }
            if (cellType === CELL.COAST_SHORE) {
              const sprite = getSprite('coast/beach_sand');
              if (sprite) {
                pg.image(sprite, pos.x - TILE_W / 2, pos.y - TILE_H / 2, TILE_W, TILE_H);
              } else {
                drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H, [140, 130, 100, 200], null);
              }
              continue;
            }
            if (cellType === CELL.ISLAND) {
              // Find which chain island this is
              const island = CHAIN_ISLANDS.find(i =>
                gx >= i.gx && gx < i.gx + 4 && gy >= i.gy && gy < i.gy + 4
              );
              // Only render island sprite at anchor cell (top-left of 4×4 block)
              if (island && gx === island.gx && gy === island.gy) {
                const spriteKey = `islands/${island.chain.toLowerCase()}`;
                const sprite = getSprite(spriteKey);
                if (sprite) {
                  // Island sprite is 128×80, spans 4×4 cells (128px = 4 × 32px)
                  const anchorPos = worldToScreen(island.gx + 2, island.gy + 2);
                  pg.image(sprite, anchorPos.x - 64, anchorPos.y - 60, 128, 80);
                }
              }
              // Still draw ground tile for all island cells
              const ic = island ? island.color : [80, 100, 80];
              drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
                [ic[0], ic[1], ic[2], 220], null);
              continue;
            }

            // ── City land cells ──
            const isOccupied = cellType === CELL.OCCUPIED;
            const neighborhood = getNeighborhoodForCell(gx, gy);

            // Road check using cell types
            const isRoad = cellType === CELL.ROAD_LANE || cellType === CELL.ROAD_WALK || cellType === CELL.PLAZA;
            const isRoadH = isRoad && roadRows.has(gy);
            const isRoadV = isRoad && roadCols.has(gx);
            const isIntersection = cellType === CELL.PLAZA;

            let baseR = 13, baseG = 20, baseB = 35;
            if (neighborhood) {
              const nt = NEIGHBORHOOD_TINT[neighborhood.id];
              if (nt) {
                const ntMul = 0.4;
                baseR += nt[0] * ntMul;
                baseG += nt[1] * ntMul;
                baseB += nt[2] * ntMul;
              }
            }

            const lmInfo = landmarkCells.get(`${gx},${gy}`);
            if (lmInfo && !isRoad) {
              // Landmark ground tiles
              const [lr, lg, lb] = lmInfo.nrgb;
              const lmChecker = checker ? 10 : 0;
              const isGarden = lmInfo.type.includes('garden') || lmInfo.type.includes('botanical');
              if (isGarden) {
                drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
                  [12 + lmChecker, 40 + lmChecker, 18, 190],
                  [20, 60, 25, 70]);
                if ((gx * 31 + gy * 47) % 5 === 0) {
                  pg.fill(lr, lg, lb, 150); pg.noStroke();
                  pg.ellipse(pos.x + ((gx * 7) % 10 - 5), pos.y + ((gy * 3) % 6 - 3), 3, 2);
                }
              } else {
                drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
                  [lr * 0.15 + 20 + lmChecker, lg * 0.15 + 25 + lmChecker, lb * 0.15 + 35, 200],
                  [lr * 0.3 + 15, lg * 0.3 + 20, lb * 0.3 + 30, 80]);
                if (lmInfo.type.includes('trading') || lmInfo.type.includes('arcade') || lmInfo.type.includes('server')) {
                  pg.stroke(lr, lg, lb, 60); pg.strokeWeight(1);
                  const hw = TILE_W / 2, hh = TILE_H / 2;
                  pg.line(pos.x, pos.y - hh, pos.x + hw, pos.y);
                  pg.line(pos.x + hw, pos.y, pos.x, pos.y + hh);
                  pg.noStroke();
                }
              }
            } else if (isRoad) {
              const hw = TILE_W / 2;
              const hh = TILE_H / 2;
              const roadChecker = checker ? 6 : 0;
              const sx = pos.x, sy = pos.y;

              const arterial = isArterialCell(gx, gy);
              const fillColor = isIntersection
                ? [26 + roadChecker, 28 + roadChecker, 40 + roadChecker, 220]
                : arterial
                  ? [26 + roadChecker, 26 + roadChecker, 46 + roadChecker, 215]   // Arterial — darker, major corridors (#1a1a2e)
                  : [37 + roadChecker, 37 + roadChecker, 64 + roadChecker, 210];  // Collector — lighter, local streets (#252540)
              drawIsoDiamond(pg, sx, sy, TILE_W, TILE_H, fillColor, null);

              // Sidewalk borders
              const sidewalkAlpha = 70;
              pg.noFill(); pg.strokeWeight(1.5);
              if (!roadCols.has(gx - 1) && !roadRows.has(gy - 1)) {
                pg.stroke(140, 145, 160, sidewalkAlpha);
                pg.line(sx, sy - hh, sx - hw, sy);
              }
              if (!roadCols.has(gx + 1) && !roadRows.has(gy - 1)) {
                pg.stroke(140, 145, 160, sidewalkAlpha);
                pg.line(sx, sy - hh, sx + hw, sy);
              }
              if (!roadCols.has(gx - 1) && !roadRows.has(gy + 1)) {
                pg.stroke(120, 125, 140, sidewalkAlpha);
                pg.line(sx - hw, sy, sx, sy + hh);
              }
              if (!roadCols.has(gx + 1) && !roadRows.has(gy + 1)) {
                pg.stroke(120, 125, 140, sidewalkAlpha);
                pg.line(sx + hw, sy, sx, sy + hh);
              }
              pg.noStroke();

              if (isIntersection) {
                // Crosswalk markings
                const cwAlpha = 110;
                pg.fill(220, 220, 220, cwAlpha); pg.noStroke();
                for (let s = -2; s <= 2; s++) {
                  const offset = s * 5;
                  pg.beginShape();
                  pg.vertex(sx + offset - 2, sy - 1);
                  pg.vertex(sx + offset + 2, sy - 1);
                  pg.vertex(sx + offset + 2, sy + 1);
                  pg.vertex(sx + offset - 2, sy + 1);
                  pg.endShape(pg.CLOSE);
                }
                for (let s = -2; s <= 2; s++) {
                  const offset = s * 3;
                  pg.beginShape();
                  pg.vertex(sx - 1, sy + offset - 1.5);
                  pg.vertex(sx + 1, sy + offset - 1.5);
                  pg.vertex(sx + 1, sy + offset + 1.5);
                  pg.vertex(sx - 1, sy + offset + 1.5);
                  pg.endShape(pg.CLOSE);
                }
              } else {
                // Lane markings
                const dashAlpha = 120;
                if (isRoadH && !isRoadV) {
                  // Center lane: first row of each pair (9, 19, 29)
                  const isCenterLane = (gy === 9 || gy === 19 || gy === 29);
                  if (isCenterLane && (gx + gy) % 3 !== 0) {
                    pg.fill(220, 200, 50, dashAlpha); pg.noStroke();
                    pg.beginShape();
                    pg.vertex(sx - 8, sy); pg.vertex(sx - 4, sy - 1);
                    pg.vertex(sx + 8, sy); pg.vertex(sx + 4, sy + 1);
                    pg.endShape(pg.CLOSE);
                  }
                  if ((gy === 10 || gy === 20 || gy === 30) && (gx + gy) % 5 < 3) {
                    pg.fill(180, 180, 190, dashAlpha * 0.5); pg.noStroke();
                    pg.beginShape();
                    pg.vertex(sx - 6, sy + 2); pg.vertex(sx - 3, sy + 1);
                    pg.vertex(sx + 6, sy + 2); pg.vertex(sx + 3, sy + 3);
                    pg.endShape(pg.CLOSE);
                  }
                }
                if (isRoadV && !isRoadH) {
                  // Fixed: center lane is first col of each 2-wide pair
                  const isCenterLane = (gx === 11 || gx === 23 || gx === 36);
                  if (isCenterLane && (gx + gy) % 3 !== 0) {
                    pg.fill(220, 200, 50, dashAlpha); pg.noStroke();
                    pg.beginShape();
                    pg.vertex(sx, sy - 6); pg.vertex(sx + 1, sy - 3);
                    pg.vertex(sx, sy + 6); pg.vertex(sx - 1, sy + 3);
                    pg.endShape(pg.CLOSE);
                  }
                  // Edge line on second col of each pair
                  if ((gx === 12 || gx === 24 || gx === 37) && (gx + gy) % 5 < 3) {
                    pg.fill(180, 180, 190, dashAlpha * 0.5); pg.noStroke();
                    pg.beginShape();
                    pg.vertex(sx - 2, sy - 4); pg.vertex(sx - 3, sy - 2);
                    pg.vertex(sx - 2, sy + 4); pg.vertex(sx - 1, sy + 2);
                    pg.endShape(pg.CLOSE);
                  }
                }
              }

              // Neighborhood border glow on road tiles
              if (neighborhood) {
                const nb = neighborhood.bounds;
                const nrgb = NEIGHBORHOOD_RGB[neighborhood.id];
                const cr = nrgb[0], cg = nrgb[1], cb = nrgb[2];
                const glowAlpha = 90;
                pg.strokeWeight(2);
                if (gx === nb.x1) {
                  pg.stroke(cr, cg, cb, glowAlpha);
                  pg.line(sx, sy - hh, sx - hw, sy); pg.line(sx - hw, sy, sx, sy + hh);
                }
                if (gx === nb.x2) {
                  pg.stroke(cr, cg, cb, glowAlpha);
                  pg.line(sx, sy - hh, sx + hw, sy); pg.line(sx + hw, sy, sx, sy + hh);
                }
                if (gy === nb.y1) {
                  pg.stroke(cr, cg, cb, glowAlpha);
                  pg.line(sx, sy - hh, sx - hw, sy); pg.line(sx, sy - hh, sx + hw, sy);
                }
                if (gy === nb.y2) {
                  pg.stroke(cr, cg, cb, glowAlpha);
                  pg.line(sx - hw, sy, sx, sy + hh); pg.line(sx + hw, sy, sx, sy + hh);
                }
                pg.noStroke();
              }
            } else if (isSidewalkCell(gx, gy)) {
              // Sidewalk tiles — lighter than ground, darker than road
              const sidewalkChecker = checker ? 8 : 0;
              const swR = baseR + 12 + sidewalkChecker;
              const swG = baseG + 15 + sidewalkChecker;
              const swB = baseB + 20 + sidewalkChecker;
              drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
                [swR, swG, swB, 180],
                [swR + 8, swG + 10, swB + 12, 60]);
            } else {
              // Regular ground tiles
              const alphaBase = checker ? 170 : 135;
              const fillColor = isOccupied
                ? [baseR + 8, baseG + 8, baseB + 14, alphaBase + 40]
                : [baseR, baseG, baseB, alphaBase];
              const strokeColor = neighborhood
                ? [baseR + 10, baseG + 15, baseB + 25, 55]
                : [20, 26, 44, 35];
              drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H, fillColor, strokeColor);
            }
          }
        }

        // ── Street furniture: neighborhood-themed kits on sidewalk cells ──
        // Scaled up ~2x from original for visibility at city zoom levels
        const FURNITURE_KIT = {
          defi: 'tech', lending: 'urban', derivatives: 'tech', options: 'nature',
          yield: 'nature', bridge: 'urban', gaming: 'urban', infra: 'tech',
          rwa: 'nature', governance: 'urban', staking: 'nature', aggregator: 'tech',
          social: 'nature', ai: 'tech', perps: 'tech',
        };

        for (let gy = 0; gy < rows; gy++) {
          for (let gx = 0; gx < cols; gx++) {
            const isOccupied = occupiedCells.has(`${gx},${gy}`);
            const isRoadFurniture = isRoadCell(gx, gy);
            if (isOccupied || isRoadFurniture) continue;
            if (landmarkCells.has(`${gx},${gy}`)) continue;

            const pos = worldToScreen(gx, gy);
            const hash = (gx * 73 + gy * 137) % 100;
            const neighborhood2 = getNeighborhoodForCell(gx, gy);
            const nId = neighborhood2 ? neighborhood2.id : 'defi';
            const kit = FURNITURE_KIT[nId] || 'urban';
            const nrgb2 = NEIGHBORHOOD_RGB[nId] || [100, 100, 100];

            if (kit === 'tech') {
              if (hash < 25) {
                // Neon lamp — tall pole with colored glow
                pg.stroke(60, 60, 80, 200); pg.strokeWeight(1.2);
                pg.line(pos.x, pos.y, pos.x, pos.y - 22);
                pg.noStroke();
                pg.fill(nrgb2[0], nrgb2[1], nrgb2[2], 180);
                pg.ellipse(pos.x, pos.y - 22, 6, 5);
                pg.fill(nrgb2[0], nrgb2[1], nrgb2[2], 30);
                pg.ellipse(pos.x, pos.y, 26, 13);
              } else if (hash < 40) {
                // Data terminal — standing kiosk
                pg.noStroke();
                pg.fill(30, 35, 50, 220);
                pg.rect(pos.x - 3, pos.y - 10, 6, 10);
                pg.fill(nrgb2[0], nrgb2[1], nrgb2[2], 140);
                pg.rect(pos.x - 2.5, pos.y - 9, 5, 4);
                pg.fill(nrgb2[0], nrgb2[1], nrgb2[2], 30);
                pg.ellipse(pos.x, pos.y, 14, 7);
              } else if (hash < 55) {
                // Tech bench — metal with LED strip
                pg.noStroke();
                pg.fill(55, 60, 75, 180);
                pg.rect(pos.x - 5, pos.y - 2, 10, 3);
                pg.fill(nrgb2[0], nrgb2[1], nrgb2[2], 100);
                pg.rect(pos.x - 5, pos.y - 3, 10, 1);
                // Legs
                pg.fill(50, 55, 70, 160);
                pg.rect(pos.x - 4, pos.y + 1, 1.5, 2);
                pg.rect(pos.x + 3, pos.y + 1, 1.5, 2);
              }
            } else if (kit === 'nature') {
              if (hash < 25) {
                // Themed tree sprite per neighborhood
                const nhId = getNeighborhoodForCell(gx, gy)?.id;
                const treeKey = nhId && NEIGHBORHOOD_ATTRACTIONS[nhId]
                  ? NEIGHBORHOOD_ATTRACTIONS[nhId].tree
                  : 'yield_tree_fruit';
                const treeSprite = getSprite(treeKey);
                if (treeSprite) {
                  const tw = 32;
                  const th = (treeSprite.height / treeSprite.width) * tw;
                  pg.image(treeSprite, pos.x - tw / 2, pos.y - th + 4, tw, th);
                } else {
                  // Procedural fallback while sprite loads
                  const treeType = (gx + gy) % 3;
                  pg.noStroke();
                  pg.fill(101, 67, 33);
                  pg.rect(pos.x - 1, pos.y - 8, 2, 8);
                  if (treeType === 0) {
                    pg.fill(34, 139, 34);
                    pg.ellipse(pos.x, pos.y - 12, 14, 10);
                  } else if (treeType === 1) {
                    pg.fill(0, 100, 0);
                    pg.triangle(pos.x - 7, pos.y - 6, pos.x + 7, pos.y - 6, pos.x, pos.y - 22);
                  } else {
                    pg.fill(50, 150, 50);
                    pg.ellipse(pos.x, pos.y - 11, 12, 8);
                    pg.fill(34, 139, 34);
                    pg.ellipse(pos.x, pos.y - 15, 10, 7);
                  }
                }
              } else if (hash < 40) {
                // Stone bench with legs
                pg.noStroke();
                pg.fill(85, 80, 75, 180);
                pg.rect(pos.x - 5, pos.y - 2, 10, 3);
                pg.fill(105, 100, 95, 150);
                pg.rect(pos.x - 5, pos.y - 3.5, 10, 1.5);
                pg.fill(75, 70, 65, 160);
                pg.rect(pos.x - 4, pos.y + 1, 1.5, 2);
                pg.rect(pos.x + 3, pos.y + 1, 1.5, 2);
              } else if (hash < 55) {
                // Flower bed — larger with more flowers
                pg.noStroke();
                pg.fill(12, 42, 18, 190);
                pg.ellipse(pos.x, pos.y - 1, 12, 6);
                const fx = [-4, -1, 2, 4, 0];
                const fy = [-1, -2, 0, -1, -3];
                pg.fill(nrgb2[0], nrgb2[1], nrgb2[2], 180);
                for (let fi = 0; fi < 5; fi++) {
                  pg.ellipse(pos.x + fx[fi], pos.y - 2 + fy[fi], 3, 2.5);
                }
              }
            } else {
              // Urban kit: street lamps, metal benches, food carts
              if (hash < 25) {
                // Street lamp — tall pole with warm glow
                pg.stroke(75, 75, 85, 200);
                pg.strokeWeight(1.2);
                pg.line(pos.x, pos.y, pos.x, pos.y - 20);
                // Lamp arm
                pg.line(pos.x, pos.y - 19, pos.x + 4, pos.y - 20);
                pg.noStroke();
                pg.fill(255, 220, 120, 140);
                pg.ellipse(pos.x + 4, pos.y - 20, 5, 4);
                pg.fill(255, 220, 120, 28);
                pg.ellipse(pos.x, pos.y, 22, 11);
              } else if (hash < 40) {
                // Park bench with backrest
                pg.noStroke();
                pg.fill(65, 65, 75, 180);
                pg.rect(pos.x - 5, pos.y - 2, 10, 3);
                pg.fill(85, 85, 95, 150);
                pg.rect(pos.x - 5, pos.y - 5, 10, 3);
                pg.fill(55, 55, 65, 160);
                pg.rect(pos.x - 4, pos.y + 1, 1.5, 2);
                pg.rect(pos.x + 3, pos.y + 1, 1.5, 2);
              } else if (hash < 55 && (nId === 'aggregator' || nId === 'gaming' || nId === 'social' || nId === 'perps' || nId === 'lending')) {
                // Food cart — bigger with canopy
                pg.noStroke();
                pg.fill(150, 75, 35, 200);
                pg.rect(pos.x - 5, pos.y - 8, 10, 8);
                pg.fill(190, 95, 45, 170);
                pg.rect(pos.x - 5, pos.y - 9, 10, 1.5);
                // Canopy
                pg.fill(nrgb2[0], nrgb2[1], nrgb2[2], 120);
                pg.ellipse(pos.x, pos.y - 13, 14, 7);
                // Wheels
                pg.fill(50, 50, 55, 180);
                pg.ellipse(pos.x - 4, pos.y + 1, 3, 3);
                pg.ellipse(pos.x + 4, pos.y + 1, 3, 3);
              }
            }
          }
        }

        // ── Themed trees for tech/urban neighborhoods (separate pass) ──
        // Nature kit already has trees at hash < 25; this adds them to other kits
        for (let gy = 0; gy < rows; gy++) {
          for (let gx = 0; gx < cols; gx++) {
            if (occupiedCells.has(`${gx},${gy}`)) continue;
            if (isRoadCell(gx, gy)) continue;
            if (landmarkCells.has(`${gx},${gy}`)) continue;
            const neighborhood3 = getNeighborhoodForCell(gx, gy);
            const nId3 = neighborhood3 ? neighborhood3.id : null;
            if (!nId3) continue;
            const kit3 = FURNITURE_KIT[nId3] || 'urban';
            if (kit3 === 'nature') continue; // already has trees above
            const treeHash = (gx * 31 + gy * 97) % 100;
            if (treeHash >= 12) continue; // ~12% density
            const treeAttr = NEIGHBORHOOD_ATTRACTIONS[nId3];
            if (!treeAttr) continue;
            const treeSprite = getSprite(treeAttr.tree);
            if (!treeSprite) continue;
            const pos3 = worldToScreen(gx, gy);
            const tw = 28;
            const th = (treeSprite.height / treeSprite.width) * tw;
            pg.image(treeSprite, pos3.x - tw / 2, pos3.y - th + 4, tw, th);
          }
        }

        pg.pop();
      }

      // ── Pre-render street furniture (lamps) to off-screen buffer ──
      // Buildings are now drawn per-frame with depth sorting for proper entity occlusion.
      function renderBuildingsToBuffer() {
        const wb = worldBoundsRef.current;
        const bg = buildingBufferRef.current;
        if (!bg) return;

        bg.clear();
        bg.noSmooth();
        bg.pixelDensity(1);

        bg.push();
        bg.translate(-wb.minX, -wb.bMinY);

        // ── Bake street lamp sprites ──
        const lampSprite = getSprite('env_street-lamp');
        if (lampSprite) {
          const lamps = getLampPositions();
          for (const lamp of lamps) {
            const lampScale = 0.7;
            const lw = lampSprite.width * lampScale;
            const lh = lampSprite.height * lampScale;
            bg.image(lampSprite, lamp.x - lw / 2, lamp.y - lh, lw, lh);
          }
        }

        bg.pop();
        needsBufferRebuildRef.current = false;
      }

      p.setup = () => {
        const w = containerRef.current.offsetWidth;
        const h = containerRef.current.offsetHeight;
        p.createCanvas(w, h);
        p.pixelDensity(1);
        p.noSmooth();
        p.frameRate(30);
        starsRef.current = createStars(w, h);
        p5ReadyRef.current = true;

        // ── Compute world bounds for off-screen buffers ──
        const OUTSKIRT = 5;
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        for (let gy = -OUTSKIRT; gy < rows + OUTSKIRT; gy++) {
          for (let gx = -OUTSKIRT; gx < cols + OUTSKIRT; gx++) {
            const s = worldToScreen(gx, gy);
            if (s.x - TILE_W / 2 < minX) minX = s.x - TILE_W / 2;
            if (s.x + TILE_W / 2 > maxX) maxX = s.x + TILE_W / 2;
            if (s.y - TILE_H / 2 < minY) minY = s.y - TILE_H / 2;
            if (s.y + TILE_H / 2 > maxY) maxY = s.y + TILE_H / 2;
          }
        }
        // Pad for safety
        minX -= 32; maxX += 32; minY -= 32; maxY += 32;
        const gW = Math.ceil(maxX - minX);
        const gH = Math.ceil(maxY - minY);

        // Building buffer needs extra height above for tall buildings
        // Mega tier (10x) * sponsor sprite (128px) = 1280px max building height + margin
        const bMinY = minY - 1500; // buildings extend upward
        const bH = Math.ceil(maxY - bMinY);

        worldBoundsRef.current = { minX, minY, w: gW, h: gH, bMinY, bH };

        // Compute fit scale: zoom level that shows entire city in viewport
        const fitScale = Math.min(w / gW, h / gH) * 0.9; // 90% to leave margin
        fitScaleRef.current = Math.max(0.15, Math.min(0.8, fitScale));
        scaleRef.current = fitScaleRef.current;

        // Cap buffer sizes — 8192 supports up to very large grids
        // Current grid: (115+86) * TILE_W/2 ≈ 3216px; well within limits
        const maxDim = 8192;
        const groundW = Math.min(gW, maxDim);
        const groundH = Math.min(gH, maxDim);
        const bldgW = Math.min(gW, maxDim);
        const bldgH = Math.min(bH, maxDim);

        groundBufferRef.current = p.createGraphics(groundW, groundH);
        buildingBufferRef.current = p.createGraphics(bldgW, bldgH);

        console.log(`[Buffer] Ground: ${groundW}x${groundH}, Buildings: ${bldgW}x${bldgH}`);

        // Initial ground render
        renderGroundToBuffer();

        // Compute street lamp positions along roads
        computeLampPositions();

        // Zoom is handled via p.mouseWheel (defined after p.draw)
      };

      p.draw = () => {
        // Per-frame tick: move pedestrians, vehicles, boats smoothly
        tickDynamicLayer();

        frameCountRef.current++;
        const fc = frameCountRef.current;

        // ── Water animation: cycle frame offset every 8 frames (~4fps at 30fps) ──
        if (fc % 8 === 0) {
          waterFrameOffsetRef.current = (waterFrameOffsetRef.current + 1) % 4;
          // NO buffer rebuild — water animation now handled in dynamic layer
        }

        const currentBuildings = buildingsRef.current;
        const currentParticles = particlesRef.current;
        const currentFlash = globalFlashRef.current;
        const cam = camRef.current;

        // ── Day/Night state ──
        const dn = getDayNight();

        // ── Background (shifts with time of day) ──
        p.background(dn.bgR, dn.bgG, dn.bgB);

        // Horizon gradient during dawn/dusk (subtle warm bands)
        if (dn.warm > 0.1) {
          p.noStroke();
          const horizonY = p.height * 0.45;
          for (let i = 0; i < 6; i++) {
            const frac = i / 6;
            p.fill(200, 130 + frac * 40, 60, dn.warm * (1 - frac) * 25);
            p.rect(0, horizonY + i * 30, p.width, 30);
          }
        }

        // ── Stars (screen-space, fade with daylight) ──
        if (starsRef.current && dn.starAlpha > 0.01) {
          p.noStroke();
          for (const star of starsRef.current) {
            const twinkle = star.opacity + Math.sin(fc * star.twinkleSpeed) * 0.12;
            p.fill(180, 220, 255, twinkle * dn.starAlpha * 255);
            p.rect(star.x, star.y, star.size, star.size);
          }
        }

        // ETH price sky tint moved to screen-space overlay after p.pop() (Task 10)

        // ── Camera flyTo animation (smooth lerp) ──
        const camTarget = cameraTargetRef.current;
        if (camTarget) {
          const elapsed = Date.now() - camTarget.startTime;
          const t = Math.min(elapsed / camTarget.duration, 1);
          const ease2 = 1 - Math.pow(1 - t, 3); // ease-out cubic
          camRef.current.x = camTarget.fromX + (camTarget.toX - camTarget.fromX) * ease2;
          camRef.current.y = camTarget.fromY + (camTarget.toY - camTarget.fromY) * ease2;
          scaleRef.current = camTarget.fromScale + (camTarget.toScale - camTarget.fromScale) * ease2;
          if (t >= 1) cameraTargetRef.current = null;
        }

        // ── Auto-tour: cycle through neighborhoods every 6 seconds ──
        const tour = autoTourRef.current;
        if (tour.active && !tour.paused && !dragRef.current.active) {
          const TOUR_INTERVAL = 6000; // 6 seconds per stop
          const now = Date.now();
          if (now - tour.lastSwitch > TOUR_INTERVAL) {
            const hoods = NEIGHBORHOODS;
            const hood = hoods[tour.index % hoods.length];
            const centerGX = (hood.bounds.x1 + hood.bounds.x2) / 2;
            const centerGY = (hood.bounds.y1 + hood.bounds.y2) / 2;
            const hoodCenter = worldToScreen(centerGX, centerGY);
            const gc = worldToScreen(gridCenterGX, gridCenterGY);
            const targetCamX = -(hoodCenter.x - gc.x);
            const targetCamY = -(hoodCenter.y - gc.y);
            // Alternate between zoom levels for variety
            const zoomLevels = [1.2, 0.9, 1.4, 1.0, 1.1, 0.8, 1.3, 1.0, 0.7, 1.5, 0.85, 1.1];
            const targetZoom = zoomLevels[tour.index % zoomLevels.length];
            cameraTargetRef.current = {
              fromX: camRef.current.x, fromY: camRef.current.y,
              fromScale: scaleRef.current,
              toX: targetCamX, toY: targetCamY, toScale: targetZoom,
              startTime: now, duration: 1800, // 1.8s smooth transition
            };
            tour.index++;
            tour.lastSwitch = now;
          }
        }

        // ── Camera transform (with zoom) ──
        p.push();
        const gridCenter = worldToScreen(gridCenterGX, gridCenterGY);
        const scale = scaleRef.current;
        p.translate(p.width / 2 + cam.x, p.height / 2 + cam.y);
        p.scale(scale);
        p.translate(-gridCenter.x, -gridCenter.y);

        // ── Viewport culling bounds (world-space) ──
        const vpLeft = (-p.width / 2 - cam.x) / scale + gridCenter.x;
        const vpRight = (p.width / 2 - cam.x) / scale + gridCenter.x;
        const vpTop = (-p.height / 2 - cam.y) / scale + gridCenter.y;
        const vpBottom = (p.height / 2 - cam.y) / scale + gridCenter.y;
        // Inverse scale factor for text rendering (keeps labels readable at any zoom)
        const invScale = 1 / scale;
        const vpMarginGround = 200;

        // ── Ambient city glow (shifts warm at dawn/dusk) ──
        p.noStroke();
        for (let r = 280; r > 0; r -= 40) {
          const alpha = (1 - r / 280) * dn.glowIntensity;
          p.fill(dn.glowR, dn.glowG, dn.glowB, alpha * 255);
          p.ellipse(gridCenter.x, gridCenter.y - 40, r * 5, r * 2.5);
        }

        // ── City brightness (txCount driven, weather-modulated) ──
        // Floor raised to 0.7 so city is always well-lit (was 0.35 — way too dark with no data)
        const txCount = blockDataRef.current?.transactionCount || 0;
        let cityBrightness = Math.min(1.0, 0.7 + txCount / 500);
        // Weather dims scene: storm → 0.6x, rain → 0.75x, clouds → 0.9x
        {
          const cw = weatherRef.current;
          const wSt = cw?.getState?.() || 'clear';
          const wIn = cw?.intensity || 0;
          if (wSt === 'storm')       cityBrightness *= lerp(0.8, 0.55, wIn);
          else if (wSt === 'rain')   cityBrightness *= lerp(0.9, 0.7, wIn);
          else if (wSt === 'clouds') cityBrightness *= lerp(1.0, 0.85, wIn);
        }

        // ── Layer 0: Ground buffer (pre-rendered outskirts + ground tiles) ──
        if (groundBufferRef.current) {
          const wb = worldBoundsRef.current;
          const groundBrightness = Math.floor(lerp(180, 255, dn.day) * cityBrightness);
          p.tint(groundBrightness, groundBrightness, groundBrightness + 5, 255);
          p.image(groundBufferRef.current, wb.minX, wb.minY);
          p.noTint();
        }

        // ── Animated water overlay (Layer 2 dynamic) ──
        {
          const wfo = waterFrameOffsetRef.current;
          if (wfo > 0) { // Only draw overlay when not frame 0 (frame 0 is in ground buffer)
            p.noStroke();

            for (let gy = 0; gy < rows; gy++) {
              for (let gx = 0; gx < cols; gx++) {
                const cellType = getCellType(gx, gy);
                if (cellType < CELL.WATER_DEEP || cellType > CELL.WATER_FOAM) continue;

                // Viewport cull
                const pos = worldToScreen(gx, gy);
                if (pos.x < vpLeft - TILE_W || pos.x > vpRight + TILE_W ||
                    pos.y < vpTop - TILE_H || pos.y > vpBottom + TILE_H) continue;

                // Determine water type and stagger coefficients
                let spritePrefix, s1, s2;
                if (cellType === CELL.WATER_DEEP)       { spritePrefix = 'water/deep_';    s1 = 3;  s2 = 7;  }
                else if (cellType === CELL.WATER_MID)    { spritePrefix = 'water/mid_';     s1 = 5;  s2 = 11; }
                else if (cellType === CELL.WATER_SHLW)   { spritePrefix = 'water/shallow_'; s1 = 7;  s2 = 13; }
                else if (cellType === CELL.WATER_FOAM)   { spritePrefix = 'water/foam_';    s1 = 11; s2 = 17; }
                else continue;

                const frameIdx = (gx * s1 + gy * s2 + wfo) % 4;
                if (frameIdx === 0) continue; // Frame 0 already in ground buffer

                const sprite = getSprite(spritePrefix + frameIdx);
                if (sprite) {
                  p.image(sprite, pos.x - TILE_W / 2, pos.y - TILE_H / 2, TILE_W, TILE_H);
                }
              }
            }
          }
        }

        // ── Sky tint overlay (EST day/night color wash) ──
        // Weather suppresses warm tints: storm clouds block dawn/dusk glow
        {
          let effectiveSkyAlpha = dn.skyAlpha;
          let effectiveSkyTint = dn.skyTint;
          const cw = weatherRef.current;
          const wSt = cw?.getState?.() || 'clear';
          const wIn = cw?.intensity || 0;
          if (wSt !== 'clear' && (dn.warm > 0.05)) {
            // Suppress warm tint during bad weather — replace with cool gray
            const suppress = wSt === 'storm' ? 0.8 : wSt === 'rain' ? 0.6 : 0.3;
            const mix = suppress * wIn;
            effectiveSkyTint = [
              lerp(dn.skyTint[0], 40, mix),   // Pull R toward gray
              lerp(dn.skyTint[1], 45, mix),   // Pull G toward gray
              lerp(dn.skyTint[2], 55, mix),   // Pull B toward slightly blue-gray
            ];
            effectiveSkyAlpha *= (1 - mix * 0.5); // Also reduce alpha
          }
          if (effectiveSkyAlpha > 0.01) {
            p.noStroke();
            p.fill(effectiveSkyTint[0], effectiveSkyTint[1], effectiveSkyTint[2], effectiveSkyAlpha * 255);
            p.rect(vpLeft - 100, vpTop - 100, vpRight - vpLeft + 200, vpBottom - vpTop + 200);
          }
        }

        // ── Street lamps (subtle ground glow only — sprites baked in building buffer) ──
        if (dn.lampOn > 0.3) {
          const lamps = getLampPositions();
          const lampAlpha = dn.lampOn * 0.2 * 255;
          p.noStroke();
          for (const lamp of lamps) {
            if (lamp.x < vpLeft - 30 || lamp.x > vpRight + 30 ||
                lamp.y < vpTop - 30 || lamp.y > vpBottom + 30) continue;
            // Subtle ground glow only — lamp sprite is in building buffer
            p.fill(LAMP_LIGHT_COLOR[0], LAMP_LIGHT_COLOR[1], LAMP_LIGHT_COLOR[2], lampAlpha);
            p.ellipse(lamp.x, lamp.y, LAMP_LIGHT_RADIUS_X, LAMP_LIGHT_RADIUS_Y);
          }
        }

        // ── Chain Islands ──
        if (scale >= 0.2) {
          for (const island of CHAIN_ISLANDS) {
            const iPos = worldToScreen(island.islandGx, island.islandGy);

            if (iPos.x < vpLeft - 200 || iPos.x > vpRight + 200 ||
                iPos.y < vpTop - 200 || iPos.y > vpBottom + 200) continue;

            // Island base
            p.noStroke();
            p.fill(island.color[0], island.color[1], island.color[2], 60);
            p.ellipse(iPos.x, iPos.y + 4, 60, 30);
            p.fill(island.color[0] * 0.5, island.color[1] * 0.5, island.color[2] * 0.5, 180);
            p.ellipse(iPos.x, iPos.y, 40, 20);

            // Beacon light
            const beaconAlpha = (Math.sin(fc * 0.03 + island.angle) * 0.5 + 0.5) * 200;
            p.fill(island.color[0], island.color[1], island.color[2], beaconAlpha);
            p.ellipse(iPos.x, iPos.y - 12, 6, 4);

            // Chain label
            p.fill(island.color[0], island.color[1], island.color[2], 200);
            p.textAlign(p.CENTER, p.BOTTOM);
            p.textSize(8 / scale);
            p.text(island.label, iPos.x, iPos.y - 18);
          }
        }

        // ── Ferry Boats on water ──────────────────────────────────────
        if (scale >= 0.4) {
          const currentBoats = getBoats();
          const vpMarginBoat = 100;
          for (const boat of currentBoats) {
            // Viewport culling
            if (boat.x < vpLeft - vpMarginBoat || boat.x > vpRight + vpMarginBoat ||
                boat.y < vpTop - vpMarginBoat || boat.y > vpBottom + vpMarginBoat) continue;

            const bt = boat.boatType;
            const bx = boat.x;
            // Gentle bobbing on water
            const bob = Math.sin(fc * 0.04 + boat.bobPhase) * 1.5;
            const by = boat.y + bob;
            const sz = bt.size;
            const halfW = sz / 2;
            const halfH = sz / 4;

            // ── Wake trail (3 chevrons behind the boat) ──
            if (!boat.idle && boat.speed > 0) {
              const wakeDir = boat.heading + Math.PI; // opposite of travel direction
              const cosH = Math.cos(wakeDir);
              const sinH = Math.sin(wakeDir);
              for (let w = 0; w < 3; w++) {
                const wDist = 6 + w * 5;
                const wAlpha = 60 - w * 18;
                const wx = bx + cosH * wDist;
                const wy = by + sinH * wDist * 0.5; // iso foreshortened
                const chevW = 3 + w * 1.5;
                const chevH = chevW * 0.5;
                // Two lines forming a chevron V shape
                p.stroke(180, 220, 255, wAlpha);
                p.strokeWeight(0.8);
                p.line(wx - chevW, wy, wx, wy - chevH);
                p.line(wx, wy - chevH, wx + chevW, wy);
                p.noStroke();
              }
            }

            // ── Boat body — directional sprite or procedural fallback ──
            const boatDirSuffix = getDirectionSuffix(
              Math.cos(boat.heading || 0),
              Math.sin(boat.heading || 0)
            );
            const boatCategory = (bt.id === 'layerzero' || bt.id === 'stargate') ? 'cargo' : 'speedboat';
            const boatDirKey = `boat_${boatCategory}_${boatDirSuffix}`;
            const boatSprite = getSprite(boatDirKey);
            if (boatSprite) {
              const bSprW = sz * 2.0;
              const bSprH = bSprW * (boatSprite.height / boatSprite.width);
              p.image(boatSprite, bx - bSprW / 2, by - bSprH * 0.7, bSprW, bSprH);
            } else {
              // Procedural fallback
              p.fill(bt.color[0], bt.color[1], bt.color[2], 220);
              p.noStroke();
              p.quad(bx, by - halfH, bx + halfW, by, bx, by + halfH, bx - halfW, by);
              p.fill(
                Math.min(255, bt.color[0] + 60),
                Math.min(255, bt.color[1] + 60),
                Math.min(255, bt.color[2] + 60), 120
              );
              p.quad(bx, by - halfH + 1, bx + halfW * 0.6, by, bx, by + halfH - 1, bx - halfW * 0.6, by);
            }

            // ── Night lantern (small yellow glow) ──
            if (dn.night > 0.3) {
              const lanternAlpha = dn.night * 200;
              // Lantern dot
              p.fill(255, 220, 80, lanternAlpha);
              p.noStroke();
              p.ellipse(bx, by - halfH - 2, 2.5, 2.5);
              // Soft glow around lantern
              p.fill(255, 200, 60, dn.night * 30);
              p.ellipse(bx, by - halfH - 2, 8, 6);
            }
          }
        }

        // ── Neighborhood labels — DISABLED until city architecture is finalized ──
        // (kept for re-enable later)

        const currentScale = scaleRef.current;

        // ── Layer 1: Building buffer (pre-rendered building sprites) ──
        if (buildingBufferRef.current) {
          const wb = worldBoundsRef.current;
          const bldgBrightness = Math.floor(lerp(190, 255, dn.day) * cityBrightness);
          p.tint(bldgBrightness, bldgBrightness + 2, bldgBrightness + 6, 255);
          p.image(buildingBufferRef.current, wb.minX, wb.bMinY);
          p.noTint();
        }

        // ── Depth-sorted rendering: buildings + entities interleaved for proper occlusion ──
        // Entity collection + helpers (defined at draw scope, used in building loop below)
        const _depthEntities = [];
        let _eIdx = 0;
        const _bldgBrightness = lerp(190, 255, dn.day) * cityBrightness / 255;

        // Collect visible pedestrians
        {
          const peds = getPedestrians();
          if (peds) {
            for (let i = 0; i < peds.length; i++) {
              const ped = peds[i];
              if (ped.x < vpLeft - 50 || ped.x > vpRight + 50 ||
                  ped.y < vpTop - 50 || ped.y > vpBottom + 50) continue;
              _depthEntities.push({ t: 0, y: ped.y, d: ped, i });
            }
          }
        }

        // Collect visible vehicles + build route map
        let _vehRouteMap = {};
        {
          const vehs = getVehicles();
          if (vehs && vehs.length > 0) {
            const routes = getVehicleRoutes();
            for (const r of routes) _vehRouteMap[r.name] = r;
            for (const veh of vehs) {
              if (veh.x < vpLeft - 80 || veh.x > vpRight + 80 ||
                  veh.y < vpTop - 80 || veh.y > vpBottom + 80) continue;
              _depthEntities.push({ t: 1, y: veh.y, d: veh });
            }
          }
        }

        _depthEntities.sort((a, b) => a.y - b.y);

        // Helper: draw one pedestrian
        const _drawPed = (ped, pedIdx) => {
          const age = Date.now() - ped.spawnTime;
          const fadeIn = Math.min(age / 300, 1);
          const bob = Math.sin(fc * 0.15 + ped.x * 0.01) * 0.5;
          if (currentScale >= 0.8) {
            const pt = ped.pedType || { bodyColor: '#888888', headColor: '#fde68a', hasHat: false, charType: 'business-person' };
            const charType = pt.charType || 'business-person';
            const ddx = ped.targetX - ped.x;
            const ddy = ped.targetY - ped.y;
            const dirIdx = (ddx === 0 && ddy === 0) ? 0 : movementToDirectionIndex(ddx, ddy);
            const frameIdx = Math.floor(fc / 8 + pedIdx) % WALK_FRAME_COUNT;
            const spriteKey = `char_${charType}_${dirIdx}_${frameIdx}`;
            const sprite = getSprite(spriteKey);
            if (sprite) {
              const pedSprW = 18;
              const pedSprH = pedSprW * (sprite.height / sprite.width);
              p.tint(255, 255 * fadeIn);
              p.image(sprite, ped.x - pedSprW / 2, ped.y + bob - pedSprH * 0.8, pedSprW, pedSprH);
              p.noTint();
            } else {
              const [cr, cg, cb] = hexRgb(pt.bodyColor);
              const [hr, hg, hb] = hexRgb(pt.headColor);
              const pedH = 10, pedW = 4;
              p.fill(0, 0, 0, 40 * fadeIn); p.noStroke();
              p.ellipse(ped.x, ped.y + 1, pedW * 2, pedW);
              const walkPhase = Math.sin(fc * 0.2 + ped.x * 0.05);
              p.fill(cr * 0.6, cg * 0.6, cb * 0.6, 200 * fadeIn);
              p.rect(ped.x - 2 + walkPhase, ped.y + bob - 3, 1, 3);
              p.rect(ped.x + 1 - walkPhase, ped.y + bob - 3, 1, 3);
              p.fill(cr, cg, cb, 220 * fadeIn);
              p.rect(ped.x - pedW / 2, ped.y + bob - pedH + 3, pedW, pedH - 6);
              p.fill(hr, hg, hb, 220 * fadeIn);
              p.rect(ped.x - 2, ped.y + bob - pedH, 3, 3);
              if (pt.hasHat) {
                p.fill(cr, cg, cb, 200 * fadeIn);
                p.rect(ped.x - 2, ped.y + bob - pedH - 1, 4, 1);
              }
            }
          } else {
            const [ncr, ncg, ncb] = hexRgb(ped.color);
            const ps = 1.5;
            p.fill(ncr, ncg, ncb, 30 * fadeIn); p.noStroke();
            p.ellipse(ped.x, ped.y + bob, ps * 3, ps * 1.5);
            p.fill(ncr, ncg, ncb, 200 * fadeIn);
            p.rect(ped.x - ps * 0.5, ped.y + bob - ps * 2, ps, ps * 2);
            p.fill(255, 220, 180, 200 * fadeIn);
            p.rect(ped.x - ps * 0.4, ped.y + bob - ps * 2.8, ps * 0.8, ps * 0.8);
          }
        };

        // Helper: draw one vehicle
        const _drawVeh = (veh) => {
          const vt = veh.vehType || { id: 'sedan', bodyColor: '#44AAFF', size: 4 };
          const [cr, cg, cb] = hexRgb(vt.bodyColor);
          const s = veh.size;
          let nx = 0, ny = 0;
          {
            const route = _vehRouteMap[veh.routeName];
            if (route && route.cells && route.cells.length > 1) {
              const nextIdx = (veh.routeIdx + 1) % route.cells.length;
              const target = route.cells[nextIdx];
              const ddx = target.x - veh.x;
              const ddy = target.y - veh.y;
              const dd = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
              nx = ddx / dd; ny = ddy / dd;
            } else {
              nx = Math.cos(veh.heading || 0); ny = Math.sin(veh.heading || 0);
            }
          }
          const nightGlow = dn.night;
          if (currentScale >= 0.8) {
            const dirSuffix = getDirectionSuffix(nx, ny);
            const vehDirKey = `veh_${vt.id}_${dirSuffix}`;
            const vehSprite = getSprite(vehDirKey);
            p.noStroke();
            p.fill(0, 0, 0, 35);
            p.ellipse(veh.x, veh.y + 2, s * 4, s * 1.5);
            if (vehSprite) {
              const vSprW = s * 3.5;
              const vSprH = vSprW * (vehSprite.height / vehSprite.width);
              p.image(vehSprite, veh.x - vSprW / 2, veh.y - vSprH * 0.7, vSprW, vSprH);
            } else {
              const bodyLen = s * 1.8;
              const bodyWid = s * 0.7;
              const px = -ny, py = nx;
              const fx = veh.x + nx * bodyLen * 0.5;
              const fy = veh.y + ny * bodyLen * 0.5;
              const rx = veh.x + px * bodyWid * 0.5;
              const ry = veh.y + py * bodyWid * 0.5;
              const bkx = veh.x - nx * bodyLen * 0.5;
              const bky = veh.y - ny * bodyLen * 0.5;
              const lx = veh.x - px * bodyWid * 0.5;
              const ly = veh.y - py * bodyWid * 0.5;
              p.fill(cr, cg, cb, 230);
              p.beginShape();
              p.vertex(fx, fy); p.vertex(rx, ry); p.vertex(bkx, bky); p.vertex(lx, ly);
              p.endShape(p.CLOSE);
              const roofOff = s * 0.35;
              const roofScale = 0.55;
              p.fill(cr + 30, cg + 30, cb + 30, 200);
              p.beginShape();
              p.vertex(veh.x + nx * bodyLen * 0.25, veh.y + ny * bodyLen * 0.25 - roofOff);
              p.vertex(veh.x + px * bodyWid * roofScale * 0.5, veh.y + py * bodyWid * roofScale * 0.5 - roofOff);
              p.vertex(veh.x - nx * bodyLen * 0.25, veh.y - ny * bodyLen * 0.25 - roofOff);
              p.vertex(veh.x - px * bodyWid * roofScale * 0.5, veh.y - py * bodyWid * roofScale * 0.5 - roofOff);
              p.endShape(p.CLOSE);
              p.fill(160, 210, 255, 160);
              const wScale = 0.35;
              p.beginShape();
              p.vertex(veh.x + nx * bodyLen * 0.2, veh.y + ny * bodyLen * 0.2 - roofOff);
              p.vertex(veh.x + px * bodyWid * wScale * 0.5, veh.y + py * bodyWid * wScale * 0.5 - roofOff);
              p.vertex(veh.x - nx * bodyLen * 0.05, veh.y - ny * bodyLen * 0.05 - roofOff);
              p.vertex(veh.x - px * bodyWid * wScale * 0.5, veh.y - py * bodyWid * wScale * 0.5 - roofOff);
              p.endShape(p.CLOSE);
            }
            const bw = s * 1.5, bh2 = s * 0.75;
            const hlAlpha = 150 + nightGlow * 105;
            const hlGlowSize = 3 + nightGlow * 5;
            const frontX = veh.x + nx * bw * 0.8;
            const frontY = veh.y + ny * bh2 * 0.8;
            if (nightGlow > 0.1) {
              p.fill(255, 240, 180, nightGlow * 40);
              p.ellipse(frontX + nx * hlGlowSize, frontY + ny * hlGlowSize, hlGlowSize * 3, hlGlowSize * 1.5);
            }
            p.fill(255, 240, 180, hlAlpha);
            p.ellipse(frontX - ny * 1.5, frontY + nx * 1.5, 2, 2);
            p.ellipse(frontX + ny * 1.5, frontY - nx * 1.5, 2, 2);
            const rearX = veh.x - nx * bw * 0.8;
            const rearY = veh.y - ny * bh2 * 0.8;
            const blAlpha = 120 + nightGlow * 80;
            p.fill(255, 30, 30, blAlpha);
            p.ellipse(rearX - ny * 1.5, rearY + nx * 1.5, 1.5, 1.5);
            p.ellipse(rearX + ny * 1.5, rearY - nx * 1.5, 1.5, 1.5);
          } else {
            p.noStroke();
            p.fill(0, 0, 0, 40);
            p.ellipse(veh.x, veh.y + 2, s * 1.2, s * 0.4);
            const glowA = 30 + nightGlow * 30;
            p.fill(255, 240, 180, glowA);
            p.ellipse(veh.x + nx * s * 1.5, veh.y + ny * s * 1.5, s * 3, s * 1.5);
            const bl = s * 0.8, bwd = s * 0.3;
            const ppx = -ny, ppy = nx;
            p.fill(cr, cg, cb, 220);
            p.beginShape();
            p.vertex(veh.x + nx * bl, veh.y + ny * bl);
            p.vertex(veh.x + ppx * bwd, veh.y + ppy * bwd);
            p.vertex(veh.x - nx * bl, veh.y - ny * bl);
            p.vertex(veh.x - ppx * bwd, veh.y - ppy * bwd);
            p.endShape(p.CLOSE);
          }
        };

        const _drawEntity = (e) => { if (e.t === 0) _drawPed(e.d, e.i); else _drawVeh(e.d); };

        const bldgMargin = 1200;
        const tierDims = {};
        for (const tierName of ['tiny', 'small', 'medium', 'large', 'skyscraper', 'mega']) {
          const td = SIZE_TIERS[tierName];
          const fp = td.footprint || 3;
          // tw/th estimate building footprint in world space for overlay positioning
          // ts = tierScale: ratio of footprint to a reference size (medium=3) for effect scaling
          tierDims[tierName] = { fp, tw: TILE_W * fp, th: TILE_H * fp, ts: fp / 3 };
        }

        if (currentBuildings && currentBuildings.length > 0) {
          // Cache sorted order — only re-sort when buildings array reference changes
          if (currentBuildings !== lastBuildingsRef.current) {
            lastBuildingsRef.current = currentBuildings;
            sortedBuildingsRef.current = [...currentBuildings].sort((a, b) => {
              const da = a.gridX + a.gridY;
              const db = b.gridX + b.gridY;
              return da !== db ? da - db : a.gridX - b.gridX;
            });
            const cells = new Set();
            for (const b of currentBuildings) cells.add(`${b.gridX},${b.gridY}`);
            occupiedCellsRef.current = cells;
            // Trigger building buffer rebuild when buildings change
            needsBufferRebuildRef.current = true;
          }
          const sorted = sortedBuildingsRef.current;
          const activityStates = getAllBuildingActivity();

          for (const building of sorted) {
            const pos = worldToScreen(building.gridX, building.gridY);

            // Viewport culling
            if (pos.x < vpLeft - bldgMargin || pos.x > vpRight + bldgMargin ||
                pos.y < vpTop - bldgMargin * 3 || pos.y > vpBottom + bldgMargin) {
              continue;
            }

            // Draw entities BEHIND this building (lower isometric depth)
            while (_eIdx < _depthEntities.length && _depthEntities[_eIdx].y < pos.y) {
              _drawEntity(_depthEntities[_eIdx]);
              _eIdx++;
            }

            // Draw building sprite (per-frame for depth-sorted occlusion)
            {
              const footprint = SIZE_TIERS[building.sizeTier || 'medium']?.footprint || 3;
              const bldgSprite = getSprite(building.sprite);
              if (bldgSprite) {
                const targetWidth = footprint * TILE_W;
                const sprScale = (targetWidth / bldgSprite.width) * (building.scaleMod || 1);
                const sw = bldgSprite.width * sprScale;
                const sh = bldgSprite.height * sprScale;
                const btr = building.isSponsor ? 255 : 220;
                const btg = building.isSponsor ? 250 : 223;
                const btb = building.isSponsor ? 240 : 228;
                p.tint(
                  Math.floor(btr * _bldgBrightness),
                  Math.floor(btg * _bldgBrightness),
                  Math.floor(btb * _bldgBrightness),
                  255
                );
                p.image(bldgSprite, pos.x - sw / 2, pos.y + TILE_H / 2 - sh, sw, sh);
                p.noTint();
              }
            }

            const bh = BUILDING_HEIGHTS[building.type] || 80;
            const td = tierDims[building.sizeTier || 'medium'] || tierDims.medium;
            const tierScale = td.ts;
            const scaledTileW = td.tw;
            const scaledTileH = td.th;

            // ── Building Activity Glow (3-tier: dormant / active / hot) ──
            if (building.protocol) {
              const activity = activityStates[building.protocol] || 'dormant';
              const hoodColor = SECTOR_COLORS[building.sector] || [18, 170, 255];
              const bx = pos.x;
              const by = pos.y;

              if (activity === 'dormant') {
                // At night, dark desaturation overlay on dormant buildings
                if (dn.night > 0.3) {
                  p.noStroke();
                  p.fill(5, 8, 16, dn.night * 80);
                  const tier = SIZE_TIERS[building.sizeTier || 'medium'];
                  const w = (tier?.footprint || 3) * TILE_W * 0.7;
                  const h = w * 0.5;
                  p.ellipse(bx, by, w, h);
                }
              } else if (activity === 'active') {
                // Warm base glow
                const glowAlpha = 20 + dn.night * 40;
                p.noStroke();
                p.fill(hoodColor[0], hoodColor[1], hoodColor[2], glowAlpha);
                p.ellipse(bx, by + 4, 40, 20);

                // Window lights at night (deterministic pattern per building)
                if (dn.night > 0.3 && scale >= 0.6) {
                  p.fill(255, 230, 170, 60 + dn.night * 80);
                  for (let wy = -12; wy < 0; wy += 5) {
                    for (let wx = -6; wx <= 6; wx += 4) {
                      const seed = ((building.gridX || 0) * 1000 + (building.gridY || 0) * 100 + (wy + 16) * 10 + (wx + 8)) * 2654435761;
                      if ((seed & 0xFF) > 76) { // ~70% lit
                        p.rect(bx + wx, by + wy, 2, 2);
                      }
                    }
                  }
                }
              } else if (activity === 'hot') {
                // Vivid glow halo
                const glowAlpha = 40 + dn.night * 80;
                p.noStroke();
                p.fill(hoodColor[0], hoodColor[1], hoodColor[2], glowAlpha * 0.4);
                p.ellipse(bx, by + 4, 70, 35);
                p.fill(hoodColor[0], hoodColor[1], hoodColor[2], glowAlpha);
                p.ellipse(bx, by + 4, 40, 20);

                // Bright window lights (deterministic pattern per building)
                if (dn.night > 0.2 && scale >= 0.5) {
                  p.fill(255, 240, 200, 100 + dn.night * 100);
                  for (let wy = -16; wy < 0; wy += 4) {
                    for (let wx = -8; wx <= 8; wx += 3) {
                      const seed = ((building.gridX || 0) * 1000 + (building.gridY || 0) * 100 + (wy + 20) * 10 + (wx + 10)) * 2654435761;
                      if ((seed & 0xFF) > 38) { // ~85% lit
                        p.rect(bx + wx, by + wy, 2, 3);
                      }
                    }
                  }
                }

                // Rooftop beacon (pulsing red dot)
                const beaconAlpha = (Math.sin(fc * 0.06) * 0.5 + 0.5) * (80 + dn.night * 175);
                p.fill(255, 40, 40, beaconAlpha);
                p.ellipse(bx, by - 20, 4, 3);
              }
            }

            // ── Sponsor glow (data-driven, not fake sine) ──
            if (building.isSponsor && scale >= 0.4) {
              const bd = blockDataRef.current;
              let dataIntensity = 0.3; // baseline

              if (bd) {
                const proto = building.protocol;
                if (proto === 'Alchemy') {
                  // Alchemy powers the RPC — glow scales with transaction throughput
                  dataIntensity = Math.min(1, (bd.transactionCount || 0) / 200);
                } else if (proto === 'Dune') {
                  // Dune — volume trend (higher volume = brighter)
                  dataIntensity = Math.min(1, (bd.volumeUsd || 0) / 500000);
                } else if (proto === 'LayerZero' || proto === 'Stargate') {
                  // LayerZero — bridge activity
                  dataIntensity = Math.min(1, (bd.bridgeCount || 0) / 10);
                } else if (proto === 'GMX') {
                  // GMX — ETH price movement (volatility = activity)
                  dataIntensity = Math.min(1, Math.abs(bd.ethPriceChange || 0) * 50 + 0.3);
                } else if (proto === 'Robinhood') {
                  // Robinhood — active protocols (more protocols = busier exchange)
                  dataIntensity = Math.min(1, (bd.activeProtocolCount || 0) / 15);
                } else if (proto === 'Fhenix') {
                  // Fhenix — encrypted tx proxy via contract interactions
                  dataIntensity = Math.min(1, (bd.contractInteractions || bd.transactionCount || 0) / 150);
                }
              }

              // Small flicker based on data (NOT sine wave)
              const flicker = 0.85 + 0.15 * Math.sin(fc * 0.08 + (building.gridX * 7));
              const intensity = dataIntensity * flicker;

              p.fill(building.tint[0], building.tint[1], building.tint[2], intensity * 35);
              p.noStroke();
              p.ellipse(pos.x, pos.y - bh * 0.4 * tierScale, scaledTileW * 4, scaledTileH * 7);
              p.fill(building.tint[0], building.tint[1], building.tint[2], intensity * 70);
              p.ellipse(pos.x, pos.y - bh * 0.4 * tierScale, scaledTileW * 2, scaledTileH * 3.5);
            }

            // ── Activity pulse glow ──
            if (building.activity > 0 && scale >= 0.5) {
              const act = building.activity;
              const pulseBase = 0.5 + Math.sin(fc * 0.1) * 0.3;
              const tr = building.tint[0], tg = building.tint[1], tb = building.tint[2];
              p.noStroke();
              if (act > 0.2) {
                p.fill(tr, tg, tb, (act - 0.2) * pulseBase * 35);
                p.ellipse(pos.x, pos.y - bh * 0.3 * tierScale, scaledTileW * 2.4, scaledTileH * 3.5);
              }
              p.fill(tr, tg, tb, act * pulseBase * 80);
              p.ellipse(pos.x, pos.y - bh * 0.4 * tierScale, scaledTileW * 1.4, scaledTileH * 2);
            }

            // ── TVL prosperity glow ──
            if (building.protocol && scale >= 0.7) {
              const totalTvl = cityStatsRef.current?.totalTvl || 0;
              const prosperity = Math.min(1, totalTvl / 15_000_000_000);
              if (prosperity > 0.2) {
                p.fill(255, 200, 50, (prosperity - 0.2) * 8);
                p.noStroke();
                p.ellipse(pos.x, pos.y - bh * 0.3 * tierScale, scaledTileW * 1.2, scaledTileH * 2);
              }
            }

            // ── Damage overlay ──
            if (building.isDamaged) {
              p.fill(123, 47, 190, 35);
              p.noStroke();
              const hw2 = TILE_W / 2, hh2 = TILE_H / 2;
              p.beginShape();
              p.vertex(pos.x - hw2, pos.y); p.vertex(pos.x, pos.y + hh2);
              p.vertex(pos.x, pos.y + hh2 - bh * tierScale); p.vertex(pos.x - hw2, pos.y - bh * tierScale);
              p.endShape(p.CLOSE);
              p.beginShape();
              p.vertex(pos.x, pos.y + hh2); p.vertex(pos.x + hw2, pos.y);
              p.vertex(pos.x + hw2, pos.y - bh * tierScale); p.vertex(pos.x, pos.y + hh2 - bh * tierScale);
              p.endShape(p.CLOSE);
            }

            // ── Protocol name labels — DISABLED until city architecture is finalized ──
            // (sponsor banners, protocol pills, roof labels all disabled)

            // ── ETH crash red warning glow on DeFi/Lending/RWA district buildings ──
            {
              const ethChg = blockDataRef.current?.ethPriceChange || 0;
              if (ethChg < -0.05 && building.sector) {
                const sector = building.sector.toLowerCase();
                if (sector === 'defi' || sector === 'lending' || sector === 'rwa') {
                  const crashPulse = 0.5 + 0.5 * Math.sin(fc * 0.15 + building.gridX * 3);
                  const crashAlpha = Math.abs(ethChg) * 2 * crashPulse;
                  p.fill(220, 30, 30, Math.min(crashAlpha, 0.3) * 255);
                  p.noStroke();
                  p.ellipse(pos.x, pos.y - bh * 0.3 * tierScale, scaledTileW * 2, scaledTileH * 3);
                }
              }
            }

            // ── Sponsor-specific effects ──
            if (building.isSponsor) {
              drawSponsorEffects(p, building, pos, bh, tierScale, fc, dn, scale, blockDataRef.current, tokenPricesRef.current);
            }

            // ── Data-driven visual effects ──
            drawDataEffects(p, building, pos, bh, tierScale, fc, dn, scale);
          }

          // Draw remaining entities in front of all buildings
          while (_eIdx < _depthEntities.length) {
            _drawEntity(_depthEntities[_eIdx]);
            _eIdx++;
          }
        }

        // ── Particles (world-space) ──
        if (currentParticles) {
          currentParticles.update();
          currentParticles.draw(p);

          // ── Ambient district particles (spawn every 30 frames = 1s at 30fps) ──
          if (fc % 30 === 0) {
            for (const hood of NEIGHBORHOODS) {
              const personality = getPersonality(hood.id);
              if (personality.ambientRate > 0 && personality.ambient !== 'none') {
                const spawnCount = Math.ceil(personality.ambientRate / 2);
                for (let si = 0; si < spawnCount; si++) {
                  // Random grid position within neighborhood bounds
                  const gx = hood.bounds.x1 + Math.random() * (hood.bounds.x2 - hood.bounds.x1);
                  const gy = hood.bounds.y1 + Math.random() * (hood.bounds.y2 - hood.bounds.y1);
                  const screenPos = worldToScreen(gx, gy);
                  currentParticles.spawnAmbient(
                    screenPos.x, screenPos.y,
                    personality.ambient, personality.ambientColor
                  );
                }
              }
            }
          }

          // ── Fhenix cipher mist — localized FHE fog (every 15 frames) ──
          if (fc % 15 === 0) {
            const fhenixPos = worldToScreen(69, 9);
            for (let fi = 0; fi < 2; fi++) {
              const fogX = fhenixPos.x + (Math.random() - 0.5) * 80;
              const fogY = fhenixPos.y + (Math.random() - 0.5) * 40 - 20;
              currentParticles.spawnAmbient(fogX, fogY, 'cipher_mist', [80, 30, 130]);
            }
          }

          // ── Fhenix pixel art fog cloud sprite overlay ──
          const fogSprite = getSprite('weather_fog');
          if (fogSprite && scale >= 0.4) {
            const fhScreen = worldToScreen(69, 9);
            // Two fog sprites drifting slowly around Fhenix
            for (let fgi = 0; fgi < 2; fgi++) {
              const driftX = Math.sin(fc * 0.004 + fgi * 3.14) * 30;
              const driftY = Math.cos(fc * 0.003 + fgi * 2.1) * 10 - 30;
              const fogScale = 1.2 + fgi * 0.3;
              const fogAlpha = 0.35 + Math.sin(fc * 0.01 + fgi) * 0.1;
              p.push();
              p.tint(120, 50, 200, fogAlpha * 255); // Purple tint for Fhenix secrecy
              p.image(
                fogSprite,
                fhScreen.x + driftX - fogSprite.width * fogScale / 2,
                fhScreen.y + driftY - fogSprite.height * fogScale / 2,
                fogSprite.width * fogScale,
                fogSprite.height * fogScale
              );
              p.noTint();
              p.pop();
            }
          }

          // ── Futures sentiment sparks — green/red rising particles in derivatives area ──
          const fut = futuresRef.current;
          if (fut && fut.longAccount != null && fc % 12 === 0) {
            const isLongDominant = fut.longAccount > 0.5;
            const dominance = isLongDominant ? fut.longAccount : fut.shortAccount;
            const sparkColor = isLongDominant ? [39, 174, 96] : [192, 57, 43]; // green / red
            // Derivatives neighborhood center ~(35, 25)
            const derivPos = worldToScreen(35, 25);
            const sparkCount = dominance > 0.6 ? 5 : 2; // amplified spark count
            for (let si = 0; si < sparkCount; si++) {
              const sx = derivPos.x + (Math.random() - 0.5) * 160;
              const sy = derivPos.y + (Math.random() - 0.5) * 80;
              currentParticles.spawnAmbient(sx, sy, 'rising_spark', sparkColor);
            }

            // Funding rate glow — positive = green halo, negative = red halo over derivatives
            if (fut.fundingRate != null) {
              const frAbs = Math.abs(fut.fundingRate) * 10000; // basis points
              if (frAbs > 1) {
                const frColor = fut.fundingRate >= 0 ? [39, 174, 96, 25] : [192, 57, 43, 25];
                p.fill(frColor[0], frColor[1], frColor[2], Math.min(frAbs * 8, 40));
                p.noStroke();
                p.ellipse(derivPos.x, derivPos.y, 200 + frAbs * 20, 100 + frAbs * 10);
              }
            }
          }

          // ── Swap-count-driven DeFi district glow ──
          {
            const swaps = blockDataRef.current?.swapCount || 0;
            if (swaps > 0 && fc % 15 === 0) {
              const defiPos = worldToScreen(39, 15);
              const swapIntensity = Math.min(swaps, 20);
              for (let si = 0; si < Math.ceil(swapIntensity / 3); si++) {
                const sx = defiPos.x + (Math.random() - 0.5) * 140;
                const sy = defiPos.y + (Math.random() - 0.5) * 70;
                currentParticles.spawnAmbient(sx, sy, 'ticker_tape', [18, 170, 255]);
              }
            }
          }

          // ── Bridge-count-driven portal effects ──
          {
            const bridges = blockDataRef.current?.bridgeCount || 0;
            if (bridges > 0 && fc % 18 === 0) {
              const bridgePos = worldToScreen(25, 15);
              for (let bi = 0; bi < Math.min(bridges, 6); bi++) {
                const bx = bridgePos.x + (Math.random() - 0.5) * 120;
                const by = bridgePos.y + (Math.random() - 0.5) * 60;
                currentParticles.spawnAmbient(bx, by, 'portal_pulses', [0, 212, 170]);
              }
            }
          }

          // ── Transaction-count-driven ambient sparkles across active neighborhoods ──
          {
            const txC = blockDataRef.current?.transactionCount || 0;
            if (txC > 10 && fc % 8 === 0) {
              // More txs = more sparkles scattered across the city
              const sparkleCount = Math.min(Math.floor(txC / 10), 8);
              for (let ti = 0; ti < sparkleCount; ti++) {
                const gx = 5 + Math.floor(Math.random() * 85);
                const gy = 5 + Math.floor(Math.random() * 66);
                const tPos = worldToScreen(gx, gy);
                if (tPos.x > vpLeft - 100 && tPos.x < vpRight + 100 &&
                    tPos.y > vpTop - 100 && tPos.y < vpBottom + 100) {
                  currentParticles.spawnAmbient(tPos.x, tPos.y - 20, 'sparkles', [255, 215, 0]);
                }
              }
            }
          }

          // ── Dune-driven visual effects ──
          {
            const dd = duneRef.current;
            if (dd) {
              // DEX volume → DeFi district neon glow (warm orange pulses)
              if (dd.totalDexVolume24h > 0 && fc % 20 === 0) {
                const volNorm = Math.min(dd.totalDexVolume24h / 1e9, 1); // normalize to $1B
                const pulseCount = Math.ceil(volNorm * 5);
                const defiCenter = worldToScreen(39, 15);
                for (let vi = 0; vi < pulseCount; vi++) {
                  const vx = defiCenter.x + (Math.random() - 0.5) * 180;
                  const vy = defiCenter.y + (Math.random() - 0.5) * 90;
                  currentParticles.spawnAmbient(vx, vy, 'golden_shimmer', [255, 140, 0]);
                }
              }

              // NFT volume → NFT district color bursts (magenta)
              if (dd.totalNftVolume24h > 0 && fc % 25 === 0) {
                const nftNorm = Math.min(dd.totalNftVolume24h / 1e6, 1); // normalize to $1M
                const nftCount = Math.ceil(nftNorm * 4);
                const nftCenter = worldToScreen(55, 54);
                for (let ni = 0; ni < nftCount; ni++) {
                  const nx = nftCenter.x + (Math.random() - 0.5) * 160;
                  const ny = nftCenter.y + (Math.random() - 0.5) * 80;
                  currentParticles.spawnAmbient(nx, ny, 'sparkles', [255, 0, 200]);
                }
              }

              // New wallets → pedestrians burst across city (green life sparks)
              if (dd.newWallets24h > 100 && fc % 30 === 0) {
                const walletNorm = Math.min(dd.newWallets24h / 5000, 1);
                const sparkCount = Math.ceil(walletNorm * 3);
                for (let wi = 0; wi < sparkCount; wi++) {
                  const gx = 10 + Math.floor(Math.random() * 75);
                  const gy = 10 + Math.floor(Math.random() * 56);
                  const wPos = worldToScreen(gx, gy);
                  if (wPos.x > vpLeft - 50 && wPos.x < vpRight + 50 &&
                      wPos.y > vpTop - 50 && wPos.y < vpBottom + 50) {
                    currentParticles.spawnAmbient(wPos.x, wPos.y - 10, 'sparkles', [0, 255, 120]);
                  }
                }
              }
            }
          }

          // Update and draw ambient particles
          currentParticles.updateAmbient();
          currentParticles.drawAmbient(p, vpLeft, vpRight, vpTop, vpBottom);
        }

        // Block pulse moved to screen-space (drawn after weather for visibility)

        // ── City Lights Overlay (gas-driven glow color temperature) ──
        const gasPrice = blockDataRef.current?.gasPrice || 0;
        if (scale >= 0.5 && gasPrice > 0) {
          // Gas-driven color temperature
          const glowColor = gasToGlowColor(gasPrice);
          const glowR2 = glowColor.r, glowG2 = glowColor.g, glowB2 = glowColor.b;

          // Intensity scales with gas price, modulated by txCount-driven cityBrightness
          let glowAlpha;
          if (gasPrice < 0.02) glowAlpha = 0.12;
          else if (gasPrice < 0.05) glowAlpha = 0.16;
          else if (gasPrice < 0.1) glowAlpha = 0.24;
          else glowAlpha = 0.35;
          glowAlpha *= cityBrightness;

          // Apply gas-driven glow to visible buildings
          const sortedBldgs = lastBuildingsRef.current;
          if (sortedBldgs && sortedBldgs.length > 0) {
            for (let bi = 0; bi < sortedBldgs.length; bi++) {
              const building = sortedBldgs[bi];
              const pos = worldToScreen(building.gridX, building.gridY);
              if (pos.x < vpLeft - 100 || pos.x > vpRight + 100 ||
                  pos.y < vpTop - 200 || pos.y > vpBottom + 100) continue;

              const bh = (BUILDING_HEIGHTS[building.type] || 80) * ((SIZE_TIERS[building.sizeTier || 'medium']?.footprint || 3) / 3);
              // Flicker effect at high gas
              const flicker = gasPrice > 0.1 ? (0.7 + 0.3 * Math.sin(fc * 0.3 + bi * 1.7)) : 1;
              const finalAlpha = glowAlpha * flicker * dn.windowMul;

              // Window glow beneath building (gas color temperature)
              p.fill(glowR2, glowG2, glowB2, finalAlpha * 255);
              p.noStroke();
              p.ellipse(pos.x, pos.y - bh * 0.3, 40, 20);

              // Bright outline around buildings when gas > 0.05
              if (gasPrice > 0.05) {
                const outlineAlpha = gasPrice > 0.1
                  ? (0.3 + 0.2 * Math.sin(fc * 0.05)) * dn.windowMul  // pulsing at high gas
                  : 0.25 * dn.windowMul;                               // subtle at medium gas
                p.noFill();
                p.stroke(glowR2, glowG2, glowB2, outlineAlpha * 255);
                p.strokeWeight(1);
                // Isometric diamond outline around building base
                const hw = 20, hh = 10;
                p.beginShape();
                p.vertex(pos.x, pos.y - hh);
                p.vertex(pos.x + hw, pos.y);
                p.vertex(pos.x, pos.y + hh);
                p.vertex(pos.x - hw, pos.y);
                p.endShape(p.CLOSE);
                p.noStroke();
              }

              // Road ambient glow near buildings
              const roadAlpha = gasPrice > 0.05 ? 0.03 : 0.01;
              p.fill(glowR2, glowG2, glowB2, roadAlpha * 255 * dn.windowMul);
              p.noStroke();
              p.ellipse(pos.x, pos.y + 4, 50, 25);
            }
          }
        }

        p.pop(); // End camera transform

        // ── Global flash — gas spike only (whale alert is now subtle particles) ──
        if (currentFlash && currentFlash > 0 && currentFlash <= 1) {
          p.fill(229, 115, 16, currentFlash * 50);
          p.noStroke();
          p.rect(0, 0, p.width, p.height);
        }

        // ── Weather effects (screen-space) ──
        const currentWeather = weatherRef.current;
        if (currentWeather) {
          currentWeather.update(p.width, p.height);
          currentWeather.render(p, cam.x, cam.y, p.width, p.height);
        }

        // ── Floating pixel art weather sprites ──
        if (currentWeather) {
          const wState = currentWeather.getState?.() || 'clear';
          const wIntensity = currentWeather.intensity || 0;

          // Choose sprite key and count based on weather state
          let weatherSpriteKey = null;
          let cloudCount = 0;
          let cloudAlpha = 0;
          let cloudScale = 1;
          if (wState === 'storm') {
            weatherSpriteKey = 'weather_storm';
            cloudCount = 4 + Math.floor(wIntensity * 4);
            cloudAlpha = 0.6 + wIntensity * 0.3;
            cloudScale = 2.5;
          } else if (wState === 'rain') {
            weatherSpriteKey = 'weather_storm';
            cloudCount = 3;
            cloudAlpha = 0.4 + wIntensity * 0.2;
            cloudScale = 2;
          } else if (wState === 'clouds') {
            weatherSpriteKey = 'weather_fog';
            cloudCount = 2 + Math.floor(wIntensity * 2);
            cloudAlpha = 0.3 + wIntensity * 0.2;
            cloudScale = 2;
          } else {
            // Clear — show sun
            const sunSprite = getSprite('weather_sun');
            if (sunSprite) {
              const sunX = p.width * 0.85 + Math.sin(fc * 0.003) * 20;
              const sunY = 40 + Math.sin(fc * 0.005) * 10;
              const sunScale = 1.5;
              p.push();
              p.tint(255, 200); // slightly transparent
              p.image(sunSprite, sunX, sunY, sunSprite.width * sunScale, sunSprite.height * sunScale);
              p.noTint();
              // Sun glow
              p.noStroke();
              p.fill(255, 220, 100, 30 + Math.sin(fc * 0.02) * 15);
              p.ellipse(sunX + sunSprite.width * sunScale / 2, sunY + sunSprite.height * sunScale / 2, 120, 120);
              p.pop();
            }
          }

          // Draw drifting weather clouds
          if (weatherSpriteKey && cloudCount > 0) {
            const cloudSprite = getSprite(weatherSpriteKey);
            if (cloudSprite) {
              for (let ci = 0; ci < cloudCount; ci++) {
                // Deterministic but drifting positions based on frame count + index
                const seed = ci * 3571;
                const baseX = ((fc * 0.3 + seed) % (p.width + 200)) - 100;
                const baseY = 20 + (seed % 80) + Math.sin(fc * 0.008 + ci) * 15;
                const cScale = cloudScale * (0.8 + (seed % 40) / 100);
                p.push();
                p.tint(255, cloudAlpha * 255);
                p.image(cloudSprite, baseX, baseY, cloudSprite.width * cScale, cloudSprite.height * cScale);
                p.noTint();
                p.pop();
              }
            }
          }
        }

        // ── Block Pulse Ripple — THE HEARTBEAT (screen-space, above weather) ──
        const bp = blockPulseRef.current;
        if (bp.active) {
          const elapsed = Date.now() - bp.startTime;
          const duration = 1500; // 1.5s ripple
          if (elapsed < duration) {
            const progress = elapsed / duration;
            const maxRadius = Math.max(p.width, p.height) * 0.6;
            const radius = progress * maxRadius;
            const pulseAlpha = (1 - progress) * 0.7 * 255; // 70% → 0% opacity — never subtle

            // Gas-colored pulse using gasToGlowColor
            const glowColor = gasToGlowColor(bp.gasPrice);

            // Line thickness from txCount: 1px at 0, 2px at 100, 3px at 200, 4px at 300+
            const bpTxCount = bp.transactionCount || 0;
            const thickness = 1 + Math.min(3, Math.floor(bpTxCount / 100));

            // Draw expanding ring from screen center
            const cx = p.width / 2;
            const cy = p.height / 2;
            p.noFill();
            // Outer ring
            p.strokeWeight(thickness);
            p.stroke(glowColor.r, glowColor.g, glowColor.b, pulseAlpha);
            p.ellipse(cx, cy, radius * 2, radius);
            // Inner glow ring
            p.strokeWeight(thickness + 3);
            p.stroke(glowColor.r, glowColor.g, glowColor.b, pulseAlpha * 0.4);
            p.ellipse(cx, cy, radius * 1.8, radius * 0.9);
            p.noStroke();

            // Center flash — scales with txCount
            if (progress < 0.2) {
              const flashAlpha = (1 - progress / 0.2) * 0.4;
              const flashSize = 80 + Math.min(120, bpTxCount * 0.4); // 80px at 0 tx, up to 200px at 300+
              p.fill(glowColor.r, glowColor.g, glowColor.b, flashAlpha * 255);
              p.ellipse(cx, cy, flashSize, flashSize * 0.5);
            }
          } else {
            bp.active = false;
          }
        }

        // ── txCount bloom (screen-space, 500+ txs = subtle white glow) ──
        if (txCount > 500) {
          p.fill(255, 255, 255, 10);
          p.noStroke();
          p.rect(0, 0, p.width, p.height);
        }

        // ── ETH price global hue overlay (screen-space) ──
        // Uses 24h change (percentage) — always meaningful magnitude
        const ethChange24 = blockDataRef.current?.ethPriceChange24h || 0;
        if (Math.abs(ethChange24) > 0.3) {
          const isUp = ethChange24 > 0;
          // Subtle at ±0.5%, stronger at ±5%, capped at 12% opacity
          const intensity = Math.min(Math.abs(ethChange24) * 0.024, 0.12);
          p.noStroke();
          if (isUp) {
            // Bullish: subtle green wash
            p.fill(40, 180, 60, intensity * 255);
          } else {
            // Bearish: subtle red wash
            p.fill(200, 40, 40, intensity * 255);
          }
          p.rect(0, 0, p.width, p.height);
        }

        // ── ETH celebration confetti (>5% up) ──
        if (ethChange24 > 0.05 && confettiRef.current.length === 0) {
          // Spawn 100 gold confetti particles from top of screen
          for (let i = 0; i < 100; i++) {
            confettiRef.current.push({
              x: Math.random() * p.width,
              y: -Math.random() * p.height * 0.3,
              vx: (Math.random() - 0.5) * 2,
              vy: 1 + Math.random() * 3,
              size: 2 + Math.random() * 4,
              color: Math.random() < 0.5
                ? [255, 215, 0]   // gold
                : [80, 200, 80],  // green
              rotation: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.2,
              life: 180 + Math.random() * 120, // frames
            });
          }
        }
        // Update and draw confetti
        if (confettiRef.current.length > 0) {
          p.noStroke();
          for (let i = confettiRef.current.length - 1; i >= 0; i--) {
            const c = confettiRef.current[i];
            c.x += c.vx;
            c.y += c.vy;
            c.vy += 0.02; // gravity
            c.rotation += c.rotSpeed;
            c.life--;
            if (c.life <= 0 || c.y > p.height + 20) {
              confettiRef.current.splice(i, 1);
              continue;
            }
            const fadeAlpha = c.life < 30 ? (c.life / 30) * 200 : 200;
            p.push();
            p.translate(c.x, c.y);
            p.rotate(c.rotation);
            p.fill(c.color[0], c.color[1], c.color[2], fadeAlpha);
            p.rect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
            p.pop();
          }
        }

        // ── ETH crash effect (<-5% down) — red warning glow on DeFi/Lending/RWA buildings ──
        if (ethChange24 < -0.05) {
          // Red warning glow overlay (subtle)
          p.fill(220, 30, 30, 8);
          p.noStroke();
          p.rect(0, 0, p.width, p.height);
        }

        // ── Canvas HUD Overlay (drawn on canvas so it appears in NFT mint) ──
        drawCanvasHUD(p, blockDataRef.current, cityStatsRef.current, eventsRef.current);

        // ── Buffer rebuild check (async sprite loading) ──
        const spriteCount = spriteLoadedOkRef.current.size;
        if (spriteCount !== lastSpriteCountRef.current || needsBufferRebuildRef.current) {
          if (Date.now() - lastBufferRebuildRef.current > 2000) {
            renderGroundToBuffer();
            renderBuildingsToBuffer();
            lastSpriteCountRef.current = spriteCount;
            lastBufferRebuildRef.current = Date.now();
            needsBufferRebuildRef.current = false;
          }
        }


      };

      // ── Camera drag controls ──
      // p5 v2 registers pointerdown on window — so clicks on UI overlays (nav bar,
      // HUD buttons) also fire mousePressed. Guard: only handle canvas clicks.
      p.mousePressed = (event) => {
        if (event && event.target && event.target.tagName !== 'CANVAS') return;
        // Prepare for potential drag — don't activate until mouseDragged
        dragRef.current = {
          active: false,
          potential: true,
          startX: p.mouseX,
          startY: p.mouseY,
          startCamX: camRef.current.x,
          startCamY: camRef.current.y,
        };
        // DON'T cancel cameraTargetRef here — only cancel on actual drag
        // Pause auto-tour on user interaction (resume after 10s idle)
        if (autoTourRef.current.active) {
          autoTourRef.current.paused = true;
          autoTourRef.current.lastSwitch = Date.now() + 10000;
          setTimeout(() => { if (autoTourRef.current.active) autoTourRef.current.paused = false; }, 10000);
        }
        if (containerRef.current) containerRef.current.style.cursor = 'grabbing';
      };

      p.mouseDragged = () => {
        if (!dragRef.current.potential) return;
        // Activate drag on first movement and cancel any flyTo animation
        if (!dragRef.current.active) {
          dragRef.current.active = true;
          cameraTargetRef.current = null;
        }
        camRef.current.x = dragRef.current.startCamX + (p.mouseX - dragRef.current.startX);
        camRef.current.y = dragRef.current.startCamY + (p.mouseY - dragRef.current.startY);
      };

      p.mouseReleased = (event) => {
        const wasDrag = dragRef.current.active;
        // Always reset drag state fully (even if released outside canvas)
        dragRef.current = { active: false, potential: false, startX: 0, startY: 0, startCamX: 0, startCamY: 0 };
        if (containerRef.current) containerRef.current.style.cursor = 'grab';

        // Tap-to-show tooltip (mobile): if no drag, run hit detection
        if (!wasDrag && event && event.target && event.target.tagName === 'CANVAS') {
          const gridCenter = worldToScreen(gridCenterGX, gridCenterGY);
          const scale = scaleRef.current;
          const cam = camRef.current;
          const worldX = (p.mouseX - p.width / 2 - cam.x) / scale + gridCenter.x;
          const worldY = (p.mouseY - p.height / 2 - cam.y) / scale + gridCenter.y;

          const currentBuildings = buildingsRef.current;
          if (!currentBuildings) return;

          const sortedFTB = [...currentBuildings].sort((a, b) => {
            const da = a.gridX + a.gridY;
            const db = b.gridX + b.gridY;
            return da !== db ? db - da : b.gridX - a.gridX;
          });

          let hit = null;
          let hitDist = Infinity;
          for (const b of sortedFTB) {
            if (!b.protocol || !b.permanent) continue;
            const sprite = getSprite(b.sprite);
            const td = SIZE_TIERS[b.sizeTier || 'medium'] || SIZE_TIERS.medium;
            const pos = worldToScreen(b.gridX, b.gridY);
            let bx1, by1, bx2, by2;
            if (sprite) {
              const fp = td.footprint || 3;
              const scale = (fp * TILE_W) / sprite.width;
              const sw = sprite.width * scale * 0.7;
              const sh = sprite.height * scale;
              bx1 = pos.x - sw / 2;
              by1 = pos.y + TILE_H / 2 - sh;
              bx2 = pos.x + sw / 2;
              by2 = pos.y + TILE_H / 2;
            } else {
              const fp = td.footprint || 3;
              const halfW = Math.floor(fp / 2);
              bx1 = pos.x - halfW * TILE_W;
              by1 = pos.y - 200;
              bx2 = pos.x + halfW * TILE_W;
              by2 = pos.y + TILE_H / 2;
            }
            if (worldX >= bx1 && worldX <= bx2 && worldY >= by1 && worldY <= by2) {
              const dx = worldX - pos.x;
              const dy = worldY - (pos.y - (by2 - by1) / 3);
              const dist = dx * dx + dy * dy;
              if (dist < hitDist) { hit = b; hitDist = dist; }
            }
          }
          if (onHoverBuildingRef.current) {
            onHoverBuildingRef.current(hit, p.mouseX, p.mouseY);
          }
        }
      };

      p.mouseWheel = (event) => {
        const oldScale = scaleRef.current;
        if (!isFinite(oldScale) || oldScale <= 0) { scaleRef.current = fitScaleRef.current; return false; }

        cameraTargetRef.current = null;

        // event.delta === event.deltaY in p5 v2
        const rawDelta = event.delta || event.deltaY || 0;
        if (rawDelta === 0) return false;

        const clampedDelta = Math.max(-300, Math.min(300, rawDelta));
        const zoomSpeed = 0.003;
        const delta = -clampedDelta * zoomSpeed;
        const newScale = Math.max(0.15, Math.min(8.0, oldScale * (1 + delta)));

        if (!isFinite(newScale) || Math.abs(newScale - oldScale) < 0.0001) return false;

        // Zoom toward mouse cursor
        const worldMx = p.mouseX - p.width / 2 - camRef.current.x;
        const worldMy = p.mouseY - p.height / 2 - camRef.current.y;
        const factor = 1 - newScale / oldScale;
        camRef.current.x += worldMx * factor;
        camRef.current.y += worldMy * factor;

        // Bounds + NaN guards
        const maxCam = 10000;
        camRef.current.x = Math.max(-maxCam, Math.min(maxCam, camRef.current.x));
        camRef.current.y = Math.max(-maxCam, Math.min(maxCam, camRef.current.y));
        if (!isFinite(camRef.current.x)) camRef.current.x = 0;
        if (!isFinite(camRef.current.y)) camRef.current.y = 0;

        scaleRef.current = newScale;
        return false; // prevents default scroll
      };

      // ── Hover detection for building tooltips ──
      // Uses visual bounding box hit detection (not grid footprint) so hovering
      // anywhere on a sprite — from base to top — correctly identifies it.
      p.mouseMoved = (event) => {
        if (dragRef.current.active) return;
        // Skip hover detection when mouse is over UI overlays
        if (event && event.target && event.target.tagName !== 'CANVAS') return;
        if (p.mouseX < 0 || p.mouseX > p.width || p.mouseY < 0 || p.mouseY > p.height) {
          if (hoveredGridRef.current.gx !== -1) {
            hoveredGridRef.current = { gx: -1, gy: -1 };
            if (onHoverBuildingRef.current) onHoverBuildingRef.current(null, 0, 0);
          }
          return;
        }

        const gridCenter = worldToScreen(gridCenterGX, gridCenterGY);
        const scale = scaleRef.current;
        const cam = camRef.current;

        // Screen -> world space (invert camera transform)
        const worldX = (p.mouseX - p.width / 2 - cam.x) / scale + gridCenter.x;
        const worldY = (p.mouseY - p.height / 2 - cam.y) / scale + gridCenter.y;

        // Find building under cursor using visual bounding box (not grid footprint).
        // Iterate front-to-back so the visually frontmost building wins.
        const currentBuildings = buildingsRef.current;
        if (!currentBuildings) return;

        // Sort front-to-back: higher (gridX+gridY) = closer to camera = check first
        const sortedFTB = [...currentBuildings].sort((a, b) => {
          const da = a.gridX + a.gridY;
          const db = b.gridX + b.gridY;
          return da !== db ? db - da : b.gridX - a.gridX;
        });

        let hit = null;
        let hitDist = Infinity;
        for (const b of sortedFTB) {
          if (!b.protocol || !b.permanent) continue;

          const sprite = getSprite(b.sprite);
          const td = SIZE_TIERS[b.sizeTier || 'medium'] || SIZE_TIERS.medium;
          const pos = worldToScreen(b.gridX, b.gridY);

          let bx1, by1, bx2, by2;
          if (sprite) {
            // Use 70% of sprite width to tighten bbox (sprites have transparent edges)
            const fp = td.footprint || 3;
            const scale = (fp * TILE_W) / sprite.width;
            const sw = sprite.width * scale * 0.7;
            const sh = sprite.height * scale;
            bx1 = pos.x - sw / 2;
            by1 = pos.y + TILE_H / 2 - sh;
            bx2 = pos.x + sw / 2;
            by2 = pos.y + TILE_H / 2;
          } else {
            const fp = td.footprint || 3;
            const halfW = Math.floor(fp / 2);
            bx1 = pos.x - halfW * TILE_W;
            by1 = pos.y - 200;
            bx2 = pos.x + halfW * TILE_W;
            by2 = pos.y + TILE_H / 2;
          }

          if (worldX >= bx1 && worldX <= bx2 && worldY >= by1 && worldY <= by2) {
            // Pick closest anchor point when multiple bboxes overlap
            const dx = worldX - pos.x;
            const dy = worldY - (pos.y - (by2 - by1) / 3); // bias toward building center
            const dist = dx * dx + dy * dy;
            if (dist < hitDist) {
              hit = b;
              hitDist = dist;
            }
          }
        }

        if (onHoverBuildingRef.current) {
          onHoverBuildingRef.current(hit, p.mouseX, p.mouseY);
        }
      };

      p.windowResized = () => {
        if (containerRef.current) {
          const w = containerRef.current.offsetWidth;
          const h = containerRef.current.offsetHeight;
          p.resizeCanvas(w, h);
          starsRef.current = createStars(w, h);
        }
      };
    };

    p5Ref.current = new p5(sketch, containerRef.current);

    return () => {
      p5ReadyRef.current = false;
      // Clean up window-level wheel listener
      const cvs = containerRef.current?.querySelector('canvas');
      if (cvs && cvs._arbCityWheelHandler) {
        window.removeEventListener('wheel', cvs._arbCityWheelHandler, { capture: true });
      }
      if (p5Ref.current) {
        p5Ref.current.remove();
        p5Ref.current = null;
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '100%', background: 'var(--bg)', overflow: 'hidden', cursor: 'grab' }}
    />
  );
});

export default CityCanvas;
