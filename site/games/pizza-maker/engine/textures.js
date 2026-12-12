// Procedural offscreen textures generated once at startup for fast 60fps 2.5D mobile rendering
(function (root) {
  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function createWoodTexture() {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#c88d52";
    ctx.fillRect(0, 0, 256, 256);

    // Subtle wood plank bands and organic grain fibers
    for (let y = 0; y < 256; y += 32) {
      ctx.fillStyle = y % 64 === 0 ? "rgba(120, 65, 22, 0.08)" : "rgba(255, 232, 198, 0.06)";
      ctx.fillRect(0, y, 256, 32);
      ctx.fillStyle = "rgba(85, 42, 12, 0.16)";
      ctx.fillRect(0, y, 256, 1);
    }
    for (let i = 0; i < 90; i++) {
      const y = (i * 19) % 256;
      ctx.strokeStyle = i % 2 === 0 ? "rgba(110, 56, 18, 0.12)" : "rgba(255, 238, 210, 0.09)";
      ctx.lineWidth = 1 + (i % 2);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(85, y + Math.sin(i) * 4, 170, y - Math.cos(i) * 4, 256, y);
      ctx.stroke();
    }
    return c;
  }

  function createDoughTexture(baseHex, fleckAlpha, blisterCount) {
    const c = makeCanvas(256, 256);
    const ctx = c.getContext("2d");
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, 256, 256);

    // Soft organic mottling & flour dust
    for (let i = 0; i < 240; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      const r = 2 + (i % 5);
      ctx.fillStyle = i % 3 === 0
        ? `rgba(255, 250, 240, ${fleckAlpha})`
        : `rgba(170, 115, 55, ${fleckAlpha * 0.7})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle artisanal baked blisters / leopard spotting
    for (let i = 0; i < blisterCount; i++) {
      const x = (i * 97 + 23) % 240 + 8;
      const y = (i * 61 + 41) % 240 + 8;
      const r = 2.5 + (i % 4);
      ctx.fillStyle = "rgba(105, 48, 12, 0.42)";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  let cache = null;
  function getTextures() {
    if (!cache) {
      cache = {
        wood: createWoodTexture(),
        doughRaw: createDoughTexture("#f3d9ae", 0.22, 0),
        doughPrebaked: createDoughTexture("#e8bd74", 0.16, 12),
        doughBaked: createDoughTexture("#d6963e", 0.12, 34),
      };
    }
    return cache;
  }

  root.PizzaTextures = { getTextures };
}(typeof self !== "undefined" ? self : this));
