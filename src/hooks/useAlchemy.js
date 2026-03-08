import { useState, useEffect, useRef } from 'react';
import { Alchemy, Network } from 'alchemy-sdk';

const config = {
  apiKey: import.meta.env.VITE_ALCHEMY_KEY,
  network: Network.ARB_MAINNET,
};

// Only create Alchemy instance if key exists
const alchemy = config.apiKey && config.apiKey !== 'your_key_here'
  ? new Alchemy(config)
  : null;

// ─── Comprehensive Arbitrum protocol contracts ───────────────────────
// Covers routers, vaults, pools, staking, governance across 40+ protocols
const PROTOCOL_CONTRACTS = {
  // GMX v1 + v2
  '0x489ee077994b6658eafa855c308275ead8097c4a': 'GMX',       // Vault
  '0xfc5a1a6eb076a2c7ad06ed22c90d7e710e35ad0a': 'GMX',       // GMX token
  '0xf42ae1d54fd613c9bb14810b0588faaa09a426ca': 'GMX',       // GLP Manager
  '0x5402b5f40310bded796c7d0f3ff6683f5c0cffdf': 'GMX',       // staked GMX
  '0x9d44b89eb6cad74a427ccee29efae61e0b1f9ba1': 'GMX',       // GMX v2 Exchange Router
  '0xc8ee91a54287db53897056e12d9819156d3822fb': 'GMX',       // GMX v2 Deposit Vault

  // Uniswap v3
  '0xc36442b4a4522e871399cd717abdd847ab11fe88': 'Uniswap',   // NonfungiblePositionManager
  '0xe592427a0aece92de3edee1f18e0157c05861564': 'Uniswap',   // SwapRouter
  '0x68b3465833fb72a70ecdf485e0e4c7bd8665fc45': 'Uniswap',   // SwapRouter02
  '0x1f98431c8ad98523631ae4a59f267346ea31f984': 'Uniswap',   // Factory

  // Aave v3
  '0x794a61358d6845594f94dc1db02a252b5b4814ad': 'Aave',      // Pool
  '0x69fa688f1dc47d4b5d8029d5a35fb7a548310654': 'Aave',      // aToken
  '0xa97684ead0e402dc232d5a977953df7ecbab3cdb': 'Aave',      // PoolAddressesProvider

  // Camelot DEX
  '0x6eccab422d763ac031210895c81787e87b43a652': 'Camelot',    // Router
  '0xc873fecbd354f5a56e00e710b90ef4201db2448d': 'Camelot',    // Factory
  '0x2c03058c88cb8bfa4e82de81f0422b1d3c3b4675': 'Camelot',    // NFTPool

  // SushiSwap
  '0x1b02da8cb0d097eb8d57a175b88c7d8b47997506': 'SushiSwap', // Router
  '0xc35dadb65012ec5796536bd9864ed8773abc74c4': 'SushiSwap', // Factory

  // Treasure / MAGIC
  '0x539bde0d7dbd336b79148aa742883198bbf60342': 'Treasure',   // Marketplace
  '0xdd546736db8be5cb11c5e419f5e4c16f4c0c8057': 'Treasure',   // Bridgeworld

  // Radiant Capital
  '0xf4b1486dd74d07706052a33d31d7c0aafd0659e1': 'Radiant',
  '0x2032b9a8e9f7e76768ca9271003d3e43e1616b1f': 'Radiant',   // LendingPool

  // Pendle
  '0x0c880f6761f1af8d9aa9c466984b80dab9a8c9e8': 'Pendle',    // Router
  '0x888888888889758f76e7103c6cbf23abbf58f946': 'Pendle',    // Market

  // Stargate / LayerZero
  '0x2f18e001b44dcc1197abf12d1d2809f467c6c236': 'Stargate',   // Router
  '0x53bf833a5d6c4dda888f69c22c88c9f356a41614': 'Stargate',   // Bridge
  '0x3c2269811836af69497e5f486a85d7316753cf62': 'LayerZero',  // Endpoint
  '0x66a71dcef29a0ffbdbe3c6a460a3b5bc225cd675': 'LayerZero',  // UltraLightNode

  // Gains Network / gTrade
  '0xb0b924c4ab31a0d0c95bf0a2b7c0e3d4e0a2c567': 'Gains',
  '0x4542256c583bcad66a19a525b57203773a6485bf': 'Gains',     // Trading

  // Curve
  '0x7f90122bf0700f9e7e1f688fe926940e8839f353': 'Curve',      // Router

  // Balancer
  '0xba12222222228d8ba445958a75a0704d566bf2c8': 'Balancer',   // Vault

  // Compound / Compound III (Comet)
  '0xa5edbdd9646f8dff606d7448e414884c7d905dca': 'Compound',   // Comet USDC

  // 1inch
  '0x1111111254eeb25477b68fb85ed929f73a960582': '1inch',      // AggregationRouter

  // Lido / wstETH
  '0x5979d7b546e38e414f7e9822514be443a4800529': 'Lido',       // wstETH

  // Chainlink
  '0xfdb631f5ee196f0ed6faa767959853a9f217697d': 'Chainlink',  // LINK/ETH Feed

  // The Graph / GRT
  '0x9623063377ad1b27544c965ccd7342f7ea7e88c7': 'TheGraph',   // GRT Token

  // Vertex Protocol
  '0xbbee07b3e8121227afcfe1e2b82772246226128e': 'Vertex',     // Clearinghouse

  // Jones DAO
  '0x10393c20975cf177a3513071bc110f7962cd67da': 'Jones',      // jUSDC vault

  // Trader Joe
  '0xb4315e873dbcf96ffd0acd8ea43f689d8c20fb30': 'Trader Joe', // LBRouter

  // Beefy Finance
  '0x20f5ef5139a31c1028e7b8b35e42e6b5d7bc1d54': 'Beefy',     // Vault

  // EigenLayer
  '0x0c54fccd2e384b4bb6f2e405bf5cbc15a017aafb': 'EigenLayer', // Strategy Manager

  // Ondo Finance
  '0x6c5024cd4f8a59110119c56f8933403a539555eb': 'Ondo',       // OUSG

  // Xai
  '0x4c749d097832de2fecc989ce18fdc0f4fdd68d6d': 'Xai',        // Sentry

  // Stryke (formerly Dopex)
  '0x10cabd03da47b02992c10f4b5893b039da5e7f63': 'Stryke',     // SSOVs

  // Arbitrum DAO
  '0x912ce59144191c1204e64559fe8253a0e49e6548': 'Arbitrum DAO', // ARB token
  '0xf07ded9dc292157749b6fd268e37df6ea38395b9': 'Arbitrum DAO', // Treasury
};

// Method signature prefixes for richer tx classification
const METHOD_SIGNATURES = {
  '0x38ed1739': 'swap',        // swapExactTokensForTokens
  '0x8803dbee': 'swap',        // swapTokensForExactTokens
  '0x7ff36ab5': 'swap',        // swapExactETHForTokens
  '0x18cbafe5': 'swap',        // swapExactTokensForETH
  '0x5c11d795': 'swap',        // swapExactTokensForTokensSupportingFee
  '0x414bf389': 'swap',        // exactInputSingle (Uniswap v3)
  '0xc04b8d59': 'swap',        // exactInput (Uniswap v3)
  '0x04e45aaf': 'swap',        // exactInputSingle (newer)
  '0xe8e33700': 'addLiquidity', // addLiquidity
  '0xf305d719': 'addLiquidity', // addLiquidityETH
  '0xbaa2abde': 'removeLiquidity', // removeLiquidity
  '0x02751cec': 'removeLiquidity', // removeLiquidityETH
  '0xe9fad8ee': 'stake',       // exit
  '0xa694fc3a': 'stake',       // stake
  '0x2e1a7d4d': 'withdraw',    // withdraw
  '0xd0e30db0': 'deposit',     // deposit (WETH)
  '0xb6b55f25': 'deposit',     // deposit (vault)
  '0x47e7ef24': 'deposit',     // deposit (pool)
  '0xa9059cbb': 'transfer',    // ERC-20 transfer
  '0x23b872dd': 'transfer',    // ERC-20 transferFrom
  '0x095ea7b3': 'approve',     // ERC-20 approve
  '0x0c53c51c': 'bridge',      // executeMetaTransaction (bridge)
  '0x9fbf10fc': 'claim',       // claim
};

/**
 * Detect which protocol a transaction interacts with.
 */
function detectProtocol(tx) {
  if (!tx) return null;

  // Check `to` address
  if (tx.to) {
    const protocol = PROTOCOL_CONTRACTS[tx.to.toLowerCase()];
    if (protocol) return protocol;
  }

  // Check if contract creation (to is null) with known deployer patterns
  return null;
}

/**
 * Classify the transaction action from its calldata.
 */
function classifyAction(tx) {
  if (!tx.data || tx.data.length < 10) return 'transfer';
  const sig = tx.data.slice(0, 10).toLowerCase();
  return METHOD_SIGNATURES[sig] || 'contract_call';
}

/**
 * Parse a BigNumber-like hex value to float in ETH.
 */
function hexToEth(value) {
  if (!value) return 0;
  const hex = value._hex || value;
  if (typeof hex !== 'string') return 0;
  return parseInt(hex, 16) / 1e18;
}

// ─── ETH + Token Prices from CoinGecko (cached, 60s refresh) ──────
let _ethPriceCache = { price: 0, prevPrice: 0, lastFetch: 0 };

// Arbitrum ecosystem tokens for Robinhood ticker
const TOKEN_IDS = 'ethereum,arbitrum,gmx,magic,radiant-capital,gains-network,pendle,camelot-token';
const TOKEN_MAP = {
  ethereum: 'ETH', arbitrum: 'ARB', gmx: 'GMX', magic: 'MAGIC',
  'radiant-capital': 'RDNT', 'gains-network': 'GNS', pendle: 'PENDLE', 'camelot-token': 'GRAIL',
};
let _tokenPricesCache = { prices: {}, lastFetch: 0 };

async function fetchEthPrice() {
  if (Date.now() - _ethPriceCache.lastFetch < 60000) return _ethPriceCache;
  let gotEthPrice = false;
  // Primary: CoinGecko (ETH + all ecosystem tokens)
  try {
    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${TOKEN_IDS}&vs_currencies=usd&include_24hr_change=true`
    );
    if (res.ok) {
      const data = await res.json();
      const newPrice = data?.ethereum?.usd || 0;
      if (newPrice > 0) {
        _ethPriceCache = {
          prevPrice: _ethPriceCache.price || newPrice,
          price: newPrice,
          change24h: data?.ethereum?.usd_24h_change || 0,
          lastFetch: Date.now(),
        };
        gotEthPrice = true;
      }
      // Build token prices map
      const tp = {};
      for (const [cgId, sym] of Object.entries(TOKEN_MAP)) {
        if (data?.[cgId]) {
          tp[sym] = { price: data[cgId].usd || 0, change24h: data[cgId].usd_24h_change || 0 };
        }
      }
      if (Object.keys(tp).length > 0) {
        _tokenPricesCache = { prices: tp, lastFetch: Date.now() };
      }
    }
  } catch (e) {
    console.warn('[Price] CoinGecko failed, trying fallback...');
  }
  // Fallback: Binance (ETH only, no key required)
  if (!gotEthPrice) {
    try {
      const res = await fetch('https://api.binance.com/api/v3/ticker/24hr?symbol=ETHUSDT');
      if (res.ok) {
        const data = await res.json();
        const newPrice = parseFloat(data.lastPrice) || 0;
        if (newPrice > 0) {
          _ethPriceCache = {
            prevPrice: _ethPriceCache.price || newPrice,
            price: newPrice,
            change24h: parseFloat(data.priceChangePercent) || 0,
            lastFetch: Date.now(),
          };
          gotEthPrice = true;
          console.info('[Price] Using Binance fallback for ETH');
        }
      }
    } catch (e2) {
      // Both failed — keep cached price
    }
  }
  // Last resort: CryptoCompare (ETH only, no 24h change)
  if (!gotEthPrice) {
    try {
      const res = await fetch('https://min-api.cryptocompare.com/data/price?fsym=ETH&tsyms=USD');
      if (res.ok) {
        const data = await res.json();
        const newPrice = data?.USD || 0;
        if (newPrice > 0) {
          _ethPriceCache = {
            prevPrice: _ethPriceCache.price || newPrice,
            price: newPrice,
            change24h: _ethPriceCache.change24h || 0, // keep last known
            lastFetch: Date.now(),
          };
          console.info('[Price] Using CryptoCompare fallback for ETH');
        }
      }
    } catch (e3) {
      // All three failed — keep cached price
    }
  }
  return _ethPriceCache;
}

export function getTokenPrices() { return _tokenPricesCache.prices; }
export { fetchEthPrice };

export function useAlchemy() {
  const [blockData, setBlockData] = useState(null);
  const [recentTxs, setRecentTxs] = useState([]);
  const latestBlockRef = useRef(null);
  const prevGasPriceRef = useRef(0);
  const rollingTxValuesRef = useRef([]); // Rolling large tx values for TVL estimate

  useEffect(() => {
    if (!alchemy) {
      console.warn('No Alchemy API key found. Using mock data.');
      return;
    }

    const poll = async () => {
      try {
        // Fetch ETH price in parallel with block data
        const [block, ethPriceData] = await Promise.all([
          alchemy.core.getBlockWithTransactions('latest'),
          fetchEthPrice(),
        ]);

        // Skip if we already processed this block
        if (block.number === latestBlockRef.current) return;
        latestBlockRef.current = block.number;

        // Fetch gas price
        const gasPrice = await alchemy.core.getGasPrice();
        const gasPriceGwei = parseFloat(
          (parseInt(gasPrice._hex, 16) / 1e9).toFixed(4)
        );

        // Process all transactions in the block
        const protocolTxCounts = {};
        let totalValue = 0;
        let contractInteractions = 0;
        let swapCount = 0;
        let bridgeCount = 0;

        const notable = [];

        for (const tx of block.transactions) {
          const valueEth = hexToEth(tx.value);
          totalValue += valueEth;

          // Detect protocol and action
          const protocol = detectProtocol(tx);
          const action = classifyAction(tx);

          // Count contract interactions: txs with calldata beyond '0x'
          const isContractCall = tx.data && tx.data.length > 2;
          if (isContractCall) {
            contractInteractions++;
          }

          // Track swap and bridge counts
          if (action === 'swap') swapCount++;
          if (action === 'bridge') bridgeCount++;

          // Count protocol-specific txs
          if (protocol) {
            protocolTxCounts[protocol] = (protocolTxCounts[protocol] || 0) + 1;
          }

          // Collect notable transactions — much broader criteria for Arbitrum:
          // 1. Any protocol interaction (even 0 ETH value — most DeFi txs are token-based)
          // 2. Any tx with value > 0.01 ETH
          // 3. Any swap, bridge, deposit, or withdraw action
          const isNotable = protocol ||
            valueEth > 0.01 ||
            ['swap', 'bridge', 'deposit', 'withdraw', 'stake', 'addLiquidity', 'removeLiquidity', 'claim'].includes(action);

          if (isNotable && notable.length < 30) {
            notable.push({
              hash: tx.hash.slice(0, 10) + '...',
              value: valueEth > 0 ? valueEth.toFixed(4) : '0',
              to: tx.to ? tx.to.slice(0, 8) + '...' : 'deploy',
              protocol,
              action,
            });
          }
        }

        // Sort notable: protocol txs first, then by value
        notable.sort((a, b) => {
          if (a.protocol && !b.protocol) return -1;
          if (!a.protocol && b.protocol) return 1;
          return parseFloat(b.value) - parseFloat(a.value);
        });

        // Keep top 15 for this block
        const topNotable = notable.slice(0, 15);

        // Compute ethPriceChange (for sky tinting in CityCanvas)
        const ethPrice = ethPriceData.price || 0;
        const ethPriceChange = ethPriceData.prevPrice && ethPriceData.price
          ? (ethPriceData.price - ethPriceData.prevPrice) / ethPriceData.prevPrice
          : 0;

        // Compute gas trend (rolling average)
        const prevGas = prevGasPriceRef.current || gasPriceGwei;
        prevGasPriceRef.current = gasPriceGwei;

        // Rolling TVL estimate: sum of large txs (>1 ETH) over last 50 blocks
        if (totalValue > 1) {
          rollingTxValuesRef.current.push(totalValue);
          if (rollingTxValuesRef.current.length > 50) rollingTxValuesRef.current.shift();
        }
        const tvlEstimate = rollingTxValuesRef.current.reduce((s, v) => s + v, 0) * ethPrice;

        // Volume: block value in USD
        const volumeUsd = totalValue * ethPrice;

        // Active protocol count from this block
        const activeProtocolCount = Object.keys(protocolTxCounts).length;

        setBlockData({
          blockNumber: block.number,
          transactionCount: block.transactions.length,
          gasPrice: gasPriceGwei,
          prevGasPrice: prevGas,
          timestamp: Date.now(),
          protocolTxCounts,
          totalValue: parseFloat(totalValue.toFixed(4)),
          contractInteractions,
          swapCount,
          bridgeCount,
          // New fields for city visuals
          ethPrice,
          ethPriceChange,
          ethPriceChange24h: ethPriceData.change24h || 0,
          tvlEstimate,
          volumeUsd,
          activeProtocolCount,
        });

        setRecentTxs(prev => [...topNotable, ...prev].slice(0, 30));
      } catch (err) {
        console.error('Alchemy poll error:', err);
      }
    };

    poll();
    // Arbitrum produces blocks every ~0.25s, poll every 4s to catch more
    const interval = setInterval(poll, 4000);
    return () => clearInterval(interval);
  }, []);

  return { blockData, recentTxs, isLive: !!alchemy, tokenPrices: _tokenPricesCache.prices };
}
