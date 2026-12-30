export class PlatformInputController {
  constructor(callbacks) {
    this.cb = callbacks;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || (navigator && navigator.maxTouchPoints > 0));

    // Touch virtual analog state
    this.joyVec = { x: 0, y: 0 };
    this.joyTouchId = null;
    this.joyCenter = { x: 0, y: 0 };
    this.camTouchId = null;
    this.camLast = { x: 0, y: 0 };
    this.touchBlockHeld = false;
    this.touchDownHeld = false;

    // Gamepad edge-detection state
    this.prevPadButtons = [];
    this.gamepadConnected = false;
    this.activePadName = '';

    this.onGamepadConnected = (e) => {
      this.gamepadConnected = true;
      this.activePadName = e.gamepad?.id || 'Gamepad';
      this.cb.onGamepadChange?.(true, this.activePadName);
    };
    this.onGamepadDisconnected = () => {
      const pads = navigator.getGamepads ? Array.from(navigator.getGamepads()).filter(Boolean) : [];
      this.gamepadConnected = pads.length > 0;
      this.activePadName = pads[0]?.id || '';
      this.cb.onGamepadChange?.(this.gamepadConnected, this.activePadName);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('gamepadconnected', this.onGamepadConnected);
      window.addEventListener('gamepaddisconnected', this.onGamepadDisconnected);
    }
  }

  bindTouchUI(els) {
    const {
      joyZone,
      joyKnob,
      camZone,
      btnJump,
      btnAttack,
      btnShield,
      btnDash,
      btnSkill1,
      btnSkill2,
    } = els;
    if (!joyZone || !camZone) return;

    const maxR = 42;

    const updateJoy = (clientX, clientY) => {
      const dx = clientX - this.joyCenter.x;
      const dy = clientY - this.joyCenter.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxR, dist);
      const angle = Math.atan2(dy, dx);
      const kx = Math.cos(angle) * clamped;
      const ky = Math.sin(angle) * clamped;

      if (joyKnob) {
        joyKnob.style.transform = `translate(${kx}px, ${ky}px)`;
      }

      const norm = dist < 6 ? 0 : clamped / maxR;
      this.joyVec.x = dist > 0.01 ? (dx / dist) * norm : 0;
      this.joyVec.y = dist > 0.01 ? (dy / dist) * norm : 0;
      this.touchDownHeld = this.joyVec.y > 0.65;
    };

    joyZone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.cb.onUserGesture?.();
      if (this.joyTouchId !== null) return;
      const t = e.changedTouches[0];
      this.joyTouchId = t.identifier;
      const rect = joyZone.getBoundingClientRect();
      this.joyCenter = {
        x: rect.left + rect.width * 0.5,
        y: rect.top + rect.height * 0.5,
      };
      updateJoy(t.clientX, t.clientY);
    }, { passive: false });

    joyZone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          updateJoy(t.clientX, t.clientY);
        }
      }
    }, { passive: false });

    const resetJoy = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.joyTouchId) {
          this.joyTouchId = null;
          this.joyVec.x = 0;
          this.joyVec.y = 0;
          this.touchDownHeld = false;
          if (joyKnob) joyKnob.style.transform = 'translate(0px, 0px)';
        }
      }
    };
    joyZone.addEventListener('touchend', resetJoy);
    joyZone.addEventListener('touchcancel', resetJoy);

    // Camera look touch drag
    camZone.addEventListener('touchstart', (e) => {
      this.cb.onUserGesture?.();
      if (this.camTouchId !== null) return;
      const t = e.changedTouches[0];
      this.camTouchId = t.identifier;
      this.camLast = { x: t.clientX, y: t.clientY };
    }, { passive: true });

    camZone.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.camTouchId) {
          const dx = t.clientX - this.camLast.x;
          const dy = t.clientY - this.camLast.y;
          this.camLast = { x: t.clientX, y: t.clientY };
          this.cb.onCameraOrbit?.(-dx * 0.0065, dy * 0.0045);
        }
      }
    }, { passive: true });

    const endCam = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.camTouchId) {
          this.camTouchId = null;
        }
      }
    };
    camZone.addEventListener('touchend', endCam);
    camZone.addEventListener('touchcancel', endCam);

    // Touch action buttons
    const bindHoldBtn = (el, onDown, onUp) => {
      if (!el) return;
      el.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.cb.onUserGesture?.();
        el.classList.add('pressed');
        onDown?.();
      }, { passive: false });
      const up = (e) => {
        e.preventDefault();
        el.classList.remove('pressed');
        onUp?.();
      };
      el.addEventListener('touchend', up, { passive: false });
      el.addEventListener('touchcancel', up, { passive: false });
    };

    bindHoldBtn(btnJump, () => this.cb.onJumpPress?.(), () => this.cb.onJumpRelease?.());
    bindHoldBtn(btnAttack, () => this.cb.onAttack?.(this.touchDownHeld));
    bindHoldBtn(btnDash, () => this.cb.onDash?.());
    bindHoldBtn(
      btnShield,
      () => { this.touchBlockHeld = true; },
      () => { this.touchBlockHeld = false; }
    );
    bindHoldBtn(btnSkill1, () => this.cb.onSkill1?.());
    bindHoldBtn(btnSkill2, () => this.cb.onSkill2?.());
  }

  pollGamepad(dt) {
    if (typeof navigator === 'undefined' || !navigator.getGamepads) {
      return {
        moveX: this.joyVec.x,
        moveY: -this.joyVec.y,
        block: this.touchBlockHeld,
        downHeld: this.touchDownHeld,
        camDeltaYaw: 0,
        camDeltaPitch: 0,
      };
    }

    const pads = navigator.getGamepads();
    const pad = pads ? Array.from(pads).find((p) => p && p.connected) : null;

    if (!pad) {
      return {
        moveX: this.joyVec.x,
        moveY: -this.joyVec.y,
        block: this.touchBlockHeld,
        downHeld: this.touchDownHeld,
        camDeltaYaw: 0,
        camDeltaPitch: 0,
      };
    }

    const deadzone = (val, dz = 0.17) => {
      if (Math.abs(val) < dz) return 0;
      const sign = Math.sign(val);
      return sign * ((Math.abs(val) - dz) / (1 - dz));
    };

    // Standard mapping (DualSense / DualShock / Xbox):
    // axes[0]=LX, axes[1]=LY, axes[2]=RX, axes[3]=RY
    let lx = deadzone(pad.axes[0] || 0);
    let ly = deadzone(pad.axes[1] || 0);

    // D-Pad fallback (12:Up, 13:Down, 14:Left, 15:Right)
    const pressed = (idx) => Boolean(pad.buttons[idx]?.pressed);
    if (pressed(14)) lx = -1;
    if (pressed(15)) lx = 1;
    if (pressed(12)) ly = -1;
    if (pressed(13)) ly = 1;

    const rx = deadzone(pad.axes[2] || 0, 0.18);
    const ry = deadzone(pad.axes[3] || 0, 0.18);

    // Edge-triggered actions
    const justPressed = (idx) => pressed(idx) && !this.prevPadButtons[idx];
    const justReleased = (idx) => !pressed(idx) && Boolean(this.prevPadButtons[idx]);

    // Options (9) = Pause / Resume
    if (justPressed(9)) {
      this.cb.onPauseToggle?.();
    }

    if (this.cb.isPlaying?.()) {
      // Cross / A (0) = Jump
      if (justPressed(0)) this.cb.onJumpPress?.();
      if (justReleased(0)) this.cb.onJumpRelease?.();

      // Square / X (2) or R1 (5) = Attack / Plunge / Shield Bash
      if (justPressed(2) || justPressed(5)) {
        this.cb.onAttack?.(ly > 0.65);
      }

      // Circle / B (1) = Dash
      if (justPressed(1)) {
        this.cb.onDash?.();
      }

      // Triangle / Y (3) = Skill 1 (Giro Cortante)
      if (justPressed(3)) {
        this.cb.onSkill1?.();
      }

      // R2 (7) = Skill 2 (Impacto Meteoro)
      if (justPressed(7)) {
        this.cb.onSkill2?.();
      }
    }

    const blockHeld = pressed(4) || pressed(6); // L1 or L2
    this.prevPadButtons = pad.buttons.map((b) => Boolean(b?.pressed));

    // Combine touch + gamepad smoothly
    const moveX = Math.abs(lx) > Math.abs(this.joyVec.x) ? lx : this.joyVec.x;
    const moveY = Math.abs(ly) > Math.abs(this.joyVec.y) ? -ly : -this.joyVec.y;

    return {
      moveX,
      moveY,
      block: blockHeld || this.touchBlockHeld,
      downHeld: ly > 0.65 || this.touchDownHeld,
      camDeltaYaw: -rx * 2.6 * dt,
      camDeltaPitch: ry * 1.8 * dt,
    };
  }

  dispose() {
    if (typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', this.onGamepadConnected);
      window.removeEventListener('gamepaddisconnected', this.onGamepadDisconnected);
    }
  }
}
