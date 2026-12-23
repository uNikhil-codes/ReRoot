import * as THREE from 'three';

/**
 * SEUS / BSL Evening Golden-Hour Atmospheric Scattering Sky Dome
 * - Physical Rayleigh zenith -> dusty rose twilight -> warm apricot-amber horizon
 * - Multi-layered volumetric FBM cumulus & cirrus clouds with golden Mie silver-lining undersides
 * - Balanced crisp solar disk & soft warm corona (no giant blown-out white circle!)
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMood: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.46, 0.21, -0.86).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform float uMood;
      uniform vec3 uSunDir;
      varying vec3 vDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.5);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 m = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = m * p * 2.05 + vec2(17.1, 31.7);
          a *= 0.48;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        vec3 sun = normalize(uSunDir);
        float y = max(d.y, -0.15);
        float sc = max(dot(d, sun), 0.0);

        // City evening polluted twilight -> warm smog-amber horizon
        vec3 cZenith = vec3(0.055, 0.095, 0.21);
        vec3 cMid    = vec3(0.28, 0.21, 0.25);
        vec3 cHoriz  = vec3(0.76, 0.43, 0.22);
        vec3 citySky = mix(cHoriz, mix(cMid, cZenith, smoothstep(0.08, 0.68, y)), smoothstep(-0.04, 0.34, y));

        // Jungle golden evening twilight (rich indigo zenith -> violet-rose -> radiant peach gold)
        vec3 fZenith = vec3(0.06, 0.13, 0.29);
        vec3 fMid    = vec3(0.32, 0.27, 0.37);
        vec3 fHoriz  = vec3(0.92, 0.56, 0.26);
        vec3 forestSky = mix(fHoriz, mix(fMid, fZenith, smoothstep(0.08, 0.66, y)), smoothstep(-0.04, 0.32, y));

        vec3 col = mix(citySky, forestSky, uMood);

        // Rayleigh/Mie directional twilight warmth near the sun azimuth
        col += mix(vec3(0.42, 0.19, 0.07), vec3(0.55, 0.26, 0.10), uMood) * pow(sc, 3.5) * smoothstep(0.7, -0.05, y);

        // Multi-layered volumetric-style evening clouds (Minecraft SEUS / BSL aesthetic!)
        if (d.y > 0.025) {
          float planeT = 1.0 / (d.y + 0.14);
          vec2 cUv = d.xz * planeT * 0.55 + vec2(uTime * 0.008, -uTime * 0.005);
          float cl = fbm(cUv);
          float cl2 = fbm(cUv * 2.15 + vec2(4.2, -2.7));
          float cloudMask = smoothstep(0.45, 0.78, cl * 0.78 + cl2 * 0.34);
          float horizonFade = smoothstep(0.025, 0.22, d.y) * smoothstep(0.92, 0.35, d.y);

          // Sample offset toward sun for crisp golden underside rim lighting!
          float clSun = fbm(cUv + sun.xz * 0.22);
          float rim = clamp(1.0 - (clSun - cl) * 2.6, 0.0, 1.0);
          vec3 cloudDark = mix(vec3(0.11, 0.11, 0.16), vec3(0.12, 0.13, 0.21), uMood);
          vec3 cloudLit  = mix(vec3(0.95, 0.56, 0.29), vec3(1.05, 0.68, 0.38), uMood);
          vec3 cloudCol  = mix(cloudDark, cloudLit, rim * (0.35 + 0.65 * pow(sc, 1.6)));
          // High silver lining right around solar azimuth
          cloudCol += vec3(1.0, 0.72, 0.36) * pow(sc, 6.0) * (1.0 - cloudMask * 0.45) * 0.42;

          col = mix(col, cloudCol, cloudMask * horizonFade * 0.86);

          // Subtle wispy cirrus streaks overhead
          float cirrus = smoothstep(0.56, 0.82, fbm(d.xz * planeT * 1.45 + vec2(-uTime * 0.004, 1.9)));
          col = mix(col, mix(vec3(0.55, 0.40, 0.40), vec3(0.96, 0.72, 0.48), pow(sc, 2.0)), cirrus * horizonFade * 0.22);
        }

        // Crisp physical solar disk + restrained golden Mie corona (NO giant blown-out ball!)
        float mieGlow = pow(sc, 26.0) * 0.38 + pow(sc, 220.0) * 0.68;
        float sunDisk = smoothstep(0.9982, 0.99945, dot(d, sun));
        vec3 sunTint = mix(vec3(1.0, 0.62, 0.28), vec3(1.0, 0.78, 0.44), uMood);
        col += sunTint * mieGlow + vec3(2.4, 1.95, 1.25) * sunDisk;

        // Ground-bounce darkening smoothly below horizon
        vec3 hazeFloor = mix(vec3(0.32, 0.24, 0.21), vec3(0.11, 0.17, 0.17), uMood);
        if (d.y < 0.0) col = mix(col, hazeFloor, clamp(-d.y * 5.0, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
  });
}

/**
 * Atmospheric Evening Mountain Ridge Shader (eliminates ALL empty horizon void!)
 * Warm golden sunset rim-lighting on ridges + cool indigo-emerald shadowed valleys.
 */
export function createDistantHorizonMaterial(
  sharedFog: {
    uHFogColor: { value: THREE.Color };
    uHFogDensity: { value: number };
    uHFogFalloff: { value: number };
  },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSunDir: { value: new THREE.Vector3(0.46, 0.21, -0.86).normalize() },
      uMood: { value: 0 },
      uHFogColor: sharedFog.uHFogColor,
      uHFogDensity: sharedFog.uHFogDensity,
      uHFogFalloff: sharedFog.uHFogFalloff,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWP;
      varying vec3 vWN;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uSunDir;
      uniform float uMood;
      uniform vec3 uHFogColor;
      uniform float uHFogDensity;
      uniform float uHFogFalloff;
      varying vec3 vWP;
      varying vec3 vWN;

      void main() {
        vec3 N = normalize(vWN);
        vec3 sun = normalize(uSunDir);
        float ndl = max(dot(N, sun), 0.0);
        float elev = clamp((vWP.y + 4.0) / 56.0, 0.0, 1.0);

        // Dark forested foothills -> misty granite ridge caps
        vec3 baseCity = mix(vec3(0.08, 0.09, 0.11), vec3(0.20, 0.17, 0.16), elev);
        vec3 baseFor  = mix(vec3(0.05, 0.12, 0.09), vec3(0.14, 0.20, 0.17), elev);
        vec3 base = mix(baseCity, baseFor, uMood);

        // Cool evening shadow fill + crisp warm sunset grazing rim
        vec3 coolAmb = mix(vec3(0.14, 0.16, 0.24), vec3(0.10, 0.19, 0.22), uMood);
        vec3 warmSun = mix(vec3(0.95, 0.54, 0.24), vec3(1.0, 0.66, 0.34), uMood);
        vec3 col = base * (coolAmb * 1.15 + warmSun * ndl * 0.92);

        float dist = length(cameraPosition - vWP);
        float hAtt = exp(-max(0.0, vWP.y) * (uHFogFalloff * 0.65));
        float fog = clamp(1.0 - exp(-pow(dist * uHFogDensity * 0.72, 1.35) * hAtt), 0.0, 0.92);
        vec3 rimHaze = mix(uHFogColor, mix(vec3(0.56, 0.36, 0.28), vec3(0.20, 0.30, 0.33), uMood), 0.35);
        gl_FragColor = vec4(mix(col, rimHaze, fog), 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

/**
 * REAL GLSL 3D INTERIOR PARALLAX MAPPING TOWER FACADE (Evening warm lit rooms + cool twilight glass!)
 */
export function createInteriorParallaxTowerMaterial(
  concreteTex: THREE.Texture,
  sharedFog: {
    uHFogColor: { value: THREE.Color };
    uHFogDensity: { value: number };
    uHFogFalloff: { value: number };
  },
  seedOffset = 0,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uConcrete: { value: concreteTex },
      uSunDir: { value: new THREE.Vector3(0.46, 0.21, -0.86).normalize() },
      uSeed: { value: seedOffset },
      uHFogColor: sharedFog.uHFogColor,
      uHFogDensity: sharedFog.uHFogDensity,
      uHFogFalloff: sharedFog.uHFogFalloff,
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vTangent;
      varying vec3 vBitangent;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vec3 upRef = abs(vWorldNormal.y) > 0.9 ? vec3(1.0, 0.0, 0.0) : vec3(0.0, 1.0, 0.0);
        vTangent = normalize(cross(upRef, vWorldNormal));
        vBitangent = normalize(cross(vWorldNormal, vTangent));
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uConcrete;
      uniform vec3 uSunDir;
      uniform float uSeed;
      uniform vec3 uHFogColor;
      uniform float uHFogDensity;
      uniform float uHFogFalloff;

      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vTangent;
      varying vec3 vBitangent;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345) + uSeed);
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 conc = texture2D(uConcrete, vUv * vec2(2.0, 4.0)).rgb * 0.36;

        if (abs(vWorldNormal.y) > 0.6) {
          vec3 col = conc * 0.58;
          float hDist = length(cameraPosition - vWorldPos);
          float hAtt = exp(-max(0.0, vWorldPos.y) * uHFogFalloff);
          float fog = clamp(1.0 - exp(-pow(hDist * uHFogDensity, 1.45) * hAtt), 0.0, 1.0);
          gl_FragColor = vec4(mix(col, uHFogColor, fog), 1.0);
          return;
        }

        float horizCoord = abs(vWorldNormal.x) > 0.5 ? vWorldPos.z : vWorldPos.x;
        vec2 gridUv = vec2(horizCoord * 0.28, vWorldPos.y * 0.26);
        vec2 cellId = floor(gridUv);
        vec2 cell = fract(gridUv);

        float rnd = hash21(cellId);
        float lit = step(0.56, rnd);
        float warmMix = hash21(cellId + 9.3);

        float frameX = step(0.11, cell.x) * step(cell.x, 0.89);
        float frameY = step(0.16, cell.y) * step(cell.y, 0.86);
        float isGlass = frameX * frameY;
        float lintelAO = mix(0.35, 1.0, smoothstep(0.86, 0.62, cell.y));
        float mullion = step(0.025, abs(cell.x - 0.5));

        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 tV = vec3(dot(V, vTangent), dot(V, vBitangent), dot(V, vWorldNormal));
        vec2 pUv = (cell - 0.5) / vec2(0.78, 0.70);
        float roomDepth = 0.55;
        vec2 backUv = pUv - tV.xy * (roomDepth / max(0.25, abs(tV.z)));
        float insideBack = step(abs(backUv.x), 0.55) * step(abs(backUv.y), 0.55);

        vec3 lightTint = mix(vec3(0.62, 0.80, 1.0), vec3(1.0, 0.68, 0.34), warmMix);
        float ceilingLamp = smoothstep(0.32, 0.52, backUv.y) * insideBack;
        float blinds = step(0.55, hash21(cellId + 2.1)) * step(0.3, cell.y) * (0.5 + 0.5 * sin(cell.y * 55.0));
        vec3 interior = mix(vec3(0.02, 0.03, 0.05), lightTint * (0.48 + ceilingLamp * 1.35), lit);
        interior *= mix(1.0, 0.55, blinds * 0.55);
        interior *= insideBack * 0.85 + 0.25;

        // Evening sunset reflection on facade glass!
        float fresnel = pow(1.0 - max(dot(vWorldNormal, V), 0.0), 3.0);
        vec3 extRefl = mix(vec3(0.11, 0.14, 0.22), vec3(0.82, 0.48, 0.26), fresnel);
        vec3 glassCol = mix(interior, extRefl, 0.24 + fresnel * 0.56) * mullion;

        float grime = 0.66 + 0.34 * sin(horizCoord * 1.9 + uSeed) * smoothstep(28.0, 0.0, vWorldPos.y);
        float ndl = max(dot(vWorldNormal, normalize(uSunDir)), 0.0);
        // Deep cool-twilight shadows + crisp warm sunset grazing faces!
        vec3 shade = mix(vec3(0.26, 0.30, 0.44), vec3(1.18, 0.82, 0.54), ndl);
        vec3 frameCol = conc * grime * lintelAO * shade;

        vec3 col = mix(frameCol, glassCol, isGlass);

        float hDist = length(cameraPosition - vWorldPos);
        float hAtt = exp(-max(0.0, vWorldPos.y) * uHFogFalloff);
        float fog = clamp(1.0 - exp(-pow(hDist * uHFogDensity, 1.45) * hAtt), 0.0, 1.0);
        gl_FragColor = vec4(mix(col, uHFogColor, fog), 1.0);
      }
    `,
  });
}

/**
 * Animated Flow-Map Wet Asphalt PBR Overlay (Poly Haven asphalt_02)
 */
export function createFlowWetOverlayMaterial(
  flowTex: THREE.CanvasTexture,
  roadDiff: THREE.Texture,
  roadRough: THREE.Texture,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFlowMap: { value: flowTex },
      uRoadMap: { value: roadDiff },
      uRoughMap: { value: roadRough },
      uFogColor: { value: new THREE.Color('#5b4642') },
      uFogDensity: { value: 0.0095 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform sampler2D uFlowMap;
      uniform sampler2D uRoadMap;
      uniform sampler2D uRoughMap;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vWorldPos;

      void main() {
        vec2 wp = vWorldPos.xz;
        vec2 roadUv = vec2(wp.x * 0.14, wp.y * 0.14);
        vec2 flow = (texture2D(uFlowMap, roadUv * 0.6).rg - 0.5) * 0.025;
        vec3 base = texture2D(uRoadMap, roadUv + flow * sin(uTime * 1.4)).rgb * 0.52;
        float rough = texture2D(uRoughMap, roadUv).r;

        float centerDash = smoothstep(0.12, 0.06, abs(wp.x)) * step(0.45, fract(wp.y * 0.11));
        float midL = smoothstep(0.09, 0.04, abs(wp.x + 5.0)) * step(0.55, fract(wp.y * 0.11));
        float midR = smoothstep(0.09, 0.04, abs(wp.x - 5.0)) * step(0.55, fract(wp.y * 0.11));
        float edgeL = smoothstep(0.14, 0.08, abs(abs(wp.x) - 10.6));
        float marks = clamp(centerDash + (midL + midR) * 0.72 + edgeL, 0.0, 1.0);
        base = mix(base, vec3(0.54, 0.45, 0.34), marks * 0.62);

        float wear = exp(-pow(abs(wp.x + 3.0) - 0.85, 2.0) * 3.0) + exp(-pow(abs(wp.x - 3.0) - 0.85, 2.0) * 3.0);
        base *= 1.0 - 0.28 * clamp(wear, 0.0, 1.0);

        float puddle = smoothstep(0.46, 0.72, rough);
        float alpha = mix(0.44, 0.94, puddle);

        float lamp = exp(-pow(abs(wp.x) - 8.8, 2.0) * 0.18) * (0.35 + 0.65 * cos(wp.y * 0.35));
        base += vec3(1.0, 0.58, 0.22) * max(0.0, lamp) * (1.0 - puddle) * 0.42;

        float dist = length(cameraPosition - vWorldPos);
        float hFog = exp(-max(0.0, vWorldPos.y) * 0.08);
        float fogAmt = 1.0 - exp(-pow(dist * uFogDensity, 1.45) * hFog);
        vec3 col = mix(base, uFogColor, clamp(fogAmt, 0.0, 1.0));
        alpha = mix(alpha, 1.0, clamp(fogAmt * 1.18, 0.0, 1.0));

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * Multi-Layer GLSL Terrain TEXTURE SPLATTING Shader (Evening warm sun vs cool shadow contrast!)
 */
export function createTerrainSplattingMaterial(
  forestDiff: THREE.Texture,
  rockDiff: THREE.Texture,
  sharedFog: {
    uHFogColor: { value: THREE.Color };
    uHFogDensity: { value: number };
    uHFogFalloff: { value: number };
  },
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uForest: { value: forestDiff },
      uRock: { value: rockDiff },
      uSunDir: { value: new THREE.Vector3(0.46, 0.21, -0.86).normalize() },
      uHFogColor: sharedFog.uHFogColor,
      uHFogDensity: sharedFog.uHFogDensity,
      uHFogFalloff: sharedFog.uHFogFalloff,
    },
    vertexShader: /* glsl */ `
      varying vec3 vWP;
      varying vec3 vWN;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uForest;
      uniform sampler2D uRock;
      uniform vec3 uSunDir;
      uniform vec3 uHFogColor;
      uniform float uHFogDensity;
      uniform float uHFogFalloff;
      varying vec3 vWP;
      varying vec3 vWN;

      void main() {
        vec2 uvA = vWP.xz * 0.14;
        vec2 uvB = vWP.xz * 0.07 + vec2(3.1, 1.7);
        vec3 soil = texture2D(uForest, uvA).rgb;
        vec3 rock = texture2D(uRock, uvB).rgb * 0.50;
        vec3 moss = vec3(0.11, 0.24, 0.11) * (0.65 + 0.65 * soil.g);

        float streamX = sin(vWP.z * 0.045) * 3.8;
        float distStream = abs(vWP.x - streamX);
        float wetBank = smoothstep(7.8, 2.8, distStream);
        float steepness = clamp(1.0 - vWN.y, 0.0, 1.0);

        vec3 col = mix(soil * 0.72, moss, smoothstep(-0.5, 5.5, vWP.y + 0.8) * 0.65);
        col = mix(col, rock, clamp(steepness * 2.5 + wetBank * 0.65, 0.0, 1.0));
        col *= mix(1.0, 0.44, wetBank * 0.72);

        // Evening Minecraft-shader lighting: deep cool indigo-teal shadow + warm amber sunlight
        float ndl = max(dot(normalize(vWN), normalize(uSunDir)), 0.0);
        vec3 light = mix(vec3(0.24, 0.34, 0.40), vec3(1.42, 0.96, 0.58), ndl);
        col *= light;

        float hDist = length(cameraPosition - vWP);
        float hAtt = exp(-max(0.0, vWP.y + 0.8) * uHFogFalloff);
        float fog = clamp(1.0 - exp(-pow(hDist * uHFogDensity, 1.4) * hAtt), 0.0, 1.0);
        gl_FragColor = vec4(mix(col, uHFogColor, fog), 1.0);
      }
    `,
  });
}

/**
 * Alpha-Masked Instanced Botanical Foliage (Evening warm backlit SSS + deep inner crown AO!)
 */
export function createFoliageShaderMaterial(sprayTex: THREE.CanvasTexture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: sprayTex },
      uTime: { value: 0 },
      uWindBoost: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.46, 0.21, -0.86).normalize() },
      uFogColor: { value: new THREE.Color('#1b2b2c') },
      uFogDensity: { value: 0.0085 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uWindBoost;
      attribute float aSeed;
      attribute float aAO;
      varying vec2 vUv;
      varying float vAO;
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        vUv = uv;
        vAO = aAO;
        vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
        float gust = 1.0 + uWindBoost * 2.8;
        wp.x += sin(uTime * 1.45 + aSeed * 15.0 + wp.x * 0.24) * 0.16 * gust * uv.y;
        wp.z += cos(uTime * 2.5 + aSeed * 21.0 + wp.z * 0.28) * 0.08 * gust * uv.y;
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying float vAO;
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        vec4 tex = texture2D(uMap, vUv);
        if (tex.a < 0.38) discard;
        vec3 sun = normalize(uSunDir);
        vec3 V = normalize(cameraPosition - vWP);
        float ndl = max(dot(normalize(vWN), sun), 0.0);
        float sss = pow(clamp(dot(-V, sun), 0.0, 1.0), 2.4) * 0.85;
        vec3 shade = mix(vec3(0.28, 0.38, 0.42), vec3(1.22, 0.90, 0.56), ndl * 0.72 + 0.18);
        vec3 col = tex.rgb * mix(0.32, 0.96, vAO) * shade + vec3(0.76, 0.64, 0.24) * sss * vAO;

        float dist = length(cameraPosition - vWP);
        float hFog = exp(-max(0.0, vWP.y) * 0.04);
        float fog = clamp(1.0 - exp(-pow(dist * uFogDensity, 1.45) * hFog), 0.0, 1.0);
        gl_FragColor = vec4(mix(col, uFogColor, fog), 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

/** Ultra-soft edge-less Volumetric Crepuscular God-Ray Shaft */
export function createGodRayMaterial(colorHex: string, opacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main() {
        float fres = pow(abs(dot(vN, vV)), 3.2);
        float vFade = pow(smoothstep(0.0, 0.44, vUv.y) * smoothstep(1.0, 0.26, vUv.y), 1.65);
        gl_FragColor = vec4(uColor, fres * vFade * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

/**
 * SILKY PHOTOREAL VERTICAL FBM WATERFALL SHADER (ZERO jagged zig-zag stripes!)
 * Uses pure continuous multi-octave stretched vertical noise curtains + billowing base mist.
 */
export function createWaterfallMaterial(_flowTex?: THREE.CanvasTexture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFogColor: { value: new THREE.Color('#1b2b2c') },
      uFogDensity: { value: 0.008 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWP;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.z += sin(p.y * 0.45 + uTime * 3.8 + p.x * 0.7) * 0.08;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vWP;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p = p * vec2(2.04, 1.92) + vec2(13.7, 7.3);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        // Silky dual-curtain vertical rushing water (fast core + fine outer mist veil!)
        float w1 = fbm(vec2(vUv.x * 7.0, vUv.y * 1.4 + uTime * 2.15));
        float w2 = fbm(vec2(vUv.x * 15.0 + 4.1, vUv.y * 2.5 + uTime * 3.1));
        float w3 = fbm(vec2(vUv.x * 26.0 - 2.3, vUv.y * 3.6 + uTime * 4.2));

        float curtain = w1 * 0.48 + w2 * 0.34 + w3 * 0.18;
        float streaks = smoothstep(0.32, 0.74, curtain);
        float mistVeil = smoothstep(0.45, 0.85, fbm(vec2(vUv.x * 4.2, vUv.y * 0.9 + uTime * 1.1)));

        float edgeFade = smoothstep(0.0, 0.24, vUv.x) * smoothstep(1.0, 0.76, vUv.x);
        float splashFoam = pow(smoothstep(0.36, 0.0, vUv.y), 1.25) * (0.65 + 0.55 * w2);
        float crestFoam = smoothstep(0.84, 0.99, vUv.y) * smoothstep(1.0, 0.95, vUv.y);

        // Deep natural waterfall slate-teal + silky white foam (zero harsh stripes!)
        vec3 deepWater = vec3(0.05, 0.12, 0.14);
        vec3 foamCol   = vec3(0.80, 0.88, 0.90);
        vec3 col = mix(deepWater, foamCol, clamp(streaks * 0.62 + mistVeil * 0.22 + splashFoam * 0.68 + crestFoam * 0.5, 0.0, 1.0));
        col += vec3(0.95, 0.66, 0.38) * crestFoam * 0.22;
        col += vec3(0.14, 0.54, 0.52) * splashFoam * 0.24;

        float alpha = clamp((0.30 + streaks * 0.52 + splashFoam * 0.52) * edgeFade, 0.0, 0.90);
        float dist = length(cameraPosition - vWP);
        float fog = clamp(1.0 - exp(-pow(dist * uFogDensity, 1.45)), 0.0, 1.0);
        gl_FragColor = vec4(mix(col, uFogColor, fog), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Bioluminescent + Caustics Jungle Plunge Pool Shader (sits above live Reflector!)
 */
export function createBioluminescentPoolMaterial(flowTex: THREE.CanvasTexture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFlowMap: { value: flowTex },
      uFogColor: { value: new THREE.Color('#1b2b2c') },
      uFogDensity: { value: 0.0085 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWP;
      void main() {
        vUv = uv;
        vec3 p = position;
        p.y += sin(p.x * 1.1 + uTime * 2.0) * 0.025 + cos(p.z * 0.9 - uTime * 2.4) * 0.025;
        vec4 wp = modelMatrix * vec4(p, 1.0);
        vWP = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform float uTime;
      uniform sampler2D uFlowMap;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec2 vUv;
      varying vec3 vWP;

      float caustics(vec2 p, float t) {
        float c = abs(sin(p.x * 1.5 + t + sin(p.y * 1.3 - t * 0.8)))
                + abs(sin(p.y * 1.7 - t * 0.7 + cos(p.x * 1.2 + t * 0.9)));
        return pow(clamp(1.0 - c * 0.45, 0.0, 1.0), 3.2);
      }

      void main() {
        vec2 f1 = texture2D(uFlowMap, vWP.xz * 0.08 + vec2(0.0, uTime * 0.14)).rg;
        float caus = caustics(vWP.xz * 0.85 + (f1 - 0.5) * 1.0, uTime * 1.5);

        float bank = smoothstep(0.0, 0.24, vUv.x) * smoothstep(1.0, 0.76, vUv.x);
        float bioPulse = 0.55 + 0.45 * sin(uTime * 1.4 + vWP.x * 0.4 + vWP.z * 0.25);
        vec3 bioGlow = vec3(0.12, 0.78, 0.72) * (1.0 - bank) * bioPulse * 0.78;

        vec3 base = vec3(0.02, 0.07, 0.09) + vec3(0.22, 0.60, 0.56) * caus * 0.55 + bioGlow;
        vec3 V = normalize(cameraPosition - vWP);
        float fresnel = pow(1.0 - max(V.y, 0.0), 3.0);
        // Warm sunset reflection shimmer grazing water
        base += vec3(0.88, 0.52, 0.26) * fresnel * 0.28;
        float alpha = mix(0.42, 0.82, (1.0 - fresnel) * 0.52 + (1.0 - bank) * 0.35);

        float dist = length(cameraPosition - vWP);
        float fog = clamp(1.0 - exp(-pow(dist * uFogDensity, 1.45)), 0.0, 1.0);
        gl_FragColor = vec4(mix(base, uFogColor, fog), alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });
}

/**
 * 100% SOLID OPAQUE Botanical Peepal Leaf Shader (NO ghost transparency!)
 * Fixes linear-space dark-green dropout bug by keying purely against studio black in sRGB space!
 */
export function createRealPeepalLeafMaterial(albedoTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: albedoTex },
      uSunDir: { value: new THREE.Vector3(0.46, 0.21, -0.86).normalize() },
      uLightCol: { value: new THREE.Color('#ffda8c') },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uMap;
      uniform vec3 uSunDir;
      uniform vec3 uLightCol;
      varying vec2 vUv;
      varying vec3 vWN;
      varying vec3 vWP;

      void main() {
        vec3 tex = texture2D(uMap, vUv).rgb;
        // NaN-safe sqrt perceptual mask (avoids ANGLE/D3D11 pow(0.0, y) bug that hid the leaf!)
        vec3 safe = max(tex, vec3(0.0001));
        vec3 srgb = sqrt(safe);
        float mask = max(srgb.r, max(srgb.g, srgb.b));
        if (mask < 0.075) discard;

        vec3 N = normalize(vWN);
        vec3 V = normalize(cameraPosition - vWP);
        vec3 sun = normalize(uSunDir);
        float ndl = max(dot(N, sun), 0.0) * 0.62 + 0.38;
        vec3 H = normalize(V + sun);
        float spec = pow(max(dot(N, H), 0.0001), 28.0) * 0.16;
        float sss = pow(max(dot(-V, sun), 0.0001), 2.0) * 0.48;
        float veinGlow = smoothstep(0.24, 0.62, srgb.g) * 0.28;

        vec3 col = tex * (0.88 + ndl * 0.72)
                 + uLightCol * vec3(0.45, 0.68, 0.18) * (sss + veinGlow) * 0.42
                 + uLightCol * spec;

        // 100% SOLID opaque alpha = 1.0!
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: false,
    side: THREE.DoubleSide,
  });
}

/**
 * Root-Cropped, 100% SOLID Iridescent 3D Butterfly Wing Shader (exact measured bbox UV remap!)
 * Eliminates the black padding gap so wings attach seamlessly right onto the 3D thorax!
 */
export function createButterflyWingMaterial(wingTex: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uMap: { value: wingTex },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWP = wp.xyz;
        vWN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uMap;
      varying vec2 vUv;
      varying vec3 vWN;
      varying vec3 vWP;
      void main() {
        // Exact measured crop of butterfly_wing.jpg (1344x756): u in [0.222, 0.782], v in [0.114, 0.886]
        vec2 wUv = vec2(mix(0.222, 0.782, vUv.x), mix(0.114, 0.886, vUv.y));
        vec3 tex = texture2D(uMap, wUv).rgb;
        vec3 srgb = sqrt(max(tex, vec3(0.0001)));
        float mask = max(srgb.r, max(srgb.g, srgb.b));
        if (mask < 0.075) discard;

        vec3 V = normalize(cameraPosition - vWP);
        float irid = pow(max(abs(dot(normalize(vWN), V)), 0.0001), 0.65);
        vec3 col = tex * (0.95 + irid * 0.75) + vec3(0.08, 0.30, 0.28) * (1.0 - irid) * srgb.g;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    transparent: false,
    side: THREE.DoubleSide,
  });
}

/**
 * True Exponential Height Fog Injection for standard PBR materials
 */
export function attachHeightFog(
  material: THREE.MeshStandardMaterial,
  sharedUniforms: {
    uHFogColor: { value: THREE.Color };
    uHFogDensity: { value: number };
    uHFogFalloff: { value: number };
    uHFogBase: { value: number };
  },
) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uHFogColor = sharedUniforms.uHFogColor;
    shader.uniforms.uHFogDensity = sharedUniforms.uHFogDensity;
    shader.uniforms.uHFogFalloff = sharedUniforms.uHFogFalloff;
    shader.uniforms.uHFogBase = sharedUniforms.uHFogBase;

    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vHFogWorldPos;`)
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>\nvHFogWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uHFogColor;
        uniform float uHFogDensity;
        uniform float uHFogFalloff;
        uniform float uHFogBase;
        varying vec3 vHFogWorldPos;`,
      )
      .replace(
        '#include <dithering_fragment>',
        `float hDist = length(cameraPosition - vHFogWorldPos);
        float hAtt = exp(-max(0.0, vHFogWorldPos.y - uHFogBase) * uHFogFalloff);
        float hFactor = clamp(1.0 - exp(-pow(hDist * uHFogDensity, 1.45) * hAtt), 0.0, 1.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHFogColor, hFactor);
        #include <dithering_fragment>`,
      );
  };
}
