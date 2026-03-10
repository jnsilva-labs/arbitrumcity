// StreetLamps.js — procedural street lamp placement along sidewalks

import {
  GRID_COLS, GRID_ROWS, worldToScreen,
  getCellType, CELL,
  CITY_ORIGIN_X, CITY_ORIGIN_Y, CITY_COLS, CITY_ROWS,
} from './CityEngine.js';

const LAMP_SPACING = 12;   // cells between lamps (~60% reduction from original 5)
let lampPositions = [];     // [{x, y, gx, gy}] in world-space

/** Compute lamp positions on ROAD_WALK (sidewalk) cells. Call once after city init. */
export function computeLampPositions() {
  lampPositions = [];
  const placed = new Set();

  // Scan city area for ROAD_WALK cells and place lamps at regular intervals
  for (let gy = CITY_ORIGIN_Y; gy < CITY_ORIGIN_Y + CITY_ROWS; gy++) {
    for (let gx = CITY_ORIGIN_X; gx < CITY_ORIGIN_X + CITY_COLS; gx++) {
      // Only place lamps at regular spacing intervals
      if ((gx % LAMP_SPACING !== 0) && (gy % LAMP_SPACING !== 0)) continue;

      const cellType = getCellType(gx, gy);
      if (cellType !== CELL.ROAD_WALK) continue;

      // Check that this is adjacent to a ROAD_LANE (lamp on sidewalk edge)
      const hasAdjacentLane =
        getCellType(gx - 1, gy) === CELL.ROAD_LANE ||
        getCellType(gx + 1, gy) === CELL.ROAD_LANE ||
        getCellType(gx, gy - 1) === CELL.ROAD_LANE ||
        getCellType(gx, gy + 1) === CELL.ROAD_LANE;

      if (!hasAdjacentLane) continue;

      const key = `${gx},${gy}`;
      if (placed.has(key)) continue;
      placed.add(key);

      const pos = worldToScreen(gx, gy);
      lampPositions.push({ x: pos.x, y: pos.y, gx, gy });
    }
  }

  console.log(`[StreetLamps] Placed ${lampPositions.length} lamps on sidewalks`);
  return lampPositions;
}

/** Get all lamp positions (call after computeLampPositions) */
export function getLampPositions() {
  return lampPositions;
}

/** Lamp rendering constants */
export const LAMP_LIGHT_COLOR = [255, 228, 176]; // warm yellow #FFE4B0
export const LAMP_LIGHT_RADIUS_X = 24;           // ellipse X radius (halved — subtle glow)
export const LAMP_LIGHT_RADIUS_Y = 12;           // ellipse Y radius (halved — subtle glow)
export const LAMP_POST_HEIGHT = 12;               // pixels above ground
