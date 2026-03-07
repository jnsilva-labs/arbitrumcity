# Building Size Overhaul — Design Doc

**Date:** 2026-03-07
**Status:** Approved
**Deadline:** Sunday 2026-03-09

## Problem

Protocol buildings — the entire point of the visualization — are invisible. 90 of 120 protocols render at 16×16 pixels ("tiny" tier) because the TVL-based scoring formula gates 75% into the lowest tier. Meanwhile, ~3,000 filler buildings at "medium" tier (32-80px) are literally bigger than most protocols. The city looks like a field of anonymous dark towers, not a living blockchain ecosystem.

## Solution: Normalize + Promote + Urban Life

Three coordinated changes:

### 1. Normalized Target Heights (replaces spriteScale)

Instead of `spriteScale × sprite.width`, use `targetHeight / sprite.height` so every building in a tier renders at the same height regardless of source sprite dimensions.

| Tier | Old spriteScale | Old Rendered | **New targetHeight** | Grid Footprint |
|------|----------------|-------------|---------------------|----------------|
| mega | 4.0 | ~128px | **256px** | 3×3 |
| skyscraper | 2.8 | ~90px | **160px** | 2×2 |
| large | 1.8 | ~57px | **96px** | 1×1 |
| medium | 1.0 | ~32px | **64px** | 1×1 |
| tiny | 0.5 | ~16px | **32px** | 1×1 (fillers only) |

**No protocol is ever "tiny."** The smallest protocol renders at 64px (medium), always bigger than any filler.

### 2. Rank-Based Tier Assignment

Replace TVL-based scoring with rank-based percentile tiers:

| Rank | Tier | ~Count | Who |
|------|------|--------|-----|
| Top 6 | mega | 7 | Sponsors (Alchemy, Dune, LayerZero, GMX, Robinhood, Fhenix) + Arbitrum DAO |
| 7-20 | skyscraper | ~15 | Aave, Uniswap, Lido, EigenLayer, Pendle, Compound, Chainlink, Curve, Rocket Pool, Camelot, Ondo, Stargate, The Graph, Wormhole, Balancer |
| 21-55 | large | ~40 | Mid-tier protocols with meaningful TVL or usage |
| 56-120 | medium | ~58 | Remaining protocols — still clearly visible at 64px |

Implementation: Add an explicit `sizeTier` override to PROTOCOL_BUILDINGS entries, or sort by DEFAULT_TVL rank and assign tiers by index position.

### 3. Fillers → Urban Life

**Slash fillers from ~3,000 to ~300.**
- Remaining fillers max at 32px ("tiny" tier only)
- Styled as small shops, cafes, residential houses — clearly subordinate to protocols
- MAX_FILLERS = 300, MAX_INFILL = 0 (remove Phase 4 dense infill entirely)

**Freed space becomes living city:**
- Denser street trees along every road (expand existing FURNITURE_KIT placement)
- Park/plaza zones in each neighborhood — clusters of trees, benches, flower beds
- Pedestrian gathering areas at major intersections
- More room for existing pedestrians and vehicles to be visible

## Code Changes

### CityEngine.js
1. Replace `spriteScale` with `targetHeight` in SIZE_TIERS
2. New `assignTierByRank()` function — sort protocols by DEFAULT_TVL, assign by percentile
3. Mega footprint → 3×3 (from 2×2)
4. `MAX_FILLERS = 300`, remove Phase 4 infill
5. Filler buildings always "tiny" tier (32px max)
6. Add park/plaza zone generation in freed space

### CityCanvas.jsx
1. `renderBuildingsToBuffer()`: Change scaling from `sprite.width * tierScale` to `targetHeight / sprite.height * sprite.width` (maintain aspect ratio, normalize height)
2. Expand ground buffer street furniture density — more trees, benches per sidewalk cell
3. Add park rendering for designated park zones (clusters of trees, paths, benches)
4. Update `tierDims` in dynamic overlay to use targetHeight-based calculations

## What Stays The Same
- All 153 unique protocol sprites (already generated and registered)
- Hover tooltip system (multi-cell detection already fixed)
- Pedestrian/vehicle system (becomes more visible with fewer fillers)
- Neighborhood colors, roads, district personalities
- Block pulse, sponsor glows, data pipeline
- Street furniture kit infrastructure (just used more)

## Follow-Up Phase: Data-Driven Effects
After this sizing overhaul is complete, re-enable and verify all data-driven effects:
- Block pulse (expanding isometric ring, gas-colored)
- Sponsor glows (Alchemy=throughput, GMX=volatility, LayerZero=bridge activity, etc.)
- City lights (gasPrice-driven glow on buildings)
- Event detector visual effects (SWAP_SURGE, BRIDGE_ACTIVE, etc.)
- Day/night cycle tied to network activity
- Pedestrian density tied to txCount
- Vehicle density tied to TPS

## City Planner Principles
- **Hierarchy**: Protocol buildings are the skyline. Fillers are background texture.
- **Breathing room**: Open space between buildings makes them more impressive, not less.
- **Urban life**: Trees, parks, benches, pedestrians — a city is its public spaces, not just towers.
- **Readability**: Every protocol building should be identifiable at city-overview zoom level.
- **Neighborhood identity**: Each district has its own character expressed through building density, park style, and street furniture.
