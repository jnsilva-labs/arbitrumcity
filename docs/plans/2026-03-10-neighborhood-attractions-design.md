# Neighborhood-Specific Parks, Attractions & Trees

**Date:** 2026-03-10
**Status:** Approved

## Goal

Fill empty cells in the 115×86 city grid with neighborhood-specific landmarks, props, and themed trees generated via PixelLab `create_map_object`. Each of 15 neighborhoods gets a full themed set that reflects its urban personality.

## Approach

**Option A (selected):** All assets via `create_map_object` with two detail tiers — medium shading for landmarks, basic for props/trees. Transparent backgrounds, isometric view, consistent pixel art style.

## Asset Specifications

| Category | Canvas Size | Shading | Outline | View | Footprint |
|----------|------------|---------|---------|------|-----------|
| Landmarks | 64px | medium | single color | high top-down | 3×3 cells |
| Props | 32px | basic | single color | high top-down | 1×1 cell |
| Trees | 48px | basic | selective | high top-down | 1×1 cell |

**File naming:** `public/assets/buildings/iso_{neighborhood}_{type}_{name}.png`

## Asset Inventory (68 total)

### Row 0 — Financial Core (y: 10-22)

**DeFi District** (`defi`, color #12AAFF)
- Landmark: `defi_landmark_fountain` — Trading Floor fountain, glass/steel monument with scrolling ticker
- Props: `defi_prop_terminal` — Swap terminal kiosk | `defi_prop_sculpture` — Liquidity pool sculpture
- Tree: `defi_tree_holographic` — Holographic money tree with glowing blue digital leaves

**Lending Quarter** (`lending`, color #9B59B6)
- Landmark: `lending_landmark_bank` — Grand Bank, marble pillared entrance with vault door
- Props: `lending_prop_atm` — ATM booth | `lending_prop_vault` — Safety deposit box monument
- Tree: `lending_tree_hedge` — Pruned hedge tree, manicured institutional topiary

**Derivatives Row** (`derivatives`, color #FFCF46)
- Landmark: `derivatives_landmark_pit` — Futures Pit arena, open trading floor with bell
- Props: `derivatives_prop_meter` — Risk meter totem | `derivatives_prop_alarm` — Margin call alarm post
- Tree: `derivatives_tree_candle` — Chart candle tree, trunk like a candlestick, green/red canopy

**Options Alley** (`options`, color #E74C3C)
- Landmark: `options_landmark_pavilion` — Options Garden pavilion, gazebo with Greek columns
- Props: `options_prop_vane` — Volatility wind vane | `options_prop_board` — Premium pricing board
- Tree: `options_tree_bonsai` — Precision-trimmed bonsai tree

### Row 1 — Mixed Use (y: 23-35)

**Yield Gardens** (`yield`, color #2BC672)
- Landmark: `yield_landmark_greenhouse` — Botanical Greenhouse, glass dome with plants inside
- Props: `yield_prop_basket` — Harvest basket stand | `yield_prop_compost` — Compost bin | `yield_prop_watering` — Watering can station
- Tree: `yield_tree_fruit` — Lush fruit-bearing tree with golden fruits

**Bridge District** (`bridge`, color #00D4FF)
- Landmark: `bridge_landmark_lighthouse` — Harbor Lighthouse, tall beacon with blue signal light
- Props: `bridge_prop_anchor` — Anchor monument | `bridge_prop_crates` — Cargo crate stack | `bridge_prop_buoy` — Navigation buoy
- Tree: `bridge_tree_driftwood` — Coastal wind-swept driftwood tree

**NFT & Gaming Zone** (`gaming`, color #FF007A)
- Landmark: `gaming_landmark_arcade` — Pixel Arcade, neon-lit retro arcade building
- Props: `gaming_prop_cabinet` — Retro game cabinet | `gaming_prop_joystick` — Joystick sculpture | `gaming_prop_easel` — Pixel art easel
- Tree: `gaming_tree_neon_palm` — Neon palm tree, trunk wrapped in LED strips, pink/purple fronds

**Infrastructure Hub** (`infra`, color #9DCCED)
- Landmark: `infra_landmark_server` — Server Tower, tall rack with blinking LEDs
- Props: `infra_prop_dish` — Satellite dish | `infra_prop_junction` — Cable junction box | `infra_prop_cooling` — Cooling unit
- Tree: `infra_tree_circuit` — Circuit tree, angular branches with LED leaves

### Row 2 — Institutional (y: 36-48)

**RWA Boulevard** (`rwa`, color #DAA520)
- Landmark: `rwa_landmark_courthouse` — Courthouse with columns and scales of justice
- Props: `rwa_prop_deed` — Property deed monument | `rwa_prop_gold` — Gold bar stack
- Tree: `rwa_tree_oak` — Tall stately old-growth oak

**Governance Plaza** (`governance`, color #213147)
- Landmark: `governance_landmark_hall` — Town Hall clock tower with Arbitrum-blue dome
- Props: `governance_prop_ballot` — Ballot box | `governance_prop_podium` — Podium stand | `governance_prop_flag` — Flag pole
- Tree: `governance_tree_olive` — Ancient olive tree, symbol of peace

### Row 3 — Staking + Exchange (y: 49-59)

**Staking Heights** (`staking`, color #4DA6FF)
- Landmark: `staking_landmark_vault` — Validator Vault, reinforced building with lock symbol
- Props: `staking_prop_chest` — Reward chest | `staking_prop_epoch` — Epoch countdown display
- Tree: `staking_tree_crystal` — Crystal tree, mineral formations with purple/blue crystals

**Aggregator Strip** (`aggregator`, color #FF9966)
- Landmark: `aggregator_landmark_bazaar` — Market Bazaar tent, colorful awning market stall
- Props: `aggregator_prop_comparison` — Price comparison board | `aggregator_prop_signpost` — Routing signpost
- Tree: `aggregator_tree_lantern` — Lantern tree, branches hung with glowing paper lanterns

### Row 4 — Southern Expansion (y: 60-75)

**Social Hub** (`social`, color #FF69B4)
- Landmark: `social_landmark_amphitheater` — Community Amphitheater, open-air stage with seats
- Props: `social_prop_bubble` — Chat bubble sculpture | `social_prop_board` — Event board | `social_prop_selfie` — Selfie spot frame
- Tree: `social_tree_cherry` — Pink cherry blossom, social gathering vibe

**AI & Analytics** (`ai`, color #00E5CC)
- Landmark: `ai_landmark_lab` — Neural Lab, futuristic dome with data streams
- Props: `ai_prop_robot` — Robot planter | `ai_prop_hologram` — Hologram projector | `ai_prop_crystal` — Data crystal
- Tree: `ai_tree_binary` — Binary tree, geometric fractal-branching with cyan glow

**Perpetuals Row** (`perps`, color #C490FF)
- Landmark: `perps_landmark_colosseum` — Trading Colosseum, circular arena with PnL scoreboard
- Props: `perps_prop_bell` — Liquidation bell | `perps_prop_gauge` — Leverage gauge | `perps_prop_ticker` — Funding rate ticker
- Tree: `perps_tree_flame` — Flame tree, fiery red/orange canopy

## Code Integration

### New Data Structure

```js
const NEIGHBORHOOD_ATTRACTIONS = {
  defi: {
    landmark: { sprite: 'defi_landmark_fountain', footprint: 3 },
    props: ['defi_prop_terminal', 'defi_prop_sculpture'],
    tree: 'defi_tree_holographic'
  },
  // ... 15 neighborhoods
};
```

### Placement Rules

1. **Landmarks**: Placed near neighborhood center, 3×3 footprint, AFTER protocol buildings but BEFORE fillers. One per neighborhood.
2. **Props**: Scattered in empty cells adjacent to or near the landmark, 1×1 footprint. 2-4 per neighborhood.
3. **Trees**: Replace procedural tree rendering in street furniture system. Each neighborhood uses its own themed tree sprite via `getSprite()` instead of p5.js primitives.

### Rendering

- Landmarks and props rendered into the **building buffer** via existing `renderBuildingsToBuffer()` pipeline
- Trees rendered via `getSprite(tree_key)` in the street furniture system, replacing the current procedural `rect()`/`ellipse()`/`triangle()` calls
- All sprites loaded through existing `buildSpriteMap()` with new entries

### Sprite Map Updates

Add entries to `buildSpriteMap()` for all 68 new assets following existing pattern:
```js
map.set('defi_landmark_fountain', loadImage('/assets/buildings/iso_defi_landmark_fountain.png'));
```

## Asset Count Summary

| Category | Per Neighborhood | Total |
|----------|-----------------|-------|
| Landmarks | 1 | 15 |
| Props | 2-3 | 38 |
| Trees | 1 | 15 |
| **Total** | **4-5** | **68** |

## Generation Plan

PixelLab `create_map_object` calls batched in waves of 5-8 parallel requests.
- Wave 1-2: All 15 landmarks (medium shading, 64px)
- Wave 3-5: All 38 props (basic shading, 32px)
- Wave 6-7: All 15 trees (basic shading, 48px)
- Total: ~9 waves, ~15-30s per asset async
