import { useState, useEffect, useRef, useCallback, Component } from 'react';
import { useAlchemy, fetchEthPrice } from './hooks/useAlchemy';
import { useDune } from './hooks/useDune';
import useBinanceFutures from './hooks/useBinanceFutures';
import useDefiLlama from './hooks/useDefiLlama';
import {
  processBlock, getBuildings, getCityStats, damageRandomBuilding,
  worldToScreen, BUILDING_HEIGHTS, pulseProtocol, DEFAULT_TVL,
  getNeighborhoodForCell, updateTVL,
} from './city/CityEngine';
import { detectEvents } from './city/EventDetector';
import { ParticleSystem } from './city/ParticleSystem';
import { WeatherSystem } from './city/WeatherSystem';
import { generateMockBlock } from './utils/mockData';
import CityCanvas from './components/CityCanvas';
import WalletButton from './components/WalletButton';
// import DataPanel from './components/DataPanel';
// import StatsPanel from './components/StatsPanel';
import SnapshotModal from './components/SnapshotModal';
import TickerTape from './components/TickerTape';
import CityNav from './components/CityNav';
import HUDTopLeft from './components/HUDTopLeft';
import HUDTopRight from './components/HUDTopRight';
import HUDBottomLeft from './components/HUDBottomLeft';
import HUDBottomRight from './components/HUDBottomRight';
import MusicPlayer from './components/MusicPlayer';
import MapLegend from './components/MapLegend';
import useIsMobile from './hooks/useIsMobile';

class NavErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, info) { console.error('CityNav crashed:', error.message, error.stack); }
  render() { return this.state.hasError ? null : this.props.children; }
}

export default function App() {
  // Data hooks
  const { blockData: liveBlockData, recentTxs: liveRecentTxs, isLive, tokenPrices } = useAlchemy();
  const dune = useDune();
  const futures = useBinanceFutures();
  const defiLlamaTvl = useDefiLlama();

  // State
  const [blockData, setBlockData] = useState(null);
  const [recentTxs, setRecentTxs] = useState([]);
  const [cityStats, setCityStats] = useState({ totalBuildings: 0, population: 0, richestBlock: null });
  const [events, setEvents] = useState([]);
  const [globalFlash, setGlobalFlash] = useState(0);
  const [showSnapshot, setShowSnapshot] = useState(false);
  const [captureFlash, setCaptureFlash] = useState(false);
  const [useMock, setUseMock] = useState(!isLive);
  const [blockHistory, setBlockHistory] = useState([]);
  const isMobile = useIsMobile();
  const [hudVisible, setHudVisible] = useState(() => window.innerWidth > 768);

  // Dune-derived aggregate metrics (updates every 5 min, supplements real-time Alchemy)
  const duneTvl = dune.totalDexVolume24h + dune.totalStablecoinVolume24h; // proxy TVL from volume
  const duneNewWallets = dune.newWallets24h;

  // Hovered building for tooltip
  const [hoveredBuilding, setHoveredBuilding] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  // Refs
  const previousBlockRef = useRef(null);
  const particlesRef = useRef(new ParticleSystem());
  const weatherRef = useRef(new WeatherSystem());
  const canvasRef = useRef(null);
  const buildingsRef = useRef([]);
  const mockIntervalRef = useRef(null);
  const blockTimesRef = useRef([]);

  // Derived stats — Dune provides daily aggregates, Alchemy provides real-time
  const activeProtocolCount = blockData?.activeProtocolCount || 0;
  const volumeUsd = dune.totalDexVolume24h || blockData?.volumeUsd || 0;
  const tvlEstimate = defiLlamaTvl || blockData?.tvlEstimate || 0;

  // Protocol activity from latest block
  const protocolActivity = blockData?.protocolTxCounts || {};

  // Process a new block (from either live or mock data)
  const handleNewBlock = useCallback((newBlockData, newTxs) => {
    // Update weather: epoch sets base, ETH price can worsen, gas can worsen further
    if (newBlockData.blockNumber) {
      weatherRef.current.updateBlockEpoch(newBlockData.blockNumber);
    }
    if (newBlockData.ethPriceChange !== undefined) {
      weatherRef.current.updateEthPrice(newBlockData.ethPriceChange);
    }
    weatherRef.current.updateGas(newBlockData.gasPrice);

    // Add building to isometric grid
    const building = processBlock(newBlockData);

    // Pulse protocol buildings based on detected protocol tx counts
    if (newBlockData.protocolTxCounts) {
      for (const [protocol, count] of Object.entries(newBlockData.protocolTxCounts)) {
        if (count > 0) {
          pulseProtocol(protocol, Math.min(1, count / 5));
        }
      }
    }

    // Detect events
    const newEvents = detectEvents(newBlockData, previousBlockRef.current, newTxs);
    previousBlockRef.current = newBlockData;

    // Handle event effects (particles use world-space coords)
    for (const event of newEvents) {
      switch (event.type) {
        case 'LARGE_TX':
          if (building) {
            const pos = worldToScreen(building.gridX, building.gridY);
            const bh = BUILDING_HEIGHTS[building.type] || 80;
            // EXPLOSION burst instead of simple spawn
            particlesRef.current.explosion(pos.x, pos.y - bh, 'gold', 40);
          }
          break;
        case 'LIQUIDATION': {
          const damaged = damageRandomBuilding();
          if (damaged) {
            const pos = worldToScreen(damaged.gridX, damaged.gridY);
            const bh = BUILDING_HEIGHTS[damaged.type] || 80;
            // BIG explosion for liquidation — dramatic
            particlesRef.current.explosion(pos.x, pos.y - bh, 'red', 80);
            particlesRef.current.shockwave(pos.x, pos.y - bh / 2, 'amber');
          }
          setGlobalFlash(1.5);
          setTimeout(() => setGlobalFlash(0.8), 200);
          setTimeout(() => setGlobalFlash(0), 600);
          break;
        }
        case 'WHALE_ALERT': {
          // "Whale Surfacing" — subtle building glow + gentle particles
          if (building) {
            const bPos = worldToScreen(building.gridX, building.gridY);
            const bbh = BUILDING_HEIGHTS[building.type] || 80;
            // Gentle gold particles drifting up from building
            particlesRef.current.spawn(bPos.x, bPos.y - bbh, 'whale', 20);
            // Single subtle ripple from building
            particlesRef.current.shockwave(bPos.x, bPos.y - bbh / 2, 'gold');
          }
          // NO screen flash — whale alerts are now subtle
          break;
        }
        case 'GAS_SPIKE':
          setGlobalFlash(1);
          setTimeout(() => setGlobalFlash(0.5), 200);
          setTimeout(() => setGlobalFlash(0), 500);
          // Orange shockwave at a random spot
          {
            const gPos = worldToScreen(
              Math.floor(Math.random() * 50) + 20,
              Math.floor(Math.random() * 40) + 15
            );
            particlesRef.current.shockwave(gPos.x, gPos.y, 'amber');
          }
          break;
        case 'SWAP_SURGE':
          // Blue particle burst in DeFi district
          {
            const sPos = worldToScreen(39, 15);
            particlesRef.current.spawn(sPos.x, sPos.y - 40, 'cyan', 40);
          }
          break;
        case 'BRIDGE_ACTIVE':
          // Teal particles at bridge district
          {
            const brPos = worldToScreen(25, 15);
            particlesRef.current.spawn(brPos.x, brPos.y - 30, 'blue', 30);
          }
          break;
        case 'PROTOCOL':
          // Green shimmer for protocol activity
          if (building) {
            const pPos = worldToScreen(building.gridX, building.gridY);
            particlesRef.current.spawn(pPos.x, pPos.y - 40, 'green', 20);
          }
          break;
      }
    }

    // Update state
    setBlockData(newBlockData);
    setBlockHistory(prev => [...prev.slice(-9), {
      tx: newBlockData.transactionCount || 0,
      gas: newBlockData.gasPrice || 0,
    }]);
    setRecentTxs(prev => [...newTxs, ...prev].slice(0, 20));
    setCityStats(getCityStats());
    buildingsRef.current = [...getBuildings()];
    if (newEvents.length > 0) {
      setEvents(prev => [...newEvents, ...prev].slice(0, 8));
    }

    // Track block timing for weather modifier
    blockTimesRef.current.push(Date.now());
    if (blockTimesRef.current.length > 10) blockTimesRef.current.shift();

    if (blockTimesRef.current.length > 1) {
      const times = blockTimesRef.current;
      const avgInterval = (times[times.length - 1] - times[0]) / (times.length - 1);
      const expectedInterval = 250; // Arbitrum ~250ms blocks
      const deviation = (avgInterval - expectedInterval) / expectedInterval;
      weatherRef.current.updateBlockTiming(deviation);
    }

    // TVL → district density
    if (newBlockData.tvlEstimate) {
      updateTVL(newBlockData.tvlEstimate);
    }
  }, []);

  // Live data: process when new block arrives from Alchemy
  useEffect(() => {
    if (isLive && !useMock && liveBlockData) {
      handleNewBlock(liveBlockData, liveRecentTxs);
    }
  }, [isLive, useMock, liveBlockData, liveRecentTxs, handleNewBlock]);

  // Mock data: generate blocks every 2.5 seconds
  useEffect(() => {
    if (!useMock) {
      if (mockIntervalRef.current) clearInterval(mockIntervalRef.current);
      return;
    }

    const runMock = async () => {
      const { blockData: mockBlock, recentTxs: mockTxs } = generateMockBlock();
      // Override mock ETH price with real CoinGecko price
      try {
        const ethData = await fetchEthPrice();
        if (ethData.price > 0) {
          mockBlock.ethPriceChange = mockBlock.ethPrice > 0
            ? (ethData.price - mockBlock.ethPrice) / mockBlock.ethPrice
            : 0;
          mockBlock.ethPrice = ethData.price;
          mockBlock.ethPriceChange24h = ethData.change24h || 0;
        }
      } catch (e) { /* keep mock price if CoinGecko fails */ }
      handleNewBlock(mockBlock, mockTxs);
    };

    runMock();
    mockIntervalRef.current = setInterval(runMock, 2500);

    return () => {
      if (mockIntervalRef.current) clearInterval(mockIntervalRef.current);
    };
  }, [useMock, handleNewBlock]);

  // Toggle HUD visibility with 'H' key
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'h' || e.key === 'H') {
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
        setHudVisible(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // Generate events from Dune data (updates every 5min when Dune refreshes)
  useEffect(() => {
    if (dune.loading || !dune.lastUpdate) return;
    const duneEvents = [];

    if (dune.totalDexVolume24h > 0) {
      const v = dune.totalDexVolume24h >= 1e9
        ? (dune.totalDexVolume24h / 1e9).toFixed(1) + 'B'
        : (dune.totalDexVolume24h / 1e6).toFixed(0) + 'M';
      duneEvents.push({ type: 'SWAP_SURGE', message: `DEX 24h: $${v}`, timestamp: Date.now() });
    }
    if (dune.totalNftVolume24h > 0) {
      const v = dune.totalNftVolume24h >= 1e6
        ? (dune.totalNftVolume24h / 1e6).toFixed(1) + 'M'
        : Math.round(dune.totalNftVolume24h).toLocaleString();
      duneEvents.push({ type: 'DUNE_NFT', message: `NFT Vol 24h: $${v}`, timestamp: Date.now() });
    }
    if (dune.newWallets24h > 0) {
      duneEvents.push({ type: 'DUNE_WALLETS', message: `${dune.newWallets24h.toLocaleString()} new wallets`, timestamp: Date.now() });
    }
    if (dune.nftTopCollections?.length > 0) {
      const top = dune.nftTopCollections[0];
      if (top.collection) {
        duneEvents.push({ type: 'DUNE_NFT', message: `Top NFT: ${top.collection}`, timestamp: Date.now() });
      }
    }

    if (duneEvents.length > 0) {
      setEvents(prev => [...duneEvents, ...prev].slice(0, 8));
    }

    // Feed Dune data into weather storm triggers
    weatherRef.current.updateDataTriggers({
      gasPrice: blockData?.gasPrice || 0,
      dexVolume24h: dune.totalDexVolume24h || 0,
      nftVolume24h: dune.totalNftVolume24h || 0,
      newWallets24h: dune.newWallets24h || 0,
    });
  }, [dune.lastUpdate]); // eslint-disable-line react-hooks/exhaustive-deps

  // Toggle mock/live with 'M' key
  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'm' || e.key === 'M') {
        setUseMock(prev => !prev);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const handleHoverBuilding = useCallback((building, mouseX, mouseY) => {
    setHoveredBuilding(building);
    if (building) setTooltipPos({ x: mouseX, y: mouseY });
  }, []);

  const handleSnapshot = () => {
    // Trigger capture flash first, then open modal
    setCaptureFlash(true);
    setTimeout(() => {
      setCaptureFlash(false);
      setShowSnapshot(true);
    }, 600);
  };
  const handleDownload = () => {
    if (canvasRef.current) {
      canvasRef.current.capture(blockData?.blockNumber || 'unknown');
    }
  };

  return (
    <div className="h-screen w-screen relative overflow-hidden" style={{ background: 'var(--bg)' }}>
      {/* ── CRT Scanline + Vignette overlays ── */}
      <div className="scanline-overlay" />
      <div className="vignette-overlay" />

      {/* ── Capture flash overlay ── */}
      {captureFlash && (
        <div className="capture-flash">
          <div className="capture-flash-text font-pixel">
            SNAPSHOT CAPTURED
          </div>
        </div>
      )}

      {/* ── Full-screen city canvas ── */}
      <CityCanvas
        ref={canvasRef}
        buildings={buildingsRef.current}
        particles={particlesRef.current}
        globalFlash={globalFlash}
        weather={weatherRef.current}
        blockData={blockData}
        cityStats={cityStats}
        onHoverBuilding={handleHoverBuilding}
        futures={futures}
        events={events}
        tokenPrices={tokenPrices}
        dune={dune}
      />

      {/* ── Navigation: minimap, neighborhood pills, zoom controls ── */}
      <NavErrorBoundary><CityNav canvasRef={canvasRef} /></NavErrorBoundary>

      {/* ── ARBITRUM CITY Title Bar ── */}
      <div style={{
        position: 'fixed', top: 0, left: 0, right: 0, height: 'clamp(48px, 6vw, 72px)',
        backgroundColor: '#0f1e35', borderBottom: '1px solid #2a4a6a',
        zIndex: 110, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: isMobile ? '0 12px' : '0 24px', pointerEvents: 'none',
      }}>
        {/* Left: Title */}
        <div style={{ display: 'flex', alignItems: 'baseline', gap: isMobile ? 8 : 14, pointerEvents: 'auto' }}>
          <span style={{
            fontFamily: "'Press Start 2P', monospace", fontSize: 'clamp(14px, 2vw, 26px)',
            color: '#C9A84C', letterSpacing: '0.12em',
            textShadow: '0 0 20px rgba(201,168,76,0.4), 0 0 40px rgba(201,168,76,0.2)',
          }}>ARBITRUM CITY</span>
          {!isMobile && <span style={{
            fontFamily: "'Share Tech Mono', monospace", fontSize: 'clamp(8px, 0.9vw, 11px)',
            color: 'rgba(255,255,255,0.35)',
          }}>A LIVING BLOCKCHAIN</span>}
        </div>
        {/* Right: SNAP + Wallet + LIVE */}
        <div style={{ display: 'flex', gap: isMobile ? 8 : 14, alignItems: 'center', pointerEvents: 'auto' }}>
          {!isMobile && <button
            onClick={() => window.open('/pitch-deck/index.html', '_blank')}
            className="font-pixel cursor-pointer transition-all hover:brightness-125"
            style={{
              fontSize: 'clamp(8px, 0.8vw, 10px)', padding: '8px 16px',
              background: 'transparent', border: '1px solid #C9A84C',
              color: '#C9A84C', textShadow: '0 0 4px rgba(201,168,76,0.3)',
            }}
          >PITCH</button>}
          <button
            onClick={handleSnapshot}
            className="font-pixel cursor-pointer transition-all hover:brightness-125"
            style={{
              fontSize: isMobile ? '9px' : 'clamp(8px, 0.8vw, 10px)', padding: isMobile ? '6px 10px' : '8px 16px',
              background: 'transparent', border: '1px solid #E8871A',
              color: '#E8871A', textShadow: '0 0 4px rgba(232,135,26,0.3)',
            }}
          >SNAP</button>
          {!isMobile && <WalletButton />}
          <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 4 : 8, marginLeft: isMobile ? 0 : 8 }}>
            <span className="live-pulse" style={{ width: 8, height: 8, borderRadius: '50%', backgroundColor: isLive && !useMock ? '#27AE60' : '#E8871A' }} />
            <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: isMobile ? '8px' : 'clamp(8px, 0.8vw, 10px)', color: isLive && !useMock ? '#27AE60' : '#E8871A' }}>
              {isLive && !useMock ? 'LIVE' : 'DEMO'}
            </span>
          </div>
          <button
            onClick={() => setHudVisible(prev => !prev)}
            style={{
              background: 'transparent',
              border: 'none',
              color: hudVisible ? 'rgba(255,255,255,0.3)' : 'rgba(201,168,76,0.5)',
              fontFamily: "'Share Tech Mono', monospace",
              fontSize: isMobile ? '8px' : 'clamp(8px, 0.8vw, 10px)',
              cursor: 'pointer',
              padding: '4px 8px',
              letterSpacing: '0.1em',
              transition: 'color 0.3s',
              pointerEvents: 'auto',
            }}
            title="Toggle HUD (H)"
          >
            {hudVisible ? 'HIDE HUD' : 'SHOW HUD'}
          </button>
        </div>
      </div>

      {/* ── NEWHERO HUD Panels ── */}
      {hudVisible && <HUDTopLeft ethPrice={blockData?.ethPrice} gas={blockData?.gasPrice} blockNum={blockData?.blockNumber} ethChange={blockData?.ethPriceChange24h} />}
      {hudVisible && <HUDTopRight txCount={blockData?.transactionCount} history={blockHistory} residents={cityStats.activePedestrians} vehicles={cityStats.activeVehicles} />}
      {hudVisible && <HUDBottomLeft ethPriceChange={blockData?.ethPriceChange} tvl={tvlEstimate} weather={weatherRef.current}
        dexVolume24h={dune.totalDexVolume24h} stablecoinVolume24h={dune.totalStablecoinVolume24h} newWallets24h={dune.newWallets24h}
        futures={futures} />}
      {hudVisible && <HUDBottomRight events={events} />}
      {hudVisible && <MapLegend />}

      {/* ── Ticker Tape (scrolling event feed) ── */}
      {hudVisible && <TickerTape
        events={events}
        blockData={blockData}
        protocolActivity={protocolActivity}
        duneData={dune}
        futures={futures}
      />}

      {/* ── Bottom Sponsor Bar — BIGGER ── */}
      <div style={{
        position: 'fixed', bottom: 0, left: 0, right: 0, height: 'clamp(32px, 4vw, 44px)',
        backgroundColor: '#0f1e35', borderTop: '1px solid #2a4a6a',
        zIndex: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'clamp(10px, 1.8vw, 24px)',
        pointerEvents: 'none', overflow: 'hidden',
      }}>
        <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 'clamp(6px, 0.6vw, 8px)', color: '#8A9BB5' }}>POWERED BY</span>
        {[
          { name: 'ALCHEMY', color: '#12AAFF' },
          { name: 'DUNE', color: '#FF8C32' },
          { name: 'LAYERZERO', color: '#FFFFFF' },
          { name: 'GMX', color: '#2E42F8' },
          { name: 'ROBINHOOD', color: '#00C850' },
          { name: 'FHENIX', color: '#9400D3' },
        ].map(s => (
          <span key={s.name} style={{
            fontFamily: "'Press Start 2P', monospace", fontSize: 'clamp(7px, 0.85vw, 11px)',
            color: s.color, letterSpacing: '0.05em',
            textShadow: `0 0 10px ${s.color}66, 0 1px 3px rgba(0,0,0,0.8)`,
          }}>{s.name}</span>
        ))}
      </div>

      {/* ── Building Tooltip ── */}
      {hoveredBuilding && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: isMobile
              ? Math.max(8, Math.min(tooltipPos.x - 90, window.innerWidth - 200))
              : Math.min(tooltipPos.x + 16, window.innerWidth - 260),
            top: Math.max(tooltipPos.y - 10, 8),
          }}
        >
          <div
            className="rounded-lg border px-3 py-2.5 font-mono text-[10px] leading-relaxed shadow-xl"
            style={{
              background: 'rgba(8, 11, 20, 0.92)',
              backdropFilter: 'blur(8px)',
              borderColor: `rgb(${hoveredBuilding.tint.join(',')})`,
              minWidth: 180,
              maxWidth: 240,
            }}
          >
            {/* Protocol name */}
            <div className="flex items-center gap-1.5 mb-1">
              <span
                className="font-pixel text-[11px] font-bold"
                style={{ color: `rgb(${hoveredBuilding.tint.join(',')})` }}
              >
                {hoveredBuilding.protocol}
              </span>
              {hoveredBuilding.isSponsor && (
                <span className="text-[7px] px-1 py-0.5 rounded" style={{
                  background: 'rgba(255,215,0,0.2)',
                  color: '#FFD700',
                  border: '1px solid rgba(255,215,0,0.3)',
                }}>
                  SPONSOR
                </span>
              )}
            </div>

            {/* Sector / neighborhood */}
            <div className="text-[9px] mb-1.5" style={{ color: 'var(--text-dim)' }}>
              {(() => {
                const hood = getNeighborhoodForCell(hoveredBuilding.gridX, hoveredBuilding.gridY);
                return hood ? hood.name : hoveredBuilding.sector;
              })()}
              {' \u00B7 '}
              <span style={{ color: 'var(--text-bright)' }}>
                {hoveredBuilding.type}
              </span>
            </div>

            {/* TVL */}
            {DEFAULT_TVL[hoveredBuilding.protocol] && (
              <div className="flex justify-between text-[9px]">
                <span style={{ color: 'var(--text-dim)' }}>TVL</span>
                <span style={{ color: '#2BC672' }}>
                  ${DEFAULT_TVL[hoveredBuilding.protocol] >= 1000
                    ? (DEFAULT_TVL[hoveredBuilding.protocol] / 1000).toFixed(1) + 'B'
                    : DEFAULT_TVL[hoveredBuilding.protocol] + 'M'}
                </span>
              </div>
            )}

            {/* Activity */}
            {hoveredBuilding.activity > 0 && (
              <div className="flex items-center gap-1.5 mt-1">
                <span className="text-[9px]" style={{ color: 'var(--text-dim)' }}>Activity</span>
                <div className="flex-1 h-1 rounded-full" style={{ background: 'rgba(255,255,255,0.1)' }}>
                  <div
                    className="h-1 rounded-full"
                    style={{
                      width: `${Math.min(100, hoveredBuilding.activity * 100)}%`,
                      background: `rgb(${hoveredBuilding.tint.join(',')})`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* TX count */}
            {hoveredBuilding.txCount > 0 && (
              <div className="flex justify-between text-[9px] mt-0.5">
                <span style={{ color: 'var(--text-dim)' }}>Transactions</span>
                <span style={{ color: 'var(--text-bright)' }}>
                  {hoveredBuilding.txCount.toLocaleString()}
                </span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── Music Player ── */}
      <MusicPlayer />

      {/* ── Snapshot Modal ── */}
      {showSnapshot && (
        <SnapshotModal
          blockData={blockData}
          cityStats={cityStats}
          onClose={() => setShowSnapshot(false)}
          onDownload={handleDownload}
          canvasRef={canvasRef}
        />
      )}
    </div>
  );
}
