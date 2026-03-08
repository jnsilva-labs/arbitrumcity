# City Polish & Enhancement Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Transform Arbitrum City into a smooth, navigable, visually stunning cyberpunk metropolis with 60fps performance, neighborhood identity, sponsor building prominence, water boats, Times Square ticker, and Pixel Lab character/environment sprites.

**Architecture:** 8 tasks executed in dependency order. Performance optimization first (unblocks everything), then building spacing (CityEngine change), navigation UI (new React component), neighborhood identity (ground rendering), Robinhood ticker (sponsor effect), boats (new system), Pixel Lab assets (API generation + wiring), NFT snapshot (stretch goal).

**Tech Stack:** Vite + React 19 + p5.js v2 + Tailwind CSS v4. Rendering in CityCanvas.jsx (p5 draw loop). City state in CityEngine.js. UI overlays in React/Tailwind.

---

### Task 1: Performance Optimization

**Files:**
- Modify: `src/components/CityCanvas.jsx` (ground caching, LOD gating, viewport culling)

**Context:**
- CityCanvas.jsx is ~1870 lines. The `p.draw()` function starts at line 1074.
- Ground tiles rendered at lines 1228-1314 (iterates all 2000 grid cells every frame).
- Outskirts rendered at lines 1132-1226 (iterates 8-tile margin = ~3700 tiles every frame).
- Sponsor effects at lines 249-770 (called at line 1747 for every sponsor building every frame).
- Data effects at lines 772-908 (called for active buildings every frame).
- Text rendering: 18+ `p.text()` calls scattered across effects and labels.
- Existing LOD checks: pedestrians/vehicles split at scale 0.8, LayerZero labels at scale 0.8.
- Camera refs: `camRef` (line 1004), `scaleRef` (line 1005).

**Step 1: Add ground cache buffer**

Add a `groundCacheRef` using `p5.Graphics` to cache static ground tiles. In the p5 `setup()` function (around line 1030), create the off-screen buffer. Replace the ground tile loop (lines 1228-1314) with a cache-check-and-draw pattern.

```javascript
// Add ref near line 998
const groundCacheRef = useRef(null);
const groundCacheDirtyRef = useRef(true);
const lastCamRef = useRef({ x: 0, y: 0, scale: 0 });

// In setup() after canvas creation (~line 1035):
groundCacheRef.current = p.createGraphics(p.width * 2, p.height * 2);

// In draw(), replace ground tile loop (lines 1228-1314) with:
const cam = camRef.current;
const scale = scaleRef.current;
const camChanged = Math.abs(cam.x - lastCamRef.current.x) > 2 ||
                   Math.abs(cam.y - lastCamRef.current.y) > 2 ||
                   Math.abs(scale - lastCamRef.current.scale) > 0.01;

if (groundCacheDirtyRef.current || camChanged || fc % 120 === 0) {
  const gc = groundCacheRef.current;
  gc.clear();
  // Render ground tiles to gc instead of p
  // (copy existing ground tile code but use gc.fill(), gc.noStroke(), etc.)
  groundCacheDirtyRef.current = false;
  lastCamRef.current = { x: cam.x, y: cam.y, scale: scale };
}
// Draw cached ground
p.image(groundCacheRef.current, /* positioned to match camera */);
```

**Important:** The ground cache approach requires careful coordinate math because the ground is rendered in world-space (inside the camera transform). A simpler approach that still helps: just skip ground tiles that are off-screen using tighter viewport bounds.

**Step 2: Add LOD gating for effects and text**

In `drawSponsorEffects()` (line 249), add early return based on zoom:

```javascript
function drawSponsorEffects(p, building, cx, cy, w, h, fc, tierScale) {
  const scale = /* pass scaleRef.current as parameter */;
  if (scale < 0.4) return; // Skip all sponsor effects when zoomed way out
  // ... existing code
}
```

In `drawDataEffects()` (line 772), same pattern:
```javascript
function drawDataEffects(p, building, cx, cy, w, h, fc, tierScale) {
  const scale = /* pass scaleRef.current as parameter */;
  if (scale < 0.35) return; // Skip data effects at extreme zoom out
  // ... existing code
}
```

For text rendering in neighborhood labels (lines 1316-1358), gate behind zoom check:
```javascript
// Line 1316: Add zoom gate
if (scaleRef.current < 0.3) { /* skip neighborhood labels entirely */ }
```

For building labels (lines ~1670-1750), gate behind zoom:
```javascript
// Before sponsor label block (~line 1670):
if (scaleRef.current < 0.5) continue; // skip all building labels when zoomed out
```

**Step 3: Tighten outskirts viewport culling**

The outskirts loop (lines 1132-1226) already skips interior cells but iterates ALL margin tiles. Add viewport bounds check early in the loop:

```javascript
// Inside outskirts loop, after computing screen position:
const screenX = /* worldToScreen x */;
const screenY = /* worldToScreen y */;
if (screenX < minX - 100 || screenX > maxX + 100 || screenY < minY - 100 || screenY > maxY + 100) continue;
```

The viewport bounds (`minX/maxX/minY/maxY`) are already computed at lines 1117-1130 for the main building culling. Reuse those same bounds for outskirts.

**Step 4: Pre-compute sprite scale dimensions**

Add a `tierScaleCache` object computed once in setup or on first draw:

```javascript
// Near refs (~line 998):
const tierScaleCacheRef = useRef(null);

// In draw(), before building loop:
if (!tierScaleCacheRef.current) {
  tierScaleCacheRef.current = {};
  for (const [tier, config] of Object.entries(SIZE_TIERS)) {
    const s = config.spriteScale;
    tierScaleCacheRef.current[tier] = {
      spriteScale: s,
      scaledW: TILE_W * s,
      scaledH: TILE_W * s * 2, // approximate sprite height
    };
  }
}
```

Use cached values in the building render loop instead of recomputing `tierScale` each frame.

**Step 5: Verify and commit**

Run: `cd /Users/jnsilva/Claude/Arbitrum\ City/arbitrum-city && npm run build`
Expected: Build succeeds with no errors.

Open in browser, verify:
- Zoomed out: sponsor effects and labels disappear (LOD gating working)
- Zoomed in: everything renders normally
- Panning: no visual glitches from culling
- FPS feels smoother (fewer draw calls at distance)

Commit: `git add -A && git commit -m "perf: LOD gating, tighter culling, pre-computed sprite scales"`

---

### Task 2: Building Spacing (Sponsor Buffer Zone)

**Files:**
- Modify: `src/city/CityEngine.js` — `initCity()` function (lines 640-748)

**Context:**
- `initCity()` Phase 1 (lines 641-671) places protocol buildings at hardcoded grid coords.
- Phase 2 (lines 673-738) fills ALL remaining empty cells with filler buildings.
- Grid is flat array: `grid[gy * GRID_COLS + gx]`
- Sponsor buildings: Alchemy (47,12), Dune (41,15), Robinhood (12,25), Fhenix (46,6)
- Additionally LayerZero and GMX are sponsors. Find their grid coords in PROTOCOL_BUILDINGS (lines 124-242).
- Skyscraper-tier protocol buildings (score ≥ 0.50) should also get buffers.

**Step 1: Add reserved cells set after protocol placement**

After Phase 1 (protocol placement, line 671), add a reserved cells set:

```javascript
// After all protocol buildings placed (~line 671):
const reservedCells = new Set();
for (let i = 0; i < grid.length; i++) {
  const b = grid[i];
  if (!b) continue;
  // Buffer sponsors and skyscraper+ tier buildings
  if (b.isSponsor || b.sizeTier === 'skyscraper' || b.sizeTier === 'mega') {
    const bx = i % GRID_COLS;
    const by = Math.floor(i / GRID_COLS);
    // Mark 8-neighbor cells as reserved
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const rx = bx + dx, ry = by + dy;
        if (rx >= 0 && rx < GRID_COLS && ry >= 0 && ry < GRID_ROWS) {
          const ri = ry * GRID_COLS + rx;
          if (!grid[ri]) reservedCells.add(ri);
        }
      }
    }
  }
}
```

**Step 2: Skip reserved cells in filler placement**

In Phase 2 filler loop (line 677), add reserved check:

```javascript
// Line 677, change from:
if (grid[gy * GRID_COLS + gx]) continue;
// To:
const cellIdx = gy * GRID_COLS + gx;
if (grid[cellIdx] || reservedCells.has(cellIdx)) continue;
```

**Step 3: Verify and commit**

Run: `npm run build`
Expected: Build succeeds.

Open browser, check that sponsor buildings (Alchemy, Dune, etc.) have visible 1-tile gaps around them. RWA tower should no longer be blocked.

Commit: `git add src/city/CityEngine.js && git commit -m "feat: 1-tile buffer zone around sponsor and skyscraper buildings"`

---

### Task 3: Navigation System (CityNav.jsx)

**Files:**
- Create: `src/components/CityNav.jsx`
- Modify: `src/App.jsx` — import and render CityNav, pass camera refs
- Modify: `src/components/CityCanvas.jsx` — expose camera refs + add keyboard handlers + add lerp animation

**Context:**
- Camera: `camRef` (line 1004), `scaleRef` (line 1005) in CityCanvas.
- CityCanvas is forwardRef (line 994). Currently exposes nothing via useImperativeHandle.
- Grid center computed at line 1111: `const gridCenterX = (GRID_COLS / 2) * TILE_W`, `gridCenterY = (GRID_ROWS / 2) * TILE_H / 2`.
- `worldToScreen(gx, gy)` exported from CityEngine.js (line 333): returns `{ x: (gx - gy) * (TILE_W/2), y: (gx + gy) * (TILE_H/2) }`.
- NEIGHBORHOODS array (CityEngine lines 104-117) has bounds (x1,y1,x2,y2) and color per district.
- The p5 canvas occupies the full screen. React overlays sit on top via absolute positioning.

**Step 1: Expose camera control API from CityCanvas**

In CityCanvas.jsx, add `useImperativeHandle` to expose camera getters/setters:

```javascript
// After refs block (~line 1015), add:
const cameraTargetRef = useRef(null); // { x, y, scale, startTime }

useImperativeHandle(ref, () => ({
  getCam: () => camRef.current,
  getScale: () => scaleRef.current,
  setCam: (x, y) => { camRef.current = { x, y }; },
  setScale: (s) => { scaleRef.current = Math.max(0.2, Math.min(3.0, s)); },
  // Smooth camera transition
  flyTo: (worldX, worldY, targetScale, durationMs = 500) => {
    cameraTargetRef.current = {
      fromX: camRef.current.x, fromY: camRef.current.y,
      fromScale: scaleRef.current,
      toX: worldX, toY: worldY, toScale: targetScale,
      startTime: Date.now(), duration: durationMs,
    };
  },
  getGridSize: () => ({ cols: GRID_COLS, rows: GRID_ROWS }),
  getCanvasSize: () => p5Ref.current ? { w: p5Ref.current.width, h: p5Ref.current.height } : { w: 0, h: 0 },
}));
```

In `p.draw()`, add lerp animation before camera transform (before line 1109):

```javascript
// Camera lerp animation
const target = cameraTargetRef.current;
if (target) {
  const elapsed = Date.now() - target.startTime;
  const t = Math.min(elapsed / target.duration, 1);
  const ease = 1 - Math.pow(1 - t, 3); // ease-out cubic
  camRef.current.x = target.fromX + (target.toX - target.fromX) * ease;
  camRef.current.y = target.fromY + (target.toY - target.fromY) * ease;
  scaleRef.current = target.fromScale + (target.toScale - target.fromScale) * ease;
  if (t >= 1) cameraTargetRef.current = null;
}
```

**Step 2: Add keyboard navigation**

In the p5 sketch's `p.keyPressed()` handler (add if not exists, after `p.mouseWheel` ~line 1842):

```javascript
p.keyPressed = () => {
  const PAN_STEP = 80;
  const ZOOM_STEP = 0.15;
  switch (p.key) {
    case 'ArrowLeft': camRef.current.x += PAN_STEP; break;
    case 'ArrowRight': camRef.current.x -= PAN_STEP; break;
    case 'ArrowUp': camRef.current.y += PAN_STEP; break;
    case 'ArrowDown': camRef.current.y -= PAN_STEP; break;
    case '+': case '=': scaleRef.current = Math.min(3.0, scaleRef.current + ZOOM_STEP); break;
    case '-': case '_': scaleRef.current = Math.max(0.2, scaleRef.current - ZOOM_STEP); break;
  }
};
```

**Step 3: Create CityNav.jsx**

New file: `src/components/CityNav.jsx`

This React component renders three overlay sections:
1. **Top bar:** 12 neighborhood pills (horizontal scroll)
2. **Bottom-left:** Minimap (180×120 canvas showing colored blocks + viewport rect)
3. **Bottom-right:** Zoom controls (+, -, Fit All)

```jsx
import { useRef, useEffect, useCallback } from 'react';
import { NEIGHBORHOODS, worldToScreen, TILE_W, TILE_H } from '../city/CityEngine.js';

const GRID_COLS = 50;
const GRID_ROWS = 40;

export default function CityNav({ canvasRef }) {
  const minimapRef = useRef(null);
  const animFrameRef = useRef(null);

  // Neighborhood center in camera coords
  const flyToNeighborhood = useCallback((hood) => {
    if (!canvasRef.current) return;
    const cx = (hood.x1 + hood.x2) / 2;
    const cy = (hood.y1 + hood.y2) / 2;
    const world = worldToScreen(cx, cy);
    // flyTo needs cam offset, not world pos — compute from grid center
    const gridCenterX = (GRID_COLS / 2) * TILE_W;
    const gridCenterY = (GRID_ROWS / 2) * TILE_H / 2;
    const targetCamX = -(world.x - gridCenterX);
    const targetCamY = -(world.y - gridCenterY);
    canvasRef.current.flyTo(targetCamX, targetCamY, 1.0, 600);
  }, [canvasRef]);

  const fitAll = useCallback(() => {
    if (!canvasRef.current) return;
    canvasRef.current.flyTo(0, 0, 0.55, 500);
  }, [canvasRef]);

  const zoomIn = useCallback(() => {
    if (!canvasRef.current) return;
    const s = canvasRef.current.getScale();
    canvasRef.current.setScale(Math.min(3.0, s + 0.2));
  }, [canvasRef]);

  const zoomOut = useCallback(() => {
    if (!canvasRef.current) return;
    const s = canvasRef.current.getScale();
    canvasRef.current.setScale(Math.max(0.2, s - 0.2));
  }, [canvasRef]);

  // Minimap canvas rendering
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = 180, H = 120;
    canvas.width = W;
    canvas.height = H;

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(10, 15, 30, 0.85)';
      ctx.fillRect(0, 0, W, H);

      // Draw neighborhood blocks
      const scaleX = W / GRID_COLS;
      const scaleY = H / GRID_ROWS;
      for (const hood of NEIGHBORHOODS) {
        ctx.fillStyle = hood.color + '66'; // 40% opacity
        const x = hood.x1 * scaleX;
        const y = hood.y1 * scaleY;
        const w = (hood.x2 - hood.x1 + 1) * scaleX;
        const h = (hood.y2 - hood.y1 + 1) * scaleY;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = hood.color + 'AA';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(x, y, w, h);
      }

      // Draw viewport rectangle
      if (canvasRef.current) {
        const cam = canvasRef.current.getCam();
        const scale = canvasRef.current.getScale();
        const cs = canvasRef.current.getCanvasSize();
        if (cs.w > 0) {
          // Approximate viewport in grid coords
          const viewW = cs.w / (TILE_W * scale);
          const viewH = cs.h / (TILE_H * scale);
          const viewCenterX = GRID_COLS / 2 - cam.x / (TILE_W * scale);
          const viewCenterY = GRID_ROWS / 2 - cam.y / (TILE_H * scale);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.strokeRect(
            (viewCenterX - viewW / 2) * scaleX,
            (viewCenterY - viewH / 2) * scaleY,
            viewW * scaleX,
            viewH * scaleY
          );
        }
      }

      animFrameRef.current = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [canvasRef]);

  // Click on minimap to pan
  const handleMinimapClick = (e) => {
    if (!canvasRef.current) return;
    const rect = minimapRef.current.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / rect.width;
    const my = (e.clientY - rect.top) / rect.height;
    const gridX = mx * GRID_COLS;
    const gridY = my * GRID_ROWS;
    const world = worldToScreen(gridX, gridY);
    const gridCenterX = (GRID_COLS / 2) * TILE_W;
    const gridCenterY = (GRID_ROWS / 2) * TILE_H / 2;
    canvasRef.current.flyTo(-(world.x - gridCenterX), -(world.y - gridCenterY), canvasRef.current.getScale(), 400);
  };

  return (
    <>
      {/* Top: Neighborhood pills */}
      <div className="fixed top-16 left-0 right-0 z-30 flex justify-center pointer-events-none">
        <div className="flex gap-1.5 px-3 py-1.5 overflow-x-auto max-w-[90vw] pointer-events-auto
                        bg-black/40 backdrop-blur-sm rounded-full border border-white/10">
          {NEIGHBORHOODS.map((hood) => (
            <button
              key={hood.id}
              onClick={() => flyToNeighborhood(hood)}
              className="px-2.5 py-1 rounded-full text-[10px] font-mono whitespace-nowrap
                         border border-white/20 hover:border-white/50 transition-all cursor-pointer
                         hover:scale-105 active:scale-95"
              style={{
                backgroundColor: hood.color + '33',
                color: hood.color,
                textShadow: `0 0 6px ${hood.color}88`,
              }}
            >
              {hood.name}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom-left: Minimap */}
      <div className="fixed bottom-4 left-4 z-30 pointer-events-auto">
        <canvas
          ref={minimapRef}
          onClick={handleMinimapClick}
          className="rounded-lg border border-white/20 cursor-crosshair shadow-lg"
          style={{ width: 180, height: 120 }}
        />
      </div>

      {/* Bottom-right: Zoom controls */}
      <div className="fixed bottom-4 right-4 z-30 flex flex-col gap-1.5 pointer-events-auto">
        <button onClick={zoomIn}
          className="w-9 h-9 rounded-lg bg-black/50 backdrop-blur-sm border border-white/20
                     text-white font-mono text-lg hover:bg-white/20 transition-all cursor-pointer">
          +
        </button>
        <button onClick={zoomOut}
          className="w-9 h-9 rounded-lg bg-black/50 backdrop-blur-sm border border-white/20
                     text-white font-mono text-lg hover:bg-white/20 transition-all cursor-pointer">
          −
        </button>
        <button onClick={fitAll}
          className="w-9 h-9 rounded-lg bg-black/50 backdrop-blur-sm border border-white/20
                     text-white font-mono text-[8px] hover:bg-white/20 transition-all cursor-pointer"
          title="Fit All">
          FIT
        </button>
      </div>
    </>
  );
}
```

**Step 4: Wire CityNav into App.jsx**

In `src/App.jsx`:

```javascript
// Add import (~line 16):
import CityNav from './components/CityNav.jsx';

// In JSX, after CityCanvas (~line 220):
<CityNav canvasRef={canvasRef} />
```

**Step 5: Verify and commit**

Run: `npm run build`
Expected: Build succeeds.

Open browser, verify:
- 12 neighborhood pills visible at top, clicking one smooth-pans camera to that district
- Minimap in bottom-left shows colored blocks + white viewport rectangle
- Clicking minimap pans camera to clicked location
- Zoom +/- buttons work in bottom-right
- Arrow keys pan, +/- zoom, FIT resets view
- Camera transitions are smooth (500-600ms ease-out)

Commit: `git add -A && git commit -m "feat: navigation system — minimap, neighborhood buttons, zoom controls, keyboard shortcuts"`

---

### Task 4: Neighborhood Identity (Stronger Ground Tints)

**Files:**
- Modify: `src/components/CityCanvas.jsx` — ground tile rendering (lines 1228-1314)

**Context:**
- Ground tiles at lines 1228-1314 already have neighborhood tinting.
- Neighborhood color lookup at lines 1260-1269 using `getNeighborhoodForCell()`.
- Road tiles at lines 1271-1299 with asphalt + lane markings.
- `NEIGHBORHOOD_STYLES` has per-district configs (CityEngine lines 86-99).

**Step 1: Increase ground tint saturation**

In the ground tile rendering section (~line 1268), find where neighborhood color is blended with the base ground color. Increase the tint alpha/multiplier so neighborhoods are clearly distinguishable:

```javascript
// Where neighborhood tint is applied to ground tiles:
// Change the blend factor from subtle to strong
// Old: p.fill(r, g, b, 40)  or similar low-alpha tint
// New: p.fill(r, g, b, 80)  — doubled opacity for clear district identity
```

The exact change depends on how tinting is currently done. Look for the `fill()` call in the non-road ground tile section (~lines 1300-1312) and increase the neighborhood color influence.

**Step 2: Add colored border glow on neighborhood edge roads**

In the road tile rendering section (~lines 1271-1299), detect when a road tile is at the edge of a neighborhood. Add a colored glow line:

```javascript
// Inside road tile rendering, after drawing asphalt:
const hood = getNeighborhoodForCell(gx, gy);
if (hood) {
  // Check if this road is at a neighborhood border
  const atBorderX = gx === hood.x1 || gx === hood.x2;
  const atBorderY = gy === hood.y1 || gy === hood.y2;
  if (atBorderX || atBorderY) {
    // Draw colored glow line along border edge
    const [hr, hg, hb] = hexToRgb(hood.color);
    p.noFill();
    p.stroke(hr, hg, hb, 120);
    p.strokeWeight(2);
    // Draw on the appropriate edge of the diamond
    // (logic depends on which border — left, right, top, bottom)
  }
}
```

**Step 3: Verify and commit**

Run: `npm run build`
Open browser: neighborhoods should now be clearly distinguishable by ground color. Road borders should have subtle colored glow lines.

Commit: `git add src/components/CityCanvas.jsx && git commit -m "feat: stronger neighborhood ground tints and border glow"`

---

### Task 5: Robinhood Times Square Ticker

**Files:**
- Modify: `src/components/CityCanvas.jsx` — Robinhood section in `drawSponsorEffects()`

**Context:**
- Need to find the Robinhood sponsor effect in `drawSponsorEffects()`. It's after Fhenix, somewhere around lines 500-600.
- Read the actual current Robinhood effect code before modifying.
- The ticker should wrap around the building's top half with 3 stacked LED screens.
- Robinhood Chain is at grid position (12, 25) in the RWA Boulevard neighborhood.

**Step 1: Read current Robinhood effect code**

Before writing the replacement, read lines 500-770 of CityCanvas.jsx to find the exact Robinhood block and its current implementation.

**Step 2: Replace with Times Square LED billboard**

Replace the existing Robinhood effect with a 3-row wraparound LED display:

```javascript
else if (protocol === 'Robinhood Chain' || protocol === 'Robinhood') {
  const scale = tierScale;
  const screenW = w * 0.9;
  const screenH = h * 0.5;
  const screenTop = cy - h * 0.65;
  const screenLeft = cx - screenW / 2;
  const rowH = screenH / 3;

  // Dark bezel background
  p.noStroke();
  p.fill(10, 10, 20, 230);
  p.rect(screenLeft, screenTop, screenW, screenH, 2);

  // === ROW 1: Scrolling ticker tape ===
  const tickers = ['AETH', 'ARB', 'GMX', 'MAGIC', 'RDNT', 'GNS', 'PENDLE', 'GRAIL'];
  const prices = [3200, 1.12, 42.5, 0.85, 0.31, 6.2, 4.8, 2100];
  const changes = [2.4, -1.2, 5.1, -0.8, 3.2, -2.1, 1.5, 0.9];
  const scrollOffset = (fc * 0.8) % (tickers.length * 50 * scale);

  p.push();
  // Clip to row 1 area
  const r1y = screenTop + 2;
  for (let i = 0; i < tickers.length * 2; i++) {
    const idx = i % tickers.length;
    const tx = screenLeft + (i * 50 * scale) - scrollOffset;
    if (tx > screenLeft + screenW + 20 || tx < screenLeft - 60) continue;
    const isUp = changes[idx] >= 0;
    // Symbol
    p.fill(255, 255, 255, 220);
    p.textSize(Math.max(5, 7 * scale));
    p.textAlign(p.LEFT);
    p.text(tickers[idx], tx, r1y + rowH * 0.55);
    // Price + change
    p.fill(isUp ? 0 : 255, isUp ? 255 : 60, isUp ? 100 : 60, 200);
    p.textSize(Math.max(4, 5 * scale));
    p.text(`${isUp ? '+' : ''}${changes[idx].toFixed(1)}%`, tx, r1y + rowH * 0.85);
  }
  p.pop();

  // Row separator
  p.stroke(0, 255, 100, 40);
  p.strokeWeight(0.5);
  p.line(screenLeft, screenTop + rowH, screenLeft + screenW, screenTop + rowH);

  // === ROW 2: Sparkline chart ===
  const r2y = screenTop + rowH;
  p.noFill();
  p.stroke(0, 255, 100, 180);
  p.strokeWeight(1);
  p.beginShape();
  for (let i = 0; i < 20; i++) {
    const sx = screenLeft + 4 + (i / 19) * (screenW - 8);
    const sy = r2y + rowH / 2 + Math.sin((fc * 0.03) + i * 0.5) * rowH * 0.3;
    p.vertex(sx, sy);
  }
  p.endShape();
  // Chart label
  p.noStroke();
  p.fill(0, 255, 100, 150);
  p.textSize(Math.max(4, 5 * scale));
  p.textAlign(p.LEFT);
  const chartAssets = ['ARB/USD', 'ETH/USD', 'GMX/USD'];
  p.text(chartAssets[Math.floor(fc / 180) % chartAssets.length], screenLeft + 4, r2y + rowH - 3);

  // Row separator
  p.stroke(0, 255, 100, 40);
  p.strokeWeight(0.5);
  p.line(screenLeft, r2y + rowH, screenLeft + screenW, r2y + rowH);

  // === ROW 3: Volume bar equalizer ===
  const r3y = screenTop + rowH * 2;
  const barCount = Math.max(8, Math.floor(14 * scale));
  const barW = (screenW - 8) / barCount - 1;
  for (let i = 0; i < barCount; i++) {
    const barH = (0.3 + Math.abs(Math.sin(fc * 0.06 + i * 0.7)) * 0.7) * (rowH - 6);
    const bx = screenLeft + 4 + i * (barW + 1);
    const by = r3y + rowH - 3 - barH;
    // Gradient green to yellow
    const ratio = barH / (rowH - 6);
    p.noStroke();
    p.fill(
      ratio > 0.7 ? 255 : 0,
      255,
      ratio > 0.7 ? 0 : 100,
      180
    );
    p.rect(bx, by, barW, barH);
  }

  // Ambient green glow on surrounding ground (night)
  if (getDayNight(fc).darkness > 0.3) {
    p.noStroke();
    p.fill(0, 255, 100, 15);
    p.ellipse(cx, cy + h * 0.3, w * 3, h * 1.5);
  }
}
```

**Step 3: Verify and commit**

Run: `npm run build`
Open browser, navigate to Robinhood building (RWA Boulevard area). Verify 3-row LED billboard with scrolling tickers, sparkline, and volume bars.

Commit: `git add src/components/CityCanvas.jsx && git commit -m "feat: Robinhood Times Square LED billboard — scrolling tickers, sparkline, volume bars"`

---

### Task 6: Bridge Transaction Ferry Boats

**Files:**
- Modify: `src/city/CityEngine.js` — add boat system (spawn, update, getter)
- Modify: `src/components/CityCanvas.jsx` — render boats in outskirts water area

**Context:**
- Vehicles are managed in CityEngine.js with `updateVehicles()` (lines 550-590) and `getVehicles()` (line 301).
- Pedestrians follow the same pattern: `updatePedestrians()` (lines 472-539), `getPedestrians()` (line 297).
- Boats should follow the same array + update pattern.
- Outskirts water starts at edgeDist > 2 from grid boundary (CityCanvas lines 1190-1224).
- Bridge protocols: LayerZero, Stargate (known from PROTOCOL_BUILDINGS).

**Step 1: Add boat system to CityEngine.js**

After the vehicle system (~line 590), add:

```javascript
// Boat system
let boats = [];
const MAX_BOATS = 20;
const BOAT_TYPES = [
  { name: 'layerzero', color: [75, 0, 130], size: 10, speed: 0.6 },
  { name: 'stargate', color: [255, 200, 0], size: 14, speed: 0.4 },
  { name: 'generic', color: [150, 150, 160], size: 8, speed: 0.5 },
];
const DESTINATIONS = [
  { label: 'ETH', angle: Math.PI * 0.25 },
  { label: 'BASE', angle: Math.PI * 0.6 },
  { label: 'POLY', angle: Math.PI * 1.1 },
  { label: 'OP', angle: Math.PI * 1.6 },
];

function updateBoats(bridgeTxCount = 0) {
  // Spawn boats based on bridge TX count
  const toSpawn = Math.min(Math.floor(bridgeTxCount / 5), 3);
  for (let i = 0; i < toSpawn && boats.length < MAX_BOATS; i++) {
    const type = BOAT_TYPES[Math.floor(Math.random() * BOAT_TYPES.length)];
    const dest = DESTINATIONS[Math.floor(Math.random() * DESTINATIONS.length)];
    // Start from a random shore point
    const side = Math.floor(Math.random() * 4); // 0=top, 1=right, 2=bottom, 3=left
    let startGx, startGy;
    if (side === 0) { startGx = Math.random() * GRID_COLS; startGy = -3; }
    else if (side === 1) { startGx = GRID_COLS + 3; startGy = Math.random() * GRID_ROWS; }
    else if (side === 2) { startGx = Math.random() * GRID_COLS; startGy = GRID_ROWS + 3; }
    else { startGx = -3; startGy = Math.random() * GRID_ROWS; }

    const start = worldToScreen(startGx, startGy);
    const endDist = 200 + Math.random() * 150;
    boats.push({
      x: start.x, y: start.y,
      targetX: start.x + Math.cos(dest.angle) * endDist,
      targetY: start.y + Math.sin(dest.angle) * endDist,
      type, dest, speed: type.speed + Math.random() * 0.2,
      progress: 0, spawnTime: Date.now(),
    });
  }

  // Update boat positions
  boats = boats.filter(b => {
    b.progress += b.speed;
    const totalDist = Math.hypot(b.targetX - b.x, b.targetY - b.y);
    if (b.progress >= totalDist) return false; // arrived — remove
    const ratio = b.progress / totalDist;
    b.screenX = b.x + (b.targetX - b.x) * ratio;
    b.screenY = b.y + (b.targetY - b.y) * ratio;
    return true;
  });

  // Keep some idle boats during calm periods
  if (boats.length < 2 && bridgeTxCount === 0) {
    const shore = worldToScreen(GRID_COLS / 2, -2);
    boats.push({
      screenX: shore.x + Math.random() * 60 - 30,
      screenY: shore.y + Math.random() * 20,
      type: BOAT_TYPES[2], dest: DESTINATIONS[0],
      progress: 0, speed: 0, // idle
      x: shore.x, y: shore.y, targetX: shore.x, targetY: shore.y,
      spawnTime: Date.now(),
    });
  }
}

export function getBoats() { return boats; }
```

Also add `updateBoats(bridgeTxCount)` call inside `processBlock()` (~line 762, after updateVehicles).

**Step 2: Render boats in CityCanvas.jsx**

In the outskirts section, after water tiles (after line 1226), add boat rendering:

```javascript
// Render boats on water
const allBoats = getBoats();
const currentScale = scaleRef.current;
if (currentScale >= 0.4) {
  for (const boat of allBoats) {
    const bx = boat.screenX || boat.x;
    const by = boat.screenY || boat.y;
    // Viewport cull
    if (bx < minX - 50 || bx > maxX + 50 || by < minY - 50 || by > maxY + 50) continue;

    const [cr, cg, cb] = boat.type.color;
    const sz = boat.type.size;

    // Wake trail (3 chevrons behind boat)
    if (boat.speed > 0) {
      const dx = boat.targetX - boat.x;
      const dy = boat.targetY - boat.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dx / dist, ny = -dy / dist;
      for (let w = 1; w <= 3; w++) {
        p.noFill();
        p.stroke(255, 255, 255, 80 - w * 20);
        p.strokeWeight(1);
        const wx = bx + nx * w * 6;
        const wy = by + ny * w * 3;
        p.line(wx - 3, wy, wx, wy + 2);
        p.line(wx + 3, wy, wx, wy + 2);
      }
    }

    // Boat body (isometric diamond)
    p.noStroke();
    p.fill(cr, cg, cb, 200);
    p.quad(bx, by - sz / 3, bx + sz / 2, by, bx, by + sz / 3, bx - sz / 2, by);

    // Night lantern glow
    if (getDayNight(fc).darkness > 0.3) {
      p.fill(255, 220, 100, 60);
      p.ellipse(bx, by - sz / 2, 6, 4);
      p.fill(255, 220, 100, 200);
      p.ellipse(bx, by - sz / 2, 2, 2);
    }
  }
}
```

Add `getBoats` to the CityEngine import at the top of CityCanvas.jsx.

**Step 3: Verify and commit**

Run: `npm run build`
Open browser: boats should appear on the water around the city. They move outward from shore.

Commit: `git add -A && git commit -m "feat: bridge transaction ferry boats on water"`

---

### Task 7: Pixel Lab Characters & Environment Objects

**Files:**
- Create: `scripts/generate_pixellab_sprites.sh` (or use MCP tools directly)
- Modify: `src/components/CityCanvas.jsx` — wire new sprites into rendering

**Context:**
- Pixel Lab MCP tools are available: `create_character`, `animate_character`, `create_map_object`, `get_character`, `get_map_object`.
- Characters need: 8 directions, "low top-down" view, walk animation.
- Environment objects need: "low top-down" view, transparent BG.
- Downloaded sprites go to `public/assets/characters/` and `public/assets/environment/`.
- Current pedestrian rendering (CityCanvas lines 1360-1421) is procedural colored shapes — replace with sprites when available.
- Current environment (trees in outskirts, CityCanvas lines 1150-1189) is procedural triangles — replace with sprites.

**Step 1: Generate 6 character sprites via Pixel Lab**

Use `create_character` MCP tool for each:

1. Business person: `description: "cyberpunk business person in dark suit with glowing briefcase, pixel art"`, size: 32, n_directions: 8, view: "low top-down", proportions: chibi, outline: "single color black outline", shading: "basic shading"
2. Developer: `description: "cyberpunk developer in hoodie with laptop bag, neon accents, pixel art"`, same settings
3. Trader: `description: "cyberpunk trader in blazer talking on holographic phone, pixel art"`, same settings
4. Tourist: `description: "tourist with backpack and camera in futuristic city, pixel art"`, same settings
5. Robot: `description: "small android robot with glowing blue eyes, metallic body, pixel art"`, same settings
6. Farmer: `description: "cyberpunk farmer in overalls with straw hat, neon garden tools, pixel art"`, same settings

After each character is created, use `animate_character` with `template_animation_id: "walk"` to add walk animation.

**Step 2: Generate 12 environment objects via Pixel Lab**

Use `create_map_object` MCP tool:

- Trees: `width: 48, height: 64, view: "low top-down", description: "cyberpunk oak tree with glowing leaves"` (repeat for pine, cherry blossom)
- Street furniture: bench, street lamp, fountain (width: 32, height: 48)
- Props: food cart, digital billboard (width: 48, height: 64)

**Step 3: Download all generated sprites**

After generation completes (2-5 min per character, 15-30s per object), download PNG files:
- Characters → `public/assets/characters/{type}_dir{0-7}.png`
- Environment → `public/assets/environment/{name}.png`

**Step 4: Wire character sprites into pedestrian rendering**

In CityCanvas.jsx, modify the pedestrian rendering section (lines 1360-1421) to use sprite images when available:

```javascript
// In pedestrian rendering, attempt to load character sprite:
const pedSpriteKey = `ped_${ped.pedType}_${ped.direction || 0}`;
const pedSprite = getSprite(pedSpriteKey);
if (pedSprite && currentScale >= 0.8) {
  p.image(pedSprite, screenX - 8, screenY - 16, 16, 16);
} else {
  // ... existing procedural fallback
}
```

Add character sprite paths to `buildSpriteMap()` (lines 14-62).

**Step 5: Wire environment sprites into outskirts rendering**

Similar pattern for trees in the outskirts section — use sprite images when loaded, procedural triangles as fallback.

**Step 6: Verify and commit**

Run: `npm run build`
Verify sprites load and render correctly at appropriate zoom levels.

Commit: `git add -A && git commit -m "feat: Pixel Lab character and environment sprites"`

---

### Task 8: NFT Snapshot (Stretch Goal)

**Files:**
- Modify: `src/App.jsx` — add chain-state visual variation data
- Modify: `src/components/CityCanvas.jsx` — ETH price sky tint, TVL prosperity glow
- Modify: `src/components/SnapshotModal.jsx` — enhance metadata

**Context:**
- SnapshotModal.jsx already exists and captures city state.
- `handleSnapshot()` in App.jsx (lines 184-190) triggers capture.
- Weather system already maps gas price to weather type.
- Day/night cycle in `getDayNight()` (CityCanvas lines 918-967).

**Step 1: Add ETH price sky tint**

In the background rendering section of draw() (after line 1086), add a subtle tint based on price direction:

```javascript
// After background fill:
const ethPriceDir = blockData?.ethPriceChange || 0; // positive = up, negative = down
if (Math.abs(ethPriceDir) > 0) {
  p.noStroke();
  if (ethPriceDir > 0) {
    p.fill(0, 255, 100, Math.min(Math.abs(ethPriceDir) * 2, 15)); // green tint
  } else {
    p.fill(255, 50, 50, Math.min(Math.abs(ethPriceDir) * 2, 15)); // red tint
  }
  p.rect(0, 0, p.width, p.height);
}
```

**Step 2: Add TVL prosperity glow to buildings**

In the building render loop, after drawing the building sprite, add window glow intensity based on TVL:

```javascript
// After building sprite render:
const prosperity = Math.min((cityStats?.totalTvl || 0) / 10000, 1); // normalize to 0-1
if (prosperity > 0.3 && building.protocol) {
  // Extra window glow
  p.fill(255, 220, 100, prosperity * 30);
  p.rect(cx - w * 0.3, cy - h * 0.4, w * 0.6, h * 0.3);
}
```

**Step 3: Enhance SnapshotModal metadata**

Add chain state to the snapshot metadata:
- Block number, timestamp
- Gas price, weather state
- ETH price + direction
- Total TVL, active protocols count
- Pedestrian/vehicle count (activity level)

**Step 4: Verify and commit**

Run: `npm run build`
Verify sky has subtle green/red tint based on mock ETH price data. Snapshot modal shows enhanced metadata.

Commit: `git add -A && git commit -m "feat: NFT snapshot with chain-state visual variations"`

---

## Execution Order & Dependencies

```
Task 1 (Performance) → Independent, do first
Task 2 (Building Spacing) → Independent of Task 1
Task 3 (Navigation) → Depends on Task 1 (camera API)
Task 4 (Neighborhood Identity) → Independent
Task 5 (Robinhood Ticker) → Independent
Task 6 (Boats) → Independent
Task 7 (Pixel Lab Sprites) → Start generation early (2-5 min wait), wire later
Task 8 (NFT Snapshot) → Stretch, last
```

**Parallelizable:** Tasks 1+2, Tasks 4+5+6, Task 7 (generation) with anything.

**Estimated timeline:** ~3-4 hours for Tasks 1-6. Task 7 depends on Pixel Lab API response times. Task 8 is ~30 min if reached.
