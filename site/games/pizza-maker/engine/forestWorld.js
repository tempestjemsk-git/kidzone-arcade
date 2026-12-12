// Interactive 2.5D Navigable Forest World with Camera Tracking, Walking Cat, 30 Cottages & Foliage
(function (root) {
  class ForestWorld {
    constructor(canvas, homes, onEnterHome, onAmbientTap) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.homes = homes;
      this.onEnterHome = onEnterHome;
      this.onAmbientTap = onAmbientTap;

      this.worldWidth = 420;
      this.stepY = 128;
      this.worldHeight = homes.length * this.stepY + 260;

      // Winding forest trail waypoints & 2.5D house positions
      this.nodes = homes.map((h, i) => {
        const t = i * 0.72;
        const pathX = this.worldWidth / 2 + Math.sin(t) * 86;
        const pathY = this.worldHeight - 130 - i * this.stepY;
        const side = Math.sin(t) >= 0 ? -1 : 1;
        const houseX = Math.max(76, Math.min(this.worldWidth - 76, pathX + side * 88));
        const houseY = pathY - 14;
        const doorX = houseX;
        const doorY = houseY + 26;
        return { home: h, pathX, pathY, houseX, houseY, doorX, doorY };
      });

      // Decorative depth-sorted 2.5D trees, bushes, flowers & butterflies
      this.props = [];
      for (let i = 0; i < homes.length * 3; i++) {
        const y = 90 + (i / (homes.length * 3)) * (this.worldHeight - 140);
        const side = i % 2 === 0 ? 1 : -1;
        const x = side < 0 ? 22 + ((i * 37) % 62) : this.worldWidth - 22 - ((i * 41) % 62);
        this.props.push({
          kind: i % 4 === 0 ? "flower" : "tree",
          x,
          y,
          scale: 0.8 + ((i * 19) % 35) / 100,
          swayOffset: i * 1.1,
        });
      }

      this.butterflies = Array.from({ length: 8 }, (_, i) => ({
        x: 70 + (i * 43) % 280,
        y: this.worldHeight - 180 - i * 380,
        phase: i * 1.3,
        color: i % 2 === 0 ? "#f472b6" : "#38bdf8",
      }));

      this.particles = []; // paw dust & flower petals

      // Cat state in world coordinates
      const start = this.nodes[0];
      this.cat = {
        x: start.pathX,
        y: start.pathY + 28,
        targetX: start.pathX,
        targetY: start.pathY + 28,
        facing: 1,
        walkPhase: 0,
        walking: false,
        pendingHome: null,
        dustTimer: 0,
      };

      this.cameraY = this.cat.y - 260;
      this.dpr = 1;
      this.viewW = 420;
      this.viewH = 540;
      this._ro = null;
      this._dragStartY = null;
      this._dragMoved = false;
      this._manualScroll = false;

      this._bindEvents();
      this.resize();
    }

    _bindEvents() {
      if (typeof ResizeObserver !== "undefined") {
        this._ro = new ResizeObserver(() => this.resize());
        this._ro.observe(this.canvas);
      }
      this._onResize = () => this.resize();
      window.addEventListener("resize", this._onResize);

      this._onDown = (e) => {
        e.preventDefault();
        this._dragStartY = e.clientY;
        this._dragMoved = false;
        this._lastClientY = e.clientY;
        if (this.canvas.setPointerCapture) {
          try { this.canvas.setPointerCapture(e.pointerId); } catch {}
        }
      };

      this._onMove = (e) => {
        if (this._dragStartY === null) return;
        const dy = e.clientY - this._lastClientY;
        this._lastClientY = e.clientY;
        if (Math.abs(e.clientY - this._dragStartY) > 10) {
          this._dragMoved = true;
          this._manualScroll = true;
          this.cameraY = this._clampCam(this.cameraY - dy * (this.worldWidth / this.viewW));
        }
      };

      this._onUp = (e) => {
        if (this._dragStartY === null) return;
        const wasDrag = this._dragMoved;
        this._dragStartY = null;
        this._dragMoved = false;
        if (!wasDrag) {
          this._handleTap(e.clientX, e.clientY);
        }
      };

      this._onWheel = (e) => {
        e.preventDefault();
        this._manualScroll = true;
        this.cameraY = this._clampCam(this.cameraY + e.deltaY * 0.65);
      };

      this.canvas.addEventListener("pointerdown", this._onDown);
      this.canvas.addEventListener("pointermove", this._onMove);
      this.canvas.addEventListener("pointerup", this._onUp);
      this.canvas.addEventListener("pointercancel", this._onUp);
      this.canvas.addEventListener("wheel", this._onWheel, { passive: false });
    }

    resize() {
      const rect = this.canvas.getBoundingClientRect();
      this.viewW = Math.max(240, rect.width || 360);
      this.viewH = Math.max(280, rect.height || 520);
      this.dpr = Math.min(2.5, window.devicePixelRatio || 1);
      const pw = Math.round(this.viewW * this.dpr);
      const ph = Math.round(this.viewH * this.dpr);
      if (this.canvas.width !== pw || this.canvas.height !== ph) {
        this.canvas.width = pw;
        this.canvas.height = ph;
      }
      this.cameraY = this._clampCam(this.cameraY);
    }

    _getScale() {
      return this.viewW / this.worldWidth;
    }

    _getVisibleWorldH() {
      return this.viewH / this._getScale();
    }

    _clampCam(y) {
      const maxY = Math.max(0, this.worldHeight - this._getVisibleWorldH());
      return Math.max(0, Math.min(maxY, y));
    }

    focusOnCurrentHome(save, isUnlockedFn) {
      const targetNode =
        this.nodes.find((n) => isUnlockedFn(save, n.home.id) && !save.completedHomes.includes(n.home.id)) ||
        this.nodes[0];
      this.cat.x = targetNode.pathX;
      this.cat.y = targetNode.pathY + 26;
      this.cat.targetX = this.cat.x;
      this.cat.targetY = this.cat.y;
      this.cat.walking = false;
      this.cat.pendingHome = null;
      this._manualScroll = false;
      this.cameraY = this._clampCam(this.cat.y - this._getVisibleWorldH() * 0.62);
    }

    _handleTap(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const scale = this._getScale();
      const wx = (clientX - rect.left) / scale;
      const wy = (clientY - rect.top) / scale + this.cameraY;

      this._manualScroll = false;

      // Check if player tapped an animal cottage
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (Math.hypot(wx - n.houseX, wy - n.houseY) <= 52) {
          const unlocked = this._isUnlocked ? this._isUnlocked(n.home.id) : n.home.id === 1;
          if (unlocked) {
            this.cat.targetX = n.doorX;
            this.cat.targetY = n.doorY + 14;
            this.cat.walking = true;
            this.cat.pendingHome = n.home;
            this._spawnPetals(n.houseX, n.houseY, "#fde047");
            if (this.onAmbientTap) this.onAmbientTap("house");
            return;
          } else {
            this._spawnPetals(n.houseX, n.houseY, "#cbd5e1");
            if (this.onAmbientTap) this.onAmbientTap("locked");
            return;
          }
        }
      }

      // Check if player tapped a flower/tree for fun interactive petals!
      for (let i = 0; i < this.props.length; i++) {
        const p = this.props[i];
        if (Math.hypot(wx - p.x, wy - p.y) <= 28) {
          this._spawnPetals(p.x, p.y, p.kind === "flower" ? "#f472b6" : "#4ade80");
          if (this.onAmbientTap) this.onAmbientTap("flora");
        }
      }

      // Walk the cat to the tapped forest destination!
      this.cat.targetX = Math.max(40, Math.min(this.worldWidth - 40, wx));
      this.cat.targetY = Math.max(80, Math.min(this.worldHeight - 40, wy));
      this.cat.walking = true;
      this.cat.pendingHome = null;
      this._spawnPetals(this.cat.targetX, this.cat.targetY, "#fef08a");
      if (this.onAmbientTap) this.onAmbientTap("walk");
    }

    _spawnPetals(x, y, color) {
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI * 2 * i) / 6;
        this.particles.push({
          x, y,
          vx: Math.cos(a) * 35,
          vy: Math.sin(a) * 35 - 18,
          r: 4,
          color,
          life: 0.55,
        });
      }
    }

    step(dt, save, isUnlockedFn) {
      this._save = save;
      this._isUnlocked = (id) => isUnlockedFn(save, id);
      const cdt = Math.min(0.05, Math.max(0, dt));

      // Move Cat toward destination with animated stride & paw dust
      if (this.cat.walking) {
        const dx = this.cat.targetX - this.cat.x;
        const dy = this.cat.targetY - this.cat.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 6) {
          this.cat.x = this.cat.targetX;
          this.cat.y = this.cat.targetY;
          this.cat.walking = false;
          if (this.cat.pendingHome) {
            const h = this.cat.pendingHome;
            this.cat.pendingHome = null;
            if (this.onEnterHome) this.onEnterHome(h);
          }
        } else {
          const speed = 175;
          const move = Math.min(dist, speed * cdt);
          this.cat.x += (dx / dist) * move;
          this.cat.y += (dy / dist) * move;
          if (Math.abs(dx) > 2) this.cat.facing = dx >= 0 ? 1 : -1;
          this.cat.walkPhase += cdt * 14;
          this.cat.dustTimer -= cdt;
          if (this.cat.dustTimer <= 0) {
            this.cat.dustTimer = 0.14;
            this.particles.push({
              x: this.cat.x, y: this.cat.y + 12,
              vx: (Math.random() - 0.5) * 14, vy: -10,
              r: 4, color: "rgba(217, 179, 130, 0.7)", life: 0.35,
            });
          }
        }
      }

      // Smooth camera tracking on Cat
      if (!this._manualScroll) {
        const desiredCam = this._clampCam(this.cat.y - this._getVisibleWorldH() * 0.6);
        this.cameraY += (desiredCam - this.cameraY) * Math.min(1, cdt * 6);
      }

      // Update butterflies & particles
      for (let i = 0; i < this.butterflies.length; i++) {
        const b = this.butterflies[i];
        b.phase += cdt * 3.5;
        b.x += Math.cos(b.phase * 0.7) * 18 * cdt;
        b.y += Math.sin(b.phase) * 12 * cdt;
      }

      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * cdt;
        p.y += p.vy * cdt;
        p.life -= cdt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
    }

    render(timeSec, save, isUnlockedFn) {
      const ctx = this.ctx;
      const scale = this._getScale() * this.dpr;
      const visH = this._getVisibleWorldH();

      ctx.save();
      ctx.scale(scale, scale);
      ctx.clearRect(0, 0, this.worldWidth, visH);

      // Sunlit forest meadow ground
      const bg = ctx.createLinearGradient(0, 0, 0, visH);
      bg.addColorStop(0, "#bbf7d0");
      bg.addColorStop(1, "#86efac");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, this.worldWidth, visH);

      ctx.translate(0, -this.cameraY);

      // Winding dirt trail with soft grass border
      this._drawTrail(ctx);

      // Collect visible 2.5D entities for painter's-order depth sorting (by Y!)
      const minY = this.cameraY - 110;
      const maxY = this.cameraY + visH + 110;
      const drawables = [];

      for (let i = 0; i < this.props.length; i++) {
        const p = this.props[i];
        if (p.y >= minY && p.y <= maxY) {
          drawables.push({ y: p.y, draw: () => this._drawProp(ctx, p, timeSec) });
        }
      }

      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (n.houseY >= minY && n.houseY <= maxY) {
          const unlocked = isUnlockedFn(save, n.home.id);
          const done = save.completedHomes.includes(n.home.id);
          drawables.push({
            y: n.houseY + 26,
            draw: () => this._drawCottage25D(ctx, n, unlocked, done, save, timeSec),
          });
        }
      }

      drawables.push({
        y: this.cat.y + 12,
        draw: () => this._drawWalkingCat(ctx, save, timeSec),
      });

      drawables.sort((a, b) => a.y - b.y);
      for (let i = 0; i < drawables.length; i++) {
        drawables[i].draw();
      }

      // Butterflies & particles on top
      for (let i = 0; i < this.butterflies.length; i++) {
        const b = this.butterflies[i];
        if (b.y >= minY && b.y <= maxY) {
          const wing = Math.abs(Math.sin(b.phase * 4)) * 6 + 2;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.ellipse(b.x - 4, b.y, wing, 4, -0.3, 0, Math.PI * 2);
          ctx.ellipse(b.x + 4, b.y, wing, 4, 0.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (let i = 0; i < this.particles.length; i++) {
        const p = this.particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life * 1.8);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore();
    }

    _drawTrail(ctx) {
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Outer grass-shadow path edge
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 62;
      ctx.beginPath();
      ctx.moveTo(this.nodes[0].pathX, this.worldHeight);
      for (let i = 0; i < this.nodes.length; i++) {
        ctx.lineTo(this.nodes[i].pathX, this.nodes[i].pathY);
      }
      ctx.stroke();

      // Warm sunlit dirt path
      ctx.strokeStyle = "#fde68a";
      ctx.lineWidth = 46;
      ctx.stroke();

      // Stepping stones along trail
      ctx.fillStyle = "#f5d08a";
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        ctx.beginPath();
        ctx.ellipse(n.pathX, n.pathY + 20, 12, 7, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawProp(ctx, p, timeSec) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(p.scale, p.scale);
      const sway = Math.sin(timeSec * 1.8 + p.swayOffset) * 2.5;

      if (p.kind === "tree") {
        // Ground drop shadow
        ctx.fillStyle = "rgba(22, 101, 52, 0.22)";
        ctx.beginPath();
        ctx.ellipse(6, 12, 26, 10, 0, 0, Math.PI * 2);
        ctx.fill();
        // 2.5D trunk
        ctx.fillStyle = "#78350f";
        ctx.beginPath();
        ctx.roundRect(-7, -14, 14, 28, 4);
        ctx.fill();
        // Layered 2.5D canopy
        ctx.fillStyle = "#15803d";
        ctx.beginPath();
        ctx.arc(sway * 0.5, -26, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#22c55e";
        ctx.beginPath();
        ctx.arc(-6 + sway, -34, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#4ade80";
        ctx.beginPath();
        ctx.arc(8 + sway, -38, 13, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = "#16a34a";
        ctx.fillRect(-1.5, -6, 3, 10);
        ctx.fillStyle = "#f472b6";
        ctx.beginPath();
        ctx.arc(sway * 0.4, -8, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fde047";
        ctx.beginPath();
        ctx.arc(sway * 0.4, -8, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawCottage25D(ctx, n, unlocked, done, save, timeSec) {
      const x = n.houseX;
      const y = n.houseY;
      ctx.save();
      ctx.translate(x, y);
      if (!unlocked) ctx.globalAlpha = 0.55;

      // Ground drop shadow
      ctx.fillStyle = "rgba(22, 101, 52, 0.26)";
      ctx.beginPath();
      ctx.ellipse(4, 30, 44, 14, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2.5D extruded side wall (depth)
      ctx.fillStyle = "#e2ccb0";
      ctx.beginPath();
      ctx.moveTo(26, -8); ctx.lineTo(38, -2); ctx.lineTo(38, 26); ctx.lineTo(26, 28); ctx.closePath();
      ctx.fill();

      // Front cottage wall
      ctx.fillStyle = "#fff8eb";
      ctx.strokeStyle = "#d4b592";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-30, -8, 56, 36, 6);
      ctx.fill();
      ctx.stroke();

      // Arched wooden door (glows warm gold when unlocked!)
      ctx.fillStyle = unlocked ? "#b45309" : "#78716c";
      ctx.beginPath();
      ctx.roundRect(-10, 6, 18, 22, [9, 9, 0, 0]);
      ctx.fill();
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.arc(4, 18, 2, 0, Math.PI * 2);
      ctx.fill();

      // Glowing round window
      ctx.fillStyle = unlocked ? "#fef08a" : "#cbd5e1";
      ctx.beginPath();
      ctx.arc(-19, 10, 6, 0, Math.PI * 2);
      ctx.fill();

      // 2.5D Pitched Roof
      ctx.fillStyle = n.home.animal.roof || "#e85d44";
      ctx.beginPath();
      ctx.moveTo(-36, -6); ctx.lineTo(-2, -36); ctx.lineTo(34, -6); ctx.closePath();
      ctx.fill();
      // Roof depth slant
      ctx.fillStyle = "rgba(0,0,0,0.16)";
      ctx.beginPath();
      ctx.moveTo(-2, -36); ctx.lineTo(34, -6); ctx.lineTo(42, -2); ctx.lineTo(6, -32); ctx.closePath();
      ctx.fill();

      // Pulsing highlight ring on active next house
      if (unlocked && !done) {
        const pulse = 1 + Math.sin(timeSec * 5) * 0.08;
        ctx.strokeStyle = "#f59e0b";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(0, 30, 38 * pulse, 12 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Resident emoji + house number badge + medal/lock/bear indicator
      ctx.font = "24px system-ui";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n.home.animal.emoji, -2, -46 + Math.sin(timeSec * 3 + n.home.id) * 2);

      // Small number pill
      ctx.fillStyle = done ? "#22c55e" : unlocked ? "#f59e0b" : "#64748b";
      ctx.beginPath();
      ctx.roundRect(14, -42, 24, 18, 9);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px system-ui";
      ctx.fillText(done ? "🏅" : String(n.home.id), 26, -33);

      if (n.home.hasBearAmbush && !save.clearedAmbushes.includes(n.home.id)) {
        ctx.font = "18px system-ui";
        ctx.fillText("🐻", -26, -36);
      }

      ctx.restore();
    }

    _drawWalkingCat(ctx, save, timeSec) {
      const c = this.cat;
      const bob = c.walking ? Math.abs(Math.sin(c.walkPhase)) * 6 : Math.sin(timeSec * 3) * 1.5;
      const legSwing = c.walking ? Math.sin(c.walkPhase) * 6 : 0;

      ctx.save();
      ctx.translate(c.x, c.y);

      // Ground shadow
      ctx.fillStyle = "rgba(0, 0, 0, 0.22)";
      ctx.beginPath();
      ctx.ellipse(0, 14, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(0, -bob);
      ctx.scale(c.facing, 1);

      // Animated swaying tail
      ctx.strokeStyle = "#d97706";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-12, 2);
      ctx.quadraticCurveTo(-24, -8 + Math.sin(timeSec * 6) * 4, -18, -16);
      ctx.stroke();

      // Animated walking paws
      ctx.fillStyle = "#f59e0b";
      ctx.beginPath();
      ctx.ellipse(-6 + legSwing, 10, 5, 6, 0, 0, Math.PI * 2);
      ctx.ellipse(6 - legSwing, 10, 5, 6, 0, 0, Math.PI * 2);
      ctx.fill();

      // Body + Head
      ctx.beginPath();
      ctx.ellipse(0, 2, 14, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(-13, -10); ctx.lineTo(-9, -24); ctx.lineTo(-1, -14); ctx.closePath();
      ctx.moveTo(13, -10); ctx.lineTo(9, -24); ctx.lineTo(1, -14); ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -10, 14, 0, Math.PI * 2);
      ctx.fill();

      // Eyes & pink nose
      ctx.fillStyle = "#0f172a";
      ctx.beginPath();
      ctx.arc(-4, -11, 2, 0, Math.PI * 2);
      ctx.arc(5, -11, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f472b6";
      ctx.beginPath();
      ctx.arc(1, -7, 2, 0, Math.PI * 2);
      ctx.fill();

      // Costume hat
      const hat = save?.costume || "none";
      if (hat === "chef") {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.roundRect(-9, -27, 18, 8, 3);
        ctx.arc(0, -30, 7, 0, Math.PI * 2);
        ctx.fill();
      } else if (hat === "crown" || hat === "star") {
        ctx.fillStyle = "#facc15";
        ctx.beginPath();
        ctx.moveTo(-9, -20); ctx.lineTo(-9, -30); ctx.lineTo(0, -25); ctx.lineTo(9, -30); ctx.lineTo(9, -20); ctx.closePath();
        ctx.fill();
      } else if (hat === "wizard") {
        ctx.fillStyle = "#7c3aed";
        ctx.beginPath();
        ctx.moveTo(-12, -20); ctx.lineTo(0, -38); ctx.lineTo(12, -20); ctx.closePath();
        ctx.fill();
      } else if (hat === "beret") {
        ctx.fillStyle = "#e11d48";
        ctx.beginPath();
        ctx.ellipse(0, -22, 12, 5, -0.15, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    destroy() {
      if (this._ro) { this._ro.disconnect(); this._ro = null; }
      window.removeEventListener("resize", this._onResize);
      this.canvas.removeEventListener("pointerdown", this._onDown);
      this.canvas.removeEventListener("pointermove", this._onMove);
      this.canvas.removeEventListener("pointerup", this._onUp);
      this.canvas.removeEventListener("pointercancel", this._onUp);
      this.canvas.removeEventListener("wheel", this._onWheel);
    }
  }

  root.ForestWorld = ForestWorld;
}(typeof self !== "undefined" ? self : this));
