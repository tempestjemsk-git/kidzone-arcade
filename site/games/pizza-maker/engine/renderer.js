// 3D Angled Side-View Pizza Kitchen, Realistic Animal Diner, 3D Slicing & 3-Wave Bear Renderer
(function (root) {
  const { WORLD_SIZE, CX, CY, PIZZA_CY, PIZZA_TILT, STAGES } = root.ForestPizzaCore;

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
      const size = Math.max(180, Math.min(rect.width || WORLD_SIZE, rect.height || WORLD_SIZE));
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
      if (st === STAGES.PREBAKE || st === STAGES.FINAL_BAKE) {
        this._drawBrickOven3D(ctx, state, timeSec, pats);
      } else if (st === STAGES.CHOP) {
        this._drawDiningRoomAndAnimal(ctx, state, timeSec);
        this._drawTablePerspective(ctx, pats);
        this._drawChopBoard3D(ctx, state, pats);
      } else if (st === STAGES.DOUGH_MIX) {
        this._drawDiningRoomAndAnimal(ctx, state, timeSec);
        this._drawTablePerspective(ctx, pats);
        this._drawMixBowl3D(ctx, state, pats);
      } else if (
        st === STAGES.DOUGH_KNEAD ||
        st === STAGES.DOUGH_ROLL ||
        st === STAGES.SAUCE ||
        st === STAGES.TOPPINGS ||
        st === STAGES.CHEESE ||
        st === STAGES.PUZZLE
      ) {
        this._drawDiningRoomAndAnimal(ctx, state, timeSec);
        this._drawTablePerspective(ctx, pats);
        this._drawAngledPizzaScene(ctx, state, timeSec, pointerPos, pats);
      } else if (st === STAGES.REWARD) {
        this._drawKissAndMedalScene(ctx, state, timeSec, save);
      } else if (st === STAGES.BEAR_AMBUSH || st === STAGES.BEAR_PUZZLE || st === STAGES.BEAR_REWARD) {
        this._drawBearForestScene(ctx, state, timeSec, save);
      }

      this._drawSparklesAndHearts(ctx, state);
      ctx.restore();
    }

    // Warm cozy cottage dining room with a realistic animal resident sitting across the table!
    _drawDiningRoomAndAnimal(ctx, state, timeSec) {
      // Soft cottage wall
      const wall = ctx.createLinearGradient(0, 0, 0, 145);
      wall.addColorStop(0, "#fef3c7");
      wall.addColorStop(1, "#fde68a");
      ctx.fillStyle = wall;
      ctx.beginPath();
      ctx.roundRect(6, 6, WORLD_SIZE - 12, 140, [22, 22, 0, 0]);
      ctx.fill();

      // Sunlit window behind animal
      ctx.fillStyle = "#bae6fd";
      ctx.strokeStyle = "#d99b52";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.roundRect(28, 18, 72, 62, 10);
      ctx.fill();
      ctx.stroke();

      // Wooden chair back behind the animal
      ctx.fillStyle = "#92400e";
      ctx.beginPath();
      ctx.roundRect(CX - 54, 48, 108, 92, [18, 18, 0, 0]);
      ctx.fill();
      ctx.fillStyle = "#b45309";
      ctx.beginPath();
      ctx.roundRect(CX - 46, 56, 92, 78, [12, 12, 0, 0]);
      ctx.fill();

      // Realistic shaded animal sitting across the table
      const animal = state.home?.animal || { emoji: "🐰", name: "Bunny", roof: "#d97706" };
      const breathe = Math.sin(timeSec * 2.6) * 2 + (state.dinerHappy > 0 ? Math.sin(timeSec * 18) * 5 : 0);
      const blink = Math.sin(timeSec * 0.9) > 0.97;

      ctx.save();
      ctx.translate(CX, 98 - breathe);

      // Shoulders / cozy sweater
      const shirt = ctx.createLinearGradient(-46, 12, 46, 48);
      shirt.addColorStop(0, animal.roof || "#e85d44");
      shirt.addColorStop(1, "#7c2d12");
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.ellipse(0, 34, 46, 26, 0, Math.PI, 0);
      ctx.fill();

      // Warm fur-shaded head
      const furGrad = ctx.createRadialGradient(-10, -14, 6, 0, -4, 36);
      furGrad.addColorStop(0, "#f5e1c8");
      furGrad.addColorStop(0.6, "#c89d74");
      furGrad.addColorStop(1, "#8d5e3c");

      // Ears
      ctx.fillStyle = "#a6754e";
      ctx.beginPath();
      ctx.ellipse(-22, -32, 9, 18, -0.25, 0, Math.PI * 2);
      ctx.ellipse(22, -32, 9, 18, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f9a8d4";
      ctx.beginPath();
      ctx.ellipse(-22, -31, 4.5, 11, -0.25, 0, Math.PI * 2);
      ctx.ellipse(22, -31, 4.5, 11, 0.25, 0, Math.PI * 2);
      ctx.fill();

      // Head sphere
      ctx.fillStyle = furGrad;
      ctx.beginPath();
      ctx.ellipse(0, -6, 33, 29, 0, 0, Math.PI * 2);
      ctx.fill();

      // Soft snout
      ctx.fillStyle = "#fdf3e7";
      ctx.beginPath();
      ctx.ellipse(0, 5, 16, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // Expressive eyes with catchlight
      if (blink) {
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-16, -9); ctx.lineTo(-8, -9);
        ctx.moveTo(8, -9); ctx.lineTo(16, -9);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#1e293b";
        ctx.beginPath();
        ctx.arc(-12, -9, 4.2, 0, Math.PI * 2);
        ctx.arc(12, -9, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(-13.5, -10.5, 1.5, 0, Math.PI * 2);
        ctx.arc(10.5, -10.5, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Nose & warm smile
      ctx.fillStyle = "#431407";
      ctx.beginPath();
      ctx.ellipse(0, 1, 5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#431407";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 6, 6, 0.15, Math.PI - 0.15);
      ctx.stroke();

      // Cute resident badge next to window so each of the 30 animals is unmistakably identified
      ctx.font = "22px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(animal.emoji, 58, -14);

      ctx.restore();
    }

    // Angled 3D wooden dining table in perspective
    _drawTablePerspective(ctx, pats) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(6, 132);
      ctx.lineTo(WORLD_SIZE - 6, 132);
      ctx.lineTo(WORLD_SIZE - 6, WORLD_SIZE - 6);
      ctx.lineTo(6, WORLD_SIZE - 6);
      ctx.closePath();
      ctx.clip();
      ctx.fillStyle = pats.wood;
      ctx.fillRect(6, 132, WORLD_SIZE - 12, WORLD_SIZE - 138);

      // Perspective lighting gradient (brighter near table edge, warm depth toward front)
      const grad = ctx.createLinearGradient(0, 132, 0, WORLD_SIZE);
      grad.addColorStop(0, "rgba(65, 32, 10, 0.35)");
      grad.addColorStop(0.12, "rgba(255, 245, 224, 0.18)");
      grad.addColorStop(1, "rgba(55, 25, 8, 0.28)");
      ctx.fillStyle = grad;
      ctx.fillRect(6, 132, WORLD_SIZE - 12, WORLD_SIZE - 138);
      ctx.restore();

      // Far table rim bevel + animal's paws resting eagerly on the table edge!
      ctx.fillStyle = "#78350f";
      ctx.fillRect(6, 130, WORLD_SIZE - 12, 4);
      ctx.fillStyle = "#d6a87c";
      ctx.beginPath();
      ctx.ellipse(CX - 34, 136, 13, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(CX + 34, 136, 13, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Angled 3D side-view Pizza on Wooden Peel
    _drawAngledPizzaScene(ctx, state, timeSec, pointerPos, pats) {
      const st = state.stage;
      const brown = st === STAGES.PUZZLE ? 1 : st === STAGES.DOUGH_KNEAD || st === STAGES.DOUGH_ROLL ? 0 : 0.48;
      const melt = st === STAGES.PUZZLE ? 1 : 0;

      // Project the entire peel + pizza into angled 3D perspective (scaleY = PIZZA_TILT = 0.68)
      ctx.save();
      ctx.translate(CX, PIZZA_CY);
      ctx.scale(1, PIZZA_TILT);
      ctx.translate(-CX, -CY);

      // 3D peel cast shadow & extruded wooden edge
      ctx.fillStyle = "rgba(40, 18, 5, 0.38)";
      ctx.beginPath();
      ctx.arc(CX + 6, CY + 22, 158, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#8a5223";
      ctx.beginPath();
      ctx.arc(CX, CY + 14, 156, 0, Math.PI * 2);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, 155, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = pats.wood;
      ctx.fillRect(CX - 160, CY - 160, 320, 320);
      ctx.fillStyle = "rgba(255, 240, 212, 0.24)";
      ctx.fillRect(CX - 160, CY - 160, 320, 320);
      ctx.restore();

      // 3D Extruded Pizza Dough with raised crust side-wall thickness!
      this._draw3DDough(ctx, state, brown, pats);
      this._drawRichMarinara(ctx, state);
      this._drawRealisticToppings(ctx, state, st === STAGES.PUZZLE);
      this._drawMeltingCheese(ctx, state, melt);

      if (st === STAGES.DOUGH_ROLL) {
        this._drawRollingPin3D(ctx, state);
      }

      ctx.restore();

      // Foreground 3D tools in un-squashed screen space
      if (st === STAGES.SAUCE) this._drawSauceSpoon3D(ctx, pointerPos, timeSec);
      if (st === STAGES.CHEESE) this._drawShaker3D(ctx, state, timeSec);
      if (st === STAGES.PUZZLE) this._drawSteam(ctx, timeSec);
    }

    _draw3DDough(ctx, state, brownAmount, pats) {
      const r = state.getDoughRadius();
      ctx.save();
      ctx.translate(CX, CY);
      ctx.scale(state.doughSquashX, state.doughSquashY);

      // Cast shadow on peel
      ctx.fillStyle = "rgba(55, 25, 8, 0.34)";
      ctx.beginPath();
      ctx.arc(4, 18, r + 2, 0, Math.PI * 2);
      ctx.fill();

      // 3D vertical crust side-wall thickness (gives unmistakable side-angle depth!)
      ctx.fillStyle = brownAmount > 0.7 ? "#9a4a12" : brownAmount > 0.2 ? "#c27d32" : "#cfa267";
      ctx.beginPath();
      ctx.arc(0, 12, r, 0, Math.PI * 2);
      ctx.fill();

      // Top textured dough surface
      ctx.save();
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = brownAmount > 0.7 ? pats.doughBaked : brownAmount > 0.2 ? pats.doughPrebaked : pats.doughRaw;
      ctx.fillRect(-r, -r, r * 2, r * 2);

      // Raised puffy crust rim shading
      const rim = ctx.createRadialGradient(-r * 0.14, -r * 0.18, r * 0.6, 0, 0, r);
      rim.addColorStop(0, "rgba(255, 250, 240, 0.08)");
      rim.addColorStop(0.76, "rgba(130, 68, 18, 0.14)");
      rim.addColorStop(0.88, "rgba(255, 236, 195, 0.34)");
      rim.addColorStop(1, brownAmount > 0.5 ? "rgba(105, 38, 8, 0.58)" : "rgba(150, 92, 38, 0.44)");
      ctx.fillStyle = rim;
      ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.restore();

      ctx.restore();
    }

    _drawMixBowl3D(ctx, state, pats) {
      ctx.save();
      ctx.translate(CX, PIZZA_CY);
      ctx.scale(1, 0.74);
      ctx.translate(-CX, -CY);

      ctx.fillStyle = "rgba(45, 20, 6, 0.36)";
      ctx.beginPath();
      ctx.arc(CX + 6, CY + 24, 132, 0, Math.PI * 2);
      ctx.fill();

      // Bowl exterior depth
      const shell = ctx.createLinearGradient(CX - 130, CY - 80, CX + 130, CY + 130);
      shell.addColorStop(0, "#7dd3fc");
      shell.addColorStop(0.5, "#0ea5e9");
      shell.addColorStop(1, "#0369a1");
      ctx.fillStyle = shell;
      ctx.beginPath();
      ctx.arc(CX, CY + 14, 130, 0, Math.PI * 2);
      ctx.fill();

      // Ceramic rim & cavity
      ctx.fillStyle = "#e0f2fe";
      ctx.beginPath();
      ctx.arc(CX, CY, 130, 0, Math.PI * 2);
      ctx.fill();

      const inner = ctx.createRadialGradient(CX + 14, CY + 14, 20, CX, CY, 114);
      inner.addColorStop(0, "#ffffff");
      inner.addColorStop(0.8, "#e2e8f0");
      inner.addColorStop(1, "#94a3b8");
      ctx.fillStyle = inner;
      ctx.beginPath();
      ctx.arc(CX, CY, 112, 0, Math.PI * 2);
      ctx.fill();

      const r = 54 + (state.mixProgress / 100) * 40;
      ctx.save();
      ctx.beginPath();
      ctx.arc(CX, CY, r, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = pats.doughRaw;
      ctx.fillRect(CX - r, CY - r, r * 2, r * 2);
      ctx.restore();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(CX, CY, r * 0.55, state.mixAngle, state.mixAngle + 2.3);
      ctx.stroke();

      const sx = CX + Math.cos(state.mixAngle) * 50;
      const sy = CY + Math.sin(state.mixAngle) * 50;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(state.mixAngle + 0.6);
      ctx.fillStyle = "#b0743f";
      ctx.beginPath();
      ctx.roundRect(-8, -10, 84, 14, 7);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(-6, -3, 19, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.restore();
    }

    _drawRollingPin3D(ctx, state) {
      const y = state.pinY;
      ctx.save();
      ctx.translate(CX, y);
      ctx.fillStyle = "rgba(55, 25, 8, 0.28)";
      ctx.beginPath();
      ctx.roundRect(-92, 10, 184, 26, 10);
      ctx.fill();
      ctx.fillStyle = "#78350f";
      ctx.beginPath();
      ctx.roundRect(-136, -9, 272, 18, 9);
      ctx.fill();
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

    // 3D Vegetable & Sausage Slicing Board with Volumetric Shading & Tumbling 3D Slices!
    _drawChopBoard3D(ctx, state, pats) {
      // Perspective angled cutting board
      ctx.fillStyle = "rgba(45, 20, 6, 0.36)";
      ctx.beginPath();
      ctx.moveTo(46, 186); ctx.lineTo(354, 186); ctx.lineTo(376, 356); ctx.lineTo(24, 356); ctx.closePath();
      ctx.fill();

      // Extruded front wood thickness
      ctx.fillStyle = "#7c4215";
      ctx.beginPath();
      ctx.moveTo(24, 344); ctx.lineTo(376, 344); ctx.lineTo(376, 358); ctx.lineTo(24, 358); ctx.closePath();
      ctx.fill();

      // Top textured wood cutting surface
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(46, 178); ctx.lineTo(354, 178); ctx.lineTo(376, 344); ctx.lineTo(24, 344); ctx.closePath();
      ctx.clip();
      ctx.fillStyle = pats.wood;
      ctx.fillRect(20, 175, 360, 175);
      ctx.fillStyle = "rgba(255, 245, 224, 0.3)";
      ctx.fillRect(20, 175, 360, 175);
      ctx.restore();

      const id = state.choppingId || "pepperoni";
      const remain = Math.max(0, 1 - state.chopCount / state.chopTarget);

      // 3D Volumetric Whole Vegetable / Sausage on the left
      if (remain > 0) {
        ctx.save();
        ctx.translate(CX - 48, 258);
        ctx.scale(0.85 + remain * 0.45, 0.85 + remain * 0.45);
        this._drawVolumetricWhole3D(ctx, id);
        ctx.restore();
      }

      // Tumbling & settled 3D slices on the right!
      for (let i = 0; i < state.chopSlices.length; i++) {
        const s = state.chopSlices[i];
        ctx.save();
        ctx.translate(s.x, s.y + 42);
        ctx.rotate(s.rot);
        ctx.scale(1.25, 0.92);
        // 3D slice thickness shadow
        ctx.fillStyle = "rgba(45, 18, 6, 0.3)";
        ctx.beginPath();
        ctx.arc(2, 4, 11, 0, Math.PI * 2);
        ctx.fill();
        this._drawChoppedPiece(ctx, id, false);
        ctx.restore();
      }

      // 3D Shaded Metallic Chef's Knife slicing smoothly
      ctx.save();
      const slashY = state.knifeSlash > 0 ? 256 : 196;
      const slashRot = state.knifeSlash > 0 ? -0.18 : 0.14;
      ctx.translate(CX - 10, slashY);
      ctx.rotate(slashRot);

      // Blade shadow
      ctx.fillStyle = "rgba(30, 20, 10, 0.25)";
      ctx.beginPath();
      ctx.roundRect(-52, 8, 96, 22, 6);
      ctx.fill();

      // Brushed steel blade gradient
      const blade = ctx.createLinearGradient(-56, -16, -56, 16);
      blade.addColorStop(0, "#ffffff");
      blade.addColorStop(0.45, "#cbd5e1");
      blade.addColorStop(1, "#64748b");
      ctx.fillStyle = blade;
      ctx.beginPath();
      ctx.moveTo(-58, -14); ctx.lineTo(36, -14); ctx.lineTo(36, 12); ctx.quadraticCurveTo(-24, 18, -58, -14);
      ctx.fill();

      // Riveted wooden handle
      ctx.fillStyle = "#451a03";
      ctx.beginPath();
      ctx.roundRect(35, -11, 52, 17, 6);
      ctx.fill();
      ctx.fillStyle = "#e2e8f0";
      ctx.beginPath();
      ctx.arc(48, -2, 2.2, 0, Math.PI * 2);
      ctx.arc(68, -2, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawVolumetricWhole3D(ctx, id) {
      // Contact shadow on cutting board
      ctx.fillStyle = "rgba(45, 18, 6, 0.3)";
      ctx.beginPath();
      ctx.ellipse(2, 20, 44, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      if (id === "pepperoni") {
        // 3D cylindrical cured salami log with glistening cut face
        const body = ctx.createLinearGradient(0, -22, 0, 22);
        body.addColorStop(0, "#b91c1c");
        body.addColorStop(0.5, "#7f1d1d");
        body.addColorStop(1, "#450a0a");
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.roundRect(-44, -20, 84, 40, 18);
        ctx.fill();
        // Cut cross-section face with marbled fat flecks
        ctx.fillStyle = "#dc2626";
        ctx.beginPath();
        ctx.ellipse(36, 0, 11, 19, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fecaca";
        ctx.beginPath();
        ctx.arc(34, -6, 2.5, 0, Math.PI * 2);
        ctx.arc(38, 5, 2.2, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "mushroom") {
        const stem = ctx.createLinearGradient(-12, 0, 12, 0);
        stem.addColorStop(0, "#f5ebe0");
        stem.addColorStop(1, "#c8b298");
        ctx.fillStyle = stem;
        ctx.beginPath();
        ctx.roundRect(-14, 0, 28, 28, 8);
        ctx.fill();
        const cap = ctx.createRadialGradient(-8, -12, 6, 0, -2, 36);
        cap.addColorStop(0, "#d6bfa5");
        cap.addColorStop(1, "#6f533b");
        ctx.fillStyle = cap;
        ctx.beginPath();
        ctx.arc(0, 4, 34, Math.PI, 0);
        ctx.fill();
      } else if (id === "olive") {
        const g = ctx.createRadialGradient(-8, -8, 3, 0, 0, 28);
        g.addColorStop(0, "#52525b");
        g.addColorStop(0.5, "#18181b");
        g.addColorStop(1, "#09090b");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 0, 28, 20, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "pineapple") {
        ctx.fillStyle = "#15803d";
        ctx.beginPath();
        ctx.moveTo(-16, -20); ctx.lineTo(0, -48); ctx.lineTo(16, -20); ctx.closePath();
        ctx.fill();
        const g = ctx.createRadialGradient(-8, -4, 6, 0, 4, 32);
        g.addColorStop(0, "#fef08a");
        g.addColorStop(0.6, "#eab308");
        g.addColorStop(1, "#a16207");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.ellipse(0, 4, 28, 30, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "pepper") {
        const g = ctx.createRadialGradient(-10, -10, 6, 0, 0, 34);
        g.addColorStop(0, "#4ade80");
        g.addColorStop(0.55, "#16a34a");
        g.addColorStop(1, "#14532d");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(-28, -24, 56, 48, 20);
        ctx.fill();
      } else if (id === "corn") {
        const g = ctx.createLinearGradient(0, -16, 0, 16);
        g.addColorStop(0, "#fef9c3");
        g.addColorStop(0.5, "#facc15");
        g.addColorStop(1, "#a16207");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.roundRect(-42, -15, 84, 30, 15);
        ctx.fill();
      }
    }

    _drawBrickOven3D(ctx, state, timeSec, pats) {
      ctx.fillStyle = "#7c2d12";
      ctx.beginPath();
      ctx.roundRect(8, 8, WORLD_SIZE - 16, WORLD_SIZE - 16, 26);
      ctx.fill();
      ctx.fillStyle = "rgba(234, 88, 12, 0.22)";
      for (let row = 0; row < 4; row++) {
        for (let col = 0; col < 7; col++) {
          ctx.fillRect(18 + col * 54 + (row % 2) * 24, 16 + row * 16, 46, 11);
        }
      }

      ctx.fillStyle = "#29150e";
      ctx.beginPath();
      ctx.roundRect(20, 68, 296, 310, [130, 130, 20, 20]);
      ctx.fill();

      const flicker = 0.25 + (state.flameLevel / 100) * 0.55 + Math.sin(timeSec * 18) * 0.04;
      const fire = ctx.createRadialGradient(168, 240, 20, 168, 220, 165);
      fire.addColorStop(0, `rgba(253, 186, 116, ${flicker})`);
      fire.addColorStop(0.6, `rgba(234, 88, 12, ${flicker * 0.55})`);
      fire.addColorStop(1, "rgba(41, 21, 14, 0)");
      ctx.fillStyle = fire;
      ctx.fillRect(20, 68, 296, 310);

      // Angled 3D pizza baking on the stone hearth!
      ctx.save();
      ctx.translate(168, 245);
      ctx.scale(0.82, 0.82 * PIZZA_TILT);
      ctx.translate(-CX, -CY);
      const isFinal = state.stage === STAGES.FINAL_BAKE;
      const brown = isFinal ? 0.5 + (state.finalBakeProgress / 100) * 0.5 : (state.prebakeProgress / 100) * 0.55;
      this._draw3DDough(ctx, state, brown, pats);
      if (isFinal) {
        this._drawRichMarinara(ctx, state);
        this._drawRealisticToppings(ctx, state, state.finalBakeProgress > 50);
        this._drawMeltingCheese(ctx, state, state.finalBakeProgress / 100);
      }
      ctx.restore();

      // Vertical Flame Meter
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
      ctx.fillStyle = "#c8281c";
      for (let i = 0; i < state.sauceStrokes.length; i++) {
        const s = state.sauceStrokes[i];
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
      for (let i = 0; i < state.sauceStrokes.length; i += 2) {
        const s = state.sauceStrokes[i];
        ctx.fillStyle = "rgba(255, 168, 145, 0.24)";
        ctx.beginPath();
        ctx.arc(s.x - 4, s.y - 4, s.r * 0.32, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(34, 84, 38, 0.55)";
        ctx.fillRect(s.x + 3, s.y + 3, 2.5, 2.5);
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
        ctx.fillStyle = "rgba(65, 14, 8, 0.34)";
        ctx.beginPath();
        ctx.arc(2, 4, 10, 0, Math.PI * 2);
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
        ctx.fillStyle = "rgba(254, 215, 200, 0.78)";
        ctx.beginPath();
        ctx.arc(-4, -3, 1.8, 0, Math.PI * 2);
        ctx.arc(4, 2, 1.5, 0, Math.PI * 2);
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

    _drawSauceSpoon3D(ctx, pointerPos, timeSec) {
      const sx = pointerPos ? pointerPos.x : CX + Math.cos(timeSec * 2.2) * 34;
      const sy = pointerPos ? pointerPos.y : PIZZA_CY + Math.sin(timeSec * 2.2) * 18;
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

    _drawShaker3D(ctx, state, timeSec) {
      const s = state.shaker;
      const bob = s.grabbed ? 0 : Math.sin(timeSec * 4) * 4;
      ctx.save();
      ctx.translate(s.x, s.y + bob);
      ctx.rotate(s.tilt);
      ctx.fillStyle = "rgba(45, 20, 6, 0.24)";
      ctx.beginPath();
      ctx.roundRect(-14, -18, 36, 44, 10);
      ctx.fill();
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
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 4;
      ctx.lineCap = "round";
      for (let i = -1; i <= 1; i++) {
        const bx = CX + i * 44;
        const ph = (timeSec * 1.3 + i * 0.7) % 1;
        const by = PIZZA_CY - 45 - ph * 46;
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
      ctx.roundRect(84, 14, 232, WORLD_SIZE - 28, 12);
      ctx.fill();

      if (state.stage === STAGES.BEAR_REWARD) {
        ctx.font = "72px system-ui";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🪙", CX, CY - 40 + Math.sin(timeSec * 5) * 6);
        this._drawCatFace(ctx, CX, CY + 70, 1.25, save?.costume, false);
        return;
      }

      // Wave pill at top-left
      ctx.fillStyle = "rgba(255,255,255,0.9)";
      ctx.beginPath();
      ctx.roundRect(24, 24, 88, 26, 13);
      ctx.fill();
      ctx.fillStyle = "#166534";
      ctx.font = "bold 13px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(`Wave ${state.bearWave}/3`, 68, 37);

      // Barrel roll lane warning glow (Wave 3)
      if (state.barrelWarning) {
        ctx.fillStyle = "rgba(251, 146, 60, 0.28)";
        ctx.fillRect(state.barrelWarning.x - 24, 60, 48, 310);
        ctx.font = "28px system-ui";
        ctx.fillText("⚠️", state.barrelWarning.x, 120);
      }

      // Playful Bear
      ctx.font = "54px system-ui";
      ctx.fillText("🐻", state.bearX, 66 + Math.sin(timeSec * 5) * 4);

      // Falling items: Stars, Super Stars, Acorns, Bouncing Pinecones
      ctx.font = "34px system-ui";
      for (let i = 0; i < state.bearItems.length; i++) {
        const it = state.bearItems[i];
        const icon = it.kind === "super" ? "🌟" : it.kind === "star" ? "⭐" : it.kind === "pinecone" ? "🌲" : "🌰";
        ctx.fillText(icon, it.x, it.y);
      }

      const hopY = state.catHop > 0 ? -Math.sin((state.catHop / 0.45) * Math.PI) * 26 : 0;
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
