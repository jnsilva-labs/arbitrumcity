# Napkin — Arbitrum City

## GOLDEN RULE: Think Like a City Planner
Every decision — placement, scale, fillers, spacing — must pass the urban planning test. Geographic logic, color coherence, themed districts, purposeful density. NOT a grid of random sprites.

---

## Current State (2026-03-09, session 7)

### True Grid Overhaul (NEXT — design approved)
- **Design doc:** `docs/plans/2026-03-09-true-grid-overhaul-design.md`
- Grid: 256×192 (49K cells), TILE 32×16 — buildings occupy real footprints
- Buildings: mega 8×8, skyscraper 6×6, large 4×4, medium 3×3, small 2×2
- Roads: arterials 3-cell wide (sidewalk|lane|sidewalk), collectors 2-cell (sidewalk|lane)
- Plazas: 4×4 at major intersections
- Water: 12-15 cell ocean band, PixelLab tiles with 3-4 frame animation
- Vehicles: fixed route loops (6-8 circuits), pre-computed direction per segment
- Boats: shipping lanes to chain islands, dock zone, water-cell-only enforcement
- Pedestrians: walk on ROAD_WALK cells (sidewalks), separated from vehicle lanes
- Chain islands: PixelLab sprites at ocean corners (ETH/BASE/OP/POLY)

### What's Working NOW (merged to main, commit `57cc871`)
- **~185 protocol buildings** placed across 15 neighborhoods
- Day/night cycle (EST-based, 5 phases)
- Building activity glow (dormant/active/hot)
- Street lamps, chain islands, vehicle waypoints, boat round-trips
- Map legend slide-out drawer
- **Placement order:** sponsors first → skyscrapers → large → medium → tiny
- **Road protection:** all phases check `isRoadCell()` + `findNearestValidCell()`
- **Campus buildings:** 12 _sky + 6 _mega variants near parent sponsors
- **Neighborhood aliasing:** perps→derivatives, social→governance, ai→infra

### Phased Implementation Plan
| Phase | What | Status |
|-------|------|--------|
| **1** | Protocols only — get scale right | ✅ User approved current scale |
| **2** | Neighborhood-themed fillers (tiny/medium ONLY) | ⏳ NEXT |
| **3** | Parks, trees, benches, food carts, street lamps | ⏳ Pending |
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
- Sponsor sprites: 96×128px native | Protocol sprites: 64×64px native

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

### Grid
- **95×76 = 7,220 cells**, TILE_W=64, TILE_H=32
- **Roads:** ARTERIAL_ROWS [15,30,45,60], ARTERIAL_COLS [18,36,54,75], COLLECTOR_ROWS [7,22,37,52,67], COLLECTOR_COLS [9,27,45,63,84]
- **~1,458 road cells (20%)**, ~5,762 buildable (80%)
- **15 neighborhoods** with geographic logic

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

### TRUE GRID OVERHAUL (NEXT — long-term project)
See design doc: `docs/plans/2026-03-09-true-grid-overhaul-design.md`
1. New grid system (256×192, typed cells, building footprints)
2. Road layout (3-cell arterials, 2-cell collectors, plazas)
3. Water band (PixelLab tiles, animated, depth variants)
4. Chain islands (PixelLab sprites at ocean corners)
5. Vehicle route loops (6-8 fixed circuits)
6. Boat shipping lanes + dock zone
7. Pedestrian sidewalk separation
8. Coastline tiles (docks, beach, rocky shore)
9. Fillers (themed to neighborhoods, 2×2 footprint)
10. Street furniture (parks, trees, benches on sidewalk cells)
