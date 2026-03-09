# Map Legend Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Add a slide-out drawer on the left edge of the viewport that serves as a comprehensive map legend for Arbitrum City.

**Architecture:** A single new React component (`MapLegend.jsx`) renders a CSS-animated slide-out drawer with a clickable tab handle. It internally manages open/closed state and first-visit detection via localStorage. It creates its own lightweight `DayNightSystem` instance to show the current phase (the class is a pure clock-reader with no side effects). App.jsx renders it inside the `hudVisible` conditional.

**Tech Stack:** React 19, CSS-in-JS (inline styles), DayNightSystem class, localStorage API, useIsMobile hook.

**Design Doc:** `docs/plans/2026-03-09-map-legend-design.md`

---

### Task 1: Create MapLegend Component — Shell with Tab Handle

**Files:**
- Create: `src/components/MapLegend.jsx`

**Step 1: Create the component file with drawer shell and tab handle**

```jsx
import { memo, useState, useEffect, useRef } from 'react';
import { DayNightSystem } from '../city/DayNightSystem';
import useIsMobile from '../hooks/useIsMobile';

// ── Legend content data (static) ─────────────────────────────────────
const ACTIVITY_LEVELS = [
  { label: 'Dormant', color: 'rgba(74, 144, 217, 0.25)', desc: 'No recent transactions' },
  { label: 'Active',  color: 'rgba(74, 144, 217, 0.55)', desc: 'Moderate tx activity' },
  { label: 'Hot',     color: '#4A90D9',                   desc: 'High tx volume', pulse: true },
];

const CHAIN_ISLANDS = [
  { label: 'Ethereum', color: '#627EEA', dir: 'NE' },
  { label: 'Base',     color: '#0052FF', dir: 'NW' },
  { label: 'Polygon',  color: '#8247E5', dir: 'SW' },
  { label: 'Optimism', color: '#FF0420', dir: 'SE' },
];

const CITY_LIFE = [
  { icon: '\uD83D\uDE97', label: 'Vehicles',    desc: 'Local traffic' },
  { icon: '\u26F5',       label: 'Boats',        desc: 'Bridge transactions' },
  { icon: '\uD83D\uDEB6', label: 'Pedestrians',  desc: 'Protocol users' },
];

// ── Shared styles ────────────────────────────────────────────────────
const FONT_HEADER = { fontFamily: "'Press Start 2P', monospace", fontSize: 8, color: '#C9A84C', letterSpacing: '0.12em', textTransform: 'uppercase' };
const FONT_LABEL  = { fontFamily: "'Share Tech Mono', monospace", fontSize: 11, color: '#E0E0E0' };
const FONT_SUB    = { fontFamily: "'Share Tech Mono', monospace", fontSize: 9,  color: '#8A9BB5' };
const HR = { width: '100%', height: 1, background: 'rgba(255,255,255,0.1)', margin: '10px 0', border: 'none' };

const DRAWER_WIDTH = 'clamp(200px, 22vw, 300px)';
const TAB_W = 28;
const TAB_H = 90;

// ── Keyframes (injected once) ────────────────────────────────────────
let styleInjected = false;
function injectKeyframes() {
  if (styleInjected) return;
  styleInjected = true;
  const style = document.createElement('style');
  style.textContent = `
    @keyframes legendPulse {
      0%, 100% { box-shadow: 0 0 6px rgba(201,168,76,0.2); }
      50%      { box-shadow: 0 0 18px rgba(201,168,76,0.7); }
    }
    @keyframes hotPulse {
      0%, 100% { opacity: 0.7; }
      50%      { opacity: 1; }
    }
    .legend-drawer::-webkit-scrollbar { width: 4px; }
    .legend-drawer::-webkit-scrollbar-track { background: transparent; }
    .legend-drawer::-webkit-scrollbar-thumb { background: rgba(201,168,76,0.3); border-radius: 2px; }
  `;
  document.head.appendChild(style);
}

export default memo(function MapLegend() {
  const [open, setOpen] = useState(false);
  const [showPulse, setShowPulse] = useState(false);
  const [phase, setPhase] = useState({ label: 'DAY', icon: '\u2600\uFE0F' });
  const dayNightRef = useRef(null);
  const isMobile = useIsMobile();

  // Inject CSS keyframes once
  useEffect(() => { injectKeyframes(); }, []);

  // First-visit pulse
  useEffect(() => {
    if (!localStorage.getItem('legendSeen')) {
      setShowPulse(true);
      const t = setTimeout(() => setShowPulse(false), 5000);
      return () => clearTimeout(t);
    }
  }, []);

  // Day/night phase polling (every 30s — phase changes are slow)
  useEffect(() => {
    if (!dayNightRef.current) dayNightRef.current = new DayNightSystem();
    const update = () => {
      dayNightRef.current.update();
      setPhase({ label: dayNightRef.current.getPhaseLabel(), icon: dayNightRef.current.getPhaseIcon() });
    };
    update();
    const id = setInterval(update, 30000);
    return () => clearInterval(id);
  }, []);

  const handleOpen = () => {
    setOpen(v => !v);
    if (!open) {
      setShowPulse(false);
      localStorage.setItem('legendSeen', 'true');
    }
  };

  // ── Mobile: bottom-left, slides up. Desktop: left edge, slides right ──
  const isUp = isMobile;

  const wrapperStyle = isUp
    ? { position: 'fixed', bottom: 'clamp(48px, 5vw, 56px)', left: 8, zIndex: 102, pointerEvents: 'none' }
    : { position: 'fixed', top: '38%', left: 0, zIndex: 102, pointerEvents: 'none' };

  const drawerStyle = {
    position: 'absolute',
    ...(isUp
      ? { bottom: TAB_W + 6, left: 0, width: 'calc(100vw - 32px)', maxHeight: open ? '60vh' : 0 }
      : { top: 0, left: TAB_W + 2, width: DRAWER_WIDTH, maxHeight: open ? '80vh' : 0 }),
    overflowY: 'auto',
    backgroundColor: 'rgba(8,11,20,0.88)',
    border: open ? '1px solid rgba(201,168,76,0.3)' : '1px solid transparent',
    backdropFilter: 'blur(10px)',
    borderRadius: 4,
    padding: open ? 14 : 0,
    opacity: open ? 1 : 0,
    transition: 'max-height 0.3s ease-out, opacity 0.25s ease, padding 0.3s ease',
    pointerEvents: open ? 'auto' : 'none',
    boxShadow: open ? '0 8px 24px rgba(0,0,0,0.5)' : 'none',
  };

  const tabStyle = {
    ...(isUp
      ? { width: TAB_H, height: TAB_W, borderRadius: '4px 4px 0 0' }
      : { width: TAB_W, height: TAB_H, borderRadius: '0 4px 4px 0', writingMode: 'vertical-rl', textOrientation: 'mixed' }),
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
    backgroundColor: 'rgba(8,11,20,0.88)',
    border: '1px solid rgba(201,168,76,0.3)',
    backdropFilter: 'blur(10px)',
    cursor: 'pointer',
    pointerEvents: 'auto',
    fontFamily: "'Share Tech Mono', monospace",
    fontSize: 9, color: '#C9A84C', letterSpacing: '0.1em',
    transition: 'box-shadow 0.3s ease',
    animation: showPulse ? 'legendPulse 1.5s ease-in-out infinite' : 'none',
    userSelect: 'none',
  };

  // Gold corner accents (matching HUDPanel pattern)
  const Corner = ({ top, left, right, bottom }) => (
    <span style={{ position: 'absolute', width: 4, height: 4, backgroundColor: '#C9A84C',
      ...(top != null && { top }), ...(bottom != null && { bottom }),
      ...(left != null && { left }), ...(right != null && { right }) }} />
  );

  return (
    <div style={wrapperStyle}>
      {/* Tab handle */}
      <div style={tabStyle} onClick={handleOpen} title={open ? 'Close legend' : 'Open legend'}>
        {open ? (isUp ? '\u25BC' : '\u25C0') : (isUp ? '\u25B2' : '\u25B6')}{' '}
        {!open && (isUp ? 'LEGEND' : 'LEGEND')}
      </div>

      {/* Drawer body */}
      <div className="legend-drawer" style={drawerStyle}>
        {open && (
          <div style={{ position: 'relative' }}>
            <Corner top={-1} left={-1} /><Corner top={-1} right={-1} />
            <Corner bottom={-1} left={-1} /><Corner bottom={-1} right={-1} />

            {/* ── Section A: Building Activity ── */}
            <div style={FONT_HEADER}>Building Activity</div>
            <div style={{ marginTop: 8 }}>
              {ACTIVITY_LEVELS.map(a => (
                <div key={a.label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                  <span style={{
                    width: 10, height: 10, borderRadius: '50%', backgroundColor: a.color,
                    display: 'inline-block', flexShrink: 0,
                    boxShadow: a.pulse ? `0 0 8px ${a.color}` : 'none',
                    animation: a.pulse ? 'hotPulse 1.5s ease-in-out infinite' : 'none',
                  }} />
                  <span style={FONT_LABEL}>{a.label}</span>
                  <span style={{ ...FONT_SUB, marginLeft: 'auto', textAlign: 'right', whiteSpace: 'nowrap' }}>{a.desc}</span>
                </div>
              ))}
            </div>

            <div style={HR} />

            {/* ── Section B: Chain Islands ── */}
            <div style={FONT_HEADER}>Chain Islands</div>
            <div style={{ marginTop: 8 }}>
              {CHAIN_ISLANDS.map(c => (
                <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                  <span style={{
                    width: 10, height: 10, borderRadius: 2, backgroundColor: c.color,
                    display: 'inline-block', flexShrink: 0,
                    boxShadow: `0 0 6px ${c.color}66`,
                  }} />
                  <span style={FONT_LABEL}>{c.label}</span>
                  <span style={{ ...FONT_SUB, marginLeft: 'auto' }}>{c.dir}</span>
                </div>
              ))}
            </div>

            <div style={HR} />

            {/* ── Section C: City Life ── */}
            <div style={FONT_HEADER}>City Life</div>
            <div style={{ marginTop: 8 }}>
              {CITY_LIFE.map(c => (
                <div key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
                  <span style={{ fontSize: 14, lineHeight: 1, width: 18, textAlign: 'center' }}>{c.icon}</span>
                  <span style={FONT_LABEL}>{c.label}</span>
                  <span style={{ ...FONT_SUB, marginLeft: 'auto' }}>{c.desc}</span>
                </div>
              ))}
            </div>

            <div style={HR} />

            {/* ── Section D: Day/Night ── */}
            <div style={FONT_HEADER}>Day / Night</div>
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 16 }}>{phase.icon}</span>
              <span style={FONT_LABEL}>{phase.label}</span>
              <span style={{ ...FONT_SUB, marginLeft: 'auto' }}>Real-time EST</span>
            </div>

            <div style={HR} />

            {/* ── Section E: Block Pulse ── */}
            <div style={FONT_HEADER}>Block Pulse</div>
            <div style={{ marginTop: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{
                  width: 12, height: 12, borderRadius: '50%', border: '2px solid #C9A84C',
                  display: 'inline-block', flexShrink: 0,
                  boxShadow: '0 0 8px rgba(201,168,76,0.4)',
                }} />
                <span style={FONT_LABEL}>New block confirmed</span>
              </div>
              <div style={{ ...FONT_SUB, marginTop: 4 }}>Ring color reflects gas price</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});
```

**Step 2: Verify the file was created correctly**

Run: `head -5 src/components/MapLegend.jsx`
Expected: Shows import line and opening of component.

---

### Task 2: Integrate MapLegend into App.jsx

**Files:**
- Modify: `src/App.jsx` (2 changes — import + render)

**Step 1: Add import**

Add after the existing MusicPlayer import (line 27 area):

```jsx
import MapLegend from './components/MapLegend';
```

**Step 2: Render MapLegend inside hudVisible block**

Add after the HUDBottomRight line (around line 441), before the TickerTape:

```jsx
      {hudVisible && <MapLegend />}
```

**Step 3: Verify build passes**

Run: `cd /Users/jnsilva/Claude/Arbitrum\ City/arbitrum-city && npx vite build 2>&1 | tail -5`
Expected: Build succeeds with no errors.

---

### Task 3: Visual Verification

**Step 1: Start dev server and verify in browser**

Run: dev server (should already be running on port 5174)

Check:
1. Tab handle visible on left edge (~38% from top)
2. Click tab → drawer slides open with all 5 sections
3. Click tab again → drawer closes
4. Press 'H' → legend hides with other HUD panels
5. First-visit: tab has gold pulse animation (clear localStorage to test: `localStorage.removeItem('legendSeen')`)

**Step 2: Verify no console errors**

Open browser devtools console, check for:
- No React warnings
- No DayNightSystem errors
- No layout thrashing

---

### Task 4: Polish & Edge Cases

**Step 1: Test mobile layout**

Resize browser to < 768px width. Verify:
- Tab moves to bottom-left
- Drawer slides up instead of sideways
- Content is scrollable if it overflows

**Step 2: Test with HUD toggle**

Press 'H' key multiple times. Verify:
- Legend appears/disappears with other HUD panels
- No stale state when toggling rapidly

**Step 3: Verify pointer events**

- Hover over buildings through the tab → tooltip still works (tab is small)
- When drawer is OPEN, click inside it → does NOT trigger canvas interactions
- When drawer is CLOSED, click on canvas in that area → works normally
- Zoom/scroll through transparent wrapper → works (pointerEvents: none on wrapper)
