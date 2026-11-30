import { createFXState } from './fx.js';

export const CONFIG = {
  WORLD_WIDTH: 2400,
  WORLD_HEIGHT: 1500,
  BASE_VIEW_WIDTH: 1280,
  BASE_VIEW_HEIGHT: 780,

  MIN_ZOOM: 0.45,
  MAX_ZOOM: 2.50,

  LINE_COLORS: [
    '#D94E34', // Vermilion
    '#2563EB', // Cobalt
    '#EAB308', // Amber
    '#16A34A', // Forest
    '#9333EA', // Plum
    '#0891B2', // Teal
    '#9F1239', // Burgundy
  ],
  LINE_NAMES: ['Red', 'Blue', 'Amber', 'Green', 'Plum', 'Teal', 'Express'],
  MAX_LINES: 7,

  STATION_SHAPES: ['circle', 'triangle', 'square', 'pentagon', 'star', 'diamond', 'cross'],
  CORE_SHAPES: ['circle', 'triangle', 'square'],
  RARE_SHAPES: ['pentagon', 'star', 'diamond', 'cross'],

  AIRPORT_CAPACITY: 12,
  AIRPORT_FLIGHT_INTERVAL: 38.0,
  AIRPORT_GOODS_SCORE: 3,

  VENUE_CAPACITY: 10,
  VENUE_EVENT_INTERVAL: 52.0,
  VENUE_AMBIENT_INTERVAL: 20.0,
  VENUE_META: {
    duomo: { label: 'Monument', eventTitle: 'Rush Hour', colorDay: '#D97706', colorNight: '#FBBF24' },
    stadium: { label: 'Stadium', eventTitle: 'Match Day', colorDay: '#15803D', colorNight: '#4ADE80' },
    expo: { label: 'Trade Fair', eventTitle: 'Trade Fair', colorDay: '#7C3AED', colorNight: '#C084FC' },
    campus: { label: 'University', eventTitle: 'Lectures Out', colorDay: '#0284C7', colorNight: '#38BDF8' },
  },

  LINE_SPACING: 8,
  FILLET_RADIUS: 32,
  STATION_PASS_FILLET: 18,
  STATION_RADIUS: 16,
  T_BAR_OFFSET: 26,
  MIN_STATION_SPACING: 150,

  DAY_SECONDS: 15.0,
  DAYS_PER_WEEK: 7,
  DAY_NAMES: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'],
  INITIAL_SPAWN_INTERVAL: 48.0,
  OVERFLOW_DURATION: 45.0,
  OVERFLOW_DRAIN_RATE: 1.35,

  EXPRESS_SPEED: 155,
  FREIGHT_SPEED: 95,
  EXPRESS_HILL_MULT: 0.60,
  FREIGHT_HILL_MULT: 0.90,
  TRAIN_DWELL_TIME: 0.75,
  TRAIN_ACCEL: 220,
  TRAIN_DECEL: 290,

  TRAIN_DEFAULT_CARS: 2,
  MAX_CARS_PER_TRAIN: 4,
  CAR_CAPACITY: 3,
  CAR_SPACING: 23,
  BOGIE_WHEELBASE: 13,
  PASSENGER_UNIT_LEN: 25,
  FREIGHT_UNIT_LEN: 21,
  HEADWAY_BUFFER: 22,
  PLATFORM_PASS_OFFSET: 5.0,
  // Legacy capacity constants preserved for intermediate module compatibility
  TRAIN_BASE_CAPACITY: 0,
  CAR_CAPACITY_BONUS: 3,

  INTERCHANGE_CAPACITY_BONUS: 6,
  INTERCHANGE_DWELL_MULT: 0.4,

  FACTORY_CAPACITY: 8,
  FACTORY_SPAWN_INTERVAL: 13.5,
  FREIGHT_UPGRADE_TARGET: 8,
  FREIGHT_GOODS_SCORE: 2,
  FACTORY_PROCESS_TIME: 3.5,
  FACTORY_INPUT_MAX: 6,

  SETTLEMENT_TIERS: {
    1: { name: 'Hamlet', subtype: 'hamlet', capacity: 6, goodsTarget: 4 },
    2: { name: 'Town', subtype: 'town', capacity: 8, goodsTarget: 6 },
    3: { name: 'City', subtype: 'city', capacity: 10, goodsTarget: null },
  },

  CITY_CREST_PALETTE: ['#B83280', '#2B6CB0', '#2F855A', '#C05621', '#6B46C1', '#0987A0'],

  SETTLEMENT_NAMES: [
    ['Grandhaven', 'GH'],
    ['Oakridge', 'OK'],
    ['Millbrook', 'MB'],
    ['Northport', 'NP'],
    ['Ashford', 'AF'],
    ['Riverbend', 'RB'],
    ['Eastwick', 'EW'],
    ['Pinehurst', 'PH'],
    ['Stonebridge', 'SB'],
    ['Fairview', 'FV'],
    ['Clearwater', 'CW'],
    ['Highgate', 'HG'],
    ['Alderney', 'AL'],
    ['Bramwell', 'BW'],
    ['Crestview', 'CV'],
    ['Dunmore', 'DM'],
    ['Elmhurst', 'EH'],
    ['Fernwood', 'FW'],
    ['Glenhollow', 'GL'],
    ['Kingsford', 'KF'],
  ],

  INDUSTRY_NAMES: {
    forest: ['Timber Camp', 'Pine Logging', 'Cedar Woods', 'Redwood Mill', 'Birchwood', 'Larch Grove'],
    mine: ['Iron Ridge', 'Coal Hollow', 'Copper Quarry', 'Granite Pit', 'Slate Vein', 'Oakhill Ore'],
    factory: ['Millworks', 'Valley Foundry', 'Steam Joinery', 'Ironworks', 'Brick Kiln', 'Steel Forge'],
  },

  MIN_HEADWAY: 52,
  SAFE_GAP: 36,
  OVERTAKE_TRIGGER_DIST: 64,
  OVERTAKE_OFFSET: 10,

  COLORS: {
    paper: '#F4F1EA',
    paperGrid: 'rgba(35, 38, 41, 0.035)',
    riverHalo: '#DFEAF0',
    river: '#99BFCF',
    riverBank: '#769AA9',
    hillFill: 'rgba(175, 163, 140, 0.14)',
    hillStroke: 'rgba(140, 128, 108, 0.28)',
    ink: '#232629',
    stationFill: '#FFFDF9',
    danger: '#D94E34',
    bridgeDeck: '#F4F1EA',
    tunnelPortal: '#3B3832',
  },
};

export const MAPS = {
  milano: {
    id: 'milano',
    name: 'Milano',
    subtitle: 'Shapes · Freight · 3 Airports',
    maxLines: 7,
    unlockedLines: 3,
    spawnInterval: 46.0,
    lineCodes: ['', '', '', '', '', '', ''],
    lineNames: ['', '', '', '', '', '', ''],
    lineColorsDay: ['#E2231A', '#00843D', '#F2A900', '#0033A0', '#A77BCA', '#0097A7', '#9F1239'],
    lineColorsNight: ['#FF4B42', '#22C55E', '#FACC15', '#3B82F6', '#C084FC', '#22D3EE', '#FB7185'],
    starterInventory: { express: 1, freight: 1, car: 1, bridge: 3, doubleTrack: 1, tunnel: 2, interchange: 0 },
  },
  random: {
    id: 'random',
    name: 'Random Valley',
    subtitle: 'Procedural Rivers & Mountains',
    maxLines: 6,
    unlockedLines: 3,
    spawnInterval: 48.0,
    lineCodes: ['', '', '', '', '', ''],
    lineNames: ['', '', '', '', '', ''],
    lineColorsDay: ['#D94E34', '#2563EB', '#EAB308', '#16A34A', '#9333EA', '#0891B2'],
    lineColorsNight: ['#FF5A3D', '#3B82F6', '#FACC15', '#22C55E', '#A855F7', '#06B6D4'],
    starterInventory: { express: 1, freight: 1, car: 1, bridge: 2, doubleTrack: 1, tunnel: 2, interchange: 0 },
  },
};

export const THEMES = {
  day: {
    bg: '#F4F1EA',
    riverFill: '#C5E6F5',
    riverStroke: '#6CB4D8',
    river: '#C5E6F5',
    riverHalo: '#6CB4D8',
    canalFill: '#CBE8F5',
    canalStroke: '#7ABBD9',
    canal: '#7ABBD9',
    watermark: 'rgba(54, 78, 96, 0.16)',
    airportAccent: '#0284C7',
    hillFill: 'rgba(175, 163, 140, 0.14)',
    hillStroke: 'rgba(140, 128, 108, 0.28)',
    mountainOuter: 'rgba(136, 128, 118, 0.16)',
    mountainInner: 'rgba(116, 108, 98, 0.22)',
    mountainPeak: 'rgba(98, 91, 82, 0.30)',
    mountainRidge: 'rgba(78, 72, 65, 0.46)',
    mountainFacetLight: '#E3DFD6',
    mountainFacetDark: '#CFC9BC',
    mountainStroke: '#ACA596',
    mountainSnow: '#F6F4EE',
    freightFrame: '#1E293B',
    ink: '#232629',
    stationFill: '#FFFDF9',
    muted: '#6E6A61',
    danger: '#D94E34',
    bridgeStroke: '#7A7468',
    bridgeDeck: '#F4F1EA',
    queueHalo: 'rgba(244, 241, 234, 0.92)',
    lineColors: ['#D94E34', '#2563EB', '#EAB308', '#16A34A', '#9333EA', '#0891B2'],
  },
  night: {
    bg: '#161A22',
    riverFill: '#1D334A',
    riverStroke: '#4A89B8',
    river: '#1D334A',
    riverHalo: '#4A89B8',
    canalFill: '#1B3045',
    canalStroke: '#3D76A3',
    canal: '#3D76A3',
    watermark: 'rgba(148, 179, 206, 0.14)',
    airportAccent: '#38BDF8',
    hillFill: 'rgba(255, 255, 255, 0.035)',
    hillStroke: 'rgba(255, 255, 255, 0.10)',
    mountainOuter: 'rgba(148, 163, 184, 0.06)',
    mountainInner: 'rgba(148, 163, 184, 0.11)',
    mountainPeak: 'rgba(203, 213, 225, 0.16)',
    mountainRidge: 'rgba(226, 232, 240, 0.30)',
    mountainFacetLight: '#283244',
    mountainFacetDark: '#1E2635',
    mountainStroke: '#475569',
    mountainSnow: '#64748B',
    freightFrame: '#0F172A',
    ink: '#F1F5F9',
    stationFill: '#1E2430',
    muted: '#94A3B8',
    danger: '#F87171',
    bridgeStroke: '#64748B',
    bridgeDeck: '#161A22',
    queueHalo: 'rgba(22, 26, 34, 0.92)',
    lineColors: ['#FF5A3D', '#3B82F6', '#FACC15', '#22C55E', '#A855F7', '#06B6D4'],
  },
};

export function getMapConfig(state) {
  return MAPS[state?.mapId] || MAPS.milano;
}

export function getMaxLines(state) {
  return getMapConfig(state).maxLines;
}

export function getThemePalette(state) {
  return THEMES[state?.theme === 'night' ? 'night' : 'day'];
}

export function getLineColor(state, lineId) {
  const mapCfg = getMapConfig(state);
  const colors = state?.theme === 'night' ? mapCfg.lineColorsNight : mapCfg.lineColorsDay;
  const idx = Number.isFinite(lineId) ? Math.abs(Math.floor(lineId)) % colors.length : 0;
  return colors[idx];
}

export function getLineCode(state, lineId) {
  const mapCfg = getMapConfig(state);
  const codes = mapCfg.lineCodes || [];
  if (codes.length === 0) return '';
  const idx = Number.isFinite(lineId) ? Math.abs(Math.floor(lineId)) % codes.length : 0;
  return codes[idx] || '';
}

export function getLineName(state, lineId) {
  const mapCfg = getMapConfig(state);
  const names = mapCfg.lineNames || [];
  if (names.length === 0) return '';
  const idx = Number.isFinite(lineId) ? Math.abs(Math.floor(lineId)) % names.length : 0;
  return names[idx] === '' ? '' : names[idx] || '';
}

const HIGH_SCORES_STORAGE_KEY = 'minirail-best-scores';

export function loadHighScores() {
  const scores = { milano: 0, random: 0 };
  try {
    if (typeof localStorage === 'undefined' || !localStorage) {
      return scores;
    }
    const raw = localStorage.getItem(HIGH_SCORES_STORAGE_KEY);
    if (!raw) return scores;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      if (Number.isFinite(parsed.milano) && parsed.milano > 0) {
        scores.milano = Math.floor(parsed.milano);
      }
      if (Number.isFinite(parsed.random) && parsed.random > 0) {
        scores.random = Math.floor(parsed.random);
      }
    }
  } catch {
    // ignore storage / JSON parsing errors
  }
  return scores;
}

export function saveHighScore(mapId, score) {
  const resolvedMapId = Object.prototype.hasOwnProperty.call(MAPS, mapId) ? mapId : null;
  const scores = loadHighScores();
  if (!resolvedMapId) {
    return scores;
  }
  const numericScore = Number.isFinite(score) ? Math.max(0, Math.floor(score)) : 0;
  if (numericScore > scores[resolvedMapId]) {
    scores[resolvedMapId] = numericScore;
    try {
      if (typeof localStorage !== 'undefined' && localStorage) {
        localStorage.setItem(HIGH_SCORES_STORAGE_KEY, JSON.stringify(scores));
      }
    } catch {
      // ignore storage errors
    }
  }
  return scores;
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function edgeKey(aId, bId) {
  return aId < bId ? `${aId}|${bId}` : `${bId}|${aId}`;
}

export function orderedPair(aId, bId) {
  return aId < bId ? [aId, bId] : [bId, aId];
}

export function createInitialState(seed = Math.floor(Math.random() * 0xffffffff), mapId = 'milano') {
  const resolvedMapId = Object.prototype.hasOwnProperty.call(MAPS, mapId) ? mapId : 'milano';
  const mapCfg = getMapConfig({ mapId: resolvedMapId });
  const highScores = loadHighScores();

  const lines = Array.from({ length: mapCfg.maxLines }, (_, idx) => ({
    id: idx,
    code: mapCfg.lineCodes[idx] || '',
    name: mapCfg.lineNames[idx] === '' ? '' : mapCfg.lineNames[idx] || '',
    color: mapCfg.lineColorsDay[idx],
    stations: [],
    isLoop: false,
    removingEdges: new Set(),
    spine: null,
  }));

  return {
    seed,
    rng: mulberry32(seed),
    mapId: resolvedMapId,
    theme: 'day',

    // Timing & Speed
    simTime: 0,
    dayProgress: 0, // 0..1 within current day
    day: 1,
    week: 1,
    speed: 1, // 0, 1, 2
    savedSpeedBeforeModal: 1,
    phase: 'playing', // 'menu' | 'playing' | 'draft' | 'gameover'
    endlessMode: false,
    gameOverReason: '',
    muted: false,

    // Scoring
    deliveriesTotal: 0,
    deliveriesPassengers: 0,
    deliveriesCargo: 0,
    deliveriesGoods: 0,
    freightMilestoneProgress: 0,
    freightMilestonesEarned: 0,
    citiesGrown: 0,
    bestScore: highScores[resolvedMapId] || 0,

    // Camera & Viewport
    viewport: { width: 1280, height: 780, dpr: 1 },
    device: { isMobile: false, isTouch: false, isPortrait: false, layout: 'desktop' },
    camera: {
      x: 0,
      y: 0,
      zoom: 1.0,
      targetX: 0,
      targetY: 0,
      targetZoom: 1.0,
      userControlled: false,
    },

    // Terrain
    mapArchetype: resolvedMapId === 'milano' ? 'milano' : 'confluence', // 'milano' | 'confluence' | 'mountainPass' | 'lakeBay' | 'gorge'
    river: { points: [], halfWidth: 26 },
    rivers: [], // Array<{ points, halfWidth }>
    lakes: [], // Array<{ id, x, y, rx, ry, points, haloPoints }>
    canals: [], // Array<{ name, points, width }>
    mountains: [], // Array<{ id, x, y, rx, ry, angle, outerPoly, innerPoly, peakPoly, ridgeLine }>
    hills: [], // Array<{ id, x, y, rx, ry, angle, ringsPoly }>
    watermarks: [], // Array<{ text, x, y, angle?, size?, kind? }>

    // Graph & Network
    stations: [],
    stationById: new Map(),
    pendingSpawns: [], // pre-generated future station schedule
    nextSpawnIndex: 0,
    spawnElapsed: 0,
    nextSpawnInterval: mapCfg.spawnInterval,
    nextTokenId: 1,

    corridors: new Map(), // edgeKey -> corridor object
    lines,
    activeLineId: 0,
    unlockedLines: mapCfg.unlockedLines,

    // Fleet
    trains: [],
    nextTrainId: 1,

    // Inventory Dock
    inventory: { ...mapCfg.starterInventory },

    // Onboarding
    onboarding: {
      freightLineBuilt: false,
      starterIds: { circleId: 1, triangleId: 2, squareId: 3, factoryId: 4 },
    },

    // FX
    fx: createFXState(),

    // Interactive State (used by input.js & renderer.js)
    interaction: {
      mode: 'idle', // 'idle' | 'buildLine' | 'detachStation' | 'insertNode' | 'dragToken' | 'dragTrain' | 'dragUpgrade' | 'pan'
      selectedTool: null, // optional click-to-place tool from dock
      hoveredStationId: null,
      hoveredCorridorKey: null,
      hoveredTrainId: null,
      hoveredTBar: null, // { lineId, end: 'start' | 'end', stationId }
      spotlightLineId: null,
      panStart: null,
      drag: null,
      hintText: '',
      hintTimer: 0,
      flashMessage: null, // { text, x, y, timer }
      longPressVisual: null, // { x, y, progress }
    },
  };
}

export function sampleTrainCarriagePose(train, backDistance) {
  if (!train) {
    return { x: 0, y: 0, angle: 0 };
  }
  if (Array.isArray(train.unitPoses) && train.unitPoses.length > 0) {
    const idx = Math.min(
      train.unitPoses.length - 1,
      Math.max(0, Math.round(backDistance / CONFIG.CAR_SPACING))
    );
    const pose = train.unitPoses[idx];
    return { x: pose.x, y: pose.y, angle: pose.angle };
  }
  const baseAngle = train.angle || 0;
  return {
    x: (train.x || 0) - Math.cos(baseAngle) * backDistance,
    y: (train.y || 0) - Math.sin(baseAngle) * backDistance,
    angle: baseAngle,
  };
}

export function getEffectiveScale(state) {
  const fit = Math.min(
    state.viewport.width / CONFIG.BASE_VIEW_WIDTH,
    state.viewport.height / CONFIG.BASE_VIEW_HEIGHT
  );
  return Math.max(0.45, fit) * state.camera.zoom;
}

export function worldToScreen(state, wx, wy) {
  const scale = getEffectiveScale(state);
  return {
    x: state.viewport.width * 0.5 + (wx - state.camera.x) * scale,
    y: state.viewport.height * 0.5 + (wy - state.camera.y) * scale,
  };
}

export function screenToWorld(state, sx, sy) {
  const scale = getEffectiveScale(state);
  return {
    x: state.camera.x + (sx - state.viewport.width * 0.5) / scale,
    y: state.camera.y + (sy - state.viewport.height * 0.5) / scale,
  };
}

export function zoomCameraAtScreenPoint(state, screenX, screenY, zoomFactor) {
  const before = screenToWorld(state, screenX, screenY);
  const nextZoom = Math.max(
    CONFIG.MIN_ZOOM,
    Math.min(CONFIG.MAX_ZOOM, state.camera.zoom * zoomFactor)
  );
  state.camera.zoom = nextZoom;
  state.camera.targetZoom = nextZoom;

  const scale = getEffectiveScale(state);
  const newX = before.x - (screenX - state.viewport.width * 0.5) / scale;
  const newY = before.y - (screenY - state.viewport.height * 0.5) / scale;

  state.camera.x = Math.max(-1250, Math.min(1250, newX));
  state.camera.y = Math.max(-780, Math.min(780, newY));
  state.camera.targetX = state.camera.x;
  state.camera.targetY = state.camera.y;
  state.camera.userControlled = true;
}

export function panCameraByScreenDelta(state, dxScreen, dyScreen) {
  const scale = getEffectiveScale(state);
  state.camera.x = Math.max(-1250, Math.min(1250, state.camera.x - dxScreen / scale));
  state.camera.y = Math.max(-780, Math.min(780, state.camera.y - dyScreen / scale));
  state.camera.targetX = state.camera.x;
  state.camera.targetY = state.camera.y;
  state.camera.userControlled = true;
}

export function resetCameraToFit(state) {
  state.camera.userControlled = false;
  if (!state.stations || state.stations.length === 0) {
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
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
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
    state.camera.targetX = cx;
    state.camera.targetY = cy + (state.device.isPortrait ? 24 : 12);
    state.camera.targetZoom = Math.max(CONFIG.MIN_ZOOM, Math.min(1.18, zoomX, zoomY));
    return;
  }

  const zoomX = (CONFIG.BASE_VIEW_WIDTH * 0.46) / halfW;
  const zoomY = (CONFIG.BASE_VIEW_HEIGHT * 0.44) / halfH;

  state.camera.targetX = cx;
  state.camera.targetY = cy;
  state.camera.targetZoom = Math.max(CONFIG.MIN_ZOOM, Math.min(1.14, zoomX, zoomY));
}

export function detectDeviceProfile() {
  if (typeof window === 'undefined') {
    return { isMobile: false, isTouch: false, isPortrait: false, layout: 'desktop' };
  }
  const width = window.innerWidth || 1280;
  const height = window.innerHeight || 780;
  const isPortrait = height > width;

  const hasCoarsePointer = Boolean(window.matchMedia?.('(pointer: coarse)')?.matches);
  const hasAnyHover = Boolean(window.matchMedia?.('(hover: hover)')?.matches);
  const hasTouch =
    'ontouchstart' in window || (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  const uaMobile =
    typeof navigator !== 'undefined' &&
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent || '');

  let forced = null;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('mobile') === '1') forced = 'mobile';
    else if (params.get('desktop') === '1') forced = 'desktop';
  } catch {
    // ignore URL parsing errors
  }

  let isMobile;
  if (forced === 'mobile') {
    isMobile = true;
  } else if (forced === 'desktop') {
    isMobile = false;
  } else {
    isMobile =
      width <= 860 ||
      Math.min(width, height) <= 640 ||
      (hasCoarsePointer && !hasAnyHover) ||
      (uaMobile && width <= 1024);
  }

  const isTouch = Boolean(hasTouch || hasCoarsePointer || forced === 'mobile');
  return {
    isMobile,
    isTouch,
    isPortrait,
    layout: isMobile ? 'mobile' : 'desktop',
  };
}

export function syncDeviceProfile(state) {
  const profile = detectDeviceProfile();
  state.device = profile;
  if (typeof document !== 'undefined' && document.documentElement) {
    document.documentElement.dataset.device = profile.layout;
    document.documentElement.dataset.touch = profile.isTouch ? 'true' : 'false';
    document.documentElement.dataset.orientation = profile.isPortrait ? 'portrait' : 'landscape';
  }
  return profile;
}

export function showHint(state, text, duration = 2.2) {
  state.interaction.hintText = text;
  state.interaction.hintTimer = duration;
}
