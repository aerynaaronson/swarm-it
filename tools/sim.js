/* SWARM IT — tools/sim.js
   Plays every arc headless with a simple bot and prints how long
   every project takes. Not needed to play; it's how the pacing was tuned.

   Usage: node tools/sim.js [hours] [promptsPerSecond]
   Env:   LEVELS=n   stop once arc n is reached
          SPELLS=0   never cast spells
          VERBOSE=1  print milestones inside each project
          TUNE='{"CPV":0.02}'  override SW.TUNE values */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..', 'js');
const ctx = { console, Math, Date, JSON, setTimeout, localStorage: undefined };
vm.createContext(ctx);
for (const f of ['util.js', 'content.js', 'data-models.js', 'data-spells.js', 'data-programs.js', 'data-upgrades.js', 'data-story.js', 'engine.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx, { filename: f });
}
const SW = ctx.SW, C = SW.C;
SW.quiet = true;
if (process.env.TUNE) Object.assign(SW.TUNE, JSON.parse(process.env.TUNE));

const HOURS = +(process.argv[2] || 14);
const CPS = +(process.argv[3] || 3);
const STOP_LEVEL = process.env.LEVELS ? +process.env.LEVELS : 99;
const USE_SPELLS = process.env.SPELLS !== '0';
const VERBOSE = !!process.env.VERBOSE;
const DT = +(process.env.DT || 0.5);

const s = SW.newState();
s.c = SW.compute(s);

function fmtT(sec) { const m = Math.floor(sec / 60), ss = Math.floor(sec % 60); return m + 'm' + String(ss).padStart(2, '0'); }
const log = [];
function note(t) { if (VERBOSE) log.push('   ' + fmtT(s.run.time) + '  ' + t); }

SW.on('crash', () => note('crash #' + s.stats.crashes));
SW.on('mail', (m) => { if (m.unlock && m.unlock.type === 'spell') note('spell ' + m.unlock.name + (m.unlock.equipped ? '' : ' (no room)')); });
SW.on('ship', (d) => note('shipped ' + d.version));
SW.on('broke', () => note('BROKE at ' + SW.usd(s.run.bill)));

/* ------------------------------------------------------------ buying
   Agents and per-model upgrades are valued from the marginal spend they add
   (fast). Everything else is tried for real with SW.compute (slow but few). */
function cloutGain(mut) {
  const before = s.c.viewersTarget;
  const undo = mut();
  const c2 = SW.compute(s);
  undo();
  return (c2.viewersTarget - before) * SW.TUNE.CPV * s.c.g.clout;
}

// Rough value of a global effect, in clout per second.
function fxValue(fx, st, c, dVdD, cps, util) {
  let g = 0;
  const k = (v) => 1 + (v - 1) * st;
  const tp = k(fx.tok || 1) * k(fx.price || 1);
  if (tp !== 1) g += dVdD * c.base.dps * (tp - 1);
  if (fx.clout) g += cps * (k(fx.clout) - 1);
  if (fx.viewers) g += cps * (k(fx.viewers) - 1);
  if (fx.cap && util > 70) g += cps * 0.5 * (k(fx.cap) - 1);
  if (fx.load && util > 70) g += cps * 0.5 * (1 / k(fx.load) - 1);
  if (fx.slop) g += cps * 0.05 * (k(fx.slop) - 1);
  if (fx.click) g += Math.min(cps, CPS * SW.TUNE.CLICK_CLOUT * c.g.click) * (k(fx.click) - 1);
  if (fx.clickPct) g += CPS * cps * fx.clickPct;
  if (fx.hypeGain || fx.hypeDecay) g += cps * 0.1 * ((fx.hypeGain || 1) * (fx.hypeDecay || 1) - 1);
  if (fx.swarmPow || fx.cookPow || fx.spellDur || fx.cdMult) g += cps * 0.05;
  if (fx.sk) g += cps * 0.03 * fx.sk.reduce((a, b) => a + b, 0);
  if (fx.slots) g += cps * 0.05;
  return g;
}

function bestPurchase() {
  const r = s.run, c = s.c, T = SW.TUNE, cps = Math.max(1e-9, c.cloutPs);
  const horizon = r.clout + cps * 300;
  const steady = Math.max(1e-6, c.base.dps * c.thr);
  const core = T.BASE_V + T.VK * Math.pow(steady, T.VEXP);
  const M = c.viewersTarget / core;
  const dVdD = T.VK * T.VEXP * Math.pow(steady, T.VEXP - 1) * M * T.CPV * c.g.clout;
  const util = 100 * c.load / c.cap;
  const cands = [];
  C.AGENTS.forEach((a, i) => {
    if (!SW.agentVisible(s, i)) return;
    const cost = SW.costOf(a.cost, C.AGENT_GROWTH, r.agents[a.id] || 0, 1);
    if (cost > horizon) return;
    const p = c.per[a.id];
    const each = p ? p.dps / p.n : a.tps * a.price * c.g.tok * c.g.price / 1e6;
    const over = 100 * (c.load + a.heat * c.g.load) / c.cap > 90;
    cands.push({ kind: 'agent', id: a.id, cost, gain: dVdD * each * (over ? 0.15 : 1) });
  });
  C.HARDWARE.forEach((h, i) => {
    if (!SW.hwVisible(s, i) || util < 70) return;
    const cost = SW.costOf(h.cost, C.HW_GROWTH, r.hw[h.id] || 0, 1);
    if (cost > horizon) return;
    const urgency = util > 92 ? 4 : 1.5;
    cands.push({ kind: 'hw', id: h.id, cost, gain: cps * 0.03 * (h.cap * c.g.cap / Math.max(1, c.cap)) * urgency });
  });
  C.UPGRADES.forEach((u) => {
    if (!SW.upgradeVisible(s, u)) return;
    const cost = SW.upCost(s, u);
    if (cost > horizon) return;
    let g;
    if (u.tier) { const p = c.per[u.tier]; g = p ? dVdD * p.dps * (2 * (u.tierPrice || 1) - 1) : 0; }
    else g = fxValue(u.fx, 1, c, dVdD, cps, util);
    if (g <= 0) g = cps * 0.02;
    cands.push({ kind: 'up', id: u.id, cost, gain: g });
  });
  C.PROGRAMS.forEach((p) => {
    if (r.programs[p.id] || !SW.programAvailable(s, p.id)) return;
    const cost = SW.progCost(s, p);
    if (cost > horizon) return;
    const can = !p.need.length || C.AGENTS.some((a) => r.agents[a.id] && SW.canOperate(a, p));
    let g = can ? fxValue(p.fx, 0.9, c, dVdD, cps, util) : 0;
    if (p.spell) g += cps * 0.1;
    if (g <= 0) g = cps * (can ? 0.03 : 0.005);
    cands.push({ kind: 'prog', id: p.id, cost, gain: g });
  });
  let best = null;
  for (const x of cands) {
    const wait = Math.max(0, x.cost - r.clout) / cps;
    x.score = wait + x.cost / x.gain;
    if (!best || x.score < best.score) best = x;
  }
  return best;
}

function shop() {
  for (let n = 0; n < 12; n++) {
    const b = bestPurchase();
    if (!b || b.cost > s.run.clout) return;
    if (b.kind === 'agent') SW.buyAgent(s, b.id, 1);
    else if (b.kind === 'hw') SW.buyHw(s, b.id, 1);
    else if (b.kind === 'up') SW.buyUpgrade(s, b.id);
    else SW.buyProgram(s, b.id);
  }
}

/* ------------------------------------------------------------ spells */
// Keep the notepad full of the newest spells, but always keep PAUSE and git.
function manageLoadout() {
  const slots = SW.slots(s);
  const known = Object.keys(s.spellsKnown).map((id) => SW.spellById[id]);
  known.sort((a, b) => (b.id === 'pause' || b.id === 'git') - (a.id === 'pause' || a.id === 'git') || b.lvl - a.lvl || a.order - b.order);
  s.loadout = known.slice(0, slots).map((sp) => sp.id);
}

const SKIP = { sleepstream: 1, nerf: 1, dramapause: 1, undervolt: 1, thinkless: 1, giveaway: 1, battlepass: 1, charity: 1 };
function castSpells() {
  const r = s.run, c = s.c, heat = r.heat;
  if (r.broke || r.crash > 0) return;
  let left = 1;
  for (const id of SW.equipped(s)) {
    if (left <= 0) break;
    const sp = SW.spellById[id];
    if (SW.canCast(s, id)) continue;
    if (SKIP[id] || sp.special === 'mocap' || sp.special === 'recast' || sp.special === 'admin' || sp.special === 'restart') continue;
    if (id === 'pause') { if (heat > 88) { SW.cast(s, id); left--; } continue; }
    if (id === 'window' || id === 'icebath' || id === 'killpy') { if (heat > 75) { SW.cast(s, id); left--; } continue; }
    if (sp.special === 'fire') {
      let best = null; for (const k in c.per) if (!best || c.per[k].dps > c.per[best].dps) best = k;
      if (best && r.boss !== best) { SW.cast(s, id, best); left--; }
      continue;
    }
    const fx = sp.fx || {}, d = sp.do || {};
    if ((d.bugsDel || sp.special === 'nomistakes') && c.bugRatio < 0.03) continue;
    const load = (fx.load || 1) * (1 + (fx.loadRamp || 0) * (sp.dur || 0));
    const limit = 72 - 12 * Math.log2(Math.max(1, load)) - (sp.heat || 0);
    if (heat > limit) continue;
    if (SW.cast(s, id)) left--;
  }
}

/* -------------------------------------------------------------- aura */
const AURA_ORDER = ['genp', 'muscle', 'autogit', 'pitch', 'mods4l', 'slots1', 'swarmlord', 'persistA', 'preinstall', 'hypelord',
  'headhunter', 'inherit', 'autoswarm', 'pitch2', 'autocook', 'thermal', 'release', 'rolodex', 'slots2', 'overmind', 'context',
  'fame', 'kevin', 'omnisc', 'pitch3', 'legend', 'billart', 'blendsave', 'suit', 'house'];
function buyAura() {
  for (const id of AURA_ORDER) if (!s.auraUps[id] && s.aura >= SW.auraById[id].cost) SW.buyAura(s, id);
}

/* -------------------------------------------------------------- run */
let cum = 0;
function printRow(x) {
  if (!printRow.head) { printRow.head = 1; console.log('lvl budget        time    0.1%   1%     10%    50%    95%   | end viewers  peak       nines ships aura (spend+9s+ships+views)  agents/types spells/slots progs crashes genre'); }
  cum += x.time;
  const m = (k) => (x.at[k] !== undefined ? fmtT(x.at[k]) : '-').padStart(6);
  console.log(String(x.lvl).padStart(3) + ' ' + SW.usd(x.budget).padEnd(12) + ' ' + fmtT(x.time).padStart(7) + ' ' +
    m(0.001) + ' ' + m(0.01) + ' ' + m(0.1) + ' ' + m(0.5) + ' ' + m(0.95) + ' | ' +
    SW.fmt(x.viewersEnd).padStart(9) + ' ' + SW.fmt(x.peakV).padStart(9) + '  ' + x.nines.toFixed(2).padStart(5) + ' ' + String(x.ships).padStart(4) + ' ' +
    String(x.aura).padStart(4) + ' (' + [x.br.spend, x.br.nines, x.br.ships, x.br.views].join('+') + ')'.padEnd(10) + ' ' +
    (x.agents + '/' + x.types).padStart(9) + ' ' + (x.spells + '/' + x.slots).padStart(8) + ' ' + String(x.progs).padStart(5) + ' ' + String(x.crashes).padStart(5) + ' ' + x.genre +
    '   [cum ' + (cum / 3600).toFixed(2) + 'h]');
}

const rows = [];
let projStart = 0, marks = {};
const MARKS = [0.001, 0.01, 0.1, 0.5, 0.95];
const total = HOURS * 3600;
let promptAcc = 0, shopAcc = 0, spellAcc = 0;
let maxViewers = 0, maxClout = 0, maxSlop = 0;
while (s.playtime < total && s.level < STOP_LEVEL + 1) {
  const r = s.run;
  promptAcc += DT * CPS;
  while (promptAcc >= 1) { promptAcc -= 1; SW.prompt(s); }
  SW.tick(s, DT);
  if (s.c.shipReady) SW.ship(s);
  shopAcc += DT; spellAcc += DT;
  if (shopAcc >= 2) { shopAcc = 0; shop(); }
  if (spellAcc >= 1.5 && USE_SPELLS) { spellAcc = 0; manageLoadout(); castSpells(); }
  for (const m of MARKS) if (!marks[m] && r.bill >= r.baseBudget * m) marks[m] = r.time;
  if (process.env.TRACE !== undefined && s.level === +process.env.TRACE && Math.floor(r.time / 60) !== Math.floor((r.time - DT) / 60)) {
    const c = s.c;
    const top = Object.keys(c.per).sort((a, b) => c.per[b].dps - c.per[a].dps).slice(0, 3).map((id) => id + ':' + c.per[id].n).join(',');
    console.log('   L' + s.level + ' ' + fmtT(r.time).padStart(6) + ' bill ' + SW.usd(r.bill).padStart(12) + ' dps ' + SW.usd(c.dps).padStart(10) + ' base ' + SW.usd(c.base.dps).padStart(10) +
      ' V ' + SW.fmt(r.viewers).padStart(7) + ' clout/s ' + SW.fmt(c.cloutPs).padStart(7) + ' clout ' + SW.fmt(r.clout).padStart(7) + ' ag ' + SW.agentCount(s) + '/' + SW.typesOwned(s) +
      ' load ' + Math.round(100 * c.load / c.cap) + '% ups ' + Object.keys(r.ups).length + ' progs ' + SW.programsOwned(s) + ' hype ' + r.hype.toFixed(1) + ' tok ' + c.g.tok.toFixed(1) + ' price ' + c.g.price.toFixed(1) + ' gV ' + c.g.viewers.toFixed(1) + ' gC ' + c.g.clout.toFixed(1) + ' top ' + top);
  }
  maxViewers = Math.max(maxViewers, r.viewers); maxClout = Math.max(maxClout, r.clout); maxSlop = Math.max(maxSlop, r.slop);
  if (r.broke || r.time > 3 * 3600) {
    const br = SW.auraBreakdown(s);
    rows.push({
      lvl: s.level, budget: r.baseBudget, time: r.time, at: marks, viewersEnd: s.c.viewersTarget, peakV: r.peakViewers,
      nines: r.peakNines, ships: r.ships, aura: br.total, br, agents: SW.agentCount(s), types: SW.typesOwned(s),
      spells: Object.keys(s.spellsKnown).length, slots: SW.slots(s), progs: SW.programsRunning(s), crashes: s.stats.crashes,
      genre: r.genre, clout: r.cloutTotal, fit: s.c.fit, dpsMax: r.bill / Math.max(1, r.time)
    });
    if (VERBOSE) { console.log(log.join('\n')); log.length = 0; }
    printRow(rows[rows.length - 1]);
    const offers = SW.genreOffers(s);
    SW.scrap(s, { genre: SW.pick(offers).id });
    buyAura();
    s.c = SW.compute(s);
    marks = {};
  }
}

console.log('\nplaytime ' + (s.playtime / 3600).toFixed(2) + 'h, level ' + s.level + ', lifetime bill ' + SW.usd(s.billTotal) + ', tokens ' + SW.fmt(s.tokensTotal) +
  ', peak viewers ' + SW.fmtInt(s.peakViewers) + ' (POP ' + SW.fmt(C.POP) + '), max clout held ' + SW.fmt(maxClout) + ', max slop ' + SW.fmt(maxSlop) +
  ', aura lifetime ' + s.auraLifetime + ', spells known ' + Object.keys(s.spellsKnown).length + ', achievements ' + Object.keys(s.ach).length);
const big = Math.max(s.billTotal, s.tokensTotal, maxClout, maxSlop, s.peakViewers);
if (big >= 1e18) console.log('!!! something reached a quintillion');
if (s.peakViewers > C.POP) console.log('!!! viewers passed the world population');
