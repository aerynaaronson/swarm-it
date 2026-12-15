/* SWARM IT — main.js
   Boots the game: loads your save, catches up on time you were away,
   runs the game loop and saves every 10 seconds. */

(function () {
  let state = SW.loadLocal();
  let offline = null;
  if (state) {
    const away = (Date.now() - (state.lastSaved || Date.now())) / 1000;
    offline = SW.offline(state, away);
  } else {
    state = SW.newState();
  }
  SW.state = state;
  SW.settings.notation = state.settings.notation || 'short';
  SW.ensureTiers(state);
  state.c = SW.compute(state);

  SW.UI.init(state);
  if (offline) SW.UI.showOffline(offline);

  SW.wipe = function () {
    try { localStorage.removeItem(SW.SAVE_KEY); } catch (e) { /* ignore */ }
    SW.wiping = true;
    location.reload();
  };

  let last = performance.now();
  function loop() {
    const now = performance.now();
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 30) {
      // The tab was in the background for a while: count it as offline time.
      const o = SW.offline(SW.state, dt);
      if (o) SW.UI.toast('Your agents kept going for ' + SW.fmtTime(o.secs) + ' while this tab was hidden.');
      dt = 0;
    }
    while (dt > 0) {
      const step = Math.min(0.1, dt);
      SW.tick(SW.state, step);
      dt -= step;
    }
    SW.UI.frame();
  }
  setInterval(loop, 100);
  setInterval(function () { if (!SW.wiping) SW.saveLocal(SW.state); }, 10000);
  window.addEventListener('beforeunload', function () { if (!SW.wiping) SW.saveLocal(SW.state); });
  document.addEventListener('visibilitychange', function () { if (document.hidden && !SW.wiping) SW.saveLocal(SW.state); });
})();
