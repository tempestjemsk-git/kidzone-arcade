// Main coordinator wiring PizzaStateMachine, PizzaRenderer, PizzaAudio, Pointer Events & UI
(function (root) {
  const { CX, CY, STAGES, STAGE_ORDER, TOPPINGS, PizzaStateMachine } = root.PizzaCore;
  const PizzaAudio = root.PizzaAudio;
  const PizzaRenderer = root.PizzaRenderer;

  const canvas = document.getElementById("pizzaCanvas");
  const tray = document.getElementById("tray");
  const progressFill = document.getElementById("progressFill");
  const handHint = document.getElementById("handHint");
  const soundBtn = document.getElementById("soundBtn");
  const musicBtn = document.getElementById("musicBtn");
  const restartBtn = document.getElementById("restartBtn");
  const stageBadge = document.getElementById("stageBadge");
  const stepDots = Array.from(document.querySelectorAll(".step-dot"));

  const state = new PizzaStateMachine();
  const audio = new PizzaAudio();
  const renderer = new PizzaRenderer(canvas);

  let activePointerId = null;
  let lastWorldPos = null;
  let draggingToppingId = null;
  let dragGhostEl = null;
  let rafId = null;
  let lastFrameMs = performance.now();
  let lastRenderedStage = null;

  const STAGE_ICONS = {
    [STAGES.DOUGH]: "🫓",
    [STAGES.SAUCE]: "🍅",
    [STAGES.TOPPINGS]: "🍄",
    [STAGES.CHEESE]: "🧀",
    [STAGES.BAKING]: "🔥",
    [STAGES.FINISHED]: "🎉",
  };

  const TOPPING_SVGS = {
    pepperoni: '<svg viewBox="0 0 32 32" width="28" height="28"><circle cx="16" cy="16" r="13" fill="#b92b27"/><circle cx="12" cy="12" r="2.2" fill="#f4a29e"/><circle cx="20" cy="18" r="2" fill="#f4a29e"/><circle cx="14" cy="21" r="1.8" fill="#f4a29e"/></svg>',
    mushroom: '<svg viewBox="0 0 32 32" width="28" height="28"><rect x="12" y="15" width="8" height="12" rx="3" fill="#e7d8c3"/><path d="M4 17a12 12 0 0 1 24 0Z" fill="#a68a6d"/></svg>',
    olive: '<svg viewBox="0 0 32 32" width="28" height="28"><circle cx="16" cy="16" r="9" fill="none" stroke="#1f242d" stroke-width="5.5"/></svg>',
    pineapple: '<svg viewBox="0 0 32 32" width="28" height="28"><polygon points="6,24 26,24 20,7 10,9" fill="#facc15"/></svg>',
    pepper: '<svg viewBox="0 0 32 32" width="28" height="28"><circle cx="16" cy="16" r="10" fill="none" stroke="#16a34a" stroke-width="4.5" stroke-dasharray="48 14"/></svg>',
    corn: '<svg viewBox="0 0 32 32" width="28" height="28"><ellipse cx="12" cy="16" rx="6" ry="5" fill="#fde047"/><ellipse cx="21" cy="18" rx="6" ry="5" fill="#facc15"/></svg>',
  };

  function syncMuteButtons() {
    soundBtn.textContent = audio.muted ? "🔇" : "🔊";
    soundBtn.setAttribute("aria-pressed", String(audio.muted));
    if (musicBtn) {
      musicBtn.textContent = audio.musicEnabled ? "🎵" : "🎶";
      musicBtn.classList.toggle("active", audio.musicEnabled && !audio.muted);
    }
  }

  function updateProgressBar() {
    let pct = 0;
    if (state.stage === STAGES.DOUGH) pct = state.doughProgress;
    else if (state.stage === STAGES.SAUCE) pct = state.sauceProgress;
    else if (state.stage === STAGES.TOPPINGS) pct = Math.min(100, state.toppings.length * 25);
    else if (state.stage === STAGES.CHEESE) pct = state.cheeseProgress;
    else pct = 100;
    progressFill.style.width = `${Math.round(pct)}%`;
  }

  function syncStageUI(forceRebuildTray = false) {
    const idx = state.getStageIndex();
    stepDots.forEach((dot, i) => {
      dot.classList.toggle("active", i === idx);
      dot.classList.toggle("done", i < idx);
    });

    if (stageBadge) {
      stageBadge.textContent = STAGE_ICONS[state.stage] || "🍕";
    }

    updateProgressBar();

    const showHint =
      state.stage === STAGES.DOUGH ||
      state.stage === STAGES.SAUCE ||
      state.stage === STAGES.CHEESE;
    handHint.classList.toggle("hidden", !showHint);
    handHint.dataset.mode = state.stage;

    if (!forceRebuildTray && lastRenderedStage === state.stage) return;
    lastRenderedStage = state.stage;
    rebuildTray();
  }

  function rebuildTray() {
    tray.innerHTML = "";

    if (state.stage === STAGES.DOUGH) {
      tray.appendChild(makeVisualCue("🫓", "Squish & Stretch!"));
    } else if (state.stage === STAGES.SAUCE) {
      tray.appendChild(makeVisualCue("🍅", "Spread Sauce!"));
    } else if (state.stage === STAGES.TOPPINGS) {
      TOPPINGS.forEach((t) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = `ing-btn${state.selectedToppingId === t.id ? " selected" : ""}`;
        btn.dataset.topping = t.id;
        btn.innerHTML = `${TOPPING_SVGS[t.id] || ""}<span>${t.label}</span>`;
        btn.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          audio.unlock();
          state.selectTopping(t.id);
          audio.playPop();
          rebuildTray();
          startTrayDrag(e, t);
        });
        tray.appendChild(btn);
      });

      if (state.toppings.length > 0) {
        const nextBtn = document.createElement("button");
        nextBtn.type = "button";
        nextBtn.className = "big-action-btn pulse";
        nextBtn.textContent = "Cheese! 🧀";
        nextBtn.addEventListener("click", () => {
          if (state.proceedToCheese()) {
            audio.playStageChime();
            syncStageUI(true);
          }
        });
        tray.appendChild(nextBtn);
      }
    } else if (state.stage === STAGES.CHEESE) {
      tray.appendChild(makeVisualCue("🧀", "Shake Over Pizza!"));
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
        tray.appendChild(makeVisualCue("🔥", "Baking..."));
      }
    } else if (state.stage === STAGES.FINISHED) {
      const againBtn = document.createElement("button");
      againBtn.type = "button";
      againBtn.className = "big-action-btn green";
      againBtn.textContent = "Play Again 🔄";
      againBtn.addEventListener("click", handleRestart);

      const homeLink = document.createElement("a");
      homeLink.className = "big-action-btn blue";
      homeLink.href = "../../index.html";
      homeLink.textContent = "Arcade 🏠";

      tray.appendChild(againBtn);
      tray.appendChild(homeLink);
    }
  }

  function makeVisualCue(icon, label) {
    const pill = document.createElement("div");
    pill.className = "cue-pill";
    pill.innerHTML = `<span class="cue-icon">${icon}</span><span>${label}</span>`;
    return pill;
  }

  function startTrayDrag(e, topping) {
    draggingToppingId = topping.id;
    if (dragGhostEl) dragGhostEl.remove();
    dragGhostEl = document.createElement("div");
    dragGhostEl.className = "drag-ghost";
    dragGhostEl.style.background = topping.color;
    dragGhostEl.style.left = `${e.clientX}px`;
    dragGhostEl.style.top = `${e.clientY}px`;
    document.body.appendChild(dragGhostEl);
  }

  function clearTrayDrag(e) {
    if (!draggingToppingId) return;
    if (e && state.stage === STAGES.TOPPINGS) {
      const rect = canvas.getBoundingClientRect();
      if (
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom
      ) {
        const pos = renderer.toWorldPos(e.clientX, e.clientY);
        if (state.placeToppingAt(pos.x, pos.y, draggingToppingId)) {
          audio.playPop();
          rebuildTray();
          updateProgressBar();
        }
      }
    }
    draggingToppingId = null;
    if (dragGhostEl) {
      dragGhostEl.remove();
      dragGhostEl = null;
    }
  }

  function handleCanvasInteraction(pos, dx = 0, dy = 0, isTap = false) {
    if (state.stage === STAGES.DOUGH) {
      const res = state.kneadAt(pos.x, pos.y, isTap ? 1.5 : 0.7);
      if (res) {
        audio.playKnead(state.doughProgress);
        updateProgressBar();
        if (res === "stage-complete") {
          audio.playStageChime();
          syncStageUI(true);
        }
      }
    } else if (state.stage === STAGES.SAUCE) {
      const res = state.spreadSauceAt(pos.x, pos.y);
      if (res) {
        audio.playSauce();
        updateProgressBar();
        if (res === "stage-complete") {
          audio.playStageChime();
          syncStageUI(true);
        }
      }
    } else if (state.stage === STAGES.TOPPINGS && isTap) {
      if (state.placeToppingAt(pos.x, pos.y)) {
        audio.playPop();
        rebuildTray();
        updateProgressBar();
      }
    } else if (state.stage === STAGES.CHEESE) {
      const res = isTap ? state.sprinkleTapAt(pos.x, pos.y) : state.moveShaker(pos.x, pos.y, dx, dy);
      if (res) {
        audio.playShake();
        updateProgressBar();
        if (res === "stage-complete") {
          audio.playStageChime();
          syncStageUI(true);
        }
      }
    } else if (state.stage === STAGES.BAKING && state.bakingTime === 0 && isTap) {
      if (state.startBaking()) {
        audio.playBakeStart();
        rebuildTray();
      }
    }
  }

  function onCanvasPointerDown(e) {
    e.preventDefault();
    audio.unlock();
    if (activePointerId !== null) return; // Ignore secondary multi-touch fingers cleanly
    activePointerId = e.pointerId;
    if (canvas.setPointerCapture) {
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // Ignore capture failure
      }
    }
    const pos = renderer.toWorldPos(e.clientX, e.clientY);
    lastWorldPos = pos;
    if (state.stage === STAGES.CHEESE) {
      state.shaker.grabbed = true;
    }
    handleCanvasInteraction(pos, 0, 0, true);
  }

  function onCanvasPointerMove(e) {
    if (e.pointerId !== activePointerId) return;
    const pos = renderer.toWorldPos(e.clientX, e.clientY);
    const dx = lastWorldPos ? pos.x - lastWorldPos.x : 0;
    const dy = lastWorldPos ? pos.y - lastWorldPos.y : 0;
    if (Math.hypot(dx, dy) >= 6) {
      lastWorldPos = pos;
      handleCanvasInteraction(pos, dx, dy, false);
    }
  }

  function onCanvasPointerEnd(e) {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    lastWorldPos = null;
    state.shaker.grabbed = false;
    if (canvas.releasePointerCapture) {
      try {
        canvas.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore release failure
      }
    }
  }

  function onWindowPointerMove(e) {
    if (draggingToppingId && dragGhostEl) {
      dragGhostEl.style.left = `${e.clientX}px`;
      dragGhostEl.style.top = `${e.clientY}px`;
    }
  }

  function onWindowPointerUp(e) {
    clearTrayDrag(e);
  }

  function handleRestart() {
    activePointerId = null;
    lastWorldPos = null;
    clearTrayDrag(null);
    state.reset();
    lastRenderedStage = null;
    audio.playPop();
    syncStageUI(true);
  }

  function onVisibilityChange() {
    if (document.hidden) {
      activePointerId = null;
      lastWorldPos = null;
      state.shaker.grabbed = false;
      clearTrayDrag(null);
    } else {
      lastFrameMs = performance.now();
    }
  }

  function loop(nowMs) {
    const dt = (nowMs - lastFrameMs) / 1000;
    lastFrameMs = nowMs;

    const event = state.step(dt);
    if (event === "baked") {
      audio.playFanfare();
      syncStageUI(true);
    }

    renderer.render(state, nowMs / 1000, lastWorldPos);
    rafId = requestAnimationFrame(loop);
  }

  canvas.addEventListener("pointerdown", onCanvasPointerDown);
  canvas.addEventListener("pointermove", onCanvasPointerMove);
  canvas.addEventListener("pointerup", onCanvasPointerEnd);
  canvas.addEventListener("pointercancel", onCanvasPointerEnd);

  window.addEventListener("pointermove", onWindowPointerMove);
  window.addEventListener("pointerup", onWindowPointerUp);
  window.addEventListener("pointercancel", onWindowPointerUp);
  document.addEventListener("visibilitychange", onVisibilityChange);

  soundBtn.addEventListener("click", () => {
    audio.toggleMute();
    syncMuteButtons();
  });

  if (musicBtn) {
    musicBtn.addEventListener("click", () => {
      audio.toggleMusic();
      syncMuteButtons();
    });
  }

  restartBtn.addEventListener("click", handleRestart);

  // Expose minimal read-only state hook for automated QA verification
  root.__PIZZA_DEBUG__ = {
    getStage: () => state.stage,
    getState: () => state,
  };

  syncMuteButtons();
  syncStageUI(true);
  rafId = requestAnimationFrame(loop);

  window.addEventListener("pagehide", () => {
    if (rafId) cancelAnimationFrame(rafId);
    canvas.removeEventListener("pointerdown", onCanvasPointerDown);
    canvas.removeEventListener("pointermove", onCanvasPointerMove);
    canvas.removeEventListener("pointerup", onCanvasPointerEnd);
    canvas.removeEventListener("pointercancel", onCanvasPointerEnd);
    window.removeEventListener("pointermove", onWindowPointerMove);
    window.removeEventListener("pointerup", onWindowPointerUp);
    window.removeEventListener("pointercancel", onWindowPointerUp);
    document.removeEventListener("visibilitychange", onVisibilityChange);
    renderer.destroy();
    audio.destroy();
  });
}(typeof self !== "undefined" ? self : this));
