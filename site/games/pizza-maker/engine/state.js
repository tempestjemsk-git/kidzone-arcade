// Complete Tactile Cooking + Slower Sauce/Cheese/Baking + 3D Slicing + 3-Wave Bear Battle State
(function (root) {
  const WORLD_SIZE = 400;
  const CX = 200;
  const CY = 200;
  // Angled side-view pizza plane center & vertical foreshortening
  const PIZZA_CY = 248;
  const PIZZA_TILT = 0.68;

  const STAGES = Object.freeze({
    DOUGH_INGREDIENTS: "dough_ingredients",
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

  const DOUGH_ITEMS = [
    { id: "flour", icon: "🌾", label: "Flour" },
    { id: "milk", icon: "🥛", label: "Milk" },
    { id: "egg", icon: "🥚", label: "Egg" },
    { id: "oil", icon: "🫒", label: "Oil" },
    { id: "salt", icon: "🧂", label: "Salt" },
  ];

  // Finer sauce coverage grid for slower, more satisfying sauce spreading
  const SAUCE_CELLS = [];
  for (let gx = -4; gx <= 4; gx++) {
    for (let gy = -4; gy <= 4; gy++) {
      const x = CX + gx * 25;
      const y = CY + gy * 25;
      if (Math.hypot(x - CX, y - CY) <= 106) {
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

      this.addedDoughItems = new Set();
      this.mixProgress = 0;
      this.mixAngle = 0;
      this.kneadProgress = 0;
      this.doughSquashX = 1;
      this.doughSquashY = 1;
      this.rollProgress = 0;
      this.pinY = CY - 30;
      this.targetPinY = CY - 30;
      this.lastRollY = null;

      // Slower, rhythmic Fire-Control (green zone 28..78)
      this.flameLevel = 46;
      this.prebakeProgress = 0;
      this.finalBakeProgress = 0;
      this.flameGreenMin = 28;
      this.flameGreenMax = 78;

      // Slower Sauce
      this.sauceStrokes = [];
      this.sauceCovered = new Set();
      this.sauceProgress = 0;

      // 3D Chopping with tumbling slices
      this.choppedSet = new Set();
      this.choppingId = null;
      this.chopCount = 0;
      this.chopTarget = 6;
      this.knifeSlash = 0;
      this.chopSlices = []; // { x, y, vx, vy, rot, vrot, landY }

      this.selectedToppingId = null;
      this.toppings = [];

      // Slower Cheese grating/shaking
      this.shaker = { x: CX + 82, y: PIZZA_CY - 82, grabbed: false, tilt: 0 };
      this.fallingCheese = [];
      this.settledCheese = [];
      this.cheeseProgress = 0;

      this.puzzle = null;
      this.sparkles = [];
      this.hearts = [];
      this.dinerHappy = 0; // pulse when player completes a stage

      // Longer, 3-Wave Challenging Bear Mini-Battle!
      this.bearTarget = 12;
      this.bearCatches = 0;
      this.bearWave = 1;
      this.catX = CX;
      this.catHop = 0;
      this.bearX = CX;
      this.bearDir = 1;
      this.bearItems = []; // { kind: 'star' | 'super' | 'acorn' | 'pinecone', x, y, vx, vy }
      this.bearSpawnTimer = 0.4;
      this.barrelWarning = null; // { x, timer }

      this.stage = triggerBearAmbush ? STAGES.BEAR_AMBUSH : STAGES.DOUGH_INGREDIENTS;
    }

    addDoughIngredient(id) {
      if (this.stage !== STAGES.DOUGH_INGREDIENTS) return false;
      if (this.addedDoughItems.has(id)) return false;
      this.addedDoughItems.add(id);
      if (this.addedDoughItems.size >= DOUGH_ITEMS.length) {
        this.dinerHappy = 1;
        this.stage = STAGES.DOUGH_MIX;
        return "stage-complete";
      }
      return true;
    }

    // Convert screen world coordinates (x, y) into pizza-plane coordinates (centered at CX, CY)
    toPizzaPlane(x, y) {
      return {
        x,
        y: CY + (y - PIZZA_CY) / PIZZA_TILT,
      };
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
      const p = this.toPizzaPlane(x, y);
      if (Math.hypot(p.x - CX, p.y - CY) > 150) return false;
      this.mixAngle += 0.35 * impulse;
      this.mixProgress = Math.min(100, this.mixProgress + 6.5 * impulse);
      if (this.mixProgress >= 100) {
        this.mixProgress = 100;
        this.dinerHappy = 1;
        this.stage = STAGES.DOUGH_KNEAD;
        return "stage-complete";
      }
      return true;
    }

    kneadAt(x, y, impulse = 1) {
      if (this.stage !== STAGES.DOUGH_KNEAD) return false;
      const p = this.toPizzaPlane(x, y);
      if (Math.hypot(p.x - CX, p.y - CY) > 140) return false;
      this.kneadProgress = Math.min(100, this.kneadProgress + 6.5 * impulse);
      if (Math.abs(p.x - CX) > Math.abs(p.y - CY)) {
        this.doughSquashX = 1.15;
        this.doughSquashY = 0.87;
      } else {
        this.doughSquashX = 0.87;
        this.doughSquashY = 1.15;
      }
      if (this.kneadProgress >= 100) {
        this.kneadProgress = 100;
        this.dinerHappy = 1;
        this.stage = STAGES.DOUGH_ROLL;
        return "stage-complete";
      }
      return true;
    }

    rollAt(x, y, isTap = false) {
      if (this.stage !== STAGES.DOUGH_ROLL) return false;
      const p = this.toPizzaPlane(x, y);
      if (Math.hypot(p.x - CX, p.y - CY) > 168) return false;
      const clampedY = Math.max(CY - 92, Math.min(CY + 92, p.y));
      this.targetPinY = clampedY;

      let deltaProgress = 0;
      if (isTap) {
        this.lastRollY = clampedY;
        deltaProgress = 2.6;
      } else {
        const travel = this.lastRollY === null ? 0 : Math.abs(clampedY - this.lastRollY);
        this.lastRollY = clampedY;
        deltaProgress = Math.min(2.8, travel * 0.085);
      }
      if (deltaProgress <= 0.1) return false;

      this.rollProgress = Math.min(100, this.rollProgress + deltaProgress);
      this.doughSquashY = 1.05;
      this.doughSquashX = 0.97;
      if (this.rollProgress >= 100) {
        this.rollProgress = 100;
        this.flameLevel = 48;
        this.prebakeProgress = 0;
        this.dinerHappy = 1;
        this.stage = STAGES.PREBAKE;
        return "stage-complete";
      }
      return true;
    }

    tapFire() {
      if (this.stage !== STAGES.PREBAKE && this.stage !== STAGES.FINAL_BAKE) return false;
      this.flameLevel = Math.min(96, this.flameLevel + 15);
      return true;
    }

    isFlameInGreenZone() {
      return this.flameLevel >= this.flameGreenMin && this.flameLevel <= this.flameGreenMax;
    }

    spreadSauceAt(x, y) {
      if (this.stage !== STAGES.SAUCE) return false;
      const p = this.toPizzaPlane(x, y);
      const maxR = this.getSauceRadius();
      const dist = Math.hypot(p.x - CX, p.y - CY);
      if (dist > maxR + 22) return false;

      let sx = p.x;
      let sy = p.y;
      if (dist > maxR - 8) {
        const a = Math.atan2(p.y - CY, p.x - CX);
        sx = CX + Math.cos(a) * (maxR - 8);
        sy = CY + Math.sin(a) * (maxR - 8);
      }

      const last = this.sauceStrokes[this.sauceStrokes.length - 1];
      if (!last || Math.hypot(sx - last.x, sy - last.y) >= 6) {
        this.sauceStrokes.push({ x: sx, y: sy, r: 20 });
        if (this.sauceStrokes.length > 380) this.sauceStrokes.shift();
      }

      for (let i = 0; i < SAUCE_CELLS.length; i++) {
        if (this.sauceCovered.has(i)) continue;
        const c = SAUCE_CELLS[i];
        if (Math.hypot(sx - c.x, sy - c.y) <= 19) {
          this.sauceCovered.add(i);
        }
      }

      // Require thorough ~96% full-pizza coverage so the player covers the whole pizza!
      const targetCount = Math.max(1, Math.floor(SAUCE_CELLS.length * 0.96));
      this.sauceProgress = Math.min(100, (this.sauceCovered.size / targetCount) * 100);
      if (this.sauceProgress >= 100) {
        this.sauceProgress = 100;
        this.dinerHappy = 1;
        this.stage = STAGES.TOPPINGS;
        return "stage-complete";
      }
      return true;
    }

    getUncoveredSauceHint() {
      if (this.sauceProgress < 75) return null;
      for (let i = 0; i < SAUCE_CELLS.length; i++) {
        if (!this.sauceCovered.has(i)) return SAUCE_CELLS[i];
      }
      return null;
    }

    chooseIngredient(id) {
      if (this.stage !== STAGES.TOPPINGS && this.stage !== STAGES.CHOP) return false;
      if (!this.choppedSet.has(id)) {
        this.choppingId = id;
        this.chopCount = 0;
        this.chopSlices = [];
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
      this.knifeSlash = 0.2;
      // Spawn 2 tumbling 3D slices per chop
      for (let k = 0; k < 2; k++) {
        this.chopSlices.push({
          x: CX - 8 + Math.random() * 14,
          y: CY + 12,
          vx: 55 + Math.random() * 55,
          vy: -75 - Math.random() * 40,
          rot: (Math.random() - 0.5) * 0.8,
          vrot: (Math.random() - 0.5) * 8,
          landY: CY + 22 + (this.chopSlices.length % 4) * 12,
        });
      }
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
      const p = this.toPizzaPlane(x, y);
      const maxR = this.getSauceRadius() - 8;
      let tx = p.x;
      let ty = p.y;
      const dist = Math.hypot(p.x - CX, p.y - CY);
      if (dist > maxR + 34) return false;
      if (dist > maxR) {
        const a = Math.atan2(p.y - CY, p.x - CX);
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
      this.shaker = { x: CX + 82, y: PIZZA_CY - 82, grabbed: false, tilt: 0 };
      return true;
    }

    moveShaker(x, y, dx, dy) {
      if (this.stage !== STAGES.CHEESE) return false;
      this.shaker.x = Math.max(40, Math.min(WORLD_SIZE - 40, x));
      this.shaker.y = Math.max(100, Math.min(WORLD_SIZE - 40, y));
      const speed = Math.hypot(dx, dy);
      this.shaker.tilt = Math.max(-0.55, Math.min(0.55, dx * 0.04));

      const p = this.toPizzaPlane(this.shaker.x, this.shaker.y + 30);
      if (Math.hypot(p.x - CX, p.y - CY) <= 150 && speed >= 3) {
        const count = Math.min(3, Math.max(1, Math.floor(speed / 7)));
        for (let i = 0; i < count; i++) {
          const dropX = p.x + (Math.random() - 0.5) * 34;
          const dropY = p.y + (Math.random() - 0.5) * 30;
          const landDist = Math.hypot(dropX - CX, dropY - CY);
          const lx = landDist > 106 ? CX + ((dropX - CX) / landDist) * 102 : dropX;
          const ly = landDist > 106 ? CY + ((dropY - CY) / landDist) * 102 : dropY;
          this.fallingCheese.push({
            x: lx,
            y: ly - 55,
            vx: (Math.random() - 0.5) * 18,
            vy: 90 + Math.random() * 55,
            rot: Math.random() * Math.PI,
            len: 8 + Math.random() * 5,
            targetY: ly,
          });
        }
        // Slower, richer cheese grating progress (~70 shakes)
        this.cheeseProgress = Math.min(100, this.cheeseProgress + 1.45);
        if (this.cheeseProgress >= 100) {
          this.cheeseProgress = 100;
          this.flameLevel = 48;
          this.finalBakeProgress = 0;
          this.dinerHappy = 1;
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
      this.shaker.y = Math.max(100, Math.min(WORLD_SIZE - 40, y - 22));
      return this.moveShaker(this.shaker.x, this.shaker.y, 12, 6);
    }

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
          if (it.kind === "star" || it.kind === "super") {
            this.bearCatches += it.kind === "super" ? 2 : 1;
            this._spawnBurst(it.x, it.y, "#facc15");
            this.bearWave = this.bearCatches >= 8 ? 3 : this.bearCatches >= 4 ? 2 : 1;
            if (this.bearCatches >= this.bearTarget) {
              this.bearCatches = this.bearTarget;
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
      this.pinY += (this.targetPinY - this.pinY) * Math.min(1, clampedDt * 14);
      this.shaker.tilt += (0 - this.shaker.tilt) * Math.min(1, clampedDt * 8);
      if (this.knifeSlash > 0) this.knifeSlash = Math.max(0, this.knifeSlash - clampedDt);
      if (this.dinerHappy > 0) this.dinerHappy = Math.max(0, this.dinerHappy - clampedDt * 1.4);

      for (let i = 0; i < this.toppings.length; i++) {
        if (this.toppings[i].scale < 1) {
          this.toppings[i].scale = Math.min(1, this.toppings[i].scale + clampedDt * 7);
        }
      }

      // 3D tumbling chop slices physics
      for (let i = 0; i < this.chopSlices.length; i++) {
        const s = this.chopSlices[i];
        if (s.y < s.landY || s.vy < 0) {
          s.x += s.vx * clampedDt;
          s.y += s.vy * clampedDt;
          s.vy += 320 * clampedDt;
          s.rot += s.vrot * clampedDt;
          if (s.y >= s.landY && s.vy > 0) {
            s.y = s.landY;
            s.vx = 0;
            s.vy = 0;
            s.vrot = 0;
          }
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
          if (this.settledCheese.length >= 260) this.settledCheese.shift();
          this.settledCheese.push({ x: p.x, y: p.targetY, rot: p.rot, len: p.len });
          this.fallingCheese.splice(i, 1);
        }
      }

      // Slower, rhythmic Fire-Control baking (~8.5s in green zone!)
      if (this.stage === STAGES.PREBAKE || this.stage === STAGES.FINAL_BAKE) {
        this.flameLevel = Math.max(6, this.flameLevel - 14 * clampedDt);
        if (this.isFlameInGreenZone()) {
          if (this.stage === STAGES.PREBAKE) {
            this.prebakeProgress = Math.min(100, this.prebakeProgress + 11.5 * clampedDt);
            if (this.prebakeProgress >= 100) {
              this.dinerHappy = 1;
              this.stage = STAGES.SAUCE;
              return "stage-complete";
            }
          } else {
            this.finalBakeProgress = Math.min(100, this.finalBakeProgress + 11.5 * clampedDt);
            if (this.finalBakeProgress >= 100) {
              this.dinerHappy = 1;
              this.stage = STAGES.PUZZLE;
              return "ready-puzzle";
            }
          }
        }
      }

      // Longer, 3-Wave Challenging Bear Mini-Battle
      if (this.stage === STAGES.BEAR_AMBUSH) {
        if (this.catHop > 0) this.catHop = Math.max(0, this.catHop - clampedDt);
        const bearSpeed = 82 + this.bearWave * 28;
        this.bearX += this.bearDir * bearSpeed * clampedDt;
        if (this.bearX > WORLD_SIZE - 60) { this.bearX = WORLD_SIZE - 60; this.bearDir = -1; }
        if (this.bearX < 60) { this.bearX = 60; this.bearDir = 1; }

        if (this.barrelWarning) {
          this.barrelWarning.timer -= clampedDt;
          if (this.barrelWarning.timer <= 0) {
            this.bearItems.push({ kind: "acorn", x: this.barrelWarning.x, y: 80, vx: 0, vy: 210 });
            this.barrelWarning = null;
          }
        }

        this.bearSpawnTimer -= clampedDt;
        if (this.bearSpawnTimer <= 0) {
          this.bearSpawnTimer = Math.max(0.55, 0.92 - this.bearWave * 0.12);
          const roll = Math.random();
          if (this.bearWave === 3 && roll < 0.2 && !this.barrelWarning) {
            this.barrelWarning = { x: this.catX, timer: 0.75 };
          } else if (this.bearWave >= 2 && roll < 0.42) {
            // Bouncing diagonal pinecone!
            this.bearItems.push({
              kind: "pinecone",
              x: this.bearX,
              y: 94,
              vx: (Math.random() < 0.5 ? -1 : 1) * 75,
              vy: 120 + this.bearWave * 10,
            });
          } else if (roll < 0.58) {
            this.bearItems.push({ kind: "acorn", x: this.bearX, y: 94, vx: 0, vy: 115 + this.bearWave * 12 });
          } else {
            const isSuper = this.bearWave === 3 && Math.random() < 0.35;
            this.bearItems.push({
              kind: isSuper ? "super" : "star",
              x: this.bearX,
              y: 94,
              vx: 0,
              vy: 115 + this.bearWave * 10,
            });
          }
        }

        for (let i = this.bearItems.length - 1; i >= 0; i--) {
          const it = this.bearItems[i];
          it.x += (it.vx || 0) * clampedDt;
          it.y += it.vy * clampedDt;
          if (it.x < 42 || it.x > WORLD_SIZE - 42) it.vx = -(it.vx || 0);

          if (it.y >= 295 && it.y <= 352 && Math.abs(it.x - this.catX) <= 50) {
            this.bearItems.splice(i, 1);
            if (it.kind === "star" || it.kind === "super") {
              this.bearCatches += it.kind === "super" ? 2 : 1;
              this._spawnBurst(it.x, 312, "#facc15");
              this.bearWave = this.bearCatches >= 8 ? 3 : this.bearCatches >= 4 ? 2 : 1;
              if (this.bearCatches >= this.bearTarget) {
                this.bearCatches = this.bearTarget;
                this.stage = STAGES.BEAR_PUZZLE;
                return "bear-battle-won";
              }
              return "bear-catch";
            } else {
              this.catHop = 0.45;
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
    PIZZA_CY,
    PIZZA_TILT,
    STAGES,
    DOUGH_ITEMS,
    ForestPizzaState,
  };
}(typeof self !== "undefined" ? self : this));
