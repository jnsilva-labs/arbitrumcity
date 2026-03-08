import { memo } from 'react';
import HUDPanel from './HUDPanel';

function fmtUsd(v) {
  if (!v) return '---';
  if (v >= 1e9) return '$' + (v / 1e9).toFixed(1) + 'B';
  if (v >= 1e6) return '$' + (v / 1e6).toFixed(0) + 'M';
  return '$' + Math.round(v).toLocaleString();
}

export default memo(function HUDBottomLeft({ ethPriceChange, tvl, weather, dexVolume24h, stablecoinVolume24h, newWallets24h, futures }) {
  // Use Binance futures data if available, fallback to ethPriceChange-derived
  const hasRealData = futures && futures.longAccount != null;
  const longPct = hasRealData
    ? Math.round(futures.longAccount * 100)
    : Math.max(5, Math.min(95, Math.round(50 + (ethPriceChange || 0) * 500)));
  const shortPct = 100 - longPct;

  const tvlDisplay = fmtUsd(tvl);

  const weatherLabel = weather && weather.getLabel ? weather.getLabel() : 'CLEAR';
  const weatherIcon = weather && weather.getIcon ? weather.getIcon() : '';

  // Funding rate display
  const fundingRate = futures?.fundingRate;
  const fundingDisplay = fundingRate != null
    ? (fundingRate * 100).toFixed(4) + '%'
    : null;
  const fundingColor = fundingRate != null
    ? (fundingRate >= 0 ? '#27AE60' : '#C0392B')
    : '#8A9BB5';

  return (
    <HUDPanel style={{ bottom: 'clamp(60px, 7vw, 82px)', left: 'clamp(8px, 1vw, 12px)' }}>
      {/* Market Sentiment — REAL Binance Long/Short */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.85vw, 11px)', color: '#8A9BB5', letterSpacing: '0.1em', marginBottom: 5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{hasRealData ? 'ETH LONG/SHORT' : 'MARKET SENTIMENT'}</span>
          {hasRealData && <span style={{ fontSize: 'clamp(7px, 0.7vw, 9px)', color: '#12AAFF', opacity: 0.7 }}>BINANCE</span>}
        </div>
        <div style={{ display: 'flex', height: 10, borderRadius: 3, overflow: 'hidden', gap: 1 }}>
          <div style={{
            width: `${longPct}%`,
            backgroundColor: '#27AE60',
            borderRadius: '3px 0 0 3px',
            transition: 'width 0.5s ease',
          }} />
          <div style={{
            width: `${shortPct}%`,
            backgroundColor: '#C0392B',
            borderRadius: '0 3px 3px 0',
            transition: 'width 0.5s ease',
          }} />
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 4 }}>
          <span style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.8vw, 10px)', color: '#27AE60' }}>
            LONG {longPct}%
          </span>
          <span style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.8vw, 10px)', color: '#C0392B' }}>
            SHORT {shortPct}%
          </span>
        </div>
      </div>

      {/* Funding Rate + TVL + Weather */}
      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
        <div>
          <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.8vw, 10px)', color: '#8A9BB5', marginBottom: 3 }}>
            {fundingDisplay ? 'FUNDING' : 'EST. TVL'}
          </div>
          {fundingDisplay ? (
            <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 'clamp(9px, 0.9vw, 12px)', color: fundingColor }}>
              {fundingDisplay}
            </span>
          ) : (
            <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 'clamp(10px, 1.1vw, 14px)', color: '#C9A84C' }}>
              {tvlDisplay}
            </span>
          )}
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.8vw, 10px)', color: '#8A9BB5', marginBottom: 3 }}>
            WEATHER
          </div>
          <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 'clamp(10px, 1vw, 13px)', color: '#FFFFFF' }}>
            {weatherIcon} {weatherLabel}
          </span>
        </div>
      </div>

      {/* TVL row (if we showed funding above) */}
      {fundingDisplay && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(7px, 0.7vw, 9px)', color: '#8A9BB5', marginBottom: 2 }}>EST. TVL</div>
          <span style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(9px, 0.9vw, 12px)', color: '#C9A84C' }}>{tvlDisplay}</span>
        </div>
      )}

      {/* Dune daily metrics row */}
      {(dexVolume24h > 0 || stablecoinVolume24h > 0 || newWallets24h > 0) && (
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10, paddingTop: 8, borderTop: '1px solid rgba(138,155,181,0.15)' }}>
          {dexVolume24h > 0 && (
            <div>
              <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(7px, 0.7vw, 9px)', color: '#8A9BB5', marginBottom: 2 }}>DEX 24H</div>
              <span style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(9px, 0.9vw, 12px)', color: '#12AAFF' }}>{fmtUsd(dexVolume24h)}</span>
            </div>
          )}
          {stablecoinVolume24h > 0 && (
            <div>
              <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(7px, 0.7vw, 9px)', color: '#8A9BB5', marginBottom: 2 }}>STABLE</div>
              <span style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(9px, 0.9vw, 12px)', color: '#00D4AA' }}>{fmtUsd(stablecoinVolume24h)}</span>
            </div>
          )}
          {newWallets24h > 0 && (
            <div style={{ textAlign: 'right' }}>
              <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(7px, 0.7vw, 9px)', color: '#8A9BB5', marginBottom: 2 }}>NEW WALLETS</div>
              <span style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(9px, 0.9vw, 12px)', color: '#9400D3' }}>{newWallets24h.toLocaleString()}</span>
            </div>
          )}
        </div>
      )}
    </HUDPanel>
  );
});
