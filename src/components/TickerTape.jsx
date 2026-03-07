import { useEffect, useRef, useState, memo } from 'react';

// ── Event icons and colors ──
const EVENT_STYLES = {
  BLOCK:       { icon: '⛏',  color: '#12AAFF', label: 'BLOCK' },
  LARGE_TX:    { icon: '💎',  color: '#FFD700', label: 'BIG TX' },
  WHALE_ALERT: { icon: '🐋',  color: '#FFD700', label: 'WHALE' },
  GAS_SPIKE:   { icon: '⛽',  color: '#E57310', label: 'GAS' },
  LIQUIDATION: { icon: '💥',  color: '#FF3366', label: 'LIQ' },
  PROTOCOL:    { icon: '🏢',  color: '#27AE60', label: 'PROTO' },
  MILESTONE:   { icon: '🏆',  color: '#9400D3', label: 'MILE' },
  SWAP_SURGE:  { icon: '🔄',  color: '#12AAFF', label: 'DEX' },
  BRIDGE_ACTIVE: { icon: '🌉', color: '#00D4AA', label: 'BRIDGE' },
  QUIET:       { icon: '🌙',  color: '#4A90D9', label: 'QUIET' },
};

// Sponsor colors for protocol mentions
const SPONSOR_COLORS = {
  'Alchemy': '#12AAFF',
  'Dune': '#FF8C32',
  'LayerZero': '#FFFFFF',
  'GMX': '#2E42F8',
  'Robinhood Chain': '#00C850',
  'Fhenix': '#9400D3',
};

/**
 * TickerTape — Scrolling event feed for real-time blockchain activity.
 * Props:
 *   events — array of { type, message, timestamp } from EventDetector
 *   blockData — latest block info { blockNumber, transactionCount, gasPrice }
 *   protocolActivity — { protocolName: txCount } from latest block
 */
export default memo(function TickerTape({ events = [], blockData, protocolActivity = {} }) {
  const scrollRef = useRef(null);
  const [items, setItems] = useState([]);
  const prevBlockRef = useRef(null);

  // Build ticker items from events and block data
  useEffect(() => {
    const newItems = [];

    // Add block info
    if (blockData && blockData.blockNumber !== prevBlockRef.current) {
      prevBlockRef.current = blockData.blockNumber;
      newItems.push({
        id: `block-${blockData.blockNumber}`,
        type: 'BLOCK',
        text: `Block #${blockData.blockNumber} · ${blockData.transactionCount} TXs · ${blockData.gasPrice?.toFixed(3) || '?'} gwei`,
        ts: Date.now(),
      });

      // Add active protocol mentions
      const activeProtocols = Object.entries(protocolActivity)
        .filter(([, count]) => count > 2)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3);

      for (const [proto, count] of activeProtocols) {
        newItems.push({
          id: `proto-${blockData.blockNumber}-${proto}`,
          type: 'PROTOCOL',
          text: `${proto}: ${count} TXs`,
          ts: Date.now(),
          protocolColor: SPONSOR_COLORS[proto],
        });
      }
    }

    // Add event detector events
    for (const evt of events) {
      if (evt.type !== 'BLOCK') { // Avoid duplicate block events
        newItems.push({
          id: `evt-${evt.type}-${evt.timestamp || Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          type: evt.type,
          text: evt.label || evt.message || evt.type,
          ts: evt.timestamp || Date.now(),
        });
      }
    }

    if (newItems.length > 0) {
      setItems(prev => [...newItems, ...prev].slice(0, 40));
    }
  }, [blockData, events, protocolActivity]);

  // Auto-scroll animation
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    let animId;
    let scrollPos = 0;

    const animate = () => {
      scrollPos += 0.7; // pixels per frame
      if (scrollPos >= el.scrollWidth / 2) {
        scrollPos = 0;
      }
      el.scrollLeft = scrollPos;
      animId = requestAnimationFrame(animate);
    };

    animId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animId);
  }, [items]);

  if (items.length === 0) return null;

  // Duplicate items for seamless infinite scroll
  const displayItems = [...items, ...items];

  return (
    <div
      className="absolute left-0 right-0 z-10"
      style={{
        bottom: 34, // Above the sponsor bar (now 34px tall)
        height: 28,
        background: 'linear-gradient(to right, rgba(13,26,45,0.95), rgba(13,26,45,0.85), rgba(13,26,45,0.95))',
        borderTop: '1px solid rgba(18,170,255,0.15)',
        borderBottom: '1px solid rgba(18,170,255,0.08)',
        overflow: 'hidden',
        pointerEvents: 'none',
      }}
    >
      <div
        ref={scrollRef}
        style={{
          display: 'flex',
          alignItems: 'center',
          height: '100%',
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          gap: 0,
        }}
      >
        {displayItems.map((item, i) => {
          const style = EVENT_STYLES[item.type] || EVENT_STYLES.BLOCK;
          const textColor = item.protocolColor || style.color;
          return (
            <span
              key={`${item.id}-${i}`}
              className="font-mono"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                paddingRight: 28,
                fontSize: 11,
                flexShrink: 0,
              }}
            >
              <span style={{ fontSize: 10 }}>{style.icon}</span>
              <span style={{
                color: style.color,
                fontFamily: '"Press Start 2P", monospace',
                fontSize: 8,
                letterSpacing: 0.5,
                opacity: 0.7,
              }}>
                {style.label}
              </span>
              <span style={{
                color: textColor,
                opacity: 0.95,
                fontSize: 10,
                fontFamily: 'monospace',
              }}>
                {item.text}
              </span>
              <span style={{
                color: 'rgba(255,255,255,0.18)',
                fontSize: 10,
                padding: '0 6px',
              }}>
                ·
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
});
