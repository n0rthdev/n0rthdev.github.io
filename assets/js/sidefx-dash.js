// Side animation of the workspace style: a dashboard that fills the free edge right of the
// content, a small gap away from it. It is built from small panels that all run on their own:
//   top      the AI coding agent in a terminal window
//   middle   a test run, a build pipeline on a server and a few traces
//   bottom   four live metric tiles
// Registers itself for sidefx.js, which owns the canvas, the placement and the switch.
(function () {
  'use strict';
  var R = window.n0rthSideFx = window.n0rthSideFx || { list: [] };

  R.list.push({ name: 'dashboard', label: 'dashboard', noFade: true, factory: function (env) {
    var u = env.util;
    var GAP = 10, HEADER = 23;
    // the agent and the test run play at this fraction of their normal speed, so they are calmer
    var AGENT_SPEED = 0.45, TESTS_SPEED = 0.4;

    // the agent runs in its own environment: same context and colors, its own size
    var agentEnv = Object.create(env);
    agentEnv.compact = true;
    var agentMeta = R.list.filter(function (r) { return r.name === 'agent'; })[0];
    var agent = agentMeta ? agentMeta.factory(agentEnv) : null;

    // ---- layout ------------------------------------------------------------------------
    function lay() {
      var W = env.W, H = env.H, left = 14, right = 16, top = 62, bottom = H - 40;
      var uw = W - left - right, o = { uw: uw };
      var rx = left, rw = uw, y;
      var ah = u.clamp(Math.round((bottom - top) * 0.4), 170, 330);
      o.agent = { x: rx, y: top, w: rw, h: ah };
      y = top + ah + GAP;
      var cols = rw >= 340 ? 4 : 2, mh = 70, mw = (rw - (cols - 1) * GAP) / cols;
      // the metric tiles sit at the very bottom, the other panels use the space above them
      var mTotal = cols === 4 ? mh : 2 * mh + GAP, my = bottom - mTotal;
      o.metrics = [];
      for (var i = 0; i < 4; i++) {
        o.metrics.push({ x: rx + (i % cols) * (mw + GAP), y: my + Math.floor(i / cols) * (mh + GAP), w: mw, h: mh });
      }
      var rest = my - GAP - y;
      if (rw >= 440) {
        var cw = (rw - GAP) / 2, th = Math.round(rest * 0.5 - GAP / 2);
        o.tests = { x: rx, y: y, w: cw, h: th };
        o.pipeline = { x: rx, y: y + th + GAP, w: cw, h: rest - th - GAP };
        o.trace = { x: rx + cw + GAP, y: y, w: cw, h: rest };
      } else {
        var t1 = Math.round(rest * 0.34 - GAP * 0.66), t2 = Math.round(rest * 0.33 - GAP * 0.66);
        o.tests = { x: rx, y: y, w: rw, h: t1 };
        o.pipeline = { x: rx, y: y + t1 + GAP, w: rw, h: t2 };
        o.trace = { x: rx, y: y + t1 + t2 + 2 * GAP, w: rw, h: rest - t1 - t2 - 2 * GAP };
      }
      return o;
    }

    // ---- drawing helpers ---------------------------------------------------------------
    function frame(r, title, right) {
      var ctx = env.ctx, c = env.colors, old = ctx.globalAlpha;
      ctx.globalAlpha = old * 0.62;
      ctx.fillStyle = c.bg; u.rr(r.x, r.y, r.w, r.h, 5); ctx.fill();
      ctx.globalAlpha = old;
      ctx.strokeStyle = c.line; ctx.lineWidth = 1;
      u.rr(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1, 5); ctx.stroke();
      ctx.font = '10px ' + env.MONO;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = c.muted;
      ctx.fillText(u.fit(title, Math.floor((r.w - 18) / 6.1)), r.x + 9, r.y + 11.5);
      if (right) { ctx.textAlign = 'right'; ctx.fillStyle = c.faint; ctx.fillText(right, r.x + r.w - 9, r.y + 11.5); }
      ctx.beginPath(); ctx.moveTo(r.x + 0.5, r.y + HEADER + 0.5); ctx.lineTo(r.x + r.w - 0.5, r.y + HEADER + 0.5); ctx.stroke();
    }
    // draw into the body of a panel, in its own coordinates
    function inside(r, fn) {
      var ctx = env.ctx;
      ctx.save();
      ctx.beginPath(); ctx.rect(r.x + 1, r.y + HEADER + 1, r.w - 2, r.h - HEADER - 2); ctx.clip();
      ctx.translate(r.x, r.y + HEADER);
      fn(r.w, r.h - HEADER);
      ctx.restore();
    }
    function fits(r) { return r.h >= 72 && r.w >= 100; }

    // ---- metrics (four charts next to each other) -----------------------------------------
    var metrics = (function () {
      var INTERVAL = 0.35, MAX = 160;
      var defs = [
        { title: 'req/s', lane: 0, base: 0.55, noise: 0.06, hit: 0, fmt: function (v) { return Math.round(400 + v * 1600).toLocaleString('en-US'); } },
        { title: 'p99 ms', lane: 1, base: 0.22, noise: 0.05, hit: 0.65, fmt: function (v) { return Math.round(60 + v * 520) + ' ms'; } },
        { title: 'memory', lane: -1, saw: true, base: 0.5, noise: 0.01, hit: 0, fmt: function (v) { return (v * 4).toFixed(1) + ' GB'; } },
        { title: 'cpu', lane: 2, base: 0.42, noise: 0.05, hit: 0.25, fmt: function (v) { return Math.round(v * 100) + ' %'; } }
      ];
      var since = 0, incident = 0, incidentT = -1, nextIncident = 6, phase = 0;
      function sample() {
        phase += 0.22;
        if (incidentT >= 0) {
          incidentT += INTERVAL;
          var life = incidentT / 7;
          incident = life < 0.25 ? life / 0.25 : Math.max(0, 1 - (life - 0.25) / 0.75);
          if (life >= 1) { incidentT = -1; incident = 0; nextIncident = u.rand(14, 24); }
        } else { nextIncident -= INTERVAL; if (nextIncident <= 0) incidentT = 0; }
        defs.forEach(function (p, i) {
          var target = p.saw ? 0.3 + 0.5 * ((phase * 0.09 + i * 0.37) % 1)
            : p.base + Math.sin(phase * (0.6 + i * 0.25) + i) * 0.1 + incident * p.hit * (1 - p.base);
          p.value += (target - p.value) * 0.35 + u.rand(-p.noise, p.noise);
          p.series.push(u.clamp(p.value, 0, 1));
          if (p.series.length > MAX) p.series.shift();
        });
      }
      return {
        reset: function () {
          defs.forEach(function (p) { p.series = []; p.value = p.base; });
          incident = 0; incidentT = -1; nextIncident = 6; since = 0;
          for (var i = 0; i < MAX; i++) sample();
        },
        step: function (dt) { since += dt; while (since >= INTERVAL) { since -= INTERVAL; sample(); } },
        draw: function (r, i) {
          var p = defs[i], c = env.colors, ctx = env.ctx;
          var hot = incident > 0.15 && p.hit > 0.5, col = hot ? c.lane[3] : p.lane < 0 ? c.muted : c.lane[p.lane];
          frame(r, p.title, p.fmt(p.series[p.series.length - 1]));
          inside(r, function (w, h) {
            var shift = since / INTERVAL * 2, n = p.series.length, top = 6, ch = h - 12;
            ctx.beginPath();
            var pts = [];
            for (var k = 0; k < n; k++) {
              var x = w - 6 - (n - 1 - k) * 2 - shift;
              if (x < -4) continue;
              pts.push([x, top + ch * (1 - p.series[k])]);
            }
            pts.forEach(function (q, j) { if (j === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); });
            ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.lineJoin = 'round'; ctx.stroke();
            if (pts.length) {
              ctx.lineTo(pts[pts.length - 1][0], top + ch); ctx.lineTo(pts[0][0], top + ch); ctx.closePath();
              var old = ctx.globalAlpha; ctx.globalAlpha = old * 0.16; ctx.fillStyle = col; ctx.fill(); ctx.globalAlpha = old;
              var last = pts[pts.length - 1];
              ctx.fillStyle = col; ctx.beginPath(); ctx.arc(last[0], last[1], 2.3, 0, Math.PI * 2); ctx.fill();
            }
          });
        }
      };
    })();

    // ---- tests ---------------------------------------------------------------------------
    var tests = (function () {
      var CELL = 9, SHARDS = 4;
      var key = '', cols = 0, rows = 0, cells = [], nextIdx = 0, workers = [], hold = 0, clock = 0, counts = { pass: 0, fail: 0, flaky: 0 };
      function setup(w, h) {
        cols = Math.max(4, Math.floor((w - 16) / CELL)); rows = Math.max(2, Math.floor((h - 14) / CELL));
        cells = [];
        for (var i = 0; i < cols * rows; i++) cells.push({ st: 0, t: 0, dur: 0, retry: 0 });
        nextIdx = 0; hold = 0; clock = 0; counts = { pass: 0, fail: 0, flaky: 0 };
        workers = [];
        for (var k = 0; k < SHARDS; k++) workers.push({ idx: -1 });
        key = w + 'x' + h;
      }
      function tick(dt) {
        clock += dt;
        var busy = false;
        workers.forEach(function (wk) {
          var cell = wk.idx >= 0 ? cells[wk.idx] : null;
          if (cell) {
            cell.t += dt;
            if (cell.t >= cell.dur) {
              if (cell.st === 1 && cell.retry === 0 && Math.random() < 0.012) { cell.st = 3; cell.dur = 0.9; cell.t = 0; cell.retry = 1; }
              else if (cell.st === 3) { if (Math.random() < 0.65) { cell.st = 4; counts.flaky++; } else { cell.st = 5; counts.fail++; } wk.idx = -1; }
              else { cell.st = 2; counts.pass++; wk.idx = -1; }
            }
          }
          if (wk.idx < 0 && nextIdx < cells.length) {
            wk.idx = nextIdx++; var cc = cells[wk.idx]; cc.st = 1; cc.t = 0; cc.dur = u.rand(0.05, 0.3);
          }
          if (wk.idx >= 0) busy = true;
        });
        if (!busy && nextIdx >= cells.length) { hold += dt; if (hold > 3.2) setup(lastW, lastH); }
      }
      var lastW = 0, lastH = 0;
      return {
        step: function (dt) { if (cells.length) tick(dt); },
        draw: function (r) {
          var c = env.colors, ctx = env.ctx;
          var w = r.w, h = r.h - HEADER;
          if (key !== w + 'x' + h) { lastW = w; lastH = h; setup(w, h); for (var s = 0; s < 40; s++) tick(0.05); }
          frame(r, 'unit tests · ' + SHARDS + ' shards', counts.pass + ' ✓  ' + counts.fail + ' ✗');
          inside(r, function () {
            var x0 = 8, y0 = 8;
            for (var i = 0; i < cells.length; i++) {
              var cell = cells[i], x = x0 + (i % cols) * CELL, y = y0 + Math.floor(i / cols) * CELL, col, a = 1;
              if (cell.st === 0) { col = c.line; a = 0.5; }
              else if (cell.st === 1) col = c.lane[0];
              else if (cell.st === 2) { col = c.lane[0]; a = 0.45; }
              else if (cell.st === 3 || cell.st === 5) col = c.lane[3];
              else col = c.lane[2];
              var old = ctx.globalAlpha; ctx.globalAlpha = old * a; ctx.fillStyle = col;
              if (cell.st === 0) ctx.fillRect(x + 3, y + 3, 2, 2); else { u.rr(x + 1, y + 1, CELL - 2, CELL - 2, 2); ctx.fill(); }
              ctx.globalAlpha = old;
            }
          });
        }
      };
    })();

    // ---- build pipeline on a server --------------------------------------------------------
    var pipe = (function () {
      var STAGES = [
        { id: 'checkout', log: ['git fetch origin main', 'git checkout a1b2c3d'] },
        { id: 'build', log: ['> Task :orders:compileJava', '> Task :payments:compileJava', '> Task :orders:jar'] },
        { id: 'test', log: ['OrdersServiceTest PASSED', 'ChargeServiceTest PASSED', 'CheckoutFlowIT PASSED'] },
        { id: 'image', log: ['#5 [3/6] COPY app.jar', '#7 exporting layers', 'pushed registry/orders'] },
        { id: 'deploy', log: ['kubectl apply -f orders.yaml', 'deployment/orders rolled out'] }
      ];
      var st = [], idx = 0, t = 0, dur = 2, tries = 0, failT = 0, log = [], logT = 0, run = 1841, hold = 0, clock = 0, host = 'ci-01';
      function begin() { t = 0; dur = u.rand(2.2, 3.6); logT = 0; }
      function setup() {
        st = STAGES.map(function () { return 'pending'; });
        idx = 0; tries = 0; failT = 0; log = []; hold = 0; clock = 0; run++;
        st[0] = 'running'; begin();
      }
      function push(line) { log.push(line); if (log.length > 4) log.shift(); }
      function tick(dt) {
        clock += dt;
        if (idx >= STAGES.length) { hold += dt; if (hold > 3) setup(); return; }
        if (st[idx] === 'fail') {
          failT += dt;
          if (failT > 1.4) { st[idx] = 'running'; tries++; begin(); push('retry ' + (tries + 1) + '/3'); }
          return;
        }
        t += dt; logT += dt;
        if (logT > dur / (STAGES[idx].log.length + 1)) { logT = 0; push(STAGES[idx].log[Math.floor(u.clamp(t / dur, 0, 0.99) * STAGES[idx].log.length)]); }
        if (t >= dur) {
          if (STAGES[idx].id === 'test' && tries === 0 && Math.random() < 0.4) { st[idx] = 'fail'; failT = 0; push('CheckoutFlowIT FAILED'); return; }
          st[idx] = 'ok'; idx++; tries = 0;
          if (idx < STAGES.length) { st[idx] = 'running'; begin(); } else push('pipeline passed');
        }
      }
      return {
        reset: function () { run = 1841; setup(); for (var i = 0; i < 40; i++) tick(0.05); },
        step: tick,
        draw: function (r) {
          var c = env.colors, ctx = env.ctx;
          frame(r, 'pipeline @ ' + host + ' · #' + run, clock.toFixed(0) + 's');
          inside(r, function (w, h) {
            var perRow = w >= 300 ? 5 : 3, cw = (w - 16 - (perRow - 1) * 8) / perRow, chipH = 20;
            ctx.font = '10px ' + env.MONO; ctx.textBaseline = 'middle';
            STAGES.forEach(function (s, i) {
              var x = 8 + (i % perRow) * (cw + 8), y = 8 + Math.floor(i / perRow) * (chipH + 8);
              var state = st[i], col = state === 'fail' ? c.lane[3] : state === 'pending' ? c.line : c.lane[0];
              ctx.fillStyle = c.bg; u.rr(x, y, cw, chipH, 4); ctx.fill();
              if (state !== 'pending') { var old = ctx.globalAlpha; ctx.globalAlpha = old * (state === 'ok' ? 0.18 : 0.1); ctx.fillStyle = col; u.rr(x, y, cw, chipH, 4); ctx.fill(); ctx.globalAlpha = old; }
              ctx.strokeStyle = col; ctx.lineWidth = state === 'running' ? 1.7 : 1.2; u.rr(x, y, cw, chipH, 4); ctx.stroke();
              if (state === 'running' && i === idx) { ctx.fillStyle = c.lane[0]; ctx.fillRect(x + 3, y + chipH - 3, (cw - 6) * u.clamp(t / dur, 0, 1), 2); }
              ctx.textAlign = 'center'; ctx.fillStyle = state === 'pending' ? c.faint : c.text;
              ctx.fillText(u.fit(s.id, Math.floor(cw / 6)) + (state === 'ok' ? ' ✓' : state === 'fail' ? ' ×' : ''), x + cw / 2, y + chipH / 2);
            });
            // the last lines of the job log
            var ly = 8 + Math.ceil(STAGES.length / perRow) * (chipH + 8) + 6;
            ctx.textAlign = 'left';
            var maxLines = Math.max(0, Math.floor((h - ly - 4) / 13));
            log.slice(-maxLines).forEach(function (line, k, arr) {
              var bad = /FAILED|retry/.test(line);
              ctx.fillStyle = bad ? c.lane[3] : k === arr.length - 1 ? c.muted : c.faint;
              ctx.fillText(u.fit('$ ' + line, Math.floor((w - 16) / 6.1)), 8, ly + k * 13 + 6);
            });
          });
        }
      };
    })();

    // ---- trace -----------------------------------------------------------------------------
    var trace = (function () {
      var TEMPLATES = [
        { name: 'POST /orders', tree: ['gateway', 'POST /orders', [['auth', 'verify', []], ['orders', 'create-order', [['postgres', 'INSERT', []], ['kafka', 'produce', []]]], ['payments', 'charge', [['psp', 'POST /charge', []]]]]] },
        { name: 'GET /products/42', tree: ['gateway', 'GET /products', [['catalog', 'get-product', [['redis', 'GET', []], ['postgres', 'SELECT', []]]]]] },
        { name: 'GET /search', tree: ['gateway', 'GET /search', [['search', 'query', [['elastic', '_search', []]]], ['catalog', 'enrich', [['redis', 'MGET', []]]]]] }
      ];
      var COLORS = { gateway: 0, auth: 1, orders: 0, payments: 2, catalog: 1, search: 2, postgres: 2, redis: 1, kafka: 1, elastic: 2, psp: 2 };
      var traces = [], hold = 0, DUR = 3.4;
      function layout(node, start, dur, depth, out) {
        out.push({ svc: node[0], op: node[1], start: start, dur: dur, depth: depth });
        var kids = node[2];
        if (!kids.length) return;
        var inner = dur * 0.88, at = start + dur * 0.06, par = kids.length > 1 && Math.random() < 0.3;
        var wts = kids.map(function () { return u.rand(0.6, 1.4); }), total = wts.reduce(function (a, b) { return a + b; }, 0);
        kids.forEach(function (kid, i) {
          if (par) { var d = inner * u.rand(0.45, 0.9); layout(kid, at + u.rand(0, inner - d), d, depth + 1, out); }
          else { var share = inner * wts[i] / total; layout(kid, at, share * 0.94, depth + 1, out); at += share; }
        });
      }
      function make(age) {
        var tpl = u.pick(TEMPLATES), spans = [], T = u.randInt(70, 420);
        layout(tpl.tree, 0, T, 0, spans);
        traces.unshift({ name: tpl.name, id: u.hash(8), T: T, spans: spans, t: age });
        if (traces.length > 6) traces.pop();
        hold = 0;
      }
      return {
        reset: function () {
          traces = [];
          for (var i = 0; i < 4; i++) make(DUR);
          traces[0].t = 1.2;
        },
        step: function (dt) {
          var top = traces[0];
          if (top.t < DUR) top.t += dt;
          else { hold += dt; if (hold > 1.4) make(0); }
        },
        draw: function (r) {
          var c = env.colors, ctx = env.ctx;
          frame(r, 'traces', traces[0].id + ' · ' + Math.round(traces[0].T * u.clamp(traces[0].t / DUR, 0, 1)) + ' ms');
          inside(r, function (w, h) {
            var rowH = 14, labelW = Math.min(150, Math.floor(w * 0.44)), bx = labelW + 12, bw = w - bx - 10, y0 = 6;
            ctx.font = '10px ' + env.MONO; ctx.textBaseline = 'middle';
            for (var k = 0; k < traces.length; k++) {
              var tr = traces[k], p = u.clamp(tr.t / DUR, 0, 1);
              var maxRows = Math.max(1, Math.floor((h - y0 - 24) / rowH)), spans = tr.spans.slice(0, Math.min(tr.spans.length, maxRows));
              if (y0 + 18 + rowH > h) break;
              ctx.textAlign = 'left'; ctx.fillStyle = c.lane[0];
              ctx.fillText(u.fit(tr.name, Math.floor((w - 70) / 6.1)), 8, y0 + 8);
              ctx.textAlign = 'right'; ctx.fillStyle = c.faint;
              ctx.fillText(tr.id.slice(0, 6), w - 8, y0 + 8);
              spans.forEach(function (s, j) {
                var y = y0 + 24 + j * rowH, x0 = bx + s.start / tr.T * bw, x1 = bx + (s.start + s.dur) / tr.T * bw, reach = bx + p * bw;
                if (x0 >= reach) return;
                ctx.textAlign = 'left'; ctx.fillStyle = c.muted;
                ctx.fillText(u.fit(s.svc + ' ' + s.op, Math.floor(labelW / 6.1)), 8 + s.depth * 4, y);
                var col = c.lane[COLORS[s.svc] || 0], wd = Math.max(2, Math.min(x1, reach) - x0);
                var old = ctx.globalAlpha; ctx.globalAlpha = old * 0.5; ctx.fillStyle = col; ctx.fillRect(x0, y - 4, wd, 8); ctx.globalAlpha = old;
                ctx.strokeStyle = col; ctx.lineWidth = 1.1; ctx.strokeRect(x0 + 0.5, y - 3.5, Math.max(1, wd - 1), 7);
              });
              if (p < 1) {
                var o = ctx.globalAlpha; ctx.globalAlpha = o * 0.8;
                ctx.strokeStyle = c.lane[0]; ctx.lineWidth = 1.2;
                ctx.beginPath(); ctx.moveTo(bx + p * bw, y0 + 16); ctx.lineTo(bx + p * bw, y0 + 24 + spans.length * rowH - 6); ctx.stroke();
                ctx.globalAlpha = o;
              }
              y0 += 24 + spans.length * rowH + 10;
              ctx.strokeStyle = c.line; ctx.lineWidth = 1;
              var o2 = ctx.globalAlpha; ctx.globalAlpha = o2 * 0.5; ctx.setLineDash([2, 5]);
              ctx.beginPath(); ctx.moveTo(8, y0 - 6.5); ctx.lineTo(w - 8, y0 - 6.5); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = o2;
            }
          });
        }
      };
    })();

    // ---- the whole ---------------------------------------------------------------------
    function sizeAgent(o) {
      var a = o.agent;
      agentEnv.W = a.w; agentEnv.H = a.h - HEADER; agentEnv.PAD = 14; agentEnv.colw = a.w - 46;
    }

    return {
      reset: function () {
        var o = lay();
        sizeAgent(o);
        if (agent) agent.reset();
        metrics.reset(); pipe.reset(); trace.reset();
      },
      step: function (dt, now) {
        var o = lay();
        sizeAgent(o);
        if (agent) agent.step(dt * AGENT_SPEED, now);
        metrics.step(dt); tests.step(dt * TESTS_SPEED); pipe.step(dt); trace.step(dt);
      },
      draw: function (time) {
        var o = lay();
        if (o.uw < 230) return;
        // the agent
        frame(o.agent, 'agent · orders-service', '');
        if (agent) {
          sizeAgent(o);
          var ctx = env.ctx;
          ctx.save();
          ctx.beginPath(); ctx.rect(o.agent.x + 1, o.agent.y + HEADER + 1, o.agent.w - 2, o.agent.h - HEADER - 2); ctx.clip();
          ctx.translate(o.agent.x, o.agent.y + HEADER);
          agent.draw(time);
          ctx.restore();
        }
        // four charts next to each other
        o.metrics.forEach(function (r, i) { metrics.draw(r, i); });
        if (fits(o.tests)) tests.draw(o.tests);
        if (fits(o.pipeline)) pipe.draw(o.pipeline);
        if (fits(o.trace)) trace.draw(o.trace);
      }
    };
  } });
})();
