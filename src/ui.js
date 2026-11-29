import {
  CONFIG,
  getLineCode,
  getLineColor,
  getLineName,
  getMapConfig,
  getMaxLines,
  loadHighScores,
  resetCameraToFit,
  saveHighScore,
  showHint,
  worldToScreen,
  zoomCameraAtScreenPoint,
} from './state.js';
import { clearLine, continueEndlessMode } from './simulation.js';

function getContrastTextColor(hex) {
  if (typeof hex !== 'string' || !hex.startsWith('#') || (hex.length !== 7 && hex.length !== 4)) {
    return '#FFFDF9';
  }
  const full =
    hex.length === 4 ? `#${hex[1]}${hex[1]}${hex[2]}${hex[2]}${hex[3]}${hex[3]}` : hex;
  const r = parseInt(full.slice(1, 3), 16);
  const g = parseInt(full.slice(3, 5), 16);
  const b = parseInt(full.slice(5, 7), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.65 ? '#181B20' : '#FFFDF9';
}

function createAudioEngine(state) {
  let ctx = null;
  let lastOverflowSoundAt = 0;

  const ensureCtx = () => {
    if (state.muted) return null;
    if (!ctx && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      try {
        ctx = new AC();
      } catch {
        ctx = null;
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const playTone = (freq, duration = 0.14, gainPeak = 0.05, type = 'sine', delay = 0) => {
    const ac = ensureCtx();
    if (!ac) return;
    const now = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  };

  return {
    unlock: () => ensureCtx(),
    onDelivery(kind) {
      const notes = {
        commuter: 523.25,
        local: 587.33,
        intercity: 659.25,
        airport: 783.99,
        venue: 698.46,
        raw: 392.0,
        goods: 440.0,
        square: 523.25,
        circle: 659.25,
        triangle: 587.33,
        diamond: 440.0,
      };
      playTone(notes[kind] || 523.25, 0.14, 0.035, 'sine');
    },
    onStationSpawn() {
      playTone(392.0, 0.18, 0.04, 'triangle', 0);
      playTone(523.25, 0.22, 0.04, 'triangle', 0.09);
    },
    onAirportFlight() {
      playTone(659.25, 0.14, 0.028, 'sine', 0);
      playTone(987.77, 0.22, 0.028, 'sine', 0.08);
    },
    onVenueEvent() {
      playTone(523.25, 0.15, 0.026, 'triangle', 0);
      playTone(659.25, 0.2, 0.026, 'sine', 0.07);
    },
    onCityGrow() {
      playTone(523.25, 0.22, 0.045, 'triangle', 0);
      playTone(659.25, 0.24, 0.045, 'triangle', 0.075);
      playTone(783.99, 0.26, 0.045, 'triangle', 0.15);
      playTone(1046.5, 0.42, 0.055, 'sine', 0.225);
    },
    onWeekEnd() {
      playTone(440.0, 0.25, 0.045, 'sine', 0);
      playTone(554.37, 0.28, 0.045, 'sine', 0.1);
      playTone(659.25, 0.35, 0.045, 'sine', 0.2);
    },
    onDraftStep(step) {
      if (step === 1) {
        playTone(523.25, 0.14, 0.045, 'triangle', 0);
        playTone(783.99, 0.2, 0.045, 'sine', 0.07);
      } else {
        playTone(587.33, 0.14, 0.045, 'triangle', 0);
        playTone(739.99, 0.16, 0.045, 'triangle', 0.06);
        playTone(880.0, 0.28, 0.05, 'sine', 0.12);
      }
    },
    onLineStep() {
      playTone(622.25, 0.065, 0.024, 'sine', 0);
    },
    onOverflowTick(_st, frac = 0.5) {
      const nowMs = performance.now();
      const cooldownMs = Math.max(480, 1250 - frac * 700);
      if (nowMs - lastOverflowSoundAt < cooldownMs) return;
      lastOverflowSoundAt = nowMs;
      const baseFreq = 330 + Math.min(1, Math.max(0, frac)) * 220;
      playTone(baseFreq, 0.09, 0.032, 'triangle', 0);
      playTone(baseFreq * 1.25, 0.08, 0.022, 'sine', 0.055);
    },
    onGameOver() {
      playTone(329.63, 0.28, 0.05, 'triangle', 0);
      playTone(261.63, 0.45, 0.05, 'triangle', 0.18);
    },
  };
}

const DRAFT_LOCOS = [
  {
    id: 'express',
    label: 'Passenger',
    svg: `
      <svg viewBox="0 0 64 40" width="62" height="38" aria-hidden="true">
        <rect x="3" y="13" width="22" height="14" rx="7" fill="currentColor"/>
        <circle cx="8.8" cy="20" r="2" fill="var(--paper-bg)"/>
        <circle cx="14" cy="20" r="2" fill="var(--paper-bg)"/>
        <circle cx="19.2" cy="20" r="2" fill="var(--paper-bg)"/>
        <line x1="25" y1="20" x2="30" y2="20" stroke="currentColor" stroke-width="2.6"/>
        <rect x="30" y="12" width="31" height="16" rx="8" fill="currentColor"/>
        <path d="M49,14.8 Q57.5,15.4 58.2,20 Q57.5,24.6 49,25.2 Z" fill="var(--paper-bg)" opacity="0.92"/>
      </svg>
    `,
  },
  {
    id: 'freight',
    label: 'Freight',
    svg: `
      <svg viewBox="0 0 64 40" width="62" height="38" aria-hidden="true">
        <rect x="3" y="12" width="24" height="16" rx="2.6" fill="#1E293B" stroke="currentColor" stroke-width="2"/>
        <rect x="6" y="14.5" width="5.2" height="11" rx="0.8" fill="#C2410C"/>
        <rect x="12.4" y="14.5" width="5.2" height="11" rx="0.8" fill="#EAB308"/>
        <rect x="18.8" y="14.5" width="5.2" height="11" rx="0.8" fill="#C2410C"/>
        <line x1="27" y1="20" x2="31" y2="20" stroke="#1E293B" stroke-width="2.8"/>
        <rect x="31" y="12" width="30" height="16" rx="2.6" fill="#1E293B" stroke="currentColor" stroke-width="2"/>
        <rect x="35" y="15.2" width="8.5" height="9.6" rx="1.2" fill="currentColor"/>
        <rect x="47.5" y="14.8" width="7" height="10.4" rx="1.2" fill="var(--paper-bg)" opacity="0.92"/>
      </svg>
    `,
  },
];

function buildDraftPackPool(state) {
  const pool = [
    {
      id: 'extraCars',
      label: '2 Carriages',
      svg: `
        <svg viewBox="0 0 64 40" width="58" height="36" aria-hidden="true">
          <rect x="6" y="12" width="24" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2.8"/>
          <line x1="18" y1="12" x2="18" y2="26" stroke="currentColor" stroke-width="2"/>
          <rect x="34" y="12" width="24" height="14" rx="3" fill="none" stroke="currentColor" stroke-width="2.8"/>
          <line x1="46" y1="12" x2="46" y2="26" stroke="currentColor" stroke-width="2"/>
        </svg>
      `,
      apply: () => {
        state.inventory.car += 2;
      },
    },
    {
      id: 'bridges',
      label: '2 Bridges',
      svg: `
        <svg viewBox="0 0 64 40" width="58" height="36" aria-hidden="true">
          <path d="M8,28 Q32,7 56,28" fill="none" stroke="#2B6CB0" stroke-width="4" stroke-linecap="round"/>
          <line x1="6" y1="28" x2="58" y2="28" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
        </svg>
      `,
      apply: () => {
        state.inventory.bridge += 2;
      },
    },
    {
      id: 'bridgesTunnels',
      label: 'Bridge + Tunnel',
      svg: `
        <svg viewBox="0 0 64 40" width="58" height="36" aria-hidden="true">
          <path d="M4,27 Q16,13 28,27" fill="none" stroke="#2B6CB0" stroke-width="3.2" stroke-linecap="round"/>
          <line x1="3" y1="27" x2="29" y2="27" stroke="currentColor" stroke-width="2.5"/>
          <path d="M36,27 L36,19 A11,11 0 0,1 58,19 L58,27" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/>
          <line x1="33" y1="27" x2="61" y2="27" stroke="var(--ink-muted)" stroke-width="2"/>
        </svg>
      `,
      apply: () => {
        state.inventory.bridge += 1;
        state.inventory.tunnel += 1;
      },
    },
    {
      id: 'doubleTrack',
      label: '2 Double-Track',
      svg: `
        <svg viewBox="0 0 64 40" width="58" height="36" aria-hidden="true">
          <line x1="10" y1="14" x2="54" y2="14" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
          <line x1="10" y1="26" x2="54" y2="26" stroke="currentColor" stroke-width="3.5" stroke-linecap="round"/>
        </svg>
      `,
      apply: () => {
        state.inventory.doubleTrack += 2;
      },
    },
    {
      id: 'interchange',
      label: 'Interchange',
      svg: `
        <svg viewBox="0 0 64 40" width="58" height="36" aria-hidden="true">
          <circle cx="32" cy="20" r="14" fill="none" stroke="currentColor" stroke-width="3.2"/>
          <circle cx="32" cy="20" r="7" fill="none" stroke="currentColor" stroke-width="3"/>
        </svg>
      `,
      apply: () => {
        state.inventory.interchange += 1;
      },
    },
  ];

  const maxLines = getMaxLines(state);
  if (state.unlockedLines < maxLines) {
    const nextIdx = state.unlockedLines;
    const nextColor = getLineColor(state, nextIdx);
    const nextName = getLineName(state, nextIdx);
    pool.unshift({
      id: 'newLine',
      label: `Unlock ${nextName}`,
      svg: `
        <svg viewBox="0 0 64 40" width="58" height="36" aria-hidden="true">
          <circle cx="32" cy="20" r="13" fill="${nextColor}"/>
          <line x1="32" y1="13" x2="32" y2="27" stroke="#FFFDF9" stroke-width="3.2" stroke-linecap="round"/>
          <line x1="25" y1="20" x2="39" y2="20" stroke="#FFFDF9" stroke-width="3.2" stroke-linecap="round"/>
        </svg>
      `,
      apply: () => {
        state.unlockedLines = Math.min(getMaxLines(state), state.unlockedLines + 1);
      },
    });
  }

  const copy = [...pool];
  const idx1 = Math.floor(state.rng() * copy.length);
  const first = copy.splice(idx1, 1)[0];
  const idx2 = Math.floor(state.rng() * copy.length);
  const second = copy.splice(idx2, 1)[0];
  return [first, second];
}

export function setupUI(state, callbacks = {}) {
  const audio = createAudioEngine(state);
  window.addEventListener('pointerdown', () => audio.unlock(), { once: true });

  // Load persisted theme
  try {
    const savedTheme = localStorage.getItem('minirail-theme');
    if (savedTheme === 'night' || savedTheme === 'day') {
      state.theme = savedTheme;
    }
  } catch {
    // ignore storage errors
  }
  document.documentElement.dataset.theme = state.theme;

  const dockLines = document.getElementById('dock-lines');
  const scoreEl = document.getElementById('hud-score');
  const goodsEl = document.getElementById('hud-goods');
  const citiesEl = document.getElementById('hud-cities');
  const weekdayEl = document.getElementById('hud-weekday');
  const endlessPillEl = document.getElementById('hud-endless');
  const clockHandEl = document.getElementById('clock-hand-group');
  const hintEl = document.getElementById('hint-banner');
  const edgeAlertsEl = document.getElementById('edge-alerts');

  const mapsBtn = document.getElementById('btn-maps');
  const mapsBtnLabel = document.getElementById('btn-maps-label');
  const speedButtons = Array.from(document.querySelectorAll('.speed-btn'));
  const fitBtn = document.getElementById('btn-fit');
  const themeBtn = document.getElementById('btn-theme');
  const muteBtn = document.getElementById('btn-mute');
  const helpBtn = document.getElementById('btn-help');
  const helpModal = document.getElementById('help-modal');
  const helpCloseBtn = document.getElementById('btn-help-close');
  const helpSeedEl = document.getElementById('help-seed');
  const helpNewMapBtn = document.getElementById('btn-help-new-map');
  const helpSwitchMapBtn = document.getElementById('btn-help-switch-map');

  const gameOverModal = document.getElementById('gameover-modal');
  const continueEndlessBtn = document.getElementById('btn-continue-endless');
  const switchMapBtn = document.getElementById('btn-switch-map');
  const finalDaysEl = document.getElementById('final-days');
  const finalDelivEl = document.getElementById('final-deliveries');
  const finalGoodsEl = document.getElementById('final-goods');
  const finalGrownEl = document.getElementById('final-grown');
  const finalMapNameEl = document.getElementById('final-map-name');
  const finalBestEl = document.getElementById('final-best');
  const gameOverReasonEl = document.getElementById('gameover-reason');

  const draftModal = document.getElementById('draft-modal');
  const draftWeekEl = document.getElementById('draft-week-num');
  const draftPromptEl = document.getElementById('draft-prompt');
  const draftChoicesEl = document.getElementById('draft-choices');

  const mapSelectorModal = document.getElementById('map-selector-modal');
  const mapCards = Array.from(document.querySelectorAll('#map-selector-modal [data-map]'));
  const bestScoreMilanoEl = document.getElementById('best-score-milano');
  const bestScoreRandomEl = document.getElementById('best-score-random');
  const menuThemeBtn = document.getElementById('btn-menu-theme');
  const menuThemeIconEl = document.getElementById('btn-menu-theme-icon');
  const menuThemeLabelEl = document.getElementById('btn-menu-theme-label');
  const menuResumeBtn = document.getElementById('btn-menu-resume');

  const countEls = {
    express: document.getElementById('count-express'),
    freight: document.getElementById('count-freight'),
    car: document.getElementById('count-car'),
    bridge: document.getElementById('count-bridge'),
    doubleTrack: document.getElementById('count-doubleTrack'),
    tunnel: document.getElementById('count-tunnel'),
    interchange: document.getElementById('count-interchange'),
  };

  let activeDraft = null;
  let linePills = [];
  let renderedMapId = null;
  let hasActiveSession = state.phase !== 'menu';
  let phaseBeforeMenu = state.phase === 'menu' ? 'playing' : state.phase;
  const edgePillMap = new Map();

  function toggleTheme() {
    state.theme = state.theme === 'night' ? 'day' : 'night';
    document.documentElement.dataset.theme = state.theme;
    try {
      localStorage.setItem('minirail-theme', state.theme);
    } catch {
      // ignore storage errors
    }
    callbacks.onToggleTheme?.(state.theme);
    syncUI();
  }

  function openMapSelector(fromPhase) {
    phaseBeforeMenu = fromPhase || state.phase;
    if (state.phase === 'playing') {
      state.savedSpeedBeforeModal = state.speed || 1;
      state.speed = 0;
    }
    state.interaction.selectedTool = null;
    state.interaction.spotlightLineId = null;
    state.phase = 'menu';
    syncUI();
  }

  function resumeFromMenu() {
    if (!hasActiveSession || phaseBeforeMenu !== 'playing') return;
    if (typeof callbacks.onResumeFromMenu === 'function') {
      callbacks.onResumeFromMenu();
    } else {
      state.phase = 'playing';
      state.speed = Math.max(1, state.savedSpeedBeforeModal || 1);
    }
    syncUI();
  }

  function triggerNewMap(seedValue) {
    activeDraft = null;
    draftModal?.classList.add('hidden');
    hasActiveSession = true;
    phaseBeforeMenu = 'playing';
    if (typeof callbacks.onNewMap === 'function') {
      callbacks.onNewMap(seedValue, state.mapId);
    } else {
      callbacks.onRestart?.(seedValue);
    }
  }

  function renderDraftStep() {
    if (!activeDraft) return;
    draftChoicesEl.innerHTML = '';

    if (activeDraft.step === 1) {
      draftPromptEl.textContent = 'Choose a locomotive';
      DRAFT_LOCOS.forEach((loco) => {
        const wrap = document.createElement('div');
        wrap.className = 'draft-circle-item';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'draft-circle-btn';
        btn.dataset.choice = loco.id;
        btn.setAttribute('aria-label', loco.label);
        btn.innerHTML = loco.svg;

        const label = document.createElement('span');
        label.className = 'draft-circle-label';
        label.textContent = loco.label;

        btn.addEventListener('click', () => {
          if (!activeDraft || activeDraft.step !== 1) return;
          state.inventory[loco.id] += 1;
          audio.onDraftStep(1);
          activeDraft.step = 2;
          renderDraftStep();
          syncUI();
        });

        wrap.appendChild(btn);
        wrap.appendChild(label);
        draftChoicesEl.appendChild(wrap);
      });
    } else {
      draftPromptEl.textContent = 'Choose an upgrade';
      activeDraft.packs.forEach((pack) => {
        const wrap = document.createElement('div');
        wrap.className = 'draft-circle-item';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'draft-circle-btn';
        btn.dataset.choice = pack.id;
        btn.setAttribute('aria-label', pack.label);
        btn.innerHTML = pack.svg;

        const label = document.createElement('span');
        label.className = 'draft-circle-label';
        label.textContent = pack.label;

        btn.addEventListener('click', () => {
          if (!activeDraft || activeDraft.step !== 2) return;
          pack.apply();
          audio.onDraftStep(2);
          state.week += 1;
          state.phase = 'playing';
          state.speed = state.savedSpeedBeforeModal || 1;
          activeDraft = null;
          draftModal.classList.add('hidden');
          syncUI();
        });

        wrap.appendChild(btn);
        wrap.appendChild(label);
        draftChoicesEl.appendChild(wrap);
      });
    }
  }

  function openDraftModal() {
    activeDraft = {
      step: 1,
      packs: buildDraftPackPool(state),
    };
    draftWeekEl.textContent = String(state.week + 1);
    renderDraftStep();
    draftModal.classList.remove('hidden');
  }

  const clearLineBtn = document.getElementById('btn-clear-line');
  const topHudEl = document.getElementById('top-hud');
  const bottomDockEl = document.getElementById('bottom-dock');
  const scorePillEl = document.querySelector('.score-pill');

  if (scorePillEl) {
    scorePillEl.addEventListener('click', (e) => {
      e.stopPropagation();
      scorePillEl.classList.toggle('is-open');
    });
    window.addEventListener('pointerdown', (e) => {
      if (!scorePillEl.contains(e.target)) {
        scorePillEl.classList.remove('is-open');
      }
    });
  }

  clearLineBtn?.addEventListener('click', () => {
    const lineId = state.activeLineId;
    const maxUnlocked = Math.min(state.unlockedLines, getMaxLines(state));
    if (lineId >= maxUnlocked || !state.lines[lineId] || state.lines[lineId].stations.length === 0) return;
    clearLine(state, lineId);
    if (state.interaction.spotlightLineId === lineId) {
      state.interaction.spotlightLineId = null;
    }
    showHint(state, `${getLineName(state, lineId)} Line cleared`);
    syncUI();
  });

  function rebuildLinePills() {
    if (!dockLines) return;
    renderedMapId = state.mapId;
    dockLines.innerHTML = '';
    linePills = [];
    const maxLines = getMaxLines(state);

    for (let i = 0; i < maxLines; i++) {
      const code = getLineCode(state, i);
      const name = getLineName(state, i);
      const color = getLineColor(state, i);

      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'line-pill';
      if (code) {
        pill.classList.add('has-code');
        if (code.length >= 3) pill.classList.add('is-wide-code');
        const codeEl = document.createElement('span');
        codeEl.className = 'line-pill-code';
        codeEl.textContent = code;
        pill.appendChild(codeEl);
        pill.style.color = getContrastTextColor(color);
      }
      pill.style.backgroundColor = color;
      pill.title = `${name} Line (Right-click to clear)`;
      pill.setAttribute('aria-label', `${name} Line`);
      pill.dataset.lineId = String(i);

      let pillHoldTimer = null;
      let pillLongPressed = false;
      pill.addEventListener('pointerdown', (e) => {
        if (
          e.pointerType !== 'touch' ||
          i >= state.unlockedLines ||
          !state.lines[i] ||
          state.lines[i].stations.length === 0
        ) {
          return;
        }
        pillLongPressed = false;
        pillHoldTimer = setTimeout(() => {
          pillHoldTimer = null;
          pillLongPressed = true;
          clearLine(state, i);
          if (state.interaction.spotlightLineId === i) {
            state.interaction.spotlightLineId = null;
          }
          showHint(state, `${getLineName(state, i)} Line cleared`);
          syncUI();
        }, 480);
      });
      const cancelPillHold = () => {
        if (pillHoldTimer) {
          clearTimeout(pillHoldTimer);
          pillHoldTimer = null;
        }
      };
      pill.addEventListener('pointerup', cancelPillHold);
      pill.addEventListener('pointercancel', cancelPillHold);
      pill.addEventListener('pointerleave', () => {
        cancelPillHold();
        if (state.interaction.spotlightLineId === i) {
          state.interaction.spotlightLineId = null;
        }
      });
      pill.addEventListener('click', () => {
        if (pillLongPressed) {
          pillLongPressed = false;
          return;
        }
        if (i >= state.unlockedLines || i >= getMaxLines(state)) return;
        state.activeLineId = i;
        syncUI();
      });
      pill.addEventListener('pointerenter', () => {
        if (i < state.unlockedLines && state.lines[i] && state.lines[i].stations.length >= 2) {
          state.interaction.spotlightLineId = i;
        }
      });
      pill.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        if (i >= state.unlockedLines || !state.lines[i] || state.lines[i].stations.length === 0) return;
        clearLine(state, i);
        if (state.interaction.spotlightLineId === i) {
          state.interaction.spotlightLineId = null;
        }
        showHint(state, `${getLineName(state, i)} Line cleared`);
        syncUI();
      });
      dockLines.appendChild(pill);
      linePills.push(pill);
    }
  }

  rebuildLinePills();

  function setSpeed(spd) {
    if (state.phase !== 'playing') return;
    state.speed = spd;
    syncUI();
  }

  mapsBtn?.addEventListener('click', () => {
    if (state.phase === 'menu') return;
    openMapSelector(state.phase);
  });

  mapCards.forEach((card) => {
    card.addEventListener('click', () => {
      const mapId = card.dataset.map;
      if (!mapId) return;
      const newSeed = Math.floor(Math.random() * 0xffffffff);
      activeDraft = null;
      draftModal?.classList.add('hidden');
      helpModal?.classList.add('hidden');
      hasActiveSession = true;
      phaseBeforeMenu = 'playing';
      if (typeof callbacks.onSelectMap === 'function') {
        callbacks.onSelectMap(mapId, newSeed);
      } else if (typeof callbacks.onRestart === 'function') {
        state.mapId = mapId;
        callbacks.onRestart(newSeed);
      }
      syncUI();
    });
  });

  menuThemeBtn?.addEventListener('click', () => {
    toggleTheme();
  });

  menuResumeBtn?.addEventListener('click', () => {
    resumeFromMenu();
  });

  speedButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      setSpeed(Number(btn.dataset.speed));
    });
  });

  fitBtn?.addEventListener('click', () => {
    resetCameraToFit(state);
    callbacks.onResetView?.();
  });

  themeBtn?.addEventListener('click', () => {
    toggleTheme();
  });

  muteBtn.addEventListener('click', () => {
    state.muted = !state.muted;
    syncUI();
  });

  helpBtn.addEventListener('click', () => {
    helpModal.classList.remove('hidden');
  });
  helpCloseBtn.addEventListener('click', () => {
    helpModal.classList.add('hidden');
  });

  window.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      if (!e.repeat && state.phase === 'playing') {
        e.preventDefault();
        setSpeed(state.speed === 0 ? 1 : 0);
      }
    } else if (e.key === '1' && !e.altKey) {
      setSpeed(1);
    } else if (e.key === '2' && !e.altKey) {
      setSpeed(2);
    } else if ((e.key === '+' || e.key === '=') && state.phase === 'playing') {
      zoomCameraAtScreenPoint(
        state,
        state.viewport.width * 0.5,
        state.viewport.height * 0.5,
        1.18
      );
    } else if ((e.key === '-' || e.key === '_') && state.phase === 'playing') {
      zoomCameraAtScreenPoint(
        state,
        state.viewport.width * 0.5,
        state.viewport.height * 0.5,
        1 / 1.18
      );
    } else if ((e.key === 'f' || e.key === 'F' || e.key === '0') && state.phase === 'playing') {
      resetCameraToFit(state);
      callbacks.onResetView?.();
    } else if (e.key === 'n' || e.key === 'N') {
      toggleTheme();
    } else if (e.key === 'm' || e.key === 'M') {
      state.muted = !state.muted;
      syncUI();
    } else if (e.key === 'Escape') {
      if (helpModal && !helpModal.classList.contains('hidden')) {
        helpModal.classList.add('hidden');
      } else if (state.phase === 'menu' && hasActiveSession && phaseBeforeMenu === 'playing') {
        resumeFromMenu();
        return;
      }
      state.interaction.selectedTool = null;
      syncUI();
    }
  });

  continueEndlessBtn?.addEventListener('click', () => {
    continueEndlessMode(state);
    hasActiveSession = true;
    showHint(state, 'Endless Mode active — build without limits!');
    syncUI();
  });
  helpNewMapBtn?.addEventListener('click', () => {
    helpModal.classList.add('hidden');
    triggerNewMap(Math.floor(Math.random() * 0xffffffff));
  });
  helpSwitchMapBtn?.addEventListener('click', () => {
    helpModal.classList.add('hidden');
    openMapSelector(state.phase === 'gameover' ? 'gameover' : 'playing');
  });
  document.getElementById('btn-retry-seed')?.addEventListener('click', () => {
    activeDraft = null;
    draftModal.classList.add('hidden');
    hasActiveSession = true;
    phaseBeforeMenu = 'playing';
    callbacks.onRestart?.(state.seed);
  });
  document.getElementById('btn-new-map')?.addEventListener('click', () => {
    triggerNewMap(Math.floor(Math.random() * 0xffffffff));
  });
  switchMapBtn?.addEventListener('click', () => {
    openMapSelector('gameover');
  });

  function syncEdgeAlerts() {
    if (!edgeAlertsEl) return;
    const w = state.viewport.width || window.innerWidth;
    const h = state.viewport.height || window.innerHeight;
    const cx = w * 0.5;
    const cy = h * 0.5;

    const activeIds = new Set();

    if (state.phase === 'playing') {
      for (const st of state.stations) {
        if (st.pulse <= 0.1 && st.overflowTimer <= 0) continue;
        const scr = worldToScreen(state, st.x, st.y);
        if (scr.x >= 24 && scr.x <= w - 24 && scr.y >= 24 && scr.y <= h - 24) {
          continue;
        }

        activeIds.add(st.id);
        let pill = edgePillMap.get(st.id);
        if (!pill) {
          pill = document.createElement('button');
          pill.type = 'button';
          pill.className = 'edge-alert-pill';
          pill.innerHTML = `<span class="edge-alert-arrow">▶</span><span class="edge-alert-text"></span>`;
          pill.addEventListener('click', () => {
            state.camera.targetX = st.x;
            state.camera.targetY = st.y;
            state.camera.userControlled = true;
          });
          edgeAlertsEl.appendChild(pill);
          edgePillMap.set(st.id, pill);
        }

        const dx = scr.x - cx;
        const dy = scr.y - cy;
        const topPad = topHudEl ? Math.max(68, topHudEl.getBoundingClientRect().bottom + 14) : 68;
        const dockTop = bottomDockEl ? bottomDockEl.getBoundingClientRect().top : h - 72;
        const botPad = Math.max(86, h - dockTop + 14);
        const minX = 48;
        const maxX = Math.max(minX + 1, w - 48);
        const minY = topPad;
        const maxY = Math.max(minY + 1, h - botPad);

        let t = 1;
        if (dx > 0) t = Math.min(t, (maxX - cx) / dx);
        else if (dx < 0) t = Math.min(t, (minX - cx) / dx);
        if (dy > 0) t = Math.min(t, (maxY - cy) / dy);
        else if (dy < 0) t = Math.min(t, (minY - cy) / dy);

        const px = cx + dx * t;
        const py = cy + dy * t;
        const deg = (Math.atan2(dy, dx) * 180) / Math.PI;

        pill.style.left = `${px}px`;
        pill.style.top = `${py}px`;
        const isOverflow = st.overflowTimer > 0;
        pill.classList.toggle('is-overflow', isOverflow);
        pill.classList.toggle('is-spawn', !isOverflow);

        const arrowEl = pill.querySelector('.edge-alert-arrow');
        const textEl = pill.querySelector('.edge-alert-text');
        if (arrowEl) arrowEl.style.transform = `rotate(${deg}deg)`;
        if (textEl) textEl.textContent = isOverflow ? `${st.name} !` : st.name;
      }
    }

    for (const [id, pill] of edgePillMap.entries()) {
      if (!activeIds.has(id)) {
        pill.remove();
        edgePillMap.delete(id);
      }
    }
  }

  function syncUI() {
    if (document.documentElement.dataset.theme !== state.theme) {
      document.documentElement.dataset.theme = state.theme;
    }
    if (document.documentElement.dataset.phase !== state.phase) {
      document.documentElement.dataset.phase = state.phase;
    }
    if (state.phase === 'playing') {
      hasActiveSession = true;
    }

    if (renderedMapId !== state.mapId) {
      rebuildLinePills();
    }

    const maxLines = getMaxLines(state);
    const maxUnlocked = Math.min(state.unlockedLines, maxLines);
    if (state.activeLineId >= maxUnlocked) {
      state.activeLineId = 0;
    }

    const mapCfg = getMapConfig(state);
    if (mapsBtnLabel) {
      mapsBtnLabel.textContent = state.mapId === 'random' ? 'Valley' : mapCfg.name;
    }

    scoreEl.textContent = String(state.deliveriesTotal);
    goodsEl.textContent = String(state.deliveriesGoods ?? 0);
    citiesEl.textContent = String(
      state.stations.filter((s) => s.kind === 'settlement' && s.tier === 3).length
    );

    const dayIdx = ((state.day - 1) % CONFIG.DAY_NAMES.length + CONFIG.DAY_NAMES.length) % CONFIG.DAY_NAMES.length;
    weekdayEl.textContent = `W${state.week} · ${CONFIG.DAY_NAMES[dayIdx]}`;
    if (endlessPillEl) {
      endlessPillEl.classList.toggle('hidden', !state.endlessMode);
    }
    if (helpSeedEl) {
      helpSeedEl.textContent = String(state.seed ?? '-');
    }

    if (clockHandEl) {
      clockHandEl.setAttribute('transform', `rotate(${(state.dayProgress * 360).toFixed(1)} 18 18)`);
    }

    speedButtons.forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.speed) === state.speed);
    });

    if (themeBtn) {
      themeBtn.textContent = state.theme === 'night' ? '☀' : '☾';
    }
    if (menuThemeIconEl) {
      menuThemeIconEl.textContent = state.theme === 'night' ? '☀' : '☾';
    }
    if (menuThemeLabelEl) {
      menuThemeLabelEl.textContent = state.theme === 'night' ? 'Day Mode' : 'Night Mode';
    }
    muteBtn.textContent = state.muted ? '🔇' : '🔊';

    linePills.forEach((pill, i) => {
      const line = state.lines[i];
      const unlocked = i < maxUnlocked;
      const inUse = Boolean(line && line.stations.length >= 2);
      const color = getLineColor(state, i);
      pill.style.backgroundColor = color;
      if (pill.classList.contains('has-code')) {
        pill.style.color = getContrastTextColor(color);
      }
      pill.classList.toggle('locked', !unlocked);
      pill.classList.toggle('in-use', inUse);
      pill.classList.toggle('active', i === state.activeLineId);
    });

    if (clearLineBtn) {
      const activeLine = state.lines[state.activeLineId];
      const canClear = Boolean(
        (state.device?.isMobile || state.device?.isTouch) &&
          activeLine &&
          activeLine.stations.length >= 2
      );
      clearLineBtn.classList.toggle('is-hidden', !canClear);
    }

    for (const [key, el] of Object.entries(countEls)) {
      if (!el) continue;
      const val = state.inventory[key] ?? 0;
      el.textContent = String(val);
      const tokenEl = el.closest('.dock-token');
      if (tokenEl) {
        tokenEl.classList.toggle('empty', val <= 0);
        tokenEl.classList.toggle('selected-tool', state.interaction.selectedTool === key);
        if (key === 'interchange') {
          tokenEl.classList.toggle('is-hidden', val <= 0);
        }
      }
    }

    if (state.interaction.hintText) {
      hintEl.textContent = state.interaction.hintText;
      hintEl.classList.remove('hidden');
    } else {
      hintEl.classList.add('hidden');
    }

    syncEdgeAlerts();

    if (state.phase === 'menu') {
      const scores = loadHighScores();
      const milanoBest = Math.max(
        scores.milano || 0,
        state.mapId === 'milano' ? Math.max(state.bestScore || 0, state.deliveriesTotal || 0) : 0
      );
      const randomBest = Math.max(
        scores.random || 0,
        state.mapId === 'random' ? Math.max(state.bestScore || 0, state.deliveriesTotal || 0) : 0
      );
      if (bestScoreMilanoEl) bestScoreMilanoEl.textContent = String(milanoBest);
      if (bestScoreRandomEl) bestScoreRandomEl.textContent = String(randomBest);
      mapCards.forEach((card) => {
        card.classList.toggle('is-current-map', hasActiveSession && card.dataset.map === state.mapId);
      });
      if (menuResumeBtn) {
        const canResume = hasActiveSession && phaseBeforeMenu === 'playing';
        menuResumeBtn.classList.toggle('hidden', !canResume);
      }
      mapSelectorModal?.classList.remove('hidden');
    } else {
      mapSelectorModal?.classList.add('hidden');
    }

    if (state.phase === 'draft' && !activeDraft) {
      openDraftModal();
    } else if (state.phase !== 'draft') {
      activeDraft = null;
      draftModal.classList.add('hidden');
    }

    if (state.phase === 'gameover') {
      const scores = saveHighScore(state.mapId, state.deliveriesTotal);
      const best = Math.max(scores[state.mapId] || 0, state.bestScore || 0, state.deliveriesTotal || 0);
      state.bestScore = best;
      finalDaysEl.textContent = String(state.day);
      finalDelivEl.textContent = String(state.deliveriesTotal);
      finalGoodsEl.textContent = String(state.deliveriesGoods ?? 0);
      finalGrownEl.textContent = String(state.citiesGrown ?? 0);
      if (finalMapNameEl) finalMapNameEl.textContent = mapCfg.name;
      if (finalBestEl) finalBestEl.textContent = String(best);
      gameOverReasonEl.textContent = state.gameOverReason || 'Network overcrowded.';
      gameOverModal.classList.remove('hidden');
    } else {
      gameOverModal.classList.add('hidden');
    }
  }

  syncUI();
  return {
    syncUI,
    hooks: {
      onDelivery: (kind) => audio.onDelivery(kind),
      onStationSpawn: () => audio.onStationSpawn(),
      onAirportFlight: (st) => audio.onAirportFlight(st),
      onVenueEvent: (st) => audio.onVenueEvent(st),
      onCityGrow: () => audio.onCityGrow(),
      onLineStep: () => audio.onLineStep(),
      onOverflowTick: (st, frac) => audio.onOverflowTick(st, frac),
      onWeekEnd: () => {
        audio.onWeekEnd();
        syncUI();
      },
      onGameOver: () => {
        audio.onGameOver();
        syncUI();
      },
    },
  };
}
