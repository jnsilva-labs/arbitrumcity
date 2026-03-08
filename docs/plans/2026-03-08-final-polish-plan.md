# Final Polish Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Ship the final hackathon build with NEWHERO HUD, neighborhood nav, road-constrained entities, and vehicle/boat sprites.

**Architecture:** Replace App.jsx inline HUD with 4-panel NEWHERO layout wired to real Alchemy data. Re-enable CityNav. Fix entity pathing to stay on roads. Generate PixelLab sprites for vehicles/boats.

**Tech Stack:** React, p5.js, PixelLab MCP, Alchemy SDK, CityEngine.js

---

### Task 1: Generate Vehicle & Boat Sprites (PixelLab)

Kick this off first since generation takes 2-5 minutes async.

**Step 1: Create sedan sprite**
Use PixelLab `create_character` with:
- description: "isometric pixel art sedan car, blue body, small city vehicle"
- body_type: quadruped is wrong — use humanoid with side view
- Actually: use `create_isometric_tile` or `create_map_object` for vehicles since they're objects not characters
- size: 32, view: "low top-down", outline: "single color black outline", shading: "basic shading"

**Step 2: Create taxi sprite**
Same settings, description: "isometric pixel art taxi cab, yellow body, small city vehicle"

**Step 3: Create van sprite**
Same settings, description: "isometric pixel art delivery van, gray body, small city vehicle"

**Step 4: Create ferry boat sprite**
size: 48, description: "isometric pixel art small ferry boat, gray hull, on water"

**Step 5: Create bridge boat sprite**
size: 48, description: "isometric pixel art cargo ship, purple and gold hull, blockchain bridge vessel"

**Step 6: Check generation status and download**
Poll `get_map_object` for each. Save PNGs to `public/assets/vehicles/` and `public/assets/boats/`.

---

### Task 2: Road-Constrained Entity Movement

**Files:**
- Modify: `src/city/CityEngine.js` — tickPedestrians, tickVehicles, spawnVehicle, spawnPedestrian

**Step 1: Fix vehicle spawning to use road intersections**

Vehicles should spawn at road intersections and travel along roads to another intersection.

In CityEngine.js, find the vehicle spawning code (~line 1060-1090). Replace straight-line target selection with:

```javascript
// Pick a random road ROW or COL to travel along
// Spawn at one end, target the other end
function spawnRoadVehicle(vehicleType) {
  const useRow = Math.random() > 0.5;
  const allRoadRows = [...ROAD_ROWS];
  const allRoadCols = [...ROAD_COLS];

  let startGx, startGy, endGx, endGy;

  if (useRow) {
    const row = allRoadRows[Math.floor(Math.random() * allRoadRows.length)];
    startGx = 0;
    startGy = row;
    endGx = GRID_COLS - 1;
    endGy = row;
    if (Math.random() > 0.5) { [startGx, endGx] = [endGx, startGx]; }
  } else {
    const col = allRoadCols[Math.floor(Math.random() * allRoadCols.length)];
    startGx = col;
    startGy = 0;
    endGx = col;
    endGy = GRID_ROWS - 1;
    if (Math.random() > 0.5) { [startGy, endGy] = [endGy, startGy]; }
  }

  const start = worldToScreen(startGx, startGy);
  const end = worldToScreen(endGx, endGy);

  return {
    x: start.x, y: start.y,
    targetX: end.x, targetY: end.y,
    ...vehicleType,
    speed: vehicleType.speed[0] + Math.random() * (vehicleType.speed[1] - vehicleType.speed[0]),
    heading: Math.atan2(end.y - start.y, end.x - start.x),
  };
}
```

**Step 2: Fix tickVehicles to move in straight lines along roads**

Vehicles already move toward targets. The fix is ensuring they ONLY spawn on roads (Step 1 handles this). Movement is already a straight line, which is correct for road-following since roads are straight grid lines.

**Step 3: Fix pedestrian waypoint generation**

In the pedestrian spawning code (~line 950-1000), validate each waypoint:

```javascript
// After generating waypoints, filter out any that land on buildings
waypoints = waypoints.filter(wp => {
  const gx = Math.round(wp.gx);
  const gy = Math.round(wp.gy);
  return isRoadCell(gx, gy) || isSidewalkCell(gx, gy);
});
```

**Step 4: Build and verify no errors**

Run: `cd /Users/jnsilva/Claude/Arbitrum\ City/arbitrum-city && npm run build`

---

### Task 3: HUD Overhaul (NEWHERO Panels)

**Files:**
- Modify: `src/App.jsx` — replace header, left stats, bottom bar with NEWHERO panels
- Modify: `src/city/CityEngine.js` — export getCityStats to include entity counts

**Step 1: Add entity counts to getCityStats export**

In CityEngine.js getCityStats() (~line 802), add pedestrian/vehicle/boat counts:

```javascript
export function getCityStats() {
  return {
    totalBuildings: buildings.length,
    population: buildings.reduce((sum, b) => sum + (b.txCount || 0), 0),
    richestBlock: buildings.reduce((max, b) => (!max || b.txCount > max.txCount) ? b : max, null),
    activePedestrians: pedestrians.length,
    activeVehicles: vehicles.length,
    activeBoats: boats.length,
  };
}
```

**Step 2: Create HUDPanel component**

Create `src/components/HUDPanel.jsx`:

```jsx
import { memo } from 'react';

export default memo(function HUDPanel({ children, style }) {
  return (
    <div style={{
      position: 'fixed',
      zIndex: 100,
      width: '300px',
      maxWidth: '300px',
      padding: '14px',
      backgroundColor: 'rgba(8,11,20,0.80)',
      border: '1px solid rgba(201,168,76,0.25)',
      backdropFilter: 'blur(10px)',
      borderRadius: '4px',
      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
      transition: 'all 0.4s ease',
      ...style
    }}>
      {/* Gold corner accents */}
      <span style={{ position: 'absolute', top: -1, left: -1, width: 4, height: 4, backgroundColor: '#C9A84C' }} />
      <span style={{ position: 'absolute', top: -1, right: -1, width: 4, height: 4, backgroundColor: '#C9A84C' }} />
      <span style={{ position: 'absolute', bottom: -1, left: -1, width: 4, height: 4, backgroundColor: '#C9A84C' }} />
      <span style={{ position: 'absolute', bottom: -1, right: -1, width: 4, height: 4, backgroundColor: '#C9A84C' }} />
      {children}
    </div>
  );
});
```

**Step 3: Create TopLeftPanel component**

Create `src/components/HUDTopLeft.jsx` — ETH price, gas, block number, block time.
Wire to: `blockData.ethPrice`, `blockData.gasPrice`, `blockData.blockNumber`, `blockData.ethPriceChange24h`
Flash effect on new block number.
Gas color: blue (<0.05 gwei), white (<0.1), gold (<0.5), amber (>0.5) — Arbitrum scale.

**Step 4: Create TopRightPanel component**

Create `src/components/HUDTopRight.jsx` — TX count, sparkline, residents, vehicles.
Wire to: `blockData.transactionCount`, block history array (rolling 10), `cityStats.activePedestrians`, `cityStats.activeVehicles`
Block history: App.jsx keeps a `blockHistory` state array, pushes new entry per block.

**Step 5: Create BottomLeftPanel component**

Create `src/components/HUDBottomLeft.jsx` — Market sentiment, TVL, weather.
Wire to: `blockData.ethPriceChange` (for long/short bar), `blockData.tvlEstimate`, `weather.getLabel()`
Long/short derived: if ethPriceChange > 0, long% = 50 + change*500 (capped 5-95).

**Step 6: Create BottomRightPanel component**

Create `src/components/HUDBottomRight.jsx` — Live events, sponsor badges.
Wire to: `events` array, sponsor list.

**Step 7: Replace App.jsx HUD sections**

Remove:
- Lines 248-355 (header with ETH price, ARBITRUM CITY, block number)
- Lines 357-418 (left edge stats)
- Lines 427-457 (bottom sponsor bar)

Replace with:
```jsx
{/* ARBITRUM CITY Title Bar */}
<div style={{
  position: 'fixed', top: 0, left: 0, right: 0, height: 64,
  backgroundColor: '#080B14', borderBottom: '1px solid #1a2540',
  zIndex: 110, display: 'flex', alignItems: 'center', justifyContent: 'center',
}}>
  <span style={{
    fontFamily: "'Press Start 2P', monospace", fontSize: 16,
    color: '#C9A84C', letterSpacing: '0.1em',
    textShadow: '0 0 20px rgba(201,168,76,0.4)',
  }}>ARBITRUM CITY</span>
  <span style={{
    fontFamily: "'Share Tech Mono', monospace", fontSize: 9,
    color: 'rgba(255,255,255,0.35)', marginLeft: 12,
  }}>A LIVING BLOCKCHAIN</span>
  {/* LIVE indicator */}
  <div style={{ position: 'absolute', right: 20, display: 'flex', alignItems: 'center', gap: 6 }}>
    <span className="live-pulse" style={{ width: 6, height: 6, borderRadius: '50%', backgroundColor: isLive ? '#27AE60' : '#E8871A' }} />
    <span style={{ fontFamily: "'Press Start 2P'", fontSize: 7, color: isLive ? '#27AE60' : '#E8871A' }}>
      {isLive && !useMock ? 'LIVE' : 'DEMO'}
    </span>
  </div>
  {/* SNAP + Wallet */}
  <div style={{ position: 'absolute', right: 100, display: 'flex', gap: 8 }}>
    <button onClick={handleSnapshot} ...>SNAP</button>
    <WalletButton />
  </div>
</div>

<HUDTopLeft ethPrice={blockData?.ethPrice} gas={blockData?.gasPrice} blockNum={blockData?.blockNumber} ethChange={blockData?.ethPriceChange24h} />
<HUDTopRight txCount={blockData?.transactionCount} history={blockHistory} residents={cityStats.activePedestrians} vehicles={cityStats.activeVehicles} />
<HUDBottomLeft ethPriceChange={blockData?.ethPriceChange} tvl={tvlEstimate} weather={weatherRef.current} />
<HUDBottomRight events={events} />

{/* Bottom Sponsor Bar — BIGGER */}
<div style={{
  position: 'fixed', bottom: 0, left: 0, right: 0, height: 44,
  backgroundColor: '#080B14', borderTop: '1px solid #1a2540',
  zIndex: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24,
}}>
  <span style={{ fontFamily: "'Press Start 2P'", fontSize: 8, color: '#8A9BB5' }}>POWERED BY</span>
  {sponsors.map(s => <span style={{ fontFamily: "'Press Start 2P'", fontSize: 11, color: s.color }}>{s.name}</span>)}
</div>
```

**Step 8: Add blockHistory state to App.jsx**

```javascript
const [blockHistory, setBlockHistory] = useState([]);

// In handleNewBlock callback, after setBlockData:
setBlockHistory(prev => [...prev.slice(-9), {
  tx: newBlockData.transactionCount || 0,
  gas: newBlockData.gasPrice || 0,
}]);
```

**Step 9: Build and verify**

Run: `npm run build`

---

### Task 4: Re-enable CityNav (Neighborhood Navigation)

**Files:**
- Modify: `src/App.jsx` — uncomment CityNav, adjust positioning
- Modify: `src/components/CityNav.jsx` — adjust layout to fit between bottom HUD panels

**Step 1: Uncomment CityNav in App.jsx**

Line 246: Change from:
```jsx
{/* <NavErrorBoundary><CityNav canvasRef={canvasRef} /></NavErrorBoundary> */}
```
To:
```jsx
<NavErrorBoundary><CityNav canvasRef={canvasRef} /></NavErrorBoundary>
```

**Step 2: Adjust CityNav positioning**

In CityNav.jsx, the neighborhood pills are at `bottom: 68`. With the new sponsor bar at 44px, adjust to `bottom: 52` so pills sit just above the sponsor bar and between the two bottom HUD panels.

Move minimap inside or just below the bottom-right panel area. Change from `bottom-16 right-4` to `bottom-[52px] right-[320px]` to sit between panels.

Move zoom controls similarly.

**Step 3: Build and verify**

Run: `npm run build`

---

### Task 5: Wire Vehicle/Boat Sprites into Rendering

**Files:**
- Modify: `src/components/CityCanvas.jsx` — load vehicle/boat sprites, use in draw

**Step 1: Add sprite loading for vehicles and boats**

In CityCanvas.jsx sprite loading section, add:
```javascript
// Vehicle sprites
const vehicleSprites = {};
for (const type of ['sedan', 'taxi', 'van']) {
  p.loadImage(`/assets/vehicles/${type}.png`, img => { vehicleSprites[type] = img; });
}
// Boat sprites
const boatSprites = {};
for (const type of ['ferry', 'bridge']) {
  p.loadImage(`/assets/boats/${type}.png`, img => { boatSprites[type] = img; });
}
```

**Step 2: Replace procedural vehicle rendering with sprites**

In CityCanvas.jsx vehicle rendering section (~line 2301-2412):
```javascript
const spriteKey = veh.vehicleType === 'taxi' ? 'taxi' : veh.vehicleType === 'van' ? 'van' : 'sedan';
const sprite = vehicleSprites[spriteKey];
if (sprite) {
  p.push();
  p.translate(sx, sy);
  p.image(sprite, -sprite.width/2, -sprite.height/2);
  p.pop();
} else {
  // Keep existing procedural fallback
}
```

**Step 3: Replace procedural boat rendering with sprites**

Same pattern for boats (~line 2135-2210).

**Step 4: Build and verify**

Run: `npm run build`

---

### Task 6: Final Integration & Verification

**Step 1: Start dev server and verify visually**

Run: `npm run dev`
- Check all 4 HUD panels render with real data
- Check neighborhood pills are visible and clickable
- Check vehicles stay on roads
- Check sprites render (or procedural fallback works)
- Check no console errors

**Step 2: Commit all changes**

```bash
git add -A
git commit -m "feat: final polish — NEWHERO HUD, neighborhood nav, road entities, sprites"
```
