/* ===== ui.js ===== */
/* ============================================================
   ui.js — كل حاجة بتتكلم مع المستخدم
   الشاشات، الأرقام، الجاراج، والانتقالات بين الشاشات.
   اللوجيك نفسه في game.js، هنا العرض بس.
   ============================================================ */
window.RR = window.RR || {};

(function (RR) {
  'use strict';

  const $ = function (id) { return document.getElementById(id); };

  const el = {
    hud: $('hud'),
    score: $('score'), best: $('best'), coins: $('coins'),
    stageLbl: $('stageLbl'), targetLbl: $('targetLbl'), shieldLbl: $('shieldLbl'),
    speedLbl: $('speedLbl'), progFill: $('progFill'),
    flash: $('flash'), toast: $('toast'),
    start: $('startScreen'), garage: $('garageScreen'), pause: $('pauseScreen'),
    over: $('overScreen'), stage: $('stageScreen'), win: $('winScreen'), boot: $('bootErr'),
    startStats: $('startStats'), diffHint: $('diffHint'),
    garageBody: $('garageBody'), garageCoins: $('garageCoins'),
    startBtn: $('startBtn')
  };

  const screens = {
    start: el.start, garage: el.garage, pause: el.pause,
    over: el.over, stage: el.stage, win: el.win
  };

  let current = null;

  /* ---------- الشاشات ---------- */
  function show(name) {
    Object.keys(screens).forEach(function (k) {
      if (screens[k]) screens[k].classList.toggle('show', k === name);
    });
    current = name;
  }
  function hideAll() { show(null); }
  function currentScreen() { return current; }

  /* ---------- HUD ---------- */
  function hudVisible(v) { el.hud.classList.toggle('off', !v); }
  function nitroAvailable(v) { document.getElementById('nitroBtn').classList.toggle('hidden', !v); }

  function setHud(d) {
    el.score.textContent = d.score;
    el.best.textContent = d.best;
    el.coins.textContent = d.coins;
    el.stageLbl.textContent = d.stage + '/' + d.stages;
    el.targetLbl.textContent = d.target;
    el.shieldLbl.textContent = d.shield > 0 ? String(d.shield) : '—';
    el.speedLbl.textContent = d.speed;
    el.progFill.style.width = Math.max(0, Math.min(100, d.progress)) + '%';
  }

  /* ---------- تنبيه صغير ---------- */
  let toastTimer = null;
  function toast(text, ms) {
    el.toast.textContent = text;
    el.toast.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, ms || 1500);
  }

  /* ---------- وميض ---------- */
  function flash(kind) {
    el.flash.classList.toggle('shield', kind === 'shield');
    el.flash.style.opacity = kind === 'shield' ? '0.55' : '0.85';
    setTimeout(function () { el.flash.style.opacity = '0'; }, kind === 'shield' ? 140 : 90);
  }

  /* ---------- شاشة البداية ---------- */
  function renderStart(d) {
    el.startStats.innerHTML =
      '<div class="stat"><span>أعلى نتيجة</span><b>' + d.best + '</b></div>' +
      '<div class="stat"><span>عملات</span><b>' + d.coins + '</b></div>' +
      '<div class="stat"><span>المرحلة</span><b>' + d.stage + '/' + d.stages + '</b></div>';
    el.startBtn.textContent = d.stage > 1 ? 'كمّل من المرحلة ' + d.stage : 'ابدأ اللعب';
    const btns = document.querySelectorAll('#diffSeg button');
    for (let i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('on', btns[i].getAttribute('data-diff') === d.difficulty);
    }
    el.diffHint.textContent = d.diffHint;
  }

  /* ---------- الجاراج ---------- */
  let garageTab = 'perf';
  let garageData = null;

  function dots(level, max) {
    let s = '';
    for (let i = 0; i < max; i++) s += '<i class="' + (i < level ? 'on' : '') + '"></i>';
    return s;
  }

  function renderGarage(d) {
    garageData = d;
    el.garageCoins.textContent = d.coins;
    const tabs = document.querySelectorAll('#garageTabs button');
    for (let i = 0; i < tabs.length; i++) {
      tabs[i].classList.toggle('on', tabs[i].getAttribute('data-tab') === garageTab);
    }
    let html = '';
    if (garageTab === 'perf') {
      html += '<div class="gsection"><h3>تطوير الأداء — بيفضل معاك على طول</h3>';
      d.perf.forEach(function (u) {
        const lvl = d.levels[u.key] || 0;
        const maxed = lvl >= u.max;
        const price = maxed ? 0 : u.cost[lvl];
        const afford = d.coins >= price;
        html +=
          '<div class="up">' +
            '<div class="ico">' + u.icon + '</div>' +
            '<div class="info">' +
              '<div class="name"><span>' + u.name + '</span><span style="color:var(--dim);font-weight:600">' +
                (maxed ? 'أقصى مستوى' : 'مستوى ' + lvl + '/' + u.max) + '</span></div>' +
              '<div class="desc">' + u.desc + '</div>' +
              '<div class="dots">' + dots(lvl, u.max) + '</div>' +
            '</div>' +
            '<button class="buy' + (maxed ? ' max' : '') + '" data-buy="' + u.key + '"' +
              (maxed || !afford ? ' disabled' : '') + '>' +
              (maxed ? '✔' : price + ' عملة') + '</button>' +
          '</div>';
      });
      html += '</div>';
    } else {
      html += '<div class="gsection"><h3>دهان العربية</h3><div class="swatches">';
      d.paints.forEach(function (p) {
        const on = d.look.paint === p.hex;
        html += '<button class="sw' + (on ? ' on' : '') + '" data-look="paint" data-val="' + p.hex +
          '" style="background:' + p.css + '" title="' + p.name + '"></button>';
      });
      html += '</div></div>';

      html += '<div class="gsection"><h3>الجنوط</h3><div class="swatches">';
      d.rims.forEach(function (r) {
        const on = d.look.rim === r.key;
        html += '<button class="sw' + (on ? ' on' : '') + '" data-look="rim" data-val="' + r.key +
          '" style="background:' + r.css + '" title="' + r.name + '"></button>';
      });
      html += '</div></div>';

      html += '<div class="gsection"><h3>إضافات</h3>';
      d.toggles.forEach(function (t) {
        const on = !!d.look[t.key];
        html +=
          '<div class="lookrow"><div><div class="name">' + t.name + '</div>' +
          '<div class="desc">' + t.desc + '</div></div>' +
          '<button class="toggle' + (on ? ' on' : '') + '" data-toggle="' + t.key + '"></button></div>';
      });
      html += '</div>';
    }
    el.garageBody.innerHTML = html;
  }

  function setGarageTab(tab) { garageTab = tab; if (garageData) renderGarage(garageData); }
  function garageTabName() { return garageTab; }

  /* ---------- الأحداث ---------- */
  function bind(handlers) {
    $('startBtn').addEventListener('click', handlers.start);
    $('garageBtn').addEventListener('click', function () { handlers.openGarage('start'); });
    $('garageClose').addEventListener('click', handlers.closeGarage);
    $('resumeBtn').addEventListener('click', handlers.resume);
    $('restartBtn').addEventListener('click', handlers.restart);
    $('quitBtn').addEventListener('click', handlers.quit);
    $('againBtn').addEventListener('click', handlers.again);
    $('overHomeBtn').addEventListener('click', handlers.quit);
    $('toShopBtn').addEventListener('click', handlers.toShop);
    $('playAgainBtn').addEventListener('click', handlers.playAgain);
    $('winGarageBtn').addEventListener('click', function () { handlers.openGarage('win'); });
    $('pauseBtn').addEventListener('click', handlers.pauseToggle);
    $('nitroBtn').addEventListener('click', handlers.nitro);
    $('muteBtn').addEventListener('click', function () {
      const m = handlers.toggleMute();
      $('muteBtn').textContent = m ? '🔇' : '🔊';
    });

    const seg = $('diffSeg');
    seg.addEventListener('click', function (e) {
      const b = e.target.closest('button');
      if (!b) return;
      handlers.setDifficulty(b.getAttribute('data-diff'));
    });

    $('garageTabs').addEventListener('click', function (e) {
      const b = e.target.closest('button');
      if (b) setGarageTab(b.getAttribute('data-tab'));
    });

    el.garageBody.addEventListener('click', function (e) {
      const buy = e.target.closest('[data-buy]');
      if (buy) { handlers.buy(buy.getAttribute('data-buy')); return; }
      const look = e.target.closest('[data-look]');
      if (look) { handlers.setLook(look.getAttribute('data-look'), look.getAttribute('data-val')); return; }
      const tg = e.target.closest('[data-toggle]');
      if (tg) { handlers.toggleLook(tg.getAttribute('data-toggle')); }
    });
  }

  RR.ui = {
    el: el, show: show, hideAll: hideAll, currentScreen: currentScreen,
    hudVisible: hudVisible, setHud: setHud, toast: toast, flash: flash,
    renderStart: renderStart, renderGarage: renderGarage, bind: bind,
    setGarageTab: setGarageTab, garageTabName: garageTabName, nitroAvailable: nitroAvailable
  };
})(window.RR);
