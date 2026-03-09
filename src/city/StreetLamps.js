// StreetLamps.js — procedural street lamp placement along roads

import { GRID_COLS, GRID_ROWS, ROAD_ROWS, ROAD_COLS, worldToScreen, isSidewalkCell } from './CityEngine.js';

const LAMP_SPACING = 4;    // cells between lamps
let lampPositions = [];     // [{x, y, gx, gy}] in world-space

/** Compute lamp positions along road edges. Call once after city init. */
export function computeLampPositions() {
  lampPositions = [];
  const placed = new Set();

  // Place lamps on sidewalk cells adjacent to road rows
  for (const row of ROAD_ROWS) {
    for (let col = 0; col < GRID_COLS; col += LAMP_SPACING) {
      // Try cell above road
      const aboveGy = row - 1;
      if (aboveGy >= 0 && isSidewalkCell(col, aboveGy)) {
        const key = `${col},${aboveGy}`;
        if (!placed.has(key)) {
          placed.add(key);
          const pos = worldToScreen(col, aboveGy);
          lampPositions.push({ x: pos.x, y: pos.y, gx: col, gy: aboveGy });
        }
      }
    }
  }

  // Place lamps on sidewalk cells adjacent to road columns
  for (const col of ROAD_COLS) {
    for (let row = 0; row < GRID_ROWS; row += LAMP_SPACING) {
      const leftGx = col - 1;
      if (leftGx >= 0 && isSidewalkCell(leftGx, row)) {
        const key = `${leftGx},${row}`;
        if (!placed.has(key)) {
          placed.add(key);
          const pos = worldToScreen(leftGx, row);
          lampPositions.push({ x: pos.x, y: pos.y, gx: leftGx, gy: row });
        }
      }
    }
  }

  return lampPositions;
}

/** Get all lamp positions (call after computeLampPositions) */
export function getLampPositions() {
  return lampPositions;
}

/** Lamp rendering constants */
export const LAMP_LIGHT_COLOR = [255, 228, 176]; // warm yellow #FFE4B0
export const LAMP_LIGHT_RADIUS_X = 48;           // ellipse X radius
export const LAMP_LIGHT_RADIUS_Y = 24;           // ellipse Y radius (iso)
export const LAMP_POST_HEIGHT = 12;               // pixels above ground
