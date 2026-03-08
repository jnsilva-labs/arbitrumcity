import { memo, useState, useEffect, useRef } from 'react';
import HUDPanel from './HUDPanel';

function gasColor(gwei) {
  if (!gwei || gwei < 0.05) return '#4A90D9';   // blue — ultra low
  if (gwei < 0.1) return '#FFFFFF';               // white — normal
  if (gwei < 0.5) return '#C9A84C';               // gold — elevated
  return '#E8871A';                                // amber — high
}

export default memo(function HUDTopLeft({ ethPrice, gas, blockNum, ethChange }) {
  const [flash, setFlash] = useState(false);
  const prevBlock = useRef(blockNum);

  useEffect(() => {
    if (blockNum && blockNum !== prevBlock.current) {
      prevBlock.current = blockNum;
      setFlash(true);
      const t = setTimeout(() => setFlash(false), 800);
      return () => clearTimeout(t);
    }
  }, [blockNum]);

  const gc = gasColor(gas);

  return (
    <HUDPanel style={{ top: 80, left: 12 }}>
      {/* ETH Price */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 11, color: '#8A9BB5', letterSpacing: '0.1em', marginBottom: 4 }}>
          ETH PRICE
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
          <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 20, color: '#FFFFFF' }}>
            ${ethPrice ? ethPrice.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '---'}
          </span>
          {ethChange !== undefined && ethChange !== 0 && (
            <span style={{
              fontFamily: "'Share Tech Mono', monospace", fontSize: 13,
              color: ethChange > 0 ? '#27AE60' : '#C0392B',
            }}>
              {ethChange > 0 ? '+' : ''}{ethChange.toFixed(1)}%
            </span>
          )}
        </div>
      </div>

      {/* Gas + Block row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        {/* Gas */}
        <div>
          <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 11, color: '#8A9BB5', letterSpacing: '0.1em', marginBottom: 4 }}>
            GAS
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{
              width: 8, height: 8, borderRadius: '50%',
              backgroundColor: gc,
              boxShadow: `0 0 8px ${gc}88`,
              display: 'inline-block',
            }} />
            <span style={{ fontFamily: "'Press Start 2P', monospace", fontSize: 14, color: gc }}>
              {gas ? gas.toFixed(3) : '---'}
            </span>
            <span style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 10, color: '#8A9BB5' }}>gwei</span>
          </div>
        </div>

        {/* Block */}
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontFamily: "'Share Tech Mono', monospace", fontSize: 11, color: '#8A9BB5', letterSpacing: '0.1em', marginBottom: 4 }}>
            BLOCK
          </div>
          <span style={{
            fontFamily: "'Press Start 2P', monospace", fontSize: 14,
            color: flash ? '#C9A84C' : '#FFFFFF',
            textShadow: flash ? '0 0 12px rgba(201,168,76,0.6)' : 'none',
            transition: 'color 0.3s, text-shadow 0.3s',
          }}>
            {blockNum ? blockNum.toLocaleString() : '---'}
          </span>
        </div>
      </div>
    </HUDPanel>
  );
});
