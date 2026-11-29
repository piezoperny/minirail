import { CONFIG, mulberry32 } from './state.js';

export const MILANO_BOUNDS = {
  minX: -980,
  maxX: 980,
  minY: -550,
  maxY: 480,
  width: 1960,
  height: 1030,
};

export const MILANO_MIN_STATION_SPACING = 135;

function dist2(ax, ay, bx, by) {
  const dx = ax - bx;
  const dy = ay - by;
  return dx * dx + dy * dy;
}

function pointToSegmentDistSq(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const wx = px - ax;
  const wy = py - ay;
  const lenSq = vx * vx + vy * vy;
  if (lenSq === 0) return dist2(px, py, ax, ay);
  const t = Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  const projX = ax + t * vx;
  const projY = ay + t * vy;
  return dist2(px, py, projX, projY);
}

function isPointInPolygon(poly, px, py) {
  if (!Array.isArray(poly) || poly.length < 3) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;
    const denom = yj - yi;
    const intersect =
      (yi > py) !== (yj > py) &&
      px < ((xj - xi) * (py - yi)) / (denom === 0 ? 1e-12 : denom) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distanceToPolyBoundary(poly, px, py) {
  if (!Array.isArray(poly) || poly.length < 2) return Infinity;
  let minSq = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const dSq = pointToSegmentDistSq(px, py, a.x, a.y, b.x, b.y);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

function distanceToPolyline(points, px, py) {
  if (!Array.isArray(points) || points.length < 2) return Infinity;
  let minSq = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const dSq = pointToSegmentDistSq(
      px,
      py,
      points[i].x,
      points[i].y,
      points[i + 1].x,
      points[i + 1].y
    );
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

function catmullRomSpline(control, stepsPerSeg = 14) {
  const points = [];
  for (let i = 0; i < control.length - 1; i++) {
    const p0 = control[Math.max(0, i - 1)];
    const p1 = control[i];
    const p2 = control[i + 1];
    const p3 = control[Math.min(control.length - 1, i + 2)];
    for (let s = 0; s < stepsPerSeg; s++) {
      const t = s / stepsPerSeg;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const y =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      points.push({ x, y });
    }
  }
  points.push({ ...control[control.length - 1] });
  return points;
}

function shuffleInPlace(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function fallbackCreateStation(id, x, y, spec) {
  const {
    kind,
    subtype,
    name,
    tier = 1,
    cityCode = null,
    crestColor = null,
    airportCode = null,
    venueKind = null,
  } = spec;

  let capacity = 6;
  let goodsTarget = null;
  if (kind === 'settlement') {
    const tierCfg = CONFIG.SETTLEMENT_TIERS?.[tier] || CONFIG.SETTLEMENT_TIERS?.[1] || { capacity: 6, goodsTarget: 4 };
    capacity = tierCfg.capacity;
    goodsTarget = tierCfg.goodsTarget;
  } else if (kind === 'factory') {
    capacity = 8;
  } else if (kind === 'airport') {
    capacity = CONFIG.AIRPORT_CAPACITY ?? 12;
  } else if (kind === 'venue') {
    capacity = CONFIG.VENUE_CAPACITY ?? 10;
  }

  return {
    id,
    x,
    y,
    kind,
    subtype,
    name,
    tier,
    cityCode,
    crestColor,
    airportCode,
    venueKind,
    goodsProgress: 0,
    goodsTarget,
    buildingSeeds: [],
    isInterchange: false,
    needsFreightCue: false,
    queueAngle: 0,
    inputBuffer: 0,
    processProgress: 0,
    capacity,
    queue: [],
    overflowTimer: 0,
    spawnTimer: 2.5 + (id % 3) * 1.1,
    flightTimer: kind === 'airport' ? 20 : undefined,
    eventTimer: kind === 'venue' ? 30 : undefined,
    pulse: 0,
    hoverScale: 1.0,
    hoverVel: 0,
  };
}

function fallbackCreateMountain(id, x, y, rx, ry, angle, rng) {
  const verts = 12;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const outerPoly = [];
  const innerPoly = [];
  const peakPoly = [];

  for (let i = 0; i < verts; i++) {
    const theta = (i / verts) * Math.PI * 2;
    const facet = 0.85 + rng() * 0.25;
    const lx = Math.cos(theta) * rx * facet;
    const ly = Math.sin(theta) * ry * facet;
    outerPoly.push({ x: x + lx * cos - ly * sin, y: y + lx * sin + ly * cos });

    const inFacet = facet * 0.6;
    innerPoly.push({
      x: x + Math.cos(theta) * rx * inFacet * cos - Math.sin(theta) * ry * inFacet * sin,
      y: y + Math.cos(theta) * rx * inFacet * sin + Math.sin(theta) * ry * inFacet * cos,
    });

    const pkFacet = facet * 0.3;
    peakPoly.push({
      x: x + Math.cos(theta) * rx * pkFacet * cos - Math.sin(theta) * ry * pkFacet * sin,
      y: y + Math.cos(theta) * rx * pkFacet * sin + Math.sin(theta) * ry * pkFacet * cos,
    });
  }

  const ridgeLine = [];
  for (let i = 0; i < 5; i++) {
    const t = i / 4 - 0.5;
    const rlx = t * rx * 1.3;
    const rly = (i % 2 === 0 ? -1 : 1) * ry * 0.12;
    ridgeLine.push({ x: x + rlx * cos - rly * sin, y: y + rlx * sin + rly * cos });
  }

  return { id, x, y, rx, ry, angle, outerPoly, innerPoly, peakPoly, ridgeLine };
}

function fallbackCreateHill(id, x, y, rx, ry, angle, rng) {
  const verts = 24;
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const scales = [1.0, 0.7, 0.42];
  const ringsPoly = scales.map((sc, rIdx) => {
    const ring = [];
    for (let i = 0; i < verts; i++) {
      const theta = (i / verts) * Math.PI * 2;
      const lobe =
        1 +
        0.12 * Math.sin(2 * theta + p1 + rIdx * 0.15) +
        0.08 * Math.cos(3 * theta + p2);
      const lx = Math.cos(theta) * rx * sc * lobe;
      const ly = Math.sin(theta) * ry * sc * lobe;
      ring.push({ x: x + lx * cos - ly * sin, y: y + lx * sin + ly * cos });
    }
    return ring;
  });
  return { id, x, y, rx, ry, angle, rings: 3, ringsPoly };
}

function createIdroscaloLake(rng) {
  const id = 1;
  const x = 435;
  const y = 45;
  const rx = 21;
  const ry = 66;
  const rot = -0.07;
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const verts = 26;
  const p1 = rng() * Math.PI * 2;
  const points = [];
  const haloPoints = [];

  for (let i = 0; i < verts; i++) {
    const theta = (i / verts) * Math.PI * 2;
    const lobe = 1 + 0.08 * Math.sin(2 * theta + p1) + 0.04 * Math.cos(3 * theta);
    const lx = Math.cos(theta) * rx * lobe;
    const ly = Math.sin(theta) * ry * lobe;
    points.push({
      x: x + lx * cos - ly * sin,
      y: y + lx * sin + ly * cos,
    });

    const hlx = Math.cos(theta) * (rx * lobe + 12);
    const hly = Math.sin(theta) * (ry * lobe + 12);
    haloPoints.push({
      x: x + hlx * cos - hly * sin,
      y: y + hlx * sin + hly * cos,
    });
  }

  return { id, name: 'Idroscalo', x, y, rx, ry, points, haloPoints };
}

function createMilanoRivers() {
  const ticinoControl = [
    { x: -625, y: -820 },
    { x: -635, y: -560 },
    { x: -650, y: -300 },
    { x: -640, y: -60 },
    { x: -635, y: 145 },
    { x: -660, y: 360 },
    { x: -675, y: 600 },
    { x: -685, y: 820 },
  ];

  const addaControl = [
    { x: 605, y: -820 },
    { x: 615, y: -550 },
    { x: 620, y: -280 },
    { x: 605, y: -60 },
    { x: 600, y: 180 },
    { x: 625, y: 420 },
    { x: 640, y: 650 },
    { x: 650, y: 820 },
  ];

  const lambroControl = [
    { x: 225, y: -820 },
    { x: 230, y: -550 },
    { x: 230, y: -355 },
    { x: 232, y: -260 },
    { x: 272, y: -75 },
    { x: 266, y: 55 },
    { x: 242, y: 250 },
    { x: 235, y: 520 },
    { x: 230, y: 820 },
  ];

  return [
    { name: 'Ticino', points: catmullRomSpline(ticinoControl, 14), halfWidth: 24 },
    { name: 'Adda', points: catmullRomSpline(addaControl, 14), halfWidth: 23 },
    { name: 'Lambro', points: catmullRomSpline(lambroControl, 14), halfWidth: 16 },
  ];
}

function createMilanoCanals() {
  const naviglioGrandeControl = [
    { x: -85, y: 130 },
    { x: -205, y: 162 },
    { x: -335, y: 196 },
    { x: -460, y: 228 },
    { x: -580, y: 260 },
  ];

  const naviglioPaveseControl = [
    { x: -85, y: 130 },
    { x: -94, y: 235 },
    { x: -106, y: 345 },
    { x: -118, y: 455 },
    { x: -130, y: 560 },
  ];

  const darsenaControl = [
    { x: -105, y: 125 },
    { x: -95, y: 128 },
    { x: -85, y: 130 },
    { x: -72, y: 132 },
    { x: -60, y: 135 },
  ];

  return [
    { name: 'Naviglio Grande', points: catmullRomSpline(naviglioGrandeControl, 10), width: 6.5 },
    { name: 'Naviglio Pavese', points: catmullRomSpline(naviglioPaveseControl, 10), width: 5.5 },
    { name: 'Darsena', points: catmullRomSpline(darsenaControl, 6), width: 14 },
  ];
}

function isClearForStation(x, y, placed, terrain, minSpacing, regionCheck) {
  if (typeof regionCheck === 'function' && !regionCheck(x, y)) {
    return false;
  }

  for (const r of terrain.rivers) {
    const margin = (r.halfWidth || 24) + 30;
    if (distanceToPolyline(r.points, x, y) <= margin) {
      return false;
    }
  }

  for (const l of terrain.lakes) {
    if (isPointInPolygon(l.points, x, y) || distanceToPolyBoundary(l.points, x, y) <= 32) {
      return false;
    }
  }

  for (const m of terrain.mountains) {
    if (isPointInPolygon(m.outerPoly, x, y) || distanceToPolyBoundary(m.outerPoly, x, y) <= 22) {
      return false;
    }
  }

  for (const p of placed) {
    if (Math.hypot(p.x - x, p.y - y) < minSpacing) {
      return false;
    }
  }

  return true;
}

function buildRegionConstraint(spec) {
  return (x, y) => {
    if (x < MILANO_BOUNDS.minX || x > MILANO_BOUNDS.maxX) return false;
    if (y < MILANO_BOUNDS.minY - 10 || y > MILANO_BOUNDS.maxY) return false;
    if (spec.airportCode === 'LIN') {
      return x > 280 && x < 410 && Math.abs(y - 55) < 90;
    }
    if (spec.airportCode === 'MXP') {
      return x < -690;
    }
    if (spec.airportCode === 'BGY' || spec.name === 'Bergamo') {
      return x > 665;
    }
    if (spec.name === 'Alpine Quarry') {
      return y < -485 && x > -120 && x < 170;
    }
    if (spec.name === 'Busto Arsizio') {
      return x > -590 && x < -420 && y < -200;
    }
    if (spec.name === 'Ticino Timber') {
      return x > -585 && x < -350;
    }
    if (spec.name === 'Adda Quarry') {
      return x > 380 && x < 565;
    }
    return true;
  };
}

function resolveStationPosition(spec, placed, terrain, minSpacing) {
  const regionCheck = buildRegionConstraint(spec);
  if (isClearForStation(spec.x, spec.y, placed, terrain, minSpacing, regionCheck)) {
    return { x: spec.x, y: spec.y };
  }

  for (let radius = 8; radius <= 180; radius += 8) {
    const steps = 24;
    for (let k = 0; k < steps; k++) {
      const ang = (k / steps) * Math.PI * 2;
      const cx = Math.round(spec.x + Math.cos(ang) * radius);
      const cy = Math.round(spec.y + Math.sin(ang) * radius);
      if (isClearForStation(cx, cy, placed, terrain, minSpacing, regionCheck)) {
        return { x: cx, y: cy };
      }
    }
  }

  return { x: spec.x, y: spec.y };
}

function buildStarterSpecs() {
  return [
    {
      id: 1,
      name: 'Milano Centrale',
      kind: 'settlement',
      subtype: 'city',
      tier: 3,
      code: 'MC',
      cityCode: 'MC',
      color: '#E2231A',
      crestColor: '#E2231A',
      x: 55,
      y: -85,
      wave: 0,
    },
    {
      id: 2,
      name: 'Porta Garibaldi',
      kind: 'settlement',
      subtype: 'hamlet',
      tier: 1,
      x: -125,
      y: -45,
      wave: 0,
    },
    {
      id: 3,
      name: 'Parco Nord Timber',
      kind: 'resource',
      subtype: 'forest',
      x: -55,
      y: -245,
      wave: 0,
    },
    {
      id: 4,
      name: 'Bicocca Pirelli',
      kind: 'factory',
      subtype: 'factory',
      x: 155,
      y: -210,
      wave: 0,
    },
  ];
}

function buildExpansionSchedule(rng) {
  // Wave 1 (5 stations): Duomo, Cadorna, Rogoredo, Sesto Steelworks, Linate (always 5th)
  const wave1Minor = shuffleInPlace(
    [
      { name: 'Cadorna', kind: 'settlement', subtype: 'hamlet', tier: 1, x: -165, y: 85, wave: 1 },
      { name: 'Rogoredo', kind: 'settlement', subtype: 'hamlet', tier: 1, x: 170, y: 230, wave: 1 },
      { name: 'Sesto Steelworks', kind: 'factory', subtype: 'factory', x: 295, y: -260, wave: 1 },
    ],
    rng
  );
  const wave1 = [
    { name: 'Duomo', kind: 'venue', subtype: 'duomo', venueKind: 'duomo', x: -10, y: 45, wave: 1 },
    ...wave1Minor,
    { name: 'Linate', kind: 'airport', subtype: 'airport', airportCode: 'LIN', x: 365, y: 55, wave: 1 },
  ];

  // Wave 2 (5 stations): San Siro, Bovisa, Monza, Lambrate, Ticino Timber
  const wave2Minor = shuffleInPlace(
    [
      { name: 'Bovisa', kind: 'settlement', subtype: 'hamlet', tier: 1, x: -245, y: -180, wave: 2 },
      { name: 'Monza', kind: 'settlement', subtype: 'hamlet', tier: 1, x: 160, y: -355, wave: 2 },
      { name: 'Lambrate', kind: 'settlement', subtype: 'hamlet', tier: 1, x: 215, y: -75, wave: 2 },
      { name: 'Ticino Timber', kind: 'resource', subtype: 'forest', x: -520, y: 145, wave: 2 },
    ],
    rng
  );
  const wave2 = [
    { name: 'San Siro', kind: 'venue', subtype: 'stadium', venueKind: 'stadium', x: -345, y: 25, wave: 2 },
    ...wave2Minor,
  ];

  // Wave 3 (5 stations): Malpensa (always opens Wave 3), Fiera Milano, Rho Industrial, Alpine Quarry, Navigli
  const wave3Minor = shuffleInPlace(
    [
      { name: 'Rho Industrial', kind: 'factory', subtype: 'factory', x: -490, y: -25, wave: 3 },
      { name: 'Alpine Quarry', kind: 'resource', subtype: 'mine', x: 25, y: -515, wave: 3 },
      { name: 'Navigli', kind: 'settlement', subtype: 'hamlet', tier: 1, x: -155, y: 225, wave: 3 },
    ],
    rng
  );
  const wave3 = [
    { name: 'Malpensa', kind: 'airport', subtype: 'airport', airportCode: 'MXP', x: -840, y: -185, wave: 3 },
    { name: 'Fiera Milano', kind: 'venue', subtype: 'expo', venueKind: 'expo', x: -445, y: -170, wave: 3 },
    ...wave3Minor,
  ];

  // Wave 4 (6 stations): Politecnico, Bergamo + Orio al Serio (BGY) together, Adda Quarry, Busto Arsizio, San Donato
  const wave4Minor = shuffleInPlace(
    [
      { name: 'Adda Quarry', kind: 'resource', subtype: 'mine', x: 505, y: -280, wave: 4 },
      { name: 'Busto Arsizio', kind: 'settlement', subtype: 'hamlet', tier: 1, x: -525, y: -275, wave: 4 },
      { name: 'San Donato', kind: 'settlement', subtype: 'hamlet', tier: 1, x: 325, y: 275, wave: 4 },
    ],
    rng
  );
  const wave4 = [
    { name: 'Politecnico', kind: 'venue', subtype: 'campus', venueKind: 'campus', x: 155, y: 75, wave: 4 },
    {
      name: 'Bergamo',
      kind: 'settlement',
      subtype: 'city',
      tier: 3,
      code: 'BG',
      cityCode: 'BG',
      color: '#2B6CB0',
      crestColor: '#2B6CB0',
      x: 790,
      y: -230,
      wave: 4,
    },
    { name: 'Orio al Serio', kind: 'airport', subtype: 'airport', airportCode: 'BGY', x: 855, y: -75, wave: 4 },
    ...wave4Minor,
  ];

  return [...wave1, ...wave2, ...wave3, ...wave4];
}

function hydrateStationMetadata(st, spec, rng) {
  st.wave = spec.wave ?? 0;
  if (spec.cityCode && !st.cityCode) st.cityCode = spec.cityCode;
  if (spec.crestColor && !st.crestColor) st.crestColor = spec.crestColor;
  if (spec.kind === 'airport') {
    st.airportCode = st.airportCode || spec.airportCode;
    st.capacity = CONFIG.AIRPORT_CAPACITY ?? 12;
    if (typeof st.flightTimer !== 'number') {
      st.flightTimer = 16 + rng() * 8;
    }
  }
  if (spec.kind === 'venue') {
    st.venueKind = st.venueKind || spec.venueKind || spec.subtype;
    st.capacity = CONFIG.VENUE_CAPACITY ?? 10;
    if (typeof st.eventTimer !== 'number') {
      st.eventTimer = 22 + rng() * 14;
    }
  }
  return st;
}

export function buildMilanoWorld(state, helpers = {}) {
  const createStation =
    typeof helpers.createStation === 'function' ? helpers.createStation : fallbackCreateStation;
  const createOrganicMountain =
    typeof helpers.createOrganicMountain === 'function'
      ? helpers.createOrganicMountain
      : fallbackCreateMountain;
  const createOrganicHill =
    typeof helpers.createOrganicHill === 'function' ? helpers.createOrganicHill : fallbackCreateHill;
  const updateTargetCameraZoom =
    typeof helpers.updateTargetCameraZoom === 'function' ? helpers.updateTargetCameraZoom : null;

  const rng =
    typeof helpers.rng === 'function'
      ? helpers.rng
      : typeof state?.rng === 'function'
        ? state.rng
        : mulberry32(((state?.seed ?? 1) >>> 0));

  state.mapArchetype = 'milano';

  const rivers = createMilanoRivers();
  const lakes = [createIdroscaloLake(rng)];
  const canals = createMilanoCanals();

  // Prealps West, Prealps East, and central Grigne Prealps ridge guarding northern passes & Alpine Quarry (25, -515)
  const mountains = [
    createOrganicMountain(1, -260, -490, 175, 76, 0.08, rng),
    createOrganicMountain(2, 310, -470, 175, 74, -0.08, rng),
    createOrganicMountain(3, 25, -432, 150, 38, 0.0, rng),
  ];
  mountains[0].name = 'Prealps West';
  mountains[1].name = 'Prealps East';
  mountains[2].name = 'Grigne Prealps';

  const hills = [
    createOrganicHill(1, 90, -320, 118, 72, -0.18, rng),
    createOrganicHill(2, -290, -110, 96, 66, 0.28, rng),
  ];
  hills[0].name = 'Brianza Foothills';
  hills[1].name = 'Monte Stella';

  state.rivers = rivers;
  state.river = rivers[0];
  state.lakes = lakes;
  state.canals = canals;
  state.mountains = mountains;
  state.hills = hills;

  state.stations = [];
  state.stationById = new Map();
  state.pendingSpawns = [];
  state.nextSpawnIndex = 0;

  const terrain = { rivers, lakes, mountains };
  const placed = [];

  for (const spec of buildStarterSpecs()) {
    const pos = resolveStationPosition(spec, placed, terrain, MILANO_MIN_STATION_SPACING);
    const st = hydrateStationMetadata(createStation(spec.id, pos.x, pos.y, spec), spec, rng);
    placed.push(st);
    state.stations.push(st);
    state.stationById.set(st.id, st);
  }

  if (state.onboarding) {
    state.onboarding.starterIds = { cityId: 1, townId: 2, resourceId: 3, factoryId: 4 };
    state.onboarding.freightLineBuilt = false;
  }

  const expansion = buildExpansionSchedule(rng);
  for (const spec of expansion) {
    const id = placed.length + 1;
    const pos = resolveStationPosition(spec, placed, terrain, MILANO_MIN_STATION_SPACING);
    const st = hydrateStationMetadata(createStation(id, pos.x, pos.y, spec), spec, rng);
    placed.push(st);
    state.pendingSpawns.push(st);
  }

  if (updateTargetCameraZoom) {
    updateTargetCameraZoom(state);
    state.camera.zoom = state.camera.targetZoom;
  }

  return state;
}
