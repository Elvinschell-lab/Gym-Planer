(function (global) {
  let tickHandle = null;
  let audioCtx = null;
  let onChange = function () {};
  let finishedNotifiedFor = null;

  function now() {
    return Date.now();
  }

  function remainingMs(timer) {
    if (!timer) return 0;
    return Math.max(0, timer.endsAt - now());
  }

  function unlockAudio() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function beep() {
    const settings = SatzStore.getState().settings;
    if (!settings.sound) return;
    unlockAudio();
    if (!audioCtx) return;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = "sine";
    osc.frequency.value = 880;
    gain.gain.value = 0.07;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.18);
    setTimeout(function () {
      const osc2 = audioCtx.createOscillator();
      const gain2 = audioCtx.createGain();
      osc2.frequency.value = 1174;
      gain2.gain.value = 0.07;
      osc2.connect(gain2);
      gain2.connect(audioCtx.destination);
      osc2.start();
      osc2.stop(audioCtx.currentTime + 0.22);
    }, 200);
  }

  function vibrate() {
    const settings = SatzStore.getState().settings;
    if (!settings.vibrate) return;
    if (navigator.vibrate) navigator.vibrate([180, 80, 180]);
  }

  function persist(timer) {
    SatzStore.update(function (state) {
      state.restTimer = timer;
    });
  }

  function start(seconds, label) {
    unlockAudio();
    const durationMs = Math.max(5, Number(seconds) || 90) * 1000;
    const timer = {
      endsAt: now() + durationMs,
      durationMs: durationMs,
      label: label || "Pause",
      startedAt: now()
    };
    finishedNotifiedFor = null;
    persist(timer);
    ensureTicking();
    onChange();
    return timer;
  }

  function adjust(deltaSeconds) {
    const timer = SatzStore.getState().restTimer;
    if (!timer) return;
    const nextEnd = Math.max(now() + 1000, timer.endsAt + deltaSeconds * 1000);
    persist({
      endsAt: nextEnd,
      durationMs: Math.max(timer.durationMs, nextEnd - (timer.startedAt || now())),
      label: timer.label,
      startedAt: timer.startedAt
    });
    finishedNotifiedFor = null;
    onChange();
  }

  function stop() {
    persist(null);
    finishedNotifiedFor = null;
    onChange();
  }

  function snapshot() {
    const timer = SatzStore.getState().restTimer;
    if (!timer) return null;
    const left = remainingMs(timer);
    return {
      timer: timer,
      remainingMs: left,
      done: left <= 0,
      label: timer.label || "Pause"
    };
  }

  function notifyIfDone(snap) {
    if (!snap || !snap.done) return;
    if (finishedNotifiedFor === snap.timer.endsAt) return;
    finishedNotifiedFor = snap.timer.endsAt;
    beep();
    vibrate();
  }

  function ensureTicking() {
    if (tickHandle) return;
    tickHandle = setInterval(function () {
      const snap = snapshot();
      if (!snap) {
        clearInterval(tickHandle);
        tickHandle = null;
        onChange();
        return;
      }
      notifyIfDone(snap);
      onChange();
    }, 250);
  }

  function refresh() {
    const snap = snapshot();
    if (snap) {
      notifyIfDone(snap);
      ensureTicking();
    }
    onChange();
  }

  function bind(callback) {
    onChange = callback || function () {};
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    window.addEventListener("focus", refresh);
    if (snapshot()) ensureTicking();
  }

  function format(ms) {
    const total = Math.ceil(ms / 1000);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return m + ":" + String(s).padStart(2, "0");
  }

  global.SatzTimer = {
    bind: bind,
    start: start,
    adjust: adjust,
    stop: stop,
    snapshot: snapshot,
    refresh: refresh,
    format: format,
    unlockAudio: unlockAudio
  };
})(window);
