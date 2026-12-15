/* SWARM IT — ui.js
   Everything you see. Reads game state, sends clicks to the engine, and
   turns engine events into chat lines, receipts, alerts and emails. */

(function () {
  const C = SW.C;
  const UI = SW.UI = {};
  const $ = function (id) { return document.getElementById(id); };
  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html !== undefined && html !== null) e.innerHTML = html;
    return e;
  }
  const esc = SW.esc;
  function sfx(n) { if (SW.Audio) SW.Audio.play(n); }

  let S = null;            // game state
  let qty = 1;             // shop buy quantity
  let tab = 'agents';
  let openMail = null;
  let frameN = 0;
  let modalKind = '';
  let bookFilter = 'all';
  const R = {};            // cached element refs
  const shopRows = { agents: {}, hardware: {}, programs: {} };
  let upSig = '', ownedSig = '', spellSig = '', progSig = '';
  let lastRateToast = -99;
  const alertQueue = [];
  let alertBusy = false;
  const teamEls = [];

  // Notepad lines 1 to 20 get these keys, in order.
  const HOTKEYS = C.SLOTS.hotkeys;
  function keyFor(i) { return i < HOTKEYS.length ? HOTKEYS[i] : ''; }
  const BIG_SPELLS = { zerg: 1, zergrush: 1, melt: 1, lake: 1, godhood: 1, ultracook: 1, fivecourse: 1, blender: 1, burnall: 1, promptvengers: 1 };
  const LANE_ORDER = {}; C.LANES.forEach(function (l, i) { LANE_ORDER[l.id] = i; });
  const USER_COLORS = ['#ff7eb6', '#7ee0ff', '#ffd166', '#9bff8a', '#c4a7ff', '#ff9e6b', '#6bffd8', '#ff6b6b', '#e2f06b'];
  const SKILL_NAMES = C.SKILLS.map(function (k) { return k.name; });

  function userColor(name) {
    let h = 0; for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
    return USER_COLORS[h % USER_COLORS.length];
  }
  function motion() { return S.settings.motion && !window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function pips(n) { n = Math.max(0, Math.min(5, Math.round(n))); return '●●●●●'.slice(0, n) + '○○○○○'.slice(0, 5 - n); }
  function career(lvl) { return C.CAREER[Math.min(lvl, C.CAREER.length - 1)]; }
  function who(id) { return C.PEOPLE[id] ? C.PEOPLE[id].name : id; }

  /* ================================================================ init */
  UI.init = function (state) {
    S = state;
    ['streamTitle', 'viewers', 'hypeBar', 'hypeVal', 'clout', 'cloutPs', 'auraCount', 'achCount', 'upCount', 'progCount',
      'agentList', 'hwList', 'upShelf', 'upOwned', 'capNote', 'upNote', 'progList', 'progNote', 'receiptLines', 'tokens', 'tps', 'bill', 'dps', 'billRun',
      'billDay', 'prompt', 'lastPrompt', 'heatVal', 'heatBar', 'wall', 'loadLine', 'throttle', 'pcExtra', 'pcName', 'combo', 'spellList',
      'spellTail', 'gameName', 'genreLine', 'verdict', 'perf', 'perfNote', 'fitVal', 'team', 'slop', 'bugs', 'checkpoint', 'boss',
      'shipBtn', 'scrapBtn', 'patchNotes', 'crash', 'crashHead', 'crashText', 'crashSub', 'chatLog', 'chatMode', 'mailList', 'unread', 'alert',
      'modal', 'modalTitle', 'modalBody', 'modalClose', 'tooltip', 'toasts', 'auraBtn', 'muteBtn',
      'budgetBar', 'budgetVal', 'budgetOf', 'budgetChip', 'bookBtn', 'bookCount', 'stamp', 'promptYell', 'careerLine'].forEach(function (id) { R[id] = $(id); });

    buildTeam();
    bindStatic();
    subscribe();
    buildShop();
    renderInbox();
    buildSpells();
    syncMute();
    for (let i = 0; i < 6; i++) chatLine({ user: SW.pick(C.USERS), text: SW.pick(['first', 'hi chat', 'is he live', 'what are we building today', 'here for the bill']) });
  };

  function buildTeam() {
    R.team.innerHTML = '';
    for (let k = 0; k < 4; k++) {
      const row = el('div', 'sk', '<span class="sk-n">' + SKILL_NAMES[k] + '</span><span class="sk-bar"><i></i><b></b></span><span class="sk-v"></span>');
      row.dataset.tip = 'skill:' + k;
      R.team.appendChild(row);
      teamEls.push({ bar: row.querySelector('i'), need: row.querySelector('b'), val: row.querySelector('.sk-v'), row: row });
    }
  }

  /* ======================================================== static binds */
  function bindStatic() {
    R.prompt.addEventListener('click', function () { doPrompt(); });

    document.querySelectorAll('#shop .tab').forEach(function (b) {
      b.addEventListener('click', function () { setTab(b.dataset.tab); });
    });
    document.querySelectorAll('#qty button').forEach(function (b) {
      b.addEventListener('click', function () {
        qty = b.dataset.q === 'max' ? 'max' : +b.dataset.q;
        document.querySelectorAll('#qty button').forEach(function (x) { x.classList.toggle('on', x === b); });
        refreshShop(true);
      });
    });
    document.querySelectorAll('[data-open]').forEach(function (b) {
      b.addEventListener('click', function () { openModal(b.dataset.open); });
    });
    R.scrapBtn.addEventListener('click', function () { openModal('aura'); });
    R.shipBtn.addEventListener('click', doShip);
    R.muteBtn.addEventListener('click', toggleMute);
    R.modalClose.addEventListener('click', closeModal);
    R.modal.addEventListener('click', function (e) { if (e.target === R.modal) closeModal(); });

    document.addEventListener('keydown', function (e) {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape') { closeModal(); return; }
      if (R.modal.classList.contains('on')) return;
      if (e.code === 'Space' || e.key === ' ') { e.preventDefault(); if (!e.repeat) doPrompt(); return; }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = String(e.key).toUpperCase();
      if (k === 'M') { toggleMute(); return; }
      if (k === '?' || k === 'H') { openModal('help'); return; }
      if (k === 'S') { if (S.c && S.c.shipReady) doShip(); return; }
      if (k === 'B') { openModal('spellbook'); return; }
      const idx = HOTKEYS.indexOf(k);
      if (idx >= 0 && k.length === 1) {
        const id = SW.equipped(S)[idx];
        if (id) { e.preventDefault(); castFromUi(id); }
      }
    });

    // Tooltips: hover with a mouse, press and hold on a touch screen.
    document.addEventListener('mouseover', function (e) {
      if (touchTip) return;
      const t = e.target.closest ? e.target.closest('[data-tip]') : null;
      if (!t) { hideTip(); return; }
      if (!showTip(t.dataset.tip)) return;
      placeTip(e.clientX, e.clientY);
    });
    document.addEventListener('mousemove', function (e) { if (!touchTip && R.tooltip.classList.contains('on')) placeTip(e.clientX, e.clientY); });
    document.addEventListener('scroll', hideTip, true);
    let holdTimer = 0, holdXY = null, suppressClick = false, touchTip = false;
    document.addEventListener('touchstart', function (e) {
      const t = e.target.closest ? e.target.closest('[data-tip]') : null;
      hideTip(); touchTip = false;
      if (!t || e.touches.length !== 1) return;
      holdXY = [e.touches[0].clientX, e.touches[0].clientY];
      clearTimeout(holdTimer);
      holdTimer = setTimeout(function () {
        if (!showTip(t.dataset.tip)) return;
        touchTip = true; suppressClick = true;
        placeTip(holdXY[0], holdXY[1] - 30);
      }, 420);
    }, { passive: true });
    document.addEventListener('touchmove', function (e) {
      if (!holdXY) return;
      const dx = e.touches[0].clientX - holdXY[0], dy = e.touches[0].clientY - holdXY[1];
      if (dx * dx + dy * dy > 100) clearTimeout(holdTimer);
    }, { passive: true });
    document.addEventListener('touchend', function () { clearTimeout(holdTimer); holdXY = null; }, { passive: true });
    // a long press shows the tooltip instead of buying the thing
    document.addEventListener('click', function (e) {
      if (suppressClick) { suppressClick = false; e.preventDefault(); e.stopPropagation(); }
    }, true);
  }

  function setTab(t) {
    tab = t;
    document.querySelectorAll('#shop .tab').forEach(function (x) { x.classList.toggle('on', x.dataset.tab === t); });
    document.querySelectorAll('#shop .pane').forEach(function (x) { x.classList.toggle('on', x.id === 'pane-' + t); });
    R.qty = R.qty || $('qty');
    R.qty.style.display = t === 'upgrades' || t === 'programs' ? 'none' : '';
    refreshShop(true);
  }

  /* ============================================================ actions */
  function doPrompt() {
    const res = SW.prompt(S);
    R.prompt.classList.remove('kick'); void R.prompt.offsetWidth; R.prompt.classList.add('kick');
    if (!res) return;
    sfx('prompt');
    floatText('+' + SW.usd(res.dol), R.prompt);
  }

  function doShip() {
    const res = SW.ship(S);
    if (!res) toast('Nothing new to ship yet. The next beta ships at the next 9 of perfection.', 'warn');
  }

  function castFromUi(id) {
    const why = SW.canCast(S, id), sp = SW.spellById[id];
    if (sp.special === 'fire') { if (why) { castFail({ id: id, why: why }); return; } openModal('boss'); return; }
    if (sp.special === 'mocap') { if (why) { castFail({ id: id, why: why }); return; } openModal('mocap'); return; }
    SW.cast(S, id);
  }

  function floatText(text, anchor) {
    if (!motion()) return;
    if (document.querySelectorAll('.float').length > 14) return;
    const b = anchor.getBoundingClientRect();
    const f = el('div', 'float', esc(text));
    f.style.left = (b.left + b.width * (0.2 + Math.random() * 0.6)) + 'px';
    f.style.top = (b.top + 10) + 'px';
    document.body.appendChild(f);
    setTimeout(function () { f.remove(); }, 1000);
  }

  function toggleMute() {
    S.settings.muted = !S.settings.muted;
    if (SW.Audio) { SW.Audio.init(); SW.Audio.apply(); }
    syncMute();
    toast(S.settings.muted ? 'Sound off. Press M to turn it back on.' : 'Sound on.');
  }
  function syncMute() {
    R.muteBtn.textContent = S.settings.muted ? '🔇' : '🔊';
    R.muteBtn.setAttribute('aria-label', S.settings.muted ? 'Turn sound on' : 'Turn sound off');
    R.muteBtn.setAttribute('aria-pressed', S.settings.muted ? 'true' : 'false');
  }

  /* ============================================================== events */
  function subscribe() {
    SW.on('prompt', function (d) { R.lastPrompt.textContent = d.auto ? 'Voice clone: ' + d.text : d.text; });
    SW.on('promptFail', function (d) {
      R.lastPrompt.textContent = d.why === 'broke' ? 'Spend limit reached. Scrap it and raise the limit.' :
        d.why === 'sleeping' ? 'You are "asleep". Chat can hear you typing.' :
          d.why === 'restart' ? 'Restarting. On purpose this time.' : 'Your PC is rebooting. Nobody can hear you.';
    });
    SW.on('chat', chatLine);
    SW.on('feature', function (d) { feed(d); });
    SW.on('rarity', function (d) {
      sfx('rarity');
      if (d.rarity.index >= 5) showAlert(d.rarity.name.toUpperCase() + ' DROP', '+' + SW.fmt(d.bonus) + ' slop', 'rarity');
      else toast(d.rarity.name + ' feature! +' + SW.fmt(d.bonus) + ' slop');
    });
    SW.on('receipt', receiptLine);
    SW.on('mail', function (m) {
      renderInbox();
      sfx('mail');
      if (m.unlock && m.unlock.type === 'upgrade') toast('New upgrade in the shop: ' + m.unlock.name);
      else if (m.unlock && m.unlock.type === 'feature') toast('New: ' + m.unlock.name + '. The button is next to Scrap it.');
      else if (m.choices) toast('Decide in your inbox: ' + m.subject);
      else if (!m.unlock && String(m.key).indexOf('evt_') !== 0 && String(m.key).indexOf('ship_') !== 0 && m.key !== 'broke') toast('Email from ' + who(m.from) + ': ' + m.subject);
    });
    SW.on('spellUnlock', function (u) {
      buildSpells();
      sfx('unlock');
      showAlert('NEW SPELL', u.name + (u.equipped ? '' : ' (in the spellbook: SPELLS.txt is full)'), 'unlock');
    });
    SW.on('loadout', function () { buildSpells(); if (modalKind === 'spellbook' && R.modal.classList.contains('on')) renderBook(); });
    SW.on('cast', function (d) {
      if (d.auto && d.id !== 'mocap') return;
      sfx(d.id === 'pause' ? 'pause' : BIG_SPELLS[d.id] ? 'big' : 'cast');
      let sub = d.note || '';
      if (d.combo > 1) sub = 'Combo ×' + d.combo + (sub ? '. ' + sub : '');
      if (d.id === 'fire' && d.boss) sub = SW.agentById[d.boss].name + ' is the boss now. ' + (d.note || '');
      if (d.id !== 'fun') showAlert(d.name, sub, d.id);
      if (d.combo > 1) { R.combo.textContent = 'COMBO ×' + d.combo; R.combo.classList.remove('pop'); void R.combo.offsetWidth; R.combo.classList.add('pop'); }
    });
    SW.on('castFail', castFail);
    SW.on('verdict', function (v) {
      R.verdict.textContent = 'Playtest: "' + v.text + '"';
      showAlert(v.text.toUpperCase(), v.scrapHint ? 'You could always scrap it.' : (v.t >= 3 ? 'Chat agrees. For now.' : ''), v.t >= 3 ? 'goty' : 'verdict');
    });
    SW.on('crash', function (d) {
      sfx('crash');
      R.crash.classList.add('on');
      R.crashHead.textContent = 'THERMAL EVENT';
      R.crashText.textContent = d.blender ? SW.pick(['Too many Blenders.', 'A thousand Blenders was too many Blenders.', 'Civilian PC.']) :
        SW.pick(['Your PC has left the chat.', 'It was the swarm.', 'The GPU filed a complaint.', 'Rebooting. Chat is clipping it.']);
      let sub = d.lost > 0 ? 'Lost ' + SW.fmt(d.lost) + ' slop since your last checkpoint.' + (d.hadCheckpoint ? '' : ' (Do the git thing.)') : 'Nothing lost. The checkpoint held.';
      if (d.blenderLost > 0) sub += ' Blender did not autosave: ' + SW.fmt(d.blenderLost) + ' slop of assets are gone.';
      R.crashSub.textContent = sub;
      if (motion()) { document.body.classList.remove('shake'); void document.body.offsetWidth; document.body.classList.add('shake'); }
    });
    SW.on('restart', function () {
      sfx('pause');
      R.crash.classList.add('on');
      R.crashHead.textContent = 'RESTARTING';
      R.crashText.textContent = 'On purpose this time.';
      R.crashSub.textContent = 'Heat back to zero. Nothing lost. Chat thinks it crashed.';
    });
    SW.on('reboot', function () { R.crash.classList.remove('on'); toast('Back online. The crash clip is doing numbers.'); });
    SW.on('achievement', function (a) { sfx('ach'); toast('Achievement: ' + a.name, 'ach'); });
    SW.on('broke', function (d) {
      sfx('crash');
      showAlert('LIMIT REACHED', d.promote ? 'You used all of it. Scrap it and raise the limit.' : 'The spend limit is used up. Scrap it to start a new game.', 'broke');
    });
    SW.on('budgetWarn', function (d) { toast('This workspace is at 90% of its spend limit. ' + SW.usd0(d.left) + ' left, then the agents stop.', 'warn'); });
    SW.on('rateLimited', function (d) {
      if (S.run.time - lastRateToast < 30) return;
      lastRateToast = S.run.time;
      toast('RATE LIMITED. Spells can push tokens and slop to ×' + d.cap + ' at most in this arc.', 'warn');
    });
    SW.on('rename', function (d) { toast(d.old + ' is now called ' + d.name + '.'); });
    SW.on('scrap', function (d) {
      sfx('scrap');
      R.patchNotes.innerHTML = ''; R.receiptLines.innerHTML = '';
      R.verdict.textContent = 'Not playtested yet';
      R.lastPrompt.textContent = d.promoted ? 'New game. Bigger limit. Same keyboard.' : 'New game. Space bar works too.';
      buildShop();
      buildSpells();
      if (d.promoted) showAlert('LIMIT RAISED', 'Arc ' + d.level + ': ' + career(d.level).title + '. New limit ' + SW.usd0(S.run.budget) + '.', 'promo');
      else showAlert('SCRAPPED', d.entry.name + ' joins the graveyard. +' + d.gain + ' aura', 'scrap');
    });
    SW.on('ship', function (d) {
      sfx('ship');
      showAlert('SHIPPED ' + d.version, d.label + '. +' + SW.fmt(d.pay) + ' clout', 'ship');
    });
    SW.on('blenderBank', function (d) {
      if (d.slop <= 0) return;
      showAlert('ASSETS SAVED', '+' + SW.fmt(d.slop) + ' slop from ' + SW.fmtInt(d.windows) + ' Blender windows', 'blender');
    });
    SW.on('fxEnd', function (f) {
      if (f.id === 'multipc') toast('The downstairs PCs unplugged. Everything is back on one PC.', 'warn');
    });
    SW.on('upgrade', function () { sfx('buy'); refreshShop(true); });
    SW.on('hire', function () { sfx('buy'); refreshShop(true); });
    SW.on('hw', function () { sfx('buy'); refreshShop(true); });
    SW.on('program', function (d) {
      sfx('buy'); refreshShop(true);
      const p = SW.programById[d.id];
      if (!SW.programActive(S, d.id)) toast(p.name + ' is installed, but nobody can use it yet. It needs ' + SW.needText(p) + '.', 'warn');
      else toast(p.name + ' is running.');
      if (R.modal.classList.contains('on') && modalKind === 'tree') openModal('tree');
    });
    SW.on('choice', function (d) { renderInbox(); if (d.result) toast(d.result); });
    SW.on('needBoss', function () { openModal('boss'); });
    SW.on('needStudio', function () { openModal('mocap'); });
    SW.on('aura', function () { if (R.modal.classList.contains('on') && modalKind === 'aura') openModal('aura'); });
  }

  function castFail(d) {
    const sp = SW.spellById[d.id];
    if (!sp) return;
    const prog = sp.program ? SW.programById[sp.program] : null;
    const msg = d.why === 'cooldown' ? sp.name + ' is still recharging.' :
      d.why === 'crashed' ? 'Your PC is rebooting.' :
        d.why === 'broke' ? 'The spend limit is used up. Scrap the game to start a new one.' :
          d.why === 'unequipped' ? sp.name + ' is in your spellbook but not in SPELLS.txt. Press B to open the spellbook.' :
            d.why === 'program' ? sp.name + ' needs ' + prog.name + ' running. ' + (S.run.programs[prog.id] ? 'Nobody on your team can use it yet (it needs ' + SW.needText(prog) + ').' : 'Install it in the Programs tab.') :
              d.why === 'needs SWARM IT running' ? sp.name + ' only works while SWARM IT is running.' :
                d.why === 'nothing to recast' ? 'REFFENCE repeats your last spell. Cast something first.' :
                  d.why === 'nothing to ship' ? 'Nothing to ship yet. Get the game to at least 70% perfect.' :
                    d.why === 'nothing to revert' ? 'There is no crash to revert in this game.' :
                      d.why === 'no models' ? 'Hire a model first. You need someone to promote.' : 'You do not know that spell yet.';
    toast(msg, 'warn');
  }

  /* ============================================================== frame */
  UI.frame = function () {
    frameN++;
    const s = S, r = s.run, c = s.c;
    if (!c) return;

    // header
    R.streamTitle.textContent = 'Day ' + SW.day(s) + ' of vibe coding: ' + r.name;
    R.viewers.textContent = SW.fmtInt(r.viewers);
    const hm = Math.pow(1 + r.hype, 0.7);
    R.hypeVal.textContent = '×' + hm.toFixed(hm < 10 ? 2 : 1);
    R.hypeBar.style.width = Math.min(100, r.hype / 3 * 100) + '%';
    R.clout.textContent = SW.fmt(Math.floor(r.clout));
    R.cloutPs.textContent = '+' + SW.fmt(c.cloutPs) + '/s';
    R.auraCount.textContent = SW.fmtInt(s.aura);
    R.auraBtn.classList.toggle('ready', r.broke);
    R.achCount.textContent = Object.keys(s.ach).length;

    // spend limit
    const frac = Math.min(1, r.bill / r.budget);
    R.budgetBar.style.width = (frac * 100) + '%';
    R.budgetVal.textContent = SW.usd0(r.bill);
    R.budgetOf.textContent = 'of ' + SW.usd0(r.budget);
    R.budgetChip.classList.toggle('warn', frac >= 0.9 && !r.broke);
    R.budgetChip.classList.toggle('declined', r.broke);
    R.budgetChip.classList.toggle('promo', r.bill >= r.baseBudget * SW.TUNE.PROMOTE_AT);
    document.body.classList.toggle('broke', r.broke);

    // bill
    R.tokens.textContent = SW.fmtInt(s.tokensTotal);
    R.tps.textContent = SW.fmt(c.tps);
    R.bill.textContent = SW.usd(s.billTotal);
    R.dps.textContent = SW.usd(c.dps);
    R.billRun.textContent = SW.usd0(r.bill) + ' of ' + SW.usd0(r.budget);
    R.billDay.textContent = 'Day ' + SW.day(s);
    R.careerLine.textContent = 'Arc ' + s.level + ': ' + career(s.level).title;
    R.promptYell.textContent = r.broke ? 'LIMIT REACHED' : 'YELL A PROMPT';

    // PC
    const heat = Math.max(0, r.heat);
    R.heatVal.textContent = (r.crash > 0 ? (r.planned ? 'RESTARTING' : 'CRASHED') : Math.round(heat) + '%');
    R.heatBar.style.width = Math.min(100, heat) + '%';
    R.heatBar.style.background = heat < 60 ? 'var(--cyan)' : heat < 80 ? 'var(--gold)' : heat < 92 ? 'var(--heat)' : 'var(--hot)';
    document.querySelector('.pc').classList.toggle('danger', heat >= 85 && r.crash <= 0);
    R.loadLine.textContent = 'Load ' + SW.fmt(c.loadTot) + ' of ' + SW.fmt(c.cap);
    R.throttle.textContent = r.broke ? 'Limit reached' : r.crash > 0 ? 'Rebooting ' + Math.ceil(r.crash) + 's' : c.e.off ? 'PAUSED' : c.limited ? 'RATE LIMITED ×' + c.rateCap : c.thr < 0.999 ? 'Throttling to ' + Math.round(c.thr * 100) + '%' : '';
    let extra = '', extraCls = '';
    if (c.e.blenderF) {
      extra = SW.fmtInt(c.e.blenderF.windows || 0) + ' Blenders open. ' + SW.fmt(c.e.blenderF.pending || 0) + ' slop unsaved: PAUSE to save it.';
      extraCls = 'blender';
    } else if (c.e.multipc) {
      extra = Math.max(2, (r.hw.pc2 || 0) + 1) + ' PCs networked: capacity ×' + (c.e.multipc.capx || 2).toFixed(1) + ' for ' + Math.ceil(c.e.multipc.t) + 's more.';
      extraCls = 'multi';
    }
    R.pcExtra.textContent = extra;
    R.pcExtra.className = 'pc-extra ' + extraCls;
    R.pcName.textContent = c.e.multipc ? 'Your PCs' : 'Your PC';
    if (frameN % 2 === 0) drawWall();

    // combo
    const g = c.g;
    if (r.combo > 1 && r.time - r.lastCast <= g.comboWin) R.combo.classList.add('on');
    else R.combo.classList.remove('on');

    // spells
    updateSpells();

    // game
    R.gameName.textContent = r.name;
    R.genreLine.textContent = SW.genreOf(s).name + ' in ' + SW.Share.engineName(s);
    R.perf.textContent = SW.perfectionString(c.nines);
    R.perfNote.textContent = c.nines >= 1 ? SW.fmt(c.nines, 2) + ' nines. A perfect game needs infinite slop.' : 'A perfect game needs infinite slop.';
    R.slop.textContent = SW.fmt(r.slop);
    R.bugs.textContent = SW.fmt(r.bugs) + (c.bugRatio > 0.02 ? ' (−' + Math.round((1 - c.bugPen) * 100) + '% viewers)' : '');
    R.bugs.parentElement.classList.toggle('bad', c.bugRatio > 0.1);
    R.checkpoint.textContent = r.checkpoint > 0 ? SW.fmt(r.checkpoint) + ' slop' : 'none';
    R.boss.textContent = r.boss ? SW.agentById[r.boss].name : 'nobody';
    updateTeam(c);
    R.shipBtn.hidden = !s.shipKnown;
    if (s.shipKnown) {
      const nextLevel = Math.max(r.shipLevel + 1, 1);
      R.shipBtn.textContent = 'Ship ' + SW.shipVersion(c.shipReady ? Math.floor(c.nines) : nextLevel);
      R.shipBtn.disabled = !c.shipReady;
      R.shipBtn.classList.toggle('ready', c.shipReady);
    }
    const gain = SW.auraGain(s);
    R.scrapBtn.textContent = gain > 0 ? 'Scrap it (+' + SW.fmtInt(gain) + ' aura)' : 'Scrap it';
    R.scrapBtn.classList.toggle('ready', r.broke);

    R.chatMode.textContent = r.crash > 0 ? 'stream offline' : SW.fmtInt(r.viewers) + ' watching';

    if (frameN % 3 === 0) refreshShop(false);
  };

  function updateTeam(c) {
    const need = SW.genreOf(S).need;
    R.fitVal.textContent = Math.round(c.fit * 100) + '%';
    R.fitVal.className = c.fit >= 1 ? 'good' : c.fit < 0.6 ? 'low' : '';
    for (let k = 0; k < 4; k++) {
      const t = teamEls[k], v = c.team[k];
      t.bar.style.width = Math.min(100, v / 6 * 100) + '%';
      t.need.style.left = Math.min(100, need[k] / 6 * 100) + '%';
      t.val.textContent = v.toFixed(1) + ' / ' + need[k];
      t.row.classList.toggle('short', v < need[k]);
    }
  }

  /* ============================================================== shop */
  function skillSummary(a) {
    if (a.hideSkills) return 'Skills: nobody knows';
    if (a.sk.every(function (v) { return v >= 5; })) return 'Great at everything';
    const idx = [0, 1, 2, 3].sort(function (x, y) { return a.sk[y] - a.sk[x] || x - y; });
    return SKILL_NAMES[idx[0]] + ' ' + a.sk[idx[0]] + ', ' + SKILL_NAMES[idx[1]].toLowerCase() + ' ' + a.sk[idx[1]];
  }
  const programsSorted = C.PROGRAMS.slice().sort(function (a, b) { return LANE_ORDER[a.lane] - LANE_ORDER[b.lane] || a.lvl - b.lvl; });

  function buildShop() {
    R.agentList.innerHTML = ''; R.hwList.innerHTML = ''; R.progList.innerHTML = '';
    shopRows.agents = {}; shopRows.hardware = {}; shopRows.programs = {};
    C.AGENTS.forEach(function (a, i) {
      const li = el('li', 'item', '<span class="ico">' + a.icon + '</span><span class="nm"></span><span class="own"></span><span class="lab"></span><span class="cost"></span>');
      li.dataset.tip = 'agent:' + a.id;
      li.addEventListener('click', function () {
        if (li.classList.contains('locked')) return;
        const n = SW.buyAgent(S, a.id, qty);
        if (n && motion()) floatText('+' + n + ' ' + a.name, li);
      });
      R.agentList.appendChild(li);
      shopRows.agents[a.id] = { li: li, i: i };
    });
    C.HARDWARE.forEach(function (h, i) {
      const li = el('li', 'item', '<span class="ico">' + h.icon + '</span><span class="nm"></span><span class="own"></span><span class="lab"></span><span class="cost"></span>');
      li.dataset.tip = 'hw:' + h.id;
      li.addEventListener('click', function () { if (!li.classList.contains('locked')) SW.buyHw(S, h.id, qty); });
      R.hwList.appendChild(li);
      shopRows.hardware[h.id] = { li: li, i: i };
    });
    programsSorted.forEach(function (p) {
      const li = el('li', 'item prog', '<span class="ico">' + p.icon + '</span><span class="nm">' + esc(p.name) + '</span><span class="own"></span><span class="lab"></span><span class="cost"></span>');
      li.dataset.tip = 'prog:' + p.id;
      li.addEventListener('click', function () { SW.buyProgram(S, p.id); });
      R.progList.appendChild(li);
      shopRows.programs[p.id] = { li: li };
    });
    upSig = ''; ownedSig = ''; progSig = '';
    refreshShop(true);
  }

  function buyInfo(base, growth, owned, money) {
    const n = qty === 'max' ? Math.max(1, SW.maxAffordable(base, growth, owned, money)) : qty;
    const cost = SW.costOf(base, growth, owned, n);
    return { n: n, cost: cost, can: cost <= money };
  }

  // What a program is doing right now, in words.
  function programStatus(p) {
    const s = S, r = s.run, c = s.c;
    if (r.programs[p.id]) {
      const st = c.prog ? c.prog[p.id] || 0 : SW.programStrength(s, p.id);
      if (!p.need.length) return { state: 'on', text: p.id === 'brick' ? 'Running. Every model can use it.' : 'Running. No special skill needed.', st: 1 };
      if (st > 0) return { state: 'on', text: 'Running at ' + Math.round(st * 100) + '%', st: st };
      return { state: 'idle', text: 'Idle: nobody can use it. Needs ' + SW.needText(p) + '.', st: 0 };
    }
    if (p.lvl > s.level) return { state: 'lvl', text: 'Unlocks in arc ' + p.lvl };
    const missing = p.req.filter(function (q) { return !r.programs[q]; });
    if (missing.length) return { state: 'locked', text: 'Install ' + missing.map(function (q) { return SW.programById[q].name; }).join(' and ') + ' first' };
    if (!p.need.length) return { state: 'open', text: 'Any model can use it' };
    const can = C.AGENTS.some(function (a) { return r.agents[a.id] && SW.canOperate(a, p); });
    return { state: 'open', text: 'Needs ' + SW.needText(p) + (can ? '. Your team can run it.' : '. Nobody on your team yet.') };
  }

  function lockRow(li, text) {
    li.style.display = '';
    li.className = 'item locked';
    li.querySelector('.nm').textContent = '???';
    li.querySelector('.lab').textContent = text;
    li.querySelector('.own').textContent = '';
    li.querySelector('.cost').textContent = '';
    li.querySelector('.ico').textContent = '🔒';
  }

  function refreshShop(force) {
    const s = S, r = s.run;
    // agents
    let shownLocked = false;
    C.AGENTS.forEach(function (a, i) {
      const row = shopRows.agents[a.id]; if (!row) return;
      const li = row.li;
      if (!SW.agentVisible(s, i)) {
        if (!shownLocked) {
          shownLocked = true;
          lockRow(li, a.lvl > s.level ? 'New model in arc ' + a.lvl : 'Next model drops at ' + SW.fmt(a.cost * 0.5) + ' clout earned');
        } else li.style.display = 'none';
        return;
      }
      li.style.display = '';
      li.querySelector('.ico').textContent = a.icon;
      const owned = r.agents[a.id] || 0;
      const b = buyInfo(a.cost, C.AGENT_GROWTH, owned, r.clout);
      li.className = 'item ' + (b.can ? 'can' : 'cant') + (r.boss === a.id ? ' boss' : '');
      li.querySelector('.nm').textContent = a.name + (r.boss === a.id ? '  👑' : '');
      li.querySelector('.lab').textContent = skillSummary(a);
      li.querySelector('.own').textContent = owned ? SW.fmtInt(owned) : '';
      li.querySelector('.cost').textContent = (b.n > 1 ? '×' + SW.fmtInt(b.n) + ' ' : '') + SW.fmt(b.cost) + ' clout';
    });
    // hardware
    let hwLocked = false;
    C.HARDWARE.forEach(function (h, i) {
      const row = shopRows.hardware[h.id]; if (!row) return;
      const li = row.li;
      if (!SW.hwVisible(s, i)) {
        if (!hwLocked && SW.agentCount(s) > 0) {
          hwLocked = true;
          lockRow(li, h.lvl > s.level ? 'More cooling in arc ' + h.lvl : 'Shows up at ' + SW.fmt(h.cost * 0.5) + ' clout earned');
        } else li.style.display = 'none';
        return;
      }
      li.style.display = '';
      li.querySelector('.ico').textContent = h.icon;
      const owned = r.hw[h.id] || 0;
      const b = buyInfo(h.cost, C.HW_GROWTH, owned, r.clout);
      li.className = 'item ' + (b.can ? 'can' : 'cant');
      li.querySelector('.nm').textContent = h.name;
      li.querySelector('.lab').textContent = '+' + SW.fmt(h.cap) + ' capacity each';
      li.querySelector('.own').textContent = owned ? SW.fmtInt(owned) : '';
      li.querySelector('.cost').textContent = (b.n > 1 ? '×' + SW.fmtInt(b.n) + ' ' : '') + SW.fmt(b.cost) + ' clout';
    });
    const c = s.c;
    if (c) {
      const util = 100 * c.load / c.cap;
      R.capNote.textContent = SW.agentCount(s) === 0 ? 'Hire an agent first. Then your PC starts getting warm.' :
        'Agents use ' + Math.round(util) + '% of your PC. Over 95% they throttle. Spells push past 100% and crash it.';
    }
    // programs: unlocked ones, plus the next arc as a preview
    let progCan = 0, later = 0;
    C.PROGRAMS.forEach(function (p) {
      const row = shopRows.programs[p.id]; if (!row) return;
      const li = row.li;
      if (p.lvl > s.level + 1) { li.style.display = 'none'; later++; return; }
      li.style.display = '';
      const st = programStatus(p);
      const owned = !!r.programs[p.id];
      const cost = SW.progCost(s, p);
      const can = !owned && st.state === 'open' && r.clout >= cost;
      if (can) progCan++;
      li.className = 'item prog p-' + st.state + (can ? ' can' : (!owned ? ' cant' : ''));
      li.querySelector('.lab').textContent = st.text;
      li.querySelector('.own').textContent = owned ? (st.state === 'on' ? '✓' : '…') : '';
      li.querySelector('.cost').textContent = owned || st.state === 'lvl' ? '' : SW.fmt(cost) + ' clout';
    });
    R.progCount.textContent = progCan ? progCan : '';
    R.progNote.textContent = later ? later + ' more programs show up in later arcs.' : 'Every program is unlocked.';
    // upgrades
    const vis = C.UPGRADES.filter(function (u) { return SW.upgradeVisible(s, u); }).sort(function (a, b) { return SW.upCost(s, a) - SW.upCost(s, b); });
    const sig = vis.map(function (u) { return u.id; }).join(',');
    if (sig !== upSig) {
      upSig = sig;
      R.upShelf.innerHTML = '';
      vis.forEach(function (u) {
        const t = el('button', 'tile', '<span>' + u.icon + '</span>');
        t.type = 'button';
        t.dataset.tip = 'up:' + u.id;
        t.dataset.id = u.id;
        t.setAttribute('aria-label', u.name);
        t.addEventListener('click', function () { SW.buyUpgrade(S, u.id); });
        R.upShelf.appendChild(t);
      });
    }
    let affordable = 0;
    R.upShelf.querySelectorAll('.tile').forEach(function (t) {
      const u = SW.upById[t.dataset.id];
      const can = r.clout >= SW.upCost(s, u);
      if (can) affordable++;
      t.classList.toggle('can', can);
    });
    R.upCount.textContent = affordable ? affordable : '';
    R.upNote.textContent = s.level > 0 ? 'Upgrades show up as you play. Ones from earlier arcs cost ×' + SW.TUNE.MARKUP + ' more clout per arc: chat has seen them already.' : 'Upgrades show up as you play. Hover one to see what it does.';
    const owned = Object.keys(r.ups);
    const osig = owned.join(',');
    if (osig !== ownedSig) {
      ownedSig = osig;
      R.upOwned.innerHTML = '';
      owned.forEach(function (id) {
        const u = SW.upById[id]; if (!u) return;
        const t = el('span', 'tile owned', '<span>' + u.icon + '</span>');
        t.dataset.tip = 'up:' + id;
        R.upOwned.appendChild(t);
      });
    }
  }

  /* ============================================================ spells */
  function buildSpells() {
    const eq = SW.equipped(S), slots = SW.slots(S);
    spellSig = eq.join(',') + '|' + slots;
    R.spellList.innerHTML = '';
    eq.forEach(function (id, i) {
      const sp = SW.spellById[id];
      const b = el('button', 'spell', '<span class="nm">' + esc(sp.name) + '</span><span class="cd"></span>');
      b.type = 'button';
      b.dataset.id = id;
      b.dataset.tip = 'spell:' + id;
      b.dataset.key = keyFor(i);
      b.addEventListener('click', function () { castFromUi(id); });
      R.spellList.appendChild(b);
    });
    const known = Object.keys(S.spellsKnown).length, unknown = C.SPELLS.length - known, spare = known - eq.length;
    R.bookCount.textContent = eq.length + '/' + slots;
    R.bookBtn.classList.toggle('more', spare > 0 && eq.length < slots);
    R.spellTail.textContent = known === 0 ? 'nothing here yet. somebody will email you one' :
      eq.length + ' of ' + slots + ' lines used.' + (spare > 0 ? ' ' + spare + ' more in the spellbook (press B).' : '') +
      (unknown > 0 ? '\n(' + unknown + ' spells still out there. people will email you)' : '\n(you know every spell. chat is impressed)');
  }

  function updateSpells() {
    const s = S, r = s.run;
    const sig = SW.equipped(s).join(',') + '|' + SW.slots(s);
    if (sig !== spellSig) buildSpells();
    R.spellList.querySelectorAll('.spell').forEach(function (b) {
      const id = b.dataset.id;
      const cd = r.cds[id] || 0;
      const active = r.fx.find(function (f) { return f.id === id; });
      const why = SW.canCast(s, id);
      const cdEl = b.querySelector('.cd');
      let txt;
      if (active) txt = 'active ' + Math.ceil(active.t) + 's';
      else if (cd > 0) txt = '.'.repeat(Math.max(1, Math.min(8, Math.ceil(cd / 6)))) + ' ' + Math.ceil(cd) + 's';
      else if (why === 'broke') txt = 'declined';
      else if (why === 'needs SWARM IT running') txt = 'needs swarm';
      else if (why === 'program') { const pr = SW.programById[SW.spellById[id].program]; txt = 'needs ' + (pr.short || pr.name); }
      else if (why === 'crashed') txt = 'rebooting';
      else if (why === 'nothing to recast' || why === 'nothing to ship' || why === 'nothing to revert') txt = 'not yet';
      else txt = b.dataset.key ? '[' + b.dataset.key + ']' : 'ready';
      if (cdEl.textContent !== txt) cdEl.textContent = txt;
      b.classList.toggle('active', !!active);
      b.classList.toggle('cooling', cd > 0 && !active);
      b.classList.toggle('blocked', !!why && why !== 'cooldown');
    });
  }

  /* ============================================================== wall */
  function drawWall() {
    const cv = R.wall; if (!cv || !cv.getContext) return;
    const ctx = cv.getContext('2d');
    const W = cv.width, H = cv.height;
    ctx.clearRect(0, 0, W, H);
    const r = S.run, c = S.c;
    const cols = 30, rows = 5, cw = W / cols, ch = H / rows;
    const total = SW.agentCount(S);
    const cells = Math.min(cols * rows, total);
    const tiers = [];
    C.AGENTS.forEach(function (a, i) { const n = r.agents[a.id] || 0; if (n) tiers.push({ i: i, n: n }); });
    let k = 0;
    const crashed = r.crash > 0, paused = c.e.off || r.broke;
    const swarm = c.e.swarm;
    tiers.forEach(function (t) {
      const share = Math.max(1, Math.round(cells * t.n / Math.max(1, total)));
      const hue = (t.i * 47 + 190) % 360;
      for (let j = 0; j < share && k < cols * rows; j++, k++) {
        const x = (k % cols) * cw, y = Math.floor(k / cols) * ch;
        let light = 38 + Math.random() * 22;
        if (crashed) { ctx.fillStyle = 'hsl(355, 60%, ' + (18 + Math.random() * 8) + '%)'; }
        else if (paused) { ctx.fillStyle = 'hsl(250, 10%, 30%)'; }
        else { if (Math.random() < 0.15) light += 25; ctx.fillStyle = 'hsl(' + hue + ', 80%, ' + light + '%)'; }
        ctx.fillRect(x + 1, y + 1, cw - 2, ch - 2);
      }
    });
    if (swarm && !crashed && !r.broke) {
      ctx.fillStyle = '#ffd23f';
      for (let b = 0; b < 40; b++) { ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
    }
    if (c.e.blenderF && !crashed) {
      const n = Math.min(70, 4 + Math.floor((c.e.blenderF.windows || 0) / 30));
      for (let b = 0; b < n; b++) {
        const x = Math.random() * (W - 10), y = Math.random() * (H - 7);
        ctx.fillStyle = '#ff8a3d'; ctx.fillRect(x, y, 10, 7);
        ctx.fillStyle = '#2b2452'; ctx.fillRect(x + 1, y + 2, 8, 4);
      }
    }
    if (c.e.multipc && !crashed) {
      ctx.strokeStyle = '#3fe0ff'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
      ctx.strokeRect(1, 1, W - 2, H - 2); ctx.setLineDash([]);
    }
    if (!total || r.broke) {
      ctx.fillStyle = r.broke ? 'rgba(255,90,110,.95)' : 'rgba(166,159,209,.6)';
      ctx.font = (r.broke ? '700 ' : '') + '12px Rubik, sans-serif';
      ctx.fillText(r.broke ? 'Limit reached. The agents stopped.' : 'No agents yet. Just you, yelling.', 8, H / 2 + 4);
    }
  }

  /* ====================================================== chat / feeds */
  function chatLine(d) {
    const li = el('li', d.hot ? 'hot' : '', '<span class="u" style="color:' + userColor(d.user) + '">' + esc(d.user) + '</span>: ' + esc(d.text));
    R.chatLog.appendChild(li);
    while (R.chatLog.children.length > 90) R.chatLog.removeChild(R.chatLog.firstChild);
  }

  function feed(d) {
    const rar = SW.rarityById[d.rarity];
    const tag = rar && rar.index > 0 ? '<span class="rar" style="color:' + rar.color + '">[' + esc(rar.name) + ']</span> ' : '';
    const li = el('li', (d.bug ? 'bug' : '') + (rar && rar.index >= 4 ? ' loot' : ''),
      '<span class="who">[' + esc(d.who) + ']</span> ' + tag + esc(d.text) + (d.bug ? ' <em>(new bug)</em>' : ''));
    if (rar && rar.index >= 4) li.style.setProperty('--rar', rar.color);
    R.patchNotes.insertBefore(li, R.patchNotes.firstChild);
    while (R.patchNotes.children.length > 60) R.patchNotes.removeChild(R.patchNotes.lastChild);
  }

  function receiptLine(d) {
    const li = el('li', d.big ? 'big' : '', '<span class="l">' + esc(d.label) + '</span><span class="t">' + SW.fmt(d.tok) + ' tok</span><span class="d">' + SW.usd(d.dol) + '</span>');
    R.receiptLines.appendChild(li);
    while (R.receiptLines.children.length > 7) R.receiptLines.removeChild(R.receiptLines.firstChild);
  }

  /* ============================================================= inbox */
  function renderInbox() {
    const s = S;
    R.mailList.innerHTML = '';
    let unread = 0;
    s.inbox.forEach(function (m) {
      if (!m.read) unread++;
      const person = C.PEOPLE[m.from] || { name: m.from, title: '' };
      const li = el('li', 'mail' + (m.read ? '' : ' unread') + (openMail === m.id ? ' open' : '') + (m.choices && !m.resolved ? ' act' : '') + (m.key === 'broke' ? ' declined' : ''));
      let tag = '';
      if (m.unlock) tag = '<span class="tag">' + (m.unlock.type === 'spell' ? 'New spell' : m.unlock.type === 'upgrade' ? 'New upgrade' : 'New') + '</span>';
      else if (m.choices && !m.resolved) tag = '<span class="tag act">Decide</span>';
      else if (String(m.key).indexOf('career_') === 0) tag = '<span class="tag promo">New arc</span>';
      li.innerHTML = '<span class="from">' + esc(person.name) + '</span>' + tag + '<span class="subj">' + esc(m.subject) + '</span>';
      if (openMail === m.id) {
        const body = el('div', 'body');
        body.innerHTML = '<div class="who"><b>' + esc(person.name) + '</b>' + (person.title ? '<br>' + esc(person.title) : '') + '<br>Day ' + m.day + '</div><p>' + esc(m.body) + '</p>';
        if (m.unlock && m.unlock.type === 'spell') body.innerHTML += '<p class="unlock">You learned <b>' + esc(m.unlock.name) + '</b>. ' + (m.unlock.equipped ? 'It is in your SPELLS.txt now.' : 'SPELLS.txt was full, so it went in the spellbook. Press B to swap it in.') + '</p>';
        if (m.unlock && m.unlock.type === 'upgrade') body.innerHTML += '<p class="unlock"><b>' + esc(m.unlock.name) + '</b> is in the Upgrades tab now.</p>';
        if (m.unlock && m.unlock.type === 'feature') body.innerHTML += '<p class="unlock"><b>' + esc(m.unlock.name) + '</b> is a button now, next to Scrap it.</p>';
        if (m.choices && !m.resolved) {
          const ch = el('div', 'choices');
          m.choices.forEach(function (c, idx) {
            const b = el('button', idx === 0 ? 'primary' : '', esc(c.label));
            b.type = 'button';
            b.addEventListener('click', function (e) { e.stopPropagation(); SW.choose(S, m.id, idx); });
            ch.appendChild(b);
          });
          body.appendChild(ch);
        } else if (m.resolved && m.result) {
          body.appendChild(el('p', 'result', esc(m.result)));
        }
        li.appendChild(body);
      }
      li.addEventListener('click', function () {
        openMail = openMail === m.id ? null : m.id;
        m.read = true;
        renderInbox();
      });
      R.mailList.appendChild(li);
    });
    R.unread.textContent = unread ? unread : '';
  }

  /* ============================================================ alerts */
  function showAlert(big, small, kind) {
    if (alertQueue.length > 2) alertQueue.shift();
    alertQueue.push({ big: big, small: small, kind: kind });
    if (!alertBusy) nextAlert();
  }
  function nextAlert() {
    const a = alertQueue.shift();
    if (!a) { alertBusy = false; return; }
    alertBusy = true;
    const box = R.alert;
    box.className = 'alert k-' + a.kind;
    box.querySelector('b').textContent = a.big;
    box.querySelector('span').textContent = a.small || '';
    void box.offsetWidth;
    box.classList.add('show');
    setTimeout(function () { box.classList.remove('show'); nextAlert(); }, motion() ? 1500 : 1200);
  }

  function toast(text, kind) {
    const t = el('div', 'toast ' + (kind || ''), esc(text));
    R.toasts.appendChild(t);
    while (R.toasts.children.length > 3) R.toasts.removeChild(R.toasts.firstChild);
    setTimeout(function () { t.classList.add('out'); setTimeout(function () { t.remove(); }, 400); }, 3400);
  }
  UI.toast = toast;

  /* ========================================================== tooltips */
  function showTip(key) {
    const html = tipFor(key);
    if (!html) { hideTip(); return false; }
    R.tooltip.innerHTML = html;
    R.tooltip.classList.add('on');
    return true;
  }
  function placeTip(cx, cy) {
    const t = R.tooltip, pad = 14;
    let x = cx + pad, y = cy + pad;
    const w = t.offsetWidth, h = t.offsetHeight;
    if (x + w > window.innerWidth - 8) x = cx - w - pad;
    if (y + h > window.innerHeight - 8) y = cy - h - pad;
    t.style.left = Math.max(8, x) + 'px'; t.style.top = Math.max(8, y) + 'px';
  }
  function hideTip() { R.tooltip.classList.remove('on'); }

  function skillGrid(a) {
    if (a.hideSkills) return '<dl class="skills"><dt>Skills</dt><dd>Nobody knows. Kevin is good at things.</dd></dl>';
    return '<dl class="skills">' + a.sk.map(function (v, k) { return '<dt>' + SKILL_NAMES[k] + '</dt><dd><span class="pips">' + pips(v) + '</span> ' + v + '</dd>'; }).join('') + '</dl>';
  }
  function markupLine(lvl) {
    const m = SW.markup(S, lvl);
    return m > 1 ? '<dt>Chat has seen it</dt><dd>×' + SW.fmt(m) + ' clout (it is from arc ' + lvl + ')</dd>' : '';
  }

  function tipFor(key) {
    const s = S, r = s.run, c = s.c;
    const parts = key.split(':'), kind = parts[0], id = parts[1];
    if (kind === 'agent') {
      const a = SW.agentById[id]; if (!a) return '';
      const row = shopRows.agents[id];
      if (row && row.li.classList.contains('locked')) {
        return a.lvl > s.level ? '<b>A new model</b><p>A lab launches it in arc ' + a.lvl + ': ' + esc(career(a.lvl).title) + '. Use up a whole spend limit, scrap the game, and raise the limit to get there.</p>' :
          '<b>A new model</b><p>Keep earning clout. Somebody is about to launch something.</p>';
      }
      const p = c.per[id];
      const owned = r.agents[id] || 0;
      const runs = C.PROGRAMS.filter(function (pr) { return pr.need.length && pr.lvl <= s.level && SW.canOperate(a, pr); }).map(function (pr) { return pr.name; });
      return '<b>' + esc(a.name) + '</b><span class="lab">' + esc(C.LABS[a.lab].name) + '. ' + esc(C.LABS[a.lab].motto) + '</span>' +
        '<p>' + esc(a.desc) + '</p>' + skillGrid(a) +
        '<dl><dt>Each agent</dt><dd>' + SW.fmt(a.tps) + ' tokens/s at $' + SW.fmt(a.price) + ' per 1M tokens (' + SW.usd(a.dps * 3600) + ' an hour)</dd>' +
        '<dt>PC load</dt><dd>' + SW.fmt(a.heat) + ' each</dd>' +
        '<dt>Can run</dt><dd>' + (a.hideSkills ? 'unclear' : runs.length ? esc(runs.join(', ')) : 'only programs anyone can use') + '</dd>' +
        (owned ? '<dt>Your ' + SW.fmtInt(owned) + '</dt><dd>' + SW.fmt(p ? p.tps : 0) + ' tokens/s, ' + SW.usd(p ? p.dps : 0) + '/s</dd>' : '') +
        '</dl>';
    }
    if (kind === 'hw') {
      const h = SW.hwById[id]; if (!h) return '';
      const row = shopRows.hardware[id];
      if (row && row.li.classList.contains('locked')) return '<b>More cooling</b><p>' + (h.lvl > s.level ? 'Shows up in arc ' + h.lvl + '.' : 'Keep earning clout.') + '</p>';
      return '<b>' + esc(h.name) + '</b><p>' + esc(h.desc) + '</p><dl><dt>Capacity</dt><dd>+' + SW.fmt(h.cap) + ' each</dd><dt>You own</dt><dd>' + SW.fmtInt(r.hw[id] || 0) + '</dd><dt>PC total</dt><dd>' + SW.fmt(c.cap) + '</dd></dl>';
    }
    if (kind === 'prog') {
      const p = SW.programById[id]; if (!p) return '';
      const st = programStatus(p);
      const ppl = C.AGENTS.filter(function (a) { return !a.hideSkills && SW.canOperate(a, p) && a.lvl <= s.level; }).map(function (a) { return a.name; });
      return '<b>' + p.icon + ' ' + esc(p.name) + '</b><p>' + esc(p.desc) + '</p><dl>' +
        '<dt>Needs</dt><dd>' + (p.need.length ? 'a model with ' + esc(SW.needText(p)) : 'nothing. Any model can use it.') + '</dd>' +
        (p.need.length ? '<dt>Who can</dt><dd>' + (ppl.length ? esc(ppl.slice(0, 6).join(', ') + (ppl.length > 6 ? ' and ' + (ppl.length - 6) + ' more' : '')) : 'none of the models you have seen yet') + '</dd>' : '') +
        (p.req.length ? '<dt>Install first</dt><dd>' + esc(p.req.map(function (q) { return SW.programById[q].name; }).join(', ')) + '</dd>' : '') +
        '<dt>Status</dt><dd>' + esc(st.text) + '</dd>' +
        (!r.programs[id] && st.state !== 'lvl' ? '<dt>Cost</dt><dd>' + SW.fmt(SW.progCost(s, p)) + ' clout</dd>' + markupLine(p.lvl) : '') +
        '</dl>' + (p.need.length ? '<p class="fine">Runs stronger when more of your tokens come from models that can use it, and stronger still when they beat the requirement.</p>' : '');
    }
    if (kind === 'up') {
      const u = SW.upById[id]; if (!u) return '';
      const owned = !!r.ups[id], cost = SW.upCost(s, u);
      return '<b>' + esc(u.name) + '</b><p>' + esc(u.desc) + '</p><dl><dt>Cost</dt><dd>' + SW.fmt(cost) + ' clout</dd>' + (u.tier ? '' : markupLine(u.lvl)) +
        '<dt>Status</dt><dd>' + (owned ? 'Owned' : r.clout >= cost ? 'Click to buy' : 'Need ' + SW.fmt(cost - r.clout) + ' more clout') + '</dd></dl>';
    }
    if (kind === 'spell' || kind === 'book') {
      const sp = SW.spellById[id]; if (!sp) return '';
      const i = SW.equipped(s).indexOf(id);
      return '<b>' + esc(sp.name) + '</b><span class="lab">' + esc(SW.catById[sp.cat].name) + ' spell, from ' + esc(who(sp.from)) + '</span><p>' + esc(sp.desc) + '</p><dl><dt>Recharge</dt><dd>' + Math.round(SW.spellCd(s, id)) + 's</dd>' +
        (sp.heat > 0 ? '<dt>Heat</dt><dd>+' + sp.heat + ' instantly</dd>' : '') +
        '<dt>Key</dt><dd>' + (i >= 0 ? (keyFor(i) || 'none (line ' + (i + 1) + ')') : 'not in SPELLS.txt') + '</dd><dt>Cast</dt><dd>' + SW.fmtInt(s.stats.spell[id] || 0) + ' times</dd></dl>';
    }
    if (kind === 'skill') {
      const k = +id, sk = C.SKILLS[k], need = SW.genreOf(s).need[k];
      return '<b>' + sk.name + '</b><p>' + esc(sk.desc) + '</p><dl><dt>Your team</dt><dd>' + c.team[k].toFixed(1) + '</dd><dt>This genre needs</dt><dd>' + need + '</dd></dl>' +
        '<p class="fine">Team skill is the average of your models, weighted by how many tokens each one burns, plus program and upgrade bonuses.</p>';
    }
    const T = SW.TUNE;
    switch (kind) {
      case 'viewers': return '<b>Viewers</b><p>People love watching money burn. Viewers follow how fast your agents spend, boosted by hype and by how polished your game looks. Bugs scare them off. There are only so many people on Earth, so it levels off at ' + SW.fmt(C.POP) + '.</p><dl><dt>Each viewer</dt><dd>' + SW.fmt(T.CPV * c.g.clout, 3) + ' clout/s</dd></dl>';
      case 'hype': return '<b>Hype</b><p>Spells, playtests, crashes and viral clips add hype. It fades over time. Cast spells back to back for combos.</p><dl><dt>Viewers</dt><dd>×' + Math.pow(1 + r.hype, 0.7).toFixed(2) + '</dd></dl>';
      case 'clout': {
        const am = SW.auraMult(s);
        return '<b>Clout</b><p>What labs accept instead of money. Earned from viewers and from yelling prompts. Spend it on agents, hardware, upgrades and programs. It resets when you scrap a game.</p>' + (s.auraLifetime ? '<dl><dt>Aura bonus</dt><dd>×' + am.clout.toFixed(2) + ' clout, ×' + am.tok.toFixed(2) + ' tokens</dd></dl>' : '');
      }
      case 'budget': {
        const promoAt = r.baseBudget * T.PROMOTE_AT, top = s.level >= SW.maxLevel();
        return '<b>Spend limit</b><p>You are rich, so money is not the problem. The spend limit on your AI console is. Every game gets its own limit, and when it runs out every agent stops. Use at least ' + Math.round(T.PROMOTE_AT * 100) + '% of it, scrap the game, and the next one opens with a bigger limit and a new arc.</p>' +
          '<dl><dt>Arc</dt><dd>' + s.level + ' of ' + SW.maxLevel() + ': ' + esc(career(s.level).title) + '</dd><dt>This game</dt><dd>' + SW.usd0(r.bill) + ' of ' + SW.usd0(r.budget) + '</dd>' +
          (top ? '<dt>Next</dt><dd>This is the last arc. Every game gets ' + SW.usd0(C.CAREER[s.level].budget) + '.</dd>' :
            '<dt>Raise it</dt><dd>' + (r.bill >= promoAt ? 'Earned. Scrap it whenever you like.' : 'At ' + SW.usd0(promoAt) + ' (' + SW.usd0(promoAt - r.bill) + ' to go)') + '</dd><dt>Next limit</dt><dd>' + SW.usd0(C.CAREER[s.level + 1].budget) + ': ' + esc(career(s.level + 1).title) + '</dd>') + '</dl>';
      }
      case 'pc': return '<b>Your PC</b><p>Every agent adds load. Over 95% your agents throttle. Spells skip the throttle, so casting near the red line can push heat past 100% and crash the PC. Hardware adds capacity. PAUSE cools it fast.</p><dl><dt>Rate limit</dt><dd>Spells stack up to ×' + c.rateCap + ' tokens and slop in this arc</dd></dl>';
      case 'perfection': return '<b>Perfection</b><p>Slop makes your game more perfect, but every extra 9 takes 100× more slop. It never reaches 100%. Each nine adds 15% viewers and is worth 1 aura when you scrap the game.</p>';
      case 'slop': return '<b>Slop</b><p>Game content. Agents turn tokens into slop. LOCK IN, cook spells, Blender and a team that fits the genre all make more of it.</p>';
      case 'bugs': return '<b>Bugs</b><p>Cheap and rushed models make bugs, and so does the wrong team for the genre. More bugs per slop means fewer viewers. MAKE NO MISTAKES deletes most of them.</p>';
      case 'git': return '<b>Checkpoint</b><p>DO THE GIT THING saves your slop. A crash loses 30% of the slop made since the last checkpoint.</p>';
      case 'boss': return '<b>Boss</b><p>FIRE YOURSELF promotes a model to boss: that model makes ×3 tokens. The old boss writes a very long handover first.</p>';
      case 'fit': {
        const gn = SW.genreOf(s);
        return '<b>Team fit ' + Math.round(c.fit * 100) + '%</b><p>' + esc(gn.name) + ' needs ' + gn.need.map(function (n, k) { return SKILL_NAMES[k].toLowerCase() + ' ' + n; }).join(', ') +
          '. Fit compares your team to that. Low fit means less slop for your tokens and more bugs. Over 100% is a small bonus.</p><dl><dt>Slop</dt><dd>×' + (0.5 + 0.5 * c.fit).toFixed(2) + '</dd><dt>Genre perk</dt><dd>' + esc(gn.perk) + '</dd></dl>';
      }
      case 'ship': return '<b>Ship a beta</b><p>Every new 9 of perfection is a new version for chat to play: v0.9, v0.99, v0.999. Chat reviews it, the hype pays out in clout, and the testers find bugs. Each beta is worth 1 aura when you scrap the game. v1.0 ships when the game is perfect.</p><dl><dt>Key</dt><dd>S</dd></dl>';
    }
    return '';
  }

  /* ============================================================ modals */
  function needBars(need) {
    return '<div class="needs">' + need.map(function (n, k) {
      return '<span><em>' + SKILL_NAMES[k] + '</em><i style="--w:' + (n / 5 * 100) + '%"></i><b>' + n + '</b></span>';
    }).join('') + '</div>';
  }

  function ladderHtml(highlight) {
    const s = S;
    return '<ol class="ladder">' + C.CAREER.map(function (lv, i) {
      const cls = i < s.level ? 'done' : i === s.level ? 'now' : i === s.level + 1 && highlight ? 'next' : '';
      return '<li class="' + cls + '"><b>' + i + '</b><span>' + esc(lv.title) + '</span><em>' + SW.usd0(lv.budget) + '</em></li>';
    }).join('') + '</ol>';
  }

  function openModal(kind) {
    hideTip();
    if (modalKind === 'mocap' && kind !== 'mocap' && SW.Studio.active) SW.Studio.close();
    const s = S, r = s.run;
    let title = '', html = '';
    const body = R.modalBody;
    body.innerHTML = '';
    R.modal.classList.remove('wide');
    if (kind === 'aura') {
      title = 'Scrap it';
      R.modal.classList.add('wide');
      const br = SW.auraBreakdown(s), T = SW.TUNE, top = br.top;
      const promoAt = r.baseBudget * T.PROMOTE_AT;
      const promoLine = top ? (br.promote ? 'You used the whole limit. This is already the last arc: the next game gets another ' + SW.usd0(C.CAREER[s.level].budget) + '.' : 'Use ' + SW.usd0(promoAt - r.bill) + ' more to max out this limit.') :
        br.promote ? 'Limit maxed. The next game opens with ' + SW.usd0(C.CAREER[s.level + 1].budget) + '. Next arc: ' + esc(career(s.level + 1).title) + '.' :
          'Not maxed yet. Use ' + SW.usd0(promoAt - r.bill) + ' more (' + Math.round(T.PROMOTE_AT * 100) + '% of the limit) first, or scrap now and replay arc ' + s.level + '.';
      html = '<div class="scrap-card">' +
        '<p>Scrapping throws away <b>' + esc(r.name) + '</b>: agents, hardware, upgrades, programs, slop and clout. It all goes to the recycle bin. You keep your spells, emails, achievements, mocap moves, aura and your arc. Then you pick what to make next.</p>' +
        '<div class="aura-break">' +
        '<div><span>Limit used</span><b>' + Math.round(br.spent * 100) + '%</b><em>+' + br.spend + '</em></div>' +
        '<div><span>Perfection (1 per nine)</span><b>' + SW.perfectionString(r.peakNines) + '</b><em>+' + br.nines + '</em></div>' +
        '<div><span>Betas shipped</span><b>' + br.ships + '</b><em>+' + br.ships + '</em></div>' +
        '<div><span>Peak viewers (1 per 10× past 100)</span><b>' + SW.fmt(r.peakViewers) + '</b><em>+' + br.views + '</em></div></div>' +
        '<p class="promo-line ' + (br.promote ? 'yes' : 'no') + '">' + promoLine + '</p>' +
        '<div class="scrap-row"><div><span class="k">Scrap now for</span><b class="aura-big">+' + SW.fmtInt(br.total) + ' aura</b><span class="k">Using the limit is worth more aura in later arcs.</span></div>' +
        '<button type="button" class="danger' + (r.broke ? ' glow' : '') + '" id="doScrap"' + (r.time < 5 ? ' disabled' : '') + '>Scrap ' + esc(r.name) + '</button></div></div>' +
        '<h3>Arcs</h3>' + ladderHtml(true) +
        '<h3>Spend aura <small>(' + SW.fmtInt(s.aura) + ' to spend. ' + SW.fmtInt(s.auraLifetime) + ' lifetime: ×' + SW.auraMult(s).clout.toFixed(2) + ' clout and ×' + SW.auraMult(s).tok.toFixed(2) + ' tokens, forever)</small></h3><div class="aura-grid">';
      C.AURA_UPS.forEach(function (u) {
        const have = !!s.auraUps[u.id];
        html += '<button type="button" class="aura-up' + (have ? ' have' : s.aura >= u.cost ? ' can' : '') + '" data-aura="' + u.id + '"' + (have ? ' disabled' : '') + '>' +
          '<b>' + esc(u.name) + '</b><span>' + esc(u.desc) + '</span><em>' + (have ? 'Owned' : u.cost + ' aura') + '</em></button>';
      });
      html += '</div>';
      body.innerHTML = html;
      const btn = $('doScrap');
      let armed = r.broke;
      btn.addEventListener('click', function () {
        if (!armed) { armed = true; btn.textContent = 'Fire everybody and close the chat'; btn.classList.add('armed'); return; }
        openModal('project');
      });
      body.querySelectorAll('[data-aura]').forEach(function (b) {
        b.addEventListener('click', function () { if (SW.buyAura(S, b.dataset.aura)) openModal('aura'); });
      });
    } else if (kind === 'project') {
      title = 'New project';
      const offers = SW.genreOffers(s), br = SW.auraBreakdown(s);
      const nextLvl = br.promote && !br.top ? s.level + 1 : s.level;
      html = '<p>What are we making now? Each genre needs a different team, so it changes which models are worth hiring. Your team starts empty.</p>' +
        '<p class="promo-line ' + (nextLvl > s.level ? 'yes' : 'no') + '">Next spend limit: ' + SW.usd0(SW.budgetFor(s, nextLvl)) + ' (arc ' + nextLvl + ': ' + esc(career(nextLvl).title) + ').</p><div class="genres">';
      offers.forEach(function (g) {
        html += '<button type="button" class="genre-card" data-genre="' + g.id + '"><b>' + esc(g.name) + '</b><span class="perk">' + esc(g.perk) + '</span>' + needBars(g.need) + '<em>Make this one</em></button>';
      });
      html += '</div><p class="fine">Scrapping ' + esc(r.name) + ' happens when you pick. Close this window to keep it.</p>';
      body.innerHTML = html;
      body.querySelectorAll('[data-genre]').forEach(function (b) {
        b.addEventListener('click', function () {
          SW.scrap(S, { genre: b.dataset.genre });
          closeModal();
        });
      });
    } else if (kind === 'boss') {
      title = 'Who is the new boss?';
      const c = s.c;
      html = '<p>The boss makes ×3 tokens, so it does more of the work: programs that need its skills run better.' + (r.boss ? ' ' + esc(SW.agentById[r.boss].name) + ' writes a handover first (2 minutes of its tokens).' : '') + '</p><div class="boss-list">';
      C.AGENTS.forEach(function (a) {
        if (!r.agents[a.id]) return;
        const p = c.per[a.id];
        html += '<button type="button" data-boss="' + a.id + '"' + (r.boss === a.id ? ' disabled' : '') + '><span>' + a.icon + ' ' + esc(a.name) + (r.boss === a.id ? ' (current boss)' : '') + '<small>' + esc(skillSummary(a)) + '</small></span><em>' + SW.usd(p ? p.dps : 0) + '/s</em></button>';
      });
      html += '</div>';
      body.innerHTML = html;
      body.querySelectorAll('[data-boss]').forEach(function (b) {
        b.addEventListener('click', function () { closeModal(); SW.cast(S, 'fire', b.dataset.boss); });
      });
    } else if (kind === 'spellbook') {
      title = 'Spellbook';
      R.modal.classList.add('wide');
      R.modalTitle.textContent = title;
      R.modal.classList.add('on');
      modalKind = kind; R.modal.dataset.kind = kind;
      renderBook();
      return;
    } else if (kind === 'records') {
      title = 'Records';
      body.innerHTML = '<div class="seg tabs2" role="tablist"><button type="button" data-rt="stats" class="on">Stats</button><button type="button" data-rt="career">Arcs</button><button type="button" data-rt="grave">Graveyard</button><button type="button" data-rt="moves">Mocap moves</button><button type="button" data-rt="rar">Rarities</button></div><div id="recBody"></div>';
      const show = function (t) {
        body.querySelectorAll('[data-rt]').forEach(function (b) { b.classList.toggle('on', b.dataset.rt === t); });
        $('recBody').innerHTML = recordsHtml(t);
      };
      body.querySelectorAll('[data-rt]').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.rt); }); });
      show('stats');
    } else if (kind === 'achievements') {
      title = 'Achievements';
      html = '<div class="ach-grid">';
      C.ACH.forEach(function (a) {
        const got = s.ach[a.id] !== undefined;
        html += '<div class="ach' + (got ? ' got' : '') + (a.impossible ? ' impossible' : '') + '"><b>' + esc(a.name) + '</b><span>' + esc(a.desc) + '</span></div>';
      });
      html += '</div>';
      body.innerHTML = html;
    } else if (kind === 'tree') {
      title = 'Tech tree';
      R.modal.classList.add('wide');
      body.innerHTML = treeHtml();
      body.querySelectorAll('[data-prog]').forEach(function (b) {
        b.addEventListener('click', function () { SW.buyProgram(S, b.dataset.prog); });
      });
      const wrap = body.querySelector('.tree-wrap'), now = body.querySelector('.col-now');
      if (wrap && now) wrap.scrollLeft = Math.max(0, now.offsetLeft - 160);
    } else if (kind === 'mocap') {
      title = 'Mocap studio';
      R.modal.classList.add('wide');
      R.modalTitle.textContent = title;
      R.modal.classList.add('on');
      modalKind = kind; R.modal.dataset.kind = kind;
      SW.Studio.open(body);
      return;
    } else if (kind === 'share') {
      title = 'Share your bill';
      R.modal.classList.add('wide');
      SW.Share.render(body);
    } else if (kind === 'help') {
      title = 'How to play';
      body.innerHTML = helpHtml();
    } else if (kind === 'settings') {
      title = 'Settings';
      const st = s.settings;
      html = '<div class="set-row"><span>Sound</span><div class="slider"><input type="range" id="volR" min="0" max="100" step="5" value="' + Math.round(st.vol * 100) + '" aria-label="Sound volume"><output id="volV">' + Math.round(st.vol * 100) + '%</output></div></div>' +
        '<div class="set-row"><span>Agent notification sounds</span><div class="slider"><input type="range" id="notR" min="0" max="400" step="25" value="' + Math.round(st.notif * 100) + '" aria-label="Agent notification volume"><output id="notV">' + Math.round(st.notif * 100) + '%</output></div></div>' +
        '<div class="set-row"><span>Mute everything</span><div class="seg"><button type="button" data-mute="0" class="' + (!st.muted ? 'on' : '') + '">Sound on</button><button type="button" data-mute="1" class="' + (st.muted ? 'on' : '') + '">Muted</button></div></div>' +
        '<div class="set-row"><span>Big numbers</span><div class="seg"><button type="button" data-not="short" class="' + (st.notation === 'short' ? 'on' : '') + '">1.23M</button><button type="button" data-not="sci" class="' + (st.notation === 'sci' ? 'on' : '') + '">1.23e6</button></div></div>' +
        '<div class="set-row"><span>Screen shake and alerts</span><div class="seg"><button type="button" data-mo="1" class="' + (st.motion ? 'on' : '') + '">On</button><button type="button" data-mo="0" class="' + (!st.motion ? 'on' : '') + '">Off</button></div></div>' +
        '<h3>Save</h3><p>The game saves itself every 10 seconds in this browser. Copy the code below to back it up or move it to another browser.</p>' +
        '<textarea id="saveBox" rows="3" spellcheck="false" aria-label="Save code"></textarea>' +
        '<div class="row-btns"><button type="button" id="copySave">Copy save code</button><button type="button" id="loadSave">Load save code</button><button type="button" id="saveNow">Save now</button></div>' +
        '<h3>Start over</h3><p>Deletes everything: the bill, arcs, aura, spells, moves and achievements.</p><button type="button" class="danger" id="wipe">Delete my save</button>';
      body.innerHTML = html;
      const box = $('saveBox');
      box.value = SW.exportSave(S);
      const vol = $('volR'), not = $('notR');
      let notifBefore = S.settings.notif;
      vol.addEventListener('input', function () { S.settings.vol = vol.value / 100; $('volV').textContent = vol.value + '%'; if (SW.Audio) { SW.Audio.init(); SW.Audio.apply(); } });
      vol.addEventListener('change', function () { sfx('buy'); });
      not.addEventListener('input', function () { S.settings.notif = not.value / 100; $('notV').textContent = not.value + '%'; if (SW.Audio) SW.Audio.apply(); });
      not.addEventListener('change', function () {
        sfx('mail');
        if (notifBefore > 1 && S.settings.notif <= 1) S.stats.notifDown++;
        notifBefore = S.settings.notif;
      });
      body.querySelectorAll('[data-mute]').forEach(function (b) { b.addEventListener('click', function () { S.settings.muted = b.dataset.mute === '1'; if (SW.Audio) { SW.Audio.init(); SW.Audio.apply(); } syncMute(); openModal('settings'); }); });
      body.querySelectorAll('[data-not]').forEach(function (b) { b.addEventListener('click', function () { S.settings.notation = b.dataset.not; SW.settings.notation = b.dataset.not; openModal('settings'); }); });
      body.querySelectorAll('[data-mo]').forEach(function (b) { b.addEventListener('click', function () { S.settings.motion = b.dataset.mo === '1'; openModal('settings'); }); });
      $('copySave').addEventListener('click', function () {
        box.select();
        try { navigator.clipboard.writeText(box.value).then(function () { toast('Save code copied.'); }, function () { document.execCommand('copy'); toast('Save code copied.'); }); }
        catch (e) { document.execCommand('copy'); toast('Save code copied.'); }
      });
      $('saveNow').addEventListener('click', function () { SW.saveLocal(S); toast('Saved.'); });
      $('loadSave').addEventListener('click', function () {
        try { const ns = SW.importSave(box.value); localStorage.setItem(SW.SAVE_KEY, SW.serialize(ns)); SW.wiping = true; location.reload(); }
        catch (e) { toast('That save code did not load. Paste the whole code and try again.', 'warn'); }
      });
      let armed = false;
      $('wipe').addEventListener('click', function () {
        const b = $('wipe');
        if (!armed) { armed = true; b.textContent = 'Click again to delete everything'; return; }
        SW.wipe();
      });
    } else if (kind === 'offline') {
      title = 'While you were gone';
      const o = UI._offline;
      html = '<p>Your agents worked unsupervised for <b>' + SW.fmtTime(o.secs) + '</b>' + (o.eff < 1 ? ' at half speed (nobody was yelling)' : '') + '.</p>' +
        '<dl class="stats"><dt>Tokens burned</dt><dd>' + SW.fmt(o.tok) + '</dd><dt>Added to the bill</dt><dd>' + SW.usd(o.dol) + '</dd><dt>Clout earned</dt><dd>' + SW.fmt(o.clout) + '</dd><dt>Features nobody reviewed</dt><dd>' + SW.fmtInt(o.features) + '</dd></dl>' +
        (o.broke ? '<p class="warnline">They hit the spend limit while you were gone. Scrap the game to start a new one.</p>' : '<p class="muted">They also formed a union. It is not recognized.</p>');
      body.innerHTML = html;
    }
    R.modalTitle.textContent = title;
    R.modal.classList.add('on');
    R.modal.dataset.kind = kind;
    modalKind = kind;
  }
  UI.openModal = openModal;
  function closeModal() {
    if (modalKind === 'mocap') SW.Studio.close();
    R.modal.classList.remove('on');
    modalKind = '';
  }
  UI.closeModal = closeModal;

  /* -------------------------------------------------------- spellbook */
  function renderBook() {
    const s = S, body = R.modalBody;
    const keepPad = body.querySelector('.book-lines'), keepAll = body.querySelector('.book-list');
    const padTop = keepPad ? keepPad.scrollTop : 0, allTop = keepAll ? keepAll.scrollTop : 0;
    const slots = SW.slots(s), eq = SW.equipped(s), known = Object.keys(s.spellsKnown);
    const full = eq.length >= slots;
    let pad = '';
    s.loadout.forEach(function (id, i) {
      const sp = SW.spellById[id], over = i >= slots;
      pad += '<li class="bl' + (over ? ' over' : '') + '" data-tip="book:' + id + '"><kbd>' + (over ? '' : keyFor(i) || '·') + '</kbd><span class="bl-nm">' + esc(sp.name) + (over ? ' <small>no room</small>' : '') + '</span>' +
        '<span class="bl-btns"><button type="button" data-up="' + id + '" aria-label="Move ' + esc(sp.name) + ' up"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
        '<button type="button" data-down="' + id + '" aria-label="Move ' + esc(sp.name) + ' down"' + (i === s.loadout.length - 1 ? ' disabled' : '') + '>↓</button>' +
        '<button type="button" data-out="' + id + '" aria-label="Take ' + esc(sp.name) + ' out of SPELLS.txt">✕</button></span></li>';
    });
    for (let i = eq.length; i < slots; i++) pad += '<li class="bl empty"><kbd>' + (keyFor(i) || '·') + '</kbd><span class="bl-nm">empty line</span></li>';
    const cats = C.SPELL_CATS.filter(function (ct) { return known.some(function (id) { return SW.spellById[id].cat === ct.id; }); });
    let chips = '<button type="button" data-cat="all" class="' + (bookFilter === 'all' ? 'on' : '') + '">All ' + known.length + '</button>';
    cats.forEach(function (ct) {
      const n = known.filter(function (id) { return SW.spellById[id].cat === ct.id; }).length;
      chips += '<button type="button" data-cat="' + ct.id + '" class="' + (bookFilter === ct.id ? 'on' : '') + '">' + esc(ct.name) + ' ' + n + '</button>';
    });
    let list = '';
    C.SPELLS.forEach(function (sp) {
      if (!s.spellsKnown[sp.id] || (bookFilter !== 'all' && sp.cat !== bookFilter)) return;
      const line = s.loadout.indexOf(sp.id);
      const inPad = line >= 0 && line < slots;
      list += '<li class="bk' + (inPad ? ' in' : '') + '"><div><b>' + esc(sp.name) + '</b><small>' + esc(SW.catById[sp.cat].name) + '. From ' + esc(who(sp.from)) + '.</small><span>' + esc(sp.desc) + '</span></div>' +
        (inPad ? '<em>Line ' + (line + 1) + '</em>' : '<button type="button" data-in="' + sp.id + '"' + (full ? ' disabled' : '') + '>' + (full ? 'Full' : 'Add') + '</button>') + '</li>';
    });
    const unknown = C.SPELLS.length - known.length;
    body.innerHTML = '<div class="book">' +
      '<section class="book-pad"><div class="np-title"><span>SPELLS.txt - Notepad</span><span>' + eq.length + ' of ' + slots + ' lines</span></div>' +
      '<ol class="book-lines">' + pad + '</ol>' +
      '<p class="fine">Lines 1 to 20 get keys: 1 to 0, then Q to P. Every arc adds a line, and so do a few upgrades and programs. PAUSE, Chat Mods and the auto-casts only work on spells that are in here.</p></section>' +
      '<section class="book-all"><div class="seg book-cats">' + chips + '</div><ul class="book-list">' + list + '</ul>' +
      '<p class="fine">' + (unknown ? unknown + ' spells you have not learned yet. They arrive by email as your bill grows, and every arc unlocks new ones.' : 'You know every spell there is.') + '</p></section></div>';
    const np = body.querySelector('.book-lines'), al = body.querySelector('.book-list');
    np.scrollTop = padTop; al.scrollTop = allTop;
    body.querySelectorAll('[data-up]').forEach(function (b) { b.addEventListener('click', function () { SW.moveSpell(S, b.dataset.up, -1); }); });
    body.querySelectorAll('[data-down]').forEach(function (b) { b.addEventListener('click', function () { SW.moveSpell(S, b.dataset.down, 1); }); });
    body.querySelectorAll('[data-out]').forEach(function (b) { b.addEventListener('click', function () { SW.unequip(S, b.dataset.out); }); });
    body.querySelectorAll('[data-in]').forEach(function (b) {
      b.addEventListener('click', function () { if (!SW.equip(S, b.dataset.in)) toast('SPELLS.txt is full. Take a spell out first.', 'warn'); });
    });
    body.querySelectorAll('[data-cat]').forEach(function (b) { b.addEventListener('click', function () { bookFilter = b.dataset.cat; renderBook(); }); });
  }

  function recordsHtml(t) {
    const s = S, r = s.run, st = s.stats;
    if (t === 'stats') {
      const rows = [
        ['Lifetime bill', SW.usd(s.billTotal)], ['Tokens burned', SW.fmtInt(s.tokensTotal)], ['Peak viewers', SW.fmtInt(s.peakViewers)],
        ['Time streamed', SW.fmtTime(s.playtime)], ['Games scrapped', s.scraps], ['Aura (lifetime)', SW.fmtInt(s.auraLifetime)],
        ['Prompts yelled', SW.fmtInt(st.prompts)], ['Voice clone prompts', SW.fmtInt(st.clonePrompts)], ['Spells cast', SW.fmtInt(st.spells)],
        ['Spells learned', Object.keys(s.spellsKnown).length + ' of ' + C.SPELLS.length], ['Best combo', '×' + st.comboMax],
        ['PC crashes', st.crashes], ['Times rate limited', st.rateLimited], ['Most Blenders open', SW.fmtInt(st.blenderMax)], ['Blender sessions saved', st.blenderSaved], ['Blender sessions lost', st.blenderLost],
        ['Playtests', st.playtests], ['GOTY verdicts', st.goty], ['Best perfection', SW.perfectionString(st.bestNines)],
        ['Betas shipped', st.ships], ['Best version shipped', st.bestShip ? SW.shipVersion(st.bestShip) : 'none'],
        ['Mocap takes', st.mocapTakes], ['Best take', st.bestTake ? st.bestTake.toFixed(1) + ' / 10' : 'none'],
        ['Floor rolls', st.rolls], ['Quota resets', st.quota], ['Agents deleted', st.deleted], ['Agents escaped', st.escapes],
        ['Features added', SW.fmtInt(st.features)], ['Genres played', Object.keys(s.genresPlayed).length + ' of ' + C.GENRES.length],
        ['This game', SW.usd0(r.bill) + ' of ' + SW.usd0(r.budget) + ' over ' + SW.fmtTime(r.time)]
      ];
      let html = '<dl class="stats">' + rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + x[1] + '</dd>'; }).join('') + '</dl>';
      html += '<h3>Most cast spells</h3><dl class="stats">' + Object.keys(st.spell).filter(function (id) { return SW.spellById[id]; }).sort(function (a, b) { return st.spell[b] - st.spell[a]; }).slice(0, 8)
        .map(function (id) { return '<dt>' + esc(SW.spellById[id].name) + '</dt><dd>' + SW.fmtInt(st.spell[id]) + '</dd>'; }).join('') + '</dl>';
      return html;
    }
    if (t === 'career') {
      const games = s.graveyard.filter(function (g) { return !g.old && g.level !== undefined; });
      const best = {};
      games.forEach(function (g) { if (g.bill >= g.budget * SW.TUNE.PROMOTE_AT && (!best[g.level] || g.time < best[g.level])) best[g.level] = g.time; });
      const rows = [['Arc', s.level + ' of ' + SW.maxLevel() + ': ' + career(s.level).title], ['Times you raised the limit', st.promotions],
        ['Limits used to the last dollar', st.broke], ['Times a lab comped tokens', st.credits], ['Engineer tips taken', st.tips]];
      return '<dl class="stats">' + rows.map(function (x) { return '<dt>' + x[0] + '</dt><dd>' + esc(String(x[1])) + '</dd>'; }).join('') + '</dl>' +
        '<ol class="ladder">' + C.CAREER.map(function (lv, i) {
          const cls = i < s.level ? 'done' : i === s.level ? 'now' : '';
          return '<li class="' + cls + '"><b>' + i + '</b><span>' + esc(lv.title) + '</span><em>' + SW.usd0(lv.budget) + (best[i] ? ' <small>best ' + SW.fmtTime(best[i]) + '</small>' : '') + '</em></li>';
        }).join('') + '</ol>';
    }
    if (t === 'grave') {
      if (!s.graveyard.length) return '<p class="empty">No scrapped games yet. Every great game gets scrapped eventually.</p>';
      return '<ol class="grave">' + s.graveyard.map(function (g) {
        const gn = SW.genreById[g.genre];
        const spend = g.budget ? SW.usd0(g.bill) + ' of a ' + SW.usd0(g.budget) + ' limit (arc ' + g.level + ')' : SW.usd(g.bill) + ' burned (before the Great Rebalance)';
        return '<li><b>' + esc(g.name) + '</b><span>' + (gn ? esc(gn.name) + '. ' : '') + 'Scrapped on day ' + g.day + ' after ' + SW.fmtTime(g.time) + '. ' + SW.perfectionString(g.nines) + ' perfect, ' + spend + (g.ships ? ', ' + g.ships + ' betas shipped' : '') + '.' + (g.promoted ? ' Raised the limit.' : '') + '</span><em>Last verdict: "' + esc(g.verdict) + '". Worth +' + g.aura + ' aura.</em></li>';
      }).join('') + '</ol>';
    }
    if (t === 'moves') {
      const got = Object.keys(s.moves).length;
      return '<p>' + got + ' of ' + C.MOVES.length + ' moves captured. Each one gives +1% slop forever.</p><ol class="moves">' + C.MOVES.map(function (m) {
        const b = s.moves[m.id];
        return '<li class="' + (b ? 'got' : '') + '" title="' + esc(m.tip) + '"><span>' + esc(m.name) + '</span><em>' + (b ? b.toFixed(1) : '') + '</em></li>';
      }).join('') + '</ol>';
    }
    return '<p>Every feature your agents add rolls a rarity. The rare ones come with bonus slop.</p><dl class="stats rar-list">' + C.RARITIES.map(function (x) {
      const n = st.rarity[x.id] || 0;
      return '<dt><span style="color:' + x.color + '">' + esc(x.name) + '</span>' + (x.bonus ? ' <small>+' + x.bonus + 's of slop</small>' : '') + '</dt><dd>' + (n ? SW.fmtInt(n) : 'not yet') + '</dd>';
    }).join('') + '</dl>';
  }

  /* Tech tree: one row per lane, one column per arc. */
  function treeHtml() {
    const s = S, r = s.run;
    const CW = 154, NW = 142, NH = 68, LW = 112, PAD = 10, HEAD = 30, GAP = 8;
    let maxLvl = 0;
    C.PROGRAMS.forEach(function (p) { maxLvl = Math.max(maxLvl, p.lvl); });
    const pos = {}, lanes = [];
    let y = HEAD + PAD;
    C.LANES.forEach(function (l) {
      const used = {}; let rows = 1;
      C.PROGRAMS.filter(function (p) { return p.lane === l.id; }).sort(function (a, b) { return a.lvl - b.lvl; }).forEach(function (p) {
        const k = used[p.lvl] || 0; used[p.lvl] = k + 1; rows = Math.max(rows, k + 1);
        pos[p.id] = { x: LW + PAD + p.lvl * CW, y: y + k * (NH + GAP) };
      });
      const h = rows * (NH + GAP) - GAP;
      lanes.push({ l: l, y: y, h: h });
      y += h + 14;
    });
    const W = LW + PAD * 2 + (maxLvl + 1) * CW, H = y + PAD;
    let cols = '';
    for (let i = 0; i <= maxLvl; i++) {
      const x = LW + PAD + i * CW - (CW - NW) / 2;
      cols += '<div class="tcol' + (i === s.level ? ' col-now' : i > s.level ? ' col-later' : '') + '" style="left:' + x + 'px;width:' + CW + 'px;height:' + (H - 4) + 'px"><span>Arc ' + i + '</span></div>';
    }
    let laneHtml = '';
    lanes.forEach(function (ln) { laneHtml += '<div class="tlane" style="top:' + ln.y + 'px;height:' + ln.h + 'px;width:' + LW + 'px">' + esc(ln.l.name) + '</div>'; });
    let wires = '';
    C.PROGRAMS.forEach(function (p) {
      p.req.forEach(function (q) {
        const a = pos[q], b = pos[p.id];
        const x1 = a.x + NW, y1 = a.y + NH / 2, x2 = b.x, y2 = b.y + NH / 2, mx = (x1 + x2) / 2;
        const on = r.programs[q] && r.programs[p.id];
        wires += '<path d="M' + x1 + ' ' + y1 + ' C' + mx + ' ' + y1 + ' ' + mx + ' ' + y2 + ' ' + x2 + ' ' + y2 + '" class="' + (on ? 'on' : r.programs[q] ? 'ready' : '') + '"/>';
      });
    });
    let nodes = '';
    C.PROGRAMS.forEach(function (p) {
      const st = programStatus(p), owned = !!r.programs[p.id], cost = SW.progCost(s, p);
      const can = !owned && st.state === 'open' && r.clout >= cost;
      const miss = p.req.filter(function (q) { return !r.programs[q]; }).map(function (q) { const m = SW.programById[q]; return m.short || m.name; });
      const line = owned ? (st.state === 'on' ? (p.need.length ? 'Running ' + Math.round(st.st * 100) + '%' : 'Running') : 'Idle: needs ' + SW.needText(p)) :
        st.state === 'lvl' ? 'Arc ' + p.lvl : st.state === 'locked' ? 'Needs ' + miss.join(', ') : SW.fmt(cost) + ' clout';
      nodes += '<button type="button" class="node n-' + st.state + (can ? ' can' : '') + '" data-prog="' + p.id + '" data-tip="prog:' + p.id + '" style="left:' + pos[p.id].x + 'px;top:' + pos[p.id].y + 'px;width:' + NW + 'px;height:' + NH + 'px">' +
        '<span class="n-ico">' + p.icon + '</span><b>' + esc(p.short || p.name) + '</b><span class="n-st">' + esc(line) + '</span></button>';
    });
    return '<p class="tree-note">Each row is a kind of tool, and each column is the arc where it shows up. A program only runs when one of your models has the skill it needs, so some sit idle until the right model shows up. Hover a program to see who can run it.</p>' +
      '<div class="tree-wrap"><div class="tree" style="width:' + W + 'px;height:' + H + 'px">' + cols + laneHtml + '<svg class="wires" width="' + W + '" height="' + H + '" aria-hidden="true">' + wires + '</svg>' + nodes + '</div></div>';
  }

  function helpHtml() {
    const eq = SW.equipped(S);
    return '<div class="help">' +
      '<p>You are one of the biggest streamers in the world, you have never written a line of code, and you are rich. You cannot find a game you want to play, so you are going to make one, live, by yelling at AI agents until they do it. Engineers from the labs are watching. Some of them will try to teach you. Your game will never be perfect.</p>' +
      '<h3>The loop</h3><ul>' +
      '<li><b>Yell prompts</b> (click the pink button or press Space). Every prompt burns tokens, and tokens cost money. You have plenty.</li>' +
      '<li><b>Viewers</b> love watching money burn. They pay you in <b>clout</b>, and clout hires AI models.</li>' +
      '<li><b>Models</b> burn tokens on their own. Each has skills: front end, back end, creativity and logistics.</li>' +
      '<li><b>The spend limit</b> is at the top of the screen. When this game hits it, every agent stops.</li>' +
      '<li><b>Scrap it</b> once the limit is used up. If you used at least ' + Math.round(SW.TUNE.PROMOTE_AT * 100) + '% of it, the next game opens with a bigger limit and a new arc, with new models, programs, upgrades and spells. You also earn <b>aura</b>, which is permanent.</li>' +
      '<li><b>Programs</b> are the tech tree. A program only runs when one of your models has the skill it needs.</li>' +
      '<li><b>Team fit</b>: each genre needs its own mix of skills. Fit sets how much real game you get per token.</li>' +
      '<li><b>Spells</b> arrive by email from engineers, chat and your own bad ideas. SPELLS.txt only has so many lines, so pick yours in the spellbook. Chain them for combos.</li>' +
      '<li><b>Your PC</b> heats up. Spells can push it past 100% and crash it. PAUSE cools it down.</li>' +
      '<li><b>Ship betas</b> at every new 9 of perfection.</li></ul>' +
      '<h3>Keys</h3><dl class="keys"><dt>Space</dt><dd>Yell a prompt</dd>' +
      eq.slice(0, HOTKEYS.length).map(function (id, i) { return '<dt>' + keyFor(i) + '</dt><dd>' + esc(SW.spellById[id].name) + '</dd>'; }).join('') +
      '<dt>B</dt><dd>Spellbook</dd><dt>S</dt><dd>Ship a beta</dd><dt>M</dt><dd>Sound on or off</dd><dt>H</dt><dd>This help</dd><dt>Esc</dt><dd>Close a window</dd></dl>' +
      '<p class="fine">Keys follow the lines of SPELLS.txt: line 1 is 1, line 11 is Q. Reorder them in the spellbook. On a touch screen, press and hold anything to see what it does.</p>' +
      '<h3>About</h3>' +
      '<p>SWARM IT is a parody inspired by a streamer\'s December 2026 vibe-coding marathon, and by the AI engineers and developers who showed up to teach him, then started prompting like him. It is not affiliated with or endorsed by any streamer, AI company, model, or game engine. Every lab, model, engineer, viewer and program name in it is made up, except plain old software like Blender, Notepad and git. Prices are pretend too, but they are in the range real AI models charge.</p>' +
      '<p>Your save lives only in this browser. The mocap webcam feed never leaves the page and is never recorded. Nothing is sent anywhere unless you press Post on X yourself.</p>' +
      '<p>Made by Anthony Galindo. The code is on <a href="' + SW.REPO + '" target="_blank" rel="noopener">GitHub</a> under the MIT license.</p>' +
      '<p class="fine">Version ' + SW.VERSION + '. Fonts: Bungee and Rubik, SIL Open Font License 1.1. Made with plain HTML, CSS and JavaScript.</p>' +
      '</div>';
  }

  UI.showOffline = function (o) { UI._offline = o; openModal('offline'); };
})();
