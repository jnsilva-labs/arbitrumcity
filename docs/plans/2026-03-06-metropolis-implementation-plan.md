# Metropolis Scale-Up Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform Arbitrum City from a flat 64x64 grid into a massive, alive pixel art metropolis with dramatic building height variation, street-level detail, data-driven visuals, and a full-screen city-first UI.

**Architecture:** Full-screen p5.js canvas with floating HUD overlays. Building size determined by a 4-tier system (Tiny/Medium/Large/Skyscraper) driven by protocol importance scores. LOD system renders different detail levels based on zoom. All data hooks feed visual effects on the city itself.

**Tech Stack:** React 18, p5.js v2 (Promise-based), Vite, Tailwind CSS, Alchemy SDK, Dune API

**Timeline:** Friday evening → Sunday (hackathon deadline)

**Sprite Generation:** Use Pixel Lab account for creating multi-size building sprites

---

## Task 1: Full-Screen City UI Transformation

Remove the three-panel layout. Make the city canvas take 100% of the viewport. Strip DataPanel and StatsPanel from the default render — they'll become toggle-able overlays later.

**Files:**
- Modify: `src/App.jsx` (lines 197-306 — full return block)
- Modify: `src/index.css` (add HUD styles)
- Modify: `src/components/CityCanvas.jsx` (lines 660-720 — remove built-in sponsor bar and HUD)

**Step 1: Restructure App.jsx layout**

Replace the three-panel layout with full-screen canvas. Remove DataPanel and StatsPanel imports and rendering for now (we'll re-add them as overlays in Task 12).

In `src/App.jsx`, replace the `{/* ── Main Content ── */}` section (lines 267-294):

```jsx
{/* ── Main Content — Full-screen city ── */}
<div className="flex-1 min-h-0 relative">
  <CityCanvas
    ref={canvasRef}
    buildings={buildingsRef.current}
    particles={particlesRef.current}
    globalFlash={globalFlash}
    weather={weatherRef.current}
  />
</div>
```

**Step 2: Simplify the header to a minimal HUD bar**

Replace the current header (lines 212-265) with a compact floating HUD:

```jsx
{/* ── Minimal HUD Header ── */}
<header
  className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4"
  style={{
    height: 36,
    background: 'linear-gradient(to bottom, rgba(13,26,45,0.9), rgba(13,26,45,0))',
    pointerEvents: 'none',
  }}
>
  <div className="flex items-center gap-3" style={{ pointerEvents: 'auto' }}>
    <span className="font-pixel text-[8px]" style={{ color: '#12AAFF', textShadow: '0 0 8px rgba(18,170,255,0.4)' }}>
      ARBITRUM CITY
    </span>
    <span className="font-pixel text-[7px]" style={{ color: 'var(--text-bright)' }}>
      Block #{blockData?.blockNumber || '---'}
    </span>
    <span className="flex items-center gap-1">
      <span className="live-pulse inline-block" style={{
        width: 5, height: 5, borderRadius: '50%',
        background: isLive && !useMock ? '#27AE60' : 'var(--amber)',
      }} />
      <span className="font-pixel text-[6px]" style={{
        color: isLive && !useMock ? '#27AE60' : 'var(--amber)',
      }}>
        {isLive && !useMock ? 'LIVE' : 'DEMO'}
      </span>
    </span>
  </div>
  <div className="flex items-center gap-2" style={{ pointerEvents: 'auto' }}>
    <span className="font-mono text-[9px]" style={{ color: 'var(--text-dim)' }}>
      {blockData?.gasPrice ? `${blockData.gasPrice.toFixed(2)} gwei` : ''}
    </span>
  </div>
</header>
```

**Step 3: Remove the built-in HUD from CityCanvas.jsx**

In `src/components/CityCanvas.jsx`, remove the sponsor bar + HUD overlay section (lines 661-719). Keep only the weather rendering (lines 654-659). The sponsor bar moves to the React layer.

**Step 4: Remove the DataPanel and StatsPanel imports**

In `src/App.jsx`, comment out or remove the imports at the top:
```javascript
// import DataPanel from './components/DataPanel';
// import StatsPanel from './components/StatsPanel';
```

**Step 5: Update the outer container to be full-screen**

Change the outermost div (line 198) from `flex flex-col` to remove the header height constraint:

```jsx
<div className="h-screen w-screen relative overflow-hidden" style={{ background: 'var(--bg)' }}>
```

**Step 6: Verify — run `npm run build` and preview**

Run: `npm run build`
Expected: Clean build, no errors.

Then preview: the city canvas should fill the entire screen with only a transparent HUD at top.

**Step 7: Commit**

```bash
git add src/App.jsx src/components/CityCanvas.jsx src/index.css
git commit -m "feat: full-screen city-first UI — remove side panels"
```

---

## Task 2: Building Tier System in CityEngine

Add importance scoring and tier assignment to the engine. This is the data layer that determines building sizes.

**Files:**
- Modify: `src/city/CityEngine.js` (add tier constants, scoring, and tier assignment)

**Step 1: Add tier constants and scoring config at the top of CityEngine.js**

After the existing `BUILDING_TIERS` constant (line 27), add:

```javascript
// ── Size tiers for metropolis scale ──
export const SIZE_TIERS = {
  tiny:       { spriteScale: 0.5, gridFootprint: [1, 1], minScore: 0 },
  medium:     { spriteScale: 1.0, gridFootprint: [1, 1], minScore: 0.15 },
  large:      { spriteScale: 1.25, gridFootprint: [1, 1], minScore: 0.45 },
  skyscraper: { spriteScale: 1.8, gridFootprint: [2, 2], minScore: 0.70 },
};

// Default TVL data (used until Dune data arrives)
// In millions USD — sourced from DeFi Llama Arbitrum rankings
const DEFAULT_TVL = {
  'GMX': 600, 'Uniswap': 500, 'Aave': 900, 'Camelot': 120,
  'Pendle': 400, 'Radiant': 80, 'SushiSwap': 60, 'Curve': 150,
  'Balancer': 70, 'Stargate': 100, 'LayerZero': 200, 'Lido': 800,
  'EigenLayer': 500, 'Compound': 200, 'Gains': 50, 'Vertex': 40,
  '1inch': 30, 'Jones DAO': 25, 'Stryke': 20, 'Premia': 15,
  'Treasure': 30, 'Xai': 35, 'Chainlink': 300, 'The Graph': 100,
  'Ondo': 150, 'Arbitrum DAO': 1000, 'Robinhood Chain': 200,
  'Fhenix': 100, 'Alchemy': 500, 'Dune': 100,
  'Rocket Pool': 200, 'Beefy': 60, 'Yearn': 80, 'Hop': 30,
  'Synapse': 25, 'Wormhole': 80, 'Trader Joe': 40, 'Snapshot': 10,
};

let liveTvlData = {}; // Updated by Dune hook
let liveTxVolume = {}; // Updated by Alchemy

export function updateTvlData(tvlMap) {
  liveTvlData = { ...tvlMap };
  recalculateTiers();
}

export function updateTxVolume(protocolName, count) {
  liveTxVolume[protocolName] = (liveTxVolume[protocolName] || 0) + count;
}
```

**Step 2: Add importance scoring and tier calculation**

```javascript
function calculateImportanceScore(protocolName, isSponsor) {
  // TVL component (0-1 normalized)
  const tvl = liveTvlData[protocolName] || DEFAULT_TVL[protocolName] || 10;
  const maxTvl = 1000; // $1B cap for normalization
  const normalizedTvl = Math.min(tvl / maxTvl, 1);

  // TX volume component (0-1 normalized)
  const txVol = liveTxVolume[protocolName] || 0;
  const maxTx = 500;
  const normalizedTx = Math.min(txVol / maxTx, 1);

  let score = (normalizedTvl * 0.6) + (normalizedTx * 0.4);

  // Sponsor bonus — guaranteed prominence
  if (isSponsor) score = Math.max(score * 2, 0.75);

  return Math.min(score, 1);
}

function assignTier(score) {
  if (score >= SIZE_TIERS.skyscraper.minScore) return 'skyscraper';
  if (score >= SIZE_TIERS.large.minScore) return 'large';
  if (score >= SIZE_TIERS.medium.minScore) return 'medium';
  return 'tiny';
}

function recalculateTiers() {
  for (const b of buildings) {
    if (!b.protocol) continue;
    b.importanceScore = calculateImportanceScore(b.protocol, b.isSponsor);
    b.sizeTier = assignTier(b.importanceScore);
  }
}

export function getTierConfig(tierName) {
  return SIZE_TIERS[tierName] || SIZE_TIERS.medium;
}
```

**Step 3: Update initCity() to assign tiers on startup**

In the `initCity()` function, after creating each building object (line 521), add:

```javascript
building.importanceScore = calculateImportanceScore(proto.protocol, proto.isSponsor);
building.sizeTier = assignTier(building.importanceScore);
```

**Step 4: Update processBlock() for dynamic buildings**

In `processBlock()`, after creating the new building object (line 586), add:

```javascript
building.sizeTier = 'tiny'; // Dynamic block buildings start tiny
building.importanceScore = 0;
```

**Step 5: Export the recalculate function and tier accessors**

Add to exports:
```javascript
export { recalculateTiers, calculateImportanceScore, assignTier };
```

**Step 6: Verify — run `npm run build`**

Run: `npm run build`
Expected: Clean build.

**Step 7: Commit**

```bash
git add src/city/CityEngine.js
git commit -m "feat: add building importance scoring and size tier system"
```

---

## Task 3: Multi-Size Sprite Rendering

Update CityCanvas.jsx to render buildings at different sizes based on their tier. This is where the visual magic happens.

**Files:**
- Modify: `src/components/CityCanvas.jsx` (sprite rendering section)
- Modify: `src/city/CityEngine.js` (export new constants)

**Step 1: Import tier config in CityCanvas.jsx**

Update the import at top of CityCanvas.jsx (line 3-7):

```javascript
import {
  TILE_W, TILE_H, BUILDING_HEIGHTS, getGridSize,
  NEIGHBORHOODS, getNeighborhoodForCell, worldToScreen,
  getPedestrians, getVehicles, SIZE_TIERS, getTierConfig,
} from '../city/CityEngine';
```

**Step 2: Update building rendering to use tier-based scaling**

In the building rendering section (around line 524), replace the sprite rendering code:

```javascript
if (sprite) {
  // Scale based on building's size tier
  const tierConfig = getTierConfig(building.sizeTier || 'medium');
  const scale = tierConfig.spriteScale;
  const sw = sprite.width * scale;
  const sh = sprite.height * scale;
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
  // Procedural fallback — also scale by tier
  const tierConfig = getTierConfig(building.sizeTier || 'medium');
  const buildH = bh * ease * tierConfig.spriteScale;
  if (buildH > 1) {
    drawIsoBox(p, pos.x, pos.y, buildH, building.tint, building.activity, dn.windowMul);
  }
}
```

**Step 3: Update the sponsor glow and activity pulse to scale with tier**

Replace the sponsor glow section (around line 505):

```javascript
// ── Sponsor glow (scale with tier) ──
if (building.isSponsor) {
  const tierConfig = getTierConfig(building.sizeTier || 'medium');
  const glowScale = tierConfig.spriteScale;
  const sponsorPulse = 0.4 + Math.sin(fc * 0.04) * 0.3;
  p.fill(building.tint[0], building.tint[1], building.tint[2], sponsorPulse * 50);
  p.noStroke();
  p.ellipse(pos.x, pos.y - bh * 0.4 * glowScale, TILE_W * 3 * glowScale, TILE_H * 5 * glowScale);
}

// ── Activity pulse glow (scale with tier) ──
if (building.activity > 0) {
  const tierConfig = getTierConfig(building.sizeTier || 'medium');
  const glowScale = tierConfig.spriteScale;
  const pulseAlpha = building.activity * (0.5 + Math.sin(fc * 0.1) * 0.3);
  p.fill(building.tint[0], building.tint[1], building.tint[2], pulseAlpha * 70);
  p.noStroke();
  p.ellipse(pos.x, pos.y - bh * 0.4 * glowScale, TILE_W * 1.6 * glowScale, TILE_H * 2.2 * glowScale);
}
```

**Step 4: Update label positioning to account for tier scale**

Replace the protocol label section (around line 577):

```javascript
if (building.protocol && building.permanent) {
  const tierConfig = getTierConfig(building.sizeTier || 'medium');
  const labelY = pos.y - bh * ease * tierConfig.spriteScale - 8;
  // ... rest of label rendering stays the same
```

**Step 5: Verify — run `npm run build` and preview**

Run: `npm run build`
Expected: Clean build. Buildings should now render at different sizes — sponsors and top protocols will be noticeably larger.

**Step 6: Commit**

```bash
git add src/components/CityCanvas.jsx
git commit -m "feat: tier-based building rendering — dramatic size variation"
```

---

## Task 4: Generate Skyscraper Sprites (96×192px)

Use Pixel Lab to generate the hero skyscraper sprites. These are the buildings that define the skyline.

**Files:**
- Create: `public/assets/buildings/skyscraper/` directory
- Create: 10-12 PNG files at 96×192px

**Step 1: Create the skyscraper sprite directory**

```bash
mkdir -p public/assets/buildings/skyscraper
```

**Step 2: Generate sprites using Pixel Lab**

For each skyscraper, use the project's PIXELLAB_PROMPT_SUITE.md for consistent prompts. The core requirements per sprite:

- **Size**: 96×192px RGBA PNG
- **Style**: Isometric cyberpunk building, transparent background
- **Lighting**: Left face brighter, right face darker, top brightest
- **Colors**: Match each protocol's brand color from CityEngine.js tint values

Sprites needed:
1. `sky_gmx.png` — Blue trading terminal tower, LED screens, [46,66,248]
2. `sky_uniswap.png` — Pink/magenta unicorn tower, [255,0,122]
3. `sky_aave.png` — Purple ghost tower, [182,80,158]
4. `sky_camelot.png` — Gold medieval castle tower, [255,175,29]
5. `sky_layerzero.png` — White/silver bridge spire, [255,255,255]
6. `sky_robinhood.png` — Green financial tower, [0,200,80]
7. `sky_fhenix.png` — Purple encrypted fortress, [148,0,211]
8. `sky_alchemy.png` — Blue tech spire with data streams, [18,170,255]
9. `sky_dune.png` — Orange observatory tower, [255,140,50]
10. `sky_arbitrum_dao.png` — Navy/blue government HQ (tallest), [33,49,71]
11. `sky_lido.png` — Blue staking tower, [0,163,255]
12. `sky_eigenlayer.png` — Dark blue restaking tower, [22,30,72]

**Step 3: Update sprite map to include skyscraper variants**

In `CityCanvas.jsx`, update `buildSpriteMap()` to check for tier-specific sprites:

```javascript
function buildSpriteMap() {
  const knownSprites = [ /* existing list */ ];

  // Skyscraper variants (96x192)
  const skyscraperSprites = [
    'sky_gmx', 'sky_uniswap', 'sky_aave', 'sky_camelot',
    'sky_layerzero', 'sky_robinhood', 'sky_fhenix', 'sky_alchemy',
    'sky_dune', 'sky_arbitrum_dao', 'sky_lido', 'sky_eigenlayer',
  ];

  const map = {};
  for (const key of knownSprites) {
    map[key] = `/assets/buildings/iso_${key}.png`;
  }
  for (const key of skyscraperSprites) {
    map[key] = `/assets/buildings/skyscraper/${key}.png`;
  }
  return map;
}
```

**Step 4: Update CityEngine protocol buildings to reference skyscraper sprites**

For each protocol that gets a skyscraper tier, add a `skyscraperSprite` field:

```javascript
// In PROTOCOL_BUILDINGS array, for each skyscraper protocol:
{ protocol: 'GMX', ..., sprite: 'gmx', skyscraperSprite: 'sky_gmx', ... },
{ protocol: 'Uniswap', ..., sprite: 'uniswap', skyscraperSprite: 'sky_uniswap', ... },
// etc.
```

**Step 5: Update rendering to choose sprite based on tier**

In CityCanvas.jsx building render loop, before `getSprite()`:

```javascript
// Choose sprite based on current tier
let spriteKey = building.sprite;
if (building.sizeTier === 'skyscraper' && building.skyscraperSprite) {
  spriteKey = building.skyscraperSprite;
}
const sprite = getSprite(spriteKey);
```

**Step 6: Verify — run `npm run build` and preview**

Run: `npm run build`
Expected: Skyscraper-tier buildings show the new tall sprites. Non-skyscrapers show original sprites.

**Step 7: Commit**

```bash
git add public/assets/buildings/skyscraper/ src/components/CityCanvas.jsx src/city/CityEngine.js
git commit -m "feat: add skyscraper sprites — hero buildings define the skyline"
```

---

## Task 5: Generate Large and Tiny Sprites

Create the remaining sprite tiers for visual variety.

**Files:**
- Create: `public/assets/buildings/large/` directory (80×128px)
- Create: `public/assets/buildings/tiny/` directory (32×48px)

**Step 1: Create directories**

```bash
mkdir -p public/assets/buildings/large
mkdir -p public/assets/buildings/tiny
```

**Step 2: Generate large sprites (80×128px) using Pixel Lab**

8-10 sprites for important mid-tier protocols:
1. `lg_radiant.png`, `lg_pendle.png`, `lg_gains.png`, `lg_sushiswap.png`
2. `lg_curve.png`, `lg_1inch.png`, `lg_balancer.png`, `lg_stargate.png`

**Step 3: Generate tiny sprites (32×48px) using Pixel Lab**

5-8 small buildings for density/filler:
1. `tiny_shop_a.png` — Small generic DeFi shop
2. `tiny_shop_b.png` — Small NFT store
3. `tiny_apt_a.png` — Residential apartment
4. `tiny_apt_b.png` — Small housing
5. `tiny_market.png` — Market stall
6. `tiny_arcade.png` — Small gaming arcade

**Step 4: Update sprite map with large/tiny variants**

Same pattern as Task 4 — add to `buildSpriteMap()`.

**Step 5: Add `largeSprite` field to relevant protocol buildings**

In CityEngine.js, add `largeSprite: 'lg_radiant'` etc. to the relevant protocols.

**Step 6: Update sprite selection logic for all tiers**

```javascript
let spriteKey = building.sprite;
if (building.sizeTier === 'skyscraper' && building.skyscraperSprite) {
  spriteKey = building.skyscraperSprite;
} else if (building.sizeTier === 'large' && building.largeSprite) {
  spriteKey = building.largeSprite;
}
// tiny and medium use the existing 64x64 sprites
const sprite = getSprite(spriteKey);
```

**Step 7: Assign tiny sprites to dynamic (non-protocol) buildings**

In `processBlock()`, assign random tiny sprites to small dynamic buildings:

```javascript
const tinySprites = ['tiny_shop_a', 'tiny_shop_b', 'tiny_apt_a', 'tiny_apt_b', 'tiny_market', 'tiny_arcade'];
if (building.sizeTier === 'tiny') {
  building.sprite = tinySprites[Math.floor(Math.random() * tinySprites.length)];
}
```

**Step 8: Verify and commit**

```bash
npm run build
git add public/assets/buildings/ src/components/CityCanvas.jsx src/city/CityEngine.js
git commit -m "feat: add large and tiny sprite tiers — full size variation"
```

---

## Task 6: Enhanced Pedestrians

Make pedestrians visible and alive. Bigger bodies, multiple types, walking animation.

**Files:**
- Modify: `src/city/CityEngine.js` (pedestrian spawning/types)
- Modify: `src/components/CityCanvas.jsx` (pedestrian rendering)

**Step 1: Update pedestrian system in CityEngine.js**

Replace MAX_PEDESTRIANS and update the spawn logic:

```javascript
const MAX_PEDESTRIANS = 500;

// Pedestrian types with visual properties
const PED_TYPES = [
  { id: 'business', bodyColor: '#334155', headColor: '#fbbf24', hasHat: false },
  { id: 'hoodie',   bodyColor: '#7c3aed', headColor: '#fde68a', hasHat: true },
  { id: 'hardhat',  bodyColor: '#f97316', headColor: '#fde68a', hasHat: true },
  { id: 'casual',   bodyColor: '#06b6d4', headColor: '#fbbf24', hasHat: false },
  { id: 'runner',   bodyColor: '#ef4444', headColor: '#fde68a', hasHat: false },
  { id: 'tourist',  bodyColor: '#22c55e', headColor: '#fbbf24', hasHat: true },
];
```

When spawning pedestrians in `updatePedestrians()`, assign a random type:

```javascript
pedestrians.push({
  // ... existing fields ...
  pedType: PED_TYPES[Math.floor(Math.random() * PED_TYPES.length)],
  walkFrame: 0, // For 2-frame walk cycle
});
```

**Step 2: Update pedestrian rendering in CityCanvas.jsx**

Replace the pedestrian drawing section (lines 430-456) with an enhanced version that checks zoom level:

```javascript
const currentPedestrians = getPedestrians();
const currentScale = scaleRef.current;
if (currentPedestrians && currentPedestrians.length > 0) {
  for (const ped of currentPedestrians) {
    const age = Date.now() - ped.spawnTime;
    const fadeIn = Math.min(age / 300, 1);
    const bob = Math.sin(fc * 0.15 + ped.x * 0.01) * 1.5;

    if (currentScale >= 0.8) {
      // ── Street LOD: Detailed pedestrians (8-10px) ──
      const pt = ped.pedType || { bodyColor: '#888', headColor: '#fde68a', hasHat: false };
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
```

**Step 3: Verify and commit**

```bash
npm run build
git add src/city/CityEngine.js src/components/CityCanvas.jsx
git commit -m "feat: enhanced pedestrians — 6 types, walking animation, LOD-aware"
```

---

## Task 7: Enhanced Vehicles

Make vehicles recognizable. Different types, proper isometric shapes, headlights.

**Files:**
- Modify: `src/city/CityEngine.js` (vehicle types, max count)
- Modify: `src/components/CityCanvas.jsx` (vehicle rendering)

**Step 1: Update vehicle system in CityEngine.js**

```javascript
const MAX_VEHICLES = 120;

const VEH_TYPES = [
  { id: 'sedan',      color: '#44AAFF', length: 10, width: 5, speed: 0.8 },
  { id: 'taxi',       color: '#FFCC00', length: 10, width: 5, speed: 0.7 },
  { id: 'truck',      color: '#FF6644', length: 14, width: 6, speed: 0.5 },
  { id: 'motorcycle', color: '#44FF88', length: 6,  width: 3, speed: 1.2 },
];
```

Assign type when spawning in `updateVehicles()`:

```javascript
const vType = VEH_TYPES[Math.floor(Math.random() * VEH_TYPES.length)];
vehicles.push({
  // ... existing fields ...
  vehType: vType,
  size: vType.length,
  speed: vType.speed + Math.random() * 0.3,
  color: vType.color,
});
```

**Step 2: Update vehicle rendering in CityCanvas.jsx**

Replace the vehicle drawing section (lines 458-484) with LOD-aware rendering:

```javascript
const currentVehicles = getVehicles();
if (currentVehicles && currentVehicles.length > 0) {
  for (const veh of currentVehicles) {
    const cr = parseInt(veh.color.slice(1, 3), 16);
    const cg = parseInt(veh.color.slice(3, 5), 16);
    const cb = parseInt(veh.color.slice(5, 7), 16);
    const vt = veh.vehType || { length: 8, width: 4 };

    if (currentScale >= 0.8) {
      // ── Street LOD: Detailed vehicles ──
      const vLen = vt.length;
      const vWid = vt.width;

      // Shadow
      p.fill(0, 0, 0, 30);
      p.noStroke();
      p.ellipse(veh.x, veh.y + 2, vLen * 1.5, vWid);

      // Body (isometric diamond)
      p.fill(cr, cg, cb, 230);
      p.beginShape();
      p.vertex(veh.x, veh.y - vWid / 2);
      p.vertex(veh.x + vLen / 2, veh.y);
      p.vertex(veh.x, veh.y + vWid / 2);
      p.vertex(veh.x - vLen / 2, veh.y);
      p.endShape(p.CLOSE);

      // Windshield
      p.fill(180, 220, 255, 180);
      p.rect(veh.x - 1.5, veh.y - vWid / 2 + 1, 3, 2);

      // Headlights (glow at night)
      const headlightAlpha = 100 + dn.night * 155;
      p.fill(255, 255, 200, headlightAlpha);
      p.ellipse(veh.x + vLen / 2 - 1, veh.y - 1, 2, 1);
      p.ellipse(veh.x + vLen / 2 - 1, veh.y + 1, 2, 1);

      // Taillights (red)
      p.fill(255, 50, 50, 120);
      p.rect(veh.x - vLen / 2, veh.y - 1, 1, 2);
    } else {
      // ── City LOD: Small dots ──
      p.fill(cr, cg, cb, 40);
      p.noStroke();
      p.ellipse(veh.x, veh.y, veh.size * 3, veh.size * 1.5);
      p.fill(cr, cg, cb, 230);
      p.beginShape();
      p.vertex(veh.x, veh.y - 2);
      p.vertex(veh.x + veh.size / 2, veh.y);
      p.vertex(veh.x, veh.y + 2);
      p.vertex(veh.x - veh.size / 2, veh.y);
      p.endShape(p.CLOSE);
    }
  }
}
```

**Step 3: Verify and commit**

```bash
npm run build
git add src/city/CityEngine.js src/components/CityCanvas.jsx
git commit -m "feat: enhanced vehicles — 4 types, headlights, LOD-aware rendering"
```

---

## Task 8: Street Furniture (Procedural)

Add streetlights, trees, and benches drawn procedurally by p5.js at close-up zoom levels.

**Files:**
- Modify: `src/components/CityCanvas.jsx` (add street furniture rendering after ground tiles)

**Step 1: Add street furniture rendering function**

Add this function before the React component in CityCanvas.jsx:

```javascript
function drawStreetFurniture(p, gx, gy, fc, dn) {
  const pos = worldToScreen(gx, gy);
  const hash = (gx * 7 + gy * 13) % 100; // Deterministic pseudo-random

  if (hash < 20) {
    // ── Streetlight ──
    const lampH = 18;
    // Pole
    p.fill(60, 70, 80);
    p.noStroke();
    p.rect(pos.x - 0.5, pos.y - lampH, 1, lampH);
    // Lamp arm
    p.rect(pos.x, pos.y - lampH, 4, 1);
    // Light glow (stronger at night)
    const glowAlpha = 40 + dn.night * 120;
    p.fill(255, 220, 100, glowAlpha);
    p.ellipse(pos.x + 4, pos.y - lampH + 2, 6, 4);
    p.fill(255, 240, 180, glowAlpha * 0.3);
    p.ellipse(pos.x + 4, pos.y - lampH + 4, 14, 8);
  } else if (hash < 40) {
    // ── Small pixel tree ──
    // Trunk
    p.fill(80, 50, 30);
    p.noStroke();
    p.rect(pos.x - 0.5, pos.y - 8, 1, 5);
    // Canopy (green isometric diamond)
    const leafGreen = [30 + dn.day * 30, 120 + dn.day * 40, 40 + dn.day * 20];
    p.fill(leafGreen[0], leafGreen[1], leafGreen[2], 200);
    p.beginShape();
    p.vertex(pos.x, pos.y - 14);
    p.vertex(pos.x + 4, pos.y - 9);
    p.vertex(pos.x, pos.y - 6);
    p.vertex(pos.x - 4, pos.y - 9);
    p.endShape(p.CLOSE);
    // Slight sway
    const sway = Math.sin(fc * 0.02 + gx * 0.3) * 0.5;
    p.fill(leafGreen[0] + 20, leafGreen[1] + 20, leafGreen[2], 150);
    p.beginShape();
    p.vertex(pos.x + sway, pos.y - 15);
    p.vertex(pos.x + 3 + sway, pos.y - 11);
    p.vertex(pos.x + sway, pos.y - 8);
    p.vertex(pos.x - 3 + sway, pos.y - 11);
    p.endShape(p.CLOSE);
  } else if (hash < 48) {
    // ── Bench ──
    p.fill(70, 50, 35);
    p.noStroke();
    p.rect(pos.x - 4, pos.y - 3, 8, 2); // Seat
    p.rect(pos.x - 4, pos.y - 3, 1, 3);  // Left leg
    p.rect(pos.x + 3, pos.y - 3, 1, 3);  // Right leg
  }
}
```

**Step 2: Render street furniture in the draw loop**

After the ground tiles loop and before the pedestrians, add:

```javascript
// ── Street furniture (only at zoom > 1.0) ──
if (scaleRef.current >= 1.0) {
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      if (!occupiedCells.has(`${gx},${gy}`)) {
        drawStreetFurniture(p, gx, gy, fc, dn);
      }
    }
  }
}
```

**Step 3: Verify and commit**

```bash
npm run build
git add src/components/CityCanvas.jsx
git commit -m "feat: procedural street furniture — streetlights, trees, benches"
```

---

## Task 9: Data-Driven Building Visual Effects

Add activity states that visually respond to blockchain data. Buildings pulse, glow, and "catch fire" based on TX volume.

**Files:**
- Modify: `src/components/CityCanvas.jsx` (building rendering section)
- Modify: `src/city/CityEngine.js` (add activity state constants)

**Step 1: Add activity state constants to CityEngine.js**

```javascript
// Building activity visual states
export const ACTIVITY_STATES = {
  dormant: { threshold: 0, glowMul: 0.2, particleRate: 0 },
  active:  { threshold: 0.2, glowMul: 0.6, particleRate: 0 },
  busy:    { threshold: 0.5, glowMul: 1.0, particleRate: 0.02 },
  onfire:  { threshold: 0.8, glowMul: 1.5, particleRate: 0.08 },
};

export function getActivityState(activity) {
  if (activity >= ACTIVITY_STATES.onfire.threshold) return 'onfire';
  if (activity >= ACTIVITY_STATES.busy.threshold) return 'busy';
  if (activity >= ACTIVITY_STATES.active.threshold) return 'active';
  return 'dormant';
}
```

**Step 2: Add visual effects per activity state in CityCanvas.jsx**

After the building sprite/procedural rendering, add state-based effects:

```javascript
// ── Activity state effects ──
const actState = building.activity >= 0.8 ? 'onfire' :
                 building.activity >= 0.5 ? 'busy' :
                 building.activity >= 0.2 ? 'active' : 'dormant';
const tierConfig = getTierConfig(building.sizeTier || 'medium');
const effectScale = tierConfig.spriteScale;

if (actState === 'onfire') {
  // Fire particles rising from building
  for (let i = 0; i < 3; i++) {
    const px = pos.x + (Math.random() - 0.5) * 20 * effectScale;
    const py = pos.y - bh * effectScale * ease - Math.random() * 20;
    const fireAlpha = 80 + Math.random() * 80;
    p.fill(255, Math.random() * 100 + 100, 0, fireAlpha * Math.sin(fc * 0.1 + i));
    p.noStroke();
    p.ellipse(px, py, 3, 3);
  }
  // Intense neon glow
  p.fill(building.tint[0], building.tint[1], building.tint[2], 30);
  p.ellipse(pos.x, pos.y - bh * 0.5 * effectScale, TILE_W * 2.5 * effectScale, TILE_H * 4 * effectScale);
} else if (actState === 'busy') {
  // Subtle rising particles
  if (fc % 3 === 0) {
    const px = pos.x + (Math.random() - 0.5) * 15 * effectScale;
    const py = pos.y - bh * effectScale * ease - Math.random() * 10;
    p.fill(building.tint[0], building.tint[1], building.tint[2], 60);
    p.noStroke();
    p.ellipse(px, py, 2, 2);
  }
}
```

**Step 3: Add sky color shift based on gas price**

In the background rendering section, after the horizon gradient, add gas-driven sky tinting:

```javascript
// ── Gas-driven sky haze ──
if (blockData) {
  const gasPrice = blockData.gasPrice || 0;
  if (gasPrice > 0.2) {
    const hazeIntensity = Math.min((gasPrice - 0.2) / 1.0, 0.3);
    p.fill(229, 115, 16, hazeIntensity * 40);
    p.noStroke();
    p.rect(0, 0, p.width * 2, p.height * 2);
  }
}
```

Note: This requires passing blockData to CityCanvas. Add it as a prop.

**Step 4: Verify and commit**

```bash
npm run build
git add src/city/CityEngine.js src/components/CityCanvas.jsx src/App.jsx
git commit -m "feat: data-driven building effects — activity glow, fire particles, gas haze"
```

---

## Task 10: Ticker Tape (Bottom Event Feed)

Add a scrolling ticker tape at the bottom showing real-time blockchain events.

**Files:**
- Create: `src/components/TickerTape.jsx`
- Modify: `src/App.jsx` (render TickerTape)

**Step 1: Create TickerTape component**

```jsx
// src/components/TickerTape.jsx
import { useEffect, useRef, useState } from 'react';

const EVENT_COLORS = {
  swap: '#22c55e',
  bridge: '#3b82f6',
  stake: '#a855f7',
  deposit: '#06b6d4',
  withdraw: '#f97316',
  transfer: '#64748b',
  claim: '#eab308',
  approve: '#475569',
  default: '#94a3b8',
};

export default function TickerTape({ recentTxs, blockData }) {
  const scrollRef = useRef(null);
  const [offset, setOffset] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setOffset(prev => prev + 0.5);
    }, 16); // ~60fps
    return () => clearInterval(interval);
  }, []);

  const items = (recentTxs || []).slice(0, 30).map((tx, i) => {
    const color = EVENT_COLORS[tx.action] || EVENT_COLORS.default;
    const label = tx.protocol
      ? `${tx.protocol}: ${tx.action} ${tx.value > 0 ? tx.value + ' ETH' : ''}`
      : `${tx.action} → ${tx.to}`;
    return { key: i, label, color };
  });

  if (items.length === 0) return null;

  // Duplicate items for seamless loop
  const allItems = [...items, ...items];

  return (
    <div
      className="absolute bottom-0 left-0 right-0 z-10 overflow-hidden"
      style={{
        height: 24,
        background: 'rgba(13,26,45,0.85)',
        borderTop: '1px solid rgba(18,170,255,0.2)',
      }}
    >
      <div
        className="flex items-center gap-8 whitespace-nowrap h-full"
        style={{
          transform: `translateX(-${offset % (items.length * 200)}px)`,
          transition: 'none',
        }}
      >
        {allItems.map((item, i) => (
          <span
            key={i}
            className="font-mono text-[9px] flex items-center gap-1"
            style={{ color: item.color }}
          >
            <span style={{
              width: 4, height: 4, borderRadius: '50%',
              background: item.color, display: 'inline-block',
            }} />
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}
```

**Step 2: Add TickerTape to App.jsx**

Import and render inside the main content div:

```jsx
import TickerTape from './components/TickerTape';

// In the return, inside the main content div:
<TickerTape recentTxs={recentTxs} blockData={blockData} />
```

**Step 3: Verify and commit**

```bash
npm run build
git add src/components/TickerTape.jsx src/App.jsx
git commit -m "feat: scrolling ticker tape — real-time blockchain event feed"
```

---

## Task 11: Toggle-able Overlay Panels

Re-add DataPanel and StatsPanel as slide-in overlays toggled by keyboard shortcuts.

**Files:**
- Modify: `src/App.jsx` (add overlay state, keyboard handlers, conditional rendering)
- Modify: `src/index.css` (overlay slide animation)

**Step 1: Add overlay state to App.jsx**

```javascript
const [showDataOverlay, setShowDataOverlay] = useState(false);
const [showSponsorOverlay, setShowSponsorOverlay] = useState(false);
```

**Step 2: Add keyboard handlers**

In the existing keydown handler (or add a new one):

```javascript
useEffect(() => {
  const handler = (e) => {
    if (e.key === 'm' || e.key === 'M') setUseMock(prev => !prev);
    if (e.key === 'd' || e.key === 'D') setShowDataOverlay(prev => !prev);
    if (e.key === 's' || e.key === 'S') setShowSponsorOverlay(prev => !prev);
  };
  window.addEventListener('keydown', handler);
  return () => window.removeEventListener('keydown', handler);
}, []);
```

**Step 3: Render overlays conditionally**

```jsx
{/* ── Data Dashboard Overlay (D key) ── */}
{showDataOverlay && (
  <div className="absolute top-0 left-0 bottom-0 z-20 slide-in-left" style={{ width: 300 }}>
    <DataPanel blockData={blockData} recentTxs={recentTxs} protocolActivity={protocolActivity} />
  </div>
)}

{/* ── Sponsor Spotlight Overlay (S key) ── */}
{showSponsorOverlay && (
  <div className="absolute top-0 right-0 bottom-0 z-20 slide-in-right" style={{ width: 300 }}>
    <StatsPanel
      cityStats={cityStats} blockData={blockData}
      sparklineData={sparklineData} events={events}
      onSnapshot={handleSnapshot} duneData={duneData}
    />
  </div>
)}
```

**Step 4: Add CSS animations for slide-in**

In `src/index.css`:

```css
@keyframes slideInLeft {
  from { transform: translateX(-100%); }
  to { transform: translateX(0); }
}
@keyframes slideInRight {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}
.slide-in-left { animation: slideInLeft 0.3s ease-out; }
.slide-in-right { animation: slideInRight 0.3s ease-out; }
```

**Step 5: Add keyboard hint to HUD**

Add a small hint in the header HUD:

```jsx
<span className="font-mono text-[7px]" style={{ color: 'var(--text-dim)', opacity: 0.5 }}>
  [D] Data  [S] Sponsors  [M] Mock/Live
</span>
```

**Step 6: Re-import DataPanel and StatsPanel**

Uncomment the imports in App.jsx:
```javascript
import DataPanel from './components/DataPanel';
import StatsPanel from './components/StatsPanel';
```

**Step 7: Verify and commit**

```bash
npm run build
git add src/App.jsx src/index.css
git commit -m "feat: toggle-able overlay panels — D/S keyboard shortcuts"
```

---

## Task 12: Sponsor-Specific Visual Effects

Add unique visual effects for each sponsor building.

**Files:**
- Modify: `src/components/CityCanvas.jsx` (add sponsor effect functions)

**Step 1: Add sponsor effect rendering after building sprites**

After the building sprite rendering and before the protocol label, add:

```javascript
// ── Sponsor-specific effects ──
if (building.isSponsor && building.protocol) {
  const tierConfig = getTierConfig(building.sizeTier || 'medium');
  const effectScale = tierConfig.spriteScale;

  switch (building.protocol) {
    case 'GMX': {
      // Market ticker LED — green/red flashing bar on building face
      const tickerY = pos.y - bh * effectScale * 0.6;
      const tickerColor = Math.sin(fc * 0.08) > 0 ? [50, 200, 50] : [200, 50, 50];
      p.fill(tickerColor[0], tickerColor[1], tickerColor[2], 180);
      p.rect(pos.x - 10, tickerY, 20, 3);
      break;
    }
    case 'LayerZero': {
      // Bridge beam arcs to city edges
      if (building.activity > 0.3) {
        const beamAlpha = building.activity * 120;
        p.stroke(255, 255, 255, beamAlpha);
        p.strokeWeight(1);
        p.noFill();
        // Beam to left edge
        p.bezier(
          pos.x, pos.y - bh * effectScale,
          pos.x - 200, pos.y - bh * effectScale - 80,
          pos.x - 350, pos.y - 40,
          pos.x - 500, pos.y
        );
        // Beam to right edge
        p.bezier(
          pos.x, pos.y - bh * effectScale,
          pos.x + 200, pos.y - bh * effectScale - 80,
          pos.x + 350, pos.y - 40,
          pos.x + 500, pos.y
        );
        p.noStroke();
      }
      break;
    }
    case 'Fhenix': {
      // Shield shimmer
      const shieldAlpha = 30 + building.activity * 60;
      p.noFill();
      p.stroke(148, 0, 211, shieldAlpha);
      p.strokeWeight(1.5);
      const shieldR = 25 * effectScale;
      p.ellipse(pos.x, pos.y - bh * effectScale * 0.5, shieldR * 2, shieldR * 1.2);
      // Shimmer dots
      for (let a = 0; a < Math.PI * 2; a += 0.5) {
        const sx = pos.x + Math.cos(a + fc * 0.03) * shieldR;
        const sy = pos.y - bh * effectScale * 0.5 + Math.sin(a + fc * 0.03) * shieldR * 0.6;
        p.fill(200, 100, 255, shieldAlpha * 1.5);
        p.noStroke();
        p.ellipse(sx, sy, 2, 2);
      }
      p.noStroke();
      break;
    }
    case 'Alchemy': {
      // Data streams flowing up the tower
      for (let i = 0; i < 5; i++) {
        const streamY = pos.y - ((fc * 2 + i * 30) % (bh * effectScale));
        const streamAlpha = 80 + Math.sin(fc * 0.1 + i) * 40;
        p.fill(18, 170, 255, streamAlpha);
        p.noStroke();
        p.rect(pos.x - 2 + i * 2 - 4, streamY, 1, 4);
      }
      break;
    }
    case 'Dune': {
      // Satellite dish rotation on rooftop
      const dishAngle = fc * 0.02;
      const dishX = pos.x + Math.cos(dishAngle) * 6;
      const dishY = pos.y - bh * effectScale - 4 + Math.sin(dishAngle) * 2;
      p.fill(255, 140, 50, 180);
      p.noStroke();
      p.ellipse(dishX, dishY, 5, 3);
      // Pulse ring when "refreshing"
      if (fc % 300 < 30) {
        const ringR = (fc % 300) * 0.8;
        p.noFill();
        p.stroke(255, 140, 50, 100 - ringR * 3);
        p.strokeWeight(0.5);
        p.ellipse(pos.x, pos.y - bh * effectScale - 4, ringR * 2, ringR);
        p.noStroke();
      }
      break;
    }
    case 'Robinhood Chain': {
      // Crowd of dots gathering outside
      const crowdSize = Math.floor(building.activity * 8) + 3;
      for (let i = 0; i < crowdSize; i++) {
        const cx = pos.x + Math.sin(i * 2.4) * 15 * effectScale;
        const cy = pos.y + 5 + Math.cos(i * 1.7) * 5;
        p.fill(0, 200, 80, 120);
        p.noStroke();
        p.ellipse(cx, cy + Math.sin(fc * 0.1 + i) * 1, 2, 3);
      }
      break;
    }
  }
}
```

**Step 2: Verify and commit**

```bash
npm run build
git add src/components/CityCanvas.jsx
git commit -m "feat: sponsor-specific visual effects — beams, tickers, shields, streams"
```

---

## Task 13: Wire Data Hooks to City Engine

Connect Alchemy and Dune data to drive building tiers and visual effects dynamically.

**Files:**
- Modify: `src/App.jsx` (call updateTvlData, updateTxVolume)
- Modify: `src/city/CityEngine.js` (export needed functions)

**Step 1: Import new CityEngine functions in App.jsx**

```javascript
import {
  processBlock, getBuildings, getCityStats, damageRandomBuilding,
  worldToScreen, BUILDING_HEIGHTS, pulseProtocol,
  updateTvlData, updateTxVolume,
} from './city/CityEngine';
```

**Step 2: Feed Dune TVL data to engine**

In the Dune data effect or where duneData is processed:

```javascript
useEffect(() => {
  if (duneData.topProtocols && duneData.topProtocols.length > 0) {
    const tvlMap = {};
    for (const p of duneData.topProtocols) {
      tvlMap[p.protocol] = (p.volume_usd || 0) / 1_000_000; // Convert to millions
    }
    updateTvlData(tvlMap);
  }
}, [duneData.topProtocols]);
```

**Step 3: Feed Alchemy TX volume to engine**

In `handleNewBlock()`, after pulsing protocols:

```javascript
if (newBlockData.protocolTxCounts) {
  for (const [protocol, count] of Object.entries(newBlockData.protocolTxCounts)) {
    if (count > 0) {
      pulseProtocol(protocol, Math.min(1, count / 5));
      updateTxVolume(protocol, count);
    }
  }
}
```

**Step 4: Pass blockData to CityCanvas for gas-driven effects**

Update CityCanvas props to include blockData:

```jsx
<CityCanvas
  ref={canvasRef}
  buildings={buildingsRef.current}
  particles={particlesRef.current}
  globalFlash={globalFlash}
  weather={weatherRef.current}
  blockData={blockData}
/>
```

Update CityCanvas forwardRef signature to accept blockData:

```javascript
const CityCanvas = forwardRef(function CityCanvas({ buildings, particles, globalFlash, weather, blockData }, ref) {
```

And add a ref bridge for blockData:

```javascript
const blockDataRef = useRef(blockData);
blockDataRef.current = blockData;
```

**Step 5: Verify and commit**

```bash
npm run build
git add src/App.jsx src/city/CityEngine.js src/components/CityCanvas.jsx
git commit -m "feat: wire live data hooks to building tier system and visual effects"
```

---

## Task 14: Click-to-Inspect Buildings

Click on a building to zoom in and show a floating protocol info card.

**Files:**
- Create: `src/components/BuildingCard.jsx`
- Modify: `src/components/CityCanvas.jsx` (add click detection)
- Modify: `src/App.jsx` (manage selected building state)

**Step 1: Add click detection to CityCanvas**

In the p5 sketch, add mouse click handler that maps screen coords back to grid coords and finds the building:

```javascript
p.mouseClicked = () => {
  if (dragRef.current.active) return; // Don't select while dragging

  // Convert screen mouse position to world position
  const scale = scaleRef.current;
  const gridCenter = worldToScreen(gridCenterGX, gridCenterGY);
  const worldX = (p.mouseX - p.width / 2 - camRef.current.x) / scale + gridCenter.x;
  const worldY = (p.mouseY - p.height / 2 - camRef.current.y) / scale + gridCenter.y;

  // Find closest building
  let closest = null;
  let closestDist = 40; // Max click distance
  for (const b of buildingsRef.current) {
    const bPos = worldToScreen(b.gridX, b.gridY);
    const dx = worldX - bPos.x;
    const dy = worldY - bPos.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    if (dist < closestDist) {
      closestDist = dist;
      closest = b;
    }
  }

  if (onBuildingClick) onBuildingClick(closest);
};
```

Add `onBuildingClick` to the CityCanvas props.

**Step 2: Create BuildingCard component**

A floating card that shows protocol details when a building is selected.

```jsx
// src/components/BuildingCard.jsx
export default function BuildingCard({ building, blockData, onClose }) {
  if (!building) return null;

  return (
    <div className="absolute z-30 pointer-events-auto" style={{
      top: '50%', left: '50%', transform: 'translate(-50%, -50%)',
      background: 'rgba(16,34,58,0.95)',
      border: `1px solid rgb(${building.tint.join(',')})`,
      borderRadius: 4, padding: 16, minWidth: 220,
      boxShadow: `0 0 20px rgba(${building.tint.join(',')},0.3)`,
    }}>
      <button onClick={onClose} className="absolute top-2 right-2 text-xs" style={{ color: 'var(--text-dim)' }}>✕</button>
      <div className="font-pixel text-[10px] mb-2" style={{ color: `rgb(${building.tint.join(',')})` }}>
        {building.isSponsor && '⭐ '}{building.protocol || `Block #${building.id}`}
      </div>
      <div className="font-mono text-[9px] space-y-1" style={{ color: 'var(--text-dim)' }}>
        <div>Type: {building.type} | Tier: {building.sizeTier || 'medium'}</div>
        <div>Sector: {building.sector}</div>
        <div>Activity: {(building.activity * 100).toFixed(0)}%</div>
        <div>Grid: ({building.gridX}, {building.gridY})</div>
        {building.txCount > 0 && <div>TX Count: {building.txCount}</div>}
        {building.isSponsor && <div className="font-pixel text-[7px] mt-2" style={{ color: '#FFD700' }}>HACKATHON SPONSOR</div>}
      </div>
    </div>
  );
}
```

**Step 3: Wire up in App.jsx**

```javascript
const [selectedBuilding, setSelectedBuilding] = useState(null);

// In the render:
<CityCanvas ... onBuildingClick={setSelectedBuilding} />
{selectedBuilding && (
  <BuildingCard
    building={selectedBuilding}
    blockData={blockData}
    onClose={() => setSelectedBuilding(null)}
  />
)}
```

**Step 4: Verify and commit**

```bash
npm run build
git add src/components/BuildingCard.jsx src/components/CityCanvas.jsx src/App.jsx
git commit -m "feat: click-to-inspect buildings with floating protocol info card"
```

---

## Task 15: Polish and Demo Prep

Final polish pass for hackathon demo readiness.

**Files:**
- Modify: Various files for final tweaks

**Step 1: Add zoom hint overlay for first-time visitors**

A subtle "Scroll to zoom • Drag to explore" hint that fades after 5 seconds.

**Step 2: Ensure Dune API error handling is graceful**

The Dune queries are returning 404. Make sure the city works beautifully with just mock data and Alchemy data, with Dune as a bonus when available.

**Step 3: Test at different zoom levels**

- Overview (0.3x): Buildings are visible blobs, no street detail
- City (0.7x): Full sprites visible, small pedestrian/vehicle dots
- Street (1.2x): Detailed pedestrians, recognizable vehicles, streetlights
- Close-up (2.0x): Full detail, building signs, street furniture

**Step 4: Performance check**

Run the city at zoom 0.5x and 2.0x, watch for frame drops. The LOD system should keep things smooth by rendering less detail at wide zoom.

**Step 5: Final screenshot test**

Take a snapshot at different zoom levels and verify the city looks like a massive metropolis.

**Step 6: Commit everything**

```bash
git add -A
git commit -m "polish: demo-ready metropolis with full visual effects"
```

---

## Execution Priority

For the hackathon weekend, execute in this order for maximum visual impact:

| Priority | Task | Impact | Time |
|----------|------|--------|------|
| 1 | Task 1: Full-screen UI | Huge — immediately feels different | 30 min |
| 2 | Task 2: Tier system | Foundation for everything | 30 min |
| 3 | Task 3: Tier-based rendering | Buildings visually vary | 20 min |
| 4 | Task 4: Skyscraper sprites | Skyline comes alive | 2-3 hrs (Pixel Lab) |
| 5 | Task 6: Enhanced pedestrians | City feels alive | 30 min |
| 6 | Task 7: Enhanced vehicles | More life | 30 min |
| 7 | Task 10: Ticker tape | Data visibility | 20 min |
| 8 | Task 9: Building effects | Visual wow factor | 30 min |
| 9 | Task 12: Sponsor effects | Sponsor appeal | 30 min |
| 10 | Task 8: Street furniture | Detail at zoom | 20 min |
| 11 | Task 11: Overlay panels | Data access | 30 min |
| 12 | Task 5: Large/tiny sprites | More variety | 2 hrs (Pixel Lab) |
| 13 | Task 13: Wire data hooks | Live data | 20 min |
| 14 | Task 14: Click-to-inspect | Interactivity | 30 min |
| 15 | Task 15: Polish | Demo ready | 1 hr |
