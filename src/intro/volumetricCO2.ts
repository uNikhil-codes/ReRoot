import * as THREE from 'three';

/**
 * REAL-TIME GLSL ES 1.00 3D SDF VOLUMETRIC RAYMARCHED "CO₂" STORM CLOUD
 * Zero flat text. Zero white particle dots.
 * Uses CPU-computed uLocalCamPos (100% compatible with GLSL ES 1.00 / WebGL1 & WebGL2),
 * dual-octave animated curl turbulence, Beer-Lambert absorption, directional self-shadow,
 * Henyey-Greenstein Mie forward scattering, and wind erosion dispersal.
 */
export function createVolumetricCO2Material(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uForm: { value: 0 },
      uDisperse: { value: 0 },
      uOpacity: { value: 0 },
      uSunDir: { value: new THREE.Vector3(0.46, 0.21, -0.86).normalize() },
      uSunColor: { value: new THREE.Color('#ffae5c') },
      uAmbientColor: { value: new THREE.Color('#5a5e70') },
      uSmokeDark: { value: new THREE.Color('#1a1c24') },
      uBoxSize: { value: new THREE.Vector3(44, 18, 12) },
      uLocalCamPos: { value: new THREE.Vector3(0, 0, 42) },
      uSteps: { value: 20 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;

      uniform float uTime;
      uniform float uForm;
      uniform float uDisperse;
      uniform float uOpacity;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uAmbientColor;
      uniform vec3 uSmokeDark;
      uniform vec3 uBoxSize;
      uniform vec3 uLocalCamPos;
      uniform float uSteps;

      varying vec3 vLocalPos;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + vec3(0.1, 0.2, 0.3));
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise3D(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.52;
        vec3 shift = vec3(100.0);
        for (int i = 0; i < 4; i++) {
          v += a * noise3D(p);
          p = p * 2.06 + shift;
          a *= 0.5;
        }
        return v;
      }

      float sdSegment(vec2 p, vec2 a, vec2 b) {
        vec2 pa = p - a, ba = b - a;
        float h = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
        return length(pa - ba * h);
      }

      float sdGlyphC(vec2 p) {
        vec2 q = vec2(p.x * 1.04, p.y * 0.9);
        float dRing = abs(length(q) - 4.0) - 1.18;
        // Wide crisp RIGHT-side opening so smoke turbulence never pinches C shut!
        float cut = max(0.35 - q.x, abs(q.y) - 2.65);
        return max(dRing, -cut);
      }

      float sdGlyphO(vec2 p) {
        vec2 q = vec2(p.x * 1.03, p.y * 0.9);
        return abs(length(q) - 4.05) - 1.28;
      }

      float sdGlyphSub2(vec2 p) {
        vec2 cTop = p - vec2(0.0, 1.55);
        float arc = abs(length(cTop) - 1.8) - 0.78;
        float cutLow = -(cTop.y + 0.35 + cTop.x * 0.2);
        float topArc = max(arc, cutLow);
        float diag = sdSegment(p, vec2(1.42, 0.72), vec2(-1.72, -2.55)) - 0.78;
        float base = sdSegment(p, vec2(-1.85, -2.55), vec2(1.95, -2.55)) - 0.78;
        return min(min(topArc, diag), base);
      }

      float sdCO2(vec3 p) {
        float disp = uDisperse * uDisperse;
        vec3 wp = p;
        // Turbulent curl-advected wind shear tearing letters sideways!
        wp.x -= disp * (20.0 + p.y * 1.05 + sin(p.z * 0.55 + uTime * 3.1) * 3.6);
        wp.y += disp * sin(p.x * 0.25 + uTime * 2.6) * 2.6;
        wp.z += disp * cos(p.y * 0.28 + uTime * 2.2) * 1.9;

        float dC = sdGlyphC(wp.xy - vec2(-10.8, 0.95));
        float dO = sdGlyphO(wp.xy - vec2(1.3, 0.95));
        float d2 = sdGlyphSub2(wp.xy - vec2(11.6, -2.45));
        float d2D = min(min(dC, dO), d2);

        float zDepth = abs(wp.z) - 2.3;
        vec2 e = vec2(max(d2D, 0.0), max(zDepth, 0.0));
        return min(max(d2D, zDepth), 0.0) + length(e) - 0.52;
      }

      float sampleDensity(vec3 p) {
        vec3 flow = vec3(-uTime * (0.72 + uDisperse * 3.6), -uTime * 0.2, uTime * 0.14);
        vec3 q = p * 0.23 + flow * 0.44;
        float w1 = fbm(q);
        float w2 = fbm(q * 2.08 + vec3(w1 * 1.9) + flow * 0.3);

        // Tight billowing edges keep C, O, and lowered ₂ unmistakably crisp!
        float dGlyph = sdCO2(p) + (w1 - 0.5) * (1.65 + uDisperse * 3.5) + (w2 - 0.5) * 1.1;
        float glyphMask = smoothstep(1.0, -1.35, dGlyph);

        float dBank = length(p * vec3(0.058, 0.16, 0.14)) - 0.88 + (w1 - 0.5) * 0.92;
        float bankMask = smoothstep(0.55, -0.45, dBank) * (0.55 + 0.45 * w2);

        float combined = mix(bankMask, glyphMask * (0.58 + 0.72 * w2), uForm);
        float erode = uDisperse * 1.25;
        float density = smoothstep(erode, erode + 0.46, combined);

        vec3 edge = (uBoxSize * 0.5 - abs(p)) / vec3(3.0, 2.0, 1.8);
        float fade = clamp(min(min(edge.x, edge.y), edge.z), 0.0, 1.0);
        return density * fade * (1.0 - smoothstep(0.84, 1.0, uDisperse));
      }

      vec2 intersectBox(vec3 ro, vec3 rd, vec3 halfSize) {
        vec3 inv = 1.0 / (rd + vec3(1e-6));
        vec3 t0 = (-halfSize - ro) * inv;
        vec3 t1 = (halfSize - ro) * inv;
        vec3 tmin = min(t0, t1);
        vec3 tmax = max(t0, t1);
        return vec2(max(max(tmin.x, tmin.y), tmin.z), min(min(tmax.x, tmax.y), tmax.z));
      }

      float hgPhase(float cosTheta, float g) {
        float g2 = g * g;
        return (1.0 - g2) / (4.0 * 3.14159 * pow(max(0.001, 1.0 + g2 - 2.0 * g * cosTheta), 1.5));
      }

      void main() {
        if (uOpacity <= 0.005) discard;
        vec3 ro = uLocalCamPos;
        vec3 rd = normalize(vLocalPos - ro);
        vec3 halfSize = uBoxSize * 0.5;

        vec2 hit = intersectBox(ro, rd, halfSize);
        if (hit.x > hit.y || hit.y < 0.0) discard;
        hit.x = max(hit.x, 0.0);

        float rayLen = hit.y - hit.x;
        float stepLen = rayLen / max(12.0, uSteps);
        float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
        float t = hit.x + jitter * stepLen;

        float transmittance = 1.0;
        vec3 lightAcc = vec3(0.0);
        float phase = 0.62 + 1.4 * hgPhase(dot(rd, uSunDir), 0.54);

        for (int i = 0; i < 24; i++) {
          if (float(i) >= uSteps || transmittance < 0.05) break;
          vec3 p = ro + rd * t;
          float d = sampleDensity(p);
          if (d > 0.006) {
            float sh = sampleDensity(p + uSunDir * 1.35) + sampleDensity(p + uSunDir * 3.1) * 0.62;
            float sunL = exp(-sh * 2.2);
            float hGrad = clamp((p.y + halfSize.y) / uBoxSize.y, 0.0, 1.0);
            vec3 amb = mix(uSmokeDark, uAmbientColor, 0.3 + 0.7 * hGrad);
            vec3 col = amb + uSunColor * sunL * phase * 0.95;

            float stepA = 1.0 - exp(-d * stepLen * 0.52);
            lightAcc += transmittance * col * stepA;
            transmittance *= (1.0 - stepA);
          }
          t += stepLen;
        }

        float alpha = (1.0 - transmittance) * uOpacity;
        if (alpha < 0.008) discard;
        gl_FragColor = vec4(lightAcc, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide,
  });
}
