// Main controller for Cat's Pizza Adventure (Neighborhood Map + Tactile Cooking + Boss Battle)
(function (root) {
  const { INGREDIENTS, NEIGHBORHOODS, ALL_LEVELS, loadProgress, saveProgress, isLevelUnlocked, completeLevel } = root.PizzaCampaign;
  const { STAGES, PizzaStateMachine } = root.PizzaCore;
  const PizzaAudio = root.PizzaAudio;
  const PizzaRenderer = root.PizzaRenderer;

  const homeLink = document.getElementById("homeLink");
  const mapBackBtn = document.getElementById("mapBackBtn");
  const starCountEl = document.getElementById("starCount");
  const soundBtn = document.getElementById("soundBtn");
  const musicBtn = document.getElementById("musicBtn");
  const restartBtn = document.getElementById("restartBtn");

  const mapScreen = document.getElementById("mapScreen");
  const playScreen = document.getElementById("playScreen");
  const catPreview = document.getElementById("catPreview");
  const hatRow = document.getElementById("hatRow");
  const furRow = document.getElementById("furRow");
  const neighborhoodList = document.getElementById("neighborhoodList");

  const customerAvatar = document.getElementById("customerAvatar");
  const orderBubble = document.getElementById("orderBubble");
  const progressFill = document.getElementById("progressFill");
  const canvas = document.getElementById("pizzaCanvas");
  const handHint = document.getElementById("handHint");
  const tray = document.getElementById("tray");

  const state = new PizzaStateMachine();
  const audio = new PizzaAudio();
  const renderer = new PizzaRenderer(canvas);
  let progress = loadProgress();
  let currentLevel = ALL_LEVELS[0];
  let inPlayMode = false;

  let activePointerId = null;
  let lastWorldPos = null;
  let draggingToppingId = null;
  let dragGhostEl = null;
  let rafId = null;
  let lastFrameMs = performance.now();
  let lastRenderedStage = null;

  const CUSTOMER_EMOJI = {
    bear: "🐻",
    bunny: "🐰",
    raccoon: "🦝",
    fox: "🦊",
    owl: "🦉",
    octopus: "🐙",
  };

  const HAT_LABELS = {
    none: "😺 No Hat",
    chef: "👨‍🍳 Chef",
    crown: "👑 Crown",
    visor: "🧢 Visor",
    "star-crown": "🌟 Star",
  };

  const FUR_LABELS = {
    ginger: "🟠 Ginger",
    cream: "⚪ Cream",
    tuxedo: "⚫ Tuxedo",
  };

  // Crisp small chopped-piece SVGs for buttons & visual order bubbles
  const PIECE_SVGS = {
    pepperoni: '<svg viewBox="0 0 28 28" width="24" height="24"><circle cx="14" cy="14" r="10" fill="#b92b27"/><circle cx="11" cy="11" r="1.8" fill="#f4a29e"/><circle cx="17" cy="16" r="1.6" fill="#f4a29e"/></svg>',
    mushroom: '<svg viewBox="0 0 28 28" width="24" height="24"><rect x="11" y="13" width="6" height="9" rx="2" fill="#e7d8c3"/><path d="M5 15a9 9 0 0 1 18 0Z" fill="#a68a6d"/></svg>',
    olive: '<svg viewBox="0 0 28 28" width="24" height="24"><circle cx="14" cy="14" r="7" fill="none" stroke="#1f242d" stroke-width="4.5"/></svg>',
    pineapple: '<svg viewBox="0 0 28 28" width="24" height="24"><rect x="7" y="8" width="14" height="12" rx="3" fill="#facc15"/><rect x="10" y="10" width="6" height="3" fill="#fef08a"/></svg>',
    pepper: '<svg viewBox="0 0 28 28" width="24" height="24"><path d="M8 18a8 8 0 0 1 12-8" fill="none" stroke="#16a34a" stroke-width="4.5" stroke-linecap="round"/></svg>',
    corn: '<svg viewBox="0 0 28 28" width="24" height="24"><ellipse cx="14" cy="14" rx="7" ry="5.5" fill="#fde047"/><circle cx="12" cy="12.5" r="1.6" fill="#fff"/></svg>',
  };

  function syncTopControls() {
    starCountEl.textContent = progress.stars;
    soundBtn.textContent = audio.muted ? "🔇" : "🔊";
    soundBtn.setAttribute("aria-pressed", String(audio.muted));
    musicBtn.textContent = audio.musicEnabled ? "🎵" : "🎶";
    musicBtn.classList.toggle("active", audio.musicEnabled && !audio.muted);
    homeLink.classList.toggle("hidden", inPlayMode);
    mapBackBtn.classList.toggle("hidden", !inPlayMode);
    restartBtn.classList.toggle("hidden", !inPlayMode);
  }

  function renderCatAvatarSvg() {
    const furMap = { ginger: "#f59e0b", cream: "#f3e8d2", tuxedo: "#334155" };
    const fill = furMap[progress.catFur] || "#f59e0b";
    let hatSvg = "";
    if (progress.catHat === "chef") {
      hatSvg = '<rect x="16" y="4" width="24" height="9" rx="4" fill="#fff" stroke="#cbd5e1"/><circle cx="28" cy="5" r="6" fill="#fff"/>';
    } else if (progress.catHat === "crown" || progress.catHat === "star-crown") {
      hatSvg = '<polygon points="16,15 18,4 24,10 28,2 32,10 38,4 40,15" fill="#facc15"/>';
    } else if (progress.catHat === "visor") {
      hatSvg = '<rect x="14" y="10" width="28" height="7" rx="3.5" fill="#0ea5e9"/>';
    }
    return `<svg viewBox="0 0 56 56" width="54" height="54">
      <polygon points="12,24 16,10 24,20" fill="${fill}"/>
      <polygon points="44,24 40,10 32,20" fill="${fill}"/>
      <circle cx="28" cy="31" r="16" fill="${fill}"/>
      <circle cx="22" cy="29" r="2.3" fill="#0f172a"/>
      <circle cx="34" cy="29" r="2.3" fill="#0f172a"/>
      <circle cx="28" cy="34" r="2.2" fill="#f472b6"/>
      ${hatSvg}
    </svg>`;
  }

  function renderMapScreen() {
    inPlayMode = false;
    mapScreen.classList.remove("hidden");
    playScreen.classList.add("hidden");
    syncTopControls();

    catPreview.innerHTML = renderCatAvatarSvg();

    hatRow.innerHTML = "";
    ["none", "chef", "crown", "visor", "star-crown"].forEach((hat) => {
      const unlocked = progress.unlockedHats.includes(hat);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `wardrobe-btn${progress.catHat === hat ? " active" : ""}${unlocked ? "" : " locked"}`;
      btn.textContent = unlocked ? HAT_LABELS[hat] : "🔒";
      btn.disabled = !unlocked;
      btn.addEventListener("click", () => {
        progress.catHat = hat;
        saveProgress(progress);
        audio.playPop();
        renderMapScreen();
      });
      hatRow.appendChild(btn);
    });

    furRow.innerHTML = "";
    ["ginger", "cream", "tuxedo"].forEach((fur) => {
      const unlocked = progress.unlockedFurs.includes(fur);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `wardrobe-btn${progress.catFur === fur ? " active" : ""}${unlocked ? "" : " locked"}`;
      btn.textContent = unlocked ? FUR_LABELS[fur] : "🔒";
      btn.disabled = !unlocked;
      btn.addEventListener("click", () => {
        progress.catFur = fur;
        saveProgress(progress);
        audio.playPop();
        renderMapScreen();
      });
      furRow.appendChild(btn);
    });

    neighborhoodList.innerHTML = "";
    NEIGHBORHOODS.forEach((hood) => {
      const card = document.createElement("div");
      card.className = "neighborhood-card";
      card.style.background = hood.themeBg;

      const title = document.createElement("div");
      title.className = "neighborhood-title";
      title.innerHTML = `<span>${hood.name}</span>`;
      card.appendChild(title);

      const row = document.createElement("div");
      row.className = "houses-row";

      hood.levels.forEach((lvl) => {
        const unlocked = isLevelUnlocked(progress, lvl.id);
        const done = progress.completedLevels.includes(lvl.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.levelId = String(lvl.id);
        btn.className = `house-btn${lvl.type === "boss" ? " boss" : ""}${unlocked ? "" : " locked"}`;
        btn.disabled = !unlocked;
        const icon = lvl.type === "boss" ? "🏆" : (CUSTOMER_EMOJI[lvl.customer.id] || "🏠");
        const badge = done ? "⭐" : (unlocked ? "▶" : "🔒");
        btn.innerHTML = `
          <span class="house-icon">${icon}</span>
          <span class="house-label">${lvl.houseName}</span>
          <span class="house-badge">${badge}</span>
        `;
        btn.addEventListener("click", () => {
          audio.unlock();
          audio.playPop();
          startLevel(lvl.id);
        });
        row.appendChild(btn);
      });

      card.appendChild(row);
      neighborhoodList.appendChild(card);
    });
  }

  function startLevel(levelId) {
    const lvl = ALL_LEVELS.find((l) => l.id === levelId) || ALL_LEVELS[0];
    currentLevel = lvl;
    inPlayMode = true;
    mapScreen.classList.add("hidden");
    playScreen.classList.remove("hidden");
    syncTopControls();

    state.resetForLevel(lvl);
    lastRenderedStage = null;
    renderer.resize();
    syncPlayUI(true);
  }

  function renderOrderBar() {
    const cust = currentLevel.customer;
    customerAvatar.style.background = cust.color;
    customerAvatar.textContent = CUSTOMER_EMOJI[cust.id] || "🐻";

    orderBubble.innerHTML = "";
    if (currentLevel.type === "boss") {
      const pill = document.createElement("span");
      pill.className = "order-item";
      pill.textContent = `🏆 Golden Pizza: ${state.bossCatches} / ${state.bossTarget}`;
      orderBubble.appendChild(pill);
      return;
    }

    state.getOrderStatus().forEach((item) => {
      const span = document.createElement("span");
      span.className = `order-item${item.done ? " done" : ""}`;
      span.innerHTML = `${PIECE_SVGS[item.id] || ""}${item.done ? "✅" : ""}`;
      orderBubble.appendChild(span);
    });
  }

  function updateProgressBar() {
    let pct = 0;
    if (state.stage === STAGES.DOUGH) pct = state.doughProgress;
    else if (state.stage === STAGES.SAUCE) pct = state.sauceProgress;
    else if (state.stage === STAGES.TOPPINGS) {
      const status = state.getOrderStatus();
      const doneCount = status.filter((s) => s.done).length;
      pct = status.length ? (doneCount / status.length) * 100 : 100;
    } else if (state.stage === STAGES.CHEESE) pct = state.cheeseProgress;
    else if (state.stage === STAGES.BOSS) pct = (state.bossCatches / state.bossTarget) * 100;
    else pct = 100;
    progressFill.style.width = `${Math.round(pct)}%`;
  }

  function syncPlayUI(forceTray = false) {
    renderOrderBar();
    updateProgressBar();

    const showHint =
      state.stage === STAGES.DOUGH ||
      state.stage === STAGES.SAUCE ||
      state.stage === STAGES.CHEESE ||
      state.stage === STAGES.BOSS;
    handHint.classList.toggle("hidden", !showHint);
    handHint.dataset.mode = state.stage;

    if (!forceTray && lastRenderedStage === state.stage) return;
    lastRenderedStage = state.stage;
    rebuildTray();
  }

  function rebuildTray() {
    tray.innerHTML = "";

    if (state.stage === STAGES.DOUGH) {
      tray.appendChild(makeCue("🫓", "Squish!"));
    } else if (state.stage === STAGES.SAUCE) {
      tray.appendChild(makeCue("🍅", "Spread!"));
    } else if (state.stage === STAGES.TOPPINGS) {
      INGREDIENTS.forEach((ing) => {
        const isOrdered = state.order.includes(ing.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.topping = ing.id;
        btn.className = `ing-btn${state.selectedToppingId === ing.id ? " selected" : ""}${isOrdered ? " ordered" : ""}`;
        btn.innerHTML = `${PIECE_SVGS[ing.id] || ""}<span>${ing.label}</span>`;
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          audio.unlock();
          state.selectTopping(ing.id);
          audio.playPop();
          rebuildTray();
          startTrayDrag(e, ing);
        });
        tray.appendChild(btn);
      });

      if (state.isOrderSatisfied() || state.toppings.length >= 3) {
        const cheeseBtn = document.createElement("button");
        cheeseBtn.type = "button";
        cheeseBtn.className = "big-action-btn pulse";
        cheeseBtn.textContent = "Cheese! 🧀";
        cheeseBtn.addEventListener("click", () => {
          if (state.proceedToCheese()) {
            audio.playStageChime();
            syncPlayUI(true);
          }
        });
        tray.appendChild(cheeseBtn);
      }
    } else if (state.stage === STAGES.CHEESE) {
      tray.appendChild(makeCue("🧀", "Shake!"));
    } else if (state.stage === STAGES.BAKING) {
      if (state.bakingTime === 0) {
        const bakeBtn = document.createElement("button");
        bakeBtn.type = "button";
        bakeBtn.className = "big-action-btn pulse";
        bakeBtn.textContent = "Bake! 🔥";
        bakeBtn.addEventListener("click", () => {
          if (state.startBaking()) {
            audio.playBakeStart();
            rebuildTray();
          }
        });
        tray.appendChild(bakeBtn);
      } else {
        tray.appendChild(makeCue("🔥", "Baking..."));
      }
    } else if (state.stage === STAGES.BOSS) {
      tray.appendChild(makeCue("⭐", "Catch Gold!"));
    } else if (state.stage === STAGES.FINISHED || state.stage === STAGES.BOSS_WON) {
      progress = completeLevel(progress, currentLevel);
      syncTopControls();

      const nextLvl = ALL_LEVELS.find((l) => l.id === currentLevel.id + 1);
      if (nextLvl) {
        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "big-action-btn green pulse";
        nextBtn.textContent = "Next House ▶";
        nextBtn.addEventListener("click", () => {
          audio.playPop();
          startLevel(nextLvl.id);
        });
        tray.appendChild(nextBtn);
      }

      const mapBtn = document.createElement("button");
      mapBtn.type = "button";
      mapBtn.className = "big-action-btn blue";
      mapBtn.textContent = "Map 🗺️";
      mapBtn.addEventListener("click", () => {
        audio.playPop();
        renderMapScreen();
      });
      tray.appendChild(mapBtn);
    }
  }

  function makeCue(icon, text) {
    const el = document.createElement("div");
    el.className = "cue-pill";
    el.innerHTML = `<span>${icon}</span><span>${text}</span>`;
    return el;
  }

  function startTrayDrag(e, ing) {
    draggingToppingId = ing.id;
    if (dragGhostEl) dragGhostEl.remove();
    dragGhostEl = document.createElement("div");
    dragGhostEl.className = "drag-ghost";
    dragGhostEl.style.background = ing.color;
    dragGhostEl.style.left = `${e.clientX}px`;
    dragGhostEl.style.top = `${e.clientY}px`;
    document.body.appendChild(dragGhostEl);
  }

  function clearTrayDrag(e) {
    if (!draggingToppingId) return;
    if (e && inPlayMode && state.stage === STAGES.TOPPINGS) {
      const rect = canvas.getBoundingClientRect();
      if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
        const pos = renderer.toWorldPos(e.clientX, e.clientY);
        if (state.placeToppingAt(pos.x, pos.y, draggingToppingId)) {
          audio.playPop();
          renderOrderBar();
          updateProgressBar();
          rebuildTray();
        }
      }
    }
    draggingToppingId = null;
    if (dragGhostEl) {
      dragGhostEl.remove();
      dragGhostEl = null;
    }
  }

  function handleCanvasAction(pos, dx = 0, dy = 0, isTap = false) {
    if (state.stage === STAGES.DOUGH) {
      const res = state.kneadAt(pos.x, pos.y, isTap ? 1.5 : 0.75);
      if (res) {
        audio.playKnead(state.doughProgress);
        updateProgressBar();
        if (res === "stage-complete") {
          audio.playStageChime();
          syncPlayUI(true);
        }
      }
    } else if (state.stage === STAGES.SAUCE) {
      const res = state.spreadSauceAt(pos.x, pos.y);
      if (res) {
        audio.playSauce();
        updateProgressBar();
        if (res === "stage-complete") {
          audio.playStageChime();
          syncPlayUI(true);
        }
      }
    } else if (state.stage === STAGES.TOPPINGS && isTap) {
      if (state.placeToppingAt(pos.x, pos.y)) {
        audio.playPop();
        renderOrderBar();
        updateProgressBar();
        rebuildTray();
      }
    } else if (state.stage === STAGES.CHEESE) {
      const res = isTap ? state.sprinkleTapAt(pos.x, pos.y) : state.moveShaker(pos.x, pos.y, dx, dy);
      if (res) {
        audio.playShake();
        updateProgressBar();
        if (res === "stage-complete") {
          audio.playStageChime();
          syncPlayUI(true);
        }
      }
    } else if (state.stage === STAGES.BAKING && state.bakingTime === 0 && isTap) {
      if (state.startBaking()) {
        audio.playBakeStart();
        rebuildTray();
      }
    } else if (state.stage === STAGES.BOSS) {
      if (isTap) {
        const res = state.tapBossCanvas(pos.x, pos.y);
        if (res === "boss-catch") {
          audio.playPop();
          renderOrderBar();
          updateProgressBar();
        } else if (res === "boss-won") {
          audio.playFanfare();
          syncPlayUI(true);
        }
      } else {
        state.setCatTargetX(pos.x);
      }
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.unlock();
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch {}
    }
    const pos = renderer.toWorldPos(e.clientX, e.clientY);
    lastWorldPos = pos;
    if (state.stage === STAGES.CHEESE) state.shaker.grabbed = true;
    handleCanvasAction(pos, 0, 0, true);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerId !== activePointerId) return;
    const pos = renderer.toWorldPos(e.clientX, e.clientY);
    const dx = lastWorldPos ? pos.x - lastWorldPos.x : 0;
    const dy = lastWorldPos ? pos.y - lastWorldPos.y : 0;
    if (Math.hypot(dx, dy) >= 5) {
      lastWorldPos = pos;
      handleCanvasAction(pos, dx, dy, false);
    }
  });

  const endPointer = (e) => {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    lastWorldPos = null;
    state.shaker.grabbed = false;
  };
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);

  window.addEventListener("pointermove", (e) => {
    if (draggingToppingId && dragGhostEl) {
      dragGhostEl.style.left = `${e.clientX}px`;
      dragGhostEl.style.top = `${e.clientY}px`;
    }
  });
  window.addEventListener("pointerup", clearTrayDrag);
  window.addEventListener("pointercancel", clearTrayDrag);

  mapBackBtn.addEventListener("click", () => {
    audio.playPop();
    renderMapScreen();
  });

  restartBtn.addEventListener("click", () => {
    audio.playPop();
    startLevel(currentLevel.id);
  });

  soundBtn.addEventListener("click", () => {
    audio.toggleMute();
    syncTopControls();
  });

  musicBtn.addEventListener("click", () => {
    audio.toggleMusic();
    syncTopControls();
  });

  function loop(nowMs) {
    const dt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;

    if (inPlayMode) {
      const ev = state.step(dt);
      if (ev === "baked" || ev === "boss-won") {
        audio.playFanfare();
        syncPlayUI(true);
      } else if (ev === "boss-catch") {
        audio.playPop();
        renderOrderBar();
        updateProgressBar();
      } else if (ev === "boss-wiggle") {
        audio.playKnead(20);
      }
      renderer.render(state, nowMs / 1000, lastWorldPos, progress);
    }

    rafId = requestAnimationFrame(loop);
  }

  renderMapScreen();
  rafId = requestAnimationFrame(loop);

  window.addEventListener("pagehide", () => {
    if (rafId) cancelAnimationFrame(rafId);
    renderer.destroy();
    audio.destroy();
  });
}(typeof self !== "undefined" ? self : this));
