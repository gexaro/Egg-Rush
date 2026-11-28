
(() => {
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");

  const $ = id => document.getElementById(id);
  const startScreen = $("startScreen");
  const endScreen = $("endScreen");

  let W = 0, H = 0, dpr = 1;
  let running = false;
  let lastTime = 0;
  let elapsed = 0;
  let spawnTimer = 0;
  let score = 0;
  let eggs = 0;
  let objects = [];
  let particles = [];

  const player = {
    lane: 1,
    x: 1,
    y: 0.82,
    bob: 0
  };

  const lanes = [-1, 0, 1];

  function resize() {
    const rect = canvas.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener("resize", resize);
  resize();

  function roadGeometry(z, lane) {
    const horizon = H * 0.29;
    const bottom = H * 1.08;
    const depth = Math.pow(z, 1.35);
    const roadWidthTop = W * 0.19;
    const roadWidthBottom = W * 0.94;
    const roadWidth = roadWidthTop +
      (roadWidthBottom - roadWidthTop) * depth;

    const center = W / 2;
    const x = center + lane * roadWidth / 3;
    const y = horizon + (bottom - horizon) * z;

    return { x, y, roadWidth, depth };
  }

  function drawBackground() {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#8ed7d1");
    sky.addColorStop(0.55, "#c4e6ad");
    sky.addColorStop(1, "#72bd78");

    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    // Sun
    ctx.fillStyle = "#fff0a6";
    ctx.beginPath();
    ctx.arc(W * 0.78, H * 0.16, W * 0.075, 0, Math.PI * 2);
    ctx.fill();

    // Distant hills
    ctx.fillStyle = "#72b98b";
    ctx.beginPath();
    ctx.moveTo(0, H * 0.36);
    ctx.quadraticCurveTo(W * 0.25, H * 0.22, W * 0.5, H * 0.36);
    ctx.quadraticCurveTo(W * 0.8, H * 0.18, W, H * 0.35);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H);
    ctx.fill();

    // Side grass
    ctx.fillStyle = "#60ae6c";
    ctx.fillRect(0, H * 0.4, W, H * 0.6);

    // Small trees
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const y = H * (0.28 + Math.floor(i / 2) * 0.075);
      const x = side === 1 ? W * (0.88 + (i % 3) * 0.08)
                           : W * (0.12 - (i % 3) * 0.08);

      ctx.font = `${Math.max(20, W * 0.08)}px Arial`;
      ctx.textAlign = "center";
      ctx.fillText("🌳", x, y);
    }
  }

  function drawRoad() {
    const horizon = H * 0.29;
    const bottom = H * 1.08;
    const topWidth = W * 0.19;
    const bottomWidth = W * 0.94;

    // Road shadow
    ctx.fillStyle = "#456b4a";
    ctx.beginPath();
    ctx.moveTo(W / 2 - topWidth / 2 - 8, horizon);
    ctx.lineTo(W / 2 + topWidth / 2 + 8, horizon);
    ctx.lineTo(W / 2 + bottomWidth / 2 + 10, bottom);
    ctx.lineTo(W / 2 - bottomWidth / 2 - 10, bottom);
    ctx.closePath();
    ctx.fill();

    // Road surface
    const road = ctx.createLinearGradient(0, horizon, 0, bottom);
    road.addColorStop(0, "#b9b49b");
    road.addColorStop(1, "#e1d6b8");

    ctx.fillStyle = road;
    ctx.beginPath();
    ctx.moveTo(W / 2 - topWidth / 2, horizon);
    ctx.lineTo(W / 2 + topWidth / 2, horizon);
    ctx.lineTo(W / 2 + bottomWidth / 2, bottom);
    ctx.lineTo(W / 2 - bottomWidth / 2, bottom);
    ctx.closePath();
    ctx.fill();

    // Road borders
    ctx.strokeStyle = "#fff0c7";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(W / 2 - topWidth / 2, horizon);
    ctx.lineTo(W / 2 - bottomWidth / 2, bottom);
    ctx.moveTo(W / 2 + topWidth / 2, horizon);
    ctx.lineTo(W / 2 + bottomWidth / 2, bottom);
    ctx.stroke();

    // Three lanes: perspective separators
    for (const side of [-1, 1]) {
      ctx.strokeStyle = "#ffffff88";
      ctx.lineWidth = 2;
      ctx.setLineDash([12, 13]);
      ctx.beginPath();
      ctx.moveTo(W / 2 + side * topWidth / 6, horizon);
      ctx.lineTo(W / 2 + side * bottomWidth / 6, bottom);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Moving road markings
    const offset = (elapsed * 0.55) % 0.18;

    for (let i = 0; i < 7; i++) {
      const z = (i / 7 + offset) % 1;
      const y = horizon + (bottom - horizon) * z;
      const width = 2 + z * 6;
      const lineWidth = 1 + z * 3;

      ctx.fillStyle = "#fff8dd88";
      ctx.fillRect(W / 2 - width / 2, y, width, lineWidth);
    }
  }

  function drawEgg(x, y, size) {
    ctx.save();
    ctx.translate(x, y);
    ctx.font = `${size}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#624c27";
    ctx.shadowBlur = size * 0.2;
    ctx.fillText("🥚", 0, 0);
    ctx.restore();
  }

  function drawObstacle(x, y, size) {
    ctx.save();
    ctx.translate(x, y);

    ctx.font = `${size * 1.45}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#0006";
    ctx.shadowBlur = size * 0.3;
    ctx.fillText("🪵", 0, 0);

    ctx.restore();
  }

  function spawnObject() {
    const lane = Math.floor(Math.random() * 3);
    const type = Math.random() < 0.68 ? "egg" : "obstacle";

    objects.push({
      lane,
      type,
      z: 0.03,
      collected: false
    });
  }

  function drawObjects() {
    objects.sort((a, b) => a.z - b.z);

    for (const obj of objects) {
      const pos = roadGeometry(obj.z, lanes[obj.lane]);
      const size = 13 + obj.z * W * 0.10;

      if (obj.type === "egg") {
        drawEgg(pos.x, pos.y, size);
      } else {
        drawObstacle(pos.x, pos.y, size);
      }
    }
  }

  function drawPlayer() {
    const targetX = player.lane;
    player.x += (targetX - player.x) * 0.18;

    const pos = roadGeometry(0.82, player.x);
    const bounce = Math.sin(player.bob) * 5;
    const size = Math.min(W * 0.18, 76);

    // Shadow
    ctx.fillStyle = "#24482c55";
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + 12, size * 0.46, size * 0.16, 0, 0, Math.PI * 2);
    ctx.fill();

    // Character
    ctx.save();
    ctx.translate(pos.x, pos.y + bounce);
    ctx.rotate(Math.sin(player.bob * 0.5) * 0.035);

    ctx.font = `${size}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "#173d2b55";
    ctx.shadowBlur = 12;
    ctx.fillText("🐥", 0, 0);

    ctx.restore();
  }

  function addParticles(x, y) {
    for (let i = 0; i < 8; i++) {
      particles.push({
        x, y,
        vx: (Math.random() - 0.5) * 100,
        vy: (Math.random() - 0.5) * 100,
        life: 0.5
      });
    }
  }

  function drawParticles(dt) {
    for (const p of particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;

      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = "#ffe18b";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    particles = particles.filter(p => p.life > 0);
  }

  function update(dt) {
    elapsed += dt;
    player.bob += dt * 10;

    spawnTimer -= dt;

    const interval = Math.max(0.52, 0.95 - elapsed * 0.004);

    if (spawnTimer <= 0) {
      spawnObject();
      spawnTimer = interval;
    }

    for (const obj of objects) {
      obj.z += dt * (0.36 + Math.min(elapsed * 0.003, 0.24));

      if (obj.collected || obj.z > 1.04) continue;

      if (obj.lane === player.lane && obj.z > 0.76 && obj.z < 0.91) {
        if (obj.type === "egg") {
          obj.collected = true;
          eggs++;
          score += 10;
          const p = roadGeometry(obj.z, lanes[obj.lane]);
          addParticles(p.x, p.y);
          updateHUD();
        } else {
          endGame();
          return;
        }
      }
    }

    objects = objects.filter(o => !o.collected && o.z < 1.05);
  }

  function updateHUD() {
    $("eggs").textContent = eggs;
    $("score").textContent = score;
  }

  function render(dt) {
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    drawRoad();
    drawObjects();
    drawPlayer();
    drawParticles(dt);
  }

  function loop(timestamp) {
    if (!running) return;

    const dt = Math.min((timestamp - lastTime) / 1000 || 0, 0.035);
    lastTime = timestamp;

    update(dt);
    render(dt);

    if (running) requestAnimationFrame(loop);
  }

  function startGame() {
    score = 0;
    eggs = 0;
    elapsed = 0;
    spawnTimer = 0.5;
    objects = [];
    particles = [];
    player.lane = 1;
    player.x = 1;
    player.bob = 0;

    updateHUD();

    startScreen.classList.add("hidden");
    endScreen.classList.add("hidden");
    $("hint").classList.remove("hidden");

    running = true;
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }

  function endGame() {
    if (!running) return;

    running = false;

    $("finalEggs").textContent = eggs;
    $("finalScore").textContent = score;

    $("hint").classList.add("hidden");
    endScreen.classList.remove("hidden");
  }

  function move(direction) {
    if (!running) return;
    player.lane = Math.max(0, Math.min(2, player.lane + direction));
  }

  let touchStartX = 0;
  let touchStartY = 0;

  canvas.addEventListener("touchstart", e => {
    const t = e.changedTouches[0];
    touchStartX = t.clientX;
    touchStartY = t.clientY;
  }, { passive: true });

  canvas.addEventListener("touchend", e => {
    if (!running) return;

    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartX;
    const dy = t.clientY - touchStartY;

    if (Math.abs(dx) > 22 && Math.abs(dx) > Math.abs(dy)) {
      move(dx > 0 ? 1 : -1);
    }
  }, { passive: true });

  window.addEventListener("keydown", e => {
    if (e.key === "ArrowLeft" || e.key === "a") move(-1);
    if (e.key === "ArrowRight" || e.key === "d") move(1);
  });

  $("startBtn").addEventListener("click", startGame);
  $("restartBtn").addEventListener("click", startGame);

  drawBackground();
  drawRoad();
  drawPlayer();
})();
