// Cooking state machine + Playful Golden Pizza Boss Mini-Battle state
(function (root) {
  const WORLD_SIZE = 400;
  const CX = 200;
  const CY = 200;

  const STAGES = Object.freeze({
    DOUGH: "dough",
    SAUCE: "sauce",
    TOPPINGS: "toppings",
    CHEESE: "cheese",
    BAKING: "baking",
    FINISHED: "finished",
    BOSS: "boss",
    BOSS_WON: "boss_won",
  });

  const SAUCE_CELLS = [];
  for (let gx = -3; gx <= 3; gx++) {
    for (let gy = -3; gy <= 3; gy++) {
      const x = CX + gx * 34;
      const y = CY + gy * 34;
      if (Math.hypot(x - CX, y - CY) <= 108) {
        SAUCE_CELLS.push({ x, y });
      }
    }
  }

  class PizzaStateMachine {
    constructor() {
      this.level = null;
      this.resetForLevel({ id: 1, type: "cook", order: ["pepperoni"] });
    }

    resetForLevel(level) {
      this.level = level;
      this.doughProgress = 0;
      this.doughSquashX = 1;
      this.doughSquashY = 1;

      this.sauceStrokes = [];
      this.sauceCovered = new Set();
      this.sauceProgress = 0;

      this.order = Array.isArray(level.order) ? level.order : ["pepperoni"];
      this.selectedToppingId = this.order[0] || "pepperoni";
      this.toppings = []; // { id, x, y, rot, scale }

      this.shaker = { x: CX + 88, y: CY - 88, grabbed: false, tilt: 0 };
      this.fallingCheese = [];
      this.settledCheese = [];
      this.cheeseProgress = 0;

      this.bakingTime = 0;
      this.bakingDuration = 2.0;
      this.ovenDoorOpen = 1;
      this.pizzaSlide = 0;
      this.sparkles = [];

      // Boss mini-battle state
      this.bossTarget = level.targetCatches || 6;
      this.bossCatches = 0;
      this.catX = CX;
      this.catWiggle = 0;
      this.bossX = CX;
      this.bossDir = 1;
      this.bossItems = []; // { kind: 'gold' | 'puff', x, y, vy, id }
      this.bossSpawnTimer = 0.4;

      this.stage = level.type === "boss" ? STAGES.BOSS : STAGES.DOUGH;
    }

    getDoughRadius() {
      return 74 + (this.doughProgress / 100) * 70;
    }

    getSauceRadius() {
      return Math.max(54, this.getDoughRadius() - 22);
    }

    getOrderStatus() {
      const counts = {};
      for (let i = 0; i < this.toppings.length; i++) {
        const id = this.toppings[i].id;
        counts[id] = (counts[id] || 0) + 1;
      }
      return this.order.map((id) => ({
        id,
        count: counts[id] || 0,
        done: (counts[id] || 0) >= 2,
      }));
    }

    isOrderSatisfied() {
      return this.getOrderStatus().every((item) => item.done);
    }

    kneadAt(x, y, impulse = 1) {
      if (this.stage !== STAGES.DOUGH) return false;
      if (Math.hypot(x - CX, y - CY) > this.getDoughRadius() + 28) return false;

      this.doughProgress = Math.min(100, this.doughProgress + 8 * impulse);
      if (Math.abs(x - CX) > Math.abs(y - CY)) {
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
      if (dist > maxR + 16) return false;

      let sx = x;
      let sy = y;
      if (dist > maxR - 8) {
        const a = Math.atan2(y - CY, x - CX);
        sx = CX + Math.cos(a) * (maxR - 8);
        sy = CY + Math.sin(a) * (maxR - 8);
      }

      const last = this.sauceStrokes[this.sauceStrokes.length - 1];
      if (!last || Math.hypot(sx - last.x, sy - last.y) >= 8) {
        this.sauceStrokes.push({ x: sx, y: sy, r: 27 });
        if (this.sauceStrokes.length > 240) this.sauceStrokes.shift();
      }

      for (let i = 0; i < SAUCE_CELLS.length; i++) {
        if (this.sauceCovered.has(i)) continue;
        const c = SAUCE_CELLS[i];
        if (Math.hypot(sx - c.x, sy - c.y) <= 34) {
          this.sauceCovered.add(i);
        }
      }

      const targetCount = Math.max(1, Math.floor(SAUCE_CELLS.length * 0.72));
      this.sauceProgress = Math.min(100, (this.sauceCovered.size / targetCount) * 100);

      if (this.sauceProgress >= 100) {
        this.sauceProgress = 100;
        this.stage = STAGES.TOPPINGS;
        return "stage-complete";
      }
      return true;
    }

    selectTopping(id) {
      this.selectedToppingId = id;
      return true;
    }

    placeToppingAt(x, y, id = this.selectedToppingId) {
      if (this.stage !== STAGES.TOPPINGS) return false;
      const maxR = this.getSauceRadius() - 8;
      let tx = x;
      let ty = y;
      const dist = Math.hypot(x - CX, y - CY);
      if (dist > maxR + 30) return false;
      if (dist > maxR) {
        const a = Math.atan2(y - CY, x - CX);
        tx = CX + Math.cos(a) * maxR;
        ty = CY + Math.sin(a) * maxR;
      }
      if (this.toppings.length >= 64) this.toppings.shift();
      this.toppings.push({
        id,
        x: tx,
        y: ty,
        rot: (Math.random() - 0.5) * 1.6,
        scale: 0.12,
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

      if (Math.hypot(this.shaker.x - CX, this.shaker.y - CY) <= 140 && speed >= 3) {
        const count = Math.min(5, Math.max(2, Math.floor(speed / 5)));
        for (let i = 0; i < count; i++) {
          const dropX = this.shaker.x + (Math.random() - 0.5) * 34;
          const dropY = this.shaker.y + 18 + Math.random() * 10;
          const landDist = Math.hypot(dropX - CX, (dropY + 26) - CY);
          const clampedX = landDist > 108 ? CX + ((dropX - CX) / landDist) * 104 : dropX;
          const targetY = Math.min(CY + 104, Math.max(CY - 104, dropY + 22 + Math.random() * 24));
          this.fallingCheese.push({
            x: clampedX,
            y: dropY,
            vx: (Math.random() - 0.5) * 26,
            vy: 85 + Math.random() * 65,
            rot: Math.random() * Math.PI,
            len: 8 + Math.random() * 5,
            targetY,
          });
        }
        this.cheeseProgress = Math.min(100, this.cheeseProgress + 3.6);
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
      if (this.stage !== STAGES.CHEESE) return false;
      this.shaker.x = Math.max(40, Math.min(WORLD_SIZE - 40, x));
      this.shaker.y = Math.max(40, Math.min(WORLD_SIZE - 40, y - 24));
      return this.moveShaker(this.shaker.x, this.shaker.y, 15, 6);
    }

    startBaking() {
      if (this.stage !== STAGES.BAKING) return false;
      this.bakingTime = 0.001;
      return true;
    }

    // Boss Mini-Battle controls (move Cat Chef or tap golden item / puff cloud)
    setCatTargetX(x) {
      if (this.stage !== STAGES.BOSS) return;
      this.catX = Math.max(54, Math.min(WORLD_SIZE - 54, x));
    }

    tapBossCanvas(x, y) {
      if (this.stage !== STAGES.BOSS) return null;
      this.setCatTargetX(x);
      // Tapping a golden item directly catches it immediately (super forgiving for 5-year-olds!)
      for (let i = this.bossItems.length - 1; i >= 0; i--) {
        const item = this.bossItems[i];
        if (Math.hypot(item.x - x, item.y - y) <= 44) {
          this.bossItems.splice(i, 1);
          if (item.kind === "gold") {
            this.bossCatches++;
            this._spawnMiniBurst(item.x, item.y, "#facc15");
            if (this.bossCatches >= this.bossTarget) {
              this.stage = STAGES.BOSS_WON;
              this._spawnSparkles();
              return "boss-won";
            }
            return "boss-catch";
          } else {
            this._spawnMiniBurst(item.x, item.y, "#cbd5e1");
            return "boss-puff-clear";
          }
        }
      }
      return null;
    }

    step(dt) {
      const clampedDt = Math.min(0.05, Math.max(0, dt));

      this.doughSquashX += (1 - this.doughSquashX) * Math.min(1, clampedDt * 12);
      this.doughSquashY += (1 - this.doughSquashY) * Math.min(1, clampedDt * 12);
      this.shaker.tilt += (0 - this.shaker.tilt) * Math.min(1, clampedDt * 8);

      for (let i = 0; i < this.toppings.length; i++) {
        if (this.toppings[i].scale < 1) {
          this.toppings[i].scale = Math.min(1, this.toppings[i].scale + clampedDt * 7);
        }
      }

      for (let i = this.fallingCheese.length - 1; i >= 0; i--) {
        const p = this.fallingCheese[i];
        p.x += p.vx * clampedDt;
        p.y += p.vy * clampedDt;
        p.vy += 240 * clampedDt;
        p.rot += 4 * clampedDt;
        if (p.y >= p.targetY) {
          if (Math.hypot(p.x - CX, p.y - CY) <= 112) {
            if (this.settledCheese.length >= 220) this.settledCheese.shift();
            this.settledCheese.push({ x: p.x, y: p.y, rot: p.rot, len: p.len });
          }
          this.fallingCheese.splice(i, 1);
        }
      }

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

      // Boss mini-battle update
      if (this.stage === STAGES.BOSS) {
        if (this.catWiggle > 0) this.catWiggle = Math.max(0, this.catWiggle - clampedDt);
        this.bossX += this.bossDir * 90 * clampedDt;
        if (this.bossX > WORLD_SIZE - 65) { this.bossX = WORLD_SIZE - 65; this.bossDir = -1; }
        if (this.bossX < 65) { this.bossX = 65; this.bossDir = 1; }

        this.bossSpawnTimer -= clampedDt;
        if (this.bossSpawnTimer <= 0) {
          this.bossSpawnTimer = 0.85;
          const isPuff = Math.random() < 0.28;
          this.bossItems.push({
            kind: isPuff ? "puff" : "gold",
            x: this.bossX,
            y: 96,
            vy: isPuff ? 105 : 120,
          });
        }

        for (let i = this.bossItems.length - 1; i >= 0; i--) {
          const item = this.bossItems[i];
          item.y += item.vy * clampedDt;
          // Catch with Cat Chef's golden peel at y=318
          if (item.y >= 292 && item.y <= 346 && Math.abs(item.x - this.catX) <= 56) {
            this.bossItems.splice(i, 1);
            if (item.kind === "gold") {
              this.bossCatches++;
              this._spawnMiniBurst(item.x, 310, "#facc15");
              if (this.bossCatches >= this.bossTarget) {
                this.stage = STAGES.BOSS_WON;
                this._spawnSparkles();
                return "boss-won";
              }
              return "boss-catch";
            } else {
              this.catWiggle = 0.4;
              this._spawnMiniBurst(item.x, 310, "#cbd5e1");
              return "boss-wiggle";
            }
          } else if (item.y > WORLD_SIZE + 30) {
            this.bossItems.splice(i, 1);
          }
        }
      }

      for (let i = this.sparkles.length - 1; i >= 0; i--) {
        const s = this.sparkles[i];
        s.x += s.vx * clampedDt;
        s.y += s.vy * clampedDt;
        s.vy += 120 * clampedDt;
        s.life -= clampedDt;
        if (s.life <= 0) this.sparkles.splice(i, 1);
      }

      return null;
    }

    _spawnMiniBurst(x, y, color) {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        this.sparkles.push({
          x, y,
          vx: Math.cos(a) * 65,
          vy: Math.sin(a) * 65 - 20,
          r: 4,
          color,
          life: 0.45,
        });
      }
    }

    _spawnSparkles() {
      const colors = ["#f2b830", "#e85d44", "#2b9e8f", "#38bdf8", "#a855f7"];
      for (let i = 0; i < 32; i++) {
        const angle = (Math.PI * 2 * i) / 32 + Math.random() * 0.2;
        const speed = 70 + Math.random() * 110;
        this.sparkles.push({
          x: CX, y: CY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 40,
          r: 4 + Math.random() * 4,
          color: colors[i % colors.length],
          life: 1.4 + Math.random() * 0.6,
        });
      }
    }
  }

  root.PizzaCore = {
    WORLD_SIZE,
    CX,
    CY,
    STAGES,
    PizzaStateMachine,
  };
}(typeof self !== "undefined" ? self : this));
