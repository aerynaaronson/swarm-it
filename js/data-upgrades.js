/* SWARM IT — data-upgrades.js
   Clout upgrades (reset when you scrap a game) and aura upgrades (keep
   forever). An upgrade shows up once you reach its arc and its req(state)
   is true. Cost is about 20 × 3^lvl clout times costMul.

   fx keys multiply the global modifiers in engine.js. Additive keys:
   clickPct, comboWin, slots, autoGit (seconds), autoPause, sk (team skills). */

SW.C.UPGRADES = [
  /* ---------------------------------------------------------------- L0 */
  { id: 'caps', lvl: 0, costMul: 1, name: 'Caps Lock', icon: '🔠', fx: { click: 2 },
    desc: 'Prompts ×2 stronger. MAKE IT GO HARD.', req: function (s) { return s.stats.prompts >= 10; } },
  { id: 'title', lvl: 0, costMul: 2, name: 'Stream Title in All Caps', icon: '📢', fx: { viewers: 1.2 },
    desc: 'Viewers ×1.2.', req: function (s) { return s.run.viewers >= 60; } },
  { id: 'paste', lvl: 0, costMul: 3, name: 'Thermal Paste (Spoon-Applied)', icon: '🥄', fx: { cap: 1.25 },
    desc: 'PC capacity ×1.25.', req: function (s) { return s.run.flags.warm; } },
  { id: 'pedal', lvl: 0, costMul: 4, name: 'Foot Pedal', icon: '🦶', fx: { click: 1.5, clickPct: 0.01 },
    desc: 'Prompts ×1.5, and every prompt also earns 1% of a second of clout. Hands-free yelling. It will break.', req: function (s) { return s.stats.prompts >= 50; } },
  { id: 'thumb', lvl: 0, costMul: 8, name: 'Shocked Thumbnail', icon: '😱', fx: { viewers: 1.2 },
    desc: 'Viewers ×1.2. Mouth open. Red arrow. Circle around nothing.', req: function (s) { return s.run.viewers >= 300; } },
  { id: 'subtrain', lvl: 0, costMul: 15, name: 'Sub Train', icon: '🚂', fx: { clout: 1.2 },
    desc: 'Clout ×1.2. Choo choo.', req: function (s) { return s.run.viewers >= 600; } },
  { id: 'clipfarm', lvl: 0, costMul: 10, name: 'Clip Farmers', icon: '🧑‍🌾', fx: { hypeDecay: 1.3 },
    desc: 'Hype fades 30% slower. Someone is always clipping.', req: function (s) { return s.stats.spells >= 15 || s.stats.crashes >= 1; } },

  /* ---------------------------------------------------------------- L1 */
  { id: 'kb2', lvl: 1, costMul: 2, name: 'Second Keyboard', icon: '⌨️', fx: { click: 1.5 },
    desc: 'Prompts ×1.5. For the other hand.', req: function (s) { return s.stats.prompts >= 200; } },
  { id: 'fanacc', lvl: 1, costMul: 4, name: 'Fan Accounts', icon: '📱', fx: { hypeGain: 1.3 },
    desc: 'All hype gains ×1.3. They post every clip within 40 seconds.', req: function (s) { return s.stats.spells >= 25; } },
  { id: 'combo', lvl: 1, costMul: 3, name: 'Second Monitor for Chat', icon: '🖥️', fx: { comboWin: 3 },
    desc: 'Combo window +3s. You can see chat react in real time.', req: function (s) { return s.stats.comboMax >= 3; } },
  { id: 'ultrawide', lvl: 1, costMul: 5, name: 'Ultrawide Monitor', icon: '🖥️', fx: { slots: 2 },
    desc: 'Two more lines fit in SPELLS.txt.', req: function (s) { return Object.keys(s.spellsKnown).length >= 12; } },
  { id: 'mods', lvl: 1, costMul: 3, name: 'Chat Mods', icon: '🛡️', fx: { autoPause: 1 },
    desc: 'Mods spam PAUSE for you when heat hits 97% (if PAUSE is in SPELLS.txt and ready).', req: function (s) { return s.stats.crashes >= 2 && s.spellsKnown.pause; } },
  { id: 'refimg', lvl: 1, costMul: 6, name: 'Reference Images', icon: '🖼️', fx: { slop: 1.3 },
    desc: 'Slop ×1.3. Show, don’t yell.', req: function (s) { return SW.past(s, 0.5); } },

  /* ---------------------------------------------------------------- L2 */
  { id: 'hoodie', lvl: 2, costMul: 4, name: 'SWARM IT Hoodie', icon: '🧥', fx: { clout: 1.25 },
    desc: 'Clout ×1.25. Merch drop. Sold out in four seconds. To your agents.', req: function (s) { return (s.stats.spell.swarm || 0) >= 10; } },
  { id: 'ssd', lvl: 2, costMul: 3, name: 'An SSD From This Decade', icon: '💾', fx: { crashDown: 0.5 },
    desc: 'Crashes take half as long to reboot.', req: function (s) { return s.stats.crashes >= 3; } },
  { id: 'githooks', lvl: 2, costMul: 5, name: 'Git Hooks', icon: '🪝', fx: { autoGit: 60 },
    desc: 'Checkpoints itself every 60s. You still do not know what git is.', req: function (s) { return (s.stats.spell.git || 0) >= 10; } },
  { id: 'gamebible', lvl: 2, costMul: 8, name: 'Game Bible (Printed)', icon: '📖', fx: { slop: 1.3, bug: 0.6 },
    desc: 'Slop ×1.3, bugs ×0.6. Written rules. The agents stop inventing a second moon.', req: function (s) { return SW.past(s, 0.5); } },
  { id: 'wazoo', lvl: 2, costMul: 10, name: 'Sub-Agents Out the Wazoo', icon: '🐝', fx: { swarmPow: 1.4 },
    desc: 'Swarm spells ×1.4 tokens.', req: function (s) { return (s.stats.spell.swarm || 0) >= 20; } },

  /* ---------------------------------------------------------------- L3 */
  { id: 'dictation', lvl: 3, costMul: 3, name: 'Voice Dictation', icon: '🎙️', fx: { click: 2, clickPct: 0.02 },
    desc: 'Prompts ×2, and +2% of a second of clout per prompt. Transcribes everything except model names.', req: function (s) { return s.stats.prompts >= 500; } },
  { id: 'warehouse', lvl: 3, costMul: 6, name: 'Agent Cam', icon: '🎥', fx: { viewers: 1.25 },
    desc: 'Viewers ×1.25. A second camera pointed at your agents working.', req: function (s) { return SW.agentCount(s) >= 60; } },
  { id: 'coreloop', lvl: 3, costMul: 4, name: 'Core Loop First', icon: '🔁', fx: { funPow: 2, funCd: 0.5 },
    desc: 'IS IT FUN gives twice the hype and recharges twice as fast.', req: function (s) { return (s.stats.spell.fun || 0) >= 5; } },
  { id: 'quotaList', lvl: 3, costMul: 5, name: "On Quota Claus's List", icon: '🎅', fx: { quotaRate: 2 },
    desc: 'Quota resets show up twice as often.', req: function (s) { return s.stats.quota >= 3; } },
  { id: 'energy', lvl: 3, costMul: 9, name: 'Energy Drink Sponsor', icon: '🥫', fx: { clout: 1.3 },
    desc: 'Clout ×1.3. Liquid Crunch: tastes like a server room.', req: function (s) { return s.run.viewers >= 5000; } },

  /* ---------------------------------------------------------------- L4 */
  { id: 'fastall', lvl: 4, costMul: 5, name: 'Fast Mode (Everything)', icon: '🏎️', fx: { tok: 1.4, price: 1.4 },
    desc: 'Tokens ×1.4, price per token ×1.4. Way more spend for a bit more speed. Obviously worth it.', req: function (s) { return SW.past(s, 0.4); } },
  { id: 'checks', lvl: 4, costMul: 4, name: 'Automated Checks', icon: '☑️', fx: { bug: 0.5 },
    desc: 'Bugs ×0.5. Tests instead of yelling. (You will keep yelling.)', req: function (s) { return s.run.bugs >= s.run.slop * 0.05; } },
  { id: 'tabs', lvl: 4, costMul: 6, name: 'Blender Tabs, Not Windows', icon: '🗂️', fx: { blenderLoad: 0.7 },
    desc: 'A THOUSAND BLENDERS heats your PC 30% slower. Same thousand Blenders, fewer windows.', req: function (s) { return (s.stats.spell.blender || 0) >= 5; } },
  { id: 'daisy', lvl: 4, costMul: 6, name: 'Daisy-Chained Power Strips', icon: '🔋', fx: { multipcPow: 1.4 },
    desc: 'MULTI-PC MY PC adds 40% more capacity. A fire hazard plugged into a fire hazard.', req: function (s) { return (s.stats.spell.multipc || 0) >= 5; } },
  { id: 'laminate', lvl: 4, costMul: 8, name: 'Laminated Spell Sheet', icon: '🗒️', fx: { slots: 2 },
    desc: 'Two more lines fit in SPELLS.txt. Spill-proof.', req: function (s) { return Object.keys(s.spellsKnown).length >= 30; } },

  /* ---------------------------------------------------------------- L5 */
  { id: 'enterprise', lvl: 5, costMul: 4, name: 'The Plan With the Biggest Number', icon: '💳', fx: { price: 1.3 },
    desc: 'Price per token ×1.3. The top plan, the one with "20×" in the name. Same tokens, fancier invoice. Chat loves a bigger bill.', req: function (s) { return SW.past(s, 0.4); } },
  { id: 'greenscreen', lvl: 5, costMul: 5, name: 'Green Screen', icon: '🟩', fx: { mocapPow: 1.5 },
    desc: 'Mocap takes are worth ×1.5. The agents can finally tell you apart from the couch.', req: function (s) { return s.stats.mocapTakes >= 10; } },
  { id: 'persist', lvl: 5, costMul: 6, name: 'Persistent Mode (Global)', icon: '♾️', fx: { spellDur: 1.2 },
    desc: 'Every spell lasts 20% longer. They do not stop until it matches.', req: function (s) { return s.stats.spells >= 200; } },
  { id: 'qa', lvl: 5, costMul: 6, name: 'Unpaid QA Discord', icon: '🧪', fx: { shipPow: 1.5 },
    desc: 'Shipping a beta pays out ×1.5. 1,204 members, 3 of them active.', req: function (s) { return s.stats.ships >= 2; } },
  { id: 'contract', lvl: 5, costMul: 9, name: 'Streaming Platform Bonus', icon: '📝', fx: { clout: 1.3 },
    desc: 'Clout ×1.3. The platform pays you to stream yourself paying for tokens.', req: function (s) { return s.run.viewers >= 2.0e4; } },

  { id: 'cap128', lvl: 5, costMul: 7, name: 'Sub-Agent Limit: 128', icon: '🔢', fx: { swarmPow: 1.5, price: 1.1 },
    desc: 'Swarm spells ×1.5 tokens, price ×1.1. An engineer told you to raise it. They also said it burns usage very fast. You heard the first part.', req: function (s) { return (s.stats.spell.swarm || 0) >= 15; } },

  /* ---------------------------------------------------------------- L6 */
  { id: 'maxall', lvl: 6, costMul: 5, name: 'Max Effort (Everything)', icon: '💪', fx: { tok: 1.4 },
    desc: 'Tokens ×1.4. They were not trying before.', req: function (s) { return SW.past(s, 0.4); } },
  { id: 'hyperprompting', lvl: 6, costMul: 4, name: 'Hyperprompting', icon: '🧠', fx: { click: 2, clickPct: 0.02 },
    desc: 'Prompts ×2, and +2% of a second of clout per prompt. Mentally draining. Extremely billable.', req: function (s) { return s.stats.prompts >= 1500; } },
  { id: 'translatorUp', lvl: 6, costMul: 7, name: 'The Translator', icon: '🗣️', fx: { slop: 1.5 },
    desc: 'Slop ×1.5. Turns your garbage prompts into proper ones.', req: function (s) { return SW.past(s, 0.5); } },
  { id: 'standingdesk', lvl: 6, costMul: 6, name: 'Standing Desk', icon: '🧍', fx: { cdMult: 0.9 },
    desc: 'Spells recharge 10% faster. You stand up to yell now.', req: function (s) { return s.stats.spells >= 300; } },

  /* ---------------------------------------------------------------- L7 */
  { id: 'priority', lvl: 7, costMul: 5, name: 'Priority Lane', icon: '🚨', fx: { price: 1.3, tok: 1.1 },
    desc: 'Price ×1.3, tokens ×1.1. Skip the line. The line was also you.', req: function (s) { return SW.past(s, 0.4); } },
  { id: 'chiller', lvl: 7, costMul: 6, name: 'Industrial Chiller', icon: '🧊', fx: { cap: 1.4 },
    desc: 'PC capacity ×1.4. It is louder than you.', req: function (s) { return s.stats.crashes >= 1 || s.run.flags.warm; } },
  { id: 'merch', lvl: 7, costMul: 8, name: 'Merch Line', icon: '👕', fx: { clout: 1.3 },
    desc: 'Clout ×1.3. The hoodie has a second hoodie on it.', req: function (s) { return s.run.viewers >= 1.0e5; } },
  { id: 'dictionary', lvl: 7, costMul: 7, name: 'Read a Dictionary', icon: '📕', fx: { slop: 1.3, click: 1.5 },
    desc: 'Slop ×1.3, prompts ×1.5. A DICTIONARY?!', req: function (s) { return (s.stats.spell.bigwords || 0) >= 1 || SW.past(s, 0.55); } },

  /* ---------------------------------------------------------------- L8 */
  { id: 'thinkall', lvl: 8, costMul: 5, name: 'Thinking Tokens (Everything)', icon: '💭', fx: { tok: 1.5, slop: 0.85 },
    desc: 'Tokens ×1.5, slop ×0.85. Bills its own inner monologue.', req: function (s) { return SW.past(s, 0.4); } },
  { id: 'statue', lvl: 8, costMul: 8, name: 'Your Clip on a Lab Monitor', icon: '🗽', fx: { viewers: 1.3 },
    desc: 'Viewers ×1.3. A lab plays your 52-cars clip on loop in the office. As a warning.', req: function (s) { return s.run.viewers >= 3.0e5; } },
  { id: 'notepad2', lvl: 8, costMul: 7, name: 'Second Notepad Window', icon: '🪟', fx: { slots: 3 },
    desc: 'Three more lines in SPELLS.txt. The second window is also titled SPELLS.txt.', req: function (s) { return Object.keys(s.spellsKnown).length >= 50; } },

  /* ---------------------------------------------------------------- L9 */
  { id: 'agi', lvl: 9, costMul: 6, name: 'AGI (Marketing Definition)', icon: '🧬', fx: { tok: 1.5, price: 1.2 },
    desc: 'Tokens ×1.5, price ×1.2. Declared by a press release. Legally binding nowhere.', req: function (s) { return SW.past(s, 0.45); } },
  { id: 'producers', lvl: 9, costMul: 7, name: 'Real Devs in Your Discord', icon: '🧑‍💻', fx: { sk: [0.5, 0.5, 0.5, 0.5] },
    desc: 'Every team skill +0.5. Real engineers hang out in your Discord now and quietly fix things.', req: function (s) { return SW.typesOwned(s) >= 8; } },
  { id: 'brandeal', lvl: 9, costMul: 9, name: 'Brand Deal With a Datacenter', icon: '🤝', fx: { cap: 1.3, clout: 1.2 },
    desc: 'PC capacity ×1.3, clout ×1.2. Your face is on a cooling tower.', req: function (s) { return s.run.viewers >= 1.0e6; } },

  /* --------------------------------------------------------------- L10+ */
  { id: 'sovereign', lvl: 10, costMul: 6, name: 'A Reserved GPU Region', icon: '🏛️', fx: { price: 1.3 },
    desc: 'Price ×1.3. A lab reserved a whole region of GPUs for your stream.', req: function (s) { return SW.past(s, 0.4); } },
  { id: 'documentary', lvl: 10, costMul: 8, name: 'Documentary Crew', icon: '🎬', fx: { viewers: 1.3, hypeDecay: 1.2 },
    desc: 'Viewers ×1.3, hype fades 20% slower. They film you yelling at a notepad.', req: function (s) { return s.run.viewers >= 3.0e6; } },
  { id: 'nextdoor', lvl: 10, costMul: 7, name: 'Buy the House Next Door', icon: '🏡', fx: { cap: 1.5 },
    desc: 'PC capacity ×1.5. For the PCs.', req: function (s) { return SW.hwCount(s) >= 100; } },
  { id: 'turbo', lvl: 11, costMul: 6, name: 'Turbo Mode (Everything)', icon: '🚀', fx: { tok: 1.5 },
    desc: 'Tokens ×1.5. Faster than fast mode. Same price as fast mode (higher).', req: function (s) { return SW.past(s, 0.4); } },
  { id: 'uplink', lvl: 11, costMul: 8, name: 'Satellite Uplink', icon: '📡', fx: { viewers: 1.25 },
    desc: 'Viewers ×1.25. Ships at sea watch the bill now.', req: function (s) { return s.run.viewers >= 1.0e7; } },
  { id: 'lawyers', lvl: 11, costMul: 7, name: 'Lawyers for the Water Utility Letters', icon: '⚖️', fx: { load: 0.9 },
    desc: 'PC load ×0.9. The lawyers found you better cooling, somehow.', req: function (s) { return (s.stats.spell.melt || 0) >= 3 || (s.stats.spell.lake || 0) >= 3; } },
  { id: 'frontier', lvl: 12, costMul: 6, name: 'Early Access DMs', icon: '🧪', fx: { tok: 1.5, price: 1.2 },
    desc: 'Tokens ×1.5, price ×1.2. An engineer DMs you new models a week early. They are the same models.', req: function (s) { return SW.past(s, 0.4); } },
  { id: 'tour', lvl: 12, costMul: 8, name: 'World Tour (Online)', icon: '🗺️', fx: { viewers: 1.3 },
    desc: 'Viewers ×1.3. A different time zone every hour.', req: function (s) { return s.run.viewers >= 3.0e7; } },
  { id: 'tower', lvl: 13, costMul: 7, name: 'Cooling Tower', icon: '🏗️', fx: { cap: 1.6 },
    desc: 'PC capacity ×1.6. Visible from space. Your logo is on it.', req: function (s) { return SW.hwCount(s) >= 150; } },
  { id: 'loyalty', lvl: 13, costMul: 8, name: 'Comped Tokens', icon: '🎟️', fx: { price: 0.9, tok: 1.25 },
    desc: 'Tokens ×1.25 at 90% of the price. A lab comped your usage. Mostly.', req: function (s) { return SW.past(s, 0.5); } },
  { id: 'office', lvl: 14, costMul: 8, name: 'Guest on Every Tech Podcast', icon: '🎙️', fx: { viewers: 1.4, clout: 1.2 },
    desc: 'Viewers ×1.4, clout ×1.2. Two hours about prompting. You yelled once. It was the best part.', req: function (s) { return s.run.viewers >= 1.0e8; } },
  { id: 'broadcast', lvl: 15, costMul: 8, name: 'Planetary Broadcast', icon: '📺', fx: { viewers: 1.5 },
    desc: 'Viewers ×1.5. Every screen on Earth, including the microwaves.', req: function (s) { return s.run.viewers >= 3.0e8; } },
  { id: 'fusion', lvl: 15, costMul: 7, name: 'Fusion Reactor (Prototype)', icon: '🔆', fx: { cap: 2 },
    desc: 'PC capacity ×2. It works most of the time.', req: function (s) { return SW.hwCount(s) >= 200; } },
  { id: 'unlimited', lvl: 16, costMul: 7, name: 'Unlimited Plan (Not Unlimited)', icon: '♾️', fx: { tok: 1.5 },
    desc: 'Tokens ×1.5. The fine print is 400 pages. An agent read it. It cried.', req: function (s) { return SW.past(s, 0.4); } },
  { id: 'finalup', lvl: 17, costMul: 8, name: 'The Last Upgrade', icon: '🏁', fx: { slop: 2, tok: 1.3 },
    desc: 'Slop ×2, tokens ×1.3. There are no more upgrades after this. There is only the bill.', req: function (s) { return SW.past(s, 0.5); } }
];
SW.C.UPGRADE_COST = { base: 20, ratio: 3.06 };
SW.C.UPGRADES.forEach(function (u) {
  u.cost = Math.round(SW.C.UPGRADE_COST.base * Math.pow(SW.C.UPGRADE_COST.ratio, u.lvl) * (u.costMul || 1));
});

// Per-model upgrades: generated from SW.C.TIER_UPS for every model.
SW.C.AGENTS.forEach(function (a) {
  SW.C.TIER_UPS.forEach(function (t, k) {
    SW.C.UPGRADES.push({
      id: 't_' + a.id + '_' + k, tier: a.id, lvl: a.lvl, name: a.name + ': ' + t.name, icon: a.icon,
      cost: Math.round(a.cost * t.mult), fx: {}, tierTok: 2, tierPrice: t.price,
      desc: a.name + ' tokens ×2' + (t.price > 1 ? ', price ×' + t.price : '') + '. ' + t.joke,
      req: (function (id, at) { return function (s) { return (s.run.agents[id] || 0) >= at; }; })(a.id, t.at)
    });
  });
});

/* ---------------------------------------------- aura (permanent) upgrades
   Aura comes from scrapping games: more for using the whole limit,
   for perfection, for shipped betas and for peak viewers. Every point of
   lifetime aura also gives about +1% clout and +0.5% tokens forever, with diminishing returns (it tops out at ×4 clout and ×2.5 tokens). */
SW.C.AURA_CLOUT = 0.01;
SW.C.AURA_TOK = 0.005;
SW.C.AURA_SOFT = 300; // diminishing returns: the bonus tops out at ×4 clout and ×2.5 tokens
SW.C.AURA_UPS = [
  { id: 'muscle',    cost: 5,   name: 'Muscle Memory',          desc: 'Start every game with 10 Autocompletr 0.5 and 5 Yapper-3 Mini.' },
  { id: 'autogit',   cost: 8,   name: 'Auto-Git',               desc: 'A checkpoint saves itself every 30s, forever.' },
  { id: 'genp',      cost: 8,   name: 'Generational Prompter',  desc: 'Prompts ×2.' },
  { id: 'mods4l',    cost: 10,  name: 'Chat Mods for Life',     desc: 'Auto-PAUSE at 97% heat from the first second of every game.' },
  { id: 'pitch',     cost: 12,  name: 'Load a Little Extra',    desc: 'Every game gets 10% more spend limit on top. Raising the limit still counts the normal one.' },
  { id: 'swarmlord', cost: 12,  name: 'Swarmlord',              desc: 'SWARM IT lasts 50% longer.' },
  { id: 'persistA',  cost: 15,  name: 'Persistent Agents',      desc: 'Offline progress at 100% instead of 50%.' },
  { id: 'preinstall', cost: 15, name: 'Preinstalled Programs',  desc: 'Start every game with Sketchpad, Mockup Board, Agent Hangout, Terminal and Streamer Studio installed.' },
  { id: 'slots1',    cost: 15,  name: 'Bigger Notepad',         desc: 'Two more lines in SPELLS.txt, forever.' },
  { id: 'hypelord',  cost: 20,  name: 'Hype Lord',              desc: 'Hype fades 40% slower.' },
  { id: 'headhunter', cost: 20, name: 'Engineers on Speed Dial', desc: 'Every team skill +0.5. Somebody who knows things always picks up.' },
  { id: 'inherit',   cost: 25,  name: 'Clip Channel Payout',    desc: 'Start every game with some clout: 500 in arc 0, more in every arc after.' },
  { id: 'autoswarm', cost: 25,  name: 'Auto-Swarm',             desc: 'Casts SWARM IT by itself when it is in SPELLS.txt, ready, and heat is under 55%.' },
  { id: 'pitch2',    cost: 30,  name: 'Forget About the Tokens', desc: 'Every game gets another 15% spend limit on top. You already loaded it.' },
  { id: 'autocook',  cost: 30,  name: 'Auto-Cook',              desc: 'Casts MEGA COOK by itself when it is in SPELLS.txt, ready, and heat is under 70%.' },
  { id: 'blendsave', cost: 30,  name: 'Blender Autosave',       desc: 'A THOUSAND BLENDERS keeps its assets even if your PC crashes.' },
  { id: 'suit',      cost: 30,  name: 'Mocap Suit',             desc: 'Mocap takes are worth ×2. It has the little balls on it.' },
  { id: 'thermal',   cost: 35,  name: 'Thermal Tolerance',      desc: 'PC capacity ×2.' },
  { id: 'house',     cost: 35,  name: 'Whole-House Network',    desc: 'MULTI-PC MY PC lasts twice as long. The fridge is a node now.' },
  { id: 'release',   cost: 40,  name: 'Release Manager',        desc: 'Ships every beta the moment it is ready.' },
  { id: 'rolodex',   cost: 40,  name: 'Everyone Wants on Stream', desc: 'Random events happen 50% more often.' },
  { id: 'slots2',    cost: 45,  name: 'Third Monitor',          desc: 'Three more lines in SPELLS.txt, forever.' },
  { id: 'overmind',  cost: 45,  name: 'Zerg Overmind',          desc: 'ZERG IT and ZERG RUSH recharge 40% faster.' },
  { id: 'context',   cost: 60,  name: 'Infinite Context',       desc: 'Slop ×3.' },
  { id: 'kevin',     cost: 80,  name: "Kevin's Blessing",       desc: 'Kevin makes ×10 tokens. Kevin approves.' },
  { id: 'omnisc',    cost: 100, name: 'Prompt Omniscience',     desc: 'Every spell recharges 25% faster.' },
  { id: 'fame',      cost: 100, name: 'Household Name',         desc: 'Viewers ×1.5.' },
  { id: 'pitch3',    cost: 120, name: 'Not Pinching Pennies',   desc: 'Every game gets another 25% spend limit on top.' },
  { id: 'legend',    cost: 150, name: 'Living Legend',          desc: 'Clout ×2.' },
  { id: 'billart',   cost: 200, name: 'The Bill Is Art',        desc: 'Tokens ×1.5. Museums want the receipt.' }
];
