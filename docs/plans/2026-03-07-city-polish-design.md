# Arbitrum City Polish & Enhancement Design

**Date:** 2026-03-07
**Status:** Approved via brainstorming session

## Overview

Seven enhancements to make Arbitrum City feel like a living, explorable cyberpunk metropolis with smooth 60fps performance.

---

## 1. Performance Optimization

**Goal:** Smooth 60fps "live feed" feel even with upcoming features.

- **Viewport culling tightening:** Outskirts loop already culls, but tighten margin from 8-tile full scan to only visible tiles based on camera bounds.
- **LOD gating:** Skip sponsor effects when zoom < 0.5, skip data effects when zoom < 0.4, skip text rendering when zoom < 0.5.
- **Ground caching:** Render static ground tiles (roads, grass, water base) to off-screen `p5.Graphics` buffer. Re-render only every ~60 frames or on camera change. Draw cached buffer each frame instead of 2000+ individual tiles.
- **Pre-compute sprite dimensions:** Calculate scaled sprite width/height per tier once on init, not per-frame.

---

## 2. Navigation System (CityNav.jsx)

**Goal:** Easy exploration with neighborhood awareness.

### Minimap (bottom-left, 180x120px)
- Colored blocks per neighborhood matching district accent color
- White viewport rectangle showing current camera view
- Click minimap to jump camera there
- Semi-transparent dark background

### Neighborhood Buttons (top bar)
- 12 horizontal scrollable pills, accent-colored per district
- Click to smooth-pan camera to neighborhood center
- Active neighborhood highlighted based on camera position

### Zoom Controls (bottom-right)
- `+` / `-` buttons, "Fit All" button
- Current zoom % display

### Keyboard Shortcuts
- Arrow keys: pan camera
- `+`/`-`: zoom in/out
- `Home`: fit all
- `1-9`, `0`: jump to neighborhoods 1-10

### Camera Transitions
- 500ms ease-out lerp for all programmatic camera moves

All UI is React/Tailwind overlay — NOT inside p5 canvas.

---

## 3. Building Spacing & Neighborhood Identity

### Sponsor Buffer Zone
- 1-tile clear buffer (N/S/E/W + diagonals) around all sponsor buildings and skyscraper-tier protocol buildings
- Mark adjacent cells as `reserved: true` during `initCity()` — filler buildings skip reserved cells
- Ensures big protocol buildings never get visually blocked

### Neighborhood Ground Identity
- Increase `NEIGHBORHOOD_TINT` multiplier so ground tiles are distinctly colored per district
- Add colored border glow lines on road tiles at neighborhood edges
- Road tiles between neighborhoods act as natural visual separators

---

## 4. Robinhood Times Square Ticker

**Goal:** NYSE/Nasdaq-style wraparound LED billboard — the most visually impressive sponsor effect.

### 3 Stacked LED Screens (wrapping building top half)
1. **Top row:** Scrolling ticker tape — crypto symbols, prices, % change, green/red coloring
2. **Middle row:** Rotating sparkline chart (sine wave approximation cycling through assets)
3. **Bottom row:** Volume bar equalizer — 12-16 bars bouncing with simulated volume data

### Visual Style
- LED dot-matrix aesthetic: 2×3 pixel grids per character cell
- Bright green ambient glow cast on surrounding ground at night
- Scales with `tierScale` for consistent look at all zoom levels
- Dark bezels between screen rows

---

## 5. Bridge Transaction Ferry Boats

**Goal:** Water comes alive with cross-chain bridge traffic.

### Boat Types
- **LayerZero ferry:** Indigo/white glow, sleek speedboat shape (~10px)
- **Stargate cargo:** Yellow/gold glow, wider hull (~14px)
- **Generic bridge:** Neutral gray, small tugboat (~8px)

### Behavior
- Bridge TX spawns a boat at nearest shore, sails toward faint destination "island" silhouette
- Return boats sail back representing incoming transfers
- TX value affects boat size and speed — whale transfers get larger, faster boats
- Calm periods: 2-3 idle boats docked at shore
- High volume: up to 20 active boats

### Rendering
- Simple isometric boat shape with 3-chevron wake trail
- At night: small lantern glow on each boat
- Skip rendering when zoom < 0.4
- Max 20 boats (reuse vehicle update pattern — position lerp along path)

---

## 6. NFT Snapshot (Stretch Goal)

**Goal:** Each moment of the city is unique based on chain state, making it mintable.

### Visual Variations by Chain State
- Gas price → weather (sunny/cloudy/storm/lightning) — already exists
- ETH price direction → subtle sky color tint (green=up, red=down) — NEW
- Total TVL → city "prosperity" (more lit windows, brighter signs at high TVL) — NEW
- Active wallets → pedestrian/vehicle density — already exists

### Snapshot Mechanism
- "Mint" button in UI captures canvas via `p5.toDataURL()`
- Packages metadata: block number, gas price, TVL, timestamp, weather state
- For hackathon demo: show metadata JSON + PNG preview (actual contract optional)

---

## 7. Pixel Lab Characters & Environment

### Characters (6 types, 8 directions + walk animation)
1. Business person (suit, briefcase) — DeFi/Governance
2. Developer (hoodie, laptop bag) — Infrastructure/Gaming
3. Trader (blazer, phone) — Derivatives/Options
4. Tourist (backpack, camera) — roaming
5. Robot/android (metallic, glowing eyes) — Aggregator/Bridge
6. Farmer (overalls, straw hat) — Yield Gardens

### Environment Objects (isometric, transparent BG)
- Trees: oak, pine, cherry blossom (3 variants)
- Street furniture: bench, street lamp, fountain, trash can, fire hydrant, mailbox
- Props: food cart, billboard/digital sign, bus stop shelter

### Budget
- ~12 character creations (6 chars + 6 walk anims)
- ~12 environment objects
- Total: ~24 Pixel Lab creations (of 5000/month budget)

---

## Implementation Priority

1. Performance optimization (unblocks everything else)
2. Building spacing (quick CityEngine change)
3. Navigation system (CityNav.jsx — biggest UX win)
4. Neighborhood identity (ground tints + border glow)
5. Robinhood Times Square ticker
6. Boats
7. Pixel Lab characters & environment (parallel with above)
8. NFT snapshot (stretch goal, last)
