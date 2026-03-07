# All-Unique Protocol Sprites Design

## Goal

Every Arbitrum protocol in the city gets its own unique PixelLab-generated isometric tile sprite. Protocols ranked by importance (TVL/metrics/activity) which determines building size. Sponsors are most prominent. Hover tooltip shows protocol name.

## Architecture

Protocol-first placement: rank all ~185 Arbitrum protocols by importance, assign size tier, generate unique sprites via PixelLab, place by tier (sponsors at neighborhood centers, smaller protocols toward edges). HTML overlay tooltip on hover. No grid expansion needed (95x76 has capacity for 185 protocols with spacing).

## Protocol Census

- **Currently defined:** 155 protocols in CityEngine
- **With unique sprites:** 45 (using dedicated iso_{name}.png)
- **Using generic sprites:** 110 (sharing sector generics)
- **To add:** ~30 more Arbitrum protocols
- **Total target:** ~185 protocols, ALL with unique sprites
- **New sprites needed:** ~140

## Importance Ranking → Size Tiers

### Tier 1: MEGA (6 protocols) — Sponsors
3x3 cell footprint, 64px PixelLab tiles, premium center positions

| Protocol | Sector | Why MEGA |
|----------|--------|----------|
| Alchemy | Infrastructure | Hackathon sponsor + judge |
| Dune | Infrastructure | Hackathon sponsor + judge |
| GMX | Derivatives | Hackathon sponsor, largest perp DEX |
| LayerZero | Bridge | Hackathon sponsor, top bridge infra |
| Robinhood Chain | Infrastructure | Hackathon sponsor |
| Fhenix | Infrastructure | Hackathon sponsor, FHE chain |

### Tier 2: SKYSCRAPER (~15 protocols)
2x2 cell footprint, 48px tiles, near-center positions

Top TVL/activity protocols: Uniswap, Aave, Camelot, Pendle, Chainlink, Arbitrum DAO, Radiant, Stargate, Lido, Compound, Curve, The Graph, Treasure, Ondo, Beefy

### Tier 3: LARGE (~35 protocols)
1x1 cells with 2-cell clear zone, 32px tiles

Major protocols with significant TVL/usage: Silo, Gains, Vertex, Morpho, Jones DAO, Hop, Synapse, Balancer, SushiSwap, PancakeSwap, Trader Joe, Frax, Yearn, Premia, Stryke, etc.

### Tier 4: MEDIUM (~70 protocols)
1x1 cells with 1-cell clear zone, 32px tiles

Mid-tier active protocols: Vela, MUX, HMX, Convex, Plutus, Aura, Celer, Axelar, Wormhole, Livepeer, Pyth, Safe, etc.

### Tier 5: SMALL (~60 protocols)
1x1 cells, no clearance, 32px tiles

Smaller/newer protocols filling out each neighborhood.

## Sprite Generation Plan

### PixelLab Parameters
- **Tool:** `create_isometric_tile`
- **Size:** 32px (standard), 48px (skyscraper), 64px (mega)
- **Detail:** "medium detail" for standard, "highly detailed" for mega/skyscraper
- **Outline:** "single color outline" (matches existing sprites)
- **Shading:** "basic shading" (matches existing)
- **View:** "low top-down" (isometric)
- **Tile shape:** "block"

### Generation Strategy
1. Fire 10-15 parallel `create_isometric_tile` calls per batch
2. Poll `get_isometric_tile` for completion (~15-30s each)
3. Download PNG immediately via tile download URL
4. Save to `public/assets/buildings/iso_{protocol_slug}.png`
5. Repeat for all ~140 protocols
6. Estimated total time: 45-90 min with aggressive parallelism

### Sprite Description Template
Each protocol gets a unique description based on its function:
- DeFi/DEX: "futuristic trading exchange tower with [protocol color] neon accents"
- Lending: "elegant bank building with [protocol color] vault doors"
- Bridge: "bridge/portal-themed building with energy connections"
- Gaming: "playful arcade/castle building with gaming elements"
- Infrastructure: "high-tech datacenter/antenna tower"
- Yield: "garden/greenhouse themed building with growing elements"
- etc.

### Naming Convention
`iso_{protocol_slug}.png` where slug = lowercase, hyphens replaced with underscores
Examples: `iso_gmx.png`, `iso_jones_dao.png`, `iso_trader_joe.png`

## Hover Tooltip

### Implementation
- HTML `<div>` overlay positioned at mouse cursor
- `mousemove` event on city canvas → throttled to 60fps
- Screen coords → `screenToWorld(mx, my)` → grid cell → building lookup
- Building lookup via `Map<cellKey, building>` populated during city init

### Tooltip Content
```
┌──────────────────────┐
│ 🏛 Aave              │
│ Lending · TVL: $2.1B │
└──────────────────────┘
```
- Protocol name (bold)
- Category badge + optional metric
- Styled with neighborhood color accent border

### Interaction
- Hover: show tooltip with 100ms delay (debounced)
- Click: open protocol website in new tab
- Leave: hide tooltip immediately

## Grid Capacity Check

- Total cells: 7,220
- Road cells: ~1,458
- Buildable: ~5,587
- Protocols need: 185 × ~5 cells avg (including clear zones) = ~925 cells
- Remaining for fillers: ~4,662 cells
- **No grid expansion needed**

## Files to Modify

1. `src/city/CityEngine.js` — Add ~30 new protocols, assign unique sprites, implement size tiers
2. `src/components/CityCanvas.jsx` — Add tooltip HTML overlay, hit detection, mouse event handlers
3. `public/assets/buildings/` — Add ~140 new PNG sprite files

## Timeline

| Phase | Task | Duration |
|-------|------|----------|
| 1 | Generate ~140 unique PixelLab sprites | 60-90 min |
| 2 | Update CityEngine: add protocols, assign sprites, implement sizing | 30 min |
| 3 | Implement hover tooltip system | 30 min |
| 4 | Polish & test | 30 min |
| **Total** | | **~3 hours** |
