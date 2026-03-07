import { useState, useEffect, useRef, useCallback } from 'react';
import { useAlchemy } from './hooks/useAlchemy';
import { useDune } from './hooks/useDune';
import {
  processBlock, getBuildings, getCityStats, damageRandomBuilding,
  worldToScreen, BUILDING_HEIGHTS, pulseProtocol,
} from './city/CityEngine';
import { detectEvents } from './city/EventDetector';
import { ParticleSystem } from './city/ParticleSystem';
import { WeatherSystem } from './city/WeatherSystem';
import { generateMockBlock, generateMockDuneData } from './utils/mockData';
import CityCanvas from './components/CityCanvas';
// import DataPanel from './components/DataPanel';
// import StatsPanel from './components/StatsPanel';
import SnapshotModal from './components/SnapshotModal';
import TickerTape from './components/TickerTape';
import CityNav from './components/CityNav';

export default function App() {
  // Data hooks
  const { blockData: liveBlockData, recentTxs: liveRecentTxs, isLive } = useAlchemy();
  const duneHook = useDune();

  // State
  const [blockData, setBlockData] = useState(null);
  const [recentTxs, setRecentTxs] = useState([]);
  const [cityStats, setCityStats] = useState({ totalBuildings: 0, population: 0, richestBlock: null });
  const [events, setEvents] = useState([]);
  const [globalFlash, setGlobalFlash] = useState(0);
  const [showSnapshot, setShowSnapshot] = useState(false);
  const [captureFlash, setCaptureFlash] = useState(false);
  const [useMock, setUseMock] = useState(!isLive);
  const [updatedAgo, setUpdatedAgo] = useState(0);
  const [mockDuneData, setMockDuneData] = useState(null);

  // Refs
  const previousBlockRef = useRef(null);
  const particlesRef = useRef(new ParticleSystem());
  const weatherRef = useRef(new WeatherSystem());
  const canvasRef = useRef(null);
  const buildingsRef = useRef([]);
  const mockIntervalRef = useRef(null);

  // Generate mock dune data once when in mock mode
  useEffect(() => {
    if (useMock && !mockDuneData) {
      setMockDuneData(generateMockDuneData());
    }
  }, [useMock, mockDuneData]);

  // Dune data — pick mock or live
  const sparklineData = useMock
    ? (mockDuneData?.sparklineData || [])
    : (duneHook.sparklineData || []);

  const duneData = useMock
    ? { topProtocols: mockDuneData?.topProtocols || [], activeUsers: mockDuneData?.activeUsers || 0 }
    : { topProtocols: duneHook.topProtocols || [], activeUsers: duneHook.activeUsers || 0 };

  // Protocol activity from latest block
  const protocolActivity = blockData?.protocolTxCounts || {};

  // Process a new block (from either live or mock data)
  const handleNewBlock = useCallback((newBlockData, newTxs) => {
    // Update weather based on gas price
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

  // Track "updated X seconds ago"
  useEffect(() => {
    const interval = setInterval(() => {
      if (blockData?.timestamp) {
        setUpdatedAgo(Math.floor((Date.now() - blockData.timestamp) / 1000));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [blockData]);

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
      />

      {/* ── Navigation: minimap, neighborhood pills, zoom controls ── */}
      <CityNav canvasRef={canvasRef} />

      {/* ── Floating HUD (transparent, over the city) ── */}
      <header
        className="absolute top-0 left-0 right-0 z-10 flex items-center justify-between px-4"
        style={{
          height: 40,
          background: 'linear-gradient(to bottom, rgba(13,26,45,0.85), rgba(13,26,45,0))',
          pointerEvents: 'none',
        }}
      >
        <div className="flex items-center gap-3" style={{ pointerEvents: 'auto' }}>
          <span className="font-pixel text-[9px]" style={{ color: '#12AAFF', textShadow: '0 0 8px rgba(18,170,255,0.4)' }}>
            ARBITRUM CITY
          </span>
          {useMock && (
            <span className="font-pixel text-[6px] px-2 py-0.5" style={{
              color: 'var(--amber)',
              border: '1px solid var(--amber)',
              opacity: 0.7,
            }}>
              DEMO
            </span>
          )}
        </div>
        <div className="flex items-center gap-3" style={{ pointerEvents: 'auto' }}>
          <span className="font-mono text-[9px]" style={{ color: 'var(--text-dim)' }}>
            {blockData?.gasPrice ? `\u26FD ${blockData.gasPrice.toFixed(2)} gwei` : ''}
          </span>
          <span className="font-pixel text-[9px]" style={{ color: 'var(--text-bright)' }}>
            Block #{blockData?.blockNumber || '---'}
          </span>
          <span className="flex items-center gap-1">
            <span
              className="live-pulse inline-block"
              style={{
                width: 5,
                height: 5,
                borderRadius: '50%',
                background: isLive && !useMock ? '#27AE60' : 'var(--amber)',
              }}
            />
            <span className="font-pixel text-[6px]" style={{
              color: isLive && !useMock ? '#27AE60' : 'var(--amber)',
            }}>
              {isLive && !useMock ? 'LIVE' : 'DEMO'}
            </span>
          </span>
        </div>
      </header>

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
          height: 28,
          background: 'linear-gradient(to top, rgba(13,26,45,0.85), rgba(13,26,45,0))',
          pointerEvents: 'none',
        }}
      >
        <span className="font-mono text-[7px]" style={{ color: 'var(--text-dim)' }}>Powered by</span>
        {[
          { name: 'ALCHEMY', color: '#12AAFF' },
          { name: 'DUNE', color: '#FF8C32' },
          { name: 'LAYERZERO', color: '#FFFFFF' },
          { name: 'GMX', color: '#2E42F8' },
          { name: 'ROBINHOOD', color: '#00C850' },
          { name: 'FHENIX', color: '#9400D3' },
        ].map(s => (
          <span key={s.name} className="font-pixel text-[7px]" style={{ color: s.color, opacity: 0.8 }}>
            {s.name}
          </span>
        ))}
      </div>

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
