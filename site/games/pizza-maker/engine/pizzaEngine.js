(() => {
  const canvas = document.getElementById("pizzaCanvas");
  const ctx = canvas.getContext("2d");
  const tray = document.getElementById("tray");
  const progressFill = document.getElementById("progressFill");
  const handHint = document.getElementById("handHint");
  const ovenGlow = document.getElementById("ovenGlow");
  const confettiLayer = document.getElementById("confettiLayer");
  const soundBtn = document.getElementById("soundBtn");
  const restartBtn = document.getElementById("restartBtn");
  const stepDots = Array.from(document.querySelectorAll(".step-dot"));

  const CX = canvas.width / 2;
  const CY = canvas.height / 2;

  let soundEnabled = true;
  let audioCtx = null;

  function playSound(freq, duration = 0.08, type = "sine") {
    if (!soundEnabled) return;
    try {
      if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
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

  const TOPPINGS = [
    { id: "pepperoni", label: "Pepperoni", emoji: "🍕" },
    { id: "mushroom", label: "Mushroom", emoji: "🍄" },
    { id: "olive", label: "Olives", emoji: "🫒" },
    { id: "pineapple", label: "Pineapple", emoji: "🍍" },
    { id: "pepper", label: "Pepper", emoji: "🫑" },
    { id: "corn", label: "Corn", emoji: "🌽" },
  ];

  const state = {
    step: 0, // 0: dough, 1: sauce, 2: toppings, 3: cheese, 4: bake, 5: finish
    doughProgress: 0, // 0..100
    sauceSpots: [], // { x, y, r }
    selectedTopping: TOPPINGS[0],
    toppings: [], // { emoji, x, y }
    cheeseParticles: [], // { x, y, vx, vy, size }
    cheeseProgress: 0, // 0..100
    baked: false,
    isPointerDown: false,
    lastPointer: null,
  };

  function resetGame() {
    state.step = 0;
    state.doughProgress = 0;
    state.sauceSpots = [];
    state.selectedTopping = TOPPINGS[0];
    state.toppings = [];
    state.cheeseParticles = [];
    state.cheeseProgress = 0;
    state.baked = false;
    state.isPointerDown = false;
    state.lastPointer = null;
    ovenGlow.classList.add("hidden");
    confettiLayer.innerHTML = "";
    updateUI();
    draw();
  }

  function setProgress(pct) {
    progressFill.style.width = `${Math.min(100, Math.max(0, pct))}%`;
  }

  function updateUI() {
    stepDots.forEach((dot, idx) => {
      dot.classList.toggle("active", idx === state.step);
      dot.classList.toggle("done", idx < state.step);
    });

    tray.innerHTML = "";
    handHint.classList.remove("hidden");

    if (state.step === 0) {
      setProgress(state.doughProgress);
    } else if (state.step === 1) {
      setProgress((state.sauceSpots.length / 26) * 100);
    } else if (state.step === 2) {
      handHint.classList.add("hidden");
      setProgress(Math.min(100, state.toppings.length * 20));
      TOPPINGS.forEach((t) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `ing-btn${state.selectedTopping.id === t.id ? " selected" : ""}`;
        btn.innerHTML = `<span class="ing-emoji">${t.emoji}</span><span>${t.label}</span>`;
        btn.draggable = true;
        btn.addEventListener("click", () => {
          state.selectedTopping = t;
          playSound(360, 0.06);
          updateUI();
        });
        btn.addEventListener("dragstart", (e) => {
          state.selectedTopping = t;
          e.dataTransfer.setData("text/plain", t.emoji);
        });
        tray.appendChild(btn);
      });

      if (state.toppings.length > 0) {
        const cheeseBtn = document.createElement("button");
        cheeseBtn.type = "button";
        cheeseBtn.className = "big-action-btn";
        cheeseBtn.textContent = "Add Cheese! 🧀";
        cheeseBtn.addEventListener("click", () => {
          state.step = 3;
          playSound(493.88, 0.1);
          updateUI();
          draw();
        });
        tray.appendChild(cheeseBtn);
      }
    } else if (state.step === 3) {
      setProgress(state.cheeseProgress);
      const hintBadge = document.createElement("div");
      hintBadge.className = "ing-btn selected";
      hintBadge.innerHTML = `<span class="ing-emoji">🧀</span><span>Shake!</span>`;
      tray.appendChild(hintBadge);
    } else if (state.step === 4) {
      handHint.classList.add("hidden");
      setProgress(100);
      const bakeBtn = document.createElement("button");
      bakeBtn.type = "button";
      bakeBtn.className = "big-action-btn";
      bakeBtn.textContent = "Bake Pizza! 🔥";
      bakeBtn.addEventListener("click", startBaking);
      tray.appendChild(bakeBtn);
    } else if (state.step === 5) {
      handHint.classList.add("hidden");
      setProgress(100);
      const againBtn = document.createElement("button");
      againBtn.type = "button";
      againBtn.className = "big-action-btn green";
      againBtn.textContent = "Play Again 🔄";
      againBtn.addEventListener("click", resetGame);

      const homeLink = document.createElement("a");
      homeLink.className = "big-action-btn blue";
      homeLink.href = "../../index.html";
      homeLink.textContent = "Arcade 🏠";

      tray.appendChild(againBtn);
      tray.appendChild(homeLink);
    }
  }

  function startBaking() {
    tray.innerHTML = "";
    ovenGlow.classList.remove("hidden");
    playSound(220, 0.25, "triangle");
    setTimeout(() => {
      ovenGlow.classList.add("hidden");
      state.baked = true;
      state.step = 5;
      draw();
      playFanfare();
      launchConfetti();
      updateUI();
    }, 1500);
  }

  function launchConfetti() {
    confettiLayer.innerHTML = "";
    const icons = ["🎉", "🍕", "⭐", "🎈", "✨"];
    for (let i = 0; i < 20; i++) {
      const el = document.createElement("span");
      el.className = "confetti";
      el.textContent = icons[i % icons.length];
      el.style.left = `${Math.random() * 90}%`;
      el.style.animationDelay = `${Math.random() * 0.4}s`;
      confettiLayer.appendChild(el);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Plate shadow
    ctx.fillStyle = "rgba(0,0,0,0.08)";
    ctx.beginPath();
    ctx.arc(CX, CY + 6, 152, 0, Math.PI * 2);
    ctx.fill();

    // Dough radius grows from 78 to 145 as kneaded
    const doughRadius = 78 + (state.doughProgress / 100) * 67;
    ctx.fillStyle = state.baked ? "#b45309" : "#d99b52";
    ctx.beginPath();
    ctx.arc(CX, CY, doughRadius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = state.baked ? "#f59e0b" : "#f3c68f";
    ctx.beginPath();
    ctx.arc(CX, CY, Math.max(60, doughRadius - 18), 0, Math.PI * 2);
    ctx.fill();

    // Sauce spots
    ctx.fillStyle = "#ef4444";
    state.sauceSpots.forEach((s) => {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    });

    // Toppings
    ctx.font = "30px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    state.toppings.forEach((t) => {
      ctx.fillText(t.emoji, t.x, t.y);
    });

    // Cheese particles
    ctx.fillStyle = state.baked ? "#fde047" : "#fef08a";
    state.cheeseParticles.forEach((c) => {
      ctx.beginPath();
      ctx.roundRect(c.x - c.size / 2, c.y - 2, c.size, 4, 2);
      ctx.fill();
    });
  }

  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  function handleInteraction(pos) {
    const dist = Math.hypot(pos.x - CX, pos.y - CY);
    if (dist > 148) return;

    if (state.step === 0) {
      state.doughProgress = Math.min(100, state.doughProgress + 7);
      playSound(240 + state.doughProgress, 0.05);
      setProgress(state.doughProgress);
      draw();
      if (state.doughProgress >= 100) {
        state.step = 1;
        playSound(523.25, 0.12, "triangle");
        updateUI();
      }
    } else if (state.step === 1) {
      if (dist <= 118) {
        state.sauceSpots.push({ x: pos.x, y: pos.y, r: 22 });
        playSound(320 + Math.random() * 60, 0.04);
        setProgress((state.sauceSpots.length / 26) * 100);
        draw();
        if (state.sauceSpots.length >= 26) {
          state.step = 2;
          playSound(587.33, 0.12, "triangle");
          updateUI();
        }
      }
    } else if (state.step === 3) {
      for (let i = 0; i < 4; i++) {
        state.cheeseParticles.push({
          x: pos.x + (Math.random() - 0.5) * 44,
          y: pos.y + (Math.random() - 0.5) * 44,
          size: 8 + Math.random() * 6,
        });
      }
      state.cheeseProgress = Math.min(100, state.cheeseProgress + 5);
      playSound(460 + Math.random() * 100, 0.04);
      setProgress(state.cheeseProgress);
      draw();
      if (state.cheeseProgress >= 100) {
        state.step = 4;
        playSound(659.25, 0.14, "triangle");
        updateUI();
      }
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    state.isPointerDown = true;
    const pos = getCanvasPos(e);
    state.lastPointer = pos;
    if (state.step === 2) {
      if (Math.hypot(pos.x - CX, pos.y - CY) <= 115) {
        state.toppings.push({ emoji: state.selectedTopping.emoji, x: pos.x, y: pos.y });
        playSound(440 + Math.random() * 140, 0.07);
        draw();
        updateUI();
      }
    } else {
      handleInteraction(pos);
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!state.isPointerDown) return;
    const pos = getCanvasPos(e);
    if (state.lastPointer && Math.hypot(pos.x - state.lastPointer.x, pos.y - state.lastPointer.y) > 10) {
      state.lastPointer = pos;
      handleInteraction(pos);
    }
  });

  window.addEventListener("pointerup", () => {
    state.isPointerDown = false;
  });

  canvas.addEventListener("dragover", (e) => e.preventDefault());
  canvas.addEventListener("drop", (e) => {
    e.preventDefault();
    if (state.step !== 2) return;
    const emoji = e.dataTransfer.getData("text/plain") || state.selectedTopping.emoji;
    const pos = getCanvasPos(e);
    if (Math.hypot(pos.x - CX, pos.y - CY) <= 115) {
      state.toppings.push({ emoji, x: pos.x, y: pos.y });
      playSound(440 + Math.random() * 140, 0.07);
      draw();
      updateUI();
    }
  });

  soundBtn.addEventListener("click", () => {
    soundEnabled = !soundEnabled;
    soundBtn.textContent = soundEnabled ? "🔊" : "🔇";
  });
  restartBtn.addEventListener("click", resetGame);

  resetGame();
})();
