import * as THREE from 'three';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate tangent-space normal map from any grayscale height canvas via Sobel filter */
function heightToNormalCanvas(heightCanvas: HTMLCanvasElement, strength = 2.4): HTMLCanvasElement {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const sCtx = heightCanvas.getContext('2d')!;
  const src = sCtx.getImageData(0, 0, w, h).data;

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const oCtx = out.getContext('2d')!;
  const img = oCtx.createImageData(w, h);
  const dst = img.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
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

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dz = 1.0;
      const invLen = 1.0 / Math.hypot(dx, dy, dz);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  oCtx.putImageData(img, 0, 0);
  return out;
}

export interface PBRSet {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  aoMap?: THREE.CanvasTexture;
  displacementMap?: THREE.CanvasTexture;
  emissiveMap?: THREE.CanvasTexture;
}

function toTex(c: HTMLCanvasElement, rx = 1, ry = 1, isColor = false): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  if (isColor) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** High-resolution Architectural Tower Facade PBR (Albedo + Normal + Roughness + AO + Emissive) */
export function createArchitecturalFacadePBR(variant: number): PBRSet {
  const w = 512;
  const h = 512;
  const albedo = document.createElement('canvas');
  const height = document.createElement('canvas');
  const rough = document.createElement('canvas');
  const ao = document.createElement('canvas');
  const emis = document.createElement('canvas');
  [albedo, height, rough, ao, emis].forEach((c) => {
    c.width = w;
    c.height = h;
  });

  const aCtx = albedo.getContext('2d')!;
  const hCtx = height.getContext('2d')!;
  const rCtx = rough.getContext('2d')!;
  const oCtx = ao.getContext('2d')!;
  const eCtx = emis.getContext('2d')!;
  const rand = mulberry32(7100 + variant * 137);

  const tone = variant === 0 ? '#3a3d42' : variant === 1 ? '#32363b' : '#403c37';
  aCtx.fillStyle = tone;
  aCtx.fillRect(0, 0, w, h);
  hCtx.fillStyle = '#cfcfcf';
  hCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#d8d8d8';
  rCtx.fillRect(0, 0, w, h);
  oCtx.fillStyle = '#ffffff';
  oCtx.fillRect(0, 0, w, h);
  eCtx.fillStyle = '#000000';
  eCtx.fillRect(0, 0, w, h);

  // Subtle concrete panel grain
  for (let i = 0; i < 4200; i++) {
    const x = rand() * w;
    const y = rand() * h;
    const v = 42 + Math.floor(rand() * 24);
    aCtx.fillStyle = `rgba(${v},${v},${v},0.16)`;
    aCtx.fillRect(x, y, 2, 2);
  }

  const cols = variant === 1 ? 10 : 8;
  const rows = 14;
  const cw = w / cols;
  const ch = h / rows;

  for (let r = 0; r < rows; r++) {
    const isMechFloor = r === 0 || r === 7;
    // Recessed horizontal spandrel shadow AO strip
    oCtx.fillStyle = 'rgba(0,0,0,0.22)';
    oCtx.fillRect(0, r * ch, w, 5);

    for (let c = 0; c < cols; c++) {
      const px = c * cw + 6;
      const py = r * ch + 6;
      const pw = cw - 12;
      const ph = ch - 12;

      if (isMechFloor) {
        aCtx.fillStyle = '#202326';
        aCtx.fillRect(px, py, pw, ph);
        hCtx.fillStyle = '#555555';
        hCtx.fillRect(px, py, pw, ph);
        continue;
      }

      // Recessed window bay
      hCtx.fillStyle = '#282828';
      hCtx.fillRect(px, py, pw, ph);
      // Mirror-smooth glass roughness
      rCtx.fillStyle = '#181818';
      rCtx.fillRect(px, py, pw, ph);
      // Ambient occlusion under lintel
      oCtx.fillStyle = 'rgba(0,0,0,0.48)';
      oCtx.fillRect(px, py, pw, 6);

      const lit = rand() < 0.22;
      const warm = rand() < 0.7;
      if (lit) {
        // Interior room blind variation
        const g = aCtx.createLinearGradient(px, py, px, py + ph);
        g.addColorStop(0, warm ? '#988161' : '#6f8799');
        g.addColorStop(1, warm ? '#4e4230' : '#32414d');
        aCtx.fillStyle = g;
        aCtx.fillRect(px, py, pw, ph);

        const eg = eCtx.createLinearGradient(px, py, px, py + ph);
        eg.addColorStop(0, warm ? 'rgba(255,208,138,0.92)' : 'rgba(182,216,242,0.72)');
        eg.addColorStop(0.65, warm ? 'rgba(220,164,95,0.45)' : 'rgba(120,160,190,0.32)');
        eg.addColorStop(1, 'rgba(0,0,0,0)');
        eCtx.fillStyle = eg;
        eCtx.fillRect(px, py + 2, pw, ph - 4);
      } else {
        // Subtle sky-tinted dark reflective curtain glass
        const shade = 26 + Math.floor(rand() * 20);
        aCtx.fillStyle = `rgb(${shade},${shade + 5},${shade + 10})`;
        aCtx.fillRect(px, py, pw, ph);
      }

      // Thin central mullion bar
      aCtx.fillStyle = '#25282c';
      aCtx.fillRect(px + pw / 2 - 1, py, 2, ph);
      hCtx.fillStyle = '#999999';
      hCtx.fillRect(px + pw / 2 - 1, py, 2, ph);
    }
  }

  // Smog grime & rain-runoff vertical weathering streaks
  for (let i = 0; i < 32; i++) {
    const x = rand() * w;
    const g = aCtx.createLinearGradient(x, 0, x, h);
    g.addColorStop(0, 'rgba(14,13,11,0.28)');
    g.addColorStop(0.35, 'rgba(14,13,11,0)');
    g.addColorStop(0.85, 'rgba(14,13,11,0.18)');
    g.addColorStop(1, 'rgba(10,9,8,0.48)');
    aCtx.fillStyle = g;
    aCtx.fillRect(x, 0, 8 + rand() * 18, h);
  }

  const normalCanvas = heightToNormalCanvas(height, 2.8);
  return {
    map: toTex(albedo, 1, 2, true),
    normalMap: toTex(normalCanvas, 1, 2),
    roughnessMap: toTex(rough, 1, 2),
    aoMap: toTex(ao, 1, 2),
    emissiveMap: toTex(emis, 1, 2, true),
  };
}

/** Flow Map texture driving rippling wet asphalt puddles & stream surface drift */
export function createFlowMapTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const img = ctx.createImageData(s, s);
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const u = (x / s) * Math.PI * 2;
      const v = (y / s) * Math.PI * 2;
      const fx = Math.sin(u * 2 + Math.cos(v * 2) * 0.8) * 0.5 + 0.5;
      const fy = Math.cos(v * 2 + Math.sin(u * 3) * 0.7) * 0.5 + 0.5;
      const i = (y * s + x) * 4;
      img.data[i] = Math.round(fx * 255);
      img.data[i + 1] = Math.round(fy * 255);
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return toTex(c, 4, 16);
}

/** High-resolution Wet Road Asphalt PBR (for overlay on Planar Reflector!) */
export function createRoadOverlayPBR(): PBRSet {
  const s = 512;
  const col = document.createElement('canvas');
  const hgt = document.createElement('canvas');
  const rgh = document.createElement('canvas');
  [col, hgt, rgh].forEach((c) => {
    c.width = c.height = s;
  });
  const cCtx = col.getContext('2d')!;
  const hCtx = hgt.getContext('2d')!;
  const rCtx = rgh.getContext('2d')!;
  const rand = mulberry32(3199);

  cCtx.fillStyle = '#1f2124';
  cCtx.fillRect(0, 0, s, s);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, s, s);
  rCtx.fillStyle = '#d4d4d4';
  rCtx.fillRect(0, 0, s, s);

  for (let i = 0; i < 14000; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const v = 22 + Math.floor(rand() * 34);
    cCtx.fillStyle = `rgb(${v},${v + 1},${v + 2})`;
    cCtx.fillRect(x, y, 2, 2);
    const hv = 70 + Math.floor(rand() * 115);
    hCtx.fillStyle = `rgb(${hv},${hv},${hv})`;
    hCtx.fillRect(x, y, 2, 2);
  }

  // Smooth puddle regions (low roughness + darker albedo)
  for (let i = 0; i < 18; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const r = 36 + rand() * 84;
    const rg = rCtx.createRadialGradient(x, y, r * 0.1, x, y, r);
    rg.addColorStop(0, 'rgba(12,12,12,0.95)');
    rg.addColorStop(0.65, 'rgba(40,40,40,0.65)');
    rg.addColorStop(1, 'rgba(210,210,210,0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();

    const hg = hCtx.createRadialGradient(x, y, 0, x, y, r);
    hg.addColorStop(0, 'rgba(128,128,128,0.95)');
    hg.addColorStop(1, 'rgba(128,128,128,0)');
    hCtx.fillStyle = hg;
    hCtx.beginPath();
    hCtx.arc(x, y, r, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Crisp weathered dashed lane markings
  cCtx.fillStyle = 'rgba(210, 198, 174, 0.45)';
  for (let y = 16; y < s; y += 128) {
    cCtx.fillRect(s * 0.5 - 4, y, 8, 66);
    cCtx.fillRect(s * 0.25 - 3, y + 32, 6, 52);
    cCtx.fillRect(s * 0.75 - 3, y + 32, 6, 52);
  }
  cCtx.fillStyle = 'rgba(205, 190, 152, 0.35)';
  cCtx.fillRect(10, 0, 7, s);
  cCtx.fillRect(s - 17, 0, 7, s);

  return {
    map: toTex(col, 1, 14, true),
    normalMap: toTex(heightToNormalCanvas(hgt, 1.8), 1, 14),
    roughnessMap: toTex(rgh, 1, 14),
  };
}

/** High-resolution Fissured Bark PBR with Displacement + Normal + Moss AO */
export function createBarkPBRSet(): PBRSet {
  const s = 512;
  const col = document.createElement('canvas');
  const hgt = document.createElement('canvas');
  const rgh = document.createElement('canvas');
  const ao = document.createElement('canvas');
  [col, hgt, rgh, ao].forEach((c) => {
    c.width = c.height = s;
  });
  const cCtx = col.getContext('2d')!;
  const hCtx = hgt.getContext('2d')!;
  const rCtx = rgh.getContext('2d')!;
  const oCtx = ao.getContext('2d')!;
  const rand = mulberry32(4421);

  cCtx.fillStyle = '#483a2e';
  cCtx.fillRect(0, 0, s, s);
  hCtx.fillStyle = '#808080';
  hCtx.fillRect(0, 0, s, s);
  rCtx.fillStyle = '#e5e5e5';
  rCtx.fillRect(0, 0, s, s);
  oCtx.fillStyle = '#dedede';
  oCtx.fillRect(0, 0, s, s);

  for (let i = 0; i < 1100; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const w = 1.5 + rand() * 5.5;
    const h = 38 + rand() * 210;
    const fissure = rand() > 0.42;
    cCtx.fillStyle = fissure
      ? `rgba(22,16,12,${0.28 + rand() * 0.34})`
      : `rgba(116,96,76,${0.18 + rand() * 0.2})`;
    cCtx.fillRect(x, y, w, h);

    hCtx.fillStyle = fissure
      ? `rgba(24,24,24,${0.4 + rand() * 0.45})`
      : `rgba(228,228,228,${0.32 + rand() * 0.35})`;
    hCtx.fillRect(x, y, w, h);

    if (fissure) {
      oCtx.fillStyle = 'rgba(0,0,0,0.28)';
      oCtx.fillRect(x, y, w, h);
    }
  }

  // Creeping damp moss patches
  for (let i = 0; i < 110; i++) {
    const x = rand() * s;
    const y = rand() * s;
    const r = 10 + rand() * 32;
    const g = cCtx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(64,104,50,${0.28 + rand() * 0.25})`);
    g.addColorStop(1, 'rgba(64,104,50,0)');
    cCtx.fillStyle = g;
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  return {
    map: toTex(col, 1, 3, true),
    normalMap: toTex(heightToNormalCanvas(hgt, 3.2), 1, 3),
    roughnessMap: toTex(rgh, 1, 3),
    aoMap: toTex(ao, 1, 3),
    displacementMap: toTex(hgt, 1, 3),
  };
}

/** Alpha-masked botanical serrated branch spray card texture */
export function createBotanicalBranchSprayTexture(): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(6812);

  ctx.clearRect(0, 0, s, s);
  ctx.strokeStyle = '#3b2e21';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s * 0.5, s * 0.96);
  ctx.quadraticCurveTo(s * 0.46, s * 0.55, s * 0.52, s * 0.14);
  ctx.stroke();

  const drawLeaf = (cx: number, cy: number, len: number, wid: number, rot: number, tone: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    const l = 22 + tone * 14;
    const g = ctx.createLinearGradient(0, 0, 0, -len);
    g.addColorStop(0, `hsl(${108 + tone * 10}, 34%, ${l}%)`);
    g.addColorStop(0.6, `hsl(${100 + tone * 12}, 38%, ${l + 11}%)`);
    g.addColorStop(1, `hsl(${88 + tone * 10}, 42%, ${l + 18}%)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-wid, -len * 0.25, -wid * 0.92, -len * 0.72, 0, -len);
    ctx.bezierCurveTo(wid * 0.92, -len * 0.72, wid, -len * 0.25, 0, 0);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = `hsla(84, 38%, ${l + 26}%, 0.5)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, -4);
    ctx.lineTo(0, -len * 0.92);
    ctx.stroke();
    ctx.restore();
  };

  [
    { x: 256, y: 425, len: 148, wid: 54, rot: -0.95 },
    { x: 256, y: 420, len: 155, wid: 56, rot: 0.9 },
    { x: 248, y: 348, len: 168, wid: 58, rot: -1.16 },
    { x: 264, y: 340, len: 162, wid: 56, rot: 1.12 },
    { x: 246, y: 278, len: 160, wid: 55, rot: -0.7 },
    { x: 264, y: 270, len: 155, wid: 54, rot: 0.66 },
    { x: 254, y: 214, len: 150, wid: 52, rot: -0.4 },
    { x: 258, y: 210, len: 152, wid: 52, rot: 0.42 },
    { x: 256, y: 176, len: 144, wid: 48, rot: 0.04 },
    { x: 210, y: 312, len: 132, wid: 46, rot: -0.34 },
    { x: 298, y: 304, len: 136, wid: 46, rot: 0.36 },
  ].forEach((l) => drawLeaf(l.x, l.y, l.len, l.wid, l.rot + (rand() - 0.5) * 0.14, rand() * 0.95));

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Hyper-detailed 1024×1024 Macro Hero Leaf PBR (Albedo + Alpha + Normal + Roughness + Displacement) */
export function createMacroLeafPBR() {
  const s = 1024;
  const col = document.createElement('canvas');
  const alpha = document.createElement('canvas');
  const hgt = document.createElement('canvas');
  const rgh = document.createElement('canvas');
  [col, alpha, hgt, rgh].forEach((c) => {
    c.width = c.height = s;
  });
  const cCtx = col.getContext('2d')!;
  const aCtx = alpha.getContext('2d')!;
  const hCtx = hgt.getContext('2d')!;
  const rCtx = rgh.getContext('2d')!;
  const rand = mulberry32(9211);

  aCtx.fillStyle = '#000';
  aCtx.fillRect(0, 0, s, s);
  hCtx.fillStyle = '#686868';
  hCtx.fillRect(0, 0, s, s);
  rCtx.fillStyle = '#7e7e7e';
  rCtx.fillRect(0, 0, s, s);

  const traceLeaf = (ctx: CanvasRenderingContext2D) => {
    ctx.beginPath();
    ctx.moveTo(512, 960);
    ctx.bezierCurveTo(165, 795, 118, 392, 512, 42);
    ctx.bezierCurveTo(906, 392, 859, 795, 512, 960);
    ctx.closePath();
  };

  aCtx.fillStyle = '#fff';
  traceLeaf(aCtx);
  aCtx.fill();

  const lg = cCtx.createLinearGradient(260, 920, 760, 70);
  lg.addColorStop(0, '#1d4a26');
  lg.addColorStop(0.4, '#306f34');
  lg.addColorStop(0.76, '#4f9344');
  lg.addColorStop(1, '#84c262');
  cCtx.fillStyle = lg;
  traceLeaf(cCtx);
  cCtx.fill();

  cCtx.save();
  traceLeaf(cCtx);
  cCtx.clip();

  // Organic cellular mottling
  for (let i = 0; i < 520; i++) {
    const x = 120 + rand() * 784;
    const y = 60 + rand() * 880;
    const r = 8 + rand() * 28;
    cCtx.fillStyle = rand() > 0.5 ? 'rgba(138,204,96,0.06)' : 'rgba(16,44,20,0.07)';
    cCtx.beginPath();
    cCtx.arc(x, y, r, 0, Math.PI * 2);
    cCtx.fill();
  }

  // Prominent branching venation (Color + Raised Height/Displacement/Normal!)
  const vein = (x1: number, y1: number, cx: number, cy: number, x2: number, y2: number, lw: number) => {
    cCtx.strokeStyle = 'rgba(165, 218, 122, 0.7)';
    cCtx.lineWidth = lw;
    cCtx.lineCap = 'round';
    cCtx.beginPath();
    cCtx.moveTo(x1, y1);
    cCtx.quadraticCurveTo(cx, cy, x2, y2);
    cCtx.stroke();

    hCtx.strokeStyle = 'rgba(250, 250, 250, 0.9)';
    hCtx.lineWidth = lw * 1.45;
    hCtx.lineCap = 'round';
    hCtx.beginPath();
    hCtx.moveTo(x1, y1);
    hCtx.quadraticCurveTo(cx, cy, x2, y2);
    hCtx.stroke();
  };

  vein(512, 958, 505, 510, 512, 52, 15);
  for (let i = 0; i < 13; i++) {
    const t = 0.12 + i * 0.068;
    const ys = 950 - t * 865;
    const sp = Math.sin(t * Math.PI) * 352;
    vein(512, ys, 512 - sp * 0.5, ys - 52, 512 - sp, ys - 122, 4.8 * (1 - t * 0.3));
    vein(512, ys - 16, 512 + sp * 0.5, ys - 68, 512 + sp, ys - 138, 4.8 * (1 - t * 0.3));
  }

  // Micro dew-droplet mirror roughness pockets
  for (let i = 0; i < 32; i++) {
    const x = 250 + rand() * 524;
    const y = 190 + rand() * 640;
    const r = 6 + rand() * 14;
    const rg = rCtx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(6,6,6,1)');
    rg.addColorStop(1, 'rgba(130,130,130,0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(x, y, r, 0, Math.PI * 2);
    rCtx.fill();
  }
  cCtx.restore();

  return {
    map: toTex(col, 1, 1, true),
    alphaMap: toTex(alpha, 1, 1),
    normalMap: toTex(heightToNormalCanvas(hgt, 2.8), 1, 1),
    roughnessMap: toTex(rgh, 1, 1),
    displacementMap: toTex(hgt, 1, 1),
  };
}

/** Procedural Equirectangular HDR Environment Map for Image-Based Lighting */
export function createIBLSkyTexture(mood: 'city' | 'forest'): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  if (mood === 'city') {
    g.addColorStop(0, '#30343a');
    g.addColorStop(0.38, '#666058');
    g.addColorStop(0.52, '#a98a64');
    g.addColorStop(0.68, '#363739');
    g.addColorStop(1, '#121315');
  } else {
    g.addColorStop(0, '#315e72');
    g.addColorStop(0.36, '#90b4a2');
    g.addColorStop(0.51, '#f4d599');
    g.addColorStop(0.68, '#375833');
    g.addColorStop(1, '#122214');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  const sx = w * 0.62;
  const sy = h * 0.44;
  const sg = ctx.createRadialGradient(sx, sy, 4, sx, sy, 64);
  sg.addColorStop(0, mood === 'city' ? 'rgba(255,218,162,0.72)' : 'rgba(255,244,205,0.98)');
  sg.addColorStop(1, 'rgba(255,218,162,0)');
  ctx.fillStyle = sg;
  ctx.beginPath();
  ctx.arc(sx, sy, 64, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft volumetric industrial smoke puff atlas for stack plumes */
export function createSmokePuffTexture(): THREE.CanvasTexture {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(5588);
  ctx.clearRect(0, 0, s, s);
  for (let i = 0; i < 20; i++) {
    const a = rand() * Math.PI * 2;
    const rad = rand() * 38;
    const x = s / 2 + Math.cos(a) * rad;
    const y = s / 2 + Math.sin(a) * rad;
    const r = 42 + rand() * 54;
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, `rgba(218,215,208,${0.12 + rand() * 0.14})`);
    g.addColorStop(1, 'rgba(130,128,124,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
