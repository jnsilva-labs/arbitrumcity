// EventDetector.js — detects special blockchain events from block data
// Thresholds calibrated for ARBITRUM (0.01-0.5 gwei gas, NOT Ethereum 10-100 gwei)
// Tuned to generate FREQUENT events — the city should always feel alive

export function detectEvents(currentBlock, previousBlock, recentTxs) {
  const events = [];

  // WHALE ALERT — massive transactions (>10 ETH on Arbitrum is a whale)
  if (recentTxs && recentTxs.length > 0) {
    const whaleTxs = recentTxs.filter(tx => parseFloat(tx.value) > 10);
    if (whaleTxs.length > 0) {
      events.push({
        type: 'WHALE_ALERT',
        label: `WHALE: ${whaleTxs[0].value} ETH`,
        emoji: '\u{1F40B}',
        color: '#FFD700',
        timestamp: Date.now(),
        value: parseFloat(whaleTxs[0].value),
      });
    }
  }

  // LARGE TRANSACTION EVENT (0.5-10 ETH — lowered threshold for more activity)
  if (recentTxs && recentTxs.length > 0) {
    const largeTxs = recentTxs.filter(tx => {
      const v = parseFloat(tx.value);
      return v > 0.5 && v <= 10;
    });
    if (largeTxs.length > 0) {
      events.push({
        type: 'LARGE_TX',
        label: `Large Tx: ${Number(largeTxs[0].value).toFixed(2)} ETH`,
        emoji: '\u{1F49B}',
        color: '#C9A84C',
        timestamp: Date.now(),
      });
    }
  }

  // GAS SPIKE EVENT (1.3x jump — more sensitive for Arbitrum low-gas environment)
  if (previousBlock && currentBlock.gasPrice > previousBlock.gasPrice * 1.3 && currentBlock.gasPrice > 0.015) {
    events.push({
      type: 'GAS_SPIKE',
      label: `Gas Spike: ${Number(previousBlock.gasPrice).toFixed(3)}\u2192${Number(currentBlock.gasPrice).toFixed(3)} gwei`,
      emoji: '\u26A1',
      color: '#E8871A',
      timestamp: Date.now(),
    });
  }

  // LIQUIDATION (Arbitrum: gas > 0.15 gwei AND high tx count = stress event)
  if (currentBlock.gasPrice > 0.15 && currentBlock.transactionCount > 40) {
    events.push({
      type: 'LIQUIDATION',
      label: 'Liquidation Event Detected',
      emoji: '\u{1F4A5}',
      color: '#7B2FBE',
      timestamp: Date.now(),
    });
  }

  // HIGH ACTIVITY — lots of txs in one block (lowered from 50 to 15)
  if (currentBlock.transactionCount > 15) {
    events.push({
      type: 'PROTOCOL',
      label: `Block Surge: ${currentBlock.transactionCount} txs`,
      emoji: '\u{1F680}',
      color: '#27AE60',
      timestamp: Date.now(),
    });
  }

  // SWAP SURGE — DEX activity (lowered from 8 to 2)
  if (currentBlock.swapCount && currentBlock.swapCount > 2) {
    events.push({
      type: 'SWAP_SURGE',
      label: `DEX Surge: ${currentBlock.swapCount} swaps`,
      emoji: '\u{1F504}',
      color: '#12AAFF',
      timestamp: Date.now(),
    });
  }

  // BRIDGE ACTIVITY — cross-chain transfers (lowered from 2 to 1)
  if (currentBlock.bridgeCount && currentBlock.bridgeCount >= 1) {
    events.push({
      type: 'BRIDGE_ACTIVE',
      label: `Bridge Active: ${currentBlock.bridgeCount} transfers`,
      emoji: '\u{1F309}',
      color: '#00D4AA',
      timestamp: Date.now(),
    });
  }

  // CONTRACT INTERACTIONS — smart contract calls (lowered from 30 to 8)
  if (currentBlock.contractInteractions && currentBlock.contractInteractions > 8) {
    events.push({
      type: 'PROTOCOL',
      label: `Smart Contracts: ${currentBlock.contractInteractions} calls`,
      emoji: '\u{1F4DC}',
      color: '#9400D3',
      timestamp: Date.now(),
    });
  }

  // ACTIVE PROTOCOLS — multiple protocols seeing traffic (lowered from 3 to 1)
  if (currentBlock.activeProtocolCount && currentBlock.activeProtocolCount > 1) {
    events.push({
      type: 'MILESTONE',
      label: `${currentBlock.activeProtocolCount} protocols active`,
      emoji: '\u{1F3D7}',
      color: '#00D4AA',
      timestamp: Date.now(),
    });
  }

  // VOLUME — significant ETH volume in block (lowered from 5 to 0.5 ETH)
  if (currentBlock.totalValue && currentBlock.totalValue > 0.5) {
    events.push({
      type: 'LARGE_TX',
      label: `Block Volume: ${Number(currentBlock.totalValue).toFixed(2)} ETH`,
      emoji: '\u{1F4B0}',
      color: '#C9A84C',
      timestamp: Date.now(),
    });
  }

  // GUARANTEED HEARTBEAT — every block generates at least one event
  // If no events triggered, create a network health indicator
  if (events.length === 0) {
    const txCount = currentBlock.transactionCount || 0;
    const gasStr = currentBlock.gasPrice ? currentBlock.gasPrice.toFixed(3) : '?';
    events.push({
      type: 'PROTOCOL',
      label: `Network Pulse: ${txCount} txs @ ${gasStr} gwei`,
      emoji: '\u{1F4A1}',
      color: '#12AAFF',
      timestamp: Date.now(),
    });
  }

  return events;
}
