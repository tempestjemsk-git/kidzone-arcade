// Pure state machine and physics/world logic for Pizza Party (Node-testable & browser-ready)
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.PizzaCore = factory();
  }
}(typeof self !== "undefined" ? self : this, function () {
  const WORLD_SIZE = 400;
  const CX = 200;
  const CY = 200;
  const BOARD_RADIUS = 162;

  const STAGES = Object.freeze({
    DOUGH: "dough",
    SAUCE: "sauce",
    TOPPINGS: "toppings",
    CHEESE: "cheese",
    BAKING: "baking",
    FINISHED: "finished",
  });

  const STAGE_ORDER = [
    STAGES.DOUGH,
    STAGES.SAUCE,
    STAGES.TOPPINGS,
    STAGES.CHEESE,
    STAGES.BAKING,
    STAGES.FINISHED,
  ];

  const TOPPINGS = [
    { id: "pepperoni", label: "Pepperoni", color: "#c93b2b" },
    { id: "mushroom", label: "Mushroom", color: "#d6c3a5" },
    { id: "olive", label: "Olives", color: "#27272a" },
    { id: "pineapple", label: "Pineapple", color: "#facc15" },
    { id: "pepper", label: "Pepper", color: "#22c55e" },
    { id: "corn", label: "Corn", color: "#fde047" },
  ];

  // Grid cells inside sauce zone for genuine coverage detection (7x7 polar-masked)
  const SAUCE_CELLS = [];
  for (let gx = -3; gx <= 3; gx++) {
    for (let gy = -3; gy <= 3; gy++) {
      const x = CX + gx * 34;
      const y = CY + gy * 34;
      if (Math.hypot(x - CX, y - CY) <= 112) {
        SAUCE_CELLS.push({ x, y });
      }
    }
  }

  class PizzaStateMachine {
    constructor() {
      this.reset();
    }

    reset() {
      this.stage = STAGES.DOUGH;
      this.doughProgress = 0; // 0..100
      this.doughSquashX = 1;
      this.doughSquashY = 1;

      this.sauceStrokes = []; // { x, y, r }
      this.sauceCovered = new Set();
      this.sauceProgress = 0; // 0..100

      this.selectedToppingId = TOPPINGS[0].id;
      this.toppings = []; // { id, x, y, rot, scale }

      this.shaker = { x: CX + 95, y: CY - 95, grabbed: false, tilt: 0 };
      this.fallingCheese = []; // { x, y, vx, vy, rot, len, targetY }
      this.settledCheese = []; // { x, y, rot, len }
      this.cheeseProgress = 0; // 0..100

      this.bakingTime = 0;
      this.bakingDuration = 2.2; // seconds
      this.ovenDoorOpen = 1; // 1 = open, 0 = closed
      this.pizzaSlide = 0; // 0 = on peel, 1 = inside oven

      this.sparkles = [];
    }

    getStageIndex() {
      return STAGE_ORDER.indexOf(this.stage);
    }

    getDoughRadius() {
      return 74 + (this.doughProgress / 100) * 72; // 74 -> 146
    }

    getSauceRadius() {
      return Math.max(54, this.getDoughRadius() - 22); // up to 124
    }

    kneadAt(x, y, impulse = 1) {
      if (this.stage !== STAGES.DOUGH) return false;
      const r = this.getDoughRadius() + 26; // generous hit target
      if (Math.hypot(x - CX, y - CY) > r) return false;

      this.doughProgress = Math.min(100, this.doughProgress + 7 * impulse);
      // Squash-and-stretch based on tap angle
      const dx = x - CX;
      const dy = y - CY;
      if (Math.abs(dx) > Math.abs(dy)) {
        this.doughSquashX = 1.14;
        this.doughSquashY = 0.88;
      } else {
        this.doughSquashX = 0.88;
        this.doughSquashY = 1.14;
      }

      if (this.doughProgress >= 100) {
        this.doughProgress = 100;
        this.stage = STAGES.SAUCE;
        return "stage-complete";
      }
      return true;
    }

    spreadSauceAt(x, y) {
      if (this.stage !== STAGES.SAUCE) return false;
      const maxR = this.getSauceRadius();
      const dist = Math.hypot(x - CX, y - CY);
      if (dist > maxR + 12) return false;

      // Clamp stroke inside sauce boundary
      let sx = x;
      let sy = y;
      if (dist > maxR - 8) {
        const a = Math.atan2(y - CY, x - CX);
        sx = CX + Math.cos(a) * (maxR - 8);
        sy = CY + Math.sin(a) * (maxR - 8);
      }

      // Avoid redundant identical dots
      const last = this.sauceStrokes[this.sauceStrokes.length - 1];
      if (!last || Math.hypot(sx - last.x, sy - last.y) >= 8) {
        this.sauceStrokes.push({ x: sx, y: sy, r: 26 });
        if (this.sauceStrokes.length > 260) {
          this.sauceStrokes.shift();
        }
      }

      for (let i = 0; i < SAUCE_CELLS.length; i++) {
        if (this.sauceCovered.has(i)) continue;
        const c = SAUCE_CELLS[i];
        if (Math.hypot(sx - c.x, sy - c.y) <= 32) {
          this.sauceCovered.add(i);
        }
      }

      // Require ~78% of sauce cells covered so kids never get stuck on tiny edge gaps
      const targetCount = Math.max(1, Math.floor(SAUCE_CELLS.length * 0.78));
      this.sauceProgress = Math.min(100, (this.sauceCovered.size / targetCount) * 100);

      if (this.sauceProgress >= 100) {
        this.sauceProgress = 100;
        this.stage = STAGES.TOPPINGS;
        return "stage-complete";
      }
      return true;
    }

    selectTopping(id) {
      if (TOPPINGS.some((t) => t.id === id)) {
        this.selectedToppingId = id;
        return true;
      }
      return false;
    }

    placeToppingAt(x, y, id = this.selectedToppingId) {
      if (this.stage !== STAGES.TOPPINGS) return false;
      const maxR = this.getSauceRadius() - 8;
      let tx = x;
      let ty = y;
      const dist = Math.hypot(x - CX, y - CY);
      if (dist > maxR + 28) return false;
      if (dist > maxR) {
        const a = Math.atan2(y - CY, x - CX);
        tx = CX + Math.cos(a) * maxR;
        ty = CY + Math.sin(a) * maxR;
      }
      if (this.toppings.length >= 60) {
        this.toppings.shift();
      }
      this.toppings.push({
        id,
        x: tx,
        y: ty,
        rot: (Math.random() - 0.5) * 1.4,
        scale: 0.1, // pops in to 1.0
      });
      return true;
    }

    proceedToCheese() {
      if (this.stage !== STAGES.TOPPINGS || this.toppings.length === 0) return false;
      this.stage = STAGES.CHEESE;
      this.shaker = { x: CX + 85, y: CY - 85, grabbed: false, tilt: 0 };
      return true;
    }

    moveShaker(x, y, dx, dy) {
      if (this.stage !== STAGES.CHEESE) return false;
      this.shaker.x = Math.max(40, Math.min(WORLD_SIZE - 40, x));
      this.shaker.y = Math.max(40, Math.min(WORLD_SIZE - 40, y));
      const speed = Math.hypot(dx, dy);
      this.shaker.tilt = Math.max(-0.55, Math.min(0.55, dx * 0.04));

      // Emit cheese particles when moved or shaken over the pizza
      const overPizza = Math.hypot(this.shaker.x - CX, this.shaker.y - CY) <= 135;
      if (overPizza && speed >= 3) {
        const count = Math.min(5, Math.max(2, Math.floor(speed / 5)));
        for (let i = 0; i < count; i++) {
          const dropX = this.shaker.x + (Math.random() - 0.5) * 34;
          const dropY = this.shaker.y + 18 + Math.random() * 10;
          const landDist = Math.hypot(dropX - CX, (dropY + 26) - CY);
          const clampedX = landDist > 110 ? CX + ((dropX - CX) / landDist) * 105 : dropX;
          const targetY = Math.min(CY + 105, Math.max(CY - 105, dropY + 22 + Math.random() * 24));
          this.fallingCheese.push({
            x: clampedX,
            y: dropY,
            vx: (Math.random() - 0.5) * 28,
            vy: 85 + Math.random() * 65,
            rot: Math.random() * Math.PI,
            len: 9 + Math.random() * 6,
            targetY,
          });
        }
        this.cheeseProgress = Math.min(100, this.cheeseProgress + 3.2);
        if (this.cheeseProgress >= 100) {
          this.cheeseProgress = 100;
          this.stage = STAGES.BAKING;
          return "stage-complete";
        }
        return true;
      }
      return false;
    }

    sprinkleTapAt(x, y) {
      // Forgiving tap-shake fallback for young kids who tap instead of dragging
      if (this.stage !== STAGES.CHEESE) return false;
      this.shaker.x = Math.max(40, Math.min(WORLD_SIZE - 40, x));
      this.shaker.y = Math.max(40, Math.min(WORLD_SIZE - 40, y - 24));
      return this.moveShaker(this.shaker.x, this.shaker.y, 14, 6);
    }

    startBaking() {
      if (this.stage !== STAGES.BAKING) return false;
      this.stage = STAGES.BAKING;
      this.bakingTime = 0.001; // > 0 marks active baking
      return true;
    }

    step(dt) {
      const clampedDt = Math.min(0.05, Math.max(0, dt));

      // Elastic dough spring-back
      this.doughSquashX += (1 - this.doughSquashX) * Math.min(1, clampedDt * 12);
      this.doughSquashY += (1 - this.doughSquashY) * Math.min(1, clampedDt * 12);
      this.shaker.tilt += (0 - this.shaker.tilt) * Math.min(1, clampedDt * 8);

      // Topping pop-in animation
      for (let i = 0; i < this.toppings.length; i++) {
        const t = this.toppings[i];
        if (t.scale < 1) {
          t.scale = Math.min(1, t.scale + clampedDt * 7);
        }
      }

      // Falling cheese particles
      for (let i = this.fallingCheese.length - 1; i >= 0; i--) {
        const p = this.fallingCheese[i];
        p.x += p.vx * clampedDt;
        p.y += p.vy * clampedDt;
        p.vy += 240 * clampedDt;
        p.rot += 4 * clampedDt;
        if (p.y >= p.targetY) {
          if (Math.hypot(p.x - CX, p.y - CY) <= 114) {
            if (this.settledCheese.length >= 220) {
              this.settledCheese.shift();
            }
            this.settledCheese.push({
              x: p.x,
              y: p.y,
              rot: p.rot,
              len: p.len,
            });
          }
          this.fallingCheese.splice(i, 1);
        }
      }

      // Baking sequence driven strictly by dt (zero fragile setTimeout!)
      if (this.stage === STAGES.BAKING && this.bakingTime > 0) {
        this.bakingTime += clampedDt;
        const t = Math.min(1, this.bakingTime / this.bakingDuration);
        if (t < 0.25) {
          this.pizzaSlide = t / 0.25;
          this.ovenDoorOpen = 1 - t / 0.25;
        } else if (t < 0.75) {
          this.pizzaSlide = 1;
          this.ovenDoorOpen = 0;
        } else {
          const out = (t - 0.75) / 0.25;
          this.pizzaSlide = 1 - out;
          this.ovenDoorOpen = out;
        }

        if (this.bakingTime >= this.bakingDuration) {
          this.pizzaSlide = 0;
          this.ovenDoorOpen = 1;
          this.stage = STAGES.FINISHED;
          this._spawnSparkles();
          return "baked";
        }
      }

      // Update celebration sparkles
      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const s = this.sparkles[i];
        s.x += s.vx * clampedDt;
        s.y += s.vy * clampedDt;
        s.vy += 120 * clampedDt;
        s.life -= clampedDt;
        if (s.life <= 0) {
          this.sparkles.splice(i, 1);
        }
      }

      return null;
    }

    _spawnSparkles() {
      const colors = ["#f2b830", "#e85d44", "#2b9e8f", "#38bdf8", "#a855f7"];
      this.sparkles = [];
      for (let i = 0; i < 32; i++) {
        const angle = (Math.PI * 2 * i) / 32 + Math.random() * 0.2;
        const speed = 70 + Math.random() * 110;
        this.sparkles.push({
          x: CX,
          y: CY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          r: 4 + Math.random() * 4,
          color: colors[i % colors.length],
          life: 1.4 + Math.random() * 0.6,
        });
      }
    }
  }

  return {
    WORLD_SIZE,
    CX,
    CY,
    BOARD_RADIUS,
    STAGES,
    STAGE_ORDER,
    TOPPINGS,
    PizzaStateMachine,
  };
}));
