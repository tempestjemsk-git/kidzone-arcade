// Complete Tactile Cooking + Fire Control + Chopping + Bear Ambush State Machine
(function (root) {
  const WORLD_SIZE = 400;
  const CX = 200;
  const CY = 200;

  const STAGES = Object.freeze({
    DOUGH_MIX: "dough_mix",
    DOUGH_KNEAD: "dough_knead",
    DOUGH_ROLL: "dough_roll",
    PREBAKE: "prebake",
    SAUCE: "sauce",
    TOPPINGS: "toppings",
    CHOP: "chop",
    CHEESE: "cheese",
    FINAL_BAKE: "final_bake",
    PUZZLE: "puzzle",
    REWARD: "reward",
    BEAR_AMBUSH: "bear_ambush",
    BEAR_PUZZLE: "bear_puzzle",
    BEAR_REWARD: "bear_reward",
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

  class ForestPizzaState {
    constructor() {
      this.home = null;
      this.resetForHome({ id: 1, animal: { emoji: "🐰", name: "Bunny" }, order: ["pepperoni"] }, false);
    }

    resetForHome(home, triggerBearAmbush = false) {
      this.home = home;
      this.order = Array.isArray(home.order) ? home.order : ["pepperoni"];

      // Stage 1: Mix, Knead, Roll (deliberately paced so every action feels meaningful)
      this.mixProgress = 0;
      this.mixAngle = 0;
      this.kneadProgress = 0;
      this.doughSquashX = 1;
      this.doughSquashY = 1;
      this.rollProgress = 0;
      this.pinY = CY - 40;

      // Stage 2 & 4: Fire Control (green zone 28..78)
      this.flameLevel = 42;
      this.prebakeProgress = 0;
      this.finalBakeProgress = 0;
      this.flameGreenMin = 28;
      this.flameGreenMax = 78;

      // Stage 3: Sauce, Chopping & Chopped Toppings
      this.sauceStrokes = [];
      this.sauceCovered = new Set();
      this.sauceProgress = 0;

      this.choppedSet = new Set();
      this.choppingId = null;
      this.chopCount = 0;
      this.chopTarget = 5;
      this.knifeSlash = 0; // animation timer

      this.selectedToppingId = null;
      this.toppings = []; // { id, x, y, rot, scale }

      this.shaker = { x: CX + 88, y: CY - 88, grabbed: false, tilt: 0 };
      this.fallingCheese = [];
      this.settledCheese = [];
      this.cheeseProgress = 0;

      // Rewards & sparkles
      this.puzzle = null;
      this.sparkles = [];
      this.hearts = [];

      // Bear ambush state
      this.bearTarget = 6;
      this.bearCatches = 0;
      this.catX = CX;
      this.catHop = 0;
      this.bearX = CX;
      this.bearDir = 1;
      this.bearItems = []; // { kind: 'star' | 'acorn', x, y, vy }
      this.bearSpawnTimer = 0.45;

      this.stage = triggerBearAmbush ? STAGES.BEAR_AMBUSH : STAGES.DOUGH_MIX;
    }

    getDoughRadius() {
      if (this.stage === STAGES.DOUGH_MIX) return 56 + (this.mixProgress / 100) * 18;
      if (this.stage === STAGES.DOUGH_KNEAD) return 74 + (this.kneadProgress / 100) * 14;
      if (this.stage === STAGES.DOUGH_ROLL) return 88 + (this.rollProgress / 100) * 56;
      return 144;
    }

    getSauceRadius() {
      return 122;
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
        chopped: this.choppedSet.has(id),
        done: (counts[id] || 0) >= 2,
      }));
    }

    isOrderSatisfied() {
      return this.getOrderStatus().every((item) => item.done);
    }

    mixAt(x, y, impulse = 1) {
      if (this.stage !== STAGES.DOUGH_MIX) return false;
      if (Math.hypot(x - CX, y - CY) > 135) return false;
      this.mixAngle += 0.35 * impulse;
      this.mixProgress = Math.min(100, this.mixProgress + 6.5 * impulse);
      if (this.mixProgress >= 100) {
        this.mixProgress = 100;
        this.stage = STAGES.DOUGH_KNEAD;
        return "stage-complete";
      }
      return true;
    }

    kneadAt(x, y, impulse = 1) {
      if (this.stage !== STAGES.DOUGH_KNEAD) return false;
      if (Math.hypot(x - CX, y - CY) > 125) return false;
      this.kneadProgress = Math.min(100, this.kneadProgress + 6.5 * impulse);
      if (Math.abs(x - CX) > Math.abs(y - CY)) {
        this.doughSquashX = 1.15;
        this.doughSquashY = 0.87;
      } else {
        this.doughSquashX = 0.87;
        this.doughSquashY = 1.15;
      }
      if (this.kneadProgress >= 100) {
        this.kneadProgress = 100;
        this.stage = STAGES.DOUGH_ROLL;
        return "stage-complete";
      }
      return true;
    }

    rollAt(x, y, impulse = 1) {
      if (this.stage !== STAGES.DOUGH_ROLL) return false;
      if (Math.hypot(x - CX, y - CY) > 155) return false;
      this.pinY = Math.max(CY - 95, Math.min(CY + 95, y));
      this.rollProgress = Math.min(100, this.rollProgress + 6.5 * impulse);
      this.doughSquashY = 1.07;
      this.doughSquashX = 0.95;
      if (this.rollProgress >= 100) {
        this.rollProgress = 100;
        this.flameLevel = 46;
        this.prebakeProgress = 0;
        this.stage = STAGES.PREBAKE;
        return "stage-complete";
      }
      return true;
    }

    tapFire() {
      if (this.stage !== STAGES.PREBAKE && this.stage !== STAGES.FINAL_BAKE) return false;
      this.flameLevel = Math.min(96, this.flameLevel + 18);
      return true;
    }

    isFlameInGreenZone() {
      return this.flameLevel >= this.flameGreenMin && this.flameLevel <= this.flameGreenMax;
    }

    spreadSauceAt(x, y) {
      if (this.stage !== STAGES.SAUCE) return false;
      const maxR = this.getSauceRadius();
      const dist = Math.hypot(x - CX, y - CY);
      if (dist > maxR + 18) return false;

      let sx = x;
      let sy = y;
      if (dist > maxR - 8) {
        const a = Math.atan2(y - CY, x - CX);
        sx = CX + Math.cos(a) * (maxR - 8);
        sy = CY + Math.sin(a) * (maxR - 8);
      }

      const last = this.sauceStrokes[this.sauceStrokes.length - 1];
      if (!last || Math.hypot(sx - last.x, sy - last.y) >= 8) {
        this.sauceStrokes.push({ x: sx, y: sy, r: 25 });
        if (this.sauceStrokes.length > 260) this.sauceStrokes.shift();
      }

      for (let i = 0; i < SAUCE_CELLS.length; i++) {
        if (this.sauceCovered.has(i)) continue;
        const c = SAUCE_CELLS[i];
        if (Math.hypot(sx - c.x, sy - c.y) <= 32) {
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

    // Selecting a full-size ingredient enters CHOP if not yet chopped, else selects its chopped bowl
    chooseIngredient(id) {
      if (this.stage !== STAGES.TOPPINGS && this.stage !== STAGES.CHOP) return false;
      if (!this.choppedSet.has(id)) {
        this.choppingId = id;
        this.chopCount = 0;
        this.stage = STAGES.CHOP;
        return "start-chop";
      }
      this.selectedToppingId = id;
      this.stage = STAGES.TOPPINGS;
      return "selected";
    }

    performChop() {
      if (this.stage !== STAGES.CHOP) return false;
      this.chopCount++;
      this.knifeSlash = 0.18;
      if (this.chopCount >= this.chopTarget) {
        this.choppedSet.add(this.choppingId);
        this.selectedToppingId = this.choppingId;
        this.choppingId = null;
        this.stage = STAGES.TOPPINGS;
        return "chop-done";
      }
      return true;
    }

    placeToppingAt(x, y, id = this.selectedToppingId) {
      if (this.stage !== STAGES.TOPPINGS || !id || !this.choppedSet.has(id)) return false;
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
        scale: 0.15,
      });
      return true;
    }

    proceedToCheese() {
      if (this.stage !== STAGES.TOPPINGS || this.toppings.length === 0) return false;
      this.stage = STAGES.CHEESE;
      this.shaker = { x: CX + 86, y: CY - 86, grabbed: false, tilt: 0 };
      return true;
    }

    moveShaker(x, y, dx, dy) {
      if (this.stage !== STAGES.CHEESE) return false;
      this.shaker.x = Math.max(40, Math.min(WORLD_SIZE - 40, x));
      this.shaker.y = Math.max(40, Math.min(WORLD_SIZE - 40, y));
      const speed = Math.hypot(dx, dy);
      this.shaker.tilt = Math.max(-0.55, Math.min(0.55, dx * 0.04));

      if (Math.hypot(this.shaker.x - CX, this.shaker.y - CY) <= 140 && speed >= 3) {
        const count = Math.min(4, Math.max(2, Math.floor(speed / 6)));
        for (let i = 0; i < count; i++) {
          const dropX = this.shaker.x + (Math.random() - 0.5) * 32;
          const dropY = this.shaker.y + 18 + Math.random() * 10;
          const landDist = Math.hypot(dropX - CX, (dropY + 26) - CY);
          const clampedX = landDist > 106 ? CX + ((dropX - CX) / landDist) * 102 : dropX;
          const targetY = Math.min(CY + 104, Math.max(CY - 104, dropY + 22 + Math.random() * 24));
          this.fallingCheese.push({
            x: clampedX,
            y: dropY,
            vx: (Math.random() - 0.5) * 24,
            vy: 85 + Math.random() * 65,
            rot: Math.random() * Math.PI,
            len: 8 + Math.random() * 5,
            targetY,
          });
        }
        this.cheeseProgress = Math.min(100, this.cheeseProgress + 3.2);
        if (this.cheeseProgress >= 100) {
          this.cheeseProgress = 100;
          this.flameLevel = 46;
          this.finalBakeProgress = 0;
          this.stage = STAGES.FINAL_BAKE;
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
      return this.moveShaker(this.shaker.x, this.shaker.y, 14, 6);
    }

    // Bear ambush controls
    setCatTargetX(x) {
      if (this.stage !== STAGES.BEAR_AMBUSH) return;
      this.catX = Math.max(52, Math.min(WORLD_SIZE - 52, x));
    }

    tapBearCanvas(x, y) {
      if (this.stage !== STAGES.BEAR_AMBUSH) return null;
      this.setCatTargetX(x);
      for (let i = this.bearItems.length - 1; i >= 0; i--) {
        const it = this.bearItems[i];
        if (Math.hypot(it.x - x, it.y - y) <= 44) {
          this.bearItems.splice(i, 1);
          if (it.kind === "star") {
            this.bearCatches++;
            this._spawnBurst(it.x, it.y, "#facc15");
            if (this.bearCatches >= this.bearTarget) {
              this.stage = STAGES.BEAR_PUZZLE;
              return "bear-battle-won";
            }
            return "bear-catch";
          } else {
            this._spawnBurst(it.x, it.y, "#cbd5e1");
            return "bear-dodge";
          }
        }
      }
      return null;
    }

    triggerRewardCelebration(isBear = false) {
      this.stage = isBear ? STAGES.BEAR_REWARD : STAGES.REWARD;
      this._spawnSparkles();
      if (!isBear) this._spawnHearts();
    }

    step(dt) {
      const clampedDt = Math.min(0.05, Math.max(0, dt));

      this.doughSquashX += (1 - this.doughSquashX) * Math.min(1, clampedDt * 12);
      this.doughSquashY += (1 - this.doughSquashY) * Math.min(1, clampedDt * 12);
      this.shaker.tilt += (0 - this.shaker.tilt) * Math.min(1, clampedDt * 8);
      if (this.knifeSlash > 0) this.knifeSlash = Math.max(0, this.knifeSlash - clampedDt);

      for (let i = 0; i < this.toppings.length; i++) {
        if (this.toppings[i].scale < 1) {
          this.toppings[i].scale = Math.min(1, this.toppings[i].scale + clampedDt * 7);
        }
      }

      // Falling cheese physics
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

      // Fire-control baking stages (PREBAKE & FINAL_BAKE)
      if (this.stage === STAGES.PREBAKE || this.stage === STAGES.FINAL_BAKE) {
        this.flameLevel = Math.max(6, this.flameLevel - 16 * clampedDt);
        if (this.isFlameInGreenZone()) {
          if (this.stage === STAGES.PREBAKE) {
            this.prebakeProgress = Math.min(100, this.prebakeProgress + 24 * clampedDt);
            if (this.prebakeProgress >= 100) {
              this.stage = STAGES.SAUCE;
              return "stage-complete";
            }
          } else {
            this.finalBakeProgress = Math.min(100, this.finalBakeProgress + 24 * clampedDt);
            if (this.finalBakeProgress >= 100) {
              this.stage = STAGES.PUZZLE;
              return "ready-puzzle";
            }
          }
        }
      }

      // Playful Bear Ambush update
      if (this.stage === STAGES.BEAR_AMBUSH) {
        if (this.catHop > 0) this.catHop = Math.max(0, this.catHop - clampedDt);
        this.bearX += this.bearDir * 86 * clampedDt;
        if (this.bearX > WORLD_SIZE - 64) { this.bearX = WORLD_SIZE - 64; this.bearDir = -1; }
        if (this.bearX < 64) { this.bearX = 64; this.bearDir = 1; }

        this.bearSpawnTimer -= clampedDt;
        if (this.bearSpawnTimer <= 0) {
          this.bearSpawnTimer = 0.85;
          const isAcorn = Math.random() < 0.3;
          this.bearItems.push({
            kind: isAcorn ? "acorn" : "star",
            x: this.bearX,
            y: 96,
            vy: isAcorn ? 105 : 118,
          });
        }

        for (let i = this.bearItems.length - 1; i >= 0; i--) {
          const it = this.bearItems[i];
          it.y += it.vy * clampedDt;
          if (it.y >= 295 && it.y <= 350 && Math.abs(it.x - this.catX) <= 52) {
            this.bearItems.splice(i, 1);
            if (it.kind === "star") {
              this.bearCatches++;
              this._spawnBurst(it.x, 312, "#facc15");
              if (this.bearCatches >= this.bearTarget) {
                this.stage = STAGES.BEAR_PUZZLE;
                return "bear-battle-won";
              }
              return "bear-catch";
            } else {
              this.catHop = 0.4;
              this._spawnBurst(it.x, 312, "#d97706");
              return "bear-hop";
            }
          } else if (it.y > WORLD_SIZE + 30) {
            this.bearItems.splice(i, 1);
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

      for (let i = this.hearts.length - 1; i >= 0; i--) {
        const h = this.hearts[i];
        h.y -= h.vy * clampedDt;
        h.life -= clampedDt;
        if (h.life <= 0) this.hearts.splice(i, 1);
      }

      return null;
    }

    _spawnBurst(x, y, color) {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        this.sparkles.push({ x, y, vx: Math.cos(a) * 65, vy: Math.sin(a) * 65 - 20, r: 4, color, life: 0.45 });
      }
    }

    _spawnSparkles() {
      const colors = ["#f2b830", "#e85d44", "#2b9e8f", "#38bdf8", "#a855f7"];
      for (let i = 0; i < 28; i++) {
        const a = (Math.PI * 2 * i) / 28 + Math.random() * 0.2;
        const spd = 70 + Math.random() * 100;
        this.sparkles.push({ x: CX, y: CY, vx: Math.cos(a) * spd, vy: Math.sin(a) * spd - 35, r: 4 + Math.random() * 4, color: colors[i % colors.length], life: 1.5 });
      }
    }

    _spawnHearts() {
      for (let i = 0; i < 10; i++) {
        this.hearts.push({
          x: CX + (Math.random() - 0.5) * 140,
          y: CY + 10 + Math.random() * 40,
          vy: 45 + Math.random() * 35,
          life: 1.8 + Math.random() * 0.6,
        });
      }
    }
  }

  root.ForestPizzaCore = {
    WORLD_SIZE,
    CX,
    CY,
    STAGES,
    ForestPizzaState,
  };
}(typeof self !== "undefined" ? self : this));
