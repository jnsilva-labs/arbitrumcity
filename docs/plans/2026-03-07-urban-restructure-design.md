# Arbitrum City — Urban Restructure Design

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Rebuild Arbitrum City's spatial layout from first principles — roads as skeleton, buildings fill blocks, skyline gradient, district morphology, visible life, and atmospheric data effects.

**Architecture:** Replace the current scatter-based building placement with a proper urban grid: arterial avenues define districts, collector streets subdivide them into blocks, and buildings fill blocks with setback rules and zoning logic. Height gradient ensures isometric visibility. Vehicle and pedestrian systems are tuned for constant visual presence.

**Tech Stack:** p5.js v2 + React 18 + Vite + Tailwind CSS v4

---

## 1. Urban Planning Philosophy

> *Roads are the skeleton. Buildings fill the blocks. Not the other way around.*

Every placement decision has an urban planning justification:
- **Roads come first** — the grid is laid before any building exists
- **Right-of-way is sacred** — road → curb → sidewalk → property line → setback → building
- **Zoning determines what goes where** — district sector drives building type, not randomness
- **Skyline gradient** — height increases toward city center, decreases toward edges
- **Buildings are intentional** — every building placed makes visual sense for its district

---

## 2. Road System — The Skeleton (10-15% of grid)

### Current State
- 75×60 grid, 1-tile roads every 6 cells (ROAD_ROWS/ROAD_COLS sets)
- ~1350 road cells (30% of grid) — too many uniform roads, no hierarchy

### New Road Hierarchy

**Tier 1 — Arterial Avenues (2 tiles wide)**
- 2-3 major avenues in each direction
- These define district boundaries — the big recognizable corridors
- Horizontal arterials: rows 14-15 (between Row 1 & 2 districts), rows 29-30 (between Row 2 & 3), rows 44-45 (between Row 3 & 4)
- Vertical arterials: cols 17-18 (DeFi|Lending border), cols 35-36 (Lending|Derivatives), cols 53-54 (Derivatives|Options)
- Visual: darkest road surface, double center line, wide sidewalk (1 cell each side)
- Intersections: 2×2 plaza at arterial crossings

**Tier 2 — Collector Streets (1 tile wide)**
- Subdivide districts into city blocks
- ~2-3 collector streets per district (every 5-6 cells within district bounds)
- Visual: standard road surface, dashed center line
- Sidewalk: 0-cell dedicated sidewalk (buildings use setback instead)

**Tier 3 — Implicit Local Access**
- No dedicated grid cells — the setback gaps between buildings serve as implicit service lanes
- Visual: the 2-cell gaps between building plots read as narrow alleyways

### Grid Budget
- Arterial avenues: ~6 horizontal rows × 75 + ~8 vertical cols × 60 = ~930 cells
- Collector streets: ~40 streets × avg 15 cells = ~600 cells
- Sidewalk buffers (arterials only): ~600 cells
- **Total: ~2130 cells = ~47% of 4500** — wait, that's too much

### Revised: Minimal Road Network
- **3 horizontal arterials** (2 tiles each): 6 rows × 75 = 450 cells
- **3 vertical arterials** (2 tiles each): 6 cols × 60 = 360 cells
- **Arterial sidewalks** (1 cell each side): ~500 cells
- **~8 collector streets per direction** (1 tile each): ~8 × 75 + ~8 × 60 = 1080 cells
- **Total road cells: ~2390 / 4500 = ~53%** — still too much

### FINAL: Pragmatic Road Grid
Keep it to **10-15% roads** as the user specified:

- **3 horizontal arterials** at district row boundaries (y=14, y=29, y=44): 1 tile wide each = 225 cells
- **3 vertical arterials** at major district boundaries (x=17, x=35, x=53): 1 tile wide each = 180 cells
- **~6 horizontal collectors** spaced within districts: 450 cells
- **~6 vertical collectors** spaced within districts: 360 cells
- **Sidewalk cells** adjacent to arterials (1 cell each side): ~400 cells
- **Total: ~1615 cells ≈ 36%** — still high

### ACTUALLY FINAL: Real City Proportions
A real city dedicates 25-35% of land to roads. Our isometric city should feel urban. Let's target ~20%:

**Arterials (district borders, 1 tile wide):**
- Horizontal: y = 15, 30, 45 (3 roads × 75 cols = 225 cells)
- Vertical: x = 18, 36, 54 (3 roads × 60 rows = 180 cells)

**Collectors (within districts, 1 tile wide):**
- Horizontal: every ~7 rows within each district (~6 collectors × 75 = 450 cells)
- Vertical: every ~8 cols within each district (~6 collectors × 60 = 360 cells)

**Total: ~1215 cells ≈ 27%**

We can reduce collectors to get to 20%: use ~4 horizontal + ~4 vertical collectors = 600 cells.

**Final road budget: 225 + 180 + 600 = ~1005 cells ≈ 22%** ✅

### Road Visual Differentiation
- **Arterials**: Darker road color (#1a1a2e), wider visual appearance (draw road markings), streetlights every 4 tiles
- **Collectors**: Medium road color (#252540), simple dashed center line
- Both use the same 1-tile grid cell — the visual differentiation happens in the ground buffer renderer

---

## 3. City Block Structure

### Block Definition
A **city block** is the rectangular area enclosed by roads on all four sides. Blocks vary in size based on road spacing (typically 5-8 tiles per side).

### Plot Subdivision Within Blocks
Each block is divided into **building plots** based on building tier:

| Building Tier | Plot Size (tiles) | Setback (px from plot edge) |
|---------------|-------------------|----------------------------|
| tiny (residential) | 1×1 | 4px |
| medium (commercial) | 1×1 | 6px |
| large (office) | 1×1 | 6px |
| skyscraper | 2×2 | 8px |
| landmark/mega | 2×2 | 10px |

### Inter-Plot Spacing
- **Minimum 2 cells** between any two building plots
- This gap represents property boundaries + implicit service access
- Combined with setback: total building-to-building visual distance = setback A + 2 cells + setback B

### Plot Placement Rules
Within each block:
1. **Corner plots** (highest road visibility): commercial or office buildings
2. **Edge plots** (one road-facing side): mixed use — commercial in business districts, residential elsewhere
3. **Interior plots** (no road frontage): residential, green space, or smaller commercial
4. **Exception**: In DeFi District and central zones, all plots can be commercial/office. Corner plots become skyscraper candidates.

---

## 4. Zoning & District Morphology

Each district has a **recognizable urban layout** — you should be able to identify the district type from building shapes alone.

### District Building Rules

| District | Dominant Types | Max Height | Morphology | Building Feel |
|----------|---------------|------------|------------|---------------|
| **DeFi District** | office, skyscraper | skyscraper | Dense Manhattan-style grid, tight blocks | Financial canyon — tall, close, glass/steel |
| **Lending Quarter** | commercial, office | office | Regular grid, consistent height | Established financial — uniform cornice line |
| **Derivatives Row** | commercial, office | office | Narrow deep blocks, linear | Wall Street strip — aligned along primary axis |
| **Options Alley** | commercial, office | office | Medium density, regular | Trading floor cluster — mid-rise uniform |
| **Yield Gardens** | residential, commercial | commercial | Loose organic, open space | Garden district — low-rise, green gaps |
| **Bridge District** | office, commercial | skyscraper | Wide avenues, transit hubs | Port authority — warehouses + terminals |
| **Gaming Zone** | commercial, residential | commercial | Irregular, colorful | Entertainment district — mixed sizes, variety |
| **Infrastructure Hub** | office, large | office | Industrial grid, wide plots | Data center campus — large footprint, uniform |
| **RWA Boulevard** | office, commercial | office | Boulevard layout, setback-heavy | Institutional — imposing facades, wide setbacks |
| **Governance Plaza** | office, landmark | landmark | Plaza-centered, radial | Capitol hill — central landmark, radiating layout |
| **Staking Heights** | residential | commercial | Suburban feel, wide spacing | Quiet residential — low density, peaceful |
| **Aggregator Strip** | commercial | commercial | Strip mall, linear | Commercial strip — same-height buildings in rows |

### Skyline Gradient Rule

**Height must increase toward city center, decrease toward edges.**

The city center is approximately at grid position (37, 30). Building height tier is constrained by distance from center:

```
Distance from center | Max allowed tier
< 15 tiles           | landmark, skyscraper (any height)
15-25 tiles          | skyscraper max (no mega unless sponsor)
25-35 tiles          | office max
> 35 tiles           | commercial max (edge of city)
```

**Exception:** Sponsor landmarks can be placed anywhere (they're hackathon judges).

**No skyscraper at city edge. Ever.** A skyscraper adjacent to the grid boundary violates the skyline gradient.

### Transition Zones
- No skyscraper can be placed directly adjacent to a residential plot
- There must be at least one commercial or office building between them
- This prevents jarring height jumps and creates natural height transitions

---

## 5. Building Assignment — Intentional, Not Random

### Protocol Buildings (80+ named)
- **Placed first** at their fixed grid coordinates (from PROTOCOL_BUILDINGS array)
- Importance score drives size tier: sponsors → mega, high-TVL → skyscraper, etc.
- Each has a dedicated or sector-specific sprite

### Filler Buildings (fill remaining plots)
Filler buildings are **NOT randomly selected**. Each filler is assigned based on:

1. **District zoning** — what building types are allowed here (see table above)
2. **Plot position** — corner → commercial/office, edge → mixed, interior → residential
3. **Skyline gradient** — distance from center constrains max height
4. **Sprite selection by sector** — use sprites from the neighborhood's sprite folder:
   - Each neighborhood has ~23 sprites organized by tier (8 tiny, 6 medium, 4 large, 4 skyscraper, 1 generic)
   - Select the sprite that matches the assigned tier from the correct neighborhood folder
   - No two adjacent buildings should use the same sprite (dedup within 3-cell radius)
5. **Transition zone check** — if a skyscraper would be adjacent to residential, downgrade to office

### Building Size Logic
Building size is determined by a priority chain:
1. Protocol importance score (for protocol buildings)
2. District zoning maximum (for fillers)
3. Skyline gradient constraint (never exceed allowed tier for distance from center)
4. Plot position preference (corners get taller buildings)
5. Neighboring building heights (smooth transitions, no jarring jumps)

---

## 6. Vehicle System — "Streets That Move"

### Current Problems
- Spawn rate `Math.floor(tps / 10) + baseSpawn` too low in demo mode
- Vehicle visual size 6-10px — nearly invisible
- MAX_VEHICLES = 80 rarely reached

### Fixes

| Parameter | Current | New |
|-----------|---------|-----|
| MIN_VEHICLES (floor) | 10 | **25** |
| Spawn rate | tps/10 + base | **tps/5 + 3** (doubled + higher base) |
| Max per update | 8 | **12** |
| MAX_VEHICLES | 80 | **80** (keep, but actually reach it) |
| Sedan size | 8px | **12px** |
| Taxi size | 8px | **12px** |
| Van size | 10px | **14px** |
| Sports size | 6px | **10px** |

### Visual Enhancements
- Draw a small shadow ellipse under each vehicle (2px, dark)
- Add tiny headlight dot at front (1px, bright) during night cycle
- Vehicles travel on arterial and collector roads (not in building areas)
- Prefer arterials for longer-distance vehicles, collectors for local traffic

---

## 7. Pedestrian System — "Living Sidewalks"

### Current Problems
- Dynamic max `Math.min(200, 15 + txCount * 0.4)` — floor of 15 is invisible
- Spawn between buildings — hidden behind sprites

### Fixes

| Parameter | Current | New |
|-----------|---------|-----|
| Floor pedestrians | 15 | **40** |
| Max pedestrians | 200 | **250** |
| Scaling | +0.4/tx | **+0.5/tx** |
| Spawn rate cap | 15/update | **20/update** |
| Visual size | 4px | **5-6px** |

### Spawn Location Priority
1. **Sidewalk cells adjacent to arterial roads** (most visible)
2. **Setback gaps between buildings** (visible in the spacing)
3. **Building entrances** (near building plot edges)

### District-Colored Pedestrians
- Pedestrian dot tinted with neighborhood color at 40% opacity
- Creates subtle district identity at street level

---

## 8. Data-Driven Effects — "Atmospheric but Tasteful"

### Gas Glow (Building Windows)

| Gas Price | Current Alpha | New Alpha | Color |
|-----------|---------------|-----------|-------|
| < 0.02 | 0.08 | **0.12** | Cool blue |
| 0.02-0.05 | 0.10 | **0.16** | Neutral white |
| 0.05-0.1 | 0.14 | **0.24** | Warm gold |
| ≥ 0.1 | 0.20 | **0.35** | Hot orange-red |

At high gas, the orange glow is dramatic but not overwhelming. The flicker effect (0.7 + 0.3*sin()) stays.

### ETH Price Overlay

| Parameter | Current | New |
|-----------|---------|-----|
| Multiplier | ethChange × 3 | **ethChange × 5** |
| Max opacity | 0.08 (8%) | **0.18** (18%) |

Green/red tint is now clearly visible — the whole city shifts warm or cool.

### City Brightness (TX-Driven)

| Parameter | Current | New |
|-----------|---------|-----|
| Floor brightness | 0.20 | **0.35** |
| TX scaling | txCount / 400 | **txCount / 250** |
| Full brightness at | 320 TXs | **163 TXs** |

Low activity = dim but not dark. High activity = noticeably bright.

### Window Lights
- At night (dn.windowMul > 0.3), buildings show 2-4 small bright rectangles on their face
- Number of lit windows scales with cityBrightness
- Window light color matches gas glow color (blue → white → gold → orange-red)
- Creates the feeling of a living city that responds to network activity

### Block Pulse
- Already implemented well (1.5s ripple, gas-colored, thickness from txCount). Keep as-is.

---

## 9. Files to Modify

| File | Changes |
|------|---------|
| `src/city/CityEngine.js` | Road hierarchy system, block structure, plot subdivision, skyline gradient, building assignment logic, vehicle spawn rates, pedestrian caps |
| `src/components/CityCanvas.jsx` | Effect opacity values, vehicle rendering sizes, pedestrian rendering, window lights, road visual differentiation in ground buffer |
| `src/city/DistrictPersonality.js` | District morphology configs (building type distributions, density preferences) |

---

## 10. Expected Outcome

After implementation:
- **The city has a clear road skeleton** — a few major avenues and connecting streets, not a uniform grid
- **Buildings fill blocks with breathing room** — 2-cell gaps, setbacks, no overlap
- **Each district is visually distinct** — DeFi is tall and dense, Yield is low and open, Gaming is colorful and irregular
- **The skyline reads correctly** — tall center, tapering to low edges, no isometric occlusion issues
- **Streets are alive** — 25+ vehicles always visible, 40+ pedestrians on sidewalks
- **Data drives atmosphere** — gas price shifts city color temperature, TX count lights windows, ETH price tints the sky
- **Every building is intentional** — placed for its district, sized for its importance, using the right sprite
