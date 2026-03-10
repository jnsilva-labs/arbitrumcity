# Napkin — Arbitrum City

## GOLDEN RULE: Think Like a City Planner
Every decision — placement, scale, fillers, spacing — must pass the urban planning test. Geographic logic, color coherence, themed districts, purposeful density. NOT a grid of random sprites.

---

## Current State (2026-03-10, session 11)

### Performance & Visual Polish (IMPLEMENTED — grid shrunk to 115×86)
- **Design doc:** `docs/plans/2026-03-09-perf-and-visual-polish-design.md`
- **Plan:** `docs/plans/2026-03-09-perf-and-visual-polish-plan.md`
- Grid: **115×86 (9,890 cells)**, TILE 32×16 — city area 95×66 from (10,10) to (104,75)
- Buildings: mega 8×8, skyscraper 6×6, large 4×4, medium 3×3, small 2×2
- Roads: arterials 3-cell wide (sidewalk|lane|sidewalk), collectors 2-cell (sidewalk|lane)
- Plazas: 4×4 at major intersections
- Water: 8-cell ocean band, 2-cell coastline, 4 chain islands at corners
- Vehicles: 4 route loops, direction computed from route waypoints at render time
- Boats: 4 shipping lanes to chain islands, dock zone
- Pedestrians: walk on ROAD_WALK cells (sidewalks), separated from vehicle lanes
- **Entity caps:** vehicles 80, pedestrians 200, boats 20, fillers 200
- **Lamp sprites:** baked into building buffer (zero per-frame cost), glow-only at night
- **Water animation:** static in ground buffer, dynamic overlay in Layer 2 (no buffer rebuilds)
- **Grid shrink rationale:** 128×96 had too much empty space for ~435 buildings. 115×86 is 20% smaller, tighter city.

### What's Working NOW (feat/true-grid-overhaul branch, bugs fixed)
- **~185 protocol buildings** placed across 15 neighborhoods
- Day/night cycle (EST-based, 5 phases)
- Building activity glow (dormant/active/hot)
- Street lamps, chain islands, vehicle waypoints, boat round-trips
- Map legend slide-out drawer
- **Placement order:** sponsors first → skyscrapers → large → medium → tiny
- **Road protection:** all phases check `isRoadCell()` + `findNearestValidCell()`
- **Campus buildings:** 12 _sky + 6 _mega variants near parent sponsors
- **Neighborhood aliasing:** perps→derivatives, social→governance, ai→infra

### Neighborhood Attractions (IMPLEMENTED — 2026-03-10)
- **Design doc:** `docs/plans/2026-03-10-neighborhood-attractions-design.md`
- **Plan:** `docs/plans/2026-03-10-neighborhood-attractions-plan.md`
- **68 PixelLab assets:** 15 landmarks (64px) + 38 props (32px) + 15 trees (48px)
- Each of 15 neighborhoods gets themed landmark, 2-3 props, and unique tree species
- Landmarks: 3×3 footprint, placed near neighborhood center (Phase 1.75 in initCity)
- Props: 1×1, spiral-placed near landmark
- Trees: sprite-based via `getSprite()`, replaced procedural `rect()/ellipse()/triangle()` rendering
- `NEIGHBORHOOD_ATTRACTIONS` data structure in CityEngine.js (exported)
- 68 new entries in `buildSpriteMap()` in CityCanvas.jsx
- Nature-kit neighborhoods use themed tree in existing furniture loop
- Tech/urban neighborhoods get separate tree-only pass (~12% density)

### Phased Implementation Plan
| Phase | What | Status |
|-------|------|--------|
| **1** | Protocols only — get scale right | ✅ User approved current scale |
| **2** | Neighborhood-themed fillers (tiny/medium ONLY) | ⏳ NEXT |
| **3** | Parks, trees, benches, food carts, street lamps | ✅ Neighborhood attractions done |
| **4** | Polish — pedestrians, vehicles, boats, sponsor glow | ⏳ Pending |

### PROTOCOL_TIER_MAP Distribution
- **Mega (8.5x):** 6 sponsors (Alchemy, Dune, GMX, LayerZero, Robinhood, Fhenix) + 2 top protocols
- **Skyscraper (7.6x):** ~14 protocols (Aave, Uniswap, Pendle, etc.)
- **Large (6.0x):** ~36 protocols
- **Medium (6.8x):** ~100 protocols (the majority)
- **Tiny (3.8x):** fillers only (no protocols use this tier)

### Sprite Inventory
- **468 building sprites** (protocol-specific + neighborhood generics)
- **336 character frames** (6 types × 8 directions × 7 animations)
- **6 environment objects** (bench, cherry-blossom, food-cart, oak-tree, pine-tree, street-lamp)
- **4 parks, 2 iso streetlamps**
- **68 neighborhood attractions** (15 landmarks + 38 props + 15 trees)
- Sponsor sprites: 96×128px native | Protocol sprites: 64×64px native | Landmarks: 64px | Props: 32px | Trees: 48px

---

## Scale History (DO NOT REPEAT THESE MISTAKES)

The #1 time sink has been SIZE_TIER oscillation. Here's the full history:

| Session | mega | skyscraper | large | medium | tiny | Result |
|---------|------|-----------|-------|--------|------|--------|
| Early | 10.0 | - | - | - | - | Impenetrable wall |
| Then | 3.5 | 2.5 | 2.0 | 1.5 | 1.0 | **Reference image user liked** |
| Then | 2.0 | 1.5 | 1.1 | 0.8 | 0.55 | Way too small |
| Phase 1 | 2.5 | 1.8 | 1.4 | 1.1 | 0.7 | "Very close" but sponsors too big |
| Attempt | 2.0 | 1.8 | 1.4 | 1.3 | 0.7 | "Everything miniature!" |
| 5x test | 10.0 | 9.0 | 7.0 | 8.0 | 4.5 | Too big, 15% reduction needed |
| **CURRENT** | **8.5** | **7.6** | **6.0** | **6.8** | **3.8** | **User approved** |

**LESSON:** Never make small incremental changes to scale. The user perceives zoomed-out scale very differently from the math. When in doubt, go BIG and dial back. Small multiplier changes (1.1→1.3) are invisible at zoomed-out view.

---

## Corrections
| Date | Source | What Went Wrong | What To Do Instead |
|------|--------|----------------|-------------------|
| 03-06 | self | PixelLab assets expire after ~1hr | Download immediately after generation |
| 03-06 | self | Hooks order error after HMR rewrite | Full page reload fixes stale HMR state |
| 03-06 | user | Buildings spawning each block = unnatural | Static city, activity via pedestrians/vehicles/lights |
| 03-06 | user | Side panels eat screen space | Floating transparent HUD, no side panels |
| 03-07 | self | Ethereum gas thresholds for Arbitrum | Arbitrum: low <0.03, normal 0.03-0.1, high >0.1, spike >0.5 gwei |
| 03-07 | self | ALL Dune queries 404 | OLD query IDs replaced with 10 new ones (6797777-6797855), all working |
| 03-08 | self | Dune column names guessed wrong | Always check actual API response columns first. Use `num(r, 'actual_col', 'fallback')` with real col first |
| 03-08 | self | NFT collections have null `collection` field | Fall back to truncated `nft_contract_address` |
| 03-08 | self | Stablecoin query returns per-symbol rows | Must sum across symbols for same date to get total volume |
| 03-07 | self | Sponsor effects use fake Math.sin() | Wire to real Alchemy/CoinGecko data only |
| 03-07 | self | Buildings placed ON road cells | Reserve roads in initCity(), auto-shift with findNearestValidCell() |
| 03-07 | self | defi_generic/infra_generic don't exist | Use neighborhood-specific: defi_large_0, infra_medium_2 |
| 03-07 | self | Medium 1.3x invisible at zoomed-out | Need 6.0x+ for protocols to read as buildings on full city view |
| 03-07 | user | "Everything miniature" after 20% reduction | Sponsors at 96×128 dominate. Always bump small tiers when reducing big ones |
| 03-07 | self | Scale oscillation wasted hours | Go BIG first, dial back. Never tweak by tiny increments |
| 03-08 | self | drawSponsorEffects (module-level) used tokenPricesRef (component ref) | PASS data as parameter. This is the THIRD time this bug pattern occurred. Module-level fns CANNOT access useRef vars. ALWAYS pass as params. |
| 03-08 | self | Buildings disappeared — no visible error | ReferenceError in draw() before buffer rebuild = buildings never render. Ground renders from setup(), but buildings only render from end-of-draw() rebuild check |
| 03-09 | self | `reset()` overwrote Uint8Array grid with `Array.fill(null)` | When grid type changes (e.g. to Uint8Array), ALL functions that reinitialize it MUST match — `new Uint8Array(N)` not `new Array(N).fill(null)`. Also reset buildingGrid separately. |
| 03-09 | self | `tierDims` built with `{fp, tw, th}` but overlay code read `.ts` → undefined → NaN | When building a lookup dict, ensure ALL downstream consumers' expected keys are populated. The `.ts` (tierScale) key was never set. |
| 03-09 | self | `SIZE_TIERS` had no `'tiny'` entry but filler code used `'tiny'` | When refactoring a lookup table, grep ALL usages of every key name. Fillers used `'tiny'` which the new True Grid SIZE_TIERS didn't define. |
| 03-09 | self | `getNeighborhoodStats` used `grid[idx]` truthiness — broken with typed cells | With Uint8Array cell types, `grid[idx]` is ALWAYS truthy for non-EMPTY cells (water=5, road=2). Must check `=== CELL.OCCUPIED` explicitly. |
| 03-09 | self | Parallel session introduced multiple interconnected bugs | When using executing-plans in parallel session, review ALL changes carefully before assuming they work. The subagent executed tasks in order but didn't catch cross-cutting issues between them. |
| 03-09 | self | 256×192 grid too sparse — buildings looked like tiny specks | Shrunk to 128×96. When grid is large but building count is fixed (~185 protocols), density matters more than grid resolution. |
| 03-09 | self | Vehicle route arterial detection threshold 0.5 too high for 128×96 | Arterials at neighborhood boundaries don't span full city width. Lowered to 0.25 threshold. Dynamic detection code must be recalibrated when grid dimensions change. |
| 03-09 | self | Grid shrink requires updating ~15 constants across 4 files | When changing grid size: constants, zone depths, neighborhoods, sponsor positions, chain islands, road thresholds, filler limits, lamp spacing, vehicle route detection ALL need updating. |

## User Preferences
- **HIGHEST quality** pixel art — reference eBoy, Waneella, Fool
- **Hackathon deadline: Sunday 2026-03-09** — Alchemy and Dune are judges
- Parallel agent execution for speed
- Full-screen city-first, no side panels
- **Every protocol = unique sprite**, no sharing generics
- Streets with trees, lamps, benches — real city infrastructure
- Neighborhoods themed to use case
- **"Go as large as possible"** — don't skimp on compute
- Ships at outskirts for bridge protocol narrative
- ALL Alchemy data must trigger visible effects
- **Think like a city planner** at every step
- Fillers must be themed to their neighborhood, not random

## Patterns That Work
- `worldToScreen()` for camera-independent coords
- Ref bridge pattern for p5.js ↔ React state sync
- `npm run build` catches import/export mismatches
- Pre-rendered off-screen canvas for static elements
- Module-scope road Sets and hexRgb cache
- O(1) neighborhood lookup via `_neighborhoodGrid` array
- Position-based seed `(gx*7+gy*13) % variantCount` for deterministic variety
- Spacing enforcement with Manhattan distance per tier
- Placing biggest buildings first (get best positions)
- Temporarily exposing `window.__cityCanvas` ref for zoom debugging, then removing it

## Patterns That Don't Work
- Small incremental scale changes (invisible at zoomed-out)
- Relying on PixelLab asset persistence (max ~1hr)
- Dynamic building spawning on each block
- Ethereum gas thresholds for Arbitrum
- Monolithic draw loop redrawing everything every frame
- Fake sine wave data
- Placing buildings on road cells
- Random filler buildings without neighborhood theming
- Coarse grid-chunk dedup (too repetitive)

---

## Architecture

### Grid (TRUE GRID — 115×86)
- **115×86 = 9,890 cells**, TILE_W=32, TILE_H=16
- **Cell types:** Uint8Array with CELL enum (EMPTY/OCCUPIED/ROAD_LANE/ROAD_WALK/PLAZA/WATER_*/COAST_*/ISLAND)
- **Roads:** 3-cell arterials (sidewalk|lane|sidewalk), 2-cell collectors (sidewalk|lane), 4×4 plazas
- **Water:** 8-cell ocean band, 2-cell coastline, 4 chain islands at corners
- **Buildings:** Footprint-based (tiny=1×1, small=2×2, medium=3×3, large=4×4, skyscraper=6×6, mega=8×8)
- **15 neighborhoods** remapped to 95×66 city area (10,10 to 104,75)
- **Sponsor positions:** Alchemy(93,27), Dune(85,25), Robinhood(28,40), Fhenix(93,14), GMX(69,13), LayerZero(45,27)

### Rendering (A+B Hybrid)
- Layer 0 (ground): Off-screen buffer, redraws on pan/zoom
- Layer 1 (buildings): Pre-rendered ONCE at startup
- Layer 2 (dynamic): p5.js 30fps — pedestrians, vehicles, particles, weather
- Buffer cap: 8192×8192

### Data Pipeline
| Source | Metric | Effect |
|--------|--------|--------|
| Alchemy | gasPrice | Building glow (blue→orange) |
| Alchemy | txCount | Pedestrian/vehicle spawn, block pulse |
| Alchemy | swapCount | SWAP_SURGE event, DeFi particles |
| Alchemy | bridgeCount | Ship spawn at harbor |
| Alchemy | protocolTxCounts | Individual building highlight |
| CoinGecko | ethPrice | Weather (clear→storm) |
| CoinGecko | ethPriceChange | Crash = storm + red warnings |
| Dune | DEX Volume (6797800) | TVL estimate, ticker, HUD DEX 24H |
| Dune | Stablecoin (6797811) | TVL estimate, ticker, HUD STABLE |
| Dune | NFT Volume (6797777) | Ticker, HUD events |
| Dune | NFT Collections (6797780) | Ticker top collections |
| Dune | NFT Traders (6797790) | Ticker whale alerts |
| Dune | Gas Trends (6797805) | Avg gas overlay |
| Dune | Wallet Growth (6797827) | Ticker, HUD new wallets |
| Dune | Top Contracts (6797855) | Ticker protocol activity |
| Dune | NFT Marketplace (6797787) | Market share data |
| Dune | NFT Buyers/Sellers (6797783) | Buyer/seller counts |

### Key Files
| File | Purpose | Lines |
|------|---------|-------|
| `src/city/CityEngine.js` | Grid engine, protocol placement, fillers | ~2000 |
| `src/components/CityCanvas.jsx` | p5.js rendering, camera, effects | ~2600 |
| `src/App.jsx` | Data flow, event handling | ~250 |
| `src/hooks/useAlchemy.js` | Real-time Alchemy polling | ~200 |
| `src/city/EventDetector.js` | Whale alerts, gas spikes | ~150 |
| `src/city/DistrictPersonality.js` | Per-neighborhood behavior | ~100 |

### Stack
Vite + React 18 + p5.js v2 + Tailwind CSS v4

---

## What's Left To Do

### TRUE GRID OVERHAUL — ✅ IMPLEMENTED (115×86)
Grid system, roads, water, chain islands, vehicles, boats, pedestrians all working.
**Perf & Visual Polish:** vehicle NaN fix, water buffer fix, sprite lamps, grid shrink 128×96→115×86, entity caps reduced.
**Neighborhood attractions:** 68 PixelLab assets (landmarks, props, themed trees) placed across all 15 neighborhoods.
**Remaining polish:** themed fillers, pedestrian/vehicle/boat animation quality.
