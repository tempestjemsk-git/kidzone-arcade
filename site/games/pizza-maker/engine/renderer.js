// HiDPI 400x400 Canvas Renderer for Cat's Pizza Adventure (Cooking + Golden Pizza Boss)
(function (root) {
  const { WORLD_SIZE, CX, CY, STAGES } = root.PizzaCore;

  const FUR_COLORS = {
    ginger: { main: "#f59e0b", inner: "#fde68a" },
    cream: { main: "#f3e8d2", inner: "#ffffff" },
    tuxedo: { main: "#334155", inner: "#f8fafc" },
  };

  class PizzaRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.dpr = 1;
      this._ro = null;
      this._initResizeObserver();
    }

    _initResizeObserver() {
      this.resize();
      if (typeof ResizeObserver !== "undefined") {
        this._ro = new ResizeObserver(() => this.resize());
        this._ro.observe(this.canvas);
      }
      this._onResize = () => this.resize();
      window.addEventListener("resize", this._onResize);
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const size = Math.max(200, Math.min(rect.width || WORLD_SIZE, rect.height || WORLD_SIZE));
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const targetPx = Math.round(size * this.dpr);
      if (this.canvas.width !== targetPx || this.canvas.height !== targetPx) {
        this.canvas.width = targetPx;
        this.canvas.height = targetPx;
      }
    }

    toWorldPos(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left) * (WORLD_SIZE / (rect.width || WORLD_SIZE)),
        y: (clientY - rect.top) * (WORLD_SIZE / (rect.height || WORLD_SIZE)),
      };
    }

    render(state, timeSec, pointerPos, profile) {
      const ctx = this.ctx;
      const scale = this.canvas.width / WORLD_SIZE;
      ctx.save();
      ctx.scale(scale, scale);
      ctx.clearRect(0, 0, WORLD_SIZE, WORLD_SIZE);

      if (state.stage === STAGES.BOSS || state.stage === STAGES.BOSS_WON) {
        this._renderBossScene(ctx, state, timeSec, profile);
      } else {
        this._renderCookingScene(ctx, state, timeSec, pointerPos);
      }

      this._drawSparkles(ctx, state);
      ctx.restore();
    }

    _renderCookingScene(ctx, state, timeSec, pointerPos) {
      this._drawWoodenPeel(ctx);

      const slideY = -state.pizzaSlide * 70;
      const slideScale = 1 - state.pizzaSlide * 0.25;

      ctx.save();
      ctx.translate(CX, CY + slideY);
      ctx.scale(slideScale, slideScale);
      ctx.translate(-CX, -CY);

      this._drawDough(ctx, state);
      this._drawSauce(ctx, state);
      this._drawSmallToppings(ctx, state);
      this._drawCheese(ctx, state);

      ctx.restore();

      if (state.stage === STAGES.SAUCE) {
        this._drawSauceSpoon(ctx, pointerPos, timeSec);
      } else if (state.stage === STAGES.CHEESE) {
        this._drawShaker(ctx, state, timeSec);
      } else if (state.stage === STAGES.BAKING && state.bakingTime > 0) {
        this._drawOvenOverlay(ctx, state, timeSec);
      } else if (state.stage === STAGES.FINISHED) {
        this._drawSteam(ctx, timeSec);
      }
    }

    _renderBossScene(ctx, state, timeSec, profile) {
      // Warm golden kitchen stage
      const grad = ctx.createLinearGradient(0, 0, 0, WORLD_SIZE);
      grad.addColorStop(0, "#fef3c7");
      grad.addColorStop(1, "#fde68a");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(12, 12, WORLD_SIZE - 24, WORLD_SIZE - 24, 28);
      ctx.fill();

      if (state.stage === STAGES.BOSS_WON) {
        // Gleaming Golden Pizza Trophy!
        ctx.save();
        ctx.translate(CX, CY);
        const pulse = 1 + Math.sin(timeSec * 5) * 0.04;
        ctx.scale(pulse, pulse);
        ctx.fillStyle = "#f59e0b";
        ctx.beginPath();
        ctx.arc(0, 0, 118, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(0, 0, 98, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fef9c3";
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6 + timeSec * 0.5;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 52, Math.sin(a) * 52, 14, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
        this._drawCatChef(ctx, CX, CY + 115, 0, profile);
        return;
      }

      // Playful Boss at top
      const bossColor = state.level?.customer?.color || "#64748b";
      ctx.save();
      ctx.translate(state.bossX, 64 + Math.sin(timeSec * 6) * 4);
      ctx.fillStyle = bossColor;
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      ctx.fill();
      // Cute ears
      ctx.beginPath();
      ctx.arc(-20, -22, 10, 0, Math.PI * 2);
      ctx.arc(20, -22, 10, 0, Math.PI * 2);
      ctx.fill();
      // Friendly eyes & smile
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(-9, -4, 6, 0, Math.PI * 2);
      ctx.arc(9, -4, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(-9, -4, 3, 0, Math.PI * 2);
      ctx.arc(9, -4, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#0f172a";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 4, 8, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.restore();

      // Falling golden toppings & silly puff clouds
      for (let i = 0; i < state.bossItems.length; i++) {
        const it = state.bossItems[i];
        ctx.save();
        ctx.translate(it.x, it.y);
        if (it.kind === "gold") {
          ctx.fillStyle = "#f59e0b";
          ctx.beginPath();
          ctx.arc(0, 0, 20, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#fef08a";
          ctx.beginPath();
          ctx.arc(0, 0, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.beginPath();
          ctx.arc(-5, -5, 4, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = "#cbd5e1";
          ctx.beginPath();
          ctx.arc(-10, 2, 13, 0, Math.PI * 2);
          ctx.arc(10, 2, 13, 0, Math.PI * 2);
          ctx.arc(0, -7, 14, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Golden Pizza Peel + Cat Chef at bottom
      const wiggle = state.catWiggle > 0 ? Math.sin(timeSec * 45) * 8 : 0;
      ctx.save();
      ctx.translate(state.catX + wiggle, 316);
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.ellipse(0, 0, 52, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.ellipse(0, -2, 42, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      this._drawCatChef(ctx, state.catX + wiggle, 354, 0, profile);
    }

    _drawCatChef(ctx, x, y, rot, profile) {
      const fur = FUR_COLORS[profile?.catFur] || FUR_COLORS.ginger;
      const hat = profile?.catHat || "none";
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(rot);

      // Ears
      ctx.fillStyle = fur.main;
      ctx.beginPath();
      ctx.moveTo(-20, -10); ctx.lineTo(-14, -30); ctx.lineTo(-2, -16); ctx.closePath();
      ctx.moveTo(20, -10); ctx.lineTo(14, -30); ctx.lineTo(2, -16); ctx.closePath();
      ctx.fill();

      // Head
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();

      // Cheeks / muzzle
      ctx.fillStyle = fur.inner;
      ctx.beginPath();
      ctx.ellipse(0, 7, 13, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Eyes
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(-8, -3, 3, 0, Math.PI * 2);
      ctx.arc(8, -3, 3, 0, Math.PI * 2);
      ctx.fill();

      // Pink nose
      ctx.fillStyle = "#f472b6";
      ctx.beginPath();
      ctx.arc(0, 3, 3, 0, Math.PI * 2);
      ctx.fill();

      // Unlockable Hats!
      if (hat === "chef") {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(-14, -32, 28, 12, 4);
        ctx.arc(-8, -34, 9, 0, Math.PI * 2);
        ctx.arc(0, -37, 10, 0, Math.PI * 2);
        ctx.arc(8, -34, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (hat === "crown" || hat === "star-crown") {
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.moveTo(-14, -20); ctx.lineTo(-14, -36); ctx.lineTo(-5, -27);
        ctx.lineTo(0, -39); ctx.lineTo(5, -27); ctx.lineTo(14, -36); ctx.lineTo(14, -20);
        ctx.closePath();
        ctx.fill();
      } else if (hat === "visor") {
        ctx.fillStyle = "#0ea5e9";
        ctx.beginPath();
        ctx.roundRect(-18, -24, 36, 9, 4);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawWoodenPeel(ctx) {
      ctx.fillStyle = "#b0743f";
      ctx.beginPath();
      ctx.roundRect(CX - 22, CY + 138, 44, 52, 14);
      ctx.fill();

      ctx.fillStyle = "rgba(67, 20, 7, 0.12)";
      ctx.beginPath();
      ctx.arc(CX, CY + 8, 164, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#d99b52";
      ctx.beginPath();
      ctx.arc(CX, CY, 162, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#c2854c";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(CX, CY, 154, 0, Math.PI * 2);
      ctx.stroke();
    }

    _drawDough(ctx, state) {
      const r = state.getDoughRadius();
      const baked = state.stage === STAGES.FINISHED || (state.stage === STAGES.BAKING && state.bakingTime > 0.9);
      ctx.save();
      ctx.translate(CX, CY);
      ctx.scale(state.doughSquashX, state.doughSquashY);

      ctx.fillStyle = baked ? "#c26d1f" : "#e3ae6d";
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = baked ? "#eab354" : "#f7d7a3";
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(54, r - 18), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawSauce(ctx, state) {
      if (state.sauceStrokes.length === 0) return;
      ctx.save();
      ctx.fillStyle = "#e03e2d";
      for (let i = 0; i < state.sauceStrokes.length; i++) {
        const s = state.sauceStrokes[i];
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(255, 190, 170, 0.22)";
      for (let i = 0; i < state.sauceStrokes.length; i += 3) {
        const s = state.sauceStrokes[i];
        ctx.beginPath();
        ctx.arc(s.x - 4, s.y - 4, s.r * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawSmallToppings(ctx, state) {
      for (let i = 0; i < state.toppings.length; i++) {
        const t = state.toppings[i];
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.rot);
        ctx.scale(t.scale, t.scale);
        this._drawChoppedPiece(ctx, t.id);
        ctx.restore();
      }
    }

    // Small chopped pieces — NOT whole ingredients!
    _drawChoppedPiece(ctx, id) {
      if (id === "pepperoni") {
        // Mini pepperoni slice
        ctx.fillStyle = "#b92b27";
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4a29e";
        ctx.beginPath();
        ctx.arc(-3.5, -3, 1.8, 0, Math.PI * 2);
        ctx.arc(4, 2, 1.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "mushroom") {
        // Thin mushroom slice
        ctx.fillStyle = "#e7d8c3";
        ctx.beginPath();
        ctx.roundRect(-3, 0, 6, 8, 2);
        ctx.fill();
        ctx.fillStyle = "#a68a6d";
        ctx.beginPath();
        ctx.arc(0, 1, 9, Math.PI, 0);
        ctx.fill();
      } else if (id === "olive") {
        // Sliced black olive ring
        ctx.strokeStyle = "#1f242d";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (id === "pineapple") {
        // Small diced pineapple cube
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.roundRect(-7, -6, 14, 12, 3);
        ctx.fill();
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(-4, -4, 6, 3);
      } else if (id === "pepper") {
        // Chopped green pepper strip
        ctx.strokeStyle = "#16a34a";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0.4, Math.PI * 1.4);
        ctx.stroke();
      } else if (id === "corn") {
        // Tiny sweet corn kernel
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 4.2, 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-1.5, -1, 1.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawCheese(ctx, state) {
      const baked = state.stage === STAGES.FINISHED || (state.stage === STAGES.BAKING && state.bakingTime > 0.9);
      ctx.fillStyle = baked ? "#facc15" : "#fef08a";
      for (let i = 0; i < state.settledCheese.length; i++) {
        const c = state.settledCheese[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.beginPath();
        ctx.roundRect(-c.len / 2, -2.2, c.len, 4.4, 2.2);
        ctx.fill();
        ctx.restore();
      }
      ctx.fillStyle = "#fef9c3";
      for (let i = 0; i < state.fallingCheese.length; i++) {
        const c = state.fallingCheese[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.beginPath();
        ctx.roundRect(-c.len / 2, -2.2, c.len, 4.4, 2.2);
        ctx.fill();
        ctx.restore();
      }
    }

    _drawSauceSpoon(ctx, pointerPos, timeSec) {
      const sx = pointerPos ? pointerPos.x : CX + Math.cos(timeSec * 2.2) * 34;
      const sy = pointerPos ? pointerPos.y : CY + Math.sin(timeSec * 2.2) * 24;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.45);
      ctx.fillStyle = "#b0743f";
      ctx.beginPath();
      ctx.roundRect(10, -5, 48, 10, 5);
      ctx.fill();
      ctx.fillStyle = "#d99b52";
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e03e2d";
      ctx.beginPath();
      ctx.ellipse(-1, 0, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawShaker(ctx, state, timeSec) {
      const s = state.shaker;
      const bob = s.grabbed ? 0 : Math.sin(timeSec * 4) * 4;
      ctx.save();
      ctx.translate(s.x, s.y + bob);
      if (!s.grabbed) {
        ctx.strokeStyle = "rgba(242, 184, 48, 0.78)";
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 34 + Math.sin(timeSec * 5) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.rotate(s.tilt);
      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-18, -24, 36, 44, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.roundRect(-14, -6, 28, 22, 6);
      ctx.fill();
      ctx.fillStyle = "#94a3b8";
      ctx.beginPath();
      ctx.roundRect(-19, -32, 38, 12, 5);
      ctx.fill();
      ctx.restore();
    }

    _drawOvenOverlay(ctx, state, timeSec) {
      const closed = 1 - state.ovenDoorOpen;
      if (closed <= 0.02) return;
      ctx.save();
      ctx.globalAlpha = closed * 0.88;
      const grad = ctx.createRadialGradient(CX, CY, 30, CX, CY, 190);
      grad.addColorStop(0, "rgba(251, 146, 60, 0.72)");
      grad.addColorStop(1, "rgba(124, 45, 18, 0.92)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(24, 24, WORLD_SIZE - 48, WORLD_SIZE - 48, 36);
      ctx.fill();
      const pulse = 1 + Math.sin(timeSec * 12) * 0.1;
      ctx.translate(CX, CY);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = "#fef08a";
      ctx.beginPath();
      ctx.arc(0, 10, 26, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.arc(0, 4, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawSteam(ctx, timeSec) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.58)";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      for (let i = -1; i <= 1; i++) {
        const baseX = CX + i * 44;
        const phase = (timeSec * 1.3 + i * 0.7) % 1;
        const baseY = CY - 40 - phase * 46;
        ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.65;
        ctx.beginPath();
        ctx.moveTo(baseX, baseY + 26);
        ctx.quadraticCurveTo(baseX - 10, baseY + 13, baseX, baseY);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawSparkles(ctx, state) {
      for (let i = 0; i < state.sparkles.length; i++) {
        const s = state.sparkles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, s.life));
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    destroy() {
      if (this._ro) {
        this._ro.disconnect();
        this._ro = null;
      }
      window.removeEventListener("resize", this._onResize);
    }
  }

  root.PizzaRenderer = PizzaRenderer;
}(typeof self !== "undefined" ? self : this));
