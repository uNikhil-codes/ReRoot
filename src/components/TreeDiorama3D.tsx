import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/examples/jsm/loaders/RGBELoader.js';

interface TreeDiorama3DProps {
  /** Grows visually as tree advances Day 00 -> Day 30 -> Day 180 */
  careDay: number;
  /** Subtle ambient glow shift when Day-30 milestone is approved */
  rewarded: boolean;
}

/**
 * Interactive Rotating 3D Miniature Living Ecosystem Diorama
 * Powered by REAL CC0 Poly Haven assets loaded locally (100% offline!):
 * - pachira_aquatica_01.gltf (real scanned tropical sapling tree)
 * - fern_02.gltf (real scanned ferns)
 * - rock_moss_set_01.gltf (real scanned mossy boulders)
 * - forest_diff/norm/rough.jpg & darkrock_diff/norm.jpg (earth cutaway island strata)
 * - deep_forest.hdr (PMREM IBL global illumination)
 * - Interactive drag-to-orbit + smooth inertial auto-rotation!
 */
export const TreeDiorama3D: React.FC<TreeDiorama3DProps> = ({ careDay, rewarded }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);

  const scaleRef = useRef(careDay >= 30 ? 1.12 : 0.96);
  scaleRef.current = careDay >= 30 ? 1.12 : 0.96;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const w = container.clientWidth || 460;
    const h = container.clientHeight || 420;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.1, 40);
    camera.position.set(0, 3.15, 8.2);
    camera.lookAt(0, 0.82, 0);

    // PMREM IBL Global Illumination using real Poly Haven deep_forest.hdr!
    const pmrem = new THREE.PMREMGenerator(renderer);
    let envTex: THREE.Texture | null = null;
    new RGBELoader().load(
      '/polyhaven/deep_forest.hdr',
      (hdr) => {
        const rt = pmrem.fromEquirectangular(hdr);
        envTex = rt.texture;
        scene.environment = envTex;
        hdr.dispose();
      },
      undefined,
      () => {},
    );

    // Dramatic dark-studio botanical lighting (warm golden key + cool emerald rim!)
    const hemi = new THREE.HemisphereLight('#88cfa2', '#0a140d', 1.1);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#ffebbd', 2.8);
    key.position.set(4.5, 6.8, 4.2);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 18;
    key.shadow.camera.left = -3.8;
    key.shadow.camera.right = 3.8;
    key.shadow.camera.top = 3.8;
    key.shadow.camera.bottom = -3.8;
    key.shadow.bias = -0.0005;
    key.shadow.radius = 3.2;
    scene.add(key);

    const rim = new THREE.DirectionalLight('#5ef09b', 1.8);
    rim.position.set(-5, 3.2, -4);
    scene.add(rim);

    // Root turntable group (drag to spin + silky auto-rotation!)
    const turntable = new THREE.Group();
    scene.add(turntable);

    // ---- Floating Cutaway Earth Island (Poly Haven Scanned PBR Strata!) ----
    const texLoader = new THREE.TextureLoader();
    const loadMap = (url: string, rx = 1, ry = 1, srgb = false) => {
      const t = texLoader.load(url);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };

    const turfMat = new THREE.MeshStandardMaterial({
      map: loadMap('/polyhaven/forest_diff.jpg', 2, 2, true),
      normalMap: loadMap('/polyhaven/forest_norm.jpg', 2, 2),
      roughnessMap: loadMap('/polyhaven/forest_rough.jpg', 2, 2),
      color: '#6d9460',
      roughness: 0.9,
    });
    const soilMat = new THREE.MeshStandardMaterial({
      map: loadMap('/polyhaven/darkrock_diff.jpg', 2.5, 1, true),
      normalMap: loadMap('/polyhaven/darkrock_norm.jpg', 2.5, 1),
      color: '#4f3f31',
      roughness: 0.95,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: loadMap('/polyhaven/cliff_diff.jpg', 2, 1, true),
      normalMap: loadMap('/polyhaven/cliff_norm.jpg', 2, 1),
      color: '#313734',
      roughness: 0.92,
    });

    // Sculpted layered floating island cutaway (rounded organic hex/disc silhouette)
    const turfDisc = new THREE.Mesh(new THREE.CylinderGeometry(2.38, 2.28, 0.28, 40), turfMat);
    turfDisc.position.y = -0.12;
    turfDisc.receiveShadow = true;
    turfDisc.castShadow = true;
    turntable.add(turfDisc);

    const soilLayer = new THREE.Mesh(new THREE.CylinderGeometry(2.26, 1.92, 0.36, 36), soilMat);
    soilLayer.position.y = -0.44;
    soilLayer.receiveShadow = true;
    turntable.add(soilLayer);

    const stoneBase = new THREE.Mesh(new THREE.CylinderGeometry(1.88, 1.18, 0.5, 32), stoneMat);
    stoneBase.position.y = -0.84;
    turntable.add(stoneBase);

    // Subtle translucent emerald glass halo ring orbiting beneath the floating island!
    const haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.58, 0.018, 10, 80),
      new THREE.MeshBasicMaterial({
        color: rewarded ? '#b9f78c' : '#6be09a',
        transparent: true,
        opacity: 0.42,
      }),
    );
    haloRing.rotation.x = Math.PI / 2;
    haloRing.position.y = -0.14;
    turntable.add(haloRing);

    // ---- Subtle Glowing Water Pond Ring inside Island ----
    const pondMat = new THREE.MeshPhysicalMaterial({
      color: '#1b7a78',
      roughness: 0.05,
      metalness: 0.35,
      transparent: true,
      opacity: 0.78,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 2.6,
      emissive: '#0e4c47',
      emissiveIntensity: 0.55,
    });
    const pond = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.72, 0.05, 28), pondMat);
    pond.position.set(1.02, 0.02, 0.88);
    pond.scale.set(1.18, 1, 0.78);
    turntable.add(pond);

    // Ambient floating bioluminescent pollen motes orbiting the tree
    const pCount = 48;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const a = (i / pCount) * Math.PI * 2;
      const r = 1.0 + Math.random() * 1.65;
      pPos[i * 3] = Math.cos(a) * r;
      pPos[i * 3 + 1] = 0.25 + Math.random() * 2.7;
      pPos[i * 3 + 2] = Math.sin(a) * r;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    const pollen = new THREE.Points(
      pGeo,
      new THREE.PointsMaterial({
        color: '#b6f79c',
        size: 0.065,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    );
    turntable.add(pollen);

    // ---- LOAD REAL CC0 POLY HAVEN 3D MODELS (isolate SINGLE hero variants cleanly!) ----
    const gltfLoader = new GLTFLoader();
    const heroTreeAnchor = new THREE.Group();
    turntable.add(heroTreeAnchor);

    // 1. Hero Tree: ONLY variant `_b` (bark_b + leaves_b) from pachira_aquatica_01!
    gltfLoader.load(
      '/polyhaven/models/pachira_aquatica_01/pachira_aquatica_01.gltf',
      (gltf) => {
        const treeGroup = new THREE.Group();
        const barkB = gltf.scene.getObjectByName('pachira_aquatica_01_bark_b');
        const leavesB = gltf.scene.getObjectByName('pachira_aquatica_01_leaves_b');
        if (barkB) treeGroup.add(barkB.clone());
        if (leavesB) treeGroup.add(leavesB.clone());
        // Fallback if node names differ
        if (treeGroup.children.length === 0) treeGroup.add(gltf.scene);

        treeGroup.position.set(0, 0, 0);
        treeGroup.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(treeGroup);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const targetHeight = 2.85;
        const s = targetHeight / Math.max(0.01, size.y);
        treeGroup.scale.setScalar(s);
        treeGroup.position.set(-center.x * s - 0.18, -box.min.y * s - 0.02, -center.z * s - 0.12);
        treeGroup.traverse((child) => {
          if ((child as THREE.Mesh).isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        heroTreeAnchor.add(treeGroup);
        setLoaded(true);
      },
      undefined,
      () => setLoaded(true),
    );

    // 2. Real Ferns: ONLY variant `fern_02_b` tucked cleanly around roots (away from pond at x=1.02, z=0.88!)
    gltfLoader.load(
      '/polyhaven/models/fern_02/fern_02.gltf',
      (gltf) => {
        const fernNode = gltf.scene.getObjectByName('fern_02_b') ?? gltf.scene;
        const proto = fernNode.clone();
        proto.position.set(0, 0, 0);
        proto.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(proto);
        const size = new THREE.Vector3();
        box.getSize(size);
        const unit = 0.62 / Math.max(0.01, size.y);

        [
          [-0.95, 0.78, 0.92, 0.5],
          [-0.42, 1.18, 0.68, 1.7],
          [-1.08, -0.78, 0.85, 3.8],
          [0.25, -1.16, 0.96, 2.2],
          [1.22, -0.58, 0.72, 4.9],
        ].forEach(([fx, fz, sc, rot]) => {
          const clone = proto.clone();
          clone.scale.setScalar(unit * sc);
          clone.position.set(fx, -0.02, fz);
          clone.rotation.y = rot;
          clone.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              c.castShadow = true;
              c.receiveShadow = true;
            }
          });
          turntable.add(clone);
        });
      },
      undefined,
      () => {},
    );

    // 3. Real Mossy Boulders: isolate individual rocks & zero out offsets!
    gltfLoader.load(
      '/polyhaven/models/rock_moss_set_01/rock_moss_set_01.gltf',
      (gltf) => {
        const placements: [string, number, number, number, number][] = [
          ['rock_moss_set_01_rock02', -1.22, -0.18, 0.58, 0.8],
          ['rock_moss_set_01_rock05', 0.42, 1.18, 0.34, 2.1],
          ['rock_moss_set_01_rock01', 1.48, 0.14, 0.42, 3.4],
        ];
        placements.forEach(([name, rx, rz, targetSz, rot]) => {
          const node = gltf.scene.getObjectByName(name);
          if (!node) return;
          const wrap = new THREE.Group();
          const mesh = node.clone();
          mesh.position.set(0, 0, 0);
          wrap.add(mesh);
          wrap.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(wrap);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxD = Math.max(0.01, size.x, size.y, size.z);
          const s = targetSz / maxD;
          mesh.scale.setScalar(s);
          mesh.position.set(-center.x * s, -box.min.y * s - 0.04, -center.z * s);
          wrap.position.set(rx, 0.02, rz);
          wrap.rotation.y = rot;
          wrap.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              c.castShadow = true;
              c.receiveShadow = true;
            }
          });
          turntable.add(wrap);
        });
      },
      undefined,
      () => {},
    );

    // ---- Smooth Drag-to-Orbit + Gentle Inertia ----
    let dragging = false;
    let lastX = 0;
    let rotVel = 0.0028;
    let userAngle = -0.35;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      renderer.domElement.style.cursor = 'grabbing';
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      userAngle += dx * 0.008;
      rotVel = dx * 0.0016;
    };
    const onUp = () => {
      dragging = false;
      renderer.domElement.style.cursor = 'grab';
    };
    renderer.domElement.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const onResize = () => {
      if (!container) return;
      const nw = container.clientWidth || 460;
      const nh = container.clientHeight || 420;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let t = 0;
    let lastNow = performance.now();
    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const now = performance.now();
      const dt = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      t += dt;

      if (!dragging) {
        rotVel += (0.0026 - rotVel) * 0.04;
        userAngle += rotVel;
      }
      turntable.rotation.y = userAngle;
      turntable.position.y = Math.sin(t * 1.15) * 0.08;
      haloRing.rotation.z = t * 0.18;
      pollen.rotation.y = -t * 0.12;

      const cur = heroTreeAnchor.scale.x;
      const next = cur + (scaleRef.current - cur) * 0.06;
      heroTreeAnchor.scale.setScalar(next);

      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointerdown', onDown);
      pmrem.dispose();
      envTex?.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const m = mesh.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else if (m) m.dispose();
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) container.removeChild(renderer.domElement);
    };
  }, [rewarded]);

  return (
    <div className="relative h-full w-full select-none">
      <div ref={mountRef} className="h-full w-full touch-none" />
      {!loaded && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <span className="diorama-pin rounded-full px-3.5 py-1.5 font-mono text-[10px] uppercase tracking-[0.18em] text-white/75">
            Loading 3D Ecosystem…
          </span>
        </div>
      )}
    </div>
  );
};
