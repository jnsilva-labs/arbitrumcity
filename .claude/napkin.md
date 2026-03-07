# Napkin

## Current State (updated 2026-03-07 ~7am)

### IN PROGRESS: Living City v2 (14 Tasks)
Design doc: `docs/plans/2026-03-07-living-city-v2-design.md`
Implementation plan: `docs/plans/2026-03-07-living-city-v2-implementation-plan.md`

### PRIORITY ZERO: Structural Integrity
- **Zero buildings on roads** — collision audit mandatory after grid expansion
- **Zero building overlaps** — bounding box check on all building pairs
- **Sponsor/protocol names ALWAYS visible** — floating labels, not just hover tooltips
- **Engineering of an actual city** — roads are roads, buildings are buildings, no mesh

### COMPLETED: Full City Restructure (ALL 10 STEPS DONE)
Design doc: `docs/plans/2026-03-07-city-restructure-design.md`

**Architecture:** A+B hybrid — pre-rendered static city (ground + buildings) in off-screen buffers, dynamic overlay for live blockchain effects at 30fps.

**All 10 steps completed and build-verified:**
1. Grid restructure — road cells reserved, fillers reduced, sponsor clear zones ✅
2. Three-canvas split — ground/building off-screen buffers ✅
3. Pre-rendering — ground + buildings render once, blit per frame ✅
4. Data pipeline — Dune removed, CoinGecko ETH price, Arbitrum thresholds ✅
5. Block pulse ripple — expanding isometric ring on each new block ✅
6. City lights — gasPrice-driven glow overlays on buildings ✅
7. Pedestrian/vehicle road pathfinding — waypoint L-paths, viewport culling ✅
8. Sponsor effects — data-driven (txCount, bridgeCount, ethPrice, etc.) ✅
9. Street assets — procedural trees, lamps, benches along road edges ✅
10. Polish — floating stats HUD, new event types, ticker event styles ✅

### Key Architecture Decisions
- **3 stacked HTML canvases** + HTML/CSS UI overlay
- **Layer 0 (ground):** Pre-rendered to off-screen buffer. Redraws ONLY on pan/zoom via drawImage()
- **Layer 1 (buildings):** Pre-rendered ONCE at startup. Never redraws except spot-update on liquidation
- **Layer 2 (dynamic):** p5.js draw loop at 30fps. Pedestrians, vehicles, particles, weather, effects
- **Road cells are SACRED:** `ROAD_ROWS: [9,10,19,20,29,30]` and `ROAD_COLS: [11,12,23,24,36,37]` — NO buildings ever placed here
- **Filler buildings reduced:** ~1930 → ~250. Protocol buildings (~80) + sponsors (6) + ~250 fillers = breathing room
- **Sponsor clear zones:** 2-cell radius around each sponsor — no other buildings allowed
- **Sponsors render LAST** in Layer 1 depth sort — never occluded

### Arbitrum Gas Thresholds (CRITICAL — NOT Ethereum!)
Arbitrum gas is typically 0.01-0.1 gwei (1000x lower than Ethereum mainnet).
- Low gas: < 0.03 gwei (calm, dim lights)
- Normal: 0.03 - 0.1 gwei (standard)
- High: > 0.1 gwei (intense, blazing)
- Spike: > 0.5 gwei (storm, liquidation territory)
- NEVER use Ethereum-scale thresholds (10-100 gwei) for Arbitrum

### Data Pipeline (DONE)
- **Dune: REMOVED** (all queries 404)
- **Alchemy: ENHANCED** — TVL estimate, volume, active protocols, contractInteractions
- **CoinGecko: ADDED** — ETH price cached 60s, ethPriceChange, ethPriceChange24h
- **EventDetector: RECALIBRATED** — Arbitrum thresholds + SWAP_SURGE, BRIDGE_ACTIVE events
- **Sponsor effects: DATA-DRIVEN** — Alchemy=txCount, Dune=volumeUsd, LayerZero=bridgeCount, GMX=ethPriceChange, Robinhood=activeProtocolCount, Fhenix=contractInteractions

### Sponsor Effect → Real Data Mapping
| Sponsor | Data Source |
|---------|-------------|
| Alchemy | transactionCount (powers the RPC) |
| Dune | Rolling 10-block tx volume trend |
| LayerZero | bridgeCount from Alchemy |
| GMX | Real ETH price from CoinGecko |
| Robinhood | protocolTxCounts top 5 active |
| Fhenix | transactionCount (encrypted txs) |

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
| 2026-03-07 | self | ethPriceChange field doesn't exist on blockData | Add it to useAlchemy hook |
| 2026-03-07 | self | Buildings placed ON road cells | Reserve road cells in initCity(), never place buildings there |
| 2026-03-07 | self | Vehicles drive through buildings | Path vehicles on ROAD_ROWS/ROAD_COLS only |
| 2026-03-07 | self | 500 pedestrians drawn with NO viewport culling | Cull ALL Layer 2 entities to viewport + 200px |
| 2026-03-07 | self | Frustum margin 3600px larger than entire world | Use actual building bounds for culling |
| 2026-03-07 | self | TickerTape reads evt.message but events have evt.label | Fix: evt.label OR evt.message OR evt.type |
| 2026-03-07 | user | "I can't even find Arbitrum DAO, Uniswap" | Reduce fillers, increase spacing, sponsor clear zones |
| 2026-03-07 | user | "No roads, no streets, no cars" | Roads exist but buildings cover them + vehicles ignore them |

## User Preferences
- Wants HIGHEST quality pixel art — reference eBoy, Waneella, Fool style
- PixelLab medium artist tier (5000 creations/month)
- Hackathon deadline: Sunday — Alchemy and Dune are judges
- Prefers parallel agent execution for speed
- Full-screen city-first UI, no side panels
- City should NEVER have a dull moment — maximum data integration
- Wants to see EVERY protocol building clearly identifiable
- Streets with trees, lamps, benches — city infrastructure
- "I'm going to trust you and leave you working the rest of the night"

## Patterns That Work
- worldToScreen() for camera-independent world-space coords
- Ref bridge pattern for p5.js <> React state sync
- Build verification via `npm run build` catches import/export mismatches
- Subagent-driven development: fresh agent per task + review
- Pre-rendered off-screen canvas for static elements (NEW — isometric.nyc approach)
- Module-scope road Sets and hexRgb cache (perf optimization from earlier session)
- O(1) neighborhood lookup via _neighborhoodGrid array

## Patterns That Don't Work
- Relying on PixelLab character persistence across sessions
- Dynamic building spawning on each block
- Using Ethereum mainnet gas thresholds for Arbitrum
- Monolithic draw loop redrawing everything every frame
- Fake sine wave data in sponsor effects
- Placing buildings on road cells

## Domain Notes
- Stack: Vite + React 18 + p5.js v2 + Tailwind CSS v4
- Grid: 50x40 → expanding to 75x60 (4500 cells) with 12 neighborhoods
- Arbitrum brand: Navy #213147, Blue #12AAFF, Orange #E57310
- Isometric: worldToScreen(gx, gy) = { x: (gx-gy)*32, y: (gx+gy)*16 }
- Day/night cycle: 5-min full cycle (DAY_CYCLE_MS = 300000)
- Alchemy polls every 4s with 40+ protocol contracts
- Benchmark: isometric.nyc uses OpenSeadragon DZI (124K x 101K pre-rendered image pyramid)

## Key Files
- `src/App.jsx` — Main app, data flow, event handling
- `src/components/CityCanvas.jsx` — p5.js rendering (~2534 lines, NEEDS SPLIT)
- `src/city/CityEngine.js` — Grid engine, static city, importance scoring
- `src/hooks/useAlchemy.js` — Real-time Alchemy polling
- `src/hooks/useDune.js` — REMOVED (Dune APIs all 404)
- `src/city/EventDetector.js` — Whale alerts, gas spikes, liquidations
- `src/city/ParticleSystem.js` — Particle effects
- `src/city/WeatherSystem.js` — Weather based on gas price
- `src/components/CityNav.jsx` — Navigation overlay with minimap
- `src/components/TickerTape.jsx` — Scrolling event feed

## Pixel Lab API Reference
- **Endpoint**: `https://api.pixellab.ai/mcp` (JSON-RPC 2.0)
- **Auth**: `Authorization: Bearer 851af267-39b5-4f5a-9d82-2e2b666f148b`
- **MCP tools available**: create_tiles_pro, create_map_object, create_isometric_tile, create_character, animate_character, create_topdown_tileset
- **Assets auto-delete after 8 hours** — download immediately!

## Missing Assets
- `iso_camelot.png` — not on disk, falls back to procedural
- `business-person/` and `developer/` character dirs — zips exist but not extracted
- Empty asset dirs: `assets/background/`, `assets/overlays/`, `assets/particles/`, `assets/tiles/`, `assets/ui/`
