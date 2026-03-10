# Performance & Visual Polish — Design Doc

**Date:** 2026-03-09
**Goal:** Fix visual bugs + targeted performance wins. No architecture changes.

---

## Problem

1. **Performance is sluggish** — ~4,500 draw calls/frame, ground buffer rebuilds 4x/sec
2. **Vehicle headlights/taillights broken** — `targetX`/`targetY` undefined → NaN direction vectors
3. **Procedural street lamps look rough** when zoomed in

## Approach: Surgical Strikes

Fix the 3 highest-impact bugs/bottlenecks with minimal code changes. No rendering architecture changes.

---

## Fix 1: Vehicle targetX/targetY NaN Bug

**Root cause:** `CityCanvas.jsx` reads `veh.targetX` and `veh.targetY` (lines ~2582-2583) but `CityEngine.js` never sets these properties on vehicle objects. Result: `nx`, `ny` direction vectors are NaN, headlights/taillights render at garbage positions.

**Fix:** In the vehicle rendering section of CityCanvas.jsx, compute the next waypoint from the vehicle's route at render time:

```js
// Get next waypoint from route for direction vector
const route = vehicleRoutes[veh.routeName];
if (route && route.length > 1) {
  const nextIdx = (veh.routeIdx + 1) % route.length;
  const nextWp = route[nextIdx];
  const ddx = nextWp.x - veh.x;
  const ddy = nextWp.y - veh.y;
  const dist = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
  nx = ddx / dist;
  ny = ddy / dist;
}
```

**Impact:** Headlights, taillights, and vehicle sprite rotation all start working correctly.

## Fix 2: Stop Ground Buffer Rebuilding for Water Animation

**Root cause:** Every 8 frames, `waterFrameOffsetRef` increments and sets `needsBufferRebuildRef = true`. This triggers a full 128x96 grid re-render ~4 times/second — the single biggest performance killer.

**Fix:** Move water animation to the dynamic Layer 2. Draw animated water tiles directly in the p5 draw loop (only for visible water cells in viewport). The ground buffer keeps a static water base tile.

**Impact:** Eliminates ~4 full-grid redraws/second. Ground buffer only rebuilds on pan/zoom.

## Fix 3: Sprite-Based Street Lamps + Reduced Glow

**Current state:** 499 procedural lamps, 3 draw calls each = ~1,500 draw calls/frame. Procedural posts and head glows look rough when zoomed in.

**Fix:**
- Use `street-lamp.png` sprite (from `public/assets/environment/`) — bake into the **building buffer** at startup. Zero per-frame cost for the lamp posts themselves.
- Keep a **subtle ground glow** at night only: 50% current radius (`LAMP_LIGHT_RADIUS_X`: 48→24, `Y`: 24→12), drawn only when `lampOn > 0.3` and only for lamps in viewport.
- Remove the procedural post rectangle and head glow ellipse entirely — the sprite handles those.

**Impact:** ~1,400 draw calls/frame eliminated. Lamps look like actual pixel art instead of procedural shapes.

## Fix 4: Sponsor Effects — No Change

Sponsor effects stay at current LOD gate (`scale >= 0.4`). They remain visible at default zoom. No changes needed.

## Fix 5: Grid Shrink 128x96 → 115x86

**Rationale:** ~185 protocol buildings + ~250 fillers = ~435 buildings. Current 128x96 (12,288 cells) has significant empty space. 115x86 (9,890 cells) is ~20% fewer cells while maintaining density.

**Changes required:**
- `GRID_W`: 128→115, `GRID_H`: 96→86
- Recalculate neighborhood boundaries (city area: ~95×66 from offset 10,10)
- Update sponsor hardcoded positions proportionally
- Recalibrate vehicle route arterial detection threshold
- Update chain island positions
- Update water/coastline zone depths

**Impact:** 20% fewer cells to process, tighter city feel, all buildings still fit.

## Fix 6: Reduce Entity Caps

| Entity | Before | After |
|--------|--------|-------|
| Vehicles | 120 | 80 |
| Pedestrians | 150 | 100 |
| Boats | 30 | 20 |

**Impact:** ~33% fewer dynamic entities to update and draw per frame.

---

## Expected Outcome

| Metric | Before | After |
|--------|--------|-------|
| Draw calls/frame | ~4,500 | ~1,500-2,000 |
| Ground buffer rebuilds | ~4/sec | 0 (only on pan/zoom) |
| Lamp draw calls | ~1,500 | ~100 (glow only, at night) |
| Grid cells | 12,288 | 9,890 |
| Dynamic entities | 300 | 200 |

City should feel noticeably smoother with better zoomed-in visual quality for lamps and vehicles.
