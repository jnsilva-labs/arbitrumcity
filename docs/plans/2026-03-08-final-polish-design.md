# Final Polish Design — Arbitrum City Hackathon

**Date:** 2026-03-08
**Deadline:** Sunday 2026-03-09

## Section 1: HUD Overhaul (NEWHERO Integration)

Replace inline HUD in App.jsx with NEWHERO 4-panel layout.

### Top Bar
- Centered "ARBITRUM CITY" title — 14-16px Press Start 2P, gold (#C9A84C)
- "A LIVING BLOCKCHAIN" subtitle
- LIVE indicator (pulsing red dot)
- Sits above all panels at top of screen

### Top-Left Panel (300px wide)
- ETH PRICE — real from useAlchemy `ethPrice`, 24h% from `ethPriceChange24h`
- GAS — `gasPrice` with color dot (blue < 0.05, white < 0.1, gold < 0.5, amber > 0.5 gwei)
- BLOCK — `blockNumber` with gold flash animation on new block
- BLOCK TIME — derived from block timing

### Top-Right Panel (300px wide)
- THIS BLOCK — `transactionCount` (large 22px number)
- TX sparkline — rolling block history bars, gas-colored
- RESIDENTS — live `pedestrians.length` from CityEngine
- VEHICLES — live `vehicles.length` from CityEngine

### Bottom-Left Panel (300px wide)
- MARKET SENTIMENT — long/short bar derived from `ethPriceChange` momentum
- EST. TVL — from `tvlEstimate` (Alchemy-derived)
- WEATHER — current weather state from WeatherSystem

### Bottom-Right Panel (300px wide)
- LIVE EVENTS — scrolling feed from EventDetector
- Sponsor badges: ALCHEMY, DUNE, GMX, LZ, FHENIX

### Panel Styling (all panels)
- Background: `rgba(8,11,20,0.80)` + `backdrop-filter: blur(10px)`
- Border: `1px solid rgba(201,168,76,0.25)`
- Gold corner accent dots (4px squares at each corner)
- Shadow: `0 10px 15px -3px rgba(0,0,0,0.5)`

### Bottom Sponsor Bar
- "Powered by" with sponsor names — BIGGER text than current
- Full width, fixed at very bottom

## Section 2: Neighborhood Navigation

Re-enable CityNav.jsx (currently commented out in App.jsx).

- Position neighborhood pills between bottom HUD panels (centered)
- Minimap below bottom-right panel or inside it
- Zoom controls (+/−/FIT) adjacent to minimap
- Click pill → flyTo neighborhood center
- Keyboard shortcuts (arrows, +/−, Home)

## Section 3: Entity Collision Fix

Road-constrained movement — no per-frame AABB checks needed.

### Vehicles
- Already spawn on ROAD_ROWS/ROAD_COLS
- Constrain movement to road cells only
- At intersections, pick random perpendicular road direction
- Use isRoadCell() to validate each movement step

### Pedestrians
- Validate waypoints against isRoadCell() during path generation
- Skip or snap waypoints that land on building territory
- Sidewalk offset: pedestrians walk 2-4px offset from road center

### Boats
- Already on water perimeter — no changes needed

## Section 4: Vehicle & Boat Sprites (PixelLab)

### Vehicles (3 sprites)
- Sedan: blue (#44AAFF), 32x32px, isometric low top-down
- Taxi: yellow (#FFCC00), 32x32px, isometric low top-down
- Van: gray (#888888), 32x32px, isometric low top-down

### Boats (2 sprites)
- Ferry: gray, 48x32px, isometric low top-down
- Bridge boat: purple/gold, 48x32px (LayerZero/Stargate branded)

### Sprite Settings
- View: low top-down (matching city perspective)
- Outline: single color black outline
- Shading: basic shading
- Detail: medium detail
