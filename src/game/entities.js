import * as THREE from 'three';
import { createArchitecturalStoneMaterial } from './pbrMaterials.js';

let nextEntityId = 1;
function uid() {
  return nextEntityId++;
}

export function aabbOverlap3D(a, b) {
  return (
    a.left < b.right &&
    a.right > b.left &&
    a.bottom < b.top &&
    a.top > b.bottom &&
    a.back < b.front &&
    a.front > b.back
  );
}

export function createPlatformEntity(scene, textures, def) {
  const d = def.d ?? 3.0;
  const group = new THREE.Group();
  let mat;

  if (def.type === 'wood') {
    const map = textures.wood.map.clone();
    map.needsUpdate = true;
    map.repeat.set(Math.max(1, def.w / 2.4), Math.max(1, d / 2.4));
    const norm = textures.wood.normalMap.clone();
    norm.needsUpdate = true;
    norm.repeat.copy(map.repeat);
    const ao = textures.wood.aoMap.clone();
    ao.needsUpdate = true;
    ao.repeat.copy(map.repeat);
    const rough = textures.wood.roughnessMap.clone();
    rough.needsUpdate = true;
    rough.repeat.copy(map.repeat);
    mat = new THREE.MeshPhysicalMaterial({
      map,
      normalMap: norm,
      normalScale: new THREE.Vector2(1.15, 1.15),
      aoMap: ao,
      aoMapIntensity: 0.65,
      roughnessMap: rough,
      roughness: 0.78,
      clearcoat: 0.14,
      clearcoatRoughness: 0.45,
    });
  } else if (def.type === 'crumble') {
    const map = textures.crackedStone.map.clone();
    map.needsUpdate = true;
    map.repeat.set(Math.max(1, def.w / 2), Math.max(1, d / 2));
    const norm = textures.crystalNormal.clone();
    norm.needsUpdate = true;
    norm.repeat.copy(map.repeat);
    mat = new THREE.MeshPhysicalMaterial({
      map,
      normalMap: norm,
      normalScale: new THREE.Vector2(1.4, 1.4),
      emissive: 0xff4512,
      emissiveMap: textures.crackedStone.emissiveMap,
      emissiveIntensity: 0.88,
      roughness: 0.74,
      clearcoat: 0.25,
      clearcoatRoughness: 0.35,
    });
  } else if (def.type === 'moving') {
    mat = new THREE.MeshPhysicalMaterial({
      map: textures.wood.map,
      normalMap: textures.forgedIron.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      color: 0xa4b0c8,
      metalness: 0.65,
      roughness: 0.36,
      clearcoat: 0.38,
      clearcoatRoughness: 0.22,
    });
  } else {
    const isMoss = def.type === 'moss';
    const texSrc = isMoss ? textures.mossStone : textures.stoneBrick;
    mat = createArchitecturalStoneMaterial(texSrc, {
      repeatX: Math.max(1, def.w / 2.8),
      repeatY: Math.max(1, Math.max(def.h, d) / 2.8),
      mossAmount: isMoss ? 0.82 : 0.14,
      wetness: isMoss ? 0.34 : 0.28,
      normalStrength: 1.4,
    });
  }

  const mesh = new THREE.Mesh(new THREE.BoxGeometry(def.w, def.h, d), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  const trimMat = new THREE.MeshPhysicalMaterial({
    map: textures.forgedIron.map,
    normalMap: textures.forgedIron.normalMap,
    normalScale: new THREE.Vector2(0.7, 0.7),
    metalness: 0.86,
    roughness: 0.28,
    clearcoat: 0.34,
    clearcoatRoughness: 0.2,
  });

  if (def.type === 'stone' || def.type === 'moss') {
    const lipMat = createArchitecturalStoneMaterial(textures.stoneBrick, {
      color: def.type === 'moss' ? 0x627a60 : 0x747c90,
      mossAmount: def.type === 'moss' ? 0.65 : 0.12,
      wetness: 0.3,
      repeatX: Math.max(1, def.w / 3.2),
      repeatY: 0.4,
      normalStrength: 1.2,
    });
    const lip = new THREE.Mesh(new THREE.BoxGeometry(def.w + 0.18, 0.18, d + 0.18), lipMat);
    lip.position.y = def.h * 0.5 - 0.08;
    lip.castShadow = true;
    lip.receiveShadow = true;
    group.add(lip);

    if (def.w >= 3 && d >= 3) {
      const corbelGeo = new THREE.BoxGeometry(0.45, 0.4, 0.45);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const corbel = new THREE.Mesh(corbelGeo, trimMat);
          corbel.position.set(sx * (def.w * 0.5 - 0.45), -def.h * 0.5 - 0.16, sz * (d * 0.5 - 0.45));
          group.add(corbel);
        }
      }
    }

    // Subterranean structural stone buttresses plunging into the abyss so rooms look anchored
    if (def.h >= 1.5 && def.w >= 4.5) {
      const pierCount = def.w >= 14 ? 2 : 1;
      const pierGeo = new THREE.CylinderGeometry(0.68, 0.96, 10.5, 8);
      const collarGeo = new THREE.BoxGeometry(1.75, 0.48, 1.75);
      for (let i = 0; i < pierCount; i++) {
        const px = pierCount === 1 ? 0 : (i === 0 ? -def.w * 0.28 : def.w * 0.28);
        const pier = new THREE.Mesh(pierGeo, mat);
        pier.position.set(px, -def.h * 0.5 - 5.2, 0);
        const collar = new THREE.Mesh(collarGeo, trimMat);
        collar.position.set(px, -def.h * 0.5 - 0.24, 0);
        group.add(pier, collar);
      }
    }
  } else if (def.type === 'crumble') {
    const coreSeam = new THREE.Mesh(
      new THREE.BoxGeometry(def.w * 0.78, 0.1, d * 0.78),
      new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0.72 })
    );
    coreSeam.position.y = -def.h * 0.5 - 0.04;
    group.add(coreSeam);
  } else if (def.type === 'wood') {
    const bandGeo = new THREE.BoxGeometry(0.18, def.h + 0.06, d + 0.08);
    for (const side of [-1, 1]) {
      const band = new THREE.Mesh(bandGeo, trimMat);
      band.position.x = side * (def.w * 0.5 - 0.16);
      group.add(band);
    }
    const postGeo = new THREE.BoxGeometry(0.14, 0.34, 0.14);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, trimMat);
        post.position.set(sx * (def.w * 0.5 - 0.2), def.h * 0.5 + 0.14, sz * (d * 0.5 - 0.2));
        group.add(post);
      }
    }
  } else if (def.type === 'moving') {
    const crystalMat = new THREE.MeshBasicMaterial({ color: 0x57e0ff });
    for (const sx of [-def.w * 0.42, def.w * 0.42]) {
      for (const sz of [-d * 0.42, d * 0.42]) {
        const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crystalMat);
        c.position.set(sx, 0.15, sz);
        group.add(c);
      }
    }

    const axis = def.axis || 'x';
    const railLen = def.range * 2 + (axis === 'x' ? def.w : axis === 'z' ? d : 1);
    const railGeo = axis === 'x'
      ? new THREE.BoxGeometry(railLen, 0.14, 0.14)
      : axis === 'z'
        ? new THREE.BoxGeometry(0.14, 0.14, railLen)
        : new THREE.BoxGeometry(0.14, railLen, 0.14);
    const rail = new THREE.Mesh(railGeo, trimMat);
    rail.position.set(def.x, def.y - (axis === 'y' ? 0 : 0.4), def.z ?? 0);
    scene.add(rail);

    const thruster = new THREE.Mesh(
      new THREE.TorusGeometry(0.65, 0.07, 6, 14),
      new THREE.MeshBasicMaterial({ color: 0x57e0ff })
    );
    thruster.rotation.x = Math.PI * 0.5;
    thruster.position.y = -def.h * 0.5 - 0.06;
    group.add(thruster);
  }

  const z = def.z ?? 0;
  const startActive = def.startActive !== false;
  group.position.set(def.x, def.y, z);
  group.visible = startActive;
  scene.add(group);

  return {
    id: uid(),
    ...def,
    z,
    d,
    baseX: def.x,
    baseY: def.y,
    baseZ: z,
    dx: 0,
    dy: 0,
    dz: 0,
    phase: 0,
    active: startActive,
    triggered: false,
    crumbleTimer: 0,
    respawnTimer: 0,
    mesh: group,
    get left() { return this.x - this.w * 0.5; },
    get right() { return this.x + this.w * 0.5; },
    get top() { return this.y + this.h * 0.5; },
    get bottom() { return this.y - this.h * 0.5; },
    get back() { return this.z - this.d * 0.5; },
    get front() { return this.z + this.d * 0.5; },
  };
}

export function updatePlatforms(platforms, dt, particles) {
  for (const p of platforms) {
    p.dx = 0;
    p.dy = 0;
    p.dz = 0;

    if (p.type === 'moving' && p.active) {
      const oldX = p.x;
      const oldY = p.y;
      const oldZ = p.z;
      p.phase += dt * (p.speed || 1.5);
      if (p.axis === 'x') {
        p.x = p.baseX + Math.sin(p.phase) * p.range;
      } else if (p.axis === 'z') {
        p.z = p.baseZ + Math.sin(p.phase) * p.range;
      } else {
        p.y = p.baseY + Math.sin(p.phase) * p.range;
      }
      p.dx = p.x - oldX;
      p.dy = p.y - oldY;
      p.dz = p.z - oldZ;
      p.mesh.position.set(p.x, p.y, p.z);
    } else if (p.type === 'crumble') {
      if (p.active && p.triggered) {
        p.crumbleTimer += dt;
        p.mesh.position.x = p.baseX + Math.sin(p.crumbleTimer * 55) * 0.08;
        p.mesh.position.y = p.baseY - p.crumbleTimer * 0.15;
        p.mesh.position.z = p.baseZ + Math.cos(p.crumbleTimer * 48) * 0.06;
        if (p.crumbleTimer >= 0.65) {
          p.active = false;
          p.triggered = false;
          p.crumbleTimer = 0;
          p.respawnTimer = 2.8;
          p.mesh.visible = false;
          particles.spawnBurst(p.baseX, p.baseY, p.baseZ, {
            count: 14,
            color: 0x7b655c,
            speed: 4,
            gravity: -16,
            life: 0.5,
            emissive: false,
          });
        }
      } else if (!p.active && !p.leverId) {
        p.respawnTimer -= dt;
        if (p.respawnTimer <= 0) {
          p.active = true;
          p.mesh.visible = true;
          p.mesh.position.set(p.baseX, p.baseY, p.baseZ);
        }
      }
    }
  }
}

export function createSpikeStrip(scene, textures, def) {
  const z = def.z ?? 0;
  const d = def.d ?? 2.0;
  const group = new THREE.Group();
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xc2cadb,
    metalness: 0.88,
    roughness: 0.2,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    map: textures.forgedIron.map,
    metalness: 0.78,
    roughness: 0.36,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(def.w, 0.16, d), baseMat);
  base.position.y = 0.08;
  group.add(base);

  const countX = Math.max(2, Math.floor(def.w / 0.55));
  const countZ = Math.max(2, Math.floor(d / 0.65));
  const stepX = def.w / countX;
  const stepZ = d / countZ;
  const coneGeo = new THREE.ConeGeometry(0.16, 0.72, 6);
  const tipMat = new THREE.MeshStandardMaterial({
    color: 0xa82a34,
    metalness: 0.7,
    roughness: 0.25,
  });
  const tipGeo = new THREE.ConeGeometry(0.065, 0.22, 5);

  for (let ix = 0; ix < countX; ix++) {
    for (let iz = 0; iz < countZ; iz++) {
      const sx = -def.w * 0.5 + stepX * (ix + 0.5);
      const sz = -d * 0.5 + stepZ * (iz + 0.5);
      const spike = new THREE.Mesh(coneGeo, metalMat);
      spike.position.set(sx, 0.42, sz);
      spike.castShadow = true;
      const tip = new THREE.Mesh(tipGeo, tipMat);
      tip.position.set(sx, 0.72, sz);
      group.add(spike, tip);
    }
  }

  group.position.set(def.x, def.y, z);
  scene.add(group);

  return {
    id: uid(),
    x: def.x,
    y: def.y,
    z,
    w: def.w,
    d,
    hitbox: {
      left: def.x - def.w * 0.5 + 0.18,
      right: def.x + def.w * 0.5 - 0.18,
      bottom: def.y,
      top: def.y + 0.64,
      back: z - d * 0.5 + 0.18,
      front: z + d * 0.5 - 0.18,
    },
    mesh: group,
  };
}

export function createPendulum(scene, textures, def) {
  const pz = def.pivotZ ?? 0;
  const swingAxis = def.swingAxis || 'x';
  const root = new THREE.Group();
  root.position.set(def.pivotX, def.pivotY, pz);

  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.forgedIron.map,
    metalness: 0.85,
    roughness: 0.32,
  });
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xe3eaf5,
    metalness: 0.92,
    roughness: 0.16,
  });

  const pivotHub = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.75, 10), ironMat);
  pivotHub.rotation.x = swingAxis === 'z' ? 0 : Math.PI / 2;
  pivotHub.rotation.z = swingAxis === 'z' ? Math.PI / 2 : 0;
  root.add(pivotHub);

  const armGroup = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, def.length, 8), ironMat);
  rod.position.y = -def.length * 0.5;
  armGroup.add(rod);

  const axeGroup = new THREE.Group();
  axeGroup.position.y = -def.length + 0.08;
  if (swingAxis === 'z') axeGroup.rotation.y = Math.PI / 2;

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.34), ironMat);
  const crescentL = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.54, 0.14, 10, 1, false, Math.PI * 0.15, Math.PI * 0.7),
    edgeMat
  );
  crescentL.rotation.x = Math.PI * 0.5;
  crescentL.position.set(-0.48, -0.06, 0);
  crescentL.castShadow = true;

  const crescentR = new THREE.Mesh(
    new THREE.CylinderGeometry(0.68, 0.54, 0.14, 10, 1, false, -Math.PI * 0.85, Math.PI * 0.7),
    edgeMat
  );
  crescentR.rotation.x = Math.PI * 0.5;
  crescentR.position.set(0.48, -0.06, 0);
  crescentR.castShadow = true;

  const finial = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.44, 4), edgeMat);
  finial.rotation.z = Math.PI;
  finial.position.set(0, -0.42, 0);

  const coreSigil = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: 0xff5436 })
  );
  coreSigil.position.set(0, 0, 0.18);

  axeGroup.add(collar, crescentL, crescentR, finial, coreSigil);
  armGroup.add(axeGroup);

  root.add(armGroup);
  scene.add(root);

  return {
    ...def,
    pivotZ: pz,
    swingAxis,
    armGroup,
    root,
    bladeX: def.pivotX,
    bladeY: def.pivotY - def.length,
    bladeZ: pz,
    bladeRadius: 0.72,
  };
}

export function updatePendulums(pendulums, time) {
  for (const pen of pendulums) {
    const angle = Math.sin(time * pen.speed + (pen.phase || 0)) * pen.maxAngle;
    if (pen.swingAxis === 'z') {
      pen.armGroup.rotation.x = angle;
      pen.bladeX = pen.pivotX;
      pen.bladeY = pen.pivotY - Math.cos(angle) * pen.length;
      pen.bladeZ = pen.pivotZ + Math.sin(angle) * pen.length;
    } else {
      pen.armGroup.rotation.z = angle;
      pen.bladeX = pen.pivotX + Math.sin(angle) * pen.length;
      pen.bladeY = pen.pivotY - Math.cos(angle) * pen.length;
      pen.bladeZ = pen.pivotZ;
    }
  }
}

export function createCrate(scene, textures, def) {
  const z = def.z ?? 0;
  const mat = new THREE.MeshStandardMaterial({
    map: textures.crateWood.map,
    bumpMap: textures.crateWood.bumpMap,
    bumpScale: 0.08,
    roughnessMap: textures.crateWood.roughnessMap,
    roughness: 0.84,
  });
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.96, 0.96), mat);
  mesh.position.set(def.x, def.y + 0.48, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  return {
    id: uid(),
    x: def.x,
    y: def.y,
    z,
    drop: def.drop || 'coin',
    alive: true,
    mesh,
  };
}

export function createChest(scene, textures, def) {
  const z = def.z ?? 0;
  const group = new THREE.Group();
  group.position.set(def.x, def.y, z);

  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.crateWood.map,
    bumpMap: textures.crateWood.bumpMap,
    bumpScale: 0.06,
    roughness: 0.75,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffcb52,
    metalness: 0.88,
    roughness: 0.22,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.58, 0.78), woodMat);
  base.position.y = 0.29;
  base.castShadow = true;

  const strapMat = new THREE.MeshStandardMaterial({
    map: textures.forgedIron.map,
    metalness: 0.82,
    roughness: 0.3,
  });
  for (const sx of [-0.52, 0.52]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.81), strapMat);
    strap.position.set(sx, 0.3, 0);
    group.add(strap);
  }

  const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.84), goldMat);
  lockPlate.position.y = 0.44;

  const lockJewel = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.08, 0),
    new THREE.MeshBasicMaterial({ color: 0x57e0ff })
  );
  lockJewel.position.set(0, 0.44, 0.43);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 0.58, -0.39);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 1.15, 10, 1, false, 0, Math.PI), woodMat);
  lid.rotation.z = Math.PI / 2;
  lid.position.set(0, 0, 0.39);
  lid.castShadow = true;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.09, 0.82), goldMat);
  trim.position.set(0, 0.02, 0.39);
  lidPivot.add(lid, trim);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xffd257,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  glow.position.y = 0.65;
  glow.scale.set(2.0, 2.0, 1);

  group.add(base, lockPlate, lockJewel, lidPivot, glow);
  scene.add(group);

  return {
    id: uid(),
    x: def.x,
    y: def.y,
    z,
    opened: false,
    lidPivot,
    glow,
    group,
  };
}

export function createLever(scene, textures, def) {
  const z = def.z ?? 0;
  const group = new THREE.Group();
  group.position.set(def.x, def.y, z);

  const baseMat = new THREE.MeshStandardMaterial({
    map: textures.stoneBrick.map,
    roughness: 0.85,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.forgedIron.map,
    metalness: 0.82,
    roughness: 0.32,
  });
  const crystalMat = new THREE.MeshBasicMaterial({ color: 0xff9d2e });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.36, 0.68), baseMat);
  plinth.position.y = 0.18;
  plinth.castShadow = true;

  const armPivot = new THREE.Group();
  armPivot.position.y = 0.34;
  armPivot.rotation.z = 0.52;

  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.85, 6), ironMat);
  rod.position.y = 0.42;
  const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), crystalMat);
  orb.position.y = 0.88;
  armPivot.add(rod, orb);

  group.add(plinth, armPivot);
  scene.add(group);

  return {
    id: uid(),
    x: def.x,
    y: def.y,
    z,
    leverId: def.leverId,
    activated: false,
    armPivot,
    crystalMat,
    group,
  };
}

export function createExplosiveBarrel(scene, textures, def) {
  const z = def.z ?? 0;
  const group = new THREE.Group();
  group.position.set(def.x, def.y, z);

  const barrelMat = new THREE.MeshStandardMaterial({
    map: textures.wood.map,
    color: 0xc2382b,
    roughness: 0.68,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    map: textures.forgedIron.map,
    metalness: 0.8,
    roughness: 0.35,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.38, 1.02, 10), barrelMat);
  body.position.y = 0.51;
  body.castShadow = true;

  const band1 = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.04, 6, 12), bandMat);
  band1.rotation.x = Math.PI / 2;
  band1.position.y = 0.78;
  const band2 = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.04, 6, 12), bandMat);
  band2.rotation.x = Math.PI / 2;
  band2.position.y = 0.25;

  const runeMark = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.14, 0),
    new THREE.MeshBasicMaterial({ color: 0xff9a2e })
  );
  runeMark.position.set(0, 0.52, 0.42);

  group.add(body, band1, band2, runeMark);
  scene.add(group);

  return {
    id: uid(),
    x: def.x,
    y: def.y,
    z,
    alive: true,
    ignited: false,
    fuseTimer: 0,
    barrelMat,
    group,
  };
}

export function createUpdraft(scene, textures, def) {
  const z = def.z ?? 0;
  const group = new THREE.Group();
  group.position.set(def.x, def.y, z);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.runicObsidian.map,
    emissive: 0x26cfff,
    emissiveMap: textures.runicObsidian.emissiveMap,
    emissiveIntensity: 0.9,
    roughness: 0.75,
  });

  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 0.22, 10), stoneMat);
  pad.position.y = 0.11;
  group.add(pad);

  const rings = [];
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(
      new THREE.TorusGeometry(0.62 - i * 0.08, 0.035, 6, 16),
      new THREE.MeshBasicMaterial({
        color: 0x72ebff,
        transparent: true,
        opacity: 0.65,
      })
    );
    r.rotation.x = Math.PI / 2;
    r.position.y = 0.5 + i * 0.9;
    group.add(r);
    rings.push(r);
  }

  scene.add(group);
  return {
    id: uid(),
    x: def.x,
    y: def.y,
    z,
    boost: def.boost || 18.5,
    rings,
    group,
  };
}

export function createCollectible(scene, textures, def) {
  const z = def.z ?? 0;
  const group = new THREE.Group();
  let color = 0xffd24c;
  let coreMesh;

  if (def.type === 'coin') {
    color = 0xffd24c;
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: 0x8a5800,
      emissiveIntensity: 0.45,
      metalness: 0.85,
      roughness: 0.2,
    });
    coreMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.1, 10), mat);
    coreMesh.rotation.x = Math.PI / 2;
  } else if (def.type === 'gem') {
    color = 0xff2d55;
    const mat = new THREE.MeshStandardMaterial({
      color,
      emissive: 0x990b28,
      emissiveIntensity: 0.75,
      metalness: 0.3,
      roughness: 0.1,
    });
    coreMesh = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), mat);
  } else if (def.type === 'key') {
    color = 0x57e0ff;
    coreMesh = new THREE.Group();
    const keyMat = new THREE.MeshStandardMaterial({
      color: 0x9af2ff,
      emissive: 0x26b7ff,
      emissiveIntensity: 0.95,
      metalness: 0.65,
      roughness: 0.2,
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 8, 16), keyMat);
    ring.position.y = 0.24;
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.48, 0.08), keyMat);
    shaft.position.y = -0.08;
    const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.08), keyMat);
    tooth1.position.set(0.1, -0.24, 0);
    const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.08), keyMat);
    tooth2.position.set(0.08, -0.1, 0);
    coreMesh.add(ring, shaft, tooth1, tooth2);
  } else {
    color = 0x4dff88;
    coreMesh = new THREE.Group();
    const bottle = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshStandardMaterial({
        color: 0xff3b5c,
        emissive: 0xb81030,
        emissiveIntensity: 0.85,
        roughness: 0.15,
      })
    );
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.1, 0.18, 8),
      new THREE.MeshStandardMaterial({ color: 0xe6d4a8 })
    );
    neck.position.y = 0.24;
    coreMesh.add(bottle, neck);
  }

  group.add(coreMesh);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color,
      transparent: true,
      opacity: def.type === 'key' ? 0.9 : 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.scale.setScalar(def.type === 'key' ? 2.2 : 1.2);
  group.add(halo);

  if (def.type === 'key') {
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.1, 0.38, 9.5, 8, 1, true),
      new THREE.MeshBasicMaterial({
        color: 0x57e0ff,
        transparent: true,
        opacity: 0.22,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      })
    );
    beam.position.y = 4.6;
    group.add(beam);
  }

  group.position.set(def.x, def.y, z);
  scene.add(group);

  return {
    id: uid(),
    x: def.x,
    y: def.y,
    z,
    baseY: def.y,
    vy: def.popVy || 0,
    vx: def.popVx || 0,
    vz: def.popVz || 0,
    type: def.type,
    collected: false,
    phase: Math.random() * Math.PI * 2,
    mesh: group,
    coreMesh,
  };
}

export function createCheckpoint(scene, textures, def) {
  const z = def.z ?? 0;
  const group = new THREE.Group();
  group.position.set(def.x, def.y, z);

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneBrick.map,
    bumpMap: textures.stoneBrick.bumpMap,
    bumpScale: 0.06,
    roughness: 0.85,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.forgedIron.map,
    metalness: 0.82,
    roughness: 0.32,
  });

  const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.46, 0.85, 8), stoneMat);
  ped.position.y = 0.42;
  ped.castShadow = true;
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.25, 0.34, 8), ironMat);
  bowl.position.y = 0.96;

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.74, 7),
    new THREE.MeshBasicMaterial({ color: 0x57e0ff })
  );
  flame.position.y = 1.42;
  flame.visible = false;

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0x57e0ff,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.position.y = 1.42;
  halo.scale.set(2.6, 2.6, 1);
  halo.visible = false;

  group.add(ped, bowl, flame, halo);
  scene.add(group);

  return {
    x: def.x,
    y: def.y,
    z,
    lit: false,
    flame,
    halo,
    group,
  };
}

export function createGate(scene, textures, def) {
  const z = def.z ?? 0;
  const group = new THREE.Group();
  group.position.set(def.x, def.y, z);
  if (def.facing === 'west') {
    group.rotation.y = Math.PI / 2;
  }

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneBrick.map,
    bumpMap: textures.stoneBrick.bumpMap,
    bumpScale: 0.08,
    roughness: 0.85,
  });
  const ironMat = new THREE.MeshStandardMaterial({
    map: textures.forgedIron.map,
    metalness: 0.85,
    roughness: 0.3,
  });

  const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.8, 1.45), stoneMat);
  leftPillar.position.set(-1.35, 1.9, 0);
  leftPillar.castShadow = true;
  const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 3.8, 1.45), stoneMat);
  rightPillar.position.set(1.35, 1.9, 0);
  rightPillar.castShadow = true;
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.8, 1.65), stoneMat);
  lintel.position.set(0, 3.85, 0);
  lintel.castShadow = true;

  // Sculpted stepped plinths, gothic pediment cap & side iron braziers
  const plinthGeo = new THREE.BoxGeometry(1.05, 0.35, 1.8);
  const leftPlinth = new THREE.Mesh(plinthGeo, stoneMat);
  leftPlinth.position.set(-1.35, 0.175, 0);
  const rightPlinth = new THREE.Mesh(plinthGeo, stoneMat);
  rightPlinth.position.set(1.35, 0.175, 0);

  const capGeo = new THREE.BoxGeometry(2.6, 0.42, 1.35);
  const crownCap = new THREE.Mesh(capGeo, stoneMat);
  crownCap.position.set(0, 4.35, 0);

  for (const sx of [-1.45, 1.45]) {
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.12, 0.22, 8), ironMat);
    bowl.position.set(sx, 3.92, 0.85);
    const brazierFlame = new THREE.Mesh(
      new THREE.ConeGeometry(0.14, 0.34, 6),
      new THREE.MeshBasicMaterial({ color: 0xffa63d })
    );
    brazierFlame.position.set(sx, 4.18, 0.85);
    group.add(bowl, brazierFlame);
  }

  const portalRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.02, 0.045, 6, 20),
    new THREE.MeshBasicMaterial({
      color: 0x62ebff,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  portalRing.position.set(0, 1.85, 0.04);

  const barsGroup = new THREE.Group();
  for (let bx = -0.8; bx <= 0.81; bx += 0.4) {
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 3.3, 6), ironMat);
    bar.position.set(bx, 1.65, 0);
    barsGroup.add(bar);
  }
  const cross = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 0.14), ironMat);
  cross.position.set(0, 1.45, 0);
  barsGroup.add(cross);

  const portalMat = new THREE.MeshBasicMaterial({
    color: 0x3ac8ff,
    transparent: true,
    opacity: 0.22,
    side: THREE.DoubleSide,
  });
  const portalPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 3.3), portalMat);
  portalPlane.position.set(0, 1.7, 0);

  const lockOrbMat = new THREE.MeshBasicMaterial({ color: 0xff4444 });
  const lockOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), lockOrbMat);
  lockOrb.position.set(0, 4.88, 0);

  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: textures.glow,
      color: 0xff4444,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    })
  );
  halo.position.set(0, 4.88, 0);
  halo.scale.set(2.4, 2.4, 1);

  group.add(
    leftPillar,
    rightPillar,
    leftPlinth,
    rightPlinth,
    lintel,
    crownCap,
    portalRing,
    barsGroup,
    portalPlane,
    lockOrb,
    halo
  );
  scene.add(group);

  return {
    x: def.x,
    y: def.y,
    z,
    unlocked: false,
    openProgress: 0,
    barsGroup,
    portalPlane,
    portalRing,
    lockOrb,
    halo,
    group,
  };
}

function attachEnemyHpBar(root, yOffset, width = 1.0) {
  const bg = new THREE.Mesh(
    new THREE.PlaneGeometry(width, 0.12),
    new THREE.MeshBasicMaterial({ color: 0x15131c, side: THREE.DoubleSide })
  );
  bg.position.set(0, 0, 0);

  const fill = new THREE.Mesh(
    new THREE.PlaneGeometry(width - 0.04, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xe8424f, side: THREE.DoubleSide })
  );
  fill.position.set(0, 0, 0.01);

  const holder = new THREE.Group();
  holder.position.set(0, yOffset, 0);
  holder.add(bg, fill);
  holder.visible = false;
  root.add(holder);
  return { holder, fill, width: width - 0.04 };
}

export function createEnemy(scene, textures, def) {
  const id = uid();
  const z = def.z ?? 0;
  const root = new THREE.Group();
  root.position.set(def.x, def.y, z);

  const entity = {
    id,
    type: def.type,
    x: def.x,
    y: def.y,
    z,
    homeX: def.x,
    homeZ: z,
    patrolRadius: def.patrolRadius ?? 3.2,
    minX: def.minX ?? def.x - (def.patrolRadius ?? 3.2),
    maxX: def.maxX ?? def.x + (def.patrolRadius ?? 3.2),
    minZ: def.minZ ?? z - (def.patrolRadius ?? 3.2),
    maxZ: def.maxZ ?? z + (def.patrolRadius ?? 3.2),
    vx: 0,
    vy: 0,
    vz: 0,
    dirX: -1,
    dirZ: 0,
    facingYaw: Math.PI,
    baseY: def.y,
    alive: true,
    hp: 2,
    maxHp: 2,
    halfW: 0.42,
    height: 1.55,
    flashTimer: 0,
    stunTimer: 0,
    aiTimer: Math.random() * 1.5,
    state: 'patrol',
    phase: Math.random() * Math.PI * 2,
    root,
    parts: {},
    hpBar: null,
  };

  if (def.type === 'skeleton') {
    entity.hp = 2;
    entity.maxHp = 2;
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xe3dccb, roughness: 0.6 });
    const darkMat = new THREE.MeshStandardMaterial({
      map: textures.forgedIron.map,
      color: 0x3b3e4a,
      metalness: 0.78,
      roughness: 0.34,
    });
    const steelBladeMat = new THREE.MeshStandardMaterial({ color: 0xd0d8e6, metalness: 0.9, roughness: 0.18 });
    const clothMat = new THREE.MeshStandardMaterial({ color: 0x5c1922, roughness: 0.85 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });

    const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.56, 6), boneMat);
    leftLeg.position.set(0, 0.28, -0.14);
    const rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.56, 6), boneMat);
    rightLeg.position.set(0, 0.28, 0.14);

    const spine = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.58, 6), boneMat);
    spine.position.y = 0.84;
    spine.castShadow = true;
    for (let r = 0; r < 3; r++) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.075, 0.42), boneMat);
      rib.position.set(0.02, 0.72 + r * 0.14, 0);
      root.add(rib);
    }
    for (const sz of [-0.25, 0.25]) {
      const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 6), darkMat);
      pauldron.position.set(0, 1.08, sz);
      root.add(pauldron);
    }

    const cape = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.68, 0.4), clothMat);
    cape.position.set(-0.21, 0.78, 0);

    const skull = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), boneMat);
    skull.position.set(0.03, 1.35, 0);
    skull.castShadow = true;
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.26), boneMat);
    jaw.position.set(0.07, 1.18, 0);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.23, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.52), darkMat);
    helm.position.set(0.02, 1.44, 0);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), eyeMat);
    eyeL.position.set(0.19, 1.37, -0.09);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), eyeMat);
    eyeR.position.set(0.19, 1.37, 0.09);

    const sword = new THREE.Group();
    sword.position.set(0.22, 0.88, 0.25);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.24, 0.08), darkMat);
    guard.position.set(0.08, 0, 0);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.09, 0.04), steelBladeMat);
    blade.position.set(0.45, 0, 0);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 4), steelBladeMat);
    tip.rotation.z = -Math.PI * 0.5;
    tip.position.set(0.88, 0, 0);
    sword.add(guard, blade, tip);

    root.add(leftLeg, rightLeg, spine, cape, skull, jaw, helm, eyeL, eyeR, sword);
    entity.parts = { leftLeg, rightLeg, sword, mats: [boneMat, darkMat] };
    entity.hpBar = attachEnemyHpBar(root, 1.9, 0.95);
  } else if (def.type === 'shield_knight') {
    entity.hp = 4;
    entity.maxHp = 4;
    entity.halfW = 0.48;
    entity.height = 1.72;
    const armorMat = new THREE.MeshStandardMaterial({
      map: textures.forgedIron.map,
      color: 0x4b5568,
      metalness: 0.84,
      roughness: 0.28,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xdfb152, metalness: 0.88, roughness: 0.24 });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff8c2e });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.18), armorMat);
    leftLeg.position.set(0, 0.29, -0.15);
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.58, 0.18), armorMat);
    rightLeg.position.set(0, 0.29, 0.15);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.65, 0.52), armorMat);
    torso.position.y = 0.92;
    torso.castShadow = true;

    for (const sz of [-0.32, 0.32]) {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), trimMat);
      sh.position.set(0, 1.18, sz);
      root.add(sh);
    }

    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.42, 8), armorMat);
    helm.position.set(0.02, 1.48, 0);
    helm.castShadow = true;
    const crest = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.08), trimMat);
    crest.position.set(-0.02, 1.72, 0);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.075, 0.28), eyeMat);
    visor.position.set(0.18, 1.48, 0);

    const shield = new THREE.Group();
    shield.position.set(0.44, 0.86, 0);
    const shieldBody = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 0.66), armorMat);
    shieldBody.castShadow = true;
    const shieldTrim = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.1, 0.1), trimMat);
    const shieldCross = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.68), trimMat);
    shieldCross.position.y = 0.12;
    const shieldBoss = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), trimMat);
    shieldBoss.position.set(0.06, 0.12, 0);
    shield.add(shieldBody, shieldTrim, shieldCross, shieldBoss);

    const mace = new THREE.Group();
    mace.position.set(0.18, 0.94, 0.36);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.68, 6), armorMat);
    shaft.rotation.z = -Math.PI * 0.5;
    shaft.position.x = 0.24;
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 0), trimMat);
    head.position.x = 0.58;
    head.castShadow = true;
    mace.add(shaft, head);

    root.add(leftLeg, rightLeg, torso, helm, crest, visor, shield, mace);
    entity.parts = { leftLeg, rightLeg, mace, shield, mats: [armorMat, trimMat] };
    entity.hpBar = attachEnemyHpBar(root, 2.1, 1.15);
  } else if (def.type === 'bat') {
    entity.hp = 1;
    entity.maxHp = 1;
    entity.halfW = 0.45;
    entity.height = 0.7;
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x352248, roughness: 0.68 });
    const wingMat = new THREE.MeshStandardMaterial({ color: 0x623984, roughness: 0.76, side: THREE.DoubleSide });
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffd046 });

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), bodyMat);
    body.scale.set(1.15, 0.9, 0.9);
    body.position.y = 0.35;
    body.castShadow = true;

    const earL = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), bodyMat);
    earL.position.set(0.08, 0.58, -0.11);
    const earR = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.2, 4), bodyMat);
    earR.position.set(0.08, 0.58, 0.11);

    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), eyeMat);
    eyeL.position.set(0.22, 0.4, -0.1);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 6), eyeMat);
    eyeR.position.set(0.22, 0.4, 0.1);

    const makeWing = (zSign) => {
      const wGroup = new THREE.Group();
      wGroup.position.set(-0.04, 0.38, zSign * 0.18);
      const spar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.66, 5), bodyMat);
      spar.rotation.x = Math.PI * 0.5;
      spar.position.z = zSign * 0.33;
      const membrane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.66), wingMat);
      membrane.rotation.x = -Math.PI * 0.5;
      membrane.position.set(-0.08, 0, zSign * 0.33);
      wGroup.add(spar, membrane);
      return wGroup;
    };
    const wingL = makeWing(-1);
    wingL.rotation.x = Math.PI * 0.25;
    const wingR = makeWing(1);
    wingR.rotation.x = -Math.PI * 0.25;

    root.add(body, earL, earR, eyeL, eyeR, wingL, wingR);
    entity.parts = { wingL, wingR, mats: [bodyMat, wingMat] };
  } else if (def.type === 'cultist') {
    entity.hp = 3;
    entity.maxHp = 3;
    entity.halfW = 0.42;
    entity.height = 1.75;
    const robeMat = new THREE.MeshStandardMaterial({ color: 0x451f63, roughness: 0.72 });
    const hoodMat = new THREE.MeshStandardMaterial({ color: 0x260f3a, roughness: 0.8 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xd9a84e, metalness: 0.82, roughness: 0.26 });
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xd057ff });

    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.46, 1.38, 8), robeMat);
    robe.position.y = 0.75;
    robe.castShadow = true;
    const stole = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 6, 12), goldMat);
    stole.rotation.x = Math.PI * 0.45;
    stole.position.y = 1.24;
    const hood = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.56, 8), hoodMat);
    hood.position.y = 1.56;
    const eyeGlow = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.2), orbMat);
    eyeGlow.position.set(0.16, 1.46, 0);

    const runeHalo = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.032, 6, 16), orbMat);
    runeHalo.position.set(-0.15, 1.52, 0);
    runeHalo.rotation.y = Math.PI * 0.5;
    for (let s = 0; s < 3; s++) {
      const a = (s / 3) * Math.PI * 2;
      const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.08, 0), orbMat);
      shard.position.set(Math.cos(a) * 0.44, Math.sin(a) * 0.44, 0);
      runeHalo.add(shard);
    }

    const staff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.04, 1.65, 6),
      new THREE.MeshStandardMaterial({ color: 0x4a3322 })
    );
    staff.position.set(0.36, 0.9, 0.28);
    const staffCrown = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 12, Math.PI * 1.4), goldMat);
    staffCrown.position.set(0.36, 1.78, 0.28);
    staffCrown.rotation.z = -Math.PI * 0.2;
    const staffOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), orbMat);
    staffOrb.position.set(0.36, 1.78, 0.28);

    root.add(robe, stole, hood, eyeGlow, runeHalo, staff, staffCrown, staffOrb);
    entity.parts = { staffOrb, runeHalo, orbMat, mats: [robeMat, hoodMat] };
    entity.hpBar = attachEnemyHpBar(root, 2.15, 1.0);
  } else if (def.type === 'boss') {
    entity.hp = 18;
    entity.maxHp = 18;
    entity.halfW = 1.0;
    entity.height = 3.1;
    entity.activated = false;
    entity.state = 'idle';
    entity.aiTimer = 1.2;

    const ironMat = new THREE.MeshStandardMaterial({
      map: textures.forgedIron.map,
      bumpMap: textures.forgedIron.bumpMap,
      bumpScale: 0.08,
      color: 0x424656,
      metalness: 0.86,
      roughness: 0.26,
    });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xe0a240, metalness: 0.9, roughness: 0.22 });
    const coreMat = new THREE.MeshBasicMaterial({ color: 0xff5e24 });

    const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.05, 0.54), ironMat);
    leftLeg.position.set(0, 0.52, -0.38);
    leftLeg.castShadow = true;
    const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.05, 0.54), ironMat);
    rightLeg.position.set(0, 0.52, 0.38);
    rightLeg.castShadow = true;

    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.32, 1.38), ironMat);
    torso.position.y = 1.68;
    torso.castShadow = true;

    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.05, 1.1), ironMat);
    chestPlate.position.set(0.54, 1.68, 0);
    for (let v = -1; v <= 1; v++) {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.07, 0.72), coreMat);
      vent.position.set(0.66, 1.45 + v * 0.24, 0);
      root.add(vent);
    }
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.36, 0), coreMat);
    core.position.set(0.62, 1.78, 0);

    const shoulderL = new THREE.Group();
    shoulderL.position.set(0, 2.26, -0.86);
    shoulderL.add(
      new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.58), trimMat),
      (() => { const s = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 5), ironMat); s.position.set(0, 0.4, -0.15); s.rotation.x = -0.35; return s; })()
    );
    const shoulderR = new THREE.Group();
    shoulderR.position.set(0, 2.26, 0.86);
    shoulderR.add(
      new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.52, 0.58), trimMat),
      (() => { const s = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.42, 5), ironMat); s.position.set(0, 0.4, 0.15); s.rotation.x = 0.35; return s; })()
    );

    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.44, 0.74, 8), ironMat);
    helm.position.y = 2.68;
    helm.castShadow = true;
    const crownBand = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.055, 6, 12), trimMat);
    crownBand.rotation.x = Math.PI * 0.5;
    crownBand.position.y = 2.94;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.54), coreMat);
    visor.position.set(0.34, 2.66, 0);

    const hornL = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.68, 6), trimMat);
    hornL.position.set(0, 3.22, -0.36);
    hornL.rotation.x = -0.38;
    const hornR = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.68, 6), trimMat);
    hornR.position.set(0, 3.22, 0.36);
    hornR.rotation.x = 0.38;

    const weaponArm = new THREE.Group();
    weaponArm.position.set(0.15, 2.0, 0.86);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 2.05, 8), ironMat);
    shaft.rotation.z = -Math.PI * 0.5;
    shaft.position.set(0.95, -0.25, 0);
    const hammerHead = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.98, 0.64), trimMat);
    hammerHead.position.set(1.9, -0.25, 0);
    hammerHead.castShadow = true;
    const hammerCore = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.22, 0.7), coreMat);
    hammerCore.position.set(1.9, -0.25, 0);
    const hammerSpike = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.45, 5), ironMat);
    hammerSpike.rotation.z = -Math.PI * 0.5;
    hammerSpike.position.set(2.38, -0.25, 0);
    weaponArm.add(shaft, hammerHead, hammerCore, hammerSpike);

    const aura = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: textures.glow,
        color: 0xff5a22,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    aura.position.set(0, 1.8, 0);
    aura.scale.set(4.8, 4.8, 1);

    root.add(leftLeg, rightLeg, torso, chestPlate, core, shoulderL, shoulderR, helm, crownBand, visor, hornL, hornR, weaponArm, aura);
    entity.parts = { leftLeg, rightLeg, core, coreMat, weaponArm, aura, mats: [ironMat, trimMat] };
  }

  scene.add(root);
  return entity;
}

export function spawnProjectile(scene, textures, projectiles, {
  x,
  y,
  z = 0,
  vx,
  vy,
  vz = 0,
  color = 0xd057ff,
  radius = 0.28,
  gravity = 0,
  life = 3.5,
  slashable = true,
  isShockwave = false,
}) {
  const group = new THREE.Group();
  const geo = isShockwave
    ? new THREE.CylinderGeometry(0.45, 0.55, 0.55, 8)
    : new THREE.SphereGeometry(radius, 10, 10);
  const meshMat = new THREE.MeshBasicMaterial({ color });
  const mesh = new THREE.Mesh(geo, meshMat);
  group.add(mesh);

  const haloMat = new THREE.SpriteMaterial({
    map: textures.glow,
    color,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const halo = new THREE.Sprite(haloMat);
  halo.scale.setScalar(isShockwave ? 1.8 : 1.35);
  group.add(halo);

  group.position.set(x, y, z);
  scene.add(group);

  projectiles.push({
    id: uid(),
    x,
    y,
    z,
    vx,
    vy,
    vz,
    radius,
    gravity,
    life,
    slashable,
    isShockwave,
    isFriendly: false,
    alive: true,
    mesh: group,
    meshMat,
    haloMat,
  });
}

function clampToHomeCircle(e) {
  if (e.type === 'boss') {
    e.x = THREE.MathUtils.clamp(e.x, e.minX, e.maxX);
    e.z = THREE.MathUtils.clamp(e.z, e.minZ, e.maxZ);
    return;
  }
  const dx = e.x - e.homeX;
  const dz = e.z - e.homeZ;
  const d = Math.hypot(dx, dz);
  if (d > e.patrolRadius) {
    e.x = e.homeX + (dx / d) * e.patrolRadius;
    e.z = e.homeZ + (dz / d) * e.patrolRadius;
  }
}

export function updateEnemies(enemies, player, dt, time, scene, textures, projectiles, particles, audio, cameraPos, callbacks) {
  for (const e of enemies) {
    if (!e.alive) continue;

    if (e.hpBar) {
      if (e.hp < e.maxHp) {
        e.hpBar.holder.visible = true;
        const ratio = Math.max(0, e.hp / e.maxHp);
        e.hpBar.fill.scale.x = Math.max(0.01, ratio);
        e.hpBar.fill.position.x = -(e.hpBar.width * (1 - ratio)) * 0.5;
        e.hpBar.holder.lookAt(cameraPos);
      } else {
        e.hpBar.holder.visible = false;
      }
    }

    if (e.flashTimer > 0) {
      e.flashTimer -= dt;
      for (const m of e.parts.mats || []) {
        m.emissive?.setHex(e.flashTimer > 0 ? 0xffffff : 0x000000);
        if (m.emissiveIntensity !== undefined) {
          m.emissiveIntensity = e.flashTimer > 0 ? 0.65 : 0;
        }
      }
    }

    if (e.stunTimer > 0) {
      e.stunTimer -= dt;
      e.root.position.set(e.x + Math.sin(time * 40) * 0.04, e.y, e.z);
      continue;
    }

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dz = player.z - e.z;
    const horizDist = Math.hypot(dx, dz);
    const dist = Math.hypot(dx, dy, dz);

    if (e.type === 'skeleton' || e.type === 'shield_knight') {
      const seesPlayer = Math.abs(dy) < 2.5 && horizDist < 8.5;
      const baseSpeed = e.type === 'shield_knight' ? 1.7 : 2.1;
      const chaseSpeed = e.type === 'shield_knight' ? 3.2 : 4.3;
      const speed = seesPlayer ? chaseSpeed : baseSpeed;

      if (seesPlayer && horizDist > 0.25) {
        e.dirX = dx / horizDist;
        e.dirZ = dz / horizDist;
        e.x += e.dirX * speed * dt;
        e.z += e.dirZ * speed * dt;
      } else {
        e.phase += dt * 0.85;
        const targetX = e.homeX + Math.cos(e.phase) * (e.patrolRadius * 0.72);
        const targetZ = e.homeZ + Math.sin(e.phase) * (e.patrolRadius * 0.72);
        const px = targetX - e.x;
        const pz = targetZ - e.z;
        const pLen = Math.hypot(px, pz);
        if (pLen > 0.05) {
          e.dirX = px / pLen;
          e.dirZ = pz / pLen;
          e.x += e.dirX * speed * dt;
          e.z += e.dirZ * speed * dt;
        }
      }
      clampToHomeCircle(e);

      const stride = Math.sin(time * (seesPlayer ? 12 : 7) + e.phase) * 0.55;
      e.parts.leftLeg.rotation.z = stride;
      e.parts.rightLeg.rotation.z = -stride;
      if (e.parts.sword) e.parts.sword.rotation.z = Math.sin(time * 8 + e.phase) * 0.18;
      if (e.parts.mace) e.parts.mace.rotation.z = Math.sin(time * 7 + e.phase) * 0.22;
    } else if (e.type === 'bat') {
      if (e.state === 'patrol') {
        e.phase += dt * 1.8;
        e.x = e.homeX + Math.cos(e.phase) * (e.patrolRadius * 0.65);
        e.z = e.homeZ + Math.sin(e.phase) * (e.patrolRadius * 0.65);
        e.y = e.baseY + Math.sin(e.phase * 2) * 0.45;
        if (horizDist > 0.1) {
          e.dirX = dx / horizDist;
          e.dirZ = dz / horizDist;
        }
        if (dist < 8.5 && player.y <= e.y + 1.4) {
          e.state = 'swoop';
          e.aiTimer = 0.9;
          const inv = 1 / Math.max(0.1, horizDist);
          e.vx = dx * inv * 6.2;
          e.vz = dz * inv * 6.2;
          e.vy = THREE.MathUtils.clamp((dy + 0.7) * 1.8, -6.0, 2.0);
        }
      } else if (e.state === 'swoop') {
        e.aiTimer -= dt;
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.y += e.vy * dt;
        e.vy += 4.5 * dt;
        if (e.aiTimer <= 0 || e.y >= e.baseY) {
          e.state = 'recover';
          e.aiTimer = 1.1;
        }
      } else {
        e.aiTimer -= dt;
        e.y += (e.baseY - e.y) * Math.min(1, dt * 3.5);
        e.x += (e.homeX - e.x) * Math.min(1, dt * 2.0);
        e.z += (e.homeZ - e.z) * Math.min(1, dt * 2.0);
        if (e.aiTimer <= 0) e.state = 'patrol';
      }
      const flap = Math.sin(time * 18 + e.phase) * 0.55;
      e.parts.wingL.rotation.x = Math.PI * 0.35 + flap;
      e.parts.wingR.rotation.x = -Math.PI * 0.35 - flap;
    } else if (e.type === 'cultist') {
      if (horizDist > 0.1) {
        e.dirX = dx / horizDist;
        e.dirZ = dz / horizDist;
      }
      e.phase += dt * 2.4;
      e.y = e.baseY + Math.sin(e.phase) * 0.25;
      e.parts.runeHalo.rotation.z += dt * 2.5;
      e.aiTimer -= dt;

      if (e.state === 'patrol' && dist < 13.5 && e.aiTimer <= 0) {
        e.state = 'charge';
        e.aiTimer = 0.45;
      } else if (e.state === 'charge') {
        e.parts.staffOrb.scale.setScalar(1.3 + Math.sin(time * 28) * 0.3);
        if (e.aiTimer <= 0) {
          e.state = 'patrol';
          e.aiTimer = 2.3;
          e.parts.staffOrb.scale.setScalar(1);
          const len = Math.max(0.1, dist);
          const spd = 7.4;
          spawnProjectile(scene, textures, projectiles, {
            x: e.x + e.dirX * 0.55,
            y: e.y + 1.4,
            z: e.z + e.dirZ * 0.55,
            vx: (dx / len) * spd,
            vy: ((dy + 0.3) / len) * spd,
            vz: (dz / len) * spd,
            color: 0xd057ff,
            radius: 0.28,
            slashable: true,
          });
        }
      }
    } else if (e.type === 'boss') {
      if (!e.activated) {
        e.y = e.baseY;
        e.root.position.set(e.x, e.y, e.z);
        e.root.rotation.y = Math.PI;
        continue;
      }

      const enraged = e.hp <= e.maxHp * 0.5;
      const spdMult = enraged ? 1.32 : 1.0;
      e.parts.core.rotation.y += dt * (enraged ? 6 : 3);
      e.parts.aura.material.opacity = enraged ? 0.85 : 0.48;
      e.parts.coreMat.color.setHex(enraged ? 0xff2b17 : 0xff7722);

      e.aiTimer -= dt;

      if (e.state === 'idle') {
        if (horizDist > 0.2) {
          e.dirX = dx / horizDist;
          e.dirZ = dz / horizDist;
        }
        if (horizDist > 3.2) {
          e.x += e.dirX * 2.5 * spdMult * dt;
          e.z += e.dirZ * 2.5 * spdMult * dt;
        }
        e.parts.weaponArm.rotation.z = -0.25 + Math.sin(time * 4) * 0.1;
        if (e.aiTimer <= 0) {
          const roll = Math.random();
          if (roll < 0.38) {
            e.state = 'windup_charge';
            e.aiTimer = 0.62 / spdMult;
          } else if (roll < 0.72) {
            e.state = 'windup_slam';
            e.aiTimer = 0.52 / spdMult;
          } else {
            e.state = 'volley';
            e.aiTimer = 0.45 / spdMult;
          }
        }
      } else if (e.state === 'windup_charge') {
        if (horizDist > 0.2) {
          e.dirX = dx / horizDist;
          e.dirZ = dz / horizDist;
        }
        e.parts.weaponArm.rotation.z = 1.1;
        if (e.aiTimer <= 0) {
          e.state = 'charging';
          e.aiTimer = 0.72;
          e.vx = e.dirX * 13.0 * spdMult;
          e.vz = e.dirZ * 13.0 * spdMult;
          audio.playBossSlam();
        }
      } else if (e.state === 'charging') {
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.parts.weaponArm.rotation.z = -0.8;
        if (e.x <= e.minX || e.x >= e.maxX || e.z <= e.minZ || e.z >= e.maxZ || e.aiTimer <= 0) {
          clampToHomeCircle(e);
          e.state = 'recover';
          e.aiTimer = 0.95 / spdMult;
        }
      } else if (e.state === 'windup_slam') {
        if (horizDist > 0.2) {
          e.dirX = dx / horizDist;
          e.dirZ = dz / horizDist;
        }
        e.parts.weaponArm.rotation.z = 1.45;
        if (e.aiTimer <= 0) {
          e.state = 'air_slam';
          e.vy = 14.5;
          e.vx = THREE.MathUtils.clamp(dx * 1.25, -9.5, 9.5);
          e.vz = THREE.MathUtils.clamp(dz * 1.25, -9.5, 9.5);
        }
      } else if (e.state === 'air_slam') {
        e.x += e.vx * dt;
        e.z += e.vz * dt;
        e.y += e.vy * dt;
        e.vy -= 30 * dt;
        if (e.y <= e.baseY) {
          e.y = e.baseY;
          e.vy = 0;
          e.state = 'recover';
          e.aiTimer = 1.15 / spdMult;
          audio.playBossSlam();
          callbacks?.onBossSlam?.(e.x, e.y, e.z);
          particles.spawnRing(e.x, e.y + 0.15, e.z, 0xff6a24, true, 4.8);
          // 8-way radial ground shockwaves across 3D arena
          const ways = enraged ? 8 : 6;
          for (let w = 0; w < ways; w++) {
            const ang = (w / ways) * Math.PI * 2;
            spawnProjectile(scene, textures, projectiles, {
              x: e.x + Math.cos(ang) * 1.1,
              y: e.baseY + 0.3,
              z: e.z + Math.sin(ang) * 1.1,
              vx: Math.cos(ang) * 8.5 * spdMult,
              vy: 0,
              vz: Math.sin(ang) * 8.5 * spdMult,
              color: 0xff6422,
              radius: 0.42,
              life: 2.3,
              slashable: false,
              isShockwave: true,
            });
          }
        }
      } else if (e.state === 'volley') {
        if (horizDist > 0.2) {
          e.dirX = dx / horizDist;
          e.dirZ = dz / horizDist;
        }
        e.parts.weaponArm.rotation.z = 1.25;
        if (e.aiTimer <= 0) {
          audio.playSwordSwing(2);
          const baseAng = Math.atan2(e.dirZ, e.dirX);
          const spread = enraged ? [-0.55, -0.22, 0, 0.22, 0.55] : [-0.4, 0, 0.4];
          for (const off of spread) {
            const ang = baseAng + off;
            spawnProjectile(scene, textures, projectiles, {
              x: e.x + Math.cos(ang) * 0.9,
              y: e.y + 2.3,
              z: e.z + Math.sin(ang) * 0.9,
              vx: Math.cos(ang) * 7.8,
              vy: 7.2,
              vz: Math.sin(ang) * 7.8,
              color: 0xff9234,
              radius: 0.32,
              gravity: -14,
              life: 2.6,
              slashable: true,
            });
          }
          e.state = 'recover';
          e.aiTimer = 1.05 / spdMult;
        }
      } else if (e.state === 'recover') {
        e.parts.weaponArm.rotation.z += (-0.2 - e.parts.weaponArm.rotation.z) * Math.min(1, dt * 8);
        if (e.aiTimer <= 0) {
          e.state = 'idle';
          e.aiTimer = 0.6 / spdMult;
        }
      }

      clampToHomeCircle(e);
    }

    const targetYaw = Math.atan2(-e.dirZ, e.dirX);
    let diff = targetYaw - e.facingYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    e.facingYaw += diff * Math.min(1, dt * 10);

    e.root.position.set(e.x, e.y, e.z);
    e.root.rotation.y = e.facingYaw;
  }
}
