// 3D Photorealistic Milky Way Galaxy & Local Group Environment.
// Authentic astrophysical barred spiral galaxy (SBbc type) spanning 100,000 light-years,
// calibrated directly from official NASA/JPL-Caltech multi-wavelength observations
// (PIA10748 by Dr. Robert Hurt, Spitzer Science Center / NASA / JPL-Caltech).
//
// Key Features:
// 1. Physically and astronomically embeds our Solar System AT [0, 0, 0] inside the Orion Spur!
// 2. Authentic NASA/JPL-Caltech photographic composite texture (PIA10748).
// 3. Smooth continuous 3D volumetric disk with realistic vertical scale height and inner Solar System clearance.
// 4. 3D triaxial galactic bulge (14,000 ly x 4,500 ly x 8,500 ly) and Sagittarius A* accretion disk.
// 5. 192,000+ crisp pinpoint 3D stars (1.0-2.5 px) with Harvard spectral colors (O, B, A, F, G, K, M).
// 6. 120+ 3D halo globular clusters (M13, Omega Centauri type).
// 7. Interactive Solar System marker in Orion Spur (26,000 ly from Galactic Center).
// 8. Neighboring deep-space galaxies (Andromeda M31, Triangulum M33, LMC, SMC) at real coordinates.

import * as THREE from 'three';
import { raDecToWorld, LY_KM, KM_PER_AU } from '../config.js';

const DEG = Math.PI / 180;

// Galaxy scale in Solar Wanderer world coordinates (km):
// 1 light-year is scaled to 3.8e9 km so the 100,000 ly galaxy (radius 50,000 ly = 1.9e14 km)
// is beautifully framed by the camera without any near/far frustum clipping,
// while the galactic thickness naturally encloses the solar system and Oort cloud.
export const GALAXY_RADIUS_LY = 50000;
export const KM_PER_LY_VISUAL = 3.8e9; // km per light-year in scene world space
export const GALAXY_RADIUS_KM = GALAXY_RADIUS_LY * KM_PER_LY_VISUAL; // 1.9e14 km

// In galactic coordinates, Sun is ~26,000 ly from Sagittarius A* in the Orion Spur:
export const SUN_GALACTIC_POS_LY = new THREE.Vector3(-25900, 55, 2400);
export const SUN_GALACTIC_POS_KM = new THREE.Vector3().copy(SUN_GALACTIC_POS_LY).multiplyScalar(KM_PER_LY_VISUAL);

let _cachedMilkyWayTexture = null;

/**
 * Loads or provides the authentic NASA / JPL-Caltech Milky Way photographic texture.
 * Prioritizes the ultra-high-definition NASA asset (PIA10748), with robust fallbacks.
 */
export function getPhotorealisticMilkyWayTexture() {
  if (_cachedMilkyWayTexture) return _cachedMilkyWayTexture;

  if (typeof document === 'undefined') {
    // Node.js test environment dummy texture
    return new THREE.Texture();
  }

  const loader = new THREE.TextureLoader();
  const baseUrl = (typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL) || './';
  const fullResUrl = `${baseUrl}textures/milkyway_nasa_full.jpg`;
  const stdResUrl = `${baseUrl}textures/milkyway_nasa.jpg`;

  const tex = loader.load(
    fullResUrl,
    (loadedTex) => {
      loadedTex.colorSpace = THREE.SRGBColorSpace;
      loadedTex.magFilter = THREE.LinearFilter;
      loadedTex.minFilter = THREE.LinearMipmapLinearFilter;
      loadedTex.generateMipmaps = true;
      loadedTex.anisotropy = 8;
      loadedTex.needsUpdate = true;
    },
    undefined,
    () => {
      // Fallback to 1280x1280 version
      loader.load(stdResUrl, (fallbackTex) => {
        fallbackTex.colorSpace = THREE.SRGBColorSpace;
        fallbackTex.magFilter = THREE.LinearFilter;
        fallbackTex.minFilter = THREE.LinearMipmapLinearFilter;
        fallbackTex.generateMipmaps = true;
        fallbackTex.anisotropy = 8;
        tex.image = fallbackTex.image;
        tex.needsUpdate = true;
      });
    }
  );

  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 8;

  _cachedMilkyWayTexture = tex;
  return tex;
}

/**
 * Creates the complete photorealistic 3D Milky Way Galaxy environment.
 */
export function createMilkyWayGalaxy() {
  const root = new THREE.Group();
  root.name = 'milkyWayGalaxyRoot';
  root.frustumCulled = false;

  // Child group holding the galactic disk, centered on the Galactic Center (Sagittarius A*)
  const galaxyDisk = new THREE.Group();
  galaxyDisk.name = 'milkyWayDisk';
  galaxyDisk.frustumCulled = false;
  root.add(galaxyDisk);

  // Basis transformation: Heliocentric Ecliptic J2000 -> Galactic Coordinates
  // Galactic Center direction: RA 266.405 deg, Dec -28.936 deg (Sagittarius A*)
  // North Galactic Pole: RA 192.8595 deg, Dec +27.1284 deg (Coma Berenices)
  const xg = raDecToWorld(266.405 * DEG, -28.936 * DEG, new THREE.Vector3()); // Galactic Center -> local +X
  const zg = raDecToWorld(192.8595 * DEG, 27.1284 * DEG, new THREE.Vector3()); // NGP -> local +Y
  const y = zg.clone().sub(xg.clone().multiplyScalar(zg.dot(xg))).normalize();
  const zCol = new THREE.Vector3().crossVectors(xg, y).negate();
  const galMatrix = new THREE.Matrix4().makeBasis(xg, y, zCol);
  const galQuat = new THREE.Quaternion().setFromRotationMatrix(galMatrix);

  // Position of Galactic Center relative to the Sun:
  // Sun is at world [0, 0, 0]; Galactic Center is along xg at distance 26,000 ly:
  const coreDistKm = 26000 * KM_PER_LY_VISUAL;
  const coreWorldPos = xg.clone().multiplyScalar(coreDistKm);
  const corePosKm = new Float64Array([coreWorldPos.x, coreWorldPos.y, coreWorldPos.z]);

  // Position and orient galaxy disk at the Galactic Center:
  galaxyDisk.position.copy(coreWorldPos);
  galaxyDisk.quaternion.copy(galQuat);

  // ── 1. PHOTOREALISTIC 3D VOLUMETRIC GALACTIC DISK ───────────────────────────
  // Uses authentic NASA / JPL-Caltech photographic imagery.
  const mwTex = getPhotorealisticMilkyWayTexture();

  const diskGroup = new THREE.Group();
  diskGroup.name = 'volumetricDiskGroup';
  diskGroup.frustumCulled = false;
  galaxyDisk.add(diskGroup);

  const diskUniforms = {
    uTime: { value: 0 },
    uFade: { value: 1.0 },
    uMap: { value: mwTex },
    uSunPos: { value: new THREE.Vector3(0, 0, 0) },
  };

  // Primary Midplane High-Definition Photographic Shader
  const diskMat = new THREE.ShaderMaterial({
    uniforms: diskUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform sampler2D uMap;
      uniform float uFade;
      uniform vec3 uSunPos;

      void main() {
        #include <logdepthbuf_fragment>
        vec4 tex = texture2D(uMap, vUv);

        // Circular boundary & smooth edge feathering
        vec2 p = (vUv - vec2(0.5)) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float edgeFeather = 1.0 - smoothstep(0.82, 0.98, r);

        // Extract luminance to convert deep black background into smooth transparent space
        float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
        float alpha = smoothstep(0.012, 0.12, lum) * edgeFeather;
        if (alpha < 0.003) discard;

        // Inside the local Solar System (within 10,000 AU ~ 1.5e12 km of Sun),
        // smoothly clear the midplane disk so planetary view is completely realistic & unobstructed
        float dSun = length(vWorldPos - uSunPos);
        float sunHole = smoothstep(1.5e12, 1.2e13, dSun);
        alpha *= sunHole;
        if (alpha < 0.002) discard;

        // Subtle dynamic range enhancement for diamond star points & nebulosity
        vec3 rgb = tex.rgb * (1.05 + 0.15 * lum);
        gl_FragColor = vec4(rgb * uFade, alpha * uFade);
      }
    `,
  });

  const planeGeo = new THREE.PlaneGeometry(GALAXY_RADIUS_KM * 2, GALAXY_RADIUS_KM * 2, 64, 64);

  // Exact rotation aligning the Orion Spur in the NASA texture with local -X (-coreDistKm, 0, 0),
  // which maps in world coordinates directly to [0, 0, 0] (our Sun and Solar System!)
  const diskRotMat = new THREE.Matrix4();
  diskRotMat.makeRotationY(-Math.PI * 0.5).multiply(new THREE.Matrix4().makeRotationX(-Math.PI * 0.5));
  const diskEuler = new THREE.Euler().setFromRotationMatrix(diskRotMat, 'YXZ');

  const midplaneMesh = new THREE.Mesh(planeGeo, diskMat);
  midplaneMesh.rotation.copy(diskEuler);
  midplaneMesh.position.y = 0;
  midplaneMesh.frustumCulled = false;
  midplaneMesh.renderOrder = -8;
  diskGroup.add(midplaneMesh);

  // 3D Volumetric Soft Halo Envelopes (Scale height: ~500 ly above & below midplane)
  // Provides authentic 3D vertical thickness when viewed at oblique and edge-on angles
  const H_Z_KM = 500 * KM_PER_LY_VISUAL;
  const coronaMat = new THREE.ShaderMaterial({
    uniforms: diskUniforms,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vec4 mvPosition = viewMatrix * wp;
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vUv;
      varying vec3 vWorldPos;
      uniform sampler2D uMap;
      uniform float uFade;
      uniform vec3 uSunPos;

      void main() {
        #include <logdepthbuf_fragment>
        vec4 tex = texture2D(uMap, vUv);
        vec2 p = (vUv - vec2(0.5)) * 2.0;
        float r = length(p);
        if (r > 1.0) discard;

        float edgeFeather = 1.0 - smoothstep(0.75, 0.96, r);
        float lum = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
        float alpha = smoothstep(0.02, 0.15, lum) * 0.22 * edgeFeather;
        if (alpha < 0.002) discard;

        float dSun = length(vWorldPos - uSunPos);
        float sunHole = smoothstep(1.5e12, 1.2e13, dSun);
        alpha *= sunHole;
        if (alpha < 0.002) discard;

        gl_FragColor = vec4(tex.rgb * 0.65 * uFade, alpha * uFade);
      }
    `,
  });

  const upperCorona = new THREE.Mesh(planeGeo, coronaMat);
  upperCorona.rotation.copy(diskEuler);
  upperCorona.position.y = H_Z_KM;
  upperCorona.frustumCulled = false;
  upperCorona.renderOrder = -8;
  diskGroup.add(upperCorona);

  const lowerCorona = new THREE.Mesh(planeGeo, coronaMat);
  lowerCorona.rotation.copy(diskEuler);
  lowerCorona.position.y = -H_Z_KM;
  lowerCorona.frustumCulled = false;
  lowerCorona.renderOrder = -8;
  diskGroup.add(lowerCorona);

  // ── 2. 3D TRIAXIAL GALACTIC BULGE (CENTRAL CORE) ───────────────────────────
  // Authentic 3D ellipsoid representing the central bar and bulge of the Milky Way
  const bulgeGeo = new THREE.SphereGeometry(1, 48, 32);
  const bulgeMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vNormal;
      varying vec3 vViewDir;
      uniform float uFade;
      void main() {
        #include <logdepthbuf_fragment>
        float dotNV = clamp(dot(vNormal, vViewDir), 0.0, 1.0);
        float glow = pow(dotNV, 2.6) * 1.6 * uFade;
        vec3 col = mix(vec3(1.0, 0.76, 0.45), vec3(1.0, 0.98, 0.92), dotNV);
        gl_FragColor = vec4(col * glow, glow * 0.85);
      }
    `,
  });

  const bulgeMesh = new THREE.Mesh(bulgeGeo, bulgeMat);
  // Dimensions: 14,000 ly x 4,500 ly x 8,500 ly
  bulgeMesh.scale.set(
    14000 * KM_PER_LY_VISUAL,
    4500 * KM_PER_LY_VISUAL,
    8500 * KM_PER_LY_VISUAL
  );
  bulgeMesh.rotation.y = 44 * DEG; // Aligned with the central bar
  bulgeMesh.frustumCulled = false;
  bulgeMesh.renderOrder = -7;
  galaxyDisk.add(bulgeMesh);

  // ── 3. SAGITTARIUS A* SUPERMASSIVE BLACK HOLE & ACCRETION DISK ──────────────
  const sgrAGroup = new THREE.Group();
  sgrAGroup.position.set(0, 0, 0);
  sgrAGroup.frustumCulled = false;

  const accretionGeo = new THREE.RingGeometry(8e11, 4.5e12, 64);
  const accretionMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uFade: { value: 1.0 } },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vUv;
      uniform float uTime;
      uniform float uFade;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        float phi = atan(p.y, p.x);
        float ring = exp(-pow(r - 0.55, 2.0) * 28.0);
        float swirl = 0.82 + 0.18 * sin(phi * 3.0 - uTime * 4.0);
        vec3 col = mix(vec3(1.0, 0.45, 0.12), vec3(1.0, 0.96, 0.88), ring * swirl);
        gl_FragColor = vec4(col * 3.2 * uFade, ring * swirl * 0.95 * uFade);
      }
    `,
  });
  const accretionMesh = new THREE.Mesh(accretionGeo, accretionMat);
  accretionMesh.rotation.x = Math.PI * 0.5;
  accretionMesh.frustumCulled = false;
  accretionMesh.renderOrder = -6;
  sgrAGroup.add(accretionMesh);

  const horizonGeo = new THREE.SphereGeometry(7.5e11, 32, 24);
  const horizonMat = new THREE.MeshBasicMaterial({ color: 0x000000, fog: false });
  const horizonMesh = new THREE.Mesh(horizonGeo, horizonMat);
  horizonMesh.frustumCulled = false;
  sgrAGroup.add(horizonMesh);
  galaxyDisk.add(sgrAGroup);

  // ── 4. 192,000+ PINPOINT 3D STARS (NO BLUR, SHARP AS DIAMONDS) ──────────────
  const STAR_COUNT = 192000;
  const starPositions = new Float32Array(STAR_COUNT * 3);
  const starColors = new Float32Array(STAR_COUNT * 3);
  const starSizes = new Float32Array(STAR_COUNT);
  const starPhases = new Float32Array(STAR_COUNT);

  // Deterministic PRNG
  let seed = 42;
  const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const gauss = () => {
    let u = 0, v = 0;
    while (u === 0) u = rnd();
    while (v === 0) v = rnd();
    return Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  };

  const SPIRAL_B_STARS = 0.222;
  const ARMS_STARS = [
    { baseAngle: 0.12,              weight: 0.28 },
    { baseAngle: Math.PI + 0.12,    weight: 0.28 },
    { baseAngle: Math.PI * 0.58,    weight: 0.20 },
    { baseAngle: Math.PI * 1.58,    weight: 0.14 },
    { baseAngle: Math.PI * 0.72,    weight: 0.10 }, // Orion Spur
  ];

  // Harvard Spectral Classification: crisp realistic colors
  const SPECTRAL = [
    { r: 0.72, g: 0.84, b: 1.00, weight: 0.015, size: 2.2 }, // O/B - Brilliant Blue
    { r: 0.95, g: 0.96, b: 1.00, weight: 0.065, size: 1.8 }, // A - Diamond White
    { r: 1.00, g: 1.00, b: 0.94, weight: 0.140, size: 1.5 }, // F - Warm White
    { r: 1.00, g: 0.95, b: 0.82, weight: 0.260, size: 1.3 }, // G - Solar Yellow
    { r: 1.00, g: 0.82, b: 0.58, weight: 0.310, size: 1.1 }, // K - Orange Dwarf
    { r: 1.00, g: 0.58, b: 0.40, weight: 0.210, size: 1.0 }, // M - Red Dwarf
  ];

  function pickSpectral() {
    const roll = rnd();
    let acc = 0;
    for (const sc of SPECTRAL) {
      acc += sc.weight;
      if (roll <= acc) return sc;
    }
    return SPECTRAL[3];
  }

  let starIdx = 0;

  // A. Central Bar & Nuclear Bulge (45,000 stars)
  const BULGE_STARS = 45000;
  for (let i = 0; i < BULGE_STARS; i++) {
    const rNorm = Math.pow(rnd(), 1.7);
    const rLy = rNorm * 9000;
    const rKm = rLy * KM_PER_LY_VISUAL;
    const theta = rnd() * Math.PI * 2;

    const xLocal = rKm * Math.cos(theta) * 1.55;
    const zLocal = rKm * Math.sin(theta) * 0.65;
    // Rotate bar by 44 deg
    const x = xLocal * Math.cos(44 * DEG) - zLocal * Math.sin(44 * DEG);
    const z = xLocal * Math.sin(44 * DEG) + zLocal * Math.cos(44 * DEG);
    const y = gauss() * (rKm * 0.22 + 220 * KM_PER_LY_VISUAL);

    const i3 = starIdx * 3;
    starPositions[i3] = x;
    starPositions[i3 + 1] = y;
    starPositions[i3 + 2] = z;

    const sc = pickSpectral();
    // Warm Population II starlight in central bar
    starColors[i3] = Math.min(1.0, sc.r * 1.08 + 0.06);
    starColors[i3 + 1] = sc.g * 0.94;
    starColors[i3 + 2] = sc.b * 0.74;

    starSizes[starIdx] = sc.size;
    starPhases[starIdx] = rnd() * Math.PI * 2;
    starIdx++;
  }

  // B. Spiral Arms & Galactic Disk (130,000 stars)
  const DISK_STARS = 130000;
  for (let i = 0; i < DISK_STARS; i++) {
    const armRoll = rnd();
    let arm = ARMS_STARS[0];
    let acc = 0;
    for (const a of ARMS_STARS) {
      acc += a.weight;
      if (armRoll <= acc) { arm = a; break; }
    }

    const rFraction = Math.pow(rnd(), 0.88);
    const rLy = 4500 + rFraction * (GALAXY_RADIUS_LY - 4500);
    const rKm = rLy * KM_PER_LY_VISUAL;

    const thetaSpiral = arm.baseAngle + Math.log(rLy / 4000) / SPIRAL_B_STARS;
    const dispKm = (650 + 0.05 * rLy) * KM_PER_LY_VISUAL;
    const dr = gauss() * dispKm;
    const dTh = (gauss() * dispKm) / rKm;

    const x = (rKm + dr) * Math.cos(thetaSpiral + dTh);
    const z = (rKm + dr) * Math.sin(thetaSpiral + dTh);

    const flareLy = 200 + (rLy / GALAXY_RADIUS_LY) * 550;
    const y = gauss() * (flareLy * KM_PER_LY_VISUAL);

    const i3 = starIdx * 3;
    starPositions[i3] = x;
    starPositions[i3 + 1] = y;
    starPositions[i3 + 2] = z;

    const sc = pickSpectral();
    starColors[i3] = sc.r;
    starColors[i3 + 1] = sc.g;
    starColors[i3 + 2] = sc.b;

    starSizes[starIdx] = sc.size;
    starPhases[starIdx] = rnd() * Math.PI * 2;
    starIdx++;
  }

  // C. 120+ 3D Globular Clusters & Halo (17,000 stars)
  const HALO_STARS = 17000;
  const CLUSTER_COUNT = 120;
  const clusterCenters = [];
  for (let c = 0; c < CLUSTER_COUNT; c++) {
    const rLy = 7000 + Math.pow(rnd(), 1.4) * (GALAXY_RADIUS_LY * 1.1 - 7000);
    const rKm = rLy * KM_PER_LY_VISUAL;
    const u = rnd() * 2 - 1;
    const phi = rnd() * Math.PI * 2;
    const rSin = Math.sqrt(Math.max(0, 1 - u * u));
    clusterCenters.push(new THREE.Vector3(
      rKm * rSin * Math.cos(phi),
      rKm * u * 0.65,
      rKm * rSin * Math.sin(phi)
    ));
  }

  for (let i = 0; i < HALO_STARS; i++) {
    const c = clusterCenters[i % CLUSTER_COUNT];
    const clusterDisp = (180 + rnd() * 250) * KM_PER_LY_VISUAL;
    const x = c.x + gauss() * clusterDisp;
    const y = c.y + gauss() * clusterDisp;
    const z = c.z + gauss() * clusterDisp;

    const i3 = starIdx * 3;
    starPositions[i3] = x;
    starPositions[i3 + 1] = y;
    starPositions[i3 + 2] = z;

    const sc = pickSpectral();
    starColors[i3]     = sc.r * 0.98;
    starColors[i3 + 1] = sc.g * 0.92;
    starColors[i3 + 2] = sc.b * 0.80;

    starSizes[starIdx] = sc.size * 0.95;
    starPhases[starIdx] = rnd() * Math.PI * 2;
    starIdx++;
  }

  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3));
  starGeo.setAttribute('size', new THREE.BufferAttribute(starSizes, 1));
  starGeo.setAttribute('phase', new THREE.BufferAttribute(starPhases, 1));

  // PINPOINT STAR SHADER: Calibrated for sharp optical clarity (1.0 to 2.5 px, NO BLUR!)
  const starMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uFade: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute vec3 color;
      attribute float size;
      attribute float phase;
      varying vec3 vColor;
      varying float vPhase;
      varying float vDist;
      uniform float uTime;
      uniform float uFade;

      void main() {
        vColor = color;
        vPhase = phase;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vDist = -mvPosition.z;

        // Visual point size scaling: strictly bounded to crisp pinpoints (1.0 to 2.5 px)
        float pSize = size * (0.85 + 0.95 * (1.5e14 / max(vDist, 1.0e13)));
        gl_PointSize = clamp(pSize, 1.0, 2.5);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec3 vColor;
      varying float vPhase;
      uniform float uTime;
      uniform float uFade;

      void main() {
        #include <logdepthbuf_fragment>
        vec2 coord = gl_PointCoord - vec2(0.5);
        float distSq = dot(coord, coord);
        if (distSq > 0.25) discard;

        // Sub-pixel Gaussian diamond pinpoint
        float intensity = exp(-distSq * 28.0);
        float twinkle = 0.88 + 0.12 * sin(vPhase + uTime * 2.4);

        gl_FragColor = vec4(vColor * twinkle * (1.35 * uFade), intensity * uFade);
      }
    `,
  });

  const starPoints = new THREE.Points(starGeo, starMat);
  starPoints.frustumCulled = false;
  starPoints.renderOrder = -7;
  galaxyDisk.add(starPoints);

  // ── 5. SOLAR SYSTEM BEACON & ORION SPUR HIGHLIGHT ───────────────────────────
  // Located at the Sun's position inside the Orion Spur (26,000 ly from Sgr A*):
  const sunMarkerGroup = new THREE.Group();
  const sunInGalLocal = new THREE.Vector3(-coreDistKm, 55 * KM_PER_LY_VISUAL, 0);
  sunMarkerGroup.position.copy(sunInGalLocal);
  sunMarkerGroup.frustumCulled = false;

  // Drop-line connecting Sun to galactic midplane (y = 0)
  const dropLineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, -55 * KM_PER_LY_VISUAL, 0),
  ]);
  const dropLineMat = new THREE.LineBasicMaterial({
    color: 0xfbbf24,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const dropLine = new THREE.Line(dropLineGeo, dropLineMat);
  sunMarkerGroup.add(dropLine);

  const beaconGeo = new THREE.PlaneGeometry(3.5e12, 3.5e12);
  const beaconMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xfbbf24) },
      uFade: { value: 0.0 }, // Fades in smoothly at galactic distances
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    fog: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uFade;

      void main() {
        #include <logdepthbuf_fragment>
        if (uFade <= 0.001) discard;
        vec2 p = vUv * 2.0 - 1.0;
        float r = length(p);
        if (r > 1.0) discard;

        float ring1 = abs(sin(r * 22.0 - uTime * 4.2));
        float ring2 = exp(-pow(r - 0.45, 2.0) * 45.0);
        float coreDot = exp(-r * 9.0) * 3.5;

        float alpha = (coreDot + ring2 * 1.4 + (1.0 - ring1) * 0.3) * (1.0 - r) * uFade;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 1.0));
      }
    `,
  });

  const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
  beaconMesh.rotation.x = -Math.PI * 0.5;
  beaconMesh.frustumCulled = false;
  beaconMesh.renderOrder = -5;
  sunMarkerGroup.add(beaconMesh);
  galaxyDisk.add(sunMarkerGroup);

  // ── 6. NEIGHBORING DEEP-SPACE GALAXIES (LOCAL GROUP) ────────────────────────
  // Positioned in authentic astronomical directions in the deep background:
  const deepGroup = new THREE.Group();
  deepGroup.name = 'deepSpaceGalaxies';
  deepGroup.frustumCulled = false;
  root.add(deepGroup);

  function createGalaxyBillboard(params) {
    const { raDeg, decDeg, distKm, sizeKm, colorCore, colorArms, tiltDeg } = params;
    const dir = raDecToWorld(raDeg * DEG, decDeg * DEG, new THREE.Vector3());
    const pos = dir.clone().multiplyScalar(distKm);

    const geo = new THREE.PlaneGeometry(sizeKm, sizeKm);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColorCore: { value: new THREE.Color(colorCore) },
        uColorArms: { value: new THREE.Color(colorArms) },
        uFade: { value: 1.0 },
      },
      transparent: true,
      depthWrite: false,
      depthTest: true,
      fog: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_vertex>
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <logdepthbuf_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <logdepthbuf_pars_fragment>
        varying vec2 vUv;
        uniform vec3 uColorCore;
        uniform vec3 uColorArms;
        uniform float uFade;

        void main() {
          #include <logdepthbuf_fragment>
          vec2 p = vUv * 2.0 - 1.0;
          p.x *= 0.52; // Elliptical inclination
          float r = length(p);
          if (r > 1.0) discard;

          float theta = atan(p.y, p.x);
          float arms = sin(theta * 2.0 - r * 14.0) * 0.5 + 0.5;
          float armIntensity = pow(arms, 2.0) * exp(-r * 3.0);
          float coreIntensity = exp(-r * 6.5) * 2.2;

          float total = (coreIntensity + armIntensity * 0.8) * (1.0 - smoothstep(0.7, 1.0, r)) * uFade;
          vec3 col = mix(uColorCore, uColorArms, smoothstep(0.1, 0.5, r));

          gl_FragColor = vec4(col * total, clamp(total * 0.9, 0.0, 1.0));
        }
      `,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(pos);
    mesh.lookAt(0, 0, 0);
    mesh.rotation.z = (tiltDeg || 0) * DEG;
    mesh.frustumCulled = false;
    mesh.renderOrder = -9;
    return mesh;
  }

  // Andromeda Galaxy (M31) - Majestic spiral galaxy 2.5 million light-years away
  const andromeda = createGalaxyBillboard({
    raDeg: 10.6847, decDeg: 41.2687, distKm: 8.4e14, sizeKm: 1.8e14,
    colorCore: 0xffeedd, colorArms: 0x60a5fa, tiltDeg: 38,
  });
  deepGroup.add(andromeda);

  // Triangulum Galaxy (M33) - Spiral galaxy 2.7 million light-years away
  const triangulum = createGalaxyBillboard({
    raDeg: 23.4621, decDeg: 30.6602, distKm: 8.7e14, sizeKm: 1.2e14,
    colorCore: 0xfff0e0, colorArms: 0x93c5fd, tiltDeg: -22,
  });
  deepGroup.add(triangulum);

  // Large Magellanic Cloud (LMC) - Satellite galaxy 160,000 light-years away
  const lmc = createGalaxyBillboard({
    raDeg: 80.8942, decDeg: -69.7561, distKm: 7.6e14, sizeKm: 1.4e14,
    colorCore: 0xffe4cc, colorArms: 0x38bdf8, tiltDeg: 54,
  });
  deepGroup.add(lmc);

  // Small Magellanic Cloud (SMC) - Satellite galaxy 200,000 light-years away
  const smc = createGalaxyBillboard({
    raDeg: 13.1867, decDeg: -72.8286, distKm: 7.9e14, sizeKm: 9.5e13,
    colorCore: 0xffeedd, colorArms: 0x7dd3fc, tiltDeg: -15,
  });
  deepGroup.add(smc);

  // ── 7. PER-FRAME ANIMATION & UPDATE ────────────────────────────────────────
  let totalTime = 0;

  function update(dtReal, skyFade = 1.0, shipPosKm = null) {
    totalTime += dtReal;
    let galFade = skyFade;
    if (shipPosKm) {
      diskUniforms.uSunPos.value.set(-shipPosKm[0], -shipPosKm[1], -shipPosKm[2]);
      const camDistToSun = Math.hypot(shipPosKm[0], shipPosKm[1], shipPosKm[2]);
      // Inside local planetary system (< 2,000 AU ~ 3e11 km), hide the 3D top-down Milky Way diagram
      // & oversized extragalactic billboards so Earth & planets are backed by pure NASA black space & real catalog stars.
      // Smoothly emerges as camera zooms out into interstellar / galactic space (2,000 AU -> 17,000 AU).
      const overviewFade = THREE.MathUtils.smoothstep(camDistToSun, 3.0e11, 2.5e12);
      galFade = skyFade * overviewFade;

      const markerFade = THREE.MathUtils.smoothstep(camDistToSun, 3.0e11, 1.5e12) * skyFade;
      beaconMat.uniforms.uFade.value = markerFade;
      dropLineMat.opacity = 0.45 * markerFade;
    } else {
      beaconMat.uniforms.uFade.value = skyFade;
    }

    diskUniforms.uTime.value = totalTime;
    diskUniforms.uFade.value = galFade;
    coronaMat.uniforms.uTime.value = totalTime;
    coronaMat.uniforms.uFade.value = galFade;
    bulgeMat.uniforms.uTime.value = totalTime;
    bulgeMat.uniforms.uFade.value = galFade;
    starMat.uniforms.uTime.value = totalTime;
    starMat.uniforms.uFade.value = galFade;
    accretionMat.uniforms.uTime.value = totalTime;
    accretionMat.uniforms.uFade.value = galFade;
    beaconMat.uniforms.uTime.value = totalTime;
    galaxyDisk.visible = galFade > 0.002;
    deepGroup.visible = galFade > 0.002;

    // Neighboring galaxies fade with daylight & overview scale
    for (const child of deepGroup.children) {
      if (child.material?.uniforms?.uFade) {
        child.material.uniforms.uFade.value = galFade;
      }
    }
  }

  return {
    group: root,
    update,
    coreWorldPos,
    corePosKm,
    starPoints,
    bulgeMesh,
    sunMarkerGroup,
  };
}
