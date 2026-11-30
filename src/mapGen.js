import { CONFIG, edgeKey } from './state.js';
import { buildMilanoWorld } from './milanoMap.js';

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

export function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

export function isPointInPolygon(poly, px, py) {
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

function distanceToSingleRiver(river, px, py) {
  const pts = river?.points;
  if (!Array.isArray(pts) || pts.length < 2) return Infinity;
  let minSq = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const dSq = pointToSegmentDistSq(px, py, pts[i].x, pts[i].y, pts[i + 1].x, pts[i + 1].y);
    if (dSq < minSq) minSq = dSq;
  }
  return Math.sqrt(minSq);
}

function normalizeWater(water) {
  if (!water) return { rivers: [], lakes: [] };
  if (Array.isArray(water)) return { rivers: water, lakes: [] };
  if (Array.isArray(water.rivers) || Array.isArray(water.lakes)) {
    const rivers =
      Array.isArray(water.rivers) && water.rivers.length > 0
        ? water.rivers
        : water.river?.points?.length
          ? [water.river]
          : [];
    const lakes = Array.isArray(water.lakes) ? water.lakes : [];
    return { rivers, lakes };
  }
  if (Array.isArray(water.points)) {
    return { rivers: [water], lakes: [] };
  }
  return { rivers: [], lakes: [] };
}

export function distanceToRiver(water, px, py) {
  const { rivers, lakes } = normalizeWater(water);
  let minDist = Infinity;
  for (const r of rivers) {
    const d = distanceToSingleRiver(r, px, py);
    if (d < minDist) minDist = d;
  }
  for (const l of lakes) {
    if (!Array.isArray(l?.points) || l.points.length < 3) continue;
    if (isPointInPolygon(l.points, px, py)) return 0;
    const d = distanceToPolyBoundary(l.points, px, py);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

export function countRiverCrossings(points, water) {
  if (!Array.isArray(points) || points.length < 2) return 0;
  const { rivers, lakes } = normalizeWater(water);
  let crossings = 0;

  for (const r of rivers) {
    const rPts = r?.points;
    if (!Array.isArray(rPts) || rPts.length < 2) continue;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      for (let j = 0; j < rPts.length - 1; j++) {
        if (
          segmentsIntersect(a.x, a.y, b.x, b.y, rPts[j].x, rPts[j].y, rPts[j + 1].x, rPts[j + 1].y)
        ) {
          crossings++;
        }
      }
    }
  }

  for (const l of lakes) {
    const poly = l?.points;
    if (!Array.isArray(poly) || poly.length < 3) continue;
    let lakeHit = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      for (let j = 0; j < poly.length; j++) {
        const p1 = poly[j];
        const p2 = poly[(j + 1) % poly.length];
        if (segmentsIntersect(a.x, a.y, b.x, b.y, p1.x, p1.y, p2.x, p2.y)) {
          lakeHit++;
        }
      }
    }
    if (lakeHit === 0) {
      const mid = points[Math.floor(points.length / 2)];
      if (isPointInPolygon(poly, mid.x, mid.y)) lakeHit = 1;
    }
    crossings += lakeHit;
  }

  return crossings;
}

export function isPointInMountain(mountains, px, py) {
  if (!Array.isArray(mountains)) return false;
  for (const m of mountains) {
    if (m?.outerPoly && isPointInPolygon(m.outerPoly, px, py)) {
      return true;
    }
  }
  return false;
}

export function countMountainCrossings(points, mountains) {
  if (!Array.isArray(points) || points.length < 2 || !Array.isArray(mountains) || mountains.length === 0) {
    return 0;
  }
  let crossings = 0;
  for (const m of mountains) {
    const poly = m?.outerPoly;
    if (!Array.isArray(poly) || poly.length < 3) continue;
    let hit = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      for (let j = 0; j < poly.length; j++) {
        const p1 = poly[j];
        const p2 = poly[(j + 1) % poly.length];
        if (segmentsIntersect(a.x, a.y, b.x, b.y, p1.x, p1.y, p2.x, p2.y)) {
          hit++;
        }
      }
    }
    if (hit === 0) {
      const mid = points[Math.floor(points.length / 2)];
      if (isPointInPolygon(poly, mid.x, mid.y)) hit = 1;
    }
    crossings += hit;
  }
  return crossings;
}

export function isPointInHill(hills, px, py) {
  if (!Array.isArray(hills)) return false;
  for (const h of hills) {
    if (Array.isArray(h?.ringsPoly) && Array.isArray(h.ringsPoly[0]) && h.ringsPoly[0].length >= 3) {
      if (isPointInPolygon(h.ringsPoly[0], px, py)) return true;
      continue;
    }
    const dx = px - h.x;
    const dy = py - h.y;
    const cos = Math.cos(-h.angle);
    const sin = Math.sin(-h.angle);
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    const norm = (lx * lx) / (h.rx * h.rx) + (ly * ly) / (h.ry * h.ry);
    if (norm <= 1.0) return true;
  }
  return false;
}

export function computePolylineLengths(points) {
  const cumLengths = [0];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    cumLengths.push(total);
  }
  return { cumLengths, totalLength: total };
}

export function samplePointAlongPolyline(points, cumLengths, s) {
  const total = cumLengths[cumLengths.length - 1];
  if (s <= 0) {
    const dx = points[1].x - points[0].x;
    const dy = points[1].y - points[0].y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: points[0].x, y: points[0].y, tx: dx / len, ty: dy / len };
  }
  if (s >= total) {
    const n = points.length;
    const dx = points[n - 1].x - points[n - 2].x;
    const dy = points[n - 1].y - points[n - 2].y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: points[n - 1].x, y: points[n - 1].y, tx: dx / len, ty: dy / len };
  }
  let lo = 0;
  let hi = cumLengths.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumLengths[mid] <= s) lo = mid;
    else hi = mid;
  }
  const segLen = cumLengths[lo + 1] - cumLengths[lo] || 1;
  const t = (s - cumLengths[lo]) / segLen;
  const p0 = points[lo];
  const p1 = points[lo + 1];
  const dx = p1.x - p0.x;
  const dy = p1.y - p0.y;
  const len = Math.hypot(dx, dy) || 1;
  return {
    x: p0.x + dx * t,
    y: p0.y + dy * t,
    tx: dx / len,
    ty: dy / len,
  };
}

export function computeHillIntervals(points, cumLengths, totalLength, hills) {
  const intervals = [];
  const step = 6;
  let inHill = false;
  let startS = 0;
  for (let s = 0; s <= totalLength; s += step) {
    const pt = samplePointAlongPolyline(points, cumLengths, s);
    const inside = isPointInHill(hills, pt.x, pt.y);
    if (inside && !inHill) {
      inHill = true;
      startS = s;
    } else if (!inside && inHill) {
      inHill = false;
      intervals.push({ start: startS, end: s });
    }
  }
  if (inHill) {
    intervals.push({ start: startS, end: totalLength });
  }
  return intervals;
}

export function computeMountainIntervals(points, cumLengths, totalLength, mountains) {
  if (!Array.isArray(mountains) || mountains.length === 0 || !points || points.length < 2) {
    return [];
  }
  const minS = CONFIG.STATION_RADIUS + 2;
  const maxS = totalLength - (CONFIG.STATION_RADIUS + 2);
  if (maxS <= minS) return [];

  const step = 4;
  const raw = [];
  let inMtn = false;
  let startS = minS;

  for (let s = minS; s <= maxS; s += step) {
    const pt = samplePointAlongPolyline(points, cumLengths, s);
    const inside = isPointInMountain(mountains, pt.x, pt.y);
    if (inside && !inMtn) {
      inMtn = true;
      startS = s;
    } else if (!inside && inMtn) {
      inMtn = false;
      raw.push({ start: Math.max(minS, startS), end: Math.min(maxS, s) });
    }
  }
  if (inMtn) {
    raw.push({ start: Math.max(minS, startS), end: maxS });
  }

  const merged = [];
  for (const iv of raw) {
    if (iv.end - iv.start < 2) continue;
    const prev = merged[merged.length - 1];
    if (prev && iv.start - prev.end < 8) {
      prev.end = iv.end;
    } else {
      merged.push({ start: iv.start, end: iv.end });
    }
  }
  return merged;
}

export function computeRiverIntervals(points, cumLengths, totalLength, water) {
  const { rivers, lakes } = normalizeWater(water);
  if ((rivers.length === 0 && lakes.length === 0) || !points || points.length < 2) return [];
  const minS = CONFIG.STATION_RADIUS + 2;
  const maxS = totalLength - (CONFIG.STATION_RADIUS + 2);
  if (maxS <= minS) return [];

  const step = 4;
  const raw = [];
  let inWater = false;
  let startS = minS;

  for (let s = minS; s <= maxS; s += step) {
    const pt = samplePointAlongPolyline(points, cumLengths, s);
    let overWater = false;
    for (const r of rivers) {
      if (!r?.points?.length) continue;
      const threshold = (r.halfWidth || 25) + 9;
      if (distanceToSingleRiver(r, pt.x, pt.y) <= threshold) {
        overWater = true;
        break;
      }
    }
    if (!overWater) {
      for (const l of lakes) {
        if (!Array.isArray(l?.points) || l.points.length < 3) continue;
        if (isPointInPolygon(l.points, pt.x, pt.y) || distanceToPolyBoundary(l.points, pt.x, pt.y) <= 4) {
          overWater = true;
          break;
        }
      }
    }
    if (overWater && !inWater) {
      inWater = true;
      startS = s;
    } else if (!overWater && inWater) {
      inWater = false;
      raw.push({ start: Math.max(minS, startS), end: Math.min(maxS, s) });
    }
  }
  if (inWater) {
    raw.push({ start: Math.max(minS, startS), end: maxS });
  }

  const merged = [];
  for (const iv of raw) {
    if (iv.end - iv.start < 2) continue;
    const prev = merged[merged.length - 1];
    if (prev && iv.start - prev.end < 8) {
      prev.end = iv.end;
    } else {
      merged.push({ start: iv.start, end: iv.end });
    }
  }
  return merged;
}

export function extractSubPolyline(points, cumLengths, startS, endS) {
  if (!points || points.length < 2 || !cumLengths || cumLengths.length < 2) return [];
  const total = cumLengths[cumLengths.length - 1];
  const s0 = Math.max(0, startS);
  const s1 = Math.min(total, endS);
  if (s1 <= s0 + 0.5) return [];

  const p0 = samplePointAlongPolyline(points, cumLengths, s0);
  const out = [{ x: p0.x, y: p0.y }];

  for (let i = 1; i < points.length - 1; i++) {
    const ci = cumLengths[i];
    if (ci > s0 + 0.01 && ci < s1 - 0.01) {
      out.push({ x: points[i].x, y: points[i].y });
    }
  }

  const p1 = samplePointAlongPolyline(points, cumLengths, s1);
  out.push({ x: p1.x, y: p1.y });
  return out;
}

function buildFilletedElbow(ax, ay, mx, my, bx, by) {
  const d1 = Math.hypot(mx - ax, my - ay);
  const d2 = Math.hypot(bx - mx, by - my);
  if (d1 < 6 || d2 < 6) {
    return [{ x: ax, y: ay }, { x: bx, y: by }];
  }
  const fillet = Math.min(CONFIG.FILLET_RADIUS, d1 * 0.42, d2 * 0.42);
  const u1x = (ax - mx) / d1;
  const u1y = (ay - my) / d1;
  const u2x = (bx - mx) / d2;
  const u2y = (by - my) / d2;

  const pStart = { x: mx + u1x * fillet, y: my + u1y * fillet };
  const pEnd = { x: mx + u2x * fillet, y: my + u2y * fillet };

  const pts = [{ x: ax, y: ay }];
  const arcSteps = 8;
  for (let i = 0; i <= arcSteps; i++) {
    const t = i / arcSteps;
    const omt = 1 - t;
    pts.push({
      x: omt * omt * pStart.x + 2 * omt * t * mx + t * t * pEnd.x,
      y: omt * omt * pStart.y + 2 * omt * t * my + t * t * pEnd.y,
    });
  }
  pts.push({ x: bx, y: by });
  return pts;
}

function angleDiffRad(a, b) {
  let d = Math.abs(a - b) % (Math.PI * 2);
  return d > Math.PI ? Math.PI * 2 - d : d;
}

export function buildOctilinearPoints(ax, ay, bx, by, water, hills, context = null) {
  const dx = bx - ax;
  const dy = by - ay;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absX < 10 || absY < 10 || Math.abs(absX - absY) < 10) {
    return [{ x: ax, y: ay }, { x: bx, y: by }];
  }

  const diag = Math.min(absX, absY);
  const sx = Math.sign(dx);
  const sy = Math.sign(dy);

  const m1 = { x: ax + sx * diag, y: ay + sy * diag };
  const m2 = { x: bx - sx * diag, y: by - sy * diag };

  const cand1 = buildFilletedElbow(ax, ay, m1.x, m1.y, bx, by);
  const cand2 = buildFilletedElbow(ax, ay, m2.x, m2.y, bx, by);

  const clearanceSq = (CONFIG.STATION_RADIUS + 14) * (CONFIG.STATION_RADIUS + 14);
  const portSpreadRad = (22 * Math.PI) / 180;
  const mountains = context?.mountains || [];

  const scoreCandidate = (pts) => {
    const cross = countRiverCrossings(pts, water);
    const mCross = countMountainCrossings(pts, mountains);
    const { cumLengths, totalLength } = computePolylineLengths(pts);
    const intervals = computeHillIntervals(pts, cumLengths, totalLength, hills);
    const hillLen = intervals.reduce((acc, iv) => acc + (iv.end - iv.start), 0);
    let score = cross * 10000 + mCross * 9500 + hillLen * 1.0;

    if (context) {
      if (Array.isArray(context.stations)) {
        for (const st of context.stations) {
          if (Math.hypot(st.x - ax, st.y - ay) < 5) continue;
          if (Math.hypot(st.x - bx, st.y - by) < 5) continue;
          let minSq = Infinity;
          for (let i = 0; i < pts.length - 1; i++) {
            const dSq = pointToSegmentDistSq(
              st.x,
              st.y,
              pts[i].x,
              pts[i].y,
              pts[i + 1].x,
              pts[i + 1].y
            );
            if (dSq < minSq) minSq = dSq;
          }
          if (minSq < clearanceSq) {
            score += 6500;
          }
        }
      }

      const n = pts.length;
      const outAx = pts[1].x - pts[0].x;
      const outAy = pts[1].y - pts[0].y;
      const lenA = Math.hypot(outAx, outAy) || 1;
      const txA = outAx / lenA;
      const tyA = outAy / lenA;

      const inBx = pts[n - 1].x - pts[n - 2].x;
      const inBy = pts[n - 1].y - pts[n - 2].y;
      const lenB = Math.hypot(inBx, inBy) || 1;
      const txB = inBx / lenB;
      const tyB = inBy / lenB;

      if (context.inTangentAtA) {
        const dotA = context.inTangentAtA.x * txA + context.inTangentAtA.y * tyA;
        if (dotA < -0.05) {
          score += 4500;
        }
      }
      if (context.outTangentAtB) {
        const dotB = txB * context.outTangentAtB.x + tyB * context.outTangentAtB.y;
        if (dotB < -0.05) {
          score += 4500;
        }
      }

      if (Array.isArray(context.usedAnglesAtA)) {
        const angA = Math.atan2(tyA, txA);
        for (const ua of context.usedAnglesAtA) {
          if (angleDiffRad(angA, ua) < portSpreadRad) {
            score += 900;
          }
        }
      }
      if (Array.isArray(context.usedAnglesAtB)) {
        const angB = Math.atan2(-tyB, -txB);
        for (const ub of context.usedAnglesAtB) {
          if (angleDiffRad(angB, ub) < portSpreadRad) {
            score += 900;
          }
        }
      }
    }

    return score;
  };

  return scoreCandidate(cand1) <= scoreCandidate(cand2) ? cand1 : cand2;
}

function lerpPoint(a, b, t) {
  return {
    x: a.x + (b.x - a.x) * t,
    y: a.y + (b.y - a.y) * t,
  };
}

function buildOctilinearPolyline(waypoints, rng) {
  if (!Array.isArray(waypoints) || waypoints.length < 2) return waypoints || [];
  const raw = [{ x: Math.round(waypoints[0].x), y: Math.round(waypoints[0].y) }];

  for (let i = 0; i < waypoints.length - 1; i++) {
    const a = raw[raw.length - 1];
    const b = { x: Math.round(waypoints[i + 1].x), y: Math.round(waypoints[i + 1].y) };
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (absX === 0 && absY === 0) continue;

    if (absX > 0 && absY > 0 && absX !== absY) {
      const diag = Math.min(absX, absY);
      const sx = Math.sign(dx);
      const sy = Math.sign(dy);
      const diagFirst = (i % 2 === 0) !== (rng && rng() < 0.35);
      const elbow = diagFirst
        ? { x: a.x + sx * diag, y: a.y + sy * diag }
        : { x: b.x - sx * diag, y: b.y - sy * diag };
      raw.push(elbow);
    }
    raw.push(b);
  }

  // Deduplicate identical or strictly collinear interior points
  const clean = [raw[0]];
  for (let i = 1; i < raw.length; i++) {
    const p = raw[i];
    const prev = clean[clean.length - 1];
    if (p.x === prev.x && p.y === prev.y) continue;
    if (clean.length >= 2) {
      const pp = clean[clean.length - 2];
      const dx1 = Math.sign(prev.x - pp.x);
      const dy1 = Math.sign(prev.y - pp.y);
      const dx2 = Math.sign(p.x - prev.x);
      const dy2 = Math.sign(p.y - prev.y);
      if (dx1 === dx2 && dy1 === dy2) {
        clean[clean.length - 1] = p;
        continue;
      }
    }
    clean.push(p);
  }
  return clean;
}

function generateRiver(rng, opts = {}) {
  const xStart = Math.round(opts.xStart ?? -1350);
  const xEnd = Math.round(opts.xEnd ?? 1350);
  const segments = opts.segments ?? 5;
  const baseTilt = opts.baseTilt ?? (rng() - 0.5) * 240;
  const amp = opts.amp ?? (90 + rng() * 55);
  const yOffset = opts.yOffset ?? 0;
  const freq = opts.freq ?? 1.8;
  const phase = rng() * Math.PI * 2;

  const waypoints = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const x = Math.round(xStart + (xEnd - xStart) * t);
    let y;
    if (i === 0 && typeof opts.yStart === 'number') {
      y = Math.round(opts.yStart);
    } else if (i === segments && typeof opts.yEnd === 'number') {
      y = Math.round(opts.yEnd);
    } else {
      const wave = Math.sin(t * Math.PI * freq + phase) * amp;
      y = Math.round(yOffset + baseTilt * (t - 0.5) + wave + (rng() - 0.5) * 30);
    }
    waypoints.push({ x, y });
  }

  return { points: buildOctilinearPolyline(waypoints, rng), halfWidth: opts.halfWidth ?? 25 };
}

function generateTributaryRiver(rng, mainRiver, fromTop = true) {
  const pts = mainRiver.points;
  const segIdx = Math.max(
    0,
    Math.min(pts.length - 2, Math.floor((pts.length - 1) * (0.38 + rng() * 0.24)))
  );
  const joinPt = {
    x: Math.round((pts[segIdx].x + pts[segIdx + 1].x) * 0.5),
    y: Math.round((pts[segIdx].y + pts[segIdx + 1].y) * 0.5),
  };
  const sign = fromTop ? -1 : 1;
  const startX = Math.round(joinPt.x - (320 + rng() * 320));
  const startY = Math.round(sign * (720 + rng() * 120));
  const midX = Math.round((startX + joinPt.x) * 0.5 + (rng() - 0.5) * 100);
  const midY = Math.round((startY + joinPt.y) * 0.5 + sign * 35);

  const waypoints = [
    { x: startX, y: startY },
    { x: midX, y: midY },
    joinPt,
  ];
  return { points: buildOctilinearPolyline(waypoints, rng), halfWidth: 20 };
}

function createLake(id, x, y, rx, ry, rng) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  const halfW = Math.round(rx);
  const halfH = Math.round(ry);
  const maxC = Math.max(12, Math.floor(Math.min(halfW, halfH) * 0.52));
  const minC = Math.max(10, Math.floor(Math.min(halfW, halfH) * 0.28));
  const pickChamfer = () => Math.round(minC + rng() * (maxC - minC));

  const cTL = pickChamfer();
  const cTR = pickChamfer();
  const cBR = pickChamfer();
  const cBL = pickChamfer();

  // Strictly octilinear (0° / 45° / 90°) chamfered basin polygon matching Milano lakes
  const points = [
    { x: cx - halfW + cTL, y: cy - halfH },
    { x: cx + halfW - cTR, y: cy - halfH },
    { x: cx + halfW, y: cy - halfH + cTR },
    { x: cx + halfW, y: cy + halfH - cBR },
    { x: cx + halfW - cBR, y: cy + halfH },
    { x: cx - halfW + cBL, y: cy + halfH },
    { x: cx - halfW, y: cy + halfH - cBL },
    { x: cx - halfW, y: cy - halfH + cTL },
  ];

  return { id, x: cx, y: cy, rx: halfW, ry: halfH, points, haloPoints: [] };
}

function createMountainMassif(id, x, y, rx, ry, angle, rng) {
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

  const peakCount = rx >= 150 ? 3 : 2;
  const peakSpecs =
    peakCount === 3
      ? [
          {
            ox: -rx * (0.44 + rng() * 0.08),
            oy: ry * (0.34 + rng() * 0.12),
            w: rx * (0.32 + rng() * 0.06),
            h: ry * (0.92 + rng() * 0.16),
            snowRatio: 0.32 + rng() * 0.04,
          },
          {
            ox: (rng() - 0.5) * rx * 0.12,
            oy: ry * (0.44 + rng() * 0.12),
            w: rx * (0.40 + rng() * 0.06),
            h: ry * (1.18 + rng() * 0.18),
            snowRatio: 0.34 + rng() * 0.04,
          },
          {
            ox: rx * (0.44 + rng() * 0.08),
            oy: ry * (0.32 + rng() * 0.12),
            w: rx * (0.32 + rng() * 0.06),
            h: ry * (0.88 + rng() * 0.16),
            snowRatio: 0.30 + rng() * 0.05,
          },
        ]
      : [
          {
            ox: -rx * (0.28 + rng() * 0.08),
            oy: ry * (0.38 + rng() * 0.10),
            w: rx * (0.42 + rng() * 0.06),
            h: ry * (1.06 + rng() * 0.16),
            snowRatio: 0.32 + rng() * 0.05,
          },
          {
            ox: rx * (0.28 + rng() * 0.08),
            oy: ry * (0.36 + rng() * 0.10),
            w: rx * (0.38 + rng() * 0.06),
            h: ry * (0.94 + rng() * 0.16),
            snowRatio: 0.31 + rng() * 0.05,
          },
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

  return { id, x, y, rx, ry, angle: 0, outerPoly, peaks };
}

function createOrganicHill(id, x, y, rx, ry, angle, rng) {
  const verts = 26;
  const p1 = rng() * Math.PI * 2;
  const p2 = rng() * Math.PI * 2;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const scales = [1.0, 0.70, 0.42];
  const ringsPoly = scales.map((sc, rIdx) => {
    const ring = [];
    for (let i = 0; i < verts; i++) {
      const theta = (i / verts) * Math.PI * 2;
      const lobe =
        1 +
        0.14 * Math.sin(2 * theta + p1 + rIdx * 0.15) +
        0.09 * Math.cos(3 * theta + p2);
      const lx = Math.cos(theta) * rx * sc * lobe;
      const ly = Math.sin(theta) * ry * sc * lobe;
      ring.push({
        x: x + lx * cos - ly * sin,
        y: y + lx * sin + ly * cos,
      });
    }
    return ring;
  });

  return { id, x, y, rx, ry, angle, rings: 3, ringsPoly };
}

function generateHills(rng, water, mountains) {
  const hills = [];
  const specs = [
    { minR: 150, maxR: 310, rxMin: 125, rxMax: 175, ryMin: 90, ryMax: 135 },
    { minR: 410, maxR: 660, rxMin: 165, rxMax: 230, ryMin: 115, ryMax: 170 },
    { minR: 490, maxR: 800, rxMin: 175, rxMax: 245, ryMin: 125, ryMax: 180 },
    { minR: 580, maxR: 880, rxMin: 155, rxMax: 215, ryMin: 110, ryMax: 160 },
    { minR: 640, maxR: 940, rxMin: 145, rxMax: 205, ryMin: 105, ryMax: 150 },
  ];

  const count = 3 + Math.floor(rng() * 3); // 3..5
  for (let i = 0; i < count; i++) {
    const spec = specs[i];
    let best = null;
    for (let attempt = 0; attempt < 45; attempt++) {
      const angle = rng() * Math.PI * 2;
      const r = spec.minR + rng() * (spec.maxR - spec.minR);
      const x = Math.cos(angle) * r * 1.25;
      const y = Math.sin(angle) * r * 0.8;
      if (distanceToRiver(water, x, y) < 105) continue;
      if (isPointInMountain(mountains, x, y)) continue;
      const nearMtn = mountains.some((m) => Math.hypot(m.x - x, m.y - y) < m.rx + 120);
      if (nearMtn) continue;
      const overlaps = hills.some((h) => Math.hypot(h.x - x, h.y - y) < 260);
      if (overlaps) continue;
      best = createOrganicHill(
        i + 1,
        x,
        y,
        spec.rxMin + rng() * (spec.rxMax - spec.rxMin),
        spec.ryMin + rng() * (spec.ryMax - spec.ryMin),
        rng() * Math.PI,
        rng
      );
      break;
    }
    if (best) hills.push(best);
  }
  return hills;
}

function generateArchetypeTerrain(state) {
  const rng = state.rng;
  const archetypes = ['confluence', 'mountainPass', 'lakeBay', 'gorge'];
  const archetype = archetypes[Math.floor(rng() * archetypes.length)];
  state.mapArchetype = archetype;

  const rivers = [];
  const lakes = [];
  const mountains = [];

  if (archetype === 'confluence') {
    const mainRiver = generateRiver(rng, { halfWidth: 25, amp: 95 + rng() * 45 });
    const trib = generateTributaryRiver(rng, mainRiver, rng() > 0.5);
    rivers.push(mainRiver, trib);

    const mSpecs = [
      { x: 460 + rng() * 220, y: (rng() > 0.5 ? 1 : -1) * (270 + rng() * 130), rx: 145, ry: 75 },
      { x: -520 - rng() * 200, y: (rng() > 0.5 ? 1 : -1) * (290 + rng() * 120), rx: 135, ry: 72 },
    ];
    for (let i = 0; i < mSpecs.length; i++) {
      const ms = mSpecs[i];
      if (distanceToRiver({ rivers, lakes }, ms.x, ms.y) > 95) {
        mountains.push(createMountainMassif(i + 1, ms.x, ms.y, ms.rx, ms.ry, 0, rng));
      }
    }
  } else if (archetype === 'mountainPass') {
    const mainRiver = generateRiver(rng, {
      yOffset: (rng() > 0.5 ? 1 : -1) * 240,
      amp: 70 + rng() * 35,
      halfWidth: 24,
    });
    rivers.push(mainRiver);

    const passGap = 155;
    const m1 = createMountainMassif(1, -250 - rng() * 70, -passGap * 0.55 - 80, 160, 82, 0, rng);
    const m2 = createMountainMassif(2, 260 + rng() * 70, passGap * 0.55 + 75, 165, 84, 0, rng);
    mountains.push(m1, m2);
    if (rng() > 0.35) {
      mountains.push(createMountainMassif(3, (rng() - 0.5) * 260, -440, 145, 74, 0, rng));
    }
  } else if (archetype === 'lakeBay') {
    const lx = Math.round((rng() - 0.5) * 140);
    const ly = Math.round((rng() - 0.5) * 90);
    const lake = createLake(1, lx, ly, 165 + rng() * 35, 105 + rng() * 25, rng);
    lakes.push(lake);

    const inlet = generateRiver(rng, {
      xStart: -1350,
      xEnd: lx - lake.rx + 24,
      yOffset: ly + (rng() - 0.5) * 60,
      yEnd: ly,
      amp: 65,
      segments: 3,
      halfWidth: 22,
    });
    const outlet = generateRiver(rng, {
      xStart: lx + lake.rx - 24,
      xEnd: 1350,
      yOffset: ly + (rng() - 0.5) * 60,
      yStart: ly,
      amp: 75,
      segments: 3,
      halfWidth: 25,
    });
    rivers.push(inlet, outlet);

    mountains.push(
      createMountainMassif(
        1,
        lx + (rng() > 0.5 ? 460 : -460),
        ly + (rng() > 0.5 ? -290 : 290),
        150,
        78,
        0,
        rng
      )
    );
  } else {
    // 'gorge'
    const canyonRiver = generateRiver(rng, {
      halfWidth: 27,
      amp: 165 + rng() * 45,
      freq: 2.2,
    });
    rivers.push(canyonRiver);
    mountains.push(
      createMountainMassif(1, -340 + rng() * 80, -310, 150, 78, 0, rng),
      createMountainMassif(2, 340 + rng() * 80, 310, 155, 80, 0, rng)
    );
  }

  state.rivers = rivers;
  state.river = rivers[0] || { points: [], halfWidth: 25 };
  state.lakes = lakes;
  state.mountains = mountains;
  state.hills = generateHills(rng, { rivers, lakes }, mountains);
}

export function createStation(id, x, y, spec = {}, rng = null) {
  const {
    kind: rawKind = 'station',
    shape: rawShape = null,
    subtype: rawSubtype = null,
    name,
    cityCode: rawCityCode = null,
    code = null,
    crestColor: rawCrestColor = null,
    color = null,
    airportCode = null,
    venueKind = null,
    wave = 0,
  } = spec;

  const rand = typeof rng === 'function' ? rng : () => ((id * 0.37) % 1);
  const cityCode = rawCityCode ?? code ?? null;
  const crestColor = rawCrestColor ?? color ?? null;

  const kind = rawKind === 'factory' ? 'factory' : 'station';
  const resolvedAirportCode =
    kind === 'factory' ? null : (airportCode || (rawKind === 'airport' ? 'LIN' : null));
  const resolvedVenueKind =
    kind === 'factory' ? null : (venueKind || (rawKind === 'venue' ? rawSubtype || 'duomo' : null));

  const shape =
    kind === 'factory'
      ? null
      : (rawShape || (resolvedAirportCode ? 'cross' : 'circle'));

  const subtype =
    rawSubtype ||
    (kind === 'factory'
      ? 'factory'
      : resolvedAirportCode
        ? 'airport'
        : resolvedVenueKind || 'station');

  let capacity;
  if (typeof spec.capacity === 'number') {
    capacity = spec.capacity;
  } else if (kind === 'factory') {
    capacity = CONFIG.FACTORY_CAPACITY ?? 8;
  } else if (resolvedAirportCode) {
    capacity = CONFIG.AIRPORT_CAPACITY ?? 12;
  } else if (resolvedVenueKind) {
    capacity = CONFIG.VENUE_CAPACITY ?? 10;
  } else {
    capacity = 6;
  }

  const station = {
    id,
    x,
    y,
    kind,
    shape,
    subtype,
    name,
    cityCode,
    crestColor,
    wave,
    airportCode: resolvedAirportCode,
    venueKind: resolvedVenueKind,
    buildingSeeds: [],
    isInterchange: false,
    needsFreightCue: false,
    queueAngle: 0,
    capacity,
    queue: [],
    overflowTimer: 0,
    spawnTimer: 2.5 + (id % 3) * 1.1,
    pulse: 0,
    hoverScale: 1.0,
    hoverVel: 0,
  };

  if (resolvedAirportCode) {
    station.flightTimer = spec.flightTimer ?? (16 + rand() * 8);
  }
  if (resolvedVenueKind) {
    station.eventTimer = spec.eventTimer ?? (22 + rand() * 14);
  }

  return station;
}

export { createMountainMassif as createOrganicMountain, createOrganicHill };

function riverSideSign(river, x, y) {
  if (!river?.points?.length) return y >= 0 ? 1 : -1;
  let closest = river.points[0];
  let bestDx = Infinity;
  for (const pt of river.points) {
    const dx = Math.abs(pt.x - x);
    if (dx < bestDx) {
      bestDx = dx;
      closest = pt;
    }
  }
  return y >= closest.y ? 1 : -1;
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

export function generateWorld(state) {
  if (state.mapId === 'milano') {
    buildMilanoWorld(state, {
      createStation,
      createOrganicMountain: createMountainMassif,
      createOrganicHill,
      updateTargetCameraZoom,
    });
    return;
  }

  const rng = state.rng;
  state.canals = [];
  state.watermarks = [];
  generateArchetypeTerrain(state);
  state.stations = [];
  state.stationById = new Map();
  state.pendingSpawns = [];
  state.nextSpawnIndex = 0;

  const water = { rivers: state.rivers, lakes: state.lakes };
  const placed = [];
  const isClearOfTerrain = (x, y) => {
    for (const r of state.rivers) {
      if (distanceToSingleRiver(r, x, y) < (r.halfWidth || 25) + 30) return false;
    }
    for (const l of state.lakes) {
      if (isPointInPolygon(l.points, x, y) || distanceToPolyBoundary(l.points, x, y) < 34) return false;
    }
    for (const m of state.mountains) {
      if (isPointInPolygon(m.outerPoly, x, y) || distanceToPolyBoundary(m.outerPoly, x, y) < 22) {
        return false;
      }
    }
    return true;
  };
  const canPlace = (x, y, minDist) => {
    if (!isClearOfTerrain(x, y)) return false;
    return placed.every((p) => Math.hypot(p.x - x, p.y - y) >= minDist);
  };

  // --- Starter Valley Layout (4 readable landmarks inside initial zoom = 1.0 viewport) ---
  // Station 1 (circle) & Station 3 (square) form a zero-crossing starter pair for initStarterLine
  let circlePos = null;
  let squarePos = null;
  const starterSide = rng() > 0.5 ? 1 : -1;

  for (let outer = 0; outer < 60 && !squarePos; outer++) {
    const c1x = (rng() * 2 - 1) * 360;
    const c1y = (rng() * 2 - 1) * 205;
    if (outer < 45 && riverSideSign(state.river, c1x, c1y) !== starterSide) continue;
    if (!canPlace(c1x, c1y, 175)) continue;

    for (let inner = 0; inner < 65; inner++) {
      const ang = rng() * Math.PI * 2;
      const dist = 205 + rng() * 100; // 205..305 units
      const c2x = c1x + Math.cos(ang) * dist;
      const c2y = c1y + Math.sin(ang) * dist;
      if (Math.abs(c2x) > 420 || Math.abs(c2y) > 225) continue;
      if (!canPlace(c2x, c2y, 175)) continue;
      if (Math.hypot(c2x - c1x, c2y - c1y) < 200) continue;

      const pts = buildOctilinearPoints(c1x, c1y, c2x, c2y, water, state.hills, {
        mountains: state.mountains,
      });
      if (
        countRiverCrossings(pts, water) === 0 &&
        countMountainCrossings(pts, state.mountains) === 0
      ) {
        circlePos = { x: c1x, y: c1y };
        squarePos = { x: c2x, y: c2y };
        break;
      }
    }
  }

  // Fallback search on grid if strict random search didn't find a pair
  if (!circlePos || !squarePos) {
    outerFallback: for (let gy = -200; gy <= 200; gy += 40) {
      for (let gx = -360; gx <= 120; gx += 45) {
        if (!canPlace(gx, gy, 175)) continue;
        const c2x = gx + 220;
        const c2y = gy;
        if (!canPlace(c2x, c2y, 175)) continue;
        const pts = buildOctilinearPoints(gx, gy, c2x, c2y, water, state.hills, {
          mountains: state.mountains,
        });
        if (
          countRiverCrossings(pts, water) === 0 &&
          countMountainCrossings(pts, state.mountains) === 0
        ) {
          circlePos = { x: gx, y: gy };
          squarePos = { x: c2x, y: c2y };
          break outerFallback;
        }
      }
    }
  }
  if (!circlePos || !squarePos) {
    circlePos = circlePos || { x: -160, y: starterSide * 150 };
    squarePos = { x: 95, y: starterSide * 150 };
  }

  // Station 1: Circle starter
  const s1 = createStation(1, circlePos.x, circlePos.y, {
    kind: 'station',
    shape: 'circle',
    capacity: 6,
    name: CONFIG.SETTLEMENT_NAMES[1][0], // Oakridge
  });
  placed.push(s1);

  // Station 3: Square starter (hub capacity 8) — reserve position before placing triangle
  const s3 = createStation(3, squarePos.x, squarePos.y, {
    kind: 'station',
    shape: 'square',
    capacity: 8,
    name: CONFIG.SETTLEMENT_NAMES[0][0], // Grandhaven
    cityCode: CONFIG.SETTLEMENT_NAMES[0][1], // GH
    crestColor: CONFIG.CITY_CREST_PALETTE[0],
  });
  placed.push(s3);

  // Station 2: Triangle starter (across river when possible, inside initial viewport)
  let triPos = null;
  for (let attempt = 0; attempt < 140; attempt++) {
    const x = (rng() * 2 - 1) * 405;
    const y = (rng() * 2 - 1) * 220;
    if (riverSideSign(state.river, x, y) === starterSide && attempt < 95) continue;
    if (canPlace(x, y, 180)) {
      triPos = { x, y };
      break;
    }
  }
  if (!triPos) {
    triPos = { x: -240, y: -starterSide * 155 };
  }

  const s2 = createStation(2, triPos.x, triPos.y, {
    kind: 'station',
    shape: 'triangle',
    capacity: 6,
    name: CONFIG.SETTLEMENT_NAMES[2][0], // Millbrook
  });
  placed.push(s2);

  // Station 4: Starter Factory (Millworks) positioned neatly in starter viewport
  let s4Pos = null;
  let bestScore = Infinity;
  const midTargetX = (s1.x + s2.x + s3.x) / 3;
  const midTargetY = (s1.y + s2.y + s3.y) / 3;

  for (let attempt = 0; attempt < 160; attempt++) {
    const x = (rng() * 2 - 1) * 410;
    const y = (rng() * 2 - 1) * 220;
    if (!canPlace(x, y, 175)) continue;

    const distToMid = Math.hypot(x - midTargetX, y - midTargetY);
    const sideBonus = riverSideSign(state.river, x, y) !== starterSide ? -35 : 0;
    const score = distToMid + sideBonus;
    if (score < bestScore) {
      bestScore = score;
      s4Pos = { x, y };
    }
  }
  if (!s4Pos) {
    s4Pos = { x: 240, y: -starterSide * 150 };
  }

  const s4 = createStation(4, s4Pos.x, s4Pos.y, {
    kind: 'factory',
    shape: null,
    capacity: CONFIG.FACTORY_CAPACITY ?? 8,
    name: CONFIG.INDUSTRY_NAMES.factory[0], // Millworks
  });
  placed.push(s4);

  // Push starters in canonical ID order (1, 2, 3, 4)
  for (const st of [s1, s2, s3, s4]) {
    state.stations.push(st);
    state.stationById.set(st.id, st);
  }

  if (state.onboarding) {
    state.onboarding.starterIds = { circleId: 1, triangleId: 2, squareId: 3, factoryId: 4 };
    state.onboarding.freightLineBuilt = false;
  }

  // --- Randomized Regional Expansion Schedule (core shapes, rare shapes & 3 factories; zero resources) ---
  const waves = [
    [
      { kind: 'station', shape: 'circle', capacity: 6, wave: 1 },
      { kind: 'station', shape: 'triangle', capacity: 6, wave: 1 },
      { kind: 'station', shape: 'pentagon', venueKind: 'duomo', capacity: 10, wave: 1 },
      { kind: 'factory', shape: null, capacity: CONFIG.FACTORY_CAPACITY ?? 8, wave: 1 },
    ],
    [
      { kind: 'station', shape: 'square', capacity: 6, wave: 2 },
      { kind: 'station', shape: 'cross', airportCode: 'RVA', capacity: CONFIG.AIRPORT_CAPACITY ?? 12, wave: 2 },
      { kind: 'station', shape: 'circle', capacity: 6, wave: 2 },
      { kind: 'station', shape: 'triangle', capacity: 6, wave: 2 },
    ],
    [
      { kind: 'station', shape: 'star', venueKind: 'stadium', capacity: 10, wave: 3 },
      { kind: 'factory', shape: null, capacity: CONFIG.FACTORY_CAPACITY ?? 8, wave: 3 },
      { kind: 'station', shape: 'square', capacity: 6, wave: 3 },
      { kind: 'station', shape: 'circle', capacity: 6, wave: 3 },
    ],
    [
      { kind: 'station', shape: 'diamond', venueKind: 'expo', capacity: 10, wave: 4 },
      { kind: 'station', shape: 'triangle', capacity: 6, wave: 4 },
      { kind: 'station', shape: 'square', capacity: 6, wave: 4 },
      { kind: 'station', shape: 'circle', capacity: 6, wave: 4 },
      { kind: 'factory', shape: null, capacity: CONFIG.FACTORY_CAPACITY ?? 8, wave: 4 },
    ],
    [
      { kind: 'station', shape: 'pentagon', capacity: 8, wave: 5 },
      { kind: 'station', shape: 'cross', airportCode: 'RVB', capacity: CONFIG.AIRPORT_CAPACITY ?? 12, wave: 5 },
      { kind: 'station', shape: 'triangle', capacity: 6, wave: 5 },
      { kind: 'station', shape: 'square', capacity: 6, wave: 5 },
    ],
  ];

  const expansionSchedule = [];
  for (const w of waves) {
    shuffleInPlace(w, rng);
    expansionSchedule.push(...w);
  }

  // Shuffle available station & factory names per seed (reserving starters)
  const remainingStations = shuffleInPlace(
    CONFIG.SETTLEMENT_NAMES.filter(
      ([name]) => name !== 'Grandhaven' && name !== 'Oakridge' && name !== 'Millbrook'
    ),
    rng
  );
  const factoryPool = shuffleInPlace(CONFIG.INDUSTRY_NAMES.factory.slice(1), rng);
  let stationNameIdx = 0;
  let factoryNameIdx = 0;
  let crestIdx = 1;

  for (let i = 0; i < expansionSchedule.length; i++) {
    const entry = expansionSchedule[i];
    const t = i / Math.max(1, expansionSchedule.length - 1);
    const minRadius = 240 + t * 390;
    const maxRadius = 460 + t * 570;
    let chosen = null;

    for (let attempt = 0; attempt < 140; attempt++) {
      const ang = rng() * Math.PI * 2;
      const rad = minRadius + rng() * (maxRadius - minRadius);
      const x = Math.max(-1080, Math.min(1080, Math.cos(ang) * rad * 1.28));
      const y = Math.max(-620, Math.min(620, Math.sin(ang) * rad * 0.78));
      if (canPlace(x, y, CONFIG.MIN_STATION_SPACING)) {
        chosen = { x, y };
        break;
      }
    }

    if (chosen) {
      const id = placed.length + 1;
      let spec;
      if (entry.kind === 'factory') {
        spec = {
          kind: 'factory',
          shape: null,
          capacity: entry.capacity,
          wave: entry.wave,
          name: factoryPool[factoryNameIdx++ % factoryPool.length],
        };
      } else {
        const pair = remainingStations[stationNameIdx++ % remainingStations.length];
        const isRare = CONFIG.RARE_SHAPES.includes(entry.shape);
        spec = {
          kind: 'station',
          shape: entry.shape,
          capacity: entry.capacity,
          wave: entry.wave,
          name: entry.airportCode ? `${pair[0]} Airport` : pair[0],
          airportCode: entry.airportCode || null,
          venueKind: entry.venueKind || null,
          cityCode: isRare && !entry.airportCode ? pair[1] : null,
          crestColor: isRare && !entry.airportCode
            ? CONFIG.CITY_CREST_PALETTE[crestIdx++ % CONFIG.CITY_CREST_PALETTE.length]
            : null,
        };
      }

      const st = createStation(id, chosen.x, chosen.y, spec, rng);
      placed.push(st);
      state.pendingSpawns.push(st);
    }
  }

  updateTargetCameraZoom(state);
  state.camera.zoom = state.camera.targetZoom;
}

export function spawnNextStation(state) {
  if (state.nextSpawnIndex >= state.pendingSpawns.length) return null;
  const raw = state.pendingSpawns[state.nextSpawnIndex++];
  let st = raw;
  if (!st || !Array.isArray(st.queue)) {
    const nextId = raw?.id ?? (state.stations.length + 1);
    st = createStation(nextId, raw.x, raw.y, raw, state.rng);
  }
  st.kind = st.kind === 'factory' ? 'factory' : 'station';
  st.shape = st.kind === 'factory' ? null : (st.shape || raw?.shape || (st.airportCode ? 'cross' : 'circle'));
  if (raw?.cityCode && !st.cityCode) st.cityCode = raw.cityCode;
  if (raw?.code && !st.cityCode) st.cityCode = raw.code;
  if (raw?.crestColor && !st.crestColor) st.crestColor = raw.crestColor;
  if (raw?.color && !st.crestColor) st.crestColor = raw.color;
  if (raw?.wave !== undefined && st.wave === undefined) st.wave = raw.wave;
  if (st.airportCode || raw?.airportCode) {
    st.airportCode = st.airportCode || raw?.airportCode;
    st.capacity = st.capacity ?? (CONFIG.AIRPORT_CAPACITY ?? 12);
    if (typeof st.flightTimer !== 'number') {
      const rand = typeof state.rng === 'function' ? state.rng : () => 0.5;
      st.flightTimer = 16 + rand() * 8;
    }
  }
  if (st.venueKind || raw?.venueKind) {
    st.venueKind = st.venueKind || raw?.venueKind;
    st.capacity = st.capacity ?? (CONFIG.VENUE_CAPACITY ?? 10);
    if (typeof st.eventTimer !== 'number') {
      const rand = typeof state.rng === 'function' ? state.rng : () => 0.5;
      st.eventTimer = 22 + rand() * 14;
    }
  }
  st.pulse = 1.0;
  state.stations.push(st);
  state.stationById.set(st.id, st);
  updateTargetCameraZoom(state);
  return st;
}

export function updateTargetCameraZoom(state) {
  if (state.camera?.userControlled) return;
  if (state.stations.length === 0) {
    state.camera.targetX = 0;
    state.camera.targetY = 0;
    state.camera.targetZoom = 1.0;
    return;
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const st of state.stations) {
    if (st.x < minX) minX = st.x;
    if (st.x > maxX) maxX = st.x;
    if (st.y < minY) minY = st.y;
    if (st.y > maxY) maxY = st.y;
  }
  const targetX = (minX + maxX) * 0.5;
  const targetY = (minY + maxY) * 0.5;
  const halfW = Math.max(355, (maxX - minX) * 0.5 + 135);
  const halfH = Math.max(220, (maxY - minY) * 0.5 + 115);

  if (state.device?.isMobile) {
    const baseFit = Math.max(
      0.45,
      Math.min(
        state.viewport.width / CONFIG.BASE_VIEW_WIDTH,
        state.viewport.height / CONFIG.BASE_VIEW_HEIGHT
      )
    );
    const availW = Math.max(220, state.viewport.width - 36);
    const availH = Math.max(240, state.viewport.height - (state.device.isPortrait ? 210 : 145));
    const zoomX = availW / (halfW * 2 * baseFit);
    const zoomY = availH / (halfH * 2 * baseFit);
    state.camera.targetX = targetX;
    state.camera.targetY = targetY + (state.device.isPortrait ? 20 : 12);
    state.camera.targetZoom = Math.max(CONFIG.MIN_ZOOM, Math.min(1.18, zoomX, zoomY));
    return;
  }

  const zoomX = (CONFIG.BASE_VIEW_WIDTH * 0.46) / halfW;
  const zoomY = (CONFIG.BASE_VIEW_HEIGHT * 0.44) / halfH;
  state.camera.targetX = targetX;
  state.camera.targetY = targetY;
  state.camera.targetZoom = Math.max(CONFIG.MIN_ZOOM, Math.min(1.14, zoomX, zoomY));
}

function computeStationPassFillet(prevLeg, nextLeg) {
  if (prevLeg.length < 2 || nextLeg.length < 2) return null;
  const S = prevLeg[prevLeg.length - 1];
  const pBefore = prevLeg[prevLeg.length - 2];
  const pAfter = nextLeg[1];

  const d1 = Math.hypot(S.x - pBefore.x, S.y - pBefore.y);
  const d2 = Math.hypot(pAfter.x - S.x, pAfter.y - S.y);
  if (d1 < 8 || d2 < 8) return null;

  const u1x = (S.x - pBefore.x) / d1;
  const u1y = (S.y - pBefore.y) / d1;
  const u2x = (pAfter.x - S.x) / d2;
  const u2y = (pAfter.y - S.y) / d2;

  const cosTheta = u1x * u2x + u1y * u2y;
  // Apply smooth corner fillet on 45°–135° bends (~23° to ~148°)
  if (cosTheta <= -0.85 || cosTheta >= 0.92) return null;

  const r = Math.min(CONFIG.STATION_PASS_FILLET, d1 * 0.42, d2 * 0.42);
  if (r < 4) return null;

  const pStart = { x: S.x - u1x * r, y: S.y - u1y * r };
  const pEnd = { x: S.x + u2x * r, y: S.y + u2y * r };
  const steps = 6;
  const curve = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps;
    const omt = 1 - t;
    curve.push({
      x: omt * omt * pStart.x + 2 * omt * t * S.x + t * t * pEnd.x,
      y: omt * omt * pStart.y + 2 * omt * t * S.y + t * t * pEnd.y,
    });
  }
  return { curve, midIdx: steps >> 1 };
}

export function buildLineSpine(state, line) {
  const isLoop = !!line?.isLoop;
  if (!line || !Array.isArray(line.stations) || line.stations.length < 2) {
    return { points: [], cumLengths: [0], totalLength: 0, stationU: [], isLoop };
  }

  const n = line.stations.length;
  const legCount = isLoop ? n : n - 1;
  const legs = [];

  for (let i = 0; i < legCount; i++) {
    const aId = line.stations[i];
    const bId = line.stations[(i + 1) % n];
    const corr = state.corridors?.get(edgeKey(aId, bId));
    if (corr && Array.isArray(corr.points) && corr.points.length >= 2) {
      const ordered = corr.aId === aId ? corr.points : corr.points.slice().reverse();
      legs.push(ordered.map((p) => ({ x: p.x, y: p.y })));
    } else {
      const stA = state.stationById?.get(aId);
      const stB = state.stationById?.get(bId);
      if (!stA || !stB) {
        return { points: [], cumLengths: [0], totalLength: 0, stationU: [], isLoop };
      }
      legs.push([
        { x: stA.x, y: stA.y },
        { x: stB.x, y: stB.y },
      ]);
    }
  }

  const junctions = new Array(n).fill(null);
  const startJ = isLoop ? 0 : 1;
  const endJ = isLoop ? n : n - 1;
  for (let j = startJ; j < endJ; j++) {
    const prevLeg = legs[(j - 1 + legCount) % legCount];
    const nextLeg = legs[j];
    junctions[j] = computeStationPassFillet(prevLeg, nextLeg);
  }

  const points = [];
  const stationPointIndices = new Array(n).fill(0);

  const pushUnique = (pt) => {
    const last = points[points.length - 1];
    if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 0.01) {
      points.push({ x: pt.x, y: pt.y });
    }
  };

  if (isLoop && junctions[0]) {
    const f0 = junctions[0];
    stationPointIndices[0] = 0;
    for (let k = f0.midIdx; k < f0.curve.length; k++) {
      pushUnique(f0.curve[k]);
    }
  } else {
    pushUnique(legs[0][0]);
    stationPointIndices[0] = 0;
  }

  for (let i = 0; i < legCount; i++) {
    const leg = legs[i];
    const hasStartFillet = i === 0 ? isLoop && !!junctions[0] : !!junctions[i];
    const nextJ = (i + 1) % n;
    const hasEndFillet = nextJ === 0 ? isLoop && !!junctions[0] : !!junctions[nextJ];

    const innerStart = 1;
    const innerEnd = leg.length - 1;
    for (let k = innerStart; k < innerEnd; k++) {
      if (hasStartFillet && k === 1 && Math.hypot(leg[k].x - leg[0].x, leg[k].y - leg[0].y) < 1) {
        continue;
      }
      pushUnique(leg[k]);
    }

    if (nextJ === 0) {
      if (isLoop && junctions[0]) {
        const f0 = junctions[0];
        for (let k = 0; k <= f0.midIdx; k++) {
          pushUnique(f0.curve[k]);
        }
      } else {
        pushUnique(leg[leg.length - 1]);
      }
    } else if (hasEndFillet) {
      const f = junctions[nextJ];
      for (let k = 0; k < f.curve.length; k++) {
        pushUnique(f.curve[k]);
        if (k === f.midIdx) {
          stationPointIndices[nextJ] = points.length - 1;
        }
      }
    } else {
      pushUnique(leg[leg.length - 1]);
      stationPointIndices[nextJ] = points.length - 1;
    }
  }

  const { cumLengths, totalLength } = computePolylineLengths(points);
  const stationU = stationPointIndices.map((idx) => cumLengths[idx] ?? 0);

  return { points, cumLengths, totalLength, stationU, isLoop };
}

export function samplePoseOnSpine(
  spine,
  u,
  wheelbase = CONFIG.BOGIE_WHEELBASE,
  lateralOffset = 0
) {
  if (!spine || !spine.points || spine.points.length < 2 || spine.totalLength <= 0) {
    return { x: 0, y: 0, angle: 0, tx: 1, ty: 0, nx: 0, ny: 1 };
  }

  const total = spine.totalLength;
  const wrapOrClamp = (s) => {
    if (spine.isLoop) {
      return ((s % total) + total) % total;
    }
    return Math.max(0, Math.min(total, s));
  };

  const half = wheelbase * 0.5;
  const uFront = wrapOrClamp(u + half);
  const uRear = wrapOrClamp(u - half);

  const pFront = samplePointAlongPolyline(spine.points, spine.cumLengths, uFront);
  const pRear = samplePointAlongPolyline(spine.points, spine.cumLengths, uRear);

  let dx = pFront.x - pRear.x;
  let dy = pFront.y - pRear.y;
  let len = Math.hypot(dx, dy);

  if (len < 1e-4) {
    const pCenter = samplePointAlongPolyline(spine.points, spine.cumLengths, wrapOrClamp(u));
    dx = pCenter.tx;
    dy = pCenter.ty;
    len = 1;
  }

  const tx = dx / len;
  const ty = dy / len;
  const nx = -ty;
  const ny = tx;

  const cx = (pFront.x + pRear.x) * 0.5 + nx * lateralOffset;
  const cy = (pFront.y + pRear.y) * 0.5 + ny * lateralOffset;

  return {
    x: cx,
    y: cy,
    angle: Math.atan2(ty, tx),
    tx,
    ty,
    nx,
    ny,
  };
}

export function computeTrainUnitPoses(
  spine,
  consistStartU,
  unitCount,
  direction,
  lateralOffset = 0
) {
  const count = Math.max(1, unitCount | 0);
  const poses = [];
  const forward = direction >= 0;

  for (let i = 0; i < count; i++) {
    const k = forward ? count - 1 - i : i;
    const u = consistStartU + k * CONFIG.CAR_SPACING;
    const pose = samplePoseOnSpine(spine, u, CONFIG.BOGIE_WHEELBASE, lateralOffset);
    const angle = forward ? pose.angle : Math.atan2(-pose.ty, -pose.tx);
    poses.push({ x: pose.x, y: pose.y, angle });
  }

  return poses;
}

export function projectPointOntoSpine(spine, wx, wy) {
  if (!spine || !Array.isArray(spine.points) || spine.points.length < 2 || !Array.isArray(spine.cumLengths)) {
    return { u: 0, x: wx, y: wy, dist: Infinity, legIndex: 0 };
  }

  const pts = spine.points;
  const cum = spine.cumLengths;
  let bestDistSq = Infinity;
  let bestU = 0;
  let bestX = pts[0].x;
  let bestY = pts[0].y;

  for (let i = 0; i < pts.length - 1; i++) {
    const ax = pts[i].x;
    const ay = pts[i].y;
    const bx = pts[i + 1].x;
    const by = pts[i + 1].y;
    const vx = bx - ax;
    const vy = by - ay;
    const lenSq = vx * vx + vy * vy;
    const t = lenSq > 0 ? Math.max(0, Math.min(1, ((wx - ax) * vx + (wy - ay) * vy) / lenSq)) : 0;
    const px = ax + t * vx;
    const py = ay + t * vy;
    const dSq = dist2(wx, wy, px, py);
    if (dSq < bestDistSq) {
      bestDistSq = dSq;
      bestX = px;
      bestY = py;
      const segLen = (cum[i + 1] ?? cum[i]) - cum[i];
      bestU = cum[i] + t * segLen;
    }
  }

  let legIndex = 0;
  const stU = spine.stationU;
  if (Array.isArray(stU) && stU.length >= 2) {
    const maxLeg = spine.isLoop ? stU.length - 1 : stU.length - 2;
    for (let i = 0; i <= maxLeg; i++) {
      const startU = stU[i];
      const endU = i + 1 < stU.length ? stU[i + 1] : spine.totalLength;
      if (bestU >= startU - 1e-3 && bestU <= endU + 1e-3) {
        legIndex = i;
        break;
      }
      if (bestU > endU) {
        legIndex = i;
      }
    }
  }

  return {
    u: bestU,
    x: bestX,
    y: bestY,
    dist: Math.sqrt(bestDistSq),
    legIndex,
  };
}

export function getLineTBarPose(state, line, endSide) {
  if (!line || !Array.isArray(line.stations) || line.stations.length < 2 || line.isLoop) {
    return null;
  }
  const spine = line.spine && line.spine.points?.length >= 2
    ? line.spine
    : buildLineSpine(state, line);
  if (!spine || spine.points.length < 2 || spine.totalLength <= 0) {
    return null;
  }

  const isStart = endSide === 'start';
  const stationId = isStart
    ? line.stations[0]
    : line.stations[line.stations.length - 1];
  const st = state.stationById?.get(stationId);
  if (!st) return null;

  const sample = samplePointAlongPolyline(
    spine.points,
    spine.cumLengths,
    isStart ? 0 : spine.totalLength
  );
  const ux = isStart ? -sample.tx : sample.tx;
  const uy = isStart ? -sample.ty : sample.ty;
  const px = -uy;
  const py = ux;

  return {
    x: st.x + ux * CONFIG.T_BAR_OFFSET,
    y: st.y + uy * CONFIG.T_BAR_OFFSET,
    ux,
    uy,
    px,
    py,
    stationId,
  };
}

export function computeStationQueueAngle(state, station) {
  if (!station) return 0;

  const incidentAngles = [];
  if (state?.corridors) {
    for (const corr of state.corridors.values()) {
      if (!corr || !Array.isArray(corr.points) || corr.points.length < 2) continue;
      if (corr.aId === station.id) {
        const dx = corr.points[1].x - corr.points[0].x;
        const dy = corr.points[1].y - corr.points[0].y;
        incidentAngles.push(Math.atan2(dy, dx));
      } else if (corr.bId === station.id) {
        const n = corr.points.length;
        const dx = corr.points[n - 2].x - corr.points[n - 1].x;
        const dy = corr.points[n - 2].y - corr.points[n - 1].y;
        incidentAngles.push(Math.atan2(dy, dx));
      }
    }
  }

  const probeDist = CONFIG.STATION_RADIUS + 28;
  const clearAngleRad = (55 * Math.PI) / 180;
  let bestAngle = 0;
  let bestScore = Infinity;

  for (let k = 0; k < 8; k++) {
    const ang = (k * Math.PI) / 4;
    const px = station.x + Math.cos(ang) * probeDist;
    const py = station.y + Math.sin(ang) * probeDist;

    let score = k === 0 ? 0 : k === 1 || k === 7 ? 5 : 12;

    for (const inc of incidentAngles) {
      const diff = angleDiffRad(ang, inc);
      if (diff < clearAngleRad) {
        score += 1000 * (1 - diff / clearAngleRad);
      }
    }

    const dWater = distanceToRiver(state, px, py);
    if (dWater < (state?.river?.halfWidth || 25) + 24) {
      score += 800;
    }

    if (isPointInMountain(state?.mountains, px, py)) {
      score += 700;
    }

    if (Math.abs(px) > 1050 || Math.abs(py) > 600) {
      score += 400;
    }

    if (score < bestScore) {
      bestScore = score;
      bestAngle = ang;
    }
  }

  return bestAngle;
}
