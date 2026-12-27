/* ===== car.js ===== */
/* ============================================================
   car.js — مصنع العربيات
   الجسم بيتبني من بروفايل جانبي (Extrude) وبعدها بيتضيّق من
   القدّام والخلف عشان ياخد شكل انسيابي، وفوقه كابينة زجاج،
   عجلات بجنوط، فوانيس، سبويلر، ونيترو.
   كل الأشكال بتتعمل مرة واحدة وتتشارك بين العربيات للأداء.
   ============================================================ */
window.RR = window.RR || {};

(function (RR) {
  'use strict';

  const T = THREE;

  /* ---------- مقاسات ---------- */
  const W = 1.88;              // عرض الجسم
  const HALF_W = 0.94;         // نص العرض للتصادم
  const HALF_L = 2.12;
  const WHEEL_R = 0.38;
  const WHEEL_W = 0.34;
  const BODY_TOP = 0.74;       // ارتفاع خط الكابينة

  /* ---------- مواد مشتركة ---------- */
  const glassMat = new T.MeshStandardMaterial({
    color: 0x1d3550, roughness: 0.07, metalness: 0.5, envMapIntensity: 1.6
  });
  const darkMat = new T.MeshStandardMaterial({ color: 0x0a0d14, roughness: 0.75, metalness: 0.2 });
  const chromeMat = new T.MeshStandardMaterial({ color: 0xc8d2e0, roughness: 0.16, metalness: 1.0 });
  const tyreMat = new T.MeshLambertMaterial({ color: 0x090a0e });
  const headMat = new T.MeshBasicMaterial({ color: 0xfff4d2 });
  const tailMat = new T.MeshBasicMaterial({ color: 0xff2a1f });
  const tailOffMat = new T.MeshBasicMaterial({ color: 0x4a0d0a });

  /* ---------- نسيج الجنط ---------- */
  const RIM_COLORS = { silver: '#c9d3e2', black: '#2a2f3a', gold: '#e8b33a', red: '#e03a3a', blue: '#3a8ae0' };
  const rimTexCache = {}, rimMatCache = {};

  function rimTexture(hex) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    g.fillStyle = '#0b0d12'; g.fillRect(0, 0, 64, 64);
    g.translate(32, 32);
    g.fillStyle = hex;
    for (let i = 0; i < 5; i++) {
      g.rotate((Math.PI * 2) / 5);
      g.beginPath();
      g.moveTo(-5, -7); g.lineTo(5, -7); g.lineTo(3.5, -26); g.lineTo(-3.5, -26);
      g.closePath(); g.fill();
    }
    g.beginPath(); g.arc(0, 0, 9, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(0, 0, 4, 0, Math.PI * 2); g.fillStyle = '#0d1016'; g.fill();
    const t = new T.CanvasTexture(c);
    t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 2;
    return t;
  }
  function rimMaterial(key) {
    const k = RIM_COLORS[key] ? key : 'silver';
    if (!rimMatCache[k]) {
      if (!rimTexCache[k]) rimTexCache[k] = rimTexture(RIM_COLORS[k]);
      rimMatCache[k] = new T.MeshStandardMaterial({
        map: rimTexCache[k], roughness: 0.3, metalness: 0.9
      });
    }
    return rimMatCache[k];
  }

  /* ---------- العجلة ---------- */
  const tyreGeo = new T.CylinderGeometry(WHEEL_R, WHEEL_R, WHEEL_W, 16, 1);
  tyreGeo.rotateZ(Math.PI / 2);
  const capGeo = new T.CircleGeometry(WHEEL_R * 0.86, 16);

  function makeWheel(rimKey) {
    const g = new T.Group();
    const tyre = new T.Mesh(tyreGeo, tyreMat);
    tyre.castShadow = true;
    g.add(tyre);
    const rm = rimMaterial(rimKey);
    for (const s of [1, -1]) {
      const cap = new T.Mesh(capGeo, rm);
      cap.position.x = s * (WHEEL_W / 2 + 0.004);
      cap.rotation.y = s * Math.PI / 2;
      g.add(cap);
    }
    return g;
  }

  /* ---------- البروفايل الجانبي ---------- */
  function bodyShape() {
    const s = new T.Shape();
    const pts = [
      [-2.12, 0.24], [-2.10, 0.48], [-1.88, 0.58], [-1.10, 0.63],
      [-0.50, 0.66], [0.40, 0.68], [1.20, 0.70], [1.75, 0.71],
      [2.02, 0.67], [2.14, 0.58], [2.15, 0.44], [1.96, 0.16], [-1.96, 0.16]
    ];
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    return s;
  }

  /* تضييق الجسم ناحية القدّام/الخلف + تضييق السقف */
  function taper(geo, width) {
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const tz = Math.min(1, Math.abs(z) / 2.14);
      let f = 1 - 0.26 * Math.pow(Math.max(0, (tz - 0.45) / 0.55), 1.8);
      if (y > 0.92) f *= 0.95 - 0.05 * Math.min(1, (y - 0.92) / 0.3);
      p.setX(i, x * f);
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    return geo;
  }

  const bodyGeo = (function () {
    const g = new T.ExtrudeGeometry(bodyShape(), {
      depth: W, bevelEnabled: true, bevelThickness: 0.09, bevelSize: 0.09,
      bevelSegments: 2, steps: 1, curveSegments: 2
    });
    g.rotateY(-Math.PI / 2);
    g.translate(W / 2, 0, 0);
    return taper(g, W);
  })();

  const cabinGeo = (function () {
    const s = new T.Shape();
    const pts = [
      [-0.46, 0.65], [-0.08, 1.07], [0.55, 1.09], [1.12, 0.71]
    ];
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    const g = new T.ExtrudeGeometry(s, {
      depth: W - 0.34, bevelEnabled: true, bevelThickness: 0.03,
      bevelSize: 0.03, bevelSegments: 1, steps: 1, curveSegments: 2
    });
    g.rotateY(-Math.PI / 2);
    g.translate((W - 0.34) / 2, 0, 0);
    return taper(g, W - 0.34);
  })();

  /* ---------- أشكال صغيرة ---------- */
  const headGeo = new T.BoxGeometry(0.40, 0.12, 0.09);
  const tailGeo = new T.BoxGeometry(0.44, 0.11, 0.07);
  const tailBarGeo = new T.BoxGeometry(1.30, 0.055, 0.05);
  const grilleGeo = new T.BoxGeometry(0.98, 0.18, 0.07);
  const mirrorGeo = new T.BoxGeometry(0.14, 0.09, 0.19);
  const wingGeo = new T.BoxGeometry(1.60, 0.055, 0.40);
  const wingLegGeo = new T.BoxGeometry(0.06, 0.24, 0.13);
  const skirtGeo = new T.BoxGeometry(0.10, 0.14, 2.30);
  const diffuserGeo = new T.BoxGeometry(1.36, 0.14, 0.20);
  const exhaustGeo = new T.CylinderGeometry(0.065, 0.065, 0.16, 8);
  exhaustGeo.rotateX(Math.PI / 2);
  const flameGeo = new T.ConeGeometry(0.10, 0.80, 8, 1, true);
  flameGeo.rotateX(-Math.PI / 2);
  flameGeo.translate(0, 0, 0.40);

  const paintCache = {};
  function paintMaterial(hex) {
    const k = hex >>> 0;
    if (!paintCache[k]) {
      paintCache[k] = new T.MeshStandardMaterial({
        color: k, roughness: 0.28, metalness: 0.62, emissive: k, emissiveIntensity: 0.05
      });
    }
    return paintCache[k];
  }

  /* ---------- بناء عربية ---------- */
  function build(color, opts) {
    opts = opts || {};
    const detail = opts.detail !== false;
    const g = new T.Group();
    const paint = paintMaterial(color);

    const body = new T.Mesh(bodyGeo, paint);
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const cabin = new T.Mesh(cabinGeo, glassMat);
    g.add(cabin);

    /* سقف بلون العربية + أعمدة */
    const roof = new T.Mesh(new T.BoxGeometry(1.42, 0.06, 1.24), paint);
    roof.position.set(0, 1.075, 0.24);
    roof.castShadow = true;
    g.add(roof);
    for (const sx of [-1, 1]) {
      const pillar = new T.Mesh(new T.BoxGeometry(0.07, 0.44, 0.10), paint);
      pillar.position.set(sx * 0.66, 0.88, 0.84);
      pillar.rotation.x = 0.32;
      g.add(pillar);
      const cpost = new T.Mesh(new T.BoxGeometry(0.09, 0.40, 0.26), paint);
      cpost.position.set(sx * 0.62, 0.92, 0.92);
      cpost.rotation.x = 0.62;
      g.add(cpost);
    }

    /* شبكة أمامية + سبليتر */
    const grille = new T.Mesh(grilleGeo, darkMat);
    grille.position.set(0, 0.36, -2.12);
    g.add(grille);

    const splitter = new T.Mesh(new T.BoxGeometry(1.52, 0.06, 0.26), darkMat);
    splitter.position.set(0, 0.18, -1.94);
    g.add(splitter);

    /* جوانب سفلية (سكرت) */
    for (const sx of [-1, 1]) {
      const sk = new T.Mesh(skirtGeo, darkMat);
      sk.position.set(sx * (HALF_W - 0.07), 0.20, 0.05);
      g.add(sk);
    }

    /* فوانيس قدّام */
    const heads = [];
    for (const sx of [-0.52, 0.52]) {
      const h = new T.Mesh(headGeo, headMat);
      h.position.set(sx, 0.50, -2.10);
      h.rotation.x = -0.08;
      g.add(h);
      heads.push(h);
    }

    /* فوانيس خلف + شريط */
    const tails = [];
    for (const sx of [-0.60, 0.60]) {
      const t = new T.Mesh(tailGeo, tailOffMat);
      t.position.set(sx, 0.58, 2.13);
      g.add(t);
      tails.push(t);
    }
    const tailBar = new T.Mesh(tailBarGeo, tailOffMat);
    tailBar.position.set(0, 0.58, 2.14);
    g.add(tailBar);
    tails.push(tailBar);

    /* ديفيوزر + شكمان */
    const diff = new T.Mesh(diffuserGeo, darkMat);
    diff.position.set(0, 0.22, 2.05);
    g.add(diff);
    if (detail) {
      for (const sx of [-0.36, 0.36]) {
        const ex = new T.Mesh(exhaustGeo, chromeMat);
        ex.position.set(sx, 0.24, 2.14);
        g.add(ex);
      }
      for (const sx of [-0.86, 0.86]) {
        const m = new T.Mesh(mirrorGeo, darkMat);
        m.position.set(sx * 0.99, 0.80, -0.24);
        g.add(m);
      }
      const scoop = new T.Mesh(new T.BoxGeometry(0.46, 0.045, 0.30), darkMat);
      scoop.position.set(0, 1.10, 0.42);
      g.add(scoop);
      const plate = new T.Mesh(new T.BoxGeometry(0.40, 0.13, 0.03), chromeMat);
      plate.position.set(0, 0.40, 2.16);
      g.add(plate);
    }

    /* عجلات */
    const rimKey = opts.rim || 'silver';
    const wheels = [];
    const wpos = [
      [-HALF_W + 0.06, -1.32, true], [HALF_W - 0.06, -1.32, true],
      [-HALF_W + 0.06, 1.36, false], [HALF_W - 0.06, 1.36, false]
    ];
    for (const p of wpos) {
      const w = makeWheel(rimKey);
      w.position.set(p[0], WHEEL_R, p[1]);
      w.userData.front = p[2];
      g.add(w);
      wheels.push(w);
    }

    /* سبويلر */
    const spoiler = new T.Group();
    const wing = new T.Mesh(wingGeo, paint);
    wing.position.y = 0.26;
    wing.castShadow = true;
    spoiler.add(wing);
    for (const sx of [-0.58, 0.58]) {
      const leg = new T.Mesh(wingLegGeo, darkMat);
      leg.position.set(sx, 0.12, 0.0);
      spoiler.add(leg);
    }
    spoiler.position.set(0, 0.74, 1.86);
    spoiler.visible = !!opts.spoiler;
    g.add(spoiler);

    /* نيترو */
    const flames = [];
    const flameMat = new T.MeshBasicMaterial({
      color: 0x6fdcff, transparent: true, opacity: 0.8,
      depthWrite: false, side: T.DoubleSide
    });
    for (const sx of [-0.36, 0.36]) {
      const f = new T.Mesh(flameGeo, flameMat);
      f.position.set(sx, 0.24, 2.18);
      f.visible = false;
      g.add(f);
      flames.push(f);
    }

    /* إضاءة أرضية */
    let glow = null;
    if (opts.underglow) {
      glow = new T.Mesh(new T.PlaneGeometry(3.2, 5.2), new T.MeshBasicMaterial({
        map: glowTexture(), transparent: true, opacity: 0.5,
        depthWrite: false, color: opts.underglow
      }));
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = 0.02;
      g.add(glow);
    }

    g.userData.paint = paint;
    g.userData.wheels = wheels;
    g.userData.heads = heads;
    g.userData.tails = tails;
    g.userData.spoiler = spoiler;
    g.userData.flames = flames;
    g.userData.glow = glow;
    g.userData.body = body;
    g.userData.tailOn = false;
    return g;
  }

  /* ---------- هالة إضاءة ---------- */
  let glowTex = null;
  function glowTexture() {
    if (glowTex) return glowTex;
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    grd.addColorStop(0, 'rgba(255,255,255,.9)');
    grd.addColorStop(0.45, 'rgba(255,255,255,.28)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
    glowTex = new T.CanvasTexture(c);
    return glowTex;
  }

  /* ---------- تطبيق شكل العربية ---------- */
  function applyLook(car, look) {
    if (!look) return;
    if (typeof look.paint === 'number') car.userData.paint.color.setHex(look.paint);
    if (look.rim) {
      const rm = rimMaterial(look.rim);
      car.traverse(function (o) {
        if (o.isMesh && o.geometry === capGeo) o.material = rm;
      });
    }
    if (car.userData.spoiler) car.userData.spoiler.visible = !!look.spoiler;
    if (car.userData.flames) {
      const on = !!look.nitro;
      car.userData.flames.forEach(function (f) { f.userData.armed = on; if (!on) f.visible = false; });
    }
    if (car.userData.glow) {
      car.userData.glow.visible = !!look.underglow;
      if (look.underglow) car.userData.glow.material.color.setHex(look.underglow);
    }
  }

  /* ---------- الحركة ---------- */
  function animate(car, dt, speed, opts) {
    opts = opts || {};
    const wheels = car.userData.wheels;
    if (wheels) {
      const spin = (speed * dt) / WHEEL_R;
      for (let i = 0; i < wheels.length; i++) {
        const w = wheels[i];
        w.rotation.x -= spin;
        if (w.userData.front) w.rotation.y = (opts.steer || 0) * 0.4;
      }
    }
    const tails = car.userData.tails;
    if (tails) {
      const on = !!opts.brake;
      if (on !== car.userData.tailOn) {
        car.userData.tailOn = on;
        for (let i = 0; i < tails.length; i++) tails[i].material = on ? tailMat : tailOffMat;
      }
    }
    const flames = car.userData.flames;
    if (flames) {
      for (let i = 0; i < flames.length; i++) {
        const f = flames[i];
        if (!f.userData.armed) { f.visible = false; continue; }
        f.visible = !!opts.nitro;
        if (f.visible) {
          f.scale.set(0.85 + Math.random() * 0.25, 0.85 + Math.random() * 0.25, 0.75 + Math.random() * 0.6);
          f.material.opacity = 0.5 + Math.random() * 0.4;
        }
      }
    }
  }

  RR.car = {
    build: build,
    applyLook: applyLook,
    animate: animate,
    rimMaterial: rimMaterial,
    paintMaterial: paintMaterial,
    RIM_COLORS: RIM_COLORS,
    HALF_W: HALF_W,
    HALF_L: HALF_L,
    WHEEL_R: WHEEL_R
  };
})(window.RR);
