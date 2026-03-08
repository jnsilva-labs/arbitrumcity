import { memo, useState, useEffect } from 'react';

function useHudScale() {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const update = () => {
      const w = window.innerWidth;
      // Full size at 1200px+, scale down proportionally below that, floor at 0.55
      setScale(w >= 1200 ? 1 : Math.max(0.55, w / 1200));
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);
  return scale;
}

export default memo(function HUDPanel({ children, style }) {
  const hudScale = useHudScale();

  return (
    <div style={{
      position: 'fixed',
      zIndex: 100,
      width: 'clamp(220px, 26vw, 400px)',
      maxWidth: 'calc(100vw - 24px)',
      padding: 'clamp(10px, 1.2vw, 16px) clamp(10px, 1.3vw, 18px)',
      backgroundColor: 'rgba(8,11,20,0.82)',
      border: '1px solid rgba(201,168,76,0.25)',
      backdropFilter: 'blur(10px)',
      borderRadius: 4,
      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
      transition: 'all 0.4s ease',
      pointerEvents: 'none',
      transform: `scale(${hudScale})`,
      transformOrigin: style?.bottom != null
        ? (style?.right != null ? 'bottom right' : 'bottom left')
        : (style?.right != null ? 'top right' : 'top left'),
      ...style,
    }}>
      {/* Gold corner accents */}
      <span style={{ position: 'absolute', top: -1, left: -1, width: 4, height: 4, backgroundColor: '#C9A84C' }} />
      <span style={{ position: 'absolute', top: -1, right: -1, width: 4, height: 4, backgroundColor: '#C9A84C' }} />
      <span style={{ position: 'absolute', bottom: -1, left: -1, width: 4, height: 4, backgroundColor: '#C9A84C' }} />
      <span style={{ position: 'absolute', bottom: -1, right: -1, width: 4, height: 4, backgroundColor: '#C9A84C' }} />
      {children}
    </div>
  );
});
