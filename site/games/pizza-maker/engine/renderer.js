// 2.5D Textured Kitchen & Realistic Appetizing Food Renderer (HiDPI 400x400)
(function (root) {
  const { WORLD_SIZE, CX, CY, STAGES } = root.ForestPizzaCore;

  class PizzaRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.dpr = 1;
      this._ro = null;
      this._patterns = null;
      this._initResizeObserver();
    }

    _ensurePatterns() {
      if (this._patterns) return this._patterns;
      const tex = root.PizzaTextures.getTextures();
      this._patterns = {
        wood: this.ctx.createPattern(tex.wood, "repeat"),
        doughRaw: this.ctx.createPattern(tex.doughRaw, "repeat"),
        doughPrebaked: this.ctx.createPattern(tex.doughPrebaked, "repeat"),
        doughBaked: this.ctx.createPattern(tex.doughBaked, "repeat"),
      };
      return this._patterns;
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
      const pats = this._ensurePatterns();

      ctx.save();
      ctx.scale(scale, scale);
      ctx.clearRect(0, 0, WORLD_SIZE, WORLD_SIZE);

      const st = state.stage;
      if (st === STAGES.DOUGH_MIX) {
        this._drawCountertop(ctx, pats);
        this._drawMixBowl25D(ctx, state, pats);
      } else if (st === STAGES.DOUGH_KNEAD || st === STAGES.DOUGH_ROLL) {
        this._drawCountertop(ctx, pats);
        this._drawWoodenPeel25D(ctx, pats);
        this._drawTexturedDough(ctx, state, 0, pats);
        if (st === STAGES.DOUGH_ROLL) this._drawRollingPin25D(ctx, state);
      } else if (st === STAGES.PREBAKE || st === STAGES.FINAL_BAKE) {
        this._drawBrickOven25D(ctx, state, timeSec, pats);
      } else if (st === STAGES.CHOP) {
        this._drawCountertop(ctx, pats);
        this._drawChopBoard25D(ctx, state, pats);
      } else if (st === STAGES.SAUCE || st === STAGES.TOPPINGS || st === STAGES.CHEESE || st === STAGES.PUZZLE) {
        this._drawCountertop(ctx, pats);
        this._drawWoodenPeel25D(ctx, pats);
        const brown = st === STAGES.PUZZLE ? 1 : 0.45;
        this._drawTexturedDough(ctx, state, brown, pats);
        this._drawRichMarinara(ctx, state);
        this._drawRealisticToppings(ctx, state, st === STAGES.PUZZLE);
        this._drawMeltingCheese(ctx, state, st === STAGES.PUZZLE ? 1 : 0);
        if (st === STAGES.SAUCE) this._drawSauceSpoon25D(ctx, pointerPos, timeSec);
        if (st === STAGES.CHEESE) this._drawShaker25D(ctx, state, timeSec);
        if (st === STAGES.PUZZLE) this._drawSteam(ctx, timeSec);
      } else if (st === STAGES.REWARD) {
        this._drawKissAndMedalScene(ctx, state, timeSec, save);
      } else if (st === STAGES.BEAR_AMBUSH || st === STAGES.BEAR_PUZZLE || st === STAGES.BEAR_REWARD) {
        this._drawBearForestScene(ctx, state, timeSec, save);
      }

      this._drawSparklesAndHearts(ctx, state);
      ctx.restore();
    }

    _drawCountertop(ctx, pats) {
      ctx.save();
      ctx.fillStyle = pats.wood;
      ctx.beginPath();
      ctx.roundRect(6, 6, WORLD_SIZE - 12, WORLD_SIZE - 12, 24);
      ctx.fill();
      // Soft top-down kitchen vignette lighting
      const light = ctx.createRadialGradient(CX - 30, CY - 40, 40, CX, CY, 230);
      light.addColorStop(0, "rgba(255, 248, 232, 0.24)");
      light.addColorStop(1, "rgba(55, 26, 8, 0.28)");
      ctx.fillStyle = light;
      ctx.beginPath();
      ctx.roundRect(6, 6, WORLD_SIZE - 12, WORLD_SIZE - 12, 24);
      ctx.fill();
      ctx.restore();
    }

    _drawMixBowl25D(ctx, state, pats) {
      // 2.5D shadow under bowl
      ctx.fillStyle = "rgba(45, 20, 6, 0.34)";
      ctx.beginPath();
      ctx.ellipse(CX + 6, CY + 16, 138, 132, 0, 0, Math.PI * 2);
      ctx.fill();

      // Ceramic outer shell gradient
      const shell = ctx.createLinearGradient(CX - 130, CY - 130, CX + 130, CY + 130);
      shell.addColorStop(0, "#7dd3fc");
      shell.addColorStop(0.5, "#0ea5e9");
      shell.addColorStop(1, "#0369a1");
      ctx.fillStyle = shell;
      ctx.beginPath();
      ctx.arc(CX, CY, 136, 0, Math.PI * 2);
      ctx.fill();

      // Inner ceramic cavity with depth shadow
      const inner = ctx.createRadialGradient(CX + 16, CY + 16, 20, CX, CY, 118);
      inner.addColorStop(0, "#ffffff");
      inner.addColorStop(0.78, "#f1f5f9");
      inner.addColorStop(1, "#94a3b8");
      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.arc(CX, CY, 116, 0, Math.PI * 2);
      ctx.fill();

      // Textured dough mass forming inside bowl
      const r = 56 + (state.mixProgress / 100) * 40;
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = pats.doughRaw;
      ctx.fillRect(CX - r, CY - r, r * 2, r * 2);
      ctx.restore();

      // Specular flour/water swirls
      ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(CX, CY, r * 0.56, state.mixAngle, state.mixAngle + 2.3);
      ctx.stroke();

      // 2.5D wooden mixing spoon with shadow
      const sx = CX + Math.cos(state.mixAngle) * 52;
      const sy = CY + Math.sin(state.mixAngle) * 52;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(state.mixAngle + 0.6);
      ctx.fillStyle = "rgba(45, 20, 6, 0.25)";
      ctx.beginPath();
      ctx.roundRect(-4, -3, 84, 14, 7);
      ctx.fill();
      const sp = ctx.createLinearGradient(0, -10, 0, 8);
      sp.addColorStop(0, "#e5b272");
      sp.addColorStop(1, "#9a5d28");
      ctx.fillStyle = sp;
      ctx.beginPath();
      ctx.roundRect(-8, -10, 84, 14, 7);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-6, -3, 19, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawWoodenPeel25D(ctx, pats) {
      // 2.5D peel thickness & shadow
      ctx.fillStyle = "rgba(40, 18, 5, 0.34)";
      ctx.beginPath();
      ctx.arc(CX + 5, CY + 12, 158, 0, Math.PI * 2);
      ctx.fill();

      // Extruded wooden rim edge
      ctx.fillStyle = "#8a5223";
      ctx.beginPath();
      ctx.arc(CX, CY + 6, 156, 0, Math.PI * 2);
      ctx.fill();

      // Textured peel face
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, 155, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = pats.wood;
      ctx.fillRect(CX - 160, CY - 160, 320, 320);
      ctx.fillStyle = "rgba(255, 240, 212, 0.22)";
      ctx.fillRect(CX - 160, CY - 160, 320, 320);
      ctx.restore();

      ctx.strokeStyle = "rgba(120, 65, 22, 0.35)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(CX, CY, 148, 0, Math.PI * 2);
      ctx.stroke();
    }

    _drawTexturedDough(ctx, state, brownAmount, pats) {
      const r = state.getDoughRadius();
      ctx.save();
      ctx.translate(CX, CY);
      ctx.scale(state.doughSquashX, state.doughSquashY);

      // Soft cast shadow onto peel
      ctx.fillStyle = "rgba(65, 32, 10, 0.28)";
      ctx.beginPath();
      ctx.arc(4, 7, r + 2, 0, Math.PI * 2);
      ctx.fill();

      // Textured artisanal dough clipped to circle
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = brownAmount > 0.7 ? pats.doughBaked : brownAmount > 0.2 ? pats.doughPrebaked : pats.doughRaw;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      // 3D raised puffy cornicione (crust rim lighting & inner recess shadow)
      const rim = ctx.createRadialGradient(-r * 0.12, -r * 0.14, r * 0.62, 0, 0, r);
      rim.addColorStop(0, "rgba(255, 250, 240, 0.08)");
      rim.addColorStop(0.76, "rgba(130, 68, 18, 0.12)");
      rim.addColorStop(0.88, brownAmount > 0.5 ? "rgba(255, 218, 148, 0.32)" : "rgba(255, 252, 245, 0.32)");
      rim.addColorStop(1, brownAmount > 0.5 ? "rgba(110, 42, 8, 0.55)" : "rgba(155, 98, 42, 0.42)");
      ctx.fillStyle = rim;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();

      ctx.restore();
    }

    _drawRollingPin25D(ctx, state) {
      const y = state.pinY;
      ctx.save();
      ctx.translate(CX, y);
      // Cast shadow across dough
      ctx.fillStyle = "rgba(55, 25, 8, 0.26)";
      ctx.beginPath();
      ctx.roundRect(-92, 8, 184, 24, 10);
      ctx.fill();
      // Turned handles
      ctx.fillStyle = "#78350f";
      ctx.beginPath();
      ctx.roundRect(-136, -9, 272, 18, 9);
      ctx.fill();
      // Cylindrical 3D shaded wooden barrel
      const cyl = ctx.createLinearGradient(0, -19, 0, 19);
      cyl.addColorStop(0, "#f5d09b");
      cyl.addColorStop(0.32, "#dfa461");
      cyl.addColorStop(0.8, "#a6632a");
      cyl.addColorStop(1, "#7c4215");
      ctx.fillStyle = cyl;
      ctx.beginPath();
      ctx.roundRect(-96, -19, 192, 38, 12);
      ctx.fill();
      ctx.restore();
    }

    _drawBrickOven25D(ctx, state, timeSec, pats) {
      // Terracotta brick arch surround
      ctx.fillStyle = "#7c2d12";
      ctx.beginPath();
      ctx.roundRect(8, 8, WORLD_SIZE - 16, WORLD_SIZE - 16, 26);
      ctx.fill();

      // Subtle brick pattern along top & sides
      ctx.fillStyle = "rgba(234, 88, 12, 0.22)";
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 7; col++) {
          ctx.fillRect(18 + col * 54 + (row % 2) * 24, 16 + row * 16, 46, 11);
        }
      }

      // Dark stone hearth interior
      ctx.fillStyle = "#29150e";
      ctx.beginPath();
      ctx.roundRect(20, 68, 296, 310, [130, 130, 20, 20]);
      ctx.fill();

      // Flickering volumetric firelight
      const flicker = 0.25 + (state.flameLevel / 100) * 0.55 + Math.sin(timeSec * 18) * 0.04;
      const fire = ctx.createRadialGradient(168, 240, 20, 168, 220, 165);
      fire.addColorStop(0, `rgba(253, 186, 116, ${flicker})`);
      fire.addColorStop(0.6, `rgba(234, 88, 12, ${flicker * 0.55})`);
      fire.addColorStop(1, "rgba(41, 21, 14, 0)");
      ctx.fillStyle = fire;
      ctx.fillRect(20, 68, 296, 310);

      // Pizza baking on hot stone hearth
      ctx.save();
      ctx.translate(-30, 26);
      ctx.scale(0.8, 0.8);
      ctx.translate(48, 38);
      const isFinal = state.stage === STAGES.FINAL_BAKE;
      const brown = isFinal ? 0.5 + (state.finalBakeProgress / 100) * 0.5 : (state.prebakeProgress / 100) * 0.55;
      this._drawTexturedDough(ctx, state, brown, pats);
      if (isFinal) {
        this._drawRichMarinara(ctx, state);
        this._drawRealisticToppings(ctx, state, state.finalBakeProgress > 50);
        this._drawMeltingCheese(ctx, state, state.finalBakeProgress / 100);
      }
      ctx.restore();

      // Vertical Flame Meter with Generous Green Zone
      const mx = 330, my = 56, mw = 34, mh = 288;
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(mx, my, mw, mh, 17);
      ctx.fill();

      const gzTop = my + mh * (1 - state.flameGreenMax / 100);
      const gzBot = my + mh * (1 - state.flameGreenMin / 100);
      ctx.fillStyle = state.isFlameInGreenZone() ? "#22c55e" : "rgba(34, 197, 94, 0.5)";
      ctx.beginPath();
      ctx.roundRect(mx + 4, gzTop, mw - 8, gzBot - gzTop, 12);
      ctx.fill();

      const fy = my + mh * (1 - state.flameLevel / 100);
      ctx.save();
      ctx.translate(mx + mw / 2, fy);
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

    _drawRichMarinara(ctx, state) {
      if (state.sauceStrokes.length === 0) return;
      ctx.save();
      // Deep rich crushed tomato base
      ctx.fillStyle = "#c8281c";
      for (let i = 0; i < state.sauceStrokes.length; i++) {
        const s = state.sauceStrokes[i];
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      // Glossy wet sheen & oregano herb specks
      for (let i = 0; i < state.sauceStrokes.length; i += 2) {
        const s = state.sauceStrokes[i];
        ctx.fillStyle = "rgba(255, 168, 145, 0.24)";
        ctx.beginPath();
        ctx.arc(s.x - 5, s.y - 5, s.r * 0.34, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(34, 84, 38, 0.55)";
        ctx.fillRect(s.x + 4, s.y + 3, 2.5, 2.5);
      }
      ctx.restore();
    }

    _drawRealisticToppings(ctx, state, baked) {
      for (let i = 0; i < state.toppings.length; i++) {
        const t = state.toppings[i];
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.rot);
        ctx.scale(t.scale, t.scale);
        // Subtle 2.5D cast shadow onto sauce
        ctx.fillStyle = "rgba(65, 14, 8, 0.32)";
        ctx.beginPath();
        ctx.arc(2, 3, 10, 0, Math.PI * 2);
        ctx.fill();
        this._drawChoppedPiece(ctx, t.id, baked);
        ctx.restore();
      }
    }

    _drawChoppedPiece(ctx, id, baked) {
      if (id === "pepperoni") {
        const g = ctx.createRadialGradient(-3, -3, 2, 0, 0, 11);
        g.addColorStop(0, "#d93b2e");
        g.addColorStop(0.75, baked ? "#8c1d18" : "#a8241d");
        g.addColorStop(1, baked ? "#5c110d" : "#7f1d1d");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, 11, 0, Math.PI * 2);
        ctx.fill();
        // Marbled fat flecks & glossy sheen
        ctx.fillStyle = "rgba(254, 215, 200, 0.78)";
        ctx.beginPath();
        ctx.arc(-4, -3, 1.8, 0, Math.PI * 2);
        ctx.arc(4, 2, 1.5, 0, Math.PI * 2);
        ctx.arc(-1, 5, 1.3, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "mushroom") {
        ctx.fillStyle = "#efe4d2";
        ctx.beginPath();
        ctx.roundRect(-3.5, 0, 7, 9, 2.5);
        ctx.fill();
        ctx.fillStyle = "#6b5442";
        ctx.beginPath();
        ctx.ellipse(0, 1, 8, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        const cap = ctx.createRadialGradient(-2, -4, 1, 0, 0, 10);
        cap.addColorStop(0, "#c8b298");
        cap.addColorStop(1, "#7c6148");
        ctx.fillStyle = cap;
        ctx.beginPath();
        ctx.arc(0, 1, 10, Math.PI, 0);
        ctx.fill();
      } else if (id === "olive") {
        ctx.strokeStyle = "#18181b";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = "rgba(255,255,255,0.45)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5, -2.2, -1.0);
        ctx.stroke();
      } else if (id === "pineapple") {
        const g = ctx.createLinearGradient(-7, -6, 7, 6);
        g.addColorStop(0, "#fef08a");
        g.addColorStop(1, "#eab308");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(-7.5, -6, 15, 12, 3);
        ctx.fill();
        ctx.strokeStyle = "rgba(180, 110, 10, 0.35)";
        ctx.lineWidth = 1;
        ctx.stroke();
      } else if (id === "pepper") {
        ctx.strokeStyle = "#15803d";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.arc(0, 0, 8.5, 0.35, Math.PI * 1.45);
        ctx.stroke();
        ctx.strokeStyle = "#86efac";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, 0, 7, 0.45, Math.PI * 1.3);
        ctx.stroke();
      } else if (id === "corn") {
        const g = ctx.createRadialGradient(-2, -2, 1, 0, 0, 6);
        g.addColorStop(0, "#fef9c3");
        g.addColorStop(0.6, "#facc15");
        g.addColorStop(1, "#ca8a04");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, 6, 4.5, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawMeltingCheese(ctx, state, meltAmount) {
      // As meltAmount goes 0 -> 1, shreds widen, soften, and develop golden-brown melted pools
      const widthBoost = 1 + meltAmount * 0.9;
      for (let i = 0; i < state.settledCheese.length; i++) {
        const c = state.settledCheese[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.fillStyle = meltAmount > 0.5 ? "#fde047" : "#fef3c7";
        ctx.beginPath();
        ctx.roundRect(-c.len / 2, -2.2 * widthBoost, c.len, 4.4 * widthBoost, 3);
        ctx.fill();
        if (meltAmount > 0.65 && i % 9 === 0) {
          ctx.fillStyle = "rgba(180, 95, 18, 0.45)";
          ctx.beginPath();
          ctx.arc(0, 0, 3.2, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      ctx.fillStyle = "#fffbeb";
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

    _drawChopBoard25D(ctx, state, pats) {
      // 2.5D beveled chopping board with shadow
      ctx.fillStyle = "rgba(45, 20, 6, 0.34)";
      ctx.beginPath();
      ctx.roundRect(38, 70, 328, 272, 24);
      ctx.fill();
      ctx.fillStyle = "#8a5223";
      ctx.beginPath();
      ctx.roundRect(34, 66, 328, 272, 24);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.roundRect(34, 58, 328, 272, 24);
      ctx.clip();
      ctx.fillStyle = pats.wood;
      ctx.fillRect(34, 58, 328, 272);
      ctx.fillStyle = "rgba(255, 244, 224, 0.28)";
      ctx.fillRect(34, 58, 328, 272);
      ctx.restore();

      const id = state.choppingId || "pepperoni";
      const remain = Math.max(0, 1 - state.chopCount / state.chopTarget);

      if (remain > 0) {
        ctx.save();
        ctx.translate(CX - 34, CY + 10);
        ctx.scale(0.85 + remain * 0.65, 0.85 + remain * 0.65);
        this._drawWholeIngredient(ctx, id);
        ctx.restore();
      }

      for (let i = 0; i < state.chopCount * 2; i++) {
        ctx.save();
        ctx.translate(CX + 56 + (i % 3) * 24, CY - 18 + Math.floor(i / 3) * 24);
        ctx.rotate(i * 0.7);
        this._drawChoppedPiece(ctx, id, false);
        ctx.restore();
      }

      // Metallic chef's knife
      ctx.save();
      const slashY = state.knifeSlash > 0 ? CY + 22 : CY - 34;
      ctx.translate(CX - 10, slashY);
      ctx.rotate(state.knifeSlash > 0 ? -0.15 : 0.12);
      const blade = ctx.createLinearGradient(-55, -14, -55, 12);
      blade.addColorStop(0, "#f8fafc");
      blade.addColorStop(1, "#94a3b8");
      ctx.fillStyle = blade;
      ctx.beginPath();
      ctx.roundRect(-55, -14, 90, 25, [6, 2, 2, 14]);
      ctx.fill();
      ctx.fillStyle = "#334155";
      ctx.beginPath();
      ctx.roundRect(33, -10, 44, 16, 6);
      ctx.fill();
      ctx.restore();
    }

    _drawWholeIngredient(ctx, id) {
      if (id === "pepperoni") {
        ctx.fillStyle = "#881337";
        ctx.beginPath();
        ctx.roundRect(-42, -20, 84, 40, 18);
        ctx.fill();
        ctx.fillStyle = "#dc2626";
        ctx.beginPath();
        ctx.ellipse(38, 0, 10, 19, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "mushroom") {
        ctx.fillStyle = "#efe4d2";
        ctx.beginPath();
        ctx.roundRect(-14, 0, 28, 34, 8);
        ctx.fill();
        ctx.fillStyle = "#8c6d53";
        ctx.beginPath();
        ctx.arc(0, 4, 38, Math.PI, 0);
        ctx.fill();
      } else if (id === "olive") {
        ctx.fillStyle = "#18181b";
        ctx.beginPath();
        ctx.ellipse(0, 0, 30, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "pineapple") {
        ctx.fillStyle = "#15803d";
        ctx.beginPath();
        ctx.moveTo(-16, -24); ctx.lineTo(0, -54); ctx.lineTo(16, -24); ctx.closePath();
        ctx.fill();
        ctx.fillStyle = "#eab308";
        ctx.beginPath();
        ctx.ellipse(0, 6, 30, 34, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "pepper") {
        ctx.fillStyle = "#15803d";
        ctx.beginPath();
        ctx.roundRect(-28, -28, 56, 56, 22);
        ctx.fill();
      } else if (id === "corn") {
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.roundRect(-42, -16, 84, 32, 16);
        ctx.fill();
      }
    }

    _drawSauceSpoon25D(ctx, pointerPos, timeSec) {
      const sx = pointerPos ? pointerPos.x : CX + Math.cos(timeSec * 2.2) * 34;
      const sy = pointerPos ? pointerPos.y : CY + Math.sin(timeSec * 2.2) * 24;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(-0.45);
      ctx.fillStyle = "rgba(45, 20, 6, 0.24)";
      ctx.beginPath();
      ctx.ellipse(3, 5, 19, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#9a5d28";
      ctx.beginPath();
      ctx.roundRect(10, -5, 48, 10, 5);
      ctx.fill();
      ctx.fillStyle = "#d99b52";
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c8281c";
      ctx.beginPath();
      ctx.ellipse(-1, 0, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawShaker25D(ctx, state, timeSec) {
      const s = state.shaker;
      const bob = s.grabbed ? 0 : Math.sin(timeSec * 4) * 4;
      ctx.save();
      ctx.translate(s.x, s.y + bob);
      ctx.rotate(s.tilt);
      ctx.fillStyle = "rgba(45, 20, 6, 0.24)";
      ctx.beginPath();
      ctx.roundRect(-14, -18, 36, 44, 10);
      ctx.fill();
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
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
      ctx.strokeStyle = "rgba(255, 255, 255, 0.62)";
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
      ctx.fillStyle = "#fef9c3";
      ctx.beginPath();
      ctx.roundRect(14, 14, WORLD_SIZE - 28, WORLD_SIZE - 28, 28);
      ctx.fill();
      this._drawCatFace(ctx, CX - 48, CY + 12, 1.45, save?.costume, true);
      const lean = Math.sin(timeSec * 4) * 6;
      ctx.font = "68px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(state.home?.animal?.emoji || "🐰", CX + 62 - lean, CY + 8);
      ctx.font = "34px system-ui";
      ctx.fillText("💋", CX - 10, CY + 12);
      ctx.font = "64px system-ui";
      ctx.fillText("🏅", CX, CY - 92 + Math.sin(timeSec * 5) * 6);
    }

    _drawBearForestScene(ctx, state, timeSec, save) {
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

      ctx.font = "54px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("🐻", state.bearX, 64 + Math.sin(timeSec * 5) * 4);
      ctx.font = "34px system-ui";
      for (let i = 0; i < state.bearItems.length; i++) {
        const it = state.bearItems[i];
        ctx.fillText(it.kind === "star" ? "⭐" : "🌰", it.x, it.y);
      }
      const hopY = state.catHop > 0 ? -Math.sin((state.catHop / 0.4) * Math.PI) * 24 : 0;
      this._drawCatFace(ctx, state.catX, 336 + hopY, 1.05, save?.costume, false);
    }

    _drawCatFace(ctx, x, y, scale, costume, blushing) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.moveTo(-22, -10); ctx.lineTo(-15, -32); ctx.lineTo(-2, -16); ctx.closePath();
      ctx.moveTo(22, -10); ctx.lineTo(15, -32); ctx.lineTo(2, -16); ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fill();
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
      if (this._ro) { this._ro.disconnect(); this._ro = null; }
      window.removeEventListener("resize", this._onResize);
    }
  }

  root.PizzaRenderer = PizzaRenderer;
}(typeof self !== "undefined" ? self : this));
