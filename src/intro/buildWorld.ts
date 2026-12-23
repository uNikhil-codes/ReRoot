import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  createBotanicalBranchSprayTexture,
  createFlowMapTexture,
  createSmokePuffTexture,
} from './pbrTextures';
import {
  attachHeightFog,
  createBioluminescentPoolMaterial,
  createButterflyWingMaterial,
  createDistantHorizonMaterial,
  createFlowWetOverlayMaterial,
  createFoliageShaderMaterial,
  createGodRayMaterial,
  createInteriorParallaxTowerMaterial,
  createRealPeepalLeafMaterial,
  createTerrainSplattingMaterial,
  createWaterfallMaterial,
} from './shaderChunks';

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

function loadPolyTex(url: string, rx = 1, ry = 1, isSRGB = false): THREE.Texture {
  const t = new THREE.TextureLoader().load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 4;
  if (isSRGB) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function createCurvedTube(
  points: THREE.Vector3[],
  r0: number,
  r1: number,
  tSeg = 11,
  rSeg = 7,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const frames = curve.computeFrenetFrames(tSeg, false);
  const pos: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= tSeg; i++) {
    const u = i / tSeg;
    const p = curve.getPointAt(u);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const r = THREE.MathUtils.lerp(r0, r1, Math.pow(u, 0.85));
    for (let j = 0; j <= rSeg; j++) {
      const a = (j / rSeg) * Math.PI * 2;
      const ca = -Math.cos(a);
      const sa = Math.sin(a);
      pos.push(
        p.x + r * (ca * N.x + sa * B.x),
        p.y + r * (ca * N.y + sa * B.y),
        p.z + r * (ca * N.z + sa * B.z),
      );
      uvs.push(j / rSeg, u * 2.5);
    }
  }
  for (let j = 1; j <= tSeg; j++) {
    for (let i = 1; i <= rSeg; i++) {
      const a = (rSeg + 1) * (j - 1) + (i - 1);
      const b = (rSeg + 1) * j + (i - 1);
      const c = (rSeg + 1) * j + i;
      const d = (rSeg + 1) * (j - 1) + i;
      idx.push(a, b, d, b, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function mergeSimple(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  let vt = 0;
  let it = 0;
  for (const g of geos) {
    vt += g.attributes.position.count;
    it += g.index ? g.index.count : g.attributes.position.count;
  }
  const pos = new Float32Array(vt * 3);
  const norm = new Float32Array(vt * 3);
  const uv = new Float32Array(vt * 2);
  const idx = new Uint32Array(it);
  let vo = 0;
  let io = 0;
  for (const g of geos) {
    pos.set(g.attributes.position.array as Float32Array, vo * 3);
    norm.set(g.attributes.normal.array as Float32Array, vo * 3);
    uv.set(g.attributes.uv.array as Float32Array, vo * 2);
    if (g.index) {
      const arr = g.index.array;
      for (let i = 0; i < arr.length; i++) idx[io + i] = arr[i] + vo;
      io += arr.length;
    }
    vo += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}

/**
 * CLAMPED organic rolling jungle valley heightfield (max ~15m — NEVER giant 145m V-walls!)
 */
export function valleyHeight(x: number, z: number): number {
  const sx = Math.sin(z * 0.045) * 3.8;
  const dist = Math.abs(x - sx);
  const bed = Math.min(1, dist / 6.8);
  const softHill = Math.tanh(Math.max(0, dist - 5.2) * 0.048) * 14.5;
  const micro = Math.sin(x * 0.14) * Math.cos(z * 0.12) * 1.1;
  return -1.4 + bed * 1.2 + softHill + micro * bed;
}

function buildFractalTree(seed: number, height: number, isBanyan: boolean) {
  const rand = mulberry32(seed);
  const geos: THREE.BufferGeometry[] = [];
  const tips: { pos: THREE.Vector3; radius: number; ao: number }[] = [];

  const roots = isBanyan ? 6 : 4;
  for (let r = 0; r < roots; r++) {
    const a = (r / roots) * Math.PI * 2 + (rand() - 0.5) * 0.4;
    geos.push(
      createCurvedTube(
        [
          new THREE.Vector3(Math.cos(a) * 0.25, 1.3, Math.sin(a) * 0.25),
          new THREE.Vector3(Math.cos(a) * 1.45, 0.35, Math.sin(a) * 1.45),
          new THREE.Vector3(Math.cos(a) * 2.35, -0.45, Math.sin(a) * 2.35),
        ],
        isBanyan ? 0.38 : 0.24,
        0.06,
        7,
        5,
      ),
    );
  }

  const tPts = [
    new THREE.Vector3(0, -0.35, 0),
    new THREE.Vector3((rand() - 0.5) * 0.9, height * 0.3, (rand() - 0.5) * 0.9),
    new THREE.Vector3((rand() - 0.5) * 1.15, height * 0.62, (rand() - 0.5) * 1.05),
    new THREE.Vector3((rand() - 0.5) * 0.65, height * 0.88, (rand() - 0.5) * 0.65),
  ];
  geos.push(createCurvedTube(tPts, isBanyan ? 0.72 : 0.44, 0.16, 12, 7));
  const trunkCurve = new THREE.CatmullRomCurve3(tPts);

  const branches = isBanyan ? 7 : 5;
  for (let b = 0; b < branches; b++) {
    const t = 0.46 + (b / branches) * 0.46;
    const orig = trunkCurve.getPointAt(t);
    const ang = b * 2.39996 + rand() * 0.45;
    const len = (isBanyan ? 5.6 : 3.7) + rand() * 2.5;
    const rise = isBanyan ? 1.3 + rand() * 1.8 : 2.2 + rand() * 1.8;
    const mid = orig.clone().add(new THREE.Vector3(Math.cos(ang) * len * 0.54, rise * 0.6, Math.sin(ang) * len * 0.54));
    const tip = orig.clone().add(new THREE.Vector3(Math.cos(ang) * len, rise, Math.sin(ang) * len));
    geos.push(createCurvedTube([orig, mid, tip], isBanyan ? 0.28 : 0.2, 0.06, 8, 6));
    tips.push({ pos: tip.clone(), radius: isBanyan ? 2.9 : 2.2, ao: 0.72 + rand() * 0.25 });

    if (isBanyan && b % 2 === 0) {
      geos.push(
        createCurvedTube(
          [
            mid.clone(),
            new THREE.Vector3(mid.x + (rand() - 0.5) * 0.35, mid.y * 0.5, mid.z + (rand() - 0.5) * 0.35),
            new THREE.Vector3(mid.x + (rand() - 0.5) * 0.45, -0.25, mid.z + (rand() - 0.5) * 0.45),
          ],
          0.075,
          0.055,
          8,
          4,
        ),
      );
    }

    const sub = new THREE.CatmullRomCurve3([orig, mid, tip]);
    for (let s = 0; s < 2; s++) {
      const sO = sub.getPointAt(0.45 + s * 0.32);
      const sAng = ang + (s === 0 ? 0.68 : -0.68) + (rand() - 0.5) * 0.3;
      const sL = 2.0 + rand() * 1.4;
      const sTip = sO.clone().add(new THREE.Vector3(Math.cos(sAng) * sL, 0.9 + rand() * 1.3, Math.sin(sAng) * sL));
      geos.push(createCurvedTube([sO, sO.clone().lerp(sTip, 0.5).add(new THREE.Vector3(0, 0.4, 0)), sTip], 0.11, 0.03, 6, 4));
      tips.push({ pos: sTip, radius: 1.95, ao: 0.42 + rand() * 0.4 });
    }
  }
  tips.push({ pos: tPts[3].clone().add(new THREE.Vector3(0, 1.3, 0)), radius: 2.6, ao: 0.95 });
  return { woodGeo: mergeSimple(geos), tips };
}

function createSedanGeo(): THREE.BufferGeometry {
  const s = new THREE.Shape();
  s.moveTo(-2.1, 0.28);
  s.lineTo(-2.0, 0.72);
  s.lineTo(-1.46, 0.9);
  s.lineTo(-0.82, 1.42);
  s.lineTo(0.45, 1.44);
  s.lineTo(1.16, 0.92);
  s.lineTo(1.98, 0.72);
  s.lineTo(2.14, 0.42);
  s.lineTo(2.06, 0.26);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.66,
    bevelEnabled: true,
    bevelThickness: 0.16,
    bevelSize: 0.09,
    bevelSegments: 3,
  });
  geo.center();
  geo.rotateY(-Math.PI / 2);
  return geo;
}

export interface EmissionStream {
  mesh: THREE.Mesh;
  curve: THREE.CatmullRomCurve3;
  phase: number;
  speed: number;
}

export interface WorldRefs {
  cityGroup: THREE.Group;
  horizonGroup: THREE.Group;
  reflector: Reflector;
  wetRoadMat: THREE.ShaderMaterial;
  forestGroup: THREE.Group;
  horizonMat: THREE.ShaderMaterial;
  poolReflector: Reflector;
  poolMat: THREE.ShaderMaterial;
  waterfallMat: THREE.ShaderMaterial;
  foliageMat: THREE.ShaderMaterial;
  macroLeaf: THREE.Group;
  macroLeafWorldPos: THREE.Vector3;
  vehicles: { group: THREE.Group; wheels: THREE.Object3D[]; speed: number; dir: 1 | -1 }[];
  cranes: THREE.Object3D[];
  emissionStreams: EmissionStream[];
  butterflies: { group: THREE.Group; left: THREE.Group; right: THREE.Group; center: THREE.Vector3; phase: number; freq: number; speed: number; radius: number }[];
  birds: { group: THREE.Group; left: THREE.Mesh; right: THREE.Mesh; center: THREE.Vector3; phase: number; speed: number; radius: number }[];
  mistPoints: THREE.Points;
  bioPoints: THREE.Points;
  heightFogUniforms: {
    uHFogColor: { value: THREE.Color };
    uHFogDensity: { value: number };
    uHFogFalloff: { value: number };
    uHFogBase: { value: number };
  };
}

export function buildContinuousWorld(forestZOffset: number, co2Target: THREE.Vector3): WorldRefs {
  const rand = mulberry32(8201);
  const flowTex = createFlowMapTexture();
  const smokeTex = createSmokePuffTexture();

  // ---- REAL SCANNED CC0 POLY HAVEN PBR MAPS ----
  const asphaltDiff = loadPolyTex('/polyhaven/asphalt_diff.jpg', 1, 1, true);
  const asphaltRough = loadPolyTex('/polyhaven/asphalt_rough.jpg', 1, 1);
  const concreteDiff = loadPolyTex('/polyhaven/concrete_diff.jpg', 2, 2, true);
  const concreteNorm = loadPolyTex('/polyhaven/concrete_norm.jpg', 2, 2);
  const concreteRough = loadPolyTex('/polyhaven/concrete_rough.jpg', 2, 2);
  const barkDiff = loadPolyTex('/polyhaven/bark_diff.jpg', 1, 3, true);
  const barkNorm = loadPolyTex('/polyhaven/bark_norm.jpg', 1, 3);
  const barkRough = loadPolyTex('/polyhaven/bark_rough.jpg', 1, 3);
  const forestDiff = loadPolyTex('/polyhaven/forest_diff.jpg', 1, 1, true);
  const cliffDiff = loadPolyTex('/polyhaven/cliff_diff.jpg', 3, 2, true);
  const cliffNorm = loadPolyTex('/polyhaven/cliff_norm.jpg', 3, 2);
  const cliffRough = loadPolyTex('/polyhaven/cliff_rough.jpg', 3, 2);
  const darkRockDiff = loadPolyTex('/polyhaven/darkrock_diff.jpg', 2, 2, true);
  const darkRockNorm = loadPolyTex('/polyhaven/darkrock_norm.jpg', 2, 2);

  // Real studio botanical macro Peepal leaf & iridescent butterfly wing PBR textures!
  const realLeafTex = new THREE.TextureLoader().load('/polyhaven/peepal_leaf_albedo.jpg');
  realLeafTex.colorSpace = THREE.SRGBColorSpace;
  realLeafTex.anisotropy = 4;

  const wingTex = new THREE.TextureLoader().load('/polyhaven/butterfly_wing.jpg');
  wingTex.colorSpace = THREE.SRGBColorSpace;

  const heightFogUniforms = {
    uHFogColor: { value: new THREE.Color('#5b4642') },
    uHFogDensity: { value: 0.0085 },
    uHFogFalloff: { value: 0.042 },
    uHFogBase: { value: 0.0 },
  };

  // =========================================================
  // CONTINUOUS 360° EVENING MOUNTAIN HORIZON (ZERO empty void!)
  // =========================================================
  const horizonMat = createDistantHorizonMaterial(heightFogUniforms);
  const horizonGroup = new THREE.Group();
  const hGeo = new THREE.PlaneGeometry(580, 620, 72, 72);
  hGeo.rotateX(-Math.PI / 2);
  const hPos = hGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const z = hPos.getZ(i) - 165; // spans roughly z = -475 .. +145
    const ax = Math.abs(x);
    // Keep narrow central valley corridor flat around city road & jungle river
    const corridor = Math.max(0, Math.min(1, (ax - 52) / 95));
    const ridgeN =
      Math.sin(x * 0.022 + z * 0.014) * 14 +
      Math.cos(x * 0.051 - z * 0.032) * 8.5 +
      Math.sin(x * 0.09 + z * 0.07) * 3.5;
    // Gentle forested hill belt closing off far background behind jungle & flanking left/right
    const flankLift = Math.pow(corridor, 1.35) * (36 + Math.max(0, ridgeN));
    const farWall = z < -325 ? Math.min(58, (-325 - z) * 0.42) : 0;
    const midPass = Math.exp(-Math.pow((z + 150) / 38, 2)) * Math.max(0, (ax - 38) * 0.55);
    const hy = -1.2 + flankLift + farWall + midPass * 0.9;
    hPos.setY(i, Math.max(-1.2, hy));
  }
  hGeo.computeVertexNormals();
  const hMesh = new THREE.Mesh(hGeo, horizonMat);
  hMesh.position.set(0, 0, -165);
  horizonGroup.add(hMesh);

  // Flanking outer-skyline urban tower silhouettes so left & right of factories feel vast!
  const outerSilMat = new THREE.MeshStandardMaterial({
    color: '#25232b',
    roughness: 0.88,
    metalness: 0.2,
  });
  attachHeightFog(outerSilMat, heightFogUniforms);
  for (let i = 0; i < 28; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const w = 10 + rand() * 14;
    const d = 10 + rand() * 12;
    const h = 14 + rand() * 34;
    const bx = side * (56 + rand() * 64);
    const bz = -20 - rand() * 115;
    const bm = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), outerSilMat);
    bm.position.set(bx, h / 2 - 0.5, bz);
    horizonGroup.add(bm);
    // Tiny warm distant office beacon specks
    if (i % 3 === 0) {
      const lit = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 1.4, 0.3),
        new THREE.MeshBasicMaterial({ color: i % 6 === 0 ? '#ff9d4a' : '#ffcf86' }),
      );
      lit.position.set(bx + (rand() - 0.5) * w * 0.6, h * (0.45 + rand() * 0.4), bz + d * 0.52);
      horizonGroup.add(lit);
    }
  }

  // =========================================================
  // ZONE 1: DENSE INDUSTRIAL METROPOLIS + FACTORIES FORMING CO₂!
  // =========================================================
  const cityGroup = new THREE.Group();

  const reflector = new Reflector(new THREE.PlaneGeometry(26, 200), {
    clipBias: 0.004,
    textureWidth: 384,
    textureHeight: 384,
    color: 0x525458,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(0, -0.03, -24);
  cityGroup.add(reflector);

  const wetRoadMat = createFlowWetOverlayMaterial(flowTex, asphaltDiff, asphaltRough);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(26, 200), wetRoadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.0, -24);
  cityGroup.add(road);

  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteDiff,
    normalMap: concreteNorm,
    roughnessMap: concreteRough,
    color: '#6b6d6e',
    roughness: 0.92,
  });
  attachHeightFog(concreteMat, heightFogUniforms);

  const median = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.72, 200), concreteMat);
  median.position.set(0, 0.36, -24);
  cityGroup.add(median);
  [-26, 26].forEach((sx) => {
    const sw = new THREE.Mesh(new THREE.BoxGeometry(26, 0.34, 210), concreteMat);
    sw.position.set(sx, 0.14, -24);
    sw.receiveShadow = true;
    cityGroup.add(sw);
  });

  // Crosswalk & manhole decals
  const decalMat = new THREE.MeshBasicMaterial({ color: '#bdb39e', transparent: true, opacity: 0.34, depthWrite: false });
  for (let i = -4; i <= 4; i++) {
    const stripe = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 4.2), decalMat);
    stripe.rotation.x = -Math.PI / 2;
    stripe.position.set(i * 2.1, 0.015, 22);
    cityGroup.add(stripe);
  }

  // City ground ends cleanly at z = -125 (never covers jungle river bed at z = -265!)
  const cityGround = new THREE.Mesh(new THREE.PlaneGeometry(520, 270), concreteMat);
  cityGround.rotation.x = -Math.PI / 2;
  cityGround.position.set(0, -0.06, 10);
  cityGroup.add(cityGround);

  // 3D Interior Parallax Mapping Skyscrapers
  const towerMats = [0.0, 17.3, 41.9].map((seed) =>
    createInteriorParallaxTowerMaterial(concreteDiff, heightFogUniforms, seed),
  );
  for (let i = 0; i < 42; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const row = Math.floor(i / 2);
    const w = 7.5 + rand() * 8.5;
    const d = 7.5 + rand() * 9.5;
    const h = 16 + rand() * 38;
    const g = new THREE.Group();
    const podium = new THREE.Mesh(new THREE.BoxGeometry(w * 1.12, 4.4, d * 1.12), concreteMat);
    podium.position.y = 2.2;
    g.add(podium);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), towerMats[i % 3]);
    shaft.position.y = h / 2;
    shaft.castShadow = i < 14;
    shaft.receiveShadow = true;
    g.add(shaft);
    const ledges = Math.min(5, Math.floor(h / 7));
    for (let l = 1; l <= ledges; l++) {
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.36, d + 0.8), concreteMat);
      slab.position.y = 5.5 + l * ((h - 7) / ledges);
      g.add(slab);
    }
    if (h > 28) {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 6.5, d * 0.72), towerMats[i % 3]);
      upper.position.y = h + 3.25;
      g.add(upper);
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.9, 10), concreteMat);
      tank.position.set(w * 0.16, h + 7.5, 0);
      g.add(tank);
      if (rand() > 0.45) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.16, 7.5, 6), concreteMat);
        spire.position.y = h + 10.25;
        g.add(spire);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 6, 6), new THREE.MeshBasicMaterial({ color: '#ff3b2f' }));
        beacon.position.y = h + 14.0;
        g.add(beacon);
      }
    }
    g.position.set(side * (18.4 + rand() * 25), 0, 56 - row * 7.2 + (rand() - 0.5) * 3);
    cityGroup.add(g);
  }

  // Dense Industrial Factory District + Hyperbolic Cooling Towers + 6 Smokestacks FEEDING CO₂!
  const factoryMat = new THREE.MeshStandardMaterial({
    map: concreteDiff,
    normalMap: concreteNorm,
    color: '#46413b',
    roughness: 0.95,
  });
  attachHeightFog(factoryMat, heightFogUniforms);
  const stackStripeMat = new THREE.MeshStandardMaterial({ color: '#7a332a', roughness: 0.85 });

  // Twin hyperbolic cooling towers
  const coolingPoints = [
    new THREE.Vector2(8.5, 0),
    new THREE.Vector2(6.5, 12),
    new THREE.Vector2(5.2, 24),
    new THREE.Vector2(5.8, 34),
  ];
  const coolingGeo = new THREE.LatheGeometry(coolingPoints, 20);
  [[-42, -80], [42, -84]].forEach(([cx, cz]) => {
    const ct = new THREE.Mesh(coolingGeo, factoryMat);
    ct.position.set(cx, 0, cz);
    cityGroup.add(ct);
  });

  // Low industrial warehouse halls
  [
    [-30, -76, 18, 12, 16],
    [-12, -86, 16, 10, 14],
    [14, -84, 18, 11, 15],
    [32, -74, 16, 13, 14],
    [-22, -98, 22, 14, 18],
    [22, -98, 22, 13, 16],
  ].forEach(([fx, fz, fw, fh, fd]) => {
    const hall = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), factoryMat);
    hall.position.set(fx, fh / 2, fz);
    cityGroup.add(hall);
  });

  // 6 Tall Smokestacks + curved volumetric emission streams converging directly into C, O, and ₂!
  const emissionStreams: EmissionStream[] = [];
  const stackDefs: [number, number, number, number][] = [
    [-38, 44, -82, -11.5], // feeds C
    [-26, 48, -92, -9.2],  // feeds C
    [-12, 52, -90, -0.8],  // feeds O
    [4, 49, -96, 1.8],     // feeds O
    [20, 46, -86, 10.2],   // feeds ₂
    [34, 43, -92, 12.2],   // feeds ₂
  ];
  stackDefs.forEach(([sx, sh, sz, targetX]) => {
    const stack = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.5, sh, 14), factoryMat);
    stack.position.set(sx, sh / 2, sz);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.46, 3.6, 14), stackStripeMat);
    band.position.set(sx, sh - 6, sz);
    cityGroup.add(stack, band);

    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, sh + 1.0, sz),
      new THREE.Vector3(sx * 0.72, sh + 13.0, (sz + co2Target.z) * 0.5),
      new THREE.Vector3(targetX, co2Target.y - 3.2, co2Target.z),
    ]);
    for (let p = 0; p < 9; p++) {
      const pm = new THREE.Mesh(
        new THREE.PlaneGeometry(10 + p * 1.15, 10 + p * 1.15),
        new THREE.MeshBasicMaterial({ map: smokeTex, color: '#64605b', transparent: true, opacity: 0.32, depthWrite: false }),
      );
      cityGroup.add(pm);
      emissionStreams.push({ mesh: pm, curve, phase: p / 9, speed: 0.24 + rand() * 0.08 });
    }
  });

  // Highway exhaust streams curving straight upward into CO₂
  [-4.5, 4.5].forEach((rx) => {
    const rc = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx, 1.2, -16),
      new THREE.Vector3(rx * 1.8, 22, -32),
      new THREE.Vector3(rx * 1.1, 48, -46),
      new THREE.Vector3(rx * 0.6, co2Target.y - 4.0, co2Target.z),
    ]);
    for (let p = 0; p < 7; p++) {
      const pm = new THREE.Mesh(
        new THREE.PlaneGeometry(7 + p * 1.3, 7 + p * 1.3),
        new THREE.MeshBasicMaterial({ map: smokeTex, color: '#78726a', transparent: true, opacity: 0.22, depthWrite: false }),
      );
      cityGroup.add(pm);
      emissionStreams.push({ mesh: pm, curve: rc, phase: p / 7, speed: 0.2 + rand() * 0.05 });
    }
  });

  // Cranes, flyover, streetlights
  const cranes: THREE.Object3D[] = [];
  const steelMat = new THREE.MeshStandardMaterial({ color: '#a87c2e', metalness: 0.58, roughness: 0.52 });
  [[-25, 45, -24], [31, 38, -48]].forEach(([cx, ch, cz]) => {
    const cg = new THREE.Group();
    const mast = new THREE.Mesh(new THREE.BoxGeometry(1.1, ch, 1.1), steelMat);
    mast.position.y = ch / 2;
    const jibG = new THREE.Group();
    jibG.position.y = ch;
    jibG.add(new THREE.Mesh(new THREE.BoxGeometry(24, 0.85, 0.85), steelMat).translateX(6.5));
    cg.add(mast, jibG);
    cg.position.set(cx, 0, cz);
    cityGroup.add(cg);
    cranes.push(jibG);
  });

  const deck = new THREE.Mesh(new THREE.BoxGeometry(72, 1.55, 8.8), concreteMat);
  deck.position.set(0, 8.6, -22);
  cityGroup.add(deck);
  [-13.5, 13.5].forEach((px) => {
    cityGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.35, 8.6, 12), concreteMat).translateX(px).translateY(4.3).translateZ(-22));
  });

  const poleMat = new THREE.MeshStandardMaterial({ color: '#1d2023', metalness: 0.72, roughness: 0.4 });
  const bulbMat = new THREE.MeshBasicMaterial({ color: '#ffca7a' });
  const haloMat = createGodRayMaterial('#ffb85c', 0.085);
  for (let z = 44; z >= -82; z -= 16) {
    [-11.8, 11.8].forEach((lx) => {
      cityGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 7.6, 8), poleMat).translateX(lx).translateY(3.8).translateZ(z));
      cityGroup.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), bulbMat).translateX(lx + (lx < 0 ? 1.8 : -1.8)).translateY(7.38).translateZ(z));
      cityGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.32, 3.5, 7.4, 12, 1, true), haloMat).translateX(lx + (lx < 0 ? 1.8 : -1.8)).translateY(3.65).translateZ(z));
    });
  }

  // Upgraded sleek multi-part vehicles (alloy rims, chrome side trims, side mirrors, exhaust!)
  const sedanGeo = createSedanGeo();
  const vehicles: WorldRefs['vehicles'] = [];
  const laneDefs = [
    { x: -7.0, dir: -1 as const, speed: 12.2 },
    { x: -3.0, dir: -1 as const, speed: 16.4 },
    { x: 3.0, dir: 1 as const, speed: 14.5 },
    { x: 7.0, dir: 1 as const, speed: 10.6 },
  ];
  const carColors = ['#3d444d', '#7a7e82', '#1d2024', '#857d72', '#5b3f39', '#2e4047'];
  const hlMat = new THREE.MeshBasicMaterial({ color: '#fff3d4' });
  const tlMat = new THREE.MeshBasicMaterial({ color: '#ff2f24' });
  const wMat = new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.9 });
  const rimMat = new THREE.MeshStandardMaterial({ color: '#b4bac0', metalness: 0.92, roughness: 0.18 });
  const glassMat = new THREE.MeshStandardMaterial({ color: '#141c24', metalness: 0.92, roughness: 0.08 });

  for (let i = 0; i < 16; i++) {
    const lane = laneDefs[i % laneDefs.length];
    const isBus = i % 6 === 0;
    const vg = new THREE.Group();
    const wheels: THREE.Object3D[] = [];
    const addW = (x: number, y: number, z: number, r: number) => {
      const wg = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.25, 12), wMat);
      t.rotation.z = Math.PI / 2;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.58, r * 0.58, 0.27, 8), rimMat);
      rim.rotation.z = Math.PI / 2;
      wg.add(t, rim);
      wg.position.set(x, y, z);
      vg.add(wg);
      wheels.push(wg);
    };

    if (isBus) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(2.44, 2.68, 8.6), new THREE.MeshStandardMaterial({ color: '#7e312b', roughness: 0.42, metalness: 0.32 }));
      b.position.y = 1.82;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.46, 0.38, 8.64), new THREE.MeshStandardMaterial({ color: '#cfc4a8', roughness: 0.5 }));
      stripe.position.y = 1.25;
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.47, 0.94, 7.8), new THREE.MeshStandardMaterial({ color: '#332c22', emissive: '#f2c178', emissiveIntensity: 0.52 }));
      win.position.y = 2.26;
      vg.add(b, stripe, win);
      [-2.75, 2.55].forEach((wz) => { addW(-1.2, 0.46, wz, 0.46); addW(1.2, 0.46, wz, 0.46); });
      [-0.86, 0.86].forEach((lx) => {
        vg.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.08), hlMat).translateX(lx).translateY(0.94).translateZ(4.32));
        vg.add(new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.08), tlMat).translateX(lx).translateY(1.0).translateZ(-4.32));
      });
    } else {
      const body = new THREE.Mesh(sedanGeo, new THREE.MeshStandardMaterial({ color: carColors[i % carColors.length], metalness: 0.72, roughness: 0.22 }));
      body.position.y = 0.84;
      const glass = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.42, 1.94), glassMat);
      glass.position.set(0, 1.16, -0.1);
      // Side mirrors + license plate emissive hint
      [-1.02, 1.02].forEach((mx) => {
        vg.add(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.12, 0.16), glassMat).translateX(mx).translateY(0.98).translateZ(0.86));
      });
      vg.add(body, glass);
      [-1.24, 1.24].forEach((wz) => { addW(-0.88, 0.34, wz, 0.34); addW(0.88, 0.34, wz, 0.34); });
      [-0.6, 0.6].forEach((lx) => {
        vg.add(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.1, 0.08), hlMat).translateX(lx).translateY(0.62).translateZ(2.14));
        vg.add(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.09, 0.08), tlMat).translateX(lx).translateY(0.72).translateZ(-2.14));
      });
    }
    if (lane.dir === -1) vg.rotation.y = Math.PI;
    vg.position.set(lane.x, 0, -68 + (i / 16) * 124);
    cityGroup.add(vg);
    vehicles.push({ group: vg, wheels, speed: lane.speed + rand() * 2.2, dir: lane.dir });
  }

  // Twin golden sunset crepuscular beams slanting diagonally down the skyscraper canyon
  const cityRayMat = createGodRayMaterial('#ffab5e', 0.062);
  [[-12, 34, -28], [16, 36, -64]].forEach(([rx, ry, rz]) => {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 11.5, 92, 16, 1, true), cityRayMat);
    beam.position.set(rx, ry, rz);
    beam.rotation.set(0.22, 0, -0.58);
    cityGroup.add(beam);
  });

  // =========================================================
  // ZONE 2: DEEP DARK JUNGLE + CAVE GROTTO + WATERFALL + BIOLUMINESCENT POOL!
  // =========================================================
  const forestGroup = new THREE.Group();
  forestGroup.position.set(0, 0, forestZOffset);

  // Seamless wide organic valley terrain (NO visible square edge on left/right!)
  const terrainGeo = new THREE.PlaneGeometry(360, 290, 88, 72);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    tPos.setY(i, valleyHeight(tPos.getX(i), tPos.getZ(i)));
  }
  terrainGeo.computeVertexNormals();
  const terrainMat = createTerrainSplattingMaterial(forestDiff, darkRockDiff, heightFogUniforms);
  const terrain = new THREE.Mesh(terrainGeo, terrainMat);
  terrain.receiveShadow = true;
  forestGroup.add(terrain);

  // Matte REAL Poly Haven Cliff Side & Dark Rock PBR (ZERO plastic chrome shine!)
  const cliffMat = new THREE.MeshStandardMaterial({
    map: cliffDiff,
    normalMap: cliffNorm,
    normalScale: new THREE.Vector2(2.1, 2.1),
    color: '#464941',
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.08,
  });
  attachHeightFog(cliffMat, heightFogUniforms);

  const caveRockMat = new THREE.MeshStandardMaterial({
    map: darkRockDiff,
    normalMap: darkRockNorm,
    normalScale: new THREE.Vector2(1.9, 1.9),
    color: '#222624',
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.06,
  });

  // Sculpted rugged FBM canyon rock cliffs flanking waterfall (REPLACES giant smooth balloon spheres!)
  const makeRuggedCliff = (w: number, h: number, seed: number, mat: THREE.Material) => {
    const g = new THREE.BoxGeometry(w, h, 14, 18, 22, 10);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const vx = p.getX(i);
      const vy = p.getY(i);
      const vz = p.getZ(i);
      const n =
        Math.sin(vx * 0.34 + seed) * Math.cos(vy * 0.28 + vz * 0.22) * 2.1 +
        Math.sin(vy * 0.72 + vx * 0.45) * 0.95 +
        Math.cos(vz * 0.52 - vx * 0.38 + seed) * 0.85;
      // Flatten top slightly & taper upward like stratified gorge rock
      const taper = 1.0 - Math.max(0, (vy + h * 0.5) / h) * 0.18;
      p.setXYZ(i, vx * taper + n * 0.65, vy + n * 0.28, vz + n * 0.85);
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    m.castShadow = false;
    return m;
  };
  const leftCliff = makeRuggedCliff(22, 30, 1.2, cliffMat);
  leftCliff.position.set(-14.5, 11.5, -47);
  const rightCliff = makeRuggedCliff(22, 30, 4.7, cliffMat);
  rightCliff.position.set(14.5, 11.5, -47);
  const topLedge = makeRuggedCliff(30, 9, 8.3, cliffMat);
  topLedge.position.set(0, 23.5, -49);
  const caveBack = makeRuggedCliff(20, 22, 2.9, caveRockMat);
  caveBack.position.set(0, 9, -56);
  forestGroup.add(leftCliff, rightCliff, topLedge, caveBack);

  // Subtle mysterious cyan-emerald bioluminescent bounce glow deep inside cave opening
  const caveGlow = new THREE.PointLight('#2ae0c8', 6.5, 28);
  caveGlow.position.set(0, 2.2, -46);
  forestGroup.add(caveGlow);

  // Cascading Dual-Layer Flow-Map WATERFALL pouring smoothly down the rugged cliff gorge!
  const waterfallMat = createWaterfallMaterial(flowTex);
  const waterfallMesh = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 22.5, 16, 32), waterfallMat);
  waterfallMesh.position.set(0, 9.8, -41.4);
  forestGroup.add(waterfallMesh);
  // Subtle outer mist curtain layer for real volumetric waterfall depth & motion
  const waterfallVeil = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 21.5, 8, 16), waterfallMat);
  waterfallVeil.position.set(0, 9.2, -40.7);
  forestGroup.add(waterfallVeil);

  // Live PLANAR REFLECTION + Bioluminescent Caustics Plunge Pool (256x256 for silky 120fps, culled outside Acts 4-5!)
  const poolReflector = new Reflector(new THREE.PlaneGeometry(24, 130), {
    clipBias: 0.004,
    textureWidth: 256,
    textureHeight: 256,
    color: 0x3b5c58,
  });
  poolReflector.rotation.x = -Math.PI / 2;
  poolReflector.position.set(0, -0.58, 6);
  forestGroup.add(poolReflector);

  const poolMat = createBioluminescentPoolMaterial(flowTex);
  const poolSurface = new THREE.Mesh(new THREE.PlaneGeometry(24, 130, 12, 48), poolMat);
  poolSurface.rotation.x = -Math.PI / 2;
  poolSurface.position.set(0, -0.52, 6);
  forestGroup.add(poolSurface);

  // Matte Dense Dark Multi-Species Fractal Jungle Trees (ZERO chrome-glowing trunks!)
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkDiff,
    normalMap: barkNorm,
    normalScale: new THREE.Vector2(1.8, 1.8),
    color: '#5a4a3a',
    roughness: 1.0,
    metalness: 0.0,
    envMapIntensity: 0.10,
  });
  attachHeightFog(barkMat, heightFogUniforms);

  const sprayTex = createBotanicalBranchSprayTexture();
  const foliageMat = createFoliageShaderMaterial(sprayTex);

  const lMats: THREE.Matrix4[] = [];
  const lSeeds: number[] = [];
  const lAOs: number[] = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < 40; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const z = 54 - (i / 40) * 102 + (rand() - 0.5) * 6;
    const x = side * (6.8 + rand() * 24);
    const y = valleyHeight(x, z);
    const isBanyan = i % 3 === 0;
    const { woodGeo, tips } = buildFractalTree(400 + i * 37, isBanyan ? 15 + rand() * 4 : 11 + rand() * 8, isBanyan);
    const tm = new THREE.Mesh(woodGeo, barkMat);
    tm.position.set(x, y - 0.1, z);
    tm.rotation.y = rand() * Math.PI * 2;
    tm.castShadow = i < 12;
    tm.receiveShadow = true;
    forestGroup.add(tm);

    for (const tip of tips) {
      for (let c = 0; c < 4; c++) {
        dummy.position.set(
          x + tip.pos.x + (rand() - 0.5) * tip.radius * 1.4,
          y + tip.pos.y + (rand() - 0.5) * tip.radius * 0.85,
          z + tip.pos.z + (rand() - 0.5) * tip.radius * 1.4,
        );
        dummy.rotation.set((rand() - 0.5) * 1.3, rand() * Math.PI * 2, (rand() - 0.5) * 1.1);
        dummy.scale.setScalar(2.6 + rand() * 2.3);
        dummy.updateMatrix();
        lMats.push(dummy.matrix.clone());
        lSeeds.push(rand());
        lAOs.push(tip.ao * (0.45 + rand() * 0.45)); // deeper dark jungle canopy contrast!
      }
    }
  }
  const lGeo = new THREE.PlaneGeometry(1.55, 1.55);
  lGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(lSeeds), 1));
  lGeo.setAttribute('aAO', new THREE.InstancedBufferAttribute(new Float32Array(lAOs), 1));
  const lInst = new THREE.InstancedMesh(lGeo, foliageMat, lMats.length);
  lMats.forEach((m, i) => lInst.setMatrixAt(i, m));
  lInst.instanceMatrix.needsUpdate = true;
  forestGroup.add(lInst);

  // Flanking outer valley forest belt (instanced canopy cards filling LEFT & RIGHT horizons lushly!)
  const flankMats: THREE.Matrix4[] = [];
  const flankSeeds: number[] = [];
  const flankAOs: number[] = [];
  for (let i = 0; i < 360; i++) {
    const side = i % 2 === 0 ? -1 : 1;
    const fx = side * (30 + rand() * 115);
    const fz = 115 - rand() * 210;
    const fy = valleyHeight(fx, fz);
    const hScale = 5.2 + rand() * 7.8;
    dummy.position.set(fx, fy + hScale * 0.62, fz);
    dummy.rotation.set((rand() - 0.5) * 0.25, rand() * Math.PI * 2, (rand() - 0.5) * 0.2);
    dummy.scale.set(hScale * 0.9, hScale, hScale * 0.9);
    dummy.updateMatrix();
    flankMats.push(dummy.matrix.clone());
    flankSeeds.push(rand());
    flankAOs.push(0.35 + rand() * 0.5);
  }
  const fCardGeo = new THREE.PlaneGeometry(1.65, 1.65);
  fCardGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(new Float32Array(flankSeeds), 1));
  fCardGeo.setAttribute('aAO', new THREE.InstancedBufferAttribute(new Float32Array(flankAOs), 1));
  const fInst = new THREE.InstancedMesh(fCardGeo, foliageMat, flankMats.length);
  flankMats.forEach((m, i) => fInst.setMatrixAt(i, m));
  fInst.instanceMatrix.needsUpdate = true;
  forestGroup.add(fInst);

  // REAL CC0 Poly Haven Scanned Mossy Boulders (rock_moss_set_01.gltf — matte & photoreal, ZERO shiny dodecahedrons!)
  new GLTFLoader().load(
    '/polyhaven/models/rock_moss_set_01/rock_moss_set_01.gltf',
    (gltf) => {
      const names = ['rock_moss_set_01_rock01', 'rock_moss_set_01_rock02', 'rock_moss_set_01_rock04', 'rock_moss_set_01_rock05'];
      const protos: THREE.Group[] = [];
      names.forEach((n) => {
        const node = gltf.scene.getObjectByName(n);
        if (!node) return;
        const wrap = new THREE.Group();
        const m = node.clone();
        m.position.set(0, 0, 0);
        m.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const mat = (c as THREE.Mesh).material as THREE.MeshStandardMaterial;
            if (mat && 'envMapIntensity' in mat) {
              mat.envMapIntensity = 0.14;
              mat.roughness = 0.95;
              mat.metalness = 0.0;
            }
          }
        });
        wrap.add(m);
        wrap.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(wrap);
        const sz = new THREE.Vector3();
        const ctr = new THREE.Vector3();
        box.getSize(sz);
        box.getCenter(ctr);
        const normScale = 1 / Math.max(0.01, sz.x, sz.y, sz.z);
        m.scale.setScalar(normScale);
        m.position.set(-ctr.x * normScale, -box.min.y * normScale, -ctr.z * normScale);
        protos.push(wrap);
      });
      if (!protos.length) return;
      for (let i = 0; i < 22; i++) {
        const z = 40 - rand() * 82;
        const side = rand() > 0.5 ? 1 : -1;
        const x = side * (4.2 + rand() * 7.8);
        const rock = protos[i % protos.length].clone();
        rock.scale.setScalar(1.5 + rand() * 2.4);
        rock.position.set(x, Math.max(-0.55, valleyHeight(x, z)) - 0.15, z);
        rock.rotation.y = rand() * Math.PI * 2;
        forestGroup.add(rock);
      }
    },
    undefined,
    () => {},
  );

  // Warm golden evening sunlight shafts piercing the dark jungle cathedral
  const rayMat = createGodRayMaterial('#ffc684', 0.088);
  [[-6, 14, 16], [5, 14, -10], [-2, 15, -30]].forEach(([rx, ry, rz], i) => {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 6.2 + i, 56, 18, 1, true), rayMat);
    shaft.position.set(rx, ry, rz);
    shaft.rotation.set(0.18, 0, -0.52);
    forestGroup.add(shaft);
  });

  // REALISTIC SCULPTED 3D Butterflies (root-cropped iridescent wings joined seamlessly onto dark thorax + antennae!)
  const realWingMat = createButterflyWingMaterial(wingTex);
  const bodyMat = new THREE.MeshStandardMaterial({ color: '#141318', roughness: 0.72, metalness: 0.15 });
  const foreGeo = new THREE.PlaneGeometry(0.46, 0.38);
  foreGeo.translate(0.22, 0.04, 0); // pin inner wing root right onto x=0 thorax!
  const hindGeo = new THREE.PlaneGeometry(0.32, 0.28);
  hindGeo.translate(0.15, -0.09, -0.01);
  const thoraxGeo = new THREE.CapsuleGeometry(0.024, 0.22, 4, 8);
  thoraxGeo.rotateX(Math.PI / 2);
  const headGeo = new THREE.SphereGeometry(0.028, 8, 8);
  const antGeo = new THREE.CylinderGeometry(0.004, 0.006, 0.12, 4);

  const butterflies: WorldRefs['butterflies'] = [];
  for (let i = 0; i < 16; i++) {
    const bg = new THREE.Group();
    // Dark sculpted body connecting left & right wings
    const body = new THREE.Mesh(thoraxGeo, bodyMat);
    const head = new THREE.Mesh(headGeo, bodyMat);
    head.position.set(0, 0.01, 0.14);
    const antL = new THREE.Mesh(antGeo, bodyMat);
    antL.position.set(-0.028, 0.05, 0.19);
    antL.rotation.set(0.7, 0, 0.35);
    const antR = new THREE.Mesh(antGeo, bodyMat);
    antR.position.set(0.028, 0.05, 0.19);
    antR.rotation.set(0.7, 0, -0.35);
    bg.add(body, head, antL, antR);

    // Left & right hinged wing groups (forewing + slightly swept hindwing!)
    const rightG = new THREE.Group();
    const rFore = new THREE.Mesh(foreGeo, realWingMat);
    rFore.rotation.x = -Math.PI / 2;
    const rHind = new THREE.Mesh(hindGeo, realWingMat);
    rHind.rotation.set(-Math.PI / 2, 0, -0.32);
    rightG.add(rFore, rHind);

    const leftG = new THREE.Group();
    const lFore = new THREE.Mesh(foreGeo, realWingMat);
    lFore.scale.x = -1;
    lFore.rotation.x = -Math.PI / 2;
    const lHind = new THREE.Mesh(hindGeo, realWingMat);
    lHind.scale.x = -1;
    lHind.rotation.set(-Math.PI / 2, 0, 0.32);
    leftG.add(lFore, lHind);

    bg.add(leftG, rightG);
    bg.scale.setScalar(0.95 + rand() * 0.4);
    forestGroup.add(bg);
    butterflies.push({
      group: bg,
      left: leftG,
      right: rightG,
      center: new THREE.Vector3((rand() - 0.5) * 14, 3.2 + rand() * 5.0, 26 - rand() * 58),
      phase: rand() * Math.PI * 2,
      freq: 9 + rand() * 6,
      speed: 0.42 + rand() * 0.52,
      radius: 2.2 + rand() * 3.8,
    });
  }

  // Soaring birds
  const bShape = new THREE.Shape();
  bShape.moveTo(0, 0);
  bShape.quadraticCurveTo(0.7, 0.35, 1.5, -0.05);
  bShape.quadraticCurveTo(0.6, 0.05, 0, -0.12);
  const bGeo = new THREE.ShapeGeometry(bShape, 6);
  const bMat = new THREE.MeshBasicMaterial({ color: '#1a201b', side: THREE.DoubleSide });
  const birds: WorldRefs['birds'] = [];
  for (let i = 0; i < 8; i++) {
    const bg = new THREE.Group();
    const l = new THREE.Mesh(bGeo, bMat);
    l.scale.x = -1;
    const r = new THREE.Mesh(bGeo, bMat);
    bg.add(l, r);
    bg.scale.setScalar(0.55 + rand() * 0.4);
    forestGroup.add(bg);
    birds.push({
      group: bg,
      left: l,
      right: r,
      center: new THREE.Vector3((rand() - 0.5) * 18, 16 + rand() * 9, -20 - rand() * 36),
      radius: 9 + rand() * 12,
      speed: 0.24 + rand() * 0.2,
      phase: rand() * Math.PI * 2,
    });
  }

  // Rising waterfall mist spray particles
  const mPos = new Float32Array(180 * 3);
  for (let i = 0; i < 180; i++) {
    mPos[i * 3] = (rand() - 0.5) * 11;
    mPos[i * 3 + 1] = -0.2 + rand() * 5.5;
    mPos[i * 3 + 2] = -40 + (rand() - 0.5) * 10;
  }
  const mGeo = new THREE.BufferGeometry();
  mGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3));
  const mistPoints = new THREE.Points(
    mGeo,
    new THREE.PointsMaterial({ map: smokeTex, color: '#cfeae6', size: 3.4, transparent: true, opacity: 0.26, depthWrite: false }),
  );
  forestGroup.add(mistPoints);

  // Subtle bioluminescent glowing spores near cave pool & roots
  const bPos = new Float32Array(90 * 3);
  for (let i = 0; i < 90; i++) {
    const z = 34 - rand() * 78;
    const x = (rand() - 0.5) * 18;
    bPos[i * 3] = x;
    bPos[i * 3 + 1] = Math.max(0.2, valleyHeight(x, z)) + 0.4 + rand() * 3.0;
    bPos[i * 3 + 2] = z;
  }
  const bioGeo = new THREE.BufferGeometry();
  bioGeo.setAttribute('position', new THREE.BufferAttribute(bPos, 3));
  const bioPoints = new THREE.Points(
    bioGeo,
    new THREE.PointsMaterial({
      color: '#5af2dc',
      size: 0.19,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  forestGroup.add(bioPoints);

  // ---- REAL BOTANICAL STUDIO 3D PEEPAL LEAF (peepal_leaf_albedo.jpg + Curved 64×64 Mesh + Dew Droplets!) ----
  const macroLeaf = new THREE.Group();
  const leafGeo = new THREE.PlaneGeometry(3.6, 3.6, 64, 64);
  const lp = leafGeo.attributes.position;
  for (let i = 0; i < lp.count; i++) {
    const lx = lp.getX(i);
    const ly = lp.getY(i);
    lp.setZ(i, -Math.abs(lx) * 0.16 + Math.sin((ly + 1.8) * 0.78) * 0.18 + Math.sin(lx * 3.2) * Math.cos(ly * 2.6) * 0.02);
  }
  leafGeo.computeVertexNormals();
  const realLeafMat = createRealPeepalLeafMaterial(realLeafTex);
  macroLeaf.add(new THREE.Mesh(leafGeo, realLeafMat));

  // Subtle curved twig anchor holding the macro Peepal leaf petiole naturally
  const twigGeo = createCurvedTube(
    [
      new THREE.Vector3(-0.65, 2.02, -0.18),
      new THREE.Vector3(-0.18, 1.78, -0.06),
      new THREE.Vector3(0.02, 1.66, 0.0),
      new THREE.Vector3(0.45, 1.74, -0.08),
    ],
    0.045,
    0.022,
    10,
    6,
  );
  macroLeaf.add(new THREE.Mesh(twigGeo, barkMat));

  // Delicate glistening clear Fresnel water droplets perched along real Peepal leaf veins (NOT white golf balls!)
  const dropMat = new THREE.MeshPhysicalMaterial({
    color: '#d8f0e4',
    roughness: 0.03,
    metalness: 0.14,
    transparent: true,
    opacity: 0.36,
    ior: 1.333,
    clearcoat: 1.0,
    clearcoatRoughness: 0.015,
    envMapIntensity: 3.2,
    depthWrite: false,
  });
  [
    [-0.32, 0.24, 0.056],
    [0.24, -0.04, 0.048],
    [-0.12, -0.44, 0.044],
    [0.34, 0.34, 0.040],
    [-0.42, -0.18, 0.036],
    [0.08, 0.52, 0.038],
    [0.14, -0.58, 0.032],
    [-0.22, 0.04, 0.029],
    [0.42, -0.14, 0.030],
  ].forEach(([dx, dy, r]) => {
    const zS = -Math.abs(dx) * 0.16 + Math.sin((dy + 1.8) * 0.78) * 0.18 + r * 0.36;
    const drop = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), dropMat);
    drop.scale.set(0.95, 1.12, 0.42);
    drop.position.set(dx, dy, zS);
    macroLeaf.add(drop);
  });

  const macroLocalPos = new THREE.Vector3(0.0, 5.2, -16);
  macroLeaf.position.copy(macroLocalPos);
  macroLeaf.scale.setScalar(1.18);
  macroLeaf.rotation.set(-0.04, 0.0, 0.0);
  forestGroup.add(macroLeaf);

  return {
    cityGroup,
    horizonGroup,
    reflector,
    wetRoadMat,
    forestGroup,
    horizonMat,
    poolReflector,
    poolMat,
    waterfallMat,
    foliageMat,
    macroLeaf,
    macroLeafWorldPos: new THREE.Vector3(macroLocalPos.x, macroLocalPos.y, forestZOffset + macroLocalPos.z),
    vehicles,
    cranes,
    emissionStreams,
    butterflies,
    birds,
    mistPoints,
    bioPoints,
    heightFogUniforms,
  };
}
