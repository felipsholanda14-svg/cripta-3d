import * as THREE from 'three';

function createHeaterShieldShape(w = 0.56, h = 0.72) {
  const hw = w * 0.5;
  const topY = h * 0.48;
  const midY = -h * 0.05;
  const botY = -h * 0.52;

  const shape = new THREE.Shape();
  shape.moveTo(-hw, topY - 0.05);
  shape.quadraticCurveTo(0, topY + 0.06, hw, topY - 0.05);
  shape.lineTo(hw * 0.96, midY);
  shape.quadraticCurveTo(hw * 0.72, botY + 0.16, 0, botY);
  shape.quadraticCurveTo(-hw * 0.72, botY + 0.16, -hw * 0.96, midY);
  shape.closePath();
  return shape;
}

function createNormalizedShapeGeometry(shape) {
  const geo = new THREE.ShapeGeometry(shape, 12);
  geo.computeBoundingBox();
  const { min, max } = geo.boundingBox;
  const spanX = Math.max(0.001, max.x - min.x);
  const spanY = Math.max(0.001, max.y - min.y);
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const u = (pos.getX(i) - min.x) / spanX;
    const v = (pos.getY(i) - min.y) / spanY;
    uv.setXY(i, u, v);
  }
  uv.needsUpdate = true;
  return geo;
}

export class PlayerKnight {
  constructor(scene, textures, particles, audio) {
    this.scene = scene;
    this.textures = textures;
    this.particles = particles;
    this.audio = audio;

    this.radius = 0.4;
    this.height = 1.66;

    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;

    // 3D facing direction unit vector in XZ
    this.dirX = 1;
    this.dirZ = 0;
    this.facingYaw = 0;

    this.grounded = false;
    this.standingPlatform = null;

    // Platformer feel timers
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.doubleJumpAvailable = true;
    this.dropThroughTimer = 0;

    // 3D Wall slide / jump
    this.wallNormalX = 0;
    this.wallNormalZ = 0;
    this.lastWallNormalX = 0;
    this.lastWallNormalZ = 0;
    this.wallCoyoteTimer = 0;
    this.wallDustTimer = 0;

    // Dash
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.dashCooldownMax = 0.72;
    this.dashDirX = 1;
    this.dashDirZ = 0;
    this.dashTrailTimer = 0;

    // Shield, Parry, Energy & Shield Bash
    this.isBlocking = false;
    this.parryWindow = 0;
    this.shieldEnergy = 100;
    this.shieldMaxEnergy = 100;
    this.shieldBrokenTimer = 0;
    this.shieldBashTimer = 0;
    this.shieldBashCooldown = 0;

    // 2 Unlockable Skills: Giro Cortante (Lv 5) & Impacto Meteoro (Lv 45)
    this.whirlwindTimer = 0;
    this.whirlwindCooldown = 0;
    this.whirlwindCooldownMax = 4.5;
    this.whirlwindSpinYaw = 0;

    this.meteorPhase = 'none'; // 'none' | 'rise' | 'hover' | 'dive'
    this.meteorTimer = 0;
    this.meteorCooldown = 0;
    this.meteorCooldownMax = 10.0;

    // Combat & 3-hit Combo + Plunge
    this.maxHp = 5;
    this.hp = 5;
    this.invulnTimer = 0;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.attackHitIds = new Set();
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.isPlunging = false;

    this.walkPhase = 0;
    this.squashY = 1;
    this.squashXZ = 1;

    this.root = new THREE.Group();
    this.visual = new THREE.Group();
    this.root.add(this.visual);
    this.buildMesh();
    this.scene.add(this.root);

    // 3D drop-shadow + landing reticle directly beneath player
    const shadowGeo = new THREE.RingGeometry(0.05, 0.48, 20);
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x05060b,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    this.dropShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.dropShadow.rotation.x = -Math.PI / 2;

    const ringGeo = new THREE.RingGeometry(0.42, 0.49, 20);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x57e0ff,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.dropRing = new THREE.Mesh(ringGeo, ringMat);
    this.dropRing.rotation.x = -Math.PI / 2;

    this.shadowGroup = new THREE.Group();
    this.shadowGroup.add(this.dropShadow, this.dropRing);
    this.scene.add(this.shadowGroup);
  }

  buildMesh() {
    const steelMat = new THREE.MeshStandardMaterial({
      map: this.textures.knightArmor.map,
      normalMap: this.textures.knightArmor.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      bumpMap: this.textures.knightArmor.bumpMap,
      bumpScale: 0.04,
      roughnessMap: this.textures.knightArmor.roughnessMap,
      metalness: 0.84,
      roughness: 0.24,
    });
    const darkIronMat = new THREE.MeshStandardMaterial({
      map: this.textures.forgedIron.map,
      normalMap: this.textures.forgedIron.normalMap,
      normalScale: new THREE.Vector2(0.6, 0.6),
      bumpMap: this.textures.forgedIron.bumpMap,
      bumpScale: 0.04,
      color: 0x454d60,
      metalness: 0.8,
      roughness: 0.34,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: 0xf0be52,
      metalness: 0.9,
      roughness: 0.2,
    });
    const clothMat = new THREE.MeshStandardMaterial({
      map: this.textures.knightCloth.map,
      bumpMap: this.textures.knightCloth.bumpMap,
      bumpScale: 0.04,
      roughness: 0.78,
    });
    const furMat = new THREE.MeshStandardMaterial({
      color: 0xd9d2c7,
      roughness: 0.94,
    });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0x6ceeff });
    this.clothMat = clothMat;
    this.furMat = furMat;
    this.visorMat = visorMat;

    // --- Articulated 2-joint Legs (Thigh -> Knee Poleyn -> Greave -> Sabaton) ---
    const makeLeg = (zOffset) => {
      const hip = new THREE.Group();
      hip.position.set(0, 0.64, zOffset);

      const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.22), darkIronMat);
      thigh.position.y = -0.14;
      thigh.castShadow = true;

      const knee = new THREE.Group();
      knee.position.set(0, -0.3, 0);

      const poleyn = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 8), goldMat);
      poleyn.position.set(0.05, 0, 0);
      poleyn.castShadow = true;

      const greave = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.21), steelMat);
      greave.position.y = -0.16;
      greave.castShadow = true;

      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.14, 0.24), darkIronMat);
      boot.position.set(0.05, -0.3, 0);
      boot.castShadow = true;

      const toeCap = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.16, 4), steelMat);
      toeCap.rotation.z = -Math.PI * 0.5;
      toeCap.position.set(0.22, -0.32, 0);

      knee.add(poleyn, greave, boot, toeCap);
      hip.add(thigh, knee);
      return { hip, knee };
    };

    const left = makeLeg(-0.15);
    this.leftLeg = left.hip;
    this.leftKnee = left.knee;

    const right = makeLeg(0.15);
    this.rightLeg = right.hip;
    this.rightKnee = right.knee;

    // --- Sculpted Torso, Breastplate, Heart Sigil, Belt, Tassets & Fur Mantle ---
    this.torso = new THREE.Group();
    this.torso.position.set(0, 0.94, 0);

    const waist = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 0.24, 8), darkIronMat);
    waist.position.y = -0.18;
    waist.castShadow = true;

    const breastplate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.52), steelMat);
    breastplate.position.y = 0.08;
    breastplate.castShadow = true;

    const chestBevel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.38), steelMat);
    chestBevel.position.set(0.22, 0.1, 0);

    this.chestGemMat = new THREE.MeshBasicMaterial({ color: 0x62ebff });
    const chestGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.075, 0),
      this.chestGemMat
    );
    chestGem.position.set(0.28, 0.12, 0);

    const tabardFront = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.3), clothMat);
    tabardFront.position.set(0.24, -0.22, 0);
    const tabardBack = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.3), clothMat);
    tabardBack.position.set(-0.24, -0.22, 0);

    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.1, 0.56), goldMat);
    belt.position.set(0, -0.18, 0);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.15, 0.16), goldMat);
    buckle.position.set(0.25, -0.18, 0);

    // Side Hip Tassets
    this.leftTasset = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.08), steelMat);
    this.leftTasset.position.set(0, -0.28, -0.28);
    this.rightTasset = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.26, 0.08), steelMat);
    this.rightTasset.position.set(0, -0.28, 0.28);

    // Shoulder Fur Mantle
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.14, 10), furMat);
    collar.position.set(-0.02, 0.32, 0);

    // Layered Laminated Pauldrons
    const buildPauldron = (zSign) => {
      const pGroup = new THREE.Group();
      pGroup.position.set(0, 0.26, zSign * 0.34);
      const upper = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), steelMat);
      upper.castShadow = true;
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 12), goldMat);
      rim.rotation.x = Math.PI * 0.5;
      rim.position.y = -0.02;
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 5), goldMat);
      spike.position.set(0, 0.16, zSign * 0.06);
      spike.rotation.x = zSign * 0.4;
      pGroup.add(upper, rim, spike);
      return pGroup;
    };

    this.torso.add(
      waist,
      breastplate,
      chestBevel,
      chestGem,
      tabardFront,
      tabardBack,
      belt,
      buckle,
      this.leftTasset,
      this.rightTasset,
      collar,
      buildPauldron(-1),
      buildPauldron(1)
    );

    // --- 2-Segment Flowing Royal Cape ---
    this.capePivot = new THREE.Group();
    this.capePivot.position.set(-0.24, 0.28, 0);
    const capeUpper = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.46), clothMat);
    capeUpper.position.set(-0.04, -0.22, 0);
    capeUpper.castShadow = true;

    this.capeLowerPivot = new THREE.Group();
    this.capeLowerPivot.position.set(-0.04, -0.44, 0);
    const capeLower = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.44, 0.5), clothMat);
    capeLower.position.set(0, -0.22, 0);
    capeLower.castShadow = true;
    const capeTrim = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.06, 0.52), goldMat);
    capeTrim.position.set(0, -0.42, 0);
    this.capeLowerPivot.add(capeLower, capeTrim);

    this.capePivot.add(capeUpper, this.capeLowerPivot);
    this.torso.add(this.capePivot);

    // --- Sculpted Knight Greathelm / Armet + Layered Plume ---
    this.head = new THREE.Group();
    this.head.position.set(0.02, 0.52, 0);

    const helmBase = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.22, 0.36, 8), steelMat);
    helmBase.castShadow = true;
    const helmDome = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), steelMat);
    helmDome.position.y = 0.16;

    const faceplate = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.26, 4), steelMat);
    faceplate.rotation.z = -Math.PI * 0.5;
    faceplate.rotation.x = Math.PI * 0.25;
    faceplate.position.set(0.16, -0.02, 0);

    const crownTrim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 6, 12), goldMat);
    crownTrim.rotation.x = Math.PI * 0.5;
    crownTrim.position.y = 0.16;

    const visorSlit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.055, 0.26), visorMat);
    visorSlit.position.set(0.22, 0.04, 0);

    const crestMount = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.08), goldMat);
    crestMount.position.set(-0.02, 0.36, 0);

    this.plumePivot = new THREE.Group();
    this.plumePivot.position.set(-0.06, 0.38, 0);
    const plume1 = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.09), clothMat);
    plume1.position.set(-0.1, 0.05, 0);
    plume1.rotation.z = 0.25;
    const plume2 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.32, 6), clothMat);
    plume2.position.set(-0.26, -0.02, 0);
    plume2.rotation.z = 1.1;
    this.plumePivot.add(plume1, plume2);

    this.head.add(helmBase, helmDome, faceplate, crownTrim, visorSlit, crestMount, this.plumePivot);
    this.torso.add(this.head);

    // --- Shield Arm + Sculpted Heraldic Heater Shield ("Égide da Chama") ---
    this.shieldArm = new THREE.Group();
    this.shieldArm.position.set(0.08, 0.14, -0.36);

    const armGuard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.16), darkIronMat);
    armGuard.position.set(0.1, -0.08, 0);

    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(0.16, -0.06, -0.1);
    // Rotate Pi so local +Z faces outward -Z when arm is idle, and swings to +X when blocking
    shieldGroup.rotation.y = Math.PI;

    const shieldShape = createHeaterShieldShape(0.62, 0.8);
    const shieldFrameGeo = new THREE.ExtrudeGeometry(shieldShape, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    const shieldFrame = new THREE.Mesh(shieldFrameGeo, goldMat);
    shieldFrame.castShadow = true;

    const shieldFaceGeo = createNormalizedShapeGeometry(shieldShape);
    this.shieldFaceMat = new THREE.MeshStandardMaterial({
      map: this.textures.heroShield.map,
      bumpMap: this.textures.heroShield.bumpMap,
      bumpScale: 0.04,
      emissive: new THREE.Color(0x57e0ff),
      emissiveMap: this.textures.heroShield.emissiveMap,
      emissiveIntensity: 0.45,
      metalness: 0.65,
      roughness: 0.28,
    });
    const shieldFace = new THREE.Mesh(shieldFaceGeo, this.shieldFaceMat);
    shieldFace.position.z = 0.077;

    const shieldBoss = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.5), goldMat);
    shieldBoss.rotation.x = Math.PI * 0.5;
    shieldBoss.position.set(0, 0.02, 0.076);

    const shieldCoreGem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.055, 0),
      new THREE.MeshBasicMaterial({ color: 0x72ebff })
    );
    shieldCoreGem.position.set(0, 0.02, 0.14);
    this.shieldCoreGem = shieldCoreGem;

    shieldGroup.add(shieldFrame, shieldFace, shieldBoss, shieldCoreGem);
    this.shieldArm.add(armGuard, shieldGroup);
    this.torso.add(this.shieldArm);

    // --- Curved Runic Aegis Energy Dome + Rotating Sigil Ring ---
    this.shieldBarrierGroup = new THREE.Group();
    this.shieldBarrierGroup.position.set(0.45, 0.94, 0);
    this.shieldBarrierGroup.visible = false;

    this.shieldDomeMat = new THREE.MeshBasicMaterial({
      color: 0x57e0ff,
      transparent: true,
      opacity: 0.36,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const shieldDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.76, 14, 10, Math.PI - Math.PI * 0.36, Math.PI * 0.72, Math.PI * 0.18, Math.PI * 0.64),
      this.shieldDomeMat
    );
    shieldDome.position.x = -0.22;

    this.shieldRingMat = new THREE.MeshBasicMaterial({
      color: 0x9ef4ff,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.shieldRunicRing = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.024, 6, 6), this.shieldRingMat);
    this.shieldRunicRing.rotation.y = Math.PI * 0.5;
    this.shieldRunicRing.position.x = 0.28;

    this.shieldBarrierGroup.add(shieldDome, this.shieldRunicRing);
    this.visual.add(this.shieldBarrierGroup);

    this.setHouseTheme('flame');

    // --- Sword Arm + Runic Longsword ---
    this.swordArm = new THREE.Group();
    this.swordArm.position.set(0.06, 0.14, 0.35);

    const gauntlet = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.16), steelMat);
    gauntlet.position.set(0.08, -0.06, 0);

    const pommel = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), goldMat);
    pommel.position.set(0.08, -0.08, 0);

    const grip = new THREE.Mesh(
      new THREE.CylinderGeometry(0.032, 0.032, 0.24, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.85 })
    );
    grip.rotation.z = -Math.PI * 0.5;
    grip.position.set(0.2, -0.08, 0);

    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.38, 0.13), goldMat);
    guard.position.set(0.34, -0.08, 0);

    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.04), steelMat);
    blade.position.set(0.84, -0.08, 0);
    blade.castShadow = true;

    const bladeTip = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.24, 4), steelMat);
    bladeTip.rotation.z = -Math.PI * 0.5;
    bladeTip.rotation.x = Math.PI * 0.25;
    bladeTip.position.set(1.42, -0.08, 0);

    this.bladeEdgeMat = new THREE.MeshBasicMaterial({ color: 0xdff7ff });
    const bladeEdge = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.032, 0.05), this.bladeEdgeMat);
    bladeEdge.position.set(0.85, -0.03, 0);

    this.swordArm.add(gauntlet, pommel, grip, guard, blade, bladeTip, bladeEdge);
    this.torso.add(this.swordArm);

    const slashGeo = new THREE.PlaneGeometry(2.55, 2.35);
    const slashMat = new THREE.MeshBasicMaterial({
      map: this.textures.slash,
      color: 0xffffff,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.slashMesh = new THREE.Mesh(slashGeo, slashMat);
    this.slashMesh.position.set(1.05, 0.95, 0.1);
    this.slashMesh.rotation.x = Math.PI * 0.32;
    this.visual.add(this.slashMesh);

    // Skill 1 VFX: Giro Cortante 360° Vortex Ring
    this.whirlwindGroup = new THREE.Group();
    this.whirlwindGroup.position.set(0, 0.92, 0);
    this.whirlwindGroup.visible = false;
    const whirlRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.14, 8, 28),
      new THREE.MeshBasicMaterial({
        color: 0x62ebff,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    whirlRing.rotation.x = Math.PI * 0.5;
    const whirlBlade = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 2.75, 24),
      new THREE.MeshBasicMaterial({
        color: 0xffe488,
        transparent: true,
        opacity: 0.48,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    whirlBlade.rotation.x = Math.PI * 0.5;
    this.whirlwindGroup.add(whirlRing, whirlBlade);
    this.visual.add(this.whirlwindGroup);

    // Skill 2 VFX: Impacto Meteoro Solar Sphere
    this.meteorAura = new THREE.Mesh(
      new THREE.SphereGeometry(0.95, 16, 12),
      new THREE.MeshBasicMaterial({
        color: 0xff6e1a,
        transparent: true,
        opacity: 0.68,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    this.meteorAura.position.set(0, 0.95, 0);
    this.meteorAura.visible = false;
    this.visual.add(this.meteorAura);

    this.visual.add(this.leftLeg, this.rightLeg, this.torso);
  }

  setHouseTheme(houseId = 'flame') {
    const palettes = {
      flame: { cloth: 0xb0212e, fur: 0xd9cfc3, glow: 0xffa642 },
      wolf: { cloth: 0x24558f, fur: 0xbec9d6, glow: 0x6ceeff },
      crown: { cloth: 0x61267d, fur: 0xe6dcc7, glow: 0xffe066 },
    };
    const p = palettes[houseId] || palettes.flame;
    if (this.clothMat) this.clothMat.color.setHex(p.cloth);
    if (this.furMat) this.furMat.color.setHex(p.fur);
    if (this.visorMat) this.visorMat.color.setHex(p.glow);
    if (this.chestGemMat) this.chestGemMat.color.setHex(p.glow);
    if (this.shieldCoreGem?.material) this.shieldCoreGem.material.color.setHex(p.glow);
  }

  reset(x, y, z = 0, fullHp = true) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.dirX = 1;
    this.dirZ = 0;
    this.facingYaw = 0;
    this.grounded = false;
    this.standingPlatform = null;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.doubleJumpAvailable = true;
    this.dropThroughTimer = 0;
    this.wallNormalX = 0;
    this.wallNormalZ = 0;
    this.lastWallNormalX = 0;
    this.lastWallNormalZ = 0;
    this.wallCoyoteTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.isBlocking = false;
    this.parryWindow = 0;
    this.shieldEnergy = this.shieldMaxEnergy;
    this.shieldBrokenTimer = 0;
    this.shieldBashTimer = 0;
    this.shieldBashCooldown = 0;
    this.whirlwindTimer = 0;
    this.whirlwindCooldown = 0;
    this.meteorPhase = 'none';
    this.meteorTimer = 0;
    this.meteorCooldown = 0;
    this.invulnTimer = 0.6;
    this.attackTimer = 0;
    this.attackCooldown = 0;
    this.comboStep = 0;
    this.comboResetTimer = 0;
    this.isPlunging = false;
    this.attackHitIds.clear();
    if (fullHp) {
      this.hp = this.maxHp;
    }
    this.root.position.set(x, y, z);
    this.root.visible = true;
  }

  heal(amount = 1) {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  startBlock() {
    if (this.dashTimer > 0 || this.shieldBrokenTimer > 0 || this.shieldEnergy < 8) {
      this.isBlocking = false;
      return;
    }
    if (!this.isBlocking) {
      this.parryWindow = 0.26;
    }
    this.isBlocking = true;
  }

  stopBlock() {
    this.isBlocking = false;
  }

  applyUpdraft(boostVy = 18.5) {
    if (this.vy < boostVy) {
      this.vy = boostVy;
      this.grounded = false;
      this.standingPlatform = null;
      this.doubleJumpAvailable = true;
      this.isPlunging = false;
      this.audio.playUpdraft();
      this.particles.spawnRing(this.x, this.y + 0.15, this.z, 0x57e0ff, true, 1.9);
    }
  }

  takeDamage(amount, sourceX, sourceZ, options = {}) {
    const { blockable = true, onHurt, onBlock, onParry, onGuardBreak } = options;
    if (this.invulnTimer > 0 || this.dashTimer > 0 || this.shieldBashTimer > 0 || this.meteorPhase !== 'none') {
      return 'IGNORED';
    }

    const toSrcX = sourceX - this.x;
    const toSrcZ = sourceZ - this.z;
    const dist = Math.hypot(toSrcX, toSrcZ);
    const dot = dist < 0.35 ? 1 : (toSrcX * this.dirX + toSrcZ * this.dirZ) / dist;
    const isFrontal = dot > -0.25;

    if (blockable && this.isBlocking && this.shieldBrokenTimer <= 0 && isFrontal) {
      const kx = dist > 0.01 ? -toSrcX / dist : -this.dirX;
      const kz = dist > 0.01 ? -toSrcZ / dist : -this.dirZ;

      if (this.parryWindow > 0) {
        this.invulnTimer = 0.48;
        this.dashCooldown = 0;
        this.shieldEnergy = Math.min(this.shieldMaxEnergy, this.shieldEnergy + 35);
        this.vx = kx * 3.5;
        this.vz = kz * 3.5;
        this.audio.playParry();
        this.particles.spawnRing(
          this.x + this.dirX * 0.45,
          this.y + 0.95,
          this.z + this.dirZ * 0.45,
          0xffd86b,
          false,
          2.8
        );
        this.particles.spawnBurst(this.x + this.dirX * 0.45, this.y + 0.95, this.z + this.dirZ * 0.45, {
          count: 18,
          color: 0xffe488,
          speed: 7.0,
          life: 0.42,
          octa: true,
        });
        if (onParry) onParry();
        return 'PARRIED';
      }

      this.shieldEnergy = Math.max(0, this.shieldEnergy - 25);
      if (this.shieldEnergy <= 0) {
        this.isBlocking = false;
        this.shieldBrokenTimer = 1.6;
        this.invulnTimer = 0.45;
        this.vx = kx * 6.5;
        this.vz = kz * 6.5;
        this.audio.playHurt();
        this.particles.spawnBurst(this.x + this.dirX * 0.4, this.y + 0.95, this.z + this.dirZ * 0.4, {
          count: 16,
          color: 0xff6b42,
          speed: 5.5,
          life: 0.4,
          octa: true,
        });
        if (onGuardBreak) onGuardBreak();
        return 'GUARD_BROKEN';
      }

      this.invulnTimer = 0.3;
      this.vx = kx * 4.5;
      this.vz = kz * 4.5;
      this.audio.playBlock();
      this.particles.spawnBurst(this.x + this.dirX * 0.4, this.y + 0.95, this.z + this.dirZ * 0.4, {
        count: 10,
        color: 0x57e0ff,
        speed: 4.5,
        life: 0.28,
        octa: true,
      });
      if (onBlock) onBlock();
      return 'BLOCKED';
    }

    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 1.15;
    this.isPlunging = false;
    const kx = dist > 0.01 ? -toSrcX / dist : -this.dirX;
    const kz = dist > 0.01 ? -toSrcZ / dist : -this.dirZ;
    this.vx = kx * 7.0;
    this.vz = kz * 7.0;
    this.vy = 8.4;
    this.grounded = false;
    this.standingPlatform = null;
    this.squashY = 1.2;
    this.squashXZ = 0.85;
    this.audio.playHurt();
    this.particles.spawnBurst(this.x, this.y + 0.9, this.z, {
      count: 14,
      color: 0xff3b4e,
      speed: 5.5,
      life: 0.45,
    });
    if (onHurt) onHurt();
    return 'HURT';
  }

  getAABB3D() {
    return {
      left: this.x - this.radius,
      right: this.x + this.radius,
      bottom: this.y,
      top: this.y + this.height,
      back: this.z - this.radius,
      front: this.z + this.radius,
    };
  }

  getAttackDamage() {
    if (this.whirlwindTimer > 0) return 3;
    if (this.isPlunging || this.comboStep === 2) return 2;
    return 1;
  }

  isAttackActive() {
    return this.isPlunging || this.shieldBashTimer > 0 || this.whirlwindTimer > 0 || this.attackTimer > 0.04;
  }

  hitsTarget3D(tx, tyMin, tyMax, tz, targetRadius = 0.5) {
    if (!this.isAttackActive()) return false;
    if (this.whirlwindTimer > 0) {
      const horiz = Math.hypot(tx - this.x, tz - this.z);
      return horiz <= 3.35 + targetRadius && tyMax >= this.y - 0.3 && tyMin <= this.y + this.height + 0.6;
    }
    if (this.isPlunging) {
      const horiz = Math.hypot(tx - this.x, tz - this.z);
      return horiz <= 0.95 + targetRadius && tyMax >= this.y - 0.6 && tyMin <= this.y + 1.0;
    }
    if (this.shieldBashTimer > 0) {
      const dx = tx - this.x;
      const dz = tz - this.z;
      const horizDist = Math.hypot(dx, dz);
      if (horizDist > 1.75 + targetRadius) return false;
      if (tyMax < this.y - 0.1 || tyMin > this.y + this.height + 0.3) return false;
      if (horizDist < 0.95) return true;
      return (dx * this.dirX + dz * this.dirZ) / horizDist > 0.15;
    }

    const reach = (this.comboStep === 2 ? 2.55 : 2.15) + targetRadius;
    const dx = tx - this.x;
    const dz = tz - this.z;
    const horizDist = Math.hypot(dx, dz);
    if (horizDist > reach) return false;
    if (tyMax < this.y - 0.1 || tyMin > this.y + this.height + 0.45) return false;

    if (horizDist < 1.05 + targetRadius * 0.5) return true;
    const dot = (dx * this.dirX + dz * this.dirZ) / horizDist;
    return dot > 0.08;
  }

  triggerJump() {
    this.jumpBufferTimer = 0.13;
  }

  releaseJump() {
    if (this.vy > 4.6) {
      this.vy *= 0.54;
    }
  }

  triggerDash(wishX, wishZ) {
    if (this.dashCooldown > 0 || this.dashTimer > 0) return false;
    if (Math.hypot(wishX, wishZ) > 0.1) {
      const len = Math.hypot(wishX, wishZ);
      this.dirX = wishX / len;
      this.dirZ = wishZ / len;
    }
    this.isBlocking = false;
    this.isPlunging = false;
    this.shieldBashTimer = 0;
    this.dashDirX = this.dirX;
    this.dashDirZ = this.dirZ;
    this.dashTimer = 0.17;
    this.dashCooldown = this.dashCooldownMax;
    this.vy = 0;
    this.audio.playDash();
    this.particles.spawnBurst(this.x, this.y + 0.8, this.z, {
      count: 10,
      color: 0x57e0ff,
      speed: 4,
      gravity: 0,
      life: 0.3,
      octa: true,
    });
    return true;
  }

  triggerWhirlwind() {
    if (this.whirlwindCooldown > 0 || this.whirlwindTimer > 0 || this.meteorPhase !== 'none') {
      return false;
    }
    this.isBlocking = false;
    this.isPlunging = false;
    this.shieldBashTimer = 0;
    this.whirlwindTimer = 0.38;
    this.whirlwindCooldown = this.whirlwindCooldownMax;
    this.whirlwindSpinYaw = 0;
    this.attackHitIds.clear();
    this.audio.playWhirlwind();
    this.particles.spawnRing(this.x, this.y + 0.9, this.z, 0x62ebff, true, 3.8);
    this.particles.spawnBurst(this.x, this.y + 0.9, this.z, {
      count: 18,
      color: 0xffe488,
      speed: 7.5,
      life: 0.42,
      octa: true,
    });
    return true;
  }

  triggerMeteor() {
    if (this.meteorCooldown > 0 || this.meteorPhase !== 'none') {
      return false;
    }
    this.isBlocking = false;
    this.isPlunging = false;
    this.dashTimer = 0;
    this.shieldBashTimer = 0;
    this.whirlwindTimer = 0;
    this.meteorPhase = 'rise';
    this.meteorTimer = 0.3;
    this.meteorCooldown = this.meteorCooldownMax;
    this.vy = 23.5;
    this.vx *= 0.4;
    this.vz *= 0.4;
    this.grounded = false;
    this.standingPlatform = null;
    this.audio.playMeteorCharge();
    this.particles.spawnRing(this.x, this.y + 0.2, this.z, 0xff7722, true, 3.2);
    this.particles.spawnBurst(this.x, this.y + 0.6, this.z, {
      count: 20,
      color: 0xffaa33,
      speed: 6.5,
      life: 0.48,
    });
    return true;
  }

  triggerShieldBash() {
    if (this.shieldBashCooldown > 0 || this.shieldBrokenTimer > 0 || this.shieldEnergy < 20) {
      return false;
    }
    this.shieldEnergy = Math.max(0, this.shieldEnergy - 20);
    this.shieldBashTimer = 0.2;
    this.shieldBashCooldown = 0.55;
    this.attackHitIds.clear();
    this.audio.playBlock();
    this.particles.spawnRing(this.x + this.dirX * 0.5, this.y + 0.9, this.z + this.dirZ * 0.5, 0x57e0ff, false, 1.8);
    return true;
  }

  triggerAttack(plungeHeld = false) {
    if (this.isBlocking && this.grounded) {
      return this.triggerShieldBash();
    }
    if (this.attackCooldown > 0 || this.isPlunging || this.shieldBashTimer > 0) return false;

    if (!this.grounded && plungeHeld) {
      this.isBlocking = false;
      this.isPlunging = true;
      this.vy = -21.5;
      this.vx *= 0.35;
      this.vz *= 0.35;
      this.attackHitIds.clear();
      this.audio.playSwordSwing(2);
      return true;
    }

    this.isBlocking = false;
    if (this.comboResetTimer > 0) {
      this.comboStep = (this.comboStep + 1) % 3;
    } else {
      this.comboStep = 0;
    }
    this.attackTimer = this.comboStep === 2 ? 0.26 : 0.21;
    this.attackCooldown = this.comboStep === 2 ? 0.34 : 0.26;
    this.comboResetTimer = 0.65;
    this.attackHitIds.clear();
    this.audio.playSwordSwing(this.comboStep);
    return true;
  }

  update(dt, wishX, wishZ, input, platforms, arenaSeal, onPlungeLand, onMeteorImpact) {
    if (this.shieldBrokenTimer > 0) {
      this.shieldBrokenTimer = Math.max(0, this.shieldBrokenTimer - dt);
      this.isBlocking = false;
    } else if (input.block && this.meteorPhase === 'none' && this.whirlwindTimer <= 0) {
      this.startBlock();
    } else {
      this.stopBlock();
    }

    if (this.shieldBashCooldown > 0) this.shieldBashCooldown = Math.max(0, this.shieldBashCooldown - dt);
    if (this.whirlwindCooldown > 0) this.whirlwindCooldown = Math.max(0, this.whirlwindCooldown - dt);
    if (this.whirlwindTimer > 0) this.whirlwindTimer = Math.max(0, this.whirlwindTimer - dt);
    if (this.meteorCooldown > 0) this.meteorCooldown = Math.max(0, this.meteorCooldown - dt);
    if (!this.isBlocking && this.shieldBrokenTimer <= 0) {
      this.shieldEnergy = Math.min(this.shieldMaxEnergy, this.shieldEnergy + 28 * dt);
    }

    if (input.dropPressed && this.grounded && this.standingPlatform?.oneWay) {
      this.dropThroughTimer = 0.22;
      this.grounded = false;
      this.standingPlatform = null;
      this.y -= 0.08;
    }

    if (this.grounded && this.standingPlatform && this.standingPlatform.active !== false) {
      this.x += this.standingPlatform.dx || 0;
      this.y += this.standingPlatform.dy || 0;
      this.z += this.standingPlatform.dz || 0;
    }

    if (this.coyoteTimer > 0) this.coyoteTimer -= dt;
    if (this.jumpBufferTimer > 0) this.jumpBufferTimer -= dt;
    if (this.dropThroughTimer > 0) this.dropThroughTimer -= dt;
    if (this.wallCoyoteTimer > 0) this.wallCoyoteTimer -= dt;
    if (this.dashCooldown > 0) this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.parryWindow > 0) this.parryWindow = Math.max(0, this.parryWindow - dt);
    if (this.attackCooldown > 0) this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.comboResetTimer > 0) this.comboResetTimer = Math.max(0, this.comboResetTimer - dt);

    const wishLen = Math.hypot(wishX, wishZ);
    const analogMag = Math.min(1, wishLen);
    const normX = wishLen > 0.05 ? wishX / wishLen : 0;
    const normZ = wishLen > 0.05 ? wishZ / wishLen : 0;

    if (this.meteorPhase !== 'none') {
      this.meteorTimer -= dt;
      if (this.meteorPhase === 'rise') {
        this.vx = normX * 4.5;
        this.vz = normZ * 4.5;
        this.vy = 22.0;
        this.particles.spawnEmber(this.x + (Math.random() - 0.5) * 0.6, this.y + 0.4, this.z + (Math.random() - 0.5) * 0.6, 0xff8c24);
        if (this.meteorTimer <= 0) {
          this.meteorPhase = 'hover';
          this.meteorTimer = 0.16;
          this.vy = 0;
          this.vx *= 0.25;
          this.vz *= 0.25;
        }
      } else if (this.meteorPhase === 'hover') {
        this.vy = 0;
        if (this.meteorTimer <= 0) {
          this.meteorPhase = 'dive';
          this.vy = -34.0;
        }
      } else if (this.meteorPhase === 'dive') {
        this.vx = normX * 4.2;
        this.vz = normZ * 4.2;
        this.vy = -34.0;
        this.particles.spawnEmber(this.x, this.y + 0.8, this.z, 0xff5a1a);
      }
    } else if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx = this.dashDirX * 19.5;
      this.vz = this.dashDirZ * 19.5;
      this.vy = 0;
      this.dashTrailTimer -= dt;
      if (this.dashTrailTimer <= 0) {
        this.dashTrailTimer = 0.035;
        this.particles.spawnBurst(this.x, this.y + 0.85, this.z, {
          count: 3,
          color: 0x6ce9ff,
          speed: 1.5,
          gravity: 0,
          life: 0.24,
          octa: true,
        });
      }
    } else if (this.shieldBashTimer > 0) {
      this.shieldBashTimer -= dt;
      this.vx = this.dirX * 15.2;
      this.vz = this.dirZ * 15.2;
      this.vy = Math.max(-24, this.vy - 34 * dt);
    } else {
      const maxSpeed = this.isBlocking ? 4.8 : 8.6;
      const moveFactor = (this.isPlunging ? 3.5 : maxSpeed) * analogMag;
      const targetVx = normX * moveFactor;
      const targetVz = normZ * moveFactor;
      const accel = this.grounded ? 68 : 44;

      const dvx = targetVx - this.vx;
      const dvz = targetVz - this.vz;
      const dLen = Math.hypot(dvx, dvz);
      if (dLen > 0.0001) {
        const step = Math.min(dLen, accel * dt);
        this.vx += (dvx / dLen) * step;
        this.vz += (dvz / dLen) * step;
      }

      if (wishLen > 0.08 && !this.isBlocking) {
        this.dirX = normX;
        this.dirZ = normZ;
      }

      if (this.jumpBufferTimer > 0) {
        if (this.coyoteTimer > 0) {
          this.vy = 13.8;
          this.grounded = false;
          this.standingPlatform = null;
          this.coyoteTimer = 0;
          this.jumpBufferTimer = 0;
          this.isPlunging = false;
          this.squashY = 1.24;
          this.squashXZ = 0.82;
          this.audio.playJump(false);
          this.particles.spawnBurst(this.x, this.y + 0.08, this.z, {
            count: 6,
            color: 0xb0a898,
            speed: 2.8,
            gravity: -6,
            life: 0.28,
            emissive: false,
          });
        } else if (this.wallCoyoteTimer > 0 && (this.lastWallNormalX !== 0 || this.lastWallNormalZ !== 0)) {
          this.vx = this.lastWallNormalX * 9.8;
          this.vz = this.lastWallNormalZ * 9.8;
          this.dirX = this.lastWallNormalX;
          this.dirZ = this.lastWallNormalZ;
          this.vy = 13.4;
          this.wallCoyoteTimer = 0;
          this.wallNormalX = 0;
          this.wallNormalZ = 0;
          this.jumpBufferTimer = 0;
          this.doubleJumpAvailable = true;
          this.isPlunging = false;
          this.squashY = 1.22;
          this.squashXZ = 0.82;
          this.audio.playWallJump();
          this.particles.spawnBurst(this.x, this.y + 0.8, this.z, {
            count: 9,
            color: 0xd0c6b5,
            speed: 3.6,
            gravity: -8,
            life: 0.3,
            emissive: false,
          });
        } else if (this.doubleJumpAvailable) {
          this.vy = 12.6;
          this.doubleJumpAvailable = false;
          this.jumpBufferTimer = 0;
          this.isPlunging = false;
          this.squashY = 1.22;
          this.squashXZ = 0.84;
          this.audio.playJump(true);
          this.particles.spawnRing(this.x, this.y + 0.1, this.z, 0x57e0ff, true, 1.8);
        }
      }

      this.vy = Math.max(-24, this.vy - 34 * dt);
    }

    const prevX = this.x;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    this.wallNormalX = 0;
    this.wallNormalZ = 0;

    for (const p of platforms) {
      if (!p.active || p.oneWay) continue;
      if (this.y + 0.1 >= p.top || this.y + this.height - 0.1 <= p.bottom) continue;

      if (
        this.x + this.radius > p.left &&
        this.x - this.radius < p.right &&
        this.z + this.radius > p.back &&
        this.z - this.radius < p.front
      ) {
        // Ledge Step-Up / Mantle Assist when grazing near top lip
        if (p.top - this.y <= 0.42 && p.top - this.y > 0.02 && this.vy >= -7.5) {
          this.y = p.top;
          if (this.vy < 0) this.vy = 0;
          continue;
        }

        const penLeft = (this.x + this.radius) - p.left;
        const penRight = p.right - (this.x - this.radius);
        const penBack = (this.z + this.radius) - p.back;
        const penFront = p.front - (this.z - this.radius);
        const minPen = Math.min(penLeft, penRight, penBack, penFront);

        if (minPen === penLeft) {
          this.x = p.left - this.radius;
          this.vx = Math.min(0, this.vx);
          if (!this.grounded && p.h >= 1.2) this.wallNormalX = -1;
        } else if (minPen === penRight) {
          this.x = p.right + this.radius;
          this.vx = Math.max(0, this.vx);
          if (!this.grounded && p.h >= 1.2) this.wallNormalX = 1;
        } else if (minPen === penBack) {
          this.z = p.back - this.radius;
          this.vz = Math.min(0, this.vz);
          if (!this.grounded && p.h >= 1.2) this.wallNormalZ = -1;
        } else {
          this.z = p.front + this.radius;
          this.vz = Math.max(0, this.vz);
          if (!this.grounded && p.h >= 1.2) this.wallNormalZ = 1;
        }
      }
    }

    if (arenaSeal && arenaSeal.active) {
      if (this.x - this.radius < arenaSeal.x + 0.3 && prevX - this.radius >= arenaSeal.x - 0.2) {
        this.x = arenaSeal.x + 0.3 + this.radius;
        this.vx = Math.max(0, this.vx);
      }
    }

    if (!this.grounded && (this.wallNormalX !== 0 || this.wallNormalZ !== 0) && this.vy < 0 && !this.isPlunging) {
      this.lastWallNormalX = this.wallNormalX;
      this.lastWallNormalZ = this.wallNormalZ;
      this.wallCoyoteTimer = 0.14;
      const pushingIntoWall = (normX * this.wallNormalX + normZ * this.wallNormalZ) < -0.2;
      if (pushingIntoWall) {
        this.vy = Math.max(this.vy, -3.6);
        this.wallDustTimer -= dt;
        if (this.wallDustTimer <= 0) {
          this.wallDustTimer = 0.08;
          this.particles.spawnBurst(
            this.x - this.wallNormalX * this.radius,
            this.y + 0.7,
            this.z - this.wallNormalZ * this.radius,
            { count: 2, color: 0xb0a695, speed: 1.5, gravity: -4, life: 0.22, emissive: false }
          );
        }
      }
    }

    const prevY = this.y;
    const wasGrounded = this.grounded;
    this.y += this.vy * dt;
    this.grounded = false;
    this.standingPlatform = null;

    let highestGroundBelow = -999;

    for (const p of platforms) {
      if (!p.active) continue;
      const withinXZ =
        this.x + this.radius - 0.05 > p.left &&
        this.x - this.radius + 0.05 < p.right &&
        this.z + this.radius - 0.05 > p.back &&
        this.z - this.radius + 0.05 < p.front;

      if (!withinXZ) continue;

      if (p.top <= this.y + 0.35 && p.top > highestGroundBelow) {
        highestGroundBelow = p.top;
      }

      if (p.oneWay) {
        if (this.dropThroughTimer <= 0 && this.vy <= 0 && prevY >= p.top - 0.25 - Math.abs(p.dy || 0) && this.y <= p.top) {
          this.y = p.top;
          this.vy = 0;
          this.grounded = true;
          this.standingPlatform = p;
          highestGroundBelow = p.top;
        }
        continue;
      }

      if (this.vy <= 0 && prevY >= p.top - 0.3 - Math.abs(p.dy || 0) && this.y <= p.top) {
        this.y = p.top;
        this.vy = 0;
        this.grounded = true;
        this.standingPlatform = p;
        highestGroundBelow = p.top;
      } else if (this.vy > 0 && prevY + this.height <= p.bottom + 0.25 && this.y + this.height >= p.bottom) {
        this.y = p.bottom - this.height;
        this.vy = 0;
      }
    }

    if (highestGroundBelow > -100) {
      this.shadowGroup.visible = true;
      this.shadowGroup.position.set(this.x, highestGroundBelow + 0.03, this.z);
      const heightDiff = Math.max(0, this.y - highestGroundBelow);
      const scale = Math.max(0.45, 1 - heightDiff * 0.08);
      this.shadowGroup.scale.setScalar(scale);
      this.dropRing.material.opacity = this.grounded ? 0.18 : 0.58;
    } else {
      this.shadowGroup.visible = false;
    }

    if (this.grounded) {
      this.coyoteTimer = 0.13;
      this.doubleJumpAvailable = true;
      this.wallNormalX = 0;
      this.wallNormalZ = 0;
      if (!wasGrounded) {
        if (this.meteorPhase === 'dive') {
          this.meteorPhase = 'none';
          this.isPlunging = false;
          this.squashY = 0.55;
          this.squashXZ = 1.45;
          this.audio.playMeteorImpact();
          this.particles.spawnRing(this.x, this.y + 0.15, this.z, 0xff621a, true, 6.2);
          this.particles.spawnRing(this.x, this.y + 0.25, this.z, 0xffe066, true, 4.4);
          this.particles.spawnBurst(this.x, this.y + 0.3, this.z, {
            count: 42,
            color: 0xff7b22,
            speed: 10.5,
            life: 0.72,
          });
          if (onMeteorImpact) onMeteorImpact(this.x, this.y, this.z);
        } else {
          const landedFromPlunge = this.isPlunging;
          this.isPlunging = false;
          this.squashY = landedFromPlunge ? 0.68 : 0.78;
          this.squashXZ = landedFromPlunge ? 1.28 : 1.18;
          if (landedFromPlunge) {
            this.audio.playHit(true);
            this.particles.spawnRing(this.x, this.y + 0.12, this.z, 0xffaa3b, true, 2.8);
            this.particles.spawnBurst(this.x, this.y + 0.15, this.z, {
              count: 14,
              color: 0xffb347,
              speed: 5.5,
              life: 0.4,
            });
            if (onPlungeLand) onPlungeLand(this.x, this.y, this.z);
          } else {
            this.audio.playLand();
            this.particles.spawnBurst(this.x, this.y + 0.05, this.z, {
              count: 5,
              color: 0x999083,
              speed: 2.2,
              gravity: -5,
              life: 0.22,
              emissive: false,
            });
          }
        }
      }
      if (this.standingPlatform && this.standingPlatform.type === 'crumble') {
        this.standingPlatform.triggered = true;
      }
    }

    this.updateAnimation(dt);
  }

  updateAnimation(dt) {
    this.root.position.set(this.x, this.y, this.z);

    this.squashY += (1 - this.squashY) * Math.min(1, dt * 15);
    this.squashXZ += (1 - this.squashXZ) * Math.min(1, dt * 15);
    this.visual.scale.set(this.squashXZ, this.squashY, this.squashXZ);

    const targetYaw = Math.atan2(-this.dirZ, this.dirX);
    let diff = targetYaw - this.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.facingYaw += diff * Math.min(1, dt * 16);

    if (this.whirlwindTimer > 0) {
      this.whirlwindSpinYaw += dt * 32;
      this.visual.rotation.y = this.facingYaw + this.whirlwindSpinYaw;
      this.whirlwindGroup.visible = true;
      this.whirlwindGroup.rotation.y += dt * 18;
    } else {
      this.visual.rotation.y = this.facingYaw;
      this.whirlwindGroup.visible = false;
    }

    if (this.meteorPhase !== 'none') {
      this.meteorAura.visible = true;
      const pulse = 1 + Math.sin(performance.now() * 0.025) * 0.18;
      this.meteorAura.scale.setScalar(this.meteorPhase === 'hover' ? pulse * 1.35 : pulse);
      this.meteorAura.material.color.setHex(this.meteorPhase === 'hover' ? 0xffd24c : 0xff5a1a);
    } else {
      this.meteorAura.visible = false;
    }

    if (this.invulnTimer > 0 && !this.isBlocking) {
      this.root.visible = Math.floor(this.invulnTimer * 18) % 2 === 0;
    } else {
      this.root.visible = true;
    }

    // Shield stance, Shield Bash & Holographic Energy Dome
    const guardActive = this.isBlocking || this.shieldBashTimer > 0;
    this.shieldBarrierGroup.visible = guardActive;

    if (guardActive) {
      const isParry = this.parryWindow > 0;
      const isBash = this.shieldBashTimer > 0;
      const tint = isParry || isBash ? 0xffd86b : this.shieldEnergy < 30 ? 0xff6e4a : 0x57e0ff;

      this.shieldDomeMat.color.setHex(tint);
      this.shieldDomeMat.opacity = isParry || isBash ? 0.52 : 0.3;
      this.shieldRingMat.color.setHex(tint);
      this.shieldFaceMat.emissive.setHex(tint);
      this.shieldFaceMat.emissiveIntensity = isParry || isBash ? 1.35 : 0.75;
      this.shieldCoreGem.material.color.setHex(tint);
      this.shieldRunicRing.rotation.x += dt * (isParry ? 5.5 : 2.2);

      // Swing shield arm cleanly across front of chest (+X)
      const bashThrust = isBash ? 0.32 : 0;
      this.shieldArm.position.set(0.32 + bashThrust, 0.14, -0.02);
      this.shieldArm.rotation.y = -Math.PI * 0.48;
      this.shieldArm.rotation.z = isBash ? -0.15 : 0.05;
    } else {
      this.shieldFaceMat.emissive.setHex(0x57e0ff);
      this.shieldFaceMat.emissiveIntensity = this.shieldBrokenTimer > 0 ? 0.05 : 0.35;
      this.shieldArm.position.set(0.08, 0.14, -0.36);
      this.shieldArm.rotation.y = 0;
      this.shieldArm.rotation.z = 0;
    }

    // Articulated legs, knees & hip tassets
    const horizSpeed = Math.hypot(this.vx, this.vz);
    const speedRatio = Math.min(1, horizSpeed / 8.6);
    if (this.grounded && speedRatio > 0.08) {
      const prevSin = Math.sin(this.walkPhase);
      this.walkPhase += dt * (9.5 + speedRatio * 7.5);
      const currSin = Math.sin(this.walkPhase);
      if ((prevSin < 0 && currSin >= 0) || (prevSin > 0 && currSin <= 0)) {
        this.audio.playFootstep();
      }
      const swing = currSin * 0.65 * speedRatio;
      this.leftLeg.rotation.z = swing;
      this.rightLeg.rotation.z = -swing;
      this.leftKnee.rotation.z = -Math.abs(swing) * 0.6;
      this.rightKnee.rotation.z = -Math.abs(swing) * 0.6;
      this.leftTasset.rotation.z = swing * 0.3;
      this.rightTasset.rotation.z = -swing * 0.3;
      this.torso.position.y = 0.94 + Math.abs(Math.cos(this.walkPhase)) * 0.055 * speedRatio;
      this.torso.rotation.z = -0.1 * speedRatio;
    } else if (!this.grounded) {
      this.leftLeg.rotation.z = this.vy > 0 ? 0.42 : -0.2;
      this.rightLeg.rotation.z = this.vy > 0 ? -0.22 : 0.35;
      this.leftKnee.rotation.z = this.vy > 0 ? -0.55 : -0.25;
      this.rightKnee.rotation.z = this.vy > 0 ? -0.25 : -0.5;
      this.torso.rotation.z = this.wallNormalX !== 0 || this.wallNormalZ !== 0
        ? 0.12
        : THREE.MathUtils.clamp(-this.vy * 0.015, -0.18, 0.16);
    } else {
      this.leftLeg.rotation.z *= 0.8;
      this.rightLeg.rotation.z *= 0.8;
      this.leftKnee.rotation.z *= 0.8;
      this.rightKnee.rotation.z *= 0.8;
      this.leftTasset.rotation.z *= 0.8;
      this.rightTasset.rotation.z *= 0.8;
      this.torso.position.y = 0.94 + Math.sin(performance.now() * 0.004) * 0.02;
      this.torso.rotation.z *= 0.8;
    }

    // 2-segment cape + helmet plume animation
    const capeBase = -0.18 - speedRatio * 0.55 - (this.dashTimer > 0 ? 0.45 : 0) + (this.vy < -2 ? 0.32 : 0);
    const wave = Math.sin(performance.now() * 0.008) * (0.06 + speedRatio * 0.14);
    this.capePivot.rotation.z += (capeBase + wave * 0.4 - this.capePivot.rotation.z) * Math.min(1, dt * 12);
    this.capeLowerPivot.rotation.z += (-0.12 - speedRatio * 0.28 + wave - this.capeLowerPivot.rotation.z) * Math.min(1, dt * 14);
    this.plumePivot.rotation.z = -speedRatio * 0.28 + wave * 0.6;

    // Runic Longsword blade glow & swing
    this.bladeEdgeMat.color.setHex(this.comboStep === 2 && this.attackTimer > 0 ? 0xffd566 : 0xdff7ff);

    if (this.meteorPhase !== 'none') {
      this.swordArm.rotation.z = this.meteorPhase === 'dive' ? -Math.PI * 0.5 : 1.35;
      this.swordArm.rotation.y = 0;
      this.slashMesh.material.opacity = 0;
    } else if (this.whirlwindTimer > 0) {
      this.swordArm.rotation.z = 0;
      this.swordArm.rotation.y = 0;
      this.slashMesh.position.set(1.2, 0.95, 0.1);
      this.slashMesh.rotation.set(Math.PI * 0.5, 0, 0);
      this.slashMesh.material.opacity = 0.95;
      this.slashMesh.material.color.setHex(0x6ceeff);
      this.slashMesh.scale.set(1.4, 1.4, 1);
    } else if (this.isPlunging) {
      this.swordArm.rotation.z = -Math.PI * 0.5;
      this.swordArm.rotation.y = 0;
      this.slashMesh.material.opacity = 0.72;
      this.slashMesh.material.color.setHex(0xffb84d);
      this.slashMesh.rotation.set(0, 0, -Math.PI * 0.5);
      this.slashMesh.position.set(0, 0.3, 0.15);
      this.slashMesh.scale.set(0.9, 0.9, 1);
    } else if (this.attackTimer > 0) {
      const dur = this.comboStep === 2 ? 0.26 : 0.21;
      const p = 1 - this.attackTimer / dur;
      const startAng = this.comboStep === 1 ? -1.05 : 1.25;
      const endAng = this.comboStep === 1 ? 1.15 : -1.25;
      this.swordArm.rotation.z = THREE.MathUtils.lerp(startAng, endAng, Math.min(1, p * 1.4));
      this.swordArm.rotation.y = Math.sin(p * Math.PI) * 0.75;
      this.slashMesh.position.set(this.comboStep === 2 ? 1.25 : 1.05, 0.95, 0.1);
      this.slashMesh.rotation.set(Math.PI * 0.32, 0, this.comboStep === 1 ? 0.18 : -0.15);
      this.slashMesh.material.opacity = Math.sin(p * Math.PI) * 0.95;
      this.slashMesh.material.color.setHex(this.comboStep === 2 ? 0xffcc55 : 0xffffff);
      const s = this.comboStep === 2 ? 1.32 : 1.0;
      this.slashMesh.scale.set(s, this.comboStep === 1 ? -s : s, 1);
    } else {
      this.swordArm.rotation.z += (-0.25 - this.swordArm.rotation.z) * Math.min(1, dt * 16);
      this.swordArm.rotation.y *= 0.8;
      this.slashMesh.material.opacity = 0;
    }
  }

  dispose() {
    this.scene.remove(this.root);
    this.scene.remove(this.shadowGroup);
  }
}
