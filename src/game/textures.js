import * as THREE from 'three';

function createCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function wrapTex(canvas, isSRGB = false) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  if (isSRGB) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeValueNoise(seed, grid = 32) {
  const rand = seededRand(seed);
  const vals = new Float32Array(grid * grid);
  for (let i = 0; i < vals.length; i++) vals[i] = rand();
  return (u, v) => {
    const x = ((u % 1) + 1) % 1 * grid;
    const y = ((v % 1) + 1) % 1 * grid;
    const x0 = Math.floor(x) % grid;
    const y0 = Math.floor(y) % grid;
    const x1 = (x0 + 1) % grid;
    const y1 = (y0 + 1) % grid;
    const tx = x - Math.floor(x);
    const ty = y - Math.floor(y);
    const sx = tx * tx * (3 - 2 * tx);
    const sy = ty * ty * (3 - 2 * ty);
    const a = vals[y0 * grid + x0];
    const b = vals[y0 * grid + x1];
    const c = vals[y1 * grid + x0];
    const d = vals[y1 * grid + x1];
    return (a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy;
  };
}

function fbm(n1, n2, u, v) {
  return n1(u, v) * 0.65 + n2(u * 2.1, v * 2.1) * 0.35;
}

function makeBrickTextures(seed, baseHex, mortarHex, options = {}) {
  const { mossTop = false, cracked = false, runes = false, darkDamp = false } = options;
  const size = 512;
  const col = createCanvas(size, size);
  const bump = createCanvas(size, size);
  const rough = createCanvas(size, size);
  const emis = runes || cracked ? createCanvas(size, size) : null;

  const ctx = col.getContext('2d');
  const btx = bump.getContext('2d');
  const rtx = rough.getContext('2d');
  const etx = emis ? emis.getContext('2d') : null;
  const rand = seededRand(seed);

  ctx.fillStyle = mortarHex;
  ctx.fillRect(0, 0, size, size);
  btx.fillStyle = '#181818';
  btx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#e6e6e6';
  rtx.fillRect(0, 0, size, size);
  if (etx) {
    etx.fillStyle = '#000000';
    etx.fillRect(0, 0, size, size);
  }

  const rows = 6;
  const rowH = size / rows;
  const baseColor = new THREE.Color(baseHex);
  const nLo = makeValueNoise(seed + 17, 16);
  const nHi = makeValueNoise(seed + 53, 48);

  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const brickW = size / cols;
    const offset = (r % 2) * (brickW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * brickW + offset + 4;
      const by = r * rowH + 4;
      const bw = brickW - 8;
      const bh = rowH - 8;

      const tint = (rand() - 0.5) * 0.12;
      const cObj = baseColor.clone().offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.06, tint);
      const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
      grad.addColorStop(0, `#${cObj.clone().offsetHSL(0, 0, 0.07).getHexString()}`);
      grad.addColorStop(0.55, `#${cObj.getHexString()}`);
      grad.addColorStop(1, `#${cObj.clone().offsetHSL(0, 0, -0.09).getHexString()}`);
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, bw, bh);

      const bumpVal = Math.floor(165 + rand() * 62);
      btx.fillStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
      btx.fillRect(bx, by, bw, bh);

      const roughVal = Math.floor((darkDamp ? 148 : 190) + rand() * 45);
      rtx.fillStyle = `rgb(${roughVal},${roughVal},${roughVal})`;
      rtx.fillRect(bx, by, bw, bh);

      // Organic mottled FBM stone pitting & weathered micro-speckles
      for (let sy = by; sy < by + bh; sy += 6) {
        for (let sx = bx; sx < bx + bw; sx += 8) {
          const val = fbm(nLo, nHi, sx / size, sy / size);
          if (val > 0.58) {
            ctx.fillStyle = 'rgba(255,255,255,0.065)';
            ctx.fillRect(sx, sy, 6, 4);
            btx.fillStyle = 'rgba(245,245,245,0.28)';
            btx.fillRect(sx, sy, 6, 4);
          } else if (val < 0.36) {
            ctx.fillStyle = 'rgba(0,0,0,0.16)';
            ctx.fillRect(sx, sy, 6, 4);
            btx.fillStyle = 'rgba(55,55,55,0.45)';
            btx.fillRect(sx, sy, 6, 4);
          }
        }
      }

      // Chiseled edge & weathered cracks
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(bx, by, bw, 4);
      ctx.fillStyle = 'rgba(0,0,0,0.34)';
      ctx.fillRect(bx, by + bh - 5, bw, 5);
      ctx.fillRect(bx + bw - 4, by, 4, bh);

      btx.fillStyle = '#f4f4f4';
      btx.fillRect(bx + 2, by + 2, bw - 4, 3);
    }
  }

  // Damp glossy patches
  if (darkDamp) {
    for (let i = 0; i < 18; i++) {
      const dx = rand() * size;
      const dy = rand() * size;
      const dr = 18 + rand() * 42;
      const dg = rtx.createRadialGradient(dx, dy, 2, dx, dy, dr);
      dg.addColorStop(0, 'rgba(60, 60, 60, 0.85)');
      dg.addColorStop(1, 'rgba(200, 200, 200, 0)');
      rtx.fillStyle = dg;
      rtx.beginPath();
      rtx.arc(dx, dy, dr, 0, Math.PI * 2);
      rtx.fill();
    }
  }

  // Lush moss creeping over upper edge
  if (mossTop) {
    for (let i = 0; i < 130; i++) {
      const mx = rand() * size;
      const my = rand() * 74;
      const mr = 5 + rand() * 18;
      ctx.fillStyle = rand() > 0.4 ? 'rgba(48, 114, 58, 0.8)' : 'rgba(92, 152, 68, 0.65)';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      btx.fillStyle = 'rgba(220,220,220,0.4)';
      btx.beginPath();
      btx.arc(mx, my, mr * 0.8, 0, Math.PI * 2);
      btx.fill();
    }
  }

  if (cracked) {
    ctx.strokeStyle = '#ff6a28';
    ctx.lineWidth = 4;
    btx.strokeStyle = '#050505';
    btx.lineWidth = 7;
    if (etx) {
      etx.strokeStyle = '#ff5418';
      etx.lineWidth = 4;
    }
    for (let k = 0; k < 7; k++) {
      let cx = rand() * size;
      let cy = rand() * size;
      for (const targetCtx of [ctx, btx, etx].filter(Boolean)) {
        targetCtx.beginPath();
        targetCtx.moveTo(cx, cy);
      }
      for (let s = 0; s < 5; s++) {
        cx += (rand() - 0.5) * 95;
        cy += (rand() - 0.5) * 95;
        for (const targetCtx of [ctx, btx, etx].filter(Boolean)) {
          targetCtx.lineTo(cx, cy);
        }
      }
      for (const targetCtx of [ctx, btx, etx].filter(Boolean)) {
        targetCtx.stroke();
      }
    }
  }

  if (runes && etx) {
    ctx.strokeStyle = '#6feaff';
    ctx.lineWidth = 3;
    etx.strokeStyle = '#38d2ff';
    etx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const rx = 56 + rand() * (size - 112);
      const ry = 56 + rand() * (size - 112);
      for (const targetCtx of [ctx, etx]) {
        targetCtx.beginPath();
        targetCtx.moveTo(rx, ry - 18);
        targetCtx.lineTo(rx, ry + 18);
        targetCtx.moveTo(rx - 12, ry - 6);
        targetCtx.lineTo(rx + 12, ry + 6);
        targetCtx.lineTo(rx, ry + 18);
        targetCtx.stroke();
      }
    }
  }

  return {
    map: wrapTex(col, true),
    bumpMap: wrapTex(bump, false),
    normalMap: wrapTex(bakeNormalCanvas(bump, 2.8), false),
    aoMap: wrapAOCanvas(bump),
    roughnessMap: wrapTex(rough, false),
    emissiveMap: emis ? wrapTex(emis, true) : null,
  };
}

function bakeNormalCanvas(heightCanvas, strength = 2.6, targetCanvas = null) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const out = targetCanvas || createCanvas(w, h);
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const oCtx = out.getContext('2d');
  const dstImg = oCtx.createImageData(w, h);
  const dst = dstImg.data;
  const sample = (x, y) => {
    const wx = (x + w) % w;
    const wy = (y + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      nz *= inv;
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  oCtx.putImageData(dstImg, 0, 0);
  return out;
}

function wrapAOCanvas(heightCanvas, targetCanvas = null) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const out = targetCanvas || createCanvas(w, h);
  const src = heightCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const oCtx = out.getContext('2d');
  const dstImg = oCtx.createImageData(w, h);
  const dst = dstImg.data;
  const sample = (x, y) => {
    const wx = (x + w) % w;
    const wy = (y + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const c = sample(x, y);
      const avg = (sample(x - 1, y) + sample(x + 1, y) + sample(x, y - 1) + sample(x, y + 1)) * 0.25;
      const crevice = Math.max(0, avg - c);
      const ao = Math.max(92, Math.min(255, Math.round(255 * (0.56 + c * 0.44 - crevice * 0.72))));
      const idx = (y * w + x) * 4;
      dst[idx] = ao;
      dst[idx + 1] = ao;
      dst[idx + 2] = ao;
      dst[idx + 3] = 255;
    }
  }
  oCtx.putImageData(dstImg, 0, 0);
  if (targetCanvas) return out;
  const tex = wrapTex(out, false);
  tex.channel = 0;
  return tex;
}

function makeWoodTexture(seed, crossBrace = false) {
  const size = 512;
  const col = createCanvas(size, size);
  const bump = createCanvas(size, size);
  const rough = createCanvas(size, size);
  const ctx = col.getContext('2d');
  const btx = bump.getContext('2d');
  const rtx = rough.getContext('2d');
  const rand = seededRand(seed);

  ctx.fillStyle = '#4e311d';
  ctx.fillRect(0, 0, size, size);
  btx.fillStyle = '#9a9a9a';
  btx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#d4d4d4';
  rtx.fillRect(0, 0, size, size);

  const planks = 5;
  const ph = size / planks;
  for (let p = 0; p < planks; p++) {
    const py = p * ph;
    ctx.fillStyle = p % 2 === 0 ? '#5c3a23' : '#4a2e1c';
    ctx.fillRect(0, py + 3, size, ph - 6);
    ctx.fillStyle = '#190e07';
    ctx.fillRect(0, py, size, 4);
    btx.fillStyle = '#1c1c1c';
    btx.fillRect(0, py, size, 5);

    for (let g = 0; g < 36; g++) {
      const gy = py + 6 + rand() * (ph - 12);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,205,150,0.09)';
      ctx.fillRect(0, gy, size, 2.5);
      btx.fillStyle = rand() > 0.5 ? 'rgba(70,70,70,0.45)' : 'rgba(220,220,220,0.25)';
      btx.fillRect(0, gy, size, 2.5);
    }

    // Iron side straps + rivets
    ctx.fillStyle = '#2d313b';
    ctx.fillRect(0, py + 3, 28, ph - 6);
    ctx.fillRect(size - 28, py + 3, 28, ph - 6);
    rtx.fillStyle = '#555555';
    rtx.fillRect(0, py + 3, 28, ph - 6);
    rtx.fillRect(size - 28, py + 3, 28, ph - 6);

    for (const rx of [14, size - 14]) {
      ctx.fillStyle = '#8d96a8';
      ctx.beginPath();
      ctx.arc(rx, py + ph * 0.5, 5, 0, Math.PI * 2);
      ctx.fill();
      btx.fillStyle = '#ffffff';
      btx.beginPath();
      btx.arc(rx, py + ph * 0.5, 5, 0, Math.PI * 2);
      btx.fill();
    }
  }

  if (crossBrace) {
    ctx.strokeStyle = '#332014';
    ctx.lineWidth = 34;
    ctx.strokeRect(18, 18, size - 36, size - 36);
    ctx.beginPath();
    ctx.moveTo(22, 22);
    ctx.lineTo(size - 22, size - 22);
    ctx.moveTo(size - 22, 22);
    ctx.lineTo(22, size - 22);
    ctx.stroke();

    // Iron corner brackets
    ctx.fillStyle = '#2b303a';
    for (const [cx, cy] of [[0, 0], [size - 64, 0], [0, size - 64], [size - 64, size - 64]]) {
      ctx.fillRect(cx, cy, 64, 24);
      ctx.fillRect(cx === 0 ? 0 : size - 24, cy, 24, 64);
    }
  }

  return {
    map: wrapTex(col, true),
    bumpMap: wrapTex(bump, false),
    normalMap: wrapTex(bakeNormalCanvas(bump, 2.2), false),
    aoMap: wrapAOCanvas(bump),
    roughnessMap: wrapTex(rough, false),
  };
}

function makeForgedIronTexture(seed) {
  const size = 256;
  const col = createCanvas(size, size);
  const bump = createCanvas(size, size);
  const ctx = col.getContext('2d');
  const btx = bump.getContext('2d');
  const rand = seededRand(seed);

  ctx.fillStyle = '#333846';
  ctx.fillRect(0, 0, size, size);
  btx.fillStyle = '#909090';
  btx.fillRect(0, 0, size, size);

  for (let i = 0; i < 180; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 10 + rand() * 35;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, w, 2);
    btx.fillStyle = rand() > 0.5 ? 'rgba(210,210,210,0.4)' : 'rgba(60,60,60,0.4)';
    btx.fillRect(x, y, w, 2);
  }

  // Riveted border
  ctx.strokeStyle = '#1e212a';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, size - 8, size - 8);
  for (let i = 24; i < size; i += 44) {
    for (const [rx, ry] of [[i, 16], [i, size - 16], [16, i], [size - 16, i]]) {
      ctx.fillStyle = '#6f778a';
      ctx.beginPath();
      ctx.arc(rx, ry, 4.5, 0, Math.PI * 2);
      ctx.fill();
      btx.fillStyle = '#ffffff';
      btx.beginPath();
      btx.arc(rx, ry, 4.5, 0, Math.PI * 2);
      btx.fill();
    }
  }

  return {
    map: wrapTex(col, true),
    bumpMap: wrapTex(bump, false),
  };
}

function makeStainedGlassTexture(tint = 'blue') {
  const w = 256;
  const h = 512;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');

  const palettes = {
    ember: ['#3e0b10', '#9c2319', '#ee7222', '#ffda78'],
    emerald: ['#072620', '#13604e', '#26ad84', '#9cffde'],
    violet: ['#1d0c3a', '#461a84', '#7e3ed4', '#dfb8ff'],
    blue: ['#0b173c', '#1e4088', '#337dc0', '#8ee6ff'],
  };
  const palette = palettes[tint] || palettes.blue;

  ctx.fillStyle = '#090a0f';
  ctx.fillRect(0, 0, w, h);

  const grad = ctx.createRadialGradient(w * 0.5, 118, 12, w * 0.5, h * 0.52, h * 0.65);
  grad.addColorStop(0, palette[3]);
  grad.addColorStop(0.28, palette[2]);
  grad.addColorStop(0.68, palette[1]);
  grad.addColorStop(1, palette[0]);
  ctx.fillStyle = grad;
  ctx.fillRect(14, 14, w - 28, h - 28);

  // Subtle vertical luminous shafts inside glass
  const shaft = ctx.createLinearGradient(0, 0, w, 0);
  shaft.addColorStop(0, 'rgba(0,0,0,0.28)');
  shaft.addColorStop(0.35, 'rgba(255,255,255,0.16)');
  shaft.addColorStop(0.65, 'rgba(255,255,255,0.06)');
  shaft.addColorStop(1, 'rgba(0,0,0,0.32)');
  ctx.fillStyle = shaft;
  ctx.fillRect(14, 14, w - 28, h - 28);

  // Diamond leaded panes
  ctx.strokeStyle = '#101219';
  ctx.lineWidth = 5.5;
  for (let y = 0; y <= h; y += 56) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y + 56);
    ctx.moveTo(w, y);
    ctx.lineTo(0, y + 56);
    ctx.stroke();
  }
  ctx.lineWidth = 11;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.beginPath();
  ctx.moveTo(w / 2, 12);
  ctx.lineTo(w / 2, h - 12);
  ctx.moveTo(w * 0.28, 170);
  ctx.lineTo(w * 0.28, h - 12);
  ctx.moveTo(w * 0.72, 170);
  ctx.lineTo(w * 0.72, h - 12);
  ctx.stroke();

  // Gothic Rose Window petals
  ctx.fillStyle = palette[3];
  ctx.beginPath();
  ctx.arc(w / 2, 108, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#11131b';
  ctx.lineWidth = 6;
  ctx.stroke();

  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, 108);
    ctx.lineTo(w / 2 + Math.cos(a) * 48, 108 + Math.sin(a) * 48);
    ctx.stroke();
  }
  ctx.fillStyle = '#fff5d4';
  ctx.beginPath();
  ctx.arc(w / 2, 108, 12, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBannerTexture(theme = 'blue') {
  const w = 128;
  const h = 256;
  const c = createCanvas(w, h);
  const ctx = c.getContext('2d');

  const bgMap = {
    ember: ['#7c1418', '#46090c'],
    emerald: ['#155c4a', '#092e25'],
    violet: ['#471f72', '#230c3b'],
    blue: ['#1f3562', '#0d1934'],
  };
  const symMap = {
    ember: '#ffb247',
    emerald: '#7effcc',
    violet: '#e5b8ff',
    blue: '#f5cc70',
  };

  const pair = bgMap[theme] || bgMap.blue;
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, pair[0]);
  bg.addColorStop(1, pair[1]);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle vertical silk fold shimmer
  const fold = ctx.createLinearGradient(0, 0, w, 0);
  fold.addColorStop(0, 'rgba(0,0,0,0.22)');
  fold.addColorStop(0.35, 'rgba(255,255,255,0.08)');
  fold.addColorStop(0.65, 'rgba(0,0,0,0.06)');
  fold.addColorStop(1, 'rgba(0,0,0,0.24)');
  ctx.fillStyle = fold;
  ctx.fillRect(0, 0, w, h);

  // Gold woven double border & studs
  ctx.strokeStyle = '#e0ae4d';
  ctx.lineWidth = 7;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.strokeStyle = 'rgba(255, 236, 178, 0.55)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(15, 15, w - 30, h - 30);

  // Heraldic sword & crown motif
  const crestColor = symMap[theme] || symMap.blue;
  ctx.fillStyle = crestColor;
  ctx.beginPath();
  ctx.moveTo(w / 2, 42);
  ctx.lineTo(w / 2 + 16, 94);
  ctx.lineTo(w / 2, 198);
  ctx.lineTo(w / 2 - 16, 94);
  ctx.closePath();
  ctx.fill();

  ctx.fillRect(w / 2 - 28, 86, 56, 9);
  ctx.beginPath();
  ctx.arc(w / 2, 34, 6, 0, Math.PI * 2);
  ctx.fill();

  // Bottom fringe tassels
  ctx.fillStyle = '#e8ba58';
  for (let fx = 10; fx < w - 10; fx += 12) {
    ctx.fillRect(fx, h - 10, 6, 10);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMagmaTexture(seed) {
  const size = 256;
  const col = createCanvas(size, size);
  const ctx = col.getContext('2d');
  const rand = seededRand(seed);

  ctx.fillStyle = '#ff4800';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 45; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 16 + rand() * 36;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, '#ffcf4d');
    g.addColorStop(0.6, '#ff4d00');
    g.addColorStop(1, 'rgba(60, 12, 4, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 24; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 18 + rand() * 44;
    const h = 14 + rand() * 34;
    ctx.fillStyle = 'rgba(26, 8, 6, 0.85)';
    ctx.fillRect(x, y, w, h);
  }

  return wrapTex(col, true);
}

function makeGlowSpriteTexture() {
  const size = 128;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.28, 'rgba(255, 235, 190, 0.8)');
  g.addColorStop(0.65, 'rgba(255, 140, 50, 0.24)');
  g.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSlashTexture() {
  const size = 256;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, size, size);

  ctx.save();
  ctx.translate(size * 0.44, size * 0.5);
  const grad = ctx.createLinearGradient(0, -108, 120, 108);
  grad.addColorStop(0, 'rgba(130, 225, 255, 0.04)');
  grad.addColorStop(0.45, 'rgba(255, 248, 210, 0.96)');
  grad.addColorStop(0.85, 'rgba(255, 165, 70, 0.55)');
  grad.addColorStop(1, 'rgba(255, 90, 20, 0.02)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, 112, -Math.PI * 0.48, Math.PI * 0.48, false);
  ctx.arc(-28, 0, 88, Math.PI * 0.48, -Math.PI * 0.48, true);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeKnightArmorTexture(seed) {
  const size = 256;
  const col = createCanvas(size, size);
  const bump = createCanvas(size, size);
  const rough = createCanvas(size, size);
  const ctx = col.getContext('2d');
  const btx = bump.getContext('2d');
  const rtx = rough.getContext('2d');
  const rand = seededRand(seed);

  const grad = ctx.createLinearGradient(0, 0, size, size);
  grad.addColorStop(0, '#c6d1e3');
  grad.addColorStop(0.5, '#9aa6bc');
  grad.addColorStop(1, '#79849b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  btx.fillStyle = '#909090';
  btx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#525252';
  rtx.fillRect(0, 0, size, size);

  // Fine brushed steel & hammered Damascus waves
  for (let i = 0; i < 220; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 14 + rand() * 40;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.09)' : 'rgba(20,25,36,0.12)';
    ctx.fillRect(x, y, w, 1.5);
    btx.fillStyle = rand() > 0.5 ? 'rgba(220,220,220,0.45)' : 'rgba(55,55,55,0.45)';
    btx.fillRect(x, y, w, 2);
  }

  // Engraved silver-gold border filigree
  ctx.strokeStyle = '#e8ba54';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, size - 16, size - 16);
  btx.strokeStyle = '#efefef';
  btx.lineWidth = 6;
  btx.strokeRect(8, 8, size - 16, size - 16);

  // Corner armor rivets
  for (const [rx, ry] of [[20, 20], [size - 20, 20], [20, size - 20], [size - 20, size - 20]]) {
    ctx.fillStyle = '#f5d27a';
    ctx.beginPath();
    ctx.arc(rx, ry, 5, 0, Math.PI * 2);
    ctx.fill();
    btx.fillStyle = '#ffffff';
    btx.beginPath();
    btx.arc(rx, ry, 5, 0, Math.PI * 2);
    btx.fill();
  }

  return {
    map: wrapTex(col, true),
    bumpMap: wrapTex(bump, false),
    normalMap: wrapTex(bakeNormalCanvas(bump, 1.8), false),
    aoMap: wrapAOCanvas(bump),
    roughnessMap: wrapTex(rough, false),
  };
}

function makeKnightClothTexture(seed) {
  const size = 256;
  const col = createCanvas(size, size);
  const bump = createCanvas(size, size);
  const ctx = col.getContext('2d');
  const btx = bump.getContext('2d');
  const rand = seededRand(seed);

  const grad = ctx.createLinearGradient(0, 0, 0, size);
  grad.addColorStop(0, '#f4f0ea');
  grad.addColorStop(0.65, '#cac3bb');
  grad.addColorStop(1, '#8c847d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  btx.fillStyle = '#808080';
  btx.fillRect(0, 0, size, size);

  // Woven linen cross-hatch
  for (let i = 0; i < size; i += 6) {
    ctx.fillStyle = 'rgba(0,0,0,0.09)';
    ctx.fillRect(0, i, size, 2);
    ctx.fillRect(i, 0, 2, size);
    btx.fillStyle = i % 12 === 0 ? 'rgba(200,200,200,0.35)' : 'rgba(60,60,60,0.35)';
    btx.fillRect(0, i, size, 2);
    btx.fillRect(i, 0, 2, size);
  }

  // Gold-tinted embroidered border & diamond crest motif
  ctx.strokeStyle = '#fff0bf';
  ctx.lineWidth = 10;
  ctx.strokeRect(10, 10, size - 20, size - 20);
  ctx.fillStyle = '#fff5cf';
  ctx.beginPath();
  ctx.moveTo(size / 2, 58);
  ctx.lineTo(size / 2 + 22, 118);
  ctx.lineTo(size / 2, 198);
  ctx.lineTo(size / 2 - 22, 118);
  ctx.closePath();
  ctx.fill();

  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = 'rgba(255,210,160,0.04)';
    ctx.fillRect(rand() * size, rand() * size, 8, 2);
  }

  return {
    map: wrapTex(col, true),
    bumpMap: wrapTex(bump, false),
    normalMap: wrapTex(bakeNormalCanvas(bump, 1.4), false),
  };
}

function makeHeroShieldTexture() {
  const size = 512;
  const col = createCanvas(size, size);
  const bump = createCanvas(size, size);
  const emis = createCanvas(size, size);
  const ctx = col.getContext('2d');
  const btx = bump.getContext('2d');
  const etx = emis.getContext('2d');

  // Quartered Royal Cobalt & Crimson shield field
  ctx.fillStyle = '#1b2b4d';
  ctx.fillRect(0, 0, size / 2, size / 2);
  ctx.fillRect(size / 2, size / 2, size / 2, size / 2);
  ctx.fillStyle = '#8b1724';
  ctx.fillRect(size / 2, 0, size / 2, size / 2);
  ctx.fillRect(0, size / 2, size / 2, size / 2);

  btx.fillStyle = '#858585';
  btx.fillRect(0, 0, size, size);
  etx.fillStyle = '#000000';
  etx.fillRect(0, 0, size, size);

  // Diagonal steel sheen & rivets
  const sheen = ctx.createLinearGradient(0, 0, size, size);
  sheen.addColorStop(0, 'rgba(255,255,255,0.22)');
  sheen.addColorStop(0.5, 'rgba(255,255,255,0)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  // Raised golden cross & sunburst ring
  ctx.strokeStyle = '#f0be55';
  ctx.lineWidth = 24;
  ctx.beginPath();
  ctx.moveTo(size / 2, 24);
  ctx.lineTo(size / 2, size - 24);
  ctx.moveTo(24, size * 0.43);
  ctx.lineTo(size - 24, size * 0.43);
  ctx.stroke();

  btx.strokeStyle = '#f2f2f2';
  btx.lineWidth = 26;
  btx.beginPath();
  btx.moveTo(size / 2, 24);
  btx.lineTo(size / 2, size - 24);
  btx.moveTo(24, size * 0.43);
  btx.lineTo(size - 24, size * 0.43);
  btx.stroke();

  // Glowing arcane runic circle around shield center
  ctx.strokeStyle = '#6ceeff';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(size / 2, size * 0.43, 118, 0, Math.PI * 2);
  ctx.stroke();

  etx.strokeStyle = '#57e0ff';
  etx.lineWidth = 10;
  etx.beginPath();
  etx.arc(size / 2, size * 0.43, 118, 0, Math.PI * 2);
  etx.stroke();

  // Radial runic notches
  for (let a = 0; a < 8; a++) {
    const ang = (a / 8) * Math.PI * 2 + Math.PI / 8;
    const x1 = size / 2 + Math.cos(ang) * 96;
    const y1 = size * 0.43 + Math.sin(ang) * 96;
    const x2 = size / 2 + Math.cos(ang) * 142;
    const y2 = size * 0.43 + Math.sin(ang) * 142;
    etx.beginPath();
    etx.moveTo(x1, y1);
    etx.lineTo(x2, y2);
    etx.stroke();
  }

  // Gold outer rim frame
  ctx.strokeStyle = '#e5b244';
  ctx.lineWidth = 26;
  ctx.strokeRect(13, 13, size - 26, size - 26);

  const map = new THREE.CanvasTexture(col);
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(bump);
  const emissiveMap = new THREE.CanvasTexture(emis);
  emissiveMap.colorSpace = THREE.SRGBColorSpace;

  return { map, bumpMap, emissiveMap };
}

function makeMistTexture(seed) {
  const size = 256;
  const c = createCanvas(size, size);
  const ctx = c.getContext('2d');
  const n1 = makeValueNoise(seed, 8);
  const n2 = makeValueNoise(seed + 31, 20);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const f = fbm(n1, n2, x / size, y / size);
      const alpha = Math.max(0, Math.min(255, Math.floor((f - 0.34) * 290)));
      const idx = (y * size + x) * 4;
      img.data[idx] = 210;
      img.data[idx + 1] = 225;
      img.data[idx + 2] = 255;
      img.data[idx + 3] = alpha;
    }
  }
  ctx.putImageData(img, 0, 0);
  return wrapTex(c, true);
}

function loadImg(url) {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = url;
  });
}

function makeFlatNormalTexture() {
  const c = createCanvas(256, 256);
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgb(128, 128, 255)';
  ctx.fillRect(0, 0, 256, 256);
  return wrapTex(c, false);
}

function refreshTex(tex) {
  if (!tex) return;
  tex.needsUpdate = true;
  if (tex.source) tex.source.needsUpdate = true;
}

export function createDungeonTextures() {
  const bundle = {
    stoneBrick: makeBrickTextures(101, '#4c5266', '#1b1d26', { darkDamp: true }),
    mossStone: makeBrickTextures(202, '#525968', '#1b1e25', { mossTop: true, darkDamp: true }),
    crackedStone: makeBrickTextures(303, '#574447', '#20161a', { cracked: true }),
    bgWall: makeBrickTextures(404, '#2a2d3b', '#12131b', { darkDamp: true }),
    runicObsidian: makeBrickTextures(606, '#232635', '#0e1017', { runes: true, darkDamp: true }),
    wood: makeWoodTexture(505, false),
    crateWood: makeWoodTexture(509, true),
    forgedIron: { ...makeForgedIronTexture(707), normalMap: makeFlatNormalTexture() },
    mist: makeMistTexture(919),
    stainedGlassBlue: makeStainedGlassTexture('blue'),
    stainedGlassEmber: makeStainedGlassTexture('ember'),
    stainedGlassEmerald: makeStainedGlassTexture('emerald'),
    stainedGlassViolet: makeStainedGlassTexture('violet'),
    bannerBlue: makeBannerTexture('blue'),
    bannerEmber: makeBannerTexture('ember'),
    bannerEmerald: makeBannerTexture('emerald'),
    bannerViolet: makeBannerTexture('violet'),
    magma: makeMagmaTexture(808),
    glow: makeGlowSpriteTexture(),
    slash: makeSlashTexture(),
    knightArmor: { ...makeKnightArmorTexture(901), normalMap: makeFlatNormalTexture() },
    knightCloth: makeKnightClothTexture(902),
    heroShield: makeHeroShieldTexture(),
    crystalNormal: makeFlatNormalTexture(),
  };

  // Progressively composite real CC0 photographic PBR textures (from Three.js GitHub)
  Promise.all([
    loadImg('./textures/brick_diffuse.jpg'),
    loadImg('./textures/brick_bump.jpg'),
    loadImg('./textures/brick_roughness.jpg'),
    loadImg('./textures/hardwood_diffuse.jpg'),
    loadImg('./textures/hardwood_bump.jpg'),
    loadImg('./textures/hardwood_roughness.jpg'),
    loadImg('./textures/lavatile.jpg'),
    loadImg('./textures/smoke1.png'),
    loadImg('./textures/metal_normal.png'),
    loadImg('./textures/crystal_normal.jpg'),
  ]).then(([bDiff, bBump, bRough, wDiff, wBump, wRough, lavaImg, smokeImg, metalNorm, crystalNorm]) => {
    if (bDiff) {
      const stoneConfigs = [
        { tex: bundle.stoneBrick, tint: 'rgba(34, 42, 62, 0.54)', moss: false, crack: false, runes: false },
        { tex: bundle.mossStone, tint: 'rgba(36, 52, 46, 0.5)', moss: true, crack: false, runes: false },
        { tex: bundle.crackedStone, tint: 'rgba(48, 28, 30, 0.62)', moss: false, crack: true, runes: false },
        { tex: bundle.bgWall, tint: 'rgba(18, 22, 34, 0.72)', moss: false, crack: false, runes: false },
        { tex: bundle.runicObsidian, tint: 'rgba(14, 18, 28, 0.76)', moss: false, crack: false, runes: true },
      ];
      for (const cfg of stoneConfigs) {
        const c = cfg.tex.map.image;
        const ctx = c.getContext('2d');
        ctx.drawImage(bDiff, 0, 0, c.width, c.height);
        ctx.fillStyle = cfg.tint;
        ctx.fillRect(0, 0, c.width, c.height);

        if (cfg.moss) {
          const rand = seededRand(202);
          for (let i = 0; i < 140; i++) {
            const mx = rand() * c.width;
            const my = rand() * 88;
            const mr = 5 + rand() * 18;
            ctx.fillStyle = rand() > 0.4 ? 'rgba(42, 118, 56, 0.78)' : 'rgba(84, 152, 62, 0.64)';
            ctx.beginPath();
            ctx.arc(mx, my, mr, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (cfg.crack) {
          const rand = seededRand(303);
          ctx.strokeStyle = '#ff6a28';
          ctx.lineWidth = 4;
          for (let k = 0; k < 7; k++) {
            let cx = rand() * c.width;
            let cy = rand() * c.height;
            ctx.beginPath();
            ctx.moveTo(cx, cy);
            for (let s = 0; s < 5; s++) {
              cx += (rand() - 0.5) * 95;
              cy += (rand() - 0.5) * 95;
              ctx.lineTo(cx, cy);
            }
            ctx.stroke();
          }
        }
        if (cfg.runes) {
          const rand = seededRand(606);
          ctx.strokeStyle = '#5ee6ff';
          ctx.lineWidth = 3;
          for (let i = 0; i < 6; i++) {
            const rx = 56 + rand() * (c.width - 112);
            const ry = 56 + rand() * (c.height - 112);
            ctx.beginPath();
            ctx.moveTo(rx, ry - 18);
            ctx.lineTo(rx, ry + 18);
            ctx.moveTo(rx - 12, ry - 6);
            ctx.lineTo(rx + 12, ry + 6);
            ctx.lineTo(rx, ry + 18);
            ctx.stroke();
          }
        }
        refreshTex(cfg.tex.map);

        if (bBump && cfg.tex.bumpMap) {
          const bc = cfg.tex.bumpMap.image;
          bc.getContext('2d').drawImage(bBump, 0, 0, bc.width, bc.height);
          refreshTex(cfg.tex.bumpMap);
          if (cfg.tex.normalMap) {
            bakeNormalCanvas(bc, 2.8, cfg.tex.normalMap.image);
            refreshTex(cfg.tex.normalMap);
          }
          if (cfg.tex.aoMap) {
            wrapAOCanvas(bc, cfg.tex.aoMap.image);
            refreshTex(cfg.tex.aoMap);
          }
        }
        if (bRough && cfg.tex.roughnessMap) {
          const rc = cfg.tex.roughnessMap.image;
          rc.getContext('2d').drawImage(bRough, 0, 0, rc.width, rc.height);
          refreshTex(cfg.tex.roughnessMap);
        }
      }
    }

    if (wDiff) {
      for (const { tex, braced } of [
        { tex: bundle.wood, braced: false },
        { tex: bundle.crateWood, braced: true },
      ]) {
        const c = tex.map.image;
        const ctx = c.getContext('2d');
        ctx.drawImage(wDiff, 0, 0, c.width, c.height);
        ctx.fillStyle = braced ? 'rgba(34, 20, 12, 0.44)' : 'rgba(28, 18, 12, 0.48)';
        ctx.fillRect(0, 0, c.width, c.height);
        if (braced) {
          ctx.strokeStyle = 'rgba(30, 20, 14, 0.85)';
          ctx.lineWidth = 30;
          ctx.strokeRect(18, 18, c.width - 36, c.height - 36);
          ctx.beginPath();
          ctx.moveTo(22, 22);
          ctx.lineTo(c.width - 22, c.height - 22);
          ctx.moveTo(c.width - 22, 22);
          ctx.lineTo(22, c.height - 22);
          ctx.stroke();
          ctx.fillStyle = '#2b303a';
          for (const [bx, by] of [[0, 0], [c.width - 64, 0], [0, c.height - 64], [c.width - 64, c.height - 64]]) {
            ctx.fillRect(bx, by, 64, 24);
            ctx.fillRect(bx === 0 ? 0 : c.width - 24, by, 24, 64);
          }
        }
        refreshTex(tex.map);
        if (wBump && tex.bumpMap) {
          const bc = tex.bumpMap.image;
          bc.getContext('2d').drawImage(wBump, 0, 0, bc.width, bc.height);
          refreshTex(tex.bumpMap);
          if (tex.normalMap) {
            bakeNormalCanvas(bc, 2.2, tex.normalMap.image);
            refreshTex(tex.normalMap);
          }
          if (tex.aoMap) {
            wrapAOCanvas(bc, tex.aoMap.image);
            refreshTex(tex.aoMap);
          }
        }
        if (wRough && tex.roughnessMap) {
          const rc = tex.roughnessMap.image;
          rc.getContext('2d').drawImage(wRough, 0, 0, rc.width, rc.height);
          refreshTex(tex.roughnessMap);
        }
      }
    }

    if (lavaImg) {
      const lc = bundle.magma.image;
      const ltx = lc.getContext('2d');
      ltx.drawImage(lavaImg, 0, 0, lc.width, lc.height);
      ltx.fillStyle = 'rgba(255, 72, 12, 0.2)';
      ltx.fillRect(0, 0, lc.width, lc.height);
      refreshTex(bundle.magma);
    }

    if (smokeImg) {
      const mc = bundle.mist.image;
      const mtx = mc.getContext('2d');
      mtx.clearRect(0, 0, mc.width, mc.height);
      mtx.globalAlpha = 0.72;
      mtx.drawImage(smokeImg, 0, 0, mc.width, mc.height);
      mtx.drawImage(smokeImg, mc.width * 0.4, mc.height * 0.35, mc.width * 0.65, mc.height * 0.65);
      mtx.globalAlpha = 1;
      refreshTex(bundle.mist);
    }

    if (metalNorm) {
      for (const normTex of [bundle.knightArmor.normalMap, bundle.forgedIron.normalMap]) {
        const nc = normTex.image;
        nc.getContext('2d').drawImage(metalNorm, 0, 0, nc.width, nc.height);
        refreshTex(normTex);
      }
    }

    if (crystalNorm) {
      const cc = bundle.crystalNormal.image;
      cc.getContext('2d').drawImage(crystalNorm, 0, 0, cc.width, cc.height);
      refreshTex(bundle.crystalNormal);
    }
  });

  return bundle;
}
