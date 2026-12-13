// Forest Cat Pizza Adventure Controller: 30 Homes, Tactile Cooking, Fire Control, Chopping, Puzzles, Bear Ambush
(function (root) {
  const { INGREDIENTS, HOMES, COSTUMES, loadSave, writeSave, isHomeUnlocked, generateAdditionPuzzle } = root.ForestCampaign;
  const { STAGES, DOUGH_ITEMS, ForestPizzaState } = root.ForestPizzaCore;
  const PizzaAudio = root.PizzaAudio;
  const PizzaRenderer = root.PizzaRenderer;

  const homeLink = document.getElementById("homeLink");
  const mapBackBtn = document.getElementById("mapBackBtn");
  const medalCountEl = document.getElementById("medalCount");
  const coinCountEl = document.getElementById("coinCount");
  const soundBtn = document.getElementById("soundBtn");
  const musicBtn = document.getElementById("musicBtn");
  const restartBtn = document.getElementById("restartBtn");

  const mapScreen = document.getElementById("mapScreen");
  const playScreen = document.getElementById("playScreen");
  const catBadge = document.getElementById("catBadge");
  const costumeList = document.getElementById("costumeList");
  const forestCanvas = document.getElementById("forestCanvas");

  const residentAvatar = document.getElementById("residentAvatar");
  const orderBubble = document.getElementById("orderBubble");
  const progressFill = document.getElementById("progressFill");
  const canvas = document.getElementById("pizzaCanvas");
  const handHint = document.getElementById("handHint");
  const tray = document.getElementById("tray");

  const state = new ForestPizzaState();
  const audio = new PizzaAudio();
  const renderer = new PizzaRenderer(canvas);
  let save = loadSave();
  let currentHome = HOMES[0];
  let inPlayMode = false;

  const forestWorld = new root.ForestWorld(
    forestCanvas,
    HOMES,
    (home) => {
      audio.playStageChime();
      startHome(home.id);
    },
    (kind) => {
      audio.unlock();
      if (kind === "locked") audio.playBoop();
      else audio.playPop();
    }
  );

  let activePointerId = null;
  let lastWorldPos = null;
  let draggingToppingId = null;
  let dragGhostEl = null;
  let rafId = null;
  let lastFrameMs = performance.now();
  let lastRenderedStage = null;

  const PIECE_SVGS = {
    pepperoni: '<svg viewBox="0 0 28 28" width="22" height="22"><circle cx="14" cy="14" r="9" fill="#b92b27"/><circle cx="11" cy="11" r="1.6" fill="#f4a29e"/><circle cx="17" cy="16" r="1.5" fill="#f4a29e"/></svg>',
    mushroom: '<svg viewBox="0 0 28 28" width="22" height="22"><rect x="11" y="13" width="6" height="8" rx="2" fill="#e7d8c3"/><path d="M5 15a9 9 0 0 1 18 0Z" fill="#a68a6d"/></svg>',
    olive: '<svg viewBox="0 0 28 28" width="22" height="22"><circle cx="14" cy="14" r="6.5" fill="none" stroke="#1f242d" stroke-width="4.5"/></svg>',
    pineapple: '<svg viewBox="0 0 28 28" width="22" height="22"><rect x="7" y="8" width="14" height="12" rx="3" fill="#facc15"/></svg>',
    pepper: '<svg viewBox="0 0 28 28" width="22" height="22"><path d="M8 18a8 8 0 0 1 12-8" fill="none" stroke="#16a34a" stroke-width="4.5" stroke-linecap="round"/></svg>',
    corn: '<svg viewBox="0 0 28 28" width="22" height="22"><ellipse cx="14" cy="14" rx="6.5" ry="5" fill="#fde047"/></svg>',
  };

  function syncTopBar() {
    medalCountEl.textContent = save.medals;
    coinCountEl.textContent = save.coins;
    soundBtn.textContent = audio.muted ? "🔇" : "🔊";
    musicBtn.textContent = audio.musicEnabled ? "🎵" : "🎶";
    musicBtn.classList.toggle("active", audio.musicEnabled && !audio.muted);
    homeLink.classList.toggle("hidden", inPlayMode);
    mapBackBtn.classList.toggle("hidden", !inPlayMode);
    restartBtn.classList.toggle("hidden", !inPlayMode);
  }

  function renderMapScreen() {
    inPlayMode = false;
    mapScreen.classList.remove("hidden");
    playScreen.classList.add("hidden");
    syncTopBar();

    const activeCostume = COSTUMES.find((c) => c.id === save.costume) || COSTUMES[0];
    catBadge.textContent = activeCostume.icon;

    costumeList.innerHTML = "";
    COSTUMES.forEach((c) => {
      const unlocked = save.unlockedCostumes.includes(c.id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `costume-btn${save.costume === c.id ? " active" : ""}${unlocked ? "" : " locked"}`;
      btn.textContent = unlocked ? `${c.icon} ${c.label}` : `${c.icon} 🪙${c.cost}`;
      btn.addEventListener("click", () => {
        audio.unlock();
        if (unlocked) {
          save.costume = c.id;
          writeSave(save);
          audio.playPop();
          renderMapScreen();
        } else if (save.coins >= c.cost) {
          save.coins -= c.cost;
          save.unlockedCostumes.push(c.id);
          save.costume = c.id;
          writeSave(save);
          audio.playStageChime();
          renderMapScreen();
        } else {
          audio.playBoop();
        }
      });
      costumeList.appendChild(btn);
    });

    forestWorld.resize();
    forestWorld.focusOnCurrentHome(save, isHomeUnlocked);
  }

  function startHome(homeId, skipBear = false) {
    const h = HOMES.find((x) => x.id === homeId) || HOMES[0];
    currentHome = h;
    inPlayMode = true;
    mapScreen.classList.add("hidden");
    playScreen.classList.remove("hidden");
    syncTopBar();

    const triggerBear = !skipBear && h.hasBearAmbush && !save.clearedAmbushes.includes(h.id);
    state.resetForHome(h, triggerBear);
    lastRenderedStage = null;
    renderer.resize();
    syncPlayUI(true);
  }

  function renderOrderBar() {
    if (state.stage === STAGES.BEAR_AMBUSH || state.stage === STAGES.BEAR_PUZZLE || state.stage === STAGES.BEAR_REWARD) {
      residentAvatar.textContent = "🐻";
      orderBubble.innerHTML = `<span class="order-chip">⭐ ${state.bearCatches} / ${state.bearTarget}</span>`;
      return;
    }

    residentAvatar.textContent = currentHome.animal.emoji;
    orderBubble.innerHTML = "";
    state.getOrderStatus().forEach((item) => {
      const chip = document.createElement("span");
      chip.className = `order-chip${item.done ? " done" : ""}`;
      chip.innerHTML = `${PIECE_SVGS[item.id] || ""}${item.done ? "✅" : item.chopped ? "🥣" : "🔪"}`;
      orderBubble.appendChild(chip);
    });
  }

  function updateProgressBar() {
    let pct = 0;
    if (state.stage === STAGES.DOUGH_INGREDIENTS) pct = (state.addedDoughItems.size / DOUGH_ITEMS.length) * 100;
    else if (state.stage === STAGES.DOUGH_MIX) pct = state.mixProgress;
    else if (state.stage === STAGES.DOUGH_KNEAD) pct = state.kneadProgress;
    else if (state.stage === STAGES.DOUGH_ROLL) pct = state.rollProgress;
    else if (state.stage === STAGES.PREBAKE) pct = state.prebakeProgress;
    else if (state.stage === STAGES.SAUCE) pct = state.sauceProgress;
    else if (state.stage === STAGES.CHOP) pct = (state.chopCount / state.chopTarget) * 100;
    else if (state.stage === STAGES.TOPPINGS) {
      const st = state.getOrderStatus();
      pct = st.length ? (st.filter((x) => x.done).length / st.length) * 100 : 100;
    } else if (state.stage === STAGES.CHEESE) pct = state.cheeseProgress;
    else if (state.stage === STAGES.FINAL_BAKE) pct = state.finalBakeProgress;
    else if (state.stage === STAGES.BEAR_AMBUSH) pct = (state.bearCatches / state.bearTarget) * 100;
    else pct = 100;
    progressFill.style.width = `${Math.round(pct)}%`;
  }

  function syncPlayUI(forceTray = false) {
    renderOrderBar();
    updateProgressBar();

    const showHint = [STAGES.DOUGH_MIX, STAGES.DOUGH_KNEAD, STAGES.DOUGH_ROLL, STAGES.SAUCE, STAGES.CHEESE, STAGES.BEAR_AMBUSH].includes(state.stage);
    handHint.classList.toggle("hidden", !showHint);

    if (!forceTray && lastRenderedStage === state.stage) return;
    lastRenderedStage = state.stage;
    rebuildTray();
  }

  function rebuildTray() {
    tray.innerHTML = "";
    const st = state.stage;
    tray.classList.toggle("ing-grid", st === STAGES.TOPPINGS || st === STAGES.DOUGH_INGREDIENTS);

    if (st === STAGES.DOUGH_INGREDIENTS) {
      DOUGH_ITEMS.forEach((item) => {
        const added = state.addedDoughItems.has(item.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.doughItem = item.id;
        btn.className = `ing-btn${added ? " selected" : " ordered"}`;
        btn.disabled = added;
        btn.innerHTML = `<span style="font-size:1.35rem">${item.icon}</span><span>${added ? "✅" : "+"} ${item.label}</span>`;
        btn.addEventListener("click", () => {
          audio.unlock();
          const res = state.addDoughIngredient(item.id);
          if (res) {
            audio.playPop();
            updateProgressBar();
            if (res === "stage-complete") {
              audio.playStageChime();
              syncPlayUI(true);
            } else {
              rebuildTray();
            }
          }
        });
        tray.appendChild(btn);
      });
    } else if (st === STAGES.DOUGH_MIX) {
      tray.appendChild(makeCue("🥣", "Mix!"));
    } else if (st === STAGES.DOUGH_KNEAD) {
      tray.appendChild(makeCue("🫓", "Knead!"));
    } else if (st === STAGES.DOUGH_ROLL) {
      tray.appendChild(makeCue("🥖", "Roll!"));
    } else if (st === STAGES.PREBAKE || st === STAGES.FINAL_BAKE) {
      const fireBtn = document.createElement("button");
      fireBtn.type = "button";
      fireBtn.id = "fireBtn";
      fireBtn.className = "big-btn fire";
      fireBtn.textContent = "🔥 FIRE!";
      fireBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        audio.unlock();
        if (state.tapFire()) audio.playFire();
      });
      tray.appendChild(fireBtn);
    } else if (st === STAGES.SAUCE) {
      tray.appendChild(makeCue("🍅", "Spread!"));
    } else if (st === STAGES.CHOP) {
      const chopBtn = document.createElement("button");
      chopBtn.type = "button";
      chopBtn.id = "chopBtn";
      chopBtn.className = "big-btn";
      chopBtn.textContent = `🔪 Chop! (${state.chopCount}/${state.chopTarget})`;
      chopBtn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        audio.unlock();
        handleChopTap();
      });
      tray.appendChild(chopBtn);
    } else if (st === STAGES.TOPPINGS) {
      INGREDIENTS.forEach((ing) => {
        const isChopped = state.choppedSet.has(ing.id);
        const isOrdered = state.order.includes(ing.id);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.dataset.topping = ing.id;
        btn.className = `ing-btn${state.selectedToppingId === ing.id ? " selected" : ""}${isOrdered ? " ordered" : ""}`;
        btn.innerHTML = `${PIECE_SVGS[ing.id] || ""}<span>${isChopped ? "🥣" : "🔪"} ${ing.label}</span>`;
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          audio.unlock();
          const res = state.chooseIngredient(ing.id);
          audio.playPop();
          if (res === "start-chop") {
            syncPlayUI(true);
          } else {
            rebuildTray();
            startTrayDrag(e, ing);
          }
        });
        tray.appendChild(btn);
      });

      if (state.isOrderSatisfied() || state.toppings.length >= 3) {
        const cheeseBtn = document.createElement("button");
        cheeseBtn.type = "button";
        cheeseBtn.className = "big-btn green";
        cheeseBtn.textContent = "Cheese! 🧀";
        cheeseBtn.addEventListener("click", () => {
          if (state.proceedToCheese()) {
            audio.playStageChime();
            syncPlayUI(true);
          }
        });
        tray.appendChild(cheeseBtn);
      }
    } else if (st === STAGES.CHEESE) {
      tray.appendChild(makeCue("🧀", "Shake!"));
    } else if (st === STAGES.PUZZLE || st === STAGES.BEAR_PUZZLE) {
      if (!state.puzzle) state.puzzle = generateAdditionPuzzle();
      const pz = state.puzzle;
      const box = document.createElement("div");
      box.className = "puzzle-box";
      const leftIcons = pz.icon.repeat(pz.a);
      const rightIcons = pz.icon.repeat(pz.b);
      box.innerHTML = `<div class="puzzle-visual">${leftIcons} + ${rightIcons} &nbsp; (${pz.a} + ${pz.b} = ?)</div>`;
      const optsRow = document.createElement("div");
      optsRow.className = "puzzle-opts";
      pz.options.forEach((val) => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "ans-btn";
        b.dataset.answer = String(val);
        b.textContent = String(val);
        b.addEventListener("click", () => {
          audio.unlock();
          if (val === pz.answer) {
            state.puzzle = null;
            if (st === STAGES.BEAR_PUZZLE) {
              save.coins += 5;
              if (!save.clearedAmbushes.includes(currentHome.id)) {
                save.clearedAmbushes.push(currentHome.id);
              }
              writeSave(save);
              audio.playKissAndMedal();
              state.triggerRewardCelebration(true);
            } else {
              if (!save.completedHomes.includes(currentHome.id)) {
                save.completedHomes.push(currentHome.id);
              }
              save.medals += 1;
              save.coins += 2;
              writeSave(save);
              audio.playKissAndMedal();
              state.triggerRewardCelebration(false);
            }
            syncTopBar();
            syncPlayUI(true);
          } else {
            audio.playBoop();
            b.classList.remove("wiggle");
            void b.offsetWidth;
            b.classList.add("wiggle");
          }
        });
        optsRow.appendChild(b);
      });
      box.appendChild(optsRow);
      tray.appendChild(box);
    } else if (st === STAGES.REWARD) {
      const nextHome = HOMES.find((h) => h.id === currentHome.id + 1);
      if (nextHome) {
        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "big-btn green";
        nextBtn.textContent = `Next Home ${nextHome.animal.emoji} ▶`;
        nextBtn.addEventListener("click", () => {
          audio.playPop();
          startHome(nextHome.id);
        });
        tray.appendChild(nextBtn);
      }
      const mapBtn = document.createElement("button");
      mapBtn.type = "button";
      mapBtn.className = "big-btn blue";
      mapBtn.textContent = "Forest Map 🌲";
      mapBtn.addEventListener("click", () => {
        audio.playPop();
        renderMapScreen();
      });
      tray.appendChild(mapBtn);
    } else if (st === STAGES.BEAR_AMBUSH) {
      tray.appendChild(makeCue("⭐", "Catch Stars! Dodge 🌰"));
    } else if (st === STAGES.BEAR_REWARD) {
      const goBtn = document.createElement("button");
      goBtn.type = "button";
      goBtn.className = "big-btn green";
      goBtn.textContent = `+5 🪙 Cook Pizza! ${currentHome.animal.emoji}`;
      goBtn.addEventListener("click", () => {
        audio.playPop();
        startHome(currentHome.id, true);
      });
      tray.appendChild(goBtn);
    }
  }

  function handleChopTap() {
    const res = state.performChop();
    if (res) {
      audio.playChop();
      updateProgressBar();
      if (res === "chop-done") {
        audio.playStageChime();
        syncPlayUI(true);
      } else {
        rebuildTray();
      }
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
    if (dragGhostEl) { dragGhostEl.remove(); dragGhostEl = null; }
  }

  function handleCanvasAction(pos, dx = 0, dy = 0, isTap = false) {
    const st = state.stage;
    if (st === STAGES.DOUGH_MIX) {
      const res = state.mixAt(pos.x, pos.y, isTap ? 1.2 : 0.65);
      if (res) {
        audio.playMix(state.mixProgress);
        updateProgressBar();
        if (res === "stage-complete") { audio.playStageChime(); syncPlayUI(true); }
      }
    } else if (st === STAGES.DOUGH_KNEAD) {
      const res = state.kneadAt(pos.x, pos.y, isTap ? 1.2 : 0.65);
      if (res) {
        audio.playKnead(state.kneadProgress);
        updateProgressBar();
        if (res === "stage-complete") { audio.playStageChime(); syncPlayUI(true); }
      }
    } else if (st === STAGES.DOUGH_ROLL) {
      const res = state.rollAt(pos.x, pos.y, isTap);
      if (res) {
        audio.playRoll(state.rollProgress);
        updateProgressBar();
        if (res === "stage-complete") { audio.playStageChime(); syncPlayUI(true); }
      }
    } else if ((st === STAGES.PREBAKE || st === STAGES.FINAL_BAKE) && isTap) {
      if (state.tapFire()) audio.playFire();
    } else if (st === STAGES.SAUCE) {
      const res = state.spreadSauceAt(pos.x, pos.y);
      if (res) {
        audio.playSauce();
        updateProgressBar();
        if (res === "stage-complete") { audio.playStageChime(); syncPlayUI(true); }
      }
    } else if (st === STAGES.CHOP && isTap) {
      handleChopTap();
    } else if (st === STAGES.TOPPINGS && isTap) {
      if (state.placeToppingAt(pos.x, pos.y)) {
        audio.playPop();
        renderOrderBar();
        updateProgressBar();
        rebuildTray();
      }
    } else if (st === STAGES.CHEESE) {
      const res = isTap ? state.sprinkleTapAt(pos.x, pos.y) : state.moveShaker(pos.x, pos.y, dx, dy);
      if (res) {
        audio.playShake();
        updateProgressBar();
        if (res === "stage-complete") { audio.playStageChime(); syncPlayUI(true); }
      }
    } else if (st === STAGES.BEAR_AMBUSH) {
      if (isTap) {
        const res = state.tapBearCanvas(pos.x, pos.y);
        if (res === "bear-catch") { audio.playPop(); renderOrderBar(); updateProgressBar(); }
        else if (res === "bear-battle-won") { audio.playStageChime(); syncPlayUI(true); }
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
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(e.pointerId); } catch {} }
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
    if (Math.hypot(dx, dy) >= 6) {
      lastWorldPos = pos;
      handleCanvasAction(pos, dx, dy, false);
    }
  });

  const endPointer = (e) => {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    lastWorldPos = null;
    state.lastRollY = null;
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

  mapBackBtn.addEventListener("click", () => { audio.playPop(); renderMapScreen(); });
  restartBtn.addEventListener("click", () => { audio.playPop(); startHome(currentHome.id, true); });
  soundBtn.addEventListener("click", () => { audio.toggleMute(); syncTopBar(); });
  musicBtn.addEventListener("click", () => { audio.toggleMusic(); syncTopBar(); });

  function loop(nowMs) {
    const dt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;

    if (inPlayMode) {
      const ev = state.step(dt);
      if (state.stage === STAGES.PREBAKE || state.stage === STAGES.FINAL_BAKE) {
        updateProgressBar();
      }
      if (ev === "stage-complete" || ev === "ready-puzzle" || ev === "bear-battle-won") {
        audio.playStageChime();
        syncPlayUI(true);
      } else if (ev === "bear-catch") {
        audio.playPop();
        renderOrderBar();
        updateProgressBar();
      } else if (ev === "bear-hop") {
        audio.playBoop();
      }
      renderer.render(state, nowMs / 1000, lastWorldPos, save);
    } else {
      forestWorld.step(dt, save, isHomeUnlocked);
      forestWorld.render(nowMs / 1000, save, isHomeUnlocked);
    }
    rafId = requestAnimationFrame(loop);
  }

  renderMapScreen();
  rafId = requestAnimationFrame(loop);

  window.addEventListener("pagehide", () => {
    if (rafId) cancelAnimationFrame(rafId);
    forestWorld.destroy();
    renderer.destroy();
    audio.destroy();
  });
}(typeof self !== "undefined" ? self : this));
