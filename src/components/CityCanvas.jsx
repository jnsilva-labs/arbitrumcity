import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import p5 from 'p5';
import {
  TILE_W, TILE_H, BUILDING_HEIGHTS, getGridSize,
  NEIGHBORHOODS, getNeighborhoodForCell, worldToScreen,
  getPedestrians, getVehicles, getBoats, SIZE_TIERS,
  NEIGHBORHOOD_STYLES,
} from '../city/CityEngine';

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
    // Generic category sprites
    'bridge_generic', 'derivatives_generic', 'options_generic', 'governance_generic',
    'lending_generic', 'yield_generic', 'staking_generic', 'gaming_generic',
    'rwa_generic', 'aggregator_generic',
    // Generic fallbacks
    'residential_a', 'commercial_a', 'office_a', 'skyscraper_a', 'damaged',
  ];
  const map = {};
  for (const key of knownSprites) {
    map[key] = `/assets/buildings/iso_${key}.png`;
  }
  // Neighborhood-specific building sprites (generated)
  const neighborhoods = ['defi', 'lending', 'derivatives', 'options', 'yield', 'bridge', 'gaming', 'infra', 'rwa', 'governance', 'staking', 'aggregator'];
  const tierVariants = { tiny: 8, medium: 6, large: 4, skyscraper: 4 };
  for (const nid of neighborhoods) {
    for (const [tier, count] of Object.entries(tierVariants)) {
      for (let v = 0; v < count; v++) {
        const key = `${nid}_${tier}_${v}`;
        map[key] = `/assets/buildings/iso_${key}.png`;
      }
    }
    // Mega tier reuses skyscraper sprites (rendered at 4x scale)
    for (let v = 0; v < 4; v++) {
      map[`${nid}_mega_${v}`] = `/assets/buildings/iso_${nid}_skyscraper_${v}.png`;
    }
  }
  // Environment sprites
  for (let v = 0; v < 4; v++) map[`park_${v}`] = `/assets/buildings/iso_park_${v}.png`;
  for (let v = 0; v < 2; v++) map[`streetlamp_${v}`] = `/assets/buildings/iso_streetlamp_${v}.png`;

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
  staking:     [40, 130, 255],
  aggregator:  [255, 120, 60],
};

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
function drawSponsorEffects(p, building, pos, bh, tierScale, fc, dn, zoomScale) {
  // LOD gating: skip expensive sponsor effects when zoomed out
  if (zoomScale < 0.4) return;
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
    const rpcPerSec = 1000 + Math.floor(Math.sin(fc * 0.02) * 200);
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

    // Scrolling price bar (green/red segments)
    for (let i = 0; i < 20; i++) {
      const dotX = ((fc * 0.6 + i * tickerW / 20) % tickerW) + cx - tickerW / 2;
      const isGreen = Math.sin(fc * 0.02 + i * 1.5) > 0;
      p.fill(isGreen ? 46 : 255, isGreen ? 230 : 50, isGreen ? 100 : 50, 220);
      p.rect(dotX, tickerY - tickerH / 2 + 1, Math.max(1.5, 2 * scale), tickerH - 2);
    }

    // Price chart sparkline below ticker
    const chartY = tickerY + tickerH / 2 + 2;
    const chartH = 8 * scale;
    p.fill(0, 0, 15, 180);
    p.noStroke();
    p.rect(cx - tickerW / 2, chartY, tickerW, chartH);

    // Draw sparkline
    p.stroke(46, 230, 100, 180);
    p.strokeWeight(0.8);
    p.noFill();
    p.beginShape();
    for (let i = 0; i < 20; i++) {
      const x = cx - tickerW / 2 + (i / 19) * tickerW;
      const val = Math.sin(fc * 0.01 + i * 0.5) * 0.3 + Math.sin(i * 0.8) * 0.4 + 0.5;
      const y = chartY + chartH * (1 - val);
      p.vertex(x, y);
    }
    p.endShape();
    p.noStroke();

    // "ETH/USD" label on ticker
    p.fill(46, 230, 100, 200);
    p.textFont('monospace');
    p.textSize(Math.max(4, 3 * scale));
    p.textAlign(p.LEFT, p.TOP);
    p.text('ETH/USD', cx - tickerW / 2 + 2, tickerY - tickerH / 2 + 1);

    // Simulated price
    const price = 3200 + Math.sin(fc * 0.008) * 150;
    const priceUp = Math.sin(fc * 0.008 + 0.1) > Math.sin(fc * 0.008);
    p.fill(priceUp ? 46 : 255, priceUp ? 230 : 50, priceUp ? 100 : 50, 230);
    p.textAlign(p.RIGHT, p.TOP);
    p.text(`$${price.toFixed(0)}`, cx + tickerW / 2 - 2, tickerY - tickerH / 2 + 1);
    p.textAlign(p.CENTER, p.CENTER); // Reset

    // Trade flash burst
    if (Math.sin(fc * 0.08) > 0.92) {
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
    const tickerSymbols = [
      { sym: 'AETH',   price: '1847.32', pct: '+2.41' },
      { sym: 'ARB',    price: '1.23',    pct: '+5.17' },
      { sym: 'GMX',    price: '42.89',   pct: '-1.33' },
      { sym: 'MAGIC',  price: '0.87',    pct: '+0.92' },
      { sym: 'RDNT',   price: '0.14',    pct: '-3.08' },
      { sym: 'GNS',    price: '3.56',    pct: '+1.74' },
      { sym: 'PENDLE', price: '5.21',    pct: '+8.05' },
      { sym: 'GRAIL',  price: '2891.00', pct: '-0.67' },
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
  }
}

// ── Data-Driven Building Effects ────────────────────────────────────
// Visual effects driven by real blockchain activity data
function drawDataEffects(p, building, pos, bh, tierScale, fc, dn, zoomScale) {
  // LOD gating: skip data effects when zoomed out far
  if (zoomScale < 0.35) return;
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

  // ── 5. Neon edge glow (gaming / aggregator neighborhoods) ──
  if ((building.sector === 'gaming' || building.sector === 'aggregator') && dn.night > 0.2) {
    const neonPulse = 0.5 + Math.sin(fc * 0.06 + building.gridX * 1.3) * 0.5;
    const neonAlpha = dn.night * neonPulse * 60 * (0.5 + activity);
    const neonColor = building.sector === 'gaming'
      ? [255, 0, 200]  // Hot pink for gaming
      : [255, 100, 50]; // Orange for aggregator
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

// ── Day/Night Cycle ─────────────────────────────────────────────────
// Full cycle every 5 minutes for demo impact
const DAY_CYCLE_MS = 300_000;

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function getDayNight() {
  const t = (Date.now() / DAY_CYCLE_MS) % 1; // 0‑1 position in cycle
  // sunHeight: -1 = midnight, +1 = noon
  const sunHeight = Math.sin(t * Math.PI * 2 - Math.PI / 2);
  const day = Math.max(0, sunHeight);        // 0 at night → 1 at noon
  const night = Math.max(0, -sunHeight);      // 1 at midnight → 0 at noon

  // Dawn / dusk intensity (peaks when sun near horizon)
  const horizon = 1 - Math.abs(sunHeight);
  const warm = Math.pow(Math.max(0, (horizon - 0.55) / 0.45), 1.4);

  // Is it the "rising" half (0 → 0.5) or "setting" half (0.5 → 1)?
  const isRising = t < 0.5;

  // Sky background — Arbitrum navy palette
  const bgR = lerp(13, 33, day) + warm * 40;
  const bgG = lerp(26, 49, day) + warm * 18;
  const bgB = lerp(45, 71, day) - warm * 10;

  // Stars fade during day, bright at night
  const starAlpha = Math.pow(night, 0.6);

  // Ambient glow — Arbitrum Blue at night, warm orange at dawn/dusk
  const glowR = lerp(18, 60, day) + warm * 180;
  const glowG = lerp(120, 140, day) + warm * 70;
  const glowB = lerp(255, 180, day) - warm * 60;
  const glowIntensity = lerp(0.035, 0.015, day) + warm * 0.025;

  // Ground tile brightness
  const groundBoost = lerp(0, 0.06, day) + warm * 0.03;

  // Window glow in procedural buildings
  const windowMul = lerp(1.0, 0.25, day);

  // Label for HUD
  let phase;
  if (day > 0.6) phase = 'DAY';
  else if (night > 0.6) phase = 'NIGHT';
  else if (isRising) phase = 'DAWN';
  else phase = 'DUSK';

  return {
    day, night, warm, phase,
    bgR, bgG, bgB,
    starAlpha,
    glowR, glowG, glowB, glowIntensity,
    groundBoost,
    windowMul,
  };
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
const CityCanvas = forwardRef(function CityCanvas({ buildings, particles, globalFlash, weather, blockData, cityStats }, ref) {
  const containerRef = useRef(null);
  const p5Ref = useRef(null);
  const starsRef = useRef(null);
  const frameCountRef = useRef(0);
  const spritesRef = useRef({});
  const spriteLoadedRef = useRef(new Set());
  const spriteLoadedOkRef = useRef(new Set());

  // Camera state (start zoomed out so user can see the full city)
  const camRef = useRef({ x: 0, y: 0 });
  const scaleRef = useRef(0.75);
  const dragRef = useRef({
    active: false, startX: 0, startY: 0, startCamX: 0, startCamY: 0,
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
  buildingsRef.current = buildings;
  particlesRef.current = particles;
  globalFlashRef.current = globalFlash;
  weatherRef.current = weather;
  blockDataRef.current = blockData;
  cityStatsRef.current = cityStats;

  useImperativeHandle(ref, () => ({
    capture: (blockNumber) => {
      if (p5Ref.current) {
        p5Ref.current.saveCanvas(`arbitrum-city-block-${blockNumber}`, 'png');
      }
    },
    getCam: () => camRef.current,
    getScale: () => scaleRef.current,
    setCam: (x, y) => { camRef.current = { x, y }; },
    setScale: (s) => { scaleRef.current = Math.max(0.2, Math.min(3.0, s)); },
    flyTo: (worldX, worldY, targetScale, durationMs = 600) => {
      cameraTargetRef.current = {
        fromX: camRef.current.x, fromY: camRef.current.y,
        fromScale: scaleRef.current,
        toX: worldX, toY: worldY, toScale: targetScale,
        startTime: Date.now(), duration: durationMs,
      };
    },
    getGridSize: () => ({ cols: getGridSize().cols, rows: getGridSize().rows }),
    getCanvasSize: () => p5Ref.current ? { w: p5Ref.current.width, h: p5Ref.current.height } : { w: 0, h: 0 },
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

      p.setup = () => {
        const w = containerRef.current.offsetWidth;
        const h = containerRef.current.offsetHeight;
        p.createCanvas(w, h);
        p.pixelDensity(1);
        p.noSmooth();
        starsRef.current = createStars(w, h);
      };

      p.draw = () => {
        frameCountRef.current++;
        const fc = frameCountRef.current;
        const currentBuildings = buildingsRef.current;
        const currentParticles = particlesRef.current;
        const currentFlash = globalFlashRef.current;
        const cam = camRef.current;

        // ── Day/Night state ──
        const dn = getDayNight();

        // ── Background (shifts with time of day) ──
        p.background(dn.bgR, dn.bgG, dn.bgB);

        // Horizon gradient during dawn/dusk
        if (dn.warm > 0.05) {
          p.noStroke();
          const horizonY = p.height * 0.45;
          for (let i = 0; i < 8; i++) {
            const frac = i / 8;
            p.fill(255, 120 + frac * 60, 40, dn.warm * (1 - frac) * 55);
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

        // ── ETH price sky tint (subtle ambient mood indicator) ──
        const ethDir = blockDataRef.current?.ethPriceChange || 0;
        if (Math.abs(ethDir) > 0.5) {
          p.noStroke();
          const alpha = Math.min(Math.abs(ethDir) * 2, 12);
          if (ethDir > 0) {
            p.fill(0, 255, 100, alpha); // subtle green tint when price up
          } else {
            p.fill(255, 50, 50, alpha); // subtle red tint when price down
          }
          p.rect(0, 0, p.width, p.height);
        }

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
        for (let r = 280; r > 0; r -= 10) {
          const alpha = (1 - r / 280) * dn.glowIntensity;
          p.fill(dn.glowR, dn.glowG, dn.glowB, alpha * 255);
          p.ellipse(gridCenter.x, gridCenter.y - 40, r * 5, r * 2.5);
        }

        // ── City Outskirts (water, parks, shoreline) ──────────────────
        const OUTSKIRT_MARGIN = 8; // tiles beyond the city grid
        // Tighter culling margin for outskirts — flat tiles, no tall buildings
        const vpMarginOutskirts = TILE_W; // 64px is enough for flat iso tiles
        for (let gy = -OUTSKIRT_MARGIN; gy < rows + OUTSKIRT_MARGIN; gy++) {
          for (let gx = -OUTSKIRT_MARGIN; gx < cols + OUTSKIRT_MARGIN; gx++) {
            // Skip tiles that are inside the city grid (drawn separately)
            if (gx >= 0 && gx < cols && gy >= 0 && gy < rows) continue;

            const pos = worldToScreen(gx, gy);
            // Viewport culling — tight bounds for flat outskirt tiles
            if (pos.x < vpLeft - vpMarginOutskirts || pos.x > vpRight + vpMarginOutskirts ||
                pos.y < vpTop - vpMarginOutskirts || pos.y > vpBottom + vpMarginOutskirts) continue;

            // Distance from city edge
            const dxEdge = gx < 0 ? -gx : gx >= cols ? gx - cols + 1 : 0;
            const dyEdge = gy < 0 ? -gy : gy >= rows ? gy - rows + 1 : 0;
            const edgeDist = Math.max(dxEdge, dyEdge);

            // ── Determine terrain type based on distance and position ──
            if (edgeDist <= 2) {
              // Shore / boardwalk — transition zone
              const checker = (gx + gy) % 2 === 0;
              const shoreLight = checker ? 15 : 8;
              const parkChance = ((gx * 7 + gy * 13) % 11) / 11;
              if (parkChance > 0.6) {
                // Park/green patches near shore
                const greenPulse = 0.7 + Math.sin(fc * 0.01 + gx * 0.3 + gy * 0.5) * 0.15;
                drawIsoDiamond(p, pos.x, pos.y, TILE_W, TILE_H,
                  [15, 45 * greenPulse, 20, 160],
                  [20, 55, 25, 50]);
                // Tree sprite (or procedural fallback)
                if (parkChance > 0.8 && edgeDist === 1) {
                  if (scale >= 0.5) {
                    // Deterministic tree type selection
                    const treeIdx = ((gx * 7 + gy * 13) % 3);
                    const treeId = TREE_SPRITES[treeIdx];
                    const treeObj = ENV_OBJECTS.find(o => o.id === treeId);
                    const treeSprite = getSprite(`env_${treeId}`);
                    if (treeSprite && treeObj) {
                      p.image(treeSprite, pos.x - treeObj.w / 2, pos.y - treeObj.h + 8, treeObj.w, treeObj.h);
                    } else {
                      // Procedural fallback
                      const treeY = pos.y - 4;
                      p.fill(20, 70, 30, 180);
                      p.noStroke();
                      p.ellipse(pos.x, treeY, 6, 5);
                      p.fill(40, 90, 40, 150);
                      p.ellipse(pos.x, treeY - 2, 4, 3);
                    }
                  } else {
                    // Low zoom — procedural fallback
                    const treeY = pos.y - 4;
                    p.fill(20, 70, 30, 180);
                    p.noStroke();
                    p.ellipse(pos.x, treeY, 6, 5);
                    p.fill(40, 90, 40, 150);
                    p.ellipse(pos.x, treeY - 2, 4, 3);
                  }
                }
                // Bench on park tiles
                if (parkChance > 0.7 && parkChance <= 0.8 && edgeDist === 1 && scale >= 0.5) {
                  const benchSprite = getSprite('env_bench');
                  if (benchSprite) {
                    p.image(benchSprite, pos.x - 16, pos.y - 24, 32, 32);
                  }
                }
              } else {
                // Concrete boardwalk
                drawIsoDiamond(p, pos.x, pos.y, TILE_W, TILE_H,
                  [18 + shoreLight, 22 + shoreLight, 30 + shoreLight, 140],
                  [25, 30, 40, 40]);
                // Street lamp sprite (or procedural fallback)
                if ((gx + gy) % 5 === 0 && edgeDist === 1) {
                  if (scale >= 0.5) {
                    const lampSprite = getSprite('env_street-lamp');
                    if (lampSprite) {
                      p.image(lampSprite, pos.x - 16, pos.y - 40, 32, 48);
                    } else {
                      // Procedural fallback
                      p.fill(255, 200, 100, 100 + dn.night * 100);
                      p.noStroke();
                      p.ellipse(pos.x, pos.y - 8, 2, 2);
                      if (dn.night > 0.2) {
                        p.fill(255, 200, 100, dn.night * 30);
                        p.ellipse(pos.x, pos.y - 6, 8, 6);
                      }
                      p.stroke(60, 60, 70, 120);
                      p.strokeWeight(0.5);
                      p.line(pos.x, pos.y, pos.x, pos.y - 8);
                      p.noStroke();
                    }
                  } else {
                    // Procedural fallback at low zoom
                    p.fill(255, 200, 100, 100 + dn.night * 100);
                    p.noStroke();
                    p.ellipse(pos.x, pos.y - 8, 2, 2);
                    if (dn.night > 0.2) {
                      p.fill(255, 200, 100, dn.night * 30);
                      p.ellipse(pos.x, pos.y - 6, 8, 6);
                    }
                    p.stroke(60, 60, 70, 120);
                    p.strokeWeight(0.5);
                    p.line(pos.x, pos.y, pos.x, pos.y - 8);
                    p.noStroke();
                  }
                }
                // Food cart on boardwalk tiles (sparse)
                if (parkChance > 0.5 && parkChance <= 0.6 && (gx + gy) % 7 === 0 && edgeDist === 1 && scale >= 0.5) {
                  const cartSprite = getSprite('env_food-cart');
                  if (cartSprite) {
                    p.image(cartSprite, pos.x - 24, pos.y - 40, 48, 48);
                  }
                }
              }
            } else {
              // ── Water tiles ──
              const waterDepth = Math.min(1, (edgeDist - 2) / 5);
              const wavePhase = fc * 0.015 + gx * 0.4 + gy * 0.6;
              const waveBright = Math.sin(wavePhase) * 8;
              const checker = (gx + gy) % 2 === 0;

              // Deep navy blue water with subtle wave animation
              const wr = 8 + waveBright;
              const wg = 18 + waveBright + waterDepth * 5;
              const wb = 45 + waveBright - waterDepth * 10;
              const wa = 130 + waterDepth * 50 + (checker ? 15 : 0);

              drawIsoDiamond(p, pos.x, pos.y, TILE_W, TILE_H,
                [wr, wg, wb, wa],
                [wr + 5, wg + 5, wb + 8, 25]);

              // Water surface shimmer (sparkle effect)
              if (dn.night < 0.5) {
                const shimmer = Math.sin(fc * 0.08 + gx * 1.7 + gy * 2.3);
                if (shimmer > 0.85) {
                  p.fill(180, 220, 255, (shimmer - 0.85) * 800 * (1 - dn.night));
                  p.noStroke();
                  p.ellipse(pos.x + Math.sin(gx) * 5, pos.y + Math.cos(gy) * 2, 2, 1);
                }
              }

              // Night water reflection (city light reflection on water)
              if (dn.night > 0.3 && edgeDist <= 4) {
                const reflectAlpha = dn.night * (1 - (edgeDist - 2) / 3) * 20;
                p.fill(18, 100, 200, reflectAlpha);
                p.noStroke();
                p.ellipse(pos.x, pos.y, TILE_W * 0.6, TILE_H * 0.4);
              }
            }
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

            // ── Boat body (isometric diamond) ──
            p.fill(bt.color[0], bt.color[1], bt.color[2], 220);
            p.noStroke();
            p.quad(
              bx, by - halfH,     // top
              bx + halfW, by,     // right
              bx, by + halfH,     // bottom
              bx - halfW, by      // left
            );

            // Boat deck highlight (lighter top)
            p.fill(
              Math.min(255, bt.color[0] + 60),
              Math.min(255, bt.color[1] + 60),
              Math.min(255, bt.color[2] + 60),
              120
            );
            p.quad(
              bx, by - halfH + 1,
              bx + halfW * 0.6, by,
              bx, by + halfH - 1,
              bx - halfW * 0.6, by
            );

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

        // ── Ground tiles with neighborhood tinting ──
        const occupiedCells = new Set();
        if (currentBuildings) {
          for (const b of currentBuildings) {
            occupiedCells.add(`${b.gridX},${b.gridY}`);
          }
        }

        // Road border rows/cols (neighborhood boundaries)
        const roadRows = new Set([9, 10, 19, 20, 29, 30]);
        const roadCols = new Set([11, 12, 13, 23, 24, 25, 36, 37, 38]);

        for (let gy = 0; gy < rows; gy++) {
          for (let gx = 0; gx < cols; gx++) {
            const pos = worldToScreen(gx, gy);

            // Viewport culling — skip off-screen ground tiles
            if (pos.x < vpLeft - vpMarginGround || pos.x > vpRight + vpMarginGround ||
                pos.y < vpTop - vpMarginGround || pos.y > vpBottom + vpMarginGround) {
              continue;
            }

            const isOccupied = occupiedCells.has(`${gx},${gy}`);
            const checker = (gx + gy) % 2 === 0;
            const neighborhood = getNeighborhoodForCell(gx, gy);

            // Check if this cell is a road/border
            const isRoadH = roadRows.has(gy);
            const isRoadV = roadCols.has(gx);
            const isRoad = isRoadH || isRoadV;
            const isIntersection = isRoadH && isRoadV;

            let baseR = 13, baseG = 20, baseB = 35;
            if (neighborhood) {
              const nt = NEIGHBORHOOD_TINT[neighborhood.id];
              if (nt) {
                const ntMul = 0.18 + dn.groundBoost * 1.5;
                baseR += nt[0] * ntMul;
                baseG += nt[1] * ntMul;
                baseB += nt[2] * ntMul;
              }
            }

            if (isRoad) {
              // ── Enhanced road tiles: asphalt with sidewalks & markings ──
              const hw = TILE_W / 2;
              const hh = TILE_H / 2;
              const roadChecker = checker ? 6 : 0;
              const sx = pos.x, sy = pos.y;

              // Base asphalt — slightly textured via checker
              const fillColor = isIntersection
                ? [26 + roadChecker, 28 + roadChecker, 40 + roadChecker, 220]
                : [20 + roadChecker, 24 + roadChecker, 36 + roadChecker, 210];
              drawIsoDiamond(p, sx, sy, TILE_W, TILE_H, fillColor, null);

              // ── Sidewalk borders — light gray edges where roads border non-road tiles ──
              const leftNeighborRoad  = roadCols.has(gx - 1) || roadRows.has(gy);
              const rightNeighborRoad = roadCols.has(gx + 1) || roadRows.has(gy);
              const topNeighborRoad   = roadRows.has(gy - 1) || roadCols.has(gx);
              const botNeighborRoad   = roadRows.has(gy + 1) || roadCols.has(gx);

              p.noFill();
              p.strokeWeight(1.5);
              const sidewalkAlpha = 55 + dn.night * 30;

              // Draw sidewalk edge on the iso-diamond borders that face non-road tiles
              // Top-left edge (faces tile at gx-1, gy-1)
              if (!roadCols.has(gx - 1) && !roadRows.has(gy - 1)) {
                p.stroke(140, 145, 160, sidewalkAlpha);
                p.line(sx, sy - hh, sx - hw, sy);
              }
              // Top-right edge (faces tile at gx+1, gy-1)
              if (!roadCols.has(gx + 1) && !roadRows.has(gy - 1)) {
                p.stroke(140, 145, 160, sidewalkAlpha);
                p.line(sx, sy - hh, sx + hw, sy);
              }
              // Bottom-left edge (faces tile at gx-1, gy+1)
              if (!roadCols.has(gx - 1) && !roadRows.has(gy + 1)) {
                p.stroke(120, 125, 140, sidewalkAlpha);
                p.line(sx - hw, sy, sx, sy + hh);
              }
              // Bottom-right edge (faces tile at gx+1, gy+1)
              if (!roadCols.has(gx + 1) && !roadRows.has(gy + 1)) {
                p.stroke(120, 125, 140, sidewalkAlpha);
                p.line(sx + hw, sy, sx, sy + hh);
              }
              p.noStroke();

              // ── Crosswalk markings at intersections ──
              if (isIntersection) {
                const cwAlpha = 90 + dn.night * 50;
                p.fill(220, 220, 220, cwAlpha);
                p.noStroke();
                // Draw 3-4 parallel white stripes across the isometric diamond
                for (let s = -2; s <= 2; s++) {
                  const offset = s * 5;
                  // Horizontal-oriented stripes (across the iso diamond)
                  p.beginShape();
                  p.vertex(sx + offset - 2, sy - 1);
                  p.vertex(sx + offset + 2, sy - 1);
                  p.vertex(sx + offset + 2, sy + 1);
                  p.vertex(sx + offset - 2, sy + 1);
                  p.endShape(p.CLOSE);
                }
                // Perpendicular set of stripes
                for (let s = -2; s <= 2; s++) {
                  const offset = s * 3;
                  p.beginShape();
                  p.vertex(sx - 1, sy + offset - 1.5);
                  p.vertex(sx + 1, sy + offset - 1.5);
                  p.vertex(sx + 1, sy + offset + 1.5);
                  p.vertex(sx - 1, sy + offset + 1.5);
                  p.endShape(p.CLOSE);
                }
              } else {
                // ── Lane markings on straight road sections ──
                const dashAlpha = 100 + dn.night * 50;

                if (isRoadH && !isRoadV) {
                  // Horizontal road — detect center rows for dashed yellow line
                  const isCenterLane = (gy === 9 || gy === 19 || gy === 29);
                  if (isCenterLane && (gx + gy) % 3 !== 0) {
                    // Yellow dashed center line (isometric: runs left-right)
                    p.fill(220, 200, 50, dashAlpha);
                    p.noStroke();
                    // Isometric-aligned dash: thin parallelogram
                    p.beginShape();
                    p.vertex(sx - 8, sy);
                    p.vertex(sx - 4, sy - 1);
                    p.vertex(sx + 8, sy);
                    p.vertex(sx + 4, sy + 1);
                    p.endShape(p.CLOSE);
                  }
                  // White edge line on outer lanes
                  if ((gy === 10 || gy === 20 || gy === 30) && (gx + gy) % 5 < 3) {
                    p.fill(180, 180, 190, dashAlpha * 0.5);
                    p.noStroke();
                    p.beginShape();
                    p.vertex(sx - 6, sy + 2);
                    p.vertex(sx - 3, sy + 1);
                    p.vertex(sx + 6, sy + 2);
                    p.vertex(sx + 3, sy + 3);
                    p.endShape(p.CLOSE);
                  }
                }

                if (isRoadV && !isRoadH) {
                  // Vertical road — detect center cols for dashed yellow line
                  const isCenterLane = (gx === 12 || gx === 24 || gx === 37);
                  if (isCenterLane && (gx + gy) % 3 !== 0) {
                    // Yellow dashed center line (isometric: runs up-down)
                    p.fill(220, 200, 50, dashAlpha);
                    p.noStroke();
                    p.beginShape();
                    p.vertex(sx, sy - 6);
                    p.vertex(sx + 1, sy - 3);
                    p.vertex(sx, sy + 6);
                    p.vertex(sx - 1, sy + 3);
                    p.endShape(p.CLOSE);
                  }
                  // White edge line on outer lanes
                  if ((gx === 11 || gx === 23 || gx === 36) && (gx + gy) % 5 < 3) {
                    p.fill(180, 180, 190, dashAlpha * 0.5);
                    p.noStroke();
                    p.beginShape();
                    p.vertex(sx - 2, sy - 4);
                    p.vertex(sx - 3, sy - 2);
                    p.vertex(sx - 2, sy + 4);
                    p.vertex(sx - 1, sy + 2);
                    p.endShape(p.CLOSE);
                  }
                }
              }

              // ── Neighborhood border glow on road tiles ──
              if (neighborhood) {
                const nb = neighborhood.bounds;
                const cr = parseInt(neighborhood.color.slice(1, 3), 16);
                const cg = parseInt(neighborhood.color.slice(3, 5), 16);
                const cb = parseInt(neighborhood.color.slice(5, 7), 16);
                const glowAlpha = 70 + dn.night * 40;

                p.strokeWeight(2);

                // Left boundary of neighborhood (gx === nb.x1)
                if (gx === nb.x1) {
                  p.stroke(cr, cg, cb, glowAlpha);
                  p.line(sx, sy - hh, sx - hw, sy);
                  p.line(sx - hw, sy, sx, sy + hh);
                }
                // Right boundary (gx === nb.x2)
                if (gx === nb.x2) {
                  p.stroke(cr, cg, cb, glowAlpha);
                  p.line(sx, sy - hh, sx + hw, sy);
                  p.line(sx + hw, sy, sx, sy + hh);
                }
                // Top boundary (gy === nb.y1)
                if (gy === nb.y1) {
                  p.stroke(cr, cg, cb, glowAlpha);
                  p.line(sx, sy - hh, sx - hw, sy);
                  p.line(sx, sy - hh, sx + hw, sy);
                }
                // Bottom boundary (gy === nb.y2)
                if (gy === nb.y2) {
                  p.stroke(cr, cg, cb, glowAlpha);
                  p.line(sx - hw, sy, sx, sy + hh);
                  p.line(sx + hw, sy, sx, sy + hh);
                }
                p.noStroke();
              }
            } else {
              // ── Regular ground tiles ──
              const alphaBase = checker ? 170 : 135;
              const fillColor = isOccupied
                ? [baseR + 8, baseG + 8, baseB + 14, alphaBase + 40]
                : [baseR, baseG, baseB, alphaBase];

              const strokeColor = neighborhood
                ? [baseR + 10, baseG + 15, baseB + 25, 55]
                : [20, 26, 44, 35];

              drawIsoDiamond(p, pos.x, pos.y, TILE_W, TILE_H, fillColor, strokeColor);
            }
          }
        }

        // ── Neighborhood labels (scale-compensated: always readable) ──
        // LOD gating: skip labels when zoomed out too far
        if (scale >= 0.5) {
        p.textAlign(p.CENTER, p.CENTER);
        for (const n of NEIGHBORHOODS) {
          const centerGX = (n.bounds.x1 + n.bounds.x2) / 2;
          const centerGY = (n.bounds.y1 + n.bounds.y2) / 2;
          const labelPos = worldToScreen(centerGX, centerGY);

          // Viewport culling for labels (generous margin for large text)
          if (labelPos.x < vpLeft - 300 || labelPos.x > vpRight + 300 ||
              labelPos.y < vpTop - 200 || labelPos.y > vpBottom + 200) continue;

          const cr = parseInt(n.color.slice(1, 3), 16);
          const cg = parseInt(n.color.slice(3, 5), 16);
          const cb = parseInt(n.color.slice(5, 7), 16);
          const pulse = 0.7 + Math.sin(fc * 0.015) * 0.3;

          // Scale-compensated text: multiply by invScale so it stays ~12px on screen
          // at any zoom level, then clamp to reasonable world-space bounds
          const screenTargetSize = 12; // desired screen-space px
          const baseSize = Math.max(6, Math.min(40, screenTargetSize * invScale));

          p.textFont('monospace');

          const labelText = n.name.toUpperCase();
          const pillW = labelText.length * (baseSize * 0.55) + 16 * invScale;
          const pillH = baseSize + 6 * invScale;
          p.fill(10, 15, 30, 180);
          p.noStroke();
          p.rect(labelPos.x - pillW / 2, labelPos.y - pillH / 2 - 4 * invScale, pillW, pillH, 3 * invScale);

          // Color accent line under text
          p.fill(cr, cg, cb, pulse * 140);
          p.rect(labelPos.x - pillW * 0.35, labelPos.y + pillH / 2 - 5 * invScale, pillW * 0.7, 1.5 * invScale);

          // Glow text (behind — larger, translucent)
          p.textSize(baseSize + 1 * invScale);
          p.fill(cr, cg, cb, pulse * 50);
          p.text(labelText, labelPos.x, labelPos.y - 4 * invScale);

          // Main text (crisp, bright)
          p.textSize(baseSize);
          p.fill(cr, cg, cb, 245);
          p.text(labelText, labelPos.x, labelPos.y - 4 * invScale);
        }
        } // end LOD gate: neighborhood labels

        // ── Pedestrians (behind buildings for depth) ──
        const currentPedestrians = getPedestrians();
        const currentScale = scaleRef.current;
        if (currentPedestrians && currentPedestrians.length > 0) {
          for (let pedIdx = 0; pedIdx < currentPedestrians.length; pedIdx++) {
            const ped = currentPedestrians[pedIdx];
            const age = Date.now() - ped.spawnTime;
            const fadeIn = Math.min(age / 300, 1);
            const bob = Math.sin(fc * 0.15 + ped.x * 0.01) * 1.5;

            if (currentScale >= 0.8) {
              // ── Street LOD: Pixel Lab character sprites ──
              const pt = ped.pedType || { bodyColor: '#888888', headColor: '#fde68a', hasHat: false, charType: 'business-person' };
              const charType = pt.charType || 'business-person';

              // Calculate direction index from movement vector
              const ddx = ped.targetX - ped.x;
              const ddy = ped.targetY - ped.y;
              const dirIdx = (ddx === 0 && ddy === 0) ? 0 : movementToDirectionIndex(ddx, ddy);

              // Walk animation frame (offset by ped index for variety)
              const frameIdx = Math.floor(fc / 8 + pedIdx) % WALK_FRAME_COUNT;

              // Try to get the sprite
              const spriteKey = `char_${charType}_${dirIdx}_${frameIdx}`;
              const sprite = getSprite(spriteKey);

              if (sprite) {
                // Draw character sprite with fade-in alpha
                p.tint(255, 255 * fadeIn);
                p.image(sprite, ped.x - 16, ped.y + bob - 28, 32, 32);
                p.noTint();
              } else {
                // Fallback: procedural pedestrian drawing
                const cr = parseInt(pt.bodyColor.slice(1, 3), 16);
                const cg = parseInt(pt.bodyColor.slice(3, 5), 16);
                const cb = parseInt(pt.bodyColor.slice(5, 7), 16);
                const hr = parseInt(pt.headColor.slice(1, 3), 16);
                const hg = parseInt(pt.headColor.slice(3, 5), 16);
                const hb = parseInt(pt.headColor.slice(5, 7), 16);

                const pedH = 10;
                const pedW = 4;

                // Shadow
                p.fill(0, 0, 0, 40 * fadeIn);
                p.noStroke();
                p.ellipse(ped.x, ped.y + 2, pedW * 2, pedW);

                // Legs (2-frame walk cycle)
                const walkPhase = Math.sin(fc * 0.2 + ped.x * 0.05);
                p.fill(cr * 0.6, cg * 0.6, cb * 0.6, 200 * fadeIn);
                p.rect(ped.x - 2 + walkPhase, ped.y + bob - 3, 1, 3);
                p.rect(ped.x + 1 - walkPhase, ped.y + bob - 3, 1, 3);

                // Body
                p.fill(cr, cg, cb, 220 * fadeIn);
                p.rect(ped.x - pedW / 2, ped.y + bob - pedH + 3, pedW, pedH - 6);

                // Head
                p.fill(hr, hg, hb, 220 * fadeIn);
                p.rect(ped.x - 1.5, ped.y + bob - pedH, 3, 3);

                // Hat (if type has one)
                if (pt.hasHat) {
                  p.fill(cr, cg, cb, 200 * fadeIn);
                  p.rect(ped.x - 2, ped.y + bob - pedH - 1, 4, 1);
                }
              }
            } else {
              // ── City LOD: Small dots (original style) ──
              const ncr = parseInt(ped.color.slice(1, 3), 16);
              const ncg = parseInt(ped.color.slice(3, 5), 16);
              const ncb = parseInt(ped.color.slice(5, 7), 16);

              p.fill(ncr, ncg, ncb, 30 * fadeIn);
              p.noStroke();
              p.ellipse(ped.x, ped.y + bob - 1, ped.size * 4, ped.size * 2);
              p.fill(ncr, ncg, ncb, 200 * fadeIn);
              p.rect(ped.x - ped.size / 2, ped.y + bob - ped.size, ped.size, ped.size);
              p.fill(255, 220, 180, 200 * fadeIn);
              p.rect(ped.x - ped.size * 0.3, ped.y + bob - ped.size * 1.6, ped.size * 0.6, ped.size * 0.5);
            }
          }
        }

        // ── Vehicles ──
        const currentVehicles = getVehicles();
        if (currentVehicles && currentVehicles.length > 0) {
          for (const veh of currentVehicles) {
            const vt = veh.vehType || { id: 'sedan', bodyColor: '#44AAFF', size: 4 };
            const cr = parseInt(vt.bodyColor.slice(1, 3), 16);
            const cg = parseInt(vt.bodyColor.slice(3, 5), 16);
            const cb = parseInt(vt.bodyColor.slice(5, 7), 16);
            const s = veh.size;

            // Direction vector for front/rear positioning
            const ddx = veh.targetX - veh.x;
            const ddy = veh.targetY - veh.y;
            const dd = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
            const nx = ddx / dd;
            const ny = ddy / dd;

            // Night intensity for headlight/brakelight glow
            const nightGlow = dn.night;

            if (currentScale >= 0.8) {
              // ── Street LOD: Detailed vehicles ──
              p.noStroke();

              // Shadow
              p.fill(0, 0, 0, 35);
              p.ellipse(veh.x, veh.y + 2, s * 4, s * 1.5);

              // Body (isometric diamond, wider for vans)
              const bw = s * 1.5;  // half-width
              const bh = s * 0.75; // half-height
              p.fill(cr, cg, cb, 230);
              p.beginShape();
              p.vertex(veh.x, veh.y - bh);         // top
              p.vertex(veh.x + bw, veh.y);          // right
              p.vertex(veh.x, veh.y + bh);          // bottom
              p.vertex(veh.x - bw, veh.y);          // left
              p.endShape(p.CLOSE);

              // Roof (slightly smaller, lighter — gives 3D effect)
              const roofOff = s * 0.4;
              const rw = bw * 0.6;
              const rh = bh * 0.6;
              p.fill(cr + 30, cg + 30, cb + 30, 200);
              p.beginShape();
              p.vertex(veh.x, veh.y - roofOff - rh);
              p.vertex(veh.x + rw, veh.y - roofOff);
              p.vertex(veh.x, veh.y - roofOff + rh);
              p.vertex(veh.x - rw, veh.y - roofOff);
              p.endShape(p.CLOSE);

              // Windshield (blue-tinted strip on roof)
              p.fill(160, 210, 255, 160);
              const wsW = rw * 0.5;
              const wsH = rh * 0.4;
              p.beginShape();
              p.vertex(veh.x, veh.y - roofOff - wsH);
              p.vertex(veh.x + wsW, veh.y - roofOff);
              p.vertex(veh.x, veh.y - roofOff + wsH);
              p.vertex(veh.x - wsW, veh.y - roofOff);
              p.endShape(p.CLOSE);

              // Headlights (2 small yellow dots at front)
              const hlAlpha = 150 + nightGlow * 105;
              const hlGlowSize = 3 + nightGlow * 5;
              const frontX = veh.x + nx * bw * 0.8;
              const frontY = veh.y + ny * bh * 0.8;

              // Headlight glow cone at night
              if (nightGlow > 0.1) {
                p.fill(255, 240, 180, nightGlow * 40);
                p.ellipse(frontX + nx * hlGlowSize, frontY + ny * hlGlowSize, hlGlowSize * 3, hlGlowSize * 1.5);
              }

              // Left headlight
              p.fill(255, 240, 180, hlAlpha);
              p.ellipse(frontX - ny * 1.5, frontY + nx * 1.5, 2, 2);
              // Right headlight
              p.ellipse(frontX + ny * 1.5, frontY - nx * 1.5, 2, 2);

              // Brake lights (2 small red dots at rear)
              const rearX = veh.x - nx * bw * 0.8;
              const rearY = veh.y - ny * bh * 0.8;
              const blAlpha = 120 + nightGlow * 80;
              p.fill(255, 30, 30, blAlpha);
              p.ellipse(rearX - ny * 1.5, rearY + nx * 1.5, 1.5, 1.5);
              p.ellipse(rearX + ny * 1.5, rearY - nx * 1.5, 1.5, 1.5);

            } else {
              // ── City LOD: Simple dot + glow ──
              p.noStroke();

              // Headlight glow (brighter at night)
              const glowA = 30 + nightGlow * 30;
              p.fill(255, 240, 180, glowA);
              p.ellipse(veh.x, veh.y, s * 5, s * 2.5);

              // Simple body diamond using type color
              p.fill(cr, cg, cb, 220);
              p.beginShape();
              p.vertex(veh.x, veh.y - 2);
              p.vertex(veh.x + s, veh.y);
              p.vertex(veh.x, veh.y + 2);
              p.vertex(veh.x - s, veh.y);
              p.endShape(p.CLOSE);
            }
          }
        }

        // ── Buildings (depth-sorted back-to-front) ──
        // Large margin so tall buildings (skyscrapers, mega) never get chopped
        const bldgMargin = 500;

        // Pre-compute scaled tile dimensions once per frame (avoids per-building multiply)
        const tierDims = {};
        for (const tierName of ['tiny', 'medium', 'large', 'skyscraper', 'mega']) {
          const ts = SIZE_TIERS[tierName].spriteScale;
          tierDims[tierName] = { ts, tw: TILE_W * ts, th: TILE_H * ts };
        }

        if (currentBuildings && currentBuildings.length > 0) {
          const sorted = [...currentBuildings].sort((a, b) => {
            const da = a.gridX + a.gridY;
            const db = b.gridX + b.gridY;
            return da !== db ? da - db : a.gridX - b.gridX;
          });

          let culledCount = 0;
          for (const building of sorted) {
            const pos = worldToScreen(building.gridX, building.gridY);

            // Viewport culling — skip buildings completely off-screen
            if (pos.x < vpLeft - bldgMargin || pos.x > vpRight + bldgMargin ||
                pos.y < vpTop - bldgMargin * 2 || pos.y > vpBottom + bldgMargin) {
              culledCount++;
              continue;
            }

            // Spawn animation
            const elapsed = Date.now() - building.spawnTime;
            const t = Math.min(elapsed / 800, 1);
            const ease = 1 - Math.pow(1 - t, 3);

            const bh = BUILDING_HEIGHTS[building.type] || 80;
            const td = tierDims[building.sizeTier || 'medium'] || tierDims.medium;
            const tierScale = td.ts;
            const scaledTileW = td.tw;
            const scaledTileH = td.th;

            // ── Sponsor glow (scale with tier — dramatic for mega) ──
            if (building.isSponsor) {
              const sponsorPulse = 0.4 + Math.sin(fc * 0.04) * 0.3;
              // Outer diffuse glow
              p.fill(building.tint[0], building.tint[1], building.tint[2], sponsorPulse * 30);
              p.noStroke();
              p.ellipse(pos.x, pos.y - bh * 0.4 * tierScale, scaledTileW * 4, scaledTileH * 7);
              // Inner bright glow
              p.fill(building.tint[0], building.tint[1], building.tint[2], sponsorPulse * 60);
              p.ellipse(pos.x, pos.y - bh * 0.4 * tierScale, scaledTileW * 2, scaledTileH * 3.5);
            }

            // ── Activity pulse glow (dramatic, multi-ring) ──
            if (building.activity > 0) {
              const act = building.activity;
              const pulseBase = 0.5 + Math.sin(fc * 0.1) * 0.3;
              const tr = building.tint[0], tg = building.tint[1], tb = building.tint[2];
              p.noStroke();
              // Outer glow ring (faint, larger)
              if (act > 0.2) {
                const outerAlpha = (act - 0.2) * pulseBase * 35;
                p.fill(tr, tg, tb, outerAlpha);
                p.ellipse(pos.x, pos.y - bh * 0.3 * tierScale, scaledTileW * 2.4, scaledTileH * 3.5);
              }
              // Inner glow (always visible when active)
              const innerAlpha = act * pulseBase * 80;
              p.fill(tr, tg, tb, innerAlpha);
              p.ellipse(pos.x, pos.y - bh * 0.4 * tierScale, scaledTileW * 1.4, scaledTileH * 2);
            }

            // ── Render building (tier-scaled) ──
            const sprite = getSprite(building.sprite);

            p.push();
            if (sprite) {
              const sw = sprite.width * tierScale;
              const sh = sprite.height * tierScale;
              const drawH = sh * ease;

              // Day/night tinting
              if (building.isSponsor) {
                p.tint(255, 250, 240, 255);
              } else {
                const brightness = lerp(180, 255, dn.day);
                p.tint(brightness, brightness + 3, brightness + 8, 255);
              }

              p.image(sprite, pos.x - sw / 2, pos.y + TILE_H / 2 - drawH, sw, drawH);
              p.noTint();
            } else {
              // Procedural fallback — also scale by tier + neighborhood height
              const nStyle = (building.sector && NEIGHBORHOOD_STYLES[building.sector]) || {};
              const heightMod = nStyle.baseHeight || 1.0;
              const buildH = bh * ease * tierScale * heightMod;
              if (buildH > 1) {
                drawIsoBox(p, pos.x, pos.y, buildH, building.tint, building.activity, dn.windowMul, building.sector, building.buildingStyle);
              }
            }

            // ── TVL prosperity glow (warm golden overlay on active protocol buildings) ──
            if (building.protocol && scale >= 0.7) {
              const totalTvl = cityStatsRef.current?.totalTvl || 0;
              const prosperity = Math.min(1, totalTvl / 15_000_000_000); // normalize against $15B
              if (prosperity > 0.2) {
                const glowAlpha = (prosperity - 0.2) * 8; // very subtle: max ~6.4
                p.fill(255, 200, 50, glowAlpha);
                p.noStroke();
                p.ellipse(pos.x, pos.y - bh * 0.3 * tierScale, scaledTileW * 1.2, scaledTileH * 2);
              }
            }

            // ── Damage overlay ──
            if (building.isDamaged) {
              const dmgSprite = getSprite('damaged');
              if (dmgSprite) {
                p.tint(255, 255, 255, 100);
                p.image(dmgSprite, pos.x - dmgSprite.width / 2, pos.y + TILE_H / 2 - dmgSprite.height, dmgSprite.width, dmgSprite.height);
                p.noTint();
              }
              p.fill(123, 47, 190, 35);
              p.noStroke();
              const hw2 = TILE_W / 2;
              const hh2 = TILE_H / 2;
              p.beginShape();
              p.vertex(pos.x - hw2, pos.y);
              p.vertex(pos.x, pos.y + hh2);
              p.vertex(pos.x, pos.y + hh2 - bh * tierScale);
              p.vertex(pos.x - hw2, pos.y - bh * tierScale);
              p.endShape(p.CLOSE);
              p.beginShape();
              p.vertex(pos.x, pos.y + hh2);
              p.vertex(pos.x + hw2, pos.y);
              p.vertex(pos.x + hw2, pos.y - bh * tierScale);
              p.vertex(pos.x, pos.y + hh2 - bh * tierScale);
              p.endShape(p.CLOSE);
            }

            // ── Protocol name label (scale-compensated for zoom clarity) ──
            // LOD gating: skip building labels when zoomed out too far
            if (scale >= 0.5 && building.protocol && building.permanent) {
              const tr = building.tint[0], tg = building.tint[1], tb = building.tint[2];
              const buildH = bh * ease * tierScale;
              p.textFont('monospace');

              if (building.isSponsor) {
                // ── SPONSOR: ON-BUILDING text (scales with zoom for clarity) ──
                const labelText = building.protocol.toUpperCase();
                const faceW = scaledTileW * 0.45;

                // Font size: scale-compensated so it's readable at any zoom
                // Base: proportional to building face, then boost with invScale
                const rawFontSize = Math.max(7, Math.min(14, faceW / labelText.length * 1.8));
                // Blend between world-space and screen-space sizing
                const zoomBoost = Math.max(1, invScale * 0.5);
                const nameFontSize = rawFontSize * Math.min(zoomBoost, 2.5);
                const nameY = pos.y - buildH * 0.45;
                const nameX = pos.x - scaledTileW * 0.08;

                // Dark banner behind name
                const bannerW = nameFontSize * labelText.length * 0.6 + 14 * zoomBoost;
                const bannerH = nameFontSize + 10 * zoomBoost;
                p.fill(0, 0, 0, 200);
                p.noStroke();
                p.rect(nameX - bannerW / 2, nameY - bannerH / 2, bannerW, bannerH, 2);

                // Colored border
                p.noFill();
                p.stroke(tr, tg, tb, 220);
                p.strokeWeight(Math.max(1, 1.5 * zoomBoost));
                p.rect(nameX - bannerW / 2, nameY - bannerH / 2, bannerW, bannerH, 2);
                p.noStroke();

                // Name text — BRIGHT
                p.fill(tr, tg, tb, 255);
                p.textSize(nameFontSize);
                p.textAlign(p.CENTER, p.CENTER);
                p.text(labelText, nameX, nameY);

                // "★ SPONSOR ★" sub-label
                const subFontSize = Math.max(4, nameFontSize * 0.5);
                p.fill(255, 215, 0, 220);
                p.textSize(subFontSize);
                p.text('\u2605 SPONSOR \u2605', nameX, nameY + nameFontSize * 0.65 + 2 * zoomBoost);

                // Neon accent lines
                const lineH = bannerH * 0.8;
                const lineX1 = nameX - bannerW / 2 - 2 * zoomBoost;
                const lineX2 = nameX + bannerW / 2 + 2 * zoomBoost;
                const linePulse = 0.6 + Math.sin(fc * 0.06) * 0.4;
                p.stroke(tr, tg, tb, linePulse * 160);
                p.strokeWeight(Math.max(1, zoomBoost));
                p.line(lineX1, nameY - lineH / 2, lineX1, nameY + lineH / 2);
                p.line(lineX2, nameY - lineH / 2, lineX2, nameY + lineH / 2);
                p.noStroke();

                // Rooftop name plate (always visible, scales with zoom)
                const roofY = pos.y - buildH - 6 * zoomBoost;
                const roofFontSize = Math.max(5, nameFontSize * 0.65);
                const roofW = roofFontSize * labelText.length * 0.55 + 10 * zoomBoost;
                p.fill(tr, tg, tb, 50);
                p.noStroke();
                p.ellipse(pos.x, roofY, roofW * 1.5, roofFontSize * 3);
                p.fill(tr, tg, tb, 230);
                p.textSize(roofFontSize);
                p.textAlign(p.CENTER, p.CENTER);
                p.text(labelText, pos.x, roofY);

              } else {
                // ── Regular protocol labels (scale-compensated) ──
                const labelText = building.protocol;
                const buildH2 = bh * ease * tierScale;
                // Base font proportional to tier, with zoom boost
                const rawFont = Math.max(5, Math.min(8, scaledTileW * 0.08));
                const zoomBoost = Math.max(1, invScale * 0.4);
                const fontSize = rawFont * Math.min(zoomBoost, 2.0);
                const nameY = pos.y - buildH2 * 0.4;
                const nameX = pos.x - scaledTileW * 0.06;

                // Dark banner
                const charW = fontSize * 0.58;
                const labelW = labelText.length * charW + 8 * zoomBoost;
                const pillH = fontSize + 4 * zoomBoost;

                p.fill(0, 0, 0, 170);
                p.noStroke();
                p.rect(nameX - labelW / 2, nameY - pillH / 2, labelW, pillH, 1.5);

                // Color accent line
                p.fill(tr, tg, tb, 140);
                p.rect(nameX - labelW * 0.4, nameY + pillH / 2 - 1.5, labelW * 0.8, Math.max(1, 1.5 * zoomBoost));

                // Protocol name
                p.fill(tr, tg, tb, 240);
                p.textSize(fontSize);
                p.textAlign(p.CENTER, p.CENTER);
                p.text(labelText, nameX, nameY);
              }
            }

            // ── Sponsor-specific effects ──
            if (building.isSponsor) {
              drawSponsorEffects(p, building, pos, bh, tierScale, fc, dn, scale);
            }

            // ── Data-driven visual effects ──
            drawDataEffects(p, building, pos, bh, tierScale, fc, dn, scale);

            p.pop();
          }
        }

        // ── Particles (world-space) ──
        if (currentParticles) {
          currentParticles.update();
          currentParticles.draw(p);
        }

        p.pop(); // End camera transform

        // ── Global flash (gas spike = amber, whale alert = gold) ──
        if (currentFlash && currentFlash > 0) {
          if (currentFlash > 1) {
            // Whale alert — golden flash
            const whaleAlpha = (currentFlash - 1) * 80;
            p.fill(255, 215, 0, whaleAlpha);
            p.noStroke();
            p.rect(0, 0, p.width, p.height);
            // Whale banner at top
            const bannerH = 32;
            p.fill(0, 0, 0, 180);
            p.rect(0, 0, p.width, bannerH);
            p.fill(255, 215, 0, 255);
            p.textAlign(p.CENTER, p.CENTER);
            p.textFont('monospace');
            p.textSize(12);
            p.text('\u{1F40B}  WHALE ALERT  \u{1F40B}', p.width / 2, bannerH / 2);
          } else {
            // Gas spike — amber flash
            p.fill(229, 115, 16, currentFlash * 50);
            p.noStroke();
            p.rect(0, 0, p.width, p.height);
          }
        }

        // ── Weather effects (screen-space) ──
        const currentWeather = weatherRef.current;
        if (currentWeather) {
          currentWeather.update(p.width, p.height);
          currentWeather.render(p, cam.x, cam.y, p.width, p.height);
        }

      };

      // ── Camera drag controls ──
      p.mousePressed = () => {
        if (p.mouseX < 0 || p.mouseX > p.width || p.mouseY < 0 || p.mouseY > p.height) return;
        dragRef.current = {
          active: true,
          startX: p.mouseX,
          startY: p.mouseY,
          startCamX: camRef.current.x,
          startCamY: camRef.current.y,
        };
        // Cancel any active camera animation when user drags
        cameraTargetRef.current = null;
        // Pause auto-tour on user interaction (resume after 10s idle)
        if (autoTourRef.current.active) {
          autoTourRef.current.paused = true;
          autoTourRef.current.lastSwitch = Date.now() + 10000; // resume after 10s
          setTimeout(() => { if (autoTourRef.current.active) autoTourRef.current.paused = false; }, 10000);
        }
        if (containerRef.current) containerRef.current.style.cursor = 'grabbing';
      };

      p.mouseDragged = () => {
        if (!dragRef.current.active) return;
        camRef.current.x = dragRef.current.startCamX + (p.mouseX - dragRef.current.startX);
        camRef.current.y = dragRef.current.startCamY + (p.mouseY - dragRef.current.startY);
      };

      p.mouseReleased = () => {
        dragRef.current.active = false;
        if (containerRef.current) containerRef.current.style.cursor = 'grab';
      };

      // ── Zoom controls (mouse wheel) ──
      p.mouseWheel = (event) => {
        // Only zoom when mouse is over canvas
        if (p.mouseX < 0 || p.mouseX > p.width || p.mouseY < 0 || p.mouseY > p.height) return;

        const oldScale = scaleRef.current;
        const zoomSpeed = 0.001;
        const delta = -event.delta * zoomSpeed;
        const newScale = Math.max(0.2, Math.min(3.0, oldScale + delta * oldScale));

        // Zoom toward mouse position (keeps point under cursor stable)
        const mx = p.mouseX - p.width / 2 - camRef.current.x;
        const my = p.mouseY - p.height / 2 - camRef.current.y;
        const factor = 1 - newScale / oldScale;
        camRef.current.x += mx * factor;
        camRef.current.y += my * factor;

        scaleRef.current = newScale;
        return false; // Prevent page scroll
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
