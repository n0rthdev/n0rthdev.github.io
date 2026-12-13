// Side animation of the workspace style: an AI coding agent in a terminal. A prompt comes
// in, the agent thinks, reads and searches files, edits them as a diff, runs the tests and
// reports back, with the usual tool lines, spinners and a token counter. It is a generic
// agent CLI, nothing of a particular product. Registers itself for gitgraph.js (see
// sidefx-ci.js for the contract).
(function () {
  'use strict';
  var R = window.n0rthSideFx = window.n0rthSideFx || { list: [] };

  R.list.push({ name: 'agent', label: 'ai coding agent', factory: function (env) {
    var u = env.util, LH = 16, COL = 276, CPS = 64;
    // characters per line; a panel (env.colw) can make the column wider or narrower
    function chars() { return Math.floor(((env.colw || COL) - 8) / 6.6); }
    var SPIN = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
    var STAR = ['✻', '✽', '✶', '✳', '✢'];

    var SCENARIOS = [
      [
        { k: 'prompt', text: 'add retry with exponential backoff to the kafka consumer' },
        { k: 'think', dur: 1.8, tokens: 2100 },
        { k: 'say', text: "I'll start with how the consumer is configured today." },
        { k: 'tool', name: 'Read', arg: 'OrdersConsumer.java', result: '148 lines' },
        { k: 'tool', name: 'Search', arg: '"onPartitionsRevoked"', result: '3 matches in 2 files' },
        { k: 'diff', file: 'OrdersConsumer.java', add: [
          '@Retryable(maxAttempts = 5,', '  backoff = @Backoff(delay = 200, multiplier = 2))'], del: ['@KafkaListener(topics = "orders")'], keep: '@KafkaListener(topics = "orders")' },
        { k: 'run', cmd: './gradlew :orders:test', dur: 2.6, result: '142 tests passed', ok: true },
        { k: 'say', text: 'Done. Failed handlers are retried up to five times with a doubling delay, then go to the dead-letter topic.' }
      ],
      [
        { k: 'prompt', text: 'why is the checkout endpoint slow?' },
        { k: 'think', dur: 1.5, tokens: 1500 },
        { k: 'tool', name: 'Run', arg: 'trace query service=orders', result: 'p99 612 ms, 71% in payments' },
        { k: 'tool', name: 'Read', arg: 'PspClient.java', result: '96 lines' },
        { k: 'say', text: 'The payment call has no timeout and retries serially. I will set a 800 ms timeout and call the fraud check in parallel.' },
        { k: 'diff', file: 'PspClient.java', add: ['.timeout(Duration.ofMillis(800))', '.retry(1)'], del: ['.retry(3)'], keep: 'return http.post(charge)' },
        { k: 'run', cmd: './gradlew :payments:test', dur: 2.2, result: '58 tests passed', ok: true }
      ],
      [
        { k: 'prompt', text: 'rename PaymentPort to ChargePort everywhere' },
        { k: 'think', dur: 1.2, tokens: 900 },
        { k: 'tool', name: 'Search', arg: 'PaymentPort', result: '17 matches in 9 files' },
        { k: 'diff', file: 'ChargePort.java (9 files)', add: ['public interface ChargePort {'], del: ['public interface PaymentPort {'], keep: 'Charge charge(Money amount);' },
        { k: 'run', cmd: './gradlew build', dur: 2.4, result: '1 test failed: CheckoutFlowIT', ok: false },
        { k: 'tool', name: 'Read', arg: 'CheckoutFlowIT.java', result: '212 lines' },
        { k: 'diff', file: 'CheckoutFlowIT.java', add: ['@MockBean ChargePort charges;'], del: ['@MockBean PaymentPort payments;'], keep: 'private final Cart cart = Carts.sample();' },
        { k: 'run', cmd: './gradlew build', dur: 2.4, result: 'BUILD SUCCESSFUL', ok: true },
        { k: 'say', text: 'Renamed in 10 files, build and tests are green.' }
      ]
    ];

    var lines = [], queue = [], cur = null, wait = 0, offset = 0, scenario = -1, tokens = 0, clock = 0, activity = 'idle';

    function wrap(text, max) {
      var out = [], line = '';
      text.split(' ').forEach(function (w) {
        if ((line + ' ' + w).trim().length > max) { out.push(line); line = w; }
        else line = (line + ' ' + w).trim();
      });
      if (line) out.push(line);
      return out;
    }

    function add(l) {
      l.shown = l.typed ? 0 : (l.text || '').length;
      lines.push(l);
      offset = LH;
      if (lines.length > 70) lines.shift();
      return l;
    }

    function load() {
      scenario = (scenario + 1) % SCENARIOS.length;
      queue = SCENARIOS[scenario].map(function (s) { return s; });
    }

    // start a step; returns the time to wait before the next one
    function begin(s) {
      var l;
      if (s.k === 'prompt') {
        add({ text: '', c: 'text', bar: true, gap: true });
        wrap(s.text, chars() - 2).forEach(function (t, i) { l = add({ text: (i === 0 ? '> ' : '  ') + t, c: 'text', typed: true, bar: true }); });
        cur = { type: 'type', line: l }; return 0.5;
      }
      if (s.k === 'say') {
        var parts = wrap(s.text, chars() - 2);
        parts.forEach(function (t, i) { l = add({ text: t, c: 'muted', typed: true, indent: 2, bullet: i === 0 ? '●' : '', bc: 'text' }); });
        cur = { type: 'type', line: l }; return 0.4;
      }
      if (s.k === 'think') {
        l = add({ text: 'Thinking…', c: 'faint', spin: 'star', transient: true });
        cur = { type: 'timed', line: l, t: 0, dur: s.dur, tokens: s.tokens, remove: true }; return 0;
      }
      if (s.k === 'tool') {
        add({ text: s.name + '(' + u.fit(s.arg, chars() - s.name.length - 4) + ')', c: 'text', bullet: '●', bc: 'accent' });
        l = add({ text: s.result, c: 'faint', indent: 2, bullet: '⎿', bc: 'faint', delayed: 0.3 });
        tokens += u.randInt(300, 1400);
        return 0.7;
      }
      if (s.k === 'diff') {
        add({ text: 'Update(' + u.fit(s.file, chars() - 10) + ')', c: 'text', bullet: '●', bc: 'accent' });
        add({ text: 'Added ' + s.add.length + ' lines, removed ' + s.del.length, c: 'faint', indent: 2, bullet: '⎿', bc: 'faint' });
        var rows = [{ t: '  ' + s.keep, c: 'faint' }];
        s.del.forEach(function (t) { rows.push({ t: '- ' + t, c: 'err' }); });
        s.add.forEach(function (t) { rows.push({ t: '+ ' + t, c: 'accent' }); });
        cur = { type: 'rows', rows: rows, t: 0 };
        tokens += u.randInt(600, 1800);
        return 0.2;
      }
      if (s.k === 'run') {
        l = add({ text: 'Bash(' + s.cmd + ')', c: 'text', bullet: SPIN[0], bc: 'warn', spin: 'braille' });
        cur = { type: 'timed', line: l, t: 0, dur: s.dur, result: s, tokens: 0 }; return 0;
      }
      return 0.2;
    }

    function advance(dt) {
      wait -= dt;
      if (cur) {
        if (cur.type === 'type') {
          cur.line.shown += CPS * dt;
          // typed lines above the last one finish first
          lines.forEach(function (x) { if (x.typed && x !== cur.line) x.shown = x.text.length; });
          if (cur.line.shown >= cur.line.text.length) { cur.line.shown = cur.line.text.length; cur = null; }
        } else if (cur.type === 'timed') {
          cur.t += dt;
          if (cur.tokens) tokens += cur.tokens * dt / cur.dur;
          if (cur.t >= cur.dur) {
            if (cur.remove) { lines.splice(lines.indexOf(cur.line), 1); }
            else if (cur.result) {
              var r = cur.result;
              cur.line.spin = null;
              cur.line.bullet = '●'; cur.line.bc = r.ok ? 'accent' : 'err';
              add({ text: (r.ok ? '✓ ' : '✗ ') + r.result, c: r.ok ? 'accent' : 'err', indent: 2, bullet: '⎿', bc: 'faint' });
              tokens += u.randInt(200, 900);
            }
            cur = null; wait = 0.5;
          }
        } else if (cur.type === 'rows') {
          cur.t += dt;
          while (cur.rows.length && cur.t > 0.16) {
            cur.t -= 0.16;
            var row = cur.rows.shift();
            add({ text: u.fit(row.t, chars() - 6), c: row.c, indent: 4, diff: true });
          }
          if (!cur.rows.length) { cur = null; wait = 0.6; }
        }
        if (cur) return;
      }
      if (wait > 0) return;
      if (!queue.length) { load(); wait = 3; return; }
      wait = begin(queue.shift());
    }

    function colorOf(name) {
      var c = env.colors;
      return name === 'accent' ? c.lane[0] : name === 'err' ? c.lane[3] : name === 'warn' ? c.lane[2] :
        name === 'text' ? c.text : name === 'faint' ? c.faint : c.muted;
    }

    return {
      reset: function () {
        lines = []; queue = []; cur = null; wait = 0; offset = 0; scenario = -1; tokens = 4200; clock = 0;
        load();
        // play the first scenario most of the way so the first frame is not empty
        for (var i = 0; i < 220; i++) { advance(0.05); clock += 0.05; }
      },
      step: function (dt) {
        clock += dt;
        offset = Math.max(0, offset - dt * 70);
        advance(dt);
        activity = cur && cur.type === 'timed' ? (cur.remove ? 'think' : 'run') : cur ? 'write' : 'idle';
      },
      draw: function (time) {
        var ctx = env.ctx, c = env.colors, colw = env.colw || COL, compact = !!env.compact;
        var x1 = env.W - env.PAD, x0 = x1 - colw, yb = env.H - (compact ? 60 : 118);
        ctx.font = '11px ' + env.MONO;
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'left';
        for (var i = lines.length - 1; i >= 0; i--) {
          var l = lines[i], y = yb - (lines.length - 1 - i) * LH + offset;
          if (y < -LH) break;
          var x = x0 + (l.indent || 0) * 6.6;
          if (l.bar) { ctx.fillStyle = c.lane[0]; ctx.globalAlpha *= 0.6; ctx.fillRect(x0 - 8, y - 8, 2, LH); ctx.globalAlpha /= 0.6; }
          if (l.diff) {
            var col = l.c === 'accent' ? c.lane[0] : l.c === 'err' ? c.lane[3] : c.faint;
            var old = ctx.globalAlpha;
            if (l.c !== 'faint') { ctx.globalAlpha = old * 0.14; ctx.fillStyle = col; ctx.fillRect(x - 4, y - 8, colw - 18, LH); ctx.globalAlpha = old; }
          }
          var bullet = l.bullet;
          if (l.spin === 'braille') bullet = SPIN[Math.floor(time / 90) % 10];
          if (l.spin === 'star') bullet = STAR[Math.floor(time / 180) % 5];
          if (bullet) { ctx.fillStyle = colorOf(l.bc || 'faint'); ctx.fillText(bullet, x - 14 + (l.indent ? 4 : 0), y); }
          var text = l.text;
          if (l.spin === 'star') text += ' (' + Math.floor(clock % 60) + 's · ↑ ' + (tokens / 1000).toFixed(1) + 'k tokens)';
          if (l.typed || l.spin !== 'star') text = text.slice(0, Math.floor(l.shown !== undefined && l.typed ? l.shown : text.length));
          ctx.fillStyle = colorOf(l.c);
          ctx.fillText(text, x, y);
          // the typing caret
          if (l.typed && l.shown < l.text.length) {
            ctx.fillStyle = c.lane[0];
            ctx.fillRect(x + ctx.measureText(text).width + 1, y - 6, 6, 12);
          }
        }
        // input box and status line at the bottom
        var by = env.H - (compact ? 42 : 92);
        ctx.strokeStyle = c.line; ctx.lineWidth = 1.2;
        u.rr(x0 - 6, by, colw + 6, 30, 6); ctx.stroke();
        ctx.fillStyle = c.faint;
        ctx.fillText('>', x0 + 4, by + 15);
        if (Math.floor(time / 520) % 2 === 0) { ctx.fillStyle = c.lane[0]; ctx.fillRect(x0 + 18, by + 8, 6, 14); }
        ctx.fillStyle = c.faint;
        ctx.textAlign = 'right';
        ctx.fillText('↑ ' + (tokens / 1000).toFixed(1) + 'k tokens', x1 - 6, by + 15);
        if (!compact) {
          ctx.textAlign = 'left';
          ctx.fillText('⏵⏵ accept edits on', x0, by + 46);
        }
      }
    };
  } });
})();
