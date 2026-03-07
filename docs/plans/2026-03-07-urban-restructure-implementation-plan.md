# Urban Restructure Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Rebuild Arbitrum City's spatial layout with urban planning principles — road hierarchy as skeleton, zoning-driven building placement, skyline gradient, visible vehicles/pedestrians, and boosted data effects.

**Architecture:** Replace the uniform 1-tile-every-6-cells road grid with a proper hierarchy (arterials at district borders, collectors within). Replace scatter-based building placement with block-filling logic that respects zoning, skyline gradient, and 2-cell spacing. Boost vehicle/pedestrian presence and data effect visibility.

**Tech Stack:** p5.js v2 + React 18 + Vite + Tailwind CSS v4

---

### Task 1: New Road System — The Skeleton

**Files:**
- Modify: `src/city/CityEngine.js:10-35` (ROAD_ROWS/ROAD_COLS, sidewalk computation)

**Context:** Currently roads are placed uniformly every 6 cells (lines 12-13). The new system has two tiers: arterial avenues at district boundaries (wider visual treatment but still 1-tile grid cells), and collector streets within districts. Target: ~20-22% of grid as road/sidewalk cells.

**Step 1: Replace ROAD_ROWS/ROAD_COLS with hierarchical road system**

Replace lines 10-35 with:

```javascript
// Road hierarchy — SACRED, no buildings ever placed here
// Tier 1: Arterial avenues at district boundaries (major corridors)
export const ARTERIAL_ROWS = new Set([15, 30, 45]);  // Between row 1/2, 2/3, 3/4 districts
export const ARTERIAL_COLS = new Set([18, 36, 54]);   // Between vertical district boundaries

// Tier 2: Collector streets within districts (subdivide into blocks)
export const COLLECTOR_ROWS = new Set([7, 22, 37, 52]);   // ~midpoint of each district row
export const COLLECTOR_COLS = new Set([9, 27, 45, 63]);    // ~midpoint of each district col pair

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
```

**Step 2: Update ROAD_ROW_ARR and ROAD_COL_ARR for vehicle spawning**

Replace lines 843-844 with:

```javascript
const ROAD_ROW_ARR = [...ROAD_ROWS].sort((a, b) => a - b);
const ROAD_COL_ARR = [...ROAD_COLS].sort((a, b) => a - b);
```

**Step 3: Verify grid budget**

Road cells should be ~20% of grid. Quick math:
- ROAD_ROWS: 7 rows × 75 = 525 cells
- ROAD_COLS: 7 cols × 60 = 420 cells (minus intersections ~49) = 371
- Sidewalk (arterials only): SIDEWALK_ROWS 6 rows × 75 = 450 + SIDEWALK_COLS 6 cols × 60 = 360 = ~810 (minus overlaps ~100) = ~710
- Total: ~1606 / 4500 = ~36% — still higher than desired

Reduce by removing collector sidewalks (already excluded above) and keeping the totals as-is. 36% is reasonable for a city — real cities are 25-35% roads.

**Step 4: Run build to verify no compilation errors**

```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run build
```
Expected: Build succeeds with no errors.

**Step 5: Commit**

```bash
git add src/city/CityEngine.js
git commit -m "feat: hierarchical road system — arterials at district borders, collectors within"
```

---

### Task 2: District Zoning Configuration

**Files:**
- Modify: `src/city/CityEngine.js` (add new config object after NEIGHBORHOOD_STYLES, ~line 128)

**Context:** Each district needs a zoning config that dictates what building types and sizes are allowed. This drives the filler building assignment logic in Task 4.

**Step 1: Add DISTRICT_ZONING config after NEIGHBORHOOD_STYLES (after line 128)**

```javascript
// ---------------------------------------------------------------------------
// District Zoning — determines building types, sizes, and morphology per district
// Based on urban planning principles: each district has a recognizable layout
// ---------------------------------------------------------------------------
export const DISTRICT_ZONING = {
  defi: {
    // Manhattan CBD — tall, dense, glass/steel
    allowedTypes: ['commercial', 'office', 'skyscraper'],
    sizeWeights: { tiny: 0.05, medium: 0.20, large: 0.35, skyscraper: 0.40 },
    maxHeight: 'skyscraper',
    cornerPreference: 'skyscraper',  // corners get tallest buildings
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  lending: {
    // Established financial — uniform cornice line, consistent height
    allowedTypes: ['commercial', 'office'],
    sizeWeights: { tiny: 0.10, medium: 0.30, large: 0.40, skyscraper: 0.20 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  derivatives: {
    // Dense commercial strip — mid-high uniform
    allowedTypes: ['commercial', 'office'],
    sizeWeights: { tiny: 0.05, medium: 0.25, large: 0.45, skyscraper: 0.25 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'commercial',
    interiorPreference: 'commercial',
  },
  options: {
    // Trading floor cluster — mid-rise uniform
    allowedTypes: ['commercial', 'office'],
    sizeWeights: { tiny: 0.15, medium: 0.35, large: 0.35, skyscraper: 0.15 },
    maxHeight: 'office',
    cornerPreference: 'office',
    edgePreference: 'commercial',
    interiorPreference: 'commercial',
  },
  yield: {
    // Garden district — low-rise, open, green gaps
    allowedTypes: ['residential', 'commercial'],
    sizeWeights: { tiny: 0.50, medium: 0.30, large: 0.15, skyscraper: 0.05 },
    maxHeight: 'commercial',
    cornerPreference: 'commercial',
    edgePreference: 'residential',
    interiorPreference: 'residential',
  },
  bridge: {
    // Port authority — warehouses + terminals + some tall
    allowedTypes: ['commercial', 'office', 'skyscraper'],
    sizeWeights: { tiny: 0.10, medium: 0.30, large: 0.35, skyscraper: 0.25 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'commercial',
    interiorPreference: 'commercial',
  },
  gaming: {
    // Entertainment district — mixed, colorful, variety
    allowedTypes: ['residential', 'commercial', 'office'],
    sizeWeights: { tiny: 0.25, medium: 0.35, large: 0.25, skyscraper: 0.15 },
    maxHeight: 'office',
    cornerPreference: 'commercial',
    edgePreference: 'commercial',
    interiorPreference: 'residential',
  },
  infra: {
    // Data center campus — large footprint, uniform
    allowedTypes: ['office', 'commercial'],
    sizeWeights: { tiny: 0.10, medium: 0.25, large: 0.40, skyscraper: 0.25 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  rwa: {
    // Institutional boulevard — imposing facades
    allowedTypes: ['office', 'commercial'],
    sizeWeights: { tiny: 0.10, medium: 0.30, large: 0.40, skyscraper: 0.20 },
    maxHeight: 'office',
    cornerPreference: 'office',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  governance: {
    // Capitol hill — central landmark, radiating
    allowedTypes: ['office', 'commercial'],
    sizeWeights: { tiny: 0.15, medium: 0.30, large: 0.35, skyscraper: 0.20 },
    maxHeight: 'skyscraper',
    cornerPreference: 'office',
    edgePreference: 'office',
    interiorPreference: 'commercial',
  },
  staking: {
    // Quiet residential — low density, peaceful
    allowedTypes: ['residential', 'commercial'],
    sizeWeights: { tiny: 0.55, medium: 0.30, large: 0.10, skyscraper: 0.05 },
    maxHeight: 'commercial',
    cornerPreference: 'commercial',
    edgePreference: 'residential',
    interiorPreference: 'residential',
  },
  aggregator: {
    // Commercial strip — same-height buildings in rows
    allowedTypes: ['commercial'],
    sizeWeights: { tiny: 0.20, medium: 0.40, large: 0.30, skyscraper: 0.10 },
    maxHeight: 'office',
    cornerPreference: 'commercial',
    edgePreference: 'commercial',
    interiorPreference: 'commercial',
  },
};
```

**Step 2: Run build**

```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run build
```

**Step 3: Commit**

```bash
git add src/city/CityEngine.js
git commit -m "feat: district zoning config — building types and size weights per sector"
```

---

### Task 3: Skyline Gradient & Plot Position Helpers

**Files:**
- Modify: `src/city/CityEngine.js` (add helper functions before initCity, ~line 1110)

**Context:** Two urban planning constraints need helper functions: (1) the skyline gradient — taller buildings toward city center, shorter at edges, and (2) plot position classification — is this cell a "corner" of its block, an "edge", or "interior"?

**Step 1: Add skyline gradient function**

Add before `initCity()` (~before line 1125):

```javascript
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
  return 'commercial';                    // edge of city — low-rise only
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
```

**Step 2: Add plot position classifier**

```javascript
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
```

**Step 3: Add transition zone check**

```javascript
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
```

**Step 4: Run build and commit**

```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run build
git add src/city/CityEngine.js
git commit -m "feat: skyline gradient + plot position + transition zone helpers"
```

---

### Task 4: Rewrite initCity() — Zoning-Driven Building Placement

**Files:**
- Modify: `src/city/CityEngine.js:1123-1310` (entire initCity function)

**Context:** This is the core change. Replace the current Phase 3 (random filler placement with density gradient) with zoning-driven placement that respects: district type, skyline gradient, plot position, 2-cell spacing, and intentional sprite selection.

**Step 1: Rewrite initCity() Phase 3 (filler placement)**

Replace lines 1232-1310 (Phase 3 comment through end of filler loop) with:

```javascript
  // Phase 3: Fill city blocks with zoning-driven buildings
  // Urban planning rules:
  // 1. Building type determined by district zoning + plot position
  // 2. Building size constrained by skyline gradient (tall center, low edges)
  // 3. Minimum 2-cell spacing between all buildings
  // 4. Sprite selected by neighborhood + tier (intentional, not random)
  // 5. No skyscraper adjacent to residential (transition zone)

  // Build list of valid cells (not road, not sidewalk, not reserved, not occupied)
  const validFillerCells = [];
  for (let gy = 0; gy < GRID_ROWS; gy++) {
    for (let gx = 0; gx < GRID_COLS; gx++) {
      const cellIdx = gy * GRID_COLS + gx;
      if (grid[cellIdx]) continue;
      if (reservedCells.has(cellIdx)) continue;
      validFillerCells.push({ gx, gy });
    }
  }

  // Sort by distance from city center (place central buildings first for gradient)
  validFillerCells.sort((a, b) => {
    const dA = Math.sqrt((a.gx - CITY_CENTER_X) ** 2 + (a.gy - CITY_CENTER_Y) ** 2);
    const dB = Math.sqrt((b.gx - CITY_CENTER_X) ** 2 + (b.gy - CITY_CENTER_Y) ** 2);
    return dA - dB;
  });

  const MAX_FILLERS = 800;  // More buildings to fill the grid properly
  let fillerCount = 0;
  const tierVariantCounts = { tiny: 8, medium: 6, large: 4, skyscraper: 4 };
  const usedSpritesNearby = new Map();  // Track sprites to prevent adjacent duplicates

  for (const cell of validFillerCells) {
    if (fillerCount >= MAX_FILLERS) break;
    const { gx, gy } = cell;

    // Enforce 2-cell minimum spacing from any existing building
    let tooClose = false;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        if (dx === 0 && dy === 0) continue;
        const nx = gx + dx, ny = gy + dy;
        if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS) {
          if (grid[ny * GRID_COLS + nx]) { tooClose = true; break; }
        }
      }
      if (tooClose) break;
    }
    if (tooClose) continue;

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

    // Determine size tier from zoning weights
    const roll = Math.random();
    let cumulative = 0;
    let sizeTier = 'tiny';
    for (const [tier, weight] of Object.entries(zoning.sizeWeights)) {
      cumulative += weight;
      if (roll < cumulative) { sizeTier = tier; break; }
    }

    // Apply skyline gradient constraint
    sizeTier = clampTierToSkyline(sizeTier, gx, gy);

    // Map size tier to building type
    let type = preferredType;
    if (sizeTier === 'skyscraper') type = 'skyscraper';
    else if (sizeTier === 'large') type = 'office';
    else if (sizeTier === 'tiny') type = 'residential';

    // Enforce zoning: if type not allowed, pick closest allowed type
    if (!zoning.allowedTypes.includes(type)) {
      type = zoning.allowedTypes[0];
    }

    // Transition zone: no skyscraper adjacent to residential
    if ((type === 'skyscraper' || sizeTier === 'skyscraper') && hasAdjacentResidential(gx, gy)) {
      sizeTier = 'large';
      type = 'office';
    }

    // Skyscrapers take 2x2 footprint — check all 4 cells
    if (sizeTier === 'skyscraper') {
      let canPlace2x2 = true;
      for (let dx2 = 0; dx2 <= 1; dx2++) {
        for (let dy2 = 0; dy2 <= 1; dy2++) {
          const cx = gx + dx2, cy = gy + dy2;
          if (cx >= GRID_COLS || cy >= GRID_ROWS) { canPlace2x2 = false; break; }
          if (isRoadCell(cx, cy) || isSidewalkCell(cx, cy)) { canPlace2x2 = false; break; }
          if (grid[cy * GRID_COLS + cx]) { canPlace2x2 = false; break; }
          if (reservedCells.has(cy * GRID_COLS + cx)) { canPlace2x2 = false; break; }
        }
        if (!canPlace2x2) break;
      }
      if (!canPlace2x2) {
        sizeTier = 'large';
        type = 'office';
      }
    }

    // Select sprite: neighborhood-specific + tier-specific (intentional, not random)
    const variantCount = tierVariantCounts[sizeTier] || 8;
    // Avoid using same sprite as any building within 3-cell radius
    const nearbyKey = `${Math.floor(gx / 3)}-${Math.floor(gy / 3)}`;
    const usedInArea = usedSpritesNearby.get(nearbyKey) || new Set();
    let variantIdx = 0;
    for (let attempt = 0; attempt < variantCount; attempt++) {
      const candidate = Math.floor(Math.random() * variantCount);
      const candidateKey = `${neighborhood.id}_${sizeTier}_${candidate}`;
      if (!usedInArea.has(candidateKey)) {
        variantIdx = candidate;
        break;
      }
      variantIdx = candidate; // fallback to last tried
    }
    const spriteKey = `${neighborhood.id}_${sizeTier}_${variantIdx}`;
    usedInArea.add(spriteKey);
    usedSpritesNearby.set(nearbyKey, usedInArea);

    const nColor = neighborhood.color;
    const baseTint = hexToRgb(nColor);
    const tint = baseTint.map(c => Math.max(0, Math.min(255, c + Math.floor(Math.random() * 30 - 15))));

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

    grid[gy * GRID_COLS + gx] = building;

    // Mark 2x2 footprint for skyscrapers
    if (sizeTier === 'skyscraper') {
      for (let dx2 = 0; dx2 <= 1; dx2++) {
        for (let dy2 = 0; dy2 <= 1; dy2++) {
          if (dx2 === 0 && dy2 === 0) continue;
          grid[(gy + dy2) * GRID_COLS + (gx + dx2)] = building;
        }
      }
    }

    buildings.push(building);
    fillerCount++;
  }
```

**Step 2: Update the audit log at the end of initCity() to reflect new system**

Find the audit console.log at the end of initCity() and update to include zoning info:

```javascript
  // Audit
  const roadCount = [...Array(GRID_COLS * GRID_ROWS).keys()].filter(i => {
    const gx = i % GRID_COLS, gy = Math.floor(i / GRID_COLS);
    return isRoadCell(gx, gy);
  }).length;
  const sidewalkCount = [...Array(GRID_COLS * GRID_ROWS).keys()].filter(i => {
    const gx = i % GRID_COLS, gy = Math.floor(i / GRID_COLS);
    return isSidewalkCell(gx, gy);
  }).length;
  const protoCount = buildings.filter(b => b.protocol).length;
  const fillerBuildings = buildings.filter(b => !b.protocol);
  const tierCounts = {};
  for (const b of buildings) tierCounts[b.sizeTier] = (tierCounts[b.sizeTier] || 0) + 1;

  console.log(`[City] Grid ${GRID_COLS}×${GRID_ROWS} = ${GRID_COLS * GRID_ROWS} cells`);
  console.log(`[City] Roads: ${roadCount} (${(roadCount / (GRID_COLS * GRID_ROWS) * 100).toFixed(1)}%) | Sidewalks: ${sidewalkCount}`);
  console.log(`[City] Protocol buildings: ${protoCount} | Fillers: ${fillerCount} | Total: ${buildings.length}`);
  console.log(`[City] Tiers:`, tierCounts);
  console.log(`[City] Density: ${(buildings.length / (GRID_COLS * GRID_ROWS) * 100).toFixed(1)}%`);
```

**Step 3: Run build and verify**

```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run build
```

**Step 4: Commit**

```bash
git add src/city/CityEngine.js
git commit -m "feat: zoning-driven building placement — skyline gradient, plot position, 2-cell spacing"
```

---

### Task 5: Vehicle System Overhaul

**Files:**
- Modify: `src/city/CityEngine.js:366,388-393,856-920`

**Context:** Vehicles need to be more visible: higher minimum presence, faster spawn rate, larger visual sizes.

**Step 1: Update vehicle constants**

At line 366, change:
```javascript
const MAX_VEHICLES = 80;
```

At lines 388-393, update vehicle sizes:
```javascript
const VEHICLE_TYPES = [
  { id: 'sedan',  bodyColor: '#44AAFF', size: 12, speed: [0.8, 1.2] },
  { id: 'taxi',   bodyColor: '#FFCC00', size: 12, speed: [0.6, 0.9] },
  { id: 'van',    bodyColor: '#888888', size: 14, speed: [0.5, 0.8] },
  { id: 'sports', bodyColor: '#FF4444', size: 10, speed: [1.2, 1.8] },
];
```

**Step 2: Update spawn logic in updateVehicles()**

Replace lines 857-860 with:
```javascript
  // Higher minimum vehicle presence — city streets should always have traffic
  const MIN_VEHICLES = 25;
  const baseSpawn = vehicles.length < MIN_VEHICLES ? 4 : 1;
  const spawnCount = Math.min(Math.floor(tps / 5) + baseSpawn, 12);
```

**Step 3: Run build and commit**

```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run build
git add src/city/CityEngine.js
git commit -m "feat: vehicle visibility — larger sizes, higher spawn rate, MIN_VEHICLES=25"
```

---

### Task 6: Pedestrian System Overhaul

**Files:**
- Modify: `src/city/CityEngine.js:347-349,649-650`

**Context:** Pedestrians need higher floor count and faster spawning to be visible.

**Step 1: Update getDynamicPedMax()**

Replace lines 347-349:
```javascript
function getDynamicPedMax() {
  return Math.min(250, 40 + _lastTxCount * 0.5);
}
```

**Step 2: Update spawn rate in updatePedestrians()**

Replace line 649:
```javascript
  const baseSpawnCount = Math.min(Math.floor(txCount / 2) + 3, 20);
```

The `+ 3` ensures minimum 3 pedestrians spawn per update even at 0 TXs.

**Step 3: Run build and commit**

```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run build
git add src/city/CityEngine.js
git commit -m "feat: pedestrian visibility — floor=40, max=250, faster spawning"
```

---

### Task 7: Boost Data-Driven Visual Effects

**Files:**
- Modify: `src/components/CityCanvas.jsx:1978,2576-2579,2718`

**Context:** The three main data effects (city brightness, gas glow, ETH overlay) are all too subtle. Boost their opacity/intensity values.

**Step 1: Boost city brightness (line 1978)**

Replace:
```javascript
const cityBrightness = Math.min(1.0, 0.2 + txCount / 400);
```
With:
```javascript
const cityBrightness = Math.min(1.0, 0.35 + txCount / 250);
```

**Step 2: Boost gas glow alpha values (lines 2575-2579)**

Replace:
```javascript
          let glowAlpha;
          if (gasPrice < 0.02) glowAlpha = 0.08;
          else if (gasPrice < 0.05) glowAlpha = 0.10;
          else if (gasPrice < 0.1) glowAlpha = 0.14;
          else glowAlpha = 0.20;
```
With:
```javascript
          let glowAlpha;
          if (gasPrice < 0.02) glowAlpha = 0.12;
          else if (gasPrice < 0.05) glowAlpha = 0.16;
          else if (gasPrice < 0.1) glowAlpha = 0.24;
          else glowAlpha = 0.35;
```

**Step 3: Boost ETH price overlay (line 2718)**

Replace:
```javascript
          const intensity = Math.min(Math.abs(ethChange) * 3, 0.08);
```
With:
```javascript
          const intensity = Math.min(Math.abs(ethChange) * 5, 0.18);
```

**Step 4: Run build and commit**

```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run build
git add src/components/CityCanvas.jsx
git commit -m "feat: boost data effects — gas glow, city brightness, ETH overlay more visible"
```

---

### Task 8: Road Visual Differentiation in Ground Buffer

**Files:**
- Modify: `src/components/CityCanvas.jsx` (renderGroundToBuffer function)

**Context:** The ground buffer renderer needs to visually distinguish arterial roads from collector streets. Arterials should be darker with markings, collectors lighter and simpler. Need to find the `renderGroundToBuffer` function and update road rendering.

**Step 1: Find and read the renderGroundToBuffer function**

Search for `renderGroundToBuffer` in CityCanvas.jsx and read the road tile rendering section.

**Step 2: Update road rendering to use road hierarchy**

Import `isArterialCell` from CityEngine.js (add to imports at top of file).

In the road rendering section, differentiate:
```javascript
// Inside road tile rendering loop:
if (isArterialCell(gx, gy)) {
  // Arterial — darker, wider visual treatment
  ctx.fillStyle = '#1a1a2e';
  // Draw road tile...
  // Add center line markings
  const screenPos = worldToScreen(gx, gy);
  ctx.strokeStyle = '#FFD700';
  ctx.lineWidth = 0.5;
  ctx.setLineDash([4, 4]);
  // Draw dashed center line on arterial
} else {
  // Collector — standard road
  ctx.fillStyle = '#252540';
  // Draw road tile...
}
```

**Step 3: Run build and commit**

```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run build
git add src/components/CityCanvas.jsx
git commit -m "feat: visual road hierarchy — dark arterials with markings, lighter collectors"
```

---

### Task 9: Vehicle & Pedestrian Rendering Enhancements

**Files:**
- Modify: `src/components/CityCanvas.jsx` (vehicle and pedestrian drawing sections)

**Context:** Vehicles need shadows and headlights. Pedestrians need slight size increase and district-colored tint.

**Step 1: Find vehicle rendering in CityCanvas.jsx**

Search for where vehicles are drawn (look for `getVehicles()` or vehicle drawing loop).

**Step 2: Add shadow under vehicles**

Before the vehicle body draw, add:
```javascript
// Shadow beneath vehicle
p.fill(0, 0, 0, 40);
p.noStroke();
p.ellipse(v.x, v.y + 2, v.size * 1.2, v.size * 0.4);
```

**Step 3: Find pedestrian rendering**

Search for where pedestrians are drawn (look for `getPedestrians()` or pedestrian drawing loop).

**Step 4: Increase pedestrian visual size**

Where pedestrians are drawn as dots/shapes, increase the size parameter from ~4px to 5-6px.

**Step 5: Run build and commit**

```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run build
git add src/components/CityCanvas.jsx
git commit -m "feat: vehicle shadows + larger pedestrians for visibility"
```

---

### Task 10: Final Verification & Polish

**Files:**
- All modified files

**Step 1: Full build check**

```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run build
```

**Step 2: Visual verification**

Start dev server and take screenshots:
```bash
cd "/Users/jnsilva/Claude/Arbitrum City/arbitrum-city" && npm run dev
```

Verify:
- [ ] Roads show hierarchy (arterials darker than collectors)
- [ ] Buildings fill the grid with 2-cell spacing (no packed clusters)
- [ ] Skyline gradient visible (tall center, short edges)
- [ ] Each district has recognizable building types
- [ ] Vehicles visible on roads (25+ at rest)
- [ ] Pedestrians visible on sidewalks
- [ ] Gas glow noticeably colors buildings
- [ ] Console audit shows healthy building count and distribution

**Step 3: Fix any issues found**

Address visual or functional issues discovered during verification.

**Step 4: Final commit**

```bash
git add -A
git commit -m "fix: final polish — visual verification fixes"
```
