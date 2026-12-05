// Earth Satellites & Planetary Orbits System:
// Visualizes orbital infrastructure around Earth (~10,240+ active satellites).
// Cleanly hidden by default so Earth maintains pristine NASA space-photography clarity;
// toggled on demand (Key K, Directory, NASA Tech News, or flying to ISS/Hubble/Satellites)
// with crisp anti-aliased orbital markers (no jagged shining specks) and authentic 3D spacecraft.

import * as THREE from 'three';

const DEG = Math.PI / 180;
const EARTH_RADIUS_KM = 6371;

// Verified census of active artificial satellites orbiting Earth
export const SATELLITE_STATS = {
  totalActive: 10240,
  totalTracked: 13800,
  leoCount: 8820,
  meoCount: 185,
  geoCount: 585,
  heoCount: 95,
  debrisTracked: 36500,
  iss: {
    name: 'International Space Station (ISS)',
    altKm: 415,
    speedKmS: 7.66,
    periodMin: 92.9,
    incDeg: 51.6,
  },
  hubble: {
    name: 'Hubble Space Telescope',
    altKm: 540,
    speedKmS: 7.59,
    periodMin: 95.4,
    incDeg: 28.5,
  },
  tiangong: {
    name: 'Tiangong Space Station',
    altKm: 390,
    speedKmS: 7.68,
    periodMin: 92.4,
    incDeg: 41.5,
  },
};

function createSatelliteDotMaterial(colorHex, sizePx, baseOpacity) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uSize: { value: sizePx },
      uOpacity: { value: baseOpacity },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      uniform float uSize;
      varying float vDist;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vDist = length(mv.xyz);
        gl_PointSize = uSize;
        gl_Position = projectionMatrix * mv;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vDist;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 c = gl_PointCoord - vec2(0.5);
        float r2 = dot(c, c);
        if (r2 > 0.25) discard;
        // Soft circular pinpoint falloff — eliminates harsh jagged square pixel specks
        float soft = exp(-r2 * 14.0);
        float fade = smoothstep(500.0, 4500.0, vDist);
        gl_FragColor = vec4(uColor, soft * uOpacity * fade);
      }
    `,
  });
}

// -- Spacecraft Detailed 3D Models (NASA ISS & Hubble silhouettes) -------------

function createISSModel() {
  const group = new THREE.Group();
  const titanium = new THREE.MeshStandardMaterial({ color: 0xe6e8ec, metalness: 0.72, roughness: 0.28 });
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.75, roughness: 0.40 });
  const goldFoil = new THREE.MeshStandardMaterial({ color: 0xd99b26, metalness: 0.85, roughness: 0.25 });
  const solarMat = new THREE.MeshStandardMaterial({
    color: 0x1e3a6d, metalness: 0.65, roughness: 0.22, side: THREE.DoubleSide,
  });
  const radMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, side: THREE.DoubleSide });

  // Main Integrated Truss Structure (109 meters wide; base model unit ~0.11 km -> scaled cleanly)
  const truss = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.007, 0.008), trussMat);
  group.add(truss);

  // Pressurized Habitation & Lab Spine (Zvezda, Unity, Destiny, Harmony, Columbus, Kibo)
  const coreSpine = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.062, 16), titanium);
  coreSpine.rotation.x = Math.PI / 2;
  group.add(coreSpine);

  // Forward / Port-Starboard Laboratories (Columbus + Kibo)
  const crossLab = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.030, 14), titanium);
  crossLab.rotation.z = Math.PI / 2;
  crossLab.position.set(0, 0, 0.012);
  group.add(crossLab);

  // Soyuz / Crew Dragon docked nose module
  const capsule = new THREE.Mesh(new THREE.CylinderGeometry(0.0032, 0.0042, 0.014, 12), goldFoil);
  capsule.rotation.x = Math.PI / 2;
  capsule.position.set(0, 0, 0.036);
  group.add(capsule);

  // 8 Giant Double-Sided Solar Array Wings (4 Port + 4 Starboard pairs)
  const wingOffsets = [-0.048, -0.035, 0.035, 0.048];
  for (const xOff of wingOffsets) {
    for (const s of [-1, 1]) {
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.0008, 0.0008, 0.046, 6), goldFoil);
      mast.position.set(xOff, s * 0.023, 0);
      group.add(mast);

      const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.010, 0.042), solarMat);
      panel.position.set(xOff, s * 0.024, 0);
      group.add(panel);
    }
  }

  // Thermal Control Radiator Panels (aft-facing white arrays)
  for (const xOff of [-0.018, 0.018]) {
    const rad = new THREE.Mesh(new THREE.PlaneGeometry(0.010, 0.028), radMat);
    rad.rotation.x = Math.PI / 2;
    rad.position.set(xOff, 0.004, -0.020);
    group.add(rad);
  }

  return group;
}

function createHubbleModel() {
  const group = new THREE.Group();
  const foilSilver = new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 0.85, roughness: 0.22 });
  const darkBaffle = new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.4, roughness: 0.65 });
  const goldTrim = new THREE.MeshStandardMaterial({ color: 0xd49a2a, metalness: 0.85, roughness: 0.25 });
  const solarMat = new THREE.MeshStandardMaterial({ color: 0x19386b, metalness: 0.65, roughness: 0.22, side: THREE.DoubleSide });

  // Main Optical Telescope Assembly (13.2 m cylindrical tube)
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.046, 20), foilSilver);
  tube.rotation.x = Math.PI / 2;
  group.add(tube);

  // Aft Systems Equipment Section
  const aft = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.014, 20), foilSilver);
  aft.rotation.x = Math.PI / 2;
  aft.position.set(0, 0, -0.018);
  group.add(aft);

  // Aperture door (hinged open at +Z front)
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.002, 18), darkBaffle);
  lid.position.set(0, 0.011, 0.026);
  lid.rotation.x = 0.55;
  group.add(lid);

  // Sunshade bevel ring
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0112, 0.0012, 8, 24), goldTrim);
  ring.position.set(0, 0, 0.023);
  group.add(ring);

  // 2 Solar Array Wings (slim modern rigid arrays)
  for (const s of [-1, 1]) {
    const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.0008, 0.0008, 0.056, 6), goldTrim);
    boom.rotation.z = Math.PI / 2;
    boom.position.set(s * 0.026, 0, -0.003);
    group.add(boom);

    const wing = new THREE.Mesh(new THREE.PlaneGeometry(0.038, 0.012), solarMat);
    wing.position.set(s * 0.032, 0, -0.003);
    group.add(wing);
  }

  return group;
}

// ════════════════════════════════════════════════════════════════════════
// Earth Satellites Scene
// ════════════════════════════════════════════════════════════════════════
export function createEarthSatellites(scene, world, earthGroup) {
  const rootGroup = new THREE.Group();
  earthGroup.add(rootGroup);

  // Keep satellite swarm off by default so Earth displays clean, authentic NASA photography;
  // enable cleanly via Key K, NASA News panel, User Guide, or selecting Satellites / ISS / Hubble.
  let isVisible = false;
  rootGroup.visible = false;

  // ── 1. LEO Satellite Swarm (3,500 active points) ──
  const leoCount = 3500;
  const leoGeo = new THREE.BufferGeometry();
  const leoPos = new Float32Array(leoCount * 3);
  const leoOrbits = [];

  for (let i = 0; i < leoCount; i++) {
    const alt = 350 + Math.random() * 850;
    const a = EARTH_RADIUS_KM + alt;
    let inc;
    const rInc = Math.random();
    if (rInc < 0.6) inc = (53 + (Math.random() - 0.5) * 4) * DEG;
    else if (rInc < 0.85) inc = (97.5 + (Math.random() - 0.5) * 3) * DEG;
    else inc = (70 + (Math.random() - 0.5) * 5) * DEG;

    const raan = Math.random() * Math.PI * 2;
    const phase0 = Math.random() * Math.PI * 2;
    const speed = Math.sqrt(398600.4418 / Math.pow(a, 3));

    leoOrbits.push({ a, inc, raan, phase0, speed });
    leoPos[i * 3 + 0] = a;
    leoPos[i * 3 + 1] = 0;
    leoPos[i * 3 + 2] = 0;
  }

  leoGeo.setAttribute('position', new THREE.BufferAttribute(leoPos, 3));
  const leoMat = createSatelliteDotMaterial(0x7dd3fc, 2.4, 0.55);
  const leoPoints = new THREE.Points(leoGeo, leoMat);
  rootGroup.add(leoPoints);

  // ── 2. Featured Spacecraft (ISS & Hubble) ──
  const issMesh = createISSModel();
  issMesh.scale.setScalar(18); // Crisp ~2 km visual silhouette against Earth horizon
  rootGroup.add(issMesh);

  const hubbleMesh = createHubbleModel();
  hubbleMesh.scale.setScalar(25);
  rootGroup.add(hubbleMesh);

  // ── 3. MEO Navigation Constellation Rings (GPS / Galileo ~20,200 km) ──
  const meoRadius = EARTH_RADIUS_KM + 20200;
  const meoGroup = new THREE.Group();
  const meoMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8, transparent: true, opacity: 0.22,
  });

  const numPlanes = 6;
  for (let i = 0; i < numPlanes; i++) {
    const ringGeo = new THREE.BufferGeometry();
    const pts = [];
    const segs = 64;
    const raan = (i / numPlanes) * Math.PI * 2;
    const inc = 55 * DEG;
    for (let j = 0; j <= segs; j++) {
      const u = (j / segs) * Math.PI * 2;
      const xo = meoRadius * Math.cos(u);
      const yo = meoRadius * Math.sin(u);
      const x = xo * Math.cos(raan) - yo * Math.cos(inc) * Math.sin(raan);
      const y = yo * Math.sin(inc);
      const z = -xo * Math.sin(raan) - yo * Math.cos(inc) * Math.cos(raan);
      pts.push(x, y, z);
    }
    ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    meoGroup.add(new THREE.Line(ringGeo, meoMat));
  }
  rootGroup.add(meoGroup);

  // ── 4. Geostationary Belt (GEO Ring, 35,786 km altitude) ──
  const geoRadius = EARTH_RADIUS_KM + 35786;
  const geoRingGeo = new THREE.BufferGeometry();
  const geoRingPts = [];
  for (let i = 0; i <= 128; i++) {
    const theta = (i / 128) * Math.PI * 2;
    geoRingPts.push(geoRadius * Math.cos(theta), 0, -geoRadius * Math.sin(theta));
  }
  geoRingGeo.setAttribute('position', new THREE.Float32BufferAttribute(geoRingPts, 3));
  const geoRingLine = new THREE.Line(geoRingGeo, new THREE.LineBasicMaterial({
    color: 0xfbbf24, transparent: true, opacity: 0.28,
  }));
  rootGroup.add(geoRingLine);

  // GEO Satellites (200 smooth markers on equatorial belt)
  const geoSatCount = 200;
  const geoGeo = new THREE.BufferGeometry();
  const geoPos = new Float32Array(geoSatCount * 3);
  for (let i = 0; i < geoSatCount; i++) {
    const th = (i / geoSatCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.05;
    geoPos[i * 3 + 0] = geoRadius * Math.cos(th);
    geoPos[i * 3 + 1] = 0;
    geoPos[i * 3 + 2] = -geoRadius * Math.sin(th);
  }
  geoGeo.setAttribute('position', new THREE.BufferAttribute(geoPos, 3));
  const geoPoints = new THREE.Points(geoGeo, createSatelliteDotMaterial(0xfbbf24, 3.0, 0.65));
  rootGroup.add(geoPoints);

  // ── Animation & Absolute PosKm Tracking ──
  const featured = {
    iss: { posKm: new THREE.Vector3(), absPosKm: new Float64Array(3), speedKmS: 7.66 },
    hubble: { posKm: new THREE.Vector3(), absPosKm: new Float64Array(3), speedKmS: 7.59 },
  };

  function update(jdTT, earthPosKm = null) {
    const tSec = (jdTT - 2451545.0) * 86400;

    // Always track featured ISS & Hubble positions even if constellation swarm is hidden
    const issR = EARTH_RADIUS_KM + 415;
    const issSpeed = SATELLITE_STATS.iss.speedKmS / issR;
    const issU = tSec * issSpeed;
    const issInc = SATELLITE_STATS.iss.incDeg * DEG;
    const issRaan = 1.2;
    const issX = issR * Math.cos(issU) * Math.cos(issRaan) - issR * Math.sin(issU) * Math.cos(issInc) * Math.sin(issRaan);
    const issY = issR * Math.sin(issU) * Math.sin(issInc);
    const issZ = -issR * Math.cos(issU) * Math.sin(issRaan) - issR * Math.sin(issU) * Math.cos(issInc) * Math.cos(issRaan);
    featured.iss.posKm.set(issX, issY, issZ);
    if (earthPosKm) {
      featured.iss.absPosKm[0] = earthPosKm[0] + issX;
      featured.iss.absPosKm[1] = earthPosKm[1] + issY;
      featured.iss.absPosKm[2] = earthPosKm[2] + issZ;
    }

    const hstR = EARTH_RADIUS_KM + 540;
    const hstSpeed = SATELLITE_STATS.hubble.speedKmS / hstR;
    const hstU = tSec * hstSpeed + 2.5;
    const hstInc = SATELLITE_STATS.hubble.incDeg * DEG;
    const hstRaan = 3.8;
    const hstX = hstR * Math.cos(hstU) * Math.cos(hstRaan) - hstR * Math.sin(hstU) * Math.cos(hstInc) * Math.sin(hstRaan);
    const hstY = hstR * Math.sin(hstU) * Math.sin(hstInc);
    const hstZ = -hstR * Math.cos(hstU) * Math.sin(hstRaan) - hstR * Math.sin(hstU) * Math.cos(hstInc) * Math.cos(hstRaan);
    featured.hubble.posKm.set(hstX, hstY, hstZ);
    if (earthPosKm) {
      featured.hubble.absPosKm[0] = earthPosKm[0] + hstX;
      featured.hubble.absPosKm[1] = earthPosKm[1] + hstY;
      featured.hubble.absPosKm[2] = earthPosKm[2] + hstZ;
    }

    if (!isVisible) return;

    try {
      const posAttr = leoPoints?.geometry?.attributes?.position;
      if (posAttr && posAttr.array) {
        const arr = posAttr.array;
        for (let i = 0; i < leoCount; i++) {
          const o = leoOrbits[i];
          const u = o.phase0 + o.speed * tSec;
          const xo = o.a * Math.cos(u);
          const yo = o.a * Math.sin(u);
          const x = xo * Math.cos(o.raan) - yo * Math.cos(o.inc) * Math.sin(o.raan);
          const y = yo * Math.sin(o.inc);
          const z = -xo * Math.sin(o.raan) - yo * Math.cos(o.inc) * Math.cos(o.raan);
          arr[i * 3 + 0] = x;
          arr[i * 3 + 1] = y;
          arr[i * 3 + 2] = z;
        }
        posAttr.needsUpdate = true;
      }

      if (issMesh) {
        issMesh.position.set(issX, issY, issZ);
        issMesh.lookAt(0, 0, 0);
      }

      if (hubbleMesh) {
        hubbleMesh.position.set(hstX, hstY, hstZ);
        hubbleMesh.lookAt(0, 0, 0);
      }
    } catch (err) {
      console.warn('[EarthSatellites.update]', err);
    }
  }

  function toggle(v) {
    isVisible = v !== undefined ? !!v : !isVisible;
    rootGroup.visible = isVisible;
    return isVisible;
  }

  return {
    group: rootGroup,
    update,
    toggle,
    get visible() { return isVisible; },
    set visible(v) { toggle(v); },
    stats: SATELLITE_STATS,
    featured,
  };
}
