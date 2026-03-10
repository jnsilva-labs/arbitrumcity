// ShippingLanes.js
// Defines shipping lanes from dock zone to chain islands.
// Boats follow these lanes for realistic harbor traffic.

import {
  CHAIN_ISLANDS, getCellType, CELL, worldToScreen,
  GRID_COLS, GRID_ROWS, CITY_ORIGIN_X, CITY_ORIGIN_Y, CITY_COLS, CITY_ROWS,
} from './CityEngine';

// Dock zone center (computed from grid — south coast of city)
let DOCK_ZONE = { gx: 0, gy: 0 };

// 4 shipping lanes — waypoint sequences from dock to each island
let SHIPPING_LANES = [];

// Find the dock zone (COAST_DOCK cells on the southern edge of the city)
function findDockZone() {
  // Scan the southern coast for COAST_DOCK cells
  const southCoastY = CITY_ORIGIN_Y + CITY_ROWS + 1; // Just outside city island
  let dockCells = [];

  for (let gx = 0; gx < GRID_COLS; gx++) {
    for (let gy = southCoastY - 2; gy <= southCoastY + 2; gy++) {
      if (getCellType(gx, gy) === CELL.COAST_DOCK) {
        dockCells.push({ gx, gy });
      }
    }
  }

  // Find center of dock cells
  if (dockCells.length > 0) {
    const avgGx = Math.round(dockCells.reduce((s, c) => s + c.gx, 0) / dockCells.length);
    const avgGy = Math.round(dockCells.reduce((s, c) => s + c.gy, 0) / dockCells.length);
    return { gx: avgGx, gy: avgGy };
  }

  // Fallback: center of southern edge
  return {
    gx: Math.floor(GRID_COLS / 2),
    gy: CITY_ORIGIN_Y + CITY_ROWS + 2,
  };
}

export function computeShippingLanes() {
  DOCK_ZONE = findDockZone();
  const dockPos = worldToScreen(DOCK_ZONE.gx, DOCK_ZONE.gy);

  SHIPPING_LANES = CHAIN_ISLANDS.map(island => {
    const islandCenterGx = island.gx + 2;
    const islandCenterGy = island.gy + 2;
    const islandPos = worldToScreen(islandCenterGx, islandCenterGy);

    // Build waypoints from dock to island through water
    // Add a midpoint for smoother sailing
    const midGx = Math.round((DOCK_ZONE.gx + islandCenterGx) / 2);
    const midGy = Math.round((DOCK_ZONE.gy + islandCenterGy) / 2);
    const midPos = worldToScreen(midGx, midGy);

    // For corner islands, add a second midpoint for a curved path
    const waypoints = [
      { x: dockPos.x, y: dockPos.y, gx: DOCK_ZONE.gx, gy: DOCK_ZONE.gy },
    ];

    // Add intermediate waypoint for longer routes
    const totalDist = Math.abs(islandCenterGx - DOCK_ZONE.gx) + Math.abs(islandCenterGy - DOCK_ZONE.gy);
    if (totalDist > 100) {
      // Add an extra waypoint for very long routes
      const quarterGx = Math.round(DOCK_ZONE.gx + (islandCenterGx - DOCK_ZONE.gx) * 0.33);
      const quarterGy = Math.round(DOCK_ZONE.gy + (islandCenterGy - DOCK_ZONE.gy) * 0.33);
      const quarterPos = worldToScreen(quarterGx, quarterGy);
      waypoints.push({ x: quarterPos.x, y: quarterPos.y, gx: quarterGx, gy: quarterGy });
    }

    waypoints.push({ x: midPos.x, y: midPos.y, gx: midGx, gy: midGy });
    waypoints.push({ x: islandPos.x, y: islandPos.y, gx: islandCenterGx, gy: islandCenterGy });

    return {
      chain: island.chain,
      label: island.label,
      color: island.color,
      waypoints,
    };
  });

  console.log(`[ShippingLanes] Created ${SHIPPING_LANES.length} lanes from dock at (${DOCK_ZONE.gx}, ${DOCK_ZONE.gy})`);
}

export function getShippingLanes() {
  return SHIPPING_LANES;
}

export function getDockZone() {
  return DOCK_ZONE;
}

export function isWaterCell(cellType) {
  return cellType === CELL.WATER_DEEP ||
         cellType === CELL.WATER_MID ||
         cellType === CELL.WATER_SHLW ||
         cellType === CELL.WATER_FOAM;
}
