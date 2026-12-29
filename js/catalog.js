(function (global) {
  const MUSCLES = [
    "Beine",
    "Gesäß",
    "Brust",
    "Rücken",
    "Schultern",
    "Arme",
    "Core",
    "Ganzkörper"
  ];

  const EXERCISES = [
    { id: "kniebeuge", name: "Kniebeuge", muscle: "Beine", metric: "reps" },
    { id: "frontkniebeuge", name: "Frontkniebeuge", muscle: "Beine", metric: "reps" },
    { id: "beinpresse", name: "Beinpresse", muscle: "Beine", metric: "reps" },
    { id: "ausfallschritte", name: "Ausfallschritte", muscle: "Beine", metric: "reps" },
    { id: "rumaenisches-kreuzheben", name: "Rumänisches Kreuzheben", muscle: "Beine", metric: "reps" },
    { id: "kreuzheben", name: "Kreuzheben", muscle: "Rücken", metric: "reps" },
    { id: "beinbeuger", name: "Beinbeuger", muscle: "Beine", metric: "reps" },
    { id: "beinstrecker", name: "Beinstrecker", muscle: "Beine", metric: "reps" },
    { id: "wadenheben", name: "Wadenheben", muscle: "Beine", metric: "reps" },
    { id: "hip-thrust", name: "Hip Thrust", muscle: "Gesäß", metric: "reps" },
    { id: "bankdruecken", name: "Bankdrücken", muscle: "Brust", metric: "reps" },
    { id: "schraegbank", name: "Schrägbankdrücken", muscle: "Brust", metric: "reps" },
    { id: "kurzhantel-bank", name: "Kurzhantel-Bankdrücken", muscle: "Brust", metric: "reps" },
    { id: "liegestuetze", name: "Liegestütze", muscle: "Brust", metric: "reps" },
    { id: "butterfly", name: "Butterfly", muscle: "Brust", metric: "reps" },
    { id: "schulterdruecken", name: "Schulterdrücken", muscle: "Schultern", metric: "reps" },
    { id: "seitheben", name: "Seitheben", muscle: "Schultern", metric: "reps" },
    { id: "face-pulls", name: "Face Pulls", muscle: "Schultern", metric: "reps" },
    { id: "klimmzuege", name: "Klimmzüge", muscle: "Rücken", metric: "reps" },
    { id: "latzug", name: "Latzug", muscle: "Rücken", metric: "reps" },
    { id: "langhantelrudern", name: "Langhantelrudern", muscle: "Rücken", metric: "reps" },
    { id: "kurzhantelrudern", name: "Kurzhantelrudern", muscle: "Rücken", metric: "reps" },
    { id: "kabelrudern", name: "Kabelrudern", muscle: "Rücken", metric: "reps" },
    { id: "bizepscurls", name: "Bizepscurls", muscle: "Arme", metric: "reps" },
    { id: "hammercurls", name: "Hammercurls", muscle: "Arme", metric: "reps" },
    { id: "trizepsdruecken", name: "Trizepsdrücken", muscle: "Arme", metric: "reps" },
    { id: "dips", name: "Dips", muscle: "Arme", metric: "reps" },
    { id: "plank", name: "Plank", muscle: "Core", metric: "seconds" },
    { id: "crunch", name: "Crunches", muscle: "Core", metric: "reps" },
    { id: "beinheben", name: "Beinheben hängend", muscle: "Core", metric: "reps" }
  ];

  function day(id, name, items) {
    return {
      id,
      name,
      exercises: items.map(function (item) {
        return { exerciseId: item[0], sets: item[1], reps: item[2] };
      })
    };
  }

  const PLANS = [
    {
      id: "tpl-ganzkoerper",
      name: "Ganzkörper für Einsteiger",
      description: "Zwei Ganzkörpertage. Ideal, wenn du 2–3 Mal pro Woche trainierst.",
      builtin: true,
      days: [
        day("a", "Tag A", [
          ["kniebeuge", 3, 8],
          ["bankdruecken", 3, 8],
          ["langhantelrudern", 3, 8],
          ["schulterdruecken", 3, 8],
          ["plank", 3, 30]
        ]),
        day("b", "Tag B", [
          ["rumaenisches-kreuzheben", 3, 8],
          ["schraegbank", 3, 8],
          ["latzug", 3, 10],
          ["ausfallschritte", 3, 10],
          ["crunch", 3, 12]
        ])
      ]
    },
    {
      id: "tpl-okuk",
      name: "Oberkörper / Unterkörper",
      description: "Vier Einheiten möglich: zweimal oben, zweimal unten.",
      builtin: true,
      days: [
        day("ok", "Oberkörper", [
          ["bankdruecken", 4, 6],
          ["langhantelrudern", 4, 6],
          ["schulterdruecken", 3, 8],
          ["latzug", 3, 10],
          ["seitheben", 3, 12],
          ["bizepscurls", 3, 10],
          ["trizepsdruecken", 3, 10]
        ]),
        day("uk", "Unterkörper", [
          ["kniebeuge", 4, 6],
          ["rumaenisches-kreuzheben", 3, 8],
          ["beinpresse", 3, 10],
          ["beinbeuger", 3, 10],
          ["wadenheben", 3, 12],
          ["plank", 3, 40]
        ])
      ]
    },
    {
      id: "tpl-ppl",
      name: "Push / Pull / Beine",
      description: "Klassischer Dreier-Split für etwas mehr Volumen.",
      builtin: true,
      days: [
        day("push", "Push", [
          ["bankdruecken", 4, 6],
          ["schraegbank", 3, 8],
          ["schulterdruecken", 3, 8],
          ["seitheben", 3, 12],
          ["trizepsdruecken", 3, 10],
          ["dips", 3, 8]
        ]),
        day("pull", "Pull", [
          ["kreuzheben", 3, 5],
          ["klimmzuege", 3, 6],
          ["kabelrudern", 3, 10],
          ["face-pulls", 3, 12],
          ["bizepscurls", 3, 10],
          ["hammercurls", 3, 10]
        ]),
        day("legs", "Beine", [
          ["kniebeuge", 4, 6],
          ["beinpresse", 3, 10],
          ["rumaenisches-kreuzheben", 3, 8],
          ["ausfallschritte", 3, 10],
          ["beinbeuger", 3, 10],
          ["wadenheben", 4, 12]
        ])
      ]
    }
  ];

  global.SatzCatalog = {
    MUSCLES: MUSCLES,
    EXERCISES: EXERCISES,
    PLANS: PLANS
  };
})(window);
