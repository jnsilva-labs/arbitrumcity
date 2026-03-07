# Napkin

## Current State (updated 2026-03-07 ~13:15 session 3)

### LATEST: Grid Expansion + Themed Tiles (session 3)
- **Grid expanded:** 75×60 → 95×76 (4,500 → 7,220 cells, +60% buildable land)
- **Outskirt reduced:** 8→5 cells, now renders 4 varied terrain rings:
  - Ring 1: Suburban parks, walkways, street lamps, flower beds
  - Ring 2: Dense forests, gardens, meadows with wildflowers
  - Ring 3: Shoreline, sandy shores with rocks, marshlands
  - Ring 4+: Open water/ocean
- **10 PixelLab themed tiles** generated and integrated as landmark buildings:
  - DeFi skyscraper, gaming arcade, infra datacenter, governance capitol
  - Staking vault, yield garden, bridge harbor, derivatives exchange
  - Lending bank, RWA treasury
- **Neighborhoods extended:** Options/Infra/Governance/Aggregator → x2=94, Staking/Aggregator → y2=75
- **New roads:** Arterial row 60, col 75; Collector row 67, col 84
- **92 protocols** → now 102 (10 themed landmarks added)
- **Sprite variety:** Position-based seed + 2-cell neighbor dedup (no repetitive neighborhoods)
- **Protocol prominence:** 2-cell clear zone around all protocol buildings
- **Brightness fix:** Floor raised 0.35→0.7, base ground 140→180, base building 160→190
- **Vehicles:** MAX=120, MIN=40, spawn rate ~tps/3
- **Boats:** MAX=30, idle=4, spawn rate ~bridgeTx/10

### Git Commits This Session
1. `1d786a5` — 13 protocols + brightness + vehicles/boats
2. `72752f5` — sprite variety algorithm
3. `a175f7c` — protocol prominence clear zones
4. `dc49806` — grid expansion 95×76 + rich outskirt terrain
5. `b145c1e` — 10 PixelLab themed landmarks

### COMPLETED: Dense City Pack (corner-to-corner fill)
- Spacing: 1-cell for tiny/medium, 2-cell for large/skyscraper
- Phase 4 dense infill: 600 tiny buildings packed at 0-cell spacing
- MAX_FILLERS raised from 800 → 2000

### COMPLETED: Urban Restructure (ALL 10 TASKS DONE)
Design doc: `docs/plans/2026-03-07-urban-restructure-design.md`

### COMPLETED: Full City Restructure (ALL 10 STEPS DONE)
Design doc: `docs/plans/2026-03-07-city-restructure-design.md`

**Architecture:** A+B hybrid — pre-rendered static city (ground + buildings) in off-screen buffers, dynamic overlay for live blockchain effects at 30fps.

### Key Architecture Decisions
- **3 stacked HTML canvases** + HTML/CSS UI overlay
- **Layer 0 (ground):** Pre-rendered to off-screen buffer. Redraws ONLY on pan/zoom via drawImage()
- **Layer 1 (buildings):** Pre-rendered ONCE at startup. Never redraws except spot-update on liquidation
- **Layer 2 (dynamic):** p5.js draw loop at 30fps. Pedestrians, vehicles, particles, weather, effects
- **Road cells are SACRED:** Arterials at y=[15,30,45,60] x=[18,36,54,75], Collectors at y=[7,22,37,52,67] x=[9,27,45,63,84]
- **Grid: 95×76 = 7,220 cells** with 12 neighborhoods (some extended)
- **Building count:** ~102 protocols + ~2000+ fillers/infill
- **Sponsor clear zones:** 2-cell radius around each sponsor
- **Protocol clear zones:** 2-cell radius around each protocol building

### Arbitrum Gas Thresholds (CRITICAL — NOT Ethereum!)
Arbitrum gas is typically 0.01-0.1 gwei (1000x lower than Ethereum mainnet).
- Low gas: < 0.03 gwei
- Normal: 0.03 - 0.1 gwei
- High: > 0.1 gwei
- Spike: > 0.5 gwei
- NEVER use Ethereum-scale thresholds (10-100 gwei)

### Data Pipeline (DONE)
- **Alchemy: ENHANCED** — TVL estimate, volume, active protocols, contractInteractions
- **CoinGecko: ADDED** — ETH price cached 60s, ethPriceChange, ethPriceChange24h
- **Dune: REMOVED** (all queries 404)
- **EventDetector: RECALIBRATED** — Arbitrum thresholds + SWAP_SURGE, BRIDGE_ACTIVE events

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
| 2026-03-07 | user | Empty white border around city map | OUTSKIRT=8 too large + grid too small. Expanded grid 75×60→95×76, reduced OUTSKIRT to 5, filled with terrain rings |
| 2026-03-07 | user | Neighborhoods all look same — same sprites repeated | Position-based seed + 2-cell neighbor dedup for variety |

## User Preferences
- Wants HIGHEST quality pixel art — reference eBoy, Waneella, Fool style
- PixelLab medium artist tier (5000 creations/month)
- Hackathon deadline: Sunday 2026-03-09 — Alchemy and Dune are judges
- Prefers parallel agent execution for speed
- Full-screen city-first UI, no side panels
- City should NEVER have a dull moment — maximum data integration
- Wants to see EVERY protocol building clearly identifiable
- Streets with trees, lamps, benches — city infrastructure
- Each neighborhood themed to its use case (gaming=fun, yield=green parks, defi=financial district)
- "let's go as large as possible. We can do it, let's not skimp out on compute."
- Outskirt areas should have greenlands, waters, parks, tunnels — things that fill the outskirts of a city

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

## Domain Notes
- Stack: Vite + React 18 + p5.js v2 + Tailwind CSS v4
- Grid: 95×76 = 7,220 cells with 12 neighborhoods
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
