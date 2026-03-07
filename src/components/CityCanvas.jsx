import { useEffect, useRef, forwardRef, useImperativeHandle } from 'react';
import p5 from 'p5';
import {
  TILE_W, TILE_H, BUILDING_HEIGHTS, getGridSize,
  NEIGHBORHOODS, getNeighborhoodForCell, worldToScreen,
  getPedestrians, getVehicles, SIZE_TIERS, getTierConfig,
  NEIGHBORHOOD_STYLES,
} from '../city/CityEngine';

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
  const tierVariants = { tiny: 8, medium: 6, large: 4, skyscraper: 3 };
  for (const nid of neighborhoods) {
    for (const [tier, count] of Object.entries(tierVariants)) {
      for (let v = 0; v < count; v++) {
        const key = `${nid}_${tier}_${v}`;
        map[key] = `/assets/buildings/iso_${key}.png`;
      }
    }
  }
  // Environment sprites
  for (let v = 0; v < 4; v++) map[`park_${v}`] = `/assets/buildings/iso_park_${v}.png`;
  for (let v = 0; v < 2; v++) map[`streetlamp_${v}`] = `/assets/buildings/iso_streetlamp_${v}.png`;
  return map;
}

const SPRITE_PATHS = buildSpriteMap();

// ── Neighborhood ground tint ────────────────────────────────────────
const NEIGHBORHOOD_TINT = {
  defi:        [18, 100, 200],
  lending:     [140, 50, 180],
  derivatives: [200, 170, 40],
  options:     [200, 30, 50],
  yield:       [40, 180, 80],
  bridge:      [0, 200, 255],
  gaming:      [200, 0, 100],
  infra:       [100, 160, 200],
  rwa:         [200, 170, 40],
  governance:  [33, 49, 71],
  staking:     [30, 100, 255],
  aggregator:  [255, 100, 50],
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
function drawSponsorEffects(p, building, pos, bh, tierScale, fc, dn) {
  const protocol = building.protocol;
  const cx = pos.x;
  const cy = pos.y;
  const h = bh * tierScale;

  if (protocol === 'Alchemy') {
    // Power plant — energy streams flowing outward
    const streamCount = 6;
    for (let i = 0; i < streamCount; i++) {
      const angle = (fc * 0.02 + i * Math.PI * 2 / streamCount) % (Math.PI * 2);
      const dist = 20 + Math.sin(fc * 0.05 + i) * 10;
      const sx = cx + Math.cos(angle) * dist;
      const sy = cy - h * 0.5 + Math.sin(angle) * dist * 0.5;
      // Energy particle
      const alpha = 150 + Math.sin(fc * 0.1 + i * 2) * 80;
      p.fill(18, 170, 255, alpha);
      p.noStroke();
      p.ellipse(sx, sy, 3, 3);
      // Trail
      const tx = cx + Math.cos(angle) * (dist - 8);
      const ty = cy - h * 0.5 + Math.sin(angle) * (dist - 8) * 0.5;
      p.stroke(18, 170, 255, alpha * 0.4);
      p.strokeWeight(1);
      p.line(cx, cy - h * 0.5, tx, ty);
      p.noStroke();
    }
    // Central glow
    p.fill(18, 170, 255, 30 + Math.sin(fc * 0.03) * 15);
    p.ellipse(cx, cy - h * 0.5, 50, 30);
  }

  else if (protocol === 'Dune') {
    // Observatory — rotating dish + analytics rings
    const dishAngle = fc * 0.03;
    const dishLen = 12;
    const dishCx = cx;
    const dishCy = cy - h - 5;
    // Rotating dish line
    p.stroke(255, 140, 50, 200);
    p.strokeWeight(2);
    p.line(dishCx, dishCy, dishCx + Math.cos(dishAngle) * dishLen, dishCy + Math.sin(dishAngle) * dishLen * 0.5);
    p.noStroke();
    // Signal pulse rings
    for (let r = 0; r < 3; r++) {
      const ringR = ((fc * 0.5 + r * 20) % 60);
      const ringAlpha = Math.max(0, 120 - ringR * 2);
      p.noFill();
      p.stroke(255, 140, 50, ringAlpha);
      p.strokeWeight(1);
      p.ellipse(dishCx, dishCy, ringR * 2, ringR);
      p.noStroke();
    }
    // Analytics billboard glow
    p.fill(255, 140, 50, 40 + Math.sin(fc * 0.04) * 20);
    p.noStroke();
    p.rect(cx - 15, cy - h * 0.6, 30, 8);
  }

  else if (protocol === 'LayerZero') {
    // Bridge — animated beams toward city edges
    const beamAlpha = 100 + Math.sin(fc * 0.06) * 60;
    const beamProgress = (fc * 0.01) % 1;
    // Beam left (toward city border)
    p.stroke(255, 255, 255, beamAlpha);
    p.strokeWeight(2);
    const beamLen = 80;
    const leftEndX = cx - beamLen;
    const leftEndY = cy - h * 0.3 + beamLen * 0.5;
    p.line(cx, cy - h * 0.4, leftEndX, leftEndY);
    // Traveling pulse on beam
    const pulseX = cx + (leftEndX - cx) * beamProgress;
    const pulseY = (cy - h * 0.4) + (leftEndY - (cy - h * 0.4)) * beamProgress;
    p.noStroke();
    p.fill(255, 255, 255, 200);
    p.ellipse(pulseX, pulseY, 4, 4);
    // Beam right
    p.stroke(255, 255, 255, beamAlpha);
    p.strokeWeight(2);
    const rightEndX = cx + beamLen;
    const rightEndY = cy - h * 0.3 + beamLen * 0.5;
    p.line(cx, cy - h * 0.4, rightEndX, rightEndY);
    const pulse2X = cx + (rightEndX - cx) * ((beamProgress + 0.5) % 1);
    const pulse2Y = (cy - h * 0.4) + (rightEndY - (cy - h * 0.4)) * ((beamProgress + 0.5) % 1);
    p.noStroke();
    p.fill(255, 255, 255, 200);
    p.ellipse(pulse2X, pulse2Y, 4, 4);
    p.noStroke();
  }

  else if (protocol === 'GMX') {
    // Trading floor — LED ticker scrolling
    const tickerY = cy - h * 0.35;
    const tickerW = 40;
    // Ticker background
    p.fill(0, 0, 20, 180);
    p.noStroke();
    p.rect(cx - tickerW / 2, tickerY, tickerW, 6);
    // Scrolling colored dots (simulating price data)
    for (let i = 0; i < 10; i++) {
      const dotX = ((fc * 0.5 + i * 4) % tickerW) + cx - tickerW / 2;
      const isGreen = Math.sin(fc * 0.02 + i * 1.5) > 0;
      p.fill(isGreen ? 46 : 255, isGreen ? 230 : 50, isGreen ? 100 : 50, 200);
      p.rect(dotX, tickerY + 1, 2, 4);
    }
    // Trade flash
    if (Math.sin(fc * 0.08) > 0.9) {
      p.fill(46, 66, 248, 60);
      p.ellipse(cx, cy - h * 0.4, 30, 20);
    }
  }

  else if (protocol === 'Robinhood Chain') {
    // Stock exchange — crowd of tiny dots around building
    const crowdCount = 12;
    for (let i = 0; i < crowdCount; i++) {
      const angle = (i / crowdCount) * Math.PI * 2 + fc * 0.005;
      const dist = 15 + Math.sin(fc * 0.03 + i * 0.8) * 5;
      const px = cx + Math.cos(angle) * dist;
      const py = cy + Math.sin(angle) * dist * 0.5 - 3;
      const alpha = 150 + Math.sin(fc * 0.08 + i) * 50;
      p.fill(0, 200, 80, alpha);
      p.noStroke();
      p.rect(px - 1, py - 2, 2, 3);  // Tiny person
      p.fill(255, 220, 180, alpha);
      p.rect(px - 0.5, py - 3, 1, 1);  // Head
    }
    // Upward green arrow pulse
    if (Math.sin(fc * 0.05) > 0) {
      const arrowY = cy - h - 10 - (fc % 30) * 0.3;
      p.fill(0, 200, 80, 150 - (fc % 30) * 5);
      p.triangle(cx, arrowY, cx - 3, arrowY + 5, cx + 3, arrowY + 5);
    }
  }

  else if (protocol === 'Fhenix') {
    // Encrypted fortress — shield dome
    const shieldPulse = Math.sin(fc * 0.04) * 0.3 + 0.7;
    const shieldR = 25 * tierScale;
    // Shield dome (upper half ellipse)
    p.noFill();
    p.stroke(148, 0, 211, shieldPulse * 80);
    p.strokeWeight(2);
    p.arc(cx, cy - h * 0.3, shieldR * 2, shieldR * 1.5, Math.PI, 0);
    // Shimmer particles on dome surface
    for (let i = 0; i < 5; i++) {
      const shimAngle = (fc * 0.03 + i * 1.2) % Math.PI;
      const shimX = cx + Math.cos(shimAngle) * shieldR;
      const shimY = cy - h * 0.3 - Math.sin(shimAngle) * shieldR * 0.75;
      p.noStroke();
      p.fill(200, 100, 255, 150 + Math.sin(fc * 0.1 + i * 2) * 80);
      p.ellipse(shimX, shimY, 2, 2);
    }
    // Encryption hex pattern overlay
    p.stroke(148, 0, 211, 30);
    p.strokeWeight(0.5);
    for (let row = 0; row < 3; row++) {
      const hy = cy - h * 0.5 + row * 8;
      p.line(cx - 10, hy, cx + 10, hy);
    }
    p.noStroke();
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
const CityCanvas = forwardRef(function CityCanvas({ buildings, particles, globalFlash, weather }, ref) {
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

  // Ref bridge — sync latest props into p5 draw loop
  const buildingsRef = useRef(buildings);
  const particlesRef = useRef(particles);
  const globalFlashRef = useRef(globalFlash);
  const weatherRef = useRef(weather);
  buildingsRef.current = buildings;
  particlesRef.current = particles;
  globalFlashRef.current = globalFlash;
  weatherRef.current = weather;

  useImperativeHandle(ref, () => ({
    capture: (blockNumber) => {
      if (p5Ref.current) {
        p5Ref.current.saveCanvas(`arbitrum-city-block-${blockNumber}`, 'png');
      }
    },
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

        // ── Camera transform (with zoom) ──
        p.push();
        const gridCenter = worldToScreen(gridCenterGX, gridCenterGY);
        const scale = scaleRef.current;
        p.translate(p.width / 2 + cam.x, p.height / 2 + cam.y);
        p.scale(scale);
        p.translate(-gridCenter.x, -gridCenter.y);

        // ── Ambient city glow (shifts warm at dawn/dusk) ──
        p.noStroke();
        for (let r = 280; r > 0; r -= 10) {
          const alpha = (1 - r / 280) * dn.glowIntensity;
          p.fill(dn.glowR, dn.glowG, dn.glowB, alpha * 255);
          p.ellipse(gridCenter.x, gridCenter.y - 40, r * 5, r * 2.5);
        }

        // ── Ground tiles with neighborhood tinting ──
        const occupiedCells = new Set();
        if (currentBuildings) {
          for (const b of currentBuildings) {
            occupiedCells.add(`${b.gridX},${b.gridY}`);
          }
        }

        for (let gy = 0; gy < rows; gy++) {
          for (let gx = 0; gx < cols; gx++) {
            const pos = worldToScreen(gx, gy);
            const isOccupied = occupiedCells.has(`${gx},${gy}`);
            const checker = (gx + gy) % 2 === 0;
            const neighborhood = getNeighborhoodForCell(gx, gy);

            let baseR = 13, baseG = 20, baseB = 35;
            if (neighborhood) {
              const nt = NEIGHBORHOOD_TINT[neighborhood.id];
              if (nt) {
                const ntMul = 0.04 + dn.groundBoost;
                baseR += nt[0] * ntMul;
                baseG += nt[1] * ntMul;
                baseB += nt[2] * ntMul;
              }
            }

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

        // ── Neighborhood labels ──
        p.textAlign(p.CENTER, p.CENTER);
        for (const n of NEIGHBORHOODS) {
          const centerGX = (n.bounds.x1 + n.bounds.x2) / 2;
          const centerGY = (n.bounds.y1 + n.bounds.y2) / 2;
          const labelPos = worldToScreen(centerGX, centerGY);

          const cr = parseInt(n.color.slice(1, 3), 16);
          const cg = parseInt(n.color.slice(3, 5), 16);
          const cb = parseInt(n.color.slice(5, 7), 16);
          const pulse = 0.6 + Math.sin(fc * 0.012) * 0.2;

          p.textFont('monospace');
          p.textSize(10);
          p.fill(cr, cg, cb, pulse * 35);
          p.text(n.name.toUpperCase(), labelPos.x, labelPos.y - 8);
          p.fill(cr, cg, cb, pulse * 70);
          p.textSize(9);
          p.text(n.name.toUpperCase(), labelPos.x, labelPos.y - 8);
          p.fill(cr, cg, cb, 170);
          p.textSize(8);
          p.text(n.name.toUpperCase(), labelPos.x, labelPos.y - 7);
        }

        // ── Pedestrians (behind buildings for depth) ──
        const currentPedestrians = getPedestrians();
        const currentScale = scaleRef.current;
        if (currentPedestrians && currentPedestrians.length > 0) {
          for (const ped of currentPedestrians) {
            const age = Date.now() - ped.spawnTime;
            const fadeIn = Math.min(age / 300, 1);
            const bob = Math.sin(fc * 0.15 + ped.x * 0.01) * 1.5;

            if (currentScale >= 0.8) {
              // ── Street LOD: Detailed pedestrians (8-10px) ──
              const pt = ped.pedType || { bodyColor: '#888888', headColor: '#fde68a', hasHat: false };
              const cr = parseInt(pt.bodyColor.slice(1, 3), 16);
              const cg = parseInt(pt.bodyColor.slice(3, 5), 16);
              const cb = parseInt(pt.bodyColor.slice(5, 7), 16);
              const hr = parseInt(pt.headColor.slice(1, 3), 16);
              const hg = parseInt(pt.headColor.slice(3, 5), 16);
              const hb = parseInt(pt.headColor.slice(5, 7), 16);

              const pedH = 10; // 10px tall at street level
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
        if (currentBuildings && currentBuildings.length > 0) {
          const sorted = [...currentBuildings].sort((a, b) => {
            const da = a.gridX + a.gridY;
            const db = b.gridX + b.gridY;
            return da !== db ? da - db : a.gridX - b.gridX;
          });

          for (const building of sorted) {
            const pos = worldToScreen(building.gridX, building.gridY);

            // Spawn animation
            const elapsed = Date.now() - building.spawnTime;
            const t = Math.min(elapsed / 800, 1);
            const ease = 1 - Math.pow(1 - t, 3);

            const bh = BUILDING_HEIGHTS[building.type] || 80;
            const tierConfig = getTierConfig(building.sizeTier || 'medium');
            const tierScale = tierConfig.spriteScale;

            // ── Sponsor glow (scale with tier) ──
            if (building.isSponsor) {
              const glowScale = tierScale;
              const sponsorPulse = 0.4 + Math.sin(fc * 0.04) * 0.3;
              p.fill(building.tint[0], building.tint[1], building.tint[2], sponsorPulse * 50);
              p.noStroke();
              p.ellipse(pos.x, pos.y - bh * 0.4 * glowScale, TILE_W * 3 * glowScale, TILE_H * 5 * glowScale);
            }

            // ── Activity pulse glow (scale with tier) ──
            if (building.activity > 0) {
              const pulseAlpha = building.activity * (0.5 + Math.sin(fc * 0.1) * 0.3);
              p.fill(building.tint[0], building.tint[1], building.tint[2], pulseAlpha * 70);
              p.noStroke();
              p.ellipse(pos.x, pos.y - bh * 0.4 * tierScale, TILE_W * 1.6 * tierScale, TILE_H * 2.2 * tierScale);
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

            // ── Protocol name label ──
            if (building.protocol && building.permanent) {
              const labelY = pos.y - bh * ease * tierScale - 8;
              p.textAlign(p.CENTER, p.BOTTOM);
              p.textFont('monospace');

              if (building.isSponsor) {
                // Sponsor labels: bigger, brighter, with background pill
                const labelText = building.protocol.toUpperCase();
                const labelW = labelText.length * 5 + 8;

                // Background pill
                p.fill(0, 0, 0, 140);
                p.noStroke();
                p.rect(pos.x - labelW / 2, labelY - 10, labelW, 10, 2);

                // Star icon
                p.fill(255, 215, 0, 200);
                p.textSize(6);
                p.text('\u2605', pos.x - labelW / 2 + 5, labelY - 1);

                // Name
                p.fill(building.tint[0], building.tint[1], building.tint[2], 255);
                p.textSize(7);
                p.text(labelText, pos.x + 2, labelY);

                // "SPONSOR" sub-label
                p.fill(255, 215, 0, 120);
                p.textSize(5);
                p.text('SPONSOR', pos.x, labelY + 7);
              } else {
                // Regular protocol labels: subtle glow + crisp text
                p.fill(building.tint[0], building.tint[1], building.tint[2], 100);
                p.textSize(7);
                p.text(building.protocol, pos.x, labelY);
                p.fill(building.tint[0], building.tint[1], building.tint[2], 210);
                p.textSize(6);
                p.text(building.protocol, pos.x, labelY + 1);
              }
            }

            // ── Sponsor-specific effects ──
            if (building.isSponsor) {
              drawSponsorEffects(p, building, pos, bh, tierScale, fc, dn);
            }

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
