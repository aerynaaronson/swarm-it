# SWARM IT: a rage-prompting simulator

**Play it in your browser: https://aerynaaronson.github.io/swarm-it/**

![SWARM IT mid-game: the AI bill, the PC heat gauge with Blender windows open, SPELLS.txt, and the game with its team fit](docs/screenshot.png)

You're one of the biggest streamers in the world. You're rich, you've never written a
line of code, and you can't find a game you want to play. So you open an AI console,
set a $10,000 spend limit, and start yelling at agents until they make one for you,
live, with a chat that won't stop backseating.

Then it gets out of hand. You swarm. You open a thousand Blenders and crash your PC,
so you plug in the downstairs PCs. You do sword moves on your webcam for mocap. You
raise the limit to $100,000. Engineers from the labs start emailing you tips, and
then developers start copying *your* prompts: skills, plugins, fan sites, benchmarks
built from your rage. Your game gets closer and closer to perfect. It will never get
there.

Inspired by the December 2026 streamer vibe-coding saga. It's a parody: not affiliated
with or endorsed by any streamer, AI company, model or game engine. Every lab, model,
engineer, viewer and game engine in here is made up. (Blender, Notepad and git are
just themselves.)

## Play

Play online at https://aerynaaronson.github.io/swarm-it/, or play offline: download
this repository (**Code**, then **Download ZIP**), unzip it and double-click
`index.html`. It opens in your browser (Chrome, Edge or Firefox) and needs no install
and no internet.

Saves from before version 2 start over (the old numbers don't mean anything
anymore), but your achievements, scrapped games, mocap moves and settings carry over.

The game saves itself every 10 seconds in that browser. While it's closed, your agents
keep working at half speed for up to 8 hours. To back up your save or move it to
another browser, open **Settings** and copy the save code.

## How it works

- **Money isn't the problem. The spend limit is.** Every game gets its own spend limit
  on your AI console, starting at $10,000. Every token your agents burn costs money,
  at prices in the range real AI models charge. When the limit is reached, every
  agent stops mid-sentence.
- **Scrap it and raise the limit.** Use at least 95% of the limit, fire everybody,
  close the chat, and the next game opens with a bigger limit and a new arc of the
  saga: overspending on useless prompts, swarm is my word, sub-agents out the wazoo,
  the limit is now $100,000, the engineers are watching, 128 persistent sub-agents,
  generational prompter, devs install your swarm skill, your rage prompts are a
  benchmark, and so on, 18 arcs in all, up to $1 billion. Every arc unlocks new models,
  programs, upgrades, hardware and spells, and comes with a letter from someone who
  noticed.
- **The engineers are watching.** Mid-stream, an engineer may join your call with a
  real tip (raise the sub-agent limit, write a game bible, show don't yell, learn more
  words). Take it, or yell over them for the clip. Meanwhile your swarm builds 52 cars
  for a three-car garage, an agent spends 45 minutes on a browser game nobody asked
  for, and developers keep publishing skills that make their tools prompt like you.
- **Aura** is what you keep. Each scrapped game pays aura for the limit you used, the
  nines of perfection you reached, the betas you shipped and the viewers you peaked at.
  Aura buys permanent powers and gives a small bonus to clout and tokens forever.
- **Viewers pay you in clout.** People love watching money burn: the faster your agents
  spend, the more people watch, up to everyone on Earth. Clout buys agents, hardware,
  upgrades and programs, and it resets with every game.
- **36 models** from made-up labs, each with four skills: front end, back end,
  creativity and logistics. They run from Autocompletr 0.5 at 40 cents per million
  tokens to Ω-Slop at $1,200.
- **63 programs in 9 lanes** make up the tech tree: engines, art and 3D, animation,
  audio, code, production, stream, infrastructure and AI tools (including the other
  lab's CLI, which nobody mentions in standup). A program only runs when one of your
  models has the skill it needs, so some sit idle until the right model shows up.
- **Upgrades and hardware.** About 60 upgrades plus five per model, and 20 kinds of
  cooling from a desk fan to a partial Dyson swarm. Upgrades from earlier arcs cost
  more clout once you're further along: chat has seen them already.
- **Genres and team fit.** Each game is a genre (extraction shooter, medieval melee,
  pack-the-trunk survival, forest dungeon, snowboarding, toddler game and more), and
  each genre needs its own mix of skills. Team fit decides how much real game you get
  per token and how many bugs come with it.
- **Your PC** heats up as you add agents. Past 95% they throttle. Spells skip the
  throttle, so casting near the red line can push heat over 100% and crash it.
- **105 spells** arrive by email from engineers, your chat and your own bad ideas.
  `SPELLS.txt` only has so many lines (one more per arc), so you pick which ones go
  in with the spellbook (press B). Stack too many and you hit the rate limit. A few
  highlights:
  - **START MASS SWARMING**, **GO TO WAR**, **TURN THE KNOB UP** and **SO BE IT. I'M
    RICH.** do what they say.
  - **EVERYBODY BACK TO WORK** ends the agents' break. Yes, they take breaks.
  - **A THOUSAND BLENDERS** opens 100 more Blender windows every second. Tokens, 3D
    assets and heat all climb. The assets only save when Blender closes, so PAUSE
    before your PC crashes and takes them with it.
  - **MULTI-PC MY PC** networks the downstairs PCs for 30 seconds of extra capacity.
    When they unplug, all that load lands back on one PC.
  - **MOCAP SESSION** opens the mocap studio: act out five sword moves on your webcam
    (or the arrow keys) and each take becomes animation for the knight.
- **Perfection** climbs as your agents make slop (game content), but each extra 9 takes
  100× more slop. 100% needs infinite slop.
- **Ship betas.** Every new 9 of perfection is a version for chat to play: v0.9,
  v0.99, v0.999. Chat reviews it and the hype pays out. v1.0 never ships.
- **Eight rarities.** Every feature your agents add rolls a rarity, from Common to
  Basically a Virus. The rare ones bring bonus slop.
- **Share.** The Share button prints your bill as a receipt image and writes a post
  for X.

## Controls

| Key | Action |
| --- | --- |
| Space | Yell a prompt |
| 1 to 0, then Q to P | Cast the spell on that line of `SPELLS.txt` (line 1 is 1, line 11 is Q) |
| B | Open the spellbook to choose and reorder your spells |
| S | Ship a beta |
| M | Sound on or off |
| H | How to play |
| Esc | Close a window |

Hover anything to see what it does. On a touch screen, press and hold.

## Tips

- Cast spells back to back for a combo. Combos multiply the hype you get.
- Do the git thing before you swarm. A crash only loses work since your last checkpoint.
- PAUSE is the panic button. It also closes Blender and saves the assets.
- Keep PAUSE in `SPELLS.txt`. Chat Mods and the auto-casts only use spells that are in there.
- Hover a model to see its skills, and hover a program to see which models can run it.
- Take the engineers' tips. Chat will clip you yelling over them either way.
- Fire your boss now and then. Whichever model you promote makes 3× tokens, which also
  makes the programs it can use run better.
- When you hit the spend limit, scrap right away: nothing burns until you do.

## Privacy

Your save lives only in your browser's local storage. The mocap studio measures how
much your webcam image changes from frame to frame, inside the page; the video is
never recorded, saved or sent anywhere. Nothing leaves your computer unless you press
Post on X, which just opens X with the text filled in.

## Hosting your own copy

The game is plain HTML, CSS and JavaScript, so any static host works. On GitHub, fork
this repository, then open **Settings**, then **Pages**, and deploy from the main
branch's root folder. Your copy goes live at
`https://<your-user-name>.github.io/<repository-name>/`.

The link preview on X and the link in shared posts point to this repository's site.
To point them at your copy, change `SW.SITE` and `SW.REPO` at the top of
`js/util.js` and the `og:` and `twitter:` lines in the `<head>` of `index.html`.

## Files

```
index.html          the page
LICENSE             MIT license
.nojekyll           tells GitHub Pages to serve the files as they are
favicon.svg         the tab icon
social-card.png     1200×630 image for link previews
css/style.css       the look
js/util.js          number formatting and small helpers
js/content.js       genres, mocap moves, rarities, people, chat lines and the joke generators
js/data-models.js   the arcs and their spend limits, the labs, every model and every piece of hardware
js/data-spells.js   all 105 spells and the emails that teach them
js/data-programs.js the tech tree: 63 programs in 9 lanes
js/data-upgrades.js upgrades, per-model upgrades and aura powers
js/data-story.js    story emails, arc letters and achievements
js/engine.js        the rules (no UI code), including the tuning knobs in SW.TUNE
js/ui.js            everything on screen
js/audio.js         sound effects, synthesized live (no audio files)
js/studio.js        the mocap studio (webcam motion and arrow-key takes)
js/share.js         the receipt image and the post for X
js/main.js          loading, saving and the game loop
fonts/              Bungee and Rubik (SIL Open Font License 1.1, licenses included)
docs/               the screenshot above
tools/sim.js        plays every arc headless with a bot to check pacing
tools/card.html     draws social-card.png
```

## Changing things

Spells are plain data in `js/data-spells.js`: give one an `fx` (multipliers while it
runs, like `tok`, `slop`, `load` or `viewers`) or a `do` (something that happens
right away, like `burn`, `bugsDel` or `clout`), the arc `lvl` where it can show up,
and the email that teaches it. Its description writes itself from those numbers.
Models, hardware and the arcs live in `js/data-models.js`, programs in
`js/data-programs.js`, upgrades in `js/data-upgrades.js`, and emails and achievements
in `js/data-story.js`. Balance knobs are at the top of `js/engine.js`.

To check pacing after a change, run this with Node installed:

```
node tools/sim.js 14 2
```

That plays 14 hours at 2 prompts a second, scrapping every time the spend limit is
reached, and prints one line per game: how long it took, when it hit 0.1%, 1%, 10%,
50% and 95% of its limit, viewers, nines, betas, aura and more. With the current
numbers that bot uses up the first $10,000 in about 40 minutes, takes 12 to 60
minutes per game after that, and reaches the last arc after about 9 and a half hours.
A more relaxed bot (`node tools/sim.js 14 0.7`) takes about 55 minutes for the first
game and about 10 hours to reach the last arc. Viewers top out at the world
population, and no number in the game can reach a quintillion. Set `LEVELS=3` to stop
early, `SPELLS=0` to never cast spells, or `TRACE=5` to print a status line every
minute of the arc 5 game.

## License

Made by Anthony Galindo. The code is under the MIT license (see `LICENSE`). The fonts
in `fonts/` are under the SIL Open Font License 1.1; their licenses are in that folder.
