import { useEffect, useRef, useState, memo } from 'react';
import useIsMobile from '../hooks/useIsMobile';

// ── Event icons and colors ──
const EVENT_STYLES = {
  BLOCK:       { icon: '\u26CF',  color: '#12AAFF', label: 'BLOCK' },
  LARGE_TX:    { icon: '\u{1F48E}',  color: '#FFD700', label: 'BIG TX' },
  WHALE_ALERT: { icon: '\u{1F40B}',  color: '#FFD700', label: 'WHALE' },
  GAS_SPIKE:   { icon: '\u26A1',  color: '#E57310', label: 'GAS' },
  LIQUIDATION: { icon: '\u{1F4A5}',  color: '#FF3366', label: 'LIQ' },
  PROTOCOL:    { icon: '\u{1F3D7}',  color: '#27AE60', label: 'PROTO' },
  MILESTONE:   { icon: '\u{1F3C6}',  color: '#9400D3', label: 'MILE' },
  SWAP_SURGE:  { icon: '\u{1F504}',  color: '#12AAFF', label: 'DEX' },
  BRIDGE_ACTIVE: { icon: '\u{1F309}', color: '#00D4AA', label: 'BRIDGE' },
  DUNE_NFT:    { icon: '\u{1F5BC}',  color: '#FFD700', label: 'NFT' },
  DUNE_DEX:    { icon: '\u{1F4CA}',  color: '#12AAFF', label: 'DUNE' },
  DUNE_WALLETS:{ icon: '\u{1F464}',  color: '#9400D3', label: 'GROWTH' },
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
 * TickerTape — Big scrolling news ticker for real-time blockchain activity.
 * Props:
 *   events — array of { type, message, timestamp } from EventDetector
 *   blockData — latest block info { blockNumber, transactionCount, gasPrice }
 *   protocolActivity — { protocolName: txCount } from latest block
 *   duneData — Dune analytics: { nftTopCollections, nftTopTraders, topContracts,
 *              totalDexVolume24h, totalStablecoinVolume24h, newWallets24h, nftMarketplace }
 */
export default memo(function TickerTape({ events = [], blockData, protocolActivity = {}, duneData, futures }) {
  const isMobile = useIsMobile();
  const scrollRef = useRef(null);
  const scrollPosRef = useRef(0);
  const animIdRef = useRef(null);
  const [items, setItems] = useState([]);
  const prevBlockRef = useRef(null);
  const prevDuneRef = useRef(null);
  const prevFuturesRef = useRef(null);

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

      // ETH price micro-event (always shows, judges need to see price)
      if (blockData.ethPrice) {
        const priceDir = (blockData.ethPriceChange || 0) >= 0 ? '\u25B2' : '\u25BC';
        const priceColor = (blockData.ethPriceChange || 0) >= 0 ? '#27AE60' : '#C0392B';
        newItems.push({
          id: `price-${blockData.blockNumber}`,
          type: 'MILESTONE',
          text: `ETH $${Number(blockData.ethPrice).toFixed(2)} ${priceDir}`,
          ts: Date.now(),
          protocolColor: priceColor,
        });
      }

      // Volume micro-event
      if (blockData.volumeUsd && blockData.volumeUsd > 1000) {
        const vol = blockData.volumeUsd >= 1e6
          ? (blockData.volumeUsd / 1e6).toFixed(1) + 'M'
          : blockData.volumeUsd >= 1e3
            ? (blockData.volumeUsd / 1e3).toFixed(0) + 'K'
            : Math.round(blockData.volumeUsd);
        newItems.push({
          id: `vol-${blockData.blockNumber}`,
          type: 'LARGE_TX',
          text: `Block Value: $${vol}`,
          ts: Date.now(),
        });
      }

      // Add active protocol mentions
      const activeProtocols = Object.entries(protocolActivity)
        .filter(([, count]) => count > 1)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4);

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

    // Add Dune analytics items (only when Dune data changes)
    const duneKey = duneData?.lastUpdate;
    if (duneData && duneKey && duneKey !== prevDuneRef.current) {
      prevDuneRef.current = duneKey;

      // DEX Volume
      if (duneData.totalDexVolume24h > 0) {
        const vol = duneData.totalDexVolume24h >= 1e9
          ? (duneData.totalDexVolume24h / 1e9).toFixed(1) + 'B'
          : duneData.totalDexVolume24h >= 1e6
            ? (duneData.totalDexVolume24h / 1e6).toFixed(1) + 'M'
            : Math.round(duneData.totalDexVolume24h).toLocaleString();
        newItems.push({
          id: `dune-dex-${duneKey}`,
          type: 'SWAP_SURGE',
          text: `24h DEX Volume: $${vol}`,
          ts: Date.now(),
        });
      }

      // Stablecoin Transfers
      if (duneData.totalStablecoinVolume24h > 0) {
        const sv = duneData.totalStablecoinVolume24h >= 1e9
          ? (duneData.totalStablecoinVolume24h / 1e9).toFixed(1) + 'B'
          : (duneData.totalStablecoinVolume24h / 1e6).toFixed(0) + 'M';
        newItems.push({
          id: `dune-stable-${duneKey}`,
          type: 'BRIDGE_ACTIVE',
          text: `Stablecoin Flow: $${sv}`,
          ts: Date.now(),
        });
      }

      // New Wallets
      if (duneData.newWallets24h > 0) {
        newItems.push({
          id: `dune-wallets-${duneKey}`,
          type: 'MILESTONE',
          text: `New Wallets: ${duneData.newWallets24h.toLocaleString()}`,
          ts: Date.now(),
        });
      }

      // NFT Volume
      if (duneData.totalNftVolume24h > 0) {
        const nv = duneData.totalNftVolume24h >= 1e6
          ? (duneData.totalNftVolume24h / 1e6).toFixed(1) + 'M'
          : Math.round(duneData.totalNftVolume24h).toLocaleString();
        newItems.push({
          id: `dune-nft-${duneKey}`,
          type: 'LARGE_TX',
          text: `NFT Volume: $${nv}`,
          ts: Date.now(),
        });
      }

      // Top NFT collections (first 3)
      if (duneData.nftTopCollections?.length > 0) {
        for (const coll of duneData.nftTopCollections.slice(0, 3)) {
          if (coll.collection && coll.volume_usd > 0) {
            const cv = coll.volume_usd >= 1e6
              ? (coll.volume_usd / 1e6).toFixed(1) + 'M'
              : Math.round(coll.volume_usd).toLocaleString();
            newItems.push({
              id: `dune-nftcoll-${coll.collection}-${duneKey}`,
              type: 'LARGE_TX',
              text: `${coll.collection}: $${cv}`,
              ts: Date.now(),
            });
          }
        }
      }

      // Top NFT traders (whales)
      if (duneData.nftTopTraders?.length > 0) {
        for (const trader of duneData.nftTopTraders.slice(0, 2)) {
          if (trader.volume_usd > 10000) {
            const tv = trader.volume_usd >= 1e6
              ? (trader.volume_usd / 1e6).toFixed(1) + 'M'
              : Math.round(trader.volume_usd).toLocaleString();
            const addr = trader.address.slice(0, 6) + '...' + trader.address.slice(-4);
            newItems.push({
              id: `dune-whale-${trader.address}-${duneKey}`,
              type: 'WHALE_ALERT',
              text: `NFT Whale ${addr}: $${tv}`,
              ts: Date.now(),
            });
          }
        }
      }

      // Top active contracts
      if (duneData.topContracts?.length > 0) {
        for (const c of duneData.topContracts.slice(0, 3)) {
          const label = c.name || (c.contract.slice(0, 6) + '...' + c.contract.slice(-4));
          newItems.push({
            id: `dune-contract-${c.contract}-${duneKey}`,
            type: 'PROTOCOL',
            text: `${label}: ${c.tx_count.toLocaleString()} TXs`,
            ts: Date.now(),
          });
        }
      }
    }

    // Add Binance futures data (long/short ratio + funding rate)
    const futuresKey = futures?.lastUpdate;
    if (futures && futuresKey && futuresKey !== prevFuturesRef.current) {
      prevFuturesRef.current = futuresKey;

      if (futures.longAccount != null) {
        const longPct = Math.round(futures.longAccount * 100);
        const shortPct = 100 - longPct;
        const dominant = longPct > shortPct ? 'LONGS' : 'SHORTS';
        const dominantColor = longPct > shortPct ? '#27AE60' : '#C0392B';
        newItems.push({
          id: `futures-ls-${futuresKey}`,
          type: 'MILESTONE',
          text: `ETH ${dominant} ${Math.max(longPct, shortPct)}% | L/S Ratio: ${futures.longShortRatio?.toFixed(2) || '?'}`,
          ts: Date.now(),
          protocolColor: dominantColor,
        });
      }

      if (futures.fundingRate != null) {
        const fr = (futures.fundingRate * 100).toFixed(4);
        const frColor = futures.fundingRate >= 0 ? '#27AE60' : '#C0392B';
        newItems.push({
          id: `futures-fr-${futuresKey}`,
          type: 'SWAP_SURGE',
          text: `Funding Rate: ${fr}%`,
          ts: Date.now(),
          protocolColor: frColor,
        });
      }

      if (futures.topTraderLongShort != null) {
        const ratio = futures.topTraderLongShort.toFixed(2);
        newItems.push({
          id: `futures-top-${futuresKey}`,
          type: 'WHALE_ALERT',
          text: `Top Traders L/S: ${ratio}`,
          ts: Date.now(),
        });
      }
    }

    if (newItems.length > 0) {
      setItems(prev => [...newItems, ...prev].slice(0, 60));
    }
  }, [blockData, events, protocolActivity, duneData, futures]);

  // Auto-scroll animation — persistent across item updates
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;

    const animate = () => {
      scrollPosRef.current += 0.8; // pixels per frame
      const halfWidth = el.scrollWidth / 2;
      if (halfWidth > 0 && scrollPosRef.current >= halfWidth) {
        scrollPosRef.current = scrollPosRef.current - halfWidth; // seamless wrap
      }
      el.scrollLeft = scrollPosRef.current;
      animIdRef.current = requestAnimationFrame(animate);
    };

    animIdRef.current = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(animIdRef.current);
  }, [items]);

  if (items.length === 0) return null;

  // Duplicate items for seamless infinite scroll
  const displayItems = [...items, ...items];

  return (
    <div
      className="absolute left-0 right-0 z-10"
      style={{
        bottom: 'clamp(24px, 3.5vw, 34px)', // Above the sponsor bar
        height: 44,
        background: 'linear-gradient(to right, rgba(6,12,24,0.97), rgba(10,20,40,0.93), rgba(6,12,24,0.97))',
        borderTop: '2px solid rgba(18,170,255,0.3)',
        borderBottom: '1px solid rgba(18,170,255,0.1)',
        overflow: 'hidden',
        pointerEvents: 'none',
        boxShadow: '0 -4px 20px rgba(18,170,255,0.08), inset 0 1px 0 rgba(18,170,255,0.1)',
      }}
    >
      {/* "LIVE" badge on left edge */}
      <div style={{
        position: 'absolute', left: 0, top: 0, bottom: 0, zIndex: 2,
        display: 'flex', alignItems: 'center',
        padding: isMobile ? '0 8px' : '0 14px',
        background: 'linear-gradient(to right, rgba(6,12,24,0.99) 60%, transparent)',
      }}>
        <span style={{
          fontFamily: "'Press Start 2P', monospace",
          fontSize: 'clamp(8px, 0.8vw, 10px)',
          color: '#C0392B',
          letterSpacing: '0.15em',
          display: 'flex', alignItems: 'center', gap: 6,
        }}>
          <span style={{
            width: 8, height: 8, borderRadius: '50%',
            backgroundColor: '#C0392B',
            boxShadow: '0 0 8px #C0392B, 0 0 16px rgba(192,57,43,0.4)',
            animation: 'pulse 1.5s ease-in-out infinite',
          }} />
          LIVE
        </span>
      </div>

      {/* Scrolling content */}
      <div
        ref={scrollRef}
        style={{
          display: 'flex',
          alignItems: 'center',
          height: '100%',
          overflow: 'hidden',
          whiteSpace: 'nowrap',
          gap: 0,
          paddingLeft: isMobile ? 50 : 80, // Space for LIVE badge
        }}
      >
        {displayItems.map((item, i) => {
          const style = EVENT_STYLES[item.type] || EVENT_STYLES.BLOCK;
          const textColor = item.protocolColor || style.color;
          return (
            <span
              key={`${item.id}-${i}`}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                paddingRight: 40,
                flexShrink: 0,
              }}
            >
              <span style={{ fontSize: 'clamp(12px, 1.2vw, 16px)' }}>{style.icon}</span>
              <span style={{
                color: style.color,
                fontFamily: "'Press Start 2P', monospace",
                fontSize: 'clamp(8px, 0.85vw, 11px)',
                letterSpacing: '0.08em',
                opacity: 0.85,
              }}>
                {style.label}
              </span>
              <span style={{
                color: textColor,
                opacity: 0.95,
                fontSize: 'clamp(10px, 1.1vw, 14px)',
                fontFamily: "'Share Tech Mono', monospace",
                letterSpacing: '0.02em',
              }}>
                {item.text}
              </span>
              <span style={{
                color: 'rgba(18,170,255,0.3)',
                fontSize: 'clamp(10px, 1.1vw, 14px)',
                padding: '0 10px',
                fontWeight: 'bold',
              }}>
                ///
              </span>
            </span>
          );
        })}
      </div>

      {/* Right fade */}
      <div style={{
        position: 'absolute', right: 0, top: 0, bottom: 0, width: 60,
        background: 'linear-gradient(to left, rgba(6,12,24,0.99), transparent)',
        pointerEvents: 'none',
      }} />

      {/* Pulse animation for LIVE dot */}
      <style>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  );
});
