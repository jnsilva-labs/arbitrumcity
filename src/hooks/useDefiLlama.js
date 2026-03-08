// useDefiLlama.js — fetch real-time Arbitrum TVL from DefiLlama (free, no auth, CORS-enabled)
import { useState, useEffect, useRef } from 'react';

const CACHE_DURATION = 300_000; // 5 minutes

export default function useDefiLlama() {
  const [tvl, setTvl] = useState(0);
  const timerRef = useRef(null);

  useEffect(() => {
    async function fetchTVL() {
      try {
        const res = await fetch('https://api.llama.fi/v2/historicalChainTvl/Arbitrum');
        if (!res.ok) throw new Error(`DefiLlama ${res.status}`);
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const latest = data[data.length - 1];
          setTvl(latest.tvl || 0);
        }
      } catch (err) {
        console.warn('[DefiLlama] Fetch error:', err.message);
      }
    }

    fetchTVL();
    timerRef.current = setInterval(fetchTVL, CACHE_DURATION);
    return () => clearInterval(timerRef.current);
  }, []);

  return tvl;
}
