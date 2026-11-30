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

function expandPolygonOutward(pts, pad = 12) {
  if (!Array.isArray(pts) || pts.length < 3) return pts ? pts.map((p) => ({ ...p })) : [];
  let area2 = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area2 += a.x * b.y - b.x * a.y;
  }
  const sign = area2 >= 0 ? 1 : -1;

  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const curr = pts[i];
    const next = pts[(i + 1) % pts.length];

    const dx1 = curr.x - prev.x;
    const dy1 = curr.y - prev.y;
    const len1 = Math.hypot(dx1, dy1) || 1;
    const nx1 = (sign * dy1) / len1;
    const ny1 = (-sign * dx1) / len1;

    const dx2 = next.x - curr.x;
    const dy2 = next.y - curr.y;
    const len2 = Math.hypot(dx2, dy2) || 1;
    const nx2 = (sign * dy2) / len2;
    const ny2 = (-sign * dx2) / len2;

    let mx = nx1 + nx2;
    let my = ny1 + ny2;
    const mLen = Math.hypot(mx, my);
    if (mLen < 1e-4) {
      mx = nx1;
      my = ny1;
    } else {
      mx /= mLen;
      my /= mLen;
    }
    const dot = Math.max(-0.5, Math.min(1, nx1 * nx2 + ny1 * ny2));
    const miter = Math.min(1.65, 1 / Math.max(0.6, Math.sqrt((1 + dot) * 0.5)));

    out.push({
      x: curr.x + mx * pad * miter,
      y: curr.y + my * pad * miter,
    });
  }
  return out;
}

function closedCatmullRom(control, stepsPerSeg = 6) {
  const n = control.length;
  const points = [];
  for (let i = 0; i < n; i++) {
    const p0 = control[(i - 1 + n) % n];
    const p1 = control[i];
    const p2 = control[(i + 1) % n];
    const p3 = control[(i + 2) % n];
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
  return points;
}

function createLagoMaggiore(rng) {
  const id = 1;
  const x = -805;
  const y = -505;
  const rx = 55;
  const ry = 105;
  const j = () => (rng() - 0.5) * 4;

  // NW Prealpine basin tilted NNE -> SSW, tapering smoothly into the Ticino outlet at (-775, -415)
  const control = [
    { x: -770 + j(), y: -622 },
    { x: -822 + j(), y: -618 },
    { x: -852 + j(), y: -565 },
    { x: -858 + j(), y: -512 },
    { x: -835 + j(), y: -468 },
    { x: -802 + j(), y: -432 },
    { x: -775, y: -415 },
    { x: -762 + j(), y: -446 },
    { x: -754 + j(), y: -492 },
    { x: -746 + j(), y: -548 },
    { x: -748 + j(), y: -598 },
  ];

  const points = closedCatmullRom(control, 4);
  const haloPoints = expandPolygonOutward(points, 13);

  return { id, name: 'Lago Maggiore', x, y, rx, ry, points, haloPoints };
}

function createLagoDiComo(rng) {
  const id = 2;
  const x = 455;
  const y = -512;
  const rx = 100;
  const ry = 98;
  const j = () => (rng() - 0.5) * 3;

  // NE inverted-Y southern Lario & Ramo di Lecco polygon spanning x in [355..555], y in [-610..-415]
  const control = [
    { x: 436 + j(), y: -610 },
    { x: 430 + j(), y: -566 },
    { x: 418 + j(), y: -526 },
    { x: 386 + j(), y: -486 },
    { x: 360 + j(), y: -446 },
    { x: 356, y: -422 },
    { x: 376 + j(), y: -416 },
    { x: 406 + j(), y: -446 },
    { x: 436 + j(), y: -476 },
    { x: 456, y: -488 },
    { x: 480 + j(), y: -472 },
    { x: 506 + j(), y: -446 },
    { x: 528, y: -418 },
    { x: 548, y: -420 },
    { x: 552, y: -438 },
    { x: 534 + j(), y: -472 },
    { x: 506 + j(), y: -512 },
    { x: 484 + j(), y: -556 },
    { x: 478 + j(), y: -610 },
  ];

  const points = closedCatmullRom(control, 3);
  const haloPoints = expandPolygonOutward(points, 8);

  return { id, name: 'Lago di Como', x, y, rx, ry, points, haloPoints };
}

function createIdroscaloLake(rng) {
  const id = 3;
  const x = 432;
  const y = 55;
  const rx = 18;
  const ry = 54;
  const rot = -0.16;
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

    const hlx = Math.cos(theta) * (rx * lobe + 11);
    const hly = Math.sin(theta) * (ry * lobe + 11);
    haloPoints.push({
      x: x + hlx * cos - hly * sin,
      y: y + hlx * sin + hly * cos,
    });
  }

  return { id, name: 'Idroscalo', x, y, rx, ry, points, haloPoints };
}

function createMilanoRivers() {
  const ticinoControl = [
    { x: -785, y: -430 },
    { x: -725, y: -285 },
    { x: -670, y: -140 },
    { x: -605, y: 10 },
    { x: -520, y: 175 },
    { x: -405, y: 345 },
    { x: -275, y: 535 },
    { x: -165, y: 690 },
  ];

  const addaControl = [
    { x: 535, y: -425 },
    { x: 575, y: -305 },
    { x: 560, y: -175 },
    { x: 595, y: -40 },
    { x: 630, y: 110 },
    { x: 615, y: 260 },
    { x: 665, y: 425 },
    { x: 725, y: 610 },
  ];

  return [
    { name: 'Ticino', points: catmullRomSpline(ticinoControl, 14), halfWidth: 23 },
    { name: 'Adda', points: catmullRomSpline(addaControl, 14), halfWidth: 22 },
  ];
}

function createMilanoCanals() {
  const naviglioGrandeControl = [
    { x: -605, y: 10 },
    { x: -525, y: 95 },
    { x: -410, y: 148 },
    { x: -245, y: 142 },
    { x: -78, y: 128 },
  ];

  const naviglioPaveseControl = [
    { x: -78, y: 128 },
    { x: -94, y: 245 },
    { x: -122, y: 375 },
    { x: -168, y: 520 },
  ];

  const cerchiaControl = [
    { x: -96, y: 42 },
    { x: -102, y: 96 },
    { x: -78, y: 128 },
    { x: -12, y: 124 },
    { x: 46, y: 86 },
    { x: 58, y: 24 },
  ];

  const martesanaControl = [
    { x: 562, y: -185 },
    { x: 415, y: -172 },
    { x: 255, y: -148 },
    { x: 115, y: -108 },
  ];

  const lambroControl = [
    { x: 215, y: -495 },
    { x: 255, y: -355 },
    { x: 278, y: -205 },
    { x: 288, y: -55 },
    { x: 296, y: 95 },
    { x: 342, y: 265 },
    { x: 415, y: 465 },
    { x: 485, y: 620 },
  ];

  return [
    { name: 'Naviglio Grande', points: catmullRomSpline(naviglioGrandeControl, 10), width: 6.5 },
    { name: 'Naviglio Pavese', points: catmullRomSpline(naviglioPaveseControl, 10), width: 5.8 },
    { name: 'Darsena', points: [{ x: -78, y: 128 }], width: 11.5 },
    { name: 'Cerchia', points: catmullRomSpline(cerchiaControl, 8), width: 4.2 },
    { name: 'Naviglio Martesana', points: catmullRomSpline(martesanaControl, 10), width: 5.8 },
    { name: 'Lambro', points: catmullRomSpline(lambroControl, 12), width: 8.5 },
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
      y: -60,
      wave: 0,
    },
    {
      id: 2,
      name: 'Porta Garibaldi',
      kind: 'settlement',
      subtype: 'hamlet',
      tier: 1,
      x: -95,
      y: -50,
      wave: 0,
    },
    {
      id: 3,
      name: 'Parco Nord Timber',
      kind: 'resource',
      subtype: 'forest',
      x: -75,
      y: -220,
      wave: 0,
    },
    {
      id: 4,
      name: 'Bicocca Pirelli',
      kind: 'factory',
      subtype: 'factory',
      x: 95,
      y: -195,
      wave: 0,
    },
  ];
}

function buildExpansionSchedule(rng) {
  // Wave 1 (5 stations): Duomo, Cadorna, Rogoredo, Sesto Steelworks, Linate (always 5th)
  const wave1Minor = shuffleInPlace(
    [
      { name: 'Cadorna', kind: 'settlement', subtype: 'hamlet', tier: 1, x: -175, y: 72, wave: 1 },
      { name: 'Rogoredo', kind: 'settlement', subtype: 'hamlet', tier: 1, x: 165, y: 215, wave: 1 },
      { name: 'Sesto Steelworks', kind: 'factory', subtype: 'factory', x: 215, y: -275, wave: 1 },
    ],
    rng
  );
  const wave1 = [
    { name: 'Duomo', kind: 'venue', subtype: 'duomo', venueKind: 'duomo', x: 0, y: 70, wave: 1 },
    ...wave1Minor,
    { name: 'Linate', kind: 'airport', subtype: 'airport', airportCode: 'LIN', x: 355, y: 55, wave: 1 },
  ];

  // Wave 2 (5 stations): San Siro, Bovisa, Monza, Lambrate, Ticino Timber
  const wave2Minor = shuffleInPlace(
    [
      { name: 'Bovisa', kind: 'settlement', subtype: 'hamlet', tier: 1, x: -240, y: -165, wave: 2 },
      { name: 'Monza', kind: 'settlement', subtype: 'hamlet', tier: 1, x: 145, y: -400, wave: 2 },
      { name: 'Lambrate', kind: 'settlement', subtype: 'hamlet', tier: 1, x: 205, y: -65, wave: 2 },
      { name: 'Ticino Timber', kind: 'resource', subtype: 'forest', x: -455, y: 155, wave: 2 },
    ],
    rng
  );
  const wave2 = [
    { name: 'San Siro', kind: 'venue', subtype: 'stadium', venueKind: 'stadium', x: -335, y: 20, wave: 2 },
    ...wave2Minor,
  ];

  // Wave 3 (5 stations): Malpensa (always opens Wave 3), Fiera Milano, Rho Industrial, Alpine Quarry, Navigli
  const wave3Minor = shuffleInPlace(
    [
      { name: 'Rho Industrial', kind: 'factory', subtype: 'factory', x: -485, y: -15, wave: 3 },
      { name: 'Alpine Quarry', kind: 'resource', subtype: 'mine', x: -25, y: -530, wave: 3 },
      { name: 'Navigli', kind: 'settlement', subtype: 'hamlet', tier: 1, x: -140, y: 215, wave: 3 },
    ],
    rng
  );
  const wave3 = [
    { name: 'Malpensa', kind: 'airport', subtype: 'airport', airportCode: 'MXP', x: -835, y: -185, wave: 3 },
    { name: 'Fiera Milano', kind: 'venue', subtype: 'expo', venueKind: 'expo', x: -420, y: -155, wave: 3 },
    ...wave3Minor,
  ];

  // Wave 4 (6 stations): Politecnico, Bergamo + Orio al Serio (BGY) together, Adda Quarry, Busto Arsizio, San Donato
  const wave4Minor = shuffleInPlace(
    [
      { name: 'Adda Quarry', kind: 'resource', subtype: 'mine', x: 445, y: -285, wave: 4 },
      { name: 'Busto Arsizio', kind: 'settlement', subtype: 'hamlet', tier: 1, x: -515, y: -295, wave: 4 },
      { name: 'San Donato', kind: 'settlement', subtype: 'hamlet', tier: 1, x: 305, y: 265, wave: 4 },
    ],
    rng
  );
  const wave4 = [
    { name: 'Politecnico', kind: 'venue', subtype: 'campus', venueKind: 'campus', x: 150, y: 75, wave: 4 },
    {
      name: 'Bergamo',
      kind: 'settlement',
      subtype: 'city',
      tier: 3,
      code: 'BG',
      cityCode: 'BG',
      color: '#2B6CB0',
      crestColor: '#2B6CB0',
      x: 785,
      y: -235,
      wave: 4,
    },
    { name: 'Orio al Serio', kind: 'airport', subtype: 'airport', airportCode: 'BGY', x: 850, y: -80, wave: 4 },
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

function createMilanoWatermarks() {
  return [
    { text: 'LAGO MAGGIORE', x: -805, y: -515, angle: -1.18, size: 9.5, kind: 'water' },
    { text: 'LAGO DI COMO', x: 455, y: -535, angle: 0.0, size: 9.5, kind: 'water' },
    { text: 'FIUME TICINO', x: -570, y: 235, angle: 0.92, size: 9.5, kind: 'water' },
    { text: 'FIUME ADDA', x: 625, y: 175, angle: 1.48, size: 9.5, kind: 'water' },
    { text: 'LAMBRO', x: 318, y: -125, angle: 1.46, size: 8.5, kind: 'water' },
    { text: 'NAVIGLIO GRANDE', x: -325, y: 158, angle: -0.05, size: 8.5, kind: 'water' },
    { text: 'MARTESANA', x: 355, y: -175, angle: -0.09, size: 8.5, kind: 'water' },
    { text: 'IDROSCALO', x: 472, y: 55, angle: -1.41, size: 8.5, kind: 'water' },
    { text: 'PREALPI LOMBARDE', x: 145, y: -565, angle: 0.0, size: 10.5, kind: 'terrain' },
  ];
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
  const lakes = [createLagoMaggiore(rng), createLagoDiComo(rng), createIdroscaloLake(rng)];
  const canals = createMilanoCanals();

  // Northern Alpine rim (y <= -445), clear of Day-1 central viewport
  const mountains = [
    createOrganicMountain(1, -545, -555, 185, 66, -0.06, rng),
    createOrganicMountain(2, 145, -560, 175, 62, 0.05, rng),
    createOrganicMountain(3, 735, -535, 170, 64, -0.08, rng),
    createOrganicMountain(4, -25, -445, 95, 30, 0.04, rng),
  ];
  mountains[0].name = 'Prealpi Varesine';
  mountains[1].name = 'Triangolo Lariano';
  mountains[2].name = 'Prealpi Orobie';
  mountains[3].name = 'Monte Barro / Grigne Spur';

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
