// High-resolution 3D Web Mercator Slippy Tile Map & Satellite Overlay for Earth.
// Streams verified CORS-enabled open/public map imagery (Esri World Imagery / Street / Topo / Reference,
// OpenStreetMap) directly onto curved 3D spherical meshes attached to Earth's body-fixed frame.
// Supports seamless auto-engagement when zooming close to Earth as well as manual view switching.

import * as THREE from 'three';

const EARTH_RADIUS_KM = 6371;
const MAX_MERC_LAT = 85.05112878 * (Math.PI / 180);
const RAD2DEG = 180 / Math.PI;

/**
 * Verified CORS-enabled public/open map tile sources (Access-Control-Allow-Origin: *, zero watermarks).
 * Note: Proprietary Google Maps storage and API-key-watermarked tiles are avoided in favor of open/public services.
 */
export const MAP_MODES = {
  auto:      { label: 'Auto (Zoom)',    hybrid: true },
  space:     { label: 'NASA Space',     off: true },
  satellite: {
    label: 'Satellite',
    url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
    maxZ: 17,
  },
  hybrid:    {
    label: 'Hybrid',
    url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`,
    overlayUrl: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/${z}/${y}/${x}`,
    maxZ: 17,
  },
  streets:   {
    label: 'Map',
    url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/${z}/${y}/${x}`,
    maxZ: 17,
    cartographic: true,
  },
  osm:       {
    label: 'OpenStreetMap',
    url: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
    maxZ: 17,
    cartographic: true,
  },
  terrain:   {
    label: 'Terrain',
    url: (z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${x}`,
    maxZ: 17,
    cartographic: true,
  },
};

const EMPTY_TEX = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
EMPTY_TEX.needsUpdate = true;

function lonToTileX(lonRad, z) {
  const n = 1 << z;
  const x = Math.floor(((lonRad / Math.PI + 1) * 0.5) * n);
  return ((x % n) + n) % n;
}

function latToTileY(latRad, z) {
  const clamped = Math.max(-MAX_MERC_LAT, Math.min(MAX_MERC_LAT, latRad));
  const n = 1 << z;
  const s = Math.sin(clamped);
  const y = Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n);
  return Math.max(0, Math.min(n - 1, y));
}

function tileXToLon(tx, z) {
  return (tx / (1 << z)) * Math.PI * 2 - Math.PI;
}

function tileYToLat(ty, z) {
  const n = Math.PI - (2 * Math.PI * ty) / (1 << z);
  return Math.atan(Math.sinh(n));
}

/** Minimum subdivision segments per tile zoom so sphere chord sag stays tightly controlled. */
function segCountForZoom(z) {
  if (z <= 2) return 28;
  if (z <= 3) return 20;
  if (z <= 5) return 14;
  return 8;
}

/** Maximum chord sag (km) of a tile subdivided by `seg` along the equator. */
function chordSagKm(z, seg) {
  const dLonHalf = Math.PI / ((1 << z) * seg);
  return EARTH_RADIUS_KM * (1 - Math.cos(dLonHalf));
}

/**
 * Build a curved 3D spherical patch BufferGeometry matching a Web Mercator tile (z, tx, ty).
 * Coordinates follow Solar Wanderer's Earth body-fixed frame:
 *   dir = (cos(lat)*cos(lon), sin(lat), -cos(lat)*sin(lon))
 */
function buildTileGeometry(z, tx, ty, clearanceKm) {
  const seg = segCountForZoom(z);
  const lon0 = tileXToLon(tx, z);
  const lon1 = tileXToLon(tx + 1, z);
  const r = EARTH_RADIUS_KM + clearanceKm;

  const count = (seg + 1) * (seg + 1);
  const pos = new Float32Array(count * 3);
  const norm = new Float32Array(count * 3);
  const uv = new Float32Array(count * 2);

  let vi = 0, ui = 0;
  for (let iy = 0; iy <= seg; iy++) {
    const vFrac = iy / seg; // 0 = bottom (South), 1 = top (North)
    const mercTy = ty + (1 - vFrac);
    const lat = tileYToLat(mercTy, z);
    const cl = Math.cos(lat);
    const sl = Math.sin(lat);

    for (let ix = 0; ix <= seg; ix++) {
      const uFrac = ix / seg;
      const lon = lon0 + (lon1 - lon0) * uFrac;
      const dx = cl * Math.cos(lon);
      const dy = sl;
      const dz = -cl * Math.sin(lon);

      pos[vi] = dx * r;
      pos[vi + 1] = dy * r;
      pos[vi + 2] = dz * r;
      norm[vi] = dx;
      norm[vi + 1] = dy;
      norm[vi + 2] = dz;
      vi += 3;

      uv[ui] = uFrac;
      uv[ui + 1] = vFrac;
      ui += 2;
    }
  }

  const idx = [];
  const stride = seg + 1;
  for (let iy = 0; iy < seg; iy++) {
    for (let ix = 0; ix < seg; ix++) {
      const a = iy * stride + ix;
      const b = a + 1;
      const c = a + stride;
      const d = c + 1;
      idx.push(a, b, d, a, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

function createTileMaterial(baseTex, overlayTex, maxAniso) {
  if (baseTex) {
    baseTex.colorSpace = THREE.SRGBColorSpace;
    baseTex.minFilter = THREE.LinearMipmapLinearFilter;
    baseTex.magFilter = THREE.LinearFilter;
    baseTex.anisotropy = Math.min(8, maxAniso || 4);
    baseTex.wrapS = THREE.ClampToEdgeWrapping;
    baseTex.wrapT = THREE.ClampToEdgeWrapping;
    baseTex.needsUpdate = true;
  }
  if (overlayTex) {
    overlayTex.colorSpace = THREE.SRGBColorSpace;
    overlayTex.minFilter = THREE.LinearMipmapLinearFilter;
    overlayTex.magFilter = THREE.LinearFilter;
    overlayTex.anisotropy = Math.min(8, maxAniso || 4);
    overlayTex.wrapS = THREE.ClampToEdgeWrapping;
    overlayTex.wrapT = THREE.ClampToEdgeWrapping;
    overlayTex.needsUpdate = true;
  }

  return new THREE.ShaderMaterial({
    uniforms: {
      uBaseTex: { value: baseTex || EMPTY_TEX },
      uOverlayTex: { value: overlayTex || EMPTY_TEX },
      uHasOverlay: { value: overlayTex ? 1 : 0 },
      uAlpha: { value: 1.0 },
      uCarto: { value: 0.0 },
      uSunDirLocal: { value: new THREE.Vector3(1, 0, 0) },
      uInvExposure: { value: 1.0 },
    },
    transparent: true,
    depthWrite: false,
    depthTest: true,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
    vertexShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_vertex>
      varying vec2 vUv;
      varying vec3 vNormalLocal;
      void main() {
        vUv = uv;
        vNormalLocal = normalize(normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        #include <logdepthbuf_vertex>
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <logdepthbuf_pars_fragment>
      uniform sampler2D uBaseTex;
      uniform sampler2D uOverlayTex;
      uniform int uHasOverlay;
      uniform float uAlpha;
      uniform float uCarto;
      uniform vec3 uSunDirLocal;
      uniform float uInvExposure;
      varying vec2 vUv;
      varying vec3 vNormalLocal;
      void main() {
        #include <logdepthbuf_fragment>
        vec4 base = texture2D(uBaseTex, vUv);
        if (base.a < 0.01) discard;
        float ndl = dot(normalize(vNormalLocal), normalize(uSunDirLocal));
        // Gentle solar illumination curve while ensuring maps stay crystal-clear on the night side
        float shadeSat = mix(0.68, 1.08, smoothstep(-0.35, 0.55, ndl));
        float shadeCarto = mix(0.94, 1.06, smoothstep(-0.5, 0.6, ndl));
        float shade = mix(shadeSat, shadeCarto, uCarto);
        vec3 col = base.rgb * shade;
        if (uHasOverlay == 1) {
          vec4 lbl = texture2D(uOverlayTex, vUv);
          col = mix(col, lbl.rgb * 1.12, lbl.a);
        }
        col *= 1.14 * clamp(uInvExposure, 0.4, 1.8);
        gl_FragColor = vec4(col, uAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

export function createEarthMapOverlay(earthMesh, terrainMgr, renderer) {
  void terrainMgr;
  const group = new THREE.Group();
  group.name = 'earthMapOverlay';
  group.renderOrder = 3;
  earthMesh.add(group);

  let mode = 'auto'; // 'auto' | 'space' | 'satellite' | 'hybrid' | 'streets' | 'osm' | 'terrain'
  let mapAlpha = 0;
  const baseLayerGroup = new THREE.Group();
  const detailLayerGroup = new THREE.Group();
  baseLayerGroup.renderOrder = 2;
  detailLayerGroup.renderOrder = 4;
  group.add(baseLayerGroup, detailLayerGroup);

  const maxAniso = renderer?.capabilities?.getMaxAnisotropy?.() ?? 4;
  const tileCache = new Map();
  const activeMeshes = new Map();
  let inFlight = 0;
  let queueEpoch = 0;
  const MAX_CONCURRENT = 6;
  const MAX_CACHE = 320;
  const LOAD_TIMEOUT_MS = 5000;
  const loadQueue = [];
  const sunLocal = new THREE.Vector3(1, 0, 0);
  const invQ = new THREE.Quaternion();
  const camLocal = new THREE.Vector3();

  let currentViewState = {
    mode: 'auto',
    effectiveLayer: 'space',
    active: false,
    alpha: 0,
    zoomZ: 0,
    latDeg: 0,
    lonDeg: 0,
    altKm: 0,
  };

  function getEffectiveLayerName() {
    if (mode === 'auto') return 'hybrid';
    return mode;
  }

  function loadImageTexture(url, fallbackUrl, onDone) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      img.src = '';
      if (fallbackUrl) loadImageTexture(fallbackUrl, null, onDone);
      else onDone(null);
    }, LOAD_TIMEOUT_MS);
    img.onload = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      onDone(new THREE.Texture(img));
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (fallbackUrl) loadImageTexture(fallbackUrl, null, onDone);
      else onDone(null);
    };
    img.src = url;
  }

  function pumpQueue() {
    while (inFlight < MAX_CONCURRENT && loadQueue.length > 0) {
      const job = loadQueue.shift();
      const entry = tileCache.get(job.key);
      if (!entry || entry.status !== 'queued') continue;
      entry.status = 'loading';
      const jobEpoch = queueEpoch;
      inFlight++;

      const spec = MAP_MODES[job.layer];
      const baseUrl = spec.url(job.z, job.tx, job.ty);
      const fbUrl = spec.fallbackUrl ? spec.fallbackUrl(job.z, job.tx, job.ty) : null;

      loadImageTexture(baseUrl, fbUrl, (baseTex) => {
        if (jobEpoch === queueEpoch) {
          inFlight = Math.max(0, inFlight - 1);
        }
        if (!baseTex) {
          if (tileCache.get(job.key)?.status === 'loading') tileCache.delete(job.key);
          pumpQueue();
          return;
        }
        entry.tex = baseTex;
        entry.overlayTex = null;
        entry.status = 'ready';
        pumpQueue();

        // Stream hybrid reference labels asynchronously on detail tiers (z >= 3) without blocking base imagery
        if (spec.overlayUrl && job.z >= 3) {
          const ovUrl = spec.overlayUrl(job.z, job.tx, job.ty);
          loadImageTexture(ovUrl, null, (ovTex) => {
            if (ovTex) {
              ovTex.colorSpace = THREE.SRGBColorSpace;
              ovTex.minFilter = THREE.LinearMipmapLinearFilter;
              ovTex.magFilter = THREE.LinearFilter;
              ovTex.anisotropy = Math.min(8, maxAniso || 4);
              ovTex.wrapS = THREE.ClampToEdgeWrapping;
              ovTex.wrapT = THREE.ClampToEdgeWrapping;
              ovTex.needsUpdate = true;
              entry.overlayTex = ovTex;
            }
          });
        }
      });
    }
  }

  function trimCache() {
    if (tileCache.size <= MAX_CACHE) return;
    const entries = [...tileCache.entries()]
      .filter(([k, e]) => !activeMeshes.has(`d:${k}`) && !activeMeshes.has(`b:${k}`) && e.status !== 'loading' && e.status !== 'queued')
      .sort((a, b) => a[1].lastUsed - b[1].lastUsed);
    const excess = tileCache.size - MAX_CACHE;
    for (let i = 0; i < Math.min(excess, entries.length); i++) {
      const [k, e] = entries[i];
      e.tex?.dispose?.();
      e.overlayTex?.dispose?.();
      tileCache.delete(k);
    }
  }

  function ensureTileEntry(layer, z, tx, ty, priority = false) {
    const key = `${layer}:${z}:${tx}:${ty}`;
    let entry = tileCache.get(key);
    if (!entry) {
      entry = { status: 'queued', tex: null, overlayTex: null, lastUsed: performance.now() };
      tileCache.set(key, entry);
      const job = { key, layer, z, tx, ty, prio: priority ? 1 : 0 };
      if (priority) {
        // Keep center-out detail order: append after existing priority items, before base items
        const idx = loadQueue.findIndex((j) => j.prio === 0);
        if (idx === -1) loadQueue.push(job);
        else loadQueue.splice(idx, 0, job);
      } else {
        loadQueue.push(job);
      }
      trimCache();
    } else {
      entry.lastUsed = performance.now();
    }
    return { key, entry };
  }

  function syncTileMesh(prefix, targetGroup, layer, z, tx, ty, clearanceKm, alpha, invExposure, isCarto) {
    const { key, entry } = ensureTileEntry(layer, z, tx, ty, prefix === 'd:');
    const meshKey = prefix + key;
    if (entry.status !== 'ready' || !entry.tex) return null;

    let item = activeMeshes.get(meshKey);
    if (!item || Math.abs(item.clearanceKm - clearanceKm) > Math.max(0.05, clearanceKm * 0.25)) {
      if (item) {
        item.mesh.parent?.remove(item.mesh);
        item.mesh.geometry?.dispose?.();
        item.mesh.material?.dispose?.();
      }
      const geo = buildTileGeometry(z, tx, ty, clearanceKm);
      const mat = createTileMaterial(entry.tex, entry.overlayTex, maxAniso);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = prefix === 'b:' ? 2 + z * 0.05 : 4 + z * 0.1;
      targetGroup.add(mesh);
      item = { mesh, z, tx, ty, layer, clearanceKm };
      activeMeshes.set(meshKey, item);
    }
    const u = item.mesh.material.uniforms;
    if (entry.overlayTex && u.uHasOverlay.value === 0) {
      u.uOverlayTex.value = entry.overlayTex;
      u.uHasOverlay.value = 1;
    }
    u.uAlpha.value = alpha;
    u.uCarto.value = isCarto ? 1.0 : 0.0;
    u.uSunDirLocal.value.copy(sunLocal);
    u.uInvExposure.value = invExposure;
    item.mesh.visible = alpha > 0.01;
    item.keepFrame = frameSeq;
    return item;
  }

  let frameSeq = 0;
  let lastLayerCleaned = '';

  function pruneUnusedMeshes(activeLayer) {
    for (const [mKey, item] of activeMeshes) {
      if (item.layer !== activeLayer || item.keepFrame !== frameSeq) {
        item.mesh.parent?.remove(item.mesh);
        item.mesh.geometry?.dispose?.();
        item.mesh.material?.dispose?.();
        activeMeshes.delete(mKey);
      }
    }
  }

  function setMode(nextMode) {
    if (!MAP_MODES[nextMode]) return;
    mode = nextMode;
  }

  function getMode() {
    return mode;
  }

  function getState() {
    return currentViewState;
  }

  function update({ isEarthFocus, earthPosKm, shipPosKm, sunDirWorld, invExposure = 1.0, walkMode = false }) {
    frameSeq++;
    const dx = shipPosKm[0] - earthPosKm[0];
    const dy = shipPosKm[1] - earthPosKm[1];
    const dz = shipPosKm[2] - earthPosKm[2];
    const distKm = Math.hypot(dx, dy, dz);
    const altKm = Math.max(distKm - EARTH_RADIUS_KM, 0.05);

    invQ.copy(earthMesh.quaternion).invert();
    camLocal.set(dx, dy, dz).normalize().applyQuaternion(invQ);
    if (sunDirWorld) {
      sunLocal.copy(sunDirWorld).normalize().applyQuaternion(invQ);
    }

    const latRad = Math.asin(THREE.MathUtils.clamp(camLocal.y, -1, 1));
    const lonRad = Math.atan2(-camLocal.z, camLocal.x);
    const latDeg = latRad * RAD2DEG;
    const lonDeg = lonRad * RAD2DEG;

    let wantAlpha = 0;
    if (walkMode || mode === 'space' || !isEarthFocus || distKm > 65000) {
      wantAlpha = 0;
    } else if (mode === 'auto') {
      // Smoothly transition into Hybrid satellite + labels map as user zooms closer (< 7,000 km alt)
      wantAlpha = 1.0 - THREE.MathUtils.smoothstep(altKm, 3500, 7200);
    } else {
      wantAlpha = 1.0;
    }

    mapAlpha += (wantAlpha - mapAlpha) * 0.22;
    if (Math.abs(wantAlpha - mapAlpha) < 0.005) mapAlpha = wantAlpha;

    const effectiveLayer = mapAlpha > 0.01 ? getEffectiveLayerName() : 'space';
    const spec = MAP_MODES[effectiveLayer];
    const isActive = mapAlpha > 0.01 && spec && !spec.off;

    if (!isActive) {
      group.visible = false;
      pruneUnusedMeshes('');
      currentViewState = {
        mode, effectiveLayer: 'space', active: false, alpha: 0, zoomZ: 0, latDeg, lonDeg, altKm,
      };
      return currentViewState;
    }

    group.visible = true;
    // Purge stale queued/loading jobs from old layers so switching views never blocks on slow sockets
    if (lastLayerCleaned && lastLayerCleaned !== effectiveLayer) {
      queueEpoch++;
      inFlight = 0;
      for (const [k, e] of tileCache) {
        if (e.status === 'queued' || e.status === 'loading') tileCache.delete(k);
      }
      loadQueue.length = 0;
    }
    lastLayerCleaned = effectiveLayer;

    const rawZ = Math.round(Math.log2(36000 / Math.max(altKm, 0.35))) + 1;
    const targetZ = Math.max(2, Math.min(spec.maxZ ?? 16, rawZ));
    const isCarto = Boolean(spec.cartographic);

    // Choose base fallback zoom cleanly scaled to altitude so chord sag never sinks under base sphere
    const zBase = targetZ >= 7 ? Math.max(2, targetZ - 3) : 2;
    const sagBase = chordSagKm(zBase, segCountForZoom(zBase));
    const baseClearance = Math.min(altKm * 0.25, Math.max(sagBase + 1.5, Math.min(9.5, altKm * 0.0018)));

    // Drop queued tiles from zoom tiers no longer needed in this frame
    for (let qi = loadQueue.length - 1; qi >= 0; qi--) {
      const qz = loadQueue[qi].z;
      if (qz !== targetZ && qz !== zBase) {
        if (tileCache.get(loadQueue[qi].key)?.status === 'queued') tileCache.delete(loadQueue[qi].key);
        loadQueue.splice(qi, 1);
      }
    }

    // Enqueue center-out detail tiles BEFORE base tiles so center-screen high-res imagery loads first
    if (targetZ >= 3) {
      const sagDet = chordSagKm(targetZ, segCountForZoom(targetZ));
      const detailClearance = Math.min(
        altKm * 0.35,
        Math.max(baseClearance + 0.08, sagDet + 1.2, baseClearance + Math.min(3.5, altKm * 0.0008))
      );
      const nDet = 1 << targetZ;
      const cx = lonToTileX(lonRad, targetZ);
      const cy = latToTileY(latRad, targetZ);
      const rad = targetZ === 3 ? 3 : 2;
      const offsets = [];
      for (let dyi = -rad; dyi <= rad; dyi++) {
        for (let dxi = -rad; dxi <= rad; dxi++) {
          offsets.push([dxi, dyi, dxi * dxi + dyi * dyi]);
        }
      }
      offsets.sort((a, b) => a[2] - b[2]);
      for (const [dxi, dyi] of offsets) {
        const ty = cy + dyi;
        if (ty < 0 || ty >= nDet) continue;
        const tx = ((cx + dxi) % nDet + nDet) % nDet;
        syncTileMesh('d:', detailLayerGroup, effectiveLayer, targetZ, tx, ty,
          detailClearance, mapAlpha, invExposure, isCarto);
      }
    }

    if (zBase === 2) {
      const nBase = 1 << 2;
      for (let by = 0; by < nBase; by++) {
        for (let bx = 0; bx < nBase; bx++) {
          syncTileMesh('b:', baseLayerGroup, effectiveLayer, 2, bx, by, baseClearance, mapAlpha, invExposure, isCarto);
        }
      }
    } else {
      const nBase = 1 << zBase;
      const bcx = lonToTileX(lonRad, zBase);
      const bcy = latToTileY(latRad, zBase);
      const baseOffsets = [];
      for (let dyi = -2; dyi <= 2; dyi++) {
        for (let dxi = -2; dxi <= 2; dxi++) {
          baseOffsets.push([dxi, dyi, dxi * dxi + dyi * dyi]);
        }
      }
      baseOffsets.sort((a, b) => a[2] - b[2]);
      for (const [dxi, dyi] of baseOffsets) {
        const by = bcy + dyi;
        if (by < 0 || by >= nBase) continue;
        const bx = ((bcx + dxi) % nBase + nBase) % nBase;
        syncTileMesh('b:', baseLayerGroup, effectiveLayer, zBase, bx, by, baseClearance, mapAlpha, invExposure, isCarto);
      }
    }

    pumpQueue();

    pruneUnusedMeshes(effectiveLayer);
    currentViewState = {
      mode, effectiveLayer, active: true, alpha: mapAlpha, zoomZ: targetZ, latDeg, lonDeg, altKm,
    };
    return currentViewState;
  }

  function dispose() {
    loadQueue.length = 0;
    for (const [, item] of activeMeshes) {
      item.mesh.parent?.remove(item.mesh);
      item.mesh.geometry?.dispose?.();
      item.mesh.material?.dispose?.();
    }
    activeMeshes.clear();
    for (const [, entry] of tileCache) {
      entry.tex?.dispose?.();
      entry.overlayTex?.dispose?.();
    }
    tileCache.clear();
    group.parent?.remove(group);
  }

  function getStats() {
    const counts = { queued: 0, loading: 0, ready: 0, error: 0 };
    for (const [, e] of tileCache) counts[e.status] = (counts[e.status] ?? 0) + 1;
    return { ...counts, activeMeshes: activeMeshes.size, inFlight, queueLen: loadQueue.length };
  }

  return { group, setMode, getMode, getState, getStats, update, dispose };
}
