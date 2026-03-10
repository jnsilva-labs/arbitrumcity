# Performance & Visual Polish Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix vehicle rendering bug, eliminate ground buffer rebuild bottleneck, replace procedural lamps with sprites, shrink grid 128×96→115×86, and reduce entity caps — targeting ~60% fewer draw calls/frame.

**Architecture:** Surgical fixes to existing rendering pipeline. No architecture changes. Vehicle direction vectors computed from route waypoints. Water animation moves from ground buffer to dynamic layer. Lamp sprites baked into building buffer. Grid constants and neighborhood bounds rescaled proportionally.

**Tech Stack:** p5.js v2, React 18, Vite

---

## Task 1: Fix Vehicle Direction Vectors (NaN Bug)

**Files:**
- Modify: `src/components/CityCanvas.jsx:2575-2590`

**Context:** Vehicle objects have properties `{x, y, routeName, routeIdx, speed, heading, ...}` but NO `targetX`/`targetY`. The rendering code at line 2582 reads `veh.targetX - veh.x` which produces NaN, breaking all headlight/taillight positioning. The movement code in CityEngine.js (`tickVehicles()`) already computes the next waypoint correctly — we just need to replicate that logic in the renderer.

**Step 1: Fix the direction vector computation**

In `src/components/CityCanvas.jsx`, find the vehicle rendering section (around line 2575-2590). Replace the broken `targetX`/`targetY` read with route-based direction computation:

```javascript
// FIND THIS CODE (around line 2578-2586):
const ddx = veh.targetX - veh.x;
const ddy = veh.targetY - veh.y;
const dd = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
const nx = ddx / dd;
const ny = ddy / dd;

// REPLACE WITH:
// Compute direction from route waypoints (targetX/targetY don't exist on vehicle objects)
let nx = 0, ny = 0;
const routes = getVehicleRoutes();
const routeMap = {};
for (const r of routes) routeMap[r.name] = r;
const route = routeMap[veh.routeName];
if (route && route.cells && route.cells.length > 1) {
  const nextIdx = (veh.routeIdx + 1) % route.cells.length;
  const target = route.cells[nextIdx];
  const ddx = target.x - veh.x;
  const ddy = target.y - veh.y;
  const dd = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
  nx = ddx / dd;
  ny = ddy / dd;
} else {
  // Fallback: use heading angle
  nx = Math.cos(veh.heading || 0);
  ny = Math.sin(veh.heading || 0);
}
```

**IMPORTANT:** The `getVehicleRoutes` import already exists at the top of CityCanvas.jsx (from `../city/VehicleRoutes`). Verify this. If not, add: `import { getVehicleRoutes } from '../city/VehicleRoutes';`

**OPTIMIZATION:** Building `routeMap` inside the per-vehicle loop is wasteful. Move the `routeMap` construction to BEFORE the vehicle loop (before `for (const veh of vehs)`). The route map only needs to be built once per frame, not once per vehicle.

**Step 2: Verify the fix renders correctly**

Run: `npm run dev`

Open localhost, zoom in to road areas. Verify:
- Headlights (yellow dots) appear at the FRONT of vehicles in their direction of travel
- Taillights (red dots) appear at the REAR of vehicles
- No NaN console errors related to vehicle rendering
- Vehicles with headlight glow halos appear at night

**Step 3: Commit**

```bash
git add src/components/CityCanvas.jsx
git commit -m "fix: compute vehicle direction from route waypoints instead of undefined targetX/targetY"
```

---

## Task 2: Stop Ground Buffer Rebuilding for Water Animation

**Files:**
- Modify: `src/components/CityCanvas.jsx` — lines around 1664-1710 (water in ground buffer), lines around 2233-2237 (water frame trigger), and a new section in the draw loop

**Context:** Every 8 frames, `waterFrameOffsetRef` increments and sets `needsBufferRebuildRef = true`, triggering a full 128×96 grid re-render (~4 times/second). This is the single biggest performance killer. The fix: render a STATIC water base in the ground buffer, and animate water tiles in the dynamic Layer 2 draw loop (only for visible water cells).

**Step 1: Remove the water animation trigger from the draw loop**

Find the water frame increment code (around line 2233-2237):

```javascript
// FIND THIS CODE:
if (fc % 8 === 0) {
  waterFrameOffsetRef.current = (waterFrameOffsetRef.current + 1) % 4;
  needsBufferRebuildRef.current = true; // Trigger ground buffer refresh
}

// REPLACE WITH:
if (fc % 8 === 0) {
  waterFrameOffsetRef.current = (waterFrameOffsetRef.current + 1) % 4;
  // NO buffer rebuild — water animation now handled in dynamic layer
}
```

**Step 2: Simplify water tiles in the ground buffer to static frame 0**

In `renderGroundToBuffer()` (around lines 1664-1710), change all water frame calculations to always use frame 0:

```javascript
// FIND EACH WATER TILE BLOCK (4 blocks: WATER_DEEP, WATER_MID, WATER_SHLW, WATER_FOAM)
// Each one looks like:
const frameIdx = (gx * N + gy * M + wfo) % 4;

// REPLACE each with:
const frameIdx = 0; // Static base — animation handled in Layer 2
```

Do this for all 4 water types (WATER_DEEP, WATER_MID, WATER_SHLW, WATER_FOAM). Keep everything else the same — the sprite lookup `water/deep_${frameIdx}` still works with frameIdx=0.

**Step 3: Add animated water drawing to the dynamic Layer 2**

In the `p.draw()` function, AFTER ground buffer is drawn but BEFORE buildings, add a water animation overlay. Place this code after the ground buffer `p.image()` call (around line 2695):

```javascript
// ── Animated water overlay (Layer 2 dynamic) ──
{
  const wfo = waterFrameOffsetRef.current;
  if (wfo > 0) { // Only draw overlay when not frame 0 (frame 0 is in ground buffer)
    const grid = gridRef.current;
    const cols = GRID_COLS;
    p.noStroke();

    for (let gy = 0; gy < GRID_ROWS; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const cellType = grid[gy * cols + gx];
        if (cellType < CELL.WATER_DEEP || cellType > CELL.WATER_FOAM) continue;

        // Viewport cull
        const pos = worldToScreen(gx, gy);
        if (pos.x < vpLeft - TILE_W || pos.x > vpRight + TILE_W ||
            pos.y < vpTop - TILE_H || pos.y > vpBottom + TILE_H) continue;

        // Determine water type and stagger coefficients
        let spritePrefix, s1, s2;
        if (cellType === CELL.WATER_DEEP)  { spritePrefix = 'water/deep_';    s1 = 3;  s2 = 7;  }
        else if (cellType === CELL.WATER_MID)   { spritePrefix = 'water/mid_';     s1 = 5;  s2 = 11; }
        else if (cellType === CELL.WATER_SHLW)  { spritePrefix = 'water/shallow_'; s1 = 7;  s2 = 13; }
        else if (cellType === CELL.WATER_FOAM)  { spritePrefix = 'water/foam_';    s1 = 11; s2 = 17; }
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
```

**IMPORTANT:** This only draws water cells currently in the viewport (viewport culling), and skips frame 0 (already in ground buffer). At any moment, only ~25% of water cells show a non-zero frame, so the overhead is minimal.

**Step 4: Verify water still animates**

Run: `npm run dev`

Verify:
- Water still has visible ripple animation (tiles cycle through 4 frames)
- Ground buffer is NOT rebuilt every ~250ms (check console — should see far fewer rebuild logs)
- Panning/zooming still works correctly
- No visual seams between ground buffer water and dynamic water overlay

**Step 5: Commit**

```bash
git add src/components/CityCanvas.jsx
git commit -m "perf: move water animation to dynamic layer, stop ground buffer rebuilds"
```

---

## Task 3: Sprite-Based Street Lamps + Reduced Glow

**Files:**
- Modify: `src/components/CityCanvas.jsx` — lamp rendering (lines 2359-2377), building buffer render (lines 2100-2163)
- Modify: `src/city/StreetLamps.js` — reduce glow radius constants

**Context:** Currently 499 procedural lamps draw 3 shapes each = ~1,500 draw calls/frame. The plan: bake `street-lamp.png` sprites into the building buffer (rendered once at startup), and keep only a subtle ground glow in the dynamic layer with halved radius, only at night.

**Step 1: Update glow radius constants in StreetLamps.js**

In `src/city/StreetLamps.js`, update the radius constants (lines 55-56):

```javascript
// FIND:
export const LAMP_LIGHT_RADIUS_X = 48;           // ellipse X radius
export const LAMP_LIGHT_RADIUS_Y = 24;           // ellipse Y radius (iso)

// REPLACE WITH:
export const LAMP_LIGHT_RADIUS_X = 24;           // ellipse X radius (halved — subtle glow)
export const LAMP_LIGHT_RADIUS_Y = 12;           // ellipse Y radius (halved — subtle glow)
```

**Step 2: Bake lamp sprites into the building buffer**

In `src/components/CityCanvas.jsx`, inside `renderBuildingsToBuffer()` (around line 2100-2163), add lamp sprite rendering AFTER all buildings are drawn but BEFORE `bg.pop()`:

```javascript
    // ── Bake street lamp sprites into building buffer ──
    const lampSprite = getSprite('env_street-lamp');
    if (lampSprite) {
      const lamps = getLampPositions();
      for (const lamp of lamps) {
        // Street lamp sprite is 32×48 native
        const lampScale = 0.7; // Slightly smaller than native
        const lw = lampSprite.width * lampScale;
        const lh = lampSprite.height * lampScale;
        bg.image(lampSprite, lamp.x - lw / 2, lamp.y - lh, lw, lh);
      }
    }
```

Place this code just before the `bg.pop();` line at the end of `renderBuildingsToBuffer()`.

**Step 3: Simplify dynamic lamp rendering to glow-only**

In the `p.draw()` lamp section (around lines 2359-2377), remove the procedural post and head glow, keeping only the ground glow:

```javascript
// FIND THIS ENTIRE BLOCK (lines 2359-2377):
if (dn.lampOn > 0.05) {
  const lamps = getLampPositions();
  const lampAlpha = dn.lampOn * 0.25 * 255;
  for (const lamp of lamps) {
    if (lamp.x < vpLeft - 50 || lamp.x > vpRight + 50 ||
        lamp.y < vpTop - 50 || lamp.y > vpBottom + 50) continue;
    // Ground light pool
    p.noStroke();
    p.fill(LAMP_LIGHT_COLOR[0], LAMP_LIGHT_COLOR[1], LAMP_LIGHT_COLOR[2], lampAlpha);
    p.ellipse(lamp.x, lamp.y, LAMP_LIGHT_RADIUS_X, LAMP_LIGHT_RADIUS_Y);
    // Lamp post
    p.fill(80, 80, 90);
    p.rect(lamp.x - 1, lamp.y - LAMP_POST_HEIGHT, 2, LAMP_POST_HEIGHT);
    // Lamp head glow
    p.fill(LAMP_LIGHT_COLOR[0], LAMP_LIGHT_COLOR[1], LAMP_LIGHT_COLOR[2], lampAlpha * 2);
    p.ellipse(lamp.x, lamp.y - LAMP_POST_HEIGHT, 4, 3);
  }
}

// REPLACE WITH (glow only, higher threshold, no post/head):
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
```

**Step 4: Remove unused LAMP_POST_HEIGHT import if no longer needed**

Check if `LAMP_POST_HEIGHT` is used anywhere else in CityCanvas.jsx. If not, remove it from the import at line 29:

```javascript
// Update import to remove LAMP_POST_HEIGHT if unused:
import {
  getLampPositions, computeLampPositions,
  LAMP_LIGHT_COLOR, LAMP_LIGHT_RADIUS_X, LAMP_LIGHT_RADIUS_Y,
} from '../city/StreetLamps';
```

**Step 5: Verify lamps render correctly**

Run: `npm run dev`

Verify:
- Lamp post sprites (blue/purple pixel art) visible on sidewalks at all zoom levels
- Subtle warm ground glow appears at night only (not during day)
- No procedural gray rectangles or head glows visible
- Zoomed-in view looks significantly cleaner

**Step 6: Commit**

```bash
git add src/components/CityCanvas.jsx src/city/StreetLamps.js
git commit -m "feat: replace procedural lamps with sprite-based, reduce glow radius 50%"
```

---

## Task 4: Grid Shrink 128×96 → 115×86

**Files:**
- Modify: `src/city/CityEngine.js` — grid constants (lines 9-10), neighborhood bounds (lines 380-401), sponsor positions (lines 468, 500, 529-532), entity caps (lines 829, 845, 851, 1315, 2322)

**Context:** The grid shrinks from 12,288 cells to 9,890 cells (~20% reduction). CITY_COLS/CITY_ROWS and CHAIN_ISLANDS auto-compute from GRID_COLS/GRID_ROWS. Neighborhoods and sponsor positions must be rescaled proportionally. Entity caps reduce by ~20%.

**Step 1: Update core grid dimensions**

```javascript
// Line 9-10: FIND:
export const GRID_COLS = 128;
export const GRID_ROWS = 96;

// REPLACE:
export const GRID_COLS = 115;
export const GRID_ROWS = 86;
```

CITY_ORIGIN_X/Y (line 106-107) stays at 10. CITY_COLS/CITY_ROWS (lines 108-109) auto-compute:
- `CITY_COLS = 115 - 2*(8+2) = 95`
- `CITY_ROWS = 86 - 2*(8+2) = 66`

CHAIN_ISLANDS (lines 124-129) use `GRID_COLS - 6` and `GRID_ROWS - 6` — they auto-compute correctly.

**Step 2: Rescale all 15 neighborhood bounds**

The scaling formula for each coordinate:
- New X = `round(10 + (oldX - 10) * (95 / 108))` for X values
- New Y = `round(10 + (oldY - 10) * (66 / 76))` for Y values
- Ensure x2/y2 don't exceed `CITY_ORIGIN + CITY_COLS/ROWS - 1` = `104` / `75`

Replace the NEIGHBORHOODS array (lines 380-401):

```javascript
export const NEIGHBORHOODS = [
  // Row 0: financial core
  { id: 'defi',        name: 'DeFi District',        sector: 'DeFi',          bounds: { x1: 10,  y1: 10, x2: 33,  y2: 22  }, color: '#12AAFF', densityMultiplier: 3 },
  { id: 'lending',     name: 'Lending Quarter',       sector: 'Lending',       bounds: { x1: 34,  y1: 10, x2: 57,  y2: 22  }, color: '#9B59B6', densityMultiplier: 3 },
  { id: 'derivatives', name: 'Derivatives Row',       sector: 'Derivatives',   bounds: { x1: 58,  y1: 10, x2: 80,  y2: 22  }, color: '#FFCF46', densityMultiplier: 3 },
  { id: 'options',     name: 'Options Alley',         sector: 'Options',       bounds: { x1: 81,  y1: 10, x2: 104, y2: 22  }, color: '#E74C3C', densityMultiplier: 5 },
  // Row 1: mixed use
  { id: 'yield',       name: 'Yield Gardens',         sector: 'Yield',         bounds: { x1: 10,  y1: 23, x2: 33,  y2: 35  }, color: '#2BC672', densityMultiplier: 4 },
  { id: 'bridge',      name: 'Bridge District',       sector: 'Bridge',        bounds: { x1: 34,  y1: 23, x2: 57,  y2: 35  }, color: '#00D4FF', densityMultiplier: 4 },
  { id: 'gaming',      name: 'NFT & Gaming Zone',     sector: 'Gaming',        bounds: { x1: 58,  y1: 23, x2: 80,  y2: 35  }, color: '#FF007A', densityMultiplier: 4 },
  { id: 'infra',       name: 'Infrastructure Hub',    sector: 'Infrastructure', bounds: { x1: 81,  y1: 23, x2: 104, y2: 35  }, color: '#9DCCED', densityMultiplier: 4 },
  // Row 2: institutional
  { id: 'rwa',         name: 'RWA Boulevard',         sector: 'RWA',           bounds: { x1: 10,  y1: 36, x2: 57,  y2: 48  }, color: '#DAA520', densityMultiplier: 4 },
  { id: 'governance',  name: 'Governance Plaza',      sector: 'Governance',    bounds: { x1: 58,  y1: 36, x2: 104, y2: 48  }, color: '#213147', densityMultiplier: 5 },
  // Row 3: staking + exchange
  { id: 'staking',     name: 'Staking Heights',       sector: 'Staking',       bounds: { x1: 10,  y1: 49, x2: 57,  y2: 59  }, color: '#4DA6FF', densityMultiplier: 4 },
  { id: 'aggregator',  name: 'Aggregator Strip',      sector: 'Aggregator',    bounds: { x1: 58,  y1: 49, x2: 104, y2: 59  }, color: '#FF9966', densityMultiplier: 4 },
  // Row 4: southern expansion
  { id: 'social',      name: 'Social Hub',            sector: 'Social',        bounds: { x1: 10,  y1: 60, x2: 41,  y2: 75  }, color: '#FF69B4', densityMultiplier: 5 },
  { id: 'ai',          name: 'AI & Analytics',        sector: 'AI',            bounds: { x1: 42,  y1: 60, x2: 72,  y2: 75  }, color: '#00E5CC', densityMultiplier: 5 },
  { id: 'perps',       name: 'Perpetuals Row',        sector: 'Perpetuals',    bounds: { x1: 73,  y1: 60, x2: 104, y2: 75  }, color: '#C490FF', densityMultiplier: 5 },
];
```

**Step 3: Rescale sponsor positions**

Each sponsor's gridX/gridY must be rescaled and verified to be within their sector bounds.

```javascript
// Line 468 — GMX in derivatives sector (bounds x1:58-x2:80, y1:10-y2:22):
{ protocol: 'GMX', type: 'landmark', gridX: 69, gridY: 13, ... }

// Line 500 — LayerZero in bridge sector (bounds x1:34-x2:57, y1:23-y2:35):
{ protocol: 'LayerZero', type: 'landmark', gridX: 45, gridY: 27, ... }

// Line 529 — Alchemy in infra sector (bounds x1:81-x2:104, y1:23-y2:35):
{ protocol: 'Alchemy', type: 'landmark', gridX: 93, gridY: 27, ... }

// Line 530 — Dune in infra sector (bounds x1:81-x2:104, y1:23-y2:35):
{ protocol: 'Dune', type: 'landmark', gridX: 98, gridY: 31, ... }

// Line 531 — Robinhood in rwa sector (bounds x1:10-x2:57, y1:36-y2:48):
{ protocol: 'Robinhood Chain', type: 'landmark', gridX: 28, gridY: 42, ... }

// Line 532 — Fhenix in options sector (bounds x1:81-x2:104, y1:10-y2:22):
{ protocol: 'Fhenix', type: 'landmark', gridX: 93, gridY: 14, ... }
```

**CRITICAL:** Each sponsor position MUST fall within their sector's new bounds (x1 ≤ gridX ≤ x2-footprint, y1 ≤ gridY ≤ y2-footprint). Mega footprint = 8, so gridX must be ≤ x2-8.

**Step 4: Rescale ALL other protocol gridX/gridY values**

Every protocol building's `gridX` and `gridY` in the `PROTOCOL_BUILDINGS` array (lines ~430-700) must be rescaled using the same formula. There are ~167 protocol buildings. Use this approach:

For each building:
```
newGridX = round(10 + (oldGridX - 10) * (95/108))
newGridY = round(10 + (oldGridY - 10) * (66/76))
```

BUT many buildings have gridX < 10 (in the original coordinates from pre-True-Grid mapping). For those, scale from 0:
```
newGridX = round(oldGridX * (95/108) + 10) — if oldGridX was in city-local coords
```

**Actually**, looking at the data more carefully — the protocol gridX/gridY values are a MIX of pre-offset and post-offset coordinates. The placement engine's `findSpacedCell()` and Phase 0 recentering will auto-relocate buildings that fall outside bounds. So the safest approach is:

1. Update GRID_COLS/GRID_ROWS and NEIGHBORHOODS
2. Let the placement engine relocate buildings during `initCity()`
3. Only manually fix the 6 sponsor positions (since sponsors skip Phase 0 recentering)

**Step 5: Update entity caps**

```javascript
// Line 829: FIND:
return Math.min(250, 40 + _lastTxCount * 0.5);
// REPLACE:
return Math.min(200, 35 + _lastTxCount * 0.5);

// Line 845: FIND:
const MAX_VEHICLES = 120;
// REPLACE:
const MAX_VEHICLES = 80;

// Line 851: FIND:
const MAX_BOATS = 30;
// REPLACE:
const MAX_BOATS = 20;

// Line 1315: FIND:
const MIN_VEHICLES = 40;
// REPLACE:
const MIN_VEHICLES = 25;

// Line 2322: FIND:
const MAX_FILLERS = 250;
// REPLACE:
const MAX_FILLERS = 200;
```

**Step 6: Update the grid description comment**

```javascript
// Line 2: FIND:
// 128x96 grid, 15 neighborhoods, 150+ protocol buildings, pedestrian/vehicle systems
// REPLACE:
// 115x86 grid, 15 neighborhoods, 150+ protocol buildings, pedestrian/vehicle systems
```

**Step 7: Verify everything renders**

Run: `npm run dev`

Verify:
- All 15 neighborhoods visible and populated
- All 6 sponsor buildings visible in their correct sectors
- Roads generated correctly (arterials at district boundaries)
- Chain islands visible in ocean corners
- Fillers populate empty areas
- No buildings on water or roads
- Console shows no errors about out-of-bounds positions

**Step 8: Commit**

```bash
git add src/city/CityEngine.js
git commit -m "perf: shrink grid 128x96 to 115x86, rescale neighborhoods and entity caps"
```

---

## Task 5: Update Napkin and CityCanvas Grid References

**Files:**
- Modify: `.claude/napkin.md` — update session state, grid dimensions, corrections
- Modify: `src/components/CityCanvas.jsx` — any hardcoded 128/96 references

**Step 1: Search for hardcoded grid references in CityCanvas.jsx**

Search `src/components/CityCanvas.jsx` for any hardcoded `128` or `96` that refers to grid dimensions. These should reference `GRID_COLS` and `GRID_ROWS` from CityEngine.js instead. Fix any found.

**Step 2: Search VehicleRoutes.js and ShippingLanes.js for grid refs**

Search these files for hardcoded grid dimension values. They should import from CityEngine.js.

**Step 3: Update napkin.md**

Update the napkin with:
- Grid dimensions: 115×86 (9,890 cells)
- City area: 95×66 from offset (10,10) to (104,75)
- Entity caps: vehicles 80, pedestrians 200, boats 20, fillers 200
- New corrections entry about this grid shrink

**Step 4: Run build to catch any import/type errors**

Run: `npm run build`

Expected: Build succeeds with no errors.

**Step 5: Commit**

```bash
git add .claude/napkin.md src/components/CityCanvas.jsx src/city/VehicleRoutes.js src/city/ShippingLanes.js
git commit -m "chore: update grid references and napkin for 115x86 grid"
```

---

## Task 6: Final Verification

**Step 1: Full visual check**

Run: `npm run dev`

Check all of these:
- [ ] City renders without errors
- [ ] Vehicle headlights/taillights point in direction of travel
- [ ] Water animation ripples without buffer rebuilds
- [ ] Lamp sprites visible (pixel art, not procedural rectangles)
- [ ] Lamp glow subtle at night, invisible during day
- [ ] All sponsor buildings visible
- [ ] City feels dense (no large empty gaps)
- [ ] Zoom in/out works smoothly
- [ ] Hover tooltips work on buildings
- [ ] No console errors

**Step 2: Performance check**

In browser devtools, check frame timing:
- Target: consistent 30fps (33ms frames)
- Before: likely ~50-60ms frames (laggy)
- After: should be ~25-35ms frames

**Step 3: Build check**

Run: `npm run build`
Expected: Clean build, no errors.

**Step 4: Final commit if any cleanup needed**

```bash
git add -A
git commit -m "polish: final verification pass for perf and visual polish"
```
