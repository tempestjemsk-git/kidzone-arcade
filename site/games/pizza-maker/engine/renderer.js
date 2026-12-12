// Studio-grade 2D Canvas renderer for Pizza Party (HiDPI-aware, world-space 400x400)
(function (root) {
  const { WORLD_SIZE, CX, CY, STAGES } = root.PizzaCore;

  class PizzaRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.dpr = 1;
      this.displaySize = WORLD_SIZE;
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
      this.displaySize = size;
      const targetPx = Math.round(size * this.dpr);
      if (this.canvas.width !== targetPx || this.canvas.height !== targetPx) {
        this.canvas.width = targetPx;
        this.canvas.height = targetPx;
      }
    }

    toWorldPos(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = WORLD_SIZE / (rect.width || WORLD_SIZE);
      const scaleY = WORLD_SIZE / (rect.height || WORLD_SIZE);
      return {
        x: (clientX - rect.left) * scaleX,
        y: (clientY - rect.top) * scaleY,
      };
    }

    render(state, timeSec, pointerPos = null) {
      const ctx = this.ctx;
      const scale = (this.canvas.width / WORLD_SIZE);
      ctx.save();
      ctx.scale(scale, scale);
      ctx.clearRect(0, 0, WORLD_SIZE, WORLD_SIZE);

      this._drawWoodenPeel(ctx);

      // Pizza slide offset when entering oven
      const slideY = -state.pizzaSlide * 70;
      const slideScale = 1 - state.pizzaSlide * 0.25;

      ctx.save();
      ctx.translate(CX, CY + slideY);
      ctx.scale(slideScale, slideScale);
      ctx.translate(-CX, -CY);

      this._drawDough(ctx, state);
      this._drawSauce(ctx, state);
      this._drawToppings(ctx, state);
      this._drawCheese(ctx, state);

      ctx.restore();

      if (state.stage === STAGES.SAUCE) {
        this._drawSauceSpoon(ctx, pointerPos, timeSec);
      }

      if (state.stage === STAGES.CHEESE) {
        this._drawShaker(ctx, state, timeSec);
      }

      if (state.stage === STAGES.BAKING && state.bakingTime > 0) {
        this._drawOvenOverlay(ctx, state, timeSec);
      }

      if (state.stage === STAGES.FINISHED) {
        this._drawSteam(ctx, timeSec);
        this._drawSparkles(ctx, state);
      }

      ctx.restore();
    }

    _drawWoodenPeel(ctx) {
      // Peel handle at bottom
      ctx.fillStyle = "#b0743f";
      ctx.beginPath();
      ctx.roundRect(CX - 22, CY + 140, 44, 54, 14);
      ctx.fill();

      // Peel shadow
      ctx.fillStyle = "rgba(67, 20, 7, 0.12)";
      ctx.beginPath();
      ctx.arc(CX, CY + 8, 166, 0, Math.PI * 2);
      ctx.fill();

      // Wooden peel circle
      ctx.fillStyle = "#d99b52";
      ctx.beginPath();
      ctx.arc(CX, CY, 164, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#c2854c";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(CX, CY, 156, 0, Math.PI * 2);
      ctx.stroke();
    }

    _drawDough(ctx, state) {
      const r = state.getDoughRadius();
      const baked = state.stage === STAGES.FINISHED || (state.stage === STAGES.BAKING && state.bakingTime > 1.0);

      ctx.save();
      ctx.translate(CX, CY);
      ctx.scale(state.doughSquashX, state.doughSquashY);

      // Outer crust rim
      ctx.fillStyle = baked ? "#c26d1f" : "#e3ae6d";
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();

      // Inner dough face
      ctx.fillStyle = baked ? "#eab354" : "#f7d7a3";
      ctx.beginPath();
      ctx.arc(0, 0, Math.max(54, r - 18), 0, Math.PI * 2);
      ctx.fill();

      // Subtle flour dust dots on raw dough
      if (!baked) {
        ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
        for (let i = 0; i < 6; i++) {
          const a = i * 1.05;
          const d = r * 0.45;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * d, Math.sin(a) * d, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }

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
      // Gloss highlight on sauce
      ctx.fillStyle = "rgba(255, 190, 170, 0.22)";
      for (let i = 0; i < state.sauceStrokes.length; i += 3) {
        const s = state.sauceStrokes[i];
        ctx.beginPath();
        ctx.arc(s.x - 4, s.y - 4, s.r * 0.32, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawToppings(ctx, state) {
      for (let i = 0; i < state.toppings.length; i++) {
        const t = state.toppings[i];
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.rotate(t.rot);
        ctx.scale(t.scale, t.scale);
        this._drawIngredientVector(ctx, t.id);
        ctx.restore();
      }
    }

    _drawIngredientVector(ctx, id) {
      if (id === "pepperoni") {
        ctx.fillStyle = "#b92b27";
        ctx.beginPath();
        ctx.arc(0, 0, 15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f4a29e";
        ctx.beginPath();
        ctx.arc(-5, -4, 2.2, 0, Math.PI * 2);
        ctx.arc(5, 3, 2, 0, Math.PI * 2);
        ctx.arc(-2, 6, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === "mushroom") {
        ctx.fillStyle = "#e7d8c3";
        ctx.beginPath();
        ctx.roundRect(-4, 0, 8, 12, 3);
        ctx.fill();
        ctx.fillStyle = "#a68a6d";
        ctx.beginPath();
        ctx.arc(0, 1, 13, Math.PI, 0);
        ctx.fill();
      } else if (id === "olive") {
        ctx.strokeStyle = "#1f242d";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.stroke();
      } else if (id === "pineapple") {
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.moveTo(-10, 8);
        ctx.lineTo(10, 8);
        ctx.lineTo(4, -10);
        ctx.lineTo(-6, -8);
        ctx.closePath();
        ctx.fill();
      } else if (id === "pepper") {
        ctx.strokeStyle = "#16a34a";
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0.3, Math.PI * 1.8);
        ctx.stroke();
      } else if (id === "corn") {
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.ellipse(-4, 0, 5, 4, 0.2, 0, Math.PI * 2);
        ctx.ellipse(5, 2, 5, 4, -0.3, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    _drawCheese(ctx, state) {
      const baked = state.stage === STAGES.FINISHED || (state.stage === STAGES.BAKING && state.bakingTime > 1.0);
      ctx.fillStyle = baked ? "#facc15" : "#fef08a";
      for (let i = 0; i < state.settledCheese.length; i++) {
        const c = state.settledCheese[i];
        ctx.save();
        ctx.translate(c.x, c.y);
        ctx.rotate(c.rot);
        ctx.beginPath();
        ctx.roundRect(-c.len / 2, -2.5, c.len, 5, 2.5);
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
        ctx.roundRect(-c.len / 2, -2.5, c.len, 5, 2.5);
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
      // Wooden handle
      ctx.fillStyle = "#b0743f";
      ctx.beginPath();
      ctx.roundRect(10, -5, 48, 10, 5);
      ctx.fill();
      // Spoon bowl
      ctx.fillStyle = "#d99b52";
      ctx.beginPath();
      ctx.ellipse(0, 0, 18, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      // Tomato sauce inside spoon
      ctx.fillStyle = "#e03e2d";
      ctx.beginPath();
      ctx.ellipse(-1, 0, 12, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawSteam(ctx, timeSec) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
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

    _drawShaker(ctx, state, timeSec) {
      const s = state.shaker;
      const bob = s.grabbed ? 0 : Math.sin(timeSec * 4) * 4;
      ctx.save();
      ctx.translate(s.x, s.y + bob);

      if (!s.grabbed) {
        ctx.strokeStyle = "rgba(242, 184, 48, 0.75)";
        ctx.lineWidth = 3;
        ctx.setLineDash([6, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, 34 + Math.sin(timeSec * 5) * 3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.rotate(s.tilt);

      // Glass jar body
      ctx.fillStyle = "rgba(255, 255, 255, 0.9)";
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(-18, -24, 36, 44, 10);
      ctx.fill();
      ctx.stroke();

      // Yellow cheese inside jar
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.roundRect(-14, -6, 28, 22, 6);
      ctx.fill();

      // Perforated metal cap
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
      // Warm oven glow
      const grad = ctx.createRadialGradient(CX, CY, 30, CX, CY, 190);
      grad.addColorStop(0, "rgba(251, 146, 60, 0.7)");
      grad.addColorStop(1, "rgba(124, 45, 18, 0.92)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(24, 24, WORLD_SIZE - 48, WORLD_SIZE - 48, 36);
      ctx.fill();

      // Pulsing flame icon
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
