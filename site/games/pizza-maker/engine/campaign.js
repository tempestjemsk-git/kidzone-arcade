// Campaign neighborhoods, levels, customers, ingredients, and persistent progress
(function (root) {
  const SAVE_KEY = "kidzone_cat_pizza_save_v1";

  const INGREDIENTS = [
    { id: "pepperoni", label: "Pepperoni", color: "#c93b2b" },
    { id: "mushroom", label: "Mushroom", color: "#a68a6d" },
    { id: "olive", label: "Olives", color: "#27272a" },
    { id: "pineapple", label: "Pineapple", color: "#facc15" },
    { id: "pepper", label: "Pepper", color: "#16a34a" },
    { id: "corn", label: "Corn", color: "#fde047" },
  ];

  const NEIGHBORHOODS = [
    {
      id: "sunny-lane",
      name: "☀️ Sunny Lane",
      themeBg: "#fff7e6",
      themeAccent: "#f59e0b",
      levels: [
        {
          id: 1,
          type: "cook",
          houseName: "Bear's Cottage",
          customer: { id: "bear", name: "Bear", color: "#9c6644", ear: "#7f5539" },
          order: ["pepperoni"],
          rewardHat: "chef",
        },
        {
          id: 2,
          type: "cook",
          houseName: "Bunny's Garden",
          customer: { id: "bunny", name: "Bunny", color: "#e5e7eb", ear: "#f9a8d4" },
          order: ["mushroom", "corn"],
          rewardFur: "cream",
        },
        {
          id: 3,
          type: "boss",
          houseName: "Golden Oven",
          customer: { id: "raccoon", name: "Chef Raccoon", color: "#64748b", ear: "#334155" },
          targetCatches: 6,
          rewardHat: "crown",
        },
      ],
    },
    {
      id: "berry-beach",
      name: "🏖️ Berry Beach",
      themeBg: "#e0f7fa",
      themeAccent: "#0ea5e9",
      levels: [
        {
          id: 4,
          type: "cook",
          houseName: "Fox's Shack",
          customer: { id: "fox", name: "Fox", color: "#ea580c", ear: "#fed7aa" },
          order: ["pineapple", "olive"],
          rewardHat: "visor",
        },
        {
          id: 5,
          type: "cook",
          houseName: "Owl's Tower",
          customer: { id: "owl", name: "Owl", color: "#854d0e", ear: "#fde047" },
          order: ["pepper", "mushroom", "pepperoni"],
          rewardFur: "tuxedo",
        },
        {
          id: 6,
          type: "boss",
          houseName: "Golden Kitchen",
          customer: { id: "octopus", name: "Capt. Octo", color: "#a855f7", ear: "#d8b4fe" },
          targetCatches: 8,
          rewardHat: "star-crown",
        },
      ],
    },
  ];

  const ALL_LEVELS = NEIGHBORHOODS.flatMap((n) =>
    n.levels.map((lvl) => ({ ...lvl, neighborhoodId: n.id, neighborhoodName: n.name }))
  );

  function loadProgress() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
          unlockedHats: Array.isArray(parsed.unlockedHats) ? parsed.unlockedHats : ["none"],
          unlockedFurs: Array.isArray(parsed.unlockedFurs) ? parsed.unlockedFurs : ["ginger"],
          catHat: parsed.catHat || "none",
          catFur: parsed.catFur || "ginger",
          stars: Number(parsed.stars || 0),
        };
      }
    } catch {
      // Ignore storage errors
    }
    return {
      completedLevels: [],
      unlockedHats: ["none"],
      unlockedFurs: ["ginger"],
      catHat: "none",
      catFur: "ginger",
      stars: 0,
    };
  }

  function saveProgress(prog) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(prog));
    } catch {
      // Ignore storage errors
    }
  }

  function isLevelUnlocked(prog, levelId) {
    if (levelId === 1) return true;
    return prog.completedLevels.includes(levelId - 1);
  }

  function completeLevel(prog, level) {
    if (!prog.completedLevels.includes(level.id)) {
      prog.completedLevels.push(level.id);
      prog.stars += level.type === "boss" ? 3 : 1;
    }
    if (level.rewardHat && !prog.unlockedHats.includes(level.rewardHat)) {
      prog.unlockedHats.push(level.rewardHat);
      prog.catHat = level.rewardHat;
    }
    if (level.rewardFur && !prog.unlockedFurs.includes(level.rewardFur)) {
      prog.unlockedFurs.push(level.rewardFur);
      prog.catFur = level.rewardFur;
    }
    saveProgress(prog);
    return prog;
  }

  root.PizzaCampaign = {
    INGREDIENTS,
    NEIGHBORHOODS,
    ALL_LEVELS,
    loadProgress,
    saveProgress,
    isLevelUnlocked,
    completeLevel,
  };
}(typeof self !== "undefined" ? self : this));
