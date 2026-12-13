// The side animation of the workspace style: a dashboard (sidefx-dash.js) on the free edge
// right of the content, a small gap away from it. It is drawn on one canvas behind the glass
// windows, so it never covers the content. When the screen has no room for it, it is hidden,
// together with its control. A button in the status bar, next to the theme selector, switches
// it on and off; the choice is remembered in localStorage.
// Loaded by layouts/partials/head_custom.html after sidefx-agent.js and sidefx-dash.js,
// which register themselves in window.n0rthSideFx.list.
(function () {
  'use strict';

  var KEY = 'n0rth.sidegraph';
  var MIN_WIDTH = 1100;   // narrower windows have no free edge: one column layout
  var MIN_ZONE = 460;     // the dashboard needs this much room right of the content
  var SPEED = 12, PAD = 16;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var MONO = '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  var REG = (window.n0rthSideFx && window.n0rthSideFx.list) || [];
  var entry = REG.filter(function (r) { return r.name === 'dashboard'; })[0];

  var canvas = null, ctx = null, view = null, button = null, slot = null;
  var W = 0, H = 0, dpr = 1, colors = null;
  var raf = 0, last = 0, running = false;

  // ---- helpers handed to the panels --------------------------------------------------------

  function rand(min, max) { return min + Math.random() * (max - min); }
  function randInt(min, max) { return Math.floor(rand(min, max + 1)); }
  function pick(list) { return list[Math.floor(Math.random() * list.length)]; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function hash(n) {
    var s = '';
    while (s.length < n) s += '0123456789abcdef'[Math.floor(Math.random() * 16)];
    return s;
  }
  function fit(text, chars) {
    return text.length > chars ? text.slice(0, Math.max(1, chars - 1)) + '…' : text;
  }

  var env = {
    ctx: null, W: 0, H: 0, dpr: 1, colors: null, reduced: reducedMotion, MONO: MONO, SPEED: SPEED, PAD: PAD,
    util: {
      rand: rand, randInt: randInt, pick: pick, clamp: clamp, hash: hash, fit: fit,
      // rounded rectangle path on the current context
      rr: function (x, y, w, h, r) {
        var c = env.ctx;
        r = Math.min(r, w / 2, h / 2);
        c.beginPath();
        c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r);
        c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r);
        c.arcTo(x, y, x + w, y, r);
        c.closePath();
      }
    }
  };

  function readColors() {
    var cs = getComputedStyle(document.body);
    function v(name, fallback) { var c = cs.getPropertyValue(name).trim(); return c || fallback; }
    colors = {
      lane: [v('--w-accent', '#15a848'), v('--w-key', '#0550ae'), v('--w-num', '#9a6700'), v('--w-err', '#cf222e')],
      text: v('--w-text', '#1f2328'),
      muted: v('--w-muted', 'rgba(31,35,40,.6)'),
      faint: v('--w-faint', 'rgba(31,35,40,.38)'),
      line: v('--w-line-strong', 'rgba(31,35,40,.24)'),
      bg: v('--w-bg', '#f3f5f4')
    };
  }

  // ---- on / off ----------------------------------------------------------------------------

  function wanted() {
    var v = null;
    try { v = localStorage.getItem(KEY); } catch (e) {}
    var q = new URLSearchParams(location.search).get('side');
    if (q) v = q;
    return v !== 'off';
  }
  function remember(on) {
    try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) {}
  }

  // ---- placement: the free edge right of the windows ---------------------------------------

  function zone() {
    var main = document.querySelector('.w-main');
    var right = main ? main.getBoundingClientRect().right : window.innerWidth * 0.77;
    var x0 = Math.round(right + 4);
    return { x0: x0, width: window.innerWidth - x0 };
  }

  function roomForIt() {
    return window.innerWidth >= MIN_WIDTH && zone().width >= MIN_ZONE;
  }

  // ---- drawing -----------------------------------------------------------------------------

  function sync() {
    env.ctx = ctx; env.W = W; env.H = H; env.dpr = dpr; env.colors = colors;
  }

  function render(time) {
    sync();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalAlpha = 0.9;
    view.draw(time);
    ctx.globalAlpha = 1;
  }

  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    sync();
    view.step(dt, now);
    render(now);
    raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function layout(force) {
    if (!canvas) return;
    var w = window.innerWidth - zone().x0, h = window.innerHeight;
    if (!force && w === W && h === H) return;
    W = w; H = h;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.style.left = (window.innerWidth - W) + 'px';
    canvas.style.width = W + 'px';
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    readColors();
    sync();
    view.reset();
    render(performance.now());
  }

  function show() {
    if (canvas || !entry) return;
    if (!view) view = entry.factory(env);
    canvas = document.createElement('canvas');
    canvas.id = 'sidefx-canvas';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:fixed;top:0;height:100vh;z-index:-1;pointer-events:none;';
    document.body.insertAdjacentElement('afterbegin', canvas);
    ctx = canvas.getContext('2d');
    W = H = 0;
    layout(true);
  }

  function hide() {
    stop();
    if (canvas) { canvas.remove(); canvas = null; ctx = null; }
  }

  // the dashboard is there when it is wanted and there is room for it
  function update() {
    var room = roomForIt();
    if (slot) slot.hidden = !room;
    if (wanted() && room) {
      show();
      layout(false);
      if (!reducedMotion && !document.hidden) start();
    } else hide();
    paint();
  }

  // ---- the button in the status bar, next to the theme selector ----------------------------

  function paint() {
    if (!button) return;
    var on = wanted();
    button.setAttribute('aria-pressed', on ? 'true' : 'false');
    button.title = on ? 'Hide the side dashboard' : 'Show the side dashboard';
    button.querySelector('.w-fx__state').textContent = on ? 'on' : 'off';
  }

  function buildControl() {
    slot = document.querySelector('[data-sidefx]');
    if (!slot) return;
    button = document.createElement('button');
    button.type = 'button';
    button.className = 'w-fx__btn';
    button.innerHTML = '<span aria-hidden="true">◧</span><span>dashboard</span><span class="w-fx__state"></span>';
    button.addEventListener('click', function () {
      remember(!wanted());
      update();
    });
    slot.appendChild(button);
  }

  function init() {
    if (!entry) return;
    buildControl();
    update();

    var timer = 0;
    window.addEventListener('resize', function () {
      clearTimeout(timer);
      timer = setTimeout(update, 120);
    });
    // follow light / dark mode
    new MutationObserver(function () {
      if (canvas) { readColors(); if (!running) render(performance.now()); }
    }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-bs-theme'] });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) stop();
      else if (canvas && !reducedMotion) start();
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
