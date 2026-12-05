// Heliosphere structure: Termination Shock (~90 AU) and Heliopause (~120 AU).
// Geometry follows Parker model r(alpha) = R0 * sqrt(2 / (1 + cos alpha)); nose points into interstellar wind
// (ecliptic lon ~255.4 deg, lat ~5.1 deg), extended tail. Includes real-time Voyager 1/2 positions.
// Subtle scientific boundary demarcation that smoothly fades with distance (no artificial glowing rings or reflections).

import * as THREE from 'three';
import { KM_PER_AU } from '../config.js';
import { VOYAGER_STATES } from './voyagerData.generated.js';
import { sampledPosition } from '../astro/sampledEphemeris.js';

const DEG = Math.PI / 180;
// Upstream interstellar wind direction (nose), ecliptic coordinates
const NOSE_LON = 255.4 * DEG;
const NOSE_LAT = 5.1 * DEG;

function noseDirWorld() {
  const x = Math.cos(NOSE_LAT) * Math.cos(NOSE_LON);
  const y = Math.cos(NOSE_LAT) * Math.sin(NOSE_LON);
  const z = Math.sin(NOSE_LAT);
  return new THREE.Vector3(x, z, -y); // Ecliptic -> world
}

// sheath: heliosheath fill intensity (diffuse ENA glow, exterior to termination shock, 0 at heliopause)
function makeShell(noseAU, color, opacity) {
  // 256x160 subdivision eliminates polygonal facets at extreme distances
  const geo = new THREE.SphereGeometry(1, 256, 160);
  const nose = new THREE.Vector3(0, 0, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    const cosA = v.dot(nose);
    // Parker nose compression model (before cosA -> -0.55), smoothly blending into parabolic tail
    const parkerR = Math.sqrt(2 / (1 + cosA + 1e-4));
    const tailMax = 3.5; // Maximum tail extension 3.5x nose distance (~315 / 424 AU)
    const raw = Math.max(0, Math.min(1, (-cosA - 0.55) / 0.45));
    const t = raw * raw * (3 - 2 * raw);
    const parabolR = tailMax * 0.5 * (1 - cosA);
    const r = (1 - t) * Math.min(parkerR, tailMax) + t * Math.min(parabolR, tailMax);
    v.multiplyScalar(noseAU * KM_PER_AU * r);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    forceSinglePass: true,
    blending: THREE.NormalBlending, // Non-reflective normal blending
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec3 vN;
      varying vec3 vViewDir;
      varying float vCamDist;
      void main() {
        vN = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewDir = normalize(-mvPosition.xyz);
        vCamDist = length(mvPosition.xyz);
        gl_Position = projectionMatrix * mvPosition;
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec3 vN;
      varying vec3 vViewDir;
      varying float vCamDist;
      void main() {
        #include <logdepthbuf_fragment>
        // Smoothly fades out when camera is beyond 200 AU (~3.0e10 km)
        // Completely eliminates artificial white/orange reflective circles when leaving the solar system
        float distFade = 1.0 - smoothstep(1.5e10, 3.2e10, vCamDist);
        if (distFade <= 0.002) discard;

        float cosNV = max(0.0, dot(vN, vViewDir));
        float fres = pow(1.0 - cosNV, 4.0);
        float alpha = uOpacity * fres * distFade;
        if (alpha < 0.002) discard;

        gl_FragColor = vec4(uColor, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), noseDirWorld());
  mesh.frustumCulled = false;
  return mesh;
}

/** Approximate Voyager ephemeris (linear extrapolation, epoch 2026.0; landmark guide) */
export const VOYAGERS = [
  { id: 'voyager1', nameZh: 'Voyager 1', nameEn: 'Voyager 1',
    r0AU: 166.3, rateAUyr: 3.57, lonDeg: 255.3, latDeg: 35.0, epochYear: 2026.0,
    desc: 'Launched in 1977; crossed the heliopause into interstellar space in 2012 — the most distant human-made object.' },
  { id: 'voyager2', nameZh: 'Voyager 2', nameEn: 'Voyager 2',
    r0AU: 139.0, rateAUyr: 3.16, lonDeg: 289.0, latDeg: -32.5, epochYear: 2026.0,
    desc: 'The only probe to have visited Uranus and Neptune; entered interstellar space in 2018.' },
];

const GM_SUN = 1.32712440018e11; // km³/s²
const DAY_SEC = 86400;

export function voyagerPosition(vg, jdTT) {
  const id = typeof vg === 'string' ? vg : vg.id;
  const vgObj = typeof vg === 'string' ? VOYAGERS.find((v) => v.id === id) : vg;
  const sampled = sampledPosition(id, jdTT);
  if (sampled) return sampled;
  const st = VOYAGER_STATES[id];
  if (st) {
    const dtSec = (jdTT - st.epochJd) * DAY_SEC;
    const r0 = Math.hypot(...st.posKm);
    const a0 = -GM_SUN / (r0 * r0);
    return {
      x: st.posKm[0] + st.velKmS[0] * dtSec + 0.5 * a0 * (st.posKm[0] / r0) * dtSec * dtSec,
      y: st.posKm[1] + st.velKmS[1] * dtSec + 0.5 * a0 * (st.posKm[1] / r0) * dtSec * dtSec,
      z: st.posKm[2] + st.velKmS[2] * dtSec + 0.5 * a0 * (st.posKm[2] / r0) * dtSec * dtSec,
    };
  }
  if (!vgObj) return { x: 0, y: 0, z: 0 };
  const year = 2000 + (jdTT - 2451545.0) / 365.25;
  const r = (vgObj.r0AU + vgObj.rateAUyr * (year - vgObj.epochYear)) * KM_PER_AU;
  const lon = vgObj.lonDeg * DEG, lat = vgObj.latDeg * DEG;
  const x = r * Math.cos(lat) * Math.cos(lon);
  const y = r * Math.cos(lat) * Math.sin(lon);
  const z = r * Math.sin(lat);
  return { x, y, z };
}

export const getVoyagerPosKm = voyagerPosition;

export function createHeliosphere() {
  const group = new THREE.Group();
  // Realistic deep space: termination shock and heliopause are magnetic/particle plasma boundaries,
  // not visible glowing glass shells or colored reflective rings.
  // Kept invisible by default to prevent artificial circular bubbles and reflections from obstructing space.
  const ts = makeShell(90,  0xd97706, 0.0);
  const hp = makeShell(121, 0x0284c7, 0.0);
  ts.visible = false;
  hp.visible = false;
  group.add(ts, hp);
  group.renderOrder = -6;
  return group;
}
