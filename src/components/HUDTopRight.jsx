import { memo } from 'react';
import HUDPanel from './HUDPanel';

function gasBarColor(gas) {
  if (!gas || gas < 0.05) return '#4A90D9';
  if (gas < 0.1) return '#FFFFFF';
  if (gas < 0.5) return '#C9A84C';
  return '#E8871A';
}

export default memo(function HUDTopRight({ txCount, history, residents, vehicles }) {
  const maxTx = Math.max(1, ...history.map(h => h.tx));

  return (
    <HUDPanel style={{ top: 'clamp(60px, 8vw, 80px)', right: 'clamp(8px, 1vw, 12px)' }}>
      {/* TX Count */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.85vw, 11px)', color: '#8A9BB5', letterSpacing: '0.1em', marginBottom: 4 }}>
          THIS BLOCK
        </div>
        <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 'clamp(16px, 1.8vw, 26px)', color: '#12AAFF' }}>
          {txCount || 0}
        </span>
        <span style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.85vw, 11px)', color: '#8A9BB5', marginLeft: 8 }}>TXs</span>
      </div>

      {/* Sparkline bars */}
      {history.length > 0 && (
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: 3, height: 36, marginBottom: 14 }}>
          {history.map((h, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                height: `${Math.max(4, (h.tx / maxTx) * 100)}%`,
                backgroundColor: gasBarColor(h.gas),
                borderRadius: 1,
                opacity: 0.7 + (i / history.length) * 0.3,
                transition: 'height 0.3s ease',
              }}
            />
          ))}
        </div>
      )}

      {/* Residents + Vehicles */}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.8vw, 10px)', color: '#8A9BB5', marginBottom: 3 }}>
            RESIDENTS
          </div>
          <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 'clamp(10px, 1.1vw, 14px)', color: '#27AE60' }}>
            {residents || 0}
          </span>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.8vw, 10px)', color: '#8A9BB5', marginBottom: 3 }}>
            VEHICLES
          </div>
          <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 'clamp(10px, 1.1vw, 14px)', color: '#E8871A' }}>
            {vehicles || 0}
          </span>
        </div>
      </div>
    </HUDPanel>
  );
});
