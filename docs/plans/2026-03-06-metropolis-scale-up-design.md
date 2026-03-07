# Arbitrum City: Metropolis Scale-Up Design

**Date**: 2026-03-06
**Status**: Approved
**Goal**: Transform Arbitrum City from a flat grid of same-sized buildings into a massive, alive pixel art metropolis with dramatic height variation, street-level detail, and data-driven visuals.

## 1. Building Size Tier System

Four sprite size tiers based on protocol importance:

| Tier | Sprite Size | Grid Footprint | Criteria |
|------|------------|----------------|----------|
| Tiny | 32x48px | 1x1 | TVL < $50M or TX < 5k/day |
| Medium | 64x80px | 1x1 | TVL $50M-$300M or TX 5k-50k/day |
| Large | 80x128px | 1x2 | TVL $300M-$1B or TX 50k-200k/day |
| Skyscraper | 96x192px | 2x2 | TVL > $1B or TX > 200k/day, or isSponsor |

### Importance Score

```
score = (normalizedTVL * 0.6) + (normalizedTxVolume * 0.4)
```

- Sponsors get 2x multiplier (guaranteed Large or Skyscraper)
- Re-calculated every Alchemy poll (4s)
- Tier-up triggers smooth 2-second growth animation

### Protocol Tier Mapping (initial)

**Skyscrapers**: GMX, Uniswap, Aave, Camelot, Arbitrum Foundation, LayerZero, Robinhood, Fhenix, Alchemy, Dune

**Large**: Radiant, Pendle, Gains, SushiSwap, Curve, 1inch, Balancer, Stargate

**Medium**: Jones DAO, Plutus, Dopex, Vela, MUX, Vertex

**Tiny**: Smaller/generic protocols, filler buildings

### Rendering Fix

Current bug: all sprites render at native 64x64 regardless of building type. Fix: scale sprites based on tier and use appropriately-sized sprite assets per tier.

## 2. Sprite Production Plan

### Phase 1 — Skyscrapers (96x192px) — 10-12 sprites

Hero buildings defining the skyline:
- GMX Tower (trading terminal skyscraper)
- Uniswap Tower (pink/purple)
- Aave Tower (ghost-themed)
- Camelot Castle (medieval fantasy)
- LayerZero Bridge (towering bridge structure)
- Robinhood Chain HQ (green financial tower)
- Fhenix Citadel (encrypted fortress)
- Alchemy Spire (golden tech tower)
- Dune Observatory (data analytics tower)
- Arbitrum Foundation HQ (tallest — central government)

### Phase 2 — Large Buildings (80x128px) — 8-10 sprites

Mid-rise towers for important protocols.

### Phase 3 — Tiny Buildings (32x48px) — 5-8 sprites

Small shops, apartments, market stalls for density.

### Phase 4 — Street Furniture (procedural)

Streetlights, trees, benches, bus stops — drawn with p5.js.

### Existing Sprites

Current 70+ sprites at 64x64 become the Medium tier. Render at 64x80 (slight vertical stretch). Zero rework needed.

### Art Style

- Left face brighter (light from top-left), color x 1.12
- Right face darker, color x 1.08
- Top face brightest, color x 1.15
- Cyberpunk: neon accents, glowing windows
- Window glow responds to day/night cycle
- Use Pixel Lab for generating sprite assets

## 3. LOD System & Street-Level Detail

### LOD Tiers

| Zoom | Level | Detail |
|------|-------|--------|
| < 0.4x | Overview | Buildings as colored blocks, neighborhood labels |
| 0.4-0.8x | City | Full sprites, tiny dot pedestrians (2px), vehicle dots (3px) |
| 0.8-1.5x | Street | Detailed pedestrians (8-10px), recognizable vehicles (12px), streetlights |
| > 1.5x | Close-up | Animated pedestrians, vehicle types, building signage, street furniture |

### Enhanced Pedestrians

- Size: 8-10px tall at Street LOD (4x current)
- 6 types: business suit, hoodie, hardhat, casual, runner, tourist
- 2-frame walking cycle
- Walk along roads, pause at intersections, cluster near active buildings
- Data-driven density: more pedestrians near high-TX buildings
- Max: 500 (up from 300)

### Enhanced Vehicles

- Size: 10-14px at Street LOD
- 4 types: sedan, taxi (yellow), delivery truck, motorcycle
- Smooth road movement with turns
- Headlight glow at night
- Data-driven: trade volume drives DeFi hub traffic
- Max: 120 (up from 60)

### Street Furniture (Close-up LOD)

- Streetlights every 3-4 tiles, glow at night
- Small pixel trees (2-3 per block)
- Benches, bus stops
- Neon signs on building sides

## 4. Data-Driven City Effects

### Alchemy (polls every 4s)

| Data | Visual Effect |
|------|--------------|
| Block TX count | City-wide pedestrian density |
| Gas price | Sky color intensity (high gas = orange haze) |
| Protocol TX counts | Building activity glow/pulse |
| Swap count | Vehicle traffic near DEX buildings |
| Bridge count | Animated beam effects from LayerZero tower |
| Total value | Value ticker hologram above Arbitrum Foundation HQ |

### Dune (polls every 5min, fix 404s)

| Data | Visual Effect |
|------|--------------|
| TVL by protocol | Primary building height/tier signal |
| Top protocols | Billboard/leaderboard on tallest skyscraper |
| Gas history | Skyline smog particles |
| Active users | Pedestrian variety and density |
| TX volume | Secondary sizing + road busyness |

### Sponsor-Specific Effects

| Sponsor | Effect |
|---------|--------|
| GMX | Market ticker LED on building face, green/red flash on big trades |
| LayerZero | Beam arcs to destination chain markers on city edges |
| Robinhood Chain | Crowd gathering outside proportional to active users |
| Fhenix | Shield shimmer proportional to encrypted TX count |
| Alchemy | Glowing data streams flowing up the tower |
| Dune | Satellite dish rotation/pulse on data refresh |

### Building Activity States

1. **Dormant** (< 10 TX): Dim windows, muted colors
2. **Active** (10-100): Normal brightness, window glow
3. **Busy** (100-500): Bright, subtle pulse, rising particles
4. **On Fire** (500+): Intense glow, rapid pulse, fire particles, lit neon signs

## 5. City-First UI

### Full-Screen City

The city canvas takes 100% of the viewport. No permanent side panels.

### Floating HUD (always visible, minimal)

- **Top-left**: Block number + gas gauge (small, game-style HUD)
- **Bottom**: Scrolling ticker tape with real-time events
- **Top-right**: Zoom controls + overlay toggle buttons

### Toggle-able Overlays

- **[D] Data Dashboard**: Slides from left — TVL leaderboard, sparklines, protocol rankings
- **[S] Sponsor Spotlight**: Slides from right — rotating sponsor cards with deep metrics
- **[I] Info Mode**: Hover any building for floating tooltip (name, TVL, TX, 24h change)

### Click-to-Inspect

Click any building to zoom in and show a detailed protocol card with all Alchemy/Dune data.

### Ticker Tape

Thin bottom bar scrolling real-time blockchain events:
- Color-coded by type: green (swaps), blue (bridges), purple (staking), orange (NFT)
- Pulls from Alchemy classified transactions

## Technical Notes

- Grid: 50x40 (2000 cells), may need expansion for density
- Large buildings occupy multiple cells (1x2 for Large, 2x2 for Skyscraper)
- Multi-cell collision detection needed
- Day/night cycle: 5-minute full cycle, affects all LOD levels
- Performance: LOD system naturally reduces draw calls at overview zoom
- Sprite loading: p5.js v2 Promise-based loadImage() already working
