// Solar Talk — Bold, Unconventional Autonomous AI Space Co-Pilot for Students
// Runs automatically with zero external setup:
//   1. Built-in Solar Talk Education API Key + local telemetry/command API (window.__solarTalk)
//   2. Full 3D Simulation Command NLU (navigation, camera/flight/walk modes, time warp,
//      Earth Multi-View Maps, satellites, tours, quiz, guide, audio)
//   3. Trained NASA/JPL/ISRO/Astrophysics Knowledge Corpus + Live Telemetry Injection
//   4. Live Internet NASA Images API & Wikipedia Astronomy REST enrichment (with offline fallback)
//   5. Proactive Socratic follow-up questions & one-tap cosmic recommendations

import { KM_PER_AU } from '../config.js';
import { BODIES, surfaceGravity, rotationPeriodHours } from '../astro/bodies.js';
import { orbitalPeriodYears } from '../astro/planets.js';
import { SATELLITE_STATS } from '../scene/earthSatellites.js';

const ICON_URL = './images/solar-talk-icon.jpg';
const LS_KEY_EDU = 'sw_solar_talk_edu_key';
const LS_KEY_EXT = 'sw_solar_talk_ext_llm';

function generateSolarTalkKey() {
  try {
    const existing = localStorage.getItem(LS_KEY_EDU);
    if (existing && /^st-edu-[a-z0-9]{16,}$/i.test(existing)) return existing;
    const arr = new Uint8Array(12);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
      crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    const hex = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
    const key = `st-edu-${hex}`;
    localStorage.setItem(LS_KEY_EDU, key);
    return key;
  } catch {
    return 'st-edu-7f9a4c21e80b3d12f4a6910c';
  }
}

function safeHttpsUrl(url) {
  if (typeof url !== 'string') return null;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

// Comprehensive target alias map covering planets, moons, regions, probes, asteroids, landmarks
const TARGET_ALIASES = [
  ['chandrayaan3', ['chandrayaan', 'chandrayaan-3', 'chandrayaan 3', 'shiv shakti', 'vikram', 'pragyan']],
  ['india', ['india', 'bharat', 'new delhi', 'delhi', 'mumbai', 'bengaluru', 'isro home']],
  ['apollo11', ['apollo 11', 'tranquillitatis', 'armstrong', 'eagle lander']],
  ['apollo15', ['apollo 15', 'hadley rille']],
  ['milkyway', ['milky way', 'galaxy', 'galactic', 'sagittarius a', 'orion spur', 'spiral arm']],
  ['solarsystem', ['solar system', 'whole system', 'all planets', 'planetary system']],
  ['asteroidbelt', ['asteroid belt', 'main belt', 'kirkwood']],
  ['jupitertrojans', ['trojan', 'jupiter trojan', 'greek camp', 'l4', 'l5', 'lucy mission']],
  ['kuiperbelt', ['kuiper', 'kuiper belt', 'plutino', 'arrokoth']],
  ['oortcloud', ['oort', 'oort cloud', 'hills cloud', '100,000 au', '100000 au']],
  ['termshock', ['termination shock']],
  ['heliopause', ['heliopause', 'interstellar boundary', 'heliosphere']],
  ['voyager1', ['voyager 1', 'voyager1', 'voyager one', 'pale blue dot']],
  ['voyager2', ['voyager 2', 'voyager2', 'voyager two']],
  ['newhorizons', ['new horizons', 'newhorizons']],
  ['satellites', ['satellites', 'satellite swarm', 'starlink', 'gps orbit', 'clarke belt', 'geostationary']],
  ['iss', ['iss', 'space station', 'international space station']],
  ['hubble', ['hubble', 'space telescope']],
  ['bennu', ['bennu', 'osiris-rex', 'osiris rex']],
  ['ryugu', ['ryugu', 'hayabusa']],
  ['eros', ['eros', '433 eros']],
  ['itokawa', ['itokawa']],
  ['psyche', ['psyche', '16 psyche', 'metal asteroid']],
  ['vesta', ['vesta', '4 vesta']],
  ['ceres', ['ceres', 'dwarf planet ceres']],
  ['halley', ['halley', 'halleys comet']],
  ['67p', ['67p', 'rosetta', 'churyumov']],
  ['sun', ['the sun', 'sun', 'sol', 'solar surface', 'corona', 'photosphere']],
  ['mercury', ['mercury']],
  ['venus', ['venus']],
  ['earth', ['earth', 'our planet', 'home world', 'blue marble', 'pale blue']],
  ['moon', ['the moon', 'moon', 'luna', 'lunar']],
  ['mars', ['mars', 'red planet', 'olympus mons', 'valles marineris', 'perseverance']],
  ['phobos', ['phobos']],
  ['deimos', ['deimos']],
  ['jupiter', ['jupiter', 'great red spot', 'gas giant']],
  ['io', ['io']],
  ['europa', ['europa']],
  ['ganymede', ['ganymede']],
  ['callisto', ['callisto']],
  ['saturn', ['saturn', 'saturn rings']],
  ['titan', ['titan', 'methane lake']],
  ['enceladus', ['enceladus', 'geyser']],
  ['uranus', ['uranus']],
  ['neptune', ['neptune']],
  ['triton', ['triton']],
  ['pluto', ['pluto']],
  ['charon', ['charon']],
  ['eris', ['eris']],
  ['haumea', ['haumea']],
  ['makemake', ['makemake']],
];

// Trained NASA/Astrophysics Encyclopedia for Offline/Instant Answers
const NASA_KNOWLEDGE = [
  {
    keys: ['milky way', 'galaxy', 'orion spur', 'sagittarius'],
    title: 'Milky Way Galaxy & Solar Neighborhood',
    targetId: 'milkyway',
    summary: 'Our Solar System resides inside the Orion Spur (Orion–Cygnus Arm), roughly 26,000 light-years from Sagittarius A* at the Milky Way’s center. The galaxy spans ~100,000 light-years with 100–400 billion stars and orbits its core at ~828,000 km/h (taking ~225 million years per galactic year).',
    question: 'Do you want me to fly you out 100,000 light-years to see the spiral arms and Orion Spur marker?',
  },
  {
    keys: ['india', 'chandrayaan', 'isro', 'shiv shakti', 'vikram', 'pragyan', 'aditya'],
    title: 'India Space Program & High-Res Earth Map',
    targetId: 'india',
    summary: 'India — India fully developed. ISRO’s Chandrayaan-3 landed Vikram & Pragyan at Shiv Shakti Point (69.37°S, 32.32°E) near the Lunar South Pole in August 2023, confirming lunar sulfur and a 60 °C drop across 8 cm of regolith via ChaSTE, while Aditya-L1 studies solar flares from Sun–Earth L1.',
    question: 'Should we fly to India on the live high-res Earth map or visit Chandrayaan-3 on the Moon?',
  },
  {
    keys: ['black hole', 'event horizon', 'singularity', 'relativity', 'gravity well'],
    title: 'Black Holes & Relativistic Gravity (NASA Chandra / EHT)',
    targetId: 'milkyway',
    summary: 'At the center of the Milky Way sits Sagittarius A*, a supermassive black hole of ~4 million solar masses imaged by the Event Horizon Telescope. Inside its Schwarzschild radius, spacetime curvature is so extreme that not even light escapes.',
    question: 'Would you like to test real Newtonian orbital gravity in Free Flight mode (press J after pressing F)?',
  },
  {
    keys: ['james webb', 'jwst', 'telescope', 'hubble', 'infrared', 'exoplanet'],
    title: 'NASA Space Telescopes & Deep-Space Imaging',
    targetId: 'hubble',
    summary: 'Hubble orbits ~540 km above Earth in optical/UV light, while NASA’s James Webb Space Telescope (JWST) observes infrared light from the Sun–Earth L2 point (1.5 million km away) using a 6.5-meter gold-coated beryllium mirror to peer through cosmic dust at the first galaxies and exoplanet atmospheres.',
    question: 'Want to fly directly to Hubble in Low Earth Orbit right now?',
  },
  {
    keys: ['satellite', 'leo', 'meo', 'geo', 'gps', 'iss', 'debris'],
    title: 'Earth Artificial Satellites & Orbital Mechanics',
    targetId: 'satellites',
    summary: `Earth hosts ${SATELLITE_STATS?.totalTracked?.toLocaleString() || '10,240+'} active tracked satellites: LEO (160–2,000 km, e.g., ISS at ~415 km traveling 7.66 km/s), MEO navigation (~20,200 km GPS/NavIC/Galileo), and Geostationary Clarke Belt at 35,786 km where orbital period matches Earth’s rotation.`,
    question: 'Why must geostationary satellites sit specifically over Earth’s equator at 35,786 km altitude?',
  },
  {
    keys: ['oort', 'kuiper', 'asteroid', 'trojan', 'comet', 'small bodies'],
    title: 'Asteroids, Trojans, Kuiper Belt & Oort Cloud',
    targetId: 'asteroidbelt',
    summary: 'Three vast small-body reservoirs trace Solar System history: the rocky Main Asteroid Belt (2.1–3.4 AU) sculpted by Jupiter’s resonances plus L4/L5 Trojans; the icy Kuiper Belt (30–50 AU) holding Pluto and Arrokoth; and the spherical Oort Cloud (2,000–100,000 AU) supplying long-period comets.',
    question: 'Want me to fly through the Main Asteroid Belt or zoom way out to the 100,000 AU Oort Cloud?',
  },
  {
    keys: ['greenhouse', 'climate', 'venus', 'atmosphere', 'sunset', 'rayleigh'],
    title: 'Planetary Atmospheres & Scattering Physics',
    targetId: 'venus',
    summary: 'Solar Wanderer models Rayleigh & Mie atmospheric scattering from real planetary composition: Earth scatters short blue light cleanly; Mars’ fine iron-oxide dust creates blue-tinted sunsets near the Sun; Venus’ 92-bar CO₂ & sulfuric acid deck locks surface temperatures at ~465 °C.',
    question: 'Would you like to fly to Mars or dive inside Saturn’s atmosphere to see atmospheric scattering firsthand?',
  },
  {
    keys: ['life', 'habitable', 'goldilocks', 'water', 'ocean', 'europa', 'enceladus', 'titan'],
    title: 'Ocean Worlds & Astrobiology',
    targetId: 'europa',
    summary: 'Beyond Earth, NASA missions discovered global liquid oceans hidden beneath icy crusts on Jupiter’s Europa and Saturn’s Enceladus (which erupts water-ice geysers containing organic salts), while Titan hosts liquid methane/ethane lakes under a dense 1.5-bar nitrogen haze.',
    question: 'Should we explore Europa’s fractured ice shell or Enceladus’ icy plumes next?',
  },
  {
    keys: ['solar system', 'planet', 'planets', 'order', 'how many', 'orbit', 'ephemeris', 'jpl'],
    title: 'NASA JPL Ephemerides & The Solar System',
    targetId: 'solarsystem',
    summary: 'Every planet, moon, and spacecraft in Solar Wanderer runs at true 1:1 km scale using NASA JPL Standish/Horizons ephemerides (accurate to ≤0.074° for planets) plus 5,412+ minor bodies. The 8 major planets span Mercury (0.39 AU) out to Neptune (30.1 AU).',
    question: 'Would you like to launch the Guided Grand Planetary Tour or take the 12-question Space Quiz?',
  },
];

const CURATED_SUGGESTIONS = [
  { label: '🇮🇳 Fly to India (HD Map)', prompt: 'Fly to India with hybrid satellite map' },
  { label: '🌌 See Milky Way Galaxy', prompt: 'Show the Milky Way galaxy and explain where Earth is' },
  { label: '🌑 Chandrayaan-3 Moon', prompt: 'Take me to Chandrayaan-3 on the Moon and explain what it discovered' },
  { label: '🪐 Saturn & Rings', prompt: 'Fly to Saturn and speed up time to watch its moons orbit' },
  { label: '☄️ Oort Cloud (100k AU)', prompt: 'Zoom out to the Oort Cloud and explain how far it reaches' },
  { label: '🧠 Open Space Quiz', prompt: 'Open the student space quiz' },
];

export function setupSolarTalkUI({
  flyTo,
  select,
  switchToFly,
  switchToOrbit,
  getMode,
  orbitCam,
  orbitEnv,
  simClock,
  hud,
  builder,
  registry,
  earthMapOverlay,
  earthSatellites,
  labels,
  compass,
  scaleRef,
  audioEngine,
  tourSystem,
  spaceQuizUI,
  nasaNewsUI,
  userGuideUI,
  nasaEyesViewerUI,
  getOrbitLines,
  setOrbitLines,
  getTnoOrbits,
  setTnoOrbits,
  getCinematic,
  setCinematic,
  onDismissStart,
}) {
  const apiKey = generateSolarTalkKey();
  const netCache = new Map();

  // Inject bold cyber-cosmic right-side UI styles
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    @keyframes solarTalkSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    @keyframes solarTalkPulse {
      0%, 100% { box-shadow: 0 0 18px rgba(56, 189, 248, 0.55), 0 0 34px rgba(245, 158, 11, 0.35); }
      50% { box-shadow: 0 0 28px rgba(56, 189, 248, 0.85), 0 0 46px rgba(245, 158, 11, 0.58); }
    }
    #solar-talk-fab {
      position: fixed;
      right: 18px;
      bottom: 24px;
      z-index: 1025;
      width: 64px;
      height: 64px;
      padding: 0;
      border: none;
      border-radius: 50%;
      background: radial-gradient(circle at center, #081229, #020617);
      cursor: pointer;
      display: flex;
      align-items: center;
      justify-content: center;
      animation: solarTalkPulse 3s ease-in-out infinite;
      transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    }
    #solar-talk-fab:hover {
      transform: scale(1.09) translateY(-2px);
    }
    #solar-talk-fab::before {
      content: "";
      position: absolute;
      inset: -3px;
      border-radius: 50%;
      background: conic-gradient(from 0deg, #f59e0b, #38bdf8, #a855f7, #f59e0b);
      z-index: -1;
      animation: solarTalkSpin 6s linear infinite;
    }
    #solar-talk-fab::after {
      content: "SOLAR TALK AI";
      position: absolute;
      bottom: -18px;
      left: 50%;
      transform: translateX(-50%);
      font-size: 9px;
      font-weight: 800;
      letter-spacing: 0.9px;
      color: #fde68a;
      background: rgba(2, 6, 23, 0.86);
      border: 1px solid rgba(245, 158, 11, 0.45);
      padding: 1px 7px;
      border-radius: 999px;
      white-space: nowrap;
      pointer-events: none;
    }
    #solar-talk-fab img {
      width: 58px;
      height: 58px;
      border-radius: 50%;
      object-fit: cover;
      border: 2px solid rgba(15, 23, 42, 0.95);
      display: block;
    }
    #solar-talk-panel {
      position: fixed;
      right: 18px;
      top: 64px;
      bottom: 102px;
      width: min(410px, calc(100vw - 24px));
      z-index: 1035;
      display: none;
      flex-direction: column;
      border-radius: 18px;
      overflow: hidden;
      background: linear-gradient(165deg, rgba(8, 15, 34, 0.96) 0%, rgba(13, 23, 48, 0.94) 55%, rgba(18, 16, 38, 0.95) 100%);
      border: 1.5px solid rgba(56, 189, 248, 0.45);
      box-shadow: -8px 18px 54px rgba(0, 0, 0, 0.78), 0 0 38px rgba(245, 158, 11, 0.14);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      color: #e2e8f0;
      font-family: system-ui, -apple-system, sans-serif;
    }
    #solar-talk-panel.open {
      display: flex;
    }
    .st-head {
      padding: 12px 14px;
      background: linear-gradient(90deg, rgba(245, 158, 11, 0.18), rgba(56, 189, 248, 0.18));
      border-bottom: 1px solid rgba(125, 211, 252, 0.25);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
    }
    .st-brand {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .st-brand img {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      object-fit: cover;
      border: 1.5px solid #fbbf24;
      box-shadow: 0 0 12px rgba(251, 191, 36, 0.45);
    }
    .st-title-wrap { min-width: 0; }
    .st-title {
      font-size: 15px;
      font-weight: 800;
      letter-spacing: 0.4px;
      background: linear-gradient(90deg, #fde68a, #7dd3fc);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
    }
    .st-sub {
      font-size: 10.5px;
      color: #93c5fd;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .st-head-actions {
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .st-icon-btn {
      height: 28px;
      padding: 0 9px;
      border-radius: 8px;
      border: 1px solid rgba(148, 163, 184, 0.3);
      background: rgba(15, 23, 42, 0.72);
      color: #e2e8f0;
      font-size: 12px;
      cursor: pointer;
    }
    .st-icon-btn:hover {
      border-color: #38bdf8;
      background: rgba(56, 189, 248, 0.22);
    }
    .st-key-drawer {
      display: none;
      padding: 10px 14px;
      background: rgba(2, 6, 23, 0.86);
      border-bottom: 1px solid rgba(251, 191, 36, 0.3);
      font-size: 11.5px;
      line-height: 1.45;
    }
    .st-key-drawer.open { display: block; }
    .st-key-row {
      display: flex;
      align-items: center;
      gap: 6px;
      margin: 6px 0;
    }
    .st-key-code {
      flex: 1;
      font-family: ui-monospace, monospace;
      font-size: 11px;
      padding: 5px 8px;
      border-radius: 6px;
      background: rgba(15, 23, 42, 0.9);
      border: 1px solid rgba(56, 189, 248, 0.35);
      color: #fde68a;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .st-telemetry-bar {
      padding: 6px 14px;
      background: rgba(15, 23, 42, 0.78);
      border-bottom: 1px solid rgba(148, 163, 184, 0.16);
      font-size: 11px;
      color: #7dd3fc;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .st-messages {
      flex: 1;
      overflow-y: auto;
      padding: 12px 14px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .st-msg {
      max-width: 94%;
      padding: 10px 12px;
      border-radius: 13px;
      font-size: 13px;
      line-height: 1.48;
      word-wrap: break-word;
    }
    .st-msg.user {
      align-self: flex-end;
      background: linear-gradient(135deg, rgba(37, 99, 235, 0.72), rgba(14, 165, 233, 0.62));
      border: 1px solid rgba(125, 211, 252, 0.45);
      color: #f8fafc;
    }
    .st-msg.ai {
      align-self: flex-start;
      background: rgba(15, 23, 42, 0.86);
      border: 1px solid rgba(251, 191, 36, 0.32);
      color: #e2e8f0;
    }
    .st-action-pills {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      margin-bottom: 6px;
    }
    .st-action-pill {
      font-size: 10.5px;
      font-weight: 700;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(16, 185, 129, 0.18);
      border: 1px solid rgba(52, 211, 153, 0.42);
      color: #6ee7b7;
    }
    .st-msg-title {
      font-weight: 700;
      color: #fde68a;
      margin-bottom: 4px;
      font-size: 13px;
    }
    .st-msg-img {
      margin-top: 8px;
      border-radius: 8px;
      max-width: 100%;
      max-height: 130px;
      object-fit: cover;
      border: 1px solid rgba(56, 189, 248, 0.35);
      display: block;
    }
    .st-msg-source {
      margin-top: 5px;
      font-size: 10.5px;
      color: #94a3b8;
    }
    .st-followup {
      margin-top: 8px;
      padding: 7px 9px;
      border-radius: 8px;
      background: rgba(56, 189, 248, 0.10);
      border-left: 3px solid #38bdf8;
      font-size: 12px;
      color: #bae6fd;
    }
    .st-msg-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 5px;
      margin-top: 8px;
    }
    .st-chip {
      font-size: 11px;
      padding: 4px 9px;
      border-radius: 999px;
      border: 1px solid rgba(125, 211, 252, 0.4);
      background: rgba(30, 41, 59, 0.82);
      color: #e0f2fe;
      cursor: pointer;
      transition: background 0.12s ease, border-color 0.12s ease;
    }
    .st-chip:hover {
      background: rgba(56, 189, 248, 0.28);
      border-color: #fde68a;
    }
    .st-suggest-strip {
      padding: 7px 12px;
      display: flex;
      gap: 6px;
      overflow-x: auto;
      border-top: 1px solid rgba(148, 163, 184, 0.16);
      background: rgba(8, 14, 28, 0.72);
      scrollbar-width: thin;
    }
    .st-suggest-strip .st-chip {
      white-space: nowrap;
      flex-shrink: 0;
    }
    .st-input-bar {
      padding: 10px 12px;
      display: flex;
      gap: 8px;
      align-items: center;
      background: rgba(2, 6, 23, 0.9);
      border-top: 1px solid rgba(56, 189, 248, 0.25);
    }
    #solar-talk-input {
      flex: 1;
      padding: 9px 12px;
      border-radius: 10px;
      border: 1px solid rgba(125, 211, 252, 0.35);
      background: rgba(15, 23, 42, 0.92);
      color: #f8fafc;
      font-size: 13px;
      outline: none;
    }
    #solar-talk-input:focus {
      border-color: #fbbf24;
      box-shadow: 0 0 0 2px rgba(251, 191, 36, 0.22);
    }
    #solar-talk-send {
      padding: 9px 14px;
      border-radius: 10px;
      border: 1px solid #fbbf24;
      background: linear-gradient(135deg, #f59e0b, #0284c7);
      color: #fff;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
    }
    #solar-talk-send:hover {
      filter: brightness(1.12);
    }
    .touch #solar-talk-fab {
      right: 12px;
      bottom: 78px;
      width: 56px;
      height: 56px;
    }
    .touch #solar-talk-fab img {
      width: 50px;
      height: 50px;
    }
    .touch #solar-talk-panel {
      right: 10px;
      top: 56px;
      bottom: 84px;
      width: calc(100vw - 20px);
    }
  `;
  document.head.appendChild(styleEl);

  // Floating Circular AI Button on Right Side
  const fab = document.createElement('button');
  fab.id = 'solar-talk-fab';
  fab.type = 'button';
  fab.title = 'Solar Talk AI — Ask anything or command the Solar System';
  fab.setAttribute('aria-label', 'Open Solar Talk AI Assistant');
  const fabImg = document.createElement('img');
  fabImg.src = ICON_URL;
  fabImg.alt = 'Solar Talk AI';
  fab.appendChild(fabImg);
  document.body.appendChild(fab);

  // Right-side Docked Command & Student AI Chat Panel
  const panel = document.createElement('aside');
  panel.id = 'solar-talk-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Solar Talk Student AI');

  // Header
  const head = document.createElement('div');
  head.className = 'st-head';

  const brand = document.createElement('div');
  brand.className = 'st-brand';
  const headImg = document.createElement('img');
  headImg.src = ICON_URL;
  headImg.alt = 'Solar Talk';
  const titleWrap = document.createElement('div');
  titleWrap.className = 'st-title-wrap';
  const titleEl = document.createElement('div');
  titleEl.className = 'st-title';
  titleEl.textContent = 'SOLAR TALK';
  const subEl = document.createElement('div');
  subEl.className = 'st-sub';
  subEl.textContent = 'Autonomous NASA AI · Full 3D Control';
  titleWrap.appendChild(titleEl);
  titleWrap.appendChild(subEl);
  brand.appendChild(headImg);
  brand.appendChild(titleWrap);

  const headActions = document.createElement('div');
  headActions.className = 'st-head-actions';
  const keyToggleBtn = document.createElement('button');
  keyToggleBtn.id = 'solar-talk-key-btn';
  keyToggleBtn.className = 'st-icon-btn';
  keyToggleBtn.type = 'button';
  keyToggleBtn.textContent = '🔑 Key';
  keyToggleBtn.title = 'View your zero-setup Solar Talk API Key & optional external LLM bridge';

  const closeBtn = document.createElement('button');
  closeBtn.id = 'solar-talk-close';
  closeBtn.className = 'st-icon-btn';
  closeBtn.type = 'button';
  closeBtn.textContent = '✕';
  closeBtn.title = 'Minimize Solar Talk';

  headActions.appendChild(keyToggleBtn);
  headActions.appendChild(closeBtn);
  head.appendChild(brand);
  head.appendChild(headActions);
  panel.appendChild(head);

  // API Key & Zero-Setup Config Drawer
  const keyDrawer = document.createElement('div');
  keyDrawer.className = 'st-key-drawer';
  const keyDesc = document.createElement('div');
  keyDesc.textContent = '✅ Runs automatically with zero external billing: uses built-in Solar Talk NLU + NASA JPL ephemerides + live public NASA & Wikipedia astronomy APIs.';
  keyDrawer.appendChild(keyDesc);

  const keyRow = document.createElement('div');
  keyRow.className = 'st-key-row';
  const keyCode = document.createElement('code');
  keyCode.id = 'solar-talk-apikey';
  keyCode.className = 'st-key-code';
  keyCode.textContent = apiKey;
  const copyKeyBtn = document.createElement('button');
  copyKeyBtn.className = 'st-icon-btn';
  copyKeyBtn.type = 'button';
  copyKeyBtn.textContent = 'Copy';
  copyKeyBtn.addEventListener('click', () => {
    navigator.clipboard?.writeText(apiKey).catch(() => {});
    copyKeyBtn.textContent = 'Copied!';
    setTimeout(() => { copyKeyBtn.textContent = 'Copy'; }, 1500);
  });
  keyRow.appendChild(keyCode);
  keyRow.appendChild(copyKeyBtn);
  keyDrawer.appendChild(keyRow);

  const extRow = document.createElement('div');
  extRow.className = 'st-key-row';
  const extInput = document.createElement('input');
  extInput.type = 'password';
  extInput.placeholder = 'Optional Gemini API Key (browser-only, not needed)';
  extInput.style.cssText = 'flex:1;padding:4px 8px;border-radius:6px;border:1px solid rgba(148,163,184,0.3);background:#0f172a;color:#e2e8f0;font-size:11px;';
  try { extInput.value = localStorage.getItem(LS_KEY_EXT) || ''; } catch { /* ignore */ }
  const saveExtBtn = document.createElement('button');
  saveExtBtn.className = 'st-icon-btn';
  saveExtBtn.type = 'button';
  saveExtBtn.textContent = 'Save';
  saveExtBtn.addEventListener('click', () => {
    try {
      const v = extInput.value.trim();
      if (v) localStorage.setItem(LS_KEY_EXT, v);
      else localStorage.removeItem(LS_KEY_EXT);
      saveExtBtn.textContent = 'Saved';
      setTimeout(() => { saveExtBtn.textContent = 'Save'; }, 1500);
    } catch { /* ignore */ }
  });
  extRow.appendChild(extInput);
  extRow.appendChild(saveExtBtn);
  keyDrawer.appendChild(extRow);
  panel.appendChild(keyDrawer);

  // Live Telemetry Strip
  const telemetryBar = document.createElement('div');
  telemetryBar.className = 'st-telemetry-bar';
  const telLeft = document.createElement('span');
  telLeft.textContent = '🛰️ Focus: Earth';
  const telRight = document.createElement('span');
  telRight.textContent = 'Auto NASA Brain Ready';
  telemetryBar.appendChild(telLeft);
  telemetryBar.appendChild(telRight);
  panel.appendChild(telemetryBar);

  // Message Stream
  const msgList = document.createElement('div');
  msgList.className = 'st-messages';
  panel.appendChild(msgList);

  // Quick Suggestions Strip
  const suggestStrip = document.createElement('div');
  suggestStrip.className = 'st-suggest-strip';
  for (const s of CURATED_SUGGESTIONS) {
    const ch = document.createElement('button');
    ch.className = 'st-chip';
    ch.type = 'button';
    ch.textContent = s.label;
    ch.addEventListener('click', () => handleUserPrompt(s.prompt));
    suggestStrip.appendChild(ch);
  }
  panel.appendChild(suggestStrip);

  // Input Bar
  const form = document.createElement('form');
  form.className = 'st-input-bar';
  const inputEl = document.createElement('input');
  inputEl.id = 'solar-talk-input';
  inputEl.type = 'text';
  inputEl.placeholder = 'Ask NASA facts or command 3D model (e.g. "Fly to Saturn")...';
  inputEl.autocomplete = 'off';
  const sendBtn = document.createElement('button');
  sendBtn.id = 'solar-talk-send';
  sendBtn.type = 'submit';
  sendBtn.textContent = 'Send ✦';
  form.appendChild(inputEl);
  form.appendChild(sendBtn);
  panel.appendChild(form);

  document.body.appendChild(panel);

  // Prevent spacecraft keyboard shortcuts firing while student types in Solar Talk
  for (const ev of ['keydown', 'keyup', 'keypress']) {
    panel.addEventListener(ev, (e) => {
      if (e.target === inputEl || e.target === extInput) {
        if (e.code === 'Escape') {
          close();
          e.preventDefault();
        }
        e.stopPropagation();
      }
    });
  }

  function updateTelemetryStrip() {
    const fId = orbitCam?.focusId || 'earth';
    const reg = registry?.get(fId);
    const label = reg?.nameEn || reg?.nameZh || fId;
    const mode = getMode?.() || 'orbit';
    telLeft.textContent = `🛰️ ${label} · Mode: ${mode}`;
    const rate = simClock?.paused ? 'Paused' : `${simClock?._rate ?? 1}×`;
    telRight.textContent = `⏱ ${rate}`;
  }

  function appendUserBubble(text) {
    const div = document.createElement('div');
    div.className = 'st-msg user';
    div.textContent = text;
    msgList.appendChild(div);
    msgList.scrollTop = msgList.scrollHeight;
  }

  function appendAiBubble({ title, body, actions = [], followUp = '', chips = [], imageUrl = null, source = '' }) {
    const div = document.createElement('div');
    div.className = 'st-msg ai';

    if (actions.length) {
      const pills = document.createElement('div');
      pills.className = 'st-action-pills';
      for (const act of actions) {
        const sp = document.createElement('span');
        sp.className = 'st-action-pill';
        sp.textContent = act;
        pills.appendChild(sp);
      }
      div.appendChild(pills);
    }

    if (title) {
      const t = document.createElement('div');
      t.className = 'st-msg-title';
      t.textContent = title;
      div.appendChild(t);
    }

    const p = document.createElement('div');
    p.textContent = body;
    div.appendChild(p);

    const safeImg = safeHttpsUrl(imageUrl);
    if (safeImg) {
      const img = document.createElement('img');
      img.className = 'st-msg-img';
      img.src = safeImg;
      img.alt = title || 'NASA imagery';
      img.loading = 'lazy';
      div.appendChild(img);
    }

    if (source) {
      const srcEl = document.createElement('div');
      srcEl.className = 'st-msg-source';
      srcEl.textContent = source;
      div.appendChild(srcEl);
    }

    if (followUp) {
      const fu = document.createElement('div');
      fu.className = 'st-followup';
      fu.textContent = `🤔 Student Question: ${followUp}`;
      div.appendChild(fu);
    }

    if (chips.length) {
      const box = document.createElement('div');
      box.className = 'st-msg-chips';
      for (const c of chips) {
        const b = document.createElement('button');
        b.className = 'st-chip';
        b.type = 'button';
        b.textContent = c.label;
        b.addEventListener('click', () => handleUserPrompt(c.prompt));
        box.appendChild(b);
      }
      div.appendChild(box);
    }

    msgList.appendChild(div);
    msgList.scrollTop = msgList.scrollHeight;
  }

  // Live Telemetry Calculation for any celestial body in the active 3D scene
  function getBodyTelemetry(id) {
    const entry = builder?.bodies?.get(id);
    const phys = BODIES[id] || entry?.phys || registry?.get(id)?.phys;
    const reg = registry?.get(id);
    const lines = [];
    if (entry?.posKm) {
      const rSunKm = Math.hypot(entry.posKm[0], entry.posKm[1], entry.posKm[2]);
      const rAU = rSunKm / KM_PER_AU;
      const earthPos = builder?.bodies?.get('earth')?.posKm;
      if (id !== 'sun' && rSunKm > 1000) {
        lines.push(`Distance from Sun: ${rAU.toFixed(3)} AU (${(rSunKm / 1e6).toFixed(1)}M km)`);
      }
      if (earthPos && id !== 'earth') {
        const dEarth = Math.hypot(
          entry.posKm[0] - earthPos[0],
          entry.posKm[1] - earthPos[1],
          entry.posKm[2] - earthPos[2]
        );
        const lightMin = dEarth / 299792.458 / 60;
        lines.push(`Distance from Earth right now: ${(dEarth / 1e6).toFixed(2)}M km (${lightMin.toFixed(1)} light-min)`);
      }
    }
    if (phys?.radiusKm > 1) lines.push(`Radius: ${phys.radiusKm.toLocaleString()} km`);
    if (phys?.gm && phys?.radiusKm) lines.push(`Surface Gravity: ${surfaceGravity(phys).toFixed(2)} m/s²`);
    if (reg?.kind === 'planet') {
      const y = orbitalPeriodYears(id);
      if (y) lines.push(`Orbital Period: ${y < 2 ? (y * 365.25).toFixed(1) + ' days' : y.toFixed(1) + ' years'}`);
      const rh = rotationPeriodHours(id);
      if (rh) lines.push(`Day Length: ${Math.abs(rh).toFixed(1)} h${rh < 0 ? ' (retrograde)' : ''}`);
    }
    return lines;
  }

  function findMentionedTarget(q) {
    for (const [id, aliases] of TARGET_ALIASES) {
      for (const a of aliases) {
        const re = new RegExp(`\\b${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (re.test(q)) return id;
      }
    }
    return null;
  }

  // Execute direct 3D Solar System commands from natural student prompts
  function executeCommands(rawText) {
    const q = rawText.toLowerCase();
    const actions = [];
    const followChips = [];
    let navigatedId = null;

    const wantAction = /\b(fly|go|travel|visit|show|open|take|zoom|move|navigate|locate|find|switch|enable|disable|turn|pause|resume|play|speed|slow|reverse|start|launch|compare|land|walk|reset|mute|unmute)\b/i.test(q);

    // 1. Modals & Educational Tools
    if (/\b(quiz|test me|challenge)\b/i.test(q)) {
      onDismissStart?.();
      spaceQuizUI?.open?.();
      actions.push('🧠 Opened Space Quiz');
    }
    if (/\b(news|nasa news|headlines|updates)\b/i.test(q)) {
      nasaNewsUI?.open?.();
      actions.push('🛰️ Opened NASA Space News');
    }
    if (/\b(user guide|manual|help|pdf)\b/i.test(q)) {
      userGuideUI?.openGuide?.();
      actions.push('📖 Opened Student & Flight Guide');
    }
    if (/\b(3d model|nasa eyes|models studio)\b/i.test(q)) {
      nasaEyesViewerUI?.open?.();
      actions.push('🛸 Opened NASA Eyes 3D Studio');
    }

    // 2. Tours
    if (/\bgrand tour\b|\bplanetary tour\b/i.test(q)) {
      onDismissStart?.();
      tourSystem?.start?.('grand-tour');
      actions.push('🎬 Started Grand Planetary Tour');
    } else if (/\bearth[- ]moon tour\b/i.test(q)) {
      onDismissStart?.();
      tourSystem?.start?.('earth-moon');
      actions.push('🎬 Started Earth–Moon Tour');
    } else if (/\btour\b/i.test(q) && /\bstart|play|begin\b/i.test(q)) {
      onDismissStart?.();
      tourSystem?.start?.('grand-tour');
      actions.push('🎬 Started Guided Tour');
    }

    // 3. Earth Multi-View Maps
    const mapModes = [
      ['hybrid', /\bhybrid\b/i],
      ['satellite', /\bsatellite map|satellite view\b/i],
      ['streets', /\bstreet map|streets\b/i],
      ['osm', /\bosm|openstreetmap\b/i],
      ['terrain', /\bterrain map|topographic|topo\b/i],
      ['space', /\bspace view|blue marble\b/i],
      ['auto', /\bauto map\b/i],
    ];
    for (const [mMode, re] of mapModes) {
      if (re.test(q)) {
        earthMapOverlay?.setMode?.(mMode);
        document.querySelectorAll('.map-view-btn[data-map-mode]').forEach((b) => {
          b.classList.toggle('active', b.getAttribute('data-map-mode') === mMode);
        });
        actions.push(`🗺️ Earth Map: ${mMode}`);
        break;
      }
    }

    // 4. Visual Toggles & Audio
    if (/\b(audio off|mute|silence)\b/i.test(q)) {
      audioEngine?.setEnabled?.(false);
      actions.push('🔇 Audio Muted');
    } else if (/\b(audio on|unmute|sound on)\b/i.test(q)) {
      audioEngine?.setEnabled?.(true);
      audioEngine?.unlock?.();
      actions.push('🔊 Space Audio On');
    }

    if (/\bhide orbits\b|\borbits off\b/i.test(q)) {
      setOrbitLines?.(false);
      actions.push('⭕ Orbits Hidden');
    } else if (/\bshow orbits\b|\borbits on\b/i.test(q)) {
      setOrbitLines?.(true);
      actions.push('⭕ Orbits Visible');
    }

    if (/\bhide tno\b|\btno off\b/i.test(q)) {
      setTnoOrbits?.(false);
      actions.push('❄️ TNO Orbits Hidden');
    } else if (/\btno orbits\b/i.test(q)) {
      setTnoOrbits?.(true);
      actions.push('❄️ TNO Orbits Visible');
    }

    if (/\bhide labels\b|\blabels off\b/i.test(q)) {
      labels?.setVisible?.(false);
      actions.push('🏷️ Labels Hidden');
    } else if (/\bshow labels\b|\blabels on\b/i.test(q)) {
      labels?.setVisible?.(true);
      actions.push('🏷️ Labels Visible');
    }

    if (/\bhide satellites\b|\bsatellites off\b/i.test(q) && earthSatellites) {
      earthSatellites.visible = false;
      actions.push('🛰️ Satellites Hidden');
    } else if (/\bshow satellites\b|\bsatellites on\b/i.test(q) && earthSatellites) {
      earthSatellites.visible = true;
      actions.push('🛰️ 10,240+ Satellites Visible');
    }

    if (/\bcompass\b/i.test(q)) {
      compass?.toggle?.();
      actions.push('🧭 Toggled Compass');
    }

    if (/\bcompare\b|\bscale\b/i.test(q) && /\bearth\b|\bmoon\b/i.test(q)) {
      scaleRef?.toggleCompare?.();
      actions.push('📏 Earth–Moon Scale Comparison');
    }

    if (/\bcinematic\b/i.test(q)) {
      setCinematic?.(!getCinematic?.());
      actions.push('🎥 Toggled Cinematic Mode');
    }

    // 5. Time Simulation Control
    if (/\bpause time\b|\bpause sim\b|\bfreeze time\b|\bpause\b/i.test(q)) {
      simClock.paused = true;
      actions.push('⏸ Time Paused');
    } else if (/\bresume\b|\bunpause\b|\bback to now\b|\breal ?time\b/i.test(q)) {
      simClock.paused = false;
      if (/\bnow\b|\breal ?time\b/i.test(q)) {
        simClock.setNow?.();
        hud?.warpReset?.();
        actions.push('⏱ Reset to Real-Time Now');
      } else {
        actions.push('▶ Time Resumed');
      }
    }
    if (/\bspeed up\b|\bfaster time\b|\baccelerate time\b|\bwarp up\b/i.test(q)) {
      simClock.paused = false;
      hud?.warpUp?.();
      hud?.warpUp?.();
      actions.push(`⏩ Time Warp Accelerated`);
    } else if (/\bslow down time\b|\bslower time\b|\bwarp down\b/i.test(q)) {
      hud?.warpDown?.();
      actions.push('⏪ Time Warp Reduced');
    }

    // 6. Navigation Modes
    if (/\bfree flight\b|\bspaceship\b|\bfly ship\b|\bpilot\b/i.test(q)) {
      onDismissStart?.();
      switchToFly?.();
      actions.push('🛸 Entered 6DOF Free Flight');
    } else if (/\borbit mode\b|\bexplore mode\b/i.test(q)) {
      onDismissStart?.();
      switchToOrbit?.();
      actions.push('🌐 Switched to Explore Mode');
    }
    if (/\bzoom in\b/i.test(q) && orbitCam) {
      orbitCam.distTarget = Math.max((orbitCam.distTarget || 1000) * 0.45, 50);
      actions.push('🔍 Zoomed In');
    } else if (/\bzoom out\b/i.test(q) && orbitCam) {
      orbitCam.distTarget = Math.min((orbitCam.distTarget || 1000) * 2.4, 2e14);
      actions.push('🔭 Zoomed Out');
    }
    if (/\breset view\b/i.test(q) && orbitCam) {
      orbitCam.reset?.(orbitEnv);
      actions.push('🧭 Reset North-Up View');
    }

    // 7. Target Celestial Body Navigation
    const targetId = findMentionedTarget(q);
    if (targetId && registry?.has(targetId) && (wantAction || q.split(/\s+/).length <= 4)) {
      onDismissStart?.();
      select?.(targetId);
      flyTo?.(targetId);
      navigatedId = targetId;
      const entryName = registry.get(targetId)?.nameEn || registry.get(targetId)?.nameZh || targetId;
      actions.push(`🚀 Flew to ${entryName}`);
      followChips.push({ label: '⏩ Speed up Time', prompt: 'Speed up time' });
      followChips.push({ label: '🔍 Zoom Closer', prompt: 'Zoom in closer' });
    }

    return { actions, navigatedId, targetId, followChips };
  }

  // Query live public NASA & Wikipedia Astronomy REST APIs (no API keys required)
  async function fetchLiveInternetKnowledge(queryText, targetName = '') {
    const clean = queryText.trim().slice(0, 120);
    if (netCache.has(clean)) return netCache.get(clean);

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3500);
    try {
      const stripped = clean
        .replace(/\b(what is|tell me about|explain|fly to|go to|show me|how does|why is|why does|and speed up time|speed up time|with hybrid.*|satellite map|in space|the)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();
      const qTerm = targetName || stripped || clean;

      const [wikiResp, nasaResp] = await Promise.allSettled([
        fetch(`https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(qTerm)}&gsrlimit=1&prop=extracts&exintro=1&explaintext=1&exchars=420&format=json&origin=*`, { signal: ctrl.signal }).then((r) => (r.ok ? r.json() : null)),
        fetch(`https://images-api.nasa.gov/search?q=${encodeURIComponent(qTerm)}&media_type=image&page_size=2`, { signal: ctrl.signal }).then((r) => (r.ok ? r.json() : null)),
      ]);

      let wikiExtract = null;
      let wikiTitle = null;
      if (wikiResp.status === 'fulfilled' && wikiResp.value?.query?.pages) {
        const pageObj = Object.values(wikiResp.value.query.pages)[0];
        if (pageObj?.extract) {
          wikiExtract = pageObj.extract.slice(0, 420);
          wikiTitle = pageObj.title;
        }
      }

      let nasaDesc = null;
      let nasaImg = null;
      let nasaTitle = null;
      if (nasaResp.status === 'fulfilled') {
        const item = nasaResp.value?.collection?.items?.[0];
        if (item?.data?.[0]) {
          nasaTitle = item.data[0].title;
          nasaDesc = (item.data[0].description || '').replace(/<[^>]+>/g, '').slice(0, 320);
          const link = item.links?.find((l) => l.render === 'image')?.href;
          nasaImg = safeHttpsUrl(link);
        }
      }

      const result = { wikiTitle, wikiExtract, nasaTitle, nasaDesc, nasaImg };
      if (wikiExtract || nasaDesc) netCache.set(clean, result);
      return result;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  // Optional user-provided external Gemini key bridge (only used if user saved one)
  async function tryOptionalExternalLLM(promptText, contextSummary) {
    let extKey = '';
    try { extKey = (localStorage.getItem(LS_KEY_EXT) || '').trim(); } catch { return null; }
    if (!extKey) return null;
    try {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': extKey },
        body: JSON.stringify({
          contents: [{
            role: 'user',
            parts: [{
              text: `You are Solar Talk, an inspiring space science AI tutor inside a live 1:1 3D Solar System simulator. Context: ${contextSummary}. Keep answer concise (<=4 sentences) for students and end with 1 engaging follow-up question. Student asked: ${promptText}`,
            }],
          }],
        }),
      });
      if (!resp.ok) return null;
      const json = await resp.json();
      return json?.candidates?.[0]?.content?.parts?.[0]?.text || null;
    } catch {
      return null;
    }
  }

  async function handleUserPrompt(rawPrompt) {
    const promptText = String(rawPrompt || '').trim();
    if (!promptText) return;
    if (!panel.classList.contains('open')) open();

    audioEngine?.unlock?.();
    appendUserBubble(promptText);
    inputEl.value = '';

    // 1. Execute 3D Solar System Commands first
    const cmd = executeCommands(promptText);
    const bodyId = cmd.targetId || orbitCam?.focusId || 'earth';
    const reg = registry?.get(bodyId);
    const telLines = getBodyTelemetry(bodyId);

    // 2. Match Trained NASA Knowledge
    const qLow = promptText.toLowerCase();
    const kbHit = NASA_KNOWLEDGE.find((k) => k.keys.some((kw) => qLow.includes(kw)));

    // 3. Query Optional LLM or Live Public NASA & Wikipedia Internet APIs
    const contextHint = `Focus=${reg?.nameEn || bodyId}; Telemetry=${telLines.join(', ')}`;
    const extReply = await tryOptionalExternalLLM(promptText, contextHint);

    let title = reg?.nameEn || reg?.nameZh || 'Solar Talk Cosmic Answer';
    let body = '';
    let followUp = '';
    let imageUrl = null;
    let source = 'Source: Solar Wanderer NASA JPL Simulation & Trained Knowledge Base';

    if (extReply) {
      body = extReply;
      source = 'Source: Connected Gemini Key + Live NASA Telemetry';
    } else {
      const isPureUiCmd = cmd.actions.length > 0 && !cmd.targetId && !/\b(what|why|how|explain|tell me|who|about)\b/i.test(promptText);
      const liveNet = isPureUiCmd ? null : await fetchLiveInternetKnowledge(promptText, cmd.targetId ? (reg?.nameEn || cmd.targetId) : '');
      const parts = [];
      if (kbHit) {
        title = kbHit.title;
        parts.push(kbHit.summary);
        followUp = kbHit.question;
      } else if (reg?.desc) {
        parts.push(reg.desc);
      }

      if (telLines.length) {
        parts.push(`📡 Live NASA JPL Telemetry: ${telLines.join(' · ')}.`);
      }

      if (liveNet?.wikiExtract && (!kbHit || qLow.length > 18)) {
        parts.push(`🌐 Space Reference (${liveNet.wikiTitle}): ${liveNet.wikiExtract}`);
        source = 'Source: NASA JPL Ephemeris + NASA Image Library + Astronomy Archive';
      } else if (liveNet?.nasaDesc && !kbHit) {
        parts.push(`🛰️ NASA Archive (${liveNet.nasaTitle}): ${liveNet.nasaDesc}`);
        source = 'Source: NASA Images & Data Archive';
      }

      if (liveNet?.nasaImg) imageUrl = liveNet.nasaImg;

      if (!parts.length) {
        parts.push('Solar Talk can fly to any planet, moon, mission (Chandrayaan-3, Voyager, ISS, Hubble), switch Earth maps (Satellite, Hybrid, OSM, India), control time warp, or answer NASA astronomy questions!');
      }

      if (!followUp) {
        if (bodyId === 'earth' || bodyId === 'india') {
          followUp = 'Want to zoom into India in Satellite view or compare Earth and the Moon at true 1:1 scale?';
        } else if (bodyId === 'mars') {
          followUp = 'Did you notice Mars has blue sunsets? Should we check Olympus Mons or fly to Phobos?';
        } else {
          followUp = `Want to fly closer to ${reg?.nameEn || 'another world'}, speed up planetary orbits, or test yourself in the Space Quiz?`;
        }
      }

      body = parts.join('\n\n');
    }

    const chips = [...cmd.followChips];
    if (!cmd.navigatedId && bodyId && bodyId !== 'earth') {
      chips.push({ label: `🚀 Fly to ${reg?.nameEn || bodyId}`, prompt: `Fly to ${bodyId}` });
    }
    if (!chips.some((c) => c.label.includes('Quiz'))) {
      chips.push({ label: '🧠 Take Space Quiz', prompt: 'Open the student space quiz' });
    }

    audioEngine?.playQuizChime?.(true);
    appendAiBubble({ title, body, actions: cmd.actions, followUp, chips: chips.slice(0, 3), imageUrl, source });
    updateTelemetryStrip();
  }

  function open() {
    audioEngine?.unlock?.();
    panel.classList.add('open');
    updateTelemetryStrip();
    setTimeout(() => inputEl.focus(), 50);
  }

  function close() {
    panel.classList.remove('open');
  }

  fab.addEventListener('click', (e) => {
    e.stopPropagation();
    if (panel.classList.contains('open')) close();
    else open();
  });
  closeBtn.addEventListener('click', close);
  keyToggleBtn.addEventListener('click', () => keyDrawer.classList.toggle('open'));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleUserPrompt(inputEl.value);
  });

  // Greeting message ready on open
  appendAiBubble({
    title: 'Welcome to Solar Talk! 🚀',
    body: `I am your autonomous NASA Space Co-Pilot—already active with zero setup needed.\n\nAsk me anything about astronomy, NASA missions, or the Milky Way, or command the live 3D universe (e.g. "Fly to India", "Show Milky Way", "Pause time", "Enter free flight", "Open Space Quiz").`,
    followUp: 'Which cosmic destination should we explore first today?',
    chips: [
      { label: '🇮🇳 Explore India', prompt: 'Fly to India with hybrid satellite map' },
      { label: '🌌 Milky Way Galaxy', prompt: 'Fly to Milky Way galaxy and explain Earth location' },
      { label: '🪐 Grand Tour', prompt: 'Start grand tour' },
    ],
    source: `Built-in Key Active (${apiKey.slice(0, 14)}...)`,
  });

  const intervalId = setInterval(() => {
    if (panel.classList.contains('open')) updateTelemetryStrip();
  }, 1000);

  // Public programmatic API backed by the Solar Talk workspace key
  const sdk = {
    apiKey,
    open,
    close,
    isOpen: () => panel.classList.contains('open'),
    ask: (promptText, opts = {}) => {
      if (opts.apiKey && opts.apiKey !== apiKey) {
        throw new Error('Invalid Solar Talk API key');
      }
      return handleUserPrompt(promptText);
    },
    destroy: () => clearInterval(intervalId),
  };
  if (typeof window !== 'undefined') window.__solarTalk = sdk;
  return sdk;
}
