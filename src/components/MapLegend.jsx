import { memo, useState, useEffect, useRef } from 'react';
import { DayNightSystem } from '../city/DayNightSystem';
import useIsMobile from '../hooks/useIsMobile';

// ── Legend content data (static) ─────────────────────────────────────
const ACTIVITY_LEVELS = [
  { label: 'Dormant', color: 'rgba(74, 144, 217, 0.25)', desc: 'No recent tx', pulse: false },
  { label: 'Active',  color: 'rgba(74, 144, 217, 0.55)', desc: 'Moderate activity', pulse: false },
  { label: 'Hot',     color: '#4A90D9',                   desc: 'High tx volume', pulse: true },
];

const WEATHER_STATES = [
  { icon: '\u2600\uFE0F', label: 'Clear',  desc: 'Low gas, calm network' },
  { icon: '\u2601\uFE0F', label: 'Cloudy', desc: 'Mild gas activity' },
  { icon: '\uD83C\uDF27\uFE0F', label: 'Rain', desc: 'Elevated gas price' },
  { icon: '\u26A1',       label: 'Storm',  desc: 'High gas / volatility' },
];

const SPECIAL_EVENTS = [
  { icon: '\uD83D\uDC0B', label: 'Whale Alert',   desc: 'Tx > 10 ETH',       color: '#4FC3F7' },
  { icon: '\u26FD',       label: 'Gas Spike',      desc: 'Sudden gas increase', color: '#E8871A' },
  { icon: '\uD83D\uDCC8', label: 'DEX Surge',      desc: 'High swap volume',   color: '#27AE60' },
  { icon: '\uD83C\uDF09', label: 'Bridge Active',  desc: 'Cross-chain traffic', color: '#9B59B6' },
  { icon: '\uD83D\uDCA5', label: 'Liquidation',    desc: 'High stress event',  color: '#C0392B' },
];

const CITY_LIFE = [
  { icon: '\uD83D\uDE97', label: 'Vehicles',    desc: 'Local traffic' },
  { icon: '\u26F5',       label: 'Boats',        desc: 'Bridge transactions' },
  { icon: '\uD83D\uDEB6', label: 'Pedestrians',  desc: 'Protocol users' },
];

// ── Shared inline styles ─────────────────────────────────────────────
const FONT_HEADER = {
  fontFamily: "'Press Start 2P', monospace",
  fontSize: 8, color: '#C9A84C',
  letterSpacing: '0.12em', textTransform: 'uppercase',
};
const FONT_LABEL = {
  fontFamily: "'Share Tech Mono', monospace",
  fontSize: 11, color: '#E0E0E0',
};
const FONT_SUB = {
  fontFamily: "'Share Tech Mono', monospace",
  fontSize: 9, color: '#8A9BB5',
};
const HR_STYLE = {
  width: '100%', height: 1,
  background: 'rgba(255,255,255,0.1)',
  margin: '10px 0', border: 'none',
};

const TAB_W = 28;
const TAB_H = 90;
const DRAWER_WIDTH = 'clamp(200px, 22vw, 300px)';

// ── Inject keyframes once ────────────────────────────────────────────
let styleInjected = false;
function injectKeyframes() {
  if (styleInjected) return;
  styleInjected = true;
  const el = document.createElement('style');
  el.textContent = `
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
  document.head.appendChild(el);
}

// ── Gold corner accent ───────────────────────────────────────────────
function Corner({ top, left, right, bottom }) {
  return (
    <span style={{
      position: 'absolute', width: 4, height: 4, backgroundColor: '#C9A84C',
      ...(top != null && { top }), ...(bottom != null && { bottom }),
      ...(left != null && { left }), ...(right != null && { right }),
    }} />
  );
}

// ── Row helpers ──────────────────────────────────────────────────────
function DotRow({ color, label, desc, pulse }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
      <span style={{
        width: 10, height: 10, borderRadius: '50%',
        backgroundColor: color, display: 'inline-block', flexShrink: 0,
        boxShadow: pulse ? `0 0 8px ${color}` : 'none',
        animation: pulse ? 'hotPulse 1.5s ease-in-out infinite' : 'none',
      }} />
      <span style={FONT_LABEL}>{label}</span>
      <span style={{ ...FONT_SUB, marginLeft: 'auto', textAlign: 'right', whiteSpace: 'nowrap' }}>{desc}</span>
    </div>
  );
}

function IconRow({ icon, label, desc, color }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 5 }}>
      <span style={{ fontSize: 14, lineHeight: 1, width: 18, textAlign: 'center' }}>{icon}</span>
      <span style={{ ...FONT_LABEL, ...(color && { color }) }}>{label}</span>
      <span style={{ ...FONT_SUB, marginLeft: 'auto', textAlign: 'right', whiteSpace: 'nowrap' }}>{desc}</span>
    </div>
  );
}

// ── Main component ───────────────────────────────────────────────────
export default memo(function MapLegend() {
  const [open, setOpen] = useState(false);
  const [showPulse, setShowPulse] = useState(false);
  const [phase, setPhase] = useState({ label: 'DAY', icon: '\u2600\uFE0F' });
  const dayNightRef = useRef(null);
  const isMobile = useIsMobile();

  // Inject CSS keyframes once
  useEffect(() => { injectKeyframes(); }, []);

  // First-visit gold pulse on tab (5s)
  useEffect(() => {
    if (!localStorage.getItem('legendSeen')) {
      setShowPulse(true);
      const t = setTimeout(() => setShowPulse(false), 5000);
      return () => clearTimeout(t);
    }
  }, []);

  // Day/night phase polling — phases change slowly, 30s is plenty
  useEffect(() => {
    if (!dayNightRef.current) dayNightRef.current = new DayNightSystem();
    const update = () => {
      dayNightRef.current.update();
      setPhase({
        label: dayNightRef.current.getPhaseLabel(),
        icon: dayNightRef.current.getPhaseIcon(),
      });
    };
    update();
    const id = setInterval(update, 30000);
    return () => clearInterval(id);
  }, []);

  const handleToggle = () => {
    setOpen(prev => {
      if (!prev) {
        setShowPulse(false);
        localStorage.setItem('legendSeen', 'true');
      }
      return !prev;
    });
  };

  // ── Layout: sits just below HUDTopLeft, drawer opens downward
  // Mirrors music player position under HUDTopRight but on the left side
  // HUDTopLeft: top clamp(60px,8vw,80px), left clamp(8px,1vw,12px), ~150px tall with scale
  const wrapperStyle = isMobile
    ? { position: 'fixed', bottom: 'clamp(48px, 5vw, 56px)', left: 8, zIndex: 102, pointerEvents: 'none' }
    : { position: 'fixed', top: 'calc(clamp(60px, 8vw, 80px) + 170px)', left: 'clamp(8px, 1vw, 12px)', zIndex: 102, pointerEvents: 'none' };

  const drawerStyle = {
    position: 'absolute',
    top: TAB_W + 4, left: 0,
    width: isMobile ? 'calc(100vw - 32px)' : DRAWER_WIDTH,
    maxHeight: open ? (isMobile ? '60vh' : '50vh') : 0,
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
    width: TAB_H, height: TAB_W, borderRadius: '0 0 4px 4px',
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

  return (
    <div style={wrapperStyle}>
      {/* Tab handle */}
      <div style={tabStyle} onClick={handleToggle} title={open ? 'Close legend' : 'Open legend'}>
        {open
          ? '\u25B2'
          : '\u25BC LEGEND'}
      </div>

      {/* Drawer body */}
      <div className="legend-drawer" style={drawerStyle}>
        {open && (
          <div style={{ position: 'relative' }}>
            <Corner top={-1} left={-1} />
            <Corner top={-1} right={-1} />
            <Corner bottom={-1} left={-1} />
            <Corner bottom={-1} right={-1} />

            {/* ── Building Activity ── */}
            <div style={FONT_HEADER}>Building Activity</div>
            <div style={{ marginTop: 8 }}>
              {ACTIVITY_LEVELS.map(a => (
                <DotRow key={a.label} color={a.color} label={a.label} desc={a.desc} pulse={a.pulse} />
              ))}
            </div>

            <div style={HR_STYLE} />

            {/* ── Weather ── */}
            <div style={FONT_HEADER}>Weather</div>
            <div style={{ marginTop: 8 }}>
              {WEATHER_STATES.map(w => (
                <IconRow key={w.label} icon={w.icon} label={w.label} desc={w.desc} />
              ))}
            </div>
            <div style={{ ...FONT_SUB, marginTop: 2 }}>Driven by gas price + ETH volatility</div>

            <div style={HR_STYLE} />

            {/* ── Special Events ── */}
            <div style={FONT_HEADER}>Special Events</div>
            <div style={{ marginTop: 8 }}>
              {SPECIAL_EVENTS.map(e => (
                <IconRow key={e.label} icon={e.icon} label={e.label} desc={e.desc} color={e.color} />
              ))}
            </div>

            <div style={HR_STYLE} />

            {/* ── City Life ── */}
            <div style={FONT_HEADER}>City Life</div>
            <div style={{ marginTop: 8 }}>
              {CITY_LIFE.map(c => (
                <IconRow key={c.label} icon={c.icon} label={c.label} desc={c.desc} />
              ))}
            </div>

            <div style={HR_STYLE} />

            {/* ── Day / Night ── */}
            <div style={FONT_HEADER}>Day / Night</div>
            <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 16 }}>{phase.icon}</span>
              <span style={FONT_LABEL}>{phase.label}</span>
              <span style={{ ...FONT_SUB, marginLeft: 'auto' }}>Real-time EST</span>
            </div>

            <div style={HR_STYLE} />

            {/* ── Block Pulse ── */}
            <div style={FONT_HEADER}>Block Pulse</div>
            <div style={{ marginTop: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{
                  width: 12, height: 12, borderRadius: '50%',
                  border: '2px solid #C9A84C',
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
