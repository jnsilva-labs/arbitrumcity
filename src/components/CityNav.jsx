import { useRef, useEffect, useCallback, memo } from 'react';
import { NEIGHBORHOODS, worldToScreen, TILE_W, TILE_H, GRID_COLS, GRID_ROWS } from '../city/CityEngine.js';

export default memo(function CityNav({ canvasRef }) {
  const minimapRef = useRef(null);
  const animFrameRef = useRef(null);

  // Fly to neighborhood center
  // Camera offset must be relative to grid center, not absolute world position
  const flyToNeighborhood = useCallback((hood) => {
    if (!canvasRef.current) return;
    const b = hood.bounds;
    const cx = (b.x1 + b.x2) / 2;
    const cy = (b.y1 + b.y2) / 2;
    const hoodCenter = worldToScreen(cx, cy);
    const gridCenter = worldToScreen(Math.floor(GRID_COLS / 2), Math.floor(GRID_ROWS / 2));
    canvasRef.current.flyTo(-(hoodCenter.x - gridCenter.x), -(hoodCenter.y - gridCenter.y), 1.0, 600);
  }, [canvasRef]);

  const fitAll = useCallback(() => {
    if (!canvasRef.current) return;
    canvasRef.current.flyTo(0, 0, 0.55, 500);
  }, [canvasRef]);

  const zoomIn = useCallback(() => {
    if (!canvasRef.current) return;
    const s = canvasRef.current.getScale();
    canvasRef.current.setScale(Math.min(3.0, s + 0.2));
  }, [canvasRef]);

  const zoomOut = useCallback(() => {
    if (!canvasRef.current) return;
    const s = canvasRef.current.getScale();
    canvasRef.current.setScale(Math.max(0.2, s - 0.2));
  }, [canvasRef]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKey = (e) => {
      if (!canvasRef.current) return;
      // Don't intercept if user is typing in an input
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
          zoomIn();
          break;
        case '-':
        case '_':
          zoomOut();
          break;
        case 'Home':
          fitAll();
          break;
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [canvasRef, zoomIn, zoomOut, fitAll]);

  // Minimap rendering
  useEffect(() => {
    const canvas = minimapRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const W = 180, H = 120;
    canvas.width = W;
    canvas.height = H;

    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(10, 15, 30, 0.85)';
      ctx.fillRect(0, 0, W, H);

      const scaleX = W / GRID_COLS;
      const scaleY = H / GRID_ROWS;
      for (const hood of NEIGHBORHOODS) {
        const b = hood.bounds;
        ctx.fillStyle = hood.color + '66';
        const x = b.x1 * scaleX;
        const y = b.y1 * scaleY;
        const w = (b.x2 - b.x1 + 1) * scaleX;
        const h = (b.y2 - b.y1 + 1) * scaleY;
        ctx.fillRect(x, y, w, h);
        ctx.strokeStyle = hood.color + 'AA';
        ctx.lineWidth = 0.5;
        ctx.strokeRect(x, y, w, h);
      }

      // Viewport rectangle
      if (canvasRef.current) {
        try {
          const cam = canvasRef.current.getCam();
          const scale = canvasRef.current.getScale();
          const cs = canvasRef.current.getCanvasSize();
          if (cs.w > 0) {
            const viewW = cs.w / (TILE_W * scale);
            const viewH = cs.h / (TILE_H * scale);
            const viewCenterX = GRID_COLS / 2 - cam.x / (TILE_W * scale);
            const viewCenterY = GRID_ROWS / 2 - cam.y / (TILE_H * scale);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(
              (viewCenterX - viewW / 2) * scaleX,
              (viewCenterY - viewH / 2) * scaleY,
              viewW * scaleX,
              viewH * scaleY
            );
          }
        } catch { /* p5 canvas not ready yet */ }
      }
      animFrameRef.current = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(animFrameRef.current);
  }, [canvasRef]);

  // Click minimap to pan
  const handleMinimapClick = (e) => {
    if (!canvasRef.current) return;
    const rect = minimapRef.current.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / rect.width;
    const my = (e.clientY - rect.top) / rect.height;
    const gridX = mx * GRID_COLS;
    const gridY = my * GRID_ROWS;
    const clickPos = worldToScreen(gridX, gridY);
    const gridCenter = worldToScreen(Math.floor(GRID_COLS / 2), Math.floor(GRID_ROWS / 2));
    canvasRef.current.flyTo(-(clickPos.x - gridCenter.x), -(clickPos.y - gridCenter.y), canvasRef.current.getScale(), 400);
  };

  return (
    <>
      {/* Bottom-center: Neighborhood pills (above ticker) */}
      <div className="fixed left-1/2 z-30 flex justify-center pointer-events-none"
        style={{ bottom: 68, transform: 'translateX(-50%)' }}>
        <div className="flex gap-1.5 px-3 py-1.5 overflow-x-auto pointer-events-auto
                        bg-black/50 backdrop-blur-md rounded-full border border-white/15"
             style={{ maxWidth: 'calc(100vw - 220px)' }}>
          {NEIGHBORHOODS.map((hood) => (
            <button
              key={hood.id}
              onClick={() => flyToNeighborhood(hood)}
              className="px-3 py-1 rounded-full text-[11px] font-mono whitespace-nowrap
                         border border-white/20 hover:border-white/50 transition-all cursor-pointer
                         hover:scale-105 active:scale-95"
              style={{
                backgroundColor: hood.color + '33',
                color: hood.color,
                textShadow: `0 0 8px ${hood.color}88, 0 1px 2px rgba(0,0,0,0.8)`,
              }}
            >
              {hood.name}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom-right: Minimap (standard game position) */}
      <div className="fixed bottom-16 right-4 z-30 pointer-events-auto">
        <canvas
          ref={minimapRef}
          onClick={handleMinimapClick}
          className="rounded-lg border border-white/20 cursor-crosshair shadow-lg"
          style={{ width: 180, height: 120 }}
        />
      </div>

      {/* Bottom-right: Zoom controls (below minimap) */}
      <div className="fixed bottom-4 right-4 z-30 flex gap-1.5 pointer-events-auto">
        <button onClick={zoomIn}
          className="w-9 h-9 rounded-lg bg-black/50 backdrop-blur-sm border border-white/20
                     text-white font-mono text-lg hover:bg-white/20 transition-all cursor-pointer">
          +
        </button>
        <button onClick={zoomOut}
          className="w-9 h-9 rounded-lg bg-black/50 backdrop-blur-sm border border-white/20
                     text-white font-mono text-lg hover:bg-white/20 transition-all cursor-pointer">
          −
        </button>
        <button onClick={fitAll}
          className="w-9 h-9 rounded-lg bg-black/50 backdrop-blur-sm border border-white/20
                     text-white font-mono text-[8px] hover:bg-white/20 transition-all cursor-pointer"
          title="Fit All">
          FIT
        </button>
      </div>
    </>
  );
});
