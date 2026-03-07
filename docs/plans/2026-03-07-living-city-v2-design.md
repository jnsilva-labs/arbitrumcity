# Living City v2 Design — Grid Expansion, District Personality & Data Atmosphere

**Date:** 2026-03-07
**Status:** Approved
**Goal:** Expand the city grid for breathing room, give each district unique character and ambient effects, and make live blockchain data visually felt without reading numbers. Light UI polish.

## Context

After the Living City v1 implementation (zoning, sidewalks, landmarks, themed furniture, boosted pedestrians/vehicles), the city is differentiated and running smoothly. Three remaining problems:

1. Grid is too dense — 680 buildings in 1,496 buildable cells (45% density)
2. All districts still move the same — same pedestrian speed, same vehicle types, same ambient feel
3. Live data (txCount, gasPrice, ETH price) doesn't manifest as atmosphere — you have to read numbers

## Decisions Made

- Grid: 75×60 (moderate expansion, not full double)
- Gas thresholds: Arbitrum-calibrated (0.01-0.5 gwei, NOT Ethereum 10-60 gwei)
- ETH price drives weather + global hue (green=up, red=down)
- Gas price drives building glow color (blue=cheap, amber=expensive)
- txCount drives brightness + crowd density
- All 10 steps ship — no cuts
- UI: "ARBITRUM CITY" centered top with prominence

---

## 1. Grid Expansion (50×40 → 75×60)

### New Constants
```
GRID_COLS = 75
GRID_ROWS = 60
```

### Road System (1-tile-wide, every 6th cell)
Pattern: 5 building columns + 1 road column, repeating.

```
ROAD_COLS = new Set([5, 11, 17, 23, 29, 35, 41, 47, 53, 59, 65, 71])  // 12 columns
ROAD_ROWS = new Set([5, 11, 17, 23, 29, 35, 41, 47, 53, 59])          // 10 rows
```

### Cell Budget (75×60 = 4,500 cells)
| Type | Count | % |
|------|-------|---|
| Road | ~1,350 | 30% |
| Sidewalk | ~300 | 7% |
| Protocol buildings | ~80 | 2% |
| Fillers | ~600 | 13% |
| Open space (parks/plazas/empty) | ~2,170 | 48% |

22% building density — abundant breathing room.

### Sidewalk System
1-cell buffer on each side of every road (perpendicular). Computed algorithmically:
- For each ROAD_ROW r: sidewalk at r-1 and r+1
- For each ROAD_COL c: sidewalk at c-1 and c+1
- Skip if cell is itself a road

### Neighborhood Remapping
```
Row 1 (y: 0-14):  DeFi(x:0-17)  | Lending(x:18-35)  | Derivatives(x:36-53) | Options(x:54-74)
Row 2 (y: 15-29): Yield(x:0-17) | Bridge(x:18-35)    | Gaming(x:36-53)      | Infra(x:54-74)
Row 3 (y: 30-44): RWA(x:0-35)                        | Governance(x:36-74)
Row 4 (y: 45-59): Staking(x:0-35)                    | Aggregator(x:36-74)
```

### Buffer Sizes
- Ground buffer: ~5,500 × 2,800 (~61MB) — safe
- Building buffer: ~5,500 × 3,400 (~75MB) — safe
- Total ~136MB — well under Chrome 256MB limit

### Migration
1. Protocol buildings keep grid positions (all within old 50×40 area)
2. New road positions computed — buildings on road tiles shift to nearest empty slot
3. Fillers regenerated across full 75×60 with density gradient
4. Collision audit: check all building pair bounding boxes, resolve overlaps
5. Landmarks re-centered in expanded neighborhood bounds

---

## 2. District Personality Engine

### DISTRICT_PERSONALITY Config

Each district defines: pedType, pedBehavior, vehicleType, ambientParticles, lightingColor, crowdMultiplier, specialEffects.

#### Movement Pattern Types
- `straight` — Direct A→B waypoint paths (DeFi, Bridge)
- `erratic` — Random direction changes mid-path, fast bursts then stops (Derivatives, Aggregator)
- `meandering` — Sinusoidal offset on waypoint paths, drift side to side (Yield)
- `deliberate` — Slow with periodic stops, face buildings (Options, RWA, Governance)
- `static` — Spawn near building, barely move, "staking" in place (Staking)

#### Full District Table

| District | Ped Sprite | Movement | Vehicle | Crowd× | Lighting |
|----------|-----------|----------|---------|--------|----------|
| DeFi | trader | straight, fast | black sedan, fast | 1.5 | Cool blue-green |
| Lending | business | deliberate, cluster | standard sedan | 1.0 | Warm gold |
| Derivatives | trader | erratic, burst+stop | sports car (fastest) | 1.2 | High contrast white |
| Options | developer | deliberate, face buildings | standard | 0.9 | Amber focused |
| Yield | farmer | meandering, organic | NONE | 0.7 | Soft green (always calm) |
| Bridge | tourist | straight, never stop | truck/van (large) | 1.3 | Electric blue |
| Gaming | robot | groups 2-4, cluster | colorful, slow | 1.8 | Cycling hues |
| Infra | developer | grid-aligned 90° only | utility van | 0.8 | Industrial white-blue |
| RWA | business | deliberate, gesture | luxury sedan (slowest) | 1.0 | Warm gold prestigious |
| Governance | business | deliberate, form lines | standard | 0.9 | Deep navy formal |
| Staking | developer | static, stand still | NONE | 0.3 | Deep blue meditative |
| Aggregator | trader | erratic, fast switching | standard, fast | 1.1 | Matrix green |

#### Ambient Particle Types (procedural, no sprites needed)
- **Ticker tape** (DeFi): 2×4px green rectangles drifting up
- **Gold coins** (Lending): 3px gold circles floating up slowly
- **Price arrows** (Derivatives): 3px triangles, red/green based on gas direction
- **Chart lines** (Options): thin amber lines, horizontal drift
- **Leaves** (Yield): 2×3px green ovals drifting sideways + up
- **Portal pulses** (Bridge): expanding rings from district center
- **Sparkles** (Gaming): 2px white/pink/cyan dots with flash-fade
- **Blueprint grid** (Infra): faint white lines on ground tiles
- **Golden shimmer** (RWA): small gold particles on building facades
- **Sonar rings** (Staking): expanding blue circles from buildings, 3s cycle
- **Data streams** (Aggregator): thin bright lines between building pairs, 1s fade
- **None** (Governance): dignified silence

#### Special Effects
1. **Gaming confetti**: On LARGE_TX/WHALE events → burst 50 colorful particles
2. **Yield calm override**: Ignores gas-driven speed multipliers — always serene pace
3. **Staking sonar pings**: Expanding circles every 3s from Staking buildings

#### Character Type Mapping (80/20 split)
Each district spawns its primary type 80% of the time, random other types 20%.

---

## 3. Data-Driven Atmosphere

Three independent visual channels read from three data sources:

### Channel 1: ETH Price → Weather + Global Hue (City's Mood)

Source: CoinGecko ethPriceChange (hourly). Refreshes every 60s.

| ETH Change | Weather | Global Hue Overlay | Brightness |
|------------|---------|---------------------|------------|
| Up > 5% | Clear, golden sun | Green-gold rgba(80,200,80,0.06) | +30% |
| Up 1-5% | Clear | Light green rgba(80,180,80,0.03) | +15% |
| Flat ±1% | Neutral | None | ±0% |
| Down 1-5% | Overcast, clouds | Light red rgba(200,80,80,0.03) | -10% |
| Down > 5% | Storm — rain, lightning | Deep red rgba(220,50,50,0.06) | -25% |

ETH up > 5%: Full celebration — confetti from skyscrapers, all lights max.
ETH down > 5%: Rain regardless of other signals, red warning on DeFi/Lending/RWA.

### Channel 2: Gas Price → Building Glow Color (City's Temperature)

Source: Alchemy gasPrice (per block). Arbitrum-calibrated thresholds.

| Gas (gwei) | Window Glow | Road Ambient | Building Edge |
|------------|-------------|--------------|---------------|
| < 0.02 | Blue rgba(40,120,255) | Cool blue | None |
| 0.02-0.05 | White rgba(200,200,220) | Neutral | None |
| 0.05-0.1 | Gold rgba(255,200,80) | Amber | Gold edge glow |
| > 0.1 | Red-orange rgba(255,120,40) | Hot | Pulsing heat glow |

Vehicle speed scales with gas: 1.0× at low, 1.5× at high.

### Channel 3: txCount → Brightness + Crowds (City's Energy)

Source: Alchemy transactionCount (per block).

| txCount | City State | Pedestrians | Vehicles | Light Level |
|---------|-----------|-------------|----------|-------------|
| < 10 | Ghost town | 5-15 | 2-5 | 20% |
| 10-50 | Light | 20-60 | 10-20 | 50% |
| 50-200 | Moderate | 60-120 | 20-50 | 80% |
| 200-500 | Busy | 120-180 | 50-70 | 100% |
| 500+ | Rush hour | 180-200 | 70-80 | 100% + bloom |

Formula: `brightness = Math.min(1.0, 0.2 + txCount / 400)`

### Secondary: Block Time → Weather Modifier

```
deviation = (currentBlockTime - avg10BlockTime) / avg10BlockTime
< -0.1: Clear weather faster
-0.1 to 0.1: No effect
0.1 to 0.3: Worsen weather (add haze)
> 0.3 or > 20s: Add lightning to whatever weather exists
```

### Secondary: TVL Estimate → District Density

Source: Alchemy tvlEstimate (rolling sum of txs > 1 ETH × ethPrice).

- Current > rolling average: DeFi, Lending, RWA get 1.5× crowd
- Current < rolling average: Those districts get 0.7× crowd
- Display: "~$X TVL (est.)" in stats panel

### Block Pulse — The Heartbeat

- **Trigger**: Every new block
- **Shape**: Isometric ring (diamond outline) from city center
- **Animation**: 0 → 800px radius over 1.5s, ease-out, opacity 0.6 → 0.0
- **Color**: Gas-mapped (blue → white → gold → red-orange)
- **Thickness**: 1 + min(3, floor(txCount / 100)) px
- **Layer**: ABOVE weather, BELOW UI. Always visible. Never subtle.

---

## 4. UI/UX Polish

### Branding
- "ARBITRUM CITY" — **top-center**, large, bold, Arbitrum blue gradient
- Tagline: "A Living Blockchain" — small, elegant, below title
- Block # and ETH price flank title on sides

### Navigation
- Minimap → bottom-right (standard game position)
- Neighborhood pills → bottom-center, color-coded, slightly larger
- Zoom controls → in minimap corner

### Ticker & Sponsors
- Ticker: 20% taller, larger font
- Sponsor logos: 15% bigger, subtle glow

### Stats Panels
- Gas price, ETH price, block # as most prominent numbers
- Light readability pass

---

## 5. Performance Considerations

- Grid expansion: buffer re-render is one-time (still pre-rendered, no frame cost)
- District particles: max 15 per district per second = ~180 total, well within budget
- Weather particles: existing system handles up to 400 rain drops
- Hue overlay: single tinted rectangle per frame (negligible)
- Movement patterns: same waypoint system, just different path modifiers
- Block pulse: single expanding shape per frame

---

## 6. Implementation Order

1. Grid expansion (75×60) + road system + collision audit → screenshot verify
2. Neighborhood remapping + sidewalks + landmarks
3. District personality config object
4. Pedestrian behavior per district (movement patterns + character types)
5. Ambient particle system per district
6. Gas price → building glow color temperature
7. txCount → brightness + crowd density
8. ETH price → weather + global hue
9. Block time → weather modifier
10. TVL → district-specific density
11. Block pulse heartbeat (enhance existing)
12. UI/UX polish (branding, navigation, ticker)
13. Final verification + polish pass
