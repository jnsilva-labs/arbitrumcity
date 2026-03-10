# Neighborhood Attractions Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Generate 68 PixelLab assets (15 landmarks, 38 props, 15 trees) and integrate them into the city grid as neighborhood-specific attractions.

**Architecture:** Assets generated via PixelLab `create_map_object`, downloaded to `public/assets/buildings/`, registered in `buildSpriteMap()`, placed via a new Phase 1.75 in `initCity()` between campus buildings and fillers. Procedural trees in street furniture replaced with themed tree sprites.

**Tech Stack:** PixelLab MCP (create_map_object/get_map_object), CityEngine.js placement, CityCanvas.jsx rendering, Vite/React

---

## Phase 1: Asset Generation

### Task 1: Generate Landmark Assets (15 sprites)

Generate all 15 neighborhood landmarks via `create_map_object`. Use **64px** canvas, **medium shading**, **single color outline**, **high top-down** view for all.

Launch in 2 waves of ~8 parallel calls. After each wave, poll `get_map_object` until all complete.

**Wave 1 (8 landmarks):**

| Key | Description for PixelLab |
|-----|--------------------------|
| `defi_landmark_fountain` | "Isometric pixel art trading floor fountain monument, glass and steel base with glowing blue digital ticker display, financial district style, blue (#12AAFF) color scheme" |
| `lending_landmark_bank` | "Isometric pixel art grand bank building entrance, marble pillars, brass vault door, institutional purple (#9B59B6) color scheme" |
| `derivatives_landmark_pit` | "Isometric pixel art futures trading pit arena, circular open floor with central bell tower, golden yellow (#FFCF46) color scheme" |
| `options_landmark_pavilion` | "Isometric pixel art garden pavilion gazebo, small Greek columns, ornate roof, red (#E74C3C) color scheme" |
| `yield_landmark_greenhouse` | "Isometric pixel art botanical greenhouse, glass dome structure with visible green plants inside, lush green (#2BC672) color scheme" |
| `bridge_landmark_lighthouse` | "Isometric pixel art harbor lighthouse tower, tall white beacon with glowing blue signal light at top, cyan (#00D4FF) color scheme" |
| `gaming_landmark_arcade` | "Isometric pixel art retro arcade building, neon-lit facade with pixel game characters, vibrant pink (#FF007A) and purple neon signs" |
| `infra_landmark_server` | "Isometric pixel art server tower building, tall rack with rows of blinking LED lights, light blue (#9DCCED) color scheme" |

**Wave 2 (7 landmarks):**

| Key | Description for PixelLab |
|-----|--------------------------|
| `rwa_landmark_courthouse` | "Isometric pixel art courthouse building, columned entrance with scales of justice symbol on top, gold (#DAA520) color scheme" |
| `governance_landmark_hall` | "Isometric pixel art town hall clock tower, domed roof in dark blue (#213147), clock face on tower, official government building" |
| `staking_landmark_vault` | "Isometric pixel art reinforced vault building, heavy steel door with glowing lock symbol, secure blue (#4DA6FF) color scheme" |
| `aggregator_landmark_bazaar` | "Isometric pixel art colorful market bazaar tent, open-air stall with striped awning, warm orange (#FF9966) color scheme" |
| `social_landmark_amphitheater` | "Isometric pixel art community amphitheater, open-air semicircular stage with tiered seating, pink (#FF69B4) color scheme" |
| `ai_landmark_lab` | "Isometric pixel art futuristic neural lab, dome shaped research building with glowing data streams, teal (#00E5CC) color scheme" |
| `perps_landmark_colosseum` | "Isometric pixel art trading colosseum, circular arena structure with scoreboard display, purple (#C490FF) color scheme" |

**After each wave:**
- Poll `get_map_object` for each job ID until status = "completed"
- Record download URLs

**Step: Commit checkpoint**
```bash
# No code to commit yet — just track generated asset IDs in a scratch note
```

---

### Task 2: Generate Prop Assets (38 sprites)

Generate all 38 neighborhood props via `create_map_object`. Use **32px** canvas, **basic shading**, **single color outline**, **high top-down** view for all.

Launch in 5 waves of ~8 parallel calls.

**Wave 1 — DeFi, Lending, Derivatives, Options props (8):**

| Key | Description |
|-----|-------------|
| `defi_prop_terminal` | "Tiny isometric pixel art swap terminal kiosk, small standing computer screen, blue (#12AAFF) glow" |
| `defi_prop_sculpture` | "Tiny isometric pixel art liquidity pool sculpture, abstract circular water feature monument, blue tones" |
| `lending_prop_atm` | "Tiny isometric pixel art ATM booth machine, small freestanding bank terminal, purple (#9B59B6) accents" |
| `lending_prop_vault` | "Tiny isometric pixel art safety deposit box monument, small metal vault on pedestal, purple tones" |
| `derivatives_prop_meter` | "Tiny isometric pixel art risk meter totem pole, vertical gauge display, golden yellow (#FFCF46)" |
| `derivatives_prop_alarm` | "Tiny isometric pixel art margin call alarm post, small warning beacon on pole, yellow and red" |
| `options_prop_vane` | "Tiny isometric pixel art volatility wind vane, small weather vane with arrow on pole, red (#E74C3C)" |
| `options_prop_board` | "Tiny isometric pixel art premium pricing board, small standing sign with numbers, red accents" |

**Wave 2 — Yield, Bridge, Gaming props (9):**

| Key | Description |
|-----|-------------|
| `yield_prop_basket` | "Tiny isometric pixel art harvest basket stand, small wooden market stand with produce, green (#2BC672)" |
| `yield_prop_compost` | "Tiny isometric pixel art compost bin, small wooden garden composter, earthy green tones" |
| `yield_prop_watering` | "Tiny isometric pixel art watering can station, garden irrigation stand, green accents" |
| `bridge_prop_anchor` | "Tiny isometric pixel art anchor monument, nautical anchor on stone base, cyan (#00D4FF)" |
| `bridge_prop_crates` | "Tiny isometric pixel art cargo crate stack, wooden shipping crates stacked, brown with cyan labels" |
| `bridge_prop_buoy` | "Tiny isometric pixel art navigation buoy, red and white striped floating marker, nautical" |
| `gaming_prop_cabinet` | "Tiny isometric pixel art retro arcade game cabinet, small standing game machine, neon pink (#FF007A)" |
| `gaming_prop_joystick` | "Tiny isometric pixel art giant joystick sculpture, oversized game controller on pedestal, neon colors" |
| `gaming_prop_easel` | "Tiny isometric pixel art pixel art easel, small standing canvas with colorful pixel painting" |

**Wave 3 — Infra, RWA, Governance props (8):**

| Key | Description |
|-----|-------------|
| `infra_prop_dish` | "Tiny isometric pixel art satellite dish, small parabolic antenna on stand, light blue (#9DCCED)" |
| `infra_prop_junction` | "Tiny isometric pixel art cable junction box, small gray utility box with wires, blue LED" |
| `infra_prop_cooling` | "Tiny isometric pixel art cooling unit, small industrial AC/fan unit, metallic blue" |
| `rwa_prop_deed` | "Tiny isometric pixel art property deed monument, stone tablet with document carving, gold (#DAA520)" |
| `rwa_prop_gold` | "Tiny isometric pixel art gold bar stack, small pile of gold ingots, shiny golden" |
| `governance_prop_ballot` | "Tiny isometric pixel art ballot box, small voting box with slot on top, dark blue (#213147)" |
| `governance_prop_podium` | "Tiny isometric pixel art podium stand, small wooden lectern with microphone, dark blue" |
| `governance_prop_flag` | "Tiny isometric pixel art flag pole, tall pole with blue banner flag, dark blue (#213147)" |

**Wave 4 — Staking, Aggregator props (4):**

| Key | Description |
|-----|-------------|
| `staking_prop_chest` | "Tiny isometric pixel art reward treasure chest, small ornate chest with blue gems, blue (#4DA6FF)" |
| `staking_prop_epoch` | "Tiny isometric pixel art epoch countdown display, small digital timer on stand, blue glow" |
| `aggregator_prop_comparison` | "Tiny isometric pixel art price comparison board, small standing digital display, orange (#FF9966)" |
| `aggregator_prop_signpost` | "Tiny isometric pixel art routing signpost, wooden post with multiple directional arrows, orange" |

**Wave 5 — Social, AI, Perps props (9):**

| Key | Description |
|-----|-------------|
| `social_prop_bubble` | "Tiny isometric pixel art chat bubble sculpture, 3D speech bubble monument on base, pink (#FF69B4)" |
| `social_prop_board` | "Tiny isometric pixel art community event board, small bulletin board on stand, pink accents" |
| `social_prop_selfie` | "Tiny isometric pixel art selfie spot frame, decorative photo frame stand, pink and gold" |
| `ai_prop_robot` | "Tiny isometric pixel art robot planter, small cute robot holding a potted plant, teal (#00E5CC)" |
| `ai_prop_hologram` | "Tiny isometric pixel art hologram projector, small device projecting blue light upward, teal glow" |
| `ai_prop_crystal` | "Tiny isometric pixel art data crystal, translucent crystal on pedestal, glowing teal (#00E5CC)" |
| `perps_prop_bell` | "Tiny isometric pixel art liquidation bell, brass bell on ornate stand, purple (#C490FF)" |
| `perps_prop_gauge` | "Tiny isometric pixel art leverage gauge, standing dial meter, purple and gold" |
| `perps_prop_ticker` | "Tiny isometric pixel art funding rate ticker, small scrolling LED display stand, purple glow" |

---

### Task 3: Generate Tree Assets (15 sprites)

Generate all 15 neighborhood-themed trees via `create_map_object`. Use **48px** canvas, **basic shading**, **selective outline**, **high top-down** view for all.

Launch in 2 waves.

**Wave 1 (8 trees):**

| Key | Description |
|-----|-------------|
| `defi_tree_holographic` | "Isometric pixel art holographic money tree, digital glowing blue leaves, translucent crystalline trunk, futuristic, blue (#12AAFF) glow" |
| `lending_tree_hedge` | "Isometric pixel art perfectly manicured hedge tree, formal topiary ball shape, institutional garden, dark green with purple (#9B59B6) pot" |
| `derivatives_tree_candle` | "Isometric pixel art candlestick chart tree, trunk shaped like a trading candle, green and red leafy canopy, golden (#FFCF46)" |
| `options_tree_bonsai` | "Isometric pixel art precision trimmed bonsai tree, small elegant Japanese bonsai in decorative pot, red (#E74C3C) pot" |
| `yield_tree_fruit` | "Isometric pixel art lush fruit bearing tree, round green canopy with golden fruits hanging, abundant harvest, green (#2BC672)" |
| `bridge_tree_driftwood` | "Isometric pixel art coastal wind-swept driftwood tree, bent trunk, sparse sea-green leaves blown sideways, weathered, cyan (#00D4FF)" |
| `gaming_tree_neon_palm` | "Isometric pixel art neon palm tree, trunk wrapped in LED light strips, glowing pink (#FF007A) and purple fronds, cyberpunk" |
| `infra_tree_circuit` | "Isometric pixel art circuit board tree, angular geometric branches, small LED lights as leaves, light blue (#9DCCED) glow" |

**Wave 2 (7 trees):**

| Key | Description |
|-----|-------------|
| `rwa_tree_oak` | "Isometric pixel art tall stately old-growth oak tree, thick trunk, wide spreading dark green canopy, traditional, gold (#DAA520) base" |
| `governance_tree_olive` | "Isometric pixel art ancient olive tree, gnarled twisted trunk, silver-green oval leaves, Mediterranean, dark blue (#213147) base" |
| `staking_tree_crystal` | "Isometric pixel art crystal formation tree, mineral trunk with purple and blue crystal clusters as canopy, magical, blue (#4DA6FF)" |
| `aggregator_tree_lantern` | "Isometric pixel art lantern tree, branches hung with small glowing paper lanterns, warm orange (#FF9966) light, festive" |
| `social_tree_cherry` | "Isometric pixel art cherry blossom tree, delicate trunk with abundant pink (#FF69B4) flower petals, romantic Japanese style" |
| `ai_tree_binary` | "Isometric pixel art binary fractal tree, geometric perfectly symmetrical branching pattern, glowing cyan (#00E5CC) nodes at tips" |
| `perps_tree_flame` | "Isometric pixel art flame tree, dark trunk with fiery red and orange canopy like flames, intense energy, purple (#C490FF) trunk" |

---

### Task 4: Download All Generated Assets

After all 68 assets are generated and completed:

**Step 1:** For each completed asset, call `get_map_object` to get the download URL.

**Step 2:** Download each PNG to the correct path:
```bash
# Landmarks -> public/assets/buildings/iso_{key}.png
curl -o public/assets/buildings/iso_defi_landmark_fountain.png "{download_url}"
# Props -> same pattern
curl -o public/assets/buildings/iso_defi_prop_terminal.png "{download_url}"
# Trees -> same pattern
curl -o public/assets/buildings/iso_defi_tree_holographic.png "{download_url}"
```

**Step 3:** Verify all 68 files exist:
```bash
ls -la public/assets/buildings/iso_*_landmark_*.png | wc -l  # Should be 15
ls -la public/assets/buildings/iso_*_prop_*.png | wc -l      # Should be 38
ls -la public/assets/buildings/iso_*_tree_*.png | wc -l      # Should be 15
```

**Step 4:** Run build to verify no asset loading errors:
```bash
npm run build
```

---

## Phase 2: Code Integration

### Task 5: Add NEIGHBORHOOD_ATTRACTIONS to CityEngine.js

**Files:**
- Modify: `src/city/CityEngine.js` — after `OPEN_SPACE_SPRITES` (line 762)

**Step 1:** Add the `NEIGHBORHOOD_ATTRACTIONS` data structure after line 762:

```javascript
// ── Neighborhood-specific attractions (landmarks, props, themed trees) ──
const NEIGHBORHOOD_ATTRACTIONS = {
  defi: {
    landmark: { sprite: 'defi_landmark_fountain', name: 'Trading Floor Fountain' },
    props: [
      { sprite: 'defi_prop_terminal', name: 'Swap Terminal' },
      { sprite: 'defi_prop_sculpture', name: 'Liquidity Pool Sculpture' },
    ],
    tree: 'defi_tree_holographic',
  },
  lending: {
    landmark: { sprite: 'lending_landmark_bank', name: 'Grand Bank' },
    props: [
      { sprite: 'lending_prop_atm', name: 'ATM Booth' },
      { sprite: 'lending_prop_vault', name: 'Safety Deposit Monument' },
    ],
    tree: 'lending_tree_hedge',
  },
  derivatives: {
    landmark: { sprite: 'derivatives_landmark_pit', name: 'Futures Pit' },
    props: [
      { sprite: 'derivatives_prop_meter', name: 'Risk Meter' },
      { sprite: 'derivatives_prop_alarm', name: 'Margin Call Alarm' },
    ],
    tree: 'derivatives_tree_candle',
  },
  options: {
    landmark: { sprite: 'options_landmark_pavilion', name: 'Options Garden Pavilion' },
    props: [
      { sprite: 'options_prop_vane', name: 'Volatility Wind Vane' },
      { sprite: 'options_prop_board', name: 'Premium Pricing Board' },
    ],
    tree: 'options_tree_bonsai',
  },
  yield: {
    landmark: { sprite: 'yield_landmark_greenhouse', name: 'Botanical Greenhouse' },
    props: [
      { sprite: 'yield_prop_basket', name: 'Harvest Basket Stand' },
      { sprite: 'yield_prop_compost', name: 'Compost Bin' },
      { sprite: 'yield_prop_watering', name: 'Watering Can Station' },
    ],
    tree: 'yield_tree_fruit',
  },
  bridge: {
    landmark: { sprite: 'bridge_landmark_lighthouse', name: 'Harbor Lighthouse' },
    props: [
      { sprite: 'bridge_prop_anchor', name: 'Anchor Monument' },
      { sprite: 'bridge_prop_crates', name: 'Cargo Crate Stack' },
      { sprite: 'bridge_prop_buoy', name: 'Navigation Buoy' },
    ],
    tree: 'bridge_tree_driftwood',
  },
  gaming: {
    landmark: { sprite: 'gaming_landmark_arcade', name: 'Pixel Arcade' },
    props: [
      { sprite: 'gaming_prop_cabinet', name: 'Arcade Cabinet' },
      { sprite: 'gaming_prop_joystick', name: 'Joystick Sculpture' },
      { sprite: 'gaming_prop_easel', name: 'Pixel Art Easel' },
    ],
    tree: 'gaming_tree_neon_palm',
  },
  infra: {
    landmark: { sprite: 'infra_landmark_server', name: 'Server Tower' },
    props: [
      { sprite: 'infra_prop_dish', name: 'Satellite Dish' },
      { sprite: 'infra_prop_junction', name: 'Cable Junction Box' },
      { sprite: 'infra_prop_cooling', name: 'Cooling Unit' },
    ],
    tree: 'infra_tree_circuit',
  },
  rwa: {
    landmark: { sprite: 'rwa_landmark_courthouse', name: 'Courthouse' },
    props: [
      { sprite: 'rwa_prop_deed', name: 'Property Deed Monument' },
      { sprite: 'rwa_prop_gold', name: 'Gold Bar Stack' },
    ],
    tree: 'rwa_tree_oak',
  },
  governance: {
    landmark: { sprite: 'governance_landmark_hall', name: 'Town Hall' },
    props: [
      { sprite: 'governance_prop_ballot', name: 'Ballot Box' },
      { sprite: 'governance_prop_podium', name: 'Podium Stand' },
      { sprite: 'governance_prop_flag', name: 'Flag Pole' },
    ],
    tree: 'governance_tree_olive',
  },
  staking: {
    landmark: { sprite: 'staking_landmark_vault', name: 'Validator Vault' },
    props: [
      { sprite: 'staking_prop_chest', name: 'Reward Chest' },
      { sprite: 'staking_prop_epoch', name: 'Epoch Countdown' },
    ],
    tree: 'staking_tree_crystal',
  },
  aggregator: {
    landmark: { sprite: 'aggregator_landmark_bazaar', name: 'Market Bazaar' },
    props: [
      { sprite: 'aggregator_prop_comparison', name: 'Price Comparison Board' },
      { sprite: 'aggregator_prop_signpost', name: 'Routing Signpost' },
    ],
    tree: 'aggregator_tree_lantern',
  },
  social: {
    landmark: { sprite: 'social_landmark_amphitheater', name: 'Community Amphitheater' },
    props: [
      { sprite: 'social_prop_bubble', name: 'Chat Bubble Sculpture' },
      { sprite: 'social_prop_board', name: 'Event Board' },
      { sprite: 'social_prop_selfie', name: 'Selfie Spot Frame' },
    ],
    tree: 'social_tree_cherry',
  },
  ai: {
    landmark: { sprite: 'ai_landmark_lab', name: 'Neural Lab' },
    props: [
      { sprite: 'ai_prop_robot', name: 'Robot Planter' },
      { sprite: 'ai_prop_hologram', name: 'Hologram Projector' },
      { sprite: 'ai_prop_crystal', name: 'Data Crystal' },
    ],
    tree: 'ai_tree_binary',
  },
  perps: {
    landmark: { sprite: 'perps_landmark_colosseum', name: 'Trading Colosseum' },
    props: [
      { sprite: 'perps_prop_bell', name: 'Liquidation Bell' },
      { sprite: 'perps_prop_gauge', name: 'Leverage Gauge' },
      { sprite: 'perps_prop_ticker', name: 'Funding Rate Ticker' },
    ],
    tree: 'perps_tree_flame',
  },
};
```

**Step 2:** Export `NEIGHBORHOOD_ATTRACTIONS` for use in CityCanvas.jsx tree rendering:
Add to the existing exports at the bottom of CityEngine.js:
```javascript
export { NEIGHBORHOOD_ATTRACTIONS };
```

**Step 3:** Verify build:
```bash
npm run build
```

---

### Task 6: Update buildSpriteMap() in CityCanvas.jsx

**Files:**
- Modify: `src/components/CityCanvas.jsx` — `buildSpriteMap()` function (~line 157)

**Step 1:** After the park/streetlamp sprite entries (line 159), add entries for all 68 new attraction sprites:

```javascript
  // ── Neighborhood attraction sprites (landmarks, props, trees) ──
  const attractionKeys = [
    // Landmarks
    'defi_landmark_fountain', 'lending_landmark_bank', 'derivatives_landmark_pit',
    'options_landmark_pavilion', 'yield_landmark_greenhouse', 'bridge_landmark_lighthouse',
    'gaming_landmark_arcade', 'infra_landmark_server', 'rwa_landmark_courthouse',
    'governance_landmark_hall', 'staking_landmark_vault', 'aggregator_landmark_bazaar',
    'social_landmark_amphitheater', 'ai_landmark_lab', 'perps_landmark_colosseum',
    // Props
    'defi_prop_terminal', 'defi_prop_sculpture',
    'lending_prop_atm', 'lending_prop_vault',
    'derivatives_prop_meter', 'derivatives_prop_alarm',
    'options_prop_vane', 'options_prop_board',
    'yield_prop_basket', 'yield_prop_compost', 'yield_prop_watering',
    'bridge_prop_anchor', 'bridge_prop_crates', 'bridge_prop_buoy',
    'gaming_prop_cabinet', 'gaming_prop_joystick', 'gaming_prop_easel',
    'infra_prop_dish', 'infra_prop_junction', 'infra_prop_cooling',
    'rwa_prop_deed', 'rwa_prop_gold',
    'governance_prop_ballot', 'governance_prop_podium', 'governance_prop_flag',
    'staking_prop_chest', 'staking_prop_epoch',
    'aggregator_prop_comparison', 'aggregator_prop_signpost',
    'social_prop_bubble', 'social_prop_board', 'social_prop_selfie',
    'ai_prop_robot', 'ai_prop_hologram', 'ai_prop_crystal',
    'perps_prop_bell', 'perps_prop_gauge', 'perps_prop_ticker',
    // Trees
    'defi_tree_holographic', 'lending_tree_hedge', 'derivatives_tree_candle',
    'options_tree_bonsai', 'yield_tree_fruit', 'bridge_tree_driftwood',
    'gaming_tree_neon_palm', 'infra_tree_circuit', 'rwa_tree_oak',
    'governance_tree_olive', 'staking_tree_crystal', 'aggregator_tree_lantern',
    'social_tree_cherry', 'ai_tree_binary', 'perps_tree_flame',
  ];
  for (const key of attractionKeys) {
    map[key] = `/assets/buildings/iso_${key}.png`;
  }
```

**Step 2:** Verify build:
```bash
npm run build
```

---

### Task 7: Add Attraction Placement Phase to initCity()

**Files:**
- Modify: `src/city/CityEngine.js` — inside `initCity()`, after Phase 1.5 campus buildings (~line 2213) and before Phase 2 fillers (~line 2270)

**Step 1:** Add Phase 1.75 — Place neighborhood attractions:

```javascript
  // ── Phase 1.75: Neighborhood attractions (landmarks + props) ──
  for (const nh of NEIGHBORHOODS) {
    const attractions = NEIGHBORHOOD_ATTRACTIONS[nh.id];
    if (!attractions) continue;
    const { bounds } = nh;

    // Place landmark near neighborhood center (3x3 footprint)
    const lmCenterX = Math.floor((bounds.x1 + bounds.x2) / 2);
    const lmCenterY = Math.floor((bounds.y1 + bounds.y2) / 2);
    const lmPlaced = findSpacedCell(lmCenterX, lmCenterY, 'medium', nh.id);

    if (lmPlaced && isFootprintClear(lmPlaced.gx, lmPlaced.gy, 'medium')) {
      const lmBuilding = {
        id: `attraction-${nh.id}-landmark`,
        gridX: lmPlaced.gx,
        gridY: lmPlaced.gy,
        type: 'commercial',
        tint: hexToRgb(nh.color).map(c => Math.min(255, c + 40)),
        txCount: 0, gasPrice: 0,
        spawnTime: Date.now(),
        isDamaged: false, damageTime: null,
        variant: 0,
        buildingStyle: 0,
        protocol: null, permanent: true,
        activity: 0.3,
        sector: nh.id,
        sprite: attractions.landmark.sprite,
        fillerName: attractions.landmark.name,
        isSponsor: false, importanceScore: 0,
        sizeTier: 'medium', isOpenSpace: false, scaleMod: 1.0,
        isAttraction: true,
      };
      markFootprint(lmPlaced.gx, lmPlaced.gy, lmBuilding, 'medium');
      buildings.push(lmBuilding);
      placedProtocols.push({ gx: lmPlaced.gx, gy: lmPlaced.gy, tier: 'medium' });
    }

    // Place props near landmark (1x1 footprint, 'tiny' tier)
    for (const prop of attractions.props) {
      // Search near the landmark position for an empty cell
      const propCenter = lmPlaced || { gx: lmCenterX, gy: lmCenterY };
      let propPlaced = null;
      for (let r = 2; r <= 6; r++) {
        for (let dx = -r; dx <= r; dx++) {
          for (let dy = -r; dy <= r; dy++) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            const px = propCenter.gx + dx, py = propCenter.gy + dy;
            if (px < bounds.x1 || px > bounds.x2 || py < bounds.y1 || py > bounds.y2) continue;
            if (px < 0 || px >= GRID_COLS || py < 0 || py >= GRID_ROWS) continue;
            const cellIdx = py * GRID_COLS + px;
            if (grid[cellIdx]) continue;
            if (isRoadCell(px, py)) continue;
            propPlaced = { gx: px, gy: py };
            break;
          }
          if (propPlaced) break;
        }
        if (propPlaced) break;
      }

      if (propPlaced) {
        const propBuilding = {
          id: `attraction-${nh.id}-${prop.sprite}`,
          gridX: propPlaced.gx,
          gridY: propPlaced.gy,
          type: 'residential',
          tint: hexToRgb(nh.color).map(c => Math.min(255, c + 50)),
          txCount: 0, gasPrice: 0,
          spawnTime: Date.now(),
          isDamaged: false, damageTime: null,
          variant: 0,
          buildingStyle: 0,
          protocol: null, permanent: true,
          activity: 0.2,
          sector: nh.id,
          sprite: prop.sprite,
          fillerName: prop.name,
          isSponsor: false, importanceScore: 0,
          sizeTier: 'tiny', isOpenSpace: false, scaleMod: 0.9,
          isAttraction: true,
        };
        grid[propPlaced.gy * GRID_COLS + propPlaced.gx] = propBuilding;
        buildings.push(propBuilding);
      }
    }
  }
```

**Step 2:** Verify build:
```bash
npm run build
```

---

### Task 8: Replace Procedural Trees with Themed Tree Sprites

**Files:**
- Modify: `src/components/CityCanvas.jsx` — street furniture tree rendering (~lines 2000-2032)
- Modify: `src/components/CityCanvas.jsx` — add import for `NEIGHBORHOOD_ATTRACTIONS`

**Step 1:** Add import at the top of CityCanvas.jsx (near line 7 where other CityEngine imports are):

```javascript
import { NEIGHBORHOOD_ATTRACTIONS } from '../city/CityEngine.js';
```

(Add to the existing import — it may need to be added to the destructured import list from CityEngine.)

**Step 2:** Replace the procedural tree rendering (lines ~2000-2032) in the `nature` kit's `hash < 25` branch. Currently it draws 3 tree types with p5.js primitives. Replace with sprite-based rendering:

Find the section that starts with the cherry/pine/oak procedural tree drawing (inside the `kit === 'nature'` block, `hash < 25` condition) and replace it with:

```javascript
        if (hash < 25) {
          // Themed tree sprite per neighborhood
          const nhId = getNeighborhoodForCell(gx, gy)?.id;
          const treeKey = nhId && NEIGHBORHOOD_ATTRACTIONS[nhId]
            ? NEIGHBORHOOD_ATTRACTIONS[nhId].tree
            : 'yield_tree_fruit'; // fallback
          const treeSprite = getSprite(treeKey);
          if (treeSprite) {
            const tw = 32;
            const th = (treeSprite.height / treeSprite.width) * tw;
            pg.image(treeSprite, pos.x - tw / 2, pos.y - th + 4, tw, th);
          } else {
            // Fallback: simple procedural tree if sprite not loaded
            const treeType = (gx + gy) % 3;
            pg.noStroke();
            pg.fill(101, 67, 33);
            pg.rect(pos.x - 1, pos.y - 8, 2, 8);
            if (treeType === 0) {
              pg.fill(34, 139, 34);
              pg.ellipse(pos.x, pos.y - 12, 14, 10);
            } else if (treeType === 1) {
              pg.fill(0, 100, 0);
              pg.triangle(pos.x - 7, pos.y - 6, pos.x + 7, pos.y - 6, pos.x, pos.y - 22);
            } else {
              pg.fill(50, 150, 50);
              pg.ellipse(pos.x, pos.y - 11, 12, 8);
              pg.fill(34, 139, 34);
              pg.ellipse(pos.x, pos.y - 15, 10, 7);
            }
          }
```

**Step 3:** Also update the `FURNITURE_KIT` mapping so ALL neighborhoods use 'nature' kit for tree placement (not just 4 neighborhoods). Currently only `options`, `yield`, `rwa`, `staking`, `social` use nature. Since every neighborhood now has its own themed tree, update:

Actually — the `FURNITURE_KIT` determines the ENTIRE kit (trees + benches + flowers vs neon lamps + data terminals). We don't want to change the whole kit. Instead, add a separate tree-placement pass that runs for ALL neighborhoods regardless of kit type.

After the existing FURNITURE_KIT rendering loop ends, add a new tree-only pass:

```javascript
      // ── Themed trees for ALL neighborhoods (independent of furniture kit) ──
      // Place themed tree sprites using same hash-based spacing but separate hash range
      const treeHash = (gx * 31 + gy * 97) % 100;
      if (treeHash < 12 && !grid[gy * GRID_COLS + gx]) {
        const nhId = getNeighborhoodForCell(gx, gy)?.id;
        if (nhId && NEIGHBORHOOD_ATTRACTIONS[nhId]) {
          const treeKey = NEIGHBORHOOD_ATTRACTIONS[nhId].tree;
          const treeSprite = getSprite(treeKey);
          if (treeSprite) {
            const tw = 28;
            const th = (treeSprite.height / treeSprite.width) * tw;
            pg.image(treeSprite, pos.x - tw / 2, pos.y - th + 4, tw, th);
          }
        }
      }
```

This places themed trees at ~12% density across ALL neighborhoods, not just nature-kit ones.

**Step 4:** Verify build:
```bash
npm run build
```

---

## Phase 3: Verification

### Task 9: Final Build & Visual Verification

**Step 1:** Run full build:
```bash
npm run build
```

**Step 2:** Start dev server and visually verify:
```bash
npm run dev
```

**Step 3:** Check each neighborhood for:
- Landmark visible near center
- 2-3 props scattered nearby
- Themed trees appearing throughout
- No overlapping buildings
- No console errors about missing sprites

**Step 4:** Verify sprite loading — check browser console for any 404s on the new asset paths.

**Step 5:** Update `.claude/napkin.md`:
- Mark Phase 2 (themed fillers) and Phase 3 (parks/trees) as DONE
- Add attraction count to entity caps
- Update "What's Left" section

**Step 6:** Commit:
```bash
git add -A
git commit -m "feat: neighborhood-specific attractions — 15 landmarks, 38 props, 15 themed trees"
```
