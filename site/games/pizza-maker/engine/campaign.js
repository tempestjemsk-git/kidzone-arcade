// 30-Home Forest Path Campaign, Costumes, Visual Addition Puzzles (1-10), and Save State
(function (root) {
  const SAVE_KEY = "kidzone_forest_cat_pizza_v1";

  const INGREDIENTS = [
    { id: "pepperoni", label: "Salami", color: "#b92b27" },
    { id: "mushroom", label: "Mushroom", color: "#a68a6d" },
    { id: "olive", label: "Olive", color: "#1f242d" },
    { id: "pineapple", label: "Pineapple", color: "#facc15" },
    { id: "pepper", label: "Pepper", color: "#16a34a" },
    { id: "corn", label: "Corn", color: "#fde047" },
  ];

  const ANIMALS = [
    { emoji: "🐰", name: "Bunny", roof: "#f472b6" },
    { emoji: "🦊", name: "Fox", roof: "#ea580c" },
    { emoji: "🦉", name: "Owl", roof: "#854d0e" },
    { emoji: "🐿️", name: "Squirrel", roof: "#d97706" },
    { emoji: "🦔", name: "Hedgehog", roof: "#78716c" },
    { emoji: "🦌", name: "Deer", roof: "#b45309" },
    { emoji: "🐸", name: "Frog", roof: "#16a34a" },
    { emoji: "🦡", name: "Badger", roof: "#475569" },
    { emoji: "🦦", name: "Otter", roof: "#0284c7" },
    { emoji: "🦝", name: "Raccoon", roof: "#64748b" },
    { emoji: "🐭", name: "Mouse", roof: "#94a3b8" },
    { emoji: "🦆", name: "Duck", roof: "#eab308" },
    { emoji: "🦫", name: "Beaver", roof: "#92400e" },
    { emoji: "🐦", name: "Robin", roof: "#ef4444" },
    { emoji: "🐢", name: "Turtle", roof: "#15803d" },
    { emoji: "🐨", name: "Koala", roof: "#6b7280" },
    { emoji: "🐼", name: "Panda", roof: "#1e293b" },
    { emoji: "🐶", name: "Puppy", roof: "#d97706" },
    { emoji: "🐷", name: "Piggy", roof: "#f472b6" },
    { emoji: "🐑", name: "Lamb", roof: "#cbd5e1" },
    { emoji: "🐐", name: "Goat", roof: "#a8a29e" },
    { emoji: "🦢", name: "Swan", roof: "#38bdf8" },
    { emoji: "🐥", name: "Chick", roof: "#facc15" },
    { emoji: "🐴", name: "Pony", roof: "#9a3412" },
    { emoji: "🐱", name: "Kitten", roof: "#fb923c" },
    { emoji: "🐻", name: "Cub", roof: "#78350f" },
    { emoji: "🦋", name: "Butterfly", roof: "#a855f7" },
    { emoji: "🐝", name: "Bee", roof: "#eab308" },
    { emoji: "🐞", name: "Ladybug", roof: "#dc2626" },
    { emoji: "🐻‍❄️", name: "Snow Bear", roof: "#0ea5e9" },
  ];

  // Generate 30 varied forest homes with gradual complexity (1 -> 3 toppings) and occasional Bear ambushes
  const HOMES = ANIMALS.map((animal, idx) => {
    const id = idx + 1;
    const count = id <= 4 ? 1 : id <= 14 ? 2 : 3;
    const order = [];
    for (let k = 0; k < count; k++) {
      const ing = INGREDIENTS[(idx + k * 2) % INGREDIENTS.length].id;
      if (!order.includes(ing)) order.push(ing);
    }
    const hasBearAmbush = id % 3 === 0; // Friendly Bear ambush every 3rd home (3, 6, 9, ..., 30)
    return {
      id,
      animal,
      order,
      hasBearAmbush,
    };
  });

  const COSTUMES = [
    { id: "none", icon: "😺", label: "Classic", cost: 0 },
    { id: "chef", icon: "👨‍🍳", label: "Chef", cost: 5 },
    { id: "crown", icon: "👑", label: "Crown", cost: 10 },
    { id: "wizard", icon: "🧙", label: "Wizard", cost: 15 },
    { id: "beret", icon: "🎨", label: "Beret", cost: 20 },
    { id: "star", icon: "🌟", label: "Star", cost: 25 },
  ];

  function loadSave() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        return {
          completedHomes: Array.isArray(p.completedHomes) ? p.completedHomes : [],
          medals: Number(p.medals || 0),
          coins: Number(p.coins || 0),
          unlockedCostumes: Array.isArray(p.unlockedCostumes) ? p.unlockedCostumes : ["none"],
          costume: p.costume || "none",
          clearedAmbushes: Array.isArray(p.clearedAmbushes) ? p.clearedAmbushes : [],
        };
      }
    } catch {
      // Ignore storage errors
    }
    return {
      completedHomes: [],
      medals: 0,
      coins: 0,
      unlockedCostumes: ["none"],
      costume: "none",
      clearedAmbushes: [],
    };
  }

  function writeSave(save) {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    } catch {
      // Ignore storage errors
    }
  }

  function isHomeUnlocked(save, homeId) {
    if (homeId === 1) return true;
    return save.completedHomes.includes(homeId - 1);
  }

  // Generate a friendly visual addition problem with numbers 1..10 (sum <= 10)
  function generateAdditionPuzzle() {
    const a = Math.floor(Math.random() * 5) + 1; // 1..5
    const maxB = Math.min(5, 10 - a);
    const b = Math.floor(Math.random() * maxB) + 1; // 1..5, total <= 10
    const answer = a + b;
    const icons = ["🍕", "🍓", "⭐", "🍄", "🧀"];
    const icon = icons[Math.floor(Math.random() * icons.length)];

    const choices = new Set([answer]);
    while (choices.size < 3) {
      const offset = Math.floor(Math.random() * 5) - 2;
      const cand = Math.max(1, Math.min(10, answer + offset));
      choices.add(cand);
    }
    const options = Array.from(choices).sort(() => Math.random() - 0.5);
    return { a, b, answer, icon, options };
  }

  root.ForestCampaign = {
    INGREDIENTS,
    HOMES,
    COSTUMES,
    loadSave,
    writeSave,
    isHomeUnlocked,
    generateAdditionPuzzle,
  };
}(typeof self !== "undefined" ? self : this));
