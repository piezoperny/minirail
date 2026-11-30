import {
  CONFIG,
  THEMES,
  edgeKey,
  getEffectiveScale,
  getLineColor,
  getMaxLines,
  getThemePalette,
  sampleTrainCarriagePose,
} from './state.js';
import {
  buildLineSpine,
  buildOctilinearPoints,
  computePolylineLengths,
  computeStationQueueAngle,
  countMountainCrossings,
  countRiverCrossings,
  extractSubPolyline,
  getLineTBarPose,
  samplePointAlongPolyline,
} from './mapGen.js';

function offsetPolyline(points, offset) {
  if (Math.abs(offset) < 0.01) return points;
  const result = [];
  const n = points.length;
  for (let i = 0; i < n; i++) {
    const pPrev = points[Math.max(0, i - 1)];
    const pNext = points[Math.min(n - 1, i + 1)];
    const dx = pNext.x - pPrev.x;
    const dy = pNext.y - pPrev.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    result.push({ x: points[i].x + nx * offset, y: points[i].y + ny * offset });
  }
  return result;
}

function strokePolyline(ctx, points) {
  if (!points || points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
}

export function drawShape(ctx, shape, x, y, r, fill, stroke, lineWidth = 2.6) {
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();

  if (shape === 'circle') {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  } else if (shape === 'square') {
    const s = r * 0.86;
    const rad = Math.max(0.8, r * 0.14);
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(-s, -s, s * 2, s * 2, rad);
    } else {
      ctx.rect(-s, -s, s * 2, s * 2);
    }
  } else if (shape === 'triangle') {
    // Equilateral triangle, visually centered vertically
    const tr = r * 1.18;
    const cy = r * 0.16;
    ctx.moveTo(0, -tr + cy);
    ctx.lineTo(tr * 0.8660254, tr * 0.5 + cy);
    ctx.lineTo(-tr * 0.8660254, tr * 0.5 + cy);
    ctx.closePath();
  } else if (shape === 'pentagon') {
    // Regular 5-sided polygon, flat bottom, point up
    const pr = r * 1.08;
    const cy = r * 0.08;
    for (let i = 0; i < 5; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 5;
      const px = Math.cos(ang) * pr;
      const py = Math.sin(ang) * pr + cy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === 'star') {
    // Crisp 5-pointed star
    const outerR = r * 1.2;
    const innerR = r * 0.5;
    const cy = r * 0.06;
    for (let i = 0; i < 10; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI) / 5;
      const rad = i % 2 === 0 ? outerR : innerR;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad + cy;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  } else if (shape === 'diamond') {
    // Crisp 4-point rhombus
    const d = r * 1.14;
    ctx.moveTo(0, -d);
    ctx.lineTo(d, 0);
    ctx.lineTo(0, d);
    ctx.lineTo(-d, 0);
    ctx.closePath();
  } else if (shape === 'cross') {
    // Bold symmetrical Mini Metro + cross
    const a = r * 1.02;
    const t = r * 0.36;
    ctx.moveTo(-t, -a);
    ctx.lineTo(t, -a);
    ctx.lineTo(t, -t);
    ctx.lineTo(a, -t);
    ctx.lineTo(a, t);
    ctx.lineTo(t, t);
    ctx.lineTo(t, a);
    ctx.lineTo(-t, a);
    ctx.lineTo(-t, t);
    ctx.lineTo(-a, t);
    ctx.lineTo(-a, -t);
    ctx.lineTo(-t, -t);
    ctx.closePath();
  } else {
    ctx.arc(0, 0, r, 0, Math.PI * 2);
  }

  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = shape === 'cross' ? 'miter' : 'round';
    ctx.miterLimit = 4;
    ctx.stroke();
  }
  ctx.restore();
}

function fillPolygon(ctx, poly) {
  if (!poly || poly.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(poly[0].x, poly[0].y);
  for (let i = 1; i < poly.length; i++) {
    ctx.lineTo(poly[i].x, poly[i].y);
  }
  ctx.closePath();
  ctx.fill();
}

function strokePolygon(ctx, poly) {
  if (!poly || poly.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(poly[0].x, poly[0].y);
  for (let i = 1; i < poly.length; i++) {
    ctx.lineTo(poly[i].x, poly[i].y);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawHills(ctx, hills, pal) {
  if (!hills || hills.length === 0) return;
  ctx.save();
  ctx.lineJoin = 'round';
  for (const h of hills) {
    if (Array.isArray(h.ringsPoly) && h.ringsPoly.length > 0) {
      for (let i = 0; i < h.ringsPoly.length; i++) {
        const ring = h.ringsPoly[i];
        if (!ring || ring.length < 3) continue;
        ctx.fillStyle = pal.hillFill;
        fillPolygon(ctx, ring);
        ctx.strokeStyle = pal.hillStroke;
        ctx.lineWidth = i === 0 ? 1.4 : 1.0;
        strokePolygon(ctx, ring);
      }
      continue;
    }
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);
    const scales = [1.0, 0.72, 0.44];
    for (let i = 0; i < scales.length; i++) {
      const s = scales[i];
      ctx.beginPath();
      ctx.ellipse(0, 0, h.rx * s, h.ry * s, 0, 0, Math.PI * 2);
      ctx.fillStyle = pal.hillFill;
      ctx.fill();
      ctx.strokeStyle = pal.hillStroke;
      ctx.lineWidth = i === 0 ? 1.4 : 1.0;
      ctx.stroke();
    }
    ctx.restore();
  }
  ctx.restore();
}

export function drawMountains(ctx, mountains, pal, isNight) {
  if (!mountains || mountains.length === 0) return;
  const facetLight = pal.mountainFacetLight || (isNight ? '#283244' : '#E3DFD6');
  const facetDark = pal.mountainFacetDark || (isNight ? '#1E2635' : '#CFC9BC');
  const facetStroke = pal.mountainStroke || (isNight ? '#475569' : '#ACA596');
  const facetSnow = pal.mountainSnow || (isNight ? '#64748B' : '#F6F4EE');
  const footprintFill = isNight ? 'rgba(148, 163, 184, 0.055)' : 'rgba(136, 128, 118, 0.085)';
  const footprintStroke = isNight ? 'rgba(148, 163, 184, 0.13)' : 'rgba(140, 132, 120, 0.18)';

  ctx.save();
  ctx.lineJoin = 'bevel';
  ctx.lineCap = 'butt';

  for (const m of mountains) {
    // 1. Subtle tunnel-zone footprint polygon
    if (Array.isArray(m.outerPoly) && m.outerPoly.length >= 3) {
      ctx.fillStyle = footprintFill;
      fillPolygon(ctx, m.outerPoly);
      ctx.strokeStyle = footprintStroke;
      ctx.lineWidth = 1.0;
      strokePolygon(ctx, m.outerPoly);
    }

    // 2. Faceted geometric Alpine peaks
    if (Array.isArray(m.peaks) && m.peaks.length > 0) {
      for (const peak of m.peaks) {
        if (!peak) continue;
        if (Array.isArray(peak.leftPoly) && peak.leftPoly.length >= 3) {
          ctx.fillStyle = facetLight;
          fillPolygon(ctx, peak.leftPoly);
        }
        if (Array.isArray(peak.rightPoly) && peak.rightPoly.length >= 3) {
          ctx.fillStyle = facetDark;
          fillPolygon(ctx, peak.rightPoly);
        }
        if (Array.isArray(peak.snowPoly) && peak.snowPoly.length >= 3) {
          ctx.fillStyle = facetSnow;
          fillPolygon(ctx, peak.snowPoly);
        }

        // Subtle crisp facet edges & central ridge
        ctx.save();
        ctx.strokeStyle = facetStroke;
        ctx.lineWidth = 1.0;
        ctx.lineJoin = 'bevel';
        ctx.globalAlpha = isNight ? 0.72 : 0.78;
        if (Array.isArray(peak.leftPoly) && peak.leftPoly.length >= 3) {
          strokePolygon(ctx, peak.leftPoly);
        }
        if (Array.isArray(peak.rightPoly) && peak.rightPoly.length >= 3) {
          strokePolygon(ctx, peak.rightPoly);
        }
        ctx.restore();
      }
    } else if (Number.isFinite(m.x) && Number.isFinite(m.y)) {
      // Clean geometric fallback when peaks array is absent
      const rx = m.rx || 70;
      const ry = m.ry || 45;
      const apex = { x: m.x, y: m.y - ry * 0.78 };
      const leftBase = { x: m.x - rx * 0.65, y: m.y + ry * 0.55 };
      const midBase = { x: m.x + rx * 0.06, y: m.y + ry * 0.68 };
      const rightBase = { x: m.x + rx * 0.65, y: m.y + ry * 0.55 };

      const leftPoly = [apex, leftBase, midBase];
      const rightPoly = [apex, midBase, rightBase];
      ctx.fillStyle = facetLight;
      fillPolygon(ctx, leftPoly);
      ctx.fillStyle = facetDark;
      fillPolygon(ctx, rightPoly);

      ctx.strokeStyle = facetStroke;
      ctx.lineWidth = 1.0;
      strokePolygon(ctx, leftPoly);
      strokePolygon(ctx, rightPoly);
    }
  }
  ctx.restore();
}

function drawLakes(ctx, lakes, fillStyle, strokeStyle = null, strokeWidth = 0) {
  if (!lakes || lakes.length === 0) return;
  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 4;
  for (const l of lakes) {
    const poly = l?.points;
    if (!poly || poly.length < 3) continue;
    if (strokeStyle && strokeWidth > 0) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = strokeWidth;
      strokePolygon(ctx, poly);
    }
    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      fillPolygon(ctx, poly);
    }
  }
  ctx.restore();
}

function drawRivers(ctx, rivers, strokeStyle, extraWidth = 0) {
  if (!rivers || rivers.length === 0) return;
  ctx.save();
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 4;
  ctx.strokeStyle = strokeStyle;
  for (const r of rivers) {
    const pts = r?.points;
    if (!pts || pts.length < 2) continue;
    ctx.lineWidth = (r.halfWidth || 24) * 2 + extraWidth;
    strokePolyline(ctx, pts);
  }
  ctx.restore();
}

function drawCanalPass(ctx, canals, color, widthPad) {
  ctx.save();
  ctx.lineCap = 'square';
  ctx.lineJoin = 'miter';
  ctx.miterLimit = 4;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;

  for (const canal of canals) {
    if (!canal) continue;
    const width = canal.width || 6;

    if (Number.isFinite(canal.x) && Number.isFinite(canal.y) && Number.isFinite(canal.r)) {
      const r = canal.r + widthPad * 0.5;
      ctx.beginPath();
      ctx.arc(canal.x, canal.y, r, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    const pts = canal.points;
    if (!Array.isArray(pts) || pts.length === 0) continue;

    if (pts.length === 1) {
      // Crisp chamfered octagonal basin (e.g. Darsena)
      const r = (width + widthPad) * 0.5;
      const c = r * 0.42;
      const cx = pts[0].x;
      const cy = pts[0].y;
      ctx.beginPath();
      ctx.moveTo(cx - c, cy - r);
      ctx.lineTo(cx + c, cy - r);
      ctx.lineTo(cx + r, cy - c);
      ctx.lineTo(cx + r, cy + c);
      ctx.lineTo(cx + c, cy + r);
      ctx.lineTo(cx - c, cy + r);
      ctx.lineTo(cx - r, cy + c);
      ctx.lineTo(cx - r, cy - c);
      ctx.closePath();
      ctx.fill();
      continue;
    }

    const first = pts[0];
    const last = pts[pts.length - 1];
    const isClosedLoop =
      Boolean(canal.isLoop || canal.closed) ||
      (pts.length >= 3 && Math.hypot(first.x - last.x, first.y - last.y) < 1);

    if (isClosedLoop) {
      if (widthPad > 0) {
        ctx.lineWidth = widthPad;
        strokePolygon(ctx, pts);
      }
      fillPolygon(ctx, pts);
    } else {
      ctx.lineWidth = width + widthPad;
      strokePolyline(ctx, pts);
    }
  }
  ctx.restore();
}

export function drawCanals(ctx, canals, pal) {
  if (!Array.isArray(canals) || canals.length === 0) return;
  const canalStroke = pal?.canalStroke || pal?.canal || '#7ABBD9';
  const canalFill = pal?.canalFill || pal?.riverFill || '#CBE8F5';
  // Unified two-pass octilinear canals so junctions (e.g. Darsena) fuse seamlessly
  drawCanalPass(ctx, canals, canalStroke, 2.5);
  drawCanalPass(ctx, canals, canalFill, 0);
}

export function drawWatermarks(ctx, watermarks, pal) {
  if (!Array.isArray(watermarks) || watermarks.length === 0) return;
  const watermarkColor = pal?.watermark || 'rgba(54, 78, 96, 0.16)';
  ctx.save();
  ctx.fillStyle = watermarkColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (const wm of watermarks) {
    if (!wm || !wm.text || !Number.isFinite(wm.x) || !Number.isFinite(wm.y)) continue;
    const size = wm.size || 9.5;
    const angle = wm.angle || 0;
    ctx.save();
    ctx.translate(wm.x, wm.y);
    if (angle) ctx.rotate(angle);
    ctx.font = `700 ${size}px "Inter", "Helvetica Neue", Arial, sans-serif`;
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = `${(size * 0.22).toFixed(1)}px`;
    }
    ctx.fillText(String(wm.text).toUpperCase(), 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

function getCorridorCumLengths(corridor) {
  if (Array.isArray(corridor.cumLengths) && corridor.cumLengths.length === corridor.points.length) {
    return corridor.cumLengths;
  }
  return computePolylineLengths(corridor.points).cumLengths;
}

function drawCorridors(ctx, state, pal) {
  const hoveredKey = state.interaction.hoveredCorridorKey;
  const spotlightId = state.interaction.spotlightLineId;
  const hasSpotlight = spotlightId !== null && spotlightId !== undefined;
  const isNight = state.theme === 'night';

  // Pass 1: Water-only bridges, hill-only tunnels, and corridor hover highlights
  for (const corridor of state.corridors.values()) {
    const activeIds = Array.from(corridor.activeLineIds).sort((a, b) => a - b);
    if (activeIds.length === 0) continue;

    const isHovered = hoveredKey === corridor.key;
    const bundleWidth = (activeIds.length - 1) * CONFIG.LINE_SPACING + 12;
    const cumLengths = getCorridorCumLengths(corridor);

    // Water-only bridges
    if (corridor.hasBridge && Array.isArray(corridor.riverIntervals) && corridor.riverIntervals.length > 0) {
      for (const iv of corridor.riverIntervals) {
        const sub = extractSubPolyline(corridor.points, cumLengths, iv.start, iv.end);
        if (sub.length < 2) continue;
        ctx.save();
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'round';

        ctx.strokeStyle = pal.bridgeStroke;
        ctx.lineWidth = bundleWidth + 8;
        strokePolyline(ctx, sub);

        ctx.strokeStyle = pal.bridgeDeck;
        ctx.lineWidth = bundleWidth + 2;
        strokePolyline(ctx, sub);
        ctx.restore();
      }
    }

    // Mountain & hill tunnel portal sleeves with crisp stone portal caps [ ]
    const tunnelIntervals = [];
    if (
      (corridor.hasTunnel || corridor.hasMountainTunnel) &&
      Array.isArray(corridor.mountainIntervals) &&
      corridor.mountainIntervals.length > 0
    ) {
      tunnelIntervals.push(...corridor.mountainIntervals);
    }
    if (corridor.hasTunnel && Array.isArray(corridor.hillIntervals) && corridor.hillIntervals.length > 0) {
      tunnelIntervals.push(...corridor.hillIntervals);
    }

    if (tunnelIntervals.length > 0) {
      const portalColor = isNight ? '#CBD5E1' : '#3B3832';
      const sleeveColor = isNight ? 'rgba(226, 232, 240, 0.26)' : 'rgba(59, 56, 50, 0.32)';
      const hw = bundleWidth * 0.5 + 4.5;
      const lip = 5.0;

      for (const iv of tunnelIntervals) {
        const sub = extractSubPolyline(corridor.points, cumLengths, iv.start, iv.end);
        if (sub.length < 2) continue;

        ctx.save();
        ctx.strokeStyle = sleeveColor;
        ctx.lineWidth = bundleWidth + 8;
        ctx.lineCap = 'butt';
        ctx.lineJoin = 'round';
        ctx.setLineDash([6, 5]);
        strokePolyline(ctx, sub);

        // Stone portal caps [ ] at tunnel entrance and exit
        ctx.setLineDash([]);
        ctx.strokeStyle = portalColor;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        const pStart = samplePointAlongPolyline(corridor.points, cumLengths, iv.start);
        const sNx = -pStart.ty;
        const sNy = pStart.tx;
        ctx.beginPath();
        ctx.moveTo(pStart.x + sNx * hw + pStart.tx * lip, pStart.y + sNy * hw + pStart.ty * lip);
        ctx.lineTo(pStart.x + sNx * hw, pStart.y + sNy * hw);
        ctx.lineTo(pStart.x - sNx * hw, pStart.y - sNy * hw);
        ctx.lineTo(pStart.x - sNx * hw + pStart.tx * lip, pStart.y - sNy * hw + pStart.ty * lip);
        ctx.stroke();

        const pEnd = samplePointAlongPolyline(corridor.points, cumLengths, iv.end);
        const eNx = -pEnd.ty;
        const eNy = pEnd.tx;
        ctx.beginPath();
        ctx.moveTo(pEnd.x + eNx * hw - pEnd.tx * lip, pEnd.y + eNy * hw - pEnd.ty * lip);
        ctx.lineTo(pEnd.x + eNx * hw, pEnd.y + eNy * hw);
        ctx.lineTo(pEnd.x - eNx * hw, pEnd.y - eNy * hw);
        ctx.lineTo(pEnd.x - eNx * hw - pEnd.tx * lip, pEnd.y - eNy * hw - pEnd.ty * lip);
        ctx.stroke();

        ctx.restore();
      }
    }

    // Hover highlight
    if (isHovered) {
      ctx.save();
      ctx.strokeStyle = isNight ? 'rgba(241, 245, 249, 0.16)' : 'rgba(35, 38, 41, 0.14)';
      ctx.lineWidth = bundleWidth + 10;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      strokePolyline(ctx, corridor.points);
      ctx.restore();
    }
  }

  // Pass 2: Smooth active transit lines with crisp open-space overpass casing breaks
  const maxLines = getMaxLines(state);
  const stationClearR = CONFIG.STATION_RADIUS + 8;
  const stationClearSq = stationClearR * stationClearR;

  const computeBBox = (pts) => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return { minX, maxX, minY, maxY };
  };

  const segmentIntersection = (ax, ay, bx, by, cx, cy, dx, dy) => {
    const rX = bx - ax;
    const rY = by - ay;
    const sX = dx - cx;
    const sY = dy - cy;
    const denom = rX * sY - rY * sX;
    if (Math.abs(denom) < 1e-6) return null;
    const qpX = cx - ax;
    const qpY = cy - ay;
    const t = (qpX * sY - qpY * sX) / denom;
    const u = (qpX * rY - qpY * rX) / denom;
    if (t < 0.001 || t > 0.999 || u < 0.001 || u > 0.999) return null;
    return { x: ax + t * rX, y: ay + t * rY };
  };

  const isNearStation = (x, y) => {
    const stations = state.stations;
    if (!stations) return false;
    for (let i = 0; i < stations.length; i++) {
      const dx = x - stations[i].x;
      const dy = y - stations[i].y;
      if (dx * dx + dy * dy < stationClearSq) return true;
    }
    return false;
  };

  // Draw in line.id order (0 -> maxLines - 1), drawing spotlighted line LAST so it always crosses cleanly on top
  const orderedLines = [];
  let spotlightLine = null;
  for (const line of state.lines) {
    if (!line || (Number.isFinite(line.id) && line.id >= maxLines)) continue;
    if (!line.stations || line.stations.length < 2) continue;
    if (hasSpotlight && line.id === spotlightId) {
      spotlightLine = line;
    } else {
      orderedLines.push(line);
    }
  }
  orderedLines.sort((a, b) => (a.id ?? 0) - (b.id ?? 0));
  if (spotlightLine) orderedLines.push(spotlightLine);

  const drawnPieces = [];

  for (const line of orderedLines) {
    const lineColor = getLineColor(state, line.id);
    const isDimmed = hasSpotlight && spotlightId !== line.id;
    const baseAlpha = isDimmed ? 0.18 : 1.0;

    const n = line.stations.length;
    const legCount = line.isLoop ? n : n - 1;
    let hasSharedOrRemoving = line.removingEdges && line.removingEdges.size > 0;
    let hasAnyDoubleTrack = false;

    if (!hasSharedOrRemoving) {
      for (let i = 0; i < legCount; i++) {
        const aId = line.stations[i];
        const bId = line.stations[(i + 1) % n];
        const corr = state.corridors.get(edgeKey(aId, bId));
        if (!corr) continue;
        if (corr.activeLineIds.size > 1) {
          hasSharedOrRemoving = true;
          break;
        }
        if (corr.isDoubleTrack) hasAnyDoubleTrack = true;
      }
    }

    const linePieces = [];
    const doubleTrackOverlays = [];

    if (!hasSharedOrRemoving) {
      const spine =
        line.spine && line.spine.points?.length >= 2 ? line.spine : buildLineSpine(state, line);
      if (spine && spine.points.length >= 2) {
        linePieces.push({
          lineId: line.id,
          corridorKey: null,
          points: spine.points,
          bbox: computeBBox(spine.points),
          isRemoving: false,
          isDoubleTrack: false,
          lineWidth: 4.8,
        });
      }
      if (hasAnyDoubleTrack) {
        for (let i = 0; i < legCount; i++) {
          const aId = line.stations[i];
          const bId = line.stations[(i + 1) % n];
          const corr = state.corridors.get(edgeKey(aId, bId));
          if (!corr || !corr.isDoubleTrack || !corr.points || corr.points.length < 2) continue;
          doubleTrackOverlays.push(corr.points);
        }
      }
    } else {
      for (let i = 0; i < legCount; i++) {
        const aId = line.stations[i];
        const bId = line.stations[(i + 1) % n];
        const key = edgeKey(aId, bId);
        const corr = state.corridors.get(key);
        if (!corr || !corr.points || corr.points.length < 2) continue;

        const activeIds = Array.from(corr.activeLineIds).sort((a, b) => a - b);
        const idx = activeIds.indexOf(line.id);
        const count = activeIds.length;
        const offset = idx >= 0 && count > 1 ? (idx - (count - 1) * 0.5) * CONFIG.LINE_SPACING : 0;
        const pts = offsetPolyline(corr.points, offset);
        const isRemoving = Boolean(line.removingEdges?.has(key));

        linePieces.push({
          lineId: line.id,
          corridorKey: key,
          points: pts,
          bbox: computeBBox(pts),
          isRemoving,
          isDoubleTrack: Boolean(corr.isDoubleTrack),
          lineWidth: corr.isDoubleTrack ? 5.6 : 4.8,
        });
      }
    }

    // Find open-space intersections against all previously drawn lines
    if (drawnPieces.length > 0) {
      const crossings = [];
      for (const piece of linePieces) {
        if (piece.isRemoving) continue;
        const ptsA = piece.points;
        const boxA = piece.bbox;

        for (const prev of drawnPieces) {
          if (prev.lineId === line.id) continue;
          if (piece.corridorKey && prev.corridorKey && piece.corridorKey === prev.corridorKey) {
            continue;
          }
          const boxB = prev.bbox;
          if (
            boxA.maxX < boxB.minX ||
            boxA.minX > boxB.maxX ||
            boxA.maxY < boxB.minY ||
            boxA.minY > boxB.maxY
          ) {
            continue;
          }

          const ptsB = prev.points;
          for (let i = 0; i < ptsA.length - 1; i++) {
            const a0 = ptsA[i];
            const a1 = ptsA[i + 1];
            const aMinX = a0.x < a1.x ? a0.x : a1.x;
            const aMaxX = a0.x > a1.x ? a0.x : a1.x;
            const aMinY = a0.y < a1.y ? a0.y : a1.y;
            const aMaxY = a0.y > a1.y ? a0.y : a1.y;
            if (
              aMaxX < boxB.minX ||
              aMinX > boxB.maxX ||
              aMaxY < boxB.minY ||
              aMinY > boxB.maxY
            ) {
              continue;
            }

            const segDx = a1.x - a0.x;
            const segDy = a1.y - a0.y;
            const segLen = Math.hypot(segDx, segDy);
            if (segLen < 1e-4) continue;

            for (let j = 0; j < ptsB.length - 1; j++) {
              const b0 = ptsB[j];
              const b1 = ptsB[j + 1];
              if (
                aMaxX < (b0.x < b1.x ? b0.x : b1.x) ||
                aMinX > (b0.x > b1.x ? b0.x : b1.x) ||
                aMaxY < (b0.y < b1.y ? b0.y : b1.y) ||
                aMinY > (b0.y > b1.y ? b0.y : b1.y)
              ) {
                continue;
              }

              const hit = segmentIntersection(a0.x, a0.y, a1.x, a1.y, b0.x, b0.y, b1.x, b1.y);
              if (!hit) continue;
              if (isNearStation(hit.x, hit.y)) continue;

              let duplicate = false;
              for (let k = 0; k < crossings.length; k++) {
                const dx = hit.x - crossings[k].x;
                const dy = hit.y - crossings[k].y;
                if (dx * dx + dy * dy < 25) {
                  duplicate = true;
                  break;
                }
              }
              if (duplicate) continue;

              crossings.push({
                x: hit.x,
                y: hit.y,
                tx: segDx / segLen,
                ty: segDy / segLen,
                baseWidth: hasAnyDoubleTrack ? 5.6 : piece.lineWidth,
              });
            }
          }
        }
      }

      // Stroke crisp background-colored overpass casing breaks BEFORE this line's colored stroke
      if (crossings.length > 0) {
        const halfBreakLen = 9;
        ctx.save();
        ctx.strokeStyle = pal.bg;
        ctx.lineCap = 'butt';
        for (const cr of crossings) {
          ctx.lineWidth = cr.baseWidth + 5.5;
          ctx.beginPath();
          ctx.moveTo(cr.x - cr.tx * halfBreakLen, cr.y - cr.ty * halfBreakLen);
          ctx.lineTo(cr.x + cr.tx * halfBreakLen, cr.y + cr.ty * halfBreakLen);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Stroke this line's colored polylines
    for (const piece of linePieces) {
      ctx.save();
      ctx.globalAlpha = piece.isRemoving ? baseAlpha * 0.35 : baseAlpha;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = piece.lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (piece.isRemoving) {
        ctx.setLineDash([8, 8]);
      }
      strokePolyline(ctx, piece.points);

      if (piece.isDoubleTrack && !piece.isRemoving) {
        ctx.strokeStyle = pal.bg;
        ctx.lineWidth = 1.4;
        strokePolyline(ctx, piece.points);
      }
      ctx.restore();
    }

    if (doubleTrackOverlays.length > 0) {
      for (const pts of doubleTrackOverlays) {
        ctx.save();
        ctx.globalAlpha = baseAlpha;
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 5.6;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        strokePolyline(ctx, pts);

        ctx.strokeStyle = pal.bg;
        ctx.lineWidth = 1.4;
        strokePolyline(ctx, pts);
        ctx.restore();
      }
    }

    for (const piece of linePieces) {
      if (!piece.isRemoving) {
        drawnPieces.push(piece);
      }
    }
  }

  // Pass 3: Upgrade badges at corridor midpoint
  for (const corridor of state.corridors.values()) {
    if (corridor.activeLineIds.size === 0) continue;
    if (!corridor.isDoubleTrack && !corridor.hasTunnel) continue;

    const midPt = corridor.points[Math.floor(corridor.points.length / 2)];
    if (!midPt) continue;

    ctx.save();
    ctx.fillStyle = pal.ink;
    ctx.strokeStyle = pal.stationFill;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(midPt.x, midPt.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pal.stationFill;
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label =
      corridor.hasTunnel && corridor.isDoubleTrack
        ? '2T'
        : corridor.hasTunnel
        ? 'T'
        : '2×';
    ctx.fillText(label, midPt.x, midPt.y + 0.5);
    ctx.restore();
  }
}

function drawTBars(ctx, state, pal) {
  const spotlightId = state.interaction.spotlightLineId;
  const hasSpotlight = spotlightId !== null && spotlightId !== undefined;
  const maxLines = getMaxLines(state);

  for (const line of state.lines) {
    if (!line || (Number.isFinite(line.id) && line.id >= maxLines)) continue;
    if (!line.stations || line.stations.length < 2 || line.isLoop) continue;
    const lineColor = getLineColor(state, line.id);
    const isDimmed = hasSpotlight && spotlightId !== line.id;

    for (const end of ['start', 'end']) {
      const pose = getLineTBarPose(state, line, end);
      if (!pose) continue;
      const st = state.stationById.get(pose.stationId);
      if (!st) continue;

      const isHovered =
        state.interaction.hoveredTBar &&
        state.interaction.hoveredTBar.lineId === line.id &&
        state.interaction.hoveredTBar.end === end;

      ctx.save();
      if (isDimmed) ctx.globalAlpha = 0.18;
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = isHovered ? 6 : 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(pose.x, pose.y);
      ctx.moveTo(pose.x - pose.px * 9, pose.y - pose.py * 9);
      ctx.lineTo(pose.x + pose.px * 9, pose.y + pose.py * 9);
      ctx.stroke();
      ctx.restore();
    }
  }
}

export function drawOnboardingGuide(ctx, state, pal) {
  if (state.onboarding?.freightLineBuilt || state.week !== 1) return;
  const ids = state.onboarding?.starterIds;
  if (!ids) return;

  const facSt = state.stationById.get(ids.factoryId);
  const targetSt =
    state.stationById.get(ids.squareId) ||
    state.stationById.get(ids.circleId) ||
    state.stationById.get(ids.triangleId);
  if (!facSt || !targetSt) return;

  const water = { rivers: state.rivers, lakes: state.lakes, river: state.river };
  const ctxOpts = { stations: state.stations, mountains: state.mountains };
  const guidePts = buildOctilinearPoints(
    facSt.x,
    facSt.y,
    targetSt.x,
    targetSt.y,
    water,
    state.hills,
    ctxOpts
  );
  if (guidePts.length < 2) return;

  const { cumLengths, totalLength } = computePolylineLengths(guidePts);
  if (totalLength <= 0) return;

  const phase = ((state.fx?.onboardingPhase ?? 0) % 1 + 1) % 1;
  const cursorPt = samplePointAlongPolyline(guidePts, cumLengths, phase * totalLength);

  ctx.save();
  // Wordless animated ghost line guiding Factory -> starter network
  ctx.strokeStyle = state.theme === 'night' ? 'rgba(249, 115, 22, 0.42)' : 'rgba(234, 88, 12, 0.36)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash([8, 8]);
  ctx.lineDashOffset = -phase * 48;
  strokePolyline(ctx, guidePts);
  ctx.setLineDash([]);

  // Subtle origin pulse at Factory at start of cycle
  if (phase < 0.25) {
    const pFrac = phase / 0.25;
    ctx.globalAlpha = (1 - pFrac) * 0.6;
    ctx.strokeStyle = '#EA580C';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(facSt.x, facSt.y, CONFIG.STATION_RADIUS + 4 + pFrac * 14, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Gliding finger / circle pulse along Factory -> starter station
  const pulseScale = 1 + Math.sin(phase * Math.PI * 6) * 0.12;
  ctx.globalAlpha = 0.26;
  ctx.fillStyle = '#EA580C';
  ctx.beginPath();
  ctx.arc(cursorPt.x, cursorPt.y, 14 * pulseScale, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalAlpha = 0.95;
  ctx.fillStyle = pal.stationFill;
  ctx.strokeStyle = '#EA580C';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cursorPt.x, cursorPt.y, 7.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawMeeple(ctx, fill, stroke, lineWidth = 1.6) {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';

  // Chubby rounded body
  ctx.beginPath();
  ctx.roundRect(-5, -1.2, 10, 7.6, 3.6);
  ctx.fill();
  ctx.stroke();

  // Plump head
  ctx.beginPath();
  ctx.arc(0, -4.4, 3.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawAirplaneSilhouette(ctx) {
  ctx.beginPath();
  ctx.moveTo(0, -8.0);
  ctx.lineTo(1.35, -3.2);
  ctx.lineTo(7.8, 1.2);
  ctx.lineTo(7.8, 2.7);
  ctx.lineTo(1.3, 0.5);
  ctx.lineTo(1.1, 4.6);
  ctx.lineTo(3.8, 6.6);
  ctx.lineTo(3.8, 7.8);
  ctx.lineTo(0, 6.5);
  ctx.lineTo(-3.8, 7.8);
  ctx.lineTo(-3.8, 6.6);
  ctx.lineTo(-1.1, 4.6);
  ctx.lineTo(-1.3, 0.5);
  ctx.lineTo(-7.8, 2.7);
  ctx.lineTo(-7.8, 1.2);
  ctx.lineTo(-1.35, -3.2);
  ctx.closePath();
}

function getVenueColor(venueKind, isNight) {
  const meta = CONFIG.VENUE_META?.[venueKind];
  if (!meta) return isNight ? '#FBBF24' : '#D97706';
  return isNight ? meta.colorNight : meta.colorDay;
}

function inferVenueKindFromColor(color) {
  if (!color || !CONFIG.VENUE_META) return null;
  const target = String(color).toLowerCase();
  for (const [kind, meta] of Object.entries(CONFIG.VENUE_META)) {
    if (meta.colorDay?.toLowerCase() === target || meta.colorNight?.toLowerCase() === target) {
      return kind;
    }
  }
  return null;
}

function drawVenueGlyph(ctx, venueKind, color, outlineColor, scale = 1, withOutline = false) {
  ctx.save();
  ctx.scale(scale, scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const outlineWidth = 2.4 / Math.max(0.5, scale);

  const paintPath = () => {
    if (withOutline && outlineColor) {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = outlineWidth;
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.fill();
  };

  if (venueKind === 'duomo') {
    // Minimalist 3-spire Gothic cathedral glyph (tall center spire + 2 side spires on flat base)
    ctx.beginPath();
    ctx.moveTo(-7.6, 6.2);
    ctx.lineTo(-7.6, 0.4);
    ctx.lineTo(-5.0, -4.8);
    ctx.lineTo(-2.7, 0.0);
    ctx.lineTo(0, -8.8);
    ctx.lineTo(2.7, 0.0);
    ctx.lineTo(5.0, -4.8);
    ctx.lineTo(7.6, 0.4);
    ctx.lineTo(7.6, 6.2);
    ctx.closePath();
    paintPath();

    if (!withOutline && outlineColor) {
      ctx.fillStyle = outlineColor;
      ctx.beginPath();
      ctx.arc(0, 2.8, 1.45, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (venueKind === 'stadium') {
    // Minimalist San Siro stadium bowl + twin curved stands glyph
    ctx.beginPath();
    ctx.moveTo(-8.2, 0.8);
    ctx.lineTo(8.2, 0.8);
    ctx.quadraticCurveTo(6.8, 6.4, 0, 6.4);
    ctx.quadraticCurveTo(-6.8, 6.4, -8.2, 0.8);
    ctx.closePath();
    paintPath();

    ctx.beginPath();
    ctx.moveTo(-8.5, -0.7);
    ctx.quadraticCurveTo(-5.2, -6.2, -0.8, -5.4);
    ctx.lineTo(-1.5, -2.0);
    ctx.quadraticCurveTo(-4.6, -2.5, -6.8, -0.7);
    ctx.closePath();
    paintPath();

    ctx.beginPath();
    ctx.moveTo(8.5, -0.7);
    ctx.quadraticCurveTo(5.2, -6.2, 0.8, -5.4);
    ctx.lineTo(1.5, -2.0);
    ctx.quadraticCurveTo(4.6, -2.5, 6.8, -0.7);
    ctx.closePath();
    paintPath();
  } else if (venueKind === 'expo') {
    // Minimalist crisp 4-point Expo star glyph
    ctx.beginPath();
    ctx.moveTo(0, -8.6);
    ctx.lineTo(2.5, -2.5);
    ctx.lineTo(8.6, 0);
    ctx.lineTo(2.5, 2.5);
    ctx.lineTo(0, 8.6);
    ctx.lineTo(-2.5, 2.5);
    ctx.lineTo(-8.6, 0);
    ctx.lineTo(-2.5, -2.5);
    ctx.closePath();
    paintPath();
  } else if (venueKind === 'campus') {
    // Minimalist crisp academic mortarboard glyph
    ctx.beginPath();
    ctx.moveTo(0, -6.8);
    ctx.lineTo(8.6, -2.2);
    ctx.lineTo(0, 2.2);
    ctx.lineTo(-8.6, -2.2);
    ctx.closePath();
    paintPath();

    ctx.beginPath();
    ctx.moveTo(-4.6, 0.7);
    ctx.lineTo(-4.6, 4.2);
    ctx.quadraticCurveTo(0, 6.6, 4.6, 4.2);
    ctx.lineTo(4.6, 0.7);
    ctx.lineTo(0, 3.0);
    ctx.closePath();
    paintPath();

    if (withOutline && outlineColor) {
      ctx.strokeStyle = outlineColor;
      ctx.lineWidth = 1.6 + outlineWidth * 0.6;
      ctx.beginPath();
      ctx.moveTo(6.8, -1.6);
      ctx.lineTo(6.8, 3.6);
      ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(6.8, -1.6);
    ctx.lineTo(6.8, 3.4);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(6.8, 4.0, 1.3, 0, Math.PI * 2);
    paintPath();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    paintPath();
  }

  ctx.restore();
}

export function drawTokenIcon(ctx, tok, x, y, scale = 1, pal = null) {
  const theme = pal || getThemePalette(null);
  const isNight = theme === THEMES.night || theme.bg === THEMES.night.bg;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  const kind = tok?.kind;
  const shape = tok?.targetShape || 'circle';

  if (kind === 'crate' || kind === 'goods' || kind === 'raw') {
    // Bold industrial terracotta rounded square stamped with a crisp white cutout of targetShape
    const size = 6.2;
    ctx.fillStyle = isNight ? '#F97316' : '#EA580C';
    ctx.strokeStyle = theme.freightFrame || theme.ink;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(-size, -size, size * 2, size * 2, 2.5);
    } else {
      ctx.rect(-size, -size, size * 2, size * 2);
    }
    ctx.fill();
    ctx.stroke();

    // Crisp paper-white cutout of targetShape inside
    drawShape(ctx, shape, 0, 0, size * 0.56, '#FFFDF9', null, 0);
  } else {
    // Crisp solid ink Mini Metro passenger shape
    drawShape(ctx, shape, 0, 0, 5.2, theme.ink, null, 0);
  }

  ctx.restore();
}

export function drawRimProgress(ctx, st, r, pal, isNight) {
  // v7: Factories now use the standard overflow warning ring instead of legacy inputBuffer dots.
  // Preserve exported hook cleanly for backward compatibility.
  void ctx;
  void st;
  void r;
  void pal;
  void isNight;
}

function getStationTitle(st) {
  if (!st?.name) return '';
  if (st.airportCode) {
    return `${st.name} (${st.airportCode})`;
  }
  return st.name;
}

function getStationSubtitle(st) {
  if (st.kind === 'factory') {
    return 'Factory · Freight Crates';
  }
  if (st.airportCode) {
    const cargoBonus = CONFIG.AIRPORT_GOODS_SCORE ?? 3;
    return `Airport · +${cargoBonus} Crate Bonus`;
  }
  if (st.venueKind) {
    return CONFIG.VENUE_META?.[st.venueKind]?.label || 'Landmark';
  }
  return '';
}

function drawHoverLabel(ctx, st, r, pal, isNight) {
  const title = getStationTitle(st);
  if (!title) return;
  let sub = getStationSubtitle(st);
  if (st.needsFreightCue) {
    sub = sub ? `${sub} · Needs Freight Train` : 'Needs Freight Train';
  }

  ctx.save();
  ctx.font = 'bold 10.5px sans-serif';
  const titleW = ctx.measureText(title).width;
  ctx.font = '600 8.5px sans-serif';
  const subW = sub ? ctx.measureText(sub).width : 0;
  const w = Math.max(titleW, subW) + 18;
  const h = sub ? 27 : 18;
  const x = st.x;
  const y = st.y + r + (st.airportCode ? 28 : 22);

  ctx.fillStyle = pal.stationFill;
  ctx.strokeStyle = isNight ? 'rgba(241, 245, 249, 0.25)' : 'rgba(35, 38, 41, 0.22)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.ink;
  ctx.font = 'bold 10.5px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, x, sub ? y - 4.5 : y + 0.5);

  if (sub) {
    ctx.fillStyle = pal.muted;
    ctx.font = '600 8.5px sans-serif';
    ctx.fillText(sub, x, y + 6.5);
  }
  ctx.restore();
}

export function drawStations(ctx, state, pal) {
  const hoveredId = state.interaction.hoveredStationId;
  const isNight = state.theme === 'night';
  const showAllLabels = state.camera.zoom >= 1.45;

  for (const st of state.stations) {
    const isHovered = st.id === hoveredId;
    const hoverScale =
      typeof st.hoverScale === 'number' ? st.hoverScale : isHovered ? 1.12 : 1.0;
    const popScale = hoverScale + (st.pulse || 0) * 0.32;
    const r = CONFIG.STATION_RADIUS * popScale;

    // Overflow radial warning ring (applies to both passenger stations and factories)
    if (st.overflowTimer > 0) {
      const frac = Math.min(1, st.overflowTimer / CONFIG.OVERFLOW_DURATION);
      const warnR = r + (st.isInterchange ? 12 : 9);
      ctx.save();
      ctx.beginPath();
      ctx.arc(st.x, st.y, warnR, 0, Math.PI * 2);
      ctx.strokeStyle = isNight ? 'rgba(248, 113, 113, 0.22)' : 'rgba(217, 78, 52, 0.22)';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(st.x, st.y, warnR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * frac);
      ctx.strokeStyle = pal.danger;
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.restore();
    }

    // Hover halo
    if (isHovered) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(st.x, st.y, r + 7, 0, Math.PI * 2);
      ctx.strokeStyle = isNight ? 'rgba(241, 245, 249, 0.28)' : 'rgba(35, 38, 41, 0.24)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    // Interchange outer crisp ring
    if (st.isInterchange) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(st.x, st.y, r + 4.8, 0, Math.PI * 2);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    // Bold Geometric Station Node
    ctx.save();
    if (st.kind === 'factory') {
      // Factory: Bold Sawtooth-Roof Square silhouette (r * 1.06) in pal.ink + terracotta accent bar
      const s = r * 1.06;
      ctx.fillStyle = pal.stationFill;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 3.2;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.roundRect(st.x - s, st.y - s, s * 2, s * 2, 4);
      ctx.fill();
      ctx.stroke();

      // Sawtooth roof silhouette inside
      ctx.fillStyle = pal.ink;
      ctx.beginPath();
      ctx.moveTo(st.x - s * 0.62, st.y + s * 0.46);
      ctx.lineTo(st.x - s * 0.62, st.y - s * 0.36);
      ctx.lineTo(st.x - s * 0.18, st.y - s * 0.04);
      ctx.lineTo(st.x - s * 0.18, st.y - s * 0.36);
      ctx.lineTo(st.x + s * 0.26, st.y - s * 0.04);
      ctx.lineTo(st.x + s * 0.26, st.y - s * 0.36);
      ctx.lineTo(st.x + s * 0.62, st.y - s * 0.04);
      ctx.lineTo(st.x + s * 0.62, st.y + s * 0.46);
      ctx.closePath();
      ctx.fill();

      // Warm industrial terracotta accent bar
      ctx.fillStyle = isNight ? '#F97316' : '#EA580C';
      ctx.fillRect(st.x - s * 0.62, st.y + s * 0.28, s * 1.24, s * 0.22);
    } else {
      // Passenger station: crisp Mini Metro geometric shape
      const shape = st.shape || 'circle';
      drawShape(ctx, shape, st.x, st.y, r, pal.stationFill, pal.ink, 3.2);

      // Subtle aviation accent dot + crisp airport code tag for Airports ('cross')
      if (st.airportCode) {
        const accent = pal.airportAccent || (isNight ? '#38BDF8' : '#0284C7');
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(st.x, st.y, Math.max(2.6, r * 0.21), 0, Math.PI * 2);
        ctx.fill();

        const tagY = st.y + r + 9.5;
        ctx.font = '800 8px "Inter", "Helvetica Neue", Arial, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.0;
        ctx.strokeStyle = pal.bg;
        ctx.strokeText(st.airportCode, st.x, tagY);
        ctx.fillStyle = accent;
        ctx.fillText(st.airportCode, st.x, tagY);
      } else if (st.venueKind) {
        // Subtle landmark center dot for iconic venues (Duomo, San Siro, Fiera, Politecnico)
        ctx.fillStyle = getVenueColor(st.venueKind, isNight);
        ctx.beginPath();
        ctx.arc(st.x, st.y, Math.max(2.2, r * 0.16), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Dynamic track-free waiting queue
    if (st.queue && st.queue.length > 0) {
      const qAngle =
        typeof st.queueAngle === 'number' ? st.queueAngle : computeStationQueueAngle(state, st);
      const ux = Math.cos(qAngle);
      const uy = Math.sin(qAngle);
      const px = -uy;
      const py = ux;
      const cols = 4;
      const spacing = 16.5;
      const startDist = r + 15.5;
      const rowCount = Math.ceil(st.queue.length / cols);

      for (let i = 0; i < st.queue.length; i++) {
        const col = i % cols;
        const row = Math.floor(i / cols);
        const distAlong = startDist + col * spacing;
        const rowOffset = (row - (rowCount - 1) * 0.5) * spacing;
        const tx = st.x + ux * distAlong + px * rowOffset;
        const ty = st.y + uy * distAlong + py * rowOffset;

        ctx.save();
        ctx.fillStyle = pal.queueHalo;
        ctx.beginPath();
        ctx.arc(tx, ty, 8.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        drawTokenIcon(ctx, st.queue[i], tx, ty, 1.0, pal);
      }
    }

    // Subtle bobbing/pulsing mini Freight Hopper cue when station needs Freight service
    if (st.needsFreightCue) {
      const phase = state.fx?.cuePhase ?? (state.simTime || 0) * 3.0;
      const bobY = Math.sin(phase) * 2.4;
      const pulse = 1 + Math.cos(phase) * 0.05;
      const bx = st.x;
      const by = st.y - r - 17 + bobY;

      ctx.save();
      ctx.translate(bx, by);
      ctx.scale(pulse, pulse);

      // Badge backing pill
      ctx.fillStyle = pal.stationFill;
      ctx.strokeStyle = pal.freightFrame || pal.ink;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(-12, -7.5, 24, 15, 4);
      ctx.fill();
      ctx.stroke();

      // Mini dark-framed Freight Hopper silhouette
      ctx.fillStyle = pal.freightFrame || '#1E293B';
      ctx.beginPath();
      ctx.roundRect(-8.5, -4.5, 17, 9, 1.8);
      ctx.fill();

      // Amber side-girders + ribs
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-7.5, -3.5, 15, 1.8);
      ctx.fillRect(-7.5, 1.7, 15, 1.8);
      ctx.fillStyle = pal.freightFrame || '#1E293B';
      ctx.fillRect(-2.8, -4, 1.4, 8);
      ctx.fillRect(1.4, -4, 1.4, 8);
      ctx.restore();
    }

    // Minimalist hover / high-zoom label
    if (isHovered || showAllLabels) {
      drawHoverLabel(ctx, st, r, pal, isNight);
    }
  }
}

function drawExpressUnit(ctx, x, y, angle, lineColor, isLead, cargoSlice, hovered, pal) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const w = 25;
  const h = 10.8;

  if (hovered) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.roundRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, 7.4);
    ctx.stroke();
  }

  // Sleek 25x10.8 stadium pill (rx = 5.4) in lineColor
  ctx.fillStyle = lineColor;
  ctx.strokeStyle = pal.stationFill;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 5.4);
  ctx.fill();
  ctx.stroke();

  if (isLead) {
    // Curved panoramic white windshield arc at the nose (+x)
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 6.2, -3.6);
    ctx.quadraticCurveTo(w / 2 - 0.8, 0, w / 2 - 6.2, 3.6);
    ctx.quadraticCurveTo(w / 2 - 3.6, 0, w / 2 - 6.2, -3.6);
    ctx.closePath();
    ctx.fill();
  } else {
    // 3 passenger slots showing carried targetShape in crisp white
    const pipXs = [-6.5, 0, 6.5];
    for (let i = 0; i < 3; i++) {
      const tok = cargoSlice[i];
      if (tok) {
        drawShape(ctx, tok.targetShape || 'circle', pipXs[i], 0, 2.5, '#FFFFFF', null, 0);
      } else {
        ctx.beginPath();
        ctx.arc(pipXs[i], 0, 1.9, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.26)';
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function drawFreightUnit(ctx, x, y, angle, lineColor, isLead, cargoSlice, hovered, pal) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  const w = 21;
  const h = 14.2;
  const frameColor = pal.freightFrame || '#1E293B';

  if (hovered) {
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.roundRect(-w / 2 - 2, -h / 2 - 2, w + 4, h + 4, 3.6);
    ctx.stroke();
  }

  // Bold dark-steel structural chassis (21x14.2, rx = 2.2)
  ctx.fillStyle = frameColor;
  ctx.strokeStyle = pal.stationFill;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 2.2);
  ctx.fill();
  ctx.stroke();

  // Thick lineColor side-girders along both flanks
  ctx.fillStyle = lineColor;
  ctx.fillRect(-w / 2 + 1.4, -h / 2 + 1.1, w - 2.8, 2.5);
  ctx.fillRect(-w / 2 + 1.4, h / 2 - 3.6, w - 2.8, 2.5);

  if (isLead) {
    // Twin-hood industrial diesel cab + nose chevrons
    ctx.fillStyle = lineColor;
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 2.2, -4.0, 9.5, 8.0, 1.4);
    ctx.fill();

    // Cab roof / windshield visor
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-w / 2 + 8.8, -3.1, 2.2, 6.2);

    // Nose chevron stripes at +x
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 1.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 5.2, -3.4);
    ctx.lineTo(w / 2 - 2.6, 0);
    ctx.lineTo(w / 2 - 5.2, 3.4);
    ctx.stroke();
  } else {
    // 3 recessed cargo compartments separated by 2 dark cross-ribs
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.roundRect(-w / 2 + 2.0, -h / 2 + 3.6, w - 4.0, h - 7.2, 1.2);
    ctx.fill();

    // 2 dark cross-ribs dividing the 3 cargo bays
    ctx.fillStyle = frameColor;
    ctx.fillRect(-3.4, -h / 2 + 3.4, 1.6, h - 6.8);
    ctx.fillRect(1.8, -h / 2 + 3.4, 1.6, h - 6.8);

    const slotXs = [-5.5, 0, 5.5];
    for (let i = 0; i < 3; i++) {
      const tok = cargoSlice[i];
      if (tok) {
        drawTokenIcon(ctx, tok, slotXs[i], 0, 0.4, pal);
      }
    }
  }
  ctx.restore();
}

function drawTrains(ctx, state, pal) {
  const carCap = CONFIG.CAR_CAPACITY || 3;
  const carSpacing = CONFIG.CAR_SPACING || 23;
  const spotlightId = state.interaction.spotlightLineId;
  const hasSpotlight = spotlightId !== null && spotlightId !== undefined;

  for (const tr of state.trains) {
    const line = state.lines[tr.lineId];
    if (!line) continue;

    const lineColor = getLineColor(state, tr.lineId);
    const isFreight = tr.type === 'freight';
    const isHovered = state.interaction.hoveredTrainId === tr.id;
    const isDimmed = hasSpotlight && spotlightId !== tr.lineId;
    const cars = tr.cars || CONFIG.TRAIN_DEFAULT_CARS || 2;

    let poses = Array.isArray(tr.unitPoses) && tr.unitPoses.length > 0 ? tr.unitPoses : null;
    if (!poses) {
      poses = [{ x: tr.x, y: tr.y, angle: tr.angle }];
      for (let c = 1; c <= cars; c++) {
        poses.push(sampleTrainCarriagePose(tr, c * carSpacing));
      }
    }

    ctx.save();
    if (isDimmed) ctx.globalAlpha = 0.18;

    // Coupler bars between articulated units
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (let c = 1; c < poses.length; c++) {
      ctx.beginPath();
      ctx.moveTo(poses[c - 1].x, poses[c - 1].y);
      ctx.lineTo(poses[c].x, poses[c].y);
      ctx.stroke();
    }

    // Draw trailing cars back-to-front, then lead unit (poses[0])
    for (let c = poses.length - 1; c >= 0; c--) {
      const pose = poses[c];
      const isLead = c === 0;
      const startIdx = (c - 1) * carCap;
      const carCargo = isLead ? [] : tr.cargo.slice(startIdx, startIdx + carCap);

      if (isFreight) {
        drawFreightUnit(ctx, pose.x, pose.y, pose.angle, lineColor, isLead, carCargo, isHovered, pal);
      } else {
        drawExpressUnit(ctx, pose.x, pose.y, pose.angle, lineColor, isLead, carCargo, isHovered, pal);
      }
    }

    // Waiting-at-siding amber signal dot
    if (tr.state === 'waitingBlock') {
      const lead = poses[0];
      ctx.fillStyle = '#EAB308';
      ctx.strokeStyle = pal.stationFill;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(lead.x, lead.y - 14, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }
}

export function drawFX(ctx, state, pal) {
  const fx = state.fx;
  if (!fx) return;

  // Overcrowding warning & airport/venue event pulse rings
  if (fx.pulses && fx.pulses.length > 0) {
    ctx.save();
    for (const pl of fx.pulses) {
      const life = pl.maxLife || pl.life || 0.9;
      const t = Math.min(1, pl.age / life);
      if (pl.kind === 'event') {
        const alpha = Math.max(0, (1 - t) * 0.85);
        if (alpha <= 0.01) continue;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = pl.color || pal.airportAccent || '#0284C7';
        ctx.lineWidth = 2.8 * (1 - t * 0.35);
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
        ctx.stroke();

        const startR = pl.startR ?? 16;
        const echoR = startR + (pl.r - startR) * 0.56;
        if (echoR > startR + 1.5) {
          ctx.globalAlpha = alpha * 0.42;
          ctx.lineWidth = 1.6 * (1 - t * 0.3);
          ctx.beginPath();
          ctx.arc(pl.x, pl.y, echoR, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else {
        const alpha = Math.max(0, (1 - t) * 0.78);
        if (alpha <= 0.01) continue;
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = pl.color || pal.danger;
        ctx.lineWidth = 3.2 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.arc(pl.x, pl.y, pl.r, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // Smoke & exhaust puffs
  if (fx.puffs && fx.puffs.length > 0) {
    ctx.save();
    for (const p of fx.puffs) {
      const t = Math.min(1, p.age / (p.maxLife || 1));
      const alpha = Math.max(0, (p.alpha ?? 0.7) * (1 - t));
      if (alpha <= 0.01) continue;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color || 'rgba(240, 236, 226, 0.72)';
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Parabolic boarding/delivery token hops
  if (fx.hops && fx.hops.length > 0) {
    for (const h of fx.hops) {
      const hopShape =
        h.targetShape ||
        (CONFIG.STATION_SHAPES?.includes(h.color) ? h.color : null) ||
        'circle';
      drawTokenIcon(
        ctx,
        { kind: h.tokenKind, targetShape: hopShape, crestColor: h.color },
        h.x,
        h.y,
        1.0,
        pal
      );
    }
  }

  // Rising world-space floating toasts
  if (fx.floaters && fx.floaters.length > 0) {
    ctx.save();
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const f of fx.floaters) {
      const t = Math.min(1, f.age / (f.duration || 1.5));
      const alpha = t > 0.65 ? Math.max(0, 1 - (t - 0.65) / 0.35) : 1;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = pal.stationFill;
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.color || pal.ink;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
  }
}

function drawDragPill(ctx, x, y, text, bgColor, textColor) {
  const w = Math.max(72, text.length * 7 + 16);
  ctx.save();
  ctx.setLineDash([]);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = bgColor;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 11, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = textColor;
  ctx.font = 'bold 10px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}

function drawDragPreview(ctx, state, pal) {
  const drag = state.interaction.drag;
  if (!drag) return;

  const water = { rivers: state.rivers, lakes: state.lakes, river: state.river };

  if (state.interaction.mode === 'buildLine' || state.interaction.mode === 'insertNode') {
    const line = state.lines[drag.lineId];
    const fromSt = state.stationById.get(drag.fromStationId);
    if (!line || !fromSt) return;

    const lineColor = getLineColor(state, line.id);
    const targetSt = drag.snapStationId ? state.stationById.get(drag.snapStationId) : null;
    const tx = targetSt ? targetSt.x : drag.worldX;
    const ty = targetSt ? targetSt.y : drag.worldY;

    const pts = buildOctilinearPoints(fromSt.x, fromSt.y, tx, ty, water, state.hills, {
      stations: state.stations,
      mountains: state.mountains,
    });
    const crossings = countRiverCrossings(pts, water);
    const mCrossings = countMountainCrossings(pts, state.mountains);
    const existing = targetSt ? state.corridors.get(edgeKey(fromSt.id, targetSt.id)) : null;

    const needsBridge = crossings > 0 && !(existing && existing.hasBridge);
    const needsTunnel = mCrossings > 0 && !(existing && existing.hasMountainTunnel);
    const blockedBridge = needsBridge && state.inventory.bridge <= 0;
    const blockedTunnel = needsTunnel && state.inventory.tunnel <= 0;
    const blocked = blockedBridge || blockedTunnel;

    ctx.save();
    ctx.strokeStyle = blocked ? pal.danger : lineColor;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.globalAlpha = 0.72;
    ctx.setLineDash(blocked ? [6, 6] : [10, 6]);
    strokePolyline(ctx, pts);
    ctx.restore();

    if (needsBridge && needsTunnel) {
      const p1 = pts[Math.max(0, Math.floor(pts.length / 3))];
      const p2 = pts[Math.min(pts.length - 1, Math.floor((pts.length * 2) / 3))];
      drawDragPill(
        ctx,
        p1.x,
        p1.y - 12,
        blockedBridge ? 'NO BRIDGE' : 'BRIDGE -1',
        blockedBridge ? pal.danger : pal.ink,
        pal.stationFill
      );
      drawDragPill(
        ctx,
        p2.x,
        p2.y + 12,
        blockedTunnel ? 'NO TUNNEL' : 'TUNNEL -1',
        blockedTunnel ? pal.danger : pal.ink,
        pal.stationFill
      );
    } else if (needsBridge) {
      const mid = pts[Math.floor(pts.length / 2)];
      drawDragPill(
        ctx,
        mid.x,
        mid.y,
        blockedBridge ? 'NO BRIDGE' : 'BRIDGE -1',
        blockedBridge ? pal.danger : pal.ink,
        pal.stationFill
      );
    } else if (needsTunnel) {
      const mid = pts[Math.floor(pts.length / 2)];
      drawDragPill(
        ctx,
        mid.x,
        mid.y,
        blockedTunnel ? 'NO TUNNEL' : 'TUNNEL -1',
        blockedTunnel ? pal.danger : pal.ink,
        pal.stationFill
      );
    }
  } else if (state.interaction.mode === 'detachStation') {
    const line = state.lines[drag.lineId];
    if (!line) return;
    const lineColor = getLineColor(state, line.id);
    const prevSt = drag.prevId != null ? state.stationById.get(drag.prevId) : null;
    const nextSt = drag.nextId != null ? state.stationById.get(drag.nextId) : null;
    const snapSt =
      drag.snapStationId && drag.snapStationId !== drag.stationId
        ? state.stationById.get(drag.snapStationId)
        : null;
    const ctxOpts = { stations: state.stations, mountains: state.mountains };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (snapSt) {
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 4.6;
      ctx.globalAlpha = 0.78;
      ctx.setLineDash([10, 6]);
      if (prevSt) {
        const pts1 = buildOctilinearPoints(prevSt.x, prevSt.y, snapSt.x, snapSt.y, water, state.hills, ctxOpts);
        strokePolyline(ctx, pts1);
      }
      if (nextSt) {
        const pts2 = buildOctilinearPoints(snapSt.x, snapSt.y, nextSt.x, nextSt.y, water, state.hills, ctxOpts);
        strokePolyline(ctx, pts2);
      }
    } else if (drag.detached) {
      // Subtle elastic tether from pulled-out cursor to neighbors
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2.4;
      ctx.globalAlpha = 0.3;
      ctx.setLineDash([5, 5]);
      if (prevSt) {
        ctx.beginPath();
        ctx.moveTo(prevSt.x, prevSt.y);
        ctx.lineTo(drag.worldX, drag.worldY);
        ctx.stroke();
      }
      if (nextSt) {
        ctx.beginPath();
        ctx.moveTo(drag.worldX, drag.worldY);
        ctx.lineTo(nextSt.x, nextSt.y);
        ctx.stroke();
      }

      // Live bypassed prevSt <-> nextSt preview
      if (prevSt && nextSt) {
        const bypassPts = buildOctilinearPoints(
          prevSt.x,
          prevSt.y,
          nextSt.x,
          nextSt.y,
          water,
          state.hills,
          ctxOpts
        );
        ctx.strokeStyle = lineColor;
        ctx.lineWidth = 4.6;
        ctx.globalAlpha = 0.82;
        ctx.setLineDash([10, 6]);
        strokePolyline(ctx, bypassPts);
      }
    }
    ctx.restore();
  } else if (
    state.interaction.mode === 'dragToken' ||
    state.interaction.mode === 'dragTrain' ||
    state.interaction.mode === 'dragUpgrade'
  ) {
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.arc(drag.worldX, drag.worldY, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.stationFill;
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const labelMap = {
      express: 'PAX',
      freight: 'FRT',
      car: '+CAR',
      doubleTrack: '2×',
      tunnel: 'TUN',
      interchange: 'INT',
    };
    ctx.fillText(labelMap[drag.tool] || 'TRN', drag.worldX, drag.worldY + 0.5);
    ctx.restore();
  }
}

export function renderGame(ctx, state) {
  const pal = getThemePalette(state);
  const isNight = state.theme === 'night';
  const { width, height, dpr } = state.viewport;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  // Flat Mini Metro paper / night background
  ctx.fillStyle = pal.bg;
  ctx.fillRect(0, 0, width, height);

  const scale = getEffectiveScale(state);
  ctx.save();
  ctx.translate(width * 0.5, height * 0.5);
  ctx.scale(scale, scale);
  ctx.translate(-state.camera.x, -state.camera.y);

  drawHills(ctx, state.hills, pal);
  drawMountains(ctx, state.mountains, pal, isNight);

  const rivers = state.rivers?.length
    ? state.rivers
    : state.river?.points?.length
    ? [state.river]
    : [];
  const riverStroke = pal.riverStroke || pal.riverHalo;
  const riverFill = pal.riverFill || pal.river;
  // Pass 1: Unified shoreline outline (lakes + rivers)
  drawLakes(ctx, state.lakes, riverStroke, riverStroke, 6);
  drawRivers(ctx, rivers, riverStroke, 6);
  // Pass 2: Unified interior water fill (lakes + rivers) — zero seam between lake and river
  drawLakes(ctx, state.lakes, riverFill);
  drawRivers(ctx, rivers, riverFill, 0);
  drawCanals(ctx, state.canals, pal);
  drawWatermarks(ctx, state.watermarks, pal);

  drawOnboardingGuide(ctx, state, pal);
  drawCorridors(ctx, state, pal);
  drawTBars(ctx, state, pal);
  drawStations(ctx, state, pal);
  drawTrains(ctx, state, pal);
  drawFX(ctx, state, pal);
  drawDragPreview(ctx, state, pal);

  // Touch long-press reclaim progress ring
  if (state.interaction.longPressVisual && state.interaction.longPressVisual.progress > 0.08) {
    const lp = state.interaction.longPressVisual;
    ctx.save();
    ctx.beginPath();
    ctx.arc(lp.x, lp.y, 24, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(217, 78, 52, 0.25)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(
      lp.x,
      lp.y,
      24,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * Math.min(1, lp.progress)
    );
    ctx.strokeStyle = pal.danger;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // Flash message in world space
  if (state.interaction.flashMessage) {
    const fm = state.interaction.flashMessage;
    ctx.save();
    ctx.globalAlpha = Math.min(1, fm.timer * 1.5);
    ctx.fillStyle = pal.danger;
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(fm.text, fm.x, fm.y - 28);
    ctx.restore();
  }

  ctx.restore();
}
