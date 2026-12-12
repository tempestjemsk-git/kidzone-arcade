// HiDPI 400x400 Canvas Renderer for Forest Cat Pizza Adventure
(function (root) {
  const { WORLD_SIZE, CX, CY, STAGES } = root.ForestPizzaCore;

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
      const px = Math.round(size * this.dpr);
      if (this.canvas.width !== px || this.canvas.height !== px) {
        this.canvas.width = px;
        this.canvas.height = px;
      }
    }

    toWorldPos(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      return {
        x: (clientX - rect.left) * (WORLD_SIZE / (rect.width || WORLD_SIZE)),
        y: (clientY - rect.top) * (WORLD_SIZE / (rect.height || WORLD_SIZE)),
      };
    }

    render(state, timeSec, pointerPos, save) {
      const ctx = this.ctx;
      const scale = this.canvas.width / WORLD_SIZE;
      ctx.save();
      ctx.scale(scale, scale);
      ctx.clearRect(0, 0, WORLD_SIZE, WORLD_SIZE);

      const st = state.stage;
      if (st === STAGES.DOUGH_MIX) {
        this._drawMixBowl(ctx, state);
      } else if (st === STAGES.DOUGH_KNEAD || st === STAGES.DOUGH_ROLL) {
        this._drawWoodenPeel(ctx);
        this._drawDough(ctx, state, 0);
        if (st === STAGES.DOUGH_ROLL) this._drawRollingPin(ctx, state);
      } else if (st === STAGES.PREBAKE || st === STAGES.FINAL_BAKE) {
        this._drawOvenStage(ctx, state, timeSec);
      } else if (st === STAGES.CHOP) {
        this._drawChopBoard(ctx, state);
      } else if (st === STAGES.SAUCE || st === STAGES.TOPPINGS || st === STAGES.CHEESE || st === STAGES.PUZZLE) {
        this._drawWoodenPeel(ctx);
        const brown = st === STAGES.PUZZLE ? 1 : 0.45;
        this._drawDough(ctx, state, brown);
        this._drawSauce(ctx, state);
        this._drawChoppedToppings(ctx, state);
        this._drawCheese(ctx, state, st === STAGES.PUZZLE);
        if (st === STAGES.SAUCE) this._drawSauceSpoon(ctx, pointerPos, timeSec);
        if (st === STAGES.CHEESE) this._drawShaker(ctx, state, timeSec);
        if (st === STAGES.PUZZLE) this._drawSteam(ctx, timeSec);
      } else if (st === STAGES.REWARD) {
        this._drawKissAndMedalScene(ctx, state, timeSec, save);
      } else if (st === STAGES.BEAR_AMBUSH || st === STAGES.BEAR_PUZZLE || st === STAGES.BEAR_REWARD) {
        this._drawBearForestScene(ctx, state, timeSec, save);
      }

      this._drawSparklesAndHearts(ctx, state);
      ctx.restore();
    }

    _drawMixBowl(ctx, state) {
      // Ceramic mixing bowl
      ctx.fillStyle = "rgba(67, 20, 7, 0.1)";
      ctx.beginPath();
      ctx.arc(CX, CY + 10, 146, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#38bdf8";
      ctx.beginPath();
      ctx.arc(CX, CY, 142, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#f8fafc";
      ctx.beginPath();
      ctx.arc(CX, CY, 122, 0, Math.PI * 2);
      ctx.fill();

      // Dough batter thickening as mixProgress rises
      const r = 64 + (state.mixProgress / 100) * 34;
      ctx.fillStyle = "#f7d7a3";
      ctx.beginPath();
      ctx.arc(CX, CY, r, 0, Math.PI * 2);
      ctx.fill();

      // Flour swirls
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(CX, CY, r * 0.55, state.mixAngle, state.mixAngle + 2.4);
      ctx.stroke();

      // Rotating wooden spoon
      const sx = CX + Math.cos(state.mixAngle) * 58;
      const sy = CY + Math.sin(state.mixAngle) * 58;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(state.mixAngle + 0.6);
      ctx.fillStyle = "#b0743f";
      ctx.beginPath();
      ctx.roundRect(-8, -10, 82, 14, 7);
      ctx.fill();
      ctx.fillStyle = "#d99b52";
      ctx.beginPath();
      ctx.ellipse(-6, -3, 18, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawWoodenPeel(ctx) {
      ctx.fillStyle = "#b0743f";
      ctx.beginPath();
      ctx.roundRect(CX - 22, CY + 138, 44, 52, 14);
      ctx.fill();
      ctx.fillStyle = "rgba(67, 20, 7, 0.12)";
      ctx.beginPath();
      ctx.arc(CX, CY + 8, 162, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#d99b52";
      ctx.beginPath();
      ctx.arc(CX, CY, 160, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#c2854c";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(CX, CY, 152, 0, Math.PI * 2);
      ctx.stroke();
    }

    _drawDough(ctx, state, brownAmount) {
      const r = state.getDoughRadius();
      ctx.save();
      ctx.translate(CX, CY);
      ctx.scale(state.doughSquashX, state.doughSquashY);

      const rimColor = brownAmount > 0.7 ? "#b45309" : brownAmount > 0.2 ? "#d98a3c" : "#e3ae6d";
      const faceColor = brownAmount > 0.7 ? "#eab354" : brownAmount > 0.2 ? "#f3c778" : "#f7d7a3";

      ctx.fillStyle = rimColor;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = faceColor;
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(52, r - 18), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawRollingPin(ctx, state) {
      const y = state.pinY;
      ctx.save();
      ctx.translate(CX, y);
      // Handles
      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.roundRect(-132, -10, 264, 20, 10);
      ctx.fill();
      // Main wooden roller
      ctx.fillStyle = "#d99b52";
      ctx.beginPath();
      ctx.roundRect(-94, -18, 188, 36, 12);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(-84, -12, 168, 7);
      ctx.restore();
    }

    _drawOvenStage(ctx, state, timeSec) {
      // Warm brick oven interior
      ctx.fillStyle = "#7c2d12";
      ctx.beginPath();
      ctx.roundRect(14, 14, WORLD_SIZE - 28, WORLD_SIZE - 28, 28);
      ctx.fill();

      // Glowing flame aura based on flameLevel
      const glowAlpha = 0.25 + (state.flameLevel / 100) * 0.5;
      const grad = ctx.createRadialGradient(CX - 30, CY + 20, 20, CX - 30, CY, 160);
      grad.addColorStop(0, `rgba(251, 146, 60, ${glowAlpha})`);
      grad.addColorStop(1, "rgba(124, 45, 18, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(14, 14, WORLD_SIZE - 28, WORLD_SIZE - 28);

      // Pizza inside oven (shifted slightly left to make room for Flame Meter)
      ctx.save();
      ctx.translate(-26, 0);
      ctx.scale(0.84, 0.84);
      ctx.translate(36, 36);
      const isFinal = state.stage === STAGES.FINAL_BAKE;
      const brown = isFinal ? 0.5 + (state.finalBakeProgress / 100) * 0.5 : (state.prebakeProgress / 100) * 0.55;
      this._drawDough(ctx, state, brown);
      if (isFinal) {
        this._drawSauce(ctx, state);
        this._drawChoppedToppings(ctx, state);
        this._drawCheese(ctx, state, state.finalBakeProgress > 50);
      }
      ctx.restore();

      // Big vertical Flame Meter on right side (x=330..366, y=56..344)
      const mx = 330;
      const my = 56;
      const mw = 34;
      const mh = 288;

      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(mx, my, mw, mh, 17);
      ctx.fill();

      // Generous GREEN ZONE (28..78%)
      const gzTop = my + mh * (1 - state.flameGreenMax / 100);
      const gzBot = my + mh * (1 - state.flameGreenMin / 100);
      ctx.fillStyle = state.isFlameInGreenZone() ? "#22c55e" : "rgba(34, 197, 94, 0.5)";
      ctx.beginPath();
      ctx.roundRect(mx + 4, gzTop, mw - 8, gzBot - gzTop, 12);
      ctx.fill();

      // Flame marker bubble
      const fy = my + mh * (1 - state.flameLevel / 100);
      const pulse = 1 + Math.sin(timeSec * 12) * 0.08;
      ctx.save();
      ctx.translate(mx + mw / 2, fy);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = state.isFlameInGreenZone() ? "#fef08a" : "#fb923c";
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = "18px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🔥", 0, 1);
      ctx.restore();
    }

    _drawChopBoard(ctx, state) {
      // Wooden cutting board
      ctx.fillStyle = "#d99b52";
      ctx.beginPath();
      ctx.roundRect(36, 62, 328, 276, 28);
      ctx.fill();
      ctx.strokeStyle = "#b0743f";
      ctx.lineWidth = 6;
      ctx.stroke();

      // Remaining whole ingredient shrinking as chops increase + chopped pile growing!
      const id = state.choppingId || "pepperoni";
      const remain = Math.max(0, 1 - state.chopCount / state.chopTarget);

      if (remain > 0) {
        ctx.save();
        ctx.translate(CX - 30, CY + 10);
        ctx.scale(0.85 + remain * 0.65, 0.85 + remain * 0.65);
        this._drawWholeIngredient(ctx, id);
        ctx.restore();
      }

      // Already chopped small pieces pile on the right
      for (let i = 0; i < state.chopCount * 2; i++) {
        ctx.save();
        ctx.translate(CX + 55 + (i % 3) * 24, CY - 18 + Math.floor(i / 3) * 24);
        ctx.rotate(i * 0.7);
        this._drawChoppedPiece(ctx, id);
        ctx.restore();
      }

      // Animated chopping knife
      ctx.save();
      const slashY = state.knifeSlash > 0 ? CY + 22 : CY - 34;
      ctx.translate(CX - 10, slashY);
      ctx.rotate(state.knifeSlash > 0 ? -0.15 : 0.12);
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.roundRect(-55, -14, 88, 24, 6);
      ctx.fill();
      ctx.fillStyle = "#475569";
      ctx.beginPath();
      ctx.roundRect(30, -10, 44, 16, 6);
      ctx.fill();
      ctx.restore();
    }

    _drawWholeIngredient(ctx, id) {
      if (id === "pepperoni") {
        // Whole salami log
        ctx.fillStyle = "#991b1b";
        ctx.beginPath();
        ctx.roundRect(-42, -20, 84, 40, 18);
        ctx.fill();
        ctx.fillStyle = "#ef4444";
        ctx.beginPath();
        ctx.ellipse(38, 0, 10, 19, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "mushroom") {
        ctx.fillStyle = "#e7d8c3";
        ctx.beginPath();
        ctx.roundRect(-14, 0, 28, 34, 8);
        ctx.fill();
        ctx.fillStyle = "#a68a6d";
        ctx.beginPath();
        ctx.arc(0, 4, 38, Math.PI, 0);
        ctx.fill();
      } else if (id === "olive") {
        ctx.fillStyle = "#1f242d";
        ctx.beginPath();
        ctx.ellipse(0, 0, 30, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "pineapple") {
        ctx.fillStyle = "#16a34a";
        ctx.beginPath();
        ctx.moveTo(-16, -24); ctx.lineTo(0, -54); ctx.lineTo(16, -24); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.ellipse(0, 6, 30, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "pepper") {
        ctx.fillStyle = "#16a34a";
        ctx.beginPath();
        ctx.roundRect(-28, -28, 56, 56, 22);
        ctx.fill();
        ctx.fillStyle = "#14532d";
        ctx.fillRect(-4, -38, 8, 12);
      } else if (id === "corn") {
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.roundRect(-42, -16, 84, 32, 16);
        ctx.fill();
      }
    }

    _drawSauce(ctx, state) {
      if (state.sauceStrokes.length === 0) return;
      ctx.fillStyle = "#e03e2d";
      for (let i = 0; i < state.sauceStrokes.length; i++) {
        const s = state.sauceStrokes[i];
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawChoppedToppings(ctx, state) {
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

    _drawChoppedPiece(ctx, id) {
      if (id === "pepperoni") {
        ctx.fillStyle = "#b92b27";
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4a29e";
        ctx.beginPath();
        ctx.arc(-3, -3, 1.8, 0, Math.PI * 2);
        ctx.arc(3.5, 2, 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "mushroom") {
        ctx.fillStyle = "#e7d8c3";
        ctx.beginPath();
        ctx.roundRect(-3, 0, 6, 8, 2);
        ctx.fill();
        ctx.fillStyle = "#a68a6d";
        ctx.beginPath();
        ctx.arc(0, 1, 9, Math.PI, 0);
        ctx.fill();
      } else if (id === "olive") {
        ctx.strokeStyle = "#1f242d";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.stroke();
      } else if (id === "pineapple") {
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.roundRect(-7, -6, 14, 12, 3);
        ctx.fill();
      } else if (id === "pepper") {
        ctx.strokeStyle = "#16a34a";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0.4, Math.PI * 1.4);
        ctx.stroke();
      } else if (id === "corn") {
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 4, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawCheese(ctx, state, melted) {
      ctx.fillStyle = melted ? "#facc15" : "#fef08a";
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

    _drawSteam(ctx, timeSec) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.6)";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      for (let i = -1; i <= 1; i++) {
        const bx = CX + i * 44;
        const ph = (timeSec * 1.3 + i * 0.7) % 1;
        const by = CY - 40 - ph * 46;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.65;
        ctx.beginPath();
        ctx.moveTo(bx, by + 26);
        ctx.quadraticCurveTo(bx - 10, by + 13, bx, by);
        ctx.stroke();
      }
      ctx.restore();
    }

    _drawKissAndMedalScene(ctx, state, timeSec, save) {
      // Cheerful sunny meadow card
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.roundRect(14, 14, WORLD_SIZE - 28, WORLD_SIZE - 28, 28);
      ctx.fill();

      // Cat Chef on left with rosy blushing cheek!
      this._drawCatFace(ctx, CX - 48, CY + 12, 1.45, save?.costume, true);

      // Happy animal resident leaning in with a kiss!
      const lean = Math.sin(timeSec * 4) * 6;
      ctx.font = "68px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(state.home?.animal?.emoji || "🐰", CX + 62 - lean, CY + 8);

      // Kiss mark + big gleaming Medal
      ctx.font = "34px system-ui";
      ctx.fillText("💋", CX - 10, CY + 12);

      const bob = Math.sin(timeSec * 5) * 6;
      ctx.font = "64px system-ui";
      ctx.fillText("🏅", CX, CY - 92 + bob);
    }

    _drawBearForestScene(ctx, state, timeSec, save) {
      // Sunlit forest clearing
      ctx.fillStyle = "#dcfce7";
      ctx.beginPath();
      ctx.roundRect(14, 14, WORLD_SIZE - 28, WORLD_SIZE - 28, 28);
      ctx.fill();
      ctx.fillStyle = "#fde68a";
      ctx.beginPath();
      ctx.roundRect(96, 14, 208, WORLD_SIZE - 28, 12);
      ctx.fill();

      if (state.stage === STAGES.BEAR_REWARD) {
        ctx.font = "72px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🪙", CX, CY - 40 + Math.sin(timeSec * 5) * 6);
        this._drawCatFace(ctx, CX, CY + 70, 1.25, save?.costume, false);
        return;
      }

      // Friendly non-scary Bear at top
      ctx.font = "54px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🐻", state.bearX, 64 + Math.sin(timeSec * 5) * 4);

      // Falling Honey Stars & silly Acorns
      ctx.font = "34px system-ui";
      for (let i = 0; i < state.bearItems.length; i++) {
        const it = state.bearItems[i];
        ctx.fillText(it.kind === "star" ? "⭐" : "🌰", it.x, it.y);
      }

      // Cat Chef at bottom
      const hopY = state.catHop > 0 ? -Math.sin((state.catHop / 0.4) * Math.PI) * 24 : 0;
      this._drawCatFace(ctx, state.catX, 336 + hopY, 1.05, save?.costume, false);
    }

    _drawCatFace(ctx, x, y, scale, costume, blushing) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      // Ears
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(-22, -10); ctx.lineTo(-15, -32); ctx.lineTo(-2, -16); ctx.closePath();
      ctx.moveTo(22, -10); ctx.lineTo(15, -32); ctx.lineTo(2, -16); ctx.closePath();
      ctx.fill();

      // Head
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();

      // Eyes & happy smile
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(-8, -4, 3, 0, Math.PI * 2);
      ctx.arc(8, -4, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f472b6";
      ctx.beginPath();
      ctx.arc(0, 3, 3, 0, Math.PI * 2);
      ctx.fill();

      if (blushing) {
        ctx.fillStyle = "rgba(244, 114, 182, 0.55)";
        ctx.beginPath();
        ctx.arc(14, 6, 7, 0, Math.PI * 2);
        ctx.fill();
      }

      // Unlocked Costume Hats
      if (costume === "chef") {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(-14, -34, 28, 12, 4);
        ctx.arc(0, -38, 11, 0, Math.PI * 2);
        ctx.fill();
      } else if (costume === "crown" || costume === "star") {
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.moveTo(-14, -22); ctx.lineTo(-14, -38); ctx.lineTo(-5, -28);
        ctx.lineTo(0, -40); ctx.lineTo(5, -28); ctx.lineTo(14, -38); ctx.lineTo(14, -22);
        ctx.closePath();
        ctx.fill();
      } else if (costume === "wizard") {
        ctx.fillStyle = "#7c3aed";
        ctx.beginPath();
        ctx.moveTo(-20, -20); ctx.lineTo(0, -52); ctx.lineTo(20, -20); ctx.closePath();
        ctx.fill();
      } else if (costume === "beret") {
        ctx.fillStyle = "#e11d48";
        ctx.beginPath();
        ctx.ellipse(0, -24, 20, 9, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawSparklesAndHearts(ctx, state) {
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
      ctx.font = "24px system-ui";
      ctx.textAlign = "center";
      for (let i = 0; i < state.hearts.length; i++) {
        const h = state.hearts[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, h.life));
        ctx.fillText("💖", h.x, h.y);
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
