# Final Push Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix 6 production issues for hackathon demo: weather persistence, Binance direct API, whale alert redesign, HUD responsiveness + toggle, DefiLlama TVL, and ETH price in mock mode.

**Architecture:** Independent workstreams — each task can run in parallel. All use existing React/p5.js stack with REST APIs (no new deps). HUD toggle adds a single boolean state to App.jsx.

**Tech Stack:** React, p5.js, CSS clamp(), Binance Futures API (direct), DefiLlama API, CoinGecko API.

---

## Task 1: DefiLlama TVL Hook

**Files:**
- Create: `src/hooks/useDefiLlama.js`
- Modify: `src/App.jsx:2-3` (add import)
- Modify: `src/App.jsx:36` (call hook)
- Modify: `src/App.jsx:70` (replace tvlEstimate source)

**Step 1: Create the hook**

Create `src/hooks/useDefiLlama.js`:

```javascript
// useDefiLlama.js — fetch real-time Arbitrum TVL from DefiLlama (free, no auth, CORS-enabled)
import { useState, useEffect, useRef } from 'react';

const CACHE_DURATION = 300_000; // 5 minutes

export default function useDefiLlama() {
  const [tvl, setTvl] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    async function fetchTVL() {
      try {
        const res = await fetch('https://api.llama.fi/v2/historicalChainTvl/Arbitrum');
        if (!res.ok) throw new Error(`DefiLlama ${res.status}`);
        const data = await res.json();
        // data is array of { date, tvl } — take the last entry
        if (Array.isArray(data) && data.length > 0) {
          const latest = data[data.length - 1];
          setTvl(latest.tvl || 0);
        }
      } catch (err) {
        console.warn('[DefiLlama] Fetch error:', err.message);
      }
    }

    fetchTVL();
    timerRef.current = setInterval(fetchTVL, CACHE_DURATION);
    return () => clearInterval(timerRef.current);
  }, []);

  return tvl;
}
```

**Step 2: Wire into App.jsx**

In `src/App.jsx`, add import after line 3:
```javascript
import useDefiLlama from './hooks/useDefiLlama';
```

After line 37 (`const futures = useBinanceFutures();`), add:
```javascript
const defiLlamaTvl = useDefiLlama();
```

Replace line 70:
```javascript
// OLD: const tvlEstimate = duneTvl || blockData?.tvlEstimate || 0;
const tvlEstimate = defiLlamaTvl || blockData?.tvlEstimate || 0;
```

**Step 3: Verify**

Run `npx vite build --mode development` — should succeed with no errors. Check HUDBottomLeft shows real TVL value (not "---").

**Step 4: Commit**

```bash
git add src/hooks/useDefiLlama.js src/App.jsx
git commit -m "feat: add DefiLlama TVL hook replacing broken Dune data"
```

---

## Task 2: Fix ETH Price in Mock Mode

**Files:**
- Modify: `src/hooks/useAlchemy.js:179-200` (extract fetchEthPrice to be callable externally)
- Modify: `src/App.jsx:76-81` (always use CoinGecko price even in mock mode)

**Step 1: Always inject CoinGecko price into mock blocks**

In `src/hooks/useAlchemy.js`, the `fetchEthPrice()` function (lines 181-198) is already defined at module scope. It's already called within the Alchemy polling function. We need to export it.

Add export at bottom of `useAlchemy.js` (after the hook's closing brace):
```javascript
export { fetchEthPrice };
```

In `src/App.jsx`, update the mock block handler. Currently at line 223-226:
```javascript
const runMock = () => {
  const { blockData: mockBlock, recentTxs: mockTxs } = generateMockBlock();
  handleNewBlock(mockBlock, mockTxs);
};
```

Change to:
```javascript
const runMock = async () => {
  const { blockData: mockBlock, recentTxs: mockTxs } = generateMockBlock();
  // Override mock ETH price with real CoinGecko price
  try {
    const ethData = await fetchEthPrice();
    if (ethData.price > 0) {
      mockBlock.ethPriceChange = mockBlock.ethPrice > 0
        ? (ethData.price - mockBlock.ethPrice) / mockBlock.ethPrice
        : 0;
      mockBlock.ethPrice = ethData.price;
      mockBlock.ethPriceChange24h = ethData.change24h || 0;
    }
  } catch (e) { /* keep mock price if CoinGecko fails */ }
  handleNewBlock(mockBlock, mockTxs);
};
```

Add import at top of App.jsx:
```javascript
import { useAlchemy, fetchEthPrice } from './hooks/useAlchemy';
```

Note: `useAlchemy` is currently a named export. Verify the existing import style and adjust.

**Step 2: Verify**

Build and check that deployed version shows real ETH price, not mock $4,400 drift.

**Step 3: Commit**

```bash
git add src/hooks/useAlchemy.js src/App.jsx
git commit -m "fix: use real CoinGecko ETH price even in mock/demo mode"
```

---

## Task 3: Binance Direct API (Remove Proxy)

**Files:**
- Modify: `src/hooks/useBinanceFutures.js:23-26` (change URLs from proxy to direct)

**Step 1: Replace proxy URLs with direct Binance API**

In `src/hooks/useBinanceFutures.js`, lines 23-26, change:
```javascript
// OLD (proxy — only works in dev):
fetch('/api/binance/futures/data/globalLongShortAccountRatio?symbol=ETHUSDT&period=1h&limit=1'),
fetch('/api/binance/fapi/v1/fundingRate?symbol=ETHUSDT&limit=1'),
fetch('/api/binance/futures/data/topLongShortAccountRatio?symbol=ETHUSDT&period=1h&limit=1'),
```

To:
```javascript
// Direct Binance API (CORS-enabled, works in production):
fetch('https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=ETHUSDT&period=1h&limit=1'),
fetch('https://fapi.binance.com/fapi/v1/fundingRate?symbol=ETHUSDT&limit=1'),
fetch('https://fapi.binance.com/futures/data/topLongShortAccountRatio?symbol=ETHUSDT&period=1h&limit=1'),
```

**Step 2: Optionally clean up vite.config.js**

The Binance proxy in `vite.config.js` (lines 10-13) can be removed since we no longer need it, but it's harmless to leave. Skip this for safety.

**Step 3: Verify**

Build. Check browser console for Binance fetch errors. HUDBottomLeft should show "ETH LONG/SHORT" with blue "BINANCE" badge instead of "MARKET SENTIMENT".

**Step 4: Commit**

```bash
git add src/hooks/useBinanceFutures.js
git commit -m "fix: use direct Binance API URLs instead of dev-only proxy"
```

---

## Task 4: Weather Persistence Fix

**Files:**
- Modify: `src/city/WeatherSystem.js:169` (slow down intensity transitions)
- Modify: `src/city/WeatherSystem.js:278` (lower early return threshold)

**Step 1: Slow weather transitions**

The root cause: weather transitions at `0.02` per frame = storm clears in ~2-3 seconds when a new block arrives with positive price change. In mock mode, blocks come every 2.5s and price usually drifts up, so storm clears almost immediately.

In `src/city/WeatherSystem.js`, line 169-170:
```javascript
// OLD:
this.intensity += (this.targetIntensity - this.intensity) * 0.02;
this.windSpeed += (this.targetWindSpeed - this.windSpeed) * 0.02;
```

Change to:
```javascript
// Slower transitions — weather persists for 10-15 seconds minimum
const fadeSpeed = this.targetIntensity < this.intensity ? 0.004 : 0.015; // fade out slower than fade in
this.intensity += (this.targetIntensity - this.intensity) * fadeSpeed;
this.windSpeed += (this.targetWindSpeed - this.windSpeed) * fadeSpeed;
```

**Step 2: Lower early return threshold**

Line 278:
```javascript
// OLD:
if (this.intensity < 0.01 && !this.lightning.active) return;
```

Change to:
```javascript
// Keep rendering at very low intensity for smooth fade-outs
if (this.intensity < 0.002 && !this.lightning.active) return;
```

**Step 3: Verify**

Check that storms persist visually for at least 10 seconds when ETH price stabilizes. Rain shouldn't instantly vanish.

**Step 4: Commit**

```bash
git add src/city/WeatherSystem.js
git commit -m "fix: slow weather fade-out so storms persist longer"
```

---

## Task 5: Whale Alert Redesign

**Files:**
- Modify: `src/App.jsx:124-139` (replace whale alert handler)
- Modify: `src/components/CityCanvas.jsx:2830-2846` (remove whale screen flash + banner)

**Step 1: Replace whale alert handler in App.jsx**

Replace lines 124-139 in `src/App.jsx`:

```javascript
// OLD: MASSIVE explosion + golden flash + shockwave
case 'WHALE_ALERT': {
  const centerPos = worldToScreen(25, 20);
  particlesRef.current.explosion(centerPos.x, centerPos.y - 60, 'whale', 100);
  particlesRef.current.shockwave(centerPos.x, centerPos.y - 30, 'gold');
  if (building) {
    const bPos = worldToScreen(building.gridX, building.gridY);
    const bbh = BUILDING_HEIGHTS[building.type] || 80;
    particlesRef.current.explosion(bPos.x, bPos.y - bbh, 'whale', 60);
  }
  setGlobalFlash(2);
  setTimeout(() => setGlobalFlash(1.5), 300);
  setTimeout(() => setGlobalFlash(0), 800);
  break;
}
```

Replace with:
```javascript
// "Whale Surfacing" — subtle building glow + gentle particles
case 'WHALE_ALERT': {
  if (building) {
    const bPos = worldToScreen(building.gridX, building.gridY);
    const bbh = BUILDING_HEIGHTS[building.type] || 80;
    // Gentle gold particles drifting up from building (not explosion)
    particlesRef.current.spawn(bPos.x, bPos.y - bbh, 'whale', 20);
    // Single subtle ripple from building
    particlesRef.current.shockwave(bPos.x, bPos.y - bbh / 2, 'gold');
  }
  // NO screen flash — the whale banner in CityCanvas will be removed too
  break;
}
```

**Step 2: Remove whale screen flash + banner from CityCanvas**

In `src/components/CityCanvas.jsx`, lines 2830-2853, the global flash section currently handles both whale (flash > 1) and gas (flash <= 1) flashes. We keep gas flash but remove the whale flash and banner.

Replace lines 2830-2853:
```javascript
// OLD:
if (currentFlash && currentFlash > 0) {
  if (currentFlash > 1) {
    // Whale alert — golden flash
    const whaleAlpha = (currentFlash - 1) * 80;
    p.fill(255, 215, 0, whaleAlpha);
    p.noStroke();
    p.rect(0, 0, p.width, p.height);
    // Whale banner at top
    const bannerH = 32;
    p.fill(0, 0, 0, 180);
    p.rect(0, 0, p.width, bannerH);
    p.fill(255, 215, 0, 255);
    p.textAlign(p.CENTER, p.CENTER);
    p.textFont('monospace');
    p.textSize(12);
    p.text('\u{1F40B}  WHALE ALERT  \u{1F40B}', p.width / 2, bannerH / 2);
  } else {
    // Gas spike — amber flash
    p.fill(229, 115, 16, currentFlash * 50);
    p.noStroke();
    p.rect(0, 0, p.width, p.height);
  }
}
```

With:
```javascript
// Global flash — gas spike only (whale alert is now subtle particles)
if (currentFlash && currentFlash > 0 && currentFlash <= 1) {
  p.fill(229, 115, 16, currentFlash * 50);
  p.noStroke();
  p.rect(0, 0, p.width, p.height);
}
```

**Step 3: Verify**

Trigger a whale alert in mock mode. Should see gentle gold particles drifting up from building + subtle ripple. NO golden screen flash, NO banner.

**Step 4: Commit**

```bash
git add src/App.jsx src/components/CityCanvas.jsx
git commit -m "feat: redesign whale alerts to subtle building glow + particles"
```

---

## Task 6: HUD Responsiveness

**Files:**
- Modify: `src/components/HUDPanel.jsx` (responsive width/padding)
- Modify: `src/components/HUDTopLeft.jsx` (responsive font sizes)
- Modify: `src/components/HUDTopRight.jsx` (responsive font sizes)
- Modify: `src/components/HUDBottomLeft.jsx` (responsive font sizes + position)
- Modify: `src/components/HUDBottomRight.jsx` (responsive font sizes + position)
- Modify: `src/components/TickerTape.jsx` (responsive)
- Modify: `src/components/CityNav.jsx` (responsive)
- Modify: `src/App.jsx` (title bar + sponsor bar responsive)

**Step 1: Make HUDPanel responsive**

Replace entire `src/components/HUDPanel.jsx`:

```jsx
import { memo } from 'react';

export default memo(function HUDPanel({ children, style }) {
  return (
    <div style={{
      position: 'fixed',
      zIndex: 100,
      width: 'clamp(240px, 26vw, 400px)',
      maxWidth: 'calc(100vw - 24px)',
      padding: 'clamp(10px, 1.2vw, 16px) clamp(10px, 1.3vw, 18px)',
      backgroundColor: 'rgba(8,11,20,0.82)',
      border: '1px solid rgba(201,168,76,0.25)',
      backdropFilter: 'blur(10px)',
      borderRadius: 4,
      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
      transition: 'all 0.4s ease',
      pointerEvents: 'auto',
      ...style,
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

**Step 2: Scale font sizes in HUD panels**

For each HUD panel, apply this mapping:
- `fontSize: 26` → `fontSize: 'clamp(16px, 1.8vw, 26px)'`  (hero numbers)
- `fontSize: 20` → `fontSize: 'clamp(14px, 1.5vw, 20px)'`  (large values)
- `fontSize: 14` → `fontSize: 'clamp(10px, 1.1vw, 14px)'`  (medium values)
- `fontSize: 13` → `fontSize: 'clamp(10px, 1vw, 13px)'`
- `fontSize: 12` → `fontSize: 'clamp(9px, 0.9vw, 12px)'`
- `fontSize: 11` → `fontSize: 'clamp(8px, 0.85vw, 11px)'`  (labels)
- `fontSize: 10` → `fontSize: 'clamp(8px, 0.8vw, 10px)'`   (sub-labels)
- `fontSize: 9` → `fontSize: 'clamp(7px, 0.7vw, 9px)'`      (tiny labels)

Apply to ALL four HUD panels: HUDTopLeft, HUDTopRight, HUDBottomLeft, HUDBottomRight.

Also scale the panel position margins:
- `top: 80, left: 12` → `top: 'clamp(60px, 8vw, 80px)', left: 'clamp(8px, 1vw, 12px)'`
- `top: 80, right: 12` → `top: 'clamp(60px, 8vw, 80px)', right: 'clamp(8px, 1vw, 12px)'`
- `bottom: 82, left: 12` → `bottom: 'clamp(60px, 7vw, 82px)', left: 'clamp(8px, 1vw, 12px)'`
- `bottom: 82, right: 12` → `bottom: 'clamp(60px, 7vw, 82px)', right: 'clamp(8px, 1vw, 12px)'`

**Step 3: Scale title bar**

In `src/App.jsx`, the title bar (lines 331-377):
- Title font: `fontSize: 26` → `fontSize: 'clamp(14px, 2vw, 26px)'`
- Subtitle: `fontSize: 11` → `fontSize: 'clamp(8px, 0.9vw, 11px)'`
- Height: `72` → `clamp(48px, 6vw, 72px)`
- Button font: `fontSize: 10` → `fontSize: 'clamp(8px, 0.8vw, 10px)'`

**Step 4: Scale sponsor bar**

Sponsor bar (lines 397-418):
- Height: `44` → `clamp(32px, 4vw, 44px)`
- "POWERED BY" font: `fontSize: 8` → `fontSize: 'clamp(6px, 0.6vw, 8px)'`
- Sponsor names: `fontSize: 11` → `fontSize: 'clamp(7px, 0.85vw, 11px)'`
- Gap: `24` → `clamp(10px, 1.8vw, 24px)`

**Step 5: Scale TickerTape and CityNav**

TickerTape position `bottom: 34` → `bottom: 'clamp(24px, 3.5vw, 34px)'` and scale font sizes similarly.

CityNav position `bottom: 82` → `bottom: 'clamp(60px, 7vw, 82px)'`. The gap/font already scales reasonably.

**Step 6: Verify**

Resize browser to various widths (400px, 768px, 1200px, 1920px). Panels should shrink proportionally. Nothing should overlap or break.

**Step 7: Commit**

```bash
git add src/components/HUDPanel.jsx src/components/HUDTopLeft.jsx src/components/HUDTopRight.jsx src/components/HUDBottomLeft.jsx src/components/HUDBottomRight.jsx src/components/TickerTape.jsx src/components/CityNav.jsx src/App.jsx
git commit -m "feat: make all HUD panels responsive with CSS clamp()"
```

---

## Task 7: HUD Toggle Button

**Files:**
- Modify: `src/App.jsx` (add hudVisible state + toggle button + keyboard shortcut + conditional rendering)

**Step 1: Add state and keyboard handler**

In `src/App.jsx`, after line 48 (`const [blockHistory, setBlockHistory] = useState([]);`), add:
```javascript
const [hudVisible, setHudVisible] = useState(true);
```

Add keyboard shortcut effect. After the existing useEffects (around line 235), add:
```javascript
// Toggle HUD visibility with 'H' key
useEffect(() => {
  const handleKey = (e) => {
    if (e.key === 'h' || e.key === 'H') {
      // Don't toggle if user is typing in an input
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      setHudVisible(prev => !prev);
    }
  };
  window.addEventListener('keydown', handleKey);
  return () => window.removeEventListener('keydown', handleKey);
}, []);
```

**Step 2: Wrap HUD components in conditional**

Lines 379-394 (HUD panels + ticker + citynav), wrap each in hudVisible check:
```jsx
{hudVisible && <HUDTopLeft ... />}
{hudVisible && <HUDTopRight ... />}
{hudVisible && <HUDBottomLeft ... />}
{hudVisible && <HUDBottomRight ... />}
{hudVisible && <TickerTape ... />}
```

CityNav should also respect hudVisible:
```jsx
{hudVisible && (
  <NavErrorBoundary>
    <CityNav canvasRef={canvasRef} />
  </NavErrorBoundary>
)}
```

**Step 3: Add subtle toggle button**

Place INSIDE the title bar div (after the LIVE indicator, around line 375), add:
```jsx
<button
  onClick={() => setHudVisible(prev => !prev)}
  style={{
    background: 'transparent',
    border: 'none',
    color: hudVisible ? 'rgba(255,255,255,0.3)' : 'rgba(201,168,76,0.5)',
    fontFamily: "'Share Tech Mono', monospace",
    fontSize: 'clamp(8px, 0.8vw, 10px)',
    cursor: 'pointer',
    padding: '4px 8px',
    letterSpacing: '0.1em',
    transition: 'color 0.3s',
    pointerEvents: 'auto',
  }}
  title="Toggle HUD (H)"
>
  {hudVisible ? 'HIDE HUD' : 'SHOW HUD'}
</button>
```

**Step 4: Verify**

Press H — all panels should hide/show. Click button — same. Title bar and sponsor bar stay visible.

**Step 5: Commit**

```bash
git add src/App.jsx
git commit -m "feat: add subtle HUD toggle button + H keyboard shortcut"
```

---

## Final Step: Build & Deploy

**Step 1:** Run `npx vite build --mode development` — verify no errors.

**Step 2:** Push to GitHub.

**Step 3:** Verify deployed version shows:
- Real ETH price from CoinGecko (not mock $4,400)
- Arbitrum TVL from DefiLlama (not blank)
- Binance long/short ratio with "BINANCE" badge
- Weather persists for 10+ seconds after conditions change
- Whale alerts are subtle (no screen flash)
- HUD scales on resize
- H key toggles HUD
