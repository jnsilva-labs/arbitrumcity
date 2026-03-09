# True Grid Overhaul — Design Document

**Date:** 2026-03-09
**Status:** Approved
**Branch:** TBD (new feature branch)

---

## Problem Statement

The current grid (95×76, TILE_W=64, TILE_H=32) is a structural lie. Buildings occupy one grid cell but are magnified 3.8×–8.5× beyond it, visually covering dozens of cells the engine doesn't know about. This mismatch causes:

1. **Ships inside the city** — boats spawn from grid cells in the bridge neighborhood with no water boundary
2. **Invisible roads** — 1-cell roads are dwarfed by 7×7-equivalent mega buildings
3. **Cars in parks, driving sideways** — L-path waypoints ignore zones; `atan2` produces wrong iso angles
4. **No real water** — water only exists as procedural fill in outskirt rings beyond the grid
5. **Impossible to plan** — the grid doesn't represent reality, so every spatial decision is a guess

## Core Insight

**Make the grid TRUE.** Buildings occupy the cells they actually cover. Roads are proportional. Water is part of the grid. The grid becomes the single source of truth — like a real city simulation.

---

## 1. The True Grid

### Dimensions

| Property | Old | New |
|----------|-----|-----|
| Grid size | 95 × 76 (7,220 cells) | 256 × 192 (~49K cells) |
| Tile size | 64 × 32px | 32 × 16px |
| Buffer fit | ~6080 × 2432px | ~8192 × 3072px |

Performance impact: negligible. The grid is computed once at startup. Runtime cost is driven by dynamic sprite count (pedestrians, vehicles, boats), which is unchanged. The pre-rendered buffers (ground + buildings) are slightly larger but well within the 8192×8192 cap.

### Cell Types

Every cell in the grid has a type:

```
EMPTY       — buildable land
OCCUPIED    — building footprint (reserved)
ROAD_LANE   — vehicle driving surface
ROAD_WALK   — pedestrian sidewalk
PLAZA       — open intersection square
WATER_DEEP  — deep ocean (boats only)
WATER_MID   — mid-depth ocean (boats only)
WATER_SHLW  — shallow water near shore (boats only)
WATER_FOAM  — surf/whitecap line at coastline
COAST_DOCK  — pier/wharf (boat docking)
COAST_SHORE — beach/rocky shore transition
ISLAND      — chain island landmass
```

### Building Footprints

Buildings occupy a rectangular block of cells, all marked `OCCUPIED`:

| Tier | Footprint | Cell Count | Who |
|------|-----------|------------|-----|
| Mega | 8×8 | 64 | Sponsors, top 2 protocols |
| Skyscraper | 6×6 | 36 | Major protocols (~14) |
| Large | 4×4 | 16 | Mid-tier protocols (~36) |
| Medium | 3×3 | 9 | Most protocols (~100) |
| Small/Filler | 2×2 | 4 | Themed neighborhood fillers |

Sprites are scaled to fit exactly within their footprint. No magnification beyond grid truth. The sprite's pixel dimensions = footprint cells × tile pixel size.

### Roads

| Type | Width | Cell Layout | Purpose |
|------|-------|-------------|---------|
| Arterial | 3 cells | ROAD_WALK \| ROAD_LANE \| ROAD_WALK | Major boulevards between neighborhoods |
| Collector | 2 cells | ROAD_WALK \| ROAD_LANE | Local neighborhood streets |
| Plaza | 4×4 cells | All PLAZA | Open squares at major arterial intersections |

Roads are reserved during grid initialization — no building can be placed on road cells. Arterials separate neighborhoods. Collectors subdivide large neighborhoods internally.

### Zone Layout (256×192 grid)

```
+--------------------------------------------------+
|              WATER (12-15 cells deep)             |
|    [BASE]                            [ETH]        |
|         +------------------------------+          |
|         | COAST (2 cells)              |          |
|  WATER  |   +------------------------+  | WATER  |
|         |   |                        |  |         |
|         |   |    CITY ISLAND         |  |         |
|         |   |    (~220 × 164)        |  |         |
|         |   |    15 neighborhoods    |  |         |
|         |   |    roads + plazas      |  |         |
|         |   |                        |  |         |
|         |   +------------------------+  |         |
|         | COAST        [DOCK/HARBOR]   |          |
|         +------------------------------+          |
|    [POLY]                            [OP]         |
|              WATER (12-15 cells deep)             |
+--------------------------------------------------+
```

The city island interior (~220×164) is slightly larger than the old effective building area, accounting for wider roads and plazas.

---

## 2. Movement Systems

### Vehicles — Fixed Route Loops

**Replace L-path waypoint generation with pre-defined circular routes.**

6-8 named circuits, each a closed loop of grid waypoints along `ROAD_LANE` cells:

| Route | Path |
|-------|------|
| Downtown Loop | Financial core arterials, tight rectangle |
| Harbor Circuit | Waterfront boulevard → bridge district → back |
| Entertainment Ring | Outer neighborhood loop, scenic route |
| DeFi Corridor | North-south arterial through lending/dex districts |
| Tech Beltway | Infrastructure → options → derivatives loop |
| Commerce Route | RWA → stablecoin → payments arterials |

**Behavior:**
- Cars spawn at a random point on a random route
- Follow the loop forward endlessly — never backwards
- At shared intersections (where two routes cross), 30% chance to switch routes
- District personality still controls vehicle type, color, speed
- Direction is pre-computed per route segment — no `atan2` in iso space
- Cars ONLY exist on `ROAD_LANE` cells (grid-enforced)

**Orientation:**
Each route segment has a known direction (N, NE, E, SE, S, SW, W, NW). The car sprite index is looked up from the segment, not computed from velocity. Eliminates all iso-angle bugs.

### Boats — Shipping Lanes + Dock Zone

**Dock zone:** ~6×8 cluster of `COAST_DOCK` + `WATER_SHLW` cells adjacent to bridge district. Boats spawn here and drift slowly until dispatched.

**4 shipping lanes** — fixed waypoint paths through water cells:

| Lane | Direction | Destination |
|------|-----------|-------------|
| ETH Lane | Dock → NE ocean → ETH island | Ethereum |
| BASE Lane | Dock → NW ocean → BASE island | Base |
| OP Lane | Dock → SE ocean → OP island | Optimism |
| POLY Lane | Dock → SW ocean → POLY island | Polygon |

Each lane is 4-5 waypoints through `WATER_*` cells. Boats follow outbound, dock at island (`ISLAND` cells), timer, return on same lane.

**Key constraint:** Boats can ONLY exist on `WATER_*`, `COAST_DOCK`, or `ISLAND` cells. Grid-enforced — no boat can ever appear inside the city.

### Pedestrians — Sidewalk Walking

Mostly unchanged, but improved by the true grid:

- Pedestrians spawn at a building, walk to nearest `ROAD_WALK` cell
- Follow `ROAD_WALK` cells (sidewalks) to destination
- Exit `ROAD_WALK` to destination building
- On 3-cell arterials: pedestrians on outer `ROAD_WALK` cells, vehicles on center `ROAD_LANE`
- On 2-cell collectors: pedestrian on `ROAD_WALK`, vehicle on `ROAD_LANE`

Natural separation — pedestrians and cars never occupy the same cells.

---

## 3. Water & Islands (PixelLab Assets)

### Water Tiles

All water rendered with PixelLab-generated isometric pixel art tiles, consistent with the city's art style.

**Base water tiles — 3-4 depth variants:**

| Variant | Use | Visual |
|---------|-----|--------|
| Shallow | `WATER_SHLW` near coastline | Lighter blue-green, hint of seafloor |
| Mid-depth | `WATER_MID` middle band | Medium ocean blue |
| Deep | `WATER_DEEP` outer edge | Dark navy |
| Foam/surf | `WATER_FOAM` coastline edge | White-capped, foamy |

**Animation:** 3-4 frames per water variant, cycled at ~4fps (every 8 game frames). Frame offset staggered by cell position (`(gx * 3 + gy * 7) % frameCount`) so the ocean doesn't pulse in sync — creates natural ripple movement.

### Coastline Tiles

| Tile | Use | Location |
|------|-----|----------|
| Dock/pier | `COAST_DOCK` | Bridge district harbor |
| Stone wharf | `COAST_DOCK` | Other dock areas |
| Sandy beach | `COAST_SHORE` | South/east edges |
| Rocky shore | `COAST_SHORE` | North/west edges |

Transitions visually between ground tiles and water tiles.

### Chain Islands (PixelLab Sprites)

Each island is a unique PixelLab-generated sprite (~4×4 cells) with the chain's color identity:

| Island | Color | Visual Theme |
|--------|-------|-------------|
| ETH | Blue-gray | Rocky island, lighthouse |
| BASE | Dark blue | Modern dock structure |
| OP | Red/warm | Volcanic, warm-toned |
| POLY | Purple | Crystalline formation |

Each island includes a dock cell where boats arrive and depart.

### Rendering Architecture

Water tiles are part of the **ground buffer** (Layer 0) — pre-rendered once, same as land tiles. Water animation frames are cycled by swapping the relevant tile frames in the buffer at 4fps (much cheaper than re-rendering).

Boats render in the **dynamic layer** (Layer 2) on top of the water ground buffer. Clean separation, same as buildings on land.

---

## 4. Migration Path

### What Changes

| System | Current | New |
|--------|---------|-----|
| Grid dimensions | 95×76, TILE 64×32 | 256×192, TILE 32×16 |
| Building placement | 1 cell + magnification | N×N cell footprint |
| Road definition | 1-cell rows/cols | 2-3 cell typed corridors |
| Vehicle movement | Random L-path waypoints | Fixed route loops |
| Vehicle orientation | `atan2` computed | Pre-computed per route segment |
| Boat spawning | Bridge neighborhood grid cells | Dock zone water cells |
| Boat movement | Free-roam to off-grid islands | Shipping lanes through water cells |
| Boat bounds | None (can go anywhere) | Grid-enforced water cells only |
| Water rendering | Procedural outskirt fill | PixelLab isometric tiles with animation |
| Chain islands | Off-grid coordinates | Grid cells in ocean band corners |

### What Stays

- 15 neighborhoods with geographic logic
- District personality system
- All protocol sprites and assignments
- Data pipeline (Alchemy, CoinGecko, Dune)
- HUD, events, effects systems
- Day/night cycle
- Building activity glow
- A+B hybrid rendering (ground buffer + building buffer + dynamic layer)

### Key Files Affected

| File | Change Scope |
|------|-------------|
| `CityEngine.js` | Major — grid init, placement, roads, vehicles, boats, pedestrians |
| `CityCanvas.jsx` | Major — ground rendering, vehicle/boat/ped rendering, camera |
| `DayNightSystem.js` | Minor — unchanged logic, just new grid coords |
| `StreetLamps.js` | Moderate — lamp positions on new road cells |
| `DistrictPersonality.js` | Minor — personality data unchanged, just reference new routes |
| `MapLegend.jsx` | None |

---

## 5. Success Criteria

1. No ship/boat ever appears inside the city grid — water cells only
2. Roads are clearly visible at default zoom — proportional to buildings
3. Cars drive forward along defined routes, never in parks or backwards
4. Car sprites face their travel direction correctly in isometric space
5. Pedestrians walk on sidewalks, separate from vehicle lanes
6. Water surrounds the city with animated PixelLab tiles
7. Chain islands are visible at ocean corners with unique art
8. Performance: 30fps maintained, startup < 2 seconds
9. All existing features (data effects, day/night, HUD) work unchanged
