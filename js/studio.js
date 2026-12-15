/* SWARM IT — studio.js
   The mocap studio. Coach calls five sword moves; you act them out on your
   webcam (motion is measured frame to frame, right here in the page) or on
   the arrow keys. The camera feed never leaves this page and is never saved. */

(function () {
  const C = SW.C;
  const St = SW.Studio = { active: false };
  const esc = SW.esc;
  const ARROW = { U: '↑', D: '↓', L: '←', R: '→' };
  const KEYDIR = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R', w: 'U', s: 'D', a: 'L', d: 'R', W: 'U', S: 'D', A: 'L', D: 'R' };
  const GW = 64, GH = 48; // motion grid

  let body = null, mode = null, stream = null, video = null, raf = 0, timers = [];
  let moves = [], idx = 0, takes = [], phase = 'intro';
  let grab = null, gctx = null, prev = null, view = null, vctx = null;
  let rec = null;         // current recording { frames: [], t0 }
  let keyTake = null;     // current keyboard take
  let lastMotion = [];

  function play(n) { if (SW.Audio) SW.Audio.play(n); }
  function later(fn, ms) { const t = setTimeout(fn, ms); timers.push(t); return t; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }
  function $(sel) { return body.querySelector(sel); }

  St.open = function (el) {
    body = el;
    St.active = true;
    phase = 'intro';
    takes = []; idx = 0; mode = null;
    renderIntro();
    document.addEventListener('keydown', onKey, true);
  };

  St.close = function () {
    if (!St.active) return;
    St.active = false;
    clearTimers();
    cancelAnimationFrame(raf);
    stopCam();
    document.removeEventListener('keydown', onKey, true);
    if (takes.length && phase !== 'done') { SW.mocapFinish(SW.state, takes.length, mode); }
    phase = 'intro';
  };

  function stopCam() {
    if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    if (video) { video.srcObject = null; video = null; }
  }

  /* ------------------------------------------------------------ intro */
  function library() {
    const s = SW.state, got = Object.keys(s.moves).length;
    let html = '<h3>Move library <small>' + got + ' of ' + C.MOVES.length + ' captured. Each one is +1% slop for good.</small></h3><ol class="moves">';
    C.MOVES.forEach(function (m) {
      const best = s.moves[m.id];
      html += '<li class="' + (best ? 'got' : '') + '"><span>' + esc(m.name) + '</span><em>' + (best ? best.toFixed(1) : '') + '</em></li>';
    });
    return html + '</ol>';
  }

  function renderIntro() {
    const s = SW.state;
    const genre = SW.genreOf(s);
    body.innerHTML = '<div class="studio">' +
      '<p>Coach calls five sword moves. Act out each one when the countdown hits zero. Big, clear moves make the best takes, and every take turns into animation for the knight.' +
      (genre.id === 'melee' ? ' This is a medieval melee game, so takes are worth double.' : '') + '</p>' +
      '<div class="row-btns"><button type="button" class="primary" id="stCam">Use my webcam</button><button type="button" id="stKeys">Use the arrow keys</button></div>' +
      '<p class="fine">The camera feed stays on this page. Nothing is recorded, saved or sent anywhere: the game only measures how much moved between frames.</p>' +
      library() + '</div>';
    $('#stCam').addEventListener('click', startCam);
    $('#stKeys').addEventListener('click', function () { begin('keys'); });
  }

  /* ----------------------------------------------------------- camera */
  function startCam() {
    const btn = $('#stCam');
    btn.disabled = true; btn.textContent = 'Starting your camera…';
    const md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) { camFailed('This browser does not allow camera access here.'); return; }
    md.getUserMedia({ video: { width: { ideal: 320 }, height: { ideal: 240 }, facingMode: 'user' }, audio: false })
      .then(function (s) {
        if (!St.active) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s;
        video = document.createElement('video');
        video.muted = true; video.playsInline = true; video.setAttribute('playsinline', '');
        video.srcObject = s;
        const p = video.play();
        if (p && p.catch) p.catch(function () {});
        begin('cam');
      })
      .catch(function (e) {
        camFailed(e && e.name === 'NotAllowedError' ? 'Camera permission was blocked.' : 'No camera was found, or another app is using it.');
      });
  }
  function camFailed(why) {
    const p = document.createElement('p');
    p.className = 'warnline';
    p.textContent = why + ' You can act it out on the arrow keys instead.';
    const btn = $('#stCam');
    if (btn) { btn.textContent = 'Webcam unavailable'; btn.parentNode.after(p); }
  }

  /* ---------------------------------------------------------- session */
  function begin(m) {
    mode = m;
    moves = SW.mocapMoves(SW.state, 5);
    idx = 0; takes = [];
    phase = 'session';
    const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
    body.innerHTML = '<div class="studio session">' +
      '<div class="cam"><canvas id="stView" width="320" height="240"></canvas><span class="rec" id="stRec">REC</span></div>' +
      '<div class="call">' +
        '<span class="take" id="stTake"></span>' +
        '<b class="move" id="stMove"></b>' +
        '<span class="tip" id="stTip"></span>' +
        '<div class="count" id="stCount"></div>' +
        (m === 'keys' ? '<div class="arrows" id="stArrows"></div>' : '') +
        '<div class="meter"><i id="stMeter"></i></div>' +
        (m === 'keys' && touch ? '<div class="pad"><button type="button" data-k="L">←</button><button type="button" data-k="U">↑</button><button type="button" data-k="D">↓</button><button type="button" data-k="R">→</button></div>' : '') +
      '</div>' +
      '<ol class="takes" id="stTakes"></ol></div>';
    view = $('#stView'); vctx = view.getContext('2d');
    body.querySelectorAll('.pad button').forEach(function (b) {
      b.addEventListener('click', function () { keyPress(b.dataset.k); });
    });
    if (m === 'cam') {
      grab = document.createElement('canvas'); grab.width = GW; grab.height = GH;
      gctx = grab.getContext('2d', { willReadFrequently: true });
      prev = null;
      loopCam();
    } else {
      drawKeysView();
    }
    later(nextTake, 500);
  }

  function nextTake() {
    if (!St.active) return;
    if (idx >= moves.length) { finish(); return; }
    const mv = moves[idx];
    $('#stTake').textContent = 'Take ' + (idx + 1) + ' of ' + moves.length;
    $('#stMove').textContent = mv.name.toUpperCase();
    $('#stTip').textContent = mode === 'keys' ? 'Press the arrows in order, fast.' : mv.tip;
    $('#stMeter').style.width = '0%';
    if (mode === 'keys') {
      $('#stArrows').innerHTML = mv.keys.split('').map(function (k) { return '<span>' + ARROW[k] + '</span>'; }).join('');
    }
    count(3, function () { action(mv); });
  }

  function count(n, done) {
    const el = $('#stCount');
    if (!St.active || !el) return;
    if (n === 0) { el.textContent = 'ACTION'; el.className = 'count go'; play('go'); done(); return; }
    el.textContent = n; el.className = 'count'; play('beep');
    later(function () { count(n - 1, done); }, mode === 'keys' ? 450 : 650);
  }

  function action(mv) {
    if (mode === 'cam') {
      rec = { frames: [], t0: performance.now(), dur: 2600, mv: mv };
      $('#stRec').classList.add('on');
      later(function () { cut(mv, scoreCam(rec)); }, rec.dur);
    } else {
      const limit = 1100 + 450 * mv.keys.length;
      keyTake = { mv: mv, seq: mv.keys, i: 0, miss: 0, t0: performance.now(), limit: limit };
      keyTake.timer = later(function () { endKeys(); }, limit);
      tickKeysMeter();
    }
  }

  function cut(mv, score) {
    if (!St.active) return;
    rec = null; keyTake = null;
    const recEl = $('#stRec'); if (recEl) recEl.classList.remove('on');
    play('clap');
    const res = SW.mocapTake(SW.state, mv.id, score, mode);
    takes.push({ mv: mv, score: score, res: res });
    const el = $('#stCount');
    el.textContent = score.toFixed(1) + ' / 10';
    el.className = 'count ' + (score >= 6 ? 'good' : 'meh');
    play(score >= 6 ? 'good' : 'bad');
    const li = document.createElement('li');
    li.innerHTML = '<span>' + esc(mv.name) + (res && res.isNew ? ' <em class="new">new move</em>' : '') + '</span><b>' + score.toFixed(1) + '</b><small>+' + SW.fmt(res ? res.slop : 0) + ' slop, ' + SW.usd(res ? res.dol : 0) + ' in video tokens</small>';
    $('#stTakes').appendChild(li);
    idx++;
    later(nextTake, 1400);
  }

  function finish() {
    phase = 'done';
    stopCam();
    cancelAnimationFrame(raf);
    SW.mocapFinish(SW.state, takes.length, mode);
    const avg = takes.reduce(function (a, t) { return a + t.score; }, 0) / Math.max(1, takes.length);
    const slop = takes.reduce(function (a, t) { return a + (t.res ? t.res.slop : 0); }, 0);
    const fresh = takes.filter(function (t) { return t.res && t.res.isNew; }).length;
    const verdict = avg >= 8.5 ? 'Clean session. The knight has aura now.' : avg >= 6 ? 'Good session. Chat has notes, but good.' : avg >= 3.5 ? 'Rough session. The knight moves like it is buffering.' : 'Coach is going to need another take. Several.';
    body.innerHTML = '<div class="studio">' +
      '<p class="big-verdict">' + esc(verdict) + '</p>' +
      '<dl class="stats"><dt>Average take</dt><dd>' + avg.toFixed(1) + ' / 10</dd><dt>Animation slop</dt><dd>+' + SW.fmt(slop) + '</dd><dt>New moves</dt><dd>' + fresh + '</dd></dl>' +
      '<div class="row-btns"><button type="button" class="primary" id="stDone">Back to the stream</button></div>' +
      library() + '</div>';
    $('#stDone').addEventListener('click', function () { SW.UI.closeModal(); });
  }

  /* ----------------------------------------------------- webcam motion */
  function loopCam() {
    if (!St.active || mode !== 'cam') return;
    raf = requestAnimationFrame(loopCam);
    if (!video || video.readyState < 2) { drawWaiting(); return; }
    gctx.drawImage(video, 0, 0, GW, GH);
    const img = gctx.getImageData(0, 0, GW, GH).data;
    const lum = new Float32Array(GW * GH);
    for (let i = 0, p = 0; i < lum.length; i++, p += 4) lum[i] = img[p] * 0.299 + img[p + 1] * 0.587 + img[p + 2] * 0.114;
    let moved = 0, sx = 0, sy = 0;
    const pts = [];
    if (prev) {
      for (let y = 0; y < GH; y++) {
        for (let x = 0; x < GW; x++) {
          const i = y * GW + x;
          if (Math.abs(lum[i] - prev[i]) > 28) {
            moved++;
            const ux = 1 - x / GW; // mirrored, so left and right match the player
            sx += ux; sy += y / GH;
            if (pts.length < 900) pts.push(x, y);
          }
        }
      }
    }
    prev = lum;
    const energy = moved / (GW * GH);
    const cx = moved ? sx / moved : 0.5, cy = moved ? sy / moved : 0.5;
    if (rec) rec.frames.push({ t: performance.now() - rec.t0, e: energy, x: cx, y: cy });
    lastMotion = pts;
    drawCam(energy);
    const m = $('#stMeter');
    if (m) m.style.width = Math.min(100, Math.sqrt(energy / 0.18) * 100) + '%';
  }

  function drawWaiting() {
    vctx.fillStyle = '#120f24'; vctx.fillRect(0, 0, view.width, view.height);
    vctx.fillStyle = '#aaa3d6'; vctx.font = '14px Rubik, sans-serif'; vctx.textAlign = 'center';
    vctx.fillText('Waiting for the camera…', view.width / 2, view.height / 2);
  }

  function drawCam(energy) {
    const W = view.width, H = view.height;
    vctx.save();
    vctx.translate(W, 0); vctx.scale(-1, 1); // mirror, like a selfie
    vctx.globalAlpha = 0.55;
    vctx.drawImage(video, 0, 0, W, H);
    vctx.restore();
    vctx.globalAlpha = 1;
    vctx.fillStyle = 'rgba(18, 15, 36, .35)'; vctx.fillRect(0, 0, W, H);
    const cw = W / GW, ch = H / GH;
    vctx.fillStyle = rec ? '#ff4fa3' : '#3fe0ff';
    for (let i = 0; i < lastMotion.length; i += 2) {
      const x = W - (lastMotion[i] + 1) * cw, y = lastMotion[i + 1] * ch;
      vctx.fillRect(x, y, cw, ch);
    }
  }

  // A take scores on how big the move was and whether it went the right way.
  function scoreCam(r) {
    const f = r.frames.filter(function (x) { return x.t > 150; });
    if (f.length < 4) return 2;
    let peak = 0, sum = 0;
    f.forEach(function (x) { peak = Math.max(peak, x.e); sum += x.e; });
    const mean = sum / f.length;
    const intensity = 0.7 * Math.min(1, Math.sqrt(peak / 0.18)) + 0.3 * Math.min(1, Math.sqrt(mean / 0.07));
    const n = f.length, a = f.slice(0, Math.ceil(n * 0.4)), b = f.slice(Math.floor(n * 0.6));
    const cen = function (arr) {
      let w = 0, x = 0, y = 0;
      arr.forEach(function (p) { w += p.e; x += p.x * p.e; y += p.y * p.e; });
      return w > 0 ? { x: x / w, y: y / w } : { x: 0.5, y: 0.5 };
    };
    const c1 = cen(a), c2 = cen(b), dx = c2.x - c1.x, dy = c2.y - c1.y;
    let dirBonus = 0.5;
    const need = r.mv.dir;
    if (need) {
      const along = need === 'd' ? dy : need === 'u' ? -dy : need === 'r' ? dx : -dx;
      dirBonus = along > 0.05 ? 1.5 : along < -0.05 ? -1 : 0;
    }
    if (peak < 0.008) return Math.max(0.5, 1 + 3 * peak / 0.008);
    return SW.clamp(8.5 * intensity + dirBonus, 0, 10);
  }

  /* ------------------------------------------------------- arrow keys */
  function onKey(e) {
    if (!St.active) return;
    if (e.key === 'Escape') return; // the modal closes itself
    const k = KEYDIR[e.key];
    if (mode === 'keys' && keyTake && k) { e.preventDefault(); e.stopPropagation(); keyPress(k); return; }
    if (k || e.key === ' ') { e.preventDefault(); e.stopPropagation(); }
  }

  function keyPress(k) {
    const t = keyTake;
    if (!t) return;
    const spans = body.querySelectorAll('#stArrows span');
    if (k === t.seq[t.i]) {
      if (spans[t.i]) spans[t.i].className = 'hit';
      t.i++;
      play('tick');
      if (t.i >= t.seq.length) endKeys();
    } else {
      t.miss++;
      play('bad');
      const a = $('#stArrows');
      if (a) { a.classList.remove('miss'); void a.offsetWidth; a.classList.add('miss'); }
    }
    drawKeysView();
  }

  function endKeys() {
    const t = keyTake;
    if (!t) return;
    keyTake = null;
    clearTimeout(t.timer);
    const used = (performance.now() - t.t0) / 1000;
    const done = t.i / t.seq.length;
    const minT = 0.22 * t.seq.length, lim = t.limit / 1000;
    const speed = done === 1 ? 1 - 0.35 * SW.clamp((used - minT) / Math.max(0.1, lim - minT), 0, 1) : 0.75;
    const score = SW.clamp(10 * done * speed - 1.5 * t.miss, 0, 10);
    cut(t.mv, score);
  }

  function tickKeysMeter() {
    const t = keyTake;
    if (!t || !St.active) return;
    const left = 1 - (performance.now() - t.t0) / t.limit;
    const m = $('#stMeter');
    if (m) m.style.width = Math.max(0, left * 100) + '%';
    raf = requestAnimationFrame(tickKeysMeter);
  }

  // Keyboard mode has no camera, so draw a little knight that follows the arrows.
  function drawKeysView() {
    if (!vctx) return;
    const W = view.width, H = view.height, t = keyTake;
    vctx.fillStyle = '#120f24'; vctx.fillRect(0, 0, W, H);
    vctx.strokeStyle = '#43397a'; vctx.lineWidth = 1;
    for (let y = 40; y < H; y += 40) { vctx.beginPath(); vctx.moveTo(0, y); vctx.lineTo(W, y); vctx.stroke(); }
    const lastKey = t && t.i > 0 ? t.seq[t.i - 1] : (takes.length ? 'D' : 'U');
    const cx = W / 2 + (lastKey === 'L' ? -40 : lastKey === 'R' ? 40 : 0), base = H - 40 + (lastKey === 'D' ? 18 : 0);
    vctx.strokeStyle = '#f2eeff'; vctx.lineWidth = 5; vctx.lineCap = 'round';
    vctx.beginPath(); vctx.arc(cx, base - 120, 14, 0, Math.PI * 2); vctx.stroke();           // head
    vctx.beginPath(); vctx.moveTo(cx, base - 105); vctx.lineTo(cx, base - 50); vctx.stroke(); // body
    vctx.beginPath(); vctx.moveTo(cx, base - 50); vctx.lineTo(cx - 20, base); vctx.moveTo(cx, base - 50); vctx.lineTo(cx + 20, base); vctx.stroke();
    const sw = { U: [-0.2, -1], D: [0.6, 0.8], L: [-1, -0.2], R: [1, -0.2] }[lastKey];
    const hx = cx + 18, hy = base - 92;
    vctx.beginPath(); vctx.moveTo(cx, base - 95); vctx.lineTo(hx, hy); vctx.stroke();     // arm
    vctx.strokeStyle = '#3fe0ff'; vctx.lineWidth = 4;
    vctx.beginPath(); vctx.moveTo(hx, hy); vctx.lineTo(hx + sw[0] * 70, hy + sw[1] * 70); vctx.stroke(); // sword
  }
})();
