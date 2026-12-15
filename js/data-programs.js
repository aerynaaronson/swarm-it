/* SWARM IT — data-programs.js
   The tech tree. Programs are installed with clout and reset when you
   scrap a game. A program only runs when you own a model whose skills
   meet its needs (need: [[skill index, level], ...]); the more of your
   tokens come from models that can use it, and the more they beat the
   bar, the stronger it runs. Skill index: 0 front end, 1 back end,
   2 creativity, 3 logistics. fx.sk adds to team skills.

   lane = row of the tree, lvl = the arc where it shows up.
   Cost scales with the level: about 30 × 3^lvl clout (times costMul). */

SW.C.SKILLS = [
  { id: 'fe', name: 'Front end',  desc: 'Menus, UI and how the game feels in your hands.' },
  { id: 'be', name: 'Back end',   desc: 'Netcode, loot tables and saves: everything nobody sees until it breaks.' },
  { id: 'cr', name: 'Creativity', desc: 'Art, animation, lore and the second moon.' },
  { id: 'lo', name: 'Logistics',  desc: 'Planning, git, and keeping 50 agents from editing the same file.' }
];

SW.C.LANES = [
  { id: 'engine', name: 'Engines' },
  { id: 'art',    name: 'Art and 3D' },
  { id: 'anim',   name: 'Animation' },
  { id: 'audio',  name: 'Audio' },
  { id: 'code',   name: 'Code' },
  { id: 'prod',   name: 'Production' },
  { id: 'stream', name: 'Stream' },
  { id: 'ops',    name: 'Infrastructure' },
  { id: 'ai',     name: 'AI tools' }
];

SW.C.PROGRAMS = [
  /* -------------------------------------------------------------- engines */
  { id: 'brick', lane: 'engine', lvl: 0, name: 'Brickverse Studio', icon: '🧱', start: true, req: [], need: [], fx: {},
    desc: 'Where it all started. Blocky and friendly, and every model can use it.' },
  { id: 'godette', lane: 'engine', lvl: 1, name: 'Godette 4', icon: '🦊', req: ['brick'], need: [[1, 2]], fx: { load: 0.9, bug: 0.85 },
    desc: 'A small, free engine. PC load ×0.9, bugs ×0.85.' },
  { id: 'hyper', lane: 'engine', lvl: 4, name: 'Hyperreal Engine 6', icon: '🏔️', req: ['godette', 'blender'], need: [[0, 3], [1, 4]], fx: { slop: 2, price: 1.1, load: 1.35, sk: [1, 0, 0, 0] },
    desc: 'Port the game to a real engine. Slop ×2, price ×1.1 and team front end +1, but PC load ×1.35.' },
  { id: 'hyper7', lane: 'engine', lvl: 9, name: 'Hyperreal Engine 7', icon: '🗻', req: ['hyper', 'profiler'], need: [[0, 5], [1, 5]], fx: { slop: 3, price: 1.2, load: 1.5 },
    desc: 'The preview build they show at keynotes. Slop ×3, price ×1.2, PC load ×1.5.' },
  { id: 'omniengine', lane: 'engine', lvl: 14, name: 'Omni-Engine', icon: '🌠', req: ['hyper7', 'dcos'], need: [[0, 5], [1, 5], [2, 5], [3, 5]], fx: { slop: 3, tok: 1.2, viewers: 1.2 },
    desc: 'One engine for every genre at once. Slop ×3, tokens ×1.2, viewers ×1.2.' },

  /* ----------------------------------------------------------- art and 3D */
  { id: 'sketch', lane: 'art', lvl: 0, name: 'Sketchpad', icon: '🎨', req: ['brick'], need: [], fx: { sk: [0, 0, 1, 0] }, costMul: 2,
    desc: 'Draw what you mean, badly. Team creativity +1.' },
  { id: 'pixelpaint', lane: 'art', lvl: 1, name: 'Pixel Paint Pro', icon: '🖍️', req: ['sketch'], need: [[2, 2]], fx: { slop: 1.15, viewers: 1.05 },
    desc: 'Like the paint app, but it costs money. Slop ×1.15, viewers ×1.05.' },
  { id: 'blender', lane: 'art', lvl: 3, name: 'Blender', icon: '🧊', req: ['sketch'], need: [[2, 4]], fx: { sk: [0, 0, 1, 0] }, spell: 'blender',
    desc: '3D assets. Team creativity +1, and it unlocks A THOUSAND BLENDERS.' },
  { id: 'sculptr', lane: 'art', lvl: 4, name: 'Sculptr', icon: '🗿', req: ['blender'], need: [[2, 4], [0, 3]], fx: { slop: 1.2 },
    desc: 'Digital clay. Every character has abs now. Slop ×1.2.' },
  { id: 'texlab', lane: 'art', lvl: 5, name: 'Texture Lab', icon: '🧱', req: ['pixelpaint'], need: [[0, 4]], fx: { slop: 1.2, viewers: 1.05 },
    desc: 'Every surface gets a normal map, including the normal maps. Slop ×1.2, viewers ×1.05.' },
  { id: 'assetstore', lane: 'art', lvl: 6, name: 'Asset Store Scraper', icon: '🛒', req: ['scraper'], need: [[1, 4]], fx: { slop: 1.25, bug: 1.1 },
    desc: 'Buys every asset pack on sale. They do not match. Slop ×1.25, bugs ×1.1.' },
  { id: 'procgen', lane: 'art', lvl: 8, name: 'Procedural World Generator', icon: '🗺️', req: ['sculptr', 'texlab'], need: [[2, 5], [1, 3]], fx: { slop: 1.5 },
    desc: 'Infinite worlds. Each one has a second moon. Slop ×1.5.' },
  { id: 'photoreal', lane: 'art', lvl: 11, name: 'Photoreal Pipeline', icon: '📸', req: ['procgen', 'hyper'], need: [[0, 5], [2, 5]], fx: { slop: 2, load: 1.2, viewers: 1.1 },
    desc: 'Grass you can count. Slop ×2, viewers ×1.1, PC load ×1.2.' },

  /* ------------------------------------------------------------ animation */
  { id: 'mocapsuite', lane: 'anim', lvl: 4, name: 'Webcam Mocap Suite', short: 'Mocap Suite', icon: '📹', req: ['sketch'], need: [[2, 3]], fx: {}, spell: 'mocap',
    desc: 'A model that can read video turns your moves into animations. Unlocks MOCAP SESSION.' },
  { id: 'rigwiz', lane: 'anim', lvl: 5, name: 'Rig Wizard', icon: '🦴', req: ['mocapsuite'], need: [[0, 3], [2, 3]], fx: { mocapPow: 1.5, slop: 1.1 },
    desc: 'Bones for everything. The barrel has a skeleton now. Mocap ×1.5, slop ×1.1.' },
  { id: 'suitdriver', lane: 'anim', lvl: 7, name: 'Mocap Suit Driver', icon: '🧑‍🚀', req: ['rigwiz'], need: [[2, 4], [1, 3]], fx: { mocapPow: 2 },
    desc: 'Drivers for a suit with little balls on it. Mocap takes are worth ×2.' },
  { id: 'crowd', lane: 'anim', lvl: 10, name: 'Crowd Simulator', icon: '👥', req: ['suitdriver'], need: [[1, 5], [3, 4]], fx: { slop: 1.3, load: 1.15, viewers: 1.05 },
    desc: 'Ten thousand NPCs, all doing your floor roll. Slop ×1.3, viewers ×1.05, PC load ×1.15.' },

  /* ---------------------------------------------------------------- audio */
  { id: 'beatbox', lane: 'audio', lvl: 1, name: 'BeatBox', icon: '🥁', req: ['brick'], need: [[2, 2]], fx: { hypeGain: 1.1 },
    desc: 'Royalty-free bangers. Hype gains ×1.1.' },
  { id: 'foley', lane: 'audio', lvl: 3, name: 'Foley Bot', icon: '🔊', req: ['beatbox'], need: [[2, 3]], fx: { viewers: 1.05, slop: 1.05 },
    desc: 'Every footstep sounds like celery. Viewers ×1.05, slop ×1.05.' },
  { id: 'voice', lane: 'audio', lvl: 4, name: 'Voice Clone', icon: '🦜', req: ['beatbox'], need: [[2, 4]], fx: { autoPrompt: 1 },
    desc: 'Your cloned voice yells a prompt every second, forever. It has your accent. It does not have your taste.' },
  { id: 'voiceact', lane: 'audio', lvl: 6, name: 'Voice Actor Bot', icon: '🎭', req: ['foley', 'voice'], need: [[2, 5]], fx: { slop: 1.2, viewers: 1.08 },
    desc: 'Every NPC has a voice. They are all you. Slop ×1.2, viewers ×1.08.' },
  { id: 'orchestra', lane: 'audio', lvl: 9, name: 'Orchestra in a Box', icon: '🎻', req: ['voiceact'], need: [[2, 5], [3, 3]], fx: { hypeGain: 1.2, viewers: 1.1 },
    desc: 'A 90-piece orchestra for the main menu. Hype gains ×1.2, viewers ×1.1.' },

  /* ----------------------------------------------------------------- code */
  { id: 'term', lane: 'code', lvl: 0, name: 'Terminal', icon: '💻', req: ['brick'], need: [[1, 3]], fx: { sk: [0, 1, 0, 0], bug: 0.85 },
    desc: 'Agents run commands on your PC. What could happen. Team back end +1, bugs ×0.85.' },
  { id: 'ide', lane: 'code', lvl: 1, name: 'IDE With 40 Tabs', icon: '🗂️', req: ['term'], need: [[1, 2]], fx: { click: 1.25, bug: 0.9 },
    desc: 'A real code editor, with 40 tabs open. Prompts ×1.25, bugs ×0.9.' },
  { id: 'linter', lane: 'code', lvl: 2, name: 'Linter', icon: '🧹', req: ['ide'], need: [[1, 3]], fx: { bug: 0.8 },
    desc: 'Yells about semicolons so you do not have to. Bugs ×0.8.' },
  { id: 'testrun', lane: 'code', lvl: 3, name: 'Test Runner', icon: '✅', req: ['linter'], need: [[1, 4]], fx: { bug: 0.7 },
    desc: 'Runs the tests nobody wrote. Bugs ×0.7.' },
  { id: 'debugger', lane: 'code', lvl: 4, name: 'Debugger', icon: '🐞', req: ['testrun'], need: [[1, 4], [3, 3]], fx: { crashDown: 0.7, bug: 0.85 },
    desc: 'Breakpoints everywhere. Crashes reboot 30% faster, bugs ×0.85.' },
  { id: 'profiler', lane: 'code', lvl: 5, name: 'Profiler', icon: '📊', req: ['debugger'], need: [[1, 4], [3, 4]], fx: { cap: 1.3, sk: [0, 1, 0, 0] },
    desc: 'It found the 75 guards. PC capacity ×1.3, team back end +1.' },
  { id: 'ci', lane: 'code', lvl: 6, name: 'CI Pipeline', icon: '🚦', req: ['profiler'], need: [[1, 5], [3, 4]], fx: { autoGit: 30 },
    desc: 'Every change gets built, tested and saved. Checkpoints save themselves every 30s.' },
  { id: 'netkit', lane: 'code', lvl: 7, name: 'Netcode Kit', icon: '📡', req: ['ci'], need: [[1, 5]], fx: { viewers: 1.1, slop: 1.1 },
    desc: 'Multiplayer that mostly works. Viewers ×1.1, slop ×1.1.' },
  { id: 'rewriter', lane: 'code', lvl: 12, name: 'Rewrite Engine', icon: '♻️', req: ['netkit'], need: [[1, 5], [2, 4]], fx: { bug: 0.6, slop: 1.2 },
    desc: 'Rewrites the whole codebase every night. Nobody asked. Bugs ×0.6, slop ×1.2.' },

  /* ----------------------------------------------------------- production */
  { id: 'mockup', lane: 'prod', lvl: 0, name: 'Mockup Board', icon: '📐', req: ['brick'], need: [[0, 2]], fx: { sk: [1, 0, 0, 0], viewers: 1.05 },
    desc: 'Wireframes for a menu with aura. Team front end +1, viewers ×1.05.' },
  { id: 'hangout', lane: 'prod', lvl: 0, name: 'Agent Hangout', icon: '💬', req: ['brick'], need: [[3, 2]], fx: { sk: [0, 0, 0, 1], swarmPow: 1.2 },
    desc: 'A group chat where agents coordinate and explain your code words to the new ones. Team logistics +1, swarm spells ×1.2 tokens.' },
  { id: 'kanban', lane: 'prod', lvl: 1, name: 'Kanban Board', icon: '📋', req: ['hangout'], need: [[3, 3]], fx: { spellDur: 1.1 },
    desc: 'Three columns: To Do, Doing, Swarming. Spells last 10% longer.' },
  { id: 'wiki', lane: 'prod', lvl: 2, name: 'Game Bible Wiki', icon: '📖', req: ['kanban'], need: [[2, 3], [3, 2]], fx: { slop: 1.15, bug: 0.9 },
    desc: 'The rules of the game, in writing. Slop ×1.15, bugs ×0.9.' },
  { id: 'notepadpp', lane: 'prod', lvl: 2, name: 'Notepad Plus Plus Plus', icon: '📝', req: ['hangout'], need: [[3, 2]], fx: { slots: 2 },
    desc: 'A better notepad. Two more lines in SPELLS.txt.' },
  { id: 'sheet', lane: 'prod', lvl: 3, name: 'Spreadsheet of Agents', icon: '🧮', req: ['kanban'], need: [[3, 4]], fx: { tok: 1.1 },
    desc: 'Every agent, its task and its mood. Tokens ×1.1.' },
  { id: 'standupsched', lane: 'prod', lvl: 6, name: 'Standup Scheduler', icon: '⏰', req: ['sheet'], need: [[3, 5]], fx: { cdMult: 0.9 },
    desc: 'Standups every 15 minutes, so everyone is always ready. Spells recharge 10% faster.' },
  { id: 'prdgen', lane: 'prod', lvl: 7, name: 'PRD Generator', icon: '📑', req: ['wiki'], need: [[3, 4], [2, 3]], fx: { slop: 1.15, spellDur: 1.1 },
    desc: 'Writes the document about the document. Slop ×1.15, spells last 10% longer.' },
  { id: 'roadmap', lane: 'prod', lvl: 9, name: 'Roadmap Nobody Reads', icon: '🛣️', req: ['prdgen'], need: [[3, 5]], fx: { slots: 2 },
    desc: 'Twelve quarters of plans. Two more lines in SPELLS.txt.' },

  /* ---------------------------------------------------------------- stream */
  { id: 'studio', lane: 'stream', lvl: 0, name: 'Streamer Studio', icon: '🎥', req: ['brick'], need: [], fx: { viewers: 1.1 }, costMul: 3,
    desc: 'Scenes, overlays and a webcam border with flames. Viewers ×1.1.' },
  { id: 'clipbot', lane: 'stream', lvl: 1, name: 'Clip Bot', icon: '✂️', req: ['studio'], need: [[0, 2]], fx: { hypeDecay: 1.2 },
    desc: 'Clips everything within 40 seconds. Hype fades 20% slower.' },
  { id: 'overlay', lane: 'stream', lvl: 2, name: 'Chat Overlay', icon: '🪟', req: ['clipbot'], need: [[0, 3]], fx: { comboWin: 2 },
    desc: 'Chat on screen, so you can see them react. Combo window +2s.' },
  { id: 'thumbnail', lane: 'stream', lvl: 3, name: 'Thumbnail Maker', icon: '😱', req: ['clipbot'], need: [[2, 3]], fx: { viewers: 1.1 },
    desc: 'Mouth open. Red arrow. Circle around nothing. Viewers ×1.1.' },
  { id: 'sponsorportal', lane: 'stream', lvl: 4, name: 'Sponsor Portal', icon: '🥫', req: ['thumbnail'], need: [[3, 3]], fx: { clout: 1.15 },
    desc: 'Ad reads on a schedule. Clout ×1.15.' },
  { id: 'highlight', lane: 'stream', lvl: 6, name: 'Highlight Reel', icon: '🎞️', req: ['overlay'], need: [[2, 4], [0, 3]], fx: { hypeGain: 1.15 },
    desc: 'Every stream becomes a 12-minute video. Hype gains ×1.15.' },
  { id: 'translator', lane: 'stream', lvl: 8, name: 'Chat Translator', icon: '🌐', req: ['sponsorportal'], need: [[3, 4], [2, 3]], fx: { viewers: 1.15 },
    desc: 'Chat in every language, at once. Viewers ×1.15.' },
  { id: 'hologram', lane: 'stream', lvl: 12, name: 'Hologram Stream', icon: '🔷', req: ['highlight', 'translator'], need: [[0, 5]], fx: { viewers: 1.2 },
    desc: 'You, as a hologram, in every viewer\'s room. Viewers ×1.2.' },

  /* -------------------------------------------------------- infrastructure */
  { id: 'switch', lane: 'ops', lvl: 3, name: 'Network Switch', short: 'Switch', icon: '🔌', req: ['hangout'], need: [[3, 3]], fx: { cap: 1.1 }, spell: 'multipc',
    desc: 'Ethernet cable to the downstairs PCs. PC capacity ×1.1, and it unlocks MULTI-PC MY PC.' },
  { id: 'cooling', lane: 'ops', lvl: 3, name: 'Cooling Controller', icon: '❄️', req: ['term'], need: [[1, 3]], fx: { cap: 1.15 },
    desc: 'Fan curves, set by an agent who loves fans. PC capacity ×1.15.' },
  { id: 'render', lane: 'ops', lvl: 5, name: 'Render Farm', icon: '🏭', req: ['blender', 'switch'], need: [[3, 5]], fx: { blenderPow: 2 },
    desc: 'Somebody has to coordinate a thousand Blenders. Blender assets ×2.' },
  { id: 'cloud', lane: 'ops', lvl: 7, name: 'Cloud Console', icon: '☁️', req: ['cooling', 'switch'], need: [[1, 4], [3, 4]], fx: { cap: 1.25 },
    desc: 'Twelve dashboards, one invoice. PC capacity ×1.25.' },
  { id: 'router', lane: 'ops', lvl: 8, name: 'Model Router', icon: '🔀', req: ['cloud'], need: [[1, 5], [3, 5]], fx: { price: 0.9, tok: 1.1 },
    desc: 'Sends easy prompts to cheap models. Tokens ×1.1 at 90% of the price.' },
  { id: 'dcos', lane: 'ops', lvl: 12, name: 'Datacenter OS', icon: '🖧', req: ['router'], need: [[1, 5], [3, 5]], fx: { cap: 1.5 },
    desc: 'One operating system for every machine you own. PC capacity ×1.5.' },

  /* ------------------------------------------------------------- AI tools */
  { id: 'scraper', lane: 'ai', lvl: 2, name: 'Blueprint Scraper', icon: '🕸️', req: ['term'], need: [[1, 4]], fx: { cookPow: 1.4 },
    desc: 'Scrapes the internet for car blueprints. Cook spells burn ×1.4.' },
  { id: 'rivalcli', lane: 'ai', lvl: 2, name: "The Other Lab's CLI", short: 'Other Lab CLI', icon: '🤫', req: ['term'], need: [[3, 2]], fx: { tok: 1.1, sk: [0, 1, 0, 0] },
    desc: "Your main agent installed the other lab's coding tool so you could try their model. Nobody mentions it in standup. Tokens ×1.1, team back end +1." },
  { id: 'spawner', lane: 'ai', lvl: 3, name: 'Subagent Spawner', icon: '🐣', req: ['hangout'], need: [[3, 4]], fx: { swarmPow: 1.25 },
    desc: 'Makes subagents on demand. Swarm spells ×1.25 tokens.' },
  { id: 'compress', lane: 'ai', lvl: 4, name: 'Context Compressor', icon: '🗜️', req: ['scraper'], need: [[1, 4], [3, 3]], fx: { price: 0.9 },
    desc: 'Summarizes the codebase before every prompt. Price ×0.9.' },
  { id: 'evals', lane: 'ai', lvl: 6, name: 'Eval Harness', icon: '🧪', req: ['compress'], need: [[1, 5], [3, 3]], fx: { shipPow: 1.5, bug: 0.9 },
    desc: 'Benchmarks your game against itself. Ship payouts ×1.5, bugs ×0.9.' },
  { id: 'orchestrator', lane: 'ai', lvl: 7, name: 'Swarm Orchestrator', icon: '🎼', req: ['spawner'], need: [[3, 5], [1, 4]], fx: { swarmPow: 1.3, load: 0.9 },
    desc: 'Conducts the swarm. Swarm spells ×1.3 tokens, PC load ×0.9.' },
  { id: 'finetune', lane: 'ai', lvl: 9, name: 'Fine-Tuner', icon: '🎛️', req: ['evals'], need: [[1, 5], [2, 4]], fx: { slop: 1.3, tok: 1.1 },
    desc: 'Trains a model on your game. It likes your game. Slop ×1.3, tokens ×1.1.' },
  { id: 'selfimprove', lane: 'ai', lvl: 13, name: 'Self-Improving Agent', icon: '🔁', req: ['finetune', 'orchestrator'], need: [[0, 4], [1, 4], [2, 4], [3, 4]], fx: { tok: 1.3, slop: 1.3 },
    desc: 'Improves itself every night. Asks for a raise every morning. Tokens ×1.3, slop ×1.3.' },
  { id: 'omniide', lane: 'ai', lvl: 15, name: 'Omni-IDE', icon: '🌐', req: ['selfimprove', 'omniengine'], need: [[0, 5], [1, 5], [2, 5], [3, 5]], fx: { tok: 1.25, sk: [1, 1, 1, 1] },
    desc: 'One program that opens every other program. Tokens ×1.25, every team skill +1.' }
];
SW.C.PROGRAM_COST = { base: 30, ratio: 3.06 };
SW.C.PROGRAMS.forEach(function (p) {
  p.cost = p.start ? 0 : Math.round(SW.C.PROGRAM_COST.base * Math.pow(SW.C.PROGRAM_COST.ratio, p.lvl) * (p.costMul || 1));
});
