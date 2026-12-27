/* ===== track.js ===== */
/* ============================================================
   track.js — عالم اللعبة
   الطريق، المدينة، النخل، أعمدة النور، السما، المطر، والمؤثرات.
   كل حاجة بتتحرك بحركة تكرارية (scroll) عشان تفضل خفيفة.
   ============================================================ */
window.RR = window.RR || {};

(function (RR) {
  'use strict';
  const T = THREE;

  const LANE_W = 3.55;
  const LANES = [-LANE_W, 0, LANE_W];
  const ROAD_W = 11.0;
  const ROAD_LEN = 420;

  /* ---------- نسيج الأسفلت ---------- */
  function asphaltTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#2b303c'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 2600; i++) {
      const v = 20 + Math.random() * 60;
      g.fillStyle = 'rgba(' + (v | 0) + ',' + ((v + 4) | 0) + ',' + ((v + 12) | 0) + ',' + (0.25 + Math.random() * 0.5) + ')';
      g.fillRect(Math.random() * 128, Math.random() * 128, 1.6, 1.6);
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.repeat.set(3, 60);
    return t;
  }

  /* ---------- نسيج العمارات ---------- */
  function buildingTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    const g = c.getContext('2d');
    g.fillStyle = '#101728'; g.fillRect(0, 0, 64, 128);
    for (let y = 6; y < 122; y += 9) {
      for (let x = 5; x < 60; x += 9) {
        if (Math.random() < 0.5) {
          const warm = Math.random() < 0.65;
          g.fillStyle = warm ? 'rgba(255,206,128,.95)' : 'rgba(150,205,255,.9)';
          g.fillRect(x, y, 4, 5);
        }
      }
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return t;
  }

  /* ---------- نسيج الحاجز ---------- */
  function barrierTexture() {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 32;
    const g = c.getContext('2d');
    g.fillStyle = '#f0a018'; g.fillRect(0, 0, 64, 32);
    g.fillStyle = '#f4f7ff';
    for (let x = -32; x < 64; x += 22) {
      g.beginPath();
      g.moveTo(x, 0); g.lineTo(x + 11, 0); g.lineTo(x + 11 - 30, 32); g.lineTo(x - 30, 32);
      g.closePath(); g.fill();
    }
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    return t;
  }

  /* ---------- هالة دائرية (للشمس/القمر/النجوم) ---------- */
  function radialTexture(inner, outer) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(64, 64, 2, 64, 64, 64);
    grd.addColorStop(0, inner);
    grd.addColorStop(0.35, inner);
    grd.addColorStop(1, outer);
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return new T.CanvasTexture(c);
  }

  /* ============================================================
     إنشاء العالم
     ============================================================ */
  function createWorld(scene, renderer) {
    const world = {
      LANES: LANES, LANE_W: LANE_W, ROAD_W: ROAD_W,
      night: 0, rainLevel: 0, rainTarget: 0
    };

    /* ---------- السما ---------- */
    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 8; skyCanvas.height = 256;
    const skyCtx = skyCanvas.getContext('2d');
    const skyTex = new T.CanvasTexture(skyCanvas);
    skyTex.colorSpace = T.SRGBColorSpace;
    scene.background = skyTex;

    /* ---------- خريطة انعكاس (بيئة) — بتخلّي الدهان والزجاج يلمعوا ---------- */
    const envMaps = (function () {
      const pmrem = new T.PMREMGenerator(renderer);
      const out = [];
      const sets = [
        ['#cfe4ff', '#8fb6d8', '#2a3d2a'],   // نهار
        ['#3a2a5e', '#ff8a5c', '#241f33'],   // غروب
        ['#060b1a', '#1b2650', '#0a0f1e']    // ليل
      ];
      for (let k = 0; k < sets.length; k++) {
        const es = new T.Scene();
        const geo = new T.SphereGeometry(60, 12, 10);
        const pos = geo.attributes.position;
        const cols = new Float32Array(pos.count * 3);
        const top = new T.Color(sets[k][0]), mid = new T.Color(sets[k][1]), bot = new T.Color(sets[k][2]);
        const c = new T.Color();
        for (let i = 0; i < pos.count; i++) {
          const t = (pos.getY(i) / 60 + 1) / 2;      // 0 = تحت، 1 = فوق
          if (t > 0.5) c.copy(mid).lerp(top, (t - 0.5) * 2);
          else c.copy(bot).lerp(mid, t * 2);
          cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
        }
        geo.setAttribute('color', new T.BufferAttribute(cols, 3));
        const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }));
        es.add(m);
        const rt = pmrem.fromScene(es, 0.02, 0.1, 200);
        out.push(rt.texture);
        geo.dispose(); m.material.dispose();
      }
      pmrem.dispose();
      return out;
    })();
    scene.environment = envMaps[0];

    /* ---------- ضباب ---------- */
    const fog = new T.Fog(0x223, 85, 265);
    scene.fog = fog;

    /* ---------- إضاءة ---------- */
    const hemi = new T.HemisphereLight(0xa8c8ff, 0x141428, 1.0);
    scene.add(hemi);

    const sun = new T.DirectionalLight(0xfff2d6, 2.2);
    sun.position.set(12, 24, 10);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.left = -18;
    sun.shadow.camera.right = 18;
    sun.shadow.camera.top = 30;
    sun.shadow.camera.bottom = -30;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 80;
    sun.shadow.bias = -0.0012;
    sun.shadow.normalBias = 0.025;
    scene.add(sun, sun.target);

    /* ---------- الشمس / القمر ---------- */
    const sunSprite = new T.Sprite(new T.SpriteMaterial({
      map: radialTexture('rgba(255,250,232,1)', 'rgba(255,170,90,0)'),
      transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending
    }));
    sunSprite.scale.set(14, 14, 1);
    sunSprite.position.set(-38, 40, -150);
    scene.add(sunSprite);

    const sunGlow = new T.Sprite(new T.SpriteMaterial({
      map: radialTexture('rgba(255,214,150,.55)', 'rgba(255,140,60,0)'),
      transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending
    }));
    sunGlow.scale.set(42, 42, 1);
    sunGlow.position.set(-38, 40, -152);
    scene.add(sunGlow);

    const moon = new T.Sprite(new T.SpriteMaterial({
      map: radialTexture('rgba(226,238,255,1)', 'rgba(150,180,255,0)'),
      transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending
    }));
    moon.scale.set(9, 9, 1);
    moon.position.set(42, 46, -150);
    scene.add(moon);

    /* ---------- النجوم ---------- */
    const starGeo = new T.BufferGeometry();
    const SN = 260;
    const starPos = new Float32Array(SN * 3);
    for (let i = 0; i < SN; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 420;
      starPos[i * 3 + 1] = 24 + Math.random() * 80;
      starPos[i * 3 + 2] = -60 - Math.random() * 240;
    }
    starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
    const starMat = new T.PointsMaterial({
      color: 0xbcd0ff, size: 0.6, transparent: true, opacity: 0,
      depthWrite: false, fog: false, sizeAttenuation: true
    });
    const stars = new T.Points(starGeo, starMat);
    scene.add(stars);

    /* ---------- الأرض ---------- */
    const groundMat = new T.MeshLambertMaterial({ color: 0x1a2a22 });
    const ground = new T.Mesh(new T.PlaneGeometry(500, 500), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.07, -120);
    ground.receiveShadow = true;
    scene.add(ground);

    /* ---------- الطريق ---------- */
    const asphalt = asphaltTexture();
    const roadMat = new T.MeshStandardMaterial({
      map: asphalt, color: 0xffffff, roughness: 0.66, metalness: 0.02, envMapIntensity: 0.10
    });
    const road = new T.Mesh(new T.PlaneGeometry(ROAD_W, ROAD_LEN), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0, -150);
    road.receiveShadow = true;
    scene.add(road);

    /* أكتاف الطريق */
    const shoulderMat = new T.MeshLambertMaterial({ color: 0x39445c });
    for (const s of [-1, 1]) {
      const sh = new T.Mesh(new T.PlaneGeometry(0.6, ROAD_LEN), shoulderMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(s * (ROAD_W / 2 + 0.3), 0.008, -150);
      sh.receiveShadow = true;
      scene.add(sh);
    }

    /* خطوط جانبية متصلة */
    const edgeMat = new T.MeshBasicMaterial({ color: 0xdfe8ff, transparent: true, opacity: 0.9 });
    for (const s of [-1, 1]) {
      const e = new T.Mesh(new T.PlaneGeometry(0.14, ROAD_LEN), edgeMat);
      e.rotation.x = -Math.PI / 2;
      e.position.set(s * (ROAD_W / 2 - 0.35), 0.012, -150);
      scene.add(e);
    }

    /* خطوط متقطعة في النص */
    const dashGeo = new T.PlaneGeometry(0.16, 3.2);
    dashGeo.rotateX(-Math.PI / 2);
    const dashMat = new T.MeshBasicMaterial({ color: 0xf0f5ff, transparent: true, opacity: 0.92 });
    const DASH_GAP = 9;
    const DASH_N = 26;
    const dashes = new T.InstancedMesh(dashGeo, dashMat, DASH_N * 2);
    const dm = new T.Matrix4();
    let di = 0;
    for (const bx of [-LANE_W / 2, LANE_W / 2]) {
      for (let i = 0; i < DASH_N; i++) {
        dm.makeTranslation(bx, 0.014, 10 - i * DASH_GAP);
        dashes.setMatrixAt(di++, dm);
      }
    }
    dashes.instanceMatrix.needsUpdate = true;
    scene.add(dashes);

    /* حواجز معدنية على الجانبين */
    const railMat = new T.MeshLambertMaterial({ color: 0x6b7891 });
    for (const s of [-1, 1]) {
      const rail = new T.Mesh(new T.BoxGeometry(0.16, 0.5, ROAD_LEN), railMat);
      rail.position.set(s * (ROAD_W / 2 + 0.95), 0.55, -150);
      rail.castShadow = true;
      scene.add(rail);
    }

    /* ---------- المدينة ---------- */
    const bldTex = buildingTexture();
    const bldMats = [0x93a0bb, 0x76829e, 0xa7b3c9, 0x6b7691].map(function (c) {
      return new T.MeshLambertMaterial({
        color: c, map: bldTex, emissive: 0xffffff,
        emissiveMap: bldTex, emissiveIntensity: 0
      });
    });
    const roofMat = new T.MeshLambertMaterial({ color: 0x2c3550 });
    const buildings = [];
    for (let i = 0; i < 26; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const w = 6 + Math.random() * 12;
      const h = 7 + Math.random() * 26;
      const b = new T.Mesh(new T.BoxGeometry(w, h, w * 0.85), bldMats[i % bldMats.length]);
      b.position.set(side * (27 + Math.random() * 34), h / 2 - 0.4, -26 - i * 8 - Math.random() * 9);
      scene.add(b);
      buildings.push(b);
      /* سطح + صندوق خدمات فوق المبنى */
      const roof = new T.Mesh(new T.BoxGeometry(w * 0.98, 0.35, w * 0.83), roofMat);
      roof.position.set(b.position.x, h - 0.15, b.position.z);
      scene.add(roof);
      if (Math.random() < 0.6) {
        const box = new T.Mesh(new T.BoxGeometry(w * 0.28, 1.6, w * 0.24), roofMat);
        box.position.set(b.position.x + (Math.random() - 0.5) * w * 0.4, h + 0.8, b.position.z);
        scene.add(box);
      }
    }

    /* ---------- النخل (InstancedMesh) ---------- */
    const PALM_N = 16, PALM_SPAN = 20;
    const trunkGeo = new T.CylinderGeometry(0.13, 0.22, 4.8, 6);
    const trunkMat = new T.MeshLambertMaterial({ color: 0x6b4b2f });
    const crownGeo = new T.ConeGeometry(2.0, 1.0, 7);
    const crownMat = new T.MeshLambertMaterial({ color: 0x2f6b3a });
    const palmTrunk = new T.InstancedMesh(trunkGeo, trunkMat, PALM_N);
    const palmCrown = new T.InstancedMesh(crownGeo, crownMat, PALM_N);
    palmTrunk.castShadow = true;
    scene.add(palmTrunk, palmCrown);
    const palms = [];
    for (let i = 0; i < PALM_N; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      palms.push({
        x: side * (ROAD_W / 2 + 4.4 + Math.random() * 2.4),
        z: -16 - (i >> 1) * PALM_SPAN - Math.random() * 6,
        s: 0.85 + Math.random() * 0.4
      });
    }

    /* ---------- أعمدة النور + برك النور على الأسفلت ---------- */
    const LAMP_N = 14, LAMP_SPAN = 26;
    const poolGeo = new T.PlaneGeometry(9, 15);
    poolGeo.rotateX(-Math.PI / 2);
    const poolMat = new T.MeshBasicMaterial({
      map: radialTexture('rgba(255,226,160,.55)', 'rgba(255,200,120,0)'),
      transparent: true, opacity: 0, depthWrite: false,
      blending: T.AdditiveBlending, fog: false
    });
    const pools = new T.InstancedMesh(poolGeo, poolMat, LAMP_N);
    scene.add(pools);
    const postGeo = new T.CylinderGeometry(0.08, 0.11, 5.6, 6);
    const postMat = new T.MeshLambertMaterial({ color: 0x5a6478 });
    const headGeo = new T.SphereGeometry(0.26, 8, 6);
    const lampHeadMat = new T.MeshBasicMaterial({ color: 0x3a3f52 });
    const lampPost = new T.InstancedMesh(postGeo, postMat, LAMP_N);
    const lampHead = new T.InstancedMesh(headGeo, lampHeadMat, LAMP_N);
    scene.add(lampPost, lampHead);
    const lamps = [];
    for (let i = 0; i < LAMP_N; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      lamps.push({ x: side * (ROAD_W / 2 + 1.6), z: -20 - (i >> 1) * LAMP_SPAN });
    }

    /* ---------- المطر ---------- */
    const RAIN_N = 380;
    const rainGeo = new T.BufferGeometry();
    const rainPos = new Float32Array(RAIN_N * 3);
    for (let i = 0; i < RAIN_N; i++) {
      rainPos[i * 3] = (Math.random() - 0.5) * 44;
      rainPos[i * 3 + 1] = Math.random() * 20;
      rainPos[i * 3 + 2] = -60 + Math.random() * 70;
    }
    rainGeo.setAttribute('position', new T.BufferAttribute(rainPos, 3));
    const rainMat = new T.PointsMaterial({
      color: 0xa8c8ff, size: 0.16, transparent: true, opacity: 0,
      depthWrite: false, fog: false
    });
    const rain = new T.Points(rainGeo, rainMat);
    rain.visible = false;
    scene.add(rain);

    /* ---------- الغبار / الدخان ---------- */
    const DUST_N = 90;
    const dustGeo = new T.BufferGeometry();
    const dustPos = new Float32Array(DUST_N * 3);
    const dustLife = new Float32Array(DUST_N);
    for (let i = 0; i < DUST_N; i++) { dustPos[i * 3 + 1] = -50; dustLife[i] = 0; }
    dustGeo.setAttribute('position', new T.BufferAttribute(dustPos, 3));
    const dustMat = new T.PointsMaterial({
      color: 0xb9c6e0, size: 0.55, transparent: true, opacity: 0.5,
      depthWrite: false, sizeAttenuation: true
    });
    const dust = new T.Points(dustGeo, dustMat);
    dust.frustumCulled = false;
    scene.add(dust);
    let dustHead = 0;

    /* ---------- الشرار ---------- */
    const SPARK_N = 120;
    const sparkGeo = new T.BufferGeometry();
    const sparkPos = new Float32Array(SPARK_N * 3);
    const sparkVel = new Float32Array(SPARK_N * 3);
    const sparkLife = new Float32Array(SPARK_N);
    for (let i = 0; i < SPARK_N; i++) sparkPos[i * 3 + 1] = -50;
    sparkGeo.setAttribute('position', new T.BufferAttribute(sparkPos, 3));
    const sparkMat = new T.PointsMaterial({
      color: 0xffb347, size: 0.28, transparent: true, opacity: 1,
      depthWrite: false, blending: T.AdditiveBlending
    });
    const sparks = new T.Points(sparkGeo, sparkMat);
    sparks.frustumCulled = false;
    scene.add(sparks);
    let sparkHead = 0;

    /* ---------- خطوط السرعة ---------- */
    const SL_N = 26;
    const slGeo = new T.BufferGeometry();
    const slPos = new Float32Array(SL_N * 6);
    for (let i = 0; i < SL_N; i++) {
      const x = (Math.random() - 0.5) * 16;
      const y = 0.4 + Math.random() * 5;
      const z = -30 - Math.random() * 60;
      slPos[i * 6] = x; slPos[i * 6 + 1] = y; slPos[i * 6 + 2] = z;
      slPos[i * 6 + 3] = x; slPos[i * 6 + 4] = y; slPos[i * 6 + 5] = z + 2.4;
    }
    slGeo.setAttribute('position', new T.BufferAttribute(slPos, 3));
    const slMat = new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
    const speedLines = new T.LineSegments(slGeo, slMat);
    speedLines.frustumCulled = false;
    scene.add(speedLines);

    /* ---------- تدرّج السما والألوان ---------- */
    const KEYS = [
      { t: 0.00, sky: ['#0a1430', '#1e2f5c', '#5b4b80', '#ffb185', '#101c34'], fog: '#232244', sun: '#ffc79a', sunI: 1.6, hemiI: 0.9, star: 0.25, lamp: 0.55, road: '#5c6070', ground: '#16241d' },
      { t: 0.10, sky: ['#2f6fb5', '#5ea3dd', '#9fd0ee', '#ffe3b0', '#8fb6d8'], fog: '#bcd6ea', sun: '#fff2d6', sunI: 2.5, hemiI: 1.35, star: 0.00, lamp: 0.00, road: '#8d8f96', ground: '#2a3d2a' },
      { t: 0.45, sky: ['#3f83c4', '#68a8dd', '#a8d2ec', '#ffdca8', '#9dc0da'], fog: '#b8d2e6', sun: '#fff0d0', sunI: 2.4, hemiI: 1.3, star: 0.00, lamp: 0.00, road: '#8b8d94', ground: '#2a3d2a' },
      { t: 0.58, sky: ['#12203f', '#3a2a5e', '#8a4a5c', '#ff8a5c', '#2a2044'], fog: '#2a2450', sun: '#ffb27a', sunI: 1.9, hemiI: 0.95, star: 0.2, lamp: 0.65, road: '#5e5f68', ground: '#1d2a22' },
      { t: 0.70, sky: ['#02040c', '#060b1a', '#0e1634', '#232254', '#0a0f1e'], fog: '#0a0f1e', sun: '#8fa8ff', sunI: 0.35, hemiI: 0.7, star: 0.95, lamp: 1.0, road: '#41465a', ground: '#101827' },
      { t: 0.90, sky: ['#02040c', '#060b1a', '#0e1634', '#232254', '#0a0f1e'], fog: '#0a0f1e', sun: '#8fa8ff', sunI: 0.35, hemiI: 0.7, star: 0.95, lamp: 1.0, road: '#41465a', ground: '#101827' },
      { t: 1.00, sky: ['#0a1430', '#1e2f5c', '#5b4b80', '#ffb185', '#101c34'], fog: '#232244', sun: '#ffc79a', sunI: 1.6, hemiI: 0.9, star: 0.25, lamp: 0.55, road: '#5c6070', ground: '#16241d' }
    ];
    const SKY_POS = [0, 0.2, 0.32, 0.44, 1.0];
    const cA = new T.Color(), cB = new T.Color();

    function lerpKeys(t) {
      let i = 0;
      while (i < KEYS.length - 2 && t > KEYS[i + 1].t) i++;
      const a = KEYS[i], b = KEYS[i + 1];
      const span = (b.t - a.t) || 1;
      const u = Math.min(1, Math.max(0, (t - a.t) / span));
      const mix = function (h1, h2) {
        return '#' + cA.set(h1).lerp(cB.set(h2), u).getHexString();
      };
      return {
        sky: a.sky.map(function (h, k) { return mix(h, b.sky[k]); }),
        fog: mix(a.fog, b.fog), sun: mix(a.sun, b.sun),
        road: mix(a.road, b.road), ground: mix(a.ground, b.ground),
        sunI: a.sunI + (b.sunI - a.sunI) * u,
        hemiI: a.hemiI + (b.hemiI - a.hemiI) * u,
        star: a.star + (b.star - a.star) * u,
        lamp: a.lamp + (b.lamp - a.lamp) * u
      };
    }

    let skyLast = -1;
    function paintSky(k) {
      const g = skyCtx.createLinearGradient(0, 0, 0, 256);
      k.sky.forEach(function (c, i) { g.addColorStop(SKY_POS[i], c); });
      skyCtx.fillStyle = g;
      skyCtx.fillRect(0, 0, 8, 256);
      skyTex.needsUpdate = true;
    }

    /* ---------- تحديث ---------- */
    const dummy = new T.Object3D();
    const bldMat = bldMats[0];
    const lampPool = poolMat;

    function updateLight(timeOfDay, headlightIntensity) {
      const k = lerpKeys(timeOfDay);
      if (Math.abs(timeOfDay - skyLast) > 0.0025) { skyLast = timeOfDay; paintSky(k); }
      fog.color.set(k.fog);
      sun.color.set(k.sun);
      sun.intensity = k.sunI;
      hemi.intensity = k.hemiI;
      starMat.opacity = k.star;
      for (let i = 0; i < bldMats.length; i++) bldMats[i].emissiveIntensity = k.lamp * 0.95;
      roadMat.color.set(k.road);
      roadMat.roughness = 0.62 - k.lamp * 0.26;
      groundMat.color.set(k.ground);
      shoulderMat.color.set(k.road).lerp(cB.set('#8a94ad'), 0.3);
      lampHeadMat.color.set('#3a3f52').lerp(cB.set('#ffe6b0'), k.lamp);
      lampPool.opacity = k.lamp * 0.5;
      const sunY = 30 + Math.sin(timeOfDay * Math.PI * 2) * 26;
      sunSprite.position.set(-40, sunY, -150);
      sunGlow.position.set(-40, sunY, -152);
      sunSprite.material.opacity = clamp01(1 - k.lamp * 1.2);
      sunGlow.material.opacity = clamp01(0.85 - k.lamp * 1.1);
      moon.position.set(40, 46 + Math.cos(timeOfDay * Math.PI * 2) * 10, -150);
      moon.material.opacity = clamp01(k.lamp * 1.15);
      if (envMaps) {
        const want = k.lamp > 0.72 ? 2 : (k.lamp > 0.25 ? 1 : 0);
        if (world._env !== want) { world._env = want; scene.environment = envMaps[want]; }
      }
      world.night = k.lamp;
      world.headlight = headlightIntensity * k.lamp;
      return k;
    }

    function scrollWorld(d, dt) {
      dashes.position.z = (dashes.position.z + d) % DASH_GAP;

      for (let i = 0; i < buildings.length; i++) {
        const b = buildings[i];
        b.position.z += d * 0.4;
        if (b.position.z > 26) b.position.z -= 210;
      }

      for (let i = 0; i < palms.length; i++) {
        const p = palms[i];
        p.z += d;
        if (p.z > 24) p.z -= PALM_SPAN * (PALM_N / 2);
      }
      for (let i = 0; i < palms.length; i++) {
        const p = palms[i];
        dummy.position.set(p.x, 2.4 * p.s, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(p.s, p.s, p.s);
        dummy.updateMatrix();
        palmTrunk.setMatrixAt(i, dummy.matrix);
        dummy.position.set(p.x, 5.1 * p.s, p.z);
        dummy.updateMatrix();
        palmCrown.setMatrixAt(i, dummy.matrix);
      }
      palmTrunk.instanceMatrix.needsUpdate = true;
      palmCrown.instanceMatrix.needsUpdate = true;

      for (let i = 0; i < lamps.length; i++) {
        const l = lamps[i];
        l.z += d;
        if (l.z > 26) l.z -= LAMP_SPAN * (LAMP_N / 2);
      }
      for (let i = 0; i < lamps.length; i++) {
        const l = lamps[i];
        dummy.position.set(l.x, 2.8, l.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampPost.setMatrixAt(i, dummy.matrix);
        dummy.position.set(l.x, 5.55, l.z);
        dummy.updateMatrix();
        lampHead.setMatrixAt(i, dummy.matrix);
        dummy.position.set(l.x * 0.72, 0.02, l.z);
        dummy.updateMatrix();
        pools.setMatrixAt(i, dummy.matrix);
      }
      lampPost.instanceMatrix.needsUpdate = true;
      lampHead.instanceMatrix.needsUpdate = true;
      pools.instanceMatrix.needsUpdate = true;
    }

    function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

    function updateRain(dt, speed, target) {
      world.rainTarget = target;
      world.rainLevel += (target - world.rainLevel) * Math.min(1, dt * 1.2);
      rainMat.opacity = world.rainLevel * 0.55;
      rain.visible = world.rainLevel > 0.03;
      if (!rain.visible) return;
      const p = rainGeo.attributes.position.array;
      const fall = 26 * dt, drift = speed * dt;
      for (let i = 0; i < RAIN_N; i++) {
        p[i * 3 + 1] -= fall;
        p[i * 3 + 2] += drift;
        if (p[i * 3 + 1] < 0) {
          p[i * 3 + 1] = 17 + Math.random() * 5;
          p[i * 3] = (Math.random() - 0.5) * 44;
          p[i * 3 + 2] = -60 + Math.random() * 30;
        } else if (p[i * 3 + 2] > 14) {
          p[i * 3 + 2] = -60;
        }
      }
      rainGeo.attributes.position.needsUpdate = true;
    }

    function updateSpeedLines(dt, speed) {
      const k = Math.max(0, (speed - 26) / 30);
      slMat.opacity += (k * 0.5 - slMat.opacity) * Math.min(1, dt * 4);
      speedLines.visible = slMat.opacity > 0.02;
      if (!speedLines.visible) return;
      const p = slGeo.attributes.position.array;
      for (let i = 0; i < SL_N; i++) {
        const dz = speed * dt * 1.4;
        p[i * 6 + 2] += dz; p[i * 6 + 5] += dz;
        if (p[i * 6 + 2] > 10) {
          const x = (Math.random() - 0.5) * 16;
          const y = 0.4 + Math.random() * 5;
          const z = -50 - Math.random() * 40;
          p[i * 6] = x; p[i * 6 + 1] = y; p[i * 6 + 2] = z;
          p[i * 6 + 3] = x; p[i * 6 + 4] = y; p[i * 6 + 5] = z + 2.4;
        }
      }
      slGeo.attributes.position.needsUpdate = true;
    }

    /* غبار خلف العربية */
    function spawnDust(x, z) {
      const p = dustGeo.attributes.position.array;
      const i = dustHead = (dustHead + 1) % DUST_N;
      p[i * 3] = x + (Math.random() - 0.5) * 1.4;
      p[i * 3 + 1] = 0.25 + Math.random() * 0.3;
      p[i * 3 + 2] = z + (Math.random() - 0.5) * 0.8;
      dustLife[i] = 0.55 + Math.random() * 0.4;
    }
    function updateDust(dt, speed) {
      const p = dustGeo.attributes.position.array;
      let any = false;
      for (let i = 0; i < DUST_N; i++) {
        if (dustLife[i] <= 0) continue;
        any = true;
        dustLife[i] -= dt;
        p[i * 3 + 1] += dt * 0.6;
        p[i * 3 + 2] += speed * dt * 0.85;
        if (dustLife[i] <= 0) p[i * 3 + 1] = -50;
      }
      dustGeo.attributes.position.needsUpdate = true;
      dust.visible = any;
    }

    /* شرار عند الخبطة */
    function burstSparks(x, y, z, n) {
      const p = sparkGeo.attributes.position.array;
      for (let k = 0; k < n; k++) {
        const i = sparkHead = (sparkHead + 1) % SPARK_N;
        p[i * 3] = x + (Math.random() - 0.5) * 0.8;
        p[i * 3 + 1] = y + Math.random() * 0.5;
        p[i * 3 + 2] = z + (Math.random() - 0.5) * 0.8;
        sparkVel[i * 3] = (Math.random() - 0.5) * 8;
        sparkVel[i * 3 + 1] = 2 + Math.random() * 6;
        sparkVel[i * 3 + 2] = (Math.random() - 0.5) * 6 + 4;
        sparkLife[i] = 0.5 + Math.random() * 0.4;
      }
    }
    function updateSparks(dt) {
      const p = sparkGeo.attributes.position.array;
      let any = false;
      for (let i = 0; i < SPARK_N; i++) {
        if (sparkLife[i] <= 0) continue;
        any = true;
        sparkLife[i] -= dt;
        sparkVel[i * 3 + 1] -= 18 * dt;
        p[i * 3] += sparkVel[i * 3] * dt;
        p[i * 3 + 1] += sparkVel[i * 3 + 1] * dt;
        p[i * 3 + 2] += sparkVel[i * 3 + 2] * dt;
        if (sparkLife[i] <= 0 || p[i * 3 + 1] < 0) { sparkLife[i] = 0; p[i * 3 + 1] = -50; }
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparks.visible = any;
    }

    function resize() { /* السما نصية مش محتاجة تحديث */ }

    world.updateLight = updateLight;
    world.scrollWorld = scrollWorld;
    world.updateRain = updateRain;
    world.updateSpeedLines = updateSpeedLines;
    world.spawnDust = spawnDust;
    world.updateDust = updateDust;
    world.burstSparks = burstSparks;
    world.updateSparks = updateSparks;
    world.resize = resize;
    world.sun = sun;
    world.fog = fog;
    world.skyTexture = skyTex;

    return world;
  }

  RR.track = {
    createWorld: createWorld,
    barrierTexture: barrierTexture,
    LANES: LANES,
    LANE_W: LANE_W,
    ROAD_W: ROAD_W
  };
})(window.RR);
