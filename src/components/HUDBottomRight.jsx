import { memo } from 'react';
import HUDPanel from './HUDPanel';

const EVENT_COLORS = {
  LARGE_TX: '#C9A84C',
  LIQUIDATION: '#C0392B',
  WHALE_ALERT: '#FFD700',
  GAS_SPIKE: '#E8871A',
  SWAP_SURGE: '#12AAFF',
  BRIDGE_ACTIVE: '#00D4AA',
  MILESTONE: '#9400D3',
  PROTOCOL: '#27AE60',
  DUNE_NFT: '#FFD700',
  DUNE_DEX: '#12AAFF',
  DUNE_WALLETS: '#9400D3',
  DEFAULT: '#8A9BB5',
};

export default memo(function HUDBottomRight({ events }) {
  const displayEvents = (events || []).slice(0, 5);

  return (
    <HUDPanel style={{ bottom: 'clamp(60px, 7vw, 82px)', right: 'clamp(8px, 1vw, 12px)' }}>
      {/* Live Events */}
      <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.85vw, 11px)', color: '#8A9BB5', letterSpacing: '0.1em', marginBottom: 8 }}>
        LIVE EVENTS
      </div>

      {displayEvents.length === 0 ? (
        <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.85vw, 11px)', color: '#4A5568', fontStyle: 'italic' }}>
          Waiting for events...
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
          {displayEvents.map((evt, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 8,
              opacity: 1 - (i * 0.12),
            }}>
              <span style={{
                width: 6, height: 6, borderRadius: '50%',
                backgroundColor: EVENT_COLORS[evt.type] || EVENT_COLORS.DEFAULT,
                boxShadow: `0 0 6px ${EVENT_COLORS[evt.type] || EVENT_COLORS.DEFAULT}88`,
                flexShrink: 0,
              }} />
              <span style={{
                fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.85vw, 11px)',
                color: EVENT_COLORS[evt.type] || EVENT_COLORS.DEFAULT,
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
              }}>
                {evt.message || evt.type}
              </span>
            </div>
          ))}
        </div>
      )}
    </HUDPanel>
  );
});
