import { useState, useEffect, useRef, useCallback } from 'react';

// Dune query IDs for Arbitrum analytics
const QUERY_IDS = {
  TX_VOLUME_30D: 3809871,   // 30-day transaction counts
  TVL_30D: 3809872,          // TVL over time
  TOP_PROTOCOLS: 3809873,    // Top protocols by activity
  GAS_HISTORY: 3809874,      // Gas price history
  ACTIVE_USERS: 3809875,     // 24h active users
};

const DUNE_API_BASE = 'https://api.dune.com/api/v1/query';
const REFRESH_INTERVAL = 300000; // 5 minutes

/**
 * Fetch results for a single Dune query.
 * Returns the rows array on success, or null on failure.
 */
async function fetchDuneQuery(queryId, duneKey, limit = 30) {
  try {
    const res = await fetch(
      `${DUNE_API_BASE}/${queryId}/results?limit=${limit}`,
      { headers: { 'X-Dune-API-Key': duneKey } }
    );
    if (!res.ok) {
      console.warn(`Dune query ${queryId} returned status ${res.status}`);
      return null;
    }
    const json = await res.json();
    return json.result?.rows || null;
  } catch (err) {
    console.error(`Dune query ${queryId} fetch error:`, err);
    return null;
  }
}

export function useDune() {
  const [sparklineData, setSparklineData] = useState([]);
  const [tvlData, setTvlData] = useState([]);
  const [topProtocols, setTopProtocols] = useState([]);
  const [gasHistory, setGasHistory] = useState([]);
  const [activeUsers, setActiveUsers] = useState(0);
  const [loading, setLoading] = useState(true);

  const initialFetchDone = useRef(false);

  const fetchAllData = useCallback(async (duneKey) => {
    // Run all queries in parallel — each is independent
    const [
      sparklineRows,
      tvlRows,
      protocolRows,
      gasRows,
      userRows,
    ] = await Promise.all([
      fetchDuneQuery(QUERY_IDS.TX_VOLUME_30D, duneKey, 30),
      fetchDuneQuery(QUERY_IDS.TVL_30D, duneKey, 30),
      fetchDuneQuery(QUERY_IDS.TOP_PROTOCOLS, duneKey, 20),
      fetchDuneQuery(QUERY_IDS.GAS_HISTORY, duneKey, 30),
      fetchDuneQuery(QUERY_IDS.ACTIVE_USERS, duneKey, 1),
    ]);

    // Parse sparkline (30-day tx counts)
    if (sparklineRows) {
      setSparklineData(sparklineRows.map(r => ({
        date: r.day || r.date,
        txCount: r.tx_count || r.transactions || 0,
      })));
    }

    // Parse TVL over time
    if (tvlRows) {
      setTvlData(tvlRows.map(r => ({
        date: r.day || r.date,
        tvl_usd: r.tvl_usd || r.tvl || 0,
      })));
    }

    // Parse top protocols
    if (protocolRows) {
      setTopProtocols(protocolRows.map(r => ({
        protocol: r.protocol || r.name || 'Unknown',
        tx_count: r.tx_count || r.transactions || 0,
        volume_usd: r.volume_usd || r.volume || 0,
      })));
    }

    // Parse gas history
    if (gasRows) {
      setGasHistory(gasRows.map(r => ({
        date: r.day || r.date,
        avg_gas_gwei: r.avg_gas_gwei || r.gas_price || 0,
      })));
    }

    // Parse active users
    if (userRows && userRows.length > 0) {
      setActiveUsers(
        userRows[0].active_users_24h || userRows[0].active_users || 0
      );
    }

    // Mark loading complete after first fetch cycle
    if (!initialFetchDone.current) {
      initialFetchDone.current = true;
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const duneKey = import.meta.env.VITE_DUNE_KEY;
    if (!duneKey || duneKey === 'your_key_here') {
      console.warn('No Dune API key found. Dune data will be empty.');
      setLoading(false);
      return;
    }

    fetchAllData(duneKey);
    const interval = setInterval(() => fetchAllData(duneKey), REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchAllData]);

  return {
    sparklineData,
    tvlData,
    topProtocols,
    gasHistory,
    activeUsers,
    loading,
  };
}
