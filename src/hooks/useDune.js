import { useState, useEffect, useRef, useCallback } from 'react';

// ── Dune query IDs for Arbitrum analytics ──
const QUERY_IDS = {
  // DEX & Financial
  DEX_VOLUME:        6797800,  // Daily DEX Volume by Protocol
  GAS_TRENDS:        6797805,  // Daily Gas & Fee Trends
  STABLECOIN_XFER:   6797811,  // Stablecoin Transfer Activity Over Time
  WALLET_GROWTH:     6797827,  // New Wallet Growth Over Time
  TOP_CONTRACTS:     6797855,  // Top Active Contracts by Transaction Count
  // NFT
  NFT_VOLUME:        6797777,  // NFT Daily Trading Volume
  NFT_TOP_COLLECT:   6797780,  // Top Collections by Volume
  NFT_BUYERS:        6797783,  // Unique Buyers & Sellers Over Time
  NFT_MARKETPLACE:   6797787,  // Marketplace Market Share
  NFT_TOP_TRADERS:   6797790,  // Top Traders by Volume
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
      console.warn(`[Dune] Query ${queryId} → ${res.status}`);
      return null;
    }
    const json = await res.json();
    return json.result?.rows || null;
  } catch (err) {
    console.error(`[Dune] Query ${queryId} error:`, err.message);
    return null;
  }
}

/**
 * Helper: safely extract a numeric value from a row, trying multiple keys
 */
function num(row, ...keys) {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null) return Number(row[k]) || 0;
  }
  return 0;
}

function str(row, ...keys) {
  for (const k of keys) {
    if (row[k] !== undefined && row[k] !== null) return String(row[k]);
  }
  return '';
}

export function useDune() {
  const [data, setData] = useState({
    // DEX & Financial
    dexVolume: [],          // [{ date, protocol, volume_usd }]
    gasTrends: [],          // [{ date, avg_gas_gwei, total_fees_eth }]
    stablecoinActivity: [], // [{ date, transfer_volume, tx_count }]
    walletGrowth: [],       // [{ date, new_wallets, cumulative }]
    topContracts: [],       // [{ contract, name, tx_count }]
    // NFT
    nftVolume: [],          // [{ date, volume_usd, tx_count }]
    nftTopCollections: [],  // [{ collection, volume_usd }]
    nftBuyersSellers: [],   // [{ date, buyers, sellers }]
    nftMarketplace: [],     // [{ marketplace, share_pct }]
    nftTopTraders: [],      // [{ address, volume_usd }]
    // Aggregated metrics for HUD
    totalDexVolume24h: 0,
    totalNftVolume24h: 0,
    totalStablecoinVolume24h: 0,
    newWallets24h: 0,
    avgGas24h: 0,
    // Status
    loading: true,
    lastUpdate: null,
    queryHealth: {},         // { queryId: 'ok' | 'fail' }
  });

  const initialFetchDone = useRef(false);

  const fetchAllData = useCallback(async (duneKey) => {
    const health = {};

    // Run all 10 queries in parallel
    const [
      dexRows, gasRows, stableRows, walletRows, contractRows,
      nftVolRows, nftCollRows, nftBuyerRows, nftMktRows, nftTraderRows,
    ] = await Promise.all([
      fetchDuneQuery(QUERY_IDS.DEX_VOLUME, duneKey, 60),
      fetchDuneQuery(QUERY_IDS.GAS_TRENDS, duneKey, 30),
      fetchDuneQuery(QUERY_IDS.STABLECOIN_XFER, duneKey, 30),
      fetchDuneQuery(QUERY_IDS.WALLET_GROWTH, duneKey, 30),
      fetchDuneQuery(QUERY_IDS.TOP_CONTRACTS, duneKey, 20),
      fetchDuneQuery(QUERY_IDS.NFT_VOLUME, duneKey, 30),
      fetchDuneQuery(QUERY_IDS.NFT_TOP_COLLECT, duneKey, 20),
      fetchDuneQuery(QUERY_IDS.NFT_BUYERS, duneKey, 30),
      fetchDuneQuery(QUERY_IDS.NFT_MARKETPLACE, duneKey, 10),
      fetchDuneQuery(QUERY_IDS.NFT_TOP_TRADERS, duneKey, 20),
    ]);

    // Track query health
    const ids = Object.values(QUERY_IDS);
    const results = [dexRows, gasRows, stableRows, walletRows, contractRows,
      nftVolRows, nftCollRows, nftBuyerRows, nftMktRows, nftTraderRows];
    ids.forEach((id, i) => { health[id] = results[i] ? 'ok' : 'fail'; });

    const okCount = Object.values(health).filter(v => v === 'ok').length;
    console.log(`[Dune] ${okCount}/${ids.length} queries succeeded`);

    const update = { queryHealth: health, lastUpdate: Date.now() };

    // ── Parse DEX Volume ──
    if (dexRows) {
      update.dexVolume = dexRows.map(r => ({
        date: str(r, 'day', 'date', 'block_date'),
        protocol: str(r, 'dex_protocol', 'protocol', 'project', 'dex'),
        volume_usd: num(r, 'volume_usd', 'total_volume_usd', 'volume', 'usd_volume', 'daily_volume'),
      }));
      // Latest day total
      const latestDate = update.dexVolume[0]?.date;
      if (latestDate) {
        update.totalDexVolume24h = update.dexVolume
          .filter(d => d.date === latestDate)
          .reduce((sum, d) => sum + d.volume_usd, 0);
      }
    }

    // ── Parse Gas Trends ──
    if (gasRows) {
      update.gasTrends = gasRows.map(r => ({
        date: str(r, 'day', 'date', 'block_date'),
        avg_gas_gwei: num(r, 'median_gas_price_gwei', 'avg_gas_gwei', 'avg_gas_price', 'gas_price'),
        total_fees_eth: num(r, 'total_fees_eth', 'total_gas_eth', 'fees_eth'),
      }));
      if (update.gasTrends.length > 0) {
        update.avgGas24h = update.gasTrends[0].avg_gas_gwei;
      }
    }

    // ── Parse Stablecoin Transfers ──
    if (stableRows) {
      update.stablecoinActivity = stableRows.map(r => ({
        date: str(r, 'day', 'date', 'block_date'),
        transfer_volume: num(r, 'total_amount', 'transfer_volume', 'volume', 'usd_volume', 'total_transferred'),
        tx_count: num(r, 'transfer_count', 'tx_count', 'num_transfers'),
      }));
      if (update.stablecoinActivity.length > 0) {
        // Sum across all stablecoin symbols for the latest date
        const latestDate = update.stablecoinActivity[0].date;
        if (latestDate) {
          update.totalStablecoinVolume24h = update.stablecoinActivity
            .filter(d => d.date === latestDate)
            .reduce((sum, d) => sum + d.transfer_volume, 0);
        } else {
          update.totalStablecoinVolume24h = update.stablecoinActivity[0].transfer_volume;
        }
      }
    }

    // ── Parse Wallet Growth ──
    if (walletRows) {
      update.walletGrowth = walletRows.map(r => ({
        date: str(r, 'day', 'date', 'block_date'),
        new_wallets: num(r, 'new_wallets', 'new_addresses', 'new_users'),
        cumulative: num(r, 'cumulative_wallets', 'cumulative', 'total_wallets'),
      }));
      if (update.walletGrowth.length > 0) {
        update.newWallets24h = update.walletGrowth[0].new_wallets;
      }
    }

    // ── Parse Top Contracts ──
    if (contractRows) {
      update.topContracts = contractRows.map(r => {
        const addr = str(r, 'contract_address', 'address', 'contract');
        return {
          contract: addr,
          name: str(r, 'contract_name', 'name', 'project', 'label') || (addr ? addr.slice(0, 6) + '...' + addr.slice(-4) : ''),
          tx_count: num(r, 'tx_count', 'transactions', 'num_txs'),
        };
      });
    }

    // ── Parse NFT Volume ──
    if (nftVolRows) {
      update.nftVolume = nftVolRows.map(r => ({
        date: str(r, 'day', 'date', 'block_date'),
        volume_usd: num(r, 'total_volume_usd', 'volume_usd', 'volume', 'usd_volume'),
        tx_count: num(r, 'total_sales', 'tx_count', 'sales', 'num_sales'),
      }));
      if (update.nftVolume.length > 0) {
        // Use the latest date entry
        const sorted = [...update.nftVolume].sort((a, b) => b.date.localeCompare(a.date));
        update.totalNftVolume24h = sorted[0].volume_usd;
      }
    }

    // ── Parse NFT Top Collections ──
    if (nftCollRows) {
      update.nftTopCollections = nftCollRows.map(r => {
        const name = str(r, 'collection', 'collection_name', 'name', 'nft_contract_name');
        const addr = str(r, 'nft_contract_address', 'contract_address');
        return {
          collection: name || (addr ? addr.slice(0, 6) + '...' + addr.slice(-4) : 'Unknown'),
          volume_usd: num(r, 'total_volume_usd', 'volume_usd', 'volume', 'total_volume'),
        };
      });
    }

    // ── Parse NFT Buyers & Sellers ──
    if (nftBuyerRows) {
      update.nftBuyersSellers = nftBuyerRows.map(r => ({
        date: str(r, 'day', 'date', 'block_date'),
        buyers: num(r, 'buyers', 'unique_buyers', 'num_buyers'),
        sellers: num(r, 'sellers', 'unique_sellers', 'num_sellers'),
      }));
    }

    // ── Parse NFT Marketplace Share ──
    if (nftMktRows) {
      update.nftMarketplace = nftMktRows.map(r => ({
        marketplace: str(r, 'marketplace', 'platform', 'exchange'),
        share_pct: num(r, 'volume_share_pct', 'share_pct', 'market_share', 'pct', 'share'),
      }));
    }

    // ── Parse NFT Top Traders ──
    if (nftTraderRows) {
      update.nftTopTraders = nftTraderRows.map(r => ({
        address: str(r, 'wallet', 'address', 'trader'),
        volume_usd: num(r, 'total_spent_usd', 'volume_usd', 'volume', 'total_volume'),
      }));
    }

    setData(prev => ({
      ...prev,
      ...update,
      loading: false,
    }));

    if (!initialFetchDone.current) {
      initialFetchDone.current = true;
    }
  }, []);

  useEffect(() => {
    const duneKey = import.meta.env.VITE_DUNE_KEY;
    if (!duneKey || duneKey === 'your_key_here') {
      console.warn('[Dune] No API key found. Dune data will be empty.');
      setData(prev => ({ ...prev, loading: false }));
      return;
    }

    console.log('[Dune] Starting data fetch with 10 queries...');
    fetchAllData(duneKey);
    const interval = setInterval(() => fetchAllData(duneKey), REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchAllData]);

  return data;
}
