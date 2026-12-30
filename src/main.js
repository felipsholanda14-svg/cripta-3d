import './style.css';
import {
  createIcons,
  Flame,
  Shield,
  Sword,
  Swords,
  Crown,
  KeyRound,
  Compass,
  Volume2,
  VolumeX,
  HelpCircle,
  Pause,
  Smartphone,
  Gamepad2,
  Sparkles,
  Heart,
  Gem,
  Skull,
  ArrowUp,
  Wind,
  Trophy,
  Shuffle,
  ChevronRight,
  RotateCcw,
  Play,
} from 'lucide';
import { Game } from './game/Game.js';
import { HOUSES, SKILL_1_LEVEL, SKILL_2_LEVEL } from './game/progression.js';

const LUCIDE_ICONS = {
  Flame,
  Shield,
  Sword,
  Swords,
  Crown,
  KeyRound,
  Compass,
  Volume2,
  VolumeX,
  HelpCircle,
  Pause,
  Smartphone,
  Gamepad2,
  Sparkles,
  Heart,
  Gem,
  Skull,
  ArrowUp,
  Wind,
  Trophy,
  Shuffle,
  ChevronRight,
  RotateCcw,
  Play,
};

function renderIcons(root = document) {
  createIcons({ icons: LUCIDE_ICONS, root });
}

const BEST_SCORE_KEY = 'cripta_das_brasas_best_score';

const els = {
  container: document.getElementById('game-container'),
  damageFlash: document.getElementById('damage-flash'),
  popupLayer: document.getElementById('popup-layer'),
  reticleDot: document.getElementById('reticle-dot'),
  hud: document.getElementById('hud'),
  houseIcon: document.getElementById('hud-house-icon'),
  charTitle: document.getElementById('hud-char-title'),
  charLevel: document.getElementById('hud-char-level'),
  xpFill: document.getElementById('hud-xp-fill'),
  xpText: document.getElementById('hud-xp-text'),
  hearts: document.getElementById('hud-hearts'),
  dashFill: document.getElementById('hud-dash-fill'),
  shieldFill: document.getElementById('hud-shield-fill'),
  shieldBadge: document.getElementById('hud-shield-badge'),
  comboBadge: document.getElementById('hud-combo-badge'),
  score: document.getElementById('hud-score'),
  gems: document.getElementById('hud-gems'),
  keys: document.getElementById('hud-keys'),
  levelName: document.getElementById('hud-level-name'),
  levelSub: document.getElementById('hud-level-sub'),
  bossHud: document.getElementById('boss-hud'),
  bossHpFill: document.getElementById('boss-hp-fill'),
  toast: document.getElementById('toast-banner'),
  controlsHint: document.getElementById('controls-hint'),

  skill1Slot: document.getElementById('skill-1-slot'),
  skill1Lock: document.getElementById('skill-1-lock'),
  skill1Cd: document.getElementById('skill-1-cd'),
  skill2Slot: document.getElementById('skill-2-slot'),
  skill2Lock: document.getElementById('skill-2-lock'),
  skill2Cd: document.getElementById('skill-2-cd'),

  loginKnightName: document.getElementById('login-knight-name'),
  houseButtons: document.querySelectorAll('.house-btn'),
  dynastyPreview: document.getElementById('login-dynasty-preview'),
  showcaseKnightName: document.getElementById('showcase-knight-name'),
  showcaseKnightTitle: document.getElementById('showcase-knight-title'),

  menuCharLevel: document.getElementById('menu-char-level'),
  menuCharXp: document.getElementById('menu-char-xp'),
  menuXpFill: document.getElementById('menu-xp-fill'),
  menuTopLvl: document.getElementById('menu-top-lvl'),
  menuTabBtns: document.querySelectorAll('.menu-tab-btn'),
  menuTabPanes: document.querySelectorAll('.menu-tab-pane'),
  menuEmberCanvas: document.getElementById('menu-ember-canvas'),
  menuSkill1: document.getElementById('menu-skill-1'),
  menuSkill1Txt: document.getElementById('menu-skill-1-txt'),
  menuSkill2: document.getElementById('menu-skill-2'),
  menuSkill2Txt: document.getElementById('menu-skill-2-txt'),
  gamepadBadgeText: document.getElementById('gamepad-badge-text'),
  menuSoundLabel: document.getElementById('menu-sound-label'),

  btnPause: document.getElementById('btn-pause'),
  btnMute: document.getElementById('btn-mute'),
  btnHelp: document.getElementById('btn-help'),
  btnTouchToggle: document.getElementById('btn-touch-toggle'),
  minimapCanvas: document.getElementById('minimap-canvas'),
  gamepadBadge: document.getElementById('gamepad-badge'),
  touchControls: document.getElementById('touch-controls'),
  touchCamZone: document.getElementById('touch-cam-zone'),
  touchJoyZone: document.getElementById('touch-joy-zone'),
  touchJoyKnob: document.getElementById('touch-joy-knob'),
  touchBtnJump: document.getElementById('touch-btn-jump'),
  touchBtnAttack: document.getElementById('touch-btn-attack'),
  touchBtnShield: document.getElementById('touch-btn-shield'),
  touchBtnDash: document.getElementById('touch-btn-dash'),
  touchBtnS1: document.getElementById('touch-btn-s1'),
  touchBtnS2: document.getElementById('touch-btn-s2'),
  touchS1Label: document.getElementById('touch-s1-label'),
  touchS2Label: document.getElementById('touch-s2-label'),

  screenMenu: document.getElementById('screen-menu'),
  screenPause: document.getElementById('screen-pause'),
  screenLevelComplete: document.getElementById('screen-level-complete'),
  screenGameOver: document.getElementById('screen-gameover'),
  screenVictory: document.getElementById('screen-victory'),

  btnPlay: document.getElementById('btn-play'),
  btnMenuSound: document.getElementById('btn-menu-sound'),
  bestScoreDisplay: document.getElementById('best-score-display'),
  levelButtons: document.querySelectorAll('.btn-level'),

  btnResume: document.getElementById('btn-resume'),
  btnRestartLevel: document.getElementById('btn-restart-level'),
  btnBackMenu: document.getElementById('btn-back-menu'),

  lcTitle: document.getElementById('lc-title'),
  lcStats: document.getElementById('lc-stats'),
  btnNextLevel: document.getElementById('btn-next-level'),

  goReason: document.getElementById('go-reason'),
  btnRetryCheckpoint: document.getElementById('btn-retry-checkpoint'),
  btnRestartFull: document.getElementById('btn-restart-full'),
  btnGoMenu: document.getElementById('btn-go-menu'),

  vicSubtitle: document.getElementById('vic-subtitle'),
  vicStats: document.getElementById('vic-stats'),
  btnPlayAgain: document.getElementById('btn-play-again'),
  btnVicMenu: document.getElementById('btn-vic-menu'),
};

let bestScore = Number(localStorage.getItem(BEST_SCORE_KEY) || 0);
let toastTimeout = null;
let lastRenderedMaxHp = 0;

function updateBestScore(score) {
  if (score > bestScore) {
    bestScore = score;
    localStorage.setItem(BEST_SCORE_KEY, String(bestScore));
  }
  els.bestScoreDisplay.textContent = `Recorde: ${bestScore.toLocaleString('pt-BR')} pts`;
}
updateBestScore(bestScore);

function hideAllScreens() {
  els.screenMenu.classList.add('hidden');
  els.screenPause.classList.add('hidden');
  els.screenLevelComplete.classList.add('hidden');
  els.screenGameOver.classList.add('hidden');
  els.screenVictory.classList.add('hidden');
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.remove('hidden');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 2800);
}

function spawnPopup(x, y, text, variant = 'gold') {
  const el = document.createElement('div');
  el.className = `float-popup ${variant}`;
  el.style.left = `${Math.round(x)}px`;
  el.style.top = `${Math.round(y)}px`;
  el.textContent = text;
  els.popupLayer.appendChild(el);
  setTimeout(() => {
    el.remove();
  }, 850);
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

function renderHearts(hp, maxHp) {
  if (lastRenderedMaxHp !== maxHp) {
    els.hearts.innerHTML = '';
    for (let i = 0; i < maxHp; i++) {
      const span = document.createElement('span');
      span.className = 'heart';
      span.innerHTML = '<i data-lucide="heart"></i>';
      els.hearts.appendChild(span);
    }
    renderIcons(els.hearts);
    lastRenderedMaxHp = maxHp;
  }
  const children = els.hearts.children;
  for (let i = 0; i < children.length; i++) {
    children[i].classList.toggle('empty', i >= hp);
  }
  els.hearts.classList.toggle('low-hp', hp > 0 && hp <= 1 && maxHp > 1);
}

function syncMuteUI(muted) {
  els.btnMute.innerHTML = `<i data-lucide="${muted ? 'volume-x' : 'volume-2'}" class="ico-xs"></i>`;
  renderIcons(els.btnMute);
  if (els.menuSoundLabel) {
    els.menuSoundLabel.textContent = muted ? 'Som: Desligado' : 'Som: Ligado';
  }
  const menuIco = els.btnMenuSound?.querySelector('svg, i');
  if (els.btnMenuSound) {
    els.btnMenuSound.innerHTML = `<i data-lucide="${muted ? 'volume-x' : 'volume-2'}" class="ico-xs"></i><span id="menu-sound-label">${muted ? 'Som: Desligado' : 'Som: Ligado'}</span>`;
    els.menuSoundLabel = document.getElementById('menu-sound-label');
    renderIcons(els.btnMenuSound);
  }
}

function syncProfileUI(prog) {
  const house = prog.getHouse();
  const glowMap = {
    flame: 'rgba(255, 138, 56, 0.34)',
    wolf: 'rgba(92, 224, 255, 0.34)',
    crown: 'rgba(245, 204, 102, 0.34)',
  };
  const iconMap = {
    flame: 'flame',
    wolf: 'shield',
    crown: 'crown',
  };
  document.documentElement.style.setProperty('--house-accent', house.accent);
  document.documentElement.style.setProperty('--house-glow', glowMap[house.id] || glowMap.flame);
  if (document.activeElement !== els.loginKnightName) {
    els.loginKnightName.value = prog.knightName;
  }
  els.houseButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.house === prog.houseId);
  });
  els.dynastyPreview.textContent = `${prog.knightName} • ${house.title}`;
  els.charTitle.textContent = prog.knightName.toUpperCase();
  const vitalsId = els.charTitle?.parentElement;
  if (vitalsId) {
    const oldIco = vitalsId.querySelector('svg, i');
    if (oldIco) {
      const nextI = document.createElement('i');
      nextI.dataset.lucide = iconMap[house.id] || 'flame';
      nextI.className = 'ico-sm accent-ico';
      oldIco.replaceWith(nextI);
      renderIcons(vitalsId);
    }
  }
  if (els.showcaseKnightName) {
    els.showcaseKnightName.textContent = prog.knightName.toUpperCase();
  }
  if (els.showcaseKnightTitle) {
    els.showcaseKnightTitle.textContent = house.title;
  }
  game.syncHouseVisuals();
}

function syncMenuProgression(prog) {
  syncProfileUI(prog);
  const nextXp = prog.getNextLevelXp();
  const pct = Math.min(100, Math.round((prog.xp / nextXp) * 100));
  els.menuCharLevel.textContent = `Cavaleiro Nível ${prog.level}`;
  if (els.menuTopLvl) {
    els.menuTopLvl.textContent = `Nível ${prog.level}`;
  }
  els.menuCharXp.textContent = `${prog.xp} / ${nextXp} XP`;
  els.menuXpFill.style.width = `${pct}%`;

  const s1 = prog.isSkill1Unlocked();
  const s2 = prog.isSkill2Unlocked();
  els.menuSkill1.classList.toggle('locked', !s1);
  if (els.menuSkill1Txt) {
    els.menuSkill1Txt.textContent = s1 ? '[1] Giro Cortante (Liberado)' : `[1] Giro Cortante (Nv ${SKILL_1_LEVEL})`;
  }
  els.menuSkill2.classList.toggle('locked', !s2);
  if (els.menuSkill2Txt) {
    els.menuSkill2Txt.textContent = s2 ? '[2] Impacto Meteoro (Liberado)' : `[2] Impacto Meteoro (Nv ${SKILL_2_LEVEL})`;
  }
}

function updateSkillSlot(slotEl, lockEl, cdEl, unlocked, cooldown) {
  slotEl.classList.toggle('locked', !unlocked);
  lockEl.classList.toggle('hidden', unlocked);
  if (!unlocked) {
    cdEl.classList.add('hidden');
    slotEl.classList.remove('cooldown');
    return;
  }
  if (cooldown > 0.05) {
    cdEl.classList.remove('hidden');
    cdEl.textContent = `${cooldown.toFixed(1)}s`;
    slotEl.classList.add('cooldown');
  } else {
    cdEl.classList.add('hidden');
    slotEl.classList.remove('cooldown');
  }
}

function updateTouchSkillBtn(btnEl, labelEl, unlocked, cooldown, reqLevel, readyText) {
  if (!btnEl || !labelEl) return;
  if (!unlocked) {
    btnEl.classList.add('locked');
    labelEl.textContent = `Nv${reqLevel}`;
  } else if (cooldown > 0.05) {
    btnEl.classList.add('locked');
    labelEl.textContent = `${Math.ceil(cooldown)}s`;
  } else {
    btnEl.classList.remove('locked');
    labelEl.textContent = readyText;
  }
}

const MINIMAP_THEME_COLORS = {
  blue: '#57e0ff',
  violet: '#b882ff',
  emerald: '#56e89e',
  ember: '#ff8a45',
  boss: '#ff4b5e',
};

function drawMinimap(mm) {
  const canvas = els.minimapCanvas;
  if (!canvas || !mm) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w * 0.5;
  const cy = h * 0.5;
  const radius = cx - 4;
  const scale = 2.65;
  const sinY = Math.sin(mm.camYaw);
  const cosY = Math.cos(mm.camYaw);
  const accent = MINIMAP_THEME_COLORS[mm.theme] || '#57e0ff';

  const toRadar = (wx, wz) => {
    const dx = wx - mm.playerX;
    const dz = wz - mm.playerZ;
    const localRight = -dx * cosY + dz * sinY;
    const localFwd = dx * sinY + dz * cosY;
    return {
      x: cx + localRight * scale,
      y: cy - localFwd * scale,
    };
  };

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();

  // Radar rings, compass degree ticks & crosshairs
  ctx.strokeStyle = 'rgba(216, 174, 94, 0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.45, 0, Math.PI * 2);
  ctx.arc(cx, cy, radius * 0.84, 0, Math.PI * 2);
  ctx.moveTo(cx, cy - radius);
  ctx.lineTo(cx, cy + radius);
  ctx.moveTo(cx - radius, cy);
  ctx.lineTo(cx + radius, cy);
  ctx.stroke();

  for (let t = 0; t < 16; t++) {
    const a = (t / 16) * Math.PI * 2;
    const innerR = t % 4 === 0 ? radius - 6 : radius - 3;
    ctx.strokeStyle = t % 4 === 0 ? 'rgba(244, 204, 118, 0.42)' : 'rgba(244, 204, 118, 0.18)';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * innerR, cy + Math.sin(a) * innerR);
    ctx.lineTo(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius);
    ctx.stroke();
  }

  // Platforms projected as oriented footprints
  for (const p of mm.platforms) {
    const hw = (p.w || 2) * 0.5;
    const hd = (p.d || 3) * 0.5;
    const c1 = toRadar(p.x - hw, p.z - hd);
    const c2 = toRadar(p.x + hw, p.z - hd);
    const c3 = toRadar(p.x + hw, p.z + hd);
    const c4 = toRadar(p.x - hw, p.z + hd);

    ctx.beginPath();
    ctx.moveTo(c1.x, c1.y);
    ctx.lineTo(c2.x, c2.y);
    ctx.lineTo(c3.x, c3.y);
    ctx.lineTo(c4.x, c4.y);
    ctx.closePath();

    if (p.type === 'crumble') ctx.fillStyle = 'rgba(255, 118, 66, 0.52)';
    else if (p.type === 'moving') ctx.fillStyle = 'rgba(87, 224, 255, 0.46)';
    else if (p.type === 'wood') ctx.fillStyle = 'rgba(182, 134, 82, 0.56)';
    else ctx.fillStyle = 'rgba(164, 176, 204, 0.4)';
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 240, 200, 0.24)';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }

  // Checkpoints
  for (const cp of mm.checkpoints) {
    const pt = toRadar(cp.x, cp.z);
    ctx.fillStyle = cp.lit ? '#57e0ff' : 'rgba(160, 175, 195, 0.65)';
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y - 3.6);
    ctx.lineTo(pt.x + 3.6, pt.y);
    ctx.lineTo(pt.x, pt.y + 3.6);
    ctx.lineTo(pt.x - 3.6, pt.y);
    ctx.closePath();
    ctx.fill();
  }

  // Chests
  for (const ch of mm.chests) {
    const pt = toRadar(ch.x, ch.z);
    ctx.fillStyle = '#ffd24c';
    ctx.fillRect(pt.x - 2.5, pt.y - 2.5, 5, 5);
  }

  // Enemies & Boss
  for (const e of mm.enemies) {
    const pt = toRadar(e.x, e.z);
    ctx.fillStyle = e.isBoss ? '#ff384d' : '#ff6978';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, e.isBoss ? 5 : 2.8, 0, Math.PI * 2);
    ctx.fill();
    if (e.isBoss) {
      ctx.strokeStyle = '#ffbf69';
      ctx.lineWidth = 1.3;
      ctx.stroke();
    }
  }

  // Uncollected Runic Keys (in-range)
  for (const k of mm.keys) {
    const pt = toRadar(k.x, k.z);
    ctx.fillStyle = '#57e0ff';
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // Portal Gate (in-range)
  if (mm.gate) {
    const gpt = toRadar(mm.gate.x, mm.gate.z);
    ctx.fillStyle = mm.gate.unlocked ? 'rgba(86, 255, 168, 0.25)' : 'rgba(244, 204, 118, 0.15)';
    ctx.beginPath();
    ctx.arc(gpt.x, gpt.y, 7.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = mm.gate.unlocked ? '#56ffa8' : '#f4cc76';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gpt.x, gpt.y, 5.2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Forward field-of-view cone + Player Arrow at center
  ctx.fillStyle = 'rgba(255, 224, 130, 0.08)';
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx - 20, cy - 36);
  ctx.lineTo(cx + 20, cy - 36);
  ctx.closePath();
  ctx.fill();

  const pRight = -mm.dirX * cosY + mm.dirZ * sinY;
  const pFwd = mm.dirX * sinY + mm.dirZ * cosY;
  const angle = Math.atan2(pRight, pFwd);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.fillStyle = '#ffe28a';
  ctx.strokeStyle = '#18131d';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(0, -6.2);
  ctx.lineTo(4.4, 4.6);
  ctx.lineTo(0, 2.2);
  ctx.lineTo(-4.4, 4.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  ctx.restore();

  // Outer compass rim & out-of-range directional objective beacons
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.2;
  ctx.globalAlpha = 0.35;
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  const drawRimBeacon = (wx, wz, color, size) => {
    const pt = toRadar(wx, wz);
    const ox = pt.x - cx;
    const oy = pt.y - cy;
    const dist = Math.hypot(ox, oy);
    if (dist <= radius - 5) return;
    const bx = cx + (ox / dist) * (radius - 4);
    const by = cy + (oy / dist) * (radius - 4);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(bx, by, size, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#09080f';
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  for (const k of mm.keys) {
    drawRimBeacon(k.x, k.z, '#57e0ff', 4.2);
  }
  if (mm.gate) {
    drawRimBeacon(mm.gate.x, mm.gate.z, mm.gate.unlocked ? '#56ffa8' : '#f4cc76', 4.5);
  }
}

const game = new Game(els.container, {
  onStateChange(state) {
    hideAllScreens();
    if (state === 'MENU') {
      els.hud.classList.add('hidden');
      els.screenMenu.classList.remove('hidden');
      updateBestScore(0);
      syncMenuProgression(game.progression);
renderIcons();

// Login Tab Switcher
els.menuTabBtns.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const targetId = `tab-pane-${btn.dataset.tab}`;
    els.menuTabBtns.forEach((b) => b.classList.toggle('active', b === btn));
    els.menuTabPanes.forEach((pane) => pane.classList.toggle('active', pane.id === targetId));
  });
});

// Cinematic rising golden embers on Login Screen (auto-pauses in-game)
(function initMenuEmbers() {
  const canvas = els.menuEmberCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const embers = Array.from({ length: 42 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.0 + Math.random() * 2.2,
    vy: 0.045 + Math.random() * 0.085,
    vx: (Math.random() - 0.5) * 0.02,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.25 + Math.random() * 0.55,
  }));

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  let last = performance.now();
  const tickEmbers = (now) => {
    const dt = Math.min(0.05, (now - last) * 0.001);
    last = now;
    if (game.state === 'MENU') {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--house-accent').trim() || '#ff9642';
      for (const em of embers) {
        em.y -= em.vy * dt;
        em.x += (em.vx + Math.sin(now * 0.0015 + em.phase) * 0.012) * dt;
        if (em.y < -0.04) {
          em.y = 1.04;
          em.x = Math.random();
        }
        const px = em.x * canvas.width;
        const py = em.y * canvas.height;
        const fade = Math.min(1, em.y * 2.2) * (1 - Math.max(0, em.y - 0.85) * 3);
        ctx.globalAlpha = Math.max(0, em.alpha * fade);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(px, py, em.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(tickEmbers);
  };
  requestAnimationFrame(tickEmbers);
})();
    } else if (state === 'PLAYING') {
      els.hud.classList.remove('hidden');
    } else if (state === 'PAUSED') {
      els.hud.classList.remove('hidden');
      els.screenPause.classList.remove('hidden');
    }
    syncTouchControls();
  },

  onGamepadChange(connected, padName) {
    if (!els.gamepadBadge) return;
    els.gamepadBadge.classList.toggle('hidden', !connected);
    if (connected && els.gamepadBadgeText) {
      const isPs = /dualsense|dualshock|sony|wireless controller|054c/i.test(padName || '');
      els.gamepadBadgeText.textContent = isPs ? 'PlayStation Ativo' : 'Controle Ativo';
    }
  },

  onProgressionChanged(prog) {
    syncMenuProgression(prog);
  },

  onHudUpdate(data) {
    renderHearts(data.hp, data.maxHp);
    els.charLevel.textContent = `NV ${data.charLevel}`;
    const xpPct = Math.min(100, Math.round((data.charXp / Math.max(1, data.charNextXp)) * 100));
    els.xpFill.style.width = `${xpPct}%`;
    els.xpText.textContent = `${data.charXp} / ${data.charNextXp} XP`;

    updateSkillSlot(els.skill1Slot, els.skill1Lock, els.skill1Cd, data.skill1Unlocked, data.skill1Cooldown);
    updateSkillSlot(els.skill2Slot, els.skill2Lock, els.skill2Cd, data.skill2Unlocked, data.skill2Cooldown);
    updateTouchSkillBtn(els.touchBtnS1, els.touchS1Label, data.skill1Unlocked, data.skill1Cooldown, SKILL_1_LEVEL, 'GIRO');
    updateTouchSkillBtn(els.touchBtnS2, els.touchS2Label, data.skill2Unlocked, data.skill2Cooldown, SKILL_2_LEVEL, 'METEORO');
    drawMinimap(data.minimap);

    els.dashFill.style.width = `${Math.round(Math.max(0, Math.min(1, data.dashRatio)) * 100)}%`;
    els.shieldFill.style.width = `${Math.round(Math.max(0, Math.min(1, data.shieldRatio ?? 1)) * 100)}%`;
    els.shieldFill.classList.toggle('broken', Boolean(data.shieldBroken));
    els.shieldFill.classList.toggle('parry', Boolean(data.parryReady && !data.shieldBroken));
    els.shieldBadge.classList.toggle('hidden', !data.isBlocking);
    if (data.shieldBroken) {
      els.shieldBadge.classList.remove('hidden');
      els.shieldBadge.textContent = 'GUARDA QUEBRADA';
    } else if (data.parryReady) {
      els.shieldBadge.textContent = 'PARRY!';
    } else {
      els.shieldBadge.textContent = 'ÉGIDE ATIVA';
    }
    if (data.comboStep > 0) {
      els.comboBadge.classList.remove('hidden');
      els.comboBadge.textContent = data.comboStep === 3 ? 'GOLPE PESADO 3/3' : `COMBO ${data.comboStep}/3`;
    } else {
      els.comboBadge.classList.add('hidden');
    }

    els.score.textContent = String(data.score);
    els.gems.textContent = String(data.gems);
    els.keys.textContent = data.isArena
      ? `Onda ${data.arenaWave}`
      : data.keysRequired > 0
        ? `${data.keys} / ${data.keysRequired}`
        : 'Livre';
    els.levelName.textContent = data.levelName;
    els.levelSub.textContent = data.levelSub;

    if (data.bossActive) {
      els.bossHud.classList.remove('hidden');
      els.bossHpFill.style.width = `${Math.max(0, (data.bossHp / data.bossMaxHp) * 100)}%`;
    } else {
      els.bossHud.classList.add('hidden');
    }
  },

  onLevelComplete(info) {
    hideAllScreens();
    updateBestScore(info.score);
    els.lcTitle.textContent = `${info.levelName} Concluída!`;
    els.lcStats.innerHTML = `
      <div class="stat-row"><span>Pontuação</span><strong>${info.score} pts</strong></div>
      <div class="stat-row"><span>Bônus de Tempo</span><strong>+${info.timeBonus} pts</strong></div>
      <div class="stat-row"><span>Gemas Rubis</span><strong>${info.gems}</strong></div>
      <div class="stat-row"><span>Tempo da Fase</span><strong>${formatTime(info.time)}</strong></div>
    `;
    els.screenLevelComplete.classList.remove('hidden');
  },

  onGameOver(info) {
    hideAllScreens();
    updateBestScore(info.score);
    els.goReason.textContent = info.reason;
    els.screenGameOver.classList.remove('hidden');
  },

  onVictory(info) {
    hideAllScreens();
    updateBestScore(info.score);
    const house = game.progression.getHouse();
    els.vicSubtitle.textContent = `${game.progression.knightName} (${house.name}) conquistou a Chama Eterna!`;
    els.vicStats.innerHTML = `
      <div class="stat-row"><span>Pontuação Final</span><strong>${info.score} pts</strong></div>
      <div class="stat-row"><span>Gemas Coletadas</span><strong>${info.gems}</strong></div>
      <div class="stat-row"><span>Inimigos Derrotados</span><strong>${info.enemies}</strong></div>
      <div class="stat-row"><span>Tempo Total</span><strong>${formatTime(info.time)}</strong></div>
    `;
    els.screenVictory.classList.remove('hidden');
  },

  onMuteChanged: syncMuteUI,

  onToggleHelp() {
    els.controlsHint.classList.toggle('hidden');
  },

  onDamageFlash() {
    if (!els.damageFlash) return;
    els.damageFlash.classList.add('flash');
    clearTimeout(els.damageFlash._t);
    els.damageFlash._t = setTimeout(() => {
      els.damageFlash.classList.remove('flash');
    }, 180);
  },

  showToast,
  spawnPopup,
});

syncMenuProgression(game.progression);
renderIcons();

// Login Tab Switcher
els.menuTabBtns.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const targetId = `tab-pane-${btn.dataset.tab}`;
    els.menuTabBtns.forEach((b) => b.classList.toggle('active', b === btn));
    els.menuTabPanes.forEach((pane) => pane.classList.toggle('active', pane.id === targetId));
  });
});

// Cinematic rising golden embers on Login Screen (auto-pauses in-game)
(function initMenuEmbers() {
  const canvas = els.menuEmberCanvas;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const embers = Array.from({ length: 42 }, () => ({
    x: Math.random(),
    y: Math.random(),
    r: 1.0 + Math.random() * 2.2,
    vy: 0.045 + Math.random() * 0.085,
    vx: (Math.random() - 0.5) * 0.02,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.25 + Math.random() * 0.55,
  }));

  const resize = () => {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  };
  resize();
  window.addEventListener('resize', resize);

  let last = performance.now();
  const tickEmbers = (now) => {
    const dt = Math.min(0.05, (now - last) * 0.001);
    last = now;
    if (game.state === 'MENU') {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const accent = getComputedStyle(document.documentElement).getPropertyValue('--house-accent').trim() || '#ff9642';
      for (const em of embers) {
        em.y -= em.vy * dt;
        em.x += (em.vx + Math.sin(now * 0.0015 + em.phase) * 0.012) * dt;
        if (em.y < -0.04) {
          em.y = 1.04;
          em.x = Math.random();
        }
        const px = em.x * canvas.width;
        const py = em.y * canvas.height;
        const fade = Math.min(1, em.y * 2.2) * (1 - Math.max(0, em.y - 0.85) * 3);
        ctx.globalAlpha = Math.max(0, em.alpha * fade);
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(px, py, em.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    requestAnimationFrame(tickEmbers);
  };
  requestAnimationFrame(tickEmbers);
})();

let touchEnabled = game.platformInput.isTouchDevice;

function syncTouchControls() {
  const showTouch = touchEnabled && game.state === 'PLAYING';
  els.touchControls?.classList.toggle('hidden', !showTouch);
  els.btnTouchToggle?.classList.toggle('active', touchEnabled);
  document.body.classList.toggle('touch-active', showTouch);
}

game.bindTouchControls({
  joyZone: els.touchJoyZone,
  joyKnob: els.touchJoyKnob,
  camZone: els.touchCamZone,
  btnJump: els.touchBtnJump,
  btnAttack: els.touchBtnAttack,
  btnShield: els.touchBtnShield,
  btnDash: els.touchBtnDash,
  btnSkill1: els.touchBtnS1,
  btnSkill2: els.touchBtnS2,
});
syncTouchControls();

function commitProfile() {
  game.progression.setProfile(els.loginKnightName.value, game.progression.houseId);
  syncProfileUI(game.progression);
}

els.loginKnightName.addEventListener('input', () => {
  const house = game.progression.getHouse();
  const raw = els.loginKnightName.value.trim() || 'Alaric';
  els.dynastyPreview.textContent = `${raw} • ${house.title}`;
  if (els.showcaseKnightName) {
    els.showcaseKnightName.textContent = raw.toUpperCase();
  }
  if (els.showcaseKnightTitle) {
    els.showcaseKnightTitle.textContent = house.title;
  }
});

els.loginKnightName.addEventListener('change', commitProfile);

els.loginKnightName.addEventListener('keydown', (e) => {
  e.stopPropagation();
  if (e.key === 'Enter') {
    commitProfile();
    game.startNewGame(0);
  }
});

els.houseButtons.forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.currentTarget.blur();
    const houseId = btn.dataset.house;
    if (HOUSES[houseId]) {
      game.progression.setProfile(els.loginKnightName.value, houseId);
      syncProfileUI(game.progression);
    }
  });
});

function bindBtn(el, handler) {
  el.addEventListener('click', (e) => {
    e.currentTarget.blur();
    handler();
  });
}

bindBtn(els.btnPlay, () => {
  game.audio.ensureContext();
  commitProfile();
  game.startNewGame(0);
});

els.levelButtons.forEach((btn) => {
  bindBtn(btn, () => {
    game.audio.ensureContext();
    commitProfile();
    const idx = Number(btn.dataset.level || 0);
    game.startNewGame(idx);
  });
});

bindBtn(els.skill1Slot, () => game.triggerSkill1());
bindBtn(els.skill2Slot, () => game.triggerSkill2());

bindBtn(els.btnMenuSound, () => {
  game.audio.ensureContext();
  syncMuteUI(game.audio.toggleMute());
});

bindBtn(els.btnMute, () => {
  game.audio.ensureContext();
  syncMuteUI(game.audio.toggleMute());
});

bindBtn(els.btnHelp, () => {
  els.controlsHint.classList.toggle('hidden');
});

bindBtn(els.btnTouchToggle, () => {
  game.audio.ensureContext();
  touchEnabled = !touchEnabled;
  syncTouchControls();
  showToast(touchEnabled ? 'Controles táteis ativados (iOS/Android)' : 'Controles táteis ocultos');
});

bindBtn(els.btnPause, () => {
  if (game.state === 'PLAYING') game.pause();
  else if (game.state === 'PAUSED') game.resume();
});

bindBtn(els.btnResume, () => game.resume());
bindBtn(els.btnRestartLevel, () => game.startLevel(game.currentLevelIndex));
bindBtn(els.btnBackMenu, () => game.goToMenu());

bindBtn(els.btnNextLevel, () => {
  game.audio.ensureContext();
  const nextIdx = game.currentLevelIndex < 0 ? -1 : game.currentLevelIndex + 1;
  game.startLevel(nextIdx);
});

bindBtn(els.btnRetryCheckpoint, () => game.retryFromCheckpoint());
bindBtn(els.btnRestartFull, () => game.startLevel(game.currentLevelIndex));
bindBtn(els.btnGoMenu, () => game.goToMenu());

bindBtn(els.btnPlayAgain, () => game.startNewGame(0));
bindBtn(els.btnVicMenu, () => game.goToMenu());

document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === game.renderer.domElement;
  els.reticleDot.classList.toggle('hidden', !locked);
});
