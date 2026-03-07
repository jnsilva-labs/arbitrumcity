# Building Size Overhaul Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make protocol buildings visually dominant with consistent normalized heights, slash fillers, and fill freed space with urban life details.

**Architecture:** Replace spriteScale-based rendering with targetHeight normalization so every building in a tier renders at the same pixel height regardless of source sprite dimensions. Replace TVL-based scoring with precomputed rank-based tier assignment. Slash fillers from 3000→300, remove Phase 4 infill entirely, expand street furniture into freed space.

**Tech Stack:** Vite + React 18 + p5.js v2 (CityEngine.js for data, CityCanvas.jsx for rendering)

---

### Task 1: Update SIZE_TIERS with targetHeight

**Files:**
- Modify: `src/city/CityEngine.js:75-81`

**Step 1: Replace SIZE_TIERS definition**

Find at line 75:
```javascript
export const SIZE_TIERS = {
  tiny:       { spriteScale: 0.5,  gridFootprint: [1, 1], minScore: 0 },
  medium:     { spriteScale: 1.0,  gridFootprint: [1, 1], minScore: 0.10 },
  large:      { spriteScale: 1.8,  gridFootprint: [1, 1], minScore: 0.30 },
  skyscraper: { spriteScale: 2.8,  gridFootprint: [2, 2], minScore: 0.50 },
  mega:       { spriteScale: 4.0,  gridFootprint: [2, 2], minScore: 0.85 },
};
```

Replace with:
```javascript
export const SIZE_TIERS = {
  tiny:       { targetHeight: 32,  spriteScale: 1.0,  gridFootprint: [1, 1] },
  medium:     { targetHeight: 64,  spriteScale: 2.0,  gridFootprint: [1, 1] },
  large:      { targetHeight: 96,  spriteScale: 3.0,  gridFootprint: [1, 1] },
  skyscraper: { targetHeight: 160, spriteScale: 5.0,  gridFootprint: [2, 2] },
  mega:       { targetHeight: 256, spriteScale: 8.0,  gridFootprint: [3, 3] },
};
```

Key changes:
- `targetHeight` is the new canonical size — every building in a tier renders at this exact pixel height
- `spriteScale` is now derived (`targetHeight / 32`) for backward compat with procedural fallback and overlays
- Removed `minScore` — no longer used (rank-based assignment replaces scoring)
- Mega footprint → 3×3 (was 2×2)

**Step 2: Verify build**

Run: `npm run build`
Expected: Build succeeds (SIZE_TIERS shape is backward-compatible, minScore removal shouldn't break anything since assignTier is being replaced in Task 2)

**Step 3: Commit**

```bash
git add src/city/CityEngine.js
git commit -m "refactor: SIZE_TIERS with targetHeight normalization, mega 3x3 footprint"
```

---

### Task 2: Replace TVL scoring with rank-based tier assignment

**Files:**
- Modify: `src/city/CityEngine.js:1287-1330`

**Step 1: Add PROTOCOL_TIER_MAP above the scoring functions**

Insert BEFORE line 1287 (the scoring section comment):
```javascript
// ---------------------------------------------------------------------------
// Rank-based tier assignment — protocols sorted by DEFAULT_TVL, assigned by percentile
// Guarantees: every protocol >= medium (64px), sponsors always mega
// ---------------------------------------------------------------------------
const PROTOCOL_TIER_MAP = (() => {
  const map = {};

  // Sponsors are always mega
  for (const s of SPONSORS) map[s] = 'mega';

  // Sort non-sponsor protocols by TVL descending
  const nonSponsors = PROTOCOL_BUILDINGS
    .filter(p => !SPONSORS.includes(p.protocol))
    .map(p => ({ name: p.protocol, tvl: DEFAULT_TVL[p.protocol] || 10 }))
    .sort((a, b) => b.tvl - a.tvl);

  // Assign tiers by rank position
  nonSponsors.forEach((p, i) => {
    if (i < 2) map[p.name] = 'mega';           // Top 2 non-sponsors (Arb DAO, Aave)
    else if (i < 16) map[p.name] = 'skyscraper'; // Next ~14
    else if (i < 52) map[p.name] = 'large';      // Next ~36
    else map[p.name] = 'medium';                  // Rest — still 64px, always visible
  });

  return map;
})();
```

**Step 2: Simplify the scoring functions**

Replace lines 1291-1330 (calculateImportanceScore through getTierConfig):
```javascript
function calculateImportanceScore(protocolName, isSponsor) {
  // Simplified — score is now just for data-driven effects, not tier assignment
  const tvl = liveTvlData[protocolName] || DEFAULT_TVL[protocolName] || 10;
  return Math.min(tvl / 2000, 1);
}

function assignTier(score, protocolName, isSponsor) {
  // Rank-based: ignore score, use precomputed map
  return PROTOCOL_TIER_MAP[protocolName] || 'medium';
}

function recalculateTiers() {
  for (const b of buildings) {
    if (!b.protocol) continue;
    b.importanceScore = calculateImportanceScore(b.protocol, b.isSponsor);
    // Tier is fixed by rank — doesn't change with live data
    // (building SIZE stays constant; EFFECTS like glow scale with data)
  }
}

export function getTierConfig(tierName) {
  return SIZE_TIERS[tierName] || SIZE_TIERS.medium;
}
```

**Step 3: Update initCity Phase 1 tier assignment (line ~1460)**

Find:
```javascript
      const importanceScore = calculateImportanceScore(proto.protocol, isSponsor);
      const sizeTier = assignTier(importanceScore);
```

Replace with:
```javascript
      const importanceScore = calculateImportanceScore(proto.protocol, isSponsor);
      const sizeTier = PROTOCOL_TIER_MAP[proto.protocol] || 'medium';
```

**Step 4: Handle mega 3×3 footprint in Phase 1**

After the building is added to `grid[gy * GRID_COLS + gx]` at line 1496, add multi-cell registration:
```javascript
      grid[gy * GRID_COLS + gx] = building;
      buildings.push(building);

      // Register multi-cell footprint for skyscraper (2×2) and mega (3×3)
      const [fw, fh] = SIZE_TIERS[sizeTier].gridFootprint;
      if (fw > 1 || fh > 1) {
        for (let dy = 0; dy < fh; dy++) {
          for (let dx = 0; dx < fw; dx++) {
            if (dx === 0 && dy === 0) continue; // anchor cell already set
            const fx = gx + dx, fy = gy + dy;
            if (fx < GRID_COLS && fy < GRID_ROWS && !grid[fy * GRID_COLS + fx]) {
              grid[fy * GRID_COLS + fx] = building; // same building ref
            }
          }
        }
      }
```

**Step 5: Verify build**

Run: `npm run build`
Expected: Build succeeds

**Step 6: Commit**

```bash
git add src/city/CityEngine.js
git commit -m "feat: rank-based tier assignment, multi-cell footprint registration"
```

---

### Task 3: Slash fillers, remove infill, expand clear zones

**Files:**
- Modify: `src/city/CityEngine.js:1576` (MAX_FILLERS)
- Modify: `src/city/CityEngine.js:1629-1639` (force filler tiers to tiny)
- Modify: `src/city/CityEngine.js:1770-1845` (remove Phase 4)

**Step 1: Slash MAX_FILLERS**

Find line 1576:
```javascript
    const MAX_FILLERS = 2000;  // Fill the grid corner to corner
```
Replace:
```javascript
    const MAX_FILLERS = 300;  // Sparse accent buildings — protocols dominate
```

**Step 2: Force all fillers to tiny tier (32px)**

Find lines 1629-1639:
```javascript
      // Determine size tier from zoning weights
      const roll = Math.random();
      let cumulative = 0;
      let sizeTier = 'tiny';
      for (const [tier, weight] of Object.entries(zoning.sizeWeights)) {
        cumulative += weight;
        if (roll < cumulative) { sizeTier = tier; break; }
      }

      // Apply skyline gradient constraint
      sizeTier = clampTierToSkyline(sizeTier, gx, gy);
```
Replace:
```javascript
      // Fillers are always tiny (32px) — protocols dominate the skyline
      const sizeTier = 'tiny';
```

**Step 3: Remove Phase 4 infill entirely**

Find lines 1770-1845 (the entire Phase 4 block starting with the comment):
```javascript
    // Phase 4: Dense infill — pack tiny buildings into remaining gaps (0-cell spacing)
```
Delete everything from that comment through:
```javascript
    fillerCount += infillCount;
```
Replace with:
```javascript
    // Phase 4: REMOVED — space freed for urban life (parks, trees, pedestrian plazas)
    // Street furniture and greenery render in CityCanvas ground buffer instead
```

**Step 4: Widen protocol clear zone from 2→3 cells**

Find lines 1600-1614 (the protocol clear zone check in Phase 3):
```javascript
      // Protocol prominence: maintain 2-cell clear zone around protocol buildings
      // This gives named protocols visual breathing room and importance
      let nearProtocol = false;
      for (let dx = -2; dx <= 2; dx++) {
        for (let dy = -2; dy <= 2; dy++) {
```
Replace `-2`/`2` with `-3`/`3`:
```javascript
      // Protocol prominence: maintain 3-cell clear zone around protocol buildings
      // Generous breathing room — space fills with trees, parks, pedestrians
      let nearProtocol = false;
      for (let dx = -3; dx <= 3; dx++) {
        for (let dy = -3; dy <= 3; dy++) {
```

**Step 5: Verify build**

Run: `npm run build`
Expected: Build succeeds

**Step 6: Commit**

```bash
git add src/city/CityEngine.js
git commit -m "feat: slash fillers to 300 tiny, remove infill, widen protocol clear zones"
```

---

### Task 4: Update renderBuildingsToBuffer — targetHeight normalization

**Files:**
- Modify: `src/components/CityCanvas.jsx:1901-1931`

**Step 1: Change sprite rendering to use targetHeight**

Find lines 1904-1920:
```javascript
          const td = SIZE_TIERS[building.sizeTier || 'medium'] || SIZE_TIERS.medium;
          const tierScale = td.spriteScale;

          const sprite = getSprite(building.sprite);

          if (sprite) {
            const sw = sprite.width * tierScale;
            const sh = sprite.height * tierScale;

            // Sponsor buildings: always full brightness
            if (building.isSponsor) {
              bg.tint(255, 250, 240, 255);
            } else {
              bg.tint(220, 223, 228, 255); // mid-day default
            }

            bg.image(sprite, pos.x - sw / 2, pos.y + TILE_H / 2 - sh, sw, sh);
            bg.noTint();
```

Replace with:
```javascript
          const td = SIZE_TIERS[building.sizeTier || 'medium'] || SIZE_TIERS.medium;
          const tierScale = td.spriteScale; // legacy compat for procedural fallback

          const sprite = getSprite(building.sprite);

          if (sprite) {
            // Normalize: every building in a tier renders at exactly targetHeight
            const renderScale = td.targetHeight / sprite.height;
            const sw = sprite.width * renderScale;
            const sh = td.targetHeight;

            // Sponsor buildings: always full brightness
            if (building.isSponsor) {
              bg.tint(255, 250, 240, 255);
            } else {
              bg.tint(220, 223, 228, 255); // mid-day default
            }

            bg.image(sprite, pos.x - sw / 2, pos.y + TILE_H / 2 - sh, sw, sh);
            bg.noTint();
```

**Step 2: Update procedural fallback to use targetHeight**

Find line 1926:
```javascript
            const buildH = bh * tierScale * heightMod;
```
Replace:
```javascript
            const buildH = td.targetHeight * heightMod;
```

**Step 3: Verify build**

Run: `npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add src/components/CityCanvas.jsx
git commit -m "feat: targetHeight-based rendering — consistent sizes per tier"
```

---

### Task 5: Update tierDims in dynamic overlay

**Files:**
- Modify: `src/components/CityCanvas.jsx:2440-2445`

**Step 1: Update tierDims computation**

Find lines 2440-2445:
```javascript
        const bldgMargin = 1200;
        const tierDims = {};
        for (const tierName of ['tiny', 'medium', 'large', 'skyscraper', 'mega']) {
          const ts = SIZE_TIERS[tierName].spriteScale;
          tierDims[tierName] = { ts, tw: TILE_W * ts, th: TILE_H * ts };
        }
```

Replace:
```javascript
        const bldgMargin = 1200;
        const tierDims = {};
        for (const tierName of ['tiny', 'medium', 'large', 'skyscraper', 'mega']) {
          const td = SIZE_TIERS[tierName];
          const ts = td.spriteScale;
          // tw/th estimate building footprint in world space for overlay positioning
          tierDims[tierName] = { ts, tw: td.targetHeight * 1.5, th: td.targetHeight };
        }
```

**Step 2: Verify build**

Run: `npm run build`
Expected: Build succeeds

**Step 3: Commit**

```bash
git add src/components/CityCanvas.jsx
git commit -m "fix: tierDims overlay uses targetHeight for positioning"
```

---

### Task 6: Expand street furniture density for urban life feel

**Files:**
- Modify: `src/components/CityCanvas.jsx:1747-1850` (FURNITURE_KIT rendering)

**Step 1: Increase furniture spawn probability**

The current FURNITURE_KIT uses hash thresholds to decide placement density:
- Tech kit: `hash < 25` (lamp), `hash < 40` (terminal), `hash < 48` (bench) → 48% coverage
- Nature kit: `hash < 25` (tree), `hash < 38` (bench), `hash < 48` (flower) → 48% coverage
- Urban kit: `hash < 25` (lamp), etc.

Change the condition at line 1749 from ONLY sidewalk cells to sidewalk OR any empty non-road cell:

Find:
```javascript
            if (!isSidewalkCell(gx, gy)) continue;
```
Replace:
```javascript
            // Place furniture on sidewalks AND empty cells (freed from fillers)
            if (!isSidewalkCell(gx, gy) && grid[gy * cols + gx]) continue;
            if (isRoadCell(gx, gy)) continue;
```

Wait — the ground buffer rendering doesn't have direct access to the `grid` array from CityEngine. Let me check what data is available. The rendering function has `occupiedCells` (a Set of "gx,gy" strings). So:

Find:
```javascript
            if (!isSidewalkCell(gx, gy)) continue;
            if (occupiedCells.has(`${gx},${gy}`)) continue;
```
Replace:
```javascript
            // Furniture on sidewalks AND any unoccupied non-road cell (freed from fillers)
            const isSidewalk = isSidewalkCell(gx, gy);
            const isOccupied = occupiedCells.has(`${gx},${gy}`);
            const isRoad = ROAD_ROWS.includes(gy) || ROAD_COLS.includes(gx);
            if (isOccupied || isRoad) continue;
```

This makes ALL empty non-road, non-building cells eligible for furniture. Since we slashed fillers from 3000→300, there are thousands more empty cells that will now get trees, benches, lamps, and flowers.

**Step 2: Increase furniture density by raising hash thresholds**

For each kit type, raise the probabilities so more cells get furniture:

In tech kit section (line ~1760), change thresholds:
```javascript
            if (kit === 'tech') {
              if (hash < 35) {
                // Neon lamp ... (was hash < 25)
```
Change `hash < 25` → `hash < 35`, `hash < 40` → `hash < 55`, `hash < 48` → `hash < 70`

In nature kit section (line ~1788), change thresholds:
```javascript
            } else if (kit === 'nature') {
              if (hash < 35) {
                // Tree ... (was hash < 25)
```
Change `hash < 25` → `hash < 35`, `hash < 38` → `hash < 55`, `hash < 48` → `hash < 70`

In urban kit section (line ~1841), same pattern:
Change `hash < 25` → `hash < 35` for lamps, and increase other thresholds similarly.

**Step 3: Verify build**

Run: `npm run build`
Expected: Build succeeds

**Step 4: Commit**

```bash
git add src/components/CityCanvas.jsx
git commit -m "feat: dense urban furniture on all empty cells — trees, parks, lamps everywhere"
```

---

### Task 7: Visual verification and final commit

**Step 1: Start dev server and take screenshot**

Run: `npm run dev`
Open browser, zoom to fit view

**Step 2: Verify the following visually:**

- [ ] Protocol buildings clearly dominate the skyline (mega=256px, skyscraper=160px)
- [ ] No protocol building is tiny — smallest is 64px (medium)
- [ ] Fillers are sparse, small (32px), clearly subordinate
- [ ] Trees, benches, lamps fill the space between buildings
- [ ] Hover tooltip works on all buildings including multi-cell megas
- [ ] Pedestrians visible on roads between buildings
- [ ] Neighborhood labels still positioned correctly

**Step 3: If adjustments needed**

Tune these values:
- `SIZE_TIERS.*.targetHeight` — if buildings are too big/small
- `MAX_FILLERS` — if city feels too empty or too full (try 200-500 range)
- Furniture hash thresholds — if too sparse or too dense
- Rank cutoffs in PROTOCOL_TIER_MAP — if tier distribution feels wrong

**Step 4: Final commit**

```bash
git add -A
git commit -m "feat: building size overhaul complete — protocols dominate, urban life fills gaps"
```

---

## Quick Reference: What Not To Touch

These systems are UNRELATED and must not be modified:
- Data pipeline (Alchemy/CoinGecko fetching)
- Block pulse / sponsor glow effects
- Day/night cycle
- Pedestrian/vehicle movement logic
- Hover tooltip system (already fixed)
- Neighborhood definitions and road network
- All 153 unique protocol sprite files

## Follow-Up: Data-Driven Effects Pass

After this overhaul is verified working, the next phase brings back all data-driven effects:
- Block pulse ring (gas-colored)
- Sponsor glows scaled by live data
- City lights from gasPrice
- Event detector visual effects
- Activity-driven pedestrian density
