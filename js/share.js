/* SWARM IT — share.js
   Prints your bill as a thermal-receipt image you can save or copy, and
   writes a post for X. Everything is drawn locally on a canvas. */

(function () {
  const C = SW.C;
  const Sh = SW.Share = {};
  const MONO = 'Consolas, "Cascadia Mono", "Courier New", monospace';
  const DISPLAY = 'Bungee, Impact, "Arial Black", sans-serif';

  function engineName(s) {
    const c = s.c || SW.compute(s);
    const order = ['omni', 'hyper7', 'hyper', 'brick'];
    for (let i = 0; i < order.length; i++) if (c.prog && c.prog[order[i]] > 0) return SW.programById[order[i]].name;
    return 'Brickverse Studio';
  }
  Sh.engineName = engineName;

  function topSpell(s) {
    const st = s.stats.spell;
    let best = null;
    for (const id in st) if (SW.spellById[id] && (!best || st[id] > st[best])) best = id;
    return best ? SW.spellById[best].name + ' ×' + SW.fmtInt(st[best]) : 'none yet';
  }

  Sh.pageUrl = function () {
    // Played from a downloaded copy, the post still links to the public game.
    return /^https?:/.test(location.protocol) ? location.href.split('#')[0].split('?')[0] : (SW.SITE || '');
  };

  Sh.text = function (s) {
    const r = s.run, c = s.c || SW.compute(s);
    const url = Sh.pageUrl();
    return 'I burned ' + SW.usd(s.billTotal) + ' in pretend AI tokens vibe coding "' + r.name + '" in SWARM IT. ' +
      'Arc ' + s.level + ': ' + C.CAREER[s.level].title + '. ' +
      'Perfection: ' + SW.perfectionString(c.nines) + '. It will never hit 100%.' + (url ? '\n\n' + url : '');
  };

  Sh.draw = function (s, opts) {
    const r = s.run, c = s.c || SW.compute(s);
    const W = 640, pad = 44;
    const rows = [
      ['Arc', s.level + ' of ' + (C.CAREER.length - 1)],
      ['Tokens burned', SW.fmt(s.tokensTotal)],
      ['Peak viewers', SW.fmtInt(s.peakViewers)],
      ['Spells cast', SW.fmtInt(s.stats.spells)],
      ['Most cast', topSpell(s)],
      ['PC crashes', SW.fmtInt(s.stats.crashes)],
      ['Most Blenders open', SW.fmtInt(s.stats.blenderMax)],
      ['Mocap moves', Object.keys(s.moves).length + ' of ' + C.MOVES.length],
      ['Betas shipped', SW.fmtInt(s.stats.ships)],
      ['Games scrapped', SW.fmtInt(s.scraps)],
      ['Time streamed', SW.fmtTime(s.playtime)]
    ];
    const head = [
      ['Game', r.name],
      ['Genre', SW.genreOf(s).name],
      ['Engine', engineName(s)],
      ['Perfection', SW.perfectionString(c.nines)],
      ['Spend limit', SW.usd0(r.bill) + ' of ' + SW.usd0(r.budget) + (r.broke ? ' (REACHED)' : '')]
    ];
    // every line below advances y by a fixed amount, so the height is known up front
    const H = 26 + 70 + 30 + 22 + 26 + 30 * (head.length + rows.length) + 30 * 4 + 60 + 18 + 72 + 34 + 26;
    const cv = document.createElement('canvas');
    const scale = 2;
    cv.width = W * scale; cv.height = H * scale;
    const x = cv.getContext('2d');
    x.scale(scale, scale);
    // background: the stream room (unless asked for a cutout), then the paper
    if (!(opts && opts.transparent)) { x.fillStyle = '#19152e'; x.fillRect(0, 0, W, H); }
    const teeth = Math.floor((W - 56) / 14), pw = teeth * 14, px = (W - pw) / 2, top = 26, bottom = H - 26;
    x.fillStyle = '#f5f5ef';
    x.beginPath();
    x.moveTo(px, top + 8);
    for (let k = 0; k <= teeth; k++) x.lineTo(px + k * 14, top + (k % 2 ? 0 : 8));
    x.lineTo(px + pw, bottom - 8);
    for (let k = teeth; k >= 0; k--) x.lineTo(px + k * 14, bottom - (k % 2 ? 0 : 8));
    x.closePath(); x.fill();

    const ink = '#2e2944', mute = '#8a849f', red = '#d41f3c';
    let y = top + 70;
    x.textAlign = 'center';
    x.fillStyle = '#ff4fa3'; x.font = '44px ' + DISPLAY; x.fillText('SWARM IT', W / 2, y);
    y += 30;
    x.fillStyle = mute; x.font = '15px ' + MONO; x.fillText('AI USAGE STATEMENT', W / 2, y);
    y += 22;
    x.fillText('Day ' + SW.day(s) + ' of vibe coding', W / 2, y);
    y += 26;
    const dash = function () { x.strokeStyle = '#cfccd9'; x.setLineDash([6, 5]); x.lineWidth = 2; x.beginPath(); x.moveTo(pad + 20, y); x.lineTo(W - pad - 20, y); x.stroke(); x.setLineDash([]); y += 30; };
    dash();
    const row = function (k, v, big) {
      x.textAlign = 'left'; x.fillStyle = mute; x.font = '16px ' + MONO; x.fillText(k, pad + 20, y);
      x.textAlign = 'right'; x.fillStyle = big ? red : ink; x.font = (big ? 'bold ' : '') + '16px ' + MONO;
      let val = String(v);
      while (x.measureText(val).width > 330 && val.length > 4) val = val.slice(0, -2);
      if (val !== String(v)) val = val.slice(0, -1) + '…';
      x.fillText(val, W - pad - 20, y);
      y += 30;
    };
    head.forEach(function (h) { row(h[0], h[1]); });
    dash();
    rows.forEach(function (h) { row(h[0], h[1]); });
    dash();
    x.textAlign = 'left'; x.fillStyle = ink; x.font = '18px ' + MONO; x.fillText('TOTAL DUE', pad + 20, y + 8);
    x.textAlign = 'right'; x.fillStyle = red;
    const total = SW.usd(s.billTotal);
    let fs = 46;
    x.font = fs + 'px ' + DISPLAY;
    while (x.measureText(total).width > 380 && fs > 20) { fs -= 2; x.font = fs + 'px ' + DISPLAY; }
    x.fillText(total, W - pad - 20, y + 14);
    y += 60;
    dash();
    x.textAlign = 'center'; x.fillStyle = ink; x.font = '16px ' + MONO;
    x.fillText('THANK YOU FOR VIBING', W / 2, y);
    y += 18;
    // barcode
    let bx = W / 2 - 150;
    const seed = SW.seeded(Math.floor(s.billTotal) % 100000 + 7);
    x.fillStyle = ink;
    while (bx < W / 2 + 150) { const w = 1 + Math.floor(seed() * 4); x.fillRect(bx, y, w, 46); bx += w + 1 + Math.floor(seed() * 3); }
    y += 72;
    x.fillStyle = mute; x.font = '13px ' + MONO;
    x.fillText(Sh.pageUrl().replace(/^https?:\/\//, '').replace(/\/$/, '') || 'SWARM IT: a rage-prompting simulator', W / 2, y);
    return cv;
  };

  Sh.render = function (body) {
    const s = SW.state;
    const canX = typeof ClipboardItem !== 'undefined' && navigator.clipboard && navigator.clipboard.write;
    body.innerHTML = '<div class="share">' +
      '<div class="share-img" id="shImg"><p class="muted">Printing your receipt…</p></div>' +
      '<div class="share-side">' +
        '<p>Save your bill as an image, then post it. The post text is below; attach the image to it.</p>' +
        '<textarea id="shText" rows="5" spellcheck="false"></textarea>' +
        '<div class="row-btns">' +
          '<button type="button" class="primary" id="shSave">Save image</button>' +
          (canX ? '<button type="button" id="shCopyImg">Copy image</button>' : '') +
          '<button type="button" id="shCopy">Copy text</button>' +
          '<button type="button" id="shPost">Post on X</button>' +
        '</div>' +
        '<p class="fine">Post on X opens a new tab with the text filled in. Nothing is posted until you press post there.</p>' +
      '</div></div>';
    const box = body.querySelector('#shText');
    box.value = Sh.text(s);
    let canvas = null;
    const ready = (document.fonts && document.fonts.load) ? Promise.all([document.fonts.load('44px Bungee'), document.fonts.load('16px Rubik')]).catch(function () {}) : Promise.resolve();
    ready.then(function () {
      canvas = Sh.draw(s);
      const img = body.querySelector('#shImg');
      if (!img) return;
      img.innerHTML = '';
      const shown = document.createElement('img');
      shown.alt = 'Your SWARM IT receipt: ' + SW.usd(s.billTotal) + ' total';
      shown.src = canvas.toDataURL('image/png');
      img.appendChild(shown);
    });
    body.querySelector('#shSave').addEventListener('click', function () {
      if (!canvas) return;
      canvas.toBlob(function (blob) {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'swarm-it-receipt.png';
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
        SW.UI.toast('Receipt saved.');
      }, 'image/png');
    });
    const ci = body.querySelector('#shCopyImg');
    if (ci) ci.addEventListener('click', function () {
      if (!canvas) return;
      canvas.toBlob(function (blob) {
        navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]).then(
          function () { SW.UI.toast('Receipt image copied. Paste it into your post.'); },
          function () { SW.UI.toast('This browser would not copy the image. Use Save image instead.', 'warn'); });
      }, 'image/png');
    });
    body.querySelector('#shCopy').addEventListener('click', function () {
      const done = function () { SW.UI.toast('Post text copied.'); };
      try { navigator.clipboard.writeText(box.value).then(done, function () { box.select(); document.execCommand('copy'); done(); }); }
      catch (e) { box.select(); document.execCommand('copy'); done(); }
    });
    body.querySelector('#shPost').addEventListener('click', function () {
      window.open('https://x.com/intent/tweet?text=' + encodeURIComponent(box.value), '_blank', 'noopener');
    });
  };
})();
