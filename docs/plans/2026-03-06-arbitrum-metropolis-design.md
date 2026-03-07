# Arbitrum Metropolis — Design Document
**Date:** 2026-03-06
**Goal:** Win the Alchemy + Dune hackathon with a massive, living, breathing isometric pixel art city visualizing the entire Arbitrum ecosystem in real-time.

## Vision
A sprawling cyberpunk isometric city where 80+ real Arbitrum protocols each have a unique pixel-art building. The city pulses with real-time blockchain data: pedestrians represent active wallets, vehicles represent cross-protocol interactions, weather reflects gas conditions, and every transaction is visible as light, movement, or particles.

## Grid & Layout
- **Grid:** 50 columns × 40 rows (2,000 cells)
- **Tile size:** 64px × 32px (isometric)
- **10 Neighborhoods** with distinct visual themes

| Neighborhood | Bounds | Protocols | Color Theme |
|---|---|---|---|
| DeFi Financial District | 0-9, 0-9 | Uniswap, Camelot, SushiSwap, Curve, Balancer, Trader Joe, Ramses, PancakeSwap | Pink/Blue neon |
| Lending Quarter | 10-19, 0-9 | Aave, Compound, Radiant, Morpho, Silo, Dolomite, Euler | Purple vaults |
| Derivatives Row | 20-29, 0-9 | GMX, Gains, Vertex, Vela, MUX, HMX, Synthetix, Orderly | Electric blue |
| Options Alley | 30-39, 0-9 | Stryke, Premia, Jones DAO, Y2K, Lyra, Rysk | Dark crimson |
| Yield Gardens | 0-12, 10-19 | Pendle, Beefy, Yearn, Convex, Plutus, Aura, Harvest | Green/Gold |
| Bridge District | 13-24, 10-19 | Stargate, LayerZero, Hop, Across, Synapse, Wormhole, Celer, Axelar | Cyan portals |
| NFT & Gaming Zone | 25-39, 10-19 | Treasure, Pirate Nation, Xai, Sanko, Magic Eden, Smol Brains, GAM3S | Arcade neon |
| Infrastructure Hub | 40-49, 0-19 | Chainlink, The Graph, Livepeer, Orbit, Safe, Forta, Pyth | Steel/Industrial |
| RWA Boulevard | 0-24, 20-29 | Ondo, Spiko, BUIDL, OpenEden, Centrifuge, Maple, Frax | Corporate gold |
| Governance Plaza | 25-49, 20-29 | Arbitrum DAO, Tally, Snapshot, Galxe, Layer3, Sperax | ARB blue civic |
| Staking Heights | 0-24, 30-39 | Lido, Rocket Pool, Ether.fi, Renzo, Kelp, EigenLayer, KernelDAO | Ocean blue |
| Aggregator Strip | 25-49, 30-39 | 1inch, Paraswap, Odos, KyberSwap, OpenOcean, Bebop | Rainbow neon |

## Protocol Buildings (80+)
Each protocol gets a unique PixelLab-generated 64px isometric sprite with:
- Themed architecture matching the protocol's function
- Distinct neon color matching the protocol's brand
- Floating name label above the building
- Window lights driven by real-time activity

## Animation Systems

### 1. Pedestrians
- Tiny pixel people (8px) walking on roads between buildings
- Density proportional to Dune daily-active-users data
- Different colored pedestrians per neighborhood
- Simple 4-frame walk animation

### 2. Vehicle Traffic
- Small vehicles moving along road grid
- Speed proportional to current chain TPS
- More vehicles = higher chain activity

### 3. Window Lights
- Individual windows on each building flicker on/off
- More lit windows = more protocol activity
- Creates ambient "city at night" shimmer effect

### 4. Whale Alerts
- Golden particle explosion when >10 ETH tx detected
- Camera auto-pans to the relevant protocol building
- Protocol name flies across screen
- Sound effect (optional)

### 5. Gas Weather
- Low gas (<20 gwei): Clear starry sky
- Medium gas (20-50): Drifting cloud particles
- High gas (50-100): Rain particles falling
- Gas spike (>100): Lightning flash + thunder

### 6. Bridge Beams
- Visible light beams from Bridge District buildings to sky
- Intensity driven by cross-chain bridge volume

### 7. Day/Night Cycle
- Gradual palette shift tied to real UTC time
- Night: Full neon glow, lit windows prominent
- Day: Cleaner colors, less neon

### 8. Construction Zones
- Empty lots near active protocols show cranes/scaffolding
- New buildings "grow" up with construction animation

### 9. Neon Billboards
- Special buildings showing live stats
- "420M TVL", "12K Users", protocol rankings

## Data Integration

### Alchemy (Real-time, every 12s)
- Live block streaming
- 50+ known contract addresses for protocol detection
- Function signature decoding: swap, lend, bridge, mint, stake
- Gas price tracking for weather system
- Notable transactions for whale alerts

### Dune (Analytics, every 5min)
- TVL per protocol → building HEIGHT
- 24h active users → pedestrian DENSITY
- 30-day tx volume per protocol → window BRIGHTNESS
- Gas history → weather patterns
- Top protocol rankings → billboard displays
- Bridge volume → bridge beam intensity

## NFT Screenshot Minting
- User can capture screenshot of city (full or cropped region)
- Canvas-to-PNG export
- Mint as NFT on Arbitrum using simple ERC-721 contract
- Metadata includes: timestamp, block number, active protocols, city stats
- "Snapshot of Arbitrum at Block #X" concept

## PixelLab Asset Budget (~300 generations)
- 80+ unique protocol buildings
- 20 generic filler buildings (residential, shops, parks)
- 8 pedestrian sprites (4-direction walk cycles)
- 6 vehicle sprites
- 10 road/path tiles
- 15 decoration tiles (trees, benches, streetlights, fountains)
- 5 special landmarks (Arbitrum HQ, DAO Capitol)
- 5 weather effect sprites

## Tech Stack
- Vite + React + p5.js + Tailwind CSS v4
- Alchemy SDK for real-time Arbitrum data
- Dune Analytics API for historical/aggregate data
- PixelLab for AI pixel art generation
- Smart contract for NFT minting (Solidity + ethers.js)
