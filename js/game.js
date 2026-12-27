/* ===== game.js ===== */
/* ============================================================
   game.js — قلب اللعبة
   البيانات (المراحل/الصعوبة/التطويرات) + الحفظ + الصوت + الفيزيك
   + الحلقة الرئيسية. كل الحركة معتمدة على delta time.
   ============================================================ */
window.RR = window.RR || {};

(function (RR) {
  'use strict';
  const T = THREE;

  /* ============================================================
     ١) الحفظ (localStorage)
     ============================================================ */
  const SAVE_KEY = 'roadRacer3D.v3';
  const LS = (function () {
    try {
      window.localStorage.setItem('__t__', '1');
      window.localStorage.removeItem('__t__');
      return window.localStorage;
    } catch (e) {
      const m = Object.create(null);
      return {
        getItem: function (k) { return k in m ? m[k] : null; },
        setItem: function (k, v) { m[k] = String(v); },
        removeItem: function (k) { delete m[k]; }
      };
    }
  })();

  /* ============================================================
     ٢) البيانات
     ============================================================ */
  const DIFFS = {
    easy: {
      name: 'سهل',
      hint: 'سرعة أهدى ومسافات أوسع — مناسب للتعلم.',
      speed: 0.86, spawn: 1.22, carChance: 0.5, extra: 5
    },
    normal: {
      name: 'متوسط',
      hint: 'سرعة متوازنة وعقبات معقولة.',
      speed: 1.0, spawn: 1.0, carChance: 0.56, extra: 7
    },
    hard: {
      name: 'صعب',
      hint: 'سرعة أعلى وعقبات أكتر — للمحترفين.',
      speed: 1.14, spawn: 0.86, carChance: 0.62, extra: 9
    }
  };

  const STAGES = [
    { name: 'الفجر', target: 14, speed: 26, spawn: 1.30, cars: 0.50, rain: 0, t: 0.02 },
    { name: 'النهار', target: 19, speed: 28, spawn: 1.20, cars: 0.54, rain: 0, t: 0.24 },
    { name: 'الغروب', target: 24, speed: 30, spawn: 1.11, cars: 0.58, rain: 0.5, t: 0.56 },
    { name: 'الليل', target: 29, speed: 32, spawn: 1.03, cars: 0.60, rain: 0.85, t: 0.74 },
    { name: 'آخر الليل', target: 34, speed: 34, spawn: 0.96, cars: 0.62, rain: 1.0, t: 0.92 }
  ];

  const PERF = [
    { key: 'engine', name: 'المحرك', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 15h3l2-3h6l2 3h3"/><path d="M9 8h6"/><circle cx="12" cy="17" r="2.4"/></svg>', max: 4, cost: [10, 20, 34, 52],
      desc: 'سرعة قصوى أعلى = نقاط أسرع.' },
    { key: 'accel', name: 'التسارع', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M13 2 5 14h6l-1 8 8-12h-6l1-8z"/></svg>', max: 4, cost: [8, 16, 28, 44],
      desc: 'العربية بترجع لسرعتها بسرعة بعد أي خبطة.' },
    { key: 'handling', name: 'التحكم', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12h18"/><path d="m7 8-4 4 4 4"/><path d="m17 8 4 4-4 4"/></svg>', max: 4, cost: [8, 16, 28, 44],
      desc: 'تنقّل أسرع وأدق بين المسارات.' },
    { key: 'shield', name: 'الدرع', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3z"/></svg>', max: 3, cost: [12, 26, 44],
      desc: 'بيحمل لك خبطة في كل مرحلة.' },
    { key: 'nitro', name: 'النيترو', icon: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 22c3 0 5-2.4 5-5.4 0-3.6-5-11.6-5-11.6S7 13 7 16.6C7 19.6 9 22 12 22z"/></svg>', max: 3, cost: [15, 30, 50],
      desc: 'دفعة سرعة عند الخطر (زرار النيترو).' }
  ];

  const PAINTS = [
    { name: 'أحمر', hex: 0xe23b3b, css: '#e23b3b' },
    { name: 'برتقالي', hex: 0xff8a1f, css: '#ff8a1f' },
    { name: 'أصفر', hex: 0xf2c53d, css: '#f2c53d' },
    { name: 'أخضر', hex: 0x33c46a, css: '#33c46a' },
    { name: 'أزرق', hex: 0x2f7ff0, css: '#2f7ff0' },
    { name: 'بنفسجي', hex: 0x8a5cf6, css: '#8a5cf6' },
    { name: 'أبيض', hex: 0xeef2fa, css: '#eef2fa' },
    { name: 'أسود', hex: 0x1b1f28, css: '#1b1f28' },
    { name: 'نيكل', hex: 0xa8b3c4, css: '#a8b3c4' }
  ];

  const RIMS = [
    { key: 'silver', name: 'فضي', css: 'linear-gradient(135deg,#e6ecf5,#9aa6b8)' },
    { key: 'black', name: 'أسود', css: 'linear-gradient(135deg,#3a4150,#15181f)' },
    { key: 'gold', name: 'ذهبي', css: 'linear-gradient(135deg,#ffd76a,#c9962a)' },
    { key: 'red', name: 'أحمر', css: 'linear-gradient(135deg,#ff6a6a,#a81f1f)' },
    { key: 'blue', name: 'أزرق', css: 'linear-gradient(135deg,#6ab4ff,#1f5aa8)' }
  ];

  const TOGGLES = [
    { key: 'spoiler', name: 'سبويلر', desc: 'جناح خلفي — شكل رياضي.' },
    { key: 'nitro', name: 'شعلة نيترو', desc: 'شعلة زرقاء بتطلع من الشكمان مع النيترو.' },
    { key: 'underglow', name: 'إضاءة أرضية', desc: 'نور تحت العربية — بيبان أكتر بالليل.' }
  ];

  const MULT = [1, 1.15, 1.3, 1.5, 1.75];

  /* ============================================================
     ٣) الحالة المحفوظة
     ============================================================ */
  function defaultSave() {
    return {
      best: 0, coins: 0, stage: 1, difficulty: 'normal',
      levels: { engine: 0, accel: 0, handling: 0, shield: 0, nitro: 0 },
      look: { paint: 0xe23b3b, rim: 'silver', spoiler: true, nitro: false, underglow: false }
    };
  }

  const save = (function () {
    const s = defaultSave();
    try {
      const raw = LS.getItem(SAVE_KEY);
      if (!raw) return s;
      const o = JSON.parse(raw) || {};
      s.best = Math.max(0, Number(o.best) || 0);
      s.coins = Math.max(0, Number(o.coins) || 0);
      s.stage = Math.max(1, Math.min(STAGES.length, Number(o.stage) || 1));
      if (DIFFS[o.difficulty]) s.difficulty = o.difficulty;
      if (o.levels) {
        PERF.forEach(function (u) {
          s.levels[u.key] = Math.max(0, Math.min(u.max, Number(o.levels[u.key]) || 0));
        });
      }
      if (o.look) {
        if (typeof o.look.paint === 'number') s.look.paint = o.look.paint;
        if (typeof o.look.rim === 'string') s.look.rim = o.look.rim;
        s.look.spoiler = !!o.look.spoiler;
        s.look.nitro = !!o.look.nitro;
        s.look.underglow = !!o.look.underglow;
      }
    } catch (e) { /* أول تشغيل */ }
    return s;
  })();

  let saveDirty = false;
  function saveNow() {
    try { LS.setItem(SAVE_KEY, JSON.stringify(save)); saveDirty = false; } catch (e) {}
  }
  setInterval(function () { if (saveDirty) saveNow(); }, 4000);

  /* ============================================================
     ٤) الصوت — كله متولّد بـ Web Audio (مفيش ملفات)
     ============================================================ */
  const Sound = (function () {
    let ctx = null, master = null, engine = null, o1 = null, o2 = null, filt = null;
    let muted = LS.getItem('roadRacer3D.muted') === '1';
    let running = false, sfxCount = 0;

    function ensure() {
      if (ctx) return ctx;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); } catch (e) { return null; }
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.8;
      master.connect(ctx.destination);
      return ctx;
    }
    function resume() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    }
    function buildEngine() {
      const c = ensure();
      if (!c || running) return;
      running = true;
      engine = c.createGain(); engine.gain.value = 0.0001;
      filt = c.createBiquadFilter();
      filt.type = 'lowpass'; filt.frequency.value = 560; filt.Q.value = 4;
      o1 = c.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 70;
      o2 = c.createOscillator(); o2.type = 'square'; o2.frequency.value = 35;
      const g2 = c.createGain(); g2.gain.value = 0.35;
      o1.connect(filt); o2.connect(g2); g2.connect(filt);
      filt.connect(engine); engine.connect(master);
      o1.start(); o2.start();
    }
    function engineOn() {
      const c = ensure(); if (!c) return;
      buildEngine();
      if (c.state === 'suspended') c.resume();
      engine.gain.setTargetAtTime(0.07, c.currentTime, 0.25);
    }
    function engineOff() {
      if (!ctx || !engine) return;
      engine.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15);
    }
    function setSpeed(sp) {
      if (!ctx || !running) return;
      const f = 56 + Math.max(0, sp - 22) * 1.9;
      o1.frequency.setTargetAtTime(f, ctx.currentTime, 0.12);
      o2.frequency.setTargetAtTime(f * 0.5, ctx.currentTime, 0.12);
      filt.frequency.setTargetAtTime(520 + Math.max(0, sp - 22) * 22, ctx.currentTime, 0.2);
    }
    function blip(freq, dur, type, vol, slideTo) {
      const c = ensure(); if (!c) return;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(0.0001, c.currentTime);
      g.gain.exponentialRampToValueAtTime(vol || 0.22, c.currentTime + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      o.connect(g); g.connect(master);
      o.start(); o.stop(c.currentTime + dur + 0.03);
      sfxCount++;
    }
    function coin() {
      blip(900, 0.09, 'triangle', 0.26, 1360);
      setTimeout(function () { blip(1360, 0.1, 'triangle', 0.18, 1800); }, 65);
    }
    function lane() { blip(220, 0.045, 'square', 0.04, 170); }
    function shieldHit() { blip(420, 0.2, 'sine', 0.28, 900); }
    function stageWin() {
      blip(660, 0.12, 'triangle', 0.22, 660);
      setTimeout(function () { blip(880, 0.12, 'triangle', 0.22, 880); }, 120);
      setTimeout(function () { blip(1180, 0.2, 'triangle', 0.24, 1180); }, 250);
    }
    function buy() { blip(760, 0.08, 'square', 0.15, 1140); }
    function nitro() {
      const c = ensure(); if (!c) return;
      const dur = 0.5;
      const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) * 0.6;
      const src = c.createBufferSource(); src.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1600; bp.Q.value = 1.2;
      const g = c.createGain(); g.gain.value = 0.18;
      src.connect(bp); bp.connect(g); g.connect(master);
      src.start();
    }
    function crash() {
      const c = ensure(); if (!c) return;
      const dur = 0.5;
      const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
      const src = c.createBufferSource(); src.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 720; bp.Q.value = 0.7;
      const g = c.createGain();
      g.gain.setValueAtTime(0.45, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
      src.connect(bp); bp.connect(g); g.connect(master);
      src.start();
      const o = c.createOscillator(), og = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(150, c.currentTime);
      o.frequency.exponentialRampToValueAtTime(42, c.currentTime + 0.4);
      og.gain.setValueAtTime(0.4, c.currentTime);
      og.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.45);
      o.connect(og); og.connect(master);
      o.start(); o.stop(c.currentTime + 0.5);
      sfxCount++;
    }
    function toggle() {
      muted = !muted;
      LS.setItem('roadRacer3D.muted', muted ? '1' : '0');
      if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.8, ctx.currentTime, 0.04);
      return muted;
    }
    return {
      resume: resume, engineOn: engineOn, engineOff: engineOff, setSpeed: setSpeed,
      coin: coin, lane: lane, crash: crash, buy: buy, shieldHit: shieldHit,
      stageWin: stageWin, nitro: nitro, toggle: toggle, blip: blip,
      get muted() { return muted; },
      get ctx() { return ctx; },
      get state() { return ctx ? ctx.state : 'none'; },
      get sfx() { return sfxCount; },
      get engineHz() { return o1 ? +o1.frequency.value.toFixed(1) : 0; }
    };
  })();

  /* موسيقى خلفية هادية */
  const Music = (function () {
    let out = null, timer = null, on = false, bar = 0;
    const PROG = [
      { root: 220.00, tones: [261.63, 329.63] },
      { root: 174.61, tones: [220.00, 261.63] },
      { root: 196.00, tones: [246.94, 293.66] },
      { root: 164.81, tones: [196.00, 246.94] }
    ];
    function note(freq, dur, gain, type, delay) {
      const ctx = Sound.ctx;
      if (!ctx || !out) return;
      const t0 = ctx.currentTime + (delay || 0);
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = type || 'triangle';
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain, t0 + 0.4);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(out);
      o.start(t0); o.stop(t0 + dur + 0.05);
    }
    function playBar() {
      const p = PROG[bar % PROG.length];
      bar++;
      note(p.root / 2, 2.6, 0.045, 'sine', 0);
      note(p.root, 2.4, 0.025, 'triangle', 0);
      note(p.tones[0], 2.2, 0.018, 'triangle', 0.05);
      note(p.tones[1], 2.2, 0.016, 'triangle', 0.12);
      if (bar % 2 === 0) note(p.tones[1] * 2, 1.6, 0.01, 'sine', 1.2);
    }
    function start() {
      if (on) return;
      Sound.resume();
      const ctx = Sound.ctx;
      if (!ctx) return;
      out = ctx.createGain();
      out.gain.value = 0.9;
      out.connect(ctx.destination);
      on = true;
      playBar();
      timer = setInterval(playBar, 2400);
    }
    function stop() {
      on = false;
      if (timer) clearInterval(timer);
      timer = null;
      if (out) { try { out.disconnect(); } catch (e) {} out = null; }
    }
    return { start: start, stop: stop, get on() { return on; } };
  })();

  /* ============================================================
     ٥) الرسم والمشهد
     ============================================================ */
  const host = document.getElementById('scene');
  let renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', alpha: false });
  } catch (e) {
    document.getElementById('bootErr').classList.add('show');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.outputColorSpace = T.SRGBColorSpace;
  host.appendChild(renderer.domElement);

  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 400);
  camera.position.set(0, 5.2, 11.6);
  camera.lookAt(0, 1, -20);

  const world = RR.track.createWorld(scene, renderer);

  /* عربية اللاعب */
  const player = RR.car.build(save.look.paint, { detail: true, spoiler: save.look.spoiler });
  RR.car.applyLook(player, save.look);
  player.position.set(0, 0, 0);
  scene.add(player);

  /* أنوار العربية الأمامية */
  const headTarget = new T.Object3D();
  headTarget.position.set(0, 0.1, -30);
  player.add(headTarget);
  const headlights = [];
  for (const sx of [-0.6, 0.6]) {
    const sl = new T.SpotLight(0xfff3d0, 0, 85, 0.62, 0.55, 1.15);
    sl.position.set(sx, 0.58, -2.0);
    sl.target = headTarget;
    player.add(sl);
    headlights.push(sl);
  }

  RR.game = { player: player, scene: scene, camera: camera, renderer: renderer, world: world, save: save, Sound: Sound, Music: Music };

  /* ============================================================
     ٦) مخزون العقبات والعملات
     ============================================================ */
  const CAR_COLORS = [0x3a86ff, 0xf1c40f, 0x2ec4b6, 0xff7b00, 0x9b5de5, 0x00b4d8, 0xe76f51, 0x8ac926];
  const barrierTex = RR.track.barrierTexture();
  const barrierMat = new T.MeshLambertMaterial({ map: barrierTex });
  const barrierGeo = new T.BoxGeometry(2.9, 0.95, 0.34);
  const postGeo = new T.BoxGeometry(0.15, 0.5, 0.15);
  const postMat = new T.MeshLambertMaterial({ color: 0x8a94ad });

  function buildBarrier() {
    const g = new T.Group();
    const bar = new T.Mesh(barrierGeo, barrierMat);
    bar.position.y = 0.86;
    bar.castShadow = true;
    g.add(bar);
    for (const sx of [-1.25, 1.25]) {
      const p = new T.Mesh(postGeo, postMat);
      p.position.set(sx, 0.25, 0);
      g.add(p);
    }
    return g;
  }

  const carPool = [];
  const barrierPool = [];
  for (let i = 0; i < 12; i++) {
    const c = RR.car.build(CAR_COLORS[i % CAR_COLORS.length], { detail: false, spoiler: false });
    c.rotation.y = Math.PI;
    c.visible = false;
    scene.add(c);
    carPool.push({ mesh: c, type: 'car', active: false, lane: 1, z: 0, halfW: 0.95, halfL: 2.05 });
  }
  for (let i = 0; i < 9; i++) {
    const b = buildBarrier();
    b.visible = false;
    scene.add(b);
    barrierPool.push({ mesh: b, type: 'barrier', active: false, lane: 1, z: 0, halfW: 1.45, halfL: 0.3 });
  }

  /* العملات */
  const coinGeo = new T.CylinderGeometry(0.5, 0.5, 0.09, 14);
  coinGeo.rotateX(Math.PI / 2);
  const coinMat = new T.MeshStandardMaterial({
    color: 0xffd233, emissive: 0xffa000, emissiveIntensity: 0.6, roughness: 0.4, metalness: 0.2
  });
  const coinPool = [];
  for (let i = 0; i < 7; i++) {
    const m = new T.Mesh(coinGeo, coinMat);
    m.position.set(0, 1.1, -300);
    m.visible = false;
    scene.add(m);
    coinPool.push({ mesh: m, active: false, z: 0, lane: 1 });
  }

  /* ============================================================
     ٧) حالة اللعب
     ============================================================ */
  const LANES = RR.track.LANES;
  const SPAWN_Z = -135;
  const DESPAWN_Z = 14;
  const CYCLE = 150;                 // ثواني دورة اليوم الكاملة
  const PLAYER_HW = RR.car.HALF_W - 0.06;
  const PLAYER_HL = RR.car.HALF_L - 0.12;
  const STEP = 1 / 60;               // خطوة الفيزيك الثابتة

  let state = 'ready';               // ready | playing | paused | over | stageclear | garage | win
  let stageIdx = save.stage - 1;
  let cfg = STAGES[stageIdx];
  let diff = DIFFS[save.difficulty];
  let lane = 1;
  let lanePos = 0;
  let laneVel = 0;
  let scoreF = 0;
  let runBase = 0;
  let coinsRun = 0;
  let shieldLeft = 0;
  let invuln = 0;
  let speed = 26;
  let speedTarget = 26;
  let boost = 0;
  let boostCool = 0;
  let spawnTimer = 0;
  let coinTimer = 0;
  let spawnInterval = 1.2;
  let timeOfDay = cfg.t;
  let shake = 0;
  let camX = 0;
  let elapsed = 0;
  let frames = 0;
  let lastSpeedSound = 0;
  let steerVis = 0;
  let brakeVis = 0;
  let garageReturn = 'start';

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  const stageScore = function () { return Math.floor(scoreF); };
  const totalScore = function () { return runBase + stageScore(); };
  const mult = function () { return MULT[Math.min(save.levels.engine, MULT.length - 1)]; };
  const speedMul = function () { return 1 + 0.055 * save.levels.engine; };
  const laneSpeed = function () { return 8 + 3.2 * save.levels.handling; };
  const playerSpeed = function () { return (cfg.speed * diff.speed * speedMul()) + boost; };

  /* ============================================================
     ٨) HUD
     ============================================================ */
  function pushHud() {
    RR.ui.setHud({
      score: stageScore(), best: save.best, coins: save.coins,
      stage: stageIdx + 1, stages: STAGES.length, target: cfg.target,
      shield: shieldLeft, speed: Math.round(speed * 3.6), progress: (stageScore() / cfg.target) * 100
    });
  }

  /* ============================================================
     ٩) بدء / إيقاف
     ============================================================ */
  function resetWorld() {
    carPool.forEach(function (o) { o.active = false; o.mesh.visible = false; });
    barrierPool.forEach(function (o) { o.active = false; o.mesh.visible = false; });
    coinPool.forEach(function (o) { o.active = false; o.mesh.visible = false; });
    lane = 1; lanePos = 0; laneVel = 0; steerVis = 0;
    player.position.set(0, 0, 0);
    player.rotation.set(0, 0, 0);
    scoreF = 0; coinsRun = 0;
    shieldLeft = save.levels.shield;
    invuln = 0;
    boost = 0; boostCool = 0;
    speed = playerSpeed();
    speedTarget = speed;
    spawnTimer = 0;
    spawnInterval = cfg.spawn * diff.spawn;
    coinTimer = 0;
    shake = 0; camX = 0;
    timeOfDay = cfg.t;
    pushHud();
  }

  function startStage(i) {
    stageIdx = clamp(i, 0, STAGES.length - 1);
    cfg = STAGES[stageIdx];
    diff = DIFFS[save.difficulty];
    resetWorld();
    RR.ui.hideAll();
    RR.ui.hudVisible(true);
    state = 'playing';
    Sound.resume();
    Sound.engineOn();
    Music.start();
    RR.ui.toast('المرحلة ' + (stageIdx + 1) + ' — ' + cfg.name, 1600);
  }

  function startGame() {
    runBase = 0;
    startStage(save.stage - 1);
  }

  function pauseGame() {
    if (state !== 'playing') return;
    state = 'paused';
    Sound.engineOff();
    document.getElementById('pauseScore').textContent = stageScore();
    RR.ui.show('pause');
  }

  function resumeGame() {
    if (state !== 'paused') return;
    state = 'playing';
    Sound.engineOn();
    RR.ui.hideAll();
  }

  function endGame() {
    state = 'over';
    Sound.engineOff();
    RR.ui.hudVisible(false);
    Sound.crash();
    shake = 0.6;
    RR.ui.flash('crash');
    world.burstSparks(player.position.x, 0.7, -1.4, 40);
    const isBest = totalScore() > save.best;
    if (isBest) { save.best = totalScore(); saveDirty = true; saveNow(); }
    document.getElementById('finalScore').textContent = stageScore();
    document.getElementById('overSub').innerHTML =
      'إجمالي الجولة: <b>' + totalScore() + '</b> · أعلى نتيجة: <b>' + save.best + '</b>';
    document.getElementById('newBest').classList.toggle('hidden', !isBest);
    RR.ui.show('over');
    pushHud();
  }

  function stageClear() {
    state = 'stageclear';
    Sound.engineOff();
    RR.ui.hudVisible(false);
    Sound.stageWin();
    const bonus = 10 + stageIdx * 3;
    save.coins += bonus;
    const last = stageIdx >= STAGES.length - 1;
    if (!last) save.stage = Math.max(save.stage, stageIdx + 2);
    saveDirty = true; saveNow();
    document.getElementById('stageDoneNum').textContent = stageIdx + 1;
    document.getElementById('stageName').textContent = cfg.name;
    document.getElementById('stgScore').textContent = stageScore();
    document.getElementById('stgCoins').textContent = coinsRun;
    document.getElementById('stageBonus').textContent = '+' + bonus + ' عملة';
    document.getElementById('stageKicker').textContent = last ? 'FINAL STAGE CLEAR' : 'STAGE CLEAR';
    document.getElementById('toShopBtn').textContent = last ? '★ شوف النهاية' : '⚙ الجاراج وكمّل';
    RR.ui.show('stage');
    pushHud();
  }

  function winGame() {
    state = 'win';
    Sound.engineOff();
    RR.ui.hudVisible(false);
    if (totalScore() > save.best) { save.best = totalScore(); saveDirty = true; }
    save.stage = 1;
    saveNow();
    document.getElementById('winScore').textContent = totalScore();
    document.getElementById('winCoins').textContent = save.coins;
    document.getElementById('winBest').textContent = save.best;
    RR.ui.show('win');
    pushHud();
  }

  function nextStage() {
    runBase += stageScore();
    if (stageIdx >= STAGES.length - 1) { winGame(); return; }
    startStage(stageIdx + 1);
  }

  /* ============================================================
     ١٠) الجاراج
     ============================================================ */
  function garageData() {
    return {
      coins: save.coins,
      levels: save.levels,
      look: save.look,
      perf: PERF,
      paints: PAINTS,
      rims: RIMS,
      toggles: TOGGLES
    };
  }

  function openGarage(from) {
    garageReturn = from || 'start';
    state = 'garage';
    Sound.engineOff();
    RR.ui.hudVisible(false);
    RR.ui.renderGarage(garageData());
    RR.ui.show('garage');
  }

  function closeGarage() {
    if (garageReturn === 'stage') { nextStage(); return; }
    if (garageReturn === 'win') { state = 'win'; RR.ui.show('win'); return; }
    state = 'ready';
    timeOfDay = 0.58;
    RR.ui.renderStart(startData());
    RR.ui.show('start');
  }

  function buyUpgrade(key) {
    const u = PERF.filter(function (x) { return x.key === key; })[0];
    if (!u) return;
    const lvl = save.levels[key] || 0;
    if (lvl >= u.max) return;
    const price = u.cost[lvl];
    if (save.coins < price) { RR.ui.toast('محتاج عملات أكتر'); return; }
    save.coins -= price;
    save.levels[key] = lvl + 1;
    saveDirty = true; saveNow();
    Sound.buy();
    RR.ui.renderGarage(garageData());
    pushHud();
    RR.ui.nitroAvailable(save.levels.nitro > 0);
    RR.ui.toast(u.name + ' مستوى ' + (lvl + 1));
  }

  function setLook(key, val) {
    if (key === 'paint') save.look.paint = Number(val);
    else if (key === 'rim') save.look.rim = val;
    saveDirty = true; saveNow();
    applyPlayerLook();
    RR.ui.renderGarage(garageData());
  }

  function toggleLook(key) {
    save.look[key] = !save.look[key];
    saveDirty = true; saveNow();
    applyPlayerLook();
    RR.ui.renderGarage(garageData());
    Sound.buy();
  }

  function applyPlayerLook() {
    RR.car.applyLook(player, save.look);
    player.userData.spoiler.visible = !!save.look.spoiler;
    if (player.userData.glow) player.userData.glow.visible = !!save.look.underglow;
  }

  /* ============================================================
     ١١) توليد العقبات
     ============================================================ */
  function laneBusy(l) {
    for (let i = 0; i < carPool.length; i++) {
      const o = carPool[i];
      if (o.active && o.lane === l && o.z > SPAWN_Z + 22) return true;
    }
    for (let i = 0; i < barrierPool.length; i++) {
      const o = barrierPool[i];
      if (o.active && o.lane === l && o.z > SPAWN_Z + 22) return true;
    }
    return false;
  }

  function freePool(pool) {
    for (let i = 0; i < pool.length; i++) if (!pool[i].active) return pool[i];
    return null;
  }

  function spawnOne() {
    const isCar = Math.random() < cfg.cars * (diff.carChance / 0.56);
    const pool = isCar ? carPool : barrierPool;
    const o = freePool(pool);
    if (!o) return;
    const free = [0, 1, 2].filter(function (l) { return !laneBusy(l); });
    if (!free.length) return;
    const l = free[(Math.random() * free.length) | 0];
    o.active = true;
    o.lane = l;
    o.z = SPAWN_Z - Math.random() * 8;
    o.mesh.position.set(LANES[l], 0, o.z);
    o.mesh.visible = true;
  }

  function spawnCoin() {
    const o = freePool(coinPool);
    if (!o) return;
    const nearObs = function (l) {
      return carPool.concat(barrierPool).some(function (x) {
        return x.active && x.lane === l && x.z > SPAWN_Z - 22 && x.z < SPAWN_Z + 50;
      });
    };
    const free = [0, 1, 2].filter(function (l) { return !laneBusy(l) && !nearObs(l); });
    if (!free.length) return;
    const l = free[(Math.random() * free.length) | 0];
    o.active = true;
    o.lane = l;
    o.z = SPAWN_Z - Math.random() * 10;
    o.mesh.position.set(LANES[l], 1.1, o.z);
    o.mesh.visible = true;
  }

  function addScore(pts) {
    scoreF += pts;
    pushHud();
    if (stageScore() >= cfg.target) stageClear();
  }

  /* ============================================================
     ١٢) خطوة الفيزيك (ثابتة 1/60)
     ============================================================ */
  function stepPhysics(dt) {
    elapsed += dt;
    if (invuln > 0) invuln = Math.max(0, invuln - dt);
    if (boost > 0) boost = Math.max(0, boost - dt * 9);
    if (boostCool > 0) boostCool = Math.max(0, boostCool - dt);

    /* سرعة العربية بتقرب من الهدف بنعومة (تسارع) */
    const accel = 2.2 + 1.1 * save.levels.accel;
    speedTarget = playerSpeed();
    speed += (speedTarget - speed) * Math.min(1, dt * accel);

    /* حركة المسار */
    const tx = LANES[lane];
    const k = laneSpeed();
    const diffX = tx - lanePos;
    laneVel += diffX * k * k * dt * 0.5;
    laneVel *= Math.max(0, 1 - dt * (5 + save.levels.handling * 1.6));
    lanePos += laneVel * dt;
    if (Math.abs(tx - lanePos) < 0.004 && Math.abs(laneVel) < 0.05) { lanePos = tx; laneVel = 0; }
    player.position.x = lanePos;
    const lean = clamp(-laneVel * 0.035, -0.09, 0.09);
    player.rotation.z += (lean - player.rotation.z) * Math.min(1, dt * 10);
    steerVis += (clamp(laneVel * 0.05, -0.35, 0.35) - steerVis) * Math.min(1, dt * 8);

    /* العالم */
    const d = speed * dt;
    world.scrollWorld(d, dt);
    if (Math.random() < dt * 22 && speed > 30) world.spawnDust(lanePos, 2.2);
    world.updateDust(dt, speed);
    world.updateSparks(dt);
    world.updateRain(dt, speed, cfg.rain);
    world.updateSpeedLines(dt, speed);
    timeOfDay = (timeOfDay + dt / CYCLE) % 1;
    world.updateLight(timeOfDay, 1);
    const hi = 150 * world.night + 12;
    headlights.forEach(function (l) { l.intensity = hi; });

    /* توليد */
    spawnTimer += dt;
    const ramp = clamp(1 - (scoreF / cfg.target) * 0.18, 0.82, 1);
    if (spawnTimer >= spawnInterval * ramp) {
      spawnTimer = 0;
      spawnOne();
      if (scoreF > 6 && Math.random() < 0.10 + stageIdx * 0.04) spawnOne();
    }
    coinTimer += dt;
    if (coinTimer >= 2.0) { coinTimer = -Math.random() * 0.8; spawnCoin(); }

    /* العقبات */
    const npcExtra = diff.extra;
    for (let p = 0; p < 2; p++) {
      const pool = p === 0 ? carPool : barrierPool;
      for (let i = 0; i < pool.length; i++) {
        const o = pool[i];
        if (!o.active) continue;
        o.z += (speed + (o.type === 'car' ? npcExtra : 0)) * dt;
        o.mesh.position.z = o.z;
        if (o.type === 'car') RR.car.animate(o.mesh, dt, speed + npcExtra, { brake: false });

        /* تصادم AABB */
        if (invuln <= 0 &&
            Math.abs(o.z) < o.halfL + PLAYER_HL &&
            Math.abs(o.mesh.position.x - lanePos) < o.halfW + PLAYER_HW) {
          if (shieldLeft > 0) {
            shieldLeft--;
            invuln = 1.1;
            shake = 0.35;
            o.active = false; o.mesh.visible = false;
            Sound.shieldHit();
            RR.ui.flash('shield');
            world.burstSparks(o.mesh.position.x, 0.7, o.z, 16);
            pushHud();
            continue;
          }
          endGame();
          return;
        }

        if (o.z > DESPAWN_Z) {
          o.active = false;
          o.mesh.visible = false;
          addScore(mult());
          if (state !== 'playing') return;
        }
      }
    }

    /* العملات */
    for (let i = 0; i < coinPool.length; i++) {
      const c = coinPool[i];
      if (!c.active) continue;
      c.z += speed * dt;
      c.mesh.position.z = c.z;
      c.mesh.rotation.y += dt * 3.2;
      c.mesh.position.y = 1.1 + Math.sin(elapsed * 2.4 + c.z * 0.2) * 0.08;
      if (Math.abs(c.z) < 2.0 && Math.abs(c.mesh.position.x - lanePos) < 1.4) {
        c.active = false; c.mesh.visible = false;
        coinsRun++;
        save.coins += 2;
        saveDirty = true;
        Sound.coin();
        addScore(4 * mult());
        if (state !== 'playing') return;
        continue;
      }
      if (c.z > DESPAWN_Z) { c.active = false; c.mesh.visible = false; }
    }
  }

  /* ============================================================
     ١٣) الكاميرا
     ============================================================ */
  function updateCamera(dt) {
    const px = lanePos;
    camX += (px * 0.65 - camX) * Math.min(1, dt * 5);
    const sp = clamp((speed - 26) / 26, 0, 1.4);
    const targetY = 5.4 + sp * 0.5;
    camera.position.x += (camX - camera.position.x) * Math.min(1, dt * 7);
    camera.position.y += (targetY - camera.position.y) * Math.min(1, dt * 3.5);
    camera.position.z = 12.1 - sp * 1.4;

    if (shake > 0) {
      shake = Math.max(0, shake - dt * 1.8);
      const s = shake * shake;
      camera.position.x += (Math.random() - 0.5) * s * 1.4;
      camera.position.y += (Math.random() - 0.5) * s * 1.0;
      camera.position.z += (Math.random() - 0.5) * s * 0.8;
    }
    camera.lookAt(px * 0.65, 1.0, -21);
    camera.rotateZ(clamp(-(laneVel * 0.006), -0.03, 0.03));
    const wantFov = 62 + sp * 5 + boost * 0.35;
    if (Math.abs(camera.fov - wantFov) > 0.05) {
      camera.fov += (wantFov - camera.fov) * Math.min(1, dt * 3);
      camera.updateProjectionMatrix();
    }
  }

  /* ============================================================
     ١٤) الحلقة الرئيسية
     ============================================================ */
  const clock = new T.Clock();
  let acc = 0;

  function tick() {
    requestAnimationFrame(tick);
    const raw = clock.getDelta();
    const dt = Math.min(raw, 0.1);          // حماية من القفزات الكبيرة

    if (state === 'playing') {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 6) {
        stepPhysics(STEP);
        acc -= STEP;
        guard++;
        if (state !== 'playing') break;
      }
      if (guard >= 6) acc = 0;
      if (Math.abs(speed - lastSpeedSound) > 0.5) {
        lastSpeedSound = speed;
        Sound.setSpeed(speed);
      }
    } else {
      acc = 0;
      if (state === 'over') {
        if (shake > 0) shake = Math.max(0, shake - dt * 1.8);
        world.updateSparks(dt);
      }
      world.updateLight(timeOfDay, state === 'ready' ? 0.35 : 1);
    }

    RR.car.animate(player, dt, state === 'playing' ? speed : 0, {
      steer: steerVis,
      brake: state === 'over' || boost > 0,
      nitro: boost > 0 && save.look.nitro
    });
    updateCamera(dt);
    renderer.render(scene, camera);
    frames++;
  }

  /* ============================================================
     ١٥) الإدخال
     ============================================================ */
  function moveLane(dir) {
    if (state !== 'playing') return;
    const t = clamp(lane + dir, 0, 2);
    if (t !== lane) { lane = t; Sound.lane(); }
  }

  function useNitro() {
    if (state !== 'playing') return;
    if (save.levels.nitro <= 0) { RR.ui.toast('النيترو مش متطوّر'); return; }
    if (boostCool > 0) return;
    boost = 7 + save.levels.nitro * 3;
    boostCool = 4.5;
    Sound.nitro();
    RR.ui.flash('shield');
  }

  const leftBtn = document.getElementById('leftBtn');
  const rightBtn = document.getElementById('rightBtn');

  function bindHold(btn, dir) {
    let timer = null;
    function go(e) {
      e.preventDefault();
      moveLane(dir);
      if (timer) clearInterval(timer);
      timer = setInterval(function () { moveLane(dir); }, 190);
    }
    function stop() { if (timer) { clearInterval(timer); timer = null; } }
    btn.addEventListener('pointerdown', go);
    btn.addEventListener('pointerup', stop);
    btn.addEventListener('pointercancel', stop);
    btn.addEventListener('pointerleave', stop);
  }
  bindHold(leftBtn, -1);
  bindHold(rightBtn, 1);

  window.addEventListener('keydown', function (e) {
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
      if (state === 'playing') { e.preventDefault(); moveLane(-1); }
    } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
      if (state === 'playing') { e.preventDefault(); moveLane(1); }
    } else if (k === ' ' || e.code === 'Space') {
      e.preventDefault();
      if (state === 'playing') pauseGame();
      else if (state === 'paused') resumeGame();
      else if (state === 'ready') startGame();
    } else if (k === 'Enter' && state === 'ready') {
      startGame();
    } else if (k === 'n' || k === 'N') {
      useNitro();
    }
  });

  /* سحب بالإصبع */
  let touchX = null;
  const app = document.getElementById('app');
  app.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button')) return;
    touchX = e.clientX;
  }, { passive: true });
  app.addEventListener('pointerup', function (e) {
    if (touchX === null || e.target.closest('button')) { touchX = null; return; }
    const dx = e.clientX - touchX;
    if (Math.abs(dx) > 32) moveLane(dx > 0 ? -1 : 1);
    touchX = null;
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (document.hidden && state === 'playing') pauseGame();
  });

  window.addEventListener('resize', function () {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
  });
  window.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  /* ============================================================
     ١٦) ربط الواجهة
     ============================================================ */
  function startData() {
    return {
      best: save.best, coins: save.coins, stage: save.stage,
      stages: STAGES.length, difficulty: save.difficulty,
      diffHint: DIFFS[save.difficulty].hint
    };
  }

  RR.ui.bind({
    start: startGame,
    openGarage: openGarage,
    closeGarage: closeGarage,
    resume: resumeGame,
    restart: function () { startStage(stageIdx); },
    quit: function () {
      state = 'ready';
      timeOfDay = 0.58;
      Sound.engineOff();
      RR.ui.renderStart(startData());
      RR.ui.show('start');
      RR.ui.hudVisible(false);
    },
    again: function () { runBase = 0; startStage(stageIdx); },
    toShop: function () {
      if (stageIdx >= STAGES.length - 1) { nextStage(); return; }
      openGarage('stage');
    },
    playAgain: function () {
      save.stage = 1; saveNow();
      runBase = 0;
      timeOfDay = 0.58;
      RR.ui.renderStart(startData());
      RR.ui.show('start');
      RR.ui.hudVisible(false);
      state = 'ready';
    },
    pauseToggle: function () {
      if (state === 'playing') pauseGame();
      else if (state === 'paused') resumeGame();
    },
    toggleMute: function () { return Sound.toggle(); },
    nitro: useNitro,
    setDifficulty: function (d) {
      if (!DIFFS[d]) return;
      save.difficulty = d;
      diff = DIFFS[d];
      saveDirty = true; saveNow();
      RR.ui.renderStart(startData());
    },
    buy: buyUpgrade,
    setLook: setLook,
    toggleLook: toggleLook
  });

  document.getElementById('muteBtn').textContent = Sound.muted ? '🔇' : '🔊';

  /* ============================================================
     ١٧) التشغيل
     ============================================================ */
  applyPlayerLook();
  RR.ui.nitroAvailable(save.levels.nitro > 0);
  timeOfDay = 0.58;                 // منظر الغروب في الشاشة الرئيسية
  world.updateLight(timeOfDay, 0.35);
  pushHud();
  RR.ui.hudVisible(false);
  RR.ui.renderStart(startData());
  RR.ui.show('start');
  renderer.compile(scene, camera);
  tick();

  setTimeout(function () {
    if (!window.__booted) document.getElementById('bootErr').classList.add('show');
  }, 8000);

  /* ============================================================
     ١٨) خطاف للاختبار (مايأثرش على اللعب)
     ============================================================ */
  window.__game = {
    get state() { return state; },
    get stage() { return stageIdx + 1; },
    get stageName() { return cfg.name; },
    get target() { return cfg.target; },
    get score() { return stageScore(); },
    get total() { return totalScore(); },
    get best() { return save.best; },
    get coins() { return save.coins; },
    get shield() { return shieldLeft; },
    get lane() { return lane; },
    get speed() { return +speed.toFixed(2); },
    get night() { return +world.night.toFixed(2); },
    get rain() { return +world.rainLevel.toFixed(2); },
    get frames() { return frames; },
    get calls() { return renderer.info.render.calls; },
    get tris() { return renderer.info.render.triangles; },
    get px() { return +lanePos.toFixed(3); },
    get levels() { return JSON.parse(JSON.stringify(save.levels)); },
    get look() { return JSON.parse(JSON.stringify(save.look)); },
    get activeObs() { return carPool.concat(barrierPool).filter(function (o) { return o.active; }).length; },
    start: startGame,
    pause: pauseGame,
    resume: resumeGame,
    move: moveLane,
    nitro: useNitro,
    buy: buyUpgrade,
    shop: function () { openGarage('start'); },
    setLook: setLook,
    toggleLook: toggleLook,
    next: nextStage,
    setTime: function (t) { timeOfDay = ((t % 1) + 1) % 1; world.updateLight(timeOfDay, 1); },
    addCoins: function (n) { save.coins += n; saveDirty = true; pushHud(); },
    setShield: function (n) { shieldLeft = n; pushHud(); },
    obstacles: function () {
      return carPool.concat(barrierPool).filter(function (o) { return o.active; })
        .map(function (o) { return { lane: o.lane, z: +o.z.toFixed(1), type: o.type }; });
    },
    sim: function (sec) {
      const n = Math.min(9000, Math.round(sec / STEP));
      for (let i = 0; i < n && state === 'playing'; i++) stepPhysics(STEP);
      return { state: state, stage: stageIdx + 1, score: stageScore(), total: totalScore() };
    }
  };

  window.__booted = true;
})(window.RR);
