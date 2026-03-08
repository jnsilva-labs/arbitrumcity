import { useEffect, useCallback, memo } from 'react';
import { NEIGHBORHOODS, worldToScreen, GRID_COLS, GRID_ROWS } from '../city/CityEngine.js';
import useIsMobile from '../hooks/useIsMobile';

export default memo(function CityNav({ canvasRef }) {
  const isMobile = useIsMobile();

  // Stop event from reaching p5 canvas underneath
  const stopP5 = useCallback((e) => {
    e.stopPropagation();
  }, []);

  // Fly to neighborhood center
  // No requestAnimationFrame needed — CityCanvas.mousePressed now guards on event.target
  const flyToNeighborhood = useCallback((hood) => {
    if (!canvasRef.current) return;
    const b = hood.bounds;
    const cx = (b.x1 + b.x2) / 2;
    const cy = (b.y1 + b.y2) / 2;
    const hoodCenter = worldToScreen(cx, cy);
    const gridCenter = worldToScreen(Math.floor(GRID_COLS / 2), Math.floor(GRID_ROWS / 2));
    canvasRef.current.flyTo(-(hoodCenter.x - gridCenter.x), -(hoodCenter.y - gridCenter.y), 0.8, 600);
  }, [canvasRef]);

  // Reset to full city view
  const resetView = useCallback(() => {
    if (!canvasRef.current) return;
    const fitScale = canvasRef.current.getFitScale ? canvasRef.current.getFitScale() : 0.35;
    canvasRef.current.flyTo(0, 0, fitScale, 500);
  }, [canvasRef]);

  // Keyboard shortcuts (arrow keys to pan, +/- to zoom, Home to fit)
  useEffect(() => {
    const handleKey = (e) => {
      if (!canvasRef.current) return;
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      const PAN_STEP = 80;
      switch (e.key) {
        case 'ArrowLeft':
          canvasRef.current.setCam(canvasRef.current.getCam().x + PAN_STEP, canvasRef.current.getCam().y);
          break;
        case 'ArrowRight':
          canvasRef.current.setCam(canvasRef.current.getCam().x - PAN_STEP, canvasRef.current.getCam().y);
          break;
        case 'ArrowUp':
          canvasRef.current.setCam(canvasRef.current.getCam().x, canvasRef.current.getCam().y + PAN_STEP);
          break;
        case 'ArrowDown':
          canvasRef.current.setCam(canvasRef.current.getCam().x, canvasRef.current.getCam().y - PAN_STEP);
          break;
        case '+':
        case '=':
          canvasRef.current.setScale(Math.min(3.0, canvasRef.current.getScale() + 0.2));
          break;
        case '-':
        case '_':
          canvasRef.current.setScale(Math.max(0.2, canvasRef.current.getScale() - 0.2));
          break;
        case 'Home':
          resetView();
          break;
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [canvasRef, resetView]);

  return (
    <div className="fixed left-1/2 flex justify-center pointer-events-none"
      style={{ bottom: 'clamp(60px, 7vw, 82px)', transform: 'translateX(-50%)', zIndex: 105,
               width: isMobile ? '100%' : 'auto' }}>
      <div className={`flex gap-1 px-2 py-1.5 pointer-events-auto items-center
                      bg-black/70 backdrop-blur-md rounded-2xl border border-white/15
                      ${isMobile ? 'citynav-scroll overflow-x-auto flex-nowrap' : 'flex-wrap justify-center'}`}
           style={{ maxWidth: isMobile ? 'calc(100vw - 16px)' : 'calc(100vw - 40px)',
                    WebkitOverflowScrolling: 'touch' }}
           onMouseDown={stopP5} onPointerDown={stopP5} onTouchStart={stopP5}>
        {/* Reset / Fit button */}
        <button
          onClick={resetView}
          className="px-2 py-0.5 rounded-full text-[10px] font-mono whitespace-nowrap
                     border border-white/40 hover:border-white/70 transition-all cursor-pointer
                     hover:scale-105 active:scale-95 flex-shrink-0"
          style={{
            backgroundColor: 'rgba(255,255,255,0.12)',
            color: '#FFFFFF',
            textShadow: '0 1px 2px rgba(0,0,0,0.8)',
            fontFamily: "'Share Tech Mono', monospace",
            letterSpacing: '0.05em',
          }}
          title="Reset to full city view (Home key)"
        >
          {'\u{1F3D9}'} MAP
        </button>
        <div style={{ width: 1, height: 14, backgroundColor: 'rgba(255,255,255,0.2)', flexShrink: 0 }} />
        {NEIGHBORHOODS.map((hood) => (
          <button
            key={hood.id}
            onClick={() => flyToNeighborhood(hood)}
            className="px-2 py-0.5 rounded-full text-[10px] font-mono whitespace-nowrap flex-shrink-0
                       border border-white/20 hover:border-white/50 transition-all cursor-pointer
                       hover:scale-105 active:scale-95"
            style={{
              backgroundColor: hood.color + '33',
              color: hood.color,
              textShadow: `0 0 8px ${hood.color}88, 0 1px 2px rgba(0,0,0,0.8)`,
              fontFamily: "'Share Tech Mono', monospace",
            }}
          >
            {hood.name}
          </button>
        ))}
      </div>
    </div>
  );
});
