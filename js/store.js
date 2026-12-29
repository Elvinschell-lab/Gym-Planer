(function (global) {
  const KEY = "satz.v1";

  function uid(prefix) {
    return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function emptyState() {
    return {
      version: 1,
      settings: {
        restSeconds: 90,
        sound: true,
        vibrate: true
      },
      customExercises: [],
      customPlans: [],
      workouts: [],
      activeWorkout: null,
      restTimer: null
    };
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function load() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return emptyState();
      const parsed = JSON.parse(raw);
      return normalize(parsed);
    } catch (err) {
      return emptyState();
    }
  }

  function normalize(data) {
    const base = emptyState();
    if (!data || typeof data !== "object") return base;
    base.settings.restSeconds = clampRest(data.settings && data.settings.restSeconds);
    base.settings.sound = data.settings && data.settings.sound === false ? false : true;
    base.settings.vibrate = data.settings && data.settings.vibrate === false ? false : true;
    base.customExercises = Array.isArray(data.customExercises) ? data.customExercises.filter(validExercise) : [];
    base.customPlans = Array.isArray(data.customPlans) ? data.customPlans.filter(validPlan) : [];
    base.workouts = Array.isArray(data.workouts) ? data.workouts.filter(validWorkout) : [];
    base.activeWorkout = validWorkout(data.activeWorkout) ? data.activeWorkout : null;
    base.restTimer = validTimer(data.restTimer) ? data.restTimer : null;
    return base;
  }

  function clampRest(value) {
    const n = Number(value);
    if (!isFinite(n)) return 90;
    return Math.min(300, Math.max(15, Math.round(n)));
  }

  function validExercise(ex) {
    return ex && typeof ex.id === "string" && typeof ex.name === "string" && ex.name.trim();
  }

  function validPlan(plan) {
    return plan && typeof plan.id === "string" && typeof plan.name === "string" && Array.isArray(plan.days);
  }

  function validWorkout(workout) {
    return workout && typeof workout.id === "string" && Array.isArray(workout.exercises);
  }

  function validTimer(timer) {
    return timer && typeof timer.endsAt === "number" && typeof timer.durationMs === "number";
  }

  let state = load();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (err) {
      console.warn("Speichern fehlgeschlagen", err);
    }
  }

  function getState() {
    return state;
  }

  function replaceState(next) {
    state = normalize(next);
    save();
    return state;
  }

  function update(mutator) {
    mutator(state);
    save();
    return state;
  }

  function allExercises() {
    return SatzCatalog.EXERCISES.concat(state.customExercises);
  }

  function getExercise(id) {
    return allExercises().find(function (ex) { return ex.id === id; }) || null;
  }

  function allPlans() {
    return SatzCatalog.PLANS.concat(state.customPlans);
  }

  function getPlan(id) {
    return allPlans().find(function (plan) { return plan.id === id; }) || null;
  }

  function lastPerformance(exerciseId, ignoreWorkoutId) {
    for (let i = state.workouts.length - 1; i >= 0; i--) {
      const workout = state.workouts[i];
      if (ignoreWorkoutId && workout.id === ignoreWorkoutId) continue;
      const found = workout.exercises.find(function (ex) { return ex.exerciseId === exerciseId; });
      if (found && found.sets && found.sets.some(function (set) { return set.done; })) {
        return {
          workoutId: workout.id,
          finishedAt: workout.finishedAt,
          sets: found.sets.filter(function (set) { return set.done; })
        };
      }
    }
    return null;
  }

  function exportPayload() {
    return {
      app: "satz",
      version: 1,
      exportedAt: new Date().toISOString(),
      data: {
        version: 1,
        settings: clone(state.settings),
        customExercises: clone(state.customExercises),
        customPlans: clone(state.customPlans),
        workouts: clone(state.workouts),
        activeWorkout: clone(state.activeWorkout),
        restTimer: clone(state.restTimer)
      }
    };
  }

  function importPayload(raw) {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    const data = parsed && parsed.data ? parsed.data : parsed;
    if (!data || typeof data !== "object") {
      throw new Error("Ungültige Datei");
    }
    if (parsed.app && parsed.app !== "satz") {
      throw new Error("Das ist kein Satz-Backup");
    }
    return replaceState(data);
  }

  global.SatzStore = {
    KEY: KEY,
    uid: uid,
    clone: clone,
    emptyState: emptyState,
    getState: getState,
    update: update,
    replaceState: replaceState,
    allExercises: allExercises,
    getExercise: getExercise,
    allPlans: allPlans,
    getPlan: getPlan,
    lastPerformance: lastPerformance,
    exportPayload: exportPayload,
    importPayload: importPayload,
    clampRest: clampRest
  };
})(window);
