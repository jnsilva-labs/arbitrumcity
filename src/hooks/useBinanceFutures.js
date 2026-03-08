// useBinanceFutures.js — fetch ETH long/short ratio + funding rate from Binance Futures API
// FREE, no auth needed. Rate limit: 1200 req/min.

import { useState, useEffect, useRef } from 'react';

const POLL_INTERVAL = 60_000; // 60s refresh (data updates every 5min on Binance)

export default function useBinanceFutures() {
  const [data, setData] = useState({
    longShortRatio: null,   // e.g. 1.23 means more longs
    longAccount: null,      // e.g. 0.55 (55% long)
    shortAccount: null,     // e.g. 0.45 (45% short)
    fundingRate: null,      // e.g. 0.0001 (0.01%)
    topTraderLongShort: null, // top trader ratio
    lastUpdate: null,
  });
  const timerRef = useRef(null);

  useEffect(() => {
    async function fetchFutures() {
      try {
        // Fetch all three endpoints in parallel
        const [lsRes, fundRes, topRes] = await Promise.all([
          fetch('https://fapi.binance.com/futures/data/globalLongShortAccountRatio?symbol=ETHUSDT&period=1h&limit=1'),
          fetch('https://fapi.binance.com/fapi/v1/fundingRate?symbol=ETHUSDT&limit=1'),
          fetch('https://fapi.binance.com/futures/data/topLongShortAccountRatio?symbol=ETHUSDT&period=1h&limit=1'),
        ]);

        const lsData = await lsRes.json();
        const fundData = await fundRes.json();
        const topData = await topRes.json();

        const ls = Array.isArray(lsData) && lsData[0] ? lsData[0] : null;
        const fund = Array.isArray(fundData) && fundData[0] ? fundData[0] : null;
        const top = Array.isArray(topData) && topData[0] ? topData[0] : null;

        setData({
          longShortRatio: ls ? parseFloat(ls.longShortRatio) : null,
          longAccount: ls ? parseFloat(ls.longAccount) : null,
          shortAccount: ls ? parseFloat(ls.shortAccount) : null,
          fundingRate: fund ? parseFloat(fund.fundingRate) : null,
          topTraderLongShort: top ? parseFloat(top.longShortRatio) : null,
          lastUpdate: Date.now(),
        });
      } catch (err) {
        console.warn('[BinanceFutures] Fetch error:', err.message);
      }
    }

    fetchFutures();
    timerRef.current = setInterval(fetchFutures, POLL_INTERVAL);
    return () => clearInterval(timerRef.current);
  }, []);

  return data;
}
