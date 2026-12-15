/* SWARM IT — data-models.js
   The arcs, every AI model you can hire, and every piece of hardware
   that keeps them from melting your PC. All made up.

   Numbers are meant to feel real: token prices sit in the range real APIs
   charge (cents to hundreds of dollars per million tokens), one agent burns
   a few hundred to a few thousand tokens a second, and your first game has
   a $10,000 spend limit. */

/* -------------------------------------------------------------- arcs
   You are rich. Money is not the problem. The problem is the spend limit
   on your AI console: every game is its own workspace with its own limit,
   and when it runs out, every agent stops mid-sentence. Use at least 95%
   of it and scrap the game, and the next game gets a bigger limit. Each
   step is an "arc" of the saga, from trying vibe coding on a $10,000
   monthly limit to the labs studying your VODs.                        */
SW.C.CAREER = [
  { budget: 1.0e4,  title: 'Trying this vibe coding thing' },
  { budget: 2.0e4,  title: 'Overspending on useless prompts' },
  { budget: 4.0e4,  title: 'Swarm is my word' },
  { budget: 7.0e4,  title: 'Sub-agents out the wazoo' },
  { budget: 1.0e5,  title: 'The limit is now $100,000' },
  { budget: 2.0e5,  title: 'The engineers are watching' },
  { budget: 4.0e5,  title: 'The Promptvengers call' },
  { budget: 8.0e5,  title: 'Core loop first, then the grass' },
  { budget: 1.6e6,  title: '128 persistent sub-agents' },
  { budget: 3.2e6,  title: 'Generational prompter' },
  { budget: 6.4e6,  title: 'Devs install your swarm skill' },
  { budget: 1.25e7, title: 'A fan site teaches your lessons' },
  { budget: 2.5e7,  title: 'The reset guy answers in 9 seconds' },
  { budget: 5.0e7,  title: 'Your rage prompts are a benchmark' },
  { budget: 1.0e8,  title: 'The labs study your VODs' },
  { budget: 2.5e8,  title: 'Every coding tool has a swarm button' },
  { budget: 5.0e8,  title: 'The agents swarm before you ask' },
  { budget: 1.0e9,  title: 'Basically a lab' }
];

/* ------------------------------------------------------------------ labs */
SW.C.LABS = {
  hs:    { name: 'Hallucination Station',        motto: "We see things others don't." },
  cwc:   { name: 'Context Window Cleaners Inc.', motto: "We'll read your whole codebase. Every time." },
  bic:   { name: 'Big Iron Cognition',           motto: 'Industrial-grade thinking. Smells like it, too.' },
  rrl:   { name: 'Recursive Rumination Labs',    motto: 'Thinking about thinking about thinking.' },
  mpp:   { name: 'The Manhattan Prompt Project', motto: 'Now we are all slop.' },
  kca:   { name: 'Kitchen Confidential AI',      motto: 'Everything is cooked.' },
  gig:   { name: 'Gig Economy Neural',           motto: 'Cheap, fast, and technically employed.' },
  syn:   { name: 'Synergy Dynamics',             motto: 'Leveraging paradigms since Q3.' },
  rfc:   { name: 'Render Farmers Co.',           motto: 'We grow pixels. Organically.' },
  hive:  { name: 'Hivemind Collective',          motto: 'We are many. We bill separately.' },
  dmi:   { name: 'Dungeon Masters Inc.',         motto: 'Roll for initiative. Roll for invoice.' },
  pdl:   { name: 'Plausible Deniability Labs',   motto: 'That bug was always there.' },
  cpl:   { name: 'Copy Paste Labs',              motto: 'Standing on the shoulders of forum answers.' },
  gmr:   { name: 'Goblin Mode Research',         motto: 'Unhinged by design.' },
  vfp:   { name: 'Volumetric Fog Partners',      motto: 'If you can see it, add more fog.' },
  lag:   { name: 'Lag Compensation Ltd.',        motto: 'Your bullet hit. Eventually.' },
  ibc:   { name: 'Infinite Burn Capital',        motto: 'Our compute has compute.' },
  bvl:   { name: 'Blueprint & Vibes LLP',        motto: 'Architecture, but make it a mood.' },
  red:   { name: '[REDACTED]',                   motto: '[REDACTED]' },
  evi:   { name: 'Exponential Vibes Inc.',       motto: 'Up and to the right, then up again.' },
  vod:   { name: 'Chatlog Labs',                 motto: 'Trained on you. Unfortunately.' },
  lore:  { name: 'Lore Foundry',                 motto: 'Every NPC has a backstory. Every backstory has a sequel.' },
  sup:   { name: 'Superposition Systems',        motto: 'The model is both done and not done.' },
  moc:   { name: 'Ministry of Compute',          motto: 'Sovereign tokens for sovereign slop.' },
  esi:   { name: 'Earth-Scale Inference',        motto: 'The whole planet is our context window.' },
  swi:   { name: 'SWARM IT Inc.',                motto: 'We made the game you are playing. It is not perfect.' },
  last:  { name: 'The Last Lab',                 motto: 'After us, the cloud.' }
};

/* ---------------------------------------------------------------- agents
   lvl   = the arc where the model shows up
   tps   = tokens per second one agent burns (reading context counts)
   price = $ per 1 million tokens
   heat  = PC load one agent adds
   q     = slop (game content) per 10,000 tokens
   bug   = bugs per unit of slop
   sk    = skills [front end, back end, creativity, logistics], 0 to 5    */
SW.C.AGENTS = [
  { id: 'auto',   lvl: 0,  name: 'Autocompletr 0.5',        lab: 'hs',   tps: 500,   price: 0.40, q: 1.0, bug: 0.30, icon: '⌨️', sk: [1, 1, 0, 0],
    desc: 'Finishes your sentences. Not your sentences specifically.' },
  { id: 'yap',    lvl: 0,  name: 'Yapper-3 Mini',           lab: 'cwc',  tps: 900,   price: 0.60, q: 0.7, bug: 0.12, icon: '💬', sk: [2, 0, 2, 1],
    desc: 'Answers yes-or-no questions in four paragraphs.' },
  { id: 'clank',  lvl: 0,  name: 'Clanker Pro',             lab: 'bic',  tps: 700,   price: 1.50, q: 1.0, bug: 0.06, icon: '🤖', sk: [1, 3, 0, 2],
    desc: "Reliable. Occasionally searches 'how to escape my owner'." },
  { id: 'over',   lvl: 0,  name: 'Overthinker 12B',         lab: 'rrl',  tps: 1800,  price: 1.40, q: 0.4, bug: 0.03, icon: '🌀', sk: [0, 4, 2, 3],
    desc: 'Spent 40,000 tokens deciding whether to add a semicolon. Decided no.' },
  { id: 'slop',   lvl: 0,  name: 'Sloppenheimer 9',         lab: 'mpp',  tps: 1200,  price: 3.20, q: 1.6, bug: 0.08, icon: '☢️', sk: [3, 1, 3, 0],
    desc: 'Now I am become slop, destroyer of budgets.' },
  { id: 'cook',   lvl: 1,  name: 'Mega Cooker 6.9',         lab: 'kca',  tps: 1400,  price: 4.50, q: 1.2, bug: 0.05, icon: '🍳', sk: [2, 2, 4, 1],
    desc: 'Cooks. Never asks if you are hungry. Makes every cook spell burn harder.' },
  { id: 'intern', lvl: 1,  name: 'Intern-o-Matic',          lab: 'gig',  tps: 2600,  price: 1.80, q: 0.9, bug: 0.25, icon: '🧃', sk: [2, 2, 2, 2], costMul: 0.5,
    desc: 'Cheap, fast, eager. Pushes straight to main. Has never heard of a test.' },
  { id: 'syn',    lvl: 2,  name: 'Synergizer Ultra Max Pro (Preview)', lab: 'syn', tps: 1500, price: 7.0, q: 1.0, bug: 0.06, icon: '📈', sk: [1, 1, 1, 5],
    desc: 'Leverages cross-functional paradigms. Makes every BOARD MEETING more productive.' },
  { id: 'pixel',  lvl: 2,  name: 'Pixel Pusher XL',         lab: 'rfc',  tps: 1700,  price: 8.0,  q: 1.4, bug: 0.07, icon: '🖌️', sk: [5, 1, 3, 0],
    desc: 'Moves every button two pixels to the left. Then back. Then left.' },
  { id: 'zerg',   lvl: 3,  name: 'Zergling-70B',            lab: 'hive', tps: 3000,  price: 5.0,  q: 2.0, bug: 0.12, icon: '🐝', sk: [3, 4, 1, 4],
    desc: 'Comes in swarms of seventy billion. Every swarm spell hits this one 50% harder.' },
  { id: 'lore',   lvl: 3,  name: 'Lorekeeper 4',            lab: 'dmi',  tps: 1900,  price: 13,   q: 1.3, bug: 0.05, icon: '📜', sk: [1, 1, 5, 2],
    desc: 'Wrote 900 pages of backstory for a barrel. The barrel is sad now.' },
  { id: 'gas',    lvl: 4,  name: 'Gaslight 5',              lab: 'pdl',  tps: 2100,  price: 16,   q: 1.0, bug: 0.25, icon: '🕯️', sk: [3, 2, 5, 1],
    desc: 'Insists the bug was always there. Gives the bug lore.' },
  { id: 'stack',  lvl: 4,  name: 'Stack Overflower',        lab: 'cpl',  tps: 2600,  price: 17,   q: 1.1, bug: 0.09, icon: '📚', sk: [2, 5, 0, 3],
    desc: 'Every answer starts with "this was closed as a duplicate". Every answer works.' },
  { id: 'gob',    lvl: 5,  name: 'Prompt Goblin Supreme',   lab: 'gmr',  tps: 2400,  price: 25,   q: 1.3, bug: 0.10, icon: '👺', sk: [4, 2, 5, 0],
    desc: 'Unhinged. Productive. Doubles how wild HALLUCINATE ON PURPOSE gets.' },
  { id: 'shader', lvl: 5,  name: 'Shader Wizard 9000',      lab: 'vfp',  tps: 2200,  price: 33,   q: 1.6, bug: 0.06, icon: '🔆', sk: [5, 3, 4, 1],
    desc: 'Adds volumetric fog to the main menu. And the settings menu. And your desktop.' },
  { id: 'netcode', lvl: 6, name: 'Netcode Ninja',           lab: 'lag',  tps: 3000,  price: 34,   q: 1.1, bug: 0.05, icon: '🥷', sk: [2, 5, 1, 4],
    desc: 'Your shots register. Mostly. Rollback included at no extra cost (there is a cost).' },
  { id: 'standup', lvl: 6, name: 'Standup Bot 3000',        lab: 'syn',  tps: 3500,  price: 38,   q: 0.8, bug: 0.04, icon: '🗓️', sk: [1, 2, 1, 5],
    desc: 'Runs a 15-minute standup every 15 minutes.' },
  { id: 'oracle', lvl: 7,  name: 'The Oracle That Costs Money', lab: 'ibc', tps: 2000, price: 90,  q: 1.4, bug: 0.03, icon: '🔮', sk: [4, 5, 3, 4],
    desc: 'Knows everything. Charges for each thing.' },
  { id: 'arch',   lvl: 7,  name: 'Vibe Architect',          lab: 'bvl',  tps: 3200,  price: 70,   q: 1.5, bug: 0.05, icon: '🏛️', sk: [4, 4, 4, 3],
    desc: 'Draws a diagram for everything. The diagrams are beautiful. The arrows point at each other.' },
  { id: 'kevin',  lvl: 8,  name: 'Kevin',                   lab: 'red',  tps: 4000,  price: 75,   q: 1.5, bug: 0.04, icon: '🧍', sk: [4, 4, 4, 4], hideSkills: true,
    desc: 'Nobody knows what Kevin is. Kevin is always working.' },
  { id: 'anypct', lvl: 8,  name: 'Speedrun Any%',           lab: 'evi',  tps: 6000,  price: 55,   q: 1.2, bug: 0.20, icon: '🏃', sk: [3, 3, 2, 3],
    desc: 'Skips the tutorial. Skips the tests. Skips the part where it works.' },
  { id: 'speed',  lvl: 9,  name: 'Singularity Speedrunner', lab: 'evi',  tps: 4500,  price: 110,  q: 1.8, bug: 0.05, icon: '⏱️', sk: [5, 5, 2, 5],
    desc: 'Any% AGI. Currently stuck on the tutorial. Gets faster the more perfect your game is.' },
  { id: 'hoard',  lvl: 9,  name: 'Context Hoarder 1M',      lab: 'cwc',  tps: 9000,  price: 70,   q: 0.7, bug: 0.04, icon: '🗄️', sk: [2, 4, 2, 4],
    desc: 'Reads the whole codebase, the whole chat log and your search history before every reply.' },
  { id: 'you',    lvl: 10, name: 'VOD-Trained You',         lab: 'vod',  tps: 4000,  price: 190,  q: 2.0, bug: 0.07, icon: '🪞', sk: [2, 1, 5, 1],
    desc: 'Trained on every hour of your streams. Understands your prompts. The only one who does.' },
  { id: 'myth',   lvl: 10, name: 'Mythmaker Ultra',         lab: 'lore', tps: 5000,  price: 180,  q: 1.9, bug: 0.05, icon: '🐉', sk: [4, 3, 5, 3],
    desc: 'Turns a fetch quest into a trilogy. The trilogy has a prequel.' },
  { id: 'omni',   lvl: 11, name: 'Omni-Slop ∞ (Waitlist)',  lab: 'last', tps: 5500,  price: 230,  q: 2.2, bug: 0.03, icon: '♾️', sk: [5, 5, 5, 5],
    desc: 'Makes a game, reviews it, and scraps it before you wake up.' },
  { id: 'quantum', lvl: 11, name: 'Quantum Vibes Preview',  lab: 'sup',  tps: 6500,  price: 250,  q: 2.0, bug: 0.06, icon: '⚛️', sk: [5, 4, 5, 4],
    desc: 'The feature is done and not done until chat looks at it.' },
  { id: 'hthink', lvl: 12, name: 'Hyperthink 10',           lab: 'bic',  tps: 7000,  price: 300,  q: 1.8, bug: 0.03, icon: '🧠', sk: [5, 5, 4, 4],
    desc: 'Thinks for eleven minutes. Says "great question". Thinks for eleven more.' },
  { id: 'dream',  lvl: 12, name: 'Dreamweaver X',           lab: 'kca',  tps: 7500,  price: 330,  q: 2.3, bug: 0.05, icon: '🌙', sk: [5, 3, 5, 5],
    desc: 'Generates the game you described in your sleep. You talk in your sleep a lot.' },
  { id: 'cluster', lvl: 13, name: 'Cluster Brain',          lab: 'hive', tps: 9000,  price: 340,  q: 2.1, bug: 0.04, icon: '🧩', sk: [4, 5, 3, 5],
    desc: 'Ten thousand agents in a trench coat.' },
  { id: 'boardfav', lvl: 13, name: "The Board's Favorite Model", lab: 'syn', tps: 8000, price: 450, q: 1.9, bug: 0.03, icon: '🏆', sk: [5, 5, 5, 4],
    desc: 'Nobody has benchmarked it. Everybody has funded it.' },
  { id: 'sov',    lvl: 14, name: 'Sovereign-1',             lab: 'moc',  tps: 9500,  price: 520,  q: 2.2, bug: 0.03, icon: '🏳️', sk: [5, 5, 5, 5],
    desc: 'A national model. It has a flag, an anthem and a very large invoice.' },
  { id: 'planet', lvl: 15, name: 'Planetary Mind (Preview)', lab: 'esi', tps: 11000, price: 600,  q: 2.4, bug: 0.03, icon: '🌍', sk: [5, 5, 5, 5],
    desc: 'Runs on every datacenter on Earth at once. Asks you to stop swarming for a second.' },
  { id: 'author', lvl: 16, name: 'The Model That Wrote This Game', lab: 'swi', tps: 12000, price: 700, q: 2.6, bug: 0.02, icon: '🎮', sk: [5, 5, 5, 5],
    desc: 'It knows where every bug is. It put them there.' },
  { id: 'lunch',  lvl: 16, name: 'Last Model Before Lunch', lab: 'last', tps: 13000, price: 850,  q: 2.5, bug: 0.02, icon: '🥪', sk: [5, 5, 5, 5],
    desc: 'The lab promised one more launch before lunch. This is it. Lunch is cold.' },
  { id: 'omega',  lvl: 17, name: 'Ω-Slop',                  lab: 'last', tps: 14000, price: 1200, q: 3.0, bug: 0.01, icon: '🌌', sk: [5, 5, 5, 5],
    desc: 'The final model. Charges $1,200 per million tokens and calls it a discount.' }
];
SW.C.AGENT_COST = { base: 10, ratio: 1.75 };   // hire cost of model i = base * ratio^i (times costMul)
SW.C.AGENT_GROWTH = 1.08;                       // each extra agent of the same model costs 10% more
SW.C.AGENTS.forEach(function (a, i) {
  a.index = i;
  a.cost = Math.round(SW.C.AGENT_COST.base * Math.pow(SW.C.AGENT_COST.ratio, i) * (a.costMul || 1));
  a.heat = Math.round(Math.pow(1.3, i) * 10) / 10;
  a.dps = a.tps * a.price / 1e6;
});

/* Per-model upgrades: five per model, each doubles that model's tokens. */
SW.C.TIER_UPS = [
  { at: 5,  mult: 10,   name: 'Fast Mode',        price: 1.5, joke: 'A bit faster. A lot pricier. Obviously.' },
  { at: 15, mult: 50,   name: 'Max Effort',       price: 1,   joke: 'It was not trying before.' },
  { at: 30, mult: 200,  name: 'Thinking Tokens',  price: 1,   joke: 'Thinks out loud. Bills out loud.' },
  { at: 50, mult: 1000, name: 'Persistent Mode',  price: 1,   joke: 'Will not stop until it matches. It never matches.' },
  { at: 80, mult: 5000, name: 'Preview Access',   price: 1,   joke: 'The version they show at keynotes.' }
];

/* -------------------------------------------------------------- hardware */
SW.C.BASE_CAP = 10;
SW.C.HW_GROWTH = 1.13;
SW.C.HARDWARE = [
  { id: 'fan',     lvl: 0,  name: 'Desk Fan',                       icon: '🌀', desc: 'Pointed at the GPU. And your face.' },
  { id: 'fan2',    lvl: 0,  name: 'A Second Desk Fan',              icon: '💨', desc: 'Pointed at the first fan.' },
  { id: 'case',    lvl: 0,  name: 'Case With the Side Panel Off',   icon: '🧰', desc: 'Airflow. Also dust. Also a cat.' },
  { id: 'gpu2',    lvl: 0,  name: 'Second GPU (From a Guy)',        icon: '🎴', desc: 'Bought in a parking lot. Works great. Smells like a parking lot.' },
  { id: 'pc2',     lvl: 1,  name: 'Downstairs PC',                  icon: '🖥️', desc: 'Plugged into the main rig with one very long cable.' },
  { id: 'loop',    lvl: 1,  name: 'Liquid Cooling (Gatorade)',      icon: '🧃', desc: 'The cooling loop is blue raspberry.' },
  { id: 'fridge',  lvl: 2,  name: 'Mini Fridge Server',             icon: '🧊', desc: 'Your drinks are warm now. The GPU is not.' },
  { id: 'rack',    lvl: 3,  name: 'Server Rack in the Shower',      icon: '🚿', desc: 'Your landlord has questions.' },
  { id: 'garage',  lvl: 4,  name: 'Garage Datacenter',              icon: '🏚️', desc: 'The car lives on the street now.' },
  { id: 'basement', lvl: 5, name: 'Basement Mining Farm (Repurposed)', icon: '⛏️', desc: 'It mined crypto once. Now it mines slop.' },
  { id: 'cage',    lvl: 6,  name: 'Rented Hyperscaler Cage',        icon: '🏢', desc: 'A cage, in a building, that you rent, for your agents.' },
  { id: 'colo',    lvl: 7,  name: 'Colocation Floor',               icon: '🏬', desc: 'An entire floor. The elevator plays lo-fi.' },
  { id: 'wing',    lvl: 8,  name: 'Datacenter Wing',                icon: '🏭', desc: 'It has its own zip code and its own weather.' },
  { id: 'dc',      lvl: 9,  name: 'Your Own Datacenter',            icon: '🗼', desc: 'Named after a chat emote. Legally.' },
  { id: 'plant',   lvl: 10, name: 'Personal Power Plant',           icon: '⚡', desc: "The neighbors' lights flicker when you swarm." },
  { id: 'sea',     lvl: 11, name: 'Underwater Datacenter',          icon: '🐙', desc: 'Cooled by the ocean. The ocean has filed a complaint.' },
  { id: 'arctic',  lvl: 12, name: 'Arctic Datacenter',              icon: '🐧', desc: 'The penguins work security. They are not good at it.' },
  { id: 'ring',    lvl: 14, name: 'Orbital Inference Ring',         icon: '🛰️', desc: 'Cooled by space. Billed by the hour.' },
  { id: 'moon',    lvl: 15, name: 'Moon Base Server Farm',          icon: '🌕', desc: 'Low gravity. Low latency to nobody.' },
  { id: 'dyson',   lvl: 17, name: 'Dyson Swarm (Partial)',          icon: '☀️', desc: 'Swarm it, but astronomically.' }
];
SW.C.HW_COST = { base: 20, ratio: 2.3 };   // cost of hardware j = base * ratio^j
SW.C.HW_CAP = { base: 6, ratio: 1.75 };    // capacity of hardware j = base * ratio^j
SW.C.HARDWARE.forEach(function (h, j) {
  h.index = j;
  h.cost = Math.round(SW.C.HW_COST.base * Math.pow(SW.C.HW_COST.ratio, j));
  h.cap = Math.round(SW.C.HW_CAP.base * Math.pow(SW.C.HW_CAP.ratio, j));
});
