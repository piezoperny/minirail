import { CONFIG, mulberry32 } from './state.js';

export const MILANO_BOUNDS = {
  minX: -1000,
  maxX: 1000,
  minY: -620,
  maxY: 540,
  width: 2000,
  height: 1160,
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

function lerpPoint(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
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
    kind = 'station',
    shape = null,
    subtype = null,
    name,
    cityCode = null,
    crestColor = null,
    airportCode = null,
    venueKind = null,
  } = spec;

  let capacity = spec.capacity;
  if (typeof capacity !== 'number') {
    if (kind === 'factory') {
      capacity = CONFIG.FACTORY_CAPACITY ?? 8;
    } else if (airportCode) {
      capacity = CONFIG.AIRPORT_CAPACITY ?? 12;
    } else if (venueKind) {
      capacity = CONFIG.VENUE_CAPACITY ?? 10;
    } else {
      capacity = 6;
    }
  }

  return {
    id,
    x,
    y,
    kind,
    shape: kind === 'factory' ? null : (shape ?? 'circle'),
    subtype: subtype ?? (kind === 'factory' ? 'factory' : (airportCode ? 'airport' : (venueKind ?? 'station'))),
    name,
    cityCode,
    crestColor,
    airportCode,
    venueKind,
    isInterchange: false,
    needsFreightCue: false,
    queueAngle: 0,
    capacity,
    queue: [],
    overflowTimer: 0,
    spawnTimer: 2.5 + (id % 3) * 1.1,
    flightTimer: airportCode ? 20 : undefined,
    eventTimer: venueKind ? 30 : undefined,
    pulse: 0,
    hoverScale: 1.0,
    hoverVel: 0,
  };
}

function createFacetedMountain(id, name, x, y, rx, ry, angle, peakSpecs) {
  // Clean angular footprint polygon used for tunnel detection and station clearance
  const outerPoly = [
    { x: x - rx * 0.72, y: y - ry },
    { x: x + rx * 0.72, y: y - ry },
    { x: x + rx, y: y - ry * 0.2 },
    { x: x + rx * 0.88, y: y + ry * 0.65 },
    { x: x + rx * 0.56, y: y + ry },
    { x: x - rx * 0.56, y: y + ry },
    { x: x - rx * 0.88, y: y + ry * 0.65 },
    { x: x - rx, y: y - ry * 0.2 },
  ];

  const peaks = peakSpecs.map((p) => {
    const apex = { x: x + p.ox, y: y + p.oy - p.h };
    const leftBase = { x: x + p.ox - p.w, y: y + p.oy };
    const rightBase = { x: x + p.ox + p.w, y: y + p.oy };
    const midBase = { x: x + p.ox + p.w * 0.08, y: y + p.oy + p.h * 0.12 };
    const snowRatio = p.snowRatio ?? 0.34;

    const snowLeft = lerpPoint(apex, leftBase, snowRatio);
    const snowMid = lerpPoint(apex, midBase, snowRatio * 1.16);
    const snowRight = lerpPoint(apex, rightBase, snowRatio * 0.92);

    return {
      cx: apex.x,
      cy: apex.y,
      leftPoly: [apex, leftBase, midBase],
      rightPoly: [apex, midBase, rightBase],
      snowPoly: [apex, snowLeft, snowMid, snowRight],
    };
  });

  return { id, name, x, y, rx, ry, angle, outerPoly, peaks };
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

function createLagoMaggiore() {
  const id = 1;
  const x = -795;
  const y = -518;
  const rx = 62;
  const ry = 108;

  // Strictly octilinear (0° / 45° / 90°) NNE-SSW basin tapering into the Ticino outlet
  const points = [
    { x: -795, y: -625 },
    { x: -745, y: -625 },
    { x: -730, y: -610 },
    { x: -730, y: -540 },
    { x: -760, y: -510 },
    { x: -760, y: -425 },
    { x: -775, y: -410 },
    { x: -795, y: -410 },
    { x: -855, y: -470 },
    { x: -855, y: -565 },
  ];

  return { id, name: 'Lago Maggiore', x, y, rx, ry, points, haloPoints: [] };
}

function createLagoDiComo() {
  const id = 2;
  const x = 455;
  const y = -515;
  const rx = 100;
  const ry = 95;

  // Iconic inverted-Y (Λ) strictly octilinear (0° / 45° / 90°) basin; SE Lecco leg feeds Adda
  const points = [
    { x: 430, y: -610 },
    { x: 480, y: -610 },
    { x: 480, y: -520 },
    { x: 555, y: -445 },
    { x: 555, y: -420 },
    { x: 525, y: -420 },
    { x: 460, y: -485 },
    { x: 450, y: -485 },
    { x: 385, y: -420 },
    { x: 355, y: -420 },
    { x: 355, y: -445 },
    { x: 430, y: -520 },
  ];

  return { id, name: 'Lago di Como', x, y, rx, ry, points, haloPoints: [] };
}

function createIdroscaloLake() {
  const id = 3;
  const x = 435;
  const y = 55;
  const rx = 18;
  const ry = 55;

  // Crisp elongated octilinear basin immediately east of Linate (LIN)
  const points = [
    { x: 427, y: 0 },
    { x: 443, y: 0 },
    { x: 453, y: 10 },
    { x: 453, y: 100 },
    { x: 443, y: 110 },
    { x: 427, y: 110 },
    { x: 417, y: 100 },
    { x: 417, y: 10 },
  ];

  return { id, name: 'Idroscalo', x, y, rx, ry, points, haloPoints: [] };
}

function createMilanoRivers() {
  // Strictly octilinear (0° / 45° / 90°) schematic ribbons with chamfered bends
  // Ticino exits south tip of Lago Maggiore and keeps Malpensa (MXP) west (x < -690)
  const ticinoPoints = [
    { x: -775, y: -420 },
    { x: -705, y: -350 },
    { x: -705, y: -145 },
    { x: -605, y: -45 },
    { x: -605, y: 135 },
    { x: -365, y: 375 },
    { x: -365, y: 495 },
    { x: -170, y: 690 },
  ];

  // Adda exits Ramo di Lecco of Lago di Como and keeps Bergamo & BGY east (x > 665)
  const addaPoints = [
    { x: 540, y: -425 },
    { x: 540, y: -340 },
    { x: 580, y: -300 },
    { x: 580, y: -100 },
    { x: 630, y: -50 },
    { x: 630, y: 290 },
    { x: 710, y: 370 },
    { x: 710, y: 540 },
    { x: 790, y: 620 },
  ];

  return [
    { name: 'Ticino', points: ticinoPoints, halfWidth: 23 },
    { name: 'Adda', points: addaPoints, halfWidth: 22 },
  ];
}

function createMilanoCanals() {
  // Strictly octilinear (0° / 45° / 90°) schematic canals connecting Ticino, Darsena & Adda
  const naviglioGrande = [
    { x: -605, y: 15 },
    { x: -490, y: 130 },
    { x: -80, y: 130 },
  ];

  const naviglioPavese = [
    { x: -80, y: 130 },
    { x: -80, y: 310 },
    { x: -150, y: 380 },
    { x: -150, y: 520 },
  ];

  const cerchia = [
    { x: -100, y: 45 },
    { x: -100, y: 110 },
    { x: -80, y: 130 },
    { x: 10, y: 130 },
    { x: 60, y: 80 },
    { x: 60, y: 25 },
  ];

  const martesana = [
    { x: 580, y: -180 },
    { x: 190, y: -180 },
    { x: 120, y: -110 },
  ];

  const lambro = [
    { x: 215, y: -495 },
    { x: 215, y: -415 },
    { x: 285, y: -345 },
    { x: 285, y: 165 },
    { x: 445, y: 325 },
    { x: 445, y: 555 },
    { x: 510, y: 620 },
  ];

  return [
    { name: 'Naviglio Grande', points: naviglioGrande, width: 6.5 },
    { name: 'Naviglio Pavese', points: naviglioPavese, width: 5.8 },
    { name: 'Darsena', points: [{ x: -80, y: 130 }], width: 11.5 },
    { name: 'Cerchia', points: cerchia, width: 4.2 },
    { name: 'Naviglio Martesana', points: martesana, width: 5.8 },
    { name: 'Lambro', points: lambro, width: 8.5 },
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
    if (spec.name === 'Como') {
      return y < -485 && x > -120 && x < 170;
    }
    if (spec.name === 'Busto Arsizio') {
      return x > -590 && x < -420 && y < -200;
    }
    if (spec.name === 'Abbiategrasso') {
      return x > -565 && x < -350;
    }
    if (spec.name === 'Treviglio') {
      return x > 360 && x < 530;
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
      name: 'Porta Garibaldi',
      kind: 'station',
      shape: 'circle',
      capacity: 6,
      x: -95,
      y: -50,
      wave: 0,
    },
    {
      id: 2,
      name: 'Cadorna',
      kind: 'station',
      shape: 'triangle',
      capacity: 6,
      x: -175,
      y: 72,
      wave: 0,
    },
    {
      id: 3,
      name: 'Milano Centrale',
      kind: 'station',
      shape: 'square',
      capacity: 8,
      cityCode: 'MC',
      crestColor: '#E2231A',
      x: 55,
      y: -60,
      wave: 0,
    },
    {
      id: 4,
      name: 'Bicocca Pirelli',
      kind: 'factory',
      shape: null,
      capacity: 8,
      x: 95,
      y: -195,
      wave: 0,
    },
  ];
}

function buildExpansionSchedule(rng) {
  // Wave 1 (5 stations): Duomo, Sesto Rondò, Rogoredo, Sesto Steelworks, Linate (always 5th)
  const wave1Minor = shuffleInPlace(
    [
      { name: 'Sesto Rondò', kind: 'station', shape: 'triangle', capacity: 6, x: -75, y: -220, wave: 1 },
      { name: 'Rogoredo', kind: 'station', shape: 'circle', capacity: 6, x: 165, y: 215, wave: 1 },
      { name: 'Sesto Steelworks', kind: 'factory', shape: null, capacity: 8, x: 215, y: -275, wave: 1 },
    ],
    rng
  );
  const wave1 = [
    { name: 'Duomo', kind: 'station', shape: 'pentagon', venueKind: 'duomo', capacity: 10, x: 0, y: 70, wave: 1 },
    ...wave1Minor,
    { name: 'Linate', kind: 'station', shape: 'cross', airportCode: 'LIN', capacity: 12, x: 355, y: 55, wave: 1 },
  ];

  // Wave 2 (5 stations): San Siro, Bovisa, Monza, Lambrate, Abbiategrasso
  const wave2Minor = shuffleInPlace(
    [
      { name: 'Bovisa', kind: 'station', shape: 'square', capacity: 6, x: -240, y: -165, wave: 2 },
      { name: 'Monza', kind: 'station', shape: 'circle', capacity: 6, x: 145, y: -400, wave: 2 },
      { name: 'Lambrate', kind: 'station', shape: 'triangle', capacity: 6, x: 205, y: -65, wave: 2 },
      { name: 'Abbiategrasso', kind: 'station', shape: 'square', capacity: 6, x: -455, y: 155, wave: 2 },
    ],
    rng
  );
  const wave2 = [
    { name: 'San Siro', kind: 'station', shape: 'star', venueKind: 'stadium', capacity: 10, x: -335, y: 20, wave: 2 },
    ...wave2Minor,
  ];

  // Wave 3 (5 stations): Malpensa (always opens Wave 3), Fiera Milano, Rho Industrial, Como, Navigli
  const wave3Minor = shuffleInPlace(
    [
      { name: 'Rho Industrial', kind: 'factory', shape: null, capacity: 8, x: -485, y: -15, wave: 3 },
      { name: 'Como', kind: 'station', shape: 'circle', capacity: 6, x: -25, y: -525, wave: 3 },
      { name: 'Navigli', kind: 'station', shape: 'triangle', capacity: 6, x: -140, y: 215, wave: 3 },
    ],
    rng
  );
  const wave3 = [
    { name: 'Malpensa', kind: 'station', shape: 'cross', airportCode: 'MXP', capacity: 12, x: -835, y: -185, wave: 3 },
    { name: 'Fiera Milano', kind: 'station', shape: 'diamond', venueKind: 'expo', capacity: 10, x: -420, y: -155, wave: 3 },
    ...wave3Minor,
  ];

  // Wave 4 (6 stations): Politecnico, Bergamo + Orio al Serio (BGY) together, Treviglio, Busto Arsizio, San Donato
  const wave4Minor = shuffleInPlace(
    [
      { name: 'Treviglio', kind: 'station', shape: 'square', capacity: 6, x: 445, y: -285, wave: 4 },
      { name: 'Busto Arsizio', kind: 'station', shape: 'triangle', capacity: 6, x: -515, y: -295, wave: 4 },
      { name: 'San Donato', kind: 'station', shape: 'circle', capacity: 6, x: 305, y: 265, wave: 4 },
    ],
    rng
  );
  const wave4 = [
    { name: 'Politecnico', kind: 'station', shape: 'diamond', venueKind: 'campus', capacity: 10, x: 150, y: 75, wave: 4 },
    {
      name: 'Bergamo',
      kind: 'station',
      shape: 'pentagon',
      cityCode: 'BG',
      crestColor: '#2B6CB0',
      capacity: 8,
      x: 785,
      y: -235,
      wave: 4,
    },
    { name: 'Orio al Serio', kind: 'station', shape: 'cross', airportCode: 'BGY', capacity: 12, x: 850, y: -80, wave: 4 },
    ...wave4Minor,
  ];

  return [...wave1, ...wave2, ...wave3, ...wave4];
}

function hydrateStationMetadata(st, spec, rng) {
  st.kind = spec.kind;
  st.shape = spec.kind === 'factory' ? null : (spec.shape ?? st.shape ?? 'circle');
  st.wave = spec.wave ?? 0;

  if (spec.cityCode && !st.cityCode) st.cityCode = spec.cityCode;
  if (spec.crestColor && !st.crestColor) st.crestColor = spec.crestColor;

  if (typeof spec.capacity === 'number') {
    st.capacity = spec.capacity;
  } else if (spec.kind === 'factory') {
    st.capacity = CONFIG.FACTORY_CAPACITY ?? 8;
  }

  if (spec.airportCode) {
    st.airportCode = st.airportCode || spec.airportCode;
    st.capacity = spec.capacity ?? CONFIG.AIRPORT_CAPACITY ?? 12;
    if (typeof st.flightTimer !== 'number') {
      st.flightTimer = 16 + rng() * 8;
    }
  }

  if (spec.venueKind) {
    st.venueKind = st.venueKind || spec.venueKind;
    st.capacity = spec.capacity ?? CONFIG.VENUE_CAPACITY ?? 10;
    if (typeof st.eventTimer !== 'number') {
      st.eventTimer = 22 + rng() * 14;
    }
  }

  return st;
}

function createMilanoWatermarks() {
  return [
    { text: 'LAGO MAGGIORE', x: -795, y: -518, angle: -Math.PI / 2, size: 9.5, kind: 'water' },
    { text: 'LAGO DI COMO', x: 455, y: -558, angle: 0.0, size: 9.5, kind: 'water' },
    { text: 'FIUME TICINO', x: -485, y: 270, angle: Math.PI / 4, size: 9.5, kind: 'water' },
    { text: 'FIUME ADDA', x: 652, y: 120, angle: Math.PI / 2, size: 9.5, kind: 'water' },
    { text: 'LAMBRO', x: 304, y: -125, angle: Math.PI / 2, size: 8.5, kind: 'water' },
    { text: 'NAVIGLIO GRANDE', x: -290, y: 146, angle: 0.0, size: 8.5, kind: 'water' },
    { text: 'MARTESANA', x: 365, y: -194, angle: 0.0, size: 8.5, kind: 'water' },
    { text: 'IDROSCALO', x: 472, y: 55, angle: -Math.PI / 2, size: 8.5, kind: 'water' },
    { text: 'PREALPI LOMBARDE', x: 180, y: -482, angle: 0.0, size: 10.5, kind: 'terrain' },
  ];
}

export function buildMilanoWorld(state, helpers = {}) {
  const createStation =
    typeof helpers.createStation === 'function' ? helpers.createStation : fallbackCreateStation;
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
  const lakes = [createLagoMaggiore(), createLagoDiComo(), createIdroscaloLake()];
  const canals = createMilanoCanals();

  // Northern faceted geometric Alpine band (y <= -445), clear of Day-1 central viewport
  const mountains = [
    createFacetedMountain(1, 'Prealpi Varesine', -545, -555, 175, 58, 0, [
      { ox: -85, oy: 30, w: 58, h: 72, snowRatio: 0.34 },
      { ox: -5, oy: 36, w: 68, h: 86, snowRatio: 0.36 },
      { ox: 82, oy: 32, w: 56, h: 70, snowRatio: 0.32 },
    ]),
    createFacetedMountain(2, 'Triangolo Lariano', 180, -560, 155, 56, 0, [
      { ox: -72, oy: 30, w: 54, h: 68, snowRatio: 0.32 },
      { ox: 4, oy: 34, w: 64, h: 84, snowRatio: 0.36 },
      { ox: 78, oy: 28, w: 52, h: 66, snowRatio: 0.32 },
    ]),
    createFacetedMountain(3, 'Prealpi Orobie', 745, -545, 170, 60, 0, [
      { ox: -82, oy: 34, w: 56, h: 72, snowRatio: 0.34 },
      { ox: 2, oy: 38, w: 68, h: 88, snowRatio: 0.36 },
      { ox: 84, oy: 30, w: 54, h: 68, snowRatio: 0.32 },
    ]),
    createFacetedMountain(4, 'Monte Barro / Grigne Spur', -25, -445, 92, 26, 0, [
      { ox: -32, oy: 16, w: 34, h: 38, snowRatio: 0.3 },
      { ox: 26, oy: 18, w: 38, h: 42, snowRatio: 0.32 },
    ]),
  ];

  const hills = [
    createOrganicHill(1, 115, -335, 112, 58, -0.14, rng),
    createOrganicHill(2, -285, -95, 78, 52, 0.22, rng),
  ];
  hills[0].name = 'Colli della Brianza';
  hills[1].name = 'Monte Stella';

  state.rivers = rivers;
  state.river = rivers[0];
  state.lakes = lakes;
  state.canals = canals;
  state.mountains = mountains;
  state.hills = hills;
  state.watermarks = createMilanoWatermarks();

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
    state.onboarding.starterIds = { circleId: 1, triangleId: 2, squareId: 3, factoryId: 4 };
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
