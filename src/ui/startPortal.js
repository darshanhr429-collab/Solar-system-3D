// Interactive Front-Page Space Portal & 3D Solar System Orrery Canvas.
// Allows students to immediately tilt, scroll-zoom, fly with parallax + warp streaks,
// hover planets for live NASA stats, and launch directly into space missions.

const PLANETS_ORRERY = [
  { id: 'mercury', name: 'Mercury', r: 85,  size: 3.4, speed: 1.75, color: '#cbd5e1', phase: 0.4,  fact: 'Year: 88 Earth days · Temp: −180°C to 430°C' },
  { id: 'venus',   name: 'Venus',   r: 125, size: 5.2, speed: 1.25, color: '#fbbf24', phase: 2.1,  fact: 'Hottest planet (465°C) · Spins backwards' },
  { id: 'earth',   name: 'Earth',   r: 175, size: 6.4, speed: 0.92, color: '#38bdf8', phase: 3.7,  fact: 'Our Home · High-res Maps & India fully developed.', moon: true },
  { id: 'mars',    name: 'Mars',    r: 225, size: 4.8, speed: 0.65, color: '#f87171', phase: 5.0,  fact: 'Olympus Mons (21.9 km) · Perseverance Rover' },
  { id: 'jupiter', name: 'Jupiter', r: 305, size: 13.5, speed: 0.28, color: '#f59e0b', phase: 1.1, fact: '2.5× mass of all other planets combined' },
  { id: 'saturn',  name: 'Saturn',  r: 385, size: 11.2, speed: 0.19, color: '#fde68a', phase: 4.3, fact: 'Icy ring span: 282,000 km across', rings: true },
  { id: 'uranus',  name: 'Uranus',  r: 455, size: 7.4, speed: 0.13, color: '#67e8f9', phase: 2.8,  fact: 'Tilted 98° on its side · Ice Giant' },
  { id: 'neptune', name: 'Neptune', r: 520, size: 7.2, speed: 0.09, color: '#60a5fa', phase: 5.7,  fact: 'Supersonic winds up to 2,100 km/h' },
];

const STUDENT_FACTS = [
  'Light from the Sun reaches Earth in 8 minutes 20 seconds — and Pluto in over 5 hours.',
  'Earth orbits the Sun at 107,000 km/h while our entire Solar System orbits the Milky Way at 828,000 km/h!',
  'ISRO\'s Chandrayaan-3 became humanity\'s first spacecraft to soft-land near the Lunar South Pole in 2023.',
  'Scroll all the way into Earth to stream live global Satellite, Street, Terrain & OpenStreetMap layers!',
  'One million Earths could fit inside the Sun — yet the Milky Way holds over 100 billion other stars.',
  'Saturn\'s rings are hundreds of thousands of kilometers wide, yet often thinner than a two-story house.',
];

export function initStartPortal({ onLaunch, onEnterFreeFlight, onMotion, onOpenQuiz }) {
  const startEl = document.getElementById('start');
  const canvas = document.getElementById('start-space-canvas');
  const factEl = document.getElementById('start-fact-text');
  const nextFactBtn = document.getElementById('start-fact-next');
  const quizBtn = document.getElementById('start-quiz-btn');
  if (!startEl || !canvas) return { stop() {}, enableMissions() {} };

  const ctx = canvas.getContext('2d');
  let rafId = 0;
  let running = true;
  let W = window.innerWidth;
  let H = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  // Interactive camera state controlled by student pointer, drag, scroll & keyboard
  let targetYaw = 0.28;
  let targetPitch = 0.56;
  let yaw = targetYaw;
  let pitch = targetPitch;
  let zoom = 1.05;
  let targetZoom = 1.05;
  let pointerX = 0;
  let pointerY = 0;
  let warpBoost = 0;
  let dragging = false;
  let dragLastX = 0;
  let dragLastY = 0;
  let hoveredPlanet = null;
  let keys = new Set();

  // Deep-space 3D parallax starfield + Asteroid Belt particles
  const STARS = Array.from({ length: 420 }, () => ({
    x: (Math.random() - 0.5) * 2400,
    y: (Math.random() - 0.5) * 1600,
    z: Math.random() * 1400 + 80,
    r: Math.random() * 1.6 + 0.4,
    hue: Math.random() < 0.25 ? '#9ed0ff' : Math.random() < 0.2 ? '#ffe4b8' : '#e6f0ff',
    twinkle: Math.random() * Math.PI * 2,
  }));

  const BELT_ROCKS = Array.from({ length: 240 }, () => ({
    ang: Math.random() * Math.PI * 2,
    rad: 252 + Math.random() * 26,
    yOff: (Math.random() - 0.5) * 8,
    speed: 0.35 + Math.random() * 0.14,
    alpha: 0.35 + Math.random() * 0.45,
  }));

  const TRAIL = [];
  const SHOOTING_STARS = [];

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.max(1, Math.floor(W * dpr));
    canvas.height = Math.max(1, Math.floor(H * dpr));
    canvas.style.width = `${W}px`;
    canvas.style.height = `${H}px`;
  }
  resize();

  // Fact ticker rotation
  let factIdx = 0;
  function showFact(idx) {
    factIdx = ((idx % STUDENT_FACTS.length) + STUDENT_FACTS.length) % STUDENT_FACTS.length;
    if (factEl) factEl.textContent = STUDENT_FACTS[factIdx];
  }
  showFact(0);
  nextFactBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    showFact(factIdx + 1);
  });
  quizBtn?.addEventListener('click', (e) => {
    e.stopPropagation();
    onOpenQuiz?.();
  });
  const factTimer = setInterval(() => {
    if (running) showFact(factIdx + 1);
  }, 6500);

  // Interactive movement listeners right on the front page
  const onPointerMove = (e) => {
    if (!running) return;
    const rect = canvas.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;
    pointerX = (cx / W - 0.5) * 2;
    pointerY = (cy / H - 0.5) * 2;

    if (dragging) {
      targetYaw += (e.clientX - dragLastX) * 0.006;
      targetPitch = Math.max(0.18, Math.min(1.38, targetPitch + (e.clientY - dragLastY) * 0.005));
      dragLastX = e.clientX;
      dragLastY = e.clientY;
    } else {
      // Gentle responsive parallax even without dragging
      targetYaw += (pointerX * 0.35 - (targetYaw % 0.6)) * 0.004;
    }

    TRAIL.push({ x: cx, y: cy, vx: (Math.random() - 0.5) * 0.7, vy: (Math.random() - 0.5) * 0.7, life: 1.0 });
    if (TRAIL.length > 42) TRAIL.shift();
  };

  const onMouseDown = (e) => {
    if (e.target.closest('.start-inner button, .start-inner a')) return;
    dragging = true;
    dragLastX = e.clientX;
    dragLastY = e.clientY;
    warpBoost = Math.min(1.6, warpBoost + 0.5);
  };

  const onMouseUp = () => { dragging = false; };

  const onWheel = (e) => {
    if (!running) return;
    // Only zoom background orrery when pointer is not scrolling inside a card
    const factor = e.deltaY > 0 ? 0.92 : 1.09;
    targetZoom = Math.max(0.55, Math.min(2.15, targetZoom * factor));
    warpBoost = Math.min(2.2, warpBoost + 0.35);
  };

  const onKeyDown = (e) => {
    if (!running) return;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) {
      keys.add(e.code);
      warpBoost = Math.min(1.5, warpBoost + 0.25);
    }
  };
  const onKeyUp = (e) => keys.delete(e.code);

  const onCanvasClick = (e) => {
    if (!running || !hoveredPlanet) return;
    if (e.target.closest('.start-inner button, .start-inner a')) return;
    if (hoveredPlanet.id === 'earth') onLaunch?.('india');
    else onLaunch?.(hoveredPlanet.id);
  };

  window.addEventListener('resize', resize);
  startEl.addEventListener('pointermove', onPointerMove);
  startEl.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  startEl.addEventListener('wheel', onWheel, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  startEl.addEventListener('click', onCanvasClick);

  // Wire Quick-Launch Mission Cards
  const missionBtns = startEl.querySelectorAll('.start-mission-card');
  missionBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      const targetId = btn.dataset.launchId;
      const mode = btn.dataset.launchMode;
      if (mode === 'fly') {
        onEnterFreeFlight?.();
      } else if (targetId) {
        onLaunch?.(targetId);
      }
    });
  });

  function enableMissions() {
    missionBtns.forEach((b) => { b.disabled = false; });
  }

  let tPrev = performance.now();
  let tSim = 0;

  function projectOrrery(x3, y3, z3, cx, cy, scale) {
    // Rotate around Y (yaw) and X (pitch)
    const cyaw = Math.cos(yaw), syaw = Math.sin(yaw);
    const x1 = x3 * cyaw - z3 * syaw;
    const z1 = x3 * syaw + z3 * cyaw;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const y2 = y3 * cp - z1 * sp;
    const z2 = y3 * sp + z1 * cp;
    const persp = 760 / Math.max(180, 760 + z2);
    return {
      x: cx + x1 * scale * persp,
      y: cy + y2 * scale * persp,
      depth: z2,
      p: persp,
    };
  }

  function frame(now) {
    if (!running) return;
    const dt = Math.min((now - tPrev) / 1000, 0.05);
    tPrev = now;
    tSim += dt;

    // Keyboard WASD / Arrow flight movement right on the start screen
    if (keys.has('ArrowLeft') || keys.has('KeyA')) targetYaw -= 1.4 * dt;
    if (keys.has('ArrowRight') || keys.has('KeyD')) targetYaw += 1.4 * dt;
    if (keys.has('ArrowUp') || keys.has('KeyW')) targetPitch = Math.max(0.18, targetPitch - 1.0 * dt);
    if (keys.has('ArrowDown') || keys.has('KeyS')) targetPitch = Math.min(1.38, targetPitch + 1.0 * dt);

    if (!dragging && keys.size === 0) targetYaw += 0.06 * dt;
    yaw += (targetYaw - yaw) * Math.min(1, dt * 6);
    pitch += (targetPitch - pitch) * Math.min(1, dt * 6);
    zoom += (targetZoom - zoom) * Math.min(1, dt * 6);
    warpBoost *= Math.exp(-dt * 2.5);
    const motionLevel = Math.min(1, warpBoost * 0.65 + Math.abs(targetYaw - yaw) * 1.6 + Math.abs(targetPitch - pitch) * 1.6 + Math.abs(targetZoom - zoom) * 1.8 + (dragging ? 0.5 : 0) + (keys.size > 0 ? 0.55 : 0));
    onMotion?.(dt, motionLevel);

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // Rich cosmic background nebula gradient
    const bgGrad = ctx.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, Math.max(W, H) * 0.8);
    bgGrad.addColorStop(0, '#0d2240');
    bgGrad.addColorStop(0.45, '#061124');
    bgGrad.addColorStop(1, '#02040a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle colored cosmic nebula glow drifting with cursor parallax
    const nx = W * 0.5 - pointerX * 36;
    const ny = H * 0.48 - pointerY * 26;
    const neb = ctx.createRadialGradient(nx - 160, ny - 60, 10, nx, ny, Math.min(W, H) * 0.52);
    neb.addColorStop(0, 'rgba(56, 189, 248, 0.14)');
    neb.addColorStop(0.5, 'rgba(139, 92, 246, 0.08)');
    neb.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = neb;
    ctx.fillRect(0, 0, W, H);

    // 3D Starfield flying toward viewer (accelerates smoothly when moving / dragging / scrolling!)
    const flySpeed = 95 + warpBoost * 540;
    const halfW = W * 0.5, halfH = H * 0.5;
    for (const st of STARS) {
      st.z -= flySpeed * dt;
      if (st.z < 40) {
        st.z = 1450;
        st.x = (Math.random() - 0.5) * 2400;
        st.y = (Math.random() - 0.5) * 1600;
      }
      const pPrev = 420 / (st.z + flySpeed * 0.045);
      const pNow = 420 / st.z;
      const sx = halfW + (st.x - pointerX * 140) * pNow;
      const sy = halfH + (st.y - pointerY * 95) * pNow;
      if (sx < -20 || sx > W + 20 || sy < -20 || sy > H + 20) continue;

      const alpha = Math.min(1, (1450 - st.z) / 500) * (0.65 + 0.35 * Math.sin(tSim * 2.2 + st.twinkle));
      if (warpBoost > 0.18) {
        const px = halfW + (st.x - pointerX * 140) * pPrev;
        const py = halfH + (st.y - pointerY * 95) * pPrev;
        ctx.strokeStyle = st.hue;
        ctx.globalAlpha = alpha * 0.75;
        ctx.lineWidth = st.r * 1.1;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      } else {
        ctx.fillStyle = st.hue;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(sx, sy, st.r * (0.6 + pNow * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;

    // Occasional ambient shooting star
    if (Math.random() < 0.015 && SHOOTING_STARS.length < 3) {
      SHOOTING_STARS.push({
        x: Math.random() * W, y: Math.random() * H * 0.5,
        vx: (Math.random() > 0.5 ? 1 : -1) * (320 + Math.random() * 240),
        vy: 140 + Math.random() * 140,
        life: 1.0,
      });
    }
    for (let i = SHOOTING_STARS.length - 1; i >= 0; i--) {
      const m = SHOOTING_STARS[i];
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      m.life -= dt * 1.4;
      if (m.life <= 0) { SHOOTING_STARS.splice(i, 1); continue; }
      const g = ctx.createLinearGradient(m.x, m.y, m.x - m.vx * 0.09, m.y - m.vy * 0.09);
      g.addColorStop(0, `rgba(224, 242, 254, ${m.life})`);
      g.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      ctx.lineTo(m.x - m.vx * 0.09, m.y - m.vy * 0.09);
      ctx.stroke();
    }

    // Interactive 3D Solar System Orrery spanning wide across the whole screen around the glass portal
    const orreryScale = (Math.max(W, H) / 1180) * zoom;
    const ocx = halfW - pointerX * 36;
    const ocy = halfH - pointerY * 22;

    // Draw planet orbit ellipses + Asteroid Belt
    for (const pl of PLANETS_ORRERY) {
      ctx.beginPath();
      const segs = 80;
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        const pt = projectOrrery(Math.cos(a) * pl.r, 0, Math.sin(a) * pl.r, ocx, ocy, orreryScale);
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.strokeStyle = hoveredPlanet?.id === pl.id ? 'rgba(125, 211, 252, 0.72)' : 'rgba(148, 197, 255, 0.24)';
      ctx.lineWidth = hoveredPlanet?.id === pl.id ? 1.8 : 1.1;
      ctx.stroke();
    }

    for (const rk of BELT_ROCKS) {
      const a = rk.ang + tSim * rk.speed * 0.12;
      const pt = projectOrrery(Math.cos(a) * rk.rad, rk.yOff, Math.sin(a) * rk.rad, ocx, ocy, orreryScale);
      ctx.fillStyle = `rgba(210, 195, 175, ${rk.alpha * 0.7})`;
      ctx.fillRect(pt.x, pt.y, 1.5, 1.5);
    }

    // Collect Sun & Planets sorted back-to-front by 3D depth
    const drawList = [{ kind: 'sun', pt: projectOrrery(0, 0, 0, ocx, ocy, orreryScale) }];
    const pCursorX = (pointerX * 0.5 + 0.5) * W;
    const pCursorY = (pointerY * 0.5 + 0.5) * H;
    let nextHovered = null;

    for (const pl of PLANETS_ORRERY) {
      const ang = pl.phase + tSim * pl.speed * 0.35;
      const wx = Math.cos(ang) * pl.r;
      const wz = Math.sin(ang) * pl.r;
      const pt = projectOrrery(wx, 0, wz, ocx, ocy, orreryScale);
      const radPx = Math.max(2.2, pl.size * orreryScale * pt.p);
      if (Math.hypot(pt.x - pCursorX, pt.y - pCursorY) < radPx + 14) {
        nextHovered = { ...pl, pt, radPx };
      }
      drawList.push({ kind: 'planet', pl, wx, wz, pt, radPx });
    }
    hoveredPlanet = nextHovered;
    drawList.sort((a, b) => b.pt.depth - a.pt.depth);

    for (const item of drawList) {
      if (item.kind === 'sun') {
        const sunR = 16 * orreryScale * item.pt.p;
        const glow = ctx.createRadialGradient(item.pt.x, item.pt.y, sunR * 0.2, item.pt.x, item.pt.y, sunR * 3.2);
        glow.addColorStop(0, 'rgba(255, 245, 205, 0.98)');
        glow.addColorStop(0.3, 'rgba(253, 186, 116, 0.65)');
        glow.addColorStop(0.65, 'rgba(249, 115, 22, 0.16)');
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(item.pt.x, item.pt.y, sunR * 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const { pl, wx, wz, pt, radPx } = item;
        if (pl.rings) {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(-0.22);
          ctx.scale(1, 0.35);
          ctx.strokeStyle = 'rgba(235, 215, 175, 0.62)';
          ctx.lineWidth = Math.max(2, radPx * 0.45);
          ctx.beginPath();
          ctx.arc(0, 0, radPx * 1.95, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        // Subtle glow halo behind planet
        const pg = ctx.createRadialGradient(pt.x - radPx * 0.3, pt.y - radPx * 0.3, 0, pt.x, pt.y, radPx * 1.5);
        pg.addColorStop(0, pl.color);
        pg.addColorStop(0.75, pl.color);
        pg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, radPx, 0, Math.PI * 2);
        ctx.fill();

        if (pl.moon) {
          const mang = tSim * 2.2;
          const mpt = projectOrrery(wx + Math.cos(mang) * 11, 0, wz + Math.sin(mang) * 11, ocx, ocy, orreryScale);
          ctx.fillStyle = '#d1d5db';
          ctx.beginPath();
          ctx.arc(mpt.x, mpt.y, Math.max(1.4, radPx * 0.34), 0, Math.PI * 2);
          ctx.fill();
        }

        // Show subtle floating planet name if zoomed or hovered
        if (hoveredPlanet?.id === pl.id || zoom > 1.25) {
          ctx.fillStyle = hoveredPlanet?.id === pl.id ? '#fef08a' : 'rgba(203, 213, 225, 0.72)';
          ctx.font = hoveredPlanet?.id === pl.id ? '600 12px system-ui, sans-serif' : '11px system-ui, sans-serif';
          ctx.fillText(pl.name, pt.x + radPx + 6, pt.y + 4);
        }
      }
    }

    // Comet cursor trail
    for (let i = TRAIL.length - 1; i >= 0; i--) {
      const tr = TRAIL[i];
      tr.x += tr.vx;
      tr.y += tr.vy;
      tr.life -= dt * 2.6;
      if (tr.life <= 0) { TRAIL.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(125, 211, 252, ${tr.life * 0.45})`;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 1.5 + tr.life * 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating tooltip when student hovers any orbiting planet in the background
    if (hoveredPlanet) {
      const { name, fact, pt, radPx } = hoveredPlanet;
      const boxW = Math.max(190, ctx.measureText(fact).width + 24);
      const bx = Math.min(W - boxW - 12, Math.max(12, pt.x + radPx + 12));
      const by = Math.max(16, pt.y - 34);
      ctx.fillStyle = 'rgba(8, 16, 32, 0.86)';
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, boxW, 44, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.fillText(`${name} (Click to fly there)`, bx + 10, by + 17);
      ctx.fillStyle = '#93c5fd';
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(fact, bx + 10, by + 34);
    }

    rafId = requestAnimationFrame(frame);
  }

  rafId = requestAnimationFrame(frame);

  function stop() {
    running = false;
    cancelAnimationFrame(rafId);
    clearInterval(factTimer);
    window.removeEventListener('resize', resize);
    startEl.removeEventListener('pointermove', onPointerMove);
    startEl.removeEventListener('mousedown', onMouseDown);
    window.removeEventListener('mouseup', onMouseUp);
    startEl.removeEventListener('wheel', onWheel);
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    startEl.removeEventListener('click', onCanvasClick);
  }

  return { stop, enableMissions };
}
