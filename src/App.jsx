import { useState, useEffect, useRef, useCallback, Component } from 'react';
import { useAlchemy } from './hooks/useAlchemy';
// useDune removed — all Dune queries return 404. Data now derived from Alchemy.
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
// import DataPanel from './components/DataPanel';
// import StatsPanel from './components/StatsPanel';
import SnapshotModal from './components/SnapshotModal';
import TickerTape from './components/TickerTape';
import CityNav from './components/CityNav';

class NavErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { hasError: false, error: null }; }
  static getDerivedStateFromError(error) { return { hasError: true, error }; }
  componentDidCatch(error, info) { console.error('CityNav crashed:', error.message, error.stack); }
  render() { return this.state.hasError ? null : this.props.children; }
}

export default function App() {
  // Data hooks
  const { blockData: liveBlockData, recentTxs: liveRecentTxs, isLive } = useAlchemy();
  // Dune removed — data derived from Alchemy block data

  // State
  const [blockData, setBlockData] = useState(null);
  const [recentTxs, setRecentTxs] = useState([]);
  const [cityStats, setCityStats] = useState({ totalBuildings: 0, population: 0, richestBlock: null });
  const [events, setEvents] = useState([]);
  const [globalFlash, setGlobalFlash] = useState(0);
  const [showSnapshot, setShowSnapshot] = useState(false);
  const [captureFlash, setCaptureFlash] = useState(false);
  const [useMock, setUseMock] = useState(!isLive);

  // mockDuneData removed — Dune no longer used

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

  // Derived stats from Alchemy block data (replaces Dune)
  const activeProtocolCount = blockData?.activeProtocolCount || 0;
  const volumeUsd = blockData?.volumeUsd || 0;
  const tvlEstimate = blockData?.tvlEstimate || 0;

  // Protocol activity from latest block
  const protocolActivity = blockData?.protocolTxCounts || {};

  // Process a new block (from either live or mock data)
  const handleNewBlock = useCallback((newBlockData, newTxs) => {
    // Update weather: ETH price is primary driver, gas is secondary modifier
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
            particlesRef.current.spawn(pos.x, pos.y - bh, 'gold', 30);
          }
          break;
        case 'LIQUIDATION': {
          const damaged = damageRandomBuilding();
          if (damaged) {
            const pos = worldToScreen(damaged.gridX, damaged.gridY);
            const bh = BUILDING_HEIGHTS[damaged.type] || 80;
            particlesRef.current.spawn(pos.x, pos.y - bh, 'violet', 40);
          }
          break;
        }
        case 'WHALE_ALERT': {
          // Massive golden particle burst at city center
          const centerPos = worldToScreen(25, 20);
          particlesRef.current.spawn(centerPos.x, centerPos.y - 60, 'whale', 120);
          // Also spawn at building if one was just placed
          if (building) {
            const bPos = worldToScreen(building.gridX, building.gridY);
            const bbh = BUILDING_HEIGHTS[building.type] || 80;
            particlesRef.current.spawn(bPos.x, bPos.y - bbh, 'whale', 60);
          }
          // Golden screen flash
          setGlobalFlash(2); // value > 1 signals whale flash (gold)
          setTimeout(() => setGlobalFlash(1.5), 300);
          setTimeout(() => setGlobalFlash(0), 800);
          break;
        }
        case 'GAS_SPIKE':
          setGlobalFlash(1);
          setTimeout(() => setGlobalFlash(0.5), 200);
          setTimeout(() => setGlobalFlash(0), 500);
          break;
      }
    }

    // Update state
    setBlockData(newBlockData);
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

    const runMock = () => {
      const { blockData: mockBlock, recentTxs: mockTxs } = generateMockBlock();
      handleNewBlock(mockBlock, mockTxs);
    };

    runMock();
    mockIntervalRef.current = setInterval(runMock, 2500);

    return () => {
      if (mockIntervalRef.current) clearInterval(mockIntervalRef.current);
    };
  }, [useMock, handleNewBlock]);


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
      />

      {/* ── Navigation: minimap, neighborhood pills, zoom controls ── */}
      {/* <NavErrorBoundary><CityNav canvasRef={canvasRef} /></NavErrorBoundary> */}

      {/* ── Floating HUD (transparent, over the city) ── */}
      <header
        className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-5"
        style={{
          height: 52,
          background: 'linear-gradient(to bottom, rgba(13,26,45,0.92), rgba(13,26,45,0.4), rgba(13,26,45,0))',
          pointerEvents: 'none',
        }}
      >
        {/* Left flank: ETH price + gas */}
        <div className="flex items-center gap-3" style={{ pointerEvents: 'auto', minWidth: 140 }}>
          {blockData?.ethPrice > 0 ? (
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-[10px]" style={{ color: 'var(--text-dim)' }}>ETH</span>
              <span className="font-mono text-[12px] font-bold" style={{
                color: '#2BC672',
                textShadow: '0 0 8px rgba(43,198,114,0.3)',
              }}>
                ${blockData.ethPrice.toLocaleString(undefined, { maximumFractionDigits: 0 })}
              </span>
              {blockData.ethPriceChange24h !== 0 && (
                <span className="font-mono text-[9px]" style={{
                  color: blockData.ethPriceChange24h > 0 ? '#2BC672' : '#FF4466',
                }}>
                  {blockData.ethPriceChange24h > 0 ? '+' : ''}{blockData.ethPriceChange24h.toFixed(1)}%
                </span>
              )}
            </div>
          ) : (
            <span className="font-mono text-[10px]" style={{ color: 'var(--text-dim)' }}>ETH ---</span>
          )}
          <span className="font-mono text-[9px]" style={{ color: 'var(--text-dim)' }}>
            {blockData?.gasPrice ? `\u26FD ${blockData.gasPrice.toFixed(2)}` : ''}
          </span>
        </div>

        {/* Center: ARBITRUM CITY branding */}
        <div className="flex flex-col items-center justify-center" style={{ pointerEvents: 'auto' }}>
          <div className="flex items-center gap-2">
            <span
              className="font-pixel text-[18px] font-bold tracking-wider whitespace-nowrap"
              style={{
                background: 'linear-gradient(to right, #12AAFF, #9B59B6)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                textShadow: 'none',
                filter: 'drop-shadow(0 0 12px rgba(18,170,255,0.4))',
              }}
            >
              ARBITRUM CITY
            </span>
            {useMock && (
              <span className="font-pixel text-[7px] px-2 py-0.5" style={{
                color: 'var(--amber)',
                border: '1px solid var(--amber)',
                opacity: 0.7,
              }}>
                DEMO
              </span>
            )}
          </div>
          <div className="text-[8px] tracking-widest font-mono" style={{ color: 'rgba(255,255,255,0.35)', marginTop: 1 }}>
            A LIVING BLOCKCHAIN
          </div>
        </div>

        {/* Right flank: Block # + live indicator */}
        <div className="flex items-center gap-3" style={{ pointerEvents: 'auto', minWidth: 140, justifyContent: 'flex-end' }}>
          <span className="font-pixel text-[11px]" style={{
            color: 'var(--text-bright)',
            textShadow: '0 0 6px rgba(255,255,255,0.15)',
          }}>
            Block #{blockData?.blockNumber || '---'}
          </span>
          <span className="flex items-center gap-1">
            <span
              className="live-pulse inline-block"
              style={{
                width: 6,
                height: 6,
                borderRadius: '50%',
                background: isLive && !useMock ? '#27AE60' : 'var(--amber)',
              }}
            />
            <span className="font-pixel text-[7px]" style={{
              color: isLive && !useMock ? '#27AE60' : 'var(--amber)',
            }}>
              {isLive && !useMock ? 'LIVE' : 'DEMO'}
            </span>
          </span>
        </div>
      </header>

      {/* ── Floating Chain Stats (left edge) ── */}
      {blockData && (
        <div
          className="absolute left-3 z-10 font-mono"
          style={{
            top: 56,
            pointerEvents: 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: 5,
          }}
        >
          {/* TPS */}
          <div className="flex items-center gap-1.5" style={{ fontSize: 9 }}>
            <span style={{ color: 'var(--text-dim)' }}>TXs</span>
            <span style={{ color: '#12AAFF' }}>
              {blockData.transactionCount || 0}
            </span>
          </div>

          {/* Active Protocols */}
          {activeProtocolCount > 0 && (
            <div className="flex items-center gap-1.5" style={{ fontSize: 9 }}>
              <span style={{ color: 'var(--text-dim)' }}>Protocols</span>
              <span style={{ color: '#E57310' }}>
                {activeProtocolCount}
              </span>
            </div>
          )}

          {/* Volume */}
          {volumeUsd > 0 && (
            <div className="flex items-center gap-1.5" style={{ fontSize: 9 }}>
              <span style={{ color: 'var(--text-dim)' }}>Vol</span>
              <span style={{ color: '#FFD700' }}>
                ${volumeUsd >= 1000000
                  ? (volumeUsd / 1000000).toFixed(1) + 'M'
                  : volumeUsd >= 1000
                    ? (volumeUsd / 1000).toFixed(0) + 'K'
                    : volumeUsd.toFixed(0)
                }
              </span>
            </div>
          )}

          {/* Swaps / Bridges */}
          {(blockData.swapCount > 0 || blockData.bridgeCount > 0) && (
            <div className="flex items-center gap-2" style={{ fontSize: 8 }}>
              {blockData.swapCount > 0 && (
                <span style={{ color: '#12AAFF' }}>
                  {blockData.swapCount} swaps
                </span>
              )}
              {blockData.bridgeCount > 0 && (
                <span style={{ color: '#00D4AA' }}>
                  {blockData.bridgeCount} bridges
                </span>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── Ticker Tape (scrolling event feed) ── */}
      <TickerTape
        events={events}
        blockData={blockData}
        protocolActivity={protocolActivity}
      />

      {/* ── Bottom sponsor bar (floating, transparent) ── */}
      <div
        className="absolute bottom-0 left-0 right-0 z-10 flex items-center justify-center gap-6 px-4"
        style={{
          height: 34,
          background: 'linear-gradient(to top, rgba(13,26,45,0.92), rgba(13,26,45,0.5), rgba(13,26,45,0))',
          pointerEvents: 'none',
        }}
      >
        <span className="font-mono text-[8px]" style={{ color: 'var(--text-dim)', opacity: 0.7 }}>Powered by</span>
        {[
          { name: 'ALCHEMY', color: '#12AAFF' },
          { name: 'DUNE', color: '#FF8C32' },
          { name: 'LAYERZERO', color: '#FFFFFF' },
          { name: 'GMX', color: '#2E42F8' },
          { name: 'ROBINHOOD', color: '#00C850' },
          { name: 'FHENIX', color: '#9400D3' },
        ].map(s => (
          <span
            key={s.name}
            className="font-pixel text-[9px] tracking-wide"
            style={{
              color: s.color,
              opacity: 0.95,
              textShadow: `0 0 8px ${s.color}66, 0 1px 2px rgba(0,0,0,0.8)`,
            }}
          >
            {s.name}
          </span>
        ))}
      </div>

      {/* ── Building Tooltip ── */}
      {hoveredBuilding && (
        <div
          className="fixed z-50 pointer-events-none"
          style={{
            left: Math.min(tooltipPos.x + 16, window.innerWidth - 260),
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

      {/* ── Snapshot Modal ── */}
      {showSnapshot && (
        <SnapshotModal
          blockData={blockData}
          cityStats={cityStats}
          onClose={() => setShowSnapshot(false)}
          onDownload={handleDownload}
        />
      )}
    </div>
  );
}
