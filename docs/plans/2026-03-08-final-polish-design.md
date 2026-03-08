# Final Polish Design — Arbitrum City

**Date:** 2026-03-08  **Deadline:** 2026-03-09

## 1. NFT HUD Overlay (Canvas-Drawn)
Draw HUD data directly on p5 canvas (screen space, after pop()) so captureBlob() includes it in minted NFT. Compact version of all 4 corners.

## 2. Robinhood Real Token Prices
Extend CoinGecko fetch for ARB/GMX/MAGIC/RDNT/GNS/PENDLE/GRAIL. Pass tokenPrices to CityCanvas.

## 3. Fhenix Fog Effect
Ground-level purple fog particles around Fhenix building. 10-14 drifting ellipses, low alpha.

## 4. Weather: 3-Hour Block Epoch
weatherEpoch = floor(blockNumber / 43200). Hash epoch for base state. Storm triggers from gas/volume spikes.

## 5. Conservative Fillers
MAX_FILLERS 150→200. Sparsity check: only where no building within 3-cell radius.

## 6. Data-Driven Visuals
walletGrowth→pedestrian rate, dexVolume→district glow, nftVolume→neon, TVL→brightness.

## 7. Whale Effects
Verify EventDetector→App→CityCanvas flow. Gold particles + shockwave on >10 ETH txs.
