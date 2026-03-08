# Living City Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform Arbitrum City from a dense static grid into a living city with visible pedestrians/vehicles, themed neighborhoods, sidewalk corridors, parks/plazas, and data-driven activity.

**Architecture:** Hybrid A+B zoning system — pre-allocated zone templates for landmarks/sidewalks/parks (80%) + density gradient for remaining cells (20%). Pedestrians and vehicles scaled 2-4× larger. Each of 12 neighborhoods gets unique ground tinting, street furniture kit, and signature landmark open space. On-chain data (TVL, txCount, gasPrice) drives visual activity density.

**Tech Stack:** p5.js v2 (instance mode), React 18, Vite, Alchemy SDK, CoinGecko API

**Key Files:**
- `src/city/CityEngine.js` — Grid engine, zoning, building placement, pedestrian/vehicle spawning
- `src/components/CityCanvas.jsx` — All rendering (ground buffer, building buffer, dynamic layer)

---

### Task 1: Add Sidewalk Zones to CityEngine

**Files:**
- Modify: `src/city/CityEngine.js` (lines 940-960, the reservedCells phase)

**What:** Add sidewalk cells (1 cell on each side of every road corridor) to the reserved set so no fillers are placed there. This creates 4-cell-wide visual corridors.

**Step 1: Define SIDEWALK_ROWS and SIDEWALK_COLS**

After the ROAD_ROWS/ROAD_COLS definitions (~line 10), add:

```js
// Sidewalk cells — 1-cell buffer on each side of every road
// Creates 4-cell-wide corridors: sidewalk + road + road + sidewalk
export const SIDEWALK_ROWS = new Set([8, 11, 18, 21, 28, 31]);
export const SIDEWALK_COLS = new Set([10, 13, 22, 25, 35, 38]);

export function isSidewalkCell(gx, gy) {
  return (SIDEWALK_ROWS.has(gy) || SIDEWALK_COLS.has(gx)) && !isRoadCell(gx, gy);
}
```

**Step 2: Reserve sidewalk cells in the filler generation phase**

In the Phase 2 reserved cells section (~line 950), after road cell reservation, add:

```js
// Sidewalk cells are also reserved (no buildings, furniture only)
for (let gy = 0; gy < GRID_ROWS; gy++) {
  for (let gx = 0; gx < GRID_COLS; gx++) {
    if (isSidewalkCell(gx, gy)) {
      reservedCells.add(gy * GRID_COLS + gx);
    }
  }
}
```

**Step 3: Export isSidewalkCell from CityEngine**

Add `isSidewalkCell` and `SIDEWALK_ROWS`/`SIDEWALK_COLS` to the module exports.

**Step 4: Verify build passes**

Run: `cd /Users/jnsilva/Claude/Arbitrum\ City/arbitrum-city && npm run build`
Expected: Build succeeds, no errors.

---

### Task 2: Add Landmark Zones per Neighborhood

**Files:**
- Modify: `src/city/CityEngine.js` (after NEIGHBORHOODS definition ~line 130, and in Phase 2 reserved cells)

**What:** Each neighborhood reserves a 3×3 or 4×4 block in its center as a "landmark" open space. These cells get no buildings — they'll be rendered as themed ground tiles.

**Step 1: Define NEIGHBORHOOD_LANDMARKS**

After the NEIGHBORHOODS array (~line 130), add:

```js
// Signature landmarks — reserved open spaces per neighborhood
// Each has a center position (computed from neighborhood bounds) and size
export const NEIGHBORHOOD_LANDMARKS = NEIGHBORHOODS.map(n => {
  const cx = Math.floor((n.bounds.x1 + n.bounds.x2) / 2);
  const cy = Math.floor((n.bounds.y1 + n.bounds.y2) / 2);
  // Avoid placing landmarks on road/sidewalk cells — nudge if needed
  const size = (n.id === 'yield' || n.id === 'gaming') ? 4 : 3;
  return {
    neighborhoodId: n.id,
    cx, cy,
    size,
    type: {
      defi: 'trading-floor', lending: 'bank-plaza', derivatives: 'futures-pit',
      options: 'options-garden', yield: 'botanical-garden', bridge: 'harbor',
      gaming: 'arcade-park', infra: 'server-farm', rwa: 'financial-plaza',
      governance: 'town-hall', staking: 'staking-garden', aggregator: 'market-bazaar',
    }[n.id] || 'plaza',
  };
});
```

**Step 2: Reserve landmark cells in Phase 2**

After sidewalk reservation, add:

```js
// Landmark open spaces — reserved per neighborhood
for (const lm of NEIGHBORHOOD_LANDMARKS) {
  const half = Math.floor(lm.size / 2);
  for (let dy = -half; dy <= half; dy++) {
    for (let dx = -half; dx <= half; dx++) {
      const rx = lm.cx + dx;
      const ry = lm.cy + dy;
      if (rx >= 0 && rx < GRID_COLS && ry >= 0 && ry < GRID_ROWS && !isRoadCell(rx, ry)) {
        reservedCells.add(ry * GRID_COLS + rx);
      }
    }
  }
}
```

**Step 3: Export NEIGHBORHOOD_LANDMARKS**

**Step 4: Verify build passes**

Run: `cd /Users/jnsilva/Claude/Arbitrum\ City/arbitrum-city && npm run build`

---

### Task 3: Add Density Gradient for Remaining Cells

**Files:**
- Modify: `src/city/CityEngine.js` (filler generation loop, ~lines 990-1060)

**What:** Reduce MAX_FILLERS to 600. For the remaining non-reserved cells, use a density gradient — cells closer to neighborhood center have higher building chance, cells near edges/roads have higher park/empty chance.

**Step 1: Reduce MAX_FILLERS and add density gradient**

Replace the current filler loop with:

```js
shuffleArray(validFillerCells);
const MAX_FILLERS = 600;
let fillerCount = 0;
const tierVariantCounts = { tiny: 8, medium: 6, large: 4, skyscraper: 4 };

for (const cell of validFillerCells) {
  if (fillerCount >= MAX_FILLERS) break;
  const { gx, gy } = cell;

  // Density gradient: cells near roads/edges have lower building chance
  const neighborhood = getNeighborhoodForCell(gx, gy);
  if (neighborhood) {
    const nb = neighborhood.bounds;
    const ncx = (nb.x1 + nb.x2) / 2;
    const ncy = (nb.y1 + nb.y2) / 2;
    const distFromCenter = Math.sqrt((gx - ncx) ** 2 + (gy - ncy) ** 2);
    const maxDist = Math.sqrt(((nb.x2 - nb.x1) / 2) ** 2 + ((nb.y2 - nb.y1) / 2) ** 2);
    const centralness = 1 - (distFromCenter / maxDist);
    // Edge cells have 40% chance of being skipped (left as open space)
    if (centralness < 0.4 && Math.random() > (0.5 + centralness)) {
      continue;
    }
  }

  const nColor = neighborhood ? neighborhood.color : '#888888';
  const baseTint = hexToRgb(nColor);
  const tint = baseTint.map(c => Math.max(0, Math.min(255, c + Math.floor(Math.random() * 40 - 20))));

  // Size distribution: 40% tiny, 30% medium, 20% large, 10% skyscraper
  const roll = Math.random();
  let sizeTier, type;
  if (roll < 0.10) {
    sizeTier = 'skyscraper'; type = 'skyscraper';
  } else if (roll < 0.30) {
    sizeTier = 'large'; type = 'office';
  } else if (roll < 0.60) {
    sizeTier = 'medium'; type = 'commercial';
  } else {
    sizeTier = 'tiny'; type = 'residential';
  }

  const variantCount = tierVariantCounts[sizeTier] || 8;
  const variantIdx = Math.floor(Math.random() * variantCount);
  const spriteKey = neighborhood ? `${neighborhood.id}_${sizeTier}_${variantIdx}` : null;

  // ... rest of building object creation stays the same ...
```

**Step 2: Verify build passes**

---

### Task 4: Scale Up Pedestrians

**Files:**
- Modify: `src/city/CityEngine.js` (~line 272): `MAX_PEDESTRIANS = 200`
- Modify: `src/city/CityEngine.js` (pedestrian spawn function): Change spawn rate from `txCount / 10` to `txCount / 3`
- Modify: `src/components/CityCanvas.jsx` (~lines 1992-2046): Scale sprite rendering to 64px

**Step 1: Update CityEngine constants**

```js
const MAX_PEDESTRIANS = 200;
```

**Step 2: Update spawn rate**

Find the `updatePedestrians` function and change:
```js
// Old: const spawnCount = Math.min(Math.floor(txCount / 10), 10);
const spawnCount = Math.min(Math.floor(txCount / 3), 15);
```

**Step 3: Scale pedestrian sprite rendering in CityCanvas.jsx**

In the Street LOD pedestrian section (~line 2010), change sprite rendering:

```js
if (sprite) {
  p.tint(255, 255 * fadeIn);
  // Scale sprites 2× for visibility (64px instead of 32px)
  p.image(sprite, ped.x - 32, ped.y + bob - 56, 64, 64);
  p.noTint();
} else {
  // Procedural fallback — also scale up 2×
  const [cr, cg, cb] = hexRgb(pt.bodyColor);
  const [hr, hg, hb] = hexRgb(pt.headColor);

  const pedH = 20;  // was 10
  const pedW = 8;   // was 4

  // Shadow
  p.fill(0, 0, 0, 40 * fadeIn);
  p.noStroke();
  p.ellipse(ped.x, ped.y + 2, pedW * 2, pedW);

  // Legs (2-frame walk cycle)
  const walkPhase = Math.sin(fc * 0.2 + ped.x * 0.05);
  p.fill(cr * 0.6, cg * 0.6, cb * 0.6, 200 * fadeIn);
  p.rect(ped.x - 4 + walkPhase * 2, ped.y + bob - 6, 2, 6);
  p.rect(ped.x + 2 - walkPhase * 2, ped.y + bob - 6, 2, 6);

  // Body
  p.fill(cr, cg, cb, 220 * fadeIn);
  p.rect(ped.x - pedW / 2, ped.y + bob - pedH + 6, pedW, pedH - 12);

  // Head
  p.fill(hr, hg, hb, 220 * fadeIn);
  p.rect(ped.x - 3, ped.y + bob - pedH, 6, 6);

  // Hat
  if (pt.hasHat) {
    p.fill(cr, cg, cb, 200 * fadeIn);
    p.rect(ped.x - 4, ped.y + bob - pedH - 2, 8, 2);
  }
}
```

**Step 4: Also scale the City LOD pedestrians (lines 2047-2058)**

Scale the dots up too:
```js
// City LOD: bigger dots
const [ncr, ncg, ncb] = hexRgb(ped.color);
p.fill(ncr, ncg, ncb, 30 * fadeIn);
p.noStroke();
p.ellipse(ped.x, ped.y + bob - 2, ped.size * 8, ped.size * 4);
p.fill(ncr, ncg, ncb, 200 * fadeIn);
p.rect(ped.x - ped.size, ped.y + bob - ped.size * 2, ped.size * 2, ped.size * 2);
p.fill(255, 220, 180, 200 * fadeIn);
p.rect(ped.x - ped.size * 0.6, ped.y + bob - ped.size * 3.2, ped.size * 1.2, ped.size);
```

**Step 5: Verify build passes**

---

### Task 5: Scale Up Vehicles & Boost Spawn Rate

**Files:**
- Modify: `src/city/CityEngine.js` (~line 289): `MAX_VEHICLES = 80`
- Modify: `src/city/CityEngine.js` (updateVehicles function ~line 654): Change spawn rate
- Modify: `src/components/CityCanvas.jsx` (~lines 2084-2151): Scale vehicle rendering

**Step 1: Update CityEngine constants**

```js
const MAX_VEHICLES = 80;
```

**Step 2: Boost vehicle spawn rate**

In `updateVehicles` (~line 654), change:
```js
// Old: const spawnCount = Math.min(Math.floor(tps / 50), 5);
const spawnCount = Math.min(Math.floor(tps / 10), 8);
```

Also increase vehicle size in VEHICLE_TYPES (~line 308):
```js
const VEHICLE_TYPES = [
  { id: 'sedan',  bodyColor: '#44AAFF', size: 8,  speed: [0.8, 1.2] },
  { id: 'taxi',   bodyColor: '#FFCC00', size: 8,  speed: [0.6, 0.9] },
  { id: 'van',    bodyColor: '#888888', size: 10, speed: [0.5, 0.8] },
  { id: 'sports', bodyColor: '#FF4444', size: 6,  speed: [1.2, 1.8] },
];
```

**Step 3: Verify build passes**

---

### Task 6: Render Sidewalk Ground Tiles

**Files:**
- Modify: `src/components/CityCanvas.jsx` (renderGroundToBuffer, ~lines 1405-1560)
- Import: `isSidewalkCell` from CityEngine

**What:** Sidewalk cells get a distinct lighter tile color, visually separating them from road and building tiles.

**Step 1: Import isSidewalkCell**

In the imports at top of CityCanvas.jsx (~line 3), add `isSidewalkCell` to the import:

```js
import {
  TILE_W, TILE_H, BUILDING_HEIGHTS, getGridSize,
  NEIGHBORHOODS, getNeighborhoodForCell, worldToScreen,
  getPedestrians, getVehicles, getBoats, SIZE_TIERS,
  NEIGHBORHOOD_STYLES, isSidewalkCell,
} from '../city/CityEngine';
```

**Step 2: Add sidewalk rendering in ground tile loop**

In the city ground tiles loop (~line 1405), after the road rendering block and before the regular ground tile `else`, add a sidewalk check:

```js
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
```

**Step 3: Verify build passes and visually inspect**

---

### Task 7: Render Landmark Ground Tiles

**Files:**
- Modify: `src/components/CityCanvas.jsx` (renderGroundToBuffer, after sidewalk rendering)
- Import: `NEIGHBORHOOD_LANDMARKS` from CityEngine

**What:** Landmark cells get themed ground tiles — colored based on their neighborhood and landmark type.

**Step 1: Import NEIGHBORHOOD_LANDMARKS**

Add to imports in CityCanvas.jsx.

**Step 2: Build a landmark lookup set for fast rendering**

Inside `renderGroundToBuffer()`, before the ground tile loop, add:

```js
// Build landmark cell lookup
const landmarkCells = new Map(); // key: 'gx,gy' -> landmark info
for (const lm of NEIGHBORHOOD_LANDMARKS) {
  const half = Math.floor(lm.size / 2);
  const n = NEIGHBORHOODS.find(n => n.id === lm.neighborhoodId);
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
```

**Step 3: Render landmark tiles in the ground loop**

Before the sidewalk check, add:

```js
const lmInfo = landmarkCells.get(`${gx},${gy}`);
if (lmInfo && !isRoad) {
  // Landmark ground tiles — themed open space
  const [lr, lg, lb] = lmInfo.nrgb;
  const lmChecker = checker ? 10 : 0;
  // Green-tinted for gardens, stone-tinted for plazas
  const isGarden = lmInfo.type.includes('garden') || lmInfo.type.includes('botanical') || lmInfo.type === 'options-garden';
  if (isGarden) {
    drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
      [12 + lmChecker, 40 + lmChecker, 18, 190],
      [20, 60, 25, 70]);
    // Scatter procedural flowers/grass
    if ((gx * 31 + gy * 47) % 5 === 0) {
      pg.fill(lr, lg, lb, 150); pg.noStroke();
      pg.ellipse(pos.x + ((gx * 7) % 10 - 5), pos.y + ((gy * 3) % 6 - 3), 3, 2);
    }
  } else {
    // Stone/neon plaza
    drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H,
      [lr * 0.15 + 20 + lmChecker, lg * 0.15 + 25 + lmChecker, lb * 0.15 + 35, 200],
      [lr * 0.3 + 15, lg * 0.3 + 20, lb * 0.3 + 30, 80]);
    // Neon edge accent for tech-themed landmarks
    if (lmInfo.type.includes('trading') || lmInfo.type.includes('arcade') || lmInfo.type.includes('server')) {
      pg.stroke(lr, lg, lb, 60); pg.strokeWeight(1);
      const hw = TILE_W / 2, hh = TILE_H / 2;
      pg.line(pos.x, pos.y - hh, pos.x + hw, pos.y);
      pg.line(pos.x + hw, pos.y, pos.x, pos.y + hh);
      pg.noStroke();
    }
  }
} else if (isRoad) {
```

**Step 4: Verify build passes**

---

### Task 8: Upgrade Street Furniture to Neighborhood-Themed Kits

**Files:**
- Modify: `src/components/CityCanvas.jsx` (street furniture section in renderGroundToBuffer, ~lines 1564-1615)

**What:** Replace the generic tree/lamp/bench rendering with 3 themed furniture kits (Tech, Nature, Urban) assigned per neighborhood.

**Step 1: Define furniture kit assignments**

At the top of `renderGroundToBuffer()` or as a module constant:

```js
// Street furniture kit assignments
const FURNITURE_KIT = {
  defi: 'tech', lending: 'urban', derivatives: 'tech', options: 'nature',
  yield: 'nature', bridge: 'urban', gaming: 'urban', infra: 'tech',
  rwa: 'nature', governance: 'urban', staking: 'nature', aggregator: 'tech',
};
```

**Step 2: Replace the street furniture loop**

Replace the existing furniture rendering (~lines 1564-1615) with:

```js
// ── Street furniture on sidewalk cells — neighborhood-themed ──
for (let gy = 0; gy < rows; gy++) {
  for (let gx = 0; gx < cols; gx++) {
    if (!isSidewalkCell(gx, gy)) continue;
    if (occupiedCells.has(`${gx},${gy}`)) continue;
    // Don't put furniture on landmark cells
    if (landmarkCells.has(`${gx},${gy}`)) continue;

    const pos = worldToScreen(gx, gy);
    const neighborhood = getNeighborhoodForCell(gx, gy);
    const kit = neighborhood ? (FURNITURE_KIT[neighborhood.id] || 'urban') : 'urban';
    const nrgb = neighborhood ? NEIGHBORHOOD_RGB[neighborhood.id] : [100, 100, 100];
    const hash = (gx * 73 + gy * 137) % 100;

    if (kit === 'tech') {
      if (hash < 20) {
        // Neon lamp post (neighborhood-colored glow)
        pg.stroke(60, 65, 80, 180); pg.strokeWeight(1);
        pg.line(pos.x, pos.y, pos.x, pos.y - 14);
        pg.noStroke(); pg.fill(nrgb[0], nrgb[1], nrgb[2], 140);
        pg.ellipse(pos.x, pos.y - 14, 4, 3);
        pg.fill(nrgb[0], nrgb[1], nrgb[2], 25);
        pg.ellipse(pos.x, pos.y - 2, 18, 9);
      } else if (hash < 35) {
        // Data terminal / holographic bench
        pg.noStroke(); pg.fill(30, 40, 60, 180);
        pg.rect(pos.x - 4, pos.y - 3, 8, 4);
        pg.fill(nrgb[0], nrgb[1], nrgb[2], 100);
        pg.rect(pos.x - 3, pos.y - 5, 6, 2);
      }
    } else if (kit === 'nature') {
      if (hash < 25) {
        // Tree (type varies by neighborhood)
        const treeType = (gx + gy) % 3; // 0=oak, 1=pine, 2=cherry
        pg.noStroke();
        if (treeType === 2) {
          // Cherry blossom (pink)
          pg.fill(180, 100, 120, 160);
          pg.ellipse(pos.x, pos.y - 7, 9, 7);
          pg.fill(220, 140, 160, 120);
          pg.ellipse(pos.x, pos.y - 10, 6, 4);
        } else if (treeType === 1) {
          // Pine (dark green triangle)
          pg.fill(15, 60, 25, 170);
          pg.triangle(pos.x, pos.y - 14, pos.x - 5, pos.y - 2, pos.x + 5, pos.y - 2);
          pg.fill(20, 75, 30, 140);
          pg.triangle(pos.x, pos.y - 10, pos.x - 4, pos.y - 3, pos.x + 4, pos.y - 3);
        } else {
          // Oak (round green)
          pg.fill(20, 60, 30, 160);
          pg.ellipse(pos.x, pos.y - 6, 8, 6);
          pg.fill(30, 80, 35, 140);
          pg.ellipse(pos.x, pos.y - 9, 6, 4);
          pg.fill(40, 100, 40, 120);
          pg.ellipse(pos.x, pos.y - 11, 4, 3);
        }
        pg.fill(60, 40, 25, 150);
        pg.rect(pos.x - 0.5, pos.y - 4, 1, 4);
      } else if (hash < 40) {
        // Stone bench
        pg.noStroke(); pg.fill(90, 85, 75, 150);
        pg.rect(pos.x - 4, pos.y - 1, 8, 2);
        pg.fill(110, 105, 95, 130);
        pg.rect(pos.x - 4, pos.y - 2, 8, 1);
      } else if (hash < 48) {
        // Flower bed
        pg.noStroke();
        pg.fill(nrgb[0], nrgb[1], nrgb[2], 100);
        pg.ellipse(pos.x, pos.y - 1, 10, 5);
        for (let f = 0; f < 3; f++) {
          const fx = pos.x + (f - 1) * 3;
          pg.fill(nrgb[0], nrgb[1], nrgb[2], 180);
          pg.ellipse(fx, pos.y - 2, 2, 2);
        }
      }
    } else {
      // Urban kit
      if (hash < 20) {
        // Street lamp (warm glow)
        pg.stroke(80, 80, 90, 160); pg.strokeWeight(0.8);
        pg.line(pos.x, pos.y, pos.x, pos.y - 12);
        pg.noStroke(); pg.fill(255, 220, 120, 120);
        pg.ellipse(pos.x, pos.y - 12, 4, 3);
        pg.fill(255, 220, 120, 25);
        pg.ellipse(pos.x, pos.y, 16, 8);
      } else if (hash < 35) {
        // Metal bench
        pg.noStroke(); pg.fill(80, 80, 90, 150);
        pg.rect(pos.x - 3, pos.y - 1, 6, 2);
        pg.fill(100, 100, 110, 130);
        pg.rect(pos.x - 3, pos.y - 2, 6, 1);
      } else if (hash < 42) {
        // Food cart (only in aggregator/gaming)
        if (neighborhood && (neighborhood.id === 'aggregator' || neighborhood.id === 'gaming')) {
          pg.noStroke(); pg.fill(180, 80, 40, 160);
          pg.rect(pos.x - 4, pos.y - 3, 8, 4);
          pg.fill(220, 200, 100, 140);
          pg.rect(pos.x - 3, pos.y - 5, 6, 2);
          pg.fill(255, 255, 255, 80);
          pg.rect(pos.x - 2, pos.y - 4, 4, 1);
        }
      }
    }
  }
}
```

**Step 3: Verify build passes**

---

### Task 9: Enhance Neighborhood Ground Tinting

**Files:**
- Modify: `src/components/CityCanvas.jsx` (ground tile loop ~line 1420)

**What:** Increase the neighborhood tint intensity so each sector has a distinct color atmosphere. Currently the tint multiplier is subtle.

**Step 1: Boost the neighborhood tint multiplier**

In the ground tile loop (~line 1420), find the `ntMul` calculation:

```js
// Old: const ntMul = 0.18 + 0.5 * 1.5;
// New: stronger tinting for neighborhood identity
const ntMul = 0.4;
```

This makes each neighborhood's ground tiles more visibly colored.

**Step 2: Add landmark-specific tinting**

In the landmark ground tile rendering (Task 7), ensure the neighborhood color is prominent in both garden and plaza variants.

**Step 3: Verify build passes**

---

### Task 10: Data-Driven Pedestrian Density

**Files:**
- Modify: `src/city/CityEngine.js` (updatePedestrians function)

**What:** Pedestrians cluster near high-TVL protocol buildings. More active protocols attract more foot traffic.

**Step 1: Modify pedestrian spawn to prefer high-activity buildings**

In the `updatePedestrians` function, when picking a start/destination building for a new pedestrian, weight the selection toward buildings with higher `activity` or `importanceScore`:

```js
// Weight building selection toward high-activity protocols
const weightedBuildings = buildings.filter(b => !isRoadCell(b.gridX, b.gridY));
if (weightedBuildings.length === 0) return;

// Higher activity score = more likely to be a destination
let totalWeight = 0;
const weights = weightedBuildings.map(b => {
  const w = 0.1 + (b.activity || 0) + (b.importanceScore || 0) * 2;
  totalWeight += w;
  return w;
});

let roll = Math.random() * totalWeight;
let destBuilding = weightedBuildings[0];
for (let i = 0; i < weightedBuildings.length; i++) {
  roll -= weights[i];
  if (roll <= 0) { destBuilding = weightedBuildings[i]; break; }
}
```

**Step 2: Verify build passes**

---

### Task 11: Data-Driven Vehicle Density

**Files:**
- Modify: `src/city/CityEngine.js` (updateVehicles function ~line 654)

**What:** Vehicle spawn rate responds more aggressively to transaction activity. Also ensure there's always a minimum baseline of vehicles for visual interest.

**Step 1: Add minimum vehicle baseline**

```js
// Guarantee minimum vehicle presence for visual interest
const baseSpawn = vehicles.length < 10 ? 2 : 0;
const spawnCount = Math.min(Math.floor(tps / 10) + baseSpawn, 8);
```

**Step 2: Verify build passes**

---

### Task 12: Visual Verification & Polish

**Files:**
- All modified files

**What:** Run the dev server, take screenshots, verify:
1. Sidewalks are visible as lighter corridors alongside roads
2. Landmarks appear as themed open spaces in each neighborhood center
3. Pedestrians are clearly visible at 2× scale
4. Vehicles are visible and spawning regularly
5. Each neighborhood has distinct color tinting
6. Street furniture matches the 3 kit types
7. Building variety uses sector-specific sprites (22 variants per neighborhood)
8. City is ~35% open space with readable streets

**Step 1: Start dev server**

```bash
cd /Users/jnsilva/Claude/Arbitrum\ City/arbitrum-city && npm run dev
```

**Step 2: Take screenshots at different zoom levels**

Use preview tools to capture zoomed-in (street level) and zoomed-out (full city) views.

**Step 3: Fix any visual issues found during verification**

Common issues to watch for:
- Landmark cells overlapping with road cells (landmarks should skip road cells)
- Sidewalk cells that are also road cells (isSidewalkCell excludes road cells)
- Street furniture rendering on occupied cells
- Pedestrians walking through buildings instead of on sidewalks
- Vehicle size too large or too small relative to roads

**Step 4: Commit all changes**

```bash
git add -A && git commit -m "feat: living city — sidewalks, landmarks, themed neighborhoods, scaled pedestrians/vehicles"
```

---

## Task Dependency Graph

```
Task 1 (Sidewalks) ─┐
Task 2 (Landmarks) ──┼─> Task 3 (Density Gradient) ──> Task 6 (Sidewalk Tiles) ──> Task 7 (Landmark Tiles) ──> Task 8 (Furniture Kits) ──> Task 9 (Tinting) ──> Task 12 (Verify)
                     │
Task 4 (Ped Scale) ──┼─> Task 10 (Data Peds) ──────────────────────────────────────────────────────────────> Task 12 (Verify)
Task 5 (Veh Scale) ──┘─> Task 11 (Data Vehicles) ──────────────────────────────────────────────────────────> Task 12 (Verify)
```

**Parallel tracks:**
- Track A: Tasks 1→2→3→6→7→8→9 (zoning + rendering)
- Track B: Tasks 4→10 (pedestrians)
- Track C: Tasks 5→11 (vehicles)
- Final: Task 12 (verification) — depends on all tracks
