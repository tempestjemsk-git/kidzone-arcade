(() => {
  const canvas = document.getElementById("pizzaCanvas");
  const ctx = canvas.getContext("2d");
  const tray = document.getElementById("tray");
  const promptEmoji = document.getElementById("promptEmoji");
  const promptText = document.getElementById("promptText");
  const prevBtn = document.getElementById("prevBtn");
  const nextBtn = document.getElementById("nextBtn");
  const soundBtn = document.getElementById("soundBtn");
  const ovenGlow = document.getElementById("ovenGlow");
  const confettiLayer = document.getElementById("confettiLayer");
  const stepDots = Array.from(document.querySelectorAll(".step-dot"));

  let soundEnabled = true;
  let audioCtx = null;

  function playSound(freq, duration = 0.09, type = "sine") {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.09, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration);
    } catch {
      // Ignore audio errors
    }
  }

  function playFanfare() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      setTimeout(() => playSound(f, 0.18, "triangle"), i * 110);
    });
  }

  const BASES = [
    { id: "classic", label: "Classic", emoji: "🫓", color: "#f3c68f", rim: "#d99b52" },
    { id: "golden", label: "Golden", emoji: "🥯", color: "#fcd34d", rim: "#d97706" },
    { id: "wheat", label: "Wheat", emoji: "🌾", color: "#d6a374", rim: "#925e32" },
  ];

  const SAUCES = [
    { id: "tomato", label: "Tomato", emoji: "🍅", color: "#ef4444" },
    { id: "alfredo", label: "Creamy", emoji: "🥛", color: "#fef3c7" },
    { id: "bbq", label: "Sweet BBQ", emoji: "🍯", color: "#9a3412" },
  ];

  const CHEESES = [
    { id: "mozzarella", label: "Mozzarella", emoji: "🧀", color: "#fef08a" },
    { id: "cheddar", label: "Cheddar", emoji: "🟧", color: "#facc15" },
    { id: "rainbow", label: "Fun Mix", emoji: "🌈", color: "#fde047" },
  ];

  const TOPPINGS = [
    { id: "pepperoni", label: "Pepperoni", emoji: "🍕" },
    { id: "mushroom", label: "Mushroom", emoji: "🍄" },
    { id: "olive", label: "Olives", emoji: "🫒" },
    { id: "pineapple", label: "Pineapple", emoji: "🍍" },
    { id: "pepper", label: "Pepper", emoji: "🫑" },
    { id: "corn", label: "Corn", emoji: "🌽" },
  ];

  const state = {
    step: 0,
    base: BASES[0],
    sauce: null,
    cheese: null,
    toppings: [], // { emoji, x, y }
    baked: false,
    baking: false,
  };

  function drawPizza() {
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Plate shadow
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.beginPath();
    ctx.arc(cx, cy + 6, 146, 0, Math.PI * 2);
    ctx.fill();

    // Crust rim
    ctx.fillStyle = state.baked ? "#b45309" : state.base.rim;
    ctx.beginPath();
    ctx.arc(cx, cy, 140, 0, Math.PI * 2);
    ctx.fill();

    // Inner dough
    ctx.fillStyle = state.base.color;
    ctx.beginPath();
    ctx.arc(cx, cy, 120, 0, Math.PI * 2);
    ctx.fill();

    // Sauce
    if (state.sauce) {
      ctx.fillStyle = state.sauce.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 110, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cheese
    if (state.cheese) {
      ctx.fillStyle = state.cheese.color;
      ctx.beginPath();
      ctx.arc(cx, cy, 102, 0, Math.PI * 2);
      ctx.fill();
    }

    // Toppings
    ctx.font = "28px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    state.toppings.forEach((t) => {
      ctx.fillText(t.emoji, t.x, t.y);
    });
  }

  function addToppingAt(emoji, x, y) {
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const dx = x - cx;
    const dy = y - cy;
    if (Math.hypot(dx, dy) > 95) {
      const angle = Math.atan2(dy, dx);
      x = cx + Math.cos(angle) * 85;
      y = cy + Math.sin(angle) * 85;
    }
    state.toppings.push({ emoji, x, y });
    playSound(440 + Math.random() * 180, 0.08);
    drawPizza();
  }

  function addRandomTopping(emoji) {
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.random() * 82;
    const x = canvas.width / 2 + Math.cos(angle) * radius;
    const y = canvas.height / 2 + Math.sin(angle) * radius;
    addToppingAt(emoji, x, y);
  }

  function launchConfetti() {
    confettiLayer.innerHTML = "";
    const icons = ["🎉", "🍕", "⭐", "🎈", "✨"];
    for (let i = 0; i < 18; i++) {
      const el = document.createElement("span");
      el.className = "confetti";
      el.textContent = icons[i % icons.length];
      el.style.left = `${Math.random() * 90}%`;
      el.style.animationDelay = `${Math.random() * 0.4}s`;
      confettiLayer.appendChild(el);
    }
  }

  function renderStep() {
    stepDots.forEach((dot, idx) => {
      dot.classList.toggle("active", idx === state.step);
      dot.classList.toggle("done", idx < state.step);
    });

    ovenGlow.classList.add("hidden");
    prevBtn.classList.toggle("hidden", state.step === 0 || state.step === 5);
    nextBtn.classList.remove("hidden");
    tray.innerHTML = "";

    if (state.step === 0) {
      promptEmoji.textContent = "🫓";
      promptText.textContent = "Pick your pizza crust!";
      nextBtn.textContent = "Next →";
      BASES.forEach((b) => {
        const btn = makeIngBtn(b.emoji, b.label, state.base.id === b.id, () => {
          state.base = b;
          playSound(330, 0.08);
          renderStep();
          drawPizza();
        });
        tray.appendChild(btn);
      });
    } else if (state.step === 1) {
      promptEmoji.textContent = "🍅";
      promptText.textContent = "Spread yummy sauce!";
      nextBtn.textContent = "Next →";
      SAUCES.forEach((s) => {
        const btn = makeIngBtn(s.emoji, s.label, state.sauce?.id === s.id, () => {
          state.sauce = s;
          playSound(392, 0.09);
          renderStep();
          drawPizza();
        });
        tray.appendChild(btn);
      });
    } else if (state.step === 2) {
      promptEmoji.textContent = "🧀";
      promptText.textContent = "Sprinkle melty cheese!";
      nextBtn.textContent = "Next →";
      CHEESES.forEach((c) => {
        const btn = makeIngBtn(c.emoji, c.label, state.cheese?.id === c.id, () => {
          state.cheese = c;
          playSound(493.88, 0.09);
          renderStep();
          drawPizza();
        });
        tray.appendChild(btn);
      });
    } else if (state.step === 3) {
      promptEmoji.textContent = "🍄";
      promptText.textContent = "Tap or drag toppings!";
      nextBtn.textContent = "Bake! 🔥";
      TOPPINGS.forEach((t) => {
        const btn = makeIngBtn(t.emoji, t.label, false, () => addRandomTopping(t.emoji));
        btn.draggable = true;
        btn.addEventListener("dragstart", (e) => {
          e.dataTransfer.setData("text/plain", t.emoji);
        });
        tray.appendChild(btn);
      });
    } else if (state.step === 4) {
      promptEmoji.textContent = "🔥";
      promptText.textContent = "Baking your pizza...";
      ovenGlow.classList.remove("hidden");
      nextBtn.classList.add("hidden");
      prevBtn.classList.add("hidden");
      playSound(220, 0.25, "triangle");
      setTimeout(() => {
        state.baked = true;
        state.step = 5;
        drawPizza();
        playFanfare();
        launchConfetti();
        renderStep();
      }, 1500);
    } else if (state.step === 5) {
      promptEmoji.textContent = "🎉";
      promptText.textContent = "Yum! Your pizza is ready!";
      nextBtn.textContent = "Play Again 🍕";
    }
  }

  function makeIngBtn(emoji, label, selected, onClick) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `ing-btn${selected ? " selected" : ""}`;
    btn.innerHTML = `<span class="ing-emoji">${emoji}</span><span>${label}</span>`;
    btn.addEventListener("click", onClick);
    return btn;
  }

  canvas.addEventListener("dragover", (e) => e.preventDefault());
  canvas.addEventListener("drop", (e) => {
    e.preventDefault();
    if (state.step !== 3) return;
    const emoji = e.dataTransfer.getData("text/plain");
    if (!emoji) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
    addToppingAt(emoji, x, y);
  });

  prevBtn.addEventListener("click", () => {
    if (state.step > 0) {
      state.step--;
      renderStep();
    }
  });

  nextBtn.addEventListener("click", () => {
    if (state.step === 5) {
      state.step = 0;
      state.base = BASES[0];
      state.sauce = null;
      state.cheese = null;
      state.toppings = [];
      state.baked = false;
      confettiLayer.innerHTML = "";
      drawPizza();
      renderStep();
      return;
    }
    state.step++;
    renderStep();
  });

  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
  });

  drawPizza();
  renderStep();
})();
