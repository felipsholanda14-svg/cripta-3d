import * as THREE from 'three';

export class DungeonWorld {
  constructor(scene, textures, particles) {
    this.scene = scene;
    this.textures = textures;
    this.particles = particles;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.torches = [];
    this.torchLights = [];
    this.swayingItems = [];
    this.dustMotes = [];
    this.mistLayers = [];
    this.magmaMesh = null;
    this.ambientLight = null;
    this.dirLight = null;
    this.rimLight = null;
    this.arenaSealMesh = null;
    this.emberTimer = 0;
  }

  build(level) {
    this.clear();

    this.scene.background = new THREE.Color(level.bgColor);
    this.scene.fog = new THREE.FogExp2(level.fogColor, level.fogDensity);

    this.ambientLight = new THREE.HemisphereLight(level.hemiSky, level.hemiGround, 1.0);
    this.group.add(this.ambientLight);

    this.dirLight = new THREE.DirectionalLight(level.hasBoss ? 0xffd0b5 : 0xc2d6ff, 1.38);
    this.dirLight.position.set(0, 22, 12);
    this.dirLight.castShadow = true;
    this.dirLight.shadow.mapSize.set(2048, 2048);
    this.dirLight.shadow.camera.near = 2;
    this.dirLight.shadow.camera.far = 65;
    const d = 22;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;
    this.group.add(this.dirLight);
    this.group.add(this.dirLight.target);

    this.rimLight = new THREE.DirectionalLight(level.hasBoss ? 0xff5a28 : 0x5c8cff, 0.68);
    this.rimLight.position.set(-10, 10, -14);
    this.group.add(this.rimLight);

    // Pool of 6 flickering point lights assigned dynamically to nearest 3D torches
    this.torchLights = [];
    for (let i = 0; i < 6; i++) {
      const pl = new THREE.PointLight(level.hasBoss ? 0xff7728 : 0xff943d, 20, 18, 1.5);
      pl.position.set(0, -100, 0);
      this.group.add(pl);
      this.torchLights.push(pl);
    }

    this.build3DCathedralEnclosure(level);
    this.buildProps(level.props || []);
    this.buildTorches(level.torches || []);
    this.buildAmbientDust(level);

    if (level.hasBoss && level.arenaSealX !== undefined) {
      const sealGroup = new THREE.Group();
      sealGroup.position.set(level.arenaSealX, 6.2, 0);

      const barMat = new THREE.MeshStandardMaterial({
        color: 0xff5a2b,
        emissive: 0xff3000,
        emissiveIntensity: 1.8,
        transparent: true,
        opacity: 0.72,
      });
      for (let bz = -11; bz <= 11; bz += 2.2) {
        const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 10.2, 6), barMat);
        bar.position.z = bz;
        sealGroup.add(bar);
      }
      const sealPane = new THREE.Mesh(
        new THREE.BoxGeometry(0.28, 10.0, 24.5),
        new THREE.MeshBasicMaterial({
          color: 0xff3a18,
          transparent: true,
          opacity: 0.22,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      sealGroup.add(sealPane);
      sealGroup.visible = false;
      this.arenaSealMesh = sealGroup;
      this.group.add(this.arenaSealMesh);
    }
  }

  build3DCathedralEnclosure(level) {
    const spanX = level.bounds.maxX - level.bounds.minX + 34;
    const spanZ = level.bounds.maxZ - level.bounds.minZ + 32;
    const centerX = (level.bounds.minX + level.bounds.maxX) * 0.5;
    const centerZ = (level.bounds.minZ + level.bounds.maxZ) * 0.5;
    const isBoss = Boolean(level.hasBoss);
    const theme = level.theme || (isBoss ? 'ember' : 'blue');

    // Abyss floor & drifting subterranean mist strata across entire 3D X/Z footprint
    if (isBoss || level.useMagma) {
      const magmaMap = this.textures.magma.clone();
      magmaMap.needsUpdate = true;
      magmaMap.repeat.set(Math.ceil(spanX / 7), Math.ceil(spanZ / 7));
      const magmaMat = new THREE.MeshBasicMaterial({ map: magmaMap });
      this.magmaMesh = new THREE.Mesh(new THREE.PlaneGeometry(spanX, spanZ), magmaMat);
      this.magmaMesh.rotation.x = -Math.PI / 2;
      this.magmaMesh.position.set(centerX, -10.5, centerZ);
      this.group.add(this.magmaMesh);
    } else {
      const abyssMat = new THREE.MeshBasicMaterial({ color: level.abyssColor ?? 0x060711 });
      const abyss = new THREE.Mesh(new THREE.PlaneGeometry(spanX, spanZ), abyssMat);
      abyss.rotation.x = -Math.PI / 2;
      abyss.position.set(centerX, -11.5, centerZ);
      this.group.add(abyss);
    }

    const mistTintMap = {
      ember: 0xff6b38,
      emerald: 0x3ae09e,
      violet: 0x9b66ff,
      blue: 0x4ca6ff,
    };
    const mistColor = mistTintMap[theme] || 0x4ca6ff;
    for (let mIdx = 0; mIdx < 2; mIdx++) {
      const mistMap = this.textures.mist.clone();
      mistMap.needsUpdate = true;
      mistMap.repeat.set(Math.ceil(spanX / 16), Math.ceil(spanZ / 16));
      const mistMat = new THREE.MeshBasicMaterial({
        map: mistMap,
        color: mistColor,
        transparent: true,
        opacity: mIdx === 0 ? 0.14 : 0.22,
        depthWrite: false,
      });
      const mistPlane = new THREE.Mesh(new THREE.PlaneGeometry(spanX, spanZ), mistMat);
      mistPlane.rotation.x = -Math.PI / 2;
      mistPlane.position.set(centerX, mIdx === 0 ? -5.8 : -8.2, centerZ);
      this.group.add(mistPlane);
      this.mistLayers.push({ mesh: mistPlane, speedX: mIdx === 0 ? 0.018 : -0.012, speedY: mIdx === 0 ? 0.008 : -0.01 });
    }

    const srcWall = isBoss || theme === 'ember' ? this.textures.runicObsidian : this.textures.bgWall;
    const wallMap = srcWall.map.clone();
    wallMap.needsUpdate = true;
    wallMap.repeat.set(Math.ceil(spanX / 5.5), 6);
    const wallBump = srcWall.bumpMap.clone();
    wallBump.needsUpdate = true;
    wallBump.repeat.copy(wallMap.repeat);

    const wallMat = new THREE.MeshStandardMaterial({
      map: wallMap,
      bumpMap: wallBump,
      bumpScale: 0.14,
      roughness: 0.88,
      metalness: 0.08,
      side: THREE.DoubleSide,
    });
    if (srcWall.emissiveMap) {
      const wallEmis = srcWall.emissiveMap.clone();
      wallEmis.needsUpdate = true;
      wallEmis.repeat.copy(wallMap.repeat);
      wallMat.emissive = new THREE.Color(0xff5222);
      wallMat.emissiveMap = wallEmis;
      wallMat.emissiveIntensity = 0.7;
    }

    const northZ = level.bounds.minZ - 8;
    const southZ = level.bounds.maxZ + 8;

    // Distant North & South gothic perimeter walls
    const northWall = new THREE.Mesh(new THREE.PlaneGeometry(spanX, 34), wallMat);
    northWall.position.set(centerX, 7.5, northZ);
    this.group.add(northWall);

    const southWall = new THREE.Mesh(new THREE.PlaneGeometry(spanX, 34), wallMat);
    southWall.position.set(centerX, 7.5, southZ);
    southWall.rotation.y = Math.PI;
    this.group.add(southWall);

    const pillarMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneBrick.map,
      bumpMap: this.textures.stoneBrick.bumpMap,
      bumpScale: 0.1,
      roughnessMap: this.textures.stoneBrick.roughnessMap,
      color: isBoss ? 0x584649 : 0x73798c,
      roughness: 0.82,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      map: this.textures.forgedIron.map,
      metalness: 0.78,
      roughness: 0.36,
    });
    const bannerTexMap = {
      ember: this.textures.bannerEmber,
      emerald: this.textures.bannerEmerald,
      violet: this.textures.bannerViolet,
      blue: this.textures.bannerBlue,
    };
    const glassTexMap = {
      ember: this.textures.stainedGlassEmber,
      emerald: this.textures.stainedGlassEmerald,
      violet: this.textures.stainedGlassViolet,
      blue: this.textures.stainedGlassBlue,
    };

    const bannerMat = new THREE.MeshStandardMaterial({
      map: bannerTexMap[theme] || this.textures.bannerBlue,
      roughness: 0.85,
      side: THREE.DoubleSide,
    });
    const windowMat = new THREE.MeshBasicMaterial({
      map: glassTexMap[theme] || this.textures.stainedGlassBlue,
      side: THREE.DoubleSide,
    });

    const pillarGeo = new THREE.BoxGeometry(1.7, 26, 1.7);
    const plinthGeo = new THREE.BoxGeometry(2.35, 1.4, 2.35);
    const collarGeo = new THREE.BoxGeometry(2.05, 0.45, 2.05);
    const archGeo = new THREE.TorusGeometry(5.5, 0.52, 8, 20, Math.PI);
    const vaultSpan = Math.max(8, (southZ - northZ) * 0.5 - 0.6);
    const vaultGeo = new THREE.TorusGeometry(vaultSpan, 0.46, 7, 18, Math.PI);
    const windowGeo = new THREE.PlaneGeometry(3.2, 6.2);
    const winFrameV = new THREE.BoxGeometry(0.38, 6.6, 0.42);
    const winFrameH = new THREE.BoxGeometry(3.9, 0.42, 0.48);
    const bannerGeo = new THREE.PlaneGeometry(1.5, 3.4);
    const chainGeo = new THREE.CylinderGeometry(0.06, 0.06, 7.0, 6);
    const windowTintMap = {
      ember: 0xff7433,
      emerald: 0x3ef0a8,
      violet: 0xb470ff,
      blue: 0x57c8ff,
    };
    const windowHaloColor = windowTintMap[theme] || 0x57c8ff;

    // Repeating gothic cathedral bays on both North and South perimeter + vaulted ceiling ribs & chandeliers
    let bay = 0;
    for (let x = level.bounds.minX - 6; x <= level.bounds.maxX + 10; x += 11) {
      for (const wallZ of [northZ + 0.8, southZ - 0.8]) {
        const isNorth = wallZ < 0;
        const p = new THREE.Mesh(pillarGeo, pillarMat);
        p.position.set(x, 5, wallZ);
        this.group.add(p);

        const plinth = new THREE.Mesh(plinthGeo, pillarMat);
        plinth.position.set(x, -4.5, wallZ);
        this.group.add(plinth);

        const collar = new THREE.Mesh(collarGeo, trimMat);
        collar.position.set(x, 11.4, wallZ);
        this.group.add(collar);

        const arch = new THREE.Mesh(archGeo, pillarMat);
        arch.position.set(x + 5.5, 11.5, wallZ);
        this.group.add(arch);

        if (bay % 2 === 0) {
          const wz = isNorth ? wallZ - 0.55 : wallZ + 0.55;
          const win = new THREE.Mesh(windowGeo, windowMat);
          win.position.set(x + 5.5, 8.6, wz);
          this.group.add(win);

          const frameL = new THREE.Mesh(winFrameV, trimMat);
          frameL.position.set(x + 5.5 - 1.75, 8.6, wz);
          const frameR = new THREE.Mesh(winFrameV, trimMat);
          frameR.position.set(x + 5.5 + 1.75, 8.6, wz);
          const frameB = new THREE.Mesh(winFrameH, trimMat);
          frameB.position.set(x + 5.5, 5.4, wz);
          this.group.add(frameL, frameR, frameB);

          const glassGlow = new THREE.Sprite(
            new THREE.SpriteMaterial({
              map: this.textures.glow,
              color: windowHaloColor,
              transparent: true,
              opacity: 0.28,
              blending: THREE.AdditiveBlending,
              depthWrite: false,
            })
          );
          glassGlow.position.set(x + 5.5, 8.6, isNorth ? wz + 0.8 : wz - 0.8);
          glassGlow.scale.set(6.2, 8.4, 1);
          this.group.add(glassGlow);
        } else {
          const bannerPivot = new THREE.Group();
          bannerPivot.position.set(x + 5.5, 10.6, isNorth ? wallZ + 0.45 : wallZ - 0.45);
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), trimMat);
          rod.rotation.z = Math.PI * 0.5;
          bannerPivot.add(rod);
          const b = new THREE.Mesh(bannerGeo, bannerMat);
          b.position.y = -1.7;
          bannerPivot.add(b);
          this.group.add(bannerPivot);
          this.swayingItems.push({ obj: bannerPivot, phase: bay * 0.9, amp: 0.04, axis: 'x' });
        }
      }

      // Vaulted stone rib arch spanning ceiling from North to South walls
      const vaultRib = new THREE.Mesh(vaultGeo, pillarMat);
      vaultRib.rotation.y = Math.PI * 0.5;
      vaultRib.position.set(x, 12.2, (northZ + southZ) * 0.5);
      this.group.add(vaultRib);

      // Hanging overhead iron chandeliers with glowing candle flames
      if (bay % 2 === 1) {
        const chandPivot = new THREE.Group();
        chandPivot.position.set(x + 5.5, 15.8, (bay % 4 === 1 ? -2.5 : 2.5));
        const chain = new THREE.Mesh(chainGeo, trimMat);
        chain.position.y = -3.5;
        chandPivot.add(chain);

        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.1, 6, 14), trimMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = -7.0;
        chandPivot.add(ring);

        const innerRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.06, 6, 10), trimMat);
        innerRing.rotation.x = Math.PI / 2;
        innerRing.position.y = -7.0;
        chandPivot.add(innerRing);

        for (let a = 0; a < 4; a++) {
          const ang = (a / 4) * Math.PI * 2;
          const cx = Math.cos(ang) * 0.88;
          const cz = Math.sin(ang) * 0.88;
          const candle = new THREE.Mesh(
            new THREE.CylinderGeometry(0.06, 0.06, 0.25, 6),
            new THREE.MeshBasicMaterial({ color: 0xfff0c8 })
          );
          candle.position.set(cx, -6.82, cz);
          const flame = new THREE.Mesh(
            new THREE.ConeGeometry(0.075, 0.2, 6),
            new THREE.MeshBasicMaterial({ color: 0xffb342 })
          );
          flame.position.set(cx, -6.62, cz);
          chandPivot.add(candle, flame);
        }

        const chandHalo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.textures.glow,
            color: 0xff9a38,
            transparent: true,
            opacity: 0.45,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
          })
        );
        chandHalo.position.set(0, -6.75, 0);
        chandHalo.scale.set(3.8, 3.8, 1);
        chandPivot.add(chandHalo);

        this.group.add(chandPivot);
        this.swayingItems.push({ obj: chandPivot, phase: bay * 1.3, amp: 0.05, axis: 'z' });
      }
      bay++;
    }
  }

  buildTorches(torchList) {
    this.torches = [];
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneBrick.map,
      roughness: 0.85,
    });
    const holderMat = new THREE.MeshStandardMaterial({
      map: this.textures.forgedIron.map,
      metalness: 0.78,
      roughness: 0.38,
    });
    const postGeo = new THREE.CylinderGeometry(0.16, 0.24, 1.35, 8);
    const cupGeo = new THREE.CylinderGeometry(0.28, 0.14, 0.26, 8);
    const flameGeo = new THREE.ConeGeometry(0.2, 0.56, 7);

    for (let i = 0; i < torchList.length; i++) {
      const t = torchList[i];
      const tz = t.z ?? 0;
      const torchGroup = new THREE.Group();
      torchGroup.position.set(t.x, t.y, tz);

      const post = new THREE.Mesh(postGeo, stoneMat);
      post.position.y = 0.67;
      post.castShadow = true;
      torchGroup.add(post);

      const cup = new THREE.Mesh(cupGeo, holderMat);
      cup.position.y = 1.4;
      torchGroup.add(cup);

      const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb342 });
      const flame = new THREE.Mesh(flameGeo, flameMat);
      flame.position.y = 1.72;
      torchGroup.add(flame);

      const spriteMat = new THREE.SpriteMaterial({
        map: this.textures.glow,
        color: 0xff7e26,
        transparent: true,
        opacity: 0.75,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const halo = new THREE.Sprite(spriteMat);
      halo.position.y = 1.76;
      halo.scale.set(3.2, 3.2, 1);
      torchGroup.add(halo);

      this.group.add(torchGroup);
      this.torches.push({
        x: t.x,
        y: t.y + 1.76,
        z: tz,
        flame,
        halo,
        phase: i * 1.37,
      });
    }
  }

  buildProps(propList) {
    if (!propList.length) return;
    const stoneMat = new THREE.MeshStandardMaterial({
      map: this.textures.stoneBrick.map,
      bumpMap: this.textures.stoneBrick.bumpMap,
      bumpScale: 0.08,
      roughness: 0.84,
    });
    const obeliskMat = new THREE.MeshStandardMaterial({
      map: this.textures.runicObsidian.map,
      emissive: 0x38d2ff,
      emissiveMap: this.textures.runicObsidian.emissiveMap,
      emissiveIntensity: 0.65,
      roughness: 0.72,
    });

    for (const pr of propList) {
      const pz = pr.z ?? 0;
      if (pr.type === 'pillar') {
        const h = pr.h || 3.2;
        const g = new THREE.Group();
        g.position.set(pr.x, pr.y, pz);
        const base = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.35, 1.0), stoneMat);
        base.position.y = 0.175;
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, h, 8), stoneMat);
        shaft.position.y = h * 0.5;
        shaft.castShadow = true;
        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 0.95), stoneMat);
        cap.position.y = h - 0.1;
        g.add(base, shaft, cap);
        this.group.add(g);
      } else if (pr.type === 'obelisk') {
        const g = new THREE.Group();
        g.position.set(pr.x, pr.y, pz);
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.3, 0.9), stoneMat);
        plinth.position.y = 0.15;
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.4, 2.2, 4), obeliskMat);
        spire.position.y = 1.3;
        spire.castShadow = true;
        const tip = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.18, 0),
          new THREE.MeshBasicMaterial({ color: 0x72ebff })
        );
        tip.position.y = 2.65;
        g.add(plinth, spire, tip);
        this.group.add(g);
      } else if (pr.type === 'crystal') {
        const g = new THREE.Group();
        g.position.set(pr.x, pr.y, pz);
        const base = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 0.25, 7), stoneMat);
        base.position.y = 0.125;
        g.add(base);
        const crysMat = new THREE.MeshStandardMaterial({
          color: pr.color ?? 0x57e0ff,
          emissive: pr.color ?? 0x57e0ff,
          emissiveIntensity: 0.85,
          roughness: 0.18,
          metalness: 0.2,
        });
        for (let k = 0; k < 3; k++) {
          const shard = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.85 + k * 0.22, 5), crysMat);
          const ang = (k / 3) * Math.PI * 2;
          shard.position.set(Math.cos(ang) * 0.18, 0.55 + k * 0.08, Math.sin(ang) * 0.18);
          shard.rotation.z = Math.cos(ang) * 0.25;
          shard.rotation.x = Math.sin(ang) * 0.25;
          g.add(shard);
        }
        this.group.add(g);
      }
    }
  }

  buildAmbientDust(level) {
    this.dustMotes = [];
    const dustGeo = new THREE.OctahedronGeometry(0.048, 0);
    const dustMat = new THREE.MeshBasicMaterial({
      color: level.crystalColor ?? (level.hasBoss ? 0xffb878 : 0xb8d4ff),
      transparent: true,
      opacity: 0.45,
    });
    const spanX = level.bounds.maxX - level.bounds.minX;
    const spanZ = level.bounds.maxZ - level.bounds.minZ;
    for (let i = 0; i < 85; i++) {
      const m = new THREE.Mesh(dustGeo, dustMat);
      const bx = level.bounds.minX + Math.random() * spanX;
      const by = -1 + Math.random() * 11;
      const bz = level.bounds.minZ + Math.random() * spanZ;
      m.position.set(bx, by, bz);
      this.group.add(m);
      this.dustMotes.push({
        mesh: m,
        bx,
        by,
        bz,
        phase: Math.random() * Math.PI * 2,
        speed: 0.6 + Math.random() * 0.9,
      });
    }
  }

  setArenaSealVisible(visible) {
    if (this.arenaSealMesh) {
      this.arenaSealMesh.visible = visible;
    }
  }

  update(dt, time, focusX, focusY, focusZ = 0) {
    if (this.dirLight) {
      this.dirLight.position.set(focusX - 8, focusY + 20, focusZ + 12);
      this.dirLight.target.position.set(focusX, focusY, focusZ);
      this.dirLight.target.updateMatrixWorld();
    }

    if (this.magmaMesh && this.magmaMesh.material.map) {
      this.magmaMesh.material.map.offset.x = time * 0.04;
      this.magmaMesh.material.map.offset.y = Math.sin(time * 0.6) * 0.03;
    }

    for (const ml of this.mistLayers) {
      if (ml.mesh.material.map) {
        ml.mesh.material.map.offset.x = time * ml.speedX;
        ml.mesh.material.map.offset.y = time * ml.speedY;
      }
    }

    for (const item of this.swayingItems) {
      const val = Math.sin(time * 1.4 + item.phase) * item.amp;
      if (item.axis === 'x') item.obj.rotation.x = val;
      else item.obj.rotation.z = val;
    }

    for (const d of this.dustMotes) {
      d.mesh.position.x = d.bx + Math.sin(time * d.speed + d.phase) * 0.6;
      d.mesh.position.y = d.by + Math.cos(time * d.speed * 0.8 + d.phase) * 0.45;
    }

    const sorted = this.torches
      .map((t) => ({ t, dist: Math.hypot(t.x - focusX, t.z - focusZ) }))
      .sort((a, b) => a.dist - b.dist);

    for (let i = 0; i < this.torchLights.length; i++) {
      const pl = this.torchLights[i];
      if (i < sorted.length && sorted[i].dist < 32) {
        const t = sorted[i].t;
        const flicker = Math.sin(time * 11 + t.phase) * 0.14 + Math.cos(time * 19 + t.phase * 2) * 0.08;
        pl.position.set(t.x, t.y + 0.4, t.z);
        pl.intensity = 19 + flicker * 20;
      } else {
        pl.intensity = 0;
      }
    }

    this.emberTimer += dt;
    const emitEmber = this.emberTimer >= 0.09;
    if (emitEmber) this.emberTimer = 0;

    for (const t of this.torches) {
      const s = 1 + Math.sin(time * 13 + t.phase) * 0.16;
      t.flame.scale.set(1, s, 1);
      const h = 3.0 + Math.sin(time * 9 + t.phase) * 0.36;
      t.halo.scale.set(h, h, 1);

      if (emitEmber && Math.hypot(t.x - focusX, t.z - focusZ) < 25 && Math.random() < 0.48) {
        this.particles.spawnEmber(t.x + (Math.random() - 0.5) * 0.2, t.y, t.z);
      }
    }

    if (this.arenaSealMesh && this.arenaSealMesh.visible) {
      const pulse = 0.42 + Math.sin(time * 7) * 0.14;
      for (const child of this.arenaSealMesh.children) {
        if (child.material) child.material.opacity = pulse;
      }
    }
  }

  clear() {
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
      if (child.geometry) child.geometry.dispose();
      if (child.material) {
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m.dispose());
        } else {
          child.material.dispose();
        }
      }
    }
    this.torches = [];
    this.torchLights = [];
    this.swayingItems = [];
    this.dustMotes = [];
    this.mistLayers = [];
    this.magmaMesh = null;
    this.ambientLight = null;
    this.dirLight = null;
    this.rimLight = null;
    this.arenaSealMesh = null;
  }
}
