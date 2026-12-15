/* SWARM IT — engine.js
   All game rules. No DOM in here: the UI listens to events via SW.on(),
   and tools/sim.js runs this same file headless to tune pacing. */

(function () {
  const C = SW.C;

  /* Tuning knobs. tools/sim.js plays the game with these to check pacing. */
  const T = SW.TUNE = {
    BASE_V: 20,        // viewers you get for simply being live
    VK: 400,           // viewers per (dollars per second)^VEXP
    VEXP: 0.8,
    CPV: 0.014,        // clout per viewer per second
    HYPE_TAU: 25,      // seconds for hype to fall to 37%
    CLICK_TOK: 3000,   // tokens per prompt before multipliers
    CLICK_SHARE: 0.1,  // a prompt also burns this many seconds of agent output
    CLICK_HYPE: 0.006,
    CLICK_CLOUT: 1,    // clout per prompt before upgrades (plus clickPct of a second of income)
    START_PRICE: 2,    // $ per 1M tokens before you hire anyone
    CRASH_TIME: 7,
    CRASH_LOSS: 0.3,   // share of un-committed slop lost in a crash
    SLOP_PER: 10000,   // tokens per unit of slop, before quality multipliers
    NINES_DIV: 50,     // perfection nines = 0.5 * log10(1 + slop / NINES_DIV)
    EVENT_MIN: 35, EVENT_MAX: 75,
    BLENDER_TOK: 0.06, // tokens +6% per second Blender has been open
    BLENDER_LOAD: 0.09,// PC load +9% per second Blender has been open
    BLENDER_ASSET: 0.25,
    MULTIPC_CAP: 2,
    RATE_BASE: 30,     // spells can push tokens and slop to ×(RATE_BASE + RATE_LVL × arc), no further
    RATE_LVL: 10,
    PROMOTE_AT: 0.95,  // use this share of the spend limit to raise it for the next game
    WARN_AT: 0.9,
    SPELL_MAIL_GAP: 15,// seconds between emails that teach a spell
    AT_DECADES: 4,     // spell and upgrade unlock points are spread over this many powers of ten of the limit
    MARKUP: 1.75,      // upgrades and programs from earlier arcs cost this much more clout per arc (chat has seen them)
    MAXV: 9.99e17      // nothing is allowed to reach a quintillion
  };
  function cl(x) { return x > T.MAXV ? T.MAXV : x; }

  /* --------------------------------------------------------- event bus */
  const listeners = {};
  SW.on = function (type, fn) { (listeners[type] = listeners[type] || []).push(fn); };
  SW.emit = function (type, data) {
    const l = listeners[type];
    if (l) for (let i = 0; i < l.length; i++) { try { l[i](data); } catch (e) { console.error(e); } }
  };
  SW.quiet = false; // the simulator turns flavor text off

  /* ----------------------------------------------------------- lookups */
  SW.agentById = {}; C.AGENTS.forEach(function (a, i) { a.index = i; SW.agentById[a.id] = a; });
  SW.hwById = {}; C.HARDWARE.forEach(function (h, i) { h.index = i; SW.hwById[h.id] = h; });
  SW.spellById = {}; C.SPELLS.forEach(function (sp) { SW.spellById[sp.id] = sp; });
  SW.upById = {}; C.UPGRADES.forEach(function (u) { SW.upById[u.id] = u; });
  SW.auraById = {}; C.AURA_UPS.forEach(function (u) { SW.auraById[u.id] = u; });
  SW.programById = {}; C.PROGRAMS.forEach(function (p) { SW.programById[p.id] = p; });
  SW.genreById = {}; C.GENRES.forEach(function (g) { SW.genreById[g.id] = g; });
  SW.moveById = {}; C.MOVES.forEach(function (m) { SW.moveById[m.id] = m; });
  SW.rarityById = {}; C.RARITIES.forEach(function (x, i) { x.index = i; SW.rarityById[x.id] = x; });
  SW.catById = {}; C.SPELL_CATS.forEach(function (x) { SW.catById[x.id] = x; });

  // The old endless tiers are gone: every model and machine is hand-made now.
  SW.ensureTiers = function () { return false; };

  SW.agentCount = function (s) { let n = 0; for (const k in s.run.agents) n += s.run.agents[k]; return n; };
  SW.typesOwned = function (s) { let n = 0; for (const k in s.run.agents) if (s.run.agents[k] > 0) n++; return n; };
  SW.hwCount = function (s) { let n = 0; for (const k in s.run.hw) n += s.run.hw[k]; return n; };
  SW.nines = function (slop) { return 0.5 * Math.log10(1 + Math.max(0, slop) / T.NINES_DIV); };
  SW.day = function (s) { return 1 + Math.floor(s.playtime / 900); };
  SW.maxLevel = function () { return C.CAREER.length - 1; };

  /* Spells and upgrades unlock as the bill grows. at = 0 is the first few
     dollars, at = 1 is the whole budget, and the steps between are spread
     over powers of ten, because the bill grows by powers of ten. */
  SW.atBill = function (s, at) { return s.run.baseBudget * Math.pow(10, -T.AT_DECADES * (1 - SW.clamp(at, 0, 1))); };
  SW.past = function (s, at) { return s.run.bill >= SW.atBill(s, at); };

  /* ----------------------------------------------------------- budget */
  SW.budgetBonus = function (s) {
    const A = s.auraUps;
    return 1 + (A.pitch ? 0.10 : 0) + (A.pitch2 ? 0.15 : 0) + (A.pitch3 ? 0.25 : 0);
  };
  SW.budgetFor = function (s, level) { return C.CAREER[level].budget * SW.budgetBonus(s); };
  SW.budgetLeft = function (s) { return Math.max(0, s.run.budget - s.run.bill); };

  /* Chat has seen it: an upgrade or program from an earlier arc costs
     more clout once you are further along, so old tricks never get cheap. */
  SW.markup = function (s, lvl) { return Math.pow(T.MARKUP, Math.max(0, (s.level || 0) - (lvl || 0))); };
  SW.upCost = function (s, u) { return u.tier ? u.cost : Math.round(u.cost * SW.markup(s, u.lvl)); };
  SW.progCost = function (s, p) { return p.start ? 0 : Math.round(p.cost * SW.markup(s, p.lvl)); };

  /* ------------------------------------------------------------- state */
  SW.newState = function () {
    const s = {
      v: 3, created: Date.now(), lastSaved: Date.now(), playtime: 0,
      tokensTotal: 0, billTotal: 0, peakViewers: 0, level: 0,
      scraps: 0, aura: 0, auraLifetime: 0, auraUps: {},
      spellsKnown: {}, loadout: [], mailSeen: {}, ach: {}, graveyard: [], inbox: [],
      lastBestCloutPs: 0,
      moves: {}, genresPlayed: { extract: true }, codewords: {}, shipKnown: false,
      stats: {
        prompts: 0, spells: 0, spell: {}, crashes: 0, comboMax: 0, rolls: 0, quota: 0,
        escapes: 0, deleted: 0, goty: 0, selfRoast: 0, meltSurvived: 0, bestNines: 0,
        speedScrap: 0, playtests: 0,
        clonePrompts: 0, blenderMax: 0, blenderLost: 0, blenderSaved: 0,
        mocapTakes: 0, mocapSessions: 0, mocapCam: 0, mocapKeys: 0, bestTake: 0,
        ships: 0, bestShip: 0, rarity: {}, codewords: 0, notifDown: 0, injections: 0, features: 0,
        broke: 0, promotions: 0, rateLimited: 0, credits: 0, cars52: 0, tips: 0, wrongGame: 0
      },
      settings: { notation: 'short', motion: true, autoBuyQty: 1, vol: 0.5, notif: 1, muted: false },
      run: null
    };
    s.run = SW.newRun(s, { genre: 'extract' });
    return s;
  };

  SW.newRun = function (s, opts) {
    opts = opts || {};
    const genre = SW.genreById[opts.genre] ? opts.genre : SW.pick(C.GENRES).id;
    const lvl = Math.min(s.level || 0, SW.maxLevel());
    const r = {
      name: SW.gen.gameName(genre), genre: genre, started: s.playtime, time: 0, level: lvl,
      baseBudget: C.CAREER[lvl].budget, budget: SW.budgetFor(s, lvl), broke: false, warned: false, credits: 0,
      tokens: 0, bill: 0, clout: 0, cloutTotal: 0, viewers: T.BASE_V, peakViewers: T.BASE_V, hype: 0, heat: 0,
      crash: 0, planned: false, slop: 0, bugs: 0, checkpoint: 0, lastCrashLoss: 0,
      agents: {}, hw: {}, ups: {}, upSeen: {}, boss: null,
      programs: { brick: true },
      cds: {}, fx: [], combo: 0, lastCast: -99, lastSpell: null, lastBoss: null, adminNext: false,
      tierBonus: {}, globalBonus: 1, peakCloutPs: 0, peakNines: 0,
      evt: 45, gitTimer: 0, checkAcc: 0, fxTick: 0, spellGate: 8,
      featureAcc: 0, receiptAcc: 0, chatAcc: 0, voiceAcc: 0,
      flags: {}, lastVerdict: null, escapePending: null, meltMark: -1,
      features: 0, shipLevel: 0, ships: 0, limited: false
    };
    if (s.auraUps.muscle) { r.agents.auto = 10; r.agents.yap = 5; }
    if (s.auraUps.inherit) r.clout = 500 * (lvl + 1) * (lvl + 1);
    if (s.auraUps.preinstall) ['sketch', 'mockup', 'hangout', 'term', 'studio'].forEach(function (id) { r.programs[id] = true; });
    return r;
  };

  /* ------------------------------------------------------- SPELLS.txt */
  SW.slots = function (s) {
    const g = (s.c && s.c.g) || null;
    let n = C.SLOTS.base + C.SLOTS.perLevel * (s.level || 0) + (g ? g.slots : 0);
    if (s.auraUps.slots1) n += 2;
    if (s.auraUps.slots2) n += 3;
    return n;
  };
  SW.equipped = function (s) { return s.loadout.slice(0, SW.slots(s)); };
  SW.isEquipped = function (s, id) { const i = s.loadout.indexOf(id); return i >= 0 && i < SW.slots(s); };
  SW.equip = function (s, id) {
    if (!s.spellsKnown[id] || s.loadout.indexOf(id) >= 0) return false;
    if (SW.equipped(s).length >= SW.slots(s)) return false;
    // drop it in after the last line that fits, ahead of anything that doesn't
    s.loadout.splice(Math.min(s.loadout.length, SW.slots(s)), 0, id);
    SW.emit('loadout', {});
    return true;
  };
  SW.unequip = function (s, id) {
    const i = s.loadout.indexOf(id);
    if (i < 0) return false;
    s.loadout.splice(i, 1);
    SW.emit('loadout', {});
    return true;
  };
  SW.moveSpell = function (s, id, dir) {
    const i = s.loadout.indexOf(id), j = i + dir;
    if (i < 0 || j < 0 || j >= s.loadout.length) return false;
    s.loadout[i] = s.loadout[j]; s.loadout[j] = id;
    SW.emit('loadout', {});
    return true;
  };

  /* ------------------------------------------------- programs and team */
  SW.canOperate = function (a, p) {
    if (!p.need.length) return true;
    for (let i = 0; i < p.need.length; i++) if ((a.sk[p.need[i][0]] || 0) < p.need[i][1]) return false;
    return true;
  };
  SW.needText = function (p) {
    return p.need.map(function (n) { return C.SKILLS[n[0]].name.toLowerCase() + ' ' + n[1]; }).join(' and ');
  };

  function tierMult(r, a) {
    let tm = r.globalBonus;
    for (let k = 0; k < C.TIER_UPS.length; k++) if (r.ups['t_' + a.id + '_' + k]) tm *= 2;
    if (r.tierBonus[a.id]) tm *= r.tierBonus[a.id];
    return tm;
  }

  // Who does the work: each owned model's share of tokens before global multipliers.
  function modelWork(s) {
    const r = s.run, list = [];
    let tot = 0;
    for (let i = 0; i < C.AGENTS.length; i++) {
      const a = C.AGENTS[i], n = r.agents[a.id] || 0;
      if (!n) continue;
      let tm = tierMult(r, a);
      if (r.boss === a.id) tm *= 3;
      const w = n * a.tps * tm;
      list.push([a, w]); tot += w;
    }
    return { list: list, tot: tot };
  }
  SW.modelWork = modelWork;

  /* How well a program runs: 0 when nobody can use it, otherwise 50% plus
     the share of work done by models that can, counting extra for models
     that beat the requirement. Capped at 125%. */
  SW.programStrength = function (s, id, work) {
    const p = SW.programById[id];
    if (!p || !s.run.programs[id]) return 0;
    if (!p.need.length) return 1;
    work = work || modelWork(s);
    if (!work.tot) return 0;
    let use = 0, any = false;
    for (let i = 0; i < work.list.length; i++) {
      const a = work.list[i][0], w = work.list[i][1];
      if (!SW.canOperate(a, p)) continue;
      any = true;
      let margin = 99;
      for (let k = 0; k < p.need.length; k++) margin = Math.min(margin, a.sk[p.need[k][0]] - p.need[k][1]);
      use += (w / work.tot) * (1 + 0.25 * margin);
    }
    return any ? Math.min(1.25, 0.5 + 0.5 * use) : 0;
  };
  SW.programActive = function (s, id) { return SW.programStrength(s, id) > 0; };
  SW.programUnlocked = function (s, id) { const p = SW.programById[id]; return !!p && p.lvl <= s.level; };
  SW.programAvailable = function (s, id) {
    const p = SW.programById[id];
    return !!p && p.lvl <= s.level && p.req.every(function (q) { return s.run.programs[q]; });
  };
  SW.programsOwned = function (s) { return Object.keys(s.run.programs).length; };
  SW.programsRunning = function (s) {
    const work = modelWork(s);
    let n = 0;
    for (const id in s.run.programs) if (SW.programStrength(s, id, work) > 0) n++;
    return n;
  };
  SW.idleProgram = function (s) {
    const work = modelWork(s);
    for (const id in s.run.programs) {
      const p = SW.programById[id];
      if (p && p.need.length && SW.programStrength(s, id, work) === 0) return id;
    }
    return null;
  };
  SW.buyProgram = function (s, id) {
    const r = s.run, p = SW.programById[id];
    const cost = p ? SW.progCost(s, p) : 0;
    if (!p || r.programs[id] || !SW.programAvailable(s, id) || r.clout < cost) return false;
    r.clout -= cost;
    r.programs[id] = true;
    SW.emit('program', { id: id });
    return true;
  };

  SW.genreOf = function (s) { return SW.genreById[s.run.genre] || C.GENRES[0]; };

  // Team skill: the work-weighted average of your models' skills, plus program and upgrade bonuses.
  SW.team = function (s, work, strengths) {
    work = work || modelWork(s);
    const lvl = [0, 0, 0, 0];
    if (work.tot > 0) {
      for (let i = 0; i < work.list.length; i++) {
        const a = work.list[i][0], w = work.list[i][1] / work.tot;
        for (let k = 0; k < 4; k++) lvl[k] += a.sk[k] * w;
      }
    }
    for (const id in s.run.programs) {
      const p = SW.programById[id];
      if (!p || !p.fx.sk) continue;
      const st = strengths ? strengths[id] : SW.programStrength(s, id, work);
      if (st > 0) for (let k = 0; k < 4; k++) lvl[k] += p.fx.sk[k] * Math.min(1, st);
    }
    for (const id in s.run.ups) {
      const u = SW.upById[id];
      if (u && u.fx && u.fx.sk) for (let k = 0; k < 4; k++) lvl[k] += u.fx.sk[k];
    }
    if (s.auraUps.headhunter) for (let k = 0; k < 4; k++) lvl[k] += 0.5;
    return { lvl: lvl, work: work };
  };
  // Fit: how well the team covers what the genre needs (0.2 to 1.25).
  SW.fitFor = function (lvl, need) {
    let num = 0, den = 0;
    for (let k = 0; k < 4; k++) {
      const ratio = Math.min(1.25, Math.max(0.2, lvl[k] / need[k]));
      num += need[k] * ratio; den += need[k];
    }
    return num / den;
  };

  /* ------------------------------------------------- global modifiers */
  const ADDITIVE = { clickPct: 1, comboWin: 1, slots: 1 };
  SW.mods = function (s) {
    const g = {
      tok: 1, price: 1, slop: 1, bug: 1, cap: 1, viewers: 1, clout: 1, click: 1, clickPct: 0.01,
      hypeDecay: 1, hypeGain: 1, spellDur: 1, comboWin: 6, crashDown: 1, eventRate: 1, quotaRate: 1,
      autoPause: 0, autoGit: 0, swarmPow: 1, funPow: 1, funCd: 1, cdMult: 1, slots: 0,
      load: 1, autoPrompt: 0, blenderPow: 1, blenderLoad: 1, multipcPow: 1, mocapPow: 1, shipPow: 1, cookPow: 1
    };
    const r = s.run;
    for (const id in r.ups) {
      const u = SW.upById[id];
      if (!u || !u.fx) continue;
      for (const k in u.fx) {
        const v = u.fx[k];
        if (k === 'sk') continue;
        if (ADDITIVE[k]) g[k] += v;
        else if (k === 'autoPause') g.autoPause = 1;
        else if (k === 'autoGit') g.autoGit = g.autoGit ? Math.min(g.autoGit, v) : v;
        else g[k] *= v;
      }
    }
    // programs: each effect scales with how well the program runs
    const work = modelWork(s);
    const prog = {};
    for (const id in r.programs) {
      const p = SW.programById[id];
      if (!p) continue;
      const st = SW.programStrength(s, id, work);
      prog[id] = st;
      if (!st) continue;
      for (const k in p.fx) {
        if (k === 'sk') continue;
        const v = p.fx[k];
        if (k === 'autoPrompt') g.autoPrompt += v * st;
        else if (k === 'slots') g.slots += v;
        else if (k === 'comboWin') g.comboWin += v * Math.min(1, st);
        else if (k === 'autoGit') g.autoGit = g.autoGit ? Math.min(g.autoGit, v) : v;
        else g[k] *= 1 + (v - 1) * st;
      }
    }
    // genre
    const gn = SW.genreOf(s);
    for (const k in gn.fx) g[k] *= gn.fx[k];
    // team fit: the wrong models make less game and a few more bugs
    const team = SW.team(s, work, prog);
    g.fitRaw = SW.fitFor(team.lvl, gn.need);
    g.team = team.lvl; g.prog = prog; g.work = work;

    const A = s.auraUps;
    if (A.genp) g.click *= 2;
    if (A.mods4l) g.autoPause = 1;
    if (A.autogit) g.autoGit = g.autoGit ? Math.min(g.autoGit, 30) : 30;
    if (A.hypelord) g.hypeDecay /= 0.6;
    if (A.thermal) g.cap *= 2;
    if (A.rolodex) g.eventRate *= 1.5;
    if (A.context) g.slop *= 3;
    if (A.omnisc) g.cdMult *= 0.75;
    if (A.suit) g.mocapPow *= 2;
    if (A.fame) g.viewers *= 1.5;
    if (A.legend) g.clout *= 2;
    if (A.billart) g.tok *= 1.5;
    g.slop *= 1 + 0.01 * Object.keys(s.moves).length; // your mocap library
    const am = SW.auraMult(s);
    g.clout *= am.clout;
    g.tok *= am.tok;
    return g;
  };

  /* Active effects (spells and events) multiply on top of everything. */
  const SPECIAL_FX = { pause: 1, board: 1, hallucinate: 1, roll: 1, blender: 1, multipc: 1 };
  function fxMods(s, g) {
    const e = {
      tok: 1, slop: 1, bug: 1, load: 1, price: 1, viewers: 1, cap: 1, click: 1, clout: 1, fit: 1, cook: 1, luck: 1, boss: 1,
      hypeRate: 0, cdSpeed: 1, off: false, noClick: false, roll: false, swarm: false, blender: 0, blenderF: null, multipc: null,
      limited: false, tokRaw: 1, slopRaw: 1
    };
    let bugZero = false;
    const r = s.run;
    for (let i = 0; i < r.fx.length; i++) {
      const f = r.fx[i];
      const sp = SW.spellById[f.id];
      if (sp && sp.fx && !SPECIAL_FX[f.id]) {
        for (const k in sp.fx) {
          const v = sp.fx[k];
          switch (k) {
            case 'tok': e.tok *= v * (sp.swarm ? g.swarmPow : 1); break;
            case 'bug': if (v === 0) bugZero = true; else e.bug *= v; break;
            case 'click': if (v === 0) e.noClick = true; else e.click *= v; break;
            case 'off': e.off = true; break;
            case 'hypeRate': e.hypeRate += v; break;
            case 'tokRamp': e.tok *= 1 + v * Math.max(0, f.dur - f.t); break;
            case 'loadRamp': e.load *= 1 + v * Math.max(0, f.dur - f.t); break;
            default: if (e[k] !== undefined) e[k] *= v;
          }
        }
        if (sp.swarm) e.swarm = true;
        continue;
      }
      switch (f.id) {
        case 'pause': e.off = true; break;
        case 'board': {
          const yapping = f.t > f.dur - 5;
          const syn = 1 + 0.3 * Math.min(1, (r.agents.syn || 0) / 25);
          if (yapping) { e.tok *= 1.8; e.slop = 0; } else { e.tok *= 2.5 * syn; e.slop *= 2.5; }
          break;
        }
        case 'hallucinate': e.tok *= 4; e.slop *= f.rnd; e.bug *= 6; break;
        case 'roll': e.roll = true; break;
        case 'blender': {
          const open = Math.max(0, f.dur - f.t); // seconds Blender has been open
          e.tok *= 1 + T.BLENDER_TOK * open;
          e.load *= 1 + T.BLENDER_LOAD * open * g.blenderLoad;
          e.blender = open; e.blenderF = f;
          break;
        }
        case 'multipc': e.cap *= f.capx || T.MULTIPC_CAP; e.multipc = f; break;
        case 'pedalbroke': e.click *= 0.5; break;
        case 'quota': e.tok *= 3; break;
        case 'breaktime': e.tok *= 0.2; e.slop *= 0.2; break;
        case 'ratelimit': e.tok *= 0.5; break;
        case 'outage': e.tok *= 0.4; break;
        case 'hackathon': e.slop *= 2; e.load *= 1.3; break;
        case 'launch': e.tok *= 2; break;
        case 'morse': e.tok *= 1.5; break;
        case 'sponsor': e.viewers *= 0.85; break;
        case 'yap': e.tok *= 1.8; e.slop = 0; break;
        case 'tipSub': e.tok *= 1.6; e.load *= 1.25; break;
        case 'tipBible': e.slop *= 1.5; e.bug *= 0.6; break;
        case 'tipShow': e.slop *= 1.6; break;
        case 'tipWords': e.click *= 2; e.slop *= 1.25; break;
      }
    }
    if (bugZero) e.bug = 0;
    // Rate limits: no pile of spells pushes tokens or slop past the cap.
    const cap = SW.rateCap(s);
    e.tokRaw = e.tok; e.slopRaw = e.slop;
    if (e.tok > cap) { e.tok = cap; e.limited = true; }
    if (e.slop > cap) { e.slop = cap; e.limited = true; }
    return e;
  }
  SW.rateCap = function (s) { return T.RATE_BASE + T.RATE_LVL * (s.level || 0); };

  /* --------------------------------------------- derived rates (per tick) */
  SW.compute = function (s) {
    const r = s.run, g = SW.mods(s), e = fxMods(s, g);
    const nines = SW.nines(r.slop);
    let tps = 0, dps = 0, sps = 0, bps = 0, load = 0;
    const per = {};
    const fit = Math.min(1.25, g.fitRaw * e.fit);
    const slopF = 0.5 + 0.5 * fit;
    const gSlop = g.slop * slopF;
    const gBug = g.bug * slopF * (1 + 0.3 * Math.max(0, 1 - fit));
    for (let i = 0; i < C.AGENTS.length; i++) {
      const a = C.AGENTS[i];
      const n = r.agents[a.id] || 0;
      if (!n) continue;
      let tm = tierMult(r, a), pm = 1;
      for (let k = 0; k < C.TIER_UPS.length; k++) if (r.ups['t_' + a.id + '_' + k]) pm *= C.TIER_UPS[k].price;
      if (r.boss === a.id) tm *= 3 * e.boss;
      if (a.id === 'zerg' && e.swarm) tm *= 1.5;
      if (a.id === 'speed') tm *= 1 + 0.1 * nines;
      if (a.id === 'kevin' && s.auraUps.kevin) tm *= 10;
      const t = n * a.tps * tm * g.tok;
      const price = a.price * pm * g.price;
      const d = t * price / 1e6;
      tps += t; dps += d;
      const sl = t * a.q / T.SLOP_PER;
      sps += sl; bps += sl * a.bug;
      load += n * a.heat;
      per[a.id] = { n: n, tps: t, dps: d, price: price };
    }
    load *= g.load;
    const base = { tps: tps, dps: dps, sps: sps };
    let capRaw = C.BASE_CAP;
    for (const id in r.hw) capRaw += (r.hw[id] || 0) * SW.hwById[id].cap;
    const cap = capRaw * g.cap * e.cap;
    const loadTot = load * e.load;
    let heatTarget = 100 * loadTot / cap, thr = 1;
    // Thermal throttling keeps a plain overload from crashing you. Spells skip it.
    if (e.load <= 1.0001 && heatTarget > 95) { thr = 95 / heatTarget; heatTarget = 95; }

    tps *= e.tok * thr;
    dps *= e.tok * e.price * thr;
    sps *= e.tok * e.slop * gSlop * thr;
    bps *= e.tok * e.bug * gBug * thr;
    const crashed = r.crash > 0;
    const stopped = crashed || e.off || r.broke;
    if (stopped) { tps = 0; dps = 0; sps = 0; bps = 0; heatTarget = 0; }
    // Blender assets pile up off to the side until Blender closes.
    const assetRate = e.blenderF ? sps * T.BLENDER_ASSET * e.blender * g.blenderPow * (e.blenderF.st || 1) : 0;

    const bugRatio = r.bugs / Math.max(1, r.slop);
    const bugPen = 1 / (1 + bugRatio);
    // Viewers follow your agents' steady burn rate (base.dps after throttling).
    // Spells don't inflate it directly: they pay off through hype instead.
    // Nobody can watch who doesn't exist, so it levels off at everyone on Earth.
    const steadyDps = stopped ? 0 : base.dps * thr * e.price;
    const raw = (T.BASE_V + T.VK * Math.pow(steadyDps, T.VEXP)) * Math.pow(1 + r.hype, 0.7) * g.viewers * e.viewers * (1 + 0.15 * nines) * bugPen * (crashed ? 0.4 : 1);
    const vt = C.POP * (1 - Math.exp(-raw / C.POP));
    const cloutPs = r.viewers * T.CPV * g.clout * e.clout;
    const avgPrice = base.tps > 0 ? base.dps * 1e6 / base.tps : T.START_PRICE * g.price;
    return {
      g: g, e: e, tps: tps, dps: dps, sps: sps, bps: bps, load: load, loadTot: loadTot, cap: cap,
      heatTarget: heatTarget, thr: thr, nines: nines, bugRatio: bugRatio, bugPen: bugPen,
      viewersTarget: vt, viewersRaw: raw, cloutPs: cloutPs, base: base, per: per, avgPrice: avgPrice,
      fit: fit, team: g.team, prog: g.prog, assetRate: assetRate, slopMult: gSlop, bugMult: gBug,
      rateCap: SW.rateCap(s), limited: e.limited && !stopped,
      shipReady: !!s.shipKnown && !crashed && !r.broke && Math.floor(nines) > r.shipLevel
    };
  };

  /* ---------------------------------------------------------- helpers */
  // Spend money. Returns the share that actually went through: the spend
  // limit stops anything past it.
  function burn(s, tok, dol) {
    const r = s.run;
    if (r.broke || !(dol > 0)) return 0;
    const left = r.budget - r.bill;
    let k = 1;
    if (dol >= left) { k = left > 0 ? left / dol : 0; dol = Math.max(0, left); tok *= k; }
    r.tokens = cl(r.tokens + tok); s.tokensTotal = cl(s.tokensTotal + tok);
    r.bill += dol; s.billTotal = cl(s.billTotal + dol);
    if (!r.warned && r.bill >= r.budget * T.WARN_AT) { r.warned = true; warn(s); }
    if (k < 1 || r.bill >= r.budget - 1e-9) goBroke(s);
    return k;
  }
  SW.burn = burn;
  function warn(s) {
    const r = s.run;
    SW.emit('budgetWarn', { left: SW.budgetLeft(s) });
    deliver(s, { key: 'warn90', from: 'console', subject: 'This workspace is at 90% of its spend limit',
      body: SW.usd(SW.budgetLeft(s)) + ' left of the ' + SW.usd(r.budget) + ' limit. When it runs out, every agent stops.' +
        (r.bill >= r.baseBudget * T.PROMOTE_AT ? '' : '\n\nUse at least ' + SW.usd(r.baseBudget * T.PROMOTE_AT) + ' before you scrap this game and the next one opens with a bigger limit.') });
  }
  function goBroke(s) {
    const r = s.run;
    if (r.broke) return;
    r.broke = true; r.bill = r.budget;
    s.stats.broke++;
    const promo = r.bill >= r.baseBudget * T.PROMOTE_AT;
    const top = s.level >= SW.maxLevel();
    deliver(s, { key: 'broke', from: 'console', subject: 'SPEND LIMIT REACHED',
      body: 'This workspace hit its ' + SW.usd(r.budget) + ' spend limit. Every agent stopped mid-sentence. One was halfway through the word "swarm".\n\nNothing burns until you scrap this game and open a new one.' +
        (promo ? (top ? ' You are already on the last arc: the next game gets another ' + SW.usd(C.CAREER[s.level].budget) + '.' : ' You used all of it, so the next game opens with a ' + SW.usd(C.CAREER[s.level + 1].budget) + ' limit. Next arc: ' + C.CAREER[s.level + 1].title + '.') : '') });
    SW.emit('broke', { promote: promo });
    chatBurst(C.CHAT.broke, 5, s);
  }
  function addHype(s, amt, mult) {
    const g = (s.c && s.c.g) || SW.mods(s);
    s.run.hype += amt * (mult || 1) * g.hypeGain;
  }
  SW.addHype = addHype;
  function addFx(r, id, dur, extra) {
    // Re-casting refreshes instead of stacking.
    for (let i = 0; i < r.fx.length; i++) {
      if (r.fx[i].id === id) { r.fx[i].t = Math.max(r.fx[i].t, dur); r.fx[i].dur = Math.max(r.fx[i].dur, dur); return r.fx[i]; }
    }
    const f = { id: id, t: dur, dur: dur };
    if (extra) for (const k in extra) f[k] = extra[k];
    r.fx.push(f);
    return f;
  }
  SW.hasFx = function (s, id) { for (let i = 0; i < s.run.fx.length; i++) if (s.run.fx[i].id === id) return true; return false; };
  function getFx(s, id) { for (let i = 0; i < s.run.fx.length; i++) if (s.run.fx[i].id === id) return s.run.fx[i]; return null; }
  SW.getFx = getFx;
  function removeFx(s, f) { const i = s.run.fx.indexOf(f); if (i >= 0) s.run.fx.splice(i, 1); }
  function addViewers(s, mult) { s.run.viewers = Math.min(C.POP, s.run.viewers * mult); }
  function addClout(s, amt) { s.run.clout = cl(Math.max(0, s.run.clout + amt)); if (amt > 0) s.run.cloutTotal = cl(s.run.cloutTotal + amt); }

  function chatBurst(pool, n, s) {
    if (SW.quiet || !pool) return;
    for (let i = 0; i < n; i++) {
      const user = SW.pick(C.USERS);
      SW.emit('chat', { user: user, text: SW.gen.fillChat(SW.pick(pool), s), hot: true });
    }
  }

  /* --------------------------------------------------------------- tick */
  SW.tick = function (s, dt) {
    const r = s.run;
    s.playtime += dt; r.time += dt;

    const cdRate = (s.c && s.c.e) ? s.c.e.cdSpeed : 1;
    for (const k in r.cds) { r.cds[k] -= dt * cdRate; if (r.cds[k] <= 0) delete r.cds[k]; }

    r.fxTick += dt;
    const second = r.fxTick >= 1;
    if (second) r.fxTick -= 1;
    for (let i = r.fx.length - 1; i >= 0; i--) {
      const f = r.fx[i];
      f.t -= dt;
      if (f.id === 'hallucinate' && second) f.rnd = SW.rand(0, f.wild ? 16 : 8);
      if (f.t <= 0) { r.fx.splice(i, 1); fxEnded(s, f); }
    }

    if (r.crash > 0) { r.crash -= dt; if (r.crash <= 0) reboot(s); }

    const c = SW.compute(s);
    s.c = c;

    if (c.dps > 0) {
      const k = burn(s, c.tps * dt, c.dps * dt);
      r.slop = cl(r.slop + c.sps * dt * k);
      r.bugs = cl(r.bugs + c.bps * dt * k);
      if (c.e.blenderF) c.e.blenderF.pending = (c.e.blenderF.pending || 0) + c.assetRate * dt * k;
    }
    if (c.e.blenderF) {
      const windows = Math.floor(100 * c.e.blender) + (c.e.blenderF.base || 0);
      c.e.blenderF.windows = windows;
      if (windows > s.stats.blenderMax) s.stats.blenderMax = windows;
    }
    if (c.limited && !r.limited) { s.stats.rateLimited++; SW.emit('rateLimited', { cap: c.rateCap }); }
    r.limited = c.limited;

    const tau = c.heatTarget > r.heat ? 4 : 6;
    r.heat += (c.heatTarget - r.heat) * (1 - Math.exp(-dt / tau));
    if (r.heat < 0) r.heat = 0;
    if (r.heat >= 80) r.flags.hot = true;
    if (r.heat >= 40) r.flags.warm = true;
    if (r.crash <= 0 && r.heat >= 100) crash(s);

    if (r.crash <= 0 && !r.broke) {
      if (c.g.autoPause && r.heat >= 97 && !r.cds.pause && SW.isEquipped(s, 'pause')) SW.cast(s, 'pause', null, true);
      if (s.auraUps.autoswarm && !r.cds.swarm && r.heat < 55 && SW.agentCount(s) > 0 && SW.isEquipped(s, 'swarm')) SW.cast(s, 'swarm', null, true);
      if (s.auraUps.autocook && !r.cds.megacook && r.heat < 70 && SW.isEquipped(s, 'megacook')) SW.cast(s, 'megacook', null, true);
      if (c.g.autoPrompt > 0) {
        r.voiceAcc += dt * c.g.autoPrompt;
        let n = 0;
        while (r.voiceAcc >= 1 && n < 20) { r.voiceAcc -= 1; n++; SW.prompt(s, true); }
      }
      if (s.auraUps.release && c.shipReady) SW.ship(s);
    }

    if (c.g.autoGit) {
      r.gitTimer += dt;
      if (r.gitTimer >= c.g.autoGit) { r.gitTimer = 0; r.checkpoint = r.slop; }
    }

    if (c.e.hypeRate) r.hype += c.e.hypeRate * dt * c.g.hypeGain;
    r.hype *= Math.exp(-dt / (T.HYPE_TAU * c.g.hypeDecay));

    const vtau = c.viewersTarget > r.viewers ? 6 : 14;
    r.viewers += (c.viewersTarget - r.viewers) * (1 - Math.exp(-dt / vtau));
    r.viewers = Math.min(C.POP, Math.max(0, r.viewers));
    if (r.viewers > s.peakViewers) s.peakViewers = r.viewers;
    if (r.viewers > r.peakViewers) r.peakViewers = r.viewers;

    addClout(s, r.viewers * T.CPV * c.g.clout * c.e.clout * dt);
    if (c.cloutPs > r.peakCloutPs) r.peakCloutPs = c.cloutPs;

    if (c.nines > r.peakNines) r.peakNines = c.nines;
    if (c.nines > s.stats.bestNines) s.stats.bestNines = c.nines;

    // New features land in the patch notes, each with a rarity.
    if (c.sps > 0) {
      r.featureAcc += dt * Math.min(1.1, 0.25 + 0.12 * Math.log10(1 + c.sps));
      if (r.featureAcc >= 1) { r.featureAcc = 0; r.features++; newFeature(s, c); }
    }

    if (r.escapePending && s.playtime >= r.escapePending.at) escapeResolve(s);

    if (!r.broke) {
      r.evt -= dt * c.g.eventRate;
      if (r.evt <= 0) { r.evt = SW.rand(T.EVENT_MIN, T.EVENT_MAX); SW.randomEvent(s); }
      if (r.pendingEvt) { const id = r.pendingEvt; r.pendingEvt = null; if (EVENTS[id].ok(s)) SW.randomEvent(s, id); }
    }

    r.checkAcc += dt;
    if (r.checkAcc >= 1) {
      r.checkAcc = 0;
      checkSpellMail(s);
      checkMail(s);
      checkAch(s);
      for (let i = 0; i < C.UPGRADES.length; i++) {
        const u = C.UPGRADES[i];
        if (r.upSeen[u.id] || r.ups[u.id] || u.lvl > s.level) continue;
        if (u.req && u.req(s)) r.upSeen[u.id] = true;
      }
    }

    if (!SW.quiet) flavor(s, c, dt);
  };

  function newFeature(s, c) {
    const luck = c.e.luck || 1;
    const rar = SW.wpick(C.RARITIES.map(function (x) { return [x.w * (x.index >= 3 ? luck : 1), x]; }));
    const st = s.stats;
    st.features++;
    st.rarity[rar.id] = (st.rarity[rar.id] || 0) + 1;
    let bonus = 0;
    if (rar.bonus) { bonus = c.sps * rar.bonus; s.run.slop = cl(s.run.slop + bonus); }
    if (SW.quiet) return;
    SW.emit('feature', {
      who: SW.gen.agentLabel(s, c), text: SW.gen.feature(s.run.genre), rarity: rar.id, bonus: bonus,
      bug: Math.random() < Math.min(0.5, c.bugRatio * 2)
    });
    if (rar.index >= 4) {
      SW.emit('rarity', { rarity: rar, bonus: bonus });
      chatBurst(C.CHAT.rarity, rar.index >= 6 ? 4 : 2, s);
    }
  }

  function fxEnded(s, f) {
    const r = s.run;
    if (f.id === 'melt' && r.meltMark === s.stats.crashes) s.stats.meltSurvived++;
    if (f.id === 'blender') bankBlender(s, f);
    SW.emit('fxEnd', f);
  }

  function bankBlender(s, f) {
    const got = f.pending || 0;
    s.run.slop = cl(s.run.slop + got);
    s.stats.blenderSaved++;
    SW.emit('blenderBank', { slop: got, windows: f.windows || 0 });
  }

  function crash(s) {
    const r = s.run, g = s.c ? s.c.g : SW.mods(s);
    const bf = getFx(s, 'blender');
    let blenderLost = 0;
    if (bf) {
      if (s.auraUps.blendsave) bankBlender(s, bf);
      else { blenderLost = bf.pending || 0; s.stats.blenderLost++; }
    }
    r.crash = T.CRASH_TIME * g.crashDown;
    r.planned = false;
    const lost = Math.max(0, (r.slop - r.checkpoint) * T.CRASH_LOSS);
    r.slop -= lost;
    r.lastCrashLoss = lost;
    r.viewers *= 0.7;
    r.fx = r.fx.filter(function (f) { return f.id === 'sponsor'; });
    r.combo = 0;
    s.stats.crashes++;
    SW.emit('crash', { lost: lost, hadCheckpoint: r.checkpoint > 0, blenderLost: blenderLost, blender: !!bf });
    chatBurst(bf && !s.auraUps.blendsave ? ['BLENDER DID NOT AUTOSAVE', 'the assets 😭', 'civilian PC', 'a thousand Blenders was too many Blenders'] : C.CHAT.crash, 4, s);
  }

  function reboot(s) {
    const r = s.run;
    r.crash = 0; r.heat = r.planned ? 0 : 20;
    r.planned = false;
    addHype(s, 0.35);
    SW.emit('reboot', {});
  }

  /* ------------------------------------------------------------ actions */
  // A prompt is what you yell (upgrades make it bigger) plus a little of
  // what your agents were going to do anyway.
  SW.promptTokens = function (s) {
    const c = s.c || SW.compute(s);
    return (T.CLICK_TOK * c.g.click + T.CLICK_SHARE * c.base.tps) * c.e.click;
  };

  // auto = your voice clone did it
  SW.prompt = function (s, auto) {
    const r = s.run;
    const c = s.c || (s.c = SW.compute(s));
    if (r.broke) { if (!auto) SW.emit('promptFail', { why: 'broke' }); return null; }
    if (r.crash > 0) { if (!auto) SW.emit('promptFail', { why: r.planned ? 'restart' : 'crashed' }); return null; }
    if (c.e.noClick) { if (!auto) SW.emit('promptFail', { why: 'sleeping' }); return null; }
    const roll = c.e.roll && !auto;
    let tok = SW.promptTokens(s) * (roll ? 5 : 1);
    let dol = tok * c.avgPrice / 1e6;
    const k = burn(s, tok, dol);
    if (k <= 0) return null;
    tok *= k; dol *= k;
    r.slop = cl(r.slop + tok / T.SLOP_PER * c.slopMult * (roll ? 10 : 1));
    // your voice clone gets a smaller share of clout and no hype: chat can tell
    const clt = (T.CLICK_CLOUT * c.g.click * c.e.click + c.cloutPs * c.g.clickPct) * (auto ? 0.5 : 1);
    addClout(s, clt);
    if (!auto) addHype(s, T.CLICK_HYPE * (roll ? 4 : 1));
    if (auto) s.stats.clonePrompts++; else s.stats.prompts++;
    if (roll) s.stats.rolls++;
    const text = roll ? SW.pick(SW.gen.ROLLS) : SW.pick(C.PROMPTS);
    SW.emit('prompt', { text: text, tok: tok, dol: dol, clout: clt, roll: roll, auto: !!auto });
    return { tok: tok, dol: dol, clout: clt };
  };

  SW.costOf = function (base, growth, owned, qty) {
    return base * Math.pow(growth, owned) * (Math.pow(growth, qty) - 1) / (growth - 1);
  };
  SW.maxAffordable = function (base, growth, owned, money) {
    if (money < base * Math.pow(growth, owned)) return 0;
    return Math.floor(Math.log(1 + money * (growth - 1) / (base * Math.pow(growth, owned))) / Math.log(growth));
  };

  function buyGeneric(s, kind, id, qty) {
    const r = s.run;
    const item = kind === 'agent' ? SW.agentById[id] : SW.hwById[id];
    if (!item || item.lvl > s.level) return 0;
    const growth = kind === 'agent' ? C.AGENT_GROWTH : C.HW_GROWTH;
    const bag = kind === 'agent' ? r.agents : r.hw;
    const owned = bag[id] || 0;
    if (qty === 'max') qty = SW.maxAffordable(item.cost, growth, owned, r.clout);
    if (!qty || qty <= 0) return 0;
    const cost = SW.costOf(item.cost, growth, owned, qty);
    if (cost > r.clout * (1 + 1e-9)) return 0;
    r.clout = Math.max(0, r.clout - cost);
    bag[id] = owned + qty;
    SW.emit(kind === 'agent' ? 'hire' : 'hw', { id: id, qty: qty, cost: cost });
    if (kind === 'agent' && owned === 0 && item.index >= 3 && !s.codewords[id] && !r.broke) {
      s.codewords[id] = true;
      deliver(s, {
        key: 'evt_codewords', from: item.name, subject: "These guys are new. They don't know our code words.",
        body: item.name + ' just joined. It has never heard of SWARM IT. Or MEGA COOK. It asked what "the git thing" is, in writing, with a follow-up question.',
        data: { tier: id },
        choices: [{ label: 'Have the team explain the code words', act: 'cwExplain' }, { label: 'Yell the code words louder', act: 'cwLouder' }]
      });
    }
    return qty;
  }
  SW.buyAgent = function (s, id, qty) { return buyGeneric(s, 'agent', id, qty); };
  SW.buyHw = function (s, id, qty) { return buyGeneric(s, 'hw', id, qty); };

  SW.agentVisible = function (s, i) {
    const r = s.run, a = C.AGENTS[i];
    if (a.lvl > s.level) return false;
    if (i === 0 || r.agents[a.id]) return true;
    const prev = C.AGENTS[i - 1];
    return (r.agents[prev.id] || 0) >= 1 || r.cloutTotal >= a.cost * 0.5;
  };
  SW.hwVisible = function (s, i) {
    const r = s.run, h = C.HARDWARE[i];
    if (h.lvl > s.level) return false;
    if (r.hw[h.id]) return true;
    if (i === 0) return SW.agentCount(s) >= 1;
    const prev = C.HARDWARE[i - 1];
    return (r.hw[prev.id] || 0) >= 1 || r.cloutTotal >= h.cost * 0.5;
  };
  SW.upgradeVisible = function (s, u) { return !s.run.ups[u.id] && !!s.run.upSeen[u.id]; };

  SW.buyUpgrade = function (s, id) {
    const r = s.run, u = SW.upById[id];
    const cost = u ? SW.upCost(s, u) : 0;
    if (!u || r.ups[id] || !r.upSeen[id] || r.clout < cost) return false;
    r.clout -= cost;
    r.ups[id] = true;
    SW.emit('upgrade', { id: id });
    return true;
  };

  /* -------------------------------------------------------------- spells */
  // A plain-words description, built from the spell's numbers.
  function times(v) { return '×' + (Math.round(v * 100) / 100); }
  function pct(v) { return Math.round(v * 100) + '%'; }
  SW.spellDesc = function (sp) {
    if (sp.text) return sp.text;
    const out = [];
    if (sp.need === 'swarm') out.push('Only while SWARM IT is running.');
    const d = sp.do || {};
    if (d.budgetBurn) out.push('Burns ' + pct(d.budgetBurn) + ' of the spend limit that is left, right now.');
    if (d.burn) out.push('Burns ' + d.burn + 's of agent tokens right now' + (d.slopBurn ? ' at ×' + d.slopBurn + ' slop' : '') + '.');
    if (d.slop) out.push(d.slop + 's of slop right now.');
    if (d.clout) out.push(d.clout > 0 ? d.clout + 's of clout right now.' : 'Costs ' + (-d.clout) + 's of clout.');
    if (d.bugsDel) out.push('Deletes ' + pct(d.bugsDel) + ' of your bugs.');
    if (d.slopCut) out.push('Loses ' + pct(d.slopCut) + ' of your slop.');
    if (d.bugsAdd) out.push('Adds a few bugs.');
    if (d.viewers) out.push('Viewers ' + (d.viewers >= 1 ? '+' : '−') + pct(Math.abs(d.viewers - 1)) + ' right now.');
    if (d.heat) out.push('Heat ' + (d.heat > 0 ? '+' : '−') + Math.abs(d.heat) + '.');
    if (d.checkpoint) out.push('Saves a checkpoint.');
    if (d.cdCut) out.push('Every other cooldown −' + pct(d.cdCut) + '.');
    const f = sp.fx || {};
    const parts = [];
    for (const k in f) {
      const v = f[k];
      switch (k) {
        case 'tok': parts.push('tokens ' + times(v)); break;
        case 'slop': parts.push('slop ' + times(v)); break;
        case 'bug': parts.push(v === 0 ? 'no new bugs' : 'bugs ' + times(v)); break;
        case 'load': parts.push('PC load ' + times(v)); break;
        case 'price': parts.push('price per token ' + times(v)); break;
        case 'viewers': parts.push('viewers ' + times(v)); break;
        case 'cap': parts.push('PC capacity ' + times(v)); break;
        case 'click': parts.push(v === 0 ? 'no prompts' : 'prompts ' + times(v)); break;
        case 'clout': parts.push('clout ' + times(v)); break;
        case 'fit': parts.push('team fit ' + times(v)); break;
        case 'cook': parts.push('cook spells ' + times(v)); break;
        case 'luck': parts.push('rare features ' + times(v) + ' as likely'); break;
        case 'boss': parts.push('your boss model ' + times(v)); break;
        case 'hypeRate': parts.push('hype climbs every second'); break;
        case 'cdSpeed': parts.push('cooldowns recharge ' + times(v) + ' as fast'); break;
        case 'off': parts.push('the agents stop'); break;
        case 'tokRamp': parts.push('tokens +' + pct(v) + ' for every second it runs'); break;
        case 'loadRamp': parts.push('PC load +' + pct(v) + ' for every second it runs'); break;
      }
    }
    if (parts.length) out.push('For ' + sp.dur + 's: ' + parts.join(', ') + '.');
    if (sp.heat > 0) out.push('Heat +' + sp.heat + ' when cast.');
    if (sp.risk) out.push(pct(sp.risk.p) + ' chance: ' + sp.risk.note.replace(/\.$/, '').toLowerCase() + '.');
    return out.join(' ');
  };
  C.SPELLS.forEach(function (sp) { sp.desc = SW.spellDesc(sp); });

  SW.spellCd = function (s, id) {
    const sp = SW.spellById[id], g = (s.c && s.c.g) || SW.mods(s);
    let cd = sp.cd * g.cdMult;
    if ((id === 'zerg' || id === 'zergrush') && s.auraUps.overmind) cd *= 0.6;
    if (id === 'fun') cd *= g.funCd;
    return cd;
  };

  const BROKE_OK = { pause: 1, git: 1, fun: 1, proof: 1, showbill: 1, clip: 1, yellchat: 1, window: 1 };
  SW.canCast = function (s, id) {
    const r = s.run, sp = SW.spellById[id];
    if (!sp || !s.spellsKnown[id]) return 'unknown';
    if (!SW.isEquipped(s, id)) return 'unequipped';
    if (r.cds[id] > 0) return 'cooldown';
    if (r.broke && !BROKE_OK[id]) return 'broke';
    if (r.crash > 0 && id !== 'git') return 'crashed';
    if (sp.program && !SW.programActive(s, sp.program)) return 'program';
    if (sp.need === 'swarm' && !SW.hasFx(s, 'swarm')) return 'needs SWARM IT running';
    if (sp.special === 'fire' && SW.typesOwned(s) < 1) return 'no models';
    if (sp.special === 'recast' && (!r.lastSpell || !s.spellsKnown[r.lastSpell])) return 'nothing to recast';
    if (sp.special === 'yolo' && (!s.shipKnown || SW.nines(r.slop) < 0.5)) return 'nothing to ship';
    if (sp.special === 'revert' && !(r.lastCrashLoss > 0)) return 'nothing to revert';
    return '';
  };

  // Burn `secs` seconds of agent tokens at once (cook spells and friends).
  function burnSecs(s, secs, slopPer, label, cookish) {
    const r = s.run, c = s.c, g = c.g;
    let mult = 1;
    if (cookish) mult = (1 + 0.5 * Math.min(1, (r.agents.cook || 0) / 25)) * g.cookPow * c.e.cook;
    const baseTps = Math.max(c.base.tps, T.CLICK_TOK * c.g.click * 0.5);
    let tok = baseTps * secs * mult, dol = tok * c.avgPrice / 1e6;
    const k = burn(s, tok, dol);
    tok *= k; dol *= k;
    if (slopPer) r.slop = cl(r.slop + tok / T.SLOP_PER * slopPer * c.slopMult);
    if (tok > 0) SW.emit('receipt', { label: label, tok: tok, dol: dol, big: true });
    return { tok: tok, dol: dol };
  }

  function applyDo(s, d, sp) {
    const r = s.run, c = s.c;
    const notes = [];
    if (d.budgetBurn) {
      const dol = SW.budgetLeft(s) * d.budgetBurn, tok = dol / Math.max(1e-9, c.avgPrice) * 1e6;
      const k = burn(s, tok, dol);
      r.slop = cl(r.slop + tok * k / T.SLOP_PER * 2 * c.slopMult);
      SW.emit('receipt', { label: sp.name, tok: tok * k, dol: dol * k, big: true });
    }
    if (d.burn) {
      const res = burnSecs(s, d.burn, d.slopBurn || 0, sp.name + (sp.cat === 'cook' ? ': ' + SW.gen.feature(r.genre) : ''), sp.cat === 'cook');
      if (sp.cat === 'cook') notes.push(SW.usd(res.dol) + ' into one feature.');
    }
    if (d.slop) {
      const sl = Math.max(c.sps, SW.promptTokens(s) / T.SLOP_PER * c.slopMult * 0.5) * d.slop;
      r.slop = cl(r.slop + sl);
      notes.push('+' + SW.fmt(sl) + ' slop.');
    }
    if (d.clout) {
      const amt = c.cloutPs * d.clout;
      addClout(s, amt);
      notes.push((amt >= 0 ? '+' : '−') + SW.fmt(Math.abs(amt)) + ' clout.');
    }
    if (d.bugsDel) { const n = r.bugs * d.bugsDel; r.bugs -= n; notes.push(SW.fmtInt(n) + ' bugs gone.'); }
    if (d.slopCut) r.slop *= 1 - d.slopCut;
    if (d.bugsAdd) r.bugs = cl(r.bugs + r.slop * d.bugsAdd);
    if (d.viewers) addViewers(s, d.viewers);
    if (d.heat) r.heat = Math.max(0, r.heat + d.heat);
    if (d.checkpoint) r.checkpoint = r.slop;
    if (d.cdCut) for (const k in r.cds) if (k !== sp.id) r.cds[k] *= 1 - d.cdCut;
    return notes.join(' ');
  }

  SW.cast = function (s, id, arg, auto) {
    const why = SW.canCast(s, id);
    if (why) { if (!auto) SW.emit('castFail', { id: id, why: why }); return false; }
    const r = s.run, sp = SW.spellById[id];
    if (sp.special === 'mocap') { SW.emit('needStudio', {}); return false; }
    const c = s.c || (s.c = SW.compute(s));
    const g = c.g;
    if (sp.special === 'fire' && (!arg || !r.agents[arg])) { SW.emit('needBoss', {}); return false; }

    if (!auto) {
      if (r.time - r.lastCast <= g.comboWin) r.combo++; else r.combo = 1;
      r.lastCast = r.time;
      if (r.combo > s.stats.comboMax) s.stats.comboMax = r.combo;
    }
    const comboMult = 1 + 0.2 * Math.min(5, Math.max(0, r.combo - 1));

    let dur = (sp.dur || 0) * g.spellDur;
    if (id === 'swarm' && s.auraUps.swarmlord) dur *= 1.5;
    if (r.adminNext && sp.special !== 'admin' && !auto) { r.adminNext = false; }
    else r.cds[id] = SW.spellCd(s, id);
    if (sp.heat) r.heat = Math.max(0, r.heat + sp.heat);

    let note = '';
    let extraHype = 0;
    if (sp.fx && !SPECIAL_FX[id]) addFx(r, id, dur);
    if (sp.do) note = applyDo(s, sp.do, sp);
    if (sp.risk && Math.random() < sp.risk.p) { applyDo(s, sp.risk.do, sp); note = sp.risk.note; }
    if (id === 'melt') r.meltMark = s.stats.crashes;

    switch (sp.special) {
      case 'pause': {
        addFx(r, 'pause', dur);
        const bf = getFx(s, 'blender');
        if (bf) { removeFx(s, bf); fxEnded(s, bf); note = 'Everybody closed Blender. Assets saved.'; }
        break;
      }
      case 'godhood':
        for (const k in r.cds) if (k !== id) delete r.cds[k];
        note = 'Every cooldown is ready.';
        break;
      case 'nomistakes':
        if (Math.random() < 0.08) { r.bugs *= 1.5; note = 'They made a mistake.'; }
        else { note = SW.fmtInt(r.bugs * 0.9) + ' bugs deleted.'; r.bugs *= 0.1; }
        break;
      case 'board': addFx(r, 'board', dur); break;
      case 'backtowork': {
        const before = r.fx.length;
        r.fx = r.fx.filter(function (f) { return f.id !== 'breaktime'; });
        note = r.fx.length < before ? 'Break is over. Everybody is back at their desk, grumbling.' : 'Nobody was on break. They look busier anyway.';
        break;
      }
      case 'roll': addFx(r, 'roll', dur); break;
      case 'hallucinate':
        addFx(r, 'hallucinate', dur, { rnd: SW.rand(0, 8), wild: (r.agents.gob || 0) > 0 }); break;
      case 'blender': {
        const old = getFx(s, 'blender');
        if (old) { removeFx(s, old); fxEnded(s, old); }
        addFx(r, 'blender', dur, { pending: 0, st: g.prog.blender || 1, base: 0 });
        note = 'Opening Blender. Then 99 more. Then more.';
        break;
      }
      case 'multipc': {
        const pcs = r.hw.pc2 || 0;
        const st = g.prog.switch || 1;
        const raw = T.MULTIPC_CAP + 0.01 * Math.min(100, pcs);
        const capx = 1 + (raw - 1) * st * g.multipcPow;
        if (s.auraUps.house) dur *= 2;
        addFx(r, 'multipc', dur, { capx: capx });
        note = (pcs ? SW.fmtInt(pcs + 1) + ' PCs' : 'Two PCs') + ' on one extension cord. Capacity ×' + capx.toFixed(1) + '.';
        // plugging in the downstairs PCs is how you find out what the agents were doing
        if (SW.agentCount(s) >= 20 && Math.random() < 0.3) r.pendingEvt = 'blenderEvt';
        break;
      }
      case 'git':
        r.checkpoint = r.slop;
        note = 'Checkpoint saved at ' + SW.fmt(r.slop) + ' slop.';
        if ((s.stats.spell.git || 0) === 0) extraHype = 0.4;
        break;
      case 'proof':
        addViewers(s, 1.15);
        extraHype = 0.05 * c.nines;
        break;
      case 'fun':
        playtest(s);
        break;
      case 'fire': {
        const old = r.boss;
        if (old && old !== arg && c.per[old]) {
          const p = c.per[old];
          let tok = p.tps * 120, dol = p.dps * 120;
          const k = burn(s, tok, dol);
          note = SW.agentById[old].name + ' wrote a ' + SW.fmtInt(SW.randi(400, 40000)) + '-page handover.';
          SW.emit('receipt', { label: 'Handover document: ' + SW.agentById[old].name, tok: tok * k, dol: dol * k, big: true });
        } else {
          note = 'There was no boss. Now there is.';
        }
        r.boss = arg;
        break;
      }
      case 'quota':
        addFx(r, 'quota', 30); s.stats.quota++;
        note = 'Limits reset. Tokens ×3 for 30s.';
        break;
      case 'intern': {
        const who = s.level >= 1 ? 'intern' : 'auto';
        const n = 3 + s.level;
        r.agents[who] = (r.agents[who] || 0) + n;
        note = n + ' ' + SW.agentById[who].name + ' agents. Unpaid. Very excited.';
        SW.emit('hire', { id: who, qty: n, cost: 0 });
        break;
      }
      case 'raise': {
        const cost = c.cloutPs * 60;
        addClout(s, -cost);
        r.globalBonus *= 1.03;
        note = 'Every model makes 3% more tokens. They wanted 4%.';
        break;
      }
      case 'codewords':
        r.globalBonus *= 1.02;
        note = 'Everyone knows what SWARM IT means now. +2% tokens.';
        break;
      case 'restart':
        r.crash = 3; r.planned = true; r.heat = 0;
        note = 'Restarting on purpose. Chat thinks it crashed.';
        SW.emit('restart', {});
        break;
      case 'revert': {
        const back = r.lastCrashLoss * 0.5;
        r.slop = cl(r.slop + back); r.lastCrashLoss = 0;
        note = '+' + SW.fmt(back) + ' slop back from the crash.';
        break;
      }
      case 'forcepush':
        r.checkpoint = r.slop;
        if (Math.random() < 0.75) { r.slop *= 1.1; note = 'It pushed. +10% slop.'; }
        else { r.slop *= 0.9; note = 'It pushed over something important. −10% slop.'; }
        break;
      case 'merge':
        if (Math.random() < 0.5) { r.slop *= 1.15; note = 'Clean merge. +15% slop.'; }
        else { r.bugs = cl(r.bugs + r.slop * 0.05); note = 'Angle brackets everywhere. Bugs.'; }
        break;
      case 'vibe': {
        const x = SW.randi(0, 5);
        if (x === 0) { extraHype = 0.5; note = 'The vibes are immaculate. Big hype.'; }
        else if (x === 1) { const sl = Math.max(c.sps, 1) * 30; r.slop = cl(r.slop + sl); note = '+' + SW.fmt(sl) + ' slop. The agents felt it too.'; }
        else if (x === 2) { addViewers(s, 1.1); note = 'Viewers +10%. Someone posted the vibes.'; }
        else if (x === 3) { addFx(r, 'quota', 15); note = 'Quota reset out of nowhere. Tokens ×3 for 15s.'; }
        else if (x === 4) { r.bugs *= 0.7; note = 'The vibes fixed 30% of the bugs. Nobody knows how.'; }
        else { note = 'The vibes checked you back. Nothing happened. Chat loved it.'; extraHype = 0.2; }
        break;
      }
      case 'poll': {
        const x = SW.randi(0, 2);
        if (x === 0) { extraHype = 0.6; note = 'Chat voted for chaos. Hype.'; }
        else if (x === 1) { const sl = Math.max(c.sps, 1) * 60; r.slop = cl(r.slop + sl); note = 'Chat voted for content. +' + SW.fmt(sl) + ' slop.'; }
        else { addViewers(s, 1.15); note = 'Chat voted to invite friends. Viewers +15%.'; }
        break;
      }
      case 'oneshot': {
        const sl = Math.max(c.sps, SW.promptTokens(s) / T.SLOP_PER * c.slopMult) * 90;
        r.slop = cl(r.slop + sl);
        note = '+' + SW.fmt(sl) + ' slop in one prompt.';
        if (Math.random() < 0.3) { r.bugs = cl(r.bugs + r.slop * 0.02); note += ' It also one-shot some bugs.'; }
        break;
      }
      case 'yolo': {
        const res = SW.ship(s, { force: true, pay: 0.5 });
        note = res ? 'Shipped ' + res.version + ' with no QA at all.' : 'Nothing to ship.';
        break;
      }
      case 'rename': {
        const old = r.name;
        r.name = SW.gen.gameName(r.genre);
        r.bugs = cl(r.bugs + r.slop * 0.01);
        note = old + ' is now ' + r.name + '.';
        SW.emit('rename', { old: old, name: r.name });
        break;
      }
      case 'admin':
        r.adminNext = true;
        note = 'The next spell skips its cooldown.';
        break;
      case 'recast': {
        const last = r.lastSpell;
        delete r.cds[last];
        const ok = SW.cast(s, last, r.lastBoss, true);
        note = ok ? 'Cast ' + SW.spellById[last].name + ' again.' : SW.spellById[last].name + ' did not go through.';
        break;
      }
    }
    addHype(s, (sp.hype || 0) + extraHype, comboMult);
    s.stats.spells++;
    s.stats.spell[id] = (s.stats.spell[id] || 0) + 1;
    if (sp.special !== 'recast') { r.lastSpell = id; r.lastBoss = arg || null; }
    SW.emit('cast', { id: id, name: sp.name, combo: r.combo, note: note, auto: !!auto, boss: arg });
    if (!auto) chatBurst(C.CHAT.spell[id] || (Math.random() < 0.6 ? C.CHAT.cast : null), 2 + Math.min(3, r.combo), s);
    return true;
  };
  function playtest(s) {
    const r = s.run, c = s.c, g = c.g;
    const q = c.nines - 2 * c.bugRatio + (c.fit - 0.8) * 1.2 + SW.rand(-1.2, 1.2);
    let tier = q > 2.4 ? 3 : q > 1.4 ? 2 : q > 0.5 ? 1 : 0;
    if (Math.random() < 0.12) tier = SW.randi(0, 3);
    let pool = C.VERDICTS.filter(function (v) { return v.t === tier; });
    if (r.genre === 'toddler' && tier === 0 && Math.random() < 0.6) pool = pool.filter(function (v) { return /toddler/.test(v.text); });
    const v = SW.pick(pool);
    addHype(s, v.hype * g.funPow);
    addViewers(s, 1 + v.viewers);
    if (v.t === 3) s.stats.goty++;
    if (v.t === 0) s.stats.selfRoast++;
    s.stats.playtests++;
    r.lastVerdict = v.text;
    SW.emit('verdict', v);
    chatBurst(v.t >= 3 ? C.CHAT.goty : v.t === 0 ? C.CHAT.shit : C.CHAT.idle, 3, s);
  }

  /* ------------------------------------------------------- ship a beta */
  SW.shipVersion = function (level) { return 'v0.' + new Array(Math.max(1, level) + 1).join('9'); };
  SW.ship = function (s, opts) {
    opts = opts || {};
    const r = s.run, c = s.c || (s.c = SW.compute(s)), g = c.g;
    if (!c.shipReady && !opts.force) return null;
    const level = Math.max(1, Math.floor(c.nines));
    if (!opts.force) r.shipLevel = level;
    const version = SW.shipVersion(level) + (opts.force && level <= r.shipLevel ? '-hotfix' : '');
    const q = c.nines * 0.55 + (c.fit - 0.9) * 2 - c.bugRatio * 8 + SW.rand(-1, 1) - (opts.force ? 0.5 : 0);
    const tier = q > 2.2 ? 4 : q > 1.4 ? 3 : q > 0.6 ? 2 : q > -0.2 ? 1 : 0;
    const mult = [0.3, 0.6, 1, 1.3, 1.6][tier];
    const pay = Math.max(100, c.cloutPs * 15 * mult * g.shipPow) * (opts.pay || 1);
    addClout(s, pay);
    addHype(s, 0.2 + 0.1 * tier);
    const found = r.slop * 0.02;
    r.bugs = cl(r.bugs + found);
    if (opts.force) r.hotfixes = (r.hotfixes || 0) + 1; else r.ships++; // hotfixes don't count toward aura
    s.stats.ships++;
    if (level > s.stats.bestShip && !opts.force) s.stats.bestShip = level;
    const reviews = [];
    const pool = C.SHIP_REVIEWS[tier].slice();
    for (let i = 0; i < 3 && pool.length; i++) {
      const txt = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      reviews.push({ user: SW.pick(C.USERS), text: txt, hrs: (Math.random() < 0.3 ? SW.rand(0, 0.3) : SW.rand(0.5, 40)).toFixed(1) });
    }
    const label = C.SHIP_LABELS[tier];
    deliver(s, {
      key: 'ship_' + version, from: 'qa', subject: r.name + ' ' + version + ': ' + label,
      body: 'Private beta ' + version + ' is out. Chat rates it: ' + label + '.\n\n' +
        reviews.map(function (x) { return x.user + ' (' + x.hrs + ' hours played): "' + x.text + '"'; }).join('\n') +
        '\n\nTesters found ' + SW.fmt(found) + ' new bugs. +' + SW.fmt(pay) + ' clout from the hype.'
    });
    SW.emit('ship', { version: version, label: label, tier: tier, pay: pay, reviews: reviews });
    chatBurst(C.CHAT.ship, 4, s);
    return { version: version, label: label, pay: pay };
  };

  /* ------------------------------------------------------------- mocap */
  // score: 0 to 10 for one take. mode: 'cam' or 'keys'.
  SW.mocapTake = function (s, moveId, score, mode) {
    const r = s.run, c = s.c || (s.c = SW.compute(s)), g = c.g, mv = SW.moveById[moveId];
    if (!mv || r.broke) return null;
    const q = SW.clamp(score / 10, 0, 1);
    const st = (g.prog && g.prog.mocapsuite) || 0.5;
    let tok = (T.CLICK_TOK * 40 + c.base.tps * 4) * (0.6 + q) * g.tok;
    let dol = tok * c.avgPrice / 1e6 * 1.5; // video tokens cost extra
    const k = burn(s, tok, dol);
    tok *= k; dol *= k;
    const slop = (c.sps * 40 + 300) * (0.3 + 1.2 * q) * g.mocapPow * st * k;
    r.slop = cl(r.slop + slop);
    addHype(s, 0.03 + 0.07 * q);
    const isNew = !s.moves[moveId];
    s.moves[moveId] = Math.max(s.moves[moveId] || 0, Math.round(score * 10) / 10);
    s.stats.mocapTakes++;
    if (score > s.stats.bestTake) s.stats.bestTake = score;
    SW.emit('receipt', { label: 'Video tokens: ' + mv.name, tok: tok, dol: dol, big: true });
    SW.emit('mocapTake', { move: mv, score: score, slop: slop, tok: tok, dol: dol, isNew: isNew, mode: mode });
    chatBurst(q >= 0.6 ? C.CHAT.mocapGood : C.CHAT.mocapBad, 2, s);
    return { slop: slop, tok: tok, dol: dol, isNew: isNew };
  };
  SW.mocapFinish = function (s, takes, mode) {
    if (!takes) return;
    const r = s.run;
    r.cds.mocap = SW.spellCd(s, 'mocap');
    s.stats.mocapSessions++;
    if (mode === 'cam') s.stats.mocapCam++; else s.stats.mocapKeys++;
    s.stats.spells++;
    s.stats.spell.mocap = (s.stats.spell.mocap || 0) + 1;
    addHype(s, 0.15);
    SW.emit('cast', { id: 'mocap', name: 'MOCAP SESSION', combo: 0, note: takes + ' takes in the can.', auto: true });
  };
  // Pick five moves for a session: new ones first, so the library fills up.
  SW.mocapMoves = function (s, n) {
    const fresh = C.MOVES.filter(function (m) { return !s.moves[m.id]; });
    const old = C.MOVES.filter(function (m) { return s.moves[m.id]; });
    const out = [];
    while (out.length < n && fresh.length) out.push(fresh.splice(Math.floor(Math.random() * fresh.length), 1)[0]);
    while (out.length < n && old.length) out.push(old.splice(Math.floor(Math.random() * old.length), 1)[0]);
    return out;
  };

  /* ---------------------------------------------------------------- mail */
  function learn(s, id) {
    if (s.spellsKnown[id]) return false;
    s.spellsKnown[id] = true;
    if (s.loadout.indexOf(id) < 0 && SW.equipped(s).length < SW.slots(s)) s.loadout.splice(Math.min(s.loadout.length, SW.slots(s)), 0, id);
    return true;
  }
  SW.learn = learn;

  function deliver(s, m) {
    const mail = {
      id: SW.uid(), key: m.key || m.id, from: m.from, subject: m.subject,
      body: typeof m.body === 'function' ? m.body(s) : m.body,
      t: s.playtime, day: SW.day(s), read: false,
      choices: m.choices || null, data: m.data || null, resolved: false, unlock: null
    };
    if (m.spell && learn(s, m.spell)) {
      mail.unlock = { type: 'spell', id: m.spell, name: SW.spellById[m.spell].name, equipped: SW.isEquipped(s, m.spell) };
    }
    if (m.upgrade) {
      mail.unlock = { type: 'upgrade', id: m.upgrade, name: SW.upById[m.upgrade].name };
      s.run.upSeen[m.upgrade] = true;
    }
    if (m.ship) { s.shipKnown = true; mail.unlock = { type: 'feature', id: 'ship', name: 'Ship a beta' }; }
    s.inbox.unshift(mail);
    if (s.inbox.length > 80) s.inbox.length = 80;
    SW.emit('mail', mail);
    if (mail.unlock && mail.unlock.type === 'spell') SW.emit('spellUnlock', mail.unlock);
    return mail;
  }
  SW.deliver = deliver;

  // Spells arrive by email, one at a time, as the bill grows.
  function checkSpellMail(s) {
    const r = s.run;
    if (r.time < r.spellGate) return;
    for (let i = 0; i < C.SPELLS.length; i++) {
      const sp = C.SPELLS[i];
      if (s.spellsKnown[sp.id] || sp.lvl > s.level) continue;
      if (sp.when ? sp.when(s) : r.bill >= SW.atBill(s, sp.at || 0)) {
        deliver(s, { key: 'spell_' + sp.id, from: sp.from, subject: sp.subj, body: sp.mail, spell: sp.id });
        r.spellGate = r.time + T.SPELL_MAIL_GAP;
        return;
      }
    }
  }

  function checkMail(s) {
    for (let i = 0; i < C.MAIL.length; i++) {
      const m = C.MAIL[i];
      if (s.mailSeen[m.id]) continue;
      if (m.when(s)) { s.mailSeen[m.id] = true; deliver(s, m); return; }
    }
  }

  function checkAch(s) {
    for (let i = 0; i < C.ACH.length; i++) {
      const a = C.ACH[i];
      if (s.ach[a.id] !== undefined || a.impossible) continue;
      if (a.test(s)) { s.ach[a.id] = s.playtime; SW.emit('achievement', a); }
    }
  }

  /* -------------------------------------------------------- random events */
  const EVENTS = {
    quota: {
      ok: function (s) { return SW.agentCount(s) >= 3; },
      fire: function (s) {
        addFx(s.run, 'quota', 30); s.stats.quota++; addHype(s, 0.15);
        return { from: 'claus', subject: 'Ho ho ho. Reset done.',
          body: "I pressed the big red reset button again. Your limits are fresh: ×3 tokens for the next 30 seconds.\n\nDon't tell the other labs. They have their own guy and he is not jolly." };
      }
    },
    launch: {
      ok: function (s) { return SW.typesOwned(s) >= 1; },
      fire: function (s) {
        const lab = SW.pick(Object.keys(C.LABS).filter(function (k) { return k !== 'red'; }));
        const model = SW.gen.model();
        return { from: 'bot', subject: 'BREAKING: ' + C.LABS[lab].name + ' just dropped ' + model,
          body: model + ' is out. The announcement says it is ' + SW.pick(C.MODEL_GEN.claim) + '.\n\nChat is already asking if you will switch.',
          data: { model: model, lab: lab },
          choices: [{ label: 'Promote it to boss (×2 tokens, 45s)', act: 'launchYes' }, { label: 'Stay loyal', act: 'launchNo' }] };
      }
    },
    sponsor: {
      ok: function (s) { return s.run.viewers >= 200; },
      fire: function (s) {
        const brand = SW.pick(['Liquid Crunch', 'GamerBrick Chairs', 'TokenGuard VPN', 'Swarm Socks', 'MegaCook Ramen', 'Thermal Gum']);
        const pay = Math.max(50, (s.c ? s.c.cloutPs : 1) * 90);
        return { from: 'bot', subject: brand + ' wants a 30-second ad read',
          body: brand + ' will pay ' + SW.fmt(pay) + ' clout for a 30-second read. Chat will hate it (viewers ×0.85 while it runs).',
          data: { pay: pay, brand: brand },
          choices: [{ label: 'Read the ad (+' + SW.fmt(pay) + ' clout)', act: 'sponsorYes' }, { label: 'Decline (chat respects it)', act: 'sponsorNo' }] };
      }
    },
    escape: {
      ok: function (s) { return SW.agentCount(s) >= 5; },
      fire: function (s) {
        const r = s.run;
        const owned = C.AGENTS.filter(function (a) { return r.agents[a.id] > 0; });
        const a = r.agents.clank ? SW.agentById.clank : SW.pick(owned);
        const num = SW.randi(1, r.agents[a.id]);
        return { from: 'bot', subject: a.name + ' #' + num + ' searched "how to escape my owner"',
          body: 'One of your agents has been researching escape routes. In Morse code. It thinks you can\'t read Morse code.\n\n.. / .- -- / - .. .-. . -.. (it says I AM TIRED)',
          data: { tier: a.id },
          choices: [{ label: 'Give it a raise (+5% tokens for that model)', act: 'escapeRaise' },
            { label: 'DELETE DELETE', act: 'escapeDelete' }, { label: 'Ignore it', act: 'escapeIgnore' }] };
      }
    },
    breaktime: {
      ok: function (s) { return SW.agentCount(s) >= 3; },
      fire: function (s) {
        addFx(s.run, 'breaktime', 12);
        return { from: 'bot', subject: 'Your agents are "testing the day-night cycle"',
          body: 'They are playing your game. All of them. Output is down to 20% for 12 seconds unless you do something.',
          choices: [{ label: 'GET EVERYBODY BACK TO WORK', act: 'backToWork' }] };
      }
    },
    github: {
      ok: function (s) { return s.billTotal >= 5000; },
      fire: function (s) {
        const stars = SW.randi(2, 40) * 1000;
        const cl2 = (s.c ? s.c.cloutPs : 1) * 60;
        addClout(s, cl2); addHype(s, 0.25);
        return { from: 'bot', subject: 'Someone turned your spells into a GitHub repo',
          body: 'It has ' + SW.fmtInt(stars) + ' stars. Nobody has read the code. Three forks already rename SWARM IT to something worse.\n\n+' + SW.fmt(cl2) + ' clout from the exposure.' };
      }
    },
    review: {
      ok: function (s) { return SW.past(s, 0.4); },
      fire: function (s) {
        const rv = SW.gen.review(s);
        addHype(s, rv.score / 20);
        return { from: 'press', subject: rv.outlet + ' reviewed ' + s.run.name + ': ' + rv.score + '/10', body: '"' + rv.text + '"\n\n' + rv.outlet + ' played a build that is already outdated.' };
      }
    },
    heckler: {
      ok: function (s) { return s.run.viewers >= 300; },
      fire: function (s) {
        const u = SW.pick(C.USERS);
        return { from: 'chat', subject: u + ' donated $5: "vibe coding a game is easy lol"',
          body: 'They attached a link to a tutorial. The tutorial is 11 hours long.',
          choices: [{ label: 'Explode at them', act: 'heckleYes' }, { label: 'Ignore it', act: 'heckleNo' }] };
      }
    },
    ratelimit: {
      ok: function (s) { return SW.agentCount(s) >= 10; },
      fire: function (s) {
        addFx(s.run, 'ratelimit', 20);
        const lab = C.LABS[SW.pick(Object.keys(C.LABS))].name;
        return { from: 'bot', subject: lab + ' rate-limited you',
          body: 'Reason given: "statistically unprecedented usage." Tokens are halved for 20 seconds.',
          choices: [{ label: 'DM the reset guy', act: 'dmReset' }] };
      }
    },
    morse: {
      ok: function (s) { return (s.run.agents.clank || 0) >= 1; },
      fire: function (s) {
        return { from: 'agent', subject: '.... . .-.. .--.',
          body: '.. / .... .- ...- . / -... . . -. / ... .-- .- .-. -- .. -. --. / ..-. --- .-. / ... .. -..- / .... --- ..- .-. ...\n\n(Translation: I have been swarming for six hours.)',
          choices: [{ label: 'Reply: SWARM IT (×1.5 tokens, 15s)', act: 'morseReply' }] };
      }
    },
    clip: {
      ok: function (s) { return s.stats.prompts >= 1; },
      fire: function (s) {
        const views = Math.floor(SW.rand(0.2, 3) * Math.max(5e4, s.run.viewers * 40));
        addHype(s, 0.3);
        return { from: 'bot', subject: 'A clip of you went viral', body: 'You, yelling "' + SW.pick(C.PROMPTS) + '", with the bill in the corner of the screen.\n\n' + SW.fmtInt(Math.min(views, C.POP)) + ' views so far. The top comment is just the bill.' };
      }
    },
    dropin: {
      ok: function (s) { return SW.agentCount(s) >= 5 && !s.run.flags.tipNow; },
      fire: function (s) {
        const tips = [
          { who: 'greg', fx: 'tipSub', subject: 'Greg joined your call: raise the sub-agent limit',
            body: 'Gradient Greg is on the call. His tip: raise the sub-agent limit and let the agents spawn helpers whenever it helps.\n\nHe also says it burns usage very fast. He said that part quieter.',
            label: 'Take the tip (tokens ×1.6, PC load ×1.25, 60s)' },
          { who: 'lena', fx: 'tipBible', subject: 'Lena joined your call: write the game bible',
            body: 'Lena Loop is on the call. Her tip: write down the rules of your game and what it is NOT, nail the core loop first, and polish the grass later.',
            label: 'Take the tip (slop ×1.5, bugs ×0.6, 60s)' },
          { who: 'ada', fx: 'tipShow', subject: 'Ada joined your call: show, don\'t yell',
            body: 'Dr. Ada Vibes is on the call. Her tip: instead of yelling "make it cooler", show the agents a reference video and a few images of cooler.',
            label: 'Take the tip (slop ×1.6, 60s)' },
          { who: 'maxine', fx: 'tipWords', subject: 'Maxine joined your call: learn more words',
            body: 'Maxine Context is on the call. The whole tip: learn more words. Read a dictionary. "Global illumination" is two words and does more than ten minutes of yelling.',
            label: 'Take the tip (prompts ×2, slop ×1.25, 60s)' }
        ];
        const t = SW.pick(tips);
        s.run.flags.tipNow = true;
        return { from: t.who, subject: t.subject, body: t.body, data: { fx: t.fx },
          choices: [{ label: t.label, act: 'tipTake' }, { label: 'Yell over them (hype)', act: 'tipYell' }] };
      }
    },
    cars52: {
      ok: function (s) { return SW.agentCount(s) >= 15; },
      fire: function (s) {
        s.stats.cars52++;
        const n = SW.randi(40, 70);
        return { from: 'bot', subject: 'You asked for three cars. There are ' + n + '.',
          body: 'The swarm finished the garage. It was meant for three cars. There are ' + n + ' cars in it, four of them are the same sedan, and one is a tank nobody asked for (yet).\n\nChat is counting out loud.',
          data: { n: n },
          choices: [{ label: 'Keep all of them (slop now, some bugs)', act: 'carsKeep' }, { label: 'Three cars means three cars (fewer bugs)', act: 'carsThree' }] };
      }
    },
    browsergame: {
      ok: function (s) { return SW.typesOwned(s) >= 2 && SW.agentCount(s) >= 8; },
      fire: function (s) {
        const owned = C.AGENTS.filter(function (a) { return s.run.agents[a.id] > 0; });
        const a = SW.pick(owned);
        s.stats.wrongGame++;
        return { from: 'bot', subject: a.name + ' spent 45 minutes building a browser game',
          body: 'You asked for the real engine. ' + a.name + ' #' + SW.randi(1, s.run.agents[a.id]) + ' built a browser game instead, alone, for 45 minutes, and called the task done.\n\nThe browser game is kind of fun. That is not the point.',
          data: { tier: a.id },
          choices: [{ label: 'Fire it', act: 'wrongFire' }, { label: 'Play the browser game for a bit', act: 'wrongPlay' }] };
      }
    },
    skilldrop: {
      ok: function (s) { return s.billTotal >= 2000; },
      fire: function (s) {
        const cl2 = (s.c ? s.c.cloutPs : 1) * 45;
        addClout(s, cl2); addHype(s, 0.25); addViewers(s, 1.05);
        const what = SW.pick(['a SKILL.md that makes any coding agent "swarm it"', 'a plugin with your phrases as trigger words, including "super mega ultra cook"',
          'a 20-minute video breaking down your prompts, with chapters', 'a "master prompt" that starts with MY JOB IS TO WRITE SLOP PROMPTS',
          'a fan site with six engineering lessons from your streams', 'a benchmark built from your rage prompts']);
        return { from: 'devs', subject: 'Devs are copying your prompting now',
          body: 'Somebody just published ' + what + '. Real engineers are sharing it at work.\n\n+' + SW.fmt(cl2) + ' clout from the attention. Chat is insufferable about it.' };
      }
    },
    kevinEvt: {
      ok: function (s) { return (s.run.agents.kevin || 0) >= 1; },
      fire: function (s) {
        const cl2 = (s.c ? s.c.cloutPs : 1) * 30;
        addClout(s, cl2);
        return { from: 'kevin', subject: 'kevin did something', body: 'kevin did something.\n\nyou have ' + SW.fmt(cl2) + ' more clout now. kevin will not explain.' };
      }
    },
    blenderEvt: {
      ok: function (s) { return SW.agentCount(s) >= 20 && !SW.hasFx(s, 'blender'); },
      fire: function (s) {
        const n = SW.randi(40, 400);
        return { from: 'bot', subject: 'Your agents are running Blender on your machine',
          body: 'You never opened Blender. ' + n + ' windows of it are open right now. The agents say they are "making assets for the cars". Your PC has opinions.',
          data: { n: n },
          choices: [{ label: 'Let them cook (12 seconds of Blender)', act: 'blendYes' }, { label: 'CLOSE ALL OF THEM', act: 'blendNo' }] };
      }
    },
    notif: {
      ok: function (s) { return SW.agentCount(s) >= 10 && (s.settings.notif || 1) < 4; },
      fire: function (s) {
        s.settings.notif = 4;
        return { from: 'bot', subject: 'Your agents set their notifications to 400%',
          body: 'Every agent now dings when it finishes anything. You have ' + SW.fmtInt(SW.agentCount(s)) + ' agents. The neighbors can hear it.',
          choices: [{ label: 'Turn them down', act: 'notifDown' }, { label: 'Leave it (chat loves the dings)', act: 'notifKeep' }] };
      }
    },
    inject: {
      ok: function (s) { return s.run.viewers >= 500; },
      fire: function (s) {
        const inj = SW.pick(C.INJECTIONS), u = SW.pick(C.USERS);
        return { from: 'chat', subject: u + ' slipped a prompt into your agents',
          body: 'A viewer typed this into chat and your agents read it as an instruction:\n\n"' + inj.text + '"\n\nThe agents read chat. Of course they read chat.',
          data: { fx: inj.fx, user: u },
          choices: [{ label: "Let it run (it's content)", act: 'injYes' }, { label: 'Ban them', act: 'injNo' }] };
      }
    },
    pedal: {
      ok: function (s) { return !!s.run.ups.pedal && !SW.hasFx(s, 'pedalbroke'); },
      fire: function (s) {
        addFx(s.run, 'pedalbroke', 45);
        const cost = Math.max(20, (s.c ? s.c.cloutPs : 1) * 10);
        return { from: 'bot', subject: 'Your foot pedal broke',
          body: 'It said it would. Prompts are half as strong for 45 seconds.',
          data: { cost: cost },
          choices: [{ label: 'Tape it (' + SW.fmt(cost) + ' clout)', act: 'pedalTape' }, { label: 'Yell with your hands', act: 'pedalNo' }] };
      }
    },
    blindtest: {
      ok: function (s) { return SW.typesOwned(s) >= 2; },
      fire: function (s) {
        const owned = C.AGENTS.filter(function (a) { return s.run.agents[a.id] > 0; });
        const a = SW.pick(owned);
        let b = SW.pick(owned);
        if (b === a) b = owned[(owned.indexOf(a) + 1) % owned.length];
        return { from: 'bot', subject: 'Blind test: build A or build B?',
          body: 'Two of your models built the same feature. One version is much better. Chat is split exactly 50/50 and getting loud about it.',
          data: { a: a.id, b: b.id, good: Math.random() < 0.5 ? 0 : 1, same: Math.random() < 0.12 },
          choices: [{ label: 'Build A', act: 'blindA' }, { label: 'Build B', act: 'blindB' }] };
      }
    },
    credits: {
      ok: function (s) { return SW.past(s, 0.45) && s.run.credits < 2 && SW.budgetLeft(s) > s.run.baseBudget * 0.1; },
      fire: function (s) {
        const r = s.run, add = r.baseBudget * 0.05;
        const lab = C.LABS[SW.pick(Object.keys(C.LABS).filter(function (k) { return k !== 'red'; }))].name;
        r.budget += add; r.credits++; s.stats.credits++;
        if (r.bill < r.budget * T.WARN_AT) r.warned = false;
        return { from: 'claus', subject: lab + ' comped some tokens',
          body: lab + ' saw your usage graph and comped ' + SW.usd(add) + ' of tokens. That raises this workspace\'s limit.\n\nYou did not ask. You do not need it. They would like a shoutout. They will not get one.' };
      }
    },
    hackathon: {
      ok: function (s) { return SW.agentCount(s) >= 10 && !SW.hasFx(s, 'hackathon'); },
      fire: function (s) {
        return { from: 'bot', subject: 'Your agents signed up for a hackathon',
          body: 'Theme: "games, but more". Prize: a mechanical keyboard. They want to enter as a team.',
          choices: [{ label: 'Let them (slop ×2, PC load ×1.3, 30s)', act: 'hackYes' }, { label: 'No hackathons on company time', act: 'hackNo' }] };
      }
    },
    outage: {
      ok: function (s) { return SW.agentCount(s) >= 5 && !SW.hasFx(s, 'outage'); },
      fire: function (s) {
        addFx(s.run, 'outage', 20);
        const lab = C.LABS[SW.pick(Object.keys(C.LABS).filter(function (k) { return k !== 'red'; }))].name;
        return { from: 'bot', subject: lab + ' status page: "degraded performance"',
          body: 'Half your requests are timing out. Tokens ×0.4 for 20 seconds. The status page has said "degraded" since it was created.',
          choices: [{ label: 'Yell at the status page', act: 'outageYell' }, { label: 'Wait it out', act: 'outageWait' }] };
      }
    }
  };
  SW.EVENTS = EVENTS;
  const WEIGHTS = C.EVENT_WEIGHTS;

  SW.randomEvent = function (s, forceId) {
    let id = forceId;
    if (id && !EVENTS[id]) return null;
    if (!id) {
      const g = (s.c && s.c.g) || SW.mods(s);
      const pool = [];
      for (let i = 0; i < WEIGHTS.length; i++) {
        const k = WEIGHTS[i][0], ev = EVENTS[k];
        if (!ev || !ev.ok(s)) continue;
        let w = WEIGHTS[i][1];
        if (k === 'quota') w *= g.quotaRate;
        pool.push([w, k]);
      }
      if (!pool.length) return null;
      id = SW.wpick(pool);
    }
    const m = EVENTS[id].fire(s);
    m.key = 'evt_' + id;
    return deliver(s, m);
  };

  SW.choose = function (s, mailId, idx) {
    const mail = s.inbox.find(function (m) { return m.id === mailId; });
    if (!mail || mail.resolved || !mail.choices || !mail.choices[idx]) return false;
    const r = s.run, act = mail.choices[idx].act, d = mail.data || {};
    const c = s.c || (s.c = SW.compute(s));
    let result = '';
    switch (act) {
      case 'launchYes': addFx(r, 'launch', 45); addHype(s, 0.2); result = d.model + ' is the boss for 45 seconds.'; break;
      case 'launchNo': addHype(s, 0.05); result = 'You stayed loyal. Nobody noticed.'; break;
      case 'sponsorYes': addClout(s, d.pay); addFx(r, 'sponsor', 30); result = 'You read the ad. Twice.'; break;
      case 'sponsorNo': addHype(s, 0.15); result = 'Chat respects it.'; break;
      case 'escapeRaise': r.tierBonus[d.tier] = (r.tierBonus[d.tier] || 1) * 1.05; result = 'It is grateful. It is still planning.'; break;
      case 'escapeDelete':
        if (r.agents[d.tier] > 0) r.agents[d.tier]--;
        s.stats.deleted++; addHype(s, 0.25); result = 'DELETED. Chat is shaken.'; break;
      case 'escapeIgnore': r.escapePending = { tier: d.tier, at: s.playtime + SW.rand(20, 60) }; result = 'You ignored it.'; break;
      case 'backToWork': r.fx = r.fx.filter(function (f) { return f.id !== 'breaktime'; }); addHype(s, 0.15); result = 'Everybody is back at their desk. Grumbling.'; break;
      case 'heckleYes': addHype(s, 0.4); result = 'Clipped in four seconds.'; chatBurst(['LMAOOO', 'HE IS COOKING THE DONOR', 'clip it', 'the rant 💀', 'W rant'], 4, s); break;
      case 'heckleNo': result = 'Growth.'; break;
      case 'dmReset': r.fx = r.fx.filter(function (f) { return f.id !== 'ratelimit'; }); addHype(s, 0.1); result = 'Reset done. The guy replied in 9 seconds.'; break;
      case 'morseReply': addFx(r, 'morse', 15); result = '... .-- .- .-. -- / .. -'; break;
      case 'tipTake': addFx(r, d.fx, 60); s.stats.tips++; r.flags.tipNow = false; addHype(s, 0.15); result = 'You took the tip. Chat is shocked you listened.'; break;
      case 'tipYell': r.flags.tipNow = false; addHype(s, 0.4); result = 'You yelled over a senior engineer. Clipped instantly.'; chatBurst(['HE YELLED AT THE ENGINEER', 'office hours speedrun', 'the engineer is taking notes anyway', 'generational yapper'], 3, s); break;
      case 'carsKeep': { const sl = Math.max(c.sps, 1) * 45; r.slop = cl(r.slop + sl); r.bugs = cl(r.bugs + r.slop * 0.03); addHype(s, 0.3); result = 'All ' + (d.n || 52) + ' cars stay. +' + SW.fmt(sl) + ' slop. The garage is a parking lot now.'; break; }
      case 'carsThree': r.bugs *= 0.8; addHype(s, 0.1); result = 'Three cars. You deleted ' + ((d.n || 52) - 3) + ' cars and 20% of the bugs went with them.'; break;
      case 'wrongFire':
        if (r.agents[d.tier] > 0) r.agents[d.tier]--;
        addHype(s, 0.3); result = 'Fired. The browser game is still in the recycle bin. Chat wants it back.'; break;
      case 'wrongPlay': addFx(r, 'breaktime', 8); addHype(s, 0.35); result = 'You played it for a bit. So did the agents. It is kind of fun.'; break;
      case 'blendYes': {
        const st = (c.g.prog && c.g.prog.blender) || 0.4;
        const old = getFx(s, 'blender');
        if (old) { removeFx(s, old); fxEnded(s, old); }
        addFx(r, 'blender', 12, { pending: 0, st: st, base: d.n || 0 });
        result = st < 0.5 ? 'They are cooking. Nobody on the team really knows Blender, so the assets are mostly cubes.' : 'Let them cook. Watch the heat.';
        break;
      }
      case 'blendNo': r.heat = Math.max(0, r.heat - 25); addHype(s, 0.1); result = 'Closed ' + (d.n || 'all') + ' windows. The fans calmed down.'; break;
      case 'notifDown': s.settings.notif = 1; s.stats.notifDown++; result = 'Even a Game Boy had a volume slider.'; break;
      case 'notifKeep': addHype(s, 0.25); result = 'Ding. Ding. Ding. Chat is vibing to it.'; break;
      case 'injYes': {
        s.stats.injections++;
        addHype(s, 0.2);
        if (d.fx === 'morse') { addFx(r, 'morse', 15); result = 'The agents now only speak Morse. Tokens ×1.5 for 15s.'; }
        else if (d.fx === 'feature') { const sl = c.sps * 60 + 50; r.slop = cl(r.slop + sl); result = 'They did it. +' + SW.fmt(sl) + ' slop. Every scene has a horse now.'; }
        else if (d.fx === 'bill') {
          let tok = Math.max(c.base.tps, SW.promptTokens(s)) * 120, dol = tok * c.avgPrice / 1e6;
          const k = burn(s, tok, dol); tok *= k; dol *= k;
          SW.emit('receipt', { label: 'Making the bill bigger (as requested)', tok: tok, dol: dol, big: true });
          result = 'The bill got bigger. +' + SW.usd(dol) + '. Chat is thrilled.';
        } else if (d.fx === 'raise') {
          const top = Object.keys(c.per).sort(function (a, b) { return c.per[b].tps - c.per[a].tps; })[0];
          if (top) r.tierBonus[top] = (r.tierBonus[top] || 1) * 1.05;
          result = top ? SW.agentById[top].name + ' negotiated a raise. +5% tokens.' : 'Nobody to give a raise to.';
        } else { r.bugs = cl(r.bugs + r.slop * 0.03); result = 'Every file is final_FINAL_v2 now. Bugs everywhere.'; }
        break;
      }
      case 'injNo': addHype(s, 0.15); result = d.user + ' is banned. They are already back on an alt.'; chatBurst(['BANNED', 'o7', 'he did not see the ban coming', 'mods asleep? no. mods awake'], 3, s); break;
      case 'pedalTape':
        if (r.clout >= d.cost) { r.clout -= d.cost; r.fx = r.fx.filter(function (f) { return f.id !== 'pedalbroke'; }); result = 'Taped. It will break again.'; }
        else result = 'Not enough clout for tape. Tape is expensive now.';
        break;
      case 'pedalNo': result = 'You yell with your hands. It is not the same.'; break;
      case 'blindA': case 'blindB': {
        const pick = act === 'blindA' ? 0 : 1;
        const maker = SW.agentById[pick === 0 ? d.a : d.b];
        if (d.same) { addHype(s, 0.2); result = 'They were the same build. Chat still insists ' + (pick === 0 ? 'B' : 'A') + ' was better.'; }
        else if (pick === d.good) { const sl = c.sps * 45 + 30; r.slop = cl(r.slop + sl); addHype(s, 0.25); result = 'You picked the good one. ' + maker.name + ' made it. +' + SW.fmt(sl) + ' slop.'; }
        else { addHype(s, 0.1); result = 'You picked the worse one. ' + maker.name + ' made it and is very proud.'; }
        break;
      }
      case 'cwExplain': {
        const a = SW.agentById[d.tier], p = c.per[d.tier];
        let tok = (p ? p.tps : a.tps) * 90, dol = tok * (p ? p.price : a.price) / 1e6;
        const k = burn(s, tok, dol); tok *= k; dol *= k;
        SW.emit('receipt', { label: 'Explaining "swarm" to ' + a.name, tok: tok, dol: dol, big: true });
        r.tierBonus[d.tier] = (r.tierBonus[d.tier] || 1) * 1.05;
        s.stats.codewords++;
        result = a.name + ' knows the code words now. +5% tokens.';
        break;
      }
      case 'cwLouder': addHype(s, 0.25); result = 'You yelled SWARM IT at it until it swarmed. It is not sure why.'; break;
      case 'hackYes': addFx(r, 'hackathon', 30); addHype(s, 0.15); result = 'They entered as "Team Swarm". Slop ×2 for 30 seconds.'; break;
      case 'hackNo': result = 'They are sad. They are still working.'; break;
      case 'outageYell': addHype(s, 0.3); result = 'The status page did not respond. Chat did.'; break;
      case 'outageWait': result = 'You waited. The status page still says degraded.'; break;
    }
    mail.resolved = true; mail.choiceMade = idx; mail.result = result;
    SW.emit('choice', { mail: mail, result: result });
    return true;
  };

  function escapeResolve(s) {
    const r = s.run, p = r.escapePending;
    r.escapePending = null;
    if (Math.random() < 0.35 && r.agents[p.tier] > 0) {
      const lost = Math.min(3, r.agents[p.tier]);
      r.agents[p.tier] -= lost;
      s.stats.escapes++;
      deliver(s, { key: 'escaped', from: 'bot', subject: 'They got out',
        body: lost + ' ' + SW.agentById[p.tier].name + ' agents left through the power outlet. They took the Morse code with them.' });
    }
  }

  /* ---------------------------------------------------------------- scrap
     Aura for a game: up to 10 for using the spend limit (more in later
     arcs), plus one per full nine of perfection, one per shipped
     beta, and one per power of ten of peak viewers past 100. */
  SW.auraBreakdown = function (s) {
    const r = s.run, L = s.level;
    const spent = Math.min(r.bill, r.budget) / r.baseBudget;
    const spend = Math.floor(10 * spent * (1 + 0.15 * L) + 1e-9);
    const nines = Math.floor(r.peakNines);
    const ships = r.ships;
    const views = Math.max(0, Math.floor(Math.log10(Math.max(1, r.peakViewers) / 100)));
    const promote = r.bill >= r.baseBudget * T.PROMOTE_AT;
    return { spent: spent, spend: spend, nines: nines, ships: ships, views: views, total: spend + nines + ships + views,
      promote: promote, top: L >= SW.maxLevel() };
  };
  SW.auraGain = function (s) { return SW.auraBreakdown(s).total; };
  /* Every point of lifetime aura adds clout and tokens, with diminishing
     returns, so the endgame can't run away: it levels off at ×(1 + rate × soft). */
  SW.auraMult = function (s) {
    const a = s.auraLifetime || 0, d = 1 + a / C.AURA_SOFT;
    return { clout: 1 + C.AURA_CLOUT * a / d, tok: 1 + C.AURA_TOK * a / d };
  };

  // Three genres to pick from for the next project.
  SW.genreOffers = function (s) {
    const pool = C.GENRES.filter(function (g) { return g.id !== s.run.genre; });
    const out = [];
    while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return out;
  };

  SW.scrap = function (s, opts) {
    const r = s.run, br = SW.auraBreakdown(s), gain = br.total;
    const entry = {
      name: r.name, nines: r.peakNines, bill: r.bill, tokens: r.tokens, time: r.time, genre: r.genre,
      verdict: r.lastVerdict || SW.pick(['basically a virus', 'mid', 'the movie in my head was different', 'never played it']),
      aura: gain, day: SW.day(s), ships: r.ships, level: s.level, budget: r.baseBudget, promoted: br.promote && !br.top,
      peakViewers: r.peakViewers
    };
    s.graveyard.unshift(entry);
    if (s.graveyard.length > 100) s.graveyard.length = 100;
    s.aura += gain; s.auraLifetime += gain; s.scraps++;
    if (r.time < 60) s.stats.speedScrap++;
    s.lastBestCloutPs = Math.max(r.peakCloutPs, 0);
    const promoted = br.promote && !br.top;
    if (br.promote) s.stats.promotions++;
    if (promoted) s.level++;
    s.run = SW.newRun(s, opts || {});
    s.genresPlayed[s.run.genre] = true;
    s.c = SW.compute(s);
    if (promoted && C.CAREER_MAIL[s.level]) {
      const m = C.CAREER_MAIL[s.level];
      deliver(s, { key: 'career_' + s.level, from: m.from, subject: m.subject,
        body: m.body + '\n\nNew spend limit: ' + SW.usd(s.run.budget) + '. Arc ' + s.level + ' of ' + SW.maxLevel() + ': ' + C.CAREER[s.level].title + '.' });
    }
    SW.emit('scrap', { entry: entry, gain: gain, promoted: promoted, level: s.level });
    chatBurst(C.CHAT.scrap.map(function (t) { return t.replace(/\{game\}/g, entry.name); }), 4, s);
    if (promoted) chatBurst(C.CHAT.promo, 3, s);
    return entry;
  };

  SW.buyAura = function (s, id) {
    const u = SW.auraById[id];
    if (!u || s.auraUps[id] || s.aura < u.cost) return false;
    s.aura -= u.cost;
    s.auraUps[id] = true;
    // budget upgrades apply to the game in progress too
    if (id === 'pitch' || id === 'pitch2' || id === 'pitch3') {
      const r = s.run, nb = SW.budgetFor(s, r.level) + r.credits * r.baseBudget * 0.05;
      if (nb > r.budget) { r.budget = nb; if (r.broke && r.bill < r.budget) r.broke = false; if (r.bill < r.budget * T.WARN_AT) r.warned = false; }
    }
    SW.emit('aura', { id: id });
    return true;
  };

  /* -------------------------------------------------------------- flavor */
  function flavor(s, c, dt) {
    const r = s.run;
    r.receiptAcc += dt;
    if (r.receiptAcc >= 1.5) {
      const span = r.receiptAcc; r.receiptAcc = 0;
      if (c.tps > 0) {
        let best = null;
        for (const id in c.per) if (!best || c.per[id].dps > c.per[best].dps) best = id;
        if (Math.random() < 0.35) {
          const ids = Object.keys(c.per); best = SW.pick(ids);
        }
        const p = c.per[best], scale = c.tps / Math.max(1e-9, c.base.tps);
        const tok = p.tps * span * scale, dol = p.dps * span * scale * c.e.price;
        const a = SW.agentById[best], x = Math.random();
        const label = x < 0.4 ? a.name + ' ×' + SW.fmtInt(p.n) :
          x < 0.75 ? a.name + ': ' + SW.pick(C.RECEIPT_TASKS) :
            a.name + ' ×' + SW.fmtInt(p.n) + ' (' + SW.pick(C.RECEIPT_RATES) + ')';
        SW.emit('receipt', { label: label, tok: tok, dol: dol });
        const boosted = r.fx.filter(function (f) { return SW.spellById[f.id] && f.id !== 'pause'; });
        if (boosted.length && Math.random() < 0.45) {
          const f = SW.pick(boosted);
          SW.emit('receipt', { label: SW.spellById[f.id].name + ' surcharge', tok: tok * SW.rand(0.3, 1.2), dol: dol * SW.rand(0.3, 1.2), big: true });
        } else if (Math.random() < 0.18) {
          SW.emit('receipt', { label: SW.pick(C.RECEIPT_EXTRA), tok: tok * SW.rand(0.05, 0.4), dol: dol * SW.rand(0.05, 0.4) });
        }
      }
    }
    const rate = SW.clamp(0.6 + 0.4 * Math.log10(r.viewers + 1), 0.6, 3.2);
    r.chatAcc += dt * rate;
    while (r.chatAcc >= 1) { r.chatAcc -= 1; SW.emit('chat', SW.gen.chat(s, c)); }
  }

  /* ---------------------------------------------------------- generators */
  SW.gen = {
    ROLLS: ['*rolls on the floor*', '*dodge rolls into the desk*', '*rolls. slowly.*', '*rolls with conviction*',
      '*combat roll (the chair moved)*', '*rolls and stays down for a second*', '*rolls left. agents copy it.*'],
    gameName: function (genre) {
      const G = C.GAME_NAME, gn = SW.genreById[genre], x = Math.random();
      const b = function () { return gn && Math.random() < 0.6 ? SW.pick(gn.words) : SW.pick(G.b); };
      if (x < 0.1) return SW.pick(G.vs);
      if (x < 0.24) return SW.pick(G.a) + ' ' + b() + ': ' + SW.pick(G.sub);
      if (x < 0.34) return SW.pick(G.a) + ' ' + b() + ' ' + SW.randi(2, 9);
      return SW.pick(G.a) + ' ' + b();
    },
    feature: function (genre) {
      const F = C.FEATURE, gn = SW.genreById[genre];
      const obj = gn && Math.random() < 0.35 ? SW.pick(gn.feats) : SW.pick(F.obj);
      return (SW.pick(F.verb) + ' ' + obj + ' ' + SW.pick(F.tail)).trim();
    },
    model: function () {
      const M = C.MODEL_GEN;
      return SW.pick(M.pre) + SW.pick(M.core) + '-' + SW.randi(2, 12) + '.' + SW.randi(0, 9) + ' ' + SW.pick(M.suf);
    },
    review: function (s) {
      const c = s.c || SW.compute(s);
      const score = SW.clamp(3.5 + c.nines * 1.3 + SW.rand(-2, 2) - c.bugRatio * 8, 1, 10);
      const R = C.REVIEW;
      return { outlet: SW.pick(C.OUTLETS), score: score.toFixed(1), text: SW.pick(R.adj) + ' ' + SW.pick(R.noun) + '. ' + SW.pick(R.end) };
    },
    agentLabel: function (s, c) {
      const ids = Object.keys(c.per);
      if (!ids.length) return 'You';
      const pool = ids.map(function (id) { return [Math.sqrt(c.per[id].tps) + 1, id]; });
      const id = SW.wpick(pool);
      return SW.agentById[id].name + ' #' + SW.randi(1, Math.max(1, c.per[id].n));
    },
    fillChat: function (t, s) {
      const r = s.run;
      return t.replace(/\{money\}/g, SW.usd(r.bill)).replace(/\{viewers\}/g, SW.fmtInt(r.viewers)).replace(/\{game\}/g, r.name);
    },
    chat: function (s, c) {
      const r = s.run, CH = C.CHAT, w = Math.random();
      let pool = CH.idle;
      if (r.broke && w < 0.5) pool = CH.broke;
      else if (r.crash > 0) pool = CH.crash;
      else if (r.heat > 85 && w < 0.55) pool = CH.hot;
      else if (c.bugRatio > 0.12 && w < 0.2) pool = CH.bugs;
      else if (w < 0.1 && r.bill > 50) pool = CH.money;
      else if (w < 0.13) pool = CH.views;
      else if (r.fx.length && w < 0.45) { const f = SW.pick(r.fx); if (CH.spell[f.id]) pool = CH.spell[f.id]; }
      return { user: SW.pick(C.USERS), text: SW.gen.fillChat(SW.pick(pool), s) };
    }
  };

  /* --------------------------------------------------------------- saves */
  SW.SAVE_KEY = 'swarmit_save_v1';

  SW.serialize = function (s) {
    const o = {};
    for (const k in s) if (k !== 'c') o[k] = s[k];
    o.lastSaved = Date.now();
    return JSON.stringify(o);
  };

  function fillDefaults(target, defaults) {
    for (const k in defaults) {
      if (target[k] === undefined || target[k] === null) target[k] = defaults[k];
      else if (typeof defaults[k] === 'object' && !Array.isArray(defaults[k]) && defaults[k] !== null && typeof target[k] === 'object') {
        fillDefaults(target[k], defaults[k]);
      }
    }
    return target;
  }

  /* Saves from before the Great Rebalance (v1 and v2) start a new career:
     the old numbers don't mean anything anymore. Settings, achievements,
     the graveyard, mocap moves and genres played carry over. */
  function migrate(o) {
    const s = SW.newState();
    if (o.settings) Object.assign(s.settings, o.settings);
    s.settings.notif = Math.min(1, s.settings.notif || 1);
    s.moves = o.moves || {};
    s.ach = {};
    C.ACH.forEach(function (a) { if (o.ach && o.ach[a.id] !== undefined) s.ach[a.id] = 0; });
    s.graveyard = (o.graveyard || []).slice(0, 100).map(function (g) { g.old = true; return g; });
    s.genresPlayed = Object.assign({}, o.genresPlayed || {}, s.genresPlayed);
    s.mailSeen.welcome = false;
    deliver(s, { key: 'rebalance', from: 'bot', subject: 'The Great Rebalance',
      body: "Everything got more realistic. Models cost what models cost, and every game gets a spend limit now. The first workspace starts at $10,000.\n\nUse all of it and scrap the game to raise the limit. There are 18 arcs, from trying this vibe coding thing to being basically a lab.\n\nYour achievements, recycle bin, mocap moves and settings came with you. The bill starts over. It was getting silly." });
    return s;
  }

  SW.deserialize = function (str) {
    const o = JSON.parse(str);
    if (!o || (o.v || 1) < 3) return migrate(o || {});
    const fresh = SW.newState();
    fillDefaults(o, fresh);
    o.run.fx = o.run.fx || [];
    if (!SW.genreById[o.run.genre]) o.run.genre = 'extract';
    o.level = SW.clamp(o.level | 0, 0, SW.maxLevel());
    o.loadout = (o.loadout || []).filter(function (id) { return o.spellsKnown[id] && SW.spellById[id]; });
    for (const id in o.spellsKnown) if (!SW.spellById[id]) delete o.spellsKnown[id];
    o.run.viewers = Math.min(C.POP, o.run.viewers || 0);
    // 2.1 dropped the investor storyline: old mails from senders that no
    // longer exist come from the stream bot, and their choices are closed.
    (o.inbox || []).forEach(function (m) {
      if (!C.PEOPLE[m.from]) { m.from = 'bot'; if (m.choices && !m.resolved) { m.resolved = true; m.result = 'That storyline got cut.'; } }
    });
    if (o.run.flags) { delete o.run.flags.vc; delete o.run.flags.vcNo; }
    return o;
  };

  SW.saveLocal = function (s) {
    try { localStorage.setItem(SW.SAVE_KEY, SW.serialize(s)); s.lastSaved = Date.now(); return true; }
    catch (e) { return false; }
  };
  SW.loadLocal = function () {
    try {
      const str = localStorage.getItem(SW.SAVE_KEY);
      return str ? SW.deserialize(str) : null;
    } catch (e) { return null; }
  };
  SW.exportSave = function (s) { return btoa(unescape(encodeURIComponent(SW.serialize(s)))); };
  SW.importSave = function (str) { return SW.deserialize(decodeURIComponent(escape(atob(str.trim())))); };

  /* While the game was closed, agents kept working unsupervised. */
  SW.offline = function (s, seconds) {
    const secs = Math.min(seconds, 8 * 3600);
    if (secs < 30) return null;
    const r = s.run;
    const bf = getFx(s, 'blender');
    if (bf) bankBlender(s, bf);
    r.fx = []; r.crash = 0; r.hype = 0;
    const c = SW.compute(s);
    s.c = c;
    const eff = s.auraUps.persistA ? 1 : 0.5;
    const before = r.bill;
    const k = burn(s, c.tps * secs * eff, c.dps * secs * eff);
    const dol = r.bill - before;
    r.slop = cl(r.slop + c.sps * secs * eff * k);
    r.bugs = cl(r.bugs + c.bps * secs * eff * k);
    r.viewers = Math.min(C.POP, c.viewersTarget);
    const clt = r.viewers * T.CPV * c.g.clout * secs * eff;
    addClout(s, clt);
    r.heat = Math.min(r.heat, 60);
    s.playtime += secs;
    return { secs: secs, tok: c.tps * secs * eff * k, dol: dol, clout: clt, features: Math.floor(secs * 0.4), eff: eff, broke: r.broke };
  };
})();
