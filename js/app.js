(function () {
  const app = document.getElementById("app");
  const timerRoot = document.getElementById("timer-root");
  const toastRoot = document.getElementById("toast-root");

  let sheet = null;
  let draftPlan = null;
  let toastTimer = null;
  let chartMetric = "score";

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtKg(value) {
    if (value === "" || value == null || isNaN(Number(value))) return "";
    return Number(value).toLocaleString("de-DE", { maximumFractionDigits: 2 });
  }

  function parseNum(value) {
    if (value === "" || value == null) return "";
    const n = Number(String(value).replace(",", "."));
    return isFinite(n) ? n : "";
  }

  function fmtDate(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleString("de-DE", {
      weekday: "short",
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  function route() {
    const raw = (location.hash || "#/").replace(/^#/, "");
    const parts = raw.split("/").filter(Boolean);
    return { parts: parts, path: "/" + parts.join("/") };
  }

  function go(path) {
    location.hash = path;
  }

  function toast(message) {
    toastRoot.innerHTML = '<div class="toast">' + esc(message) + "</div>";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toastRoot.innerHTML = "";
    }, 2200);
  }

  function metricLabel(metric) {
    return metric === "seconds" ? "Sek." : "Wdh.";
  }

  function lastTimeText(exerciseId) {
    const last = SatzStore.lastPerformance(exerciseId);
    if (!last) return "Noch kein letzter Satz.";
    const ex = SatzStore.getExercise(exerciseId);
    const metric = (ex && ex.metric) || "reps";
    const bits = last.sets.map(function (set) {
      const weight = Number(set.weight) || 0;
      const reps = Number(set.reps) || 0;
      if (weight > 0) return fmtKg(weight) + " kg × " + reps;
      return reps + " " + metricLabel(metric);
    });
    return "Letztes Mal: " + bits.join(" · ");
  }

  function nav(active) {
    const items = [
      ["/", "Heute", "●"],
      ["/plaene", "Pläne", "▦"],
      ["/verlauf", "Verlauf", "☰"],
      ["/fortschritt", "Fortschritt", "▲"],
      ["/mehr", "Mehr", "···"]
    ];
    return (
      '<nav class="nav">' +
      items
        .map(function (item) {
          const on = active === item[0] || (item[0] !== "/" && active.indexOf(item[0]) === 0);
          return (
            '<button type="button" data-go="' +
            item[0] +
            '" class="' +
            (on ? "active" : "") +
            '"><span class="ico">' +
            esc(item[2]) +
            "</span>" +
            item[1] +
            "</button>"
          );
        })
        .join("") +
      "</nav>"
    );
  }

  function activeBanner() {
    const workout = SatzStore.getState().activeWorkout;
    if (!workout) return "";
    return (
      '<div class="banner"><div><strong>Training läuft</strong><div class="small">' +
      esc(workout.title) +
      '</div></div><button class="btn small primary" data-go="/training">Weiter</button></div>'
    );
  }

  function renderHome() {
    const state = SatzStore.getState();
    const last = state.workouts[state.workouts.length - 1];
    let html = '<p class="brand">Satz</p><div class="topbar"><div><h1>Heute</h1><p class="lead">Plan wählen, Sätze loggen, Pause im Blick behalten.</p></div></div>';
    html += activeBanner();
    html += '<button class="btn primary block" data-go="/plaene">Plan starten</button>';
    html += '<div class="btn-row" style="margin-top:8px"><button class="btn" data-action="free-workout">Freies Training</button><button class="btn" data-go="/plan-neu">Eigener Plan</button></div>';
    html += "<h2>Fertige Pläne</h2>";
    SatzCatalog.PLANS.forEach(function (plan) {
      html +=
        '<button class="list-btn" data-go="/plan/' +
        esc(plan.id) +
        '"><div><strong>' +
        esc(plan.name) +
        '</strong><div class="meta">' +
        esc(plan.description) +
        "</div></div><span>›</span></button>";
    });
    html += "<h2>Zuletzt</h2>";
    if (!last) {
      html += '<div class="empty"><strong>Noch kein Training</strong>Dein Verlauf startet leer. Nach dem ersten Workout siehst du hier deine Einheiten.</div>';
    } else {
      html +=
        '<button class="list-btn" data-go="/verlauf/' +
        esc(last.id) +
        '"><div><strong>' +
        esc(last.title) +
        '</strong><div class="meta">' +
        esc(fmtDate(last.finishedAt)) +
        " · " +
        last.exercises.length +
        " Übungen</div></div><span>›</span></button>";
    }
    html += nav("/");
    return html;
  }

  function renderPlans() {
    const custom = SatzStore.getState().customPlans;
    let html = '<button class="back" data-go="/">‹ Zurück</button><h1>Pläne</h1><p class="lead">Nimm eine Vorlage oder bau dir deinen eigenen Plan.</p>';
    html += activeBanner();
    html += '<button class="btn primary block" data-go="/plan-neu" style="margin:14px 0">Neuen Plan anlegen</button>';
    html += "<h2>Vorlagen</h2>";
    SatzCatalog.PLANS.forEach(function (plan) {
      html += planButton(plan);
    });
    html += "<h2>Deine Pläne</h2>";
    if (!custom.length) {
      html += '<div class="empty"><strong>Noch keine eigenen Pläne</strong>Lege einen Plan an oder speichere eine Vorlage als Kopie.</div>';
    } else {
      custom.forEach(function (plan) {
        html += planButton(plan);
      });
    }
    html += nav("/plaene");
    return html;
  }

  function planButton(plan) {
    const days = (plan.days || []).length;
    return (
      '<button class="list-btn" data-go="/plan/' +
      esc(plan.id) +
      '"><div><strong>' +
      esc(plan.name) +
      '</strong><div class="meta">' +
      days +
      (days === 1 ? " Trainingstag" : " Trainingstage") +
      (plan.builtin ? " · Vorlage" : "") +
      "</div></div><span>›</span></button>"
    );
  }

  function renderPlan(id) {
    const plan = SatzStore.getPlan(id);
    if (!plan) return missing("Plan nicht gefunden", "/plaene");
    let html = '<button class="back" data-go="/plaene">‹ Pläne</button><h1>' + esc(plan.name) + "</h1>";
    html += '<p class="lead">' + esc(plan.description || "Eigener Plan") + "</p>";
    html += activeBanner();
    (plan.days || []).forEach(function (day) {
      html += '<div class="card day"><div class="row"><h3>' + esc(day.name) + '</h3><button class="btn small primary" data-action="start-day" data-plan="' + esc(plan.id) + '" data-day="' + esc(day.id) + '">Starten</button></div>';
      (day.exercises || []).forEach(function (item) {
        const ex = SatzStore.getExercise(item.exerciseId);
        const name = ex ? ex.name : "Unbekannte Übung";
        const metric = ex && ex.metric === "seconds" ? "Sek." : "Wdh.";
        html += '<div class="ex-line"><span>' + esc(name) + '</span><span class="muted">' + item.sets + " × " + item.reps + " " + metric + "</span></div>";
      });
      html += "</div>";
    });
    html += '<div class="stack">';
    if (plan.builtin) {
      html += '<button class="btn block" data-action="copy-plan" data-plan="' + esc(plan.id) + '">Als eigenen Plan bearbeiten</button>';
    } else {
      html += '<button class="btn block" data-go="/plan/' + esc(plan.id) + '/bearbeiten">Plan bearbeiten</button>';
      html += '<button class="btn danger block" data-action="delete-plan" data-plan="' + esc(plan.id) + '">Plan löschen</button>';
    }
    html += "</div>";
    html += nav("/plaene");
    return html;
  }

  function blankPlan() {
    return {
      id: SatzStore.uid("plan"),
      name: "",
      description: "",
      builtin: false,
      days: [{ id: SatzStore.uid("day"), name: "Training", exercises: [] }]
    };
  }

  function renderPlanEditor(id) {
    if (!id || id === "neu") {
      if (!draftPlan || draftPlan._fresh !== true) draftPlan = blankPlan();
      draftPlan._fresh = true;
    } else if (!draftPlan || draftPlan.id !== id) {
      const plan = SatzStore.getPlan(id);
      if (!plan || plan.builtin) return missing("Plan nicht gefunden", "/plaene");
      draftPlan = SatzStore.clone(plan);
    }
    const plan = draftPlan;
    let html = '<button class="back" data-action="cancel-edit">‹ Abbrechen</button><h1>' + (id === "neu" || !id ? "Neuer Plan" : "Plan bearbeiten") + "</h1>";
    html += '<label class="field"><span>Name</span><input type="text" id="plan-name" maxlength="60" value="' + esc(plan.name) + '" placeholder="z. B. Mein Push-Tag"></label>';
    html += '<label class="field"><span>Notiz</span><input type="text" id="plan-desc" maxlength="120" value="' + esc(plan.description || "") + '" placeholder="optional"></label>';
    plan.days.forEach(function (day, dayIndex) {
      html += '<div class="card"><label class="field"><span>Trainingstag</span><input type="text" data-day-name="' + dayIndex + '" value="' + esc(day.name) + '"></label>';
      day.exercises.forEach(function (item, exIndex) {
        const ex = SatzStore.getExercise(item.exerciseId);
        html += '<div class="card" style="background:var(--bg-elev)"><div class="row"><strong>' + esc(ex ? ex.name : "Übung") + '</strong><button class="btn small danger" data-action="remove-plan-ex" data-day="' + dayIndex + '" data-ex="' + exIndex + '">Weg</button></div>';
        html += '<div class="btn-row" style="margin-top:8px"><label class="field" style="flex:1;margin:0"><span>Sätze</span><input type="number" min="1" max="12" data-sets="' + dayIndex + "-" + exIndex + '" value="' + item.sets + '"></label>';
        html += '<label class="field" style="flex:1;margin:0"><span>Ziel</span><input type="number" min="1" max="120" data-reps="' + dayIndex + "-" + exIndex + '" value="' + item.reps + '"></label></div></div>';
      });
      html += '<button class="btn block" data-action="pick-ex" data-day="' + dayIndex + '">Übung hinzufügen</button>';
      if (plan.days.length > 1) {
        html += '<button class="btn ghost block" style="margin-top:8px" data-action="remove-day" data-day="' + dayIndex + '">Tag entfernen</button>';
      }
      html += "</div>";
    });
    html += '<button class="btn ghost block" data-action="add-day">Weiteren Tag hinzufügen</button>';
    html += '<button class="btn primary block" style="margin-top:10px" data-action="save-plan">Plan speichern</button>';
    html += nav("/plaene");
    return html;
  }

  function renderExercises() {
    const q = (document.getElementById("ex-search") && document.getElementById("ex-search").value) || "";
    return exercisesHtml(q);
  }

  function exercisesHtml(query) {
    const needle = (query || "").trim().toLowerCase();
    const list = SatzStore.allExercises().filter(function (ex) {
      return !needle || ex.name.toLowerCase().indexOf(needle) !== -1 || (ex.muscle || "").toLowerCase().indexOf(needle) !== -1;
    });
    let html = '<button class="back" data-go="/mehr">‹ Mehr</button><h1>Übungen</h1><p class="lead">Bibliothek plus deine eigenen Übungen.</p>';
    html += '<label class="field"><span>Suche</span><input type="search" id="ex-search" value="' + esc(query || "") + '" placeholder="Name oder Muskel"></label>';
    html += '<div class="card"><h3>Eigene Übung</h3><label class="field"><span>Name</span><input type="text" id="new-ex-name" maxlength="50" placeholder="z. B. Kabelzug von oben"></label>';
    html += '<label class="field"><span>Muskelgruppe</span><select id="new-ex-muscle">' + SatzCatalog.MUSCLES.map(function (m) { return "<option>" + esc(m) + "</option>"; }).join("") + "</select></label>";
    html += '<label class="field"><span>Zählen in</span><select id="new-ex-metric"><option value="reps">Wiederholungen</option><option value="seconds">Sekunden</option></select></label>';
    html += '<button class="btn primary block" data-action="add-exercise">Übung speichern</button></div>';
    html += "<h2>" + list.length + " Übungen</h2>";
    list.forEach(function (ex) {
      html += '<div class="list-btn"><div><strong>' + esc(ex.name) + '</strong><div class="meta">' + esc(ex.muscle || "Eigene") + (ex.metric === "seconds" ? " · Sekunden" : "") + (SatzCatalog.EXERCISES.some(function (b) { return b.id === ex.id; }) ? "" : " · eigen") + '</div></div>';
      if (!SatzCatalog.EXERCISES.some(function (b) { return b.id === ex.id; })) {
        html += '<button class="btn small danger" data-action="delete-exercise" data-id="' + esc(ex.id) + '">Löschen</button>';
      }
      html += "</div>";
    });
    html += nav("/mehr");
    return html;
  }

  function startWorkoutFromDay(planId, dayId) {
    const state = SatzStore.getState();
    if (state.activeWorkout) {
      if (!confirm("Es läuft schon ein Training. Das aktuelle verwerfen und neu starten?")) return;
    }
    const plan = SatzStore.getPlan(planId);
    if (!plan) return;
    const day = plan.days.find(function (item) { return item.id === dayId; });
    if (!day) return;
    const workout = {
      id: SatzStore.uid("wo"),
      planId: plan.id,
      dayId: day.id,
      title: plan.name + " · " + day.name,
      startedAt: new Date().toISOString(),
      finishedAt: null,
      exercises: day.exercises.map(function (item) {
        const ex = SatzStore.getExercise(item.exerciseId) || { id: item.exerciseId, name: "Übung", metric: "reps" };
        const last = SatzStore.lastPerformance(ex.id);
        const sets = [];
        for (let i = 0; i < item.sets; i++) {
          const prev = last && last.sets[i] ? last.sets[i] : last && last.sets[last.sets.length - 1];
          sets.push({
            weight: prev && prev.weight !== "" && prev.weight != null ? prev.weight : "",
            reps: prev && prev.reps ? prev.reps : item.reps,
            done: false
          });
        }
        return { exerciseId: ex.id, name: ex.name, metric: ex.metric || "reps", targetReps: item.reps, sets: sets };
      })
    };
    SatzStore.update(function (s) {
      s.activeWorkout = workout;
      s.restTimer = null;
    });
    go("/training");
  }

  function startFreeWorkout() {
    const state = SatzStore.getState();
    if (state.activeWorkout && !confirm("Es läuft schon ein Training. Das aktuelle verwerfen und neu starten?")) return;
    SatzStore.update(function (s) {
      s.activeWorkout = {
        id: SatzStore.uid("wo"),
        planId: null,
        dayId: null,
        title: "Freies Training",
        startedAt: new Date().toISOString(),
        finishedAt: null,
        exercises: []
      };
      s.restTimer = null;
    });
    go("/training");
  }

  function renderWorkout() {
    const workout = SatzStore.getState().activeWorkout;
    if (!workout) {
      return '<button class="back" data-go="/">‹ Heute</button><div class="empty"><strong>Kein aktives Training</strong>Wähle einen Plan und starte einen Tag.</div><button class="btn primary block" data-go="/plaene">Zu den Plänen</button>' + nav("/");
    }
    let html = '<div class="workout-head"><button class="back" data-go="/">‹ Heute</button><div class="row"><div><h1 style="font-size:24px">' + esc(workout.title) + '</h1><p class="small">Seit ' + esc(fmtDate(workout.startedAt)) + "</p></div></div></div>";
    if (!workout.exercises.length) {
      html += '<div class="empty"><strong>Noch keine Übung</strong>Füge Übungen hinzu und logge deine Sätze.</div>';
    }
    workout.exercises.forEach(function (ex, exIndex) {
      const allDone = ex.sets.length && ex.sets.every(function (set) { return set.done; });
      html += '<div class="card ex-card' + (allDone ? " done" : "") + '"><div class="row"><h3>' + esc(ex.name) + '</h3><button class="btn small ghost" data-action="remove-wo-ex" data-ex="' + exIndex + '">Weg</button></div>';
      html += '<div class="last-time">' + esc(lastTimeText(ex.exerciseId)) + "</div>";
      html += '<div class="set-labels"><span>kg</span><span>' + metricLabel(ex.metric) + "</span></div>";
      ex.sets.forEach(function (set, setIndex) {
        html += setRow(exIndex, setIndex, set, ex.metric);
      });
      html += '<button class="btn block" data-action="add-set" data-ex="' + exIndex + '">Satz hinzufügen</button></div>';
    });
    html += '<button class="btn block" data-action="pick-wo-ex">Übung hinzufügen</button>';
    html += '<div class="btn-row" style="margin-top:10px"><button class="btn danger" data-action="discard-workout">Verwerfen</button><button class="btn primary" data-action="finish-workout">Fertig</button></div>';
    return html;
  }

  function setRow(exIndex, setIndex, set, metric) {
    const weight = set.weight === "" || set.weight == null ? "" : fmtKg(set.weight);
    const reps = set.reps === "" || set.reps == null ? "" : String(set.reps);
    return (
      '<div class="set-row' + (set.done ? " done" : "") + '"><div class="set-main"><div class="set-idx">Satz ' + (setIndex + 1) + '</div><div class="set-fields">' +
      stepper("weight", exIndex, setIndex, weight, "kg") +
      stepper("reps", exIndex, setIndex, reps, metric === "seconds" ? "Sek" : "Wdh") +
      '</div></div><button class="check' + (set.done ? " on" : "") + '" data-action="toggle-set" data-ex="' + exIndex + '" data-set="' + setIndex + '">' + (set.done ? "Satz erledigt" : "Satz abhaken") + "</button></div>"
    );
  }

  function stepper(field, exIndex, setIndex, value, placeholder) {
    return (
      '<div class="stepper"><button type="button" data-action="step" data-field="' + field + '" data-ex="' + exIndex + '" data-set="' + setIndex + '" data-dir="-1">−</button>' +
      '<input inputmode="decimal" data-field="' + field + '" data-ex="' + exIndex + '" data-set="' + setIndex + '" value="' + esc(value) + '" placeholder="' + placeholder + '">' +
      '<button type="button" data-action="step" data-field="' + field + '" data-ex="' + exIndex + '" data-set="' + setIndex + '" data-dir="1">+</button></div>'
    );
  }

  function renderHistory() {
    const workouts = SatzStore.getState().workouts.slice().reverse();
    let html = '<h1>Verlauf</h1><p class="lead">Alle abgeschlossenen Trainings auf diesem Gerät.</p>';
    html += activeBanner();
    if (!workouts.length) {
      html += '<div class="empty"><strong>Noch leer</strong>Sobald du ein Training abschließt, erscheint es hier.</div>';
    } else {
      workouts.forEach(function (workout) {
        const sets = workout.exercises.reduce(function (sum, ex) {
          return sum + ex.sets.filter(function (set) { return set.done; }).length;
        }, 0);
        html +=
          '<button class="list-btn hist-item" data-go="/verlauf/' +
          esc(workout.id) +
          '"><div><strong>' +
          esc(workout.title) +
          '</strong><div class="when">' +
          esc(fmtDate(workout.finishedAt)) +
          " · " +
          sets +
          " Sätze</div></div><span>›</span></button>";
      });
    }
    html += nav("/verlauf");
    return html;
  }

  function renderHistoryDetail(id) {
    const workout = SatzStore.getState().workouts.find(function (item) { return item.id === id; });
    if (!workout) return missing("Training nicht gefunden", "/verlauf");
    let html = '<button class="back" data-go="/verlauf">‹ Verlauf</button><h1>' + esc(workout.title) + "</h1>";
    html += '<p class="lead">' + esc(fmtDate(workout.finishedAt)) + "</p>";
    workout.exercises.forEach(function (ex) {
      html += '<div class="card"><h3>' + esc(ex.name) + "</h3>";
      ex.sets.forEach(function (set, index) {
        if (!set.done) return;
        const weight = Number(set.weight) || 0;
        html += '<div class="ex-line"><span>Satz ' + (index + 1) + "</span><span>" + (weight > 0 ? fmtKg(weight) + " kg × " : "") + set.reps + " " + metricLabel(ex.metric) + "</span></div>";
      });
      html += "</div>";
    });
    html += '<button class="btn danger block" data-action="delete-workout" data-id="' + esc(workout.id) + '">Eintrag löschen</button>';
    html += nav("/verlauf");
    return html;
  }

  function renderProgress(exerciseId) {
    const workouts = SatzStore.getState().workouts;
    const used = {};
    workouts.forEach(function (workout) {
      workout.exercises.forEach(function (ex) {
        if (ex.sets.some(function (set) { return set.done; })) used[ex.exerciseId] = ex.name;
      });
    });
    const ids = Object.keys(used);
    let html = '<h1>Fortschritt</h1><p class="lead">Bestleistungen und Kraftverlauf pro Übung.</p>';
    html += activeBanner();
    if (!ids.length) {
      html += '<div class="empty"><strong>Noch keine Daten</strong>Logge ein paar Sätze, dann siehst du hier Bestwerte und die Kurve.</div>';
      html += nav("/fortschritt");
      return html;
    }
    const selected = exerciseId && used[exerciseId] ? exerciseId : ids[0];
    html += '<label class="field"><span>Übung</span><select id="progress-ex">' + ids.map(function (id) {
      return '<option value="' + esc(id) + '"' + (id === selected ? " selected" : "") + ">" + esc(used[id]) + "</option>";
    }).join("") + "</select></label>";
    const points = SatzChart.sessionPoints(workouts, selected);
    const pb = SatzChart.personalBests(points);
    const ex = SatzStore.getExercise(selected);
    const metric = (ex && ex.metric) || (points[0] && points[0].metric) || "reps";
    html += '<div class="pb-grid">';
    html += pbCard("Bestes Gewicht", pb.weight ? fmtKg(pb.weight) + " kg" : "–");
    html += pbCard(metric === "seconds" ? "Längste Zeit" : "Beste Wdh.", pb.reps ? pb.reps + (metric === "seconds" ? " Sek." : "") : "–");
    html += pbCard("Geschätzte 1RM", pb.score && metric !== "seconds" && pb.weight ? fmtKg(Math.round(pb.score * 10) / 10) + " kg" : "–");
    html += pbCard("Einheiten", String(points.length));
    html += "</div>";
    html += '<div class="seg"><button type="button" data-action="chart-metric" data-metric="score" class="' + (chartMetric === "score" ? "on" : "") + '">1RM</button><button type="button" data-action="chart-metric" data-metric="weight" class="' + (chartMetric === "weight" ? "on" : "") + '">Gewicht</button><button type="button" data-action="chart-metric" data-metric="volume" class="' + (chartMetric === "volume" ? "on" : "") + '">Volumen</button></div>';
    html += SatzChart.render(points, chartMetric);
    html += '<p class="small">1RM ist eine Schätzung aus Gewicht und Wiederholungen. Die Kurve zeigt den besten Satz jeder Einheit.</p>';
    html += nav("/fortschritt");
    return html;
  }

  function pbCard(label, value) {
    return '<div class="pb"><div class="k">' + esc(label) + '</div><div class="v">' + esc(value) + "</div></div>";
  }

  function renderMore() {
    const settings = SatzStore.getState().settings;
    let html = '<h1>Mehr</h1><p class="lead">Pause, Übungen und Backup. Alles bleibt auf diesem Gerät.</p>';
    html += activeBanner();
    html += '<div class="card"><h3>Standardpause</h3><p class="small">Startet nach jedem abgehakten Satz.</p>';
    html += '<div class="btn-row" style="margin:10px 0">';
    [60, 90, 120, 180].forEach(function (sec) {
      html += '<button class="btn small' + (settings.restSeconds === sec ? " primary" : "") + '" data-action="rest-preset" data-sec="' + sec + '">' + sec + "s</button>";
    });
    html += '</div><label class="field"><span>Eigene Dauer in Sekunden</span><input type="number" id="rest-seconds" min="15" max="300" value="' + settings.restSeconds + '"></label>';
    html += '<button class="btn block" data-action="save-rest">Pause speichern</button></div>';
    html += '<div class="card"><div class="row"><div><h3>Ton</h3><p class="small">Kurzer Piep, wenn die Pause vorbei ist.</p></div><button class="btn small' + (settings.sound ? " primary" : "") + '" data-action="toggle-sound">' + (settings.sound ? "An" : "Aus") + "</button></div></div>";
    html += '<div class="card"><div class="row"><div><h3>Vibration</h3><p class="small">Falls dein Gerät das unterstützt.</p></div><button class="btn small' + (settings.vibrate ? " primary" : "") + '" data-action="toggle-vibrate">' + (settings.vibrate ? "An" : "Aus") + "</button></div></div>";
    html += '<button class="list-btn" data-go="/uebungen"><div><strong>Übungsbibliothek</strong><div class="meta">Ansehen und eigene Übungen anlegen</div></div><span>›</span></button>';
    html += '<div class="card"><h3>Backup</h3><p class="small">Exportiere alle Pläne, Übungen und den Verlauf als Datei. Auf dem iPhone öffnet sich das Teilen-Menü.</p>';
    html += '<button class="btn primary block" data-action="export">Daten exportieren</button>';
    html += '<label class="btn block" style="display:flex;align-items:center;justify-content:center;margin-top:8px">Daten importieren<input type="file" id="import-file" accept="application/json,.json,text/plain" hidden></label>';
    html += '<p class="small" style="margin-top:8px">Import ersetzt die aktuellen Daten auf diesem Gerät.</p></div>';
    html += '<div class="card"><h3>Zum Home-Bildschirm</h3><p class="small">In Safari: Teilen-Symbol, dann „Zum Home-Bildschirm“. Danach läuft Satz wie eine App und offline.</p></div>';
    html += '<button class="btn danger block" data-action="reset-all">Alle Daten löschen</button>';
    html += nav("/mehr");
    return html;
  }

  function missing(text, back) {
    return '<button class="back" data-go="' + back + '">‹ Zurück</button><div class="empty"><strong>' + esc(text) + "</strong></div>" + nav(back);
  }

  function renderSheet() {
    if (!sheet) return "";
    const list = SatzStore.allExercises();
    let html = '<div class="sheet" data-action="close-sheet"><div class="sheet-panel" data-stop="1"><div class="row"><h2>Übung wählen</h2><button class="btn small" data-action="close-sheet">Fertig</button></div>';
    html += '<label class="field"><span>Suche</span><input type="search" id="sheet-search" placeholder="Übung suchen"></label><div id="sheet-list">';
    html += sheetList(list, "");
    html += "</div></div></div>";
    return html;
  }

  function sheetList(list, query) {
    const needle = (query || "").trim().toLowerCase();
    return list
      .filter(function (ex) {
        return !needle || ex.name.toLowerCase().indexOf(needle) !== -1;
      })
      .map(function (ex) {
        return '<button class="list-btn" data-action="choose-ex" data-id="' + esc(ex.id) + '"><div><strong>' + esc(ex.name) + '</strong><div class="meta">' + esc(ex.muscle || "") + "</div></div><span>+</span></button>";
      })
      .join("");
  }

  function renderTimer() {
    const snap = SatzTimer.snapshot();
    if (!snap) {
      timerRoot.innerHTML = "";
      return;
    }
    const done = snap.done;
    timerRoot.innerHTML =
      '<div class="timer-bar' + (done ? " done" : "") + '"><div class="row"><div><div class="small">' +
      esc(done ? "Pause vorbei" : snap.label) +
      '</div><div class="timer-time">' +
      (done ? "Weiter" : SatzTimer.format(snap.remainingMs)) +
      '</div></div><button class="btn small" data-action="timer-stop">Schließen</button></div>' +
      '<div class="timer-actions"><button class="btn" data-action="timer-adjust" data-delta="-15">−15s</button><button class="btn" data-action="timer-adjust" data-delta="15">+15s</button><button class="btn primary" data-action="timer-stop">Skip</button></div></div>';
  }

  function render() {
    const r = route();
    const parts = r.parts;
    let html = "";
    const workoutOpen = parts[0] === "training";
    document.body.classList.toggle("workout-open", workoutOpen);

    if (!parts.length) html = renderHome();
    else if (parts[0] === "plaene") html = renderPlans();
    else if (parts[0] === "plan" && parts[2] === "bearbeiten") html = renderPlanEditor(parts[1]);
    else if (parts[0] === "plan") html = renderPlan(parts[1]);
    else if (parts[0] === "plan-neu") html = renderPlanEditor("neu");
    else if (parts[0] === "uebungen") html = exercisesHtml("");
    else if (parts[0] === "training") html = renderWorkout();
    else if (parts[0] === "verlauf" && parts[1]) html = renderHistoryDetail(parts[1]);
    else if (parts[0] === "verlauf") html = renderHistory();
    else if (parts[0] === "fortschritt") html = renderProgress(parts[1]);
    else if (parts[0] === "mehr") html = renderMore();
    else html = renderHome();

    app.innerHTML = html + renderSheet();
    renderTimer();
    document.body.classList.toggle("timer-open", !!SatzTimer.snapshot());
  }

  function currentWorkout() {
    return SatzStore.getState().activeWorkout;
  }

  function saveWorkout(mutator) {
    SatzStore.update(function (state) {
      if (!state.activeWorkout) return;
      mutator(state.activeWorkout);
    });
  }

  function syncDraftFromDom() {
    if (!draftPlan) return;
    const name = document.getElementById("plan-name");
    const desc = document.getElementById("plan-desc");
    if (name) draftPlan.name = name.value;
    if (desc) draftPlan.description = desc.value;
    draftPlan.days.forEach(function (day, dayIndex) {
      const input = document.querySelector('[data-day-name="' + dayIndex + '"]');
      if (input) day.name = input.value;
      day.exercises.forEach(function (item, exIndex) {
        const sets = document.querySelector('[data-sets="' + dayIndex + "-" + exIndex + '"]');
        const reps = document.querySelector('[data-reps="' + dayIndex + "-" + exIndex + '"]');
        if (sets) item.sets = Math.max(1, Number(sets.value) || 1);
        if (reps) item.reps = Math.max(1, Number(reps.value) || 1);
      });
    });
  }

  function addExerciseToWorkout(exerciseId) {
    const ex = SatzStore.getExercise(exerciseId);
    if (!ex) return;
    const last = SatzStore.lastPerformance(exerciseId);
    saveWorkout(function (workout) {
      const sets = [];
      for (let i = 0; i < 3; i++) {
        const prev = last && last.sets[i] ? last.sets[i] : last && last.sets[last.sets.length - 1];
        sets.push({
          weight: prev && prev.weight !== "" ? prev.weight : "",
          reps: prev && prev.reps ? prev.reps : ex.metric === "seconds" ? 30 : 8,
          done: false
        });
      }
      workout.exercises.push({
        exerciseId: ex.id,
        name: ex.name,
        metric: ex.metric || "reps",
        targetReps: ex.metric === "seconds" ? 30 : 8,
        sets: sets
      });
    });
  }

  async function exportData() {
    const payload = SatzStore.exportPayload();
    const json = JSON.stringify(payload, null, 2);
    const stamp = new Date().toISOString().slice(0, 10);
    const filename = "satz-backup-" + stamp + ".json";
    const file = new File([json], filename, { type: "application/json" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: "Satz Backup", text: "Satz Trainingsdaten" });
        toast("Backup bereit zum Speichern");
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
    toast("Backup exportiert");
  }

  function importFile(file) {
    const reader = new FileReader();
    reader.onload = function () {
      try {
        if (!confirm("Import ersetzt alle aktuellen Daten auf diesem Gerät. Fortfahren?")) return;
        SatzStore.importPayload(String(reader.result || ""));
        toast("Backup importiert");
        render();
      } catch (err) {
        alert("Import fehlgeschlagen. Bitte eine Satz-Backup-Datei wählen.");
      }
    };
    reader.readAsText(file);
  }

  function onClick(event) {
    const stop = event.target.closest("[data-stop]");
    const actionEl = event.target.closest("[data-action]");
    const goEl = event.target.closest("[data-go]");

    if (event.target.classList.contains("sheet") && !stop) {
      sheet = null;
      render();
      return;
    }

    if (goEl) {
      go(goEl.getAttribute("data-go"));
      return;
    }
    if (!actionEl) return;
    const action = actionEl.getAttribute("data-action");
    SatzTimer.unlockAudio();

    if (action === "free-workout") startFreeWorkout();
    else if (action === "start-day") startWorkoutFromDay(actionEl.getAttribute("data-plan"), actionEl.getAttribute("data-day"));
    else if (action === "copy-plan") {
      const plan = SatzStore.getPlan(actionEl.getAttribute("data-plan"));
      if (!plan) return;
      draftPlan = SatzStore.clone(plan);
      draftPlan.id = SatzStore.uid("plan");
      draftPlan.builtin = false;
      draftPlan.name = plan.name + " (Kopie)";
      draftPlan.days = draftPlan.days.map(function (day) {
        return { id: SatzStore.uid("day"), name: day.name, exercises: SatzStore.clone(day.exercises) };
      });
      SatzStore.update(function (state) {
        state.customPlans.push(SatzStore.clone(draftPlan));
      });
      go("/plan/" + draftPlan.id + "/bearbeiten");
    } else if (action === "delete-plan") {
      if (!confirm("Diesen Plan wirklich löschen?")) return;
      const id = actionEl.getAttribute("data-plan");
      SatzStore.update(function (state) {
        state.customPlans = state.customPlans.filter(function (plan) { return plan.id !== id; });
      });
      go("/plaene");
    } else if (action === "cancel-edit") {
      draftPlan = null;
      go("/plaene");
    } else if (action === "add-day") {
      syncDraftFromDom();
      draftPlan.days.push({ id: SatzStore.uid("day"), name: "Tag " + (draftPlan.days.length + 1), exercises: [] });
      render();
    } else if (action === "remove-day") {
      syncDraftFromDom();
      draftPlan.days.splice(Number(actionEl.getAttribute("data-day")), 1);
      render();
    } else if (action === "pick-ex") {
      syncDraftFromDom();
      sheet = { type: "plan", dayIndex: Number(actionEl.getAttribute("data-day")) };
      render();
    } else if (action === "pick-wo-ex") {
      sheet = { type: "workout" };
      render();
    } else if (action === "close-sheet") {
      sheet = null;
      render();
    } else if (action === "choose-ex") {
      const id = actionEl.getAttribute("data-id");
      if (sheet && sheet.type === "plan") {
        const ex = SatzStore.getExercise(id);
        draftPlan.days[sheet.dayIndex].exercises.push({
          exerciseId: id,
          sets: 3,
          reps: ex && ex.metric === "seconds" ? 30 : 8
        });
      } else if (sheet && sheet.type === "workout") {
        addExerciseToWorkout(id);
      }
      sheet = null;
      render();
    } else if (action === "remove-plan-ex") {
      syncDraftFromDom();
      draftPlan.days[Number(actionEl.getAttribute("data-day"))].exercises.splice(Number(actionEl.getAttribute("data-ex")), 1);
      render();
    } else if (action === "save-plan") {
      syncDraftFromDom();
      if (!draftPlan.name.trim()) {
        alert("Bitte gib dem Plan einen Namen.");
        return;
      }
      if (!draftPlan.days.some(function (day) { return day.exercises.length; })) {
        alert("Füge mindestens eine Übung hinzu.");
        return;
      }
      draftPlan.name = draftPlan.name.trim();
      delete draftPlan._fresh;
      SatzStore.update(function (state) {
        const idx = state.customPlans.findIndex(function (plan) { return plan.id === draftPlan.id; });
        if (idx >= 0) state.customPlans[idx] = SatzStore.clone(draftPlan);
        else state.customPlans.push(SatzStore.clone(draftPlan));
      });
      const id = draftPlan.id;
      draftPlan = null;
      toast("Plan gespeichert");
      go("/plan/" + id);
    } else if (action === "add-exercise") {
      const name = (document.getElementById("new-ex-name").value || "").trim();
      const muscle = document.getElementById("new-ex-muscle").value;
      const metric = document.getElementById("new-ex-metric").value;
      if (!name) {
        alert("Bitte einen Namen eingeben.");
        return;
      }
      SatzStore.update(function (state) {
        state.customExercises.push({
          id: SatzStore.uid("ex"),
          name: name,
          muscle: muscle,
          metric: metric === "seconds" ? "seconds" : "reps"
        });
      });
      toast("Übung gespeichert");
      render();
    } else if (action === "delete-exercise") {
      if (!confirm("Eigene Übung löschen?")) return;
      const id = actionEl.getAttribute("data-id");
      SatzStore.update(function (state) {
        state.customExercises = state.customExercises.filter(function (ex) { return ex.id !== id; });
      });
      render();
    } else if (action === "step") {
      const workout = currentWorkout();
      if (!workout) return;
      const ex = workout.exercises[Number(actionEl.getAttribute("data-ex"))];
      const set = ex.sets[Number(actionEl.getAttribute("data-set"))];
      const field = actionEl.getAttribute("data-field");
      const dir = Number(actionEl.getAttribute("data-dir"));
      if (field === "weight") {
        const current = Number(set.weight) || 0;
        set.weight = Math.max(0, Math.round((current + dir * 2.5) * 10) / 10);
      } else {
        const current = Number(set.reps) || 0;
        set.reps = Math.max(0, current + dir);
      }
      SatzStore.update(function () {});
      render();
    } else if (action === "toggle-set") {
      const workout = currentWorkout();
      if (!workout) return;
      const exIndex = Number(actionEl.getAttribute("data-ex"));
      const setIndex = Number(actionEl.getAttribute("data-set"));
      const ex = workout.exercises[exIndex];
      const set = ex.sets[setIndex];
      set.done = !set.done;
      SatzStore.update(function () {});
      if (set.done) {
        SatzTimer.start(SatzStore.getState().settings.restSeconds, "Pause · " + ex.name);
      }
      render();
    } else if (action === "add-set") {
      saveWorkout(function (workout) {
        const ex = workout.exercises[Number(actionEl.getAttribute("data-ex"))];
        const last = ex.sets[ex.sets.length - 1] || { weight: "", reps: ex.targetReps || 8 };
        ex.sets.push({ weight: last.weight, reps: last.reps, done: false });
      });
      render();
    } else if (action === "remove-wo-ex") {
      saveWorkout(function (workout) {
        workout.exercises.splice(Number(actionEl.getAttribute("data-ex")), 1);
      });
      render();
    } else if (action === "finish-workout") {
      const workout = currentWorkout();
      if (!workout) return;
      const doneSets = workout.exercises.reduce(function (sum, ex) {
        return sum + ex.sets.filter(function (set) { return set.done; }).length;
      }, 0);
      if (!doneSets) {
        alert("Hak mindestens einen Satz ab, bevor du fertig bist.");
        return;
      }
      if (!confirm("Training abschließen und speichern?")) return;
      SatzStore.update(function (state) {
        const finished = SatzStore.clone(state.activeWorkout);
        finished.finishedAt = new Date().toISOString();
        finished.exercises = finished.exercises
          .map(function (ex) {
            ex.sets = ex.sets.filter(function (set) { return set.done; });
            return ex;
          })
          .filter(function (ex) { return ex.sets.length; });
        state.workouts.push(finished);
        state.activeWorkout = null;
        state.restTimer = null;
      });
      toast("Training gespeichert");
      go("/verlauf");
    } else if (action === "discard-workout") {
      if (!confirm("Aktives Training wirklich verwerfen?")) return;
      SatzStore.update(function (state) {
        state.activeWorkout = null;
        state.restTimer = null;
      });
      go("/");
    } else if (action === "delete-workout") {
      if (!confirm("Diesen Verlaufseintrag löschen?")) return;
      const id = actionEl.getAttribute("data-id");
      SatzStore.update(function (state) {
        state.workouts = state.workouts.filter(function (workout) { return workout.id !== id; });
      });
      go("/verlauf");
    } else if (action === "rest-preset") {
      SatzStore.update(function (state) {
        state.settings.restSeconds = SatzStore.clampRest(actionEl.getAttribute("data-sec"));
      });
      render();
    } else if (action === "save-rest") {
      const input = document.getElementById("rest-seconds");
      SatzStore.update(function (state) {
        state.settings.restSeconds = SatzStore.clampRest(input.value);
      });
      toast("Pause gespeichert");
      render();
    } else if (action === "toggle-sound") {
      SatzStore.update(function (state) {
        state.settings.sound = !state.settings.sound;
      });
      render();
    } else if (action === "toggle-vibrate") {
      SatzStore.update(function (state) {
        state.settings.vibrate = !state.settings.vibrate;
      });
      render();
    } else if (action === "export") {
      exportData();
    } else if (action === "reset-all") {
      if (!confirm("Wirklich alle Daten auf diesem Gerät löschen?")) return;
      SatzStore.replaceState(SatzStore.emptyState());
      toast("Daten gelöscht");
      go("/");
      render();
    } else if (action === "timer-stop") {
      SatzTimer.stop();
    } else if (action === "timer-adjust") {
      SatzTimer.adjust(Number(actionEl.getAttribute("data-delta")));
    } else if (action === "chart-metric") {
      chartMetric = actionEl.getAttribute("data-metric");
      render();
    }
  }

  function onInput(event) {
    const el = event.target;
    if (el.id === "ex-search") {
      const pos = el.selectionStart;
      app.innerHTML = exercisesHtml(el.value) + renderSheet();
      const again = document.getElementById("ex-search");
      if (again) {
        again.focus();
        again.setSelectionRange(pos, pos);
      }
      return;
    }
    if (el.id === "sheet-search") {
      const list = document.getElementById("sheet-list");
      if (list) list.innerHTML = sheetList(SatzStore.allExercises(), el.value);
      return;
    }
    if (el.id === "progress-ex") {
      go("/fortschritt/" + el.value);
      return;
    }
    if (el.dataset && el.dataset.field && currentWorkout()) {
      const workout = currentWorkout();
      const ex = workout.exercises[Number(el.dataset.ex)];
      const set = ex.sets[Number(el.dataset.set)];
      const parsed = parseNum(el.value);
      set[el.dataset.field] = parsed;
      SatzStore.update(function () {});
    }
  }

  function onChange(event) {
    if (event.target.id === "import-file" && event.target.files && event.target.files[0]) {
      importFile(event.target.files[0]);
      event.target.value = "";
    }
    if (event.target.id === "progress-ex") {
      go("/fortschritt/" + event.target.value);
    }
  }

  document.addEventListener("click", onClick);
  document.addEventListener("input", onInput);
  document.addEventListener("change", onChange);
  window.addEventListener("hashchange", function () {
    const parts = route().parts;
    const editing = parts[0] === "plan-neu" || (parts[0] === "plan" && parts[2] === "bearbeiten");
    if (!editing) draftPlan = null;
    sheet = null;
    render();
  });

  SatzTimer.bind(function () {
    renderTimer();
    document.body.classList.toggle("timer-open", !!SatzTimer.snapshot());
  });

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    });
  }

  if (!location.hash) location.hash = "#/";
  render();
})();
