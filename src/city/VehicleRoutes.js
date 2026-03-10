// VehicleRoutes.js
// Defines closed-loop vehicle routes along ROAD_LANE cells.
// Routes are computed after roads are established in initCity().

import {
  CITY_ORIGIN_X, CITY_ORIGIN_Y, CITY_COLS, CITY_ROWS,
  GRID_COLS, GRID_ROWS,
  getCellType, CELL, worldToScreen,
  NEIGHBORHOODS,
} from './CityEngine';

// Direction enum for 8-way isometric
export const DIR = {
  N: 0, NE: 1, E: 2, SE: 3, S: 4, SW: 5, W: 6, NW: 7,
};

// Compute direction from one grid cell to the next
function computeDirection(fromGx, fromGy, toGx, toGy) {
  const dx = Math.sign(toGx - fromGx);
  const dy = Math.sign(toGy - fromGy);
  if (dx === 0 && dy === -1) return DIR.N;
  if (dx === 1 && dy === -1) return DIR.NE;
  if (dx === 1 && dy === 0) return DIR.E;
  if (dx === 1 && dy === 1) return DIR.SE;
  if (dx === 0 && dy === 1) return DIR.S;
  if (dx === -1 && dy === 1) return DIR.SW;
  if (dx === -1 && dy === 0) return DIR.W;
  if (dx === -1 && dy === -1) return DIR.NW;
  return DIR.S; // fallback
}

// Check if a cell is driveable (road lane or plaza)
function isDriveableCell(gx, gy) {
  const t = getCellType(gx, gy);
  return t === CELL.ROAD_LANE || t === CELL.PLAZA;
}

// Build a route from a sequence of grid waypoints
// Interpolates between waypoints cell-by-cell, snapping to nearest road cell
export function buildRoute(name, waypointGridCoords) {
  const cells = [];
  for (let i = 0; i < waypointGridCoords.length; i++) {
    const from = waypointGridCoords[i];
    const to = waypointGridCoords[(i + 1) % waypointGridCoords.length];
    // Interpolate from → to along grid cells
    const steps = Math.max(Math.abs(to[0] - from[0]), Math.abs(to[1] - from[1]));
    if (steps === 0) continue;
    for (let s = 0; s < steps; s++) {
      let gx = Math.round(from[0] + (to[0] - from[0]) * s / steps);
      let gy = Math.round(from[1] + (to[1] - from[1]) * s / steps);

      // Snap to nearest road cell if this cell isn't driveable
      if (!isDriveableCell(gx, gy)) {
        let found = false;
        for (let r = 1; r <= 3 && !found; r++) {
          for (let dy = -r; dy <= r && !found; dy++) {
            for (let dx = -r; dx <= r && !found; dx++) {
              if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue; // only check perimeter
              if (isDriveableCell(gx + dx, gy + dy)) {
                gx = gx + dx;
                gy = gy + dy;
                found = true;
              }
            }
          }
        }
        if (!found) continue; // Skip cells with no nearby road
      }

      const nextGx = Math.round(from[0] + (to[0] - from[0]) * (s + 1) / steps);
      const nextGy = Math.round(from[1] + (to[1] - from[1]) * (s + 1) / steps);
      const pos = worldToScreen(gx, gy);
      const dir = computeDirection(gx, gy, nextGx, nextGy);
      cells.push({ gx, gy, x: pos.x, y: pos.y, dir });
    }
  }
  return { name, cells, length: cells.length };
}

// Find horizontal arterial lanes (ROAD_LANE rows)
function findArterialRows() {
  const rows = [];
  for (let gy = CITY_ORIGIN_Y; gy < CITY_ORIGIN_Y + CITY_ROWS; gy++) {
    let laneCount = 0;
    for (let gx = CITY_ORIGIN_X; gx < CITY_ORIGIN_X + CITY_COLS; gx++) {
      if (getCellType(gx, gy) === CELL.ROAD_LANE) laneCount++;
    }
    // Arterials span a significant portion of the city width
    if (laneCount > CITY_COLS * 0.25) {
      rows.push(gy);
    }
  }
  return rows;
}

// Find vertical arterial lanes (ROAD_LANE columns)
function findArterialCols() {
  const cols = [];
  for (let gx = CITY_ORIGIN_X; gx < CITY_ORIGIN_X + CITY_COLS; gx++) {
    let laneCount = 0;
    for (let gy = CITY_ORIGIN_Y; gy < CITY_ORIGIN_Y + CITY_ROWS; gy++) {
      if (getCellType(gx, gy) === CELL.ROAD_LANE) laneCount++;
    }
    // Arterials span a significant portion of the city height
    if (laneCount > CITY_ROWS * 0.25) {
      cols.push(gx);
    }
  }
  return cols;
}

// Find lane extent for a given row (start and end x positions)
function findLaneExtentH(row) {
  let minX = Infinity, maxX = -Infinity;
  for (let gx = CITY_ORIGIN_X; gx < CITY_ORIGIN_X + CITY_COLS; gx++) {
    const t = getCellType(gx, row);
    if (t === CELL.ROAD_LANE || t === CELL.PLAZA) {
      if (gx < minX) minX = gx;
      if (gx > maxX) maxX = gx;
    }
  }
  return { minX, maxX };
}

// Find lane extent for a given column (start and end y positions)
function findLaneExtentV(col) {
  let minY = Infinity, maxY = -Infinity;
  for (let gy = CITY_ORIGIN_Y; gy < CITY_ORIGIN_Y + CITY_ROWS; gy++) {
    const t = getCellType(col, gy);
    if (t === CELL.ROAD_LANE || t === CELL.PLAZA) {
      if (gy < minY) minY = gy;
      if (gy > maxY) maxY = gy;
    }
  }
  return { minY, maxY };
}

let VEHICLE_ROUTES = [];

export function computeVehicleRoutes() {
  const arterialRows = findArterialRows();
  const arterialCols = findArterialCols();

  if (arterialRows.length < 2 || arterialCols.length < 2) {
    console.warn('[VehicleRoutes] Not enough arterials to build routes');
    VEHICLE_ROUTES = [];
    return;
  }

  // Sort to find key positions
  arterialRows.sort((a, b) => a - b);
  arterialCols.sort((a, b) => a - b);

  // Create routes using actual arterial positions
  // Route format: closed loop of [gx, gy] waypoints

  // 1. Downtown loop — uses first 2 arterials in each direction
  if (arterialRows.length >= 2 && arterialCols.length >= 2) {
    const r1 = arterialRows[0], r2 = arterialRows[1];
    const c1 = arterialCols[0], c2 = arterialCols[1];
    VEHICLE_ROUTES.push(buildRoute('downtown', [
      [c1, r1], [c2, r1], [c2, r2], [c1, r2],
    ]));
  }

  // 2. Outer ring — uses last arterial on each edge
  if (arterialRows.length >= 2 && arterialCols.length >= 2) {
    const rTop = arterialRows[0];
    const rBot = arterialRows[arterialRows.length - 1];
    const cLeft = arterialCols[0];
    const cRight = arterialCols[arterialCols.length - 1];
    VEHICLE_ROUTES.push(buildRoute('outer-ring', [
      [cLeft, rTop], [cRight, rTop], [cRight, rBot], [cLeft, rBot],
    ]));
  }

  // 3. Vertical corridor — north-south through city center
  if (arterialCols.length >= 1 && arterialRows.length >= 2) {
    const midColIdx = Math.floor(arterialCols.length / 2);
    const col = arterialCols[midColIdx];
    const { minY, maxY } = findLaneExtentV(col);
    if (minY < maxY) {
      // Go down, then back up via adjacent column if exists
      const adjCol = arterialCols[midColIdx + 1] || arterialCols[midColIdx - 1] || col;
      VEHICLE_ROUTES.push(buildRoute('north-south', [
        [col, minY], [col, maxY], [adjCol, maxY], [adjCol, minY],
      ]));
    }
  }

  // 4. Horizontal corridor — east-west through city center
  if (arterialRows.length >= 1 && arterialCols.length >= 2) {
    const midRowIdx = Math.floor(arterialRows.length / 2);
    const row = arterialRows[midRowIdx];
    const { minX, maxX } = findLaneExtentH(row);
    if (minX < maxX) {
      // Go right, then back left via adjacent row
      const adjRow = arterialRows[midRowIdx + 1] || arterialRows[midRowIdx - 1] || row;
      VEHICLE_ROUTES.push(buildRoute('east-west', [
        [minX, row], [maxX, row], [maxX, adjRow], [minX, adjRow],
      ]));
    }
  }

  // 5-8. Neighborhood-specific mini loops (create for larger neighborhoods)
  for (let i = 0; i < Math.min(4, NEIGHBORHOODS.length); i++) {
    const hood = NEIGHBORHOODS[i];
    const b = hood.bounds;
    // Find nearby arterials within or touching this neighborhood
    const nearRows = arterialRows.filter(r => r >= b.y1 - 5 && r <= b.y2 + 5);
    const nearCols = arterialCols.filter(c => c >= b.x1 - 5 && c <= b.x2 + 5);
    if (nearRows.length >= 2 && nearCols.length >= 2) {
      VEHICLE_ROUTES.push(buildRoute(hood.id, [
        [nearCols[0], nearRows[0]],
        [nearCols[nearCols.length - 1], nearRows[0]],
        [nearCols[nearCols.length - 1], nearRows[nearRows.length - 1]],
        [nearCols[0], nearRows[nearRows.length - 1]],
      ]));
    }
  }

  console.log(`[VehicleRoutes] Created ${VEHICLE_ROUTES.length} routes`);
}

export function getVehicleRoutes() {
  return VEHICLE_ROUTES;
}

export function getRouteByName(name) {
  return VEHICLE_ROUTES.find(r => r.name === name);
}
