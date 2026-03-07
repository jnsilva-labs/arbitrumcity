# Napkin

## Corrections
| Date | Source | What Went Wrong | What To Do Instead |
|------|--------|----------------|-------------------|
| 2026-03-06 | self | PixelLab characters from previous session expired/inaccessible | PixelLab assets may not persist across sessions — download sprites immediately after generation |
| 2026-03-06 | self | Hooks order error after HMR with rewritten App.jsx | Full page reload fixes stale HMR state — not a real bug |
| 2026-03-06 | self | getCityStats returned neighborhood IDs but StatsPanel expected names | Always check consumer expectations when changing data shape |

## User Preferences
- Wants HIGHEST quality pixel art — reference eBoy, Waneella, Fool style
- Upgraded to PixelLab medium artist tier
- Building for hackathon — Alchemy and Dune are judges
- Prefers parallel agent execution for speed

## Patterns That Work
- worldToScreen() for camera-independent world-space coords
- Ref bridge pattern for p5.js ↔ React state sync
- Build verification via `npm run build` catches import/export mismatches fast

## Patterns That Don't Work
- isoToScreen() with camera pan — needs canvas dimensions, breaks in translate() context
- Relying on PixelLab character persistence across sessions

## Domain Notes
- Stack: Vite + React + p5.js + Tailwind CSS v4
- Grid: 30x24 with 5 neighborhoods, 20 protocol buildings
- Arbitrum brand: Navy #213147, Blue #12AAFF, Orange #E57310
- PixelLab MCP is a built-in Claude Desktop integration, not in claude_desktop_config.json
