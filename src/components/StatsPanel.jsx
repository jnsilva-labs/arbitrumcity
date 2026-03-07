import { useState } from 'react';

function getProtocolColor(protocol) {
  const colors = {
    'GMX': 'var(--proto-gmx)',
    'Uniswap': 'var(--proto-uni)',
    'Aave': 'var(--proto-aave)',
    'Camelot': 'var(--proto-camelot)',
    'SushiSwap': 'var(--proto-sushi)',
    'Pendle': 'var(--proto-pendle)',
    'Treasure': 'var(--proto-treasure)',
    'Radiant': 'var(--proto-radiant)',
    'Stargate': 'var(--proto-stargate)',
    'Gains': 'var(--proto-gains)',
  };
  return colors[protocol] || 'var(--text-dim)';
}

const NEIGHBORHOOD_COLORS = {
  'DeFi District':      '#12AAFF',
  'Lending Quarter':    '#9B59B6',
  'Derivatives Row':    '#FFCF46',
  'Options Alley':      '#E74C3C',
  'Yield Gardens':      '#2BC672',
  'Bridge District':    '#00D4FF',
  'NFT & Gaming Zone':  '#FF007A',
  'Infrastructure Hub': '#9DCCED',
  'RWA Boulevard':      '#DAA520',
  'Governance Plaza':   '#6B7B8D',
  'Staking Heights':    '#1E90FF',
  'Aggregator Strip':   '#FF6B35',
};

function Sparkline({ data, color = 'var(--gold)' }) {
  if (!data || data.length === 0) {
    return (
      <div className="text-[10px] py-4" style={{ color: 'var(--text-dim)' }}>
        Loading sparkline...
      </div>
    );
  }

  const width = 240;
  const height = 60;
  const max = Math.max(...data.map(d => d.txCount));
  const min = Math.min(...data.map(d => d.txCount));
  const range = max - min || 1;

  const points = data.map((d, i) => {
    const x = (i / (data.length - 1)) * width;
    const y = height - ((d.txCount - min) / range) * height;
    return `${x},${y}`;
  }).join(' ');

  return (
    <svg width={width} height={height} style={{ display: 'block' }}>
      <defs>
        <linearGradient id="sparkGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={`0,${height} ${points} ${width},${height}`}
        fill="url(#sparkGrad)"
      />
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function getTimeAgo(timestamp) {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  return `${Math.floor(seconds / 3600)}h ago`;
}

function getGasDot(gasPrice) {
  if (!gasPrice) return 'var(--text-dim)';
  if (gasPrice < 10) return 'var(--cool)';
  if (gasPrice < 30) return 'var(--text-bright)';
  if (gasPrice < 50) return 'var(--gold)';
  return 'var(--amber)';
}

export default function StatsPanel({ cityStats, blockData, sparklineData, events, onSnapshot, duneData }) {
  const topProtocols = duneData?.topProtocols || [];
  const maxTxCount = topProtocols.length > 0
    ? Math.max(...topProtocols.slice(0, 5).map(p => p.tx_count))
    : 1;

  const neighborhoodStats = cityStats?.neighborhoodStats || {};

  return (
    <div
      className="flex flex-col h-full"
      style={{
        width: 280,
        minWidth: 280,
        background: 'var(--panel-bg)',
        borderLeft: '1px solid #FF8C32',
        boxShadow: 'inset 2px 0 12px rgba(255, 140, 50, 0.08)',
        backdropFilter: 'blur(4px)',
      }}
    >
      {/* Panel header — Dune branded */}
      <div className="px-4 pt-4 pb-2" style={{ borderBottom: '1px dashed rgba(255, 140, 50, 0.2)' }}>
        <div className="flex items-center justify-between">
          <div className="font-pixel text-[8px]" style={{ color: '#FF8C32', textShadow: '0 0 4px rgba(255, 140, 50, 0.4)' }}>
            CITY ANALYTICS
          </div>
          <span
            className="live-pulse inline-block"
            style={{ width: 6, height: 6, background: '#FF8C32', boxShadow: '0 0 5px #FF8C32' }}
          />
        </div>
        <div className="text-[7px] mt-0.5" style={{ color: 'var(--text-dim)', opacity: 0.7 }}>
          Powered by Dune
        </div>
      </div>

      {/* Scrollable content */}
      <div className="flex-1 overflow-y-auto panel-scroll">
        {/* Stats grid */}
        <div className="px-4 pb-3" style={{ borderBottom: '1px solid var(--panel-border)' }}>
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>BUILDINGS</span>
            <span className="text-xs" style={{ color: 'var(--text-bright)' }}>
              {cityStats?.totalBuildings || 0}
            </span>
          </div>
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>POPULATION</span>
            <span className="text-xs" style={{ color: 'var(--text-bright)' }}>
              {cityStats?.population?.toLocaleString() || '0'}
            </span>
          </div>
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>RICHEST BLOCK</span>
            <span className="text-xs" style={{ color: 'var(--gold)' }}>
              {cityStats?.richestBlock ? `#${cityStats.richestBlock}` : '---'}
            </span>
          </div>
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>CURRENT GAS</span>
            <span className="text-xs flex items-center gap-1">
              <span
                style={{
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: getGasDot(blockData?.gasPrice),
                  display: 'inline-block',
                }}
              />
              <span style={{ color: 'var(--text-bright)' }}>
                {blockData?.gasPrice ? `${blockData.gasPrice} gwei` : '---'}
              </span>
            </span>
          </div>
          <div className="flex justify-between items-center mb-1">
            <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>ACTIVE PROTOCOLS</span>
            <span className="text-xs" style={{ color: 'var(--cool)' }}>
              {cityStats?.activeProtocols ?? 0}
            </span>
          </div>
          <div className="flex justify-between items-center">
            <span className="text-[10px]" style={{ color: 'var(--text-dim)' }}>24H USERS</span>
            <span className="text-xs" style={{ color: 'var(--green)' }}>
              {duneData?.activeUsers?.toLocaleString() || '---'}
            </span>
          </div>
        </div>

        {/* Neighborhood map */}
        {Object.keys(neighborhoodStats).length > 0 && (
          <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--panel-border)' }}>
            <div className="font-pixel text-[7px] mb-2" style={{ color: 'var(--text-dim)' }}>
              NEIGHBORHOOD MAP
            </div>
            {Object.entries(neighborhoodStats).map(([name, data]) => (
              <div key={name} className="flex items-center justify-between mb-1">
                <div className="flex items-center gap-1.5">
                  <span
                    style={{
                      width: 5,
                      height: 5,
                      borderRadius: '50%',
                      background: NEIGHBORHOOD_COLORS[name] || 'var(--text-dim)',
                      display: 'inline-block',
                      flexShrink: 0,
                    }}
                  />
                  <span className="text-[9px]" style={{ color: 'var(--text-bright)' }}>
                    {name}
                  </span>
                </div>
                <span className="text-[9px]" style={{ color: 'var(--text-dim)' }}>
                  {data.buildings ?? data} buildings
                </span>
              </div>
            ))}
          </div>
        )}

        {/* Top protocols */}
        {topProtocols.length > 0 && (
          <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--panel-border)' }}>
            <div className="font-pixel text-[7px] mb-2 flex items-center gap-2" style={{ color: 'var(--text-dim)' }}>
              <span>TOP PROTOCOLS</span>
              <span className="text-[6px]" style={{ color: '#FF8C32', opacity: 0.6 }}>via Dune</span>
            </div>
            {topProtocols.slice(0, 5).map(p => (
              <div key={p.protocol} className="flex items-center gap-2 mb-1">
                <span className="text-[9px] w-16 truncate" style={{ color: getProtocolColor(p.protocol) }}>
                  {p.protocol}
                </span>
                <div className="flex-1 h-1.5" style={{ background: 'var(--panel-border)', borderRadius: 1 }}>
                  <div style={{
                    width: `${(p.tx_count / maxTxCount) * 100}%`,
                    height: '100%',
                    background: getProtocolColor(p.protocol),
                    borderRadius: 1,
                  }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Sparkline */}
        <div className="px-4 py-3" style={{ borderBottom: '1px solid var(--panel-border)' }}>
          <div className="font-pixel text-[7px] mb-2 flex items-center gap-2" style={{ color: 'var(--text-dim)' }}>
            <span>30D TX VOLUME</span>
            <span className="text-[6px]" style={{ color: '#FF8C32', opacity: 0.6 }}>via Dune</span>
          </div>
          <Sparkline data={sparklineData} />
        </div>

        {/* Event log */}
        <div className="px-4 py-3">
          <div className="font-pixel text-[7px] mb-2" style={{ color: 'var(--text-dim)' }}>
            LIVE EVENTS
          </div>
          {(!events || events.length === 0) ? (
            <div className="text-[10px]" style={{ color: 'var(--text-dim)' }}>
              Waiting for events...
            </div>
          ) : (
            events.map((event, i) => (
              <div
                key={event.type + event.timestamp + i}
                className="fade-in-up flex items-start gap-2 py-1"
                style={{
                  opacity: (Date.now() - event.timestamp) > 300000 ? 0.3 : 1,
                }}
              >
                <span
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: '50%',
                    background: event.color,
                    display: 'inline-block',
                    marginTop: 4,
                    flexShrink: 0,
                  }}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-[10px] truncate" style={{ color: 'var(--text-bright)' }}>
                    {event.emoji} {event.label}
                  </div>
                  <div className="text-[9px]" style={{ color: 'var(--text-dim)' }}>
                    {getTimeAgo(event.timestamp)}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Snapshot button */}
      <div className="p-4" style={{ borderTop: '1px solid var(--panel-border)' }}>
        <button
          onClick={onSnapshot}
          className="capture-btn font-pixel text-[7px] w-full py-3 cursor-pointer"
          style={{
            border: '1px solid var(--gold)',
            background: 'transparent',
            color: 'var(--gold)',
            textShadow: '0 0 6px rgba(18, 170, 255, 0.3)',
          }}
        >
          ◆ CAPTURE THIS MOMENT
        </button>
      </div>
    </div>
  );
}
