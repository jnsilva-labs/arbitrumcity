// EventDetector.js — detects special blockchain events from block data

export function detectEvents(currentBlock, previousBlock, recentTxs) {
  const events = [];

  // WHALE ALERT — massive transactions (>20 ETH on Arbitrum is a whale)
  if (recentTxs && recentTxs.length > 0) {
    const whaleTxs = recentTxs.filter(tx => parseFloat(tx.value) > 20);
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

  // LARGE TRANSACTION EVENT (5-20 ETH, calibrated for Arbitrum)
  if (recentTxs && recentTxs.length > 0) {
    const largeTxs = recentTxs.filter(tx => {
      const v = parseFloat(tx.value);
      return v > 5 && v <= 20;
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

  // GAS SPIKE EVENT
  if (previousBlock && currentBlock.gasPrice > previousBlock.gasPrice * 1.5) {
    events.push({
      type: 'GAS_SPIKE',
      label: `Gas Spike: ${Number(previousBlock.gasPrice).toFixed(1)}→${Number(currentBlock.gasPrice).toFixed(1)} gwei`,
      emoji: '\u26A1',
      color: '#E8871A',
      timestamp: Date.now(),
    });
  }

  // SIMULATED LIQUIDATION (high gas + high volume = stress event)
  if (currentBlock.gasPrice > 80 && currentBlock.transactionCount > 300) {
    events.push({
      type: 'LIQUIDATION',
      label: 'Liquidation Event Detected',
      emoji: '\u{1F4A5}',
      color: '#7B2FBE',
      timestamp: Date.now(),
    });
  }

  // QUIET BLOCK
  if (currentBlock.transactionCount < 5) {
    events.push({
      type: 'QUIET',
      label: 'Quiet Block \u2014 City rests',
      emoji: '\u{1F319}',
      color: '#4A90D9',
      timestamp: Date.now(),
    });
  }

  return events;
}
