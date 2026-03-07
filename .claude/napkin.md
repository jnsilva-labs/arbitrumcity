# Napkin

## CITY PLANNER MINDSET (ALWAYS APPLY)

**Think like a real-world urban planner at EVERY decision point.** This is not just a grid of sprites — it's a living city that tells the story of the Arbitrum ecosystem.

### Planning Principles
1. **Geographic logic matters.** Bridge protocols go near the waterfront (they connect to the outside world). Financial districts cluster in the center. Gaming/social districts are vibrant entertainment areas. Infrastructure is the backbone connecting everything.
2. **Color coherence within neighborhoods.** Every building in a district should harmonize with the neighborhood palette. Filler buildings aren't random — they're themed residential/commercial buildings that look like they BELONG in that district.
3. **Adjacent neighborhoods should complement.** DeFi next to Lending makes sense (financial corridor). Gaming next to Social makes sense (entertainment district). Bridge near the water edge makes sense (harbor/port).
4. **Streets are circulation.** Roads aren't just gaps between buildings — they're arteries carrying pedestrians and vehicles. Arterials are wide boulevards, collectors are side streets. Traffic patterns should feel natural.
5. **Outskirts tell a story.** The city edge transitions naturally: dense urban → suburban → parks → shoreline → ocean. Ships on the water represent cross-chain bridges — people "sailing" to other L1/L2 chains.
6. **Data drives the soul.** Every visual effect must be traceable to real Arbitrum data. No fake sine waves. Gas price = building glow temperature. Bridge TXs = ship spawns. Swap volume = pedestrian density. ETH price = weather.
7. **Every protocol is a tenant.** Each protocol's building should reflect what they DO. A lending protocol looks like a bank. A gaming protocol looks like an arcade. A bridge looks like a port terminal. A yield farm looks like a greenhouse.
8. **Density with purpose.** Not every cell needs a building. Parks, plazas, and open spaces make the city breathable. But empty dark patches = bad. Fill thoughtfully.

### Neighborhood Geography (Why Things Are Where They Are)
- **Center (y:0-14):** Financial core — DeFi, Lending, Derivatives, Options (highest TVL, most activity)
- **Mid-ring (y:15-29):** Specialized — Yield (green belt), Bridge (toward water), Gaming (entertainment), Infrastructure (tech quarter)
- **Inner-outer (y:30-44):** Institutional — RWA (traditional finance), Governance (government district)
- **Outer (y:45-59):** Growth areas — Staking (vaults/fortresses), Aggregator (connecting district)
- **Edge (y:60-75):** New frontiers — Social (community), AI (research), Perpetuals (high-energy trading)
- **Water/Outskirts:** Ships = bridge transactions, boats sailing to ETH/BASE/OP/POLY "islands"

## Current State (updated 2026-03-07 ~15:00 session 4)

### ACTIVE: All-Unique Protocol Sprites Overhaul
- **Goal:** Every Arbitrum protocol (~185) gets its own unique PixelLab isometric tile
- **Ranking:** Importance (TVL/metrics) → building size tier (mega/skyscraper/large/medium/small)
- **Sponsors MEGA:** Alchemy, Dune, GMX, LayerZero, Robinhood, Fhenix
- **Hover tooltips:** HTML overlay showing protocol name + category on hover
- **Design doc:** `docs/plans/2026-03-07-unique-protocol-sprites-design.md`
- **Status:** Design complete, building comprehensive protocol list with PixelLab descriptions

### Previous: Grid Expansion + Themed Tiles (session 3)
- **Grid expanded:** 75×60 → 95×76 (4,500 → 7,220 cells, +60% buildable land)
- **Outskirt reduced:** 8→5 cells, now renders 4 varied terrain rings:
  - Ring 1: Suburban parks, walkways, street lamps, flower beds
  - Ring 2: Dense forests, gardens, meadows with wildflowers
  - Ring 3: Shoreline, sandy shores with rocks, marshlands
  - Ring 4+: Open water/ocean
- **10 PixelLab themed tiles** generated and integrated as landmark buildings
- **15 neighborhoods** (expanded from 12): DeFi, Lending, Derivatives, Options, Yield, Bridge, Gaming, Infra, RWA, Governance, Staking, Aggregator, Social, AI, Perps
- **155 protocols** currently in CityEngine (45 with unique sprites, 110 with generics)
- **Sprite variety:** Position-based seed + 2-cell neighbor dedup
- **Brightness fix:** Floor raised 0.35→0.7, base ground 140→180, base building 160→190

### Git Commits (session 3-4)
1. `1d786a5` — 13 protocols + brightness + vehicles/boats
2. `72752f5` — sprite variety algorithm
3. `a175f7c` — protocol prominence clear zones
4. `dc49806` — grid expansion 95×76 + rich outskirt terrain
5. `b145c1e` — 10 PixelLab themed landmarks
6. `8703842` — split Row 5 into 3 new themed neighborhoods + brighten expanded areas

**Architecture:** A+B hybrid — pre-rendered static city (ground + buildings) in off-screen buffers, dynamic overlay for live blockchain effects at 30fps.

### Key Architecture Decisions
- **3 stacked HTML canvases** + HTML/CSS UI overlay
- **Layer 0 (ground):** Pre-rendered to off-screen buffer. Redraws ONLY on pan/zoom via drawImage()
- **Layer 1 (buildings):** Pre-rendered ONCE at startup. Never redraws except spot-update on liquidation
- **Layer 2 (dynamic):** p5.js draw loop at 30fps. Pedestrians, vehicles, particles, weather, effects
- **Road cells are SACRED:** Arterials at y=[15,30,45,60] x=[18,36,54,75], Collectors at y=[7,22,37,52,67] x=[9,27,45,63,84]
- **Grid: 95×76 = 7,220 cells** with 15 neighborhoods
- **Building count:** ~155 protocols + ~2000+ fillers/infill
- **Protocol clear zones:** 2-cell radius around all protocol buildings

### Data Pipeline → Visual Effects (The City's Soul)
**Every effect must trace to real Arbitrum data. No fake sine waves.**

| Data Source | Metric | Visual Effect |
|-------------|--------|---------------|
| Alchemy | gasPrice | Building glow color temperature (blue→orange) |
| Alchemy | txCount | Pedestrian spawn rate, vehicle spawn rate, block pulse |
| Alchemy | swapCount | SWAP_SURGE event, DeFi district particle bursts |
| Alchemy | bridgeCount | Ship/boat spawn rate at harbor |
| Alchemy | protocolTxCounts | Individual building activity glow + highlight |
| Alchemy | tvlEstimate | Prosperity glow, crowd multiplier (1.5× when high) |
| CoinGecko | ethPrice | Weather system primary driver |
| CoinGecko | ethPriceChange | ETH crash = storm + red building warnings |
| Derived | blockTiming | Lightning frequency, haze buildup |

### Dynamic Elements
- **Pedestrians:** 150 max, L-path waypoints on roads, district personality (speed/movement/type)
- **Vehicles:** 120 max, ROAD_ROWS/ROAD_COLS only, district-specific types (sedan/taxi/van/sports)
- **Boats:** 30 max, spawn from bridge district, sail to ETH/BASE/OP/POLY "islands"
- **Particles:** District-specific ambient (ticker tape, leaves, sparkles, data streams, portal pulses)
- **Weather:** ETH price → sky state (clear/clouds/rain/storm), gas can only worsen
- **Block pulse:** Expanding isometric ring on each new block, gas-colored

### Arbitrum Gas Thresholds (CRITICAL — NOT Ethereum!)
- Low gas: < 0.03 gwei
- Normal: 0.03 - 0.1 gwei
- High: > 0.1 gwei
- Spike: > 0.5 gwei
- NEVER use Ethereum-scale thresholds (10-100 gwei)

## Corrections
| Date | Source | What Went Wrong | What To Do Instead |
|------|--------|----------------|-------------------|
| 2026-03-06 | self | PixelLab characters from previous session expired | Download sprites immediately after generation |
| 2026-03-06 | self | Hooks order error after HMR with rewritten App.jsx | Full page reload fixes stale HMR state |
| 2026-03-06 | user | Buildings spawning on each block is unnatural | Static city — activity through pedestrians/vehicles/lights |
| 2026-03-06 | user | Side panels eat too much screen space | Floating transparent HUD, no side panels |
| 2026-03-07 | self | Used Ethereum gas thresholds for Arbitrum | Arbitrum gas is 0.01-0.1 gwei, NOT 10-100 gwei |
| 2026-03-07 | self | ALL Dune queries return 404 | Replace with Alchemy-derived fallbacks |
| 2026-03-07 | self | Sponsor effects use fake Math.sin() data | Wire to real Alchemy/CoinGecko data |
| 2026-03-07 | self | Buildings placed ON road cells | Reserve road cells in initCity(), never place buildings there |
| 2026-03-07 | self | Vehicles drive through buildings | Path vehicles on ROAD_ROWS/ROAD_COLS only |
| 2026-03-07 | self | cityBrightness floor 0.35 = way too dark with no data | Floor raised to 0.7, base lerp values raised |
| 2026-03-07 | self | defi_generic/infra_generic sprites don't exist | Use neighborhood-specific variants: defi_large_0, infra_medium_2 |
| 2026-03-07 | self | PixelLab tile IDs expire after ~1hr | Check and download immediately; regenerate if expired |
| 2026-03-07 | self | PixelLab "high detail" invalid param | Use "highly detailed" (valid: "low detail", "medium detail", "highly detailed") |
| 2026-03-07 | user | Empty white border around city map | Expanded grid, reduced OUTSKIRT, filled with terrain |
| 2026-03-07 | user | Neighborhoods all look same — same sprites repeated | Position-based seed + 2-cell neighbor dedup |
| 2026-03-07 | user | Sprite generation without city planning thought | ALWAYS think like a city planner — geography, color, adjacency, purpose |
| 2026-03-07 | self | Medium tier 1.3x on 64px sprite = 83px, invisible at zoomed-out scale | Medium protocols need 1.6x+ to be visible on full city view. Small % changes in spriteScale have huge zoomed-out visual impact |
| 2026-03-07 | user | "Everything is miniature" after 20% sponsor reduction | Sponsors at 96×128 native dominate visually. A 20% reduction + unchanged small protocols makes contrast feel extreme. Always bump smaller tiers when reducing big ones |

## User Preferences
- Wants HIGHEST quality pixel art — reference eBoy, Waneella, Fool style
- PixelLab medium artist tier (5000 creations/month)
- Hackathon deadline: Sunday 2026-03-09 — Alchemy and Dune are judges
- Prefers parallel agent execution for speed
- Full-screen city-first UI, no side panels
- City should NEVER have a dull moment — maximum data integration
- **EVERY protocol gets its own unique sprite** — no sharing generics
- Streets with trees, lamps, benches — city infrastructure
- Each neighborhood themed to its use case
- "let's go as large as possible. We can do it, let's not skimp out on compute."
- Outskirt areas should have greenlands, waters, parks, tunnels
- **Ships at outskirts for bridge protocols** — cross-chain narrative
- **All data from Alchemy should trigger effects** making the city ever-evolving and alive
- **Think like a city planner** — classify by industry, color coherence, adjacent building harmony
- **Filler buildings must be well-thought-out** — not random, themed to neighborhood

## Patterns That Work
- worldToScreen() for camera-independent world-space coords
- Ref bridge pattern for p5.js <> React state sync
- Build verification via `npm run build` catches import/export mismatches
- Pre-rendered off-screen canvas for static elements (isometric.nyc approach)
- Module-scope road Sets and hexRgb cache (perf optimization)
- O(1) neighborhood lookup via _neighborhoodGrid array
- Position-based seed `(gx*7+gy*13) % variantCount` for deterministic sprite variety
- Round-robin variant selection with neighbor dedup

## Patterns That Don't Work
- Relying on PixelLab asset persistence across sessions (max ~1hr)
- Dynamic building spawning on each block
- Using Ethereum mainnet gas thresholds for Arbitrum
- Monolithic draw loop redrawing everything every frame
- Fake sine wave data in sponsor effects
- Placing buildings on road cells
- Coarse grid-chunk dedup for sprite variety (too much repetition)
- Random filler buildings without neighborhood theming

## Domain Notes
- Stack: Vite + React 18 + p5.js v2 + Tailwind CSS v4
- Grid: 95×76 = 7,220 cells with 15 neighborhoods
- Arbitrum brand: Navy #213147, Blue #12AAFF, Orange #E57310
- Isometric: worldToScreen(gx, gy) = { x: (gx-gy)*32, y: (gx+gy)*16 }
- TILE_W=64, TILE_H=32
- Day/night cycle: 5-min full cycle (DAY_CYCLE_MS = 300000)
- Alchemy polls every 4s with 40+ protocol contracts
- Buffer cap: 8192×8192 (supports expanded grid)

## Key Files
- `src/App.jsx` — Main app, data flow, event handling
- `src/components/CityCanvas.jsx` — p5.js rendering (~2534 lines)
- `src/city/CityEngine.js` — Grid engine, static city, importance scoring
- `src/hooks/useAlchemy.js` — Real-time Alchemy polling
- `src/city/EventDetector.js` — Whale alerts, gas spikes, liquidations
- `src/city/DistrictPersonality.js` — Per-neighborhood behavior config
- `src/city/ParticleSystem.js` — Particle effects
- `src/city/WeatherSystem.js` — Weather based on gas price
- `src/components/CityNav.jsx` — Navigation overlay with minimap
- `src/components/TickerTape.jsx` — Scrolling event feed

## Pixel Lab API Reference
- **MCP tools available**: create_isometric_tile, create_character, animate_character, create_tiles_pro, create_map_object
- **Assets auto-delete after ~1 hour** — download immediately!
- **Valid detail params:** "low detail", "medium detail", "highly detailed"
- **Valid shading:** "flat shading", "basic shading", "medium shading", "detailed shading"

## Size Tiers for Protocol Buildings
| Tier | Cell Footprint | PixelLab Size | Clear Zone | Count |
|------|---------------|---------------|------------|-------|
| MEGA | 3×3 | 64px | 3-cell | 6 (sponsors) |
| SKYSCRAPER | 2×2 | 48px | 2-cell | ~15 |
| LARGE | 1×1 | 32px | 2-cell | ~35 |
| MEDIUM | 1×1 | 32px | 1-cell | ~70 |
| SMALL | 1×1 | 32px | none | ~60 |
