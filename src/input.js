import {
  CONFIG,
  getMaxLines,
  panCameraByScreenDelta,
  sampleTrainCarriagePose,
  screenToWorld,
  showHint,
  zoomCameraAtScreenPoint,
} from './state.js';
import { getLineTBarPose } from './mapGen.js';
import {
  applyCorridorUpgrade,
  applyStationUpgrade,
  attachCarToTrain,
  deployTrainAtWorldPos,
  extendOrStartLine,
  getLineEdges,
  insertStationIntoLine,
  moveTrainToWorldPos,
  reclaimCorridorUpgrade,
  reclaimTrainToInventory,
  removeSegmentFromLine,
  removeStationFromLine,
  replaceStationInLine,
  trimLineEnd,
} from './simulation.js';

function syncStationHoverTargets(state) {
  const hoveredId = state.interaction.hoveredStationId;
  for (const st of state.stations) {
    st.hoverTarget = st.id === hoveredId ? 1.12 : 1.0;
  }
}

function distToPolyline(points, wx, wy) {
  let minDist = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const ax = points[i].x;
    const ay = points[i].y;
    const bx = points[i + 1].x;
    const by = points[i + 1].y;
    const vx = bx - ax;
    const vy = by - ay;
    const lenSq = vx * vx + vy * vy;
    const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((wx - ax) * vx + (wy - ay) * vy) / lenSq));
    const dx = wx - (ax + t * vx);
    const dy = wy - (ay + t * vy);
    const d = Math.hypot(dx, dy);
    if (d < minDist) minDist = d;
  }
  return minDist;
}

export function hitTestStation(state, wx, wy, radius = 26) {
  let best = null;
  let bestD = radius;
  for (const st of state.stations) {
    const d = Math.hypot(st.x - wx, st.y - wy);
    if (d < bestD) {
      bestD = d;
      best = st;
    }
  }
  return best;
}

export function hitTestTrain(state, wx, wy, radius = 22) {
  let best = null;
  let bestD = radius;
  for (const tr of state.trains) {
    if (Array.isArray(tr.unitPoses) && tr.unitPoses.length > 0) {
      for (const pose of tr.unitPoses) {
        const d = Math.hypot(pose.x - wx, pose.y - wy);
        if (d < bestD) {
          bestD = d;
          best = tr;
        }
      }
      continue;
    }

    const d = Math.hypot(tr.x - wx, tr.y - wy);
    if (d < bestD) {
      bestD = d;
      best = tr;
    }
    const carCount = tr.cars || 0;
    for (let c = 1; c <= carCount; c++) {
      const pose = sampleTrainCarriagePose(tr, c * CONFIG.CAR_SPACING);
      const dc = Math.hypot(pose.x - wx, pose.y - wy);
      if (dc < bestD) {
        bestD = dc;
        best = tr;
      }
    }
  }
  return best;
}

export function hitTestTBar(state, wx, wy, radius = 18) {
  for (const line of state.lines) {
    if (line.stations.length < 2 || line.isLoop) continue;
    for (const end of ['start', 'end']) {
      const pose = getLineTBarPose(state, line, end);
      if (!pose) continue;
      if (Math.hypot(wx - pose.x, wy - pose.y) <= radius) {
        return { lineId: line.id, end, stationId: pose.stationId };
      }
    }
  }
  return null;
}

export function hitTestCorridor(state, wx, wy, maxDist = 16) {
  let best = null;
  let bestDist = maxDist;
  for (const corridor of state.corridors.values()) {
    if (corridor.activeLineIds.size === 0) continue;
    const d = distToPolyline(corridor.points, wx, wy);
    if (d < bestDist) {
      bestDist = d;
      best = corridor;
    }
  }
  return best;
}

function getUnlockedLineLimit(state) {
  return Math.min(
    state.unlockedLines ?? 0,
    getMaxLines(state),
    Array.isArray(state.lines) ? state.lines.length : 0
  );
}

function chooseLineForStationDrag(state, stationId) {
  const maxUnlocked = getUnlockedLineLimit(state);
  const active = state.lines[state.activeLineId];
  if (active && active.id < maxUnlocked) {
    if (active.stations.length === 0) return active.id;
    if (
      !active.isLoop &&
      (active.stations[0] === stationId || active.stations[active.stations.length - 1] === stationId)
    ) {
      return active.id;
    }
  }

  for (let i = 0; i < maxUnlocked; i++) {
    const l = state.lines[i];
    if (
      l.stations.length >= 2 &&
      !l.isLoop &&
      (l.stations[0] === stationId || l.stations[l.stations.length - 1] === stationId)
    ) {
      return l.id;
    }
  }

  for (let i = 0; i < maxUnlocked; i++) {
    if (state.lines[i].stations.length === 0) return i;
  }

  return null;
}

function findInteriorLineForStation(state, stationId, preferActiveOnly = false) {
  const maxUnlocked = getUnlockedLineLimit(state);
  const checkLine = (line) => {
    if (!line || line.id >= maxUnlocked || line.stations.length < 3) return null;
    const idx = line.stations.indexOf(stationId);
    if (idx === -1) return null;
    if (!line.isLoop && (idx === 0 || idx === line.stations.length - 1)) return null;
    const n = line.stations.length;
    const prevId = idx > 0 ? line.stations[idx - 1] : line.stations[n - 1];
    const nextId = idx < n - 1 ? line.stations[idx + 1] : line.stations[0];
    return { lineId: line.id, prevId, nextId };
  };

  const activeHit = checkLine(state.lines[state.activeLineId]);
  if (activeHit) return activeHit;
  if (preferActiveOnly) return null;

  for (let i = maxUnlocked - 1; i >= 0; i--) {
    const hit = checkLine(state.lines[i]);
    if (hit) return hit;
  }
  return null;
}

function applyToolAtWorldPos(state, tool, wx, wy) {
  if (tool === 'express' || tool === 'freight') {
    const corridor = hitTestCorridor(state, wx, wy);
    if (corridor) {
      const ids = Array.from(corridor.activeLineIds);
      const lineId = ids.includes(state.activeLineId) ? state.activeLineId : ids[0];
      return deployTrainAtWorldPos(state, tool, lineId, wx, wy);
    }
    const st = hitTestStation(state, wx, wy);
    if (st) {
      const line = state.lines.find((l) => l.stations.includes(st.id) && l.stations.length >= 2);
      if (line) return deployTrainAtWorldPos(state, tool, line.id, st.x, st.y);
    }
    return { ok: false, reason: 'Drop on an active rail line' };
  }

  if (tool === 'car') {
    const tr = hitTestTrain(state, wx, wy, 28);
    if (tr) return attachCarToTrain(state, tr.id);
    return { ok: false, reason: 'Drop on a train' };
  }

  if (tool === 'doubleTrack' || tool === 'tunnel') {
    const corridor = hitTestCorridor(state, wx, wy);
    if (corridor) return applyCorridorUpgrade(state, corridor.key, tool);
    return { ok: false, reason: 'Drop on a track segment' };
  }

  if (tool === 'interchange') {
    const st = hitTestStation(state, wx, wy);
    if (st) return applyStationUpgrade(state, st.id, 'interchange');
    return { ok: false, reason: 'Drop on a station' };
  }

  return { ok: false };
}

export function setupInput(canvas, state, callbacks) {
  const dockEl = document.getElementById('bottom-dock');
  let spaceHeld = false;
  const activeTouchPointers = new Map();
  let pinchPrev = null;
  let longPressTimer = null;
  let longPressStart = null;
  let longPressAnim = null;

  const isTouchInteraction = (e) => e?.pointerType === 'touch' || Boolean(state.device?.isTouch);
  const hitRadii = (e) => {
    const touch = isTouchInteraction(e);
    return {
      station: touch ? 36 : 26,
      tbar: touch ? 28 : 18,
      train: touch ? 32 : 22,
      corridor: touch ? 26 : 16,
      snap: touch ? 34 : 25,
    };
  };

  const cancelLongPress = () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
    if (longPressAnim) {
      cancelAnimationFrame(longPressAnim);
      longPressAnim = null;
    }
    longPressStart = null;
    state.interaction.longPressVisual = null;
  };

  const startLongPress = (clientX, clientY, worldX, worldY, onTrigger) => {
    cancelLongPress();
    const duration = 460;
    const startedAt = performance.now();
    longPressStart = { clientX, clientY };
    state.interaction.longPressVisual = { x: worldX, y: worldY, progress: 0 };

    const tickVisual = () => {
      if (!longPressTimer) return;
      const elapsed = performance.now() - startedAt;
      if (state.interaction.longPressVisual) {
        state.interaction.longPressVisual.progress = Math.min(1, elapsed / duration);
      }
      if (elapsed < duration) {
        longPressAnim = requestAnimationFrame(tickVisual);
      }
    };
    longPressAnim = requestAnimationFrame(tickVisual);

    longPressTimer = setTimeout(() => {
      longPressTimer = null;
      if (longPressAnim) {
        cancelAnimationFrame(longPressAnim);
        longPressAnim = null;
      }
      longPressStart = null;
      state.interaction.longPressVisual = null;
      onTrigger();
    }, duration);
  };

  const getWorldPosFromClient = (clientX, clientY) => {
    const rect = canvas.getBoundingClientRect();
    return screenToWorld(state, clientX - rect.left, clientY - rect.top);
  };

  window.addEventListener('keydown', (e) => {
    if (state.phase !== 'playing') {
      spaceHeld = false;
      return;
    }
    if (e.code === 'Space') spaceHeld = true;
    const maxUnlocked = getUnlockedLineLimit(state);
    if (e.key === 'Tab' && maxUnlocked > 0) {
      e.preventDefault();
      state.activeLineId = (state.activeLineId + 1) % maxUnlocked;
      callbacks.onNetworkChanged?.();
      return;
    }
    if (e.altKey && /^Digit[1-9]$/.test(e.code)) {
      const idx = Number(e.code.slice(5)) - 1;
      if (idx >= 0 && idx < maxUnlocked) {
        e.preventDefault();
        state.activeLineId = idx;
        callbacks.onNetworkChanged?.();
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.code === 'Space') spaceHeld = false;
  });
  window.addEventListener('blur', () => {
    spaceHeld = false;
    activeTouchPointers.clear();
    pinchPrev = null;
    cancelLongPress();
  });

  // Wheel zoom (cursor-anchored)
  canvas.addEventListener(
    'wheel',
    (e) => {
      if (state.phase !== 'playing') return;
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      const zoomFactor = Math.max(0.75, Math.min(1.35, Math.exp(-delta * 0.0015)));
      zoomCameraAtScreenPoint(state, sx, sy, zoomFactor);
    },
    { passive: false }
  );

  // Prevent browser middle-click autoscroll
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 1 && state.phase === 'playing') e.preventDefault();
  });

  // Dock token drag & click-to-select
  document.querySelectorAll('#bottom-dock .dock-token:not(.static-token)').forEach((el) => {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || state.phase !== 'playing') return;
      const tool = el.dataset.tool;
      if (!tool || (state.inventory[tool] ?? 0) <= 0) return;

      const { x, y } = getWorldPosFromClient(e.clientX, e.clientY);
      state.interaction.mode = 'dragToken';
      state.interaction.drag = {
        tool,
        startClientX: e.clientX,
        startClientY: e.clientY,
        worldX: x,
        worldY: y,
        moved: false,
      };
    });
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (state.phase !== 'playing') return;
    const { x, y } = getWorldPosFromClient(e.clientX, e.clientY);
    const maxUnlocked = getUnlockedLineLimit(state);

    // Right-click train to reclaim to dock
    const tr = hitTestTrain(state, x, y);
    if (tr) {
      reclaimTrainToInventory(state, tr.id);
      callbacks.onNetworkChanged?.();
      return;
    }

    // Right-click station to bypass/remove it from active line (or top line passing through)
    const st = hitTestStation(state, x, y);
    if (st) {
      let targetLine = null;
      const active = state.lines[state.activeLineId];
      if (active && active.id < maxUnlocked && active.stations.includes(st.id)) {
        targetLine = active;
      } else {
        for (let i = maxUnlocked - 1; i >= 0; i--) {
          if (state.lines[i].stations.includes(st.id)) {
            targetLine = state.lines[i];
            break;
          }
        }
      }
      if (targetLine) {
        const res = removeStationFromLine(state, targetLine.id, st.id);
        if (!res.ok && res.reason) {
          showHint(state, res.reason);
        }
        callbacks.onNetworkChanged?.();
        return;
      }
    }

    const corridor = hitTestCorridor(state, x, y);
    if (corridor) {
      const midPt = corridor.points[Math.floor(corridor.points.length / 2)];
      if (Math.hypot(x - midPt.x, y - midPt.y) < 14 && (corridor.isDoubleTrack || corridor.hasTunnel)) {
        if (corridor.isDoubleTrack) {
          const res = reclaimCorridorUpgrade(state, corridor.key, 'doubleTrack');
          if (!res.ok && res.reason) showHint(state, res.reason);
        } else if (corridor.hasTunnel) {
          reclaimCorridorUpgrade(state, corridor.key, 'tunnel');
        }
        callbacks.onNetworkChanged?.();
        return;
      }

      const activeIds = Array.from(corridor.activeLineIds);
      const targetLineId = activeIds.includes(state.activeLineId)
        ? state.activeLineId
        : activeIds[activeIds.length - 1];
      if (targetLineId !== undefined) {
        removeSegmentFromLine(state, targetLineId, corridor.aId, corridor.bId);
        callbacks.onNetworkChanged?.();
      }
    }
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (state.phase !== 'playing') return;

    if (e.pointerType === 'touch') {
      activeTouchPointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
      if (activeTouchPointers.size === 2) {
        cancelLongPress();
        const pts = Array.from(activeTouchPointers.values());
        pinchPrev = {
          midX: (pts[0].clientX + pts[1].clientX) * 0.5,
          midY: (pts[0].clientY + pts[1].clientY) * 0.5,
          dist: Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY),
        };
        state.interaction.mode = 'pan';
        state.interaction.drag = null;
        state.interaction.hoveredStationId = null;
        syncStationHoverTargets(state);
        return;
      }
    }

    // Middle-mouse pan anywhere
    if (e.button === 1) {
      e.preventDefault();
      state.interaction.mode = 'pan';
      state.interaction.panStart = { clientX: e.clientX, clientY: e.clientY };
      state.interaction.drag = { lastClientX: e.clientX, lastClientY: e.clientY };
      canvas.style.cursor = 'grabbing';
      return;
    }

    if (e.button !== 0) return;

    // Space + left-drag pans anywhere
    if (spaceHeld) {
      state.interaction.mode = 'pan';
      state.interaction.panStart = { clientX: e.clientX, clientY: e.clientY };
      state.interaction.drag = { lastClientX: e.clientX, lastClientY: e.clientY };
      canvas.style.cursor = 'grabbing';
      return;
    }

    const { x, y } = getWorldPosFromClient(e.clientX, e.clientY);
    const radii = hitRadii(e);

    // If a dock tool is selected (click-to-place mode), apply it here
    if (state.interaction.selectedTool) {
      const res = applyToolAtWorldPos(state, state.interaction.selectedTool, x, y);
      if (res.ok) {
        if ((state.inventory[state.interaction.selectedTool] ?? 0) <= 0) {
          state.interaction.selectedTool = null;
        }
        callbacks.onNetworkChanged?.();
        return;
      } else if (res.reason) {
        state.interaction.flashMessage = { text: res.reason, x, y, timer: 1.3 };
        state.interaction.selectedTool = null;
        callbacks.onNetworkChanged?.();
        return;
      }
      state.interaction.selectedTool = null;
    }

    // 1. Check T-bar extension/pullback (T-bars ALWAYS extend/shorten their line)
    const tbar = hitTestTBar(state, x, y, radii.tbar);
    if (tbar) {
      state.activeLineId = tbar.lineId;
      state.interaction.mode = 'buildLine';
      state.interaction.drag = {
        lineId: tbar.lineId,
        fromStationId: tbar.stationId,
        endSide: tbar.end,
        snapStationId: null,
        worldX: x,
        worldY: y,
      };
      callbacks.onNetworkChanged?.();
      return;
    }

    // 2. Check station & train hit priority:
    // Parked trains (atStation / waitingBlock) never block starting/extending from a station.
    // A train only wins over a hit station if traversing mid-corridor outside the station core.
    const st = hitTestStation(state, x, y, radii.station);
    const rawTr = hitTestTrain(state, x, y, radii.train);
    const trainWins =
      rawTr &&
      (!st ||
        (rawTr.state === 'traversing' &&
          Math.hypot(x - st.x, y - st.y) > CONFIG.STATION_RADIUS * 0.85));

    if (trainWins) {
      const tr = rawTr;
      state.interaction.mode = 'dragTrain';
      state.interaction.drag = {
        trainId: tr.id,
        tool: tr.type,
        worldX: x,
        worldY: y,
      };
      if (isTouchInteraction(e)) {
        startLongPress(e.clientX, e.clientY, x, y, () => {
          if (state.interaction.mode === 'dragTrain') {
            state.interaction.mode = 'idle';
            state.interaction.drag = null;
            reclaimTrainToInventory(state, tr.id);
            showHint(state, 'Train returned to dock', 1.6);
            callbacks.onNetworkChanged?.();
          }
        });
      }
      return;
    }

    // 3. Check station drag: detach interior station OR start/extend line
    if (st) {
      const maxUnlocked = getUnlockedLineLimit(state);
      const activeLine = state.lines[state.activeLineId];
      const activeIsEmpty = activeLine && activeLine.id < maxUnlocked && activeLine.stations.length === 0;
      const activeInterior = !activeIsEmpty ? findInteriorLineForStation(state, st.id, true) : null;

      if (activeInterior) {
        state.activeLineId = activeInterior.lineId;
        state.interaction.mode = 'detachStation';
        state.interaction.drag = {
          lineId: activeInterior.lineId,
          stationId: st.id,
          prevId: activeInterior.prevId,
          nextId: activeInterior.nextId,
          detached: false,
          snapStationId: null,
          worldX: x,
          worldY: y,
        };
        callbacks.onNetworkChanged?.();
        return;
      }

      const anyInterior = !activeIsEmpty ? findInteriorLineForStation(state, st.id, false) : null;
      const lineId = chooseLineForStationDrag(state, st.id);
      const chosenLine = lineId !== null ? state.lines[lineId] : null;
      const chosenIsEndpoint =
        chosenLine &&
        chosenLine.stations.length >= 2 &&
        !chosenLine.isLoop &&
        (chosenLine.stations[0] === st.id || chosenLine.stations[chosenLine.stations.length - 1] === st.id);

      if (anyInterior && !chosenIsEndpoint) {
        state.activeLineId = anyInterior.lineId;
        state.interaction.mode = 'detachStation';
        state.interaction.drag = {
          lineId: anyInterior.lineId,
          stationId: st.id,
          prevId: anyInterior.prevId,
          nextId: anyInterior.nextId,
          detached: false,
          snapStationId: null,
          worldX: x,
          worldY: y,
        };
        callbacks.onNetworkChanged?.();
        return;
      }

      if (lineId === null) {
        showHint(state, 'All unlocked lines are in use — extend an existing line end.');
        return;
      }
      const endSide =
        chosenLine && chosenLine.stations.length >= 2 && chosenLine.stations[0] === st.id ? 'start' : 'end';
      state.activeLineId = lineId;
      state.interaction.mode = 'buildLine';
      state.interaction.drag = {
        lineId,
        fromStationId: st.id,
        endSide,
        snapStationId: null,
        worldX: x,
        worldY: y,
      };
      callbacks.onNetworkChanged?.();
      return;
    }

    // 4. Check corridor drag to insert a station mid-segment (or long-press on touch to remove)
    const corridor = hitTestCorridor(state, x, y, radii.corridor);
    if (corridor) {
      if (e.shiftKey && (corridor.isDoubleTrack || corridor.hasTunnel)) {
        if (corridor.isDoubleTrack) reclaimCorridorUpgrade(state, corridor.key, 'doubleTrack');
        if (corridor.hasTunnel) reclaimCorridorUpgrade(state, corridor.key, 'tunnel');
        callbacks.onNetworkChanged?.();
        return;
      }

      const activeIds = Array.from(corridor.activeLineIds);
      const lineId = activeIds.includes(state.activeLineId)
        ? state.activeLineId
        : activeIds[0];
      if (lineId !== undefined) {
        const line = state.lines[lineId];
        const seg = getLineEdges(line).find(
          ([u, v]) =>
            (u === corridor.aId && v === corridor.bId) ||
            (u === corridor.bId && v === corridor.aId)
        );
        if (seg) {
          state.activeLineId = lineId;
          state.interaction.mode = 'insertNode';
          state.interaction.drag = {
            lineId,
            segAId: seg[0],
            segBId: seg[1],
            fromStationId: seg[0],
            snapStationId: null,
            worldX: x,
            worldY: y,
          };
          if (isTouchInteraction(e)) {
            startLongPress(e.clientX, e.clientY, x, y, () => {
              if (state.interaction.mode === 'insertNode') {
                state.interaction.mode = 'idle';
                state.interaction.drag = null;
                const midPt = corridor.points[Math.floor(corridor.points.length / 2)];
                if (
                  Math.hypot(x - midPt.x, y - midPt.y) < 20 &&
                  (corridor.isDoubleTrack || corridor.hasTunnel)
                ) {
                  if (corridor.isDoubleTrack) {
                    const res = reclaimCorridorUpgrade(state, corridor.key, 'doubleTrack');
                    if (!res.ok && res.reason) showHint(state, res.reason);
                  } else if (corridor.hasTunnel) {
                    reclaimCorridorUpgrade(state, corridor.key, 'tunnel');
                  }
                } else {
                  removeSegmentFromLine(state, lineId, corridor.aId, corridor.bId);
                  showHint(state, 'Track segment removed', 1.6);
                }
                callbacks.onNetworkChanged?.();
              }
            });
          }
          return;
        }
      }
    }

    // 5. Empty paper drag -> Pan camera
    state.interaction.mode = 'pan';
    state.interaction.panStart = { clientX: e.clientX, clientY: e.clientY };
    state.interaction.drag = { lastClientX: e.clientX, lastClientY: e.clientY };
    canvas.style.cursor = 'grabbing';
  });

  window.addEventListener('pointermove', (e) => {
    if (state.phase !== 'playing') {
      cancelLongPress();
      return;
    }
    if (longPressStart) {
      const movePx = Math.hypot(e.clientX - longPressStart.clientX, e.clientY - longPressStart.clientY);
      if (movePx > 10) cancelLongPress();
    }

    if (e.pointerType === 'touch' && activeTouchPointers.has(e.pointerId)) {
      activeTouchPointers.set(e.pointerId, { clientX: e.clientX, clientY: e.clientY });
      if (activeTouchPointers.size === 2 && pinchPrev) {
        const pts = Array.from(activeTouchPointers.values());
        const midX = (pts[0].clientX + pts[1].clientX) * 0.5;
        const midY = (pts[0].clientY + pts[1].clientY) * 0.5;
        const dist = Math.hypot(pts[1].clientX - pts[0].clientX, pts[1].clientY - pts[0].clientY);

        panCameraByScreenDelta(state, midX - pinchPrev.midX, midY - pinchPrev.midY);
        if (pinchPrev.dist > 10 && dist > 10) {
          const rect = canvas.getBoundingClientRect();
          zoomCameraAtScreenPoint(state, midX - rect.left, midY - rect.top, dist / pinchPrev.dist);
        }
        pinchPrev = { midX, midY, dist };
        return;
      }
    }

    const mode = state.interaction.mode;
    const drag = state.interaction.drag;
    const radii = hitRadii(e);

    if (mode === 'pan' && drag) {
      const dx = e.clientX - drag.lastClientX;
      const dy = e.clientY - drag.lastClientY;
      drag.lastClientX = e.clientX;
      drag.lastClientY = e.clientY;
      panCameraByScreenDelta(state, dx, dy);
      canvas.style.cursor = 'grabbing';
      return;
    }

    const { x, y } = getWorldPosFromClient(e.clientX, e.clientY);

    if (mode === 'buildLine') {
      drag.worldX = x;
      drag.worldY = y;
      const line = state.lines[drag.lineId];

      // 1. Pull-Out T-Bar Shortening (narrow track-aligned corridor back toward previous station)
      if (line && !line.isLoop && line.stations.length >= 2) {
        let prevId = null;
        if (drag.endSide === 'end' && line.stations[line.stations.length - 1] === drag.fromStationId) {
          prevId = line.stations[line.stations.length - 2];
        } else if (drag.endSide === 'start' && line.stations[0] === drag.fromStationId) {
          prevId = line.stations[1];
        }
        if (prevId !== null) {
          const E = state.stationById.get(drag.fromStationId);
          const Prev = state.stationById.get(prevId);
          if (E && Prev) {
            const vx = Prev.x - E.x;
            const vy = Prev.y - E.y;
            const len = Math.hypot(vx, vy);
            if (len > 1e-4) {
              const backDist = ((x - E.x) * vx + (y - E.y) * vy) / len;
              const perpDist = Math.abs((x - E.x) * vy - (y - E.y) * vx) / len;
              if (backDist >= 36 && perpDist <= 20 && !hitTestStation(state, x, y, radii.snap)) {
                const trimRes = trimLineEnd(state, drag.lineId, drag.endSide);
                if (trimRes.ok) {
                  drag.fromStationId = Prev.id;
                  if (line.stations.length === 0) {
                    drag.endSide = 'end';
                  }
                  drag.snapStationId = null;
                  callbacks.onLineStep?.();
                  callbacks.onNetworkChanged?.();
                }
              }
            }
          }
        }
      }

      // 2. Continuous One-Stroke Sweep
      const snap = hitTestStation(state, x, y, radii.snap);
      if (snap && snap.id !== drag.fromStationId) {
        const isUnwind =
          line &&
          !line.isLoop &&
          line.stations.length >= 2 &&
          ((drag.endSide === 'end' &&
            line.stations[line.stations.length - 1] === drag.fromStationId &&
            line.stations[line.stations.length - 2] === snap.id) ||
            (drag.endSide === 'start' &&
              line.stations[0] === drag.fromStationId &&
              line.stations[1] === snap.id));

        if (isUnwind) {
          const trimRes = trimLineEnd(state, drag.lineId, drag.endSide);
          if (trimRes.ok) {
            drag.fromStationId = snap.id;
            if (line.stations.length === 0) drag.endSide = 'end';
            drag.snapStationId = null;
            callbacks.onLineStep?.();
            callbacks.onNetworkChanged?.();
          }
        } else {
          const res = extendOrStartLine(state, drag.lineId, drag.fromStationId, snap.id);
          if (res.ok) {
            drag.fromStationId = snap.id;
            drag.endSide = line && line.stations[0] === snap.id ? 'start' : 'end';
            drag.snapStationId = null;
            callbacks.onLineStep?.();
            callbacks.onNetworkChanged?.();
            if (line && line.isLoop) {
              state.interaction.mode = 'idle';
              state.interaction.drag = null;
              state.interaction.hoveredStationId = null;
              syncStationHoverTargets(state);
              canvas.style.cursor = spaceHeld ? 'grab' : 'default';
              return;
            }
          } else {
            drag.snapStationId = snap.id;
          }
        }
      } else {
        drag.snapStationId = null;
      }

      state.interaction.hoveredStationId = drag.snapStationId;
      syncStationHoverTargets(state);
      canvas.style.cursor = 'grabbing';
      return;
    }

    if (mode === 'insertNode') {
      drag.worldX = x;
      drag.worldY = y;
      const snap = hitTestStation(state, x, y, radii.snap);
      drag.snapStationId = snap && snap.id !== drag.fromStationId ? snap.id : null;
      state.interaction.hoveredStationId = drag.snapStationId;
      syncStationHoverTargets(state);
      canvas.style.cursor = 'grabbing';
      return;
    }

    if (mode === 'detachStation') {
      drag.worldX = x;
      drag.worldY = y;
      const st = state.stationById.get(drag.stationId);
      drag.detached = st ? Math.hypot(x - st.x, y - st.y) >= 28 : false;
      const snap = drag.detached ? hitTestStation(state, x, y, radii.snap) : null;
      drag.snapStationId = snap && snap.id !== drag.stationId ? snap.id : null;
      state.interaction.hoveredStationId = drag.snapStationId;
      syncStationHoverTargets(state);
      canvas.style.cursor = 'grabbing';
      return;
    }

    if (mode === 'dragToken' || mode === 'dragTrain') {
      drag.worldX = x;
      drag.worldY = y;
      if (mode === 'dragToken') {
        const distPx = Math.hypot(e.clientX - drag.startClientX, e.clientY - drag.startClientY);
        if (distPx > 8) drag.moved = true;
      }
      canvas.style.cursor = 'grabbing';
      return;
    }

    // Idle hover
    const tbar = hitTestTBar(state, x, y, radii.tbar);
    const rawSt = tbar ? null : hitTestStation(state, x, y, radii.station);
    const rawTr = tbar ? null : hitTestTrain(state, x, y, radii.train);
    const trainWins =
      rawTr &&
      (!rawSt ||
        (rawTr.state === 'traversing' &&
          Math.hypot(x - rawSt.x, y - rawSt.y) > CONFIG.STATION_RADIUS * 0.85));
    const tr = trainWins ? rawTr : null;
    const st = tr ? null : rawSt;
    const corridor = tr || st || tbar ? null : hitTestCorridor(state, x, y, radii.corridor);

    state.interaction.hoveredTrainId = tr ? tr.id : null;
    state.interaction.hoveredStationId = st ? st.id : null;
    syncStationHoverTargets(state);
    state.interaction.hoveredTBar = tbar;
    state.interaction.hoveredCorridorKey = corridor ? corridor.key : null;

    canvas.style.cursor = spaceHeld
      ? 'grab'
      : tr || st || tbar
      ? 'pointer'
      : corridor
      ? 'grab'
      : 'default';
  });

  const endPointer = (e) => {
    cancelLongPress();

    if (e.pointerType === 'touch') {
      activeTouchPointers.delete(e.pointerId);
      if (activeTouchPointers.size < 2) {
        pinchPrev = null;
      }
    }

    const mode = state.interaction.mode;
    const drag = state.interaction.drag;
    if (mode === 'idle') return;

    state.interaction.mode = 'idle';
    state.interaction.drag = null;
    state.interaction.panStart = null;
    if (mode === 'pan') {
      canvas.style.cursor = spaceHeld ? 'grab' : 'default';
      return;
    }
    if (!drag) return;

    if (mode === 'buildLine' || mode === 'insertNode' || mode === 'detachStation') {
      state.interaction.hoveredStationId = null;
      syncStationHoverTargets(state);
    }

    if (state.phase !== 'playing') return;
    const { x, y } = getWorldPosFromClient(e.clientX, e.clientY);
    const radii = hitRadii(e);

    if (mode === 'buildLine') {
      if (drag.snapStationId) {
        const res = extendOrStartLine(state, drag.lineId, drag.fromStationId, drag.snapStationId);
        if (!res.ok && res.reason) {
          const target = state.stationById.get(drag.snapStationId);
          if (target) {
            state.interaction.flashMessage = { text: res.reason, x: target.x, y: target.y, timer: 1.4 };
          }
        }
      }
      callbacks.onNetworkChanged?.();
    } else if (mode === 'detachStation') {
      if (drag.detached) {
        if (drag.snapStationId) {
          const res = replaceStationInLine(state, drag.lineId, drag.stationId, drag.snapStationId);
          if (!res.ok && res.reason) {
            const target = state.stationById.get(drag.snapStationId);
            if (target) {
              state.interaction.flashMessage = { text: res.reason, x: target.x, y: target.y, timer: 1.4 };
            }
          } else if (res.ok) {
            callbacks.onLineStep?.();
          }
        } else {
          const res = removeStationFromLine(state, drag.lineId, drag.stationId);
          if (!res.ok && res.reason) {
            const st = state.stationById.get(drag.stationId);
            if (st) {
              state.interaction.flashMessage = { text: res.reason, x: st.x, y: st.y, timer: 1.4 };
            }
          } else if (res.ok) {
            callbacks.onLineStep?.();
          }
        }
        callbacks.onNetworkChanged?.();
      }
    } else if (mode === 'insertNode' && drag.snapStationId) {
      const res = insertStationIntoLine(
        state,
        drag.lineId,
        drag.segAId,
        drag.segBId,
        drag.snapStationId
      );
      if (!res.ok && res.reason) {
        const target = state.stationById.get(drag.snapStationId);
        if (target) {
          state.interaction.flashMessage = { text: res.reason, x: target.x, y: target.y, timer: 1.4 };
        }
      }
      callbacks.onNetworkChanged?.();
    } else if (mode === 'dragToken') {
      if (!drag.moved) {
        const nextTool = state.interaction.selectedTool === drag.tool ? null : drag.tool;
        state.interaction.selectedTool = nextTool;
        if (nextTool && isTouchInteraction(e)) {
          const toolHints = {
            express: 'Tap a rail line to deploy Passenger',
            freight: 'Tap a rail line to deploy Freight',
            car: 'Tap a train to add +Carriage',
            doubleTrack: 'Tap a track segment for Double-Track',
            tunnel: 'Tap a hill segment to bore a Tunnel',
            interchange: 'Tap a station to build Interchange',
          };
          if (toolHints[nextTool]) showHint(state, toolHints[nextTool], 2.2);
        }
        callbacks.onNetworkChanged?.();
        return;
      }
      const dockRect = dockEl.getBoundingClientRect();
      if (e.clientY >= dockRect.top) return;

      const res = applyToolAtWorldPos(state, drag.tool, x, y);
      if (!res.ok && res.reason) {
        state.interaction.flashMessage = { text: res.reason, x, y, timer: 1.4 };
      }
      callbacks.onNetworkChanged?.();
    } else if (mode === 'dragTrain') {
      const dockRect = dockEl.getBoundingClientRect();
      if (e.clientY >= dockRect.top) {
        reclaimTrainToInventory(state, drag.trainId);
        callbacks.onNetworkChanged?.();
        return;
      }
      const corridor = hitTestCorridor(state, x, y, radii.corridor);
      if (corridor) {
        const ids = Array.from(corridor.activeLineIds);
        const lineId = ids.includes(state.activeLineId) ? state.activeLineId : ids[0];
        moveTrainToWorldPos(state, drag.trainId, lineId, x, y);
        callbacks.onNetworkChanged?.();
        return;
      }
      const st = hitTestStation(state, x, y, radii.station);
      if (st) {
        const line = state.lines.find((l) => l.stations.includes(st.id) && l.stations.length >= 2);
        if (line) {
          moveTrainToWorldPos(state, drag.trainId, line.id, st.x, st.y);
          callbacks.onNetworkChanged?.();
        }
      }
    }
  };

  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
}
