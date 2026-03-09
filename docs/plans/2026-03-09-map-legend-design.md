# Map Legend — Slide-Out Drawer Design

**Date:** 2026-03-09
**Status:** Approved
**Approach:** Slide-Out Drawer (left edge)

## Overview

A thin tab/handle on the left edge of the viewport that slides out a full legend drawer when clicked. Provides a comprehensive map key covering building glow states, chain islands, boats, day/night phases, vehicle types, and block pulse — everything a viewer needs to understand what they're seeing.

## Design Decisions

| Question | Answer |
|----------|--------|
| Audience | Both first-time visitors AND returning users |
| Position | Left edge, vertically centered between HUDTopLeft and HUDBottomLeft |
| Content scope | Full map key (glow, islands, boats, day/night, vehicles, block pulse) |
| Approach | Slide-Out Drawer — always starts collapsed, user pulls open |
| First-visit hint | Gold pulse animation on tab for ~5s (localStorage-gated) |

## Drawer Structure & Behavior

### Tab Handle
- Thin vertical pill on left edge, vertically centered (~40% from top)
- Closed state: "◀ LEGEND" text rotated 90°
- Open state: "▶" chevron
- Styled with HUDPanel aesthetic: dark translucent bg, gold border, Share Tech Mono font
- Always visible (even when drawer is closed)

### Slide Animation
- 300ms ease-out CSS transition (`transform: translateX()`)
- Drawer width: `clamp(200px, 22vw, 320px)`
- Slides from off-screen left to on-screen
- Tab handle stays clickable in both states

### First-Visit Hint
- On first visit (`!localStorage.getItem('legendSeen')`): tab pulses with subtle gold glow for ~5s
- CSS `@keyframes legendPulse` — gold box-shadow oscillating opacity
- Once opened, sets `localStorage.setItem('legendSeen', 'true')` — pulse never fires again
- Addresses "new visitors won't know to open it" concern without auto-opening

### HUD Visibility
- Respects `hudVisible` state — hides when HUD toggled off with 'H' key
- Same conditional as other HUD panels in App.jsx

## Content Sections

### Section A — Building Activity
Three colored dot + label rows:
- **Dormant** — dim glow (low alpha neighborhood color) — No recent transactions
- **Active** — medium glow — Moderate tx activity
- **Hot** — bright pulsing glow — High tx volume

Each rendered as a small colored circle (CSS `border-radius: 50%`) next to label text. Uses representative colors (blue-ish spectrum) since actual colors vary by neighborhood.

### Section B — Chain Islands
Four colored square + label rows with cardinal direction:
- **ETH Mainnet** — Blue (#627EEA) — North
- **Base** — Cyan (#0052FF) — East
- **Optimism** — Red (#FF0420) — South
- **Polygon** — Purple (#8247E5) — West

Tiny colored squares matching actual island palette from CHAIN_ISLANDS config.

### Section C — City Life
Icon + label pairs:
- 🚗 **Vehicles** — Local traffic (neighborhood-themed)
- ⛵ **Boats** — Bridge transactions sailing to chain islands
- 🚶 **Pedestrians** — Protocol users walking between buildings

### Section D — Day/Night
- Shows current phase icon + label from DayNightSystem (`getPhaseIcon()` / `getPhaseLabel()`)
- Small subtext: "Real-time EST clock"
- Updates reactively as phase changes

### Section E — Block Pulse
- Expanding ring = New block confirmed
- Color reflects current gas price
- Brief one-line explanation

### Section Separators
- Thin `rgba(255,255,255,0.1)` horizontal rules between sections
- Section headers: gold (#C9A84C) uppercase, 8px Press Start 2P
- Content labels: white/gray, 10px Share Tech Mono

## Styling

| Property | Value |
|----------|-------|
| Background | `rgba(8, 11, 20, 0.82)` |
| Backdrop filter | `blur(10px)` |
| Border | `1px solid rgba(201, 168, 76, 0.3)` (gold) |
| Corner accents | Gold (#C9A84C) matching HUDPanel pattern |
| z-index | 102 (above canvas 100, below modals) |
| Pointer events | `auto` on both tab and drawer body |
| Overflow | `overflow-y: auto` with thin custom scrollbar for small screens |
| Font (headers) | Press Start 2P, 8px, gold, uppercase |
| Font (content) | Share Tech Mono, 10px, white/gray |

## Mobile Behavior

- On mobile (`useIsMobile()`): Tab moves to bottom-left corner
- Drawer slides up instead of sideways
- Width becomes `calc(100vw - 32px)`, max-height `60vh`
- First-visit pulse still applies

## Component Structure

```
src/components/MapLegend.jsx  (~120-150 lines)
```

Single new component. Props:
- `dayNightPhase` — current phase object from DayNightSystem (for Section D)
- `visible` — tied to `hudVisible` state

No other data dependencies — building activity descriptions, chain island colors, and city life descriptions are all static content from constants or inline.

## Integration Points

### App.jsx
- Import MapLegend component
- Render inside `hudVisible` conditional, alongside other HUD panels
- Pass `dayNightPhase` from existing DayNightSystem ref
- Position: absolute, left edge, between HUDTopLeft and HUDBottomLeft

### No changes needed to:
- CityCanvas.jsx (legend is pure React overlay)
- CityEngine.js (no new data needed)
- HUDPanel.jsx (legend has its own styling, doesn't extend HUDPanel)
- CityNav.jsx (no interaction)

## Files Changed

| File | Change |
|------|--------|
| `src/components/MapLegend.jsx` | **NEW** — Full legend drawer component |
| `src/App.jsx` | Import + render MapLegend inside hudVisible block |
