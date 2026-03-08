# Living City Design — Visibility, Theming & Data-Driven Activity

**Date:** 2026-03-07
**Status:** Approved
**Goal:** Transform Arbitrum City from a dense static grid into a living, breathing city where each neighborhood has distinct character, pedestrians and vehicles are clearly visible, and on-chain activity drives visual density.

## Context

After the 10-step restructure, the city is dense (~1200 fillers) and runs smoothly on pre-rendered buffers. However:
- Pedestrians (4px) and vehicles (6px) are invisible against 48-200px buildings
- Every non-road cell is filled — no parks, plazas, or breathing room
- All neighborhoods look the same (generic procedural fillers)
- 282 sector-specific building sprites exist but may not render correctly
- Streets are present but hard to see without sidewalk buffers
- Data-driven activity (TVL, txCount) doesn't visually manifest

## Approach: Hybrid A+B — Zoning + Density Gradient

80% Approach A (zone templates) + 20% Approach B (probabilistic spacing for remaining cells). Data-driven activity overlaid on top.

---

## 1. Zoning System

### Cell Types
- `building` — filler placement allowed
- `road` — ROAD_ROWS [9,10,19,20,29,30] / ROAD_COLS [11,12,23,24,36,37] (unchanged)
- `sidewalk` — 1-cell buffer on each side of every road corridor (empty, furniture allowed)
- `park` — themed open space (green/nature tiles, trees, benches)
- `plaza` — hard-surface open space (stone/neon tiles)
- `landmark` — reserved for signature neighborhood feature (3×3 or 4×4)

### Cell Budget (50×40 = 2000 cells)
| Type | Count | % |
|------|-------|---|
| Road | ~504 | 25% |
| Sidewalk | ~200 | 10% |
| Park/Plaza | ~100 | 5% |
| Landmark | ~16 | 1% |
| Protocol buildings | ~80 | 4% |
| Fillers (deterministic) | ~600 | 30% |
| Remaining (probabilistic) | ~500 | 25% |

Remaining ~500 cells: density gradient — cells closer to neighborhood center have higher building chance, cells near edges/roads have higher park/empty chance.

### Sidewalk Rules
- Every road cell gets a 1-cell-wide sidewalk on each side (perpendicular to road direction)
- ROAD_ROW cells: sidewalk cells at row ±1 (rows 8,11,18,21,28,31)
- ROAD_COL cells: sidewalk cells at col ±1 (cols 10,13,22,25,35,38)
- Sidewalk cells: no buildings, but street furniture allowed
- Creates 4-cell-wide visual corridors: sidewalk + road + road + sidewalk

### Signature Landmarks (1 per neighborhood)
| Neighborhood | Landmark Type | Size | Grid Location |
|---|---|---|---|
| DeFi District | Trading Floor Plaza | 3×3 | Center of sector |
| Lending Quarter | Bank Courtyard | 3×3 | Center of sector |
| Derivatives Row | Futures Pit | 3×3 | Center of sector |
| Options Alley | Options Garden | 2×3 | Center of sector |
| Yield Gardens | Botanical Garden | 4×4 | Center of sector |
| Bridge District | Harbor Pier | 3×3 | Center of sector |
| NFT & Gaming Zone | Arcade Park | 4×4 | Center of sector |
| Infrastructure Hub | Server Farm Court | 3×3 | Center of sector |
| RWA Boulevard | Financial Plaza | 3×3 | Center of sector |
| Governance Plaza | Town Hall Square | 3×3 | Center of sector |
| Staking Heights | Staking Tower Garden | 3×3 | Center of sector |
| Aggregator Strip | Market Bazaar | 3×3 | Center of sector |

Landmarks are rendered as themed ground tiles (not buildings) — open spaces where activity concentrates.

---

## 2. Pedestrian & Vehicle Visibility

### Pedestrians
- **Sprite scale: 2× (64px effective size)** — clearly visible against 64px tiles
- **Spawn rate: txCount / 3** per block (up from txCount / 10)
- **MAX_PEDESTRIANS: 200** (up from 150)
- **Sidewalk preference**: Pedestrians walk on sidewalk cells, not through buildings
- **All 6 character types**: business, developer, trader, tourist, robot, farmer
- **Data-driven clustering**: High-TVL protocols spawn 3× more foot traffic in adjacent cells

### Vehicles
- **Body size: 16px wide** isometric diamond (up from 6px)
- **Spawn rate: tps / 10** (up from tps / 50)
- **MAX_VEHICLES: 80** (up from 40)
- **Headlight trails**: 4-frame afterglow trail behind each vehicle
- **Data-driven**: More vehicles on roads adjacent to busy protocols
- **4 types**: sedan (blue), taxi (yellow), van (gray), sports (red)

### Road Visibility
- 4-cell-wide corridors (sidewalk + 2 road + sidewalk)
- Sidewalk ground tile: lighter gray than road
- Street furniture ON sidewalks: lamps, benches, trees (neighborhood-themed)

---

## 3. Neighborhood Theming

### Ground Tile Tinting (per neighborhood)
Each neighborhood gets a subtle ambient tint on its ground buffer cells:
| Neighborhood | Tint Color | Opacity |
|---|---|---|
| DeFi District | rgba(18,170,255) | 0.05 |
| Lending Quarter | rgba(155,89,182) | 0.05 |
| Derivatives Row | rgba(255,207,70) | 0.05 |
| Options Alley | rgba(231,76,60) | 0.05 |
| Yield Gardens | rgba(43,198,114) | 0.08 |
| Bridge District | rgba(0,212,255) | 0.05 |
| NFT & Gaming | rgba(255,0,122) | 0.08 |
| Infrastructure | rgba(157,204,237) | 0.05 |
| RWA Boulevard | rgba(218,165,32) | 0.05 |
| Governance Plaza | rgba(33,49,71) | 0.08 |
| Staking Heights | rgba(30,144,255) | 0.05 |
| Aggregator Strip | rgba(255,107,53) | 0.05 |

### Street Furniture Kits (3 kits)
1. **Tech Kit** (DeFi, Derivatives, Infrastructure, Aggregator):
   - Neon lamp posts (neighborhood-colored glow)
   - Holographic benches
   - Data terminal sprites

2. **Nature Kit** (Yield, Options, Staking, RWA):
   - Trees: cherry blossom (Yield), oak (Staking), pine (Options/RWA)
   - Stone benches
   - Flower beds (procedural colored dots)

3. **Urban Kit** (Lending, Bridge, Gaming, Governance):
   - Street lamps (warm glow)
   - Metal benches
   - Food carts, arcade machines (Gaming), bollards

Furniture placement on sidewalk cells:
- Lamps: every 5 cells
- Benches: every 7 cells
- Trees: every 4 cells (Nature Kit neighborhoods only)

### Building Variety Fix
- Ensure filler sprite keys resolve to sector-specific PNGs: `iso_{sectorId}_{sizeTier}_{variant}.png`
- Each neighborhood: 8 tiny + 6 medium + 4 large + 4 skyscraper = 22 unique looks
- No cross-sector contamination — DeFi fillers only use DeFi sprites

---

## 4. Data-Driven Activity

### TVL → Foot Traffic
- Protocol TVL mapped to pedestrian density multiplier:
  - < $10M: 1× (baseline)
  - $10M-$100M: 1.5×
  - $100M-$1B: 2×
  - > $1B: 3×
- More pedestrians spawn near and walk toward high-TVL buildings

### txCount → Vehicle Traffic
- Roads adjacent to protocols with high recent txCount get more vehicles
- Swap-heavy protocols → taxi traffic (yellow)
- Bridge protocols → ferry/boat activity on perimeter

### gasPrice → Atmosphere
- Low gas (< 0.05 gwei): calm, blue tint, slow pedestrians
- High gas (> 0.1 gwei): energetic, amber tint, fast pedestrians, more vehicles

### Active Protocols → Glow
- Protocols with transactions in last block get building glow effect
- Glow intensity proportional to tx count
- Neighborhood-colored glow radiating from building sprite

---

## 5. Implementation Complexity

### Files to Modify
- `src/city/CityEngine.js` — Zoning system, sidewalk generation, landmark placement, density gradient, spawn rate changes
- `src/components/CityCanvas.jsx` — Sprite scaling, street furniture rendering, sidewalk tiles, landmark ground tiles, neighborhood tinting
- `src/city/DynamicLayer.js` (if exists) — Pedestrian/vehicle size changes

### Performance Considerations
- Ground buffer re-render now includes sidewalk tiles and neighborhood tints — still pre-rendered, no frame cost
- Landmark ground tiles are static — pre-rendered in ground buffer
- Street furniture is static — pre-rendered in building buffer
- Pedestrian/vehicle scaling is just a draw-time multiplier — no extra cost
- ~600 fillers vs ~1200 = faster initial buffer generation

### Risk Mitigation
- Sidewalk cells are determined algorithmically from road positions — no manual mapping
- Landmark positions computed from neighborhood bounds center — no manual coordinates
- Furniture placement is deterministic (modulo-based spacing) — consistent across reloads
