/* SWARM IT — audio.js
   Every sound is synthesized with WebAudio, so there are no sound files.
   Nothing plays until you click or press a key (browsers require that). */

(function () {
  const A = SW.Audio = {};
  let ctx = null, master = null, notifBus = null, noiseBuf = null;
  const last = {};

  function settings() { return (SW.state && SW.state.settings) || { vol: 0.5, notif: 1, muted: false }; }

  A.init = function () {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { ctx = new AC(); } catch (e) { ctx = null; return; }
    master = ctx.createGain();
    master.connect(ctx.destination);
    notifBus = ctx.createGain();
    notifBus.connect(master);
    // one second of white noise, reused for clicks, crashes and swooshes
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    A.apply();
  };

  A.apply = function () {
    if (!ctx) return;
    const st = settings();
    master.gain.value = st.muted ? 0 : Math.max(0, Math.min(1, st.vol)) * 0.6;
    notifBus.gain.value = Math.max(0, Math.min(4, st.notif));
  };

  function tone(type, f0, f1, t, dur, gain, dest) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || master);
    o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(t, dur, gain, freq, q, type, dest) {
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = noiseBuf;
    f.type = type || 'bandpass'; f.frequency.value = freq || 2000; f.Q.value = q || 1;
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(dest || master);
    src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.02);
  }

  const MIN_GAP = { prompt: 0.035, buy: 0.05, mail: 0.25, receipt: 0.2, tick: 0.08, feature: 0.3 };

  A.play = function (name, opt) {
    if (!ctx || ctx.state !== 'running') return;
    const st = settings();
    if (st.muted || st.vol <= 0) return;
    const now = ctx.currentTime;
    if (MIN_GAP[name] && last[name] && now - last[name] < MIN_GAP[name]) return;
    last[name] = now;
    const t = now + 0.005;
    switch (name) {
      case 'prompt': // a heavy keyboard clack
        noise(t, 0.05, 0.35, 2400, 1.2);
        tone('sine', 140, 70, t, 0.07, 0.25);
        break;
      case 'buy':
        tone('square', 660, 660, t, 0.05, 0.08);
        tone('square', 990, 990, t + 0.05, 0.07, 0.08);
        break;
      case 'cast':
        tone('sawtooth', 220, 880, t, 0.22, 0.12);
        noise(t, 0.2, 0.08, 3000, 0.7, 'highpass');
        break;
      case 'big': // zerg, melt, godhood, ultracook
        tone('sawtooth', 110, 440, t, 0.5, 0.14);
        tone('sawtooth', 165, 660, t, 0.5, 0.1);
        noise(t, 0.6, 0.15, 800, 0.5, 'lowpass');
        break;
      case 'pause':
        tone('triangle', 520, 260, t, 0.25, 0.2);
        break;
      case 'crash':
        noise(t, 0.9, 0.5, 600, 0.6, 'lowpass');
        tone('sawtooth', 220, 35, t, 0.9, 0.22);
        break;
      case 'mail': // the agent notification ding (louder when they set it to 400%)
        tone('sine', 880, 880, t, 0.09, 0.18, notifBus);
        tone('sine', 1320, 1320, t + 0.08, 0.14, 0.16, notifBus);
        break;
      case 'unlock':
        [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone('triangle', f, f, t + i * 0.06, 0.18, 0.14); });
        break;
      case 'ach':
        [784, 988, 1175].forEach(function (f, i) { tone('square', f, f, t + i * 0.07, 0.12, 0.06); });
        break;
      case 'ship':
        [392, 523, 659, 784].forEach(function (f, i) { tone('sawtooth', f, f, t + i * 0.09, 0.22, 0.08); });
        noise(t + 0.3, 0.5, 0.06, 5000, 0.5, 'highpass');
        break;
      case 'rarity':
        [1046, 1318, 1568, 2093].forEach(function (f, i) { tone('sine', f, f, t + i * 0.05, 0.25, 0.1); });
        break;
      case 'scrap':
        tone('sawtooth', 300, 60, t, 0.6, 0.15);
        noise(t, 0.4, 0.2, 1200, 0.8);
        break;
      case 'beep':
        tone('square', 660, 660, t, 0.08, 0.07);
        break;
      case 'go':
        tone('square', 990, 990, t, 0.18, 0.08);
        break;
      case 'clap': // mocap clapperboard
        noise(t, 0.04, 0.6, 3500, 0.8);
        tone('square', 1200, 1200, t, 0.02, 0.05);
        break;
      case 'good':
        tone('triangle', 660, 990, t, 0.15, 0.14);
        break;
      case 'bad':
        tone('square', 200, 140, t, 0.2, 0.08);
        break;
      case 'tick':
        tone('sine', 1800, 1800, t, 0.02, 0.03);
        break;
    }
  };

  // Browsers only allow sound after the first click or key press.
  function unlock() { A.init(); }
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });
})();
