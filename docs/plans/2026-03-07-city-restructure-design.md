# Arbitrum City — Full Restructure Design

**Date:** 2026-03-07
**Deadline:** Sunday 2026-03-09
**Goal:** Hackathon-winning performance + visual clarity + live blockchain data integration

---

## 1. Architecture: Pre-Rendered Static City + Dynamic Overlay

Inspired by isometric.nyc (which pre-renders a 124K x 101K pixel city as a DZI tile pyramid viewed through OpenSeadragon), we adopt a hybrid approach: pre-render everything static, animate only what's dynamic.

### Three-Layer Canvas Stack

```
┌─────────────────────────────────────────┐
│  LAYER 2 — DYNAMIC (top canvas)         │  Redraws: EVERY FRAME
│  Pedestrians, vehicles, particles,      │  Must viewport-cull everything
│  weather, block pulse, sponsor FX,      │  Object pooling for entities
│  activity glows, atmospheric lighting   │
├─────────────────────────────────────────┤
│  LAYER 1 — BUILDINGS (middle canvas)    │  Redraws: ONCE at startup
│  All building sprites, sponsor labels,  │  Never redraws during normal operation
│  static signage                         │  Spot-update only on liquidation events
├─────────────────────────────────────────┤
│  LAYER 0 — GROUND (bottom canvas)       │  Redraws: ONLY on pan/zoom
│  Isometric ground tiles, road tiles,    │  Pre-rendered to off-screen buffer
│  sidewalks, road markings, trees,       │  Camera transform via drawImage()
│  neighborhood borders, street props     │
├─────────────────────────────────────────┤
│  UI OVERLAY — HTML/CSS (not canvas)     │  React components
│  Nav pills, ticker tape, sponsor bar,   │  Updated via React state only
│  block data HUD, floating stats         │
└─────────────────────────────────────────┘
```

**Performance target:** 55+ fps with 300 buildings, 500 pedestrians, 120 vehicles, weather particles.

**Key principle:** Layer 0 and Layer 1 together represent ~95% of current draw calls. Moving them to pre-rendered buffers eliminates that cost entirely. Layer 2 handles only dynamic entities with full viewport culling.

### Layer 0 — Ground (Pre-rendered)

- Render the entire ground plane to an off-screen canvas ONCE
- On camera pan/zoom: `drawImage()` the pre-rendered buffer with transform (GPU-accelerated)
- Contents: isometric ground diamonds, road tiles with lane markings and crosswalks, sidewalk edges, neighborhood border glows, street-level props (trees, lamp posts, benches from PixelLab)
- Only re-render when zoom level changes significantly (threshold: >10% change)

### Layer 1 — Buildings (Pre-rendered)

- Render all building sprites to an off-screen canvas ONCE at startup
- Depth-sorted back-to-front (painter's algorithm), done once
- Sponsor buildings render LAST (always on top, never occluded)
- Contents: building sprites, sponsor labels, protocol name plates
- Camera transform: same `drawImage()` approach as Layer 0
- Spot updates: only on liquidation events (redraw single building area)

### Layer 2 — Dynamic (Per-frame)

- Standard p5.js draw loop, 30fps cap
- Contents: pedestrians, vehicles, particles, weather, block pulse ripple, sponsor animated effects, activity glow overlays, atmospheric lighting
- ALL entities viewport-culled: skip anything outside `viewport + 200px padding`
- Object pooling: reuse dead pedestrians/vehicles instead of `new` allocations

### UI Overlay — HTML/CSS

- Existing React components: CityNav, TickerTape, sponsor bar, block data HUD
- New: floating live stats overlay (block number, tx count, gas, population, weather)
- Updated via React state only, never through canvas

---

## 2. Grid Restructure — Proper City Layout

### Current Problem

- 50x40 grid = 2000 cells, ~600 buildings crammed together
- Road cells exist in renderer but CityEngine places buildings on them
- Buildings overlap, no breathing room, sponsors get lost in the crowd
- Vehicles drive through buildings, not on roads

### New Grid Rules

**Grid size:** Keep 50x40 (proven, sprites already generated for it).

**Road corridors — SACRED, no buildings ever:**
```
ROAD_ROWS: [9, 10, 19, 20, 29, 30]     (6 rows = neighborhood borders)
ROAD_COLS: [11, 12, 23, 24, 36, 37]     (6 cols = neighborhood borders)

These create a natural grid of city blocks separated by 2-tile-wide avenues.
```

Note: Reduced from current 3-wide columns (11,12,13 / 23,24,25 / 36,37,38) to 2-wide for more building space while maintaining clear road visibility.

**Sponsor clear zones — 2 cells in every direction:**
No building (protocol or filler) may be placed within 2 cells of any sponsor building. This creates a visual "plaza" around each sponsor, making them unmissable.

**Filler building reduction:**
- Current: ~1930 filler buildings (80% tiny, 20% medium)
- New: ~200-300 fillers (50% tiny, 40% medium, 10% large)
- This gives each building breathing room and makes protocols stand out
- Empty cells become plazas, parks, or open ground — NOT wasted space

**Building placement priority:**
1. Sponsors (6) — placed first, with 2-cell clear zones
2. Protocol buildings (~75) — placed second, snapped to non-road valid cells
3. Filler buildings (~200-300) — placed last, only in remaining valid cells, with minimum 1-cell gap between buildings

**Road cell reservations in CityEngine:**
```js
function isRoadCell(gx, gy) {
  return ROAD_ROWS.has(gy) || ROAD_COLS.has(gx);
}
// initCity() must check isRoadCell() before placing ANY building
```

### Neighborhood Layout (unchanged)

```
Row  0-9:   defi(0-10)  | lending(13-22)  | derivatives(25-35) | options(38-49)
Row 11-18:  yield(0-10) | bridge(13-22)   | gaming(25-35)      | infra(38-49)
Row 21-28:  rwa(0-22)                     | governance(25-49)
Row 31-39:  staking(0-22)                 | aggregator(25-49)
```

Roads at rows 9-10, 19-20, 29-30 form the horizontal boundaries.
Roads at cols 11-12, 23-24, 36-37 form the vertical boundaries.

---

## 3. Data Pipeline — Fix Everything

### Alchemy (WORKING — keep, enhance)

Already polling every 4s. Returns:
- `blockNumber`, `transactionCount`, `gasPrice` (gwei)
- `protocolTxCounts` — per-protocol tx counts per block
- `totalValue` — total ETH moved
- `swapCount`, `bridgeCount` — currently unused, WIRE THESE
- `recentTxs` — classified transactions with `action` field

**Enhancement:** Add `ethPrice` from CoinGecko (cached, 60s refresh).

### Dune (BROKEN — replace entirely)

All 5 query IDs return 404. Rather than fixing Dune queries (risky, may not work by Sunday), derive all needed data from Alchemy:

- **TVL estimate:** Rolling sum of large tx values (>1 ETH) over last 50 blocks
- **Volume:** Sum of all tx values in current block x ETH price
- **Active protocols:** Count of distinct protocols seen in last 10 blocks
- **Gas trend:** Rolling 10-block average of gasPrice

Remove the `useDune` hook entirely. Add these calculations to `useAlchemy` or a new `useDerivedStats` hook.

### ETH Price (NEW)

```js
// New: useEthPrice.js
// Fetch from CoinGecko every 60s
// GET https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=usd
// Returns: { ethereum: { usd: 3456.78 } }
// Cache in ref, don't trigger re-renders on every poll
```

### Event Detector (FIX thresholds for Arbitrum)

Current thresholds are calibrated for Ethereum mainnet. Arbitrum operates at 1000x lower gas.

| Event | Current Threshold | Fixed Threshold |
|-------|------------------|-----------------|
| WHALE_ALERT | tx > 20 ETH | tx > 10 ETH (keep similar) |
| LARGE_TX | tx 5-20 ETH | tx 2-10 ETH |
| GAS_SPIKE | gas jumps 1.5x | gas jumps 2x (more meaningful on Arb) |
| LIQUIDATION | gas > 80 gwei | gas > 0.5 gwei AND txCount > 100 |
| QUIET | txCount < 5 | txCount < 3 |

### TickerTape Bug Fix

Events have `label` field but TickerTape reads `evt.message`. Fix: `evt.label || evt.message || evt.type`.

### Missing: ethPriceChange

`CityCanvas.jsx` reads `blockDataRef.current?.ethPriceChange` for sky tinting but this field doesn't exist. Add it to `useAlchemy`:

```js
const ethPriceChange = currentEthPrice && prevEthPrice
  ? (currentEthPrice - prevEthPrice) / prevEthPrice
  : 0;
```

---

## 4. Blockchain → City Visual Mapping

### ALL thresholds calibrated for Arbitrum (0.01-0.5 gwei gas, 1-100 txs/block)

### Pedestrian Density (transactionCount)

```
spawnRate = map(transactionCount, 0, 100, 1, 15) per block
walkSpeed = map(gasPrice, 0, 0.2, 0.3, 1.5)
maxOnScreen = 500, remove oldest when exceeded
```

On large tx (>10 ETH): 8 pedestrians immediately path toward nearest protocol building.

### Vehicle Traffic (transactionCount + gasPrice)

```
spawnRate = map(transactionCount, 0, 100, 0, 4) per block
driveSpeed = map(gasPrice, 0, 0.2, 0.5, 2.5)
maxOnScreen = 120
```

Vehicles ONLY travel on road rows/columns. On gas spike: all vehicles speed up for 5 seconds.

### City Lights (gasPrice) — Layer 2 glow overlays

```
low gas   (<0.03 gwei):  windows dim 50%, cool blue ambient, calm
normal    (0.03-0.1):    standard brightness, warm amber glow
high gas  (>0.1 gwei):   windows blaze 120%, amber-orange saturated,
                         street lights flicker
```

### Weather (block-to-block gas volatility)

```
volatility = abs(currentGas - prevGas) / max(prevGas, 0.001)

< 0.2:   clear — sharp edges, stars visible
0.2-0.5: haze — soft glow around lights, atmospheric blur
> 0.5:   storm — rain particles, lightning on extreme spikes
```

### Block Pulse Ripple — THE HEARTBEAT (Layer 2)

Every new block: a ripple circle expands from city center over 1.5 seconds.
Fades from 60% to 0% opacity. Color mapped from gasPrice:
- Blue (#4A90D9) at low gas
- Gold (#C9A84C) at normal
- Amber (#E8871A) at high

This is the most important ambient effect. Always visible, always firing.

### Large Transaction Event (tx > 10 ETH)

- Gold particle burst from city center
- Glowing gold vehicle spawns and drives a full road loop
- Radial glow pulse on the protocol building involved

### Liquidation Event (gas > 0.5 gwei AND txCount > 100)

- Red/violet particle burst at relevant building
- Nearby pedestrians flee outward
- Building emits red pulse glow for 3 seconds (Layer 2 overlay)

### Quiet Block (txCount < 3)

- No new spawns
- Pedestrians slow to 0.2 speed
- Ambient glow dims to 40%
- Weather clears to calm

---

## 5. Sponsor Building Treatment

### Visual Priority System

1. **Render last in Layer 1** — always on top in the depth sort
2. **2-cell clear zone** — no other buildings within 2 cells
3. **Branded ground platform** — unique ground tile under each sponsor (PixelLab generated)
4. **Large, always-visible labels** — protocol name + "SPONSOR" badge
5. **Unique animated effects** on Layer 2 — driven by REAL data, not sine waves

### Sponsor Effect → Real Data Mapping

| Sponsor | Effect | Data Source |
|---------|--------|-------------|
| Alchemy | Energy streams + RPC counter | `transactionCount` (they power the RPC) |
| Dune | Satellite dish + analytics bars | Rolling 10-block tx volume trend |
| LayerZero | Portal beams + bridge counter | `bridgeCount` from Alchemy |
| GMX | LED ticker + price display | Real ETH price from CoinGecko |
| Robinhood | Billboard + scrolling ticker | `protocolTxCounts` top 5 active |
| Fhenix | Shield dome + encryption counter | `transactionCount` (encrypted txs) |

---

## 6. Street-Level PixelLab Assets

Generate these assets to populate road corridors and empty spaces:

### Road Props (place along road corridors)
- Street lamp posts (2 variants)
- Traffic lights at intersections
- Benches (2 variants)
- Trash cans
- Fire hydrants

### Park/Plaza Props (place in empty cells near sponsors)
- Small trees (3 variants)
- Flower beds
- Fountains
- Park benches with canopy

### Atmospheric Props
- Food carts (place at intersections)
- Billboard/sign posts
- Bus stops

All generated at `view: "low top-down"` for isometric consistency, 32-48px size, `detail: "medium detail"`, `outline: "single color outline"`, `shading: "medium shading"`.

---

## 7. Performance Optimizations

### Mandatory

- `p.pixelDensity(1)` and `p.noSmooth()` on ALL canvases
- Viewport culling on ALL Layer 2 entities (not just buildings)
- Object pooling for pedestrians and vehicles
- Pre-rendered Layer 0 and Layer 1 buffers
- `hexRgb()` cache for all color parsing (already implemented)
- Module-scope constants for road sets (already implemented)
- O(1) neighborhood lookup (already implemented)

### New

- **Chunk-based ground rendering:** Divide 50x40 grid into 5x4 chunks of 10x10 tiles. Only re-render chunks that are visible.
- **Sprite atlas:** Combine frequently-used sprites into a single atlas image to reduce texture switches.
- **Entity LOD:** At zoom < 0.5, skip all pedestrian rendering. At zoom < 0.3, skip vehicles too.
- **Throttle sponsor effects:** Complex sponsor animations (Robinhood billboard) run at 15fps, not 30fps. Use `frameCount % 2 === 0` guard.
- **Remove Robinhood textWidth() calls:** Pre-compute all text widths once, cache in module scope.

### FPS Counter (dev-only)

Toggle with keyboard shortcut (e.g., `F` key). Not shown by default — hackathon judges don't need to see debug info. Show as small overlay: green >50fps, yellow 30-50, red <30.

---

## 8. Live Stats — Floating HUD (not side panel)

Floating transparent overlay in top-right area (not a side panel — preserves full city view):

```
Block #439,180,139  |  42 txs  |  0.04 gwei  |  $3,456 ETH
Population: 342  |  Vehicles: 87  |  Weather: Clear
```

Updated each block via React state. No canvas rendering.

---

## 9. Execution Order

Strict sequence. Confirm each step before proceeding.

| Step | Task | Verify |
|------|------|--------|
| 1 | Grid restructure — reserve road cells, reduce fillers, sponsor clear zones | Buildings don't overlap, roads visible |
| 2 | Three-canvas split — Layer 0/1/2 architecture | All 3 canvases render correctly |
| 3 | Layer 0+1 pre-rendering — ground and buildings render once | FPS > 55 with static city |
| 4 | Fix data pipeline — remove Dune, add CoinGecko, fix thresholds | Real data flowing, no fake values |
| 5 | Block pulse ripple — the heartbeat effect | Visible ripple every new block |
| 6 | City lights + weather — gas-driven atmosphere | Visual changes on gas price shifts |
| 7 | Pedestrian/vehicle culling + road pathfinding | Entities on roads, culled off-screen |
| 8 | Sponsor effects — wire to real data | Each sponsor shows live data |
| 9 | PixelLab street assets — trees, lamps, benches on roads | Streets feel populated |
| 10 | Polish — ticker bug fix, floating stats, event effects | Everything clean for demo |

**Gate:** Do NOT proceed past step 3 until FPS is confirmed above 55.
