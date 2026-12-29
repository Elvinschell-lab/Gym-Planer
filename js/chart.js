(function (global) {
  function epley(weight, reps) {
    if (!(weight > 0) || !(reps > 0)) return 0;
    if (reps === 1) return weight;
    return weight * (1 + reps / 30);
  }

  function setScore(set, metric) {
    if (!set || !set.done) return 0;
    const weight = Number(set.weight) || 0;
    const reps = Number(set.reps) || 0;
    if (metric === "seconds") return reps;
    if (weight <= 0) return reps;
    return epley(weight, reps);
  }

  function sessionPoints(workouts, exerciseId) {
    const points = [];
    workouts.forEach(function (workout) {
      const ex = workout.exercises.find(function (item) { return item.exerciseId === exerciseId; });
      if (!ex) return;
      const done = (ex.sets || []).filter(function (set) { return set.done; });
      if (!done.length) return;
      const metric = ex.metric || "reps";
      let bestWeight = 0;
      let bestReps = 0;
      let bestScore = 0;
      let volume = 0;
      done.forEach(function (set) {
        const weight = Number(set.weight) || 0;
        const reps = Number(set.reps) || 0;
        if (weight > bestWeight) bestWeight = weight;
        if (reps > bestReps) bestReps = reps;
        const score = setScore(set, metric);
        if (score > bestScore) bestScore = score;
        volume += weight > 0 ? weight * reps : reps;
      });
      points.push({
        date: workout.finishedAt || workout.startedAt,
        bestWeight: bestWeight,
        bestReps: bestReps,
        bestScore: bestScore,
        volume: volume,
        metric: metric,
        sets: done
      });
    });
    return points;
  }

  function personalBests(points) {
    const pb = { weight: 0, reps: 0, score: 0, volume: 0 };
    points.forEach(function (point) {
      if (point.bestWeight > pb.weight) pb.weight = point.bestWeight;
      if (point.bestReps > pb.reps) pb.reps = point.bestReps;
      if (point.bestScore > pb.score) pb.score = point.bestScore;
      if (point.volume > pb.volume) pb.volume = point.volume;
    });
    return pb;
  }

  function render(points, metric) {
    if (!points.length) {
      return '<div class="empty"><strong>Noch keine Kurve</strong>Sobald du diese Übung loggst, siehst du hier deine Entwicklung.</div>';
    }
    const width = 340;
    const height = 180;
    const padL = 36;
    const padR = 12;
    const padT = 16;
    const padB = 28;
    const values = points.map(function (point) {
      if (metric === "weight") return point.bestWeight || point.bestReps;
      if (metric === "volume") return point.volume;
      return point.bestScore;
    });
    const max = Math.max.apply(null, values.concat([1]));
    const min = 0;
    const innerW = width - padL - padR;
    const innerH = height - padT - padB;
    const coords = values.map(function (value, index) {
      const x = padL + (points.length === 1 ? innerW / 2 : (index / (points.length - 1)) * innerW);
      const y = padT + innerH - ((value - min) / (max - min)) * innerH;
      return { x: x, y: y, value: value };
    });
    const line = coords.map(function (c, i) { return (i ? "L" : "M") + c.x.toFixed(1) + " " + c.y.toFixed(1); }).join(" ");
    const dots = coords.map(function (c) {
      return '<circle cx="' + c.x.toFixed(1) + '" cy="' + c.y.toFixed(1) + '" r="3.5" fill="#d4ff4a"></circle>';
    }).join("");
    const first = formatDay(points[0].date);
    const last = formatDay(points[points.length - 1].date);
    const yMax = formatTick(max);
    return (
      '<div class="chart-wrap"><svg viewBox="0 0 ' + width + " " + height + '" role="img" aria-label="Kraftverlauf">' +
      '<line x1="' + padL + '" y1="' + padT + '" x2="' + padL + '" y2="' + (padT + innerH) + '" stroke="#2c3440" />' +
      '<line x1="' + padL + '" y1="' + (padT + innerH) + '" x2="' + (width - padR) + '" y2="' + (padT + innerH) + '" stroke="#2c3440" />' +
      '<text x="4" y="' + (padT + 4) + '" fill="#9aa3ae" font-size="10">' + yMax + "</text>" +
      '<text x="4" y="' + (padT + innerH) + '" fill="#9aa3ae" font-size="10">0</text>' +
      '<path d="' + line + '" fill="none" stroke="#d4ff4a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"></path>' +
      dots +
      '<text x="' + padL + '" y="' + (height - 8) + '" fill="#9aa3ae" font-size="10">' + first + "</text>" +
      '<text x="' + (width - padR) + '" y="' + (height - 8) + '" fill="#9aa3ae" font-size="10" text-anchor="end">' + last + "</text>" +
      "</svg></div>"
    );
  }

  function formatDay(iso) {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit" });
  }

  function formatTick(value) {
    return Number(value).toLocaleString("de-DE", { maximumFractionDigits: 0 });
  }

  global.SatzChart = {
    epley: epley,
    sessionPoints: sessionPoints,
    personalBests: personalBests,
    render: render
  };
})(window);
