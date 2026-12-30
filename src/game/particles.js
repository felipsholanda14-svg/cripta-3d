import * as THREE from 'three';

export class ParticleManager {
  constructor(scene) {
    this.scene = scene;
    this.particles = [];
    this.rings = [];
    this.sharedBoxGeo = new THREE.BoxGeometry(0.14, 0.14, 0.14);
    this.sharedOctGeo = new THREE.OctahedronGeometry(0.11, 0);
    this.sharedRingGeo = new THREE.TorusGeometry(0.55, 0.055, 8, 24);
  }

  spawnBurst(x, y, z, {
    count = 10,
    color = 0xff9b3d,
    speed = 4.5,
    gravity = -12,
    life = 0.45,
    scale = 1,
    emissive = true,
    octa = false,
  } = {}) {
    const geo = octa ? this.sharedOctGeo : this.sharedBoxGeo;
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 1,
      });
      if (!emissive) {
        mat.color.multiplyScalar(0.85);
      }
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(
        x + (Math.random() - 0.5) * 0.35,
        y + (Math.random() - 0.5) * 0.35,
        z + (Math.random() - 0.5) * 0.4
      );
      const s = scale * (0.65 + Math.random() * 0.7);
      mesh.scale.setScalar(s);

      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.8);
      const vx = Math.cos(angle) * spd;
      const vy = Math.sin(angle) * spd + speed * 0.35;
      const vz = (Math.random() - 0.5) * spd * 0.7;

      this.scene.add(mesh);
      this.particles.push({
        mesh,
        mat,
        vx,
        vy,
        vz,
        gravity,
        life,
        maxLife: life,
        baseScale: s,
        rotSpeed: (Math.random() - 0.5) * 10,
      });
    }
  }

  spawnEmber(x, y, z, color = 0xff7b29) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new THREE.Mesh(this.sharedOctGeo, mat);
    mesh.position.set(x, y, z);
    const s = 0.45 + Math.random() * 0.45;
    mesh.scale.setScalar(s);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      mat,
      vx: (Math.random() - 0.5) * 0.7,
      vy: 1.1 + Math.random() * 1.4,
      vz: (Math.random() - 0.5) * 0.5,
      gravity: 0.2,
      life: 0.7 + Math.random() * 0.6,
      maxLife: 1.2,
      baseScale: s,
      rotSpeed: 3,
    });
  }

  spawnRing(x, y, z, color = 0x57e0ff, horizontal = true, maxScale = 2.2) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.9,
    });
    const mesh = new THREE.Mesh(this.sharedRingGeo, mat);
    mesh.position.set(x, y, z);
    if (horizontal) {
      mesh.rotation.x = Math.PI / 2;
    }
    mesh.scale.setScalar(0.35);
    this.scene.add(mesh);
    this.rings.push({
      mesh,
      mat,
      life: 0.34,
      maxLife: 0.34,
      maxScale,
    });
  }

  update(dt) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        p.mat.dispose();
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.rotSpeed * dt;
      p.mesh.rotation.y += p.rotSpeed * dt;

      const t = Math.max(0, p.life / p.maxLife);
      p.mat.opacity = t;
      p.mesh.scale.setScalar(Math.max(0.01, p.baseScale * t));
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mat.dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const prog = 1 - r.life / r.maxLife;
      const s = 0.35 + prog * r.maxScale;
      r.mesh.scale.setScalar(s);
      r.mat.opacity = (1 - prog) * 0.9;
    }
  }

  clear() {
    for (const p of this.particles) {
      this.scene.remove(p.mesh);
      p.mat.dispose();
    }
    for (const r of this.rings) {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    }
    this.particles = [];
    this.rings = [];
  }
}
