import { MAPS, createInitialState, syncDeviceProfile, worldToScreen } from './state.js';
import { generateWorld, updateTargetCameraZoom } from './mapGen.js';
import { initStarterLine, stepSimulation } from './simulation.js';
import { stepFX } from './fx.js';
import { renderGame } from './renderer.js';
import { setupInput } from './input.js';
import { setupUI } from './ui.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

function resolveMapId(rawMapId) {
  if (typeof rawMapId !== 'string') return 'milano';
  const normalized = rawMapId.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(MAPS, normalized) ? normalized : 'milano';
}

function parseLaunchParams() {
  let mapId = 'milano';
  let hasExplicitMap = false;
  let seed = Math.floor(Math.random() * 0xffffffff);
  let hasExplicitSeed = false;

  try {
    const params = new URLSearchParams(window.location.search);
    const rawMap = params.get('map');
    if (rawMap !== null && rawMap.trim() !== '') {
      hasExplicitMap = true;
      mapId = resolveMapId(rawMap);
    }
    const rawSeed = params.get('seed');
    if (rawSeed !== null && rawSeed.trim() !== '') {
      const parsed = Number(rawSeed.trim());
      if (Number.isInteger(parsed)) {
        seed = parsed >>> 0;
        hasExplicitSeed = true;
      }
    }
  } catch {
    // ignore URL parsing errors
  }

  return {
    mapId,
    seed,
    startInMenu: !hasExplicitMap && !hasExplicitSeed,
  };
}

function syncUrlMapParam(mapId) {
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('map')) {
      url.searchParams.set('map', mapId);
      window.history.replaceState(null, '', url.toString());
    }
  } catch {
    // ignore history API errors
  }
}

const launch = parseLaunchParams();
let state = createInitialState(launch.seed, launch.mapId);
if (launch.startInMenu) {
  state.phase = 'menu';
}

try {
  const savedTheme = localStorage.getItem('minirail-theme');
  if (savedTheme === 'night' || savedTheme === 'day') {
    state.theme = savedTheme;
  }
} catch {
  // ignore storage errors
}
document.documentElement.dataset.theme = state.theme;

function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const width = window.innerWidth;
  const height = window.innerHeight;
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  state.viewport.width = width;
  state.viewport.height = height;
  state.viewport.dpr = dpr;
  syncDeviceProfile(state);
  if (!state.camera.userControlled && state.stations.length > 0) {
    updateTargetCameraZoom(state);
  }
}

resizeCanvas();
generateWorld(state);
initStarterLine(state);
state.camera.x = state.camera.targetX;
state.camera.y = state.camera.targetY;
state.camera.zoom = state.camera.targetZoom;

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => {
  setTimeout(resizeCanvas, 80);
});

const FIXED_DT = 1 / 60;
let accumulator = 0;
let lastTime = performance.now();

function resetWorldSession(newSeed, mapId = state.mapId) {
  const resolvedMapId = resolveMapId(mapId);
  const resolvedSeed = Number.isInteger(newSeed)
    ? newSeed >>> 0
    : Math.floor(Math.random() * 0xffffffff);
  const prevMuted = state.muted;
  const prevTheme = state.theme;
  const fresh = createInitialState(resolvedSeed, resolvedMapId);
  Object.assign(state, fresh);
  state.muted = prevMuted;
  state.theme = prevTheme;
  state.phase = 'playing';
  accumulator = 0;
  document.documentElement.dataset.theme = state.theme;
  resizeCanvas();
  generateWorld(state);
  initStarterLine(state);
  state.camera.x = state.camera.targetX;
  state.camera.y = state.camera.targetY;
  state.camera.zoom = state.camera.targetZoom;
  syncUrlMapParam(resolvedMapId);
  ui.syncUI();
}

const ui = setupUI(state, {
  onSelectMap(mapId, newSeed) {
    resetWorldSession(newSeed, mapId);
  },
  onResumeFromMenu() {
    state.phase = 'playing';
    state.speed = Math.max(1, state.savedSpeedBeforeModal || 1);
    state.interaction.mode = 'idle';
    state.interaction.drag = null;
    accumulator = 0;
    ui.syncUI();
  },
  onNewMap(newSeed, mapId) {
    resetWorldSession(newSeed, mapId || state.mapId);
  },
  onRestart(newSeed) {
    resetWorldSession(newSeed, state.mapId);
  },
  onToggleTheme(theme) {
    document.documentElement.dataset.theme = theme;
    renderGame(ctx, state);
  },
  onResetView() {
    ui.syncUI();
  },
});

setupInput(canvas, state, {
  onNetworkChanged() {
    ui.syncUI();
  },
  onLineStep() {
    ui.hooks.onLineStep();
  },
});

function stepCamera(dt) {
  const cam = state.camera;
  if (cam.userControlled) {
    cam.x = cam.targetX;
    cam.y = cam.targetY;
    cam.zoom = cam.targetZoom;
    return;
  }
  const posAlpha = Math.min(1, dt * 2.4);
  const zoomAlpha = Math.min(1, dt * 1.65);
  const dx = cam.targetX - cam.x;
  if (Math.abs(dx) > 0.05) {
    cam.x += dx * posAlpha;
  } else {
    cam.x = cam.targetX;
  }
  const dy = cam.targetY - cam.y;
  if (Math.abs(dy) > 0.05) {
    cam.y += dy * posAlpha;
  } else {
    cam.y = cam.targetY;
  }
  const dz = cam.targetZoom - cam.zoom;
  if (Math.abs(dz) > 0.0005) {
    cam.zoom += dz * zoomAlpha;
  } else {
    cam.zoom = cam.targetZoom;
  }
}

// Expose inspection & deterministic test helper for automated verification
window.__MINIRAIL__ = {
  getState: () => state,
  worldToScreen: (wx, wy) => worldToScreen(state, wx, wy),
  stepFixed: (steps = 1) => {
    for (let i = 0; i < steps; i++) {
      if (state.phase === 'playing') {
        stepSimulation(state, FIXED_DT, ui.hooks);
      }
      stepFX(state, FIXED_DT);
      stepCamera(FIXED_DT);
    }
  },
};

function frame(now) {
  const rawDt = Math.min(0.1, (now - lastTime) / 1000);
  lastTime = now;
  accumulator += rawDt;

  while (accumulator >= FIXED_DT) {
    if (state.phase === 'playing') {
      stepSimulation(state, FIXED_DT, ui.hooks);
    }
    stepFX(state, FIXED_DT);
    accumulator -= FIXED_DT;
  }

  stepCamera(rawDt);
  renderGame(ctx, state);
  ui.syncUI();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
