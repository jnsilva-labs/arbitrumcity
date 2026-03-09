# True Grid Overhaul — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the magnification-based grid with a true spatial grid (256×192) where buildings occupy real cell footprints, roads are properly proportioned, water surrounds the city, and movement systems are grid-enforced.

**Architecture:** Incremental replacement — each task builds on the previous and leaves the app in a buildable state. The grid foundation comes first, then rendering, then movement systems, then PixelLab assets. Old code is removed as new code proves correct.

**Tech Stack:** Vite + React 19 + p5.js 2.2.2, PixelLab MCP for asset generation. No test framework — verification via `npm run build` + visual preview.

**Design Doc:** `docs/plans/2026-03-09-true-grid-overhaul-design.md`

---

## Phase 1: Grid Foundation

### Task 1: New Grid Constants & Cell Types

**Files:**
- Modify: `src/city/CityEngine.js:1-200`

**Step 1: Replace grid constants**

Change the core dimensions at the top of CityEngine.js:

```javascript
// OLD (lines 7-8):
export const GRID_COLS = 95;
export const GRID_ROWS = 76;

// NEW:
export const GRID_COLS = 256;
export const GRID_ROWS = 192;
```

```javascript
// OLD (lines 122-123):
export const TILE_W = 64;
export const TILE_H = 32;

// NEW:
export const TILE_W = 32;
export const TILE_H = 16;
```

**Step 2: Add cell type enum**

Add after the grid constants:

```javascript
export const CELL = {
  EMPTY:       0,   // buildable land
  OCCUPIED:    1,   // building footprint
  ROAD_LANE:   2,   // vehicle driving surface
  ROAD_WALK:   3,   // pedestrian sidewalk
  PLAZA:       4,   // open intersection square
  WATER_DEEP:  5,   // deep ocean (boats only)
  WATER_MID:   6,   // mid-depth ocean
  WATER_SHLW:  7,   // shallow water near shore
  WATER_FOAM:  8,   // surf/whitecap at coastline
  COAST_DOCK:  9,   // pier/wharf (boat docking)
  COAST_SHORE: 10,  // beach/rocky shore transition
  ISLAND:      11,  // chain island landmass
};

// Cell type queries
export function isWaterCell(type) {
  return type >= CELL.WATER_DEEP && type <= CELL.WATER_FOAM;
}
export function isRoadCellType(type) {
  return type === CELL.ROAD_LANE || type === CELL.ROAD_WALK || type === CELL.PLAZA;
}
export function isLandCell(type) {
  return type === CELL.EMPTY || type === CELL.OCCUPIED;
}
```

**Step 3: Replace grid array structure**

The grid changes from `null | building` to a typed `Uint8Array`:

```javascript
// OLD: let grid = new Array(GRID_COLS * GRID_ROWS).fill(null);
// NEW:
let grid = new Uint8Array(GRID_COLS * GRID_ROWS); // all CELL.EMPTY (0)

export function getCellType(gx, gy) {
  if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return CELL.WATER_DEEP;
  return grid[gy * GRID_COLS + gx];
}

export function setCellType(gx, gy, type) {
  if (gx < 0 || gx >= GRID_COLS || gy < 0 || gy >= GRID_ROWS) return;
  grid[gy * GRID_COLS + gx] = type;
}

export function setCellBlock(x1, y1, x2, y2, type) {
  for (let gy = y1; gy <= y2; gy++) {
    for (let gx = x1; gx <= x2; gx++) {
      setCellType(gx, gy, type);
    }
  }
}
```

**Step 4: Update SIZE_TIERS — footprint only, no magnification**

```javascript
// OLD (lines 140-146):
export const SIZE_TIERS = {
  tiny:       { spriteScale: 4.5, gridFootprint: [1, 1] },
  medium:     { spriteScale: 5.0, gridFootprint: [3, 3] },
  ...
};

// NEW: Footprint IS the scale. No spriteScale needed.
export const SIZE_TIERS = {
  small:      { footprint: 2 },   // 2×2 cells = 64×32 iso px
  medium:     { footprint: 3 },   // 3×3 cells = 96×48 iso px
  large:      { footprint: 4 },   // 4×4 cells = 128×64 iso px
  skyscraper: { footprint: 6 },   // 6×6 cells = 192×96 iso px
  mega:       { footprint: 8 },   // 8×8 cells = 256×128 iso px
};
```

**Step 5: Build and verify**

Run: `npm run build`
Expected: Build succeeds (many runtime errors expected but build should compile)

**Step 6: Commit**

```bash
git add src/city/CityEngine.js
git commit -m "feat(grid): new 256×192 grid with cell types and true footprints"
```

---

### Task 2: Zone Layout — Water, Coast, City Island

**Files:**
- Modify: `src/city/CityEngine.js`

**Step 1: Define zone boundaries**

Add zone constants after CELL enum:

```javascript
// Zone layout — the city is an island in an ocean
export const WATER_DEPTH = 14;        // cells of ocean on each side
export const COAST_DEPTH = 2;         // coastline transition cells
export const CITY_ORIGIN_X = WATER_DEPTH + COAST_DEPTH;  // 16
export const CITY_ORIGIN_Y = WATER_DEPTH + COAST_DEPTH;  // 16
export const CITY_COLS = GRID_COLS - 2 * (WATER_DEPTH + COAST_DEPTH);  // 224
export const CITY_ROWS = GRID_ROWS - 2 * (WATER_DEPTH + COAST_DEPTH);  // 160

// Helpers to convert city-local coords to grid coords
export function cityToGrid(cx, cy) {
  return { gx: cx + CITY_ORIGIN_X, gy: cy + CITY_ORIGIN_Y };
}
export function gridToCity(gx, gy) {
  return { cx: gx - CITY_ORIGIN_X, cy: gy - CITY_ORIGIN_Y };
}
export function isInCity(gx, gy) {
  return gx >= CITY_ORIGIN_X && gx < CITY_ORIGIN_X + CITY_COLS &&
         gy >= CITY_ORIGIN_Y && gy < CITY_ORIGIN_Y + CITY_ROWS;
}
```

**Step 2: Create `initZones()` function**

```javascript
function initZones() {
  // Fill entire grid with water depth based on distance from shore
  for (let gy = 0; gy < GRID_ROWS; gy++) {
    for (let gx = 0; gx < GRID_COLS; gx++) {
      const distFromEdgeX = Math.min(gx, GRID_COLS - 1 - gx);
      const distFromEdgeY = Math.min(gy, GRID_ROWS - 1 - gy);
      const distFromEdge = Math.min(distFromEdgeX, distFromEdgeY);

      if (distFromEdge < WATER_DEPTH - 2) {
        setCellType(gx, gy, CELL.WATER_DEEP);
      } else if (distFromEdge < WATER_DEPTH) {
        setCellType(gx, gy, CELL.WATER_MID);
      } else if (distFromEdge < WATER_DEPTH + 1) {
        setCellType(gx, gy, CELL.WATER_FOAM);
      } else if (distFromEdge < WATER_DEPTH + COAST_DEPTH) {
        setCellType(gx, gy, CELL.COAST_SHORE);
      } else {
        setCellType(gx, gy, CELL.EMPTY); // city land
      }
    }
  }

  // Place dock zone near bridge district (south coast)
  // Bridge district is at the south edge of the city island
  const dockCenterX = CITY_ORIGIN_X + Math.floor(CITY_COLS * 0.3);
  const dockY = CITY_ORIGIN_Y + CITY_ROWS; // just below city
  for (let dy = 0; dy < 3; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      setCellType(dockCenterX + dx, dockY + dy, CELL.COAST_DOCK);
    }
  }
}
```

**Step 3: Place chain islands in ocean corners**

```javascript
// Chain island positions (4×4 cell blocks in ocean corners)
export const CHAIN_ISLANDS = [
  { chain: 'ETH',  color: [100, 120, 255], gx: GRID_COLS - 8,  gy: 4,             label: 'Ethereum' },
  { chain: 'BASE', color: [0, 82, 255],    gx: 4,              gy: 4,             label: 'Base' },
  { chain: 'OP',   color: [255, 4, 32],    gx: GRID_COLS - 8,  gy: GRID_ROWS - 8, label: 'Optimism' },
  { chain: 'POLY', color: [130, 71, 229],  gx: 4,              gy: GRID_ROWS - 8, label: 'Polygon' },
];

function placeChainIslands() {
  for (const island of CHAIN_ISLANDS) {
    setCellBlock(island.gx, island.gy, island.gx + 3, island.gy + 3, CELL.ISLAND);
    // Add dock cell on the side facing the city
    const dockX = island.gx < GRID_COLS / 2 ? island.gx + 4 : island.gx - 1;
    const dockY = island.gy + 1;
    setCellType(dockX, dockY, CELL.COAST_DOCK);
  }
}
```

**Step 4: Call from initCity()**

Add `initZones()` and `placeChainIslands()` as the first operations in `initCity()`, before road computation or building placement.

**Step 5: Build and verify**

Run: `npm run build`

**Step 6: Commit**

```bash
git commit -m "feat(grid): zone layout — water band, coastline, dock zone, chain islands"
```

---

### Task 3: Remap Neighborhoods to New Grid

**Files:**
- Modify: `src/city/CityEngine.js:375-412` (NEIGHBORHOODS array)

**Step 1: Remap neighborhood bounds**

The old 95×76 grid maps to the city island area (224×160) within the 256×192 grid. Each neighborhood's bounds need to be scaled up proportionally and offset by CITY_ORIGIN.

```javascript
// Scale factor: old grid → new city island
// X: 95 → 224 = ~2.36x
// Y: 76 → 160 = ~2.10x

// Apply this scaling to each neighborhood's bounds:
// new_x1 = CITY_ORIGIN_X + floor(old_x1 * CITY_COLS / 95)
// new_y1 = CITY_ORIGIN_Y + floor(old_y1 * CITY_ROWS / 76)
// new_x2 = CITY_ORIGIN_X + floor((old_x2 + 1) * CITY_COLS / 95) - 1
// new_y2 = CITY_ORIGIN_Y + floor((old_y2 + 1) * CITY_ROWS / 76) - 1
```

Rewrite the NEIGHBORHOODS array with scaled bounds. Maintain the same 15 districts, same geographic layout, same color/density config. Only the bounds coordinates change.

**Step 2: Update _neighborhoodGrid lookup**

The `_neighborhoodGrid` array must resize from `95*76` to `256*192`. Update initialization loop at line ~399 to use new dimensions.

**Step 3: Update sponsor hardcoded positions**

Scale sponsor positions proportionally:
```
// OLD → NEW (apply same scaling + CITY_ORIGIN offset)
Alchemy:    (69,19) → (~178, 56)
Dune:       (90,27) → (~229, 73)
GMX:        (39,3)  → (~108, 22)
LayerZero:  (25,15) → (~75, 47)
Robinhood:  (15,38) → (~52, 96)
Fhenix:     (69,9)  → (~178, 35)
```

Calculate exact values using the scaling formula above.

**Step 4: Update NEIGHBORHOOD_LANDMARKS**

These are computed from bounds midpoints, so they'll auto-update once bounds change.

**Step 5: Build and verify**

Run: `npm run build`

**Step 6: Commit**

```bash
git commit -m "feat(grid): remap 15 neighborhoods to 256×192 grid"
```

---

## Phase 2: Road System

### Task 4: New Road Computation with Cell Types

**Files:**
- Modify: `src/city/CityEngine.js:1609-1695` (computeRoads and its callers)

**Step 1: Rewrite computeRoads()**

Replace the old row/col Set-based road system with typed cell assignment:

```javascript
function computeRoads() {
  // Arterials: 3-cell wide corridors between neighborhoods
  // For each pair of adjacent neighborhoods, place a 3-cell arterial at the boundary
  for (const hood of NEIGHBORHOODS) {
    const b = hood.bounds;

    // Horizontal arterial at bottom edge of neighborhood
    const artY = b.y2 + 1;
    if (artY + 2 < CITY_ORIGIN_Y + CITY_ROWS) {
      for (let gx = b.x1; gx <= b.x2; gx++) {
        setCellType(gx, artY,     CELL.ROAD_WALK);  // north sidewalk
        setCellType(gx, artY + 1, CELL.ROAD_LANE);  // driving lane
        setCellType(gx, artY + 2, CELL.ROAD_WALK);  // south sidewalk
      }
    }

    // Vertical arterial at right edge of neighborhood
    const artX = b.x2 + 1;
    if (artX + 2 < CITY_ORIGIN_X + CITY_COLS) {
      for (let gy = b.y1; gy <= b.y2; gy++) {
        setCellType(artX,     gy, CELL.ROAD_WALK);  // west sidewalk
        setCellType(artX + 1, gy, CELL.ROAD_LANE);  // driving lane
        setCellType(artX + 2, gy, CELL.ROAD_WALK);  // east sidewalk
      }
    }
  }

  // Collectors: 2-cell wide streets within large neighborhoods
  for (const hood of NEIGHBORHOODS) {
    const b = hood.bounds;
    const width = b.x2 - b.x1;
    const height = b.y2 - b.y1;

    // Horizontal collector at midpoint (if neighborhood tall enough)
    if (height > 30) {
      const collY = Math.floor((b.y1 + b.y2) / 2);
      for (let gx = b.x1; gx <= b.x2; gx++) {
        setCellType(gx, collY,     CELL.ROAD_WALK);
        setCellType(gx, collY + 1, CELL.ROAD_LANE);
      }
    }

    // Vertical collector at midpoint (if neighborhood wide enough)
    if (width > 30) {
      const collX = Math.floor((b.x1 + b.x2) / 2);
      for (let gy = b.y1; gy <= b.y2; gy++) {
        setCellType(collX,     gy, CELL.ROAD_WALK);
        setCellType(collX + 1, gy, CELL.ROAD_LANE);
      }
    }
  }

  // Plazas: 4×4 at major arterial intersections
  // Find all points where horizontal and vertical arterials cross
  // Mark 4×4 block centered on intersection as CELL.PLAZA
}
```

**Step 2: Update isRoadCell() and friends**

```javascript
// Replace old Set-based checks with cell type queries:
export function isRoadCell(gx, gy) {
  const type = getCellType(gx, gy);
  return type === CELL.ROAD_LANE || type === CELL.ROAD_WALK || type === CELL.PLAZA;
}

export function isArterialCell(gx, gy) {
  // An arterial is a 3-wide road — check if this cell is ROAD_LANE
  // flanked by ROAD_WALK on both sides
  return getCellType(gx, gy) === CELL.ROAD_LANE;
}

export function isSidewalkCell(gx, gy) {
  return getCellType(gx, gy) === CELL.ROAD_WALK;
}
```

**Step 3: Remove old ROAD_ROWS/ROAD_COLS Sets and ROAD_ROW_ARR/ROAD_COL_ARR arrays**

These are no longer needed — cell types replace them. Remove all references and exports. Vehicle spawning will use route loops instead (Task 8).

**Step 4: Build and verify**

Run: `npm run build`

**Step 5: Commit**

```bash
git commit -m "feat(grid): typed road system — 3-cell arterials, 2-cell collectors, plazas"
```

---

## Phase 3: Building Placement

### Task 5: Footprint-Based Building Placement

**Files:**
- Modify: `src/city/CityEngine.js:1869-2150` (initCity placement engine)

**Step 1: Rewrite isFootprintClear() for new grid**

```javascript
export function isFootprintClear(gx, gy, tier) {
  const fp = SIZE_TIERS[tier].footprint;
  const half = Math.floor(fp / 2);
  for (let dy = -half; dy < fp - half; dy++) {
    for (let dx = -half; dx < fp - half; dx++) {
      const type = getCellType(gx + dx, gy + dy);
      if (type !== CELL.EMPTY) return false;
    }
  }
  return true;
}
```

**Step 2: Rewrite markFootprint()**

```javascript
export function markFootprint(gx, gy, tier) {
  const fp = SIZE_TIERS[tier].footprint;
  const half = Math.floor(fp / 2);
  for (let dy = -half; dy < fp - half; dy++) {
    for (let dx = -half; dx < fp - half; dx++) {
      setCellType(gx + dx, gy + dy, CELL.OCCUPIED);
    }
  }
}
```

**Step 3: Update initCity() placement loop**

The placement loop logic stays the same (sponsors first, then by tier rank), but:
- Use `isFootprintClear()` with new cell-type checks
- Use `markFootprint()` to mark cells as OCCUPIED
- Remove all `spriteScale` references — sprites will be sized by footprint in rendering
- Keep `findSpacedCell()` logic but adapt spacing to new grid density

**Step 4: Remove _buildingTerritory system**

The old territory buffer system is replaced by the cell type grid — an OCCUPIED cell IS the territory.

**Step 5: Build and verify**

Run: `npm run build`

**Step 6: Commit**

```bash
git commit -m "feat(grid): footprint-based building placement on typed cell grid"
```

---

## Phase 4: Rendering

### Task 6: Ground Buffer with Cell Types

**Files:**
- Modify: `src/components/CityCanvas.jsx:1584-2085` (renderGroundToBuffer)

**Step 1: Rewrite renderGroundToBuffer()**

Replace the old neighborhood-color + road-check rendering with cell-type-driven rendering:

```javascript
function renderGroundToBuffer() {
  const pg = groundBufferRef.current;
  if (!pg) return;

  const { cols, rows } = getGridSize();

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const pos = worldToScreen(gx, gy);
      const type = getCellType(gx, gy);
      const checker = (gx + gy) % 2 === 0;

      let fillColor;
      switch (type) {
        case CELL.WATER_DEEP:
          fillColor = checker ? [8, 18, 45, 200] : [6, 15, 40, 200];
          break;
        case CELL.WATER_MID:
          fillColor = checker ? [12, 28, 58, 190] : [10, 24, 52, 190];
          break;
        case CELL.WATER_SHLW:
          fillColor = checker ? [20, 45, 75, 180] : [16, 38, 65, 180];
          break;
        case CELL.WATER_FOAM:
          fillColor = checker ? [40, 70, 100, 170] : [35, 62, 90, 170];
          break;
        case CELL.COAST_DOCK:
          fillColor = [80, 60, 40, 220]; // wood pier
          break;
        case CELL.COAST_SHORE:
          fillColor = [140, 130, 100, 200]; // sandy
          break;
        case CELL.ISLAND:
          // Use chain island color
          fillColor = getIslandColor(gx, gy) || [80, 100, 80, 220];
          break;
        case CELL.ROAD_LANE:
          fillColor = [26, 26, 46, 215]; // dark road
          break;
        case CELL.ROAD_WALK:
          fillColor = [45, 45, 70, 200]; // lighter sidewalk
          break;
        case CELL.PLAZA:
          fillColor = checker ? [55, 55, 80, 200] : [50, 50, 75, 200];
          break;
        case CELL.OCCUPIED:
        case CELL.EMPTY:
        default: {
          // Use neighborhood color
          const hood = getNeighborhoodForCell(gx, gy);
          if (hood) {
            const sc = NEIGHBORHOOD_STYLES[hood.id] || { r: 20, g: 20, b: 30 };
            fillColor = checker
              ? [sc.r, sc.g, sc.b, 180]
              : [sc.r + 5, sc.g + 5, sc.b + 5, 180];
          } else {
            fillColor = [15, 15, 25, 180];
          }
          break;
        }
      }

      drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H, fillColor);
    }
  }
}
```

**Step 2: Add road markings for ROAD_LANE cells**

After drawing all tiles, add center lane markings on ROAD_LANE cells:

```javascript
// Dashed center line on road lanes
for (let gy = 0; gy < rows; gy++) {
  for (let gx = 0; gx < cols; gx++) {
    if (getCellType(gx, gy) === CELL.ROAD_LANE && (gx + gy) % 4 < 2) {
      const pos = worldToScreen(gx, gy);
      pg.stroke(80, 80, 100, 120);
      pg.strokeWeight(1);
      pg.line(pos.x - 4, pos.y, pos.x + 4, pos.y);
    }
  }
}
```

**Step 3: Import new exports from CityEngine**

Add `CELL, getCellType, CHAIN_ISLANDS, CITY_ORIGIN_X, CITY_ORIGIN_Y` to imports.

**Step 4: Build and verify**

Run: `npm run build`
Visual check: The ground should show water (dark blue), coastline, road corridors, and neighborhood-colored land.

**Step 5: Commit**

```bash
git commit -m "feat(render): cell-type-driven ground buffer with water, roads, coast"
```

---

### Task 7: Building Rendering with True Footprints

**Files:**
- Modify: `src/components/CityCanvas.jsx:2088-2200` (renderBuildingsToBuffer)

**Step 1: Update sprite scaling to match footprint**

```javascript
function renderBuildingsToBuffer() {
  const bg = buildingBufferRef.current;
  if (!bg) return;

  const buildings = getBuildings();
  const sorted = [...buildings].sort((a, b) => {
    const ay = a.gridY - a.gridX;
    const by = b.gridY - b.gridX;
    return ay !== by ? ay - by : a.gridX - b.gridX;
  });

  for (const building of sorted) {
    const pos = worldToScreen(building.gridX, building.gridY);
    const tier = SIZE_TIERS[building.sizeTier || 'medium'];
    const fp = tier.footprint;

    // Sprite fits exactly within footprint
    // Footprint width in pixels: fp * TILE_W (isometric width)
    // Footprint height in pixels: fp * TILE_H + building visual height
    const footprintWidthPx = fp * TILE_W;
    const footprintHeightPx = fp * TILE_H;

    const sprite = getSprite(building.sprite);
    if (sprite) {
      // Scale sprite to fit footprint width exactly
      const scale = footprintWidthPx / sprite.width;
      const drawW = sprite.width * scale;
      const drawH = sprite.height * scale;
      // Anchor at bottom-center of footprint
      bg.image(sprite, pos.x - drawW / 2, pos.y - drawH + footprintHeightPx / 2, drawW, drawH);
    } else {
      // Procedural fallback
      const bh = fp * 20; // building height proportional to footprint
      drawIsoBox(bg, pos.x, pos.y, bh, ...);
    }
  }
}
```

**Step 2: Update camera center for new grid**

```javascript
// OLD:
const gridCenterGX = 47;
const gridCenterGY = 38;

// NEW: center of the full 256×192 grid
const gridCenterGX = Math.floor(GRID_COLS / 2);  // 128
const gridCenterGY = Math.floor(GRID_ROWS / 2);  // 96
```

**Step 3: Update worldBoundsRef computation**

The world bounds for viewport culling need to account for the larger grid. Update the calculation at lines ~2310-2314 to use the new GRID_COLS/GRID_ROWS.

**Step 4: Build and verify visually**

Run: `npm run build`
Start dev server: `npm run dev`
Visual check: Buildings should appear at correct proportional sizes within the grid. Mega buildings should be visibly larger than medium ones, but not absurdly so.

**Step 5: Commit**

```bash
git commit -m "feat(render): buildings scaled to true grid footprint, updated camera"
```

---

## Phase 5: PixelLab Assets

### Task 8: Generate Water Tiles

**Files:**
- New assets in: `public/assets/water/`

**Step 1: Generate water tiles via PixelLab**

Use `mcp__pixellab__create_isometric_tile` to create 4 water depth variants:

1. **deep_water** — "dark deep ocean water, pixel art isometric tile"
2. **mid_water** — "medium depth ocean water with subtle waves"
3. **shallow_water** — "shallow coastal water, lighter blue-green, hint of sand below"
4. **foam_water** — "ocean foam and whitecaps at coastline edge"

Parameters: `size: 32`, `tile_shape: "thin tile"`, `shading: "basic shading"`, `outline: "lineless"`

**Step 2: Generate animated frames**

For each water variant, generate 3 additional frames with slight variations (different wave positions) by using different seeds.

**Step 3: Download and save to `public/assets/water/`**

```
public/assets/water/
  deep_0.png, deep_1.png, deep_2.png, deep_3.png
  mid_0.png, mid_1.png, mid_2.png, mid_3.png
  shallow_0.png, shallow_1.png, shallow_2.png, shallow_3.png
  foam_0.png, foam_1.png, foam_2.png, foam_3.png
```

**Step 4: Commit assets**

```bash
git add public/assets/water/
git commit -m "assets: PixelLab water tiles — 4 depth variants × 4 animation frames"
```

---

### Task 9: Generate Coastline Tiles

**Files:**
- New assets in: `public/assets/coast/`

**Step 1: Generate coastline tiles via PixelLab**

1. **dock_wood** — "wooden pier dock planks, pixel art isometric"
2. **dock_stone** — "stone wharf dock, pixel art isometric"
3. **beach_sand** — "sandy beach shoreline, pixel art isometric"
4. **shore_rock** — "rocky coastline shore, pixel art isometric"

Parameters: `size: 32`, `tile_shape: "thin tile"`, `shading: "basic shading"`

**Step 2: Save to `public/assets/coast/`**

**Step 3: Commit**

```bash
git add public/assets/coast/
git commit -m "assets: PixelLab coastline tiles — dock, beach, rocky shore"
```

---

### Task 10: Generate Chain Island Sprites

**Files:**
- New assets in: `public/assets/islands/` (may replace existing)

**Step 1: Generate 4 unique island sprites via PixelLab**

Use `mcp__pixellab__create_map_object` for each:

1. **eth_island** — "small rocky island with lighthouse, blue-gray stone, pixel art isometric" (width: 128, height: 80)
2. **base_island** — "modern dock structure island, dark blue, pixel art isometric" (width: 128, height: 80)
3. **op_island** — "volcanic warm-toned island, red lava accents, pixel art isometric" (width: 128, height: 80)
4. **poly_island** — "purple crystalline island formation, pixel art isometric" (width: 128, height: 80)

**Step 2: Save to `public/assets/islands/`**

**Step 3: Commit**

```bash
git add public/assets/islands/
git commit -m "assets: PixelLab chain island sprites — ETH, BASE, OP, POLY"
```

---

### Task 11: Integrate Water Tile Rendering

**Files:**
- Modify: `src/components/CityCanvas.jsx` (renderGroundToBuffer, sprite loading)

**Step 1: Load water tile sprites in setup()**

Add water tile paths to the sprite loading system. Load all 16 frames (4 variants × 4 frames).

**Step 2: Replace procedural water in renderGroundToBuffer()**

For water cells, draw the PixelLab tile sprite instead of a colored diamond:

```javascript
case CELL.WATER_DEEP: {
  const frameIdx = (gx * 3 + gy * 7) % 4; // staggered frame
  const sprite = getSprite(`water/deep_${frameIdx}`);
  if (sprite) {
    pg.image(sprite, pos.x - TILE_W/2, pos.y - TILE_H/2, TILE_W, TILE_H);
  } else {
    drawIsoDiamond(pg, pos.x, pos.y, TILE_W, TILE_H, [8, 18, 45, 200]);
  }
  break;
}
```

**Step 3: Add water animation cycling**

In the draw() loop, every 8 frames, increment a `waterFrameOffset` counter. Re-render water cells in the ground buffer with the new frame offset. Only re-render the water portion, not the entire ground.

Alternative (simpler): redraw the full ground buffer every 8 frames (since it's pre-rendered, this is cheap at 4fps).

**Step 4: Render chain island sprites**

For CELL.ISLAND cells, draw the corresponding island sprite (positioned at the island's anchor cell).

**Step 5: Build and verify visually**

Run: `npm run dev`
Visual check: Ocean should show animated pixel art water tiles. Islands at corners with unique sprites.

**Step 6: Commit**

```bash
git commit -m "feat(render): PixelLab water tiles with animation + chain island sprites"
```

---

## Phase 6: Vehicle Route Loops

### Task 12: Define Vehicle Routes

**Files:**
- Create: `src/city/VehicleRoutes.js`

**Step 1: Create route definition module**

```javascript
// VehicleRoutes.js
// Each route is a closed loop of [gx, gy] waypoints along ROAD_LANE cells.
// Direction per segment is pre-computed.

import { CITY_ORIGIN_X, CITY_ORIGIN_Y, CITY_COLS, CITY_ROWS, getCellType, CELL, worldToScreen } from './CityEngine';

// Direction enum for 8-way isometric
export const DIR = {
  N: 0, NE: 1, E: 2, SE: 3, S: 4, SW: 5, W: 6, NW: 7
};

// Compute direction from one grid cell to the next
function computeDirection(fromGx, fromGy, toGx, toGy) {
  const dx = Math.sign(toGx - fromGx);
  const dy = Math.sign(toGy - fromGy);
  if (dx === 0 && dy === -1) return DIR.N;
  if (dx === 1 && dy === -1) return DIR.NE;
  if (dx === 1 && dy === 0)  return DIR.E;
  if (dx === 1 && dy === 1)  return DIR.SE;
  if (dx === 0 && dy === 1)  return DIR.S;
  if (dx === -1 && dy === 1) return DIR.SW;
  if (dx === -1 && dy === 0) return DIR.W;
  if (dx === -1 && dy === -1) return DIR.NW;
  return DIR.S; // fallback
}

// Build a route from a sequence of grid waypoints
// Interpolates between waypoints cell-by-cell along road lanes
export function buildRoute(name, waypointGridCoords) {
  const cells = [];
  for (let i = 0; i < waypointGridCoords.length; i++) {
    const from = waypointGridCoords[i];
    const to = waypointGridCoords[(i + 1) % waypointGridCoords.length];
    // Interpolate from → to along grid cells
    const steps = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
    for (let s = 0; s < steps; s++) {
      const gx = Math.round(from[0] + (to[0] - from[0]) * s / steps);
      const gy = Math.round(from[1] + (to[1] - from[1]) * s / steps);
      const pos = worldToScreen(gx, gy);
      const dir = computeDirection(from[0], from[1], to[0], to[1]);
      cells.push({ gx, gy, x: pos.x, y: pos.y, dir });
    }
  }
  return { name, cells, length: cells.length };
}
```

**Step 2: Define 6-8 routes using road lane coordinates**

Routes must be defined AFTER roads are computed (road cell positions are known). Create a `computeVehicleRoutes()` function called after `computeRoads()`:

```javascript
let VEHICLE_ROUTES = [];

export function computeVehicleRoutes() {
  // Find arterial lane positions by scanning the grid
  // Build routes along those lanes
  // Routes are closed loops of ROAD_LANE cells

  VEHICLE_ROUTES = [
    buildRoute('downtown', [/* waypoints along financial core arterials */]),
    buildRoute('harbor', [/* waterfront boulevard loop */]),
    buildRoute('entertainment', [/* outer ring */]),
    buildRoute('defi-corridor', [/* N-S arterial */]),
    buildRoute('tech-beltway', [/* infra/options loop */]),
    buildRoute('commerce', [/* RWA/stablecoin arterials */]),
  ];
}

export function getVehicleRoutes() { return VEHICLE_ROUTES; }
```

The exact waypoint coordinates depend on the road positions computed in Task 4. This task will use the actual arterial positions.

**Step 3: Commit**

```bash
git add src/city/VehicleRoutes.js
git commit -m "feat(vehicles): route definition module with 6 pre-defined circuits"
```

---

### Task 13: Route-Following Vehicle System

**Files:**
- Modify: `src/city/CityEngine.js` (updateVehicles, tickVehicles)
- Modify: `src/components/CityCanvas.jsx` (vehicle rendering)

**Step 1: Rewrite updateVehicles()**

```javascript
function updateVehicles(tps) {
  const routes = getVehicleRoutes();
  if (!routes.length) return;

  const spawnCount = Math.min(Math.floor(tps / 3) + (vehicles.length < 40 ? 6 : 2), 15);

  for (let i = 0; i < spawnCount && vehicles.length < MAX_VEHICLES; i++) {
    // Pick random route
    const route = routes[Math.floor(Math.random() * routes.length)];
    // Pick random start position on the route
    const startIdx = Math.floor(Math.random() * route.cells.length);
    const cell = route.cells[startIdx];

    // Get district personality for this cell
    const hood = getNeighborhoodForCell(cell.gx, cell.gy);
    const personality = hood ? getPersonality(hood.id) : null;
    if (personality && personality.hasVehicles === false) continue;

    vehicles.push({
      routeName: route.name,
      routeIdx: startIdx,
      x: cell.x,
      y: cell.y,
      dir: cell.dir,           // pre-computed direction
      speed: (personality?.vehicleSpeed || 1.0) * (0.8 + Math.random() * 0.4),
      color: personality?.vehicleColor || [80, 80, 80],
      vehType: personality?.vehicleType || 'sedan',
      size: 8,
      spawnTime: Date.now(),
      districtId: hood?.id || 'defi',
    });
  }
}
```

**Step 2: Rewrite tickVehicles()**

```javascript
function tickVehicles() {
  const routes = getVehicleRoutes();
  const routeMap = {};
  for (const r of routes) routeMap[r.name] = r;

  for (const v of vehicles) {
    const route = routeMap[v.routeName];
    if (!route) continue;

    // Advance along route
    v.routeIdx = (v.routeIdx + 1) % route.cells.length;
    const target = route.cells[v.routeIdx];

    // Smooth interpolation toward next cell
    const dx = target.x - v.x;
    const dy = target.y - v.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist > 1) {
      v.x += (dx / dist) * v.speed * 2;
      v.y += (dy / dist) * v.speed * 2;
    } else {
      v.x = target.x;
      v.y = target.y;
    }

    // Direction comes from route, not velocity
    v.dir = target.dir;

    // 30% chance to switch route at shared intersections
    // (check if current cell exists in another route)
  }
}
```

**Step 3: Update vehicle rendering in CityCanvas.jsx**

Replace the `atan2`-based heading calculation with the pre-computed `v.dir` index:

```javascript
// OLD: const heading = Math.atan2(v.targetY - v.y, v.targetX - v.x);
// NEW: const dirIndex = v.dir; // 0-7, maps directly to sprite direction
```

Use `dirIndex` to select the sprite frame. Remove all iso-angle correction code.

**Step 4: Remove old buildVehicleWaypoints()**

Delete the function and all references to the old waypoint array on vehicle objects.

**Step 5: Build and verify**

Run: `npm run dev`
Visual check: Cars should follow road loops, face correct direction, never appear in parks.

**Step 6: Commit**

```bash
git commit -m "feat(vehicles): route-following movement with pre-computed directions"
```

---

## Phase 7: Boat Shipping Lanes

### Task 14: Shipping Lanes & Dock Zone

**Files:**
- Create: `src/city/ShippingLanes.js`
- Modify: `src/city/CityEngine.js` (updateBoats, tickBoats, spawnBoat)

**Step 1: Create ShippingLanes module**

```javascript
// ShippingLanes.js
import { CHAIN_ISLANDS, getCellType, CELL, worldToScreen, GRID_COLS, GRID_ROWS } from './CityEngine';

// Dock zone center (computed from grid — south coast of city)
let DOCK_ZONE = { gx: 0, gy: 0 };

// 4 shipping lanes — waypoint sequences from dock to each island
let SHIPPING_LANES = [];

export function computeShippingLanes(dockGx, dockGy) {
  DOCK_ZONE = { gx: dockGx, gy: dockGy };

  SHIPPING_LANES = CHAIN_ISLANDS.map(island => {
    const dockPos = worldToScreen(dockGx, dockGy);
    const islandPos = worldToScreen(island.gx + 2, island.gy + 2); // center of 4×4

    // Build 4-5 waypoints from dock to island through water
    const midGx = Math.round((dockGx + island.gx) / 2);
    const midGy = Math.round((dockGy + island.gy) / 2);
    const midPos = worldToScreen(midGx, midGy);

    return {
      chain: island.chain,
      label: island.label,
      color: island.color,
      waypoints: [
        { x: dockPos.x, y: dockPos.y, gx: dockGx, gy: dockGy },
        { x: midPos.x,  y: midPos.y,  gx: midGx,  gy: midGy },
        { x: islandPos.x, y: islandPos.y, gx: island.gx + 2, gy: island.gy + 2 },
      ],
    };
  });
}

export function getShippingLanes() { return SHIPPING_LANES; }
export function getDockZone() { return DOCK_ZONE; }
```

**Step 2: Rewrite spawnBoat() to use shipping lanes**

Boats spawn at the dock zone and follow a shipping lane:

```javascript
function spawnBoat(isIdle) {
  const lanes = getShippingLanes();
  const dock = getDockZone();
  const lane = lanes[Math.floor(Math.random() * lanes.length)];
  const dockPos = worldToScreen(dock.gx, dock.gy);

  // Validate spawn position is water/dock cell
  const spawnType = getCellType(dock.gx, dock.gy);
  if (!isWaterCell(spawnType) && spawnType !== CELL.COAST_DOCK) return null;

  return {
    x: dockPos.x + (Math.random() - 0.5) * 30,
    y: dockPos.y + (Math.random() - 0.5) * 20,
    lane: lane,
    waypointIdx: 0,
    returning: false,
    idle: isIdle,
    dockTimer: 0,
    speed: isIdle ? 0 : BOAT_TYPES[Math.floor(Math.random() * BOAT_TYPES.length)].speed,
    // ... other boat properties
  };
}
```

**Step 3: Rewrite tickBoats() to follow lanes**

```javascript
function tickBoats() {
  boats = boats.filter(boat => {
    if (boat.idle) return true; // idle boats stay at dock

    const wp = boat.returning
      ? boat.lane.waypoints[boat.lane.waypoints.length - 1 - boat.waypointIdx]
      : boat.lane.waypoints[boat.waypointIdx];

    if (!wp) return false; // exhausted waypoints

    const dx = wp.x - boat.x;
    const dy = wp.y - boat.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    if (dist < 10) {
      // Reached waypoint
      if (boat.waypointIdx >= boat.lane.waypoints.length - 1) {
        if (boat.returning) return false; // arrived home, despawn
        // Arrived at island — dock
        boat.dockTimer = 90 + Math.floor(Math.random() * 60);
        boat.returning = true;
        boat.waypointIdx = 0;
      } else {
        boat.waypointIdx++;
      }
    } else {
      boat.x += (dx / dist) * boat.speed * 2;
      boat.y += (dy / dist) * boat.speed * 2;
      boat.heading = Math.atan2(dy, dx);
    }

    if (boat.dockTimer > 0) {
      boat.dockTimer--;
      return true;
    }

    return true;
  });
}
```

**Step 4: Remove old DESTINATIONS array and free-roam logic**

**Step 5: Build and verify**

Run: `npm run dev`
Visual check: Boats should spawn at dock, follow lanes to islands, dock, return. No boats inside city.

**Step 6: Commit**

```bash
git commit -m "feat(boats): shipping lanes from dock zone to chain islands, water-only"
```

---

## Phase 8: Pedestrian Sidewalk Separation

### Task 15: Sidewalk-Aware Pedestrian Movement

**Files:**
- Modify: `src/city/CityEngine.js` (updatePedestrians, buildRoadPath)

**Step 1: Update findNearestRoadCell() to find ROAD_WALK cells**

```javascript
function findNearestWalkCell(gx, gy) {
  for (let r = 0; r <= 20; r++) {
    for (let dx = -r; dx <= r; dx++) {
      for (let dy = -r; dy <= r; dy++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const nx = gx + dx, ny = gy + dy;
        if (getCellType(nx, ny) === CELL.ROAD_WALK) {
          return { gx: nx, gy: ny };
        }
      }
    }
  }
  return null;
}
```

**Step 2: Update buildRoadPath() to walk on ROAD_WALK cells only**

The path should only traverse cells of type ROAD_WALK or PLAZA (never ROAD_LANE). This naturally separates pedestrians from vehicles.

**Step 3: Keep pedestrian rendering mostly unchanged**

Pedestrians already render correctly — they just need to be on the right cells.

**Step 4: Build and verify**

Run: `npm run dev`
Visual check: Pedestrians on sidewalks, vehicles on lanes, no overlap.

**Step 5: Commit**

```bash
git commit -m "feat(pedestrians): sidewalk-only pathfinding on ROAD_WALK cells"
```

---

## Phase 9: Polish & Integration

### Task 16: Update Street Lamps for New Roads

**Files:**
- Modify: `src/city/StreetLamps.js`

**Step 1: Update lamp position computation**

Lamps should be placed on ROAD_WALK cells (sidewalks) at regular intervals. Scan the grid for ROAD_WALK cells and place lamps every 8-10 cells along sidewalks.

**Step 2: Commit**

```bash
git commit -m "feat(lamps): street lamp positions on new ROAD_WALK sidewalk cells"
```

---

### Task 17: Update MapLegend & HUD References

**Files:**
- Modify: `src/components/MapLegend.jsx` (if any grid references)
- Modify: `src/components/CityNav.jsx` (if neighborhood coordinates changed)

**Step 1: Update any hardcoded grid references**

CityNav has neighborhood center coordinates for minimap navigation. Update these to the new grid.

**Step 2: Commit**

```bash
git commit -m "fix: update HUD/MapLegend grid references for 256×192"
```

---

### Task 18: Performance Verification & Final Polish

**Files:**
- All modified files

**Step 1: Build production bundle**

Run: `npm run build`
Verify: Clean build, no warnings.

**Step 2: Performance check**

Run: `npm run dev`
Verify via preview:
- 30fps maintained at default zoom
- No jank during pan/zoom
- Water animation smooth
- Vehicles follow routes correctly
- Boats stay in water
- Pedestrians on sidewalks
- All existing features (day/night, building glow, sponsor effects, HUD) work

**Step 3: Final commit**

```bash
git commit -m "chore: true grid overhaul complete — 256×192 island city"
```

---

## Dependency Graph

```
Task 1 (grid constants)
  └→ Task 2 (zone layout)
      └→ Task 3 (neighborhood remap)
          └→ Task 4 (road system)
              ├→ Task 5 (building placement)
              │   └→ Task 7 (building rendering)
              ├→ Task 6 (ground rendering)
              │   └→ Task 11 (water tile integration)
              ├→ Task 12 (route definitions)
              │   └→ Task 13 (vehicle route-following)
              ├→ Task 14 (shipping lanes)
              └→ Task 15 (pedestrian sidewalks)

Task 8-10 (PixelLab assets) — independent, can run in parallel

Task 16-18 (polish) — after all above complete
```

## Task Summary

| # | Task | Phase | Depends On | Est. Complexity |
|---|------|-------|------------|-----------------|
| 1 | Grid constants & cell types | Foundation | — | Medium |
| 2 | Zone layout (water/coast/island) | Foundation | 1 | Medium |
| 3 | Remap neighborhoods | Foundation | 2 | Medium |
| 4 | Road system with cell types | Roads | 3 | High |
| 5 | Footprint-based placement | Buildings | 4 | High |
| 6 | Ground buffer rendering | Rendering | 4 | High |
| 7 | Building rendering | Rendering | 5 | Medium |
| 8 | PixelLab water tiles | Assets | — | Low (async) |
| 9 | PixelLab coastline tiles | Assets | — | Low (async) |
| 10 | PixelLab island sprites | Assets | — | Low (async) |
| 11 | Water tile integration | Rendering | 6, 8 | Medium |
| 12 | Vehicle route definitions | Vehicles | 4 | Medium |
| 13 | Route-following vehicles | Vehicles | 12 | High |
| 14 | Shipping lanes & dock zone | Boats | 2, 4 | Medium |
| 15 | Sidewalk pedestrians | Pedestrians | 4 | Medium |
| 16 | Street lamp update | Polish | 4 | Low |
| 17 | HUD/MapLegend updates | Polish | 3 | Low |
| 18 | Performance & final polish | Polish | All | Medium |
