# Living City v2 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Expand the city grid to 75×60, give each district unique personality (pedestrians, vehicles, particles), make live data visually felt (ETH→weather, gas→glow, txCount→crowds), and polish UI.

**Architecture:** Grid expansion changes the foundation (CityEngine constants, CityCanvas buffers, CityNav coordinates). District personality is a new config module wired into existing spawn/render systems. Atmosphere overlays are applied at draw-time in CityCanvas using existing data from useAlchemy.

**Tech Stack:** p5.js v2 (instance mode), React 18, Vite, Tailwind CSS v4. Pre-rendered ground/building buffers + 30fps dynamic layer.

**Design Doc:** `docs/plans/2026-03-07-living-city-v2-design.md`

---

## Task 1: Grid Expansion — CityEngine Constants

**Context:** The grid expands from 50×40 to 75×60. Roads change from 2-tile-wide at hardcoded positions to 1-tile-wide every 6th cell. This is the foundation — everything else depends on it.

**Files:**
- Modify: `src/city/CityEngine.js`

**Changes:**

1. **Grid constants (lines 5-6):**
```js
const GRID_COLS = 75;  // was 50
const GRID_ROWS = 60;  // was 40
```

2. **Road system (lines 10-11):** Replace hardcoded positions with computed 1-tile-wide roads every 6 cells:
```js
// 1-tile-wide roads every 6 cells (5 building + 1 road pattern)
export const ROAD_ROWS = new Set([5, 11, 17, 23, 29, 35, 41, 47, 53, 59]);
export const ROAD_COLS = new Set([5, 11, 17, 23, 29, 35, 41, 47, 53, 59, 65, 71]);
```

3. **Sidewalk system (lines 18-24):** Recompute sidewalks algorithmically from new road positions. Replace SIDEWALK_ROWS/SIDEWALK_COLS with computed Sets:
```js
// Sidewalk cells: 1-cell buffer on each side of every road
function computeSidewalks(roadSet, maxVal) {
  const sw = new Set();
  for (const r of roadSet) {
    if (r - 1 >= 0) sw.add(r - 1);
    if (r + 1 < maxVal) sw.add(r + 1);
  }
  // Remove any that are themselves roads
  for (const r of roadSet) sw.delete(r);
  return sw;
}
export const SIDEWALK_ROWS = computeSidewalks(ROAD_ROWS, GRID_ROWS);
export const SIDEWALK_COLS = computeSidewalks(ROAD_COLS, GRID_COLS);
```

4. **Neighborhood bounds (lines 122-135):** Remap all 12 neighborhoods to 75×60 grid:
```js
// Row 1 (y: 0-14)
{ id: 'defi',        name: 'DeFi District',     sector: 'DeFi',         color: '#12AAFF', bounds: { x1: 0,  y1: 0,  x2: 17, y2: 14 } },
{ id: 'lending',     name: 'Lending Quarter',    sector: 'Lending',      color: '#9B59B6', bounds: { x1: 18, y1: 0,  x2: 35, y2: 14 } },
{ id: 'derivatives', name: 'Derivatives Row',    sector: 'Derivatives',  color: '#FFCF46', bounds: { x1: 36, y1: 0,  x2: 53, y2: 14 } },
{ id: 'options',     name: 'Options Alley',      sector: 'Options',      color: '#E74C3C', bounds: { x1: 54, y1: 0,  x2: 74, y2: 14 } },
// Row 2 (y: 15-29)
{ id: 'yield',       name: 'Yield Gardens',      sector: 'Yield',        color: '#2BC672', bounds: { x1: 0,  y1: 15, x2: 17, y2: 29 } },
{ id: 'bridge',      name: 'Bridge District',    sector: 'Bridge',       color: '#00D4FF', bounds: { x1: 18, y1: 15, x2: 35, y2: 29 } },
{ id: 'gaming',      name: 'NFT & Gaming Zone',  sector: 'Gaming',       color: '#FF007A', bounds: { x1: 36, y1: 15, x2: 53, y2: 29 } },
{ id: 'infra',       name: 'Infrastructure Hub', sector: 'Infrastructure',color:'#9DCCED', bounds: { x1: 54, y1: 15, x2: 74, y2: 29 } },
// Row 3 (y: 30-44)
{ id: 'rwa',         name: 'RWA Boulevard',      sector: 'RWA',          color: '#DAA520', bounds: { x1: 0,  y1: 30, x2: 35, y2: 44 } },
{ id: 'governance',  name: 'Governance Plaza',   sector: 'Governance',   color: '#213147', bounds: { x1: 36, y1: 30, x2: 74, y2: 44 } },
// Row 4 (y: 45-59)
{ id: 'staking',     name: 'Staking Heights',    sector: 'Staking',      color: '#1E90FF', bounds: { x1: 0,  y1: 45, x2: 35, y2: 59 } },
{ id: 'aggregator',  name: 'Aggregator Strip',   sector: 'Aggregator',   color: '#FF6B35', bounds: { x1: 36, y1: 45, x2: 74, y2: 59 } },
```

5. **Neighborhood lookup grid (lines 138-146):** Update the loop bounds from `GRID_COLS/GRID_ROWS` (should auto-update since it uses those constants).

6. **NEIGHBORHOOD_LANDMARKS (lines 149-164):** Re-center landmarks in expanded bounds. The `cx/cy` computation uses bounds so it should auto-update, but verify.

7. **Protocol buildings (lines 171-289):** All existing protocol buildings have `gridX/gridY` within the old 50×40 area. Check each one against new ROAD_ROWS/ROAD_COLS. Any on a new road tile must be shifted to the nearest valid cell. Log all moves.

8. **Filler placement (lines 986-1126):** The loops use GRID_COLS/GRID_ROWS so they should auto-expand. Verify the density gradient (`centralness` computation at lines 1064-1075) still works with the new neighborhood bounds.

**Commit:** `feat: expand grid to 75x60 with 1-tile-wide roads`

---

## Task 2: Grid Expansion — CityCanvas Buffer Sizes

**Context:** CityCanvas pre-renders ground and building buffers at fixed pixel sizes. These must grow to accommodate the 75×60 grid. Camera and isometric math must also update.

**Files:**
- Modify: `src/components/CityCanvas.jsx`
- Modify: `src/components/CityNav.jsx`

**Changes in CityCanvas.jsx:**

1. **Buffer size calculation (line 1855-1856):** The buffer sizes are currently hardcoded or computed from the old grid. They need to scale with the new grid dimensions. Look for `groundW`, `groundH`, `bldgW`, `bldgH` calculations and ensure they use the new GRID_COLS/GRID_ROWS via `getGridSize()` or equivalent.

2. **Grid center calculation:** Find where `gridCenter` is computed (used for camera transform at lines 1952-1958). Verify it uses GRID_COLS/GRID_ROWS correctly.

3. **Auto-tour waypoints (lines 1925-1950):** If tour destinations reference old grid coordinates, update them.

4. **Viewport culling bounds (lines 1960-1967):** Should auto-update from camera math.

5. **Day/night cycle ambient glow (lines 1969-1974):** If it uses hardcoded grid dimensions, update.

**Changes in CityNav.jsx:**

1. **Grid constants (lines 5-6):** `GRID_COLS = 50, GRID_ROWS = 40` are duplicated here. Update to 75/60 OR import from CityEngine.
2. **Minimap rendering (lines 78-132):** Minimap draws neighborhoods as colored rectangles. If bounds are hardcoded, update. If imported from NEIGHBORHOODS, it auto-updates.

**Verification:** After this task, run dev server. Take screenshot. Confirm:
- City renders without crashes
- Grid is visibly larger
- Camera zoom/pan works across the full area
- Minimap shows correct proportions

**Commit:** `feat: update canvas buffers and nav for 75x60 grid`

---

## Task 3: Grid Expansion — Collision Audit

**Context:** After expanding the grid and redefining roads, some protocol buildings may sit on road tiles. Run a collision audit, fix any conflicts, and verify zero overlaps.

**Files:**
- Modify: `src/city/CityEngine.js`

**Changes:**

1. **Protocol building audit:** In `initCity()` after PROTOCOL_BUILDINGS are placed (around line 972), add a migration check:
```js
// Collision audit: move buildings off roads
for (const b of buildings) {
  if (ROAD_ROWS.has(b.gridY) || ROAD_COLS.has(b.gridX)) {
    console.warn(`[AUDIT] Building ${b.name || b.id} at (${b.gridX},${b.gridY}) is on a road — relocating`);
    // Find nearest non-road, non-occupied cell
    for (let radius = 1; radius < 10; radius++) {
      let found = false;
      for (let dy = -radius; dy <= radius && !found; dy++) {
        for (let dx = -radius; dx <= radius && !found; dx++) {
          const nx = b.gridX + dx, ny = b.gridY + dy;
          if (nx >= 0 && nx < GRID_COLS && ny >= 0 && ny < GRID_ROWS
              && !ROAD_ROWS.has(ny) && !ROAD_COLS.has(nx)
              && !grid[ny]?.[nx]) {
            b.gridX = nx; b.gridY = ny;
            found = true;
          }
        }
      }
      if (found) break;
    }
  }
}
```

2. **Bounding box overlap check:** After all buildings placed:
```js
let collisions = 0;
for (let i = 0; i < buildings.length; i++) {
  for (let j = i + 1; j < buildings.length; j++) {
    const a = buildings[i], b = buildings[j];
    if (a.gridX === b.gridX && a.gridY === b.gridY) {
      collisions++;
      // Shift b to nearest empty
      // ... (same relocation logic)
    }
  }
}
console.log(`[AUDIT] Resolved ${collisions} collisions. Total buildings: ${buildings.length}`);
```

3. **Log summary:** At end of `initCity()`, log counts:
```
[CITY] Grid: 75×60 = 4500 cells
[CITY] Roads: ${roadCount} | Sidewalks: ${sidewalkCount} | Buildable: ${buildableCount}
[CITY] Protocol buildings: ${protocolCount} | Fillers: ${fillerCount}
[CITY] Building density: ${((protocolCount + fillerCount) / buildableCount * 100).toFixed(1)}%
[AUDIT] Buildings on roads: 0 | Overlapping pairs: 0
```

**Verification:** Open browser console. Confirm audit logs show zero road conflicts and zero overlaps.

**Commit:** `feat: collision audit — zero overlaps, zero buildings on roads`

---

## Task 4: District Personality Config

**Context:** New module defining each district's unique character — pedestrian types, movement patterns, vehicle types, ambient particles, lighting, crowd multipliers.

**Files:**
- Create: `src/city/DistrictPersonality.js`

**Full file content:**

```js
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
};

/**
 * Get the personality config for a given neighborhood ID.
 * Falls back to DeFi defaults if not found.
 */
export function getPersonality(neighborhoodId) {
  return DISTRICT_PERSONALITY[neighborhoodId] || DISTRICT_PERSONALITY.defi;
}
```

**Commit:** `feat: add DistrictPersonality config for 12 districts`

---

## Task 5: Wire Pedestrian Behavior to District Personality

**Context:** Pedestrians currently spawn with random types and uniform speed. Wire them to use district personality for character type selection, movement patterns, speed multipliers, and crowd density.

**Files:**
- Modify: `src/city/CityEngine.js` (lines 589-669)

**Changes:**

1. **Import DistrictPersonality** at top of file:
```js
import { getPersonality, MOVEMENT } from './DistrictPersonality.js';
```

2. **Modify `updatePedestrians()` (line 589):** When spawning a pedestrian:
   - Determine which neighborhood the destination building is in
   - Get the district personality config
   - Apply `crowdMul` to spawn count: `spawnCount *= personality.crowdMul`
   - Select character type from `personality.pedTypes` (80%) or `pedTypeFallback` (20%)
   - Set `speed` based on `personality.speedMul`: `speed = baseSpeed * personality.speedMul`
   - Store `movement` pattern type on the pedestrian object
   - For `calmOverride` districts (Yield): ignore any global gas speed multiplier

3. **Modify pedestrian movement (lines 649-669):** Apply movement pattern:
   - `STRAIGHT`: existing behavior (direct to waypoint)
   - `ERRATIC`: every 30-60 frames, add random offset (±20px) to current waypoint target
   - `MEANDERING`: add `Math.sin(progress * 0.1) * 15` perpendicular offset to path
   - `DELIBERATE`: every 90-120 frames, set speed to 0 for 30 frames (stopping to look), then resume
   - `STATIC`: speed near 0, very small random drift (±2px), never actually reaches destination

4. **Crowd density:** The spawn count formula becomes:
```js
const neighborhood = getNeighborhoodForCell(destBuilding.gridX, destBuilding.gridY);
const personality = neighborhood ? getPersonality(neighborhood.id) : null;
const crowdMul = personality ? personality.crowdMul : 1.0;
const spawnCount = Math.min(Math.floor(txCount / 3 * crowdMul), 15);
```

**Commit:** `feat: wire pedestrian spawning to district personality`

---

## Task 6: Wire Vehicle Behavior to District Personality

**Context:** Vehicles currently spawn uniformly across all roads. Wire them to use district personality for type/color selection and respect no-vehicle districts.

**Files:**
- Modify: `src/city/CityEngine.js` (lines 684-741)

**Changes:**

1. **When spawning a vehicle (lines 690-729):** Determine which neighborhood the spawn road is in. Get personality config.
   - If `personality.hasVehicles === false`, skip spawning in that district's roads
   - Use `personality.vehicleType` to select vehicle type
   - Use `personality.vehicleColor` for custom colors
   - Apply `personality.vehicleSpeed` multiplier to base speed

2. **Vehicle type override:** Instead of random type selection from VEHICLE_TYPES, use district-appropriate type:
```js
const neighborhood = getNeighborhoodForCell(spawnX, spawnY);
const personality = neighborhood ? getPersonality(neighborhood.id) : null;
if (personality && !personality.hasVehicles) continue; // skip no-vehicle districts
const vType = personality?.vehicleType || ['sedan', 'taxi', 'van', 'sports'][Math.floor(Math.random() * 4)];
const vColor = personality?.vehicleColor || VEHICLE_TYPES[vType].color;
const speed = (VEHICLE_TYPES[vType]?.speed || 1.0) * (personality?.vehicleSpeed || 1.0);
```

**Commit:** `feat: wire vehicle spawning to district personality`

---

## Task 7: District Ambient Particle System

**Context:** Each district spawns unique ambient particles that give it visual character. Extend ParticleSystem to support district-specific procedural particles.

**Files:**
- Modify: `src/city/ParticleSystem.js`
- Modify: `src/components/CityCanvas.jsx`

**Changes in ParticleSystem.js:**

1. **Add ambient particle array** alongside existing `particles`:
```js
this.ambientParticles = [];
```

2. **Add `spawnAmbient(x, y, type, color)` method:** Creates a single ambient particle based on type:
   - `ticker_tape`: vx=random(-0.5,0.5), vy=-0.3, size 2×4, life 3s
   - `gold_coins`: vx=0, vy=-0.2, size 3×3, life 4s
   - `price_arrows`: vx=random(-0.3,0.3), vy=±0.4 (up/down based on gas direction), size 3×3 triangle, life 2s
   - `leaves`: vx=random(0.2,0.8), vy=-0.15, size 2×3, life 5s (drift sideways)
   - `sparkles`: vx=random(-1,1), vy=random(-1,1), size 2, life 0.5s, flash-fade
   - `portal_pulses`: expanding ring, no velocity, radius grows 0→30px, life 2s
   - `sonar_rings`: like portal but blue, slower (radius grows 0→40px, life 3s)
   - `data_streams`: line from (x,y) to random nearby building position, life 1s, brightness fades
   - `golden_shimmer`: vx=0, vy=-0.1, size 1×1, gold, life 2s
   - `chart_lines`: horizontal line, vx=0.5, vy=0, size 1×8, life 2s
   - `blueprint`: faint grid lines (static, fade in/out), life 3s

3. **Add `updateAmbient()` and `drawAmbient(ctx)` methods.**

**Changes in CityCanvas.jsx:**

1. In the dynamic layer rendering (around line 2517), after drawing regular particles, call:
```js
if (currentParticles) {
  currentParticles.updateAmbient();
  currentParticles.drawAmbient(p);
}
```

2. **Ambient spawn loop:** In the draw loop, once per second (frame % 30 === 0), for each neighborhood:
   - Get personality config
   - If `ambientRate > 0`, spawn `ambientRate / 2` particles at random positions within the neighborhood bounds
   - Convert grid position to screen position, pass to `spawnAmbient()`

**Commit:** `feat: district ambient particle system with 11 particle types`

---

## Task 8: Gas Price → Building Glow Color Temperature

**Context:** Gas price drives the color temperature of building window glow. Low gas = cool blue, high gas = hot amber/red.

**Files:**
- Modify: `src/components/CityCanvas.jsx` (City Lights Overlay, lines 2571-2610)

**Changes:**

1. **Gas color temperature function:** Add near the top of the component:
```js
function gasToGlowColor(gasPrice) {
  if (gasPrice < 0.02) return { r: 40, g: 120, b: 255 };       // cool blue
  if (gasPrice < 0.05) return { r: 200, g: 200, b: 220 };      // neutral white
  if (gasPrice < 0.1)  return { r: 255, g: 200, b: 80 };       // warm gold
  return { r: 255, g: 120, b: 40 };                              // hot orange-red
}
```

2. **Apply to City Lights Overlay (lines 2571-2610):** Replace the existing glow color logic with gas-driven colors. The current code adds a fixed brightness boost. Change to use `gasToGlowColor(currentGas)` as the base glow color.

3. **Building edge glow:** For gas > 0.05 gwei, draw a 1px bright outline around building sprites in the gas color. For gas > 0.1, make it pulse (alpha oscillates via `sin(frameCount * 0.05)`).

4. **Vehicle speed modifier:** Pass gas price to CityEngine, multiply vehicle speed by `1 + gasPrice * 3` (clamped to 1.0-1.5).

**Commit:** `feat: gas price drives building glow color temperature`

---

## Task 9: txCount → Brightness + Crowd Density

**Context:** Transaction count per block drives overall city brightness and crowd spawning.

**Files:**
- Modify: `src/components/CityCanvas.jsx`
- Modify: `src/city/CityEngine.js`

**Changes in CityCanvas.jsx:**

1. **Brightness formula:** Add a `cityBrightness` value derived from txCount:
```js
const txCount = blockDataRef.current?.transactionCount || 0;
const cityBrightness = Math.min(1.0, 0.2 + txCount / 400);
```

2. **Apply to ground and building tint (lines 1980, 2310):** Multiply `groundBrightness` and `bldgBrightness` by `cityBrightness`:
```js
const groundBrightness = lerp(140, 255, dn.day) * cityBrightness;
const bldgBrightness = lerp(160, 255, dn.day) * cityBrightness;
```

3. **Window glow scaling:** In the City Lights overlay, scale glow intensity by `cityBrightness`. At low txCount (< 10), very few windows should glow. At 500+, all windows blazing.

**Changes in CityEngine.js:**

1. **Already done in Task 5** — crowd density scales with txCount via the existing spawn formula. The `crowdMul` from district personality is multiplicative on top.

2. **MAX_PEDESTRIANS dynamic cap:** Instead of fixed 200, make it `Math.min(200, 15 + txCount * 0.4)`:
   - txCount < 10: max ~19 pedestrians
   - txCount 50: max ~35
   - txCount 200: max ~95
   - txCount 500: max 200 (full)

**Commit:** `feat: txCount drives city brightness and crowd density`

---

## Task 10: ETH Price → Weather + Global Hue

**Context:** ETH price movement drives the city's weather (clear/storm) and global color hue (green=up, red=down). This is the most emotionally impactful effect.

**Files:**
- Modify: `src/city/WeatherSystem.js`
- Modify: `src/components/CityCanvas.jsx`
- Modify: `src/App.jsx`

**Changes in WeatherSystem.js:**

1. **Add `updateEthPrice(priceChange)` method** alongside existing `updateGas()`:
```js
updateEthPrice(priceChange) {
  // priceChange is fractional: 0.03 = up 3%, -0.05 = down 5%
  if (priceChange > 0.05) {
    this.state = 'CLEAR';
    this.targetIntensity = 0;
  } else if (priceChange > 0.01) {
    this.state = 'CLEAR';
    this.targetIntensity = 0;
  } else if (priceChange > -0.01) {
    // neutral, keep current
  } else if (priceChange > -0.05) {
    this.state = 'CLOUDS';
    this.targetIntensity = 0.4;
  } else {
    this.state = 'STORM';
    this.targetIntensity = 0.8;
    this.targetWindSpeed = 3;
  }
}
```

2. **Make `updateGas()` a secondary modifier** rather than the primary weather driver. Gas can worsen weather but not override ETH-price-driven weather.

**Changes in CityCanvas.jsx:**

1. **Global hue overlay:** After drawing weather, before UI, draw a full-screen tinted rectangle:
```js
const ethChange = blockDataRef.current?.ethPriceChange || 0;
if (Math.abs(ethChange) > 0.01) {
  const isUp = ethChange > 0;
  const intensity = Math.min(Math.abs(ethChange) * 3, 0.08);
  p.noStroke();
  if (isUp) {
    p.fill(80, 200, 80, intensity * 255);
  } else {
    p.fill(220, 50, 50, intensity * 255);
  }
  p.rect(0, 0, p.width, p.height);
}
```

2. **Celebration effect (ETH up > 5%):** Trigger confetti burst from top of screen — 100 gold particles raining down.

3. **Crash effect (ETH down > 5%):** Force rain, red warning glow on DeFi/Lending/RWA buildings.

**Changes in App.jsx:**

1. **In `handleNewBlock()` (line 65):** Call `weatherRef.current.updateEthPrice(newBlockData.ethPriceChange)` alongside the existing `updateGas()` call.

**Commit:** `feat: ETH price drives weather and global hue`

---

## Task 11: Block Time → Weather Modifier + TVL → District Density

**Context:** Block time deviation worsens or clears weather. TVL estimate adjusts financial district crowd density.

**Files:**
- Modify: `src/city/WeatherSystem.js`
- Modify: `src/city/CityEngine.js`
- Modify: `src/App.jsx`

**Changes:**

1. **Block time tracking in App.jsx:** Maintain a rolling array of last 10 block timestamps. Calculate deviation:
```js
const blockTimesRef = useRef([]);
// In handleNewBlock:
blockTimesRef.current.push(Date.now());
if (blockTimesRef.current.length > 10) blockTimesRef.current.shift();
const avgInterval = blockTimesRef.current.length > 1
  ? (blockTimesRef.current[blockTimesRef.current.length-1] - blockTimesRef.current[0]) / (blockTimesRef.current.length - 1)
  : 2000;
const expectedInterval = 250; // Arbitrum ~250ms blocks
const deviation = (avgInterval - expectedInterval) / expectedInterval;
weatherRef.current.updateBlockTiming(deviation);
```

2. **`updateBlockTiming(deviation)` in WeatherSystem.js:**
```js
updateBlockTiming(deviation) {
  if (deviation < -0.1) {
    // Fast blocks: improve weather
    this.targetIntensity = Math.max(0, this.targetIntensity - 0.1);
  } else if (deviation > 0.3) {
    // Very slow: add lightning
    this.targetIntensity = Math.min(1, this.targetIntensity + 0.2);
    if (this.state === 'CLEAR') this.state = 'CLOUDS';
  }
}
```

3. **TVL density in CityEngine.js:** In `updatePedestrians()`, if `tvlEstimate > tvlAverage`, multiply crowd in DeFi/Lending/RWA by 1.5×. If below, multiply by 0.7×. Track rolling average over blocks processed.

**Commit:** `feat: block timing modifies weather, TVL adjusts financial district density`

---

## Task 12: Block Pulse Enhancement

**Context:** The block pulse (expanding isometric ring on each new block) already exists at lines 2523-2568 of CityCanvas.jsx. Make it more prominent and wire line thickness to txCount.

**Files:**
- Modify: `src/components/CityCanvas.jsx`

**Changes:**

1. **Line thickness (line ~2548):** Change from fixed width to txCount-driven:
```js
const thickness = 1 + Math.min(3, Math.floor(txCount / 100));
g.strokeWeight(thickness);
```

2. **Ensure drawn ABOVE weather effects:** Move the block pulse rendering to after the weather system render call (after line 2645). Currently it's drawn in world-space (before p.pop()). Move it to screen-space so it's always visible regardless of zoom.

3. **Opacity boost:** Start at 0.7 (was 0.6). This is the heartbeat — never subtle.

4. **Center flash:** Already exists (lines 2560-2565). Ensure it scales with txCount too.

**Commit:** `feat: enhanced block pulse — thicker, brighter, always visible`

---

## Task 13: UI/UX Polish

**Context:** Light UI polish — centered branding, repositioned minimap, bigger ticker and sponsors.

**Files:**
- Modify: `src/App.jsx` (lines 227-385)
- Modify: `src/components/CityNav.jsx`
- Modify: `src/components/TickerTape.jsx`

**Changes in App.jsx:**

1. **Center "ARBITRUM CITY" title (lines 227-273):** Move from left-aligned to `text-center` with `justify-center`. Make font larger (from text-sm to text-lg or text-xl). Add Arbitrum blue gradient text effect:
```css
background: linear-gradient(to right, #12AAFF, #9B59B6);
-webkit-background-clip: text;
-webkit-text-fill-color: transparent;
```

2. **Add tagline:** Below title, small text: "A Living Blockchain" in muted white.

3. **Flank with data:** ETH price left of title, Block # right of title.

4. **Sponsor bar (lines 363-385):** Increase height from 28px to 34px. Increase font from 6px to 8px. Add subtle glow to sponsor names.

**Changes in CityNav.jsx:**

1. **Minimap position (line 172):** Change from `bottom-4 left-4` to `bottom-12 right-4` (above zoom controls, right side).

2. **Neighborhood pills (line 149):** Move from `top-16` to `bottom-16 left-1/2 -translate-x-1/2` (centered bottom, above ticker). Slightly larger font.

**Changes in TickerTape.jsx:**

1. **Height (line 114):** Change from 22px to 28px.
2. **Font sizes (throughout):** Increase by ~2px each. Labels 6→8px, content 8→10px, icons 8→10px.

**Commit:** `feat: UI polish — centered branding, repositioned nav, bigger ticker`

---

## Task 14: Final Verification & Polish

**Context:** Full visual verification of all systems working together.

**Steps:**
1. Clear Vite cache: `rm -rf node_modules/.vite`
2. Restart dev server
3. Take screenshots at multiple zoom levels
4. Verify in browser console:
   - Zero errors
   - Audit logs show zero collisions
   - All 12 neighborhoods named correctly
5. Visual checks:
   - Can you see the grid is bigger? (more space between buildings)
   - Do different districts look different? (particles, lighting)
   - Does the city change color with gas? (blue vs amber buildings)
   - Does weather reflect ETH price? (green hue when up)
   - Is the block pulse visible and dramatic?
   - Is "ARBITRUM CITY" centered and prominent?
6. Toggle mock mode (press M) to cycle through different data states

**Commit:** `feat: final verification — Living City v2 complete`

---

## Batch Strategy for Subagent Execution

Due to tight coupling, execute in these serial batches:

**Batch 1 — Grid Foundation (Tasks 1-3):** CityEngine grid expansion, CityCanvas buffer resize, collision audit. MUST complete and verify before anything else.

**Batch 2 — District Personality (Tasks 4-6):** Config module + pedestrian/vehicle wiring. Independent of rendering changes.

**Batch 3 — Atmosphere & Rendering (Tasks 7-12):** Ambient particles, gas glow, brightness, weather, block pulse. Touches CityCanvas heavily.

**Batch 4 — UI Polish (Task 13):** App layout, CityNav position, TickerTape sizing. Independent.

**Task 14:** Final verification after all batches.
