// EventDetector.js — detects special blockchain events from block data
// Thresholds calibrated for ARBITRUM (0.01-0.5 gwei gas, NOT Ethereum 10-100 gwei)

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

  // LARGE TRANSACTION EVENT (2-10 ETH, calibrated for Arbitrum)
  if (recentTxs && recentTxs.length > 0) {
    const largeTxs = recentTxs.filter(tx => {
      const v = parseFloat(tx.value);
      return v > 2 && v <= 10;
    });
    if (largeTxs.length > 0) {
      events.push({
        type: 'LARGE_TX',
        label: `Large Tx: ${largeTxs[0].value} ETH`,
        emoji: '\u{1F49B}',
        color: '#C9A84C',
        timestamp: Date.now(),
      });
    }
  }

  // GAS SPIKE EVENT (2x jump more meaningful on Arbitrum than 1.5x)
  if (previousBlock && currentBlock.gasPrice > previousBlock.gasPrice * 2) {
    events.push({
      type: 'GAS_SPIKE',
      label: `Gas Spike: ${Number(previousBlock.gasPrice).toFixed(3)}→${Number(currentBlock.gasPrice).toFixed(3)} gwei`,
      emoji: '\u26A1',
      color: '#E8871A',
      timestamp: Date.now(),
    });
  }

  // LIQUIDATION (Arbitrum: gas > 0.5 gwei AND high tx count = stress event)
  if (currentBlock.gasPrice > 0.5 && currentBlock.transactionCount > 100) {
    events.push({
      type: 'LIQUIDATION',
      label: 'Liquidation Event Detected',
      emoji: '\u{1F4A5}',
      color: '#7B2FBE',
      timestamp: Date.now(),
    });
  }

  // QUIET BLOCK (Arbitrum: < 3 txs is genuinely quiet)
  if (currentBlock.transactionCount < 3) {
    events.push({
      type: 'QUIET',
      label: 'Quiet Block \u2014 City rests',
      emoji: '\u{1F319}',
      color: '#4A90D9',
      timestamp: Date.now(),
    });
  }

  // SWAP SURGE — lots of swaps indicate DEX activity
  if (currentBlock.swapCount && currentBlock.swapCount > 20) {
    events.push({
      type: 'SWAP_SURGE',
      label: `DEX Surge: ${currentBlock.swapCount} swaps`,
      emoji: '\u{1F504}',
      color: '#12AAFF',
      timestamp: Date.now(),
    });
  }

  // BRIDGE ACTIVITY — cross-chain transfers
  if (currentBlock.bridgeCount && currentBlock.bridgeCount > 5) {
    events.push({
      type: 'BRIDGE_ACTIVE',
      label: `Bridge Active: ${currentBlock.bridgeCount} transfers`,
      emoji: '\u{1F309}',
      color: '#00D4AA',
      timestamp: Date.now(),
    });
  }

  return events;
}
