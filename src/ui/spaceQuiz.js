// Interactive Student Space Quiz
// 12 verified NASA / ISRO / Solar System / Milky Way questions for students & classrooms.
// Integrates with Web Audio feedback chimes and 3D flyTo() exploration links.

const QUIZ_QUESTIONS = [
  {
    id: 'q-milkyway-location',
    category: '🌌 Milky Way Galaxy',
    question: 'Where inside the Milky Way Galaxy is our entire Solar System located?',
    options: [
      'In the Orion Spur, about 26,000 light-years from the galactic center',
      'Right inside the supermassive black hole Sagittarius A*',
      'Completely outside the Milky Way in the Andromeda halo',
      'At the very tip of the outermost edge at 500,000 light-years',
    ],
    answer: 0,
    targetId: 'milkyway',
    explanation: 'Our Sun and all eight planets orbit inside the Orion Spur (Orion–Cygnus Arm), roughly 26,000 light-years from Sagittarius A*, taking ~225 million years per galactic orbit.',
  },
  {
    id: 'q-sun-mass',
    category: '☀️ The Sun',
    question: 'About what percentage of the entire Solar System’s mass is held by the Sun alone?',
    options: ['50.0%', '75.4%', '99.86%', '12.5%'],
    answer: 2,
    targetId: 'sun',
    explanation: 'The Sun holds 99.86% of the total mass of the Solar System! Every planet, moon, asteroid, and comet combined makes up only 0.14%.',
  },
  {
    id: 'q-hottest-planet',
    category: '🪐 Planets',
    question: 'Which planet is the hottest in the Solar System (~465 °C surface temperature)?',
    options: ['Mercury', 'Venus', 'Mars', 'Jupiter'],
    answer: 1,
    targetId: 'venus',
    explanation: 'Even though Mercury is closer to the Sun, Venus has a crushing carbon-dioxide atmosphere causing an extreme runaway greenhouse effect hot enough to melt lead.',
  },
  {
    id: 'q-chandrayaan3',
    category: '🇮🇳 ISRO & Moon',
    question: 'Where did India’s Chandrayaan-3 Vikram lander touch down in August 2023?',
    options: [
      'Mare Tranquillitatis near the lunar equator',
      'Shiv Shakti Point near the lunar South Pole (~69.37° S)',
      'Olympus Mons lava plateau',
      'Copernicus Crater on the lunar far side',
    ],
    answer: 1,
    targetId: 'chandrayaan3',
    explanation: 'Chandrayaan-3 achieved humanity’s first soft landing near the Lunar South Pole at Shiv Shakti Point, where Pragyan confirmed sulfur and ChaSTE measured steep regolith thermal insulation.',
  },
  {
    id: 'q-olympus-mons',
    category: '🔴 Mars & Terrain',
    question: 'Which planet hosts Olympus Mons, the tallest volcano in the Solar System (~21.9 km high)?',
    options: ['Venus', 'Earth', 'Mars', 'Io'],
    answer: 2,
    targetId: 'mars',
    explanation: 'Mars lacks active mobile tectonic plates, allowing hot-spot volcanism to pile up Olympus Mons to nearly three times the height of Mount Everest.',
  },
  {
    id: 'q-asteroid-belt',
    category: '🪨 Small Bodies',
    question: 'Between which two planets does the Main Asteroid Belt (2.1–3.4 AU) lie?',
    options: [
      'Earth and Mars',
      'Venus and Earth',
      'Mars and Jupiter',
      'Saturn and Uranus',
    ],
    answer: 2,
    targetId: 'asteroidbelt',
    explanation: 'Positioned between 2.1 and 3.4 AU from the Sun, the Main Asteroid Belt contains dwarf planet Ceres, protoplanet Vesta, metallic world 16 Psyche, and millions of rocky remnants.',
  },
  {
    id: 'q-largest-moon',
    category: '🌕 Moons',
    question: 'Which moon is the largest in the entire Solar System — bigger than the planet Mercury?',
    options: ['Earth’s Moon', 'Titan (Saturn)', 'Europa (Jupiter)', 'Ganymede (Jupiter)'],
    answer: 3,
    targetId: 'ganymede',
    explanation: 'Jupiter’s moon Ganymede has a diameter of 5,268 km (larger than Mercury) and is the only known moon to generate its own magnetic field.',
  },
  {
    id: 'q-saturn-rings',
    category: '🪐 Saturn System',
    question: 'What are Saturn’s iconic main rings mostly made of?',
    options: [
      'Solid molten iron bands',
      'Billions of water-ice particles & dust coated ice',
      'Dense volcanic sulfur clouds',
      'Liquid methane oceans',
    ],
    answer: 1,
    targetId: 'saturn',
    explanation: 'Saturn’s rings are composed of 99% pure water ice chunks ranging from dust grains to house-sized boulders, spanning ~282,000 km across while often under 20 meters thick.',
  },
  {
    id: 'q-moon-subsurface-ocean',
    category: '🌊 Ocean Worlds',
    question: 'Which icy moon of Saturn sprays active water-ice geysers into space from a subsurface ocean?',
    options: ['Enceladus', 'Phobos', 'Charon', 'Triton'],
    answer: 0,
    targetId: 'enceladus',
    explanation: 'NASA’s Cassini spacecraft flew right through south polar plumes erupting from Enceladus, detecting liquid water, organic molecules, and hydrothermal salts.',
  },
  {
    id: 'q-kuiper-belt',
    category: '❄️ Outer Solar System',
    question: 'What vast icy region beyond Neptune (30–50 AU) is home to Pluto, Eris, and Arrokoth?',
    options: [
      'The Asteroid Belt',
      'The Kuiper Belt',
      'The Van Allen Belt',
      'The Orion Nebula',
    ],
    answer: 1,
    targetId: 'kuiperbelt',
    explanation: 'The Kuiper Belt extends from Neptune’s orbit at 30 AU out to ~50 AU and preserves ancient icy planetesimals left over from planet formation.',
  },
  {
    id: 'q-oort-cloud',
    category: '☄️ Far Frontiers',
    question: 'What is the spherical shell of icy bodies surrounding our Solar System out to ~100,000 AU?',
    options: [
      'The Oort Cloud',
      'The Asteroid Halo',
      'The Roche Limit',
      'The Magnetopause',
    ],
    answer: 0,
    targetId: 'oortcloud',
    explanation: 'Extending from roughly 2,000 AU out to 100,000 AU (~1.6 light-years), the Oort Cloud is the distant reservoir where long-period comets originate.',
  },
  {
    id: 'q-light-time',
    category: '🛰️ Earth & Light',
    question: 'How long does sunlight take to travel the 149.6 million km (1 AU) from the Sun to Earth?',
    options: [
      'About 1.3 seconds',
      'About 8 minutes 20 seconds',
      'About 5.5 hours',
      'Instantaneous (0 seconds)',
    ],
    answer: 1,
    targetId: 'earth',
    explanation: 'Light travels at 299,792 km/s, covering 1 AU in ~8 minutes 20 seconds (by comparison, moonlight takes 1.28 seconds and sunlight to Pluto takes over 5 hours).',
  },
];

export function setupSpaceQuizUI({ flyTo, select, audioEngine }) {
  const styleEl = document.createElement('style');
  styleEl.textContent = `
    .sw-quiz-overlay {
      position: fixed;
      inset: 0;
      z-index: 1150;
      background: rgba(3, 8, 20, 0.84);
      backdrop-filter: blur(14px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 16px;
    }
    .sw-quiz-overlay.open {
      display: flex;
    }
    .sw-quiz-card {
      width: min(680px, 100%);
      max-height: 90vh;
      overflow-y: auto;
      background: linear-gradient(180deg, #0f1b33 0%, #091224 100%);
      border: 1px solid rgba(56, 189, 248, 0.42);
      border-radius: 16px;
      box-shadow: 0 24px 64px rgba(0, 0, 0, 0.85), 0 0 36px rgba(56, 189, 248, 0.16);
      color: #e2e8f0;
      font-family: system-ui, -apple-system, sans-serif;
      padding: 20px 22px;
    }
    .sw-quiz-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      margin-bottom: 14px;
    }
    .sw-quiz-title {
      font-size: 18px;
      font-weight: 700;
      color: #f8fafc;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .sw-quiz-stats {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 12px;
      color: #93c5fd;
    }
    .sw-quiz-badge {
      padding: 4px 10px;
      border-radius: 999px;
      background: rgba(56, 189, 248, 0.15);
      border: 1px solid rgba(56, 189, 248, 0.35);
      color: #7dd3fc;
      font-weight: 600;
    }
    .sw-quiz-close {
      background: rgba(148, 163, 184, 0.14);
      border: 1px solid rgba(148, 163, 184, 0.28);
      color: #e2e8f0;
      border-radius: 8px;
      width: 32px;
      height: 32px;
      font-size: 16px;
      cursor: pointer;
    }
    .sw-quiz-close:hover { background: rgba(248, 113, 113, 0.25); }
    .sw-quiz-progress-track {
      height: 6px;
      background: rgba(148, 163, 184, 0.18);
      border-radius: 999px;
      overflow: hidden;
      margin-bottom: 16px;
    }
    .sw-quiz-progress-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #38bdf8, #818cf8);
      transition: width 0.25s ease;
    }
    .sw-quiz-cat {
      font-size: 12px;
      font-weight: 600;
      color: #fbbf24;
      margin-bottom: 6px;
    }
    .sw-quiz-question {
      font-size: 17px;
      line-height: 1.45;
      font-weight: 600;
      color: #f8fafc;
      margin: 0 0 14px 0;
    }
    .sw-quiz-options {
      display: grid;
      gap: 9px;
      margin-bottom: 14px;
    }
    .sw-quiz-opt {
      text-align: left;
      padding: 11px 14px;
      border-radius: 10px;
      background: rgba(30, 41, 59, 0.72);
      border: 1px solid rgba(148, 163, 184, 0.28);
      color: #f1f5f9;
      font-size: 14px;
      cursor: pointer;
      display: flex;
      align-items: center;
      gap: 10px;
      transition: transform 0.12s ease, border-color 0.12s ease, background 0.12s ease;
    }
    .sw-quiz-opt:hover:not(:disabled) {
      border-color: #38bdf8;
      background: rgba(56, 189, 248, 0.16);
      transform: translateY(-1px);
    }
    .sw-quiz-opt:disabled { cursor: default; }
    .sw-quiz-opt.correct {
      background: rgba(16, 185, 129, 0.22);
      border-color: #34d399;
      color: #ecfdf5;
    }
    .sw-quiz-opt.wrong {
      background: rgba(239, 68, 68, 0.22);
      border-color: #f87171;
      color: #fef2f2;
    }
    .sw-quiz-key {
      width: 24px;
      height: 24px;
      flex: 0 0 24px;
      border-radius: 6px;
      background: rgba(15, 23, 42, 0.7);
      border: 1px solid rgba(148, 163, 184, 0.35);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      font-weight: 700;
      color: #93c5fd;
    }
    .sw-quiz-feedback {
      display: none;
      padding: 12px 14px;
      border-radius: 10px;
      background: rgba(15, 23, 42, 0.85);
      border: 1px solid rgba(56, 189, 248, 0.3);
      margin-bottom: 14px;
      font-size: 13.5px;
      line-height: 1.5;
    }
    .sw-quiz-feedback.show { display: block; }
    .sw-quiz-feedback strong.ok { color: #34d399; }
    .sw-quiz-feedback strong.no { color: #f87171; }
    .sw-quiz-actions {
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 10px;
    }
    .sw-quiz-btn {
      padding: 9px 15px;
      border-radius: 9px;
      border: 1px solid rgba(56, 189, 248, 0.45);
      background: rgba(56, 189, 248, 0.16);
      color: #e0f2fe;
      font-size: 13px;
      font-weight: 600;
      cursor: pointer;
    }
    .sw-quiz-btn:hover { background: rgba(56, 189, 248, 0.28); }
    .sw-quiz-btn.primary {
      background: linear-gradient(135deg, #2563eb, #0284c7);
      border-color: #38bdf8;
      color: #fff;
    }
    .sw-quiz-summary {
      text-align: center;
      padding: 12px 4px;
    }
    .sw-quiz-score-big {
      font-size: 40px;
      font-weight: 800;
      color: #38bdf8;
      margin: 6px 0;
    }
    .sw-quiz-rank {
      font-size: 16px;
      font-weight: 700;
      color: #fbbf24;
      margin-bottom: 10px;
    }
    .sw-quiz-review {
      text-align: left;
      max-height: 220px;
      overflow-y: auto;
      margin: 14px 0;
      padding: 10px 12px;
      border-radius: 10px;
      background: rgba(15, 23, 42, 0.72);
      border: 1px solid rgba(148, 163, 184, 0.2);
      font-size: 12.5px;
      line-height: 1.5;
    }
    .sw-quiz-review-item {
      padding: 6px 0;
      border-bottom: 1px solid rgba(148, 163, 184, 0.12);
    }
    .sw-quiz-review-item:last-child { border-bottom: none; }
  `;
  document.head.appendChild(styleEl);

  const overlay = document.createElement('div');
  overlay.id = 'space-quiz-overlay';
  overlay.className = 'sw-quiz-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', 'Student Space Quiz');

  const card = document.createElement('div');
  card.className = 'sw-quiz-card';
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  let idx = 0;
  let score = 0;
  let streak = 0;
  let answered = false;
  let history = [];

  function close() {
    overlay.classList.remove('open');
  }

  function reset() {
    idx = 0;
    score = 0;
    streak = 0;
    answered = false;
    history = [];
  }

  function open() {
    audioEngine?.unlock?.();
    if (idx >= QUIZ_QUESTIONS.length) reset();
    overlay.classList.add('open');
    renderQuestion();
  }

  function pickAnswer(optIdx) {
    if (answered) return;
    answered = true;
    const q = QUIZ_QUESTIONS[idx];
    const isCorrect = optIdx === q.answer;
    if (isCorrect) {
      score++;
      streak++;
    } else {
      streak = 0;
    }
    history.push({ q, chosen: optIdx, isCorrect });
    audioEngine?.playQuizChime?.(isCorrect);

    const optBtns = card.querySelectorAll('.sw-quiz-opt');
    optBtns.forEach((btn, i) => {
      btn.disabled = true;
      if (i === q.answer) btn.classList.add('correct');
      else if (i === optIdx && !isCorrect) btn.classList.add('wrong');
    });

    const fb = card.querySelector('.sw-quiz-feedback');
    if (fb) {
      fb.classList.add('show');
      fb.innerHTML = '';
      const heading = document.createElement('strong');
      heading.className = isCorrect ? 'ok' : 'no';
      heading.textContent = isCorrect
        ? '✅ Correct! '
        : `❌ Correct answer: ${String.fromCharCode(65 + q.answer)}. `;
      fb.appendChild(heading);
      fb.appendChild(document.createTextNode(q.explanation));
    }

    const scoreBadge = card.querySelector('#quiz-score-badge');
    if (scoreBadge) scoreBadge.textContent = `Score: ${score}`;
    const fillEl = card.querySelector('.sw-quiz-progress-fill');
    if (fillEl) fillEl.style.width = `${Math.round(((idx + 1) / QUIZ_QUESTIONS.length) * 100)}%`;

    const nextBtn = card.querySelector('#quiz-next-btn');
    if (nextBtn) nextBtn.style.display = 'inline-flex';
  }

  function renderSummary() {
    const total = QUIZ_QUESTIONS.length;
    const pct = Math.round((score / total) * 100);
    const rank = pct >= 90
      ? '🌌 Cosmic Astrophysicist'
      : pct >= 70
        ? '🚀 NASA Explorer'
        : pct >= 50
          ? '🛰️ Orbital Navigator'
          : '🛸 Space Cadet (Keep Exploring!)';

    card.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'sw-quiz-head';
    head.innerHTML = `<div class="sw-quiz-title">🧠 Student Space Quiz Results</div>`;
    const closeBtn = document.createElement('button');
    closeBtn.className = 'sw-quiz-close';
    closeBtn.type = 'button';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', close);
    head.appendChild(closeBtn);
    card.appendChild(head);

    const body = document.createElement('div');
    body.className = 'sw-quiz-summary';

    const scoreEl = document.createElement('div');
    scoreEl.className = 'sw-quiz-score-big';
    scoreEl.textContent = `${score} / ${total} (${pct}%)`;
    body.appendChild(scoreEl);

    const rankEl = document.createElement('div');
    rankEl.className = 'sw-quiz-rank';
    rankEl.textContent = rank;
    body.appendChild(rankEl);

    const review = document.createElement('div');
    review.className = 'sw-quiz-review';
    for (const h of history) {
      const item = document.createElement('div');
      item.className = 'sw-quiz-review-item';
      item.textContent = `${h.isCorrect ? '✅' : '❌'} ${h.q.question} — Answer: ${h.q.options[h.q.answer]}`;
      review.appendChild(item);
    }
    body.appendChild(review);

    const actions = document.createElement('div');
    actions.className = 'sw-quiz-actions';
    actions.style.justifyContent = 'center';

    const retryBtn = document.createElement('button');
    retryBtn.className = 'sw-quiz-btn primary';
    retryBtn.type = 'button';
    retryBtn.textContent = '🔄 Play Quiz Again';
    retryBtn.addEventListener('click', () => {
      audioEngine?.unlock?.();
      reset();
      renderQuestion();
    });

    const backBtn = document.createElement('button');
    backBtn.className = 'sw-quiz-btn';
    backBtn.type = 'button';
    backBtn.textContent = '🌌 Return to 3D Explorer';
    backBtn.addEventListener('click', close);

    actions.appendChild(retryBtn);
    actions.appendChild(backBtn);
    body.appendChild(actions);
    card.appendChild(body);
  }

  function renderQuestion() {
    if (idx >= QUIZ_QUESTIONS.length) {
      renderSummary();
      return;
    }
    answered = false;
    const q = QUIZ_QUESTIONS[idx];
    const total = QUIZ_QUESTIONS.length;
    const pct = Math.round(((idx) / total) * 100);

    card.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'sw-quiz-head';

    const title = document.createElement('div');
    title.className = 'sw-quiz-title';
    title.textContent = '🧠 Space Quiz';

    const stats = document.createElement('div');
    stats.className = 'sw-quiz-stats';
    const b1 = document.createElement('span');
    b1.className = 'sw-quiz-badge';
    b1.textContent = `Q ${idx + 1}/${total}`;
    const b2 = document.createElement('span');
    b2.id = 'quiz-score-badge';
    b2.className = 'sw-quiz-badge';
    b2.textContent = `Score: ${score}`;
    stats.appendChild(b1);
    stats.appendChild(b2);
    if (streak >= 2) {
      const b3 = document.createElement('span');
      b3.className = 'sw-quiz-badge';
      b3.textContent = `🔥 ${streak} Streak`;
      stats.appendChild(b3);
    }

    const closeBtn = document.createElement('button');
    closeBtn.className = 'sw-quiz-close';
    closeBtn.type = 'button';
    closeBtn.title = 'Close Quiz (Esc)';
    closeBtn.textContent = '✕';
    closeBtn.addEventListener('click', close);

    const rightBox = document.createElement('div');
    rightBox.style.display = 'flex';
    rightBox.style.alignItems = 'center';
    rightBox.style.gap = '10px';
    rightBox.appendChild(stats);
    rightBox.appendChild(closeBtn);

    head.appendChild(title);
    head.appendChild(rightBox);
    card.appendChild(head);

    const track = document.createElement('div');
    track.className = 'sw-quiz-progress-track';
    const fill = document.createElement('div');
    fill.className = 'sw-quiz-progress-fill';
    fill.style.width = `${pct}%`;
    track.appendChild(fill);
    card.appendChild(track);

    const cat = document.createElement('div');
    cat.className = 'sw-quiz-cat';
    cat.textContent = q.category;
    card.appendChild(cat);

    const qEl = document.createElement('h3');
    qEl.className = 'sw-quiz-question';
    qEl.textContent = q.question;
    card.appendChild(qEl);

    const optsBox = document.createElement('div');
    optsBox.className = 'sw-quiz-options';
    q.options.forEach((optText, i) => {
      const btn = document.createElement('button');
      btn.className = 'sw-quiz-opt';
      btn.type = 'button';
      const keySpan = document.createElement('span');
      keySpan.className = 'sw-quiz-key';
      keySpan.textContent = String.fromCharCode(65 + i);
      const labelSpan = document.createElement('span');
      labelSpan.textContent = optText;
      btn.appendChild(keySpan);
      btn.appendChild(labelSpan);
      btn.addEventListener('click', () => pickAnswer(i));
      optsBox.appendChild(btn);
    });
    card.appendChild(optsBox);

    const fb = document.createElement('div');
    fb.className = 'sw-quiz-feedback';
    card.appendChild(fb);

    const actions = document.createElement('div');
    actions.className = 'sw-quiz-actions';

    const leftActions = document.createElement('div');
    leftActions.style.display = 'flex';
    leftActions.style.gap = '8px';

    if (q.targetId) {
      const flyBtn = document.createElement('button');
      flyBtn.className = 'sw-quiz-btn';
      flyBtn.type = 'button';
      flyBtn.textContent = '🔭 Observe in 3D';
      flyBtn.addEventListener('click', () => {
        audioEngine?.unlock?.();
        close();
        select?.(q.targetId);
        flyTo?.(q.targetId);
      });
      leftActions.appendChild(flyBtn);
    }

    const restartBtn = document.createElement('button');
    restartBtn.className = 'sw-quiz-btn';
    restartBtn.type = 'button';
    restartBtn.textContent = '↺ Restart';
    restartBtn.addEventListener('click', () => {
      reset();
      renderQuestion();
    });
    leftActions.appendChild(restartBtn);

    const nextBtn = document.createElement('button');
    nextBtn.id = 'quiz-next-btn';
    nextBtn.className = 'sw-quiz-btn primary';
    nextBtn.type = 'button';
    nextBtn.style.display = 'none';
    nextBtn.textContent = idx + 1 >= total ? '🏁 View Final Score' : 'Next Question →';
    nextBtn.addEventListener('click', () => {
      idx++;
      renderQuestion();
    });

    actions.appendChild(leftActions);
    actions.appendChild(nextBtn);
    card.appendChild(actions);
  }

  // Click backdrop to close, and stop keyboard events leaking into 3D hotkeys while quiz is open
  overlay.addEventListener('click', (e) => {
    if (e.target === overlay) close();
  });

  window.addEventListener('keydown', (e) => {
    if (!overlay.classList.contains('open')) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
      return;
    }
    if (!answered && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      pickAnswer(Number(e.code.slice(-1)) - 1);
      return;
    }
    if (answered && e.code === 'Enter') {
      e.preventDefault();
      e.stopImmediatePropagation();
      idx++;
      renderQuestion();
    }
  }, { capture: true });

  return {
    open,
    close,
    isOpen: () => overlay.classList.contains('open'),
    get score() { return score; },
    get total() { return QUIZ_QUESTIONS.length; },
  };
}
