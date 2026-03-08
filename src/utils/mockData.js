// mockData.js — generates realistic mock Arbitrum block data for demo mode
// Includes protocol-tagged transactions, rich story beats, and mock Dune analytics

let blockNumber = 280000000;
let previousGas = 0.1;
let storyIndex = 0;
let mockEthPrice = 3200;       // Drifts realistically per beat
let mockEthPrevPrice = 3200;

// Known protocols on Arbitrum (used for tagging mock txs)
const MOCK_PROTOCOLS = [
  'GMX', 'Uniswap', 'Aave', 'Camelot', 'SushiSwap', 'Treasure',
  'Radiant', 'Pendle', 'Stargate', 'Xai', 'Pirate Nation', 'Gains',
];

// Protocol-specific mock contract addresses (for realistic tx display)
const PROTOCOL_ADDRESSES = {
  'GMX': '0x489ee077994b6658eafa855c308275ead8097c4a',
  'Uniswap': '0xc36442b4a4522e871399cd717abdd847ab11fe88',
  'Aave': '0x794a61358d6845594f94dc1db02a252b5b4814ad',
  'Camelot': '0x6eccab422d763ac031210895c81787e87b43a652',
  'SushiSwap': '0x1b02da8cb0d097eb8d57a175b88c7d8b47997506',
  'Treasure': '0x539bde0d7dbd336b79148aa742883198bbf60342',
  'Radiant': '0xf4b1486dd74d07706052a33d31d7c0aafd0659e1',
  'Pendle': '0x0c880f6761f1af8d9aa9c466984b80dab9a8c9e8',
  'Stargate': '0x2f18e001b44dcc1197abf12d1d2809f467c6c236',
  'Xai': '0xa1b2c3d4e5f60718293a4b5c6d7e8f9001234567',
  'Pirate Nation': '0xb2c3d4e5f6071829304a5b6c7d8e9f0012345678',
  'Gains': '0xb0b924c4ab31a0d0c95bf0a2b7c0e3d4e0a2c567',
};

// ---------------------------------------------------------------------------
// Story Beats — 24 scripted beats for a rich demo experience
// ---------------------------------------------------------------------------
const storyBeats = [
  // Beat 1-3: Calm morning — city wakes up
  {
    txCount: 45, gasPrice: 0.08, largeTx: false,
    activeProtocols: ['Uniswap', 'Aave'],
    label: 'Morning calm',
  },
  {
    txCount: 120, gasPrice: 0.10, largeTx: false,
    activeProtocols: ['Uniswap', 'GMX', 'Camelot'],
    label: 'Activity picks up',
  },
  {
    txCount: 15, gasPrice: 0.05, largeTx: false,
    activeProtocols: ['Stargate'],
    label: 'Brief lull',
  },

  // Beat 4: First whale trade
  {
    txCount: 80, gasPrice: 0.12, largeTx: true, largeTxValue: 85.5,
    largeTxProtocol: 'GMX',
    activeProtocols: ['GMX', 'Uniswap', 'Aave'],
    label: 'Whale opens GMX position',
  },

  // Beat 5-6: DeFi rush hour
  {
    txCount: 200, gasPrice: 0.15, largeTx: false,
    activeProtocols: ['Uniswap', 'Camelot', 'SushiSwap', 'Aave', 'Pendle'],
    label: 'DeFi rush hour begins',
  },
  {
    txCount: 350, gasPrice: 0.25, largeTx: false,
    activeProtocols: ['Uniswap', 'GMX', 'Camelot', 'Radiant', 'Pendle', 'Aave'],
    label: 'DeFi rush hour peaks',
  },

  // Beat 7: Gas spike from derivatives trading
  {
    txCount: 180, gasPrice: 0.8, largeTx: false,
    activeProtocols: ['GMX', 'Gains', 'Radiant'],
    label: 'Gas war — derivatives frenzy',
  },

  // Beat 8: Skyscraper block with mega trade
  {
    txCount: 650, gasPrice: 0.3, largeTx: true, largeTxValue: 120,
    largeTxProtocol: 'Uniswap',
    activeProtocols: ['Uniswap', 'GMX', 'Camelot', 'SushiSwap', 'Aave', 'Radiant'],
    label: 'Massive Uniswap liquidity event',
  },

  // Beat 9: Quiet block — city rests
  {
    txCount: 3, gasPrice: 0.02, largeTx: false,
    activeProtocols: [],
    label: 'Block nearly empty',
  },

  // Beat 10: Recovery
  {
    txCount: 90, gasPrice: 0.10, largeTx: false,
    activeProtocols: ['Uniswap', 'Stargate'],
    label: 'Recovery begins',
  },

  // Beat 11: NFT / Gaming surge
  {
    txCount: 280, gasPrice: 0.35, largeTx: false,
    activeProtocols: ['Treasure', 'Xai', 'Pirate Nation'],
    label: 'NFT mint event — gaming surge',
  },

  // Beat 12: Massive block
  {
    txCount: 800, gasPrice: 0.5, largeTx: true, largeTxValue: 200,
    largeTxProtocol: 'Aave',
    activeProtocols: ['Aave', 'Uniswap', 'GMX', 'Camelot', 'Radiant', 'Pendle'],
    label: 'Mega block — Aave whale liquidation',
  },

  // Beat 13: Bridge activity
  {
    txCount: 160, gasPrice: 0.18, largeTx: true, largeTxValue: 55,
    largeTxProtocol: 'Stargate',
    activeProtocols: ['Stargate', 'Uniswap'],
    label: 'Cross-chain bridge wave',
  },

  // Beat 14: Yield farming frenzy
  {
    txCount: 420, gasPrice: 0.40, largeTx: false,
    activeProtocols: ['Pendle', 'Radiant', 'Camelot', 'Aave'],
    label: 'Yield farming frenzy',
  },

  // Beat 15: Calm interlude
  {
    txCount: 30, gasPrice: 0.06, largeTx: false,
    activeProtocols: ['Uniswap'],
    label: 'Calm interlude',
  },

  // Beat 16: Gains protocol pump
  {
    txCount: 300, gasPrice: 0.28, largeTx: true, largeTxValue: 95,
    largeTxProtocol: 'Gains',
    activeProtocols: ['Gains', 'GMX', 'Uniswap'],
    label: 'Leveraged trading spike on Gains',
  },

  // Beat 17: Gas war intensifies
  {
    txCount: 500, gasPrice: 1.5, largeTx: false,
    activeProtocols: ['GMX', 'Gains', 'Uniswap', 'Camelot'],
    label: 'Gas war — all protocols competing',
  },

  // Beat 18: Gaming tokens mint
  {
    txCount: 380, gasPrice: 0.45, largeTx: false,
    activeProtocols: ['Xai', 'Pirate Nation', 'Treasure'],
    label: 'Xai gaming token mint wave',
  },

  // Beat 19: Late-night Pendle rush
  {
    txCount: 220, gasPrice: 0.22, largeTx: true, largeTxValue: 150,
    largeTxProtocol: 'Pendle',
    activeProtocols: ['Pendle', 'Aave', 'Radiant'],
    label: 'Pendle yield tokenization rush',
  },

  // Beat 20: SushiSwap activity
  {
    txCount: 175, gasPrice: 0.14, largeTx: false,
    activeProtocols: ['SushiSwap', 'Uniswap', 'Camelot'],
    label: 'DEX volume surge',
  },

  // Beat 21: Brief dip
  {
    txCount: 8, gasPrice: 0.03, largeTx: false,
    activeProtocols: [],
    label: 'Near-empty block',
  },

  // Beat 22: Camelot liquidity rush
  {
    txCount: 450, gasPrice: 0.55, largeTx: true, largeTxValue: 180,
    largeTxProtocol: 'Camelot',
    activeProtocols: ['Camelot', 'Uniswap', 'GMX', 'Aave'],
    label: 'Camelot liquidity migration',
  },

  // Beat 23: Radiant lending burst
  {
    txCount: 310, gasPrice: 0.32, largeTx: false,
    activeProtocols: ['Radiant', 'Aave', 'Pendle'],
    label: 'Radiant lending burst',
  },

  // Beat 24: Grand finale — record block
  {
    txCount: 950, gasPrice: 0.65, largeTx: true, largeTxValue: 350,
    largeTxProtocol: 'GMX',
    activeProtocols: MOCK_PROTOCOLS.slice(0, 10),
    label: 'Record block — all protocols active',
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function pickRandomSubset(arr, min, max) {
  const count = Math.floor(randomBetween(min, Math.min(max, arr.length)));
  const shuffled = [...arr].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

function randomAddress() {
  return `0x${Math.random().toString(16).slice(2, 10)}...`;
}

function randomHash() {
  return `0x${Math.random().toString(16).slice(2, 10)}...`;
}

/**
 * Build protocolTxCounts from active protocols and txCount.
 * Distributes the txCount roughly among the active protocols, with some
 * leftover going to "untagged" transactions.
 */
function buildProtocolTxCounts(activeProtocols, txCount) {
  const counts = {};
  if (!activeProtocols || activeProtocols.length === 0) return counts;

  // ~40-70% of txs go to known protocols
  const protocolShare = Math.floor(txCount * randomBetween(0.4, 0.7));
  let remaining = protocolShare;

  for (let i = 0; i < activeProtocols.length; i++) {
    const proto = activeProtocols[i];
    if (i === activeProtocols.length - 1) {
      counts[proto] = remaining;
    } else {
      const share = Math.floor(remaining * randomBetween(0.15, 0.5));
      counts[proto] = share;
      remaining -= share;
    }
  }

  return counts;
}

// ---------------------------------------------------------------------------
// Random block generator (used after story beats are exhausted)
// ---------------------------------------------------------------------------

function generateRandomBlock() {
  const txCount = Math.floor(randomBetween(5, 600));
  const gasPrice = parseFloat(randomBetween(0.01, 0.5).toFixed(2));
  const hasLargeTx = Math.random() < 0.15;
  const activeProtocols = pickRandomSubset(MOCK_PROTOCOLS, 0, 6);

  return {
    txCount,
    gasPrice,
    largeTx: hasLargeTx,
    largeTxValue: hasLargeTx ? parseFloat(randomBetween(50, 300).toFixed(2)) : 0,
    largeTxProtocol: hasLargeTx ? pickRandom(MOCK_PROTOCOLS) : null,
    activeProtocols,
    label: null,
  };
}

// ---------------------------------------------------------------------------
// Main mock block generator
// ---------------------------------------------------------------------------

export function generateMockBlock() {
  blockNumber++;

  let beat;
  if (storyIndex < storyBeats.length) {
    beat = storyBeats[storyIndex];
    storyIndex++;
  } else {
    beat = generateRandomBlock();
  }

  const activeProtocols = beat.activeProtocols || [];
  const protocolTxCounts = buildProtocolTxCounts(activeProtocols, beat.txCount);

  // Calculate total ETH value for the block
  const baseTotalValue = beat.txCount * randomBetween(0.01, 0.15);
  const largeTxExtra = beat.largeTx ? beat.largeTxValue : 0;
  const totalValue = parseFloat((baseTotalValue + largeTxExtra).toFixed(2));

  // Contract interactions: ~60-85% of txs touch contracts
  const contractInteractions = Math.floor(
    beat.txCount * randomBetween(0.6, 0.85)
  );

  // Drift ETH price realistically per beat (no sine waves)
  // High activity → price up, low activity → price down, with random noise
  mockEthPrevPrice = mockEthPrice;
  const activitySignal = beat.txCount > 200 ? 1 : beat.txCount < 30 ? -1 : 0;
  const drift = activitySignal * randomBetween(5, 40) + randomBetween(-15, 15);
  mockEthPrice = Math.max(2500, Math.min(4500, mockEthPrice + drift));

  const blockData = {
    blockNumber,
    transactionCount: beat.txCount,
    gasPrice: beat.gasPrice,
    timestamp: Date.now(),
    protocolTxCounts,
    totalValue,
    contractInteractions,
    ethPrice: mockEthPrice,
    ethPriceChange: mockEthPrevPrice ? (mockEthPrice - mockEthPrevPrice) / mockEthPrevPrice : 0,
    ethPriceChange24h: (mockEthPrice - 3200) / 3200 * 100, // % change from session start
  };

  // Generate mock recent transactions (notable ones)
  const recentTxs = [];
  const notableCount = Math.min(
    beat.txCount,
    Math.floor(Math.random() * 5) + 2
  );

  for (let i = 0; i < notableCount; i++) {
    const isLarge = i === 0 && beat.largeTx;

    // Assign a protocol to some txs
    let protocol = null;
    if (isLarge && beat.largeTxProtocol) {
      protocol = beat.largeTxProtocol;
    } else if (activeProtocols.length > 0 && Math.random() < 0.6) {
      protocol = pickRandom(activeProtocols);
    }

    const value = isLarge
      ? beat.largeTxValue
      : parseFloat(randomBetween(0.5, 15).toFixed(2));

    const toAddr = protocol
      ? PROTOCOL_ADDRESSES[protocol].slice(0, 8) + '...'
      : randomAddress();

    recentTxs.push({
      hash: randomHash(),
      value: value.toFixed(2),
      to: toAddr,
      protocol,
    });
  }

  previousGas = beat.gasPrice;

  return { blockData, recentTxs };
}

// ---------------------------------------------------------------------------
// Mock Dune analytics data
// ---------------------------------------------------------------------------

export function generateMockDuneData() {
  const now = new Date();

  // 30-day sparkline data (transaction counts)
  const sparklineData = [];
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const dayStr = date.toISOString().slice(0, 10);

    // Base of ~800k txs/day with weekend dips and random noise
    const isWeekend = date.getDay() === 0 || date.getDay() === 6;
    const base = isWeekend ? 650000 : 850000;
    const noise = Math.floor(randomBetween(-100000, 150000));
    // Slight upward trend over 30 days
    const trend = Math.floor(i * -3000);

    sparklineData.push({
      date: dayStr,
      txCount: base + noise - trend,
    });
  }

  // 30-day TVL data (trending upward from ~$2B to ~$3.5B)
  const tvlData = [];
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const dayStr = date.toISOString().slice(0, 10);

    const base = 2_000_000_000; // $2B start
    const growth = ((29 - i) / 29) * 1_500_000_000; // grow to $3.5B
    const noise = randomBetween(-80_000_000, 80_000_000);

    tvlData.push({
      date: dayStr,
      tvl_usd: Math.round(base + growth + noise),
    });
  }

  // Top protocols by activity
  const topProtocols = [
    { protocol: 'GMX', tx_count: 125000, volume_usd: 1_200_000_000 },
    { protocol: 'Uniswap', tx_count: 98000, volume_usd: 800_000_000 },
    { protocol: 'Aave', tx_count: 72000, volume_usd: 650_000_000 },
    { protocol: 'Camelot', tx_count: 65000, volume_usd: 420_000_000 },
    { protocol: 'Radiant', tx_count: 48000, volume_usd: 310_000_000 },
    { protocol: 'Pendle', tx_count: 42000, volume_usd: 280_000_000 },
    { protocol: 'SushiSwap', tx_count: 35000, volume_usd: 190_000_000 },
    { protocol: 'Stargate', tx_count: 28000, volume_usd: 150_000_000 },
    { protocol: 'Gains', tx_count: 22000, volume_usd: 130_000_000 },
    { protocol: 'Treasure', tx_count: 18000, volume_usd: 45_000_000 },
  ];

  // 30-day gas price history (avg gwei per day)
  const gasHistory = [];
  for (let i = 29; i >= 0; i--) {
    const date = new Date(now);
    date.setDate(date.getDate() - i);
    const dayStr = date.toISOString().slice(0, 10);

    const base = 0.1; // Arbitrum has very low gas
    const spike = Math.random() < 0.1 ? randomBetween(0.5, 2.0) : 0;
    const noise = randomBetween(-0.03, 0.08);

    gasHistory.push({
      date: dayStr,
      avg_gas_gwei: parseFloat((base + spike + noise).toFixed(3)),
    });
  }

  // 24h active users
  const activeUsers = 145000 + Math.floor(randomBetween(-5000, 10000));

  return {
    sparklineData,
    tvlData,
    topProtocols,
    gasHistory,
    activeUsers,
  };
}

// ---------------------------------------------------------------------------
// Reset
// ---------------------------------------------------------------------------

export function resetMockData() {
  blockNumber = 280000000;
  previousGas = 0.1;
  storyIndex = 0;
  mockEthPrice = 3200;
  mockEthPrevPrice = 3200;
}
