import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';
import { Volume2, VolumeX } from 'lucide-react';
import { CinematicAudioEngine } from '../audio/CinematicAudioEngine';
import { createIBLSkyTexture } from './pbrTextures';
import { createSkyDomeMaterial } from './shaderChunks';
import { createVolumetricCO2Material } from './volumetricCO2';
import { buildContinuousWorld } from './buildWorld';

const INTRO_DURATION = 22.0;
const FOREST_Z_OFFSET = -265;
const CO2_TARGET = new THREE.Vector3(0, 66, -54);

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

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(a: number, b: number, x: number) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

interface CinemaIntroProps {
  onComplete: () => void;
}

/**
 * Real-Time 3D Cinema Intro powered by:
 * - Real CC0 Poly Haven 1K HDRI Global Illumination (RGBELoader -> PMREMGenerator)
 * - Real CC0 Poly Haven scanned Asphalt, Concrete, Bark & Forest Floor PBR
 * - GLSL 3D Interior Parallax Room Mapping, Texture Splatting, River Caustics,
 *   Flow Map Puddles, Planar Reflection, Exponential Height Fog, Selective HDR Bloom,
 *   and Raymarched 3D Volumetric CO₂ fed physically by factory & traffic smoke streams!
 * - ONE continuous C1 CatmullRomCurve3 camera & look-target spline (zero jumps/snaps!)
 * - Full GPU pre-warm render BEFORE frame 0 (zero hitch during wind -> forest transition!)
 */
export const CinemaIntro: React.FC<CinemaIntroProps> = ({ onComplete }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const audioRef = useRef<CinematicAudioEngine | null>(null);
  const doneRef = useRef(false);
  const onDoneRef = useRef(onComplete);
  onDoneRef.current = onComplete;

  const [soundEnabled, setSoundEnabled] = useState(false);
  const [actLabel, setActLabel] = useState('01 · Metropolis');
  const [dofBlur, setDofBlur] = useState(0);
  const [loadingOpacity, setLoadingOpacity] = useState(0);
  const [loadProgress, setLoadProgress] = useState(0);
  const [openingFade, setOpeningFade] = useState(0.8);
  const [exiting, setExiting] = useState(false);

  const finish = () => {
    if (doneRef.current) return;
    doneRef.current = true;
    audioRef.current?.disable();
    setExiting(true);
    window.setTimeout(() => onDoneRef.current(), 480);
  };

  const toggleSound = async () => {
    if (!audioRef.current) audioRef.current = new CinematicAudioEngine();
    setSoundEnabled(await audioRef.current.toggle());
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      onDoneRef.current();
      return;
    }

    const audio = new CinematicAudioEngine();
    audioRef.current = audio;

    const w = window.innerWidth;
    const h = window.innerHeight;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(48, w / h, 0.15, 450);

    // Selective half-res HDR Bloom
    const composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.floor(w * 0.5), Math.floor(h * 0.5)),
      0.28,
      0.56,
      0.86,
    );
    composer.addPass(bloomPass);

    // PMREM Global Illumination: Evening sunset Poly Haven 1K HDR -> cave jungle waterfall HDR!
    const pmrem = new THREE.PMREMGenerator(renderer);
    let cityEnv = pmrem.fromEquirectangular(createIBLSkyTexture('city')).texture;
    let forestEnv = pmrem.fromEquirectangular(createIBLSkyTexture('forest')).texture;
    scene.environment = cityEnv;

    const rgbeLoader = new RGBELoader();
    rgbeLoader.load(
      '/polyhaven/evening_sunset.hdr',
      (hdrTex) => {
        const envRT = pmrem.fromEquirectangular(hdrTex);
        cityEnv.dispose();
        cityEnv = envRT.texture;
        scene.environment = cityEnv;
        hdrTex.dispose();
      },
      undefined,
      () => {},
    );
    rgbeLoader.load(
      '/polyhaven/waterfall_jungle.hdr',
      (hdrTex) => {
        const envRT = pmrem.fromEquirectangular(hdrTex);
        forestEnv.dispose();
        forestEnv = envRT.texture;
        hdrTex.dispose();
      },
      undefined,
      () => {},
    );

    const skyMat = createSkyDomeMaterial();
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(380, 32, 20), skyMat);
    scene.add(skyDome);

    // SEUS / BSL Evening Warm-Sun vs Cool-Shadow Lighting Rig
    const hemi = new THREE.HemisphereLight('#647ca8', '#1d1b1a', 0.95);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#ff9e4a', 2.85);
    sun.position.set(58, 28, -108);
    sun.castShadow = true;
    const shadowSize = Math.min(window.devicePixelRatio || 1, 1.5) > 1 ? 2048 : 1024;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 220;
    sun.shadow.camera.left = -54;
    sun.shadow.camera.right = 54;
    sun.shadow.camera.top = 54;
    sun.shadow.camera.bottom = -54;
    sun.shadow.bias = -0.00045;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3.2;
    scene.add(sun);
    scene.add(sun.target);

    const world = buildContinuousWorld(FOREST_Z_OFFSET, CO2_TARGET);
    scene.add(world.cityGroup);
    scene.add(world.horizonGroup);
    scene.add(world.forestGroup);

    // Raymarched 3D Volumetric CO₂ SDF Cloud fed by rising factory & traffic emission streams!
    const co2Mat = createVolumetricCO2Material();
    const co2Box = new THREE.Mesh(new THREE.BoxGeometry(44, 18, 12), co2Mat);
    co2Box.position.copy(CO2_TARGET);
    scene.add(co2Box);

    // Wind-driven 3D tumbling winged seeds & leaves (leaner 300 instances for silky transition!)
    const rand = mulberry32(9191);
    const seedCount = 300;
    const ls = new THREE.Shape();
    ls.moveTo(0, -0.35);
    ls.bezierCurveTo(0.24, -0.1, 0.22, 0.25, 0, 0.42);
    ls.bezierCurveTo(-0.22, 0.25, -0.24, -0.1, 0, -0.35);
    const seedMat = new THREE.MeshStandardMaterial({
      color: '#95be6d',
      roughness: 0.65,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    });
    const seedInst = new THREE.InstancedMesh(new THREE.ShapeGeometry(ls, 6), seedMat, seedCount);
    const seedOrigins = Array.from({ length: seedCount }, () => ({
      x: (rand() - 0.5) * 44,
      y: 52 + (rand() - 0.5) * 20,
      z: -48 + (rand() - 0.5) * 28,
      vx: 9 + rand() * 18,
      vy: (rand() - 0.58) * 11,
      vz: -(24 + rand() * 36),
      phase: rand() * Math.PI * 2,
      s: 0.55 + rand() * 1.05,
    }));
    scene.add(seedInst);

    // ---- ONE SINGLE C1-CONTINUOUS CAMERA & LOOK-TARGET SPLINE (ZERO JUMPS OR SNAPS!) ----
    const leafPos = world.macroLeafWorldPos;
    const camSpline = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, 1.05, 46),                        // 0.00 Asphalt start
        new THREE.Vector3(0.4, 3.2, 16),                         // 0.10 Low traffic glide
        new THREE.Vector3(-0.3, 28.0, -4),                       // 0.22 Climb beside parallax towers
        new THREE.Vector3(0.0, 64.5, 10),                        // 0.34 Clear open sky facing CO₂
        new THREE.Vector3(3.2, 65.2, -10),                       // 0.45 Slow orbit push into CO₂
        new THREE.Vector3(1.5, 48.0, -82),                       // 0.56 Wind blast dive toward outskirts
        new THREE.Vector3(0.0, 12.0, FOREST_Z_OFFSET + 48),      // 0.68 Enter golden forest valley
        new THREE.Vector3(1.4, 6.2, FOREST_Z_OFFSET + 8),        // 0.80 Glide over caustic river stream
        new THREE.Vector3(0.0, 5.45, leafPos.z + 7.2),           // 0.90 Aligned head-on with leaf!
        new THREE.Vector3(0.0, 5.38, leafPos.z + 3.4),           // 1.00 Extreme macro close-up
      ],
      false,
      'centripetal',
      0.5,
    );

    const lookSpline = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(0.0, 2.2, -24),                        // 0.00 Looking down wet avenue
        new THREE.Vector3(0.0, 6.8, -50),                        // 0.10 Toward flyover & stacks
        new THREE.Vector3(0.0, 56.0, -54),                       // 0.22 Following smoke rising!
        new THREE.Vector3(0.0, 65.5, -54),                       // 0.34 Dead-center volumetric CO₂
        new THREE.Vector3(0.0, 65.2, -54),                       // 0.45 Holding on CO₂
        new THREE.Vector3(0.0, 18.0, FOREST_Z_OFFSET + 10),      // 0.56 Looking ahead into valley
        new THREE.Vector3(0.0, 5.2, FOREST_Z_OFFSET - 18),       // 0.68 River & fractal banyans
        new THREE.Vector3(0.0, 5.45, leafPos.z),                 // 0.80 Smoothly tracks centered leaf
        new THREE.Vector3(0.0, 5.5, leafPos.z),                  // 0.90 Locked head-on on veins!
        new THREE.Vector3(0.0, 5.5, leafPos.z),                  // 1.00 Dew-drop macro focus
      ],
      false,
      'centripetal',
      0.5,
    );

    // ---- DUAL-PASS ANTI-HITCH PRE-WARM (compiles & uploads city, CO₂, AND jungle/pool GPU buffers BEFORE frame 0!) ----
    world.cityGroup.visible = true;
    world.forestGroup.visible = true;
    co2Box.visible = true;
    seedInst.visible = true;
    world.reflector.visible = true;
    world.poolReflector.visible = true;
    // Pass A: warm jungle canyon, waterfall, cave & poolReflector
    camera.position.set(0, 8, FOREST_Z_OFFSET + 28);
    camera.lookAt(0, 6, FOREST_Z_OFFSET - 38);
    renderer.compile(scene, camera);
    renderer.render(scene, camera);
    // Pass B: warm Act 1 starting city road frame
    world.poolReflector.visible = false;
    camera.position.copy(camSpline.getPoint(0));
    camera.lookAt(lookSpline.getPoint(0));
    renderer.render(scene, camera);

    const onResize = () => {
      const nw = window.innerWidth;
      const nh = window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
      composer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let avgMs = 16.6;
    let steps = 19;
    let lastNow = performance.now();
    let elapsed = 0;
    let s = 0;
    let rafId = 0;
    let lastLabel = '01 · Metropolis';

    const dummy = new THREE.Object3D();
    const localCam = new THREE.Vector3();
    const ptCam = new THREE.Vector3();
    const ptLook = new THREE.Vector3();
    const streamPt = new THREE.Vector3();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      elapsed += dt;
      s = Math.min(INTRO_DURATION, s + dt);
      const u = s / INTRO_DURATION;

      // Adaptive raymarch step governor (capped at 22 for butter-smooth transitions!)
      avgMs = avgMs * 0.92 + dt * 1000 * 0.08;
      if (avgMs > 26 && steps > 14) steps = Math.max(14, steps - 1);
      else if (avgMs < 17 && steps < 22) steps = Math.min(22, steps + 0.5);
      co2Mat.uniforms.uSteps.value = Math.round(steps);

      audio.sync(s);
      setOpeningFade(1 - smoothstep(0.0, 0.7, s));

      const nextLbl =
        s < 5.6 ? '01 · Metropolis' :
        s < 10.2 ? '02 · Carbon CO₂' :
        s < 13.4 ? '03 · Atmospheric Shift' :
        s < 18.0 ? '04 · Living Forest' : '05 · ReRoot';
      if (nextLbl !== lastLabel) {
        lastLabel = nextLbl;
        setActLabel(nextLbl);
      }

      // Animate city traffic, cranes & rising smoke emission streams feeding CO₂!
      world.wetRoadMat.uniforms.uTime.value = elapsed;
      for (const v of world.vehicles) {
        v.group.position.z += v.dir * v.speed * dt;
        for (const wh of v.wheels) wh.rotation.x += v.dir * v.speed * dt * 2.2;
        if (v.dir > 0 && v.group.position.z > 60) v.group.position.z = -72;
        if (v.dir < 0 && v.group.position.z < -76) v.group.position.z = 56;
      }
      for (let i = 0; i < world.cranes.length; i++) {
        world.cranes[i].rotation.y = Math.sin(elapsed * 0.14 + i * 2) * 0.55;
      }
      for (const es of world.emissionStreams) {
        const t = (elapsed * es.speed + es.phase) % 1;
        es.curve.getPointAt(t, streamPt);
        es.mesh.position.copy(streamPt);
        es.mesh.lookAt(camera.position);
        (es.mesh.material as THREE.MeshBasicMaterial).opacity =
          Math.sin(t * Math.PI) * 0.28 * (1 - smoothstep(10.0, 11.8, s));
      }

      // Animate deep dark jungle ecosystem, waterfall, plunge pool & bioluminescence
      world.poolMat.uniforms.uTime.value = elapsed;
      world.waterfallMat.uniforms.uTime.value = elapsed;
      world.foliageMat.uniforms.uTime.value = elapsed;
      world.mistPoints.rotation.y = Math.sin(elapsed * 0.25) * 0.08;
      (world.bioPoints.material as THREE.PointsMaterial).opacity = 0.48 + Math.sin(elapsed * 2.2) * 0.28;
      for (const bf of world.butterflies) {
        const ang = elapsed * bf.speed + bf.phase;
        bf.group.position.set(
          bf.center.x + Math.cos(ang) * bf.radius,
          bf.center.y + Math.sin(ang * 2.0) * 0.9,
          bf.center.z + Math.sin(ang) * bf.radius * 0.65,
        );
        bf.group.rotation.y = -ang;
        const fl = Math.sin(elapsed * bf.freq + bf.phase) * 0.95;
        bf.left.rotation.z = -fl;
        bf.right.rotation.z = fl;
      }
      for (const bd of world.birds) {
        const ang = elapsed * bd.speed + bd.phase;
        bd.group.position.set(
          bd.center.x + Math.cos(ang) * bd.radius,
          bd.center.y + Math.sin(ang * 1.4) * 1.4,
          bd.center.z + Math.sin(ang) * bd.radius,
        );
        bd.group.rotation.y = -ang;
        const fl = Math.sin(elapsed * 4.5 + bd.phase) * 0.45;
        bd.left.rotation.z = fl;
        bd.right.rotation.z = -fl;
      }

      // STRICT NON-OVERLAPPING Planar Reflector culling (ZERO lag during CO₂ -> jungle transition!)
      world.reflector.visible = camera.position.y < 22 && s < 4.8;
      world.poolReflector.visible = s > 12.6;

      // SEUS / BSL Evening Atmosphere blend: Dusty Sunset Smog -> Misty Twilight Pass -> Deep Jungle Cave!
      const mood = smoothstep(9.8, 13.8, s);
      skyMat.uniforms.uTime.value = elapsed;
      skyMat.uniforms.uMood.value = mood;
      world.horizonMat.uniforms.uMood.value = mood;
      const fogCol = new THREE.Color('#5b4642').lerp(new THREE.Color('#1b2b2c'), mood);
      world.heightFogUniforms.uHFogColor.value.copy(fogCol);
      world.heightFogUniforms.uHFogDensity.value = THREE.MathUtils.lerp(0.0092, 0.0096, mood);
      world.wetRoadMat.uniforms.uFogColor.value.copy(fogCol);
      world.foliageMat.uniforms.uFogColor.value.copy(fogCol);
      world.poolMat.uniforms.uFogColor.value.copy(fogCol);
      world.waterfallMat.uniforms.uFogColor.value.copy(fogCol);
      scene.environment = mood > 0.45 ? forestEnv : cityEnv;
      hemi.color.set(mood > 0.5 ? '#5f8c96' : '#647ca8');
      hemi.groundColor.set(mood > 0.5 ? '#121c18' : '#1d1b1a');
      hemi.intensity = THREE.MathUtils.lerp(0.95, 0.82, mood);
      sun.color.set(mood > 0.5 ? '#ffbe73' : '#ff9e4a');
      sun.intensity = THREE.MathUtils.lerp(2.85, 2.5, mood);
      // Track shadow frustum smoothly from City -> Jungle so BOTH have deep Minecraft-shader shadows!
      const shadowFocusZ = THREE.MathUtils.lerp(-20, FOREST_Z_OFFSET - 8, mood);
      sun.target.position.set(0, 0, shadowFocusZ);
      sun.position.set(58, 28, shadowFocusZ - 92);
      sun.target.updateMatrixWorld();
      world.foliageMat.uniforms.uWindBoost.value =
        smoothstep(9.8, 11.2, s) * (1 - smoothstep(13.2, 15.0, s));

      // Keep forestGroup ALWAYS visible (already pre-warmed behind evening ridge — ZERO visibility pop hitch!)
      // Hide cityGroup & co2Box cleanly BEFORE poolReflector turns on at s=12.6!
      world.cityGroup.visible = s < 12.4;
      world.forestGroup.visible = true;
      co2Box.visible = s > 3.6 && s < 12.2;

      // Raymarched 3D CO₂ cloud update
      const fit = Math.min(1.0, camera.aspect * 0.72);
      co2Box.scale.setScalar(0.84 * Math.max(0.55, fit));
      co2Box.updateMatrixWorld();
      localCam.copy(camera.position);
      co2Box.worldToLocal(localCam);
      co2Mat.uniforms.uLocalCamPos.value.copy(localCam);
      co2Mat.uniforms.uTime.value = elapsed;
      co2Mat.uniforms.uOpacity.value = smoothstep(3.8, 5.2, s) * (1 - smoothstep(11.1, 12.1, s));
      co2Mat.uniforms.uForm.value = smoothstep(4.2, 6.2, s);
      co2Mat.uniforms.uDisperse.value = smoothstep(9.8, 12.0, s);

      // Wind-driven 3D tumbling winged seeds & leaves
      const sa = smoothstep(10.0, 11.0, s) * (1 - smoothstep(14.2, 16.0, s));
      seedMat.opacity = sa * 0.92;
      seedInst.visible = sa > 0.01;
      if (seedInst.visible) {
        const wt = Math.max(0, s - 9.8);
        for (let i = 0; i < seedCount; i++) {
          const o = seedOrigins[i];
          dummy.position.set(
            o.x + wt * o.vx + Math.sin(elapsed * 2.5 + o.phase) * 1.4,
            o.y + wt * o.vy + Math.cos(elapsed * 2.1 + o.phase) * 1.1,
            o.z + wt * o.vz,
          );
          dummy.rotation.set(elapsed * 3.2 + o.phase, elapsed * 2.4 + o.phase, elapsed * 1.9);
          dummy.scale.setScalar(o.s);
          dummy.updateMatrix();
          seedInst.setMatrixAt(i, dummy.matrix);
        }
        seedInst.instanceMatrix.needsUpdate = true;
      }

      // ---- SILKY C1 CONTINUOUS SPLINE CAMERA (ZERO JUMPS, ZERO TELEPORTS!) ----
      camSpline.getPoint(u, ptCam);
      lookSpline.getPoint(u, ptLook);
      // Subtle wind recoil during Act 3 only
      const windRecoil = smoothstep(9.8, 10.6, s) * (1 - smoothstep(12.2, 13.4, s));
      camera.position.copy(ptCam);
      camera.position.x += Math.sin(elapsed * 20) * 0.16 * windRecoil;
      camera.position.y += Math.cos(elapsed * 16) * 0.12 * windRecoil;
      camera.lookAt(ptLook);
      camera.rotation.z += Math.sin(elapsed * 7) * 0.025 * windRecoil;

      // Gentle breathing on macro leaf
      world.macroLeaf.rotation.z = 0.08 + Math.sin(elapsed * 1.1) * 0.025;
      world.macroLeaf.rotation.x = -0.06 + Math.cos(elapsed * 0.85) * 0.025;

      // Macro shallow DoF bokeh blur -> "Growing something meaningful." (give extra clear viewing time!)
      setDofBlur(smoothstep(19.6, 20.6, s));
      setLoadingOpacity(smoothstep(19.8, 20.4, s));
      setLoadProgress(clamp01((s - 19.7) / 2.0));

      skyDome.position.copy(camera.position);
      composer.render();

      if (s >= INTRO_DURATION && !doneRef.current) finish();
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      audio.dispose();
      pmrem.dispose();
      cityEnv.dispose();
      forestEnv.dispose();
      composer.dispose();
      scene.traverse((obj) => {
        if ((obj as THREE.Mesh).geometry) (obj as THREE.Mesh).geometry.dispose();
        const m = (obj as THREE.Mesh).material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else if (m) m.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      className={`fixed inset-0 z-[100] overflow-hidden bg-[#0a0c0b] transition-opacity duration-500 ${
        exiting ? 'pointer-events-none opacity-0' : 'opacity-100'
      }`}
    >
      <div
        ref={mountRef}
        className="absolute inset-0 h-full w-full"
        style={{
          filter: dofBlur > 0 ? `blur(${(dofBlur * 26).toFixed(1)}px) saturate(1.12)` : 'none',
          transform: dofBlur > 0 ? `scale(${(1 + dofBlur * 0.06).toFixed(3)})` : 'scale(1)',
        }}
      />
      <div className="pointer-events-none absolute inset-0 bg-[#050606]" style={{ opacity: openingFade }} />
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_46%,rgba(46,84,48,0.44)_0%,rgba(12,26,15,0.74)_100%)]"
        style={{ opacity: dofBlur * 0.92 }}
      />
      <div
        className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center"
        style={{ opacity: loadingOpacity }}
      >
        <p className="font-serif text-[clamp(2rem,4.5vw,3.5rem)] font-normal italic tracking-[-0.02em] text-[#f5f9f2] drop-shadow-[0_10px_28px_rgba(0,0,0,0.4)]">
          Growing something meaningful.
        </p>
        <div className="mt-7 h-[1.5px] w-44 overflow-hidden rounded-full bg-white/22">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#cfe3c2] to-white transition-[width] duration-150"
            style={{ width: `${Math.round(loadProgress * 100)}%` }}
          />
        </div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 z-[110] flex items-center justify-between px-5 py-4 sm:px-8 sm:py-5">
        <span className="rounded-full bg-black/38 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.2em] text-white/85 backdrop-blur-md">
          {actLabel}
        </span>
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={toggleSound}
            className="liquid-clear-btn flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[11.5px] font-medium text-white/95"
            aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
          >
            {soundEnabled ? (
              <>
                <Volume2 className="h-3.5 w-3.5 text-[#d1ecc3]" />
                Sound On
              </>
            ) : (
              <>
                <VolumeX className="h-3.5 w-3.5 text-white/75" />
                Enable Sound
              </>
            )}
          </button>
          <button
            type="button"
            onClick={finish}
            className="liquid-clear-btn rounded-full px-3.5 py-1.5 text-[11.5px] font-medium text-white/90"
          >
            Skip Intro
          </button>
        </div>
      </div>
    </div>
  );
};
