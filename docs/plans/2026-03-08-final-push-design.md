# Final Push — Polish & Data Fixes Design

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix 6 issues blocking hackathon demo: weather persistence, market sentiment, whale effects, HUD responsiveness, TVL data, and ETH price accuracy.

**Deadline:** Sunday 2026-03-09

---

## Workstream 1: Weather Persistence on Zoom

**Problem:** Storm completely disappears when user zooms in. Weather renders screen-space via `p.resetMatrix()` so zoom shouldn't affect it, but it does.

**Root cause candidates:**
- `WeatherSystem.js:278` — early return `if (this.intensity < 0.01 && !this.lightning.active) return` may trigger during price fluctuations
- Mock mode ETH price drifts up (activity drives price up), clearing the storm mid-zoom

**Fix:**
- Lower early return threshold from `0.01` to `0.001`
- Add debug: log weather state + intensity when draw loop runs to confirm rendering
- Test with forced storm state at various zoom levels
- If storm truly vanishes at zoom, check if canvas dimensions passed to `update()` interact with zoom scale

**Files:** `src/city/WeatherSystem.js`, `src/components/CityCanvas.jsx`

---

## Workstream 2: Market Sentiment (Binance Long/Short)

**Problem:** Binance Futures proxy (`/api/binance/*`) only works in Vite dev server. Deployed static site gets 404.

**Fix:** Call Binance public API directly (CORS-enabled):
- `https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=ETHUSDT&period=1h&limit=1`
- `https://fapi.binance.com/fapi/v1/fundingRate?symbol=ETHUSDT&limit=1`
- `https://fapi.binance.com/futures/data/topLongShortAccountRatio?symbol=ETHUSDT&period=1h&limit=1`

Remove proxy indirection from `useBinanceFutures.js`. Direct fetch with error handling.

**Files:** `src/hooks/useBinanceFutures.js`, `vite.config.js` (remove binance proxy)

---

## Workstream 3: Whale Alert Redesign

**Problem:** Current whale alerts are too dramatic — dual explosions (160 particles), golden screen flash (intensity 2.0), full shockwave.

**New "Whale Surfacing" effect:**
- **Building glow:** Affected protocol building gets golden pulsing glow for 3 seconds
- **Ticker notification:** "WHALE: 150 ETH via GMX" scrolls in gold text
- **Subtle ripple:** Single expanding ring from building (not full-screen shockwave)
- **Gentle particles:** ~20 gold particles drifting up from building (not 160 burst)
- **NO screen flash** — remove the globalFlash trigger for whale events entirely

**Files:** `src/App.jsx` (event handler), `src/components/CityCanvas.jsx` (particle rendering), `src/components/TickerTape.jsx` (whale ticker item)

---

## Workstream 4: HUD Responsiveness + Toggle

**Problem:** All HUD panels use hardcoded pixel values (width:400, fontSize:14, etc.). Breaks on smaller viewports.

**Fix — CSS `clamp()` scaling:**
- Panel width: `clamp(260px, 28vw, 400px)`
- Font sizes: scale proportionally with `clamp()`
- Margins/padding: viewport-relative with `clamp()`
- Title bar: scale font + height
- Sponsor bar: scale font + gap

**HUD Toggle Button:**
- Subtle button in top-left or bottom corner: small eye icon or "HUD" text
- Toggles ALL HUD panels + ticker + CityNav visibility
- Semi-transparent, monospace, matches city aesthetic
- Keyboard shortcut: `H` key
- State: `hudVisible` boolean in App.jsx, passed as prop to all HUD components

**Files:** `src/components/HUDPanel.jsx`, `src/components/HUDTopLeft.jsx`, `src/components/HUDTopRight.jsx`, `src/components/HUDBottomLeft.jsx`, `src/components/HUDBottomRight.jsx`, `src/components/TickerTape.jsx`, `src/components/CityNav.jsx`, `src/App.jsx`

---

## Workstream 5: TVL from DefiLlama

**Problem:** Dune is dead (all 404). Local rolling TVL calc doesn't work in mock mode. TVL shows blank.

**Fix:** New `useDefiLlama.js` hook:
- `GET https://api.llama.fi/v2/historicalChainTvl/Arbitrum` — returns daily TVL history
- Take latest entry for current TVL
- Cache for 5 minutes (TVL doesn't change fast)
- Fallback: local rolling calc from Alchemy blocks
- No auth required, CORS-enabled

**Integration:**
- `App.jsx`: `const { tvl } = useDefiLlama()` replaces Dune-based tvlEstimate
- Pass to HUDBottomLeft as before

**Files:** New `src/hooks/useDefiLlama.js`, `src/App.jsx`

---

## Workstream 6: ETH Price Fix in Production

**Problem:** Deployed version shows fake $4,400 ETH price because mock mode price drifts 2500-4500.

**Fix:**
- Call CoinGecko **regardless** of whether Alchemy key exists (ETH price is independent of block polling)
- In mock mode, still use real CoinGecko ETH price — only block data is mocked
- Add subtle "DEMO" badge on title bar when `!VITE_ALCHEMY_KEY` so judges know it's mock data
- Extract `fetchEthPrice()` from useAlchemy into shared utility, call from both real and mock paths

**Files:** `src/hooks/useAlchemy.js`, `src/App.jsx`

---

## Architecture Notes

- No new dependencies — all APIs are free REST endpoints
- All fixes are backward-compatible — dev mode still works as before
- HUD toggle is pure React state — no persistence needed
- DefiLlama replaces Dune for TVL — simpler, more reliable
