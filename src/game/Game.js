import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { LEVELS, STORY_STAGE_COUNT, createLevel } from './levels.js';
import { createDungeonTextures } from './textures.js';
import { SoundEngine } from './audio.js';
import { ParticleManager } from './particles.js';
import { DungeonWorld } from './world.js';
import { PlayerKnight } from './player.js';
import { ProgressionManager, SKILL_1_LEVEL, SKILL_2_LEVEL } from './progression.js';
import { PlatformInputController } from './controls.js';
import {
  aabbOverlap3D,
  createPlatformEntity,
  updatePlatforms,
  createSpikeStrip,
  createPendulum,
  updatePendulums,
  createCrate,
  createChest,
  createLever,
  createExplosiveBarrel,
  createUpdraft,
  createCollectible,
  createCheckpoint,
  createGate,
  createEnemy,
  updateEnemies,
} from './entities.js';

export class Game {
  constructor(container, uiCallbacks) {
    this.container = container;
    this.ui = uiCallbacks;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      52,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.4,
      140
    );

    const viewW = Math.max(1, container.clientWidth);
    const viewH = Math.max(1, container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(viewW, viewH);
    this.renderer.setPixelRatio(dpr);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);

    // Studio IBL Environment (instant startup + upgrade to real Cathedral HDRI)
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.envRT = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.65;

    new HDRLoader().load('./textures/memorial.hdr', (hdrTex) => {
      hdrTex.mapping = THREE.EquirectangularReflectionMapping;
      const cathedralEnv = this.pmremGenerator.fromEquirectangular(hdrTex);
      hdrTex.dispose();
      this.envRT?.dispose();
      this.envRT = cathedralEnv;
      this.scene.environment = cathedralEnv.texture;
      this.scene.environmentIntensity = 0.88;
    });

    // HDR Post-processing pipeline with selective UnrealBloom
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(dpr);
    this.composer.setSize(viewW, viewH);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(viewW, viewH), 0.34, 0.42, 0.84);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.textures = createDungeonTextures();
    this.audio = new SoundEngine();
    this.particles = new ParticleManager(this.scene);
    this.world = new DungeonWorld(this.scene, this.textures, this.particles);
    this.progression = new ProgressionManager();
    this.player = new PlayerKnight(this.scene, this.textures, this.particles, this.audio);
    this.player.setHouseTheme(this.progression.houseId);
    this.player.maxHp = 5 + this.progression.getBonusMaxHp();
    this._lastHp = this.player.maxHp;

    this.menuHeroLight = new THREE.PointLight(0xffcb82, 13, 12, 1.5);
    this.menuHeroLight.position.set(2.1, 2.5, 2.2);
    this.scene.add(this.menuHeroLight);

    this.state = 'MENU';
    this.currentLevelIndex = 0;
    this.level = null;

    this.platforms = [];
    this.spikes = [];
    this.pendulums = [];
    this.crates = [];
    this.chests = [];
    this.levers = [];
    this.barrels = [];
    this.updrafts = [];
    this.collectibles = [];
    this.checkpoints = [];
    this.enemies = [];
    this.projectiles = [];
    this.gate = null;
    this.arenaSeal = { active: false, x: 0 };

    this.score = 0;
    this.gemsCollected = 0;
    this.keysCollected = 0;
    this.enemiesDefeated = 0;
    this.levelElapsed = 0;
    this.totalElapsed = 0;
    this.checkpointPos = { x: 0, y: 0.2, z: 0 };
    this.bossActivated = false;
    this.bossDefeated = false;
    this.bossEntity = null;

    // Endless Arena Wave Director
    this.arenaWave = 1;
    this.arenaState = 'WAITING';
    this.arenaWaveTimer = 1.4;
    this.arenaBossEntity = null;

    // 3rd-Person Orbital Camera State
    this.camYaw = Math.PI * 0.5; // Looking toward +X initially
    this.camPitch = 0.38;
    this.camDist = 9.2;
    this.camIdleTimer = 0;
    this.currentMusicTheme = null;
    this.padInput = { moveX: 0, moveY: 0, block: false, downHeld: false, camDeltaYaw: 0, camDeltaPitch: 0 };

    this.platformInput = new PlatformInputController({
      onUserGesture: () => {
        this.audio.ensureContext();
      },
      onCameraOrbit: (dYaw, dPitch) => {
        if (this.state !== 'PLAYING') return;
        this.camYaw += dYaw;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dPitch, 0.12, 1.02);
        this.camIdleTimer = 0;
      },
      onJumpPress: () => {
        if (this.state !== 'PLAYING') return;
        this.audio.ensureContext();
        this.player.triggerJump();
      },
      onJumpRelease: () => {
        this.player.releaseJump();
      },
      onAttack: (downHeld) => {
        if (this.state !== 'PLAYING') return;
        this.audio.ensureContext();
        this.player.triggerAttack(Boolean(downHeld || this.input.backward));
      },
      onDash: () => {
        if (this.state !== 'PLAYING') return;
        this.audio.ensureContext();
        const { wishX, wishZ } = this.getCameraRelativeMove();
        this.player.triggerDash(wishX, wishZ);
      },
      onSkill1: () => {
        if (this.state !== 'PLAYING') return;
        this.audio.ensureContext();
        this.triggerSkill1();
      },
      onSkill2: () => {
        if (this.state !== 'PLAYING') return;
        this.audio.ensureContext();
        this.triggerSkill2();
      },
      onPauseToggle: () => {
        if (this.state === 'PLAYING') this.pause();
        else if (this.state === 'PAUSED') this.resume();
      },
      isPlaying: () => this.state === 'PLAYING',
      onGamepadChange: (connected, padName) => {
        this.ui.onGamepadChange?.(connected, padName);
        if (connected) {
          const cleanName = padName ? padName.slice(0, 32) : 'Controle';
          this.ui.showToast?.(`Controle conectado: ${cleanName}`);
        }
      },
    });
    this.camPos = new THREE.Vector3(-8, 4.5, 0);
    this.camLook = new THREE.Vector3(0, 1.5, 0);
    this.isDraggingCam = false;
    this.dragMoved = false;

    this.time = 0;
    this.hitstopTimer = 0;
    this.shakeAmount = 0;
    this._projVec = new THREE.Vector3();

    this.input = {
      forward: false,
      backward: false,
      left: false,
      right: false,
      camLeft: false,
      camRight: false,
      downPressed: false,
      downHeld: false,
      block: false,
    };

    this.lastTime = performance.now();
    this.rafId = null;

    this.bindEvents();
    this.loadLevel(0);
    this.startLoop();
  }

  requestPointerLockSafe() {
    try {
      const el = this.renderer.domElement;
      if (document.pointerLockElement !== el && el.requestPointerLock) {
        const res = el.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch {
      // Fallback to Q/E or drag orbit cleanly if pointer lock is restricted
    }
  }

  releasePointerLockSafe() {
    try {
      if (document.pointerLockElement && document.exitPointerLock) {
        document.exitPointerLock();
      }
    } catch {
      // Ignore
    }
  }

  bindEvents() {
    this.onResize = () => {
      const w = Math.max(1, this.container.clientWidth);
      const h = Math.max(1, this.container.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setPixelRatio(dpr);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(w, h);
    };
    window.addEventListener('resize', this.onResize);

    this.onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.audio.ensureContext();

      if (e.code === 'KeyM') {
        const muted = this.audio.toggleMute();
        this.ui.onMuteChanged?.(muted);
        return;
      }

      if (e.code === 'KeyH') {
        this.ui.onToggleHelp?.();
        return;
      }

      if (e.code === 'KeyP' || (e.code === 'Escape' && document.pointerLockElement !== this.renderer.domElement)) {
        if (this.state === 'PLAYING') {
          this.pause();
        } else if (this.state === 'PAUSED') {
          this.resume();
        }
        return;
      }

      if (e.code === 'KeyR' && this.state === 'PLAYING') {
        this.startLevel(this.currentLevelIndex, false);
        return;
      }

      if (e.code === 'KeyW' || e.code === 'ArrowUp') this.input.forward = true;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        this.input.backward = true;
        this.input.downPressed = true;
        this.input.downHeld = true;
      }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.input.left = true;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') this.input.right = true;

      if (e.code === 'KeyQ') this.input.camLeft = true;
      if (e.code === 'KeyE') this.input.camRight = true;
      if (e.code === 'KeyF' || e.code === 'KeyC') this.input.block = true;

      if (this.state !== 'PLAYING') return;

      if (!e.repeat && e.code === 'Space') {
        this.player.triggerJump();
      }
      if (!e.repeat && (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyK' || e.code === 'KeyL')) {
        const { wishX, wishZ } = this.getCameraRelativeMove();
        this.player.triggerDash(wishX, wishZ);
      }
      if (!e.repeat && (e.code === 'KeyJ' || e.code === 'KeyZ' || e.code === 'Enter')) {
        this.player.triggerAttack(this.input.downHeld);
      }
      if (!e.repeat && (e.code === 'Digit1' || e.code === 'Numpad1')) {
        this.triggerSkill1();
      }
      if (!e.repeat && (e.code === 'Digit2' || e.code === 'Numpad2')) {
        this.triggerSkill2();
      }
    };

    this.onKeyUp = (e) => {
      if (e.code === 'KeyW' || e.code === 'ArrowUp') this.input.forward = false;
      if (e.code === 'KeyS' || e.code === 'ArrowDown') {
        this.input.backward = false;
        this.input.downPressed = false;
        this.input.downHeld = false;
      }
      if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.input.left = false;
      if (e.code === 'KeyD' || e.code === 'ArrowRight') this.input.right = false;
      if (e.code === 'KeyQ') this.input.camLeft = false;
      if (e.code === 'KeyE') this.input.camRight = false;
      if (e.code === 'KeyF' || e.code === 'KeyC') this.input.block = false;
      if (e.code === 'Space') {
        this.player.releaseJump();
      }
    };

    this.onMouseMove = (e) => {
      if (this.state !== 'PLAYING') return;
      if (document.pointerLockElement === this.renderer.domElement || this.isDraggingCam) {
        if (Math.abs(e.movementX) > 1 || Math.abs(e.movementY) > 1) {
          this.dragMoved = true;
        }
        this.camYaw -= e.movementX * 0.0026;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + e.movementY * 0.002, 0.12, 1.02);
        this.camIdleTimer = 0;
      }
    };

    this.onPointerDown = (e) => {
      this.audio.ensureContext();
      if (this.state !== 'PLAYING') return;
      if (e.button === 0) {
        this.isDraggingCam = true;
        this.dragMoved = false;
        if (document.pointerLockElement !== this.renderer.domElement) {
          this.requestPointerLockSafe();
        }
        this.player.triggerAttack(this.input.downHeld);
      } else if (e.button === 2) {
        this.input.block = true;
      }
    };

    this.onPointerUp = (e) => {
      if (e.button === 0) {
        this.isDraggingCam = false;
      } else if (e.button === 2) {
        this.input.block = false;
      }
    };

    this.onWheel = (e) => {
      if (this.state !== 'PLAYING') return;
      this.camDist = THREE.MathUtils.clamp(this.camDist + e.deltaY * 0.006, 6.2, 14.5);
    };

    this.onContextMenu = (e) => e.preventDefault();

    this.onBlur = () => {
      this.input.forward = false;
      this.input.backward = false;
      this.input.left = false;
      this.input.right = false;
      this.input.camLeft = false;
      this.input.camRight = false;
      this.input.downPressed = false;
      this.input.downHeld = false;
      this.input.block = false;
      this.isDraggingCam = false;
    };

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mouseup', this.onPointerUp);
    window.addEventListener('blur', this.onBlur);
    this.renderer.domElement.addEventListener('mousedown', this.onPointerDown);
    this.renderer.domElement.addEventListener('wheel', this.onWheel, { passive: true });
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenu);
  }

  getCameraRelativeMove() {
    const pad = this.padInput || { moveX: 0, moveY: 0 };
    const kbFwd = (this.input.forward ? 1 : 0) - (this.input.backward ? 1 : 0);
    const kbStrafe = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const fwdIn = Math.abs(pad.moveY) > Math.abs(kbFwd) ? pad.moveY : kbFwd;
    const strafeIn = Math.abs(pad.moveX) > Math.abs(kbStrafe) ? pad.moveX : kbStrafe;
    const fwdX = Math.sin(this.camYaw);
    const fwdZ = Math.cos(this.camYaw);
    const rightX = -fwdZ;
    const rightZ = fwdX;
    return {
      wishX: fwdX * fwdIn + rightX * strafeIn,
      wishZ: fwdZ * fwdIn + rightZ * strafeIn,
    };
  }

  bindTouchControls(touchEls) {
    this.platformInput.bindTouchUI(touchEls);
  }

  syncHouseVisuals() {
    this.player.setHouseTheme(this.progression.houseId);
  }

  syncMusicTheme() {
    const bossFight =
      (this.level?.hasBoss && this.bossActivated && !this.bossDefeated && this.bossEntity?.alive) ||
      Boolean(this.level?.isArena && this.arenaBossEntity?.alive);
    const desiredTheme = bossFight ? 'boss' : (this.level?.theme || 'blue');
    if (desiredTheme !== this.currentMusicTheme) {
      this.currentMusicTheme = desiredTheme;
      this.audio.setMusicTheme(desiredTheme);
    }
  }

  popupAt(wx, wy, wz, text, variant = 'gold') {
    if (!this.ui.spawnPopup) return;
    this._projVec.set(wx, wy, wz).project(this.camera);
    if (this._projVec.z > 1) return;
    const x = (this._projVec.x * 0.5 + 0.5) * this.container.clientWidth;
    const y = (-this._projVec.y * 0.5 + 0.5) * this.container.clientHeight;
    this.ui.spawnPopup(x, y, text, variant);
  }

  startNewGame(levelIndex = 0) {
    this.audio.ensureContext();
    this.score = 0;
    this.gemsCollected = 0;
    this.enemiesDefeated = 0;
    this.totalElapsed = 0;
    this.startLevel(levelIndex, true);
  }

  startLevel(levelIndex) {
    this.currentLevelIndex = levelIndex;
    this.loadLevel(levelIndex, Date.now() + Math.floor(Math.random() * 100000));
    this.state = 'PLAYING';
    this.requestPointerLockSafe();
    this.ui.onStateChange('PLAYING');
    this.syncHud();
    this.ui.showToast?.(this.level.name);
  }

  loadLevel(levelIndex, seed = 1001) {
    this.clearLevelEntities();
    this.level = createLevel(levelIndex, seed);
    this.world.build(this.level);

    this.keysCollected = 0;
    this.levelElapsed = 0;
    this.bossActivated = false;
    this.bossDefeated = false;
    this.bossEntity = null;
    this.arenaSeal = {
      active: false,
      x: this.level.arenaSealX ?? 0,
    };
    this.world.setArenaSealVisible(false);

    this.checkpointPos = { ...this.level.spawn };
    this.player.maxHp = 5 + this.progression.getBonusMaxHp();
    this.player.reset(this.level.spawn.x, this.level.spawn.y, this.level.spawn.z ?? 0, true);
    this.camYaw = Math.PI * 0.5;
    this.camPitch = 0.38;

    this.arenaWave = 1;
    this.arenaState = 'WAITING';
    this.arenaWaveTimer = 1.4;
    this.arenaBossEntity = null;

    for (const pDef of this.level.platforms) {
      this.platforms.push(createPlatformEntity(this.scene, this.textures, pDef));
    }
    for (const sDef of this.level.spikes) {
      this.spikes.push(createSpikeStrip(this.scene, this.textures, sDef));
    }
    for (const penDef of this.level.pendulums) {
      this.pendulums.push(createPendulum(this.scene, this.textures, penDef));
    }
    for (const cDef of this.level.crates) {
      this.crates.push(createCrate(this.scene, this.textures, cDef));
    }
    for (const chDef of this.level.chests || []) {
      this.chests.push(createChest(this.scene, this.textures, chDef));
    }
    for (const lvDef of this.level.levers || []) {
      this.levers.push(createLever(this.scene, this.textures, lvDef));
    }
    for (const bDef of this.level.barrels || []) {
      this.barrels.push(createExplosiveBarrel(this.scene, this.textures, bDef));
    }
    for (const uDef of this.level.updrafts || []) {
      this.updrafts.push(createUpdraft(this.scene, this.textures, uDef));
    }
    for (const colDef of this.level.collectibles) {
      this.collectibles.push(createCollectible(this.scene, this.textures, colDef));
    }
    for (const cpDef of this.level.checkpoints) {
      this.checkpoints.push(createCheckpoint(this.scene, this.textures, cpDef));
    }
    for (const eDef of this.level.enemies) {
      const ent = createEnemy(this.scene, this.textures, eDef);
      this.enemies.push(ent);
      if (eDef.type === 'boss') {
        ent.homeSpawn = { x: ent.x, y: ent.y, z: ent.z };
        this.bossEntity = ent;
      }
    }
    this.gate = this.level.gate ? createGate(this.scene, this.textures, this.level.gate) : null;

    const fwdX = Math.sin(this.camYaw);
    const fwdZ = Math.cos(this.camYaw);
    this.camPos.set(
      this.player.x - fwdX * this.camDist,
      this.player.y + 4.0,
      this.player.z - fwdZ * this.camDist
    );
    this.camLook.set(this.player.x, this.player.y + 1.3, this.player.z);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  retryFromCheckpoint() {
    this.audio.ensureContext();
    this.player.maxHp = 5 + this.progression.getBonusMaxHp();
    this.player.reset(this.checkpointPos.x, this.checkpointPos.y + 0.2, this.checkpointPos.z ?? 0, true);
    this.clearProjectiles();

    if (this.level.isArena) {
      for (const e of this.enemies) {
        this.scene.remove(e.root);
      }
      this.enemies = [];
      this.arenaBossEntity = null;
      this.arenaState = 'WAITING';
      this.arenaWaveTimer = 1.2;
    }

    for (const p of this.platforms) {
      if (p.type === 'crumble') {
        p.active = true;
        p.triggered = false;
        p.crumbleTimer = 0;
        p.mesh.visible = true;
        p.mesh.position.set(p.baseX, p.baseY, p.baseZ);
      }
    }

    if (this.bossEntity && !this.bossDefeated) {
      const hs = this.bossEntity.homeSpawn || { x: 76.5, y: 2.0, z: 0 };
      this.bossEntity.alive = true;
      this.bossEntity.hp = this.bossEntity.maxHp;
      this.bossEntity.activated = false;
      this.bossEntity.state = 'idle';
      this.bossEntity.aiTimer = 1.2;
      this.bossEntity.x = hs.x;
      this.bossEntity.y = hs.y;
      this.bossEntity.z = hs.z;
      this.bossEntity.root.position.set(hs.x, hs.y, hs.z);
      this.bossEntity.root.visible = true;
      this.bossActivated = false;
      this.arenaSeal.active = false;
      this.world.setArenaSealVisible(false);
    }

    this.state = 'PLAYING';
    this.requestPointerLockSafe();
    this.ui.onStateChange('PLAYING');
    this.syncHud();
  }

  pause() {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.releasePointerLockSafe();
    this.ui.onStateChange('PAUSED');
  }

  resume() {
    if (this.state !== 'PAUSED') return;
    this.state = 'PLAYING';
    this.requestPointerLockSafe();
    this.ui.onStateChange('PLAYING');
  }

  goToMenu() {
    this.state = 'MENU';
    this.releasePointerLockSafe();
    this.loadLevel(0);
    this.ui.onStateChange('MENU');
  }

  clearProjectiles() {
    for (const proj of this.projectiles) {
      this.scene.remove(proj.mesh);
    }
    this.projectiles = [];
  }

  clearLevelEntities() {
    this.particles.clear();
    this.clearProjectiles();

    const removeList = [
      ...this.platforms.map((p) => p.mesh),
      ...this.spikes.map((s) => s.mesh),
      ...this.pendulums.map((p) => p.root),
      ...this.crates.map((c) => c.mesh),
      ...this.chests.map((c) => c.group),
      ...this.levers.map((l) => l.group),
      ...this.barrels.map((b) => b.group),
      ...this.updrafts.map((u) => u.group),
      ...this.collectibles.map((c) => c.mesh),
      ...this.checkpoints.map((c) => c.group),
      ...this.enemies.map((e) => e.root),
    ];
    if (this.gate) removeList.push(this.gate.group);

    for (const obj of removeList) {
      this.scene.remove(obj);
    }

    for (let i = this.scene.children.length - 1; i >= 0; i--) {
      const ch = this.scene.children[i];
      if (ch !== this.world.group && ch !== this.player.root && ch !== this.player.shadowGroup) {
        this.scene.remove(ch);
      }
    }

    this.platforms = [];
    this.spikes = [];
    this.pendulums = [];
    this.crates = [];
    this.chests = [];
    this.levers = [];
    this.barrels = [];
    this.updrafts = [];
    this.collectibles = [];
    this.checkpoints = [];
    this.enemies = [];
    this.gate = null;
  }

  startLoop() {
    const tick = (now) => {
      this.rafId = requestAnimationFrame(tick);
      const rawDt = (now - this.lastTime) / 1000;
      this.lastTime = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.step(dt);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  step(dt) {
    this.time += dt;

    if (this.state === 'MENU') {
      const ang = 0.68 + Math.sin(this.time * 0.34) * 0.32;
      const focusX = 0.25;
      const focusZ = 0;
      const isDesktopWide = this.container.clientWidth >= 960;
      this.menuHeroLight.intensity = 15 + Math.sin(this.time * 4.5) * 1.6;
      this.player.y = 0;
      this.player.dirX = 0.85;
      this.player.dirZ = 0.52;
      this.player.updateAnimation(dt);
      this.world.update(dt, this.time, focusX + 2.5, 2.0, focusZ);
      this.syncMusicTheme();
      this.particles.update(dt);
      this.camera.position.set(
        focusX + Math.cos(ang) * 4.75,
        1.82 + Math.sin(this.time * 0.45) * 0.14,
        focusZ + Math.sin(ang) * 4.75
      );
      // Frame the knight on the right-center stage on desktop so left login grimoire stays unobstructed
      this.camera.lookAt(focusX - (isDesktopWide ? 0.9 : 0), 1.04, focusZ + (isDesktopWide ? 0.62 : 0));
      this.composer.render();
      return;
    }

    this.menuHeroLight.intensity = 0;
    this.padInput = this.platformInput.pollGamepad(dt);
    this.syncMusicTheme();

    if (this.state !== 'PLAYING') {
      this.world.update(dt, this.time, this.player.x, this.player.y, this.player.z);
      this.particles.update(dt);
      this.composer.render();
      return;
    }

    // Smooth Q/E & Gamepad right-stick camera orbit
    if (this.input.camLeft) {
      this.camYaw += 2.3 * dt;
      this.camIdleTimer = 0;
    }
    if (this.input.camRight) {
      this.camYaw -= 2.3 * dt;
      this.camIdleTimer = 0;
    }
    if (
      this.padInput &&
      (Math.abs(this.padInput.camDeltaYaw) > 0.0001 || Math.abs(this.padInput.camDeltaPitch) > 0.0001)
    ) {
      this.camYaw += this.padInput.camDeltaYaw;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + this.padInput.camDeltaPitch, 0.12, 1.02);
      this.camIdleTimer = 0;
    } else if (!this.isDraggingCam && document.pointerLockElement !== this.renderer.domElement) {
      this.camIdleTimer += dt;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.particles.update(dt);
      this.updateCamera(dt);
      this.composer.render();
      return;
    }

    this.levelElapsed += dt;
    this.totalElapsed += dt;

    updatePlatforms(this.platforms, dt, this.particles);
    updatePendulums(this.pendulums, this.time);

    const { wishX, wishZ } = this.getCameraRelativeMove();
    const combinedInput = {
      ...this.input,
      block: Boolean(this.input.block || this.padInput?.block),
    };
    this.player.update(
      dt,
      wishX,
      wishZ,
      combinedInput,
      this.platforms,
      this.arenaSeal,
      (lx, ly, lz) => {
        this.shakeAmount = Math.max(this.shakeAmount, 0.25);
        this.applyRadialDamage(lx, ly + 0.5, lz, 2.2, 2, 'GOLPE MERGULHANTE!');
      },
      (mx, my, mz) => {
        this.shakeAmount = Math.max(this.shakeAmount, 0.8);
        this.applyRadialDamage(mx, my + 0.6, mz, 6.5, 8, 'IMPACTO METEORO!');
      }
    );

    this.player.x = THREE.MathUtils.clamp(
      this.player.x,
      this.level.bounds.minX + 0.5,
      this.level.bounds.maxX - 0.5
    );
    this.player.z = THREE.MathUtils.clamp(
      this.player.z,
      this.level.bounds.minZ + 0.5,
      this.level.bounds.maxZ - 0.5
    );

    if (this.player.y < this.level.bounds.minY) {
      this.handleAbyssFall();
    }

    if (
      this.level.hasBoss &&
      !this.bossActivated &&
      !this.bossDefeated &&
      this.bossEntity &&
      this.player.x >= this.level.bossTriggerX
    ) {
      this.bossActivated = true;
      this.bossEntity.activated = true;
      this.arenaSeal.active = true;
      this.world.setArenaSealVisible(true);
      this.audio.playBossSlam();
      this.shakeAmount = Math.max(this.shakeAmount, 0.35);
      this.ui.showToast?.('O Guardião de Ferro Despertou!');
    }

    updateEnemies(
      this.enemies,
      this.player,
      dt,
      this.time,
      this.scene,
      this.textures,
      this.projectiles,
      this.particles,
      this.audio,
      this.camera.position,
      {
        onBossSlam: () => {
          this.shakeAmount = Math.max(this.shakeAmount, 0.42);
        },
      }
    );

    this.updateUpdrafts(dt);
    this.updateBarrels(dt);
    this.updateLeversAndChests(dt);
    if (this.level.isArena) {
      this.updateArena(dt);
    }
    this.updateProjectiles(dt);
    this.handlePlayerSwordHits();
    this.handleHazardsAndEnemyContact();
    this.updateCollectibles(dt);
    this.updateCheckpoints();
    this.updateGate(dt);

    this.world.update(dt, this.time, this.player.x, this.player.y, this.player.z);
    this.particles.update(dt);
    this.updateCamera(dt);
    this.syncHud();

    this.composer.render();
  }

  grantXp(amount, wx = this.player.x, wy = this.player.y + 1.8, wz = this.player.z, showPopup = true) {
    const res = this.progression.addXp(amount);
    this.player.maxHp = 5 + this.progression.getBonusMaxHp();
    if (showPopup) {
      this.popupAt(wx, wy, wz, `+${Math.round(amount)} XP`, 'xp');
    }
    if (res.leveledUp) {
      this.player.hp = this.player.maxHp;
      this.audio.playLevelUp();
      this.particles.spawnRing(this.player.x, this.player.y + 0.3, this.player.z, 0xffe066, true, 3.6);
      this.particles.spawnBurst(this.player.x, this.player.y + 1.0, this.player.z, {
        count: 26,
        color: 0xffe066,
        speed: 7,
        life: 0.65,
        octa: true,
      });
      if (res.unlockedSkill1) {
        this.ui.showToast?.(`NÍVEL ${this.progression.level}! Habilidade [1] Desbloqueada: Giro Cortante!`);
      } else if (res.unlockedSkill2) {
        this.ui.showToast?.(`NÍVEL ${this.progression.level}! Habilidade [2] Desbloqueada: Impacto Meteoro!`);
      } else {
        this.ui.showToast?.(`LEVEL UP! Cavaleiro Nível ${this.progression.level}!`);
      }
    }
    this.ui.onProgressionChanged?.(this.progression);
  }

  triggerSkill1() {
    if (this.state !== 'PLAYING') return;
    if (!this.progression.isSkill1Unlocked()) {
      this.ui.showToast?.(`Giro Cortante desbloqueia no Nível ${SKILL_1_LEVEL}! (Atual: Nv ${this.progression.level})`);
      return;
    }
    if (this.player.triggerWhirlwind()) {
      this.shakeAmount = Math.max(this.shakeAmount, 0.22);
      this.popupAt(this.player.x, this.player.y + 1.85, this.player.z, 'GIRO CORTANTE!', 'cyan');
    }
  }

  triggerSkill2() {
    if (this.state !== 'PLAYING') return;
    if (!this.progression.isSkill2Unlocked()) {
      this.ui.showToast?.(`Impacto Meteoro desbloqueia no Nível ${SKILL_2_LEVEL}! (Atual: Nv ${this.progression.level})`);
      return;
    }
    if (this.player.triggerMeteor()) {
      this.shakeAmount = Math.max(this.shakeAmount, 0.25);
      this.popupAt(this.player.x, this.player.y + 1.9, this.player.z, 'IMPACTO METEORO!', 'crit');
    }
  }

  updateArena(dt) {
    if (this.arenaState === 'WAITING') {
      this.arenaWaveTimer -= dt;
      if (this.arenaWaveTimer <= 0) {
        this.spawnArenaWave(this.arenaWave);
        this.arenaState = 'ACTIVE';
      }
      return;
    }

    const anyAlive = this.enemies.some((e) => e.alive);
    if (!anyAlive) {
      const waveXp = Math.round(130 + this.arenaWave * 85);
      this.score += 250 * this.arenaWave;
      this.player.heal(1);
      this.grantXp(waveXp, this.player.x, this.player.y + 1.9, this.player.z, true);
      this.ui.showToast?.(`Onda ${this.arenaWave} Concluída! (+${waveXp} XP)`);
      this.arenaWave += 1;
      this.arenaState = 'WAITING';
      this.arenaWaveTimer = 2.6;
      this.arenaBossEntity = null;
    }
  }

  pickArenaFloorSpot(minDistFromPlayer = 4.5) {
    const validPlats = this.platforms.filter((p) => p.active && !p.oneWay && p.w >= 6 && p.d >= 6);
    if (!validPlats.length) return { x: 0, y: 1.0, z: 0, plat: null };

    let best = { x: 0, y: validPlats[0].top, z: 0, plat: validPlats[0] };
    for (let attempt = 0; attempt < 16; attempt++) {
      const plat = validPlats[Math.floor(Math.random() * validPlats.length)];
      const padX = Math.min(2.0, plat.w * 0.25);
      const padZ = Math.min(2.0, plat.d * 0.25);
      const x = plat.left + padX + Math.random() * Math.max(0.5, plat.w - padX * 2);
      const z = plat.back + padZ + Math.random() * Math.max(0.5, plat.d - padZ * 2);
      best = { x, y: plat.top, z, plat };
      if (Math.hypot(x - this.player.x, z - this.player.z) >= minDistFromPlayer) {
        return best;
      }
    }
    return best;
  }

  spawnArenaWave(wave) {
    for (const e of this.enemies) {
      if (!e.alive) this.scene.remove(e.root);
    }
    this.enemies = this.enemies.filter((e) => e.alive);

    const isBossWave = wave % 4 === 0;
    const count = Math.min(12, 3 + Math.floor(wave * 1.15));
    const types = wave === 1
      ? ['skeleton', 'bat']
      : wave === 2
        ? ['skeleton', 'bat', 'cultist']
        : ['skeleton', 'bat', 'cultist', 'shield_knight'];

    this.ui.showToast?.(isBossWave ? `ONDA ${wave}: CHEFE DA ARENA!` : `Onda ${wave} Iniciada!`);

    for (let i = 0; i < count; i++) {
      const spot = this.pickArenaFloorSpot(6.0);
      const t = types[Math.floor(Math.random() * types.length)];
      const sy = t === 'bat' ? spot.y + 3.4 : spot.y;
      const patrolRadius = t === 'bat' ? 8 : Math.max(2.2, Math.min(spot.plat.w, spot.plat.d) * 0.4);

      const ent = createEnemy(this.scene, this.textures, {
        type: t,
        x: spot.x,
        y: sy,
        z: spot.z,
        patrolRadius,
      });
      this.particles.spawnRing(spot.x, sy + 0.2, spot.z, 0xff5a22, true, 1.8);
      this.enemies.push(ent);
    }

    if (isBossWave) {
      const centerPlat = this.platforms[0];
      const boss = createEnemy(this.scene, this.textures, {
        type: 'boss',
        x: centerPlat.x,
        y: centerPlat.top,
        z: centerPlat.z - Math.min(4.5, centerPlat.d * 0.28),
        minX: centerPlat.left + 1.8,
        maxX: centerPlat.right - 1.8,
        minZ: centerPlat.back + 1.8,
        maxZ: centerPlat.front - 1.8,
      });
      boss.activated = true;
      boss.maxHp = 16 + Math.floor(wave * 1.5);
      boss.hp = boss.maxHp;
      this.arenaBossEntity = boss;
      this.enemies.push(boss);
      this.audio.playBossSlam();
    }

    if (wave % 2 === 0 && this.chests.filter((c) => !c.opened).length < 2) {
      const cs = this.pickArenaFloorSpot(4.0);
      this.chests.push(createChest(this.scene, this.textures, { x: cs.x, y: cs.y, z: cs.z }));
    }
    if (this.barrels.filter((b) => b.alive).length < 2) {
      const bs = this.pickArenaFloorSpot(4.0);
      this.barrels.push(createExplosiveBarrel(this.scene, this.textures, { x: bs.x, y: bs.y, z: bs.z }));
    }
  }

  handleAbyssFall() {
    this.player.hp = Math.max(0, this.player.hp - 1);
    this.audio.playHurt();
    this.shakeAmount = 0.4;
    if (this.player.hp <= 0) {
      this.triggerGameOver('Você caiu no abismo sem fim da cripta.');
    } else {
      this.player.reset(
        this.checkpointPos.x,
        this.checkpointPos.y + 0.25,
        this.checkpointPos.z ?? 0,
        false
      );
      this.player.invulnTimer = 1.4;
      this.ui.showToast?.('Queda no Abismo! (-1 Vida)');
    }
  }

  damageEnemy(e, dmg, knockX, knockZ, heavy = false) {
    if (!e.alive) return;
    e.hp -= dmg;
    e.flashTimer = 0.16;
    this.hitstopTimer = heavy ? 0.045 : 0.03;
    this.shakeAmount = Math.max(this.shakeAmount, e.type === 'boss' || heavy ? 0.28 : 0.15);
    this.audio.playHit(e.type === 'boss' || heavy);
    this.popupAt(e.x, e.y + e.height + 0.3, e.z, heavy ? `-${dmg} CRÍTICO!` : `-${dmg}`, heavy ? 'crit' : 'dmg');

    if (e.type !== 'boss') {
      const len = Math.max(0.01, Math.hypot(knockX, knockZ));
      const force = heavy ? 0.85 : 0.45;
      e.x += (knockX / len) * force;
      e.z += (knockZ / len) * force;
      const hd = Math.hypot(e.x - e.homeX, e.z - e.homeZ);
      if (hd > e.patrolRadius) {
        e.x = e.homeX + ((e.x - e.homeX) / hd) * e.patrolRadius;
        e.z = e.homeZ + ((e.z - e.homeZ) / hd) * e.patrolRadius;
      }
    }

    this.particles.spawnBurst(e.x, e.y + e.height * 0.55, e.z, {
      count: heavy ? 16 : 10,
      color: e.type === 'boss' || heavy ? 0xffaa38 : 0xffe49c,
      speed: 5.5,
      life: 0.36,
      octa: true,
    });

    if (e.hp <= 0) {
      e.alive = false;
      e.root.visible = false;
      this.enemiesDefeated += 1;
      const pts = e.type === 'boss' ? 1500 : e.type === 'shield_knight' ? 220 : e.type === 'cultist' ? 180 : e.type === 'bat' ? 120 : 100;
      this.score += pts;
      const baseXp = e.type === 'boss' ? 450 : e.type === 'shield_knight' ? 85 : e.type === 'cultist' ? 68 : e.type === 'bat' ? 48 : 40;
      const xpMult = this.level.isArena ? 1 + this.arenaWave * 0.35 : 1;
      this.grantXp(Math.round(baseXp * xpMult), e.x, e.y + e.height + 0.4, e.z, false);
      this.popupAt(e.x, e.y + e.height + 0.75, e.z, `+${pts} (+${Math.round(baseXp * xpMult)} XP)`, 'gold');

      this.particles.spawnBurst(e.x, e.y + e.height * 0.5, e.z, {
        count: e.type === 'boss' ? 42 : 18,
        color: e.type === 'boss' ? 0xff6f24 : 0xd8d2c3,
        speed: e.type === 'boss' ? 8.5 : 5,
        life: 0.65,
      });

      if (e.type === 'boss' && !this.level.isArena) {
        this.bossDefeated = true;
        this.bossActivated = false;
        this.arenaSeal.active = false;
        this.world.setArenaSealVisible(false);
        this.shakeAmount = 0.65;
        this.audio.playPortalOpen();
        this.ui.showToast?.('Guardião Derrotado! Entre no Portal!');
      } else {
        this.collectibles.push(
          createCollectible(this.scene, this.textures, {
            x: e.x,
            y: e.y + 0.65,
            z: e.z,
            type: 'coin',
            popVy: 4.5,
          })
        );
      }
    }
  }

  applyRadialDamage(cx, cy, cz, radius, dmg, label) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (Math.hypot(e.x - cx, e.y + e.height * 0.5 - cy, e.z - cz) <= radius) {
        this.damageEnemy(e, dmg, e.x - cx, e.z - cz, true);
      }
    }
    for (const c of this.crates) {
      if (!c.alive) continue;
      if (Math.hypot(c.x - cx, c.y + 0.5 - cy, c.z - cz) <= radius) {
        this.breakCrate(c);
      }
    }
    if (label) {
      this.popupAt(cx, cy + 1.1, cz, label, 'crit');
    }
  }

  breakCrate(c) {
    c.alive = false;
    c.mesh.visible = false;
    this.audio.playCrateBreak();
    this.grantXp(12, c.x, c.y + 0.9, c.z, false);
    this.particles.spawnBurst(c.x, c.y + 0.5, c.z, {
      count: 14,
      color: 0x7c5333,
      speed: 5.2,
      gravity: -15,
      life: 0.45,
      emissive: false,
    });
    this.collectibles.push(
      createCollectible(this.scene, this.textures, {
        x: c.x,
        y: c.y + 0.6,
        z: c.z,
        type: c.drop,
        popVy: 5.5,
      })
    );
  }

  openChest(ch) {
    if (ch.opened) return;
    ch.opened = true;
    ch.glow.visible = false;
    this.audio.playChest();
    this.score += 200;
    this.grantXp(85, ch.x, ch.y + 1.1, ch.z, false);
    this.popupAt(ch.x, ch.y + 1.25, ch.z, 'TESOURO! +200 (+85 XP)', 'gold');
    this.particles.spawnBurst(ch.x, ch.y + 0.7, ch.z, {
      count: 22,
      color: 0xffd24c,
      speed: 6.2,
      life: 0.55,
      octa: true,
    });
    const drops = [
      { type: 'gem', popVx: -1.8, popVz: 0.8, popVy: 6.4 },
      { type: 'coin', popVx: 0, popVz: -1.6, popVy: 7.2 },
      { type: 'heal', popVx: 1.8, popVz: 0.8, popVy: 6.4 },
    ];
    for (const d of drops) {
      this.collectibles.push(
        createCollectible(this.scene, this.textures, {
          x: ch.x,
          y: ch.y + 0.7,
          z: ch.z,
          type: d.type,
          popVy: d.popVy,
          popVx: d.popVx,
          popVz: d.popVz,
        })
      );
    }
  }

  activateLever(lv) {
    if (lv.activated) return;
    lv.activated = true;
    lv.crystalMat.color.setHex(0x57e0ff);
    this.audio.playLever();
    this.shakeAmount = Math.max(this.shakeAmount, 0.22);
    this.particles.spawnRing(lv.x, lv.y + 0.8, lv.z, 0x57e0ff, false, 2.0);
    this.popupAt(lv.x, lv.y + 1.3, lv.z, 'PONTE ATIVADA!', 'cyan');
    this.ui.showToast?.('Alavanca Acionada! Ponte Rúnica Estendida!');

    for (const p of this.platforms) {
      if (p.leverId === lv.leverId) {
        p.active = true;
        p.mesh.visible = true;
        this.particles.spawnBurst(p.x, p.y, p.z, {
          count: 14,
          color: 0x57e0ff,
          speed: 4,
          life: 0.45,
          octa: true,
        });
      }
    }
  }

  updateUpdrafts(dt) {
    for (const u of this.updrafts) {
      u.rings.forEach((r, idx) => {
        r.position.y += dt * 2.4;
        if (r.position.y > 3.2) r.position.y = 0.4;
        r.rotation.z += dt * (2 + idx);
      });
      if (
        Math.hypot(this.player.x - u.x, this.player.z - u.z) <= 1.15 &&
        this.player.y >= u.y - 0.25 &&
        this.player.y <= u.y + 2.4
      ) {
        this.player.applyUpdraft(u.boost);
      }
    }
  }

  updateBarrels(dt) {
    for (const b of this.barrels) {
      if (!b.alive || !b.ignited) continue;
      b.fuseTimer -= dt;
      b.barrelMat.emissive?.setHex(Math.floor(b.fuseTimer * 24) % 2 === 0 ? 0xff7722 : 0x000000);
      if (b.fuseTimer <= 0) {
        b.alive = false;
        b.group.visible = false;
        this.audio.playExplosion();
        this.shakeAmount = Math.max(this.shakeAmount, 0.52);
        this.particles.spawnRing(b.x, b.y + 0.5, b.z, 0xff6f24, true, 4.2);
        this.particles.spawnBurst(b.x, b.y + 0.5, b.z, {
          count: 34,
          color: 0xff7a22,
          speed: 8.5,
          life: 0.6,
        });
        this.applyRadialDamage(b.x, b.y + 0.5, b.z, 4.0, 3, 'KABUM!');
      }
    }
  }

  updateLeversAndChests(dt) {
    for (const lv of this.levers) {
      const target = lv.activated ? -0.52 : 0.52;
      lv.armPivot.rotation.z += (target - lv.armPivot.rotation.z) * Math.min(1, dt * 12);
    }
    for (const ch of this.chests) {
      if (ch.opened) {
        ch.lidPivot.rotation.x += (-1.55 - ch.lidPivot.rotation.x) * Math.min(1, dt * 10);
      } else if (
        Math.hypot(this.player.x - ch.x, this.player.z - ch.z) < 1.15 &&
        Math.abs(this.player.y - ch.y) < 1.1
      ) {
        this.openChest(ch);
      }
    }
  }

  handlePlayerSwordHits() {
    if (!this.player.isAttackActive()) return;

    const dmg = this.player.getAttackDamage();
    const isBash = this.player.shieldBashTimer > 0;
    const isHeavy = dmg > 1;

    for (const e of this.enemies) {
      if (!e.alive || this.player.attackHitIds.has(e.id)) continue;
      if (this.player.hitsTarget3D(e.x, e.y, e.y + e.height, e.z, e.halfW)) {
        this.player.attackHitIds.add(e.id);

        const toPlayerX = this.player.x - e.x;
        const toPlayerZ = this.player.z - e.z;
        const d = Math.max(0.01, Math.hypot(toPlayerX, toPlayerZ));
        const frontDot = (toPlayerX * e.dirX + toPlayerZ * e.dirZ) / d;

        const hittingFront =
          e.type === 'shield_knight' &&
          e.stunTimer <= 0 &&
          !this.player.isPlunging &&
          !isHeavy &&
          !isBash &&
          frontDot > 0.25;

        if (hittingFront) {
          this.audio.playBlock();
          this.player.vx = (toPlayerX / d) * 5.2;
          this.player.vz = (toPlayerZ / d) * 5.2;
          this.popupAt(e.x, e.y + e.height + 0.3, e.z, 'BLOQUEADO! (Use Combo/Escudo)', 'cyan');
          this.particles.spawnBurst(e.x + e.dirX * 0.45, e.y + 0.9, e.z + e.dirZ * 0.45, {
            count: 9,
            color: 0xffd86b,
            speed: 4.5,
            life: 0.25,
            octa: true,
          });
          continue;
        }

        if (isBash) {
          if (e.type !== 'boss') {
            e.stunTimer = 1.6;
          }
          this.popupAt(e.x, e.y + e.height + 0.55, e.z, 'GOLPE DE ESCUDO!', 'cyan');
          this.damageEnemy(e, 1, this.player.dirX * 1.8, this.player.dirZ * 1.8, true);
          continue;
        }

        if (!this.player.grounded && (this.player.vy < 1 || this.player.isPlunging)) {
          this.player.vy = this.player.isPlunging ? 10.2 : 7.8;
          this.player.isPlunging = false;
        }

        this.damageEnemy(e, dmg, this.player.dirX, this.player.dirZ, isHeavy);
      }
    }

    for (const c of this.crates) {
      if (!c.alive) continue;
      if (this.player.hitsTarget3D(c.x, c.y, c.y + 1.0, c.z, 0.55)) {
        this.breakCrate(c);
        this.hitstopTimer = 0.02;
        this.shakeAmount = Math.max(this.shakeAmount, 0.12);
      }
    }

    for (const ch of this.chests) {
      if (!ch.opened && this.player.hitsTarget3D(ch.x, ch.y, ch.y + 1.0, ch.z, 0.65)) {
        this.openChest(ch);
      }
    }

    for (const lv of this.levers) {
      if (!lv.activated && this.player.hitsTarget3D(lv.x, lv.y, lv.y + 1.3, lv.z, 0.65)) {
        this.activateLever(lv);
      }
    }

    for (const b of this.barrels) {
      if (b.alive && !b.ignited && this.player.hitsTarget3D(b.x, b.y, b.y + 1.05, b.z, 0.55)) {
        b.ignited = true;
        b.fuseTimer = 0.45;
        this.audio.playHit(false);
        this.popupAt(b.x, b.y + 1.15, b.z, 'PAVIO ACESO!', 'crit');
      }
    }

    for (const p of this.projectiles) {
      if (!p.alive || !p.slashable || p.isFriendly) continue;
      if (this.player.hitsTarget3D(p.x, p.y - p.radius, p.y + p.radius, p.z, p.radius + 0.2)) {
        p.alive = false;
        this.scene.remove(p.mesh);
        this.score += 25;
        this.audio.playHit(false);
        this.popupAt(p.x, p.y + 0.35, p.z, '+25', 'cyan');
        this.particles.spawnBurst(p.x, p.y, p.z, {
          count: 8,
          color: 0x57e0ff,
          speed: 4.5,
          life: 0.3,
          octa: true,
        });
      }
    }
  }

  handleHazardsAndEnemyContact() {
    const pBox = this.player.getAABB3D();

    const triggerHurtFeedback = (reason, sx, sz, blockable = true, enemySource = null) => {
      const outcome = this.player.takeDamage(1, sx, sz, {
        blockable,
        onHurt: () => {
          this.shakeAmount = Math.max(this.shakeAmount, 0.38);
          this.popupAt(this.player.x, this.player.y + 1.75, this.player.z, '-1 VIDA', 'dmg');
        },
        onBlock: () => {
          this.shakeAmount = Math.max(this.shakeAmount, 0.14);
          this.popupAt(this.player.x, this.player.y + 1.75, this.player.z, 'BLOQUEADO', 'cyan');
        },
        onGuardBreak: () => {
          this.shakeAmount = Math.max(this.shakeAmount, 0.36);
          this.popupAt(this.player.x, this.player.y + 1.85, this.player.z, 'GUARDA QUEBRADA!', 'dmg');
          this.ui.showToast?.('Escudo Sem Energia! Recarregando...');
        },
        onParry: () => {
          this.hitstopTimer = 0.055;
          this.shakeAmount = Math.max(this.shakeAmount, 0.34);
          this.score += 50;
          this.popupAt(this.player.x, this.player.y + 1.85, this.player.z, 'PARRY PERFEITO! +50', 'gold');
          for (const near of this.enemies) {
            if (!near.alive || near.type === 'boss') continue;
            if (Math.hypot(near.x - this.player.x, near.z - this.player.z) <= 3.3) {
              near.stunTimer = 2.0;
            }
          }
        },
      });
      if (outcome === 'HURT' && this.player.hp <= 0) {
        this.triggerGameOver(reason);
      }
      return outcome;
    };

    for (const s of this.spikes) {
      if (aabbOverlap3D(pBox, s.hitbox)) {
        triggerHurtFeedback('Você foi perfurado pelos espinhos de ferro.', s.x, s.z, false);
        return;
      }
    }

    for (const pen of this.pendulums) {
      const cx = THREE.MathUtils.clamp(pen.bladeX, pBox.left, pBox.right);
      const cy = THREE.MathUtils.clamp(pen.bladeY, pBox.bottom, pBox.top);
      const cz = THREE.MathUtils.clamp(pen.bladeZ, pBox.back, pBox.front);
      if (Math.hypot(pen.bladeX - cx, pen.bladeY - cy, pen.bladeZ - cz) < pen.bladeRadius) {
        triggerHurtFeedback('A lâmina oscilante cortou sua jornada.', pen.bladeX, pen.bladeZ, true);
        return;
      }
    }

    for (const e of this.enemies) {
      if (!e.alive || e.stunTimer > 0) continue;
      const eBox = {
        left: e.x - e.halfW + 0.08,
        right: e.x + e.halfW - 0.08,
        bottom: e.y + 0.05,
        top: e.y + e.height - 0.08,
        back: e.z - e.halfW + 0.08,
        front: e.z + e.halfW - 0.08,
      };
      if (aabbOverlap3D(pBox, eBox)) {
        if (this.player.isPlunging && this.player.y >= e.y + e.height * 0.35) {
          this.player.vy = 10.2;
          this.player.isPlunging = false;
          this.damageEnemy(e, 2, this.player.dirX, this.player.dirZ, true);
          return;
        }
        const msg =
          e.type === 'boss'
            ? 'O Guardião de Ferro esmagou sua armadura.'
            : 'Os guardiões das sombras o derrotaram.';
        triggerHurtFeedback(msg, e.x, e.z, true, e);
        return;
      }
    }
  }

  updateProjectiles(dt) {
    const pBox = this.player.getAABB3D();
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      if (!p.alive) {
        this.projectiles.splice(i, 1);
        continue;
      }
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.mesh.position.set(p.x, p.y, p.z);

      if (p.isFriendly) {
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const eBox = {
            left: e.x - e.halfW,
            right: e.x + e.halfW,
            bottom: e.y,
            top: e.y + e.height,
            back: e.z - e.halfW,
            front: e.z + e.halfW,
          };
          const cx = THREE.MathUtils.clamp(p.x, eBox.left, eBox.right);
          const cy = THREE.MathUtils.clamp(p.y, eBox.bottom, eBox.top);
          const cz = THREE.MathUtils.clamp(p.z, eBox.back, eBox.front);
          if (Math.hypot(p.x - cx, p.y - cy, p.z - cz) < p.radius + 0.15) {
            p.alive = false;
            this.scene.remove(p.mesh);
            this.damageEnemy(e, 2, p.vx, p.vz, true);
            break;
          }
        }
      } else {
        const cx = THREE.MathUtils.clamp(p.x, pBox.left, pBox.right);
        const cy = THREE.MathUtils.clamp(p.y, pBox.bottom, pBox.top);
        const cz = THREE.MathUtils.clamp(p.z, pBox.back, pBox.front);
        if (Math.hypot(p.x - cx, p.y - cy, p.z - cz) < p.radius) {
          const outcome = this.player.takeDamage(1, p.x, p.z, {
            blockable: !p.isShockwave,
            onHurt: () => {
              this.shakeAmount = Math.max(this.shakeAmount, 0.35);
              this.popupAt(this.player.x, this.player.y + 1.75, this.player.z, '-1 VIDA', 'dmg');
            },
            onBlock: () => {
              this.popupAt(this.player.x, this.player.y + 1.75, this.player.z, 'BLOQUEADO', 'cyan');
            },
            onGuardBreak: () => {
              this.shakeAmount = Math.max(this.shakeAmount, 0.34);
              this.popupAt(this.player.x, this.player.y + 1.85, this.player.z, 'GUARDA QUEBRADA!', 'dmg');
              this.ui.showToast?.('Escudo Sem Energia! Recarregando...');
            },
            onParry: () => {
              this.hitstopTimer = 0.04;
              this.score += 50;
              this.popupAt(this.player.x, this.player.y + 1.85, this.player.z, 'REFLETIDO! +50', 'gold');
            },
          });

          if (outcome === 'PARRIED' && p.slashable) {
            p.isFriendly = true;
            p.vx = -p.vx * 1.65;
            p.vy = -p.vy * 1.15;
            p.vz = -p.vz * 1.65;
            p.life = 2.5;
            p.meshMat.color.setHex(0x57e0ff);
            p.haloMat.color.setHex(0x57e0ff);
          } else {
            if (!p.isShockwave) {
              p.alive = false;
              this.scene.remove(p.mesh);
            }
            if (outcome === 'HURT' && this.player.hp <= 0) {
              this.triggerGameOver('A magia sombria consumiu sua chama.');
              return;
            }
          }
        }
      }

      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  updateCollectibles(dt) {
    const px = this.player.x;
    const py = this.player.y + 0.85;
    const pz = this.player.z;

    for (const col of this.collectibles) {
      if (col.collected) continue;
      col.phase += dt * 3.4;

      if (col.vx !== 0 || col.vz !== 0) {
        col.x += col.vx * dt;
        col.z += col.vz * dt;
        col.vx *= 0.92;
        col.vz *= 0.92;
      }

      if (col.vy !== 0) {
        col.vy -= 18 * dt;
        col.y += col.vy * dt;
        if (col.y <= col.baseY) {
          col.y = col.baseY;
          col.vy = 0;
          col.vx = 0;
          col.vz = 0;
        }
      }

      const dx = px - col.x;
      const dy = py - col.y;
      const dz = pz - col.z;
      const dist = Math.hypot(dx, dy, dz);

      if ((col.type === 'coin' || col.type === 'gem') && dist < 2.4 && col.vy === 0) {
        col.x += (dx / Math.max(0.1, dist)) * 7.5 * dt;
        col.y += (dy / Math.max(0.1, dist)) * 7.5 * dt;
        col.z += (dz / Math.max(0.1, dist)) * 7.5 * dt;
      }

      const bob = col.vy === 0 ? Math.sin(col.phase) * 0.12 : 0;
      col.mesh.position.set(col.x, col.y + bob, col.z);
      col.coreMesh.rotation.y += dt * (col.type === 'key' ? 2.2 : 3.2);

      if (dist < 1.05) {
        col.collected = true;
        col.mesh.visible = false;

        if (col.type === 'coin') {
          this.score += 50;
          this.audio.playCoin();
          this.grantXp(8, col.x, col.y + 0.4, col.z, false);
          this.popupAt(col.x, col.y + 0.4, col.z, '+50', 'gold');
          this.particles.spawnBurst(col.x, col.y, col.z, { count: 7, color: 0xffd24c, speed: 3.5, life: 0.3, octa: true });
        } else if (col.type === 'gem') {
          this.score += 150;
          this.gemsCollected += 1;
          this.audio.playGem();
          this.grantXp(35, col.x, col.y + 0.4, col.z, false);
          this.popupAt(col.x, col.y + 0.4, col.z, '+150 GEMA! (+35 XP)', 'crit');
          this.particles.spawnBurst(col.x, col.y, col.z, { count: 12, color: 0xff2d55, speed: 4.5, life: 0.4, octa: true });
        } else if (col.type === 'key') {
          this.score += 300;
          this.keysCollected += 1;
          this.audio.playKey();
          this.grantXp(100, col.x, col.y + 0.5, col.z, false);
          this.popupAt(col.x, col.y + 0.5, col.z, 'CHAVE RÚNICA! +100 XP', 'cyan');
          this.particles.spawnRing(col.x, col.y, col.z, 0x57e0ff, false, 2.5);
          this.ui.showToast?.('Chave Rúnica Obtida! Portão Desbloqueado!');
        } else if (col.type === 'heal') {
          if (this.player.hp < this.player.maxHp) {
            this.player.heal(1);
            this.audio.playHeal();
            this.popupAt(col.x, col.y + 0.5, col.z, '+1 VIDA!', 'heal');
            this.ui.showToast?.('+1 Vida Restaurada!');
          } else {
            this.score += 100;
            this.audio.playGem();
            this.popupAt(col.x, col.y + 0.5, col.z, '+100', 'heal');
          }
          this.particles.spawnBurst(col.x, col.y, col.z, { count: 10, color: 0x4dff88, speed: 4, life: 0.38, octa: true });
        }
      }
    }
  }

  updateCheckpoints() {
    for (const cp of this.checkpoints) {
      if (cp.lit) {
        cp.flame.scale.y = 1 + Math.sin(this.time * 12) * 0.16;
        continue;
      }
      if (Math.hypot(this.player.x - cp.x, this.player.y - cp.y, this.player.z - cp.z) < 2.1) {
        cp.lit = true;
        cp.flame.visible = true;
        cp.halo.visible = true;
        this.checkpointPos = { x: cp.x, y: cp.y, z: cp.z };
        this.audio.playCheckpoint();
        this.particles.spawnRing(cp.x, cp.y + 1.1, cp.z, 0x57e0ff, true, 2.0);
        this.popupAt(cp.x, cp.y + 1.6, cp.z, 'CHECKPOINT!', 'cyan');
        this.ui.showToast?.('Braseiro Aceso! Checkpoint Salvo');
      }
    }
  }

  updateGate(dt) {
    if (!this.gate) return;
    const bossOk = !this.level.hasBoss || this.bossDefeated;
    const shouldUnlock = this.keysCollected >= this.level.keysRequired && bossOk;

    if (shouldUnlock && !this.gate.unlocked) {
      this.gate.unlocked = true;
      this.gate.lockOrb.material.color.setHex(0x57e0ff);
      this.gate.halo.material.color.setHex(0x57e0ff);
      this.gate.portalPlane.material.opacity = 0.72;
      if (!this.level.hasBoss) {
        this.audio.playPortalOpen();
      }
    }

    if (this.gate.unlocked) {
      this.gate.openProgress = Math.min(1, this.gate.openProgress + dt * 1.6);
      this.gate.barsGroup.position.y = this.gate.openProgress * 2.9;
      this.gate.portalPlane.material.opacity = 0.55 + Math.sin(this.time * 5) * 0.18;
      this.gate.lockOrb.rotation.y += dt * 3;
      if (this.gate.portalRing) {
        this.gate.portalRing.rotation.z -= dt * 2.2;
        this.gate.portalRing.material.color.setHex(0x62ffb4);
        this.gate.portalRing.material.opacity = 0.72 + Math.sin(this.time * 4) * 0.18;
      }

      if (
        this.gate.openProgress > 0.5 &&
        Math.hypot(this.player.x - this.gate.x, this.player.z - this.gate.z) < 1.65 &&
        Math.abs(this.player.y - this.gate.y) < 2.6
      ) {
        this.completeLevel();
      }
    } else {
      this.gate.lockOrb.rotation.y += dt * 1.2;
      if (this.gate.portalRing) {
        this.gate.portalRing.rotation.z -= dt * 0.45;
      }
    }
  }

  completeLevel() {
    this.releasePointerLockSafe();
    const timeBonus = Math.max(100, Math.round(600 - this.levelElapsed * 4));
    this.score += timeBonus;
    const clearXp = this.currentLevelIndex >= STORY_STAGE_COUNT - 1 ? 350 : 220;
    this.grantXp(clearXp, this.player.x, this.player.y + 1.8, this.player.z, false);
    this.audio.playVictory();

    if (this.currentLevelIndex >= STORY_STAGE_COUNT - 1) {
      this.state = 'VICTORY';
      this.ui.onVictory({
        score: this.score,
        gems: this.gemsCollected,
        enemies: this.enemiesDefeated,
        time: this.totalElapsed,
      });
    } else {
      this.state = 'LEVEL_COMPLETE';
      this.ui.onLevelComplete({
        levelName: this.level.name,
        score: this.score,
        timeBonus,
        gems: this.gemsCollected,
        time: this.levelElapsed,
      });
    }
  }

  triggerGameOver(reason) {
    this.state = 'GAME_OVER';
    this.releasePointerLockSafe();
    this.audio.playGameOver();
    this.ui.onGameOver({
      reason,
      score: this.score,
    });
  }

  updateCamera(dt) {
    const moveSpeed = Math.hypot(this.player.vx, this.player.vz);
    if (
      this.camIdleTimer > 0.75 &&
      moveSpeed > 2.4 &&
      !this.isDraggingCam &&
      document.pointerLockElement !== this.renderer.domElement
    ) {
      const fwdCamX = Math.sin(this.camYaw);
      const fwdCamZ = Math.cos(this.camYaw);
      const dirX = this.player.vx / moveSpeed;
      const dirZ = this.player.vz / moveSpeed;
      const forwardAlign = fwdCamX * dirX + fwdCamZ * dirZ;
      if (forwardAlign > 0.35) {
        const targetYaw = Math.atan2(dirX, dirZ);
        let diff = targetYaw - this.camYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.camYaw += diff * Math.min(1, dt * 0.85);
      }
    }

    const fwdX = Math.sin(this.camYaw);
    const fwdZ = Math.cos(this.camYaw);

    const lookTargetX = this.player.x + fwdX * 1.2;
    const lookTargetY = this.player.y + 1.45;
    const lookTargetZ = this.player.z + fwdZ * 1.2;

    const horizDist = Math.cos(this.camPitch) * this.camDist;
    const vertDist = Math.sin(this.camPitch) * this.camDist;

    let desiredX = this.player.x - fwdX * horizDist;
    let desiredY = this.player.y + 1.6 + vertDist;
    let desiredZ = this.player.z - fwdZ * horizDist;

    // Keep camera inside outer cathedral walls so walls never obscure view
    desiredX = THREE.MathUtils.clamp(desiredX, this.level.bounds.minX - 5.5, this.level.bounds.maxX + 5.5);
    desiredZ = THREE.MathUtils.clamp(desiredZ, this.level.bounds.minZ - 5.8, this.level.bounds.maxZ + 5.8);
    desiredY = Math.max(desiredY, this.player.y + 0.8);

    const lerpFactor = Math.min(1, dt * 10.5);
    this.camPos.x += (desiredX - this.camPos.x) * lerpFactor;
    this.camPos.y += (desiredY - this.camPos.y) * lerpFactor;
    this.camPos.z += (desiredZ - this.camPos.z) * lerpFactor;

    this.camLook.x += (lookTargetX - this.camLook.x) * Math.min(1, dt * 14);
    this.camLook.y += (lookTargetY - this.camLook.y) * Math.min(1, dt * 14);
    this.camLook.z += (lookTargetZ - this.camLook.z) * Math.min(1, dt * 14);

    let sx = 0;
    let sy = 0;
    if (this.shakeAmount > 0.005) {
      sx = (Math.random() - 0.5) * this.shakeAmount;
      sy = (Math.random() - 0.5) * this.shakeAmount;
      this.shakeAmount = Math.max(0, this.shakeAmount - dt * 1.8);
    } else {
      this.shakeAmount = 0;
    }

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook.x + sx * 0.3, this.camLook.y + sy * 0.3, this.camLook.z);
  }

  syncHud() {
    if (this.state === 'PLAYING' && this._lastHp !== undefined && this.player.hp < this._lastHp) {
      this.ui.onDamageFlash?.();
    }
    this._lastHp = this.player.hp;

    const activeBoss = this.level.isArena ? this.arenaBossEntity : this.bossEntity;
    const bossActive = this.level.isArena
      ? Boolean(activeBoss && activeBoss.alive)
      : Boolean(this.bossActivated && activeBoss && activeBoss.alive);

    this.ui.onHudUpdate({
      hp: this.player.hp,
      maxHp: this.player.maxHp,
      charLevel: this.progression.level,
      charXp: this.progression.xp,
      charNextXp: this.progression.getNextLevelXp(),
      skill1Unlocked: this.progression.isSkill1Unlocked(),
      skill2Unlocked: this.progression.isSkill2Unlocked(),
      skill1Cooldown: this.player.whirlwindCooldown,
      skill1MaxCooldown: this.player.whirlwindCooldownMax,
      skill2Cooldown: this.player.meteorCooldown,
      skill2MaxCooldown: this.player.meteorCooldownMax,
      dashRatio: 1 - this.player.dashCooldown / this.player.dashCooldownMax,
      shieldRatio: this.player.shieldEnergy / this.player.shieldMaxEnergy,
      shieldBroken: this.player.shieldBrokenTimer > 0,
      parryReady: this.player.parryWindow > 0,
      isBlocking: this.player.isBlocking || this.player.shieldBashTimer > 0,
      comboStep: this.player.comboResetTimer > 0 ? this.player.comboStep + 1 : 0,
      score: this.score,
      gems: this.gemsCollected,
      keys: this.keysCollected,
      keysRequired: this.level.keysRequired,
      isArena: Boolean(this.level.isArena),
      arenaWave: this.arenaWave,
      levelName: this.level.isArena ? `${this.level.name} — Onda ${this.arenaWave}` : this.level.name,
      levelSub: this.level.isArena
        ? `Inimigos restantes: ${this.enemies.filter((e) => e.alive).length}`
        : this.level.hasBoss && !this.bossDefeated
          ? 'Derrote o Guardião de Ferro!'
          : this.gate?.unlocked
            ? 'Portão aberto! Entre no portal!'
            : this.level.subtitle,
      bossActive,
      bossHp: activeBoss?.hp ?? 0,
      bossMaxHp: activeBoss?.maxHp ?? 18,
      minimap: {
        playerX: this.player.x,
        playerZ: this.player.z,
        dirX: this.player.dirX,
        dirZ: this.player.dirZ,
        camYaw: this.camYaw,
        theme: this.level?.theme || 'blue',
        platforms: this.platforms
          .filter((p) => p.active !== false)
          .map((p) => ({ x: p.x, z: p.z, w: p.w, d: p.d, type: p.type })),
        enemies: this.enemies
          .filter((e) => e.alive)
          .map((e) => ({ x: e.x, z: e.z, isBoss: e.type === 'boss' })),
        keys: this.collectibles
          .filter((c) => !c.collected && c.type === 'key')
          .map((c) => ({ x: c.x, z: c.z })),
        chests: this.chests
          .filter((ch) => !ch.opened)
          .map((ch) => ({ x: ch.x, z: ch.z })),
        checkpoints: this.checkpoints.map((cp) => ({ x: cp.x, z: cp.z, lit: Boolean(cp.lit) })),
        gate: this.gate ? { x: this.gate.x, z: this.gate.z, unlocked: Boolean(this.gate.unlocked) } : null,
      },
    });
  }

  dispose() {
    cancelAnimationFrame(this.rafId);
    this.releasePointerLockSafe();
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onPointerUp);
    window.removeEventListener('blur', this.onBlur);
    this.renderer.domElement.removeEventListener('mousedown', this.onPointerDown);
    this.renderer.domElement.removeEventListener('wheel', this.onWheel);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenu);
    this.platformInput.dispose();
    this.composer?.dispose();
    this.envRT?.dispose();
    this.pmremGenerator?.dispose();
    this.renderer.dispose();
  }
}
