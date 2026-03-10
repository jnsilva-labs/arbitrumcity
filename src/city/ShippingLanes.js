// ShippingLanes.js
// Defines shipping lanes from dock zone to chain islands.
// Boats follow these lanes for realistic harbor traffic.
// All lanes route through WATER cells — never through the city.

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

// Build waypoints that route AROUND the city through water.
// Northern islands (gy < city midpoint) need to go around the coast edge,
// not straight through the city.
function buildWaypointsToIsland(dockGx, dockGy, islandGx, islandGy) {
  const cityTop = CITY_ORIGIN_Y - 1;    // Top edge of city + coast
  const cityBot = CITY_ORIGIN_Y + CITY_ROWS + 1; // Bottom edge
  const cityLeft = CITY_ORIGIN_X - 1;   // Left edge
  const cityRight = CITY_ORIGIN_X + CITY_COLS + 1; // Right edge

  const isNorth = islandGy < CITY_ORIGIN_Y + CITY_ROWS / 2;
  const isEast = islandGx > GRID_COLS / 2;

  const wp = [{ gx: dockGx, gy: dockGy }];

  if (isNorth) {
    // Island is north of city — must route around a side edge
    if (isEast) {
      // ETH (NE corner): dock → SE corner of water → east edge → NE → island
      wp.push({ gx: cityRight + 2, gy: cityBot + 2 });  // SE water corner
      wp.push({ gx: GRID_COLS - 3, gy: cityBot + 2 });  // Far east, south of city
      wp.push({ gx: GRID_COLS - 3, gy: cityTop - 2 });  // Far east, north of city
    } else {
      // BASE (NW corner): dock → SW corner of water → west edge → NW → island
      wp.push({ gx: cityLeft - 2, gy: cityBot + 2 });   // SW water corner
      wp.push({ gx: 3, gy: cityBot + 2 });               // Far west, south of city
      wp.push({ gx: 3, gy: cityTop - 2 });               // Far west, north of city
    }
  } else {
    // Island is south of city — direct route through southern water is fine
    // Just add a midpoint for smoother sailing
    const midGx = Math.round((dockGx + islandGx) / 2);
    const midGy = Math.round((dockGy + islandGy) / 2);
    wp.push({ gx: midGx, gy: midGy });
  }

  wp.push({ gx: islandGx, gy: islandGy });
  return wp;
}

export function computeShippingLanes() {
  DOCK_ZONE = findDockZone();

  SHIPPING_LANES = CHAIN_ISLANDS.map(island => {
    const islandCenterGx = island.gx + 2;
    const islandCenterGy = island.gy + 2;

    // Build waypoints that route around the city through water
    const gridWaypoints = buildWaypointsToIsland(
      DOCK_ZONE.gx, DOCK_ZONE.gy,
      islandCenterGx, islandCenterGy,
    );

    // Convert grid coords to screen coords
    const waypoints = gridWaypoints.map(wp => {
      const pos = worldToScreen(wp.gx, wp.gy);
      return { x: pos.x, y: pos.y, gx: wp.gx, gy: wp.gy };
    });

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
