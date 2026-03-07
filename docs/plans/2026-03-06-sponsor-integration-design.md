# Sponsor Integration Design — "City Infrastructure"
**Date:** 2026-03-06
**Goal:** Prominently integrate all 6 hackathon sponsors into Arbitrum City so judges see their products as essential city infrastructure.

## Sponsors
| Sponsor | Role in City | Visual Feature |
|---|---|---|
| Alchemy | Power Grid | Energy pulse lines on each block, "Powered by Alchemy" in DataPanel |
| Dune | Observatory | Analytics tower landmark, stats panel branded "City Analytics by Dune" |
| Robinhood Chain | Financial Gateway | Stock exchange landmark in RWA Boulevard, scrolling stock ticker hologram |
| Fhenix | Encrypted Quarter | Privacy vault landmark, encrypted shield dome, glitch/shimmer FX, purple particles |
| LayerZero | Bridge Network | Central transit hub, bridge beam effects attributed to LayerZero |
| GMX | Trading Floor | Largest derivatives building, live perp price feeds on building |

## 1. Alchemy — "The Power Grid"
- **Alchemy Power Station** landmark at city center
- Visible energy pulse lines flowing outward to buildings on each new block
- Header: `REAL-TIME DATA: Powered by Alchemy`
- DataPanel branded as "Alchemy Live Feed"
- Brief Alchemy flash on each block update

## 2. Dune — "The Observatory"
- **Dune Analytics Observatory** landmark — giant telescope/data tower
- All analytics (TVL, users, volume) attributed to Dune in StatsPanel
- Neon billboards across city show Dune-powered stats
- StatsPanel header: "City Analytics by Dune"
- Sparkline and top protocols section credit Dune

## 3. Robinhood Chain — "The Financial Gateway"
- **Robinhood Chain Exchange** — massive stock exchange anchoring RWA Boulevard
- Scrolling stock ticker hologram: AAPL, NVDA, MSFT, AMZN prices
- Visualized as connected elevated platform (Arbitrum Orbit L2)
- Golden/green brand color theme
- Highest RWA district activity = "Robinhood Chain activity"

## 4. Fhenix — "The Encrypted Quarter"
- **Fhenix Privacy Vault** landmark with encrypted shield dome
- Buildings nearby have glitch/shimmer overlay (encrypted computation)
- Purple/violet brand color theme
- Floating encrypted data particles (Matrix-rain style, purple)
- Represents the privacy layer protecting the city

## 5. LayerZero — "The Bridge Network"
- Existing LayerZero building promoted to central transit hub
- All bridge beam effects (light beams to sky) attributed to LayerZero
- Cross-chain tx detected → bridge beams pulse with "LayerZero" label
- Bridge District subtitled "LayerZero Bridge Network"

## 6. GMX — "The Trading Floor"
- Largest derivatives building with live perp price feeds (BTC/USD, ETH/USD)
- High-frequency trading particle effects on volume spikes
- Derivatives Row subtitled "GMX Trading District"

## 7. Sponsor Bar (UI)
- Bottom of screen: `Powered by: Alchemy | Dune | LayerZero | GMX | Robinhood Chain | Fhenix`

## PixelLab Assets Needed
- 1x Alchemy Power Station (landmark, energy/lightning theme)
- 1x Dune Observatory (landmark, telescope/data tower)
- 1x Robinhood Chain Exchange (landmark, stock exchange, golden/green)
- 1x Fhenix Privacy Vault (landmark, encrypted/purple/shield)
- LayerZero and GMX already have sprites

## Implementation Priority
1. Add Robinhood Chain and Fhenix as new neighborhoods/landmarks in CityEngine
2. Generate 4 sponsor landmark sprites via PixelLab
3. Add sponsor branding to DataPanel and StatsPanel
4. Add sponsor bar to bottom of screen
5. Add visual effects (energy pulses, bridge beams, encrypted particles, stock tickers)
