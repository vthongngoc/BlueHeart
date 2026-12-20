(() => {
  "use strict";

  const CONFIG = {
    loopDuration: 13.0,
    autoLoop: true,
    heartScaleRatio: 0.275,
    fov: 3.7,
    cameraZ: 4.15,
    poolOffsetY: 1.24,
    desktopParticles: 5400,
    mobileParticles: 3400,
    ribbonCount: 310,
    floatCount: 150,
    burstSparkCount: 220,
    songTitle: "อะ-รัก-อะ-รัก (A-Rak-A-Rak)",
    songArtist: "Perth & Santa · Love You Teacher OST",
    musicFile: "assets/a-rak-a-rak.mp3",
    youtubeVideoId: "-OwlECihP68",
    youtubeUrl: "https://www.youtube.com/watch?v=-OwlECihP68",
    blueShades: [
      "#1e3a8a",
      "#1d4ed8",
      "#2563eb",
      "#3b82f6",
      "#60a5fa",
      "#38bdf8",
      "#93c5fd",
      "#bae6fd",
      "#e0f2fe",
      "#ffffff"
    ],
    photos: [
      { src: "assets/photos/1.png", caption: "Blue Heart · 01" }
    ]
  };

  const canvas = document.getElementById("sceneCanvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  const trailCanvas = document.createElement("canvas");
  const trailCtx = trailCanvas.getContext("2d");

  const toolbar = document.getElementById("toolbar");
  const btnBurst = document.getElementById("btnBurst");
  const btnLoop = document.getElementById("btnLoop");
  const btnSound = document.getElementById("btnSound");
  const btnPickMusic = document.getElementById("btnPickMusic");
  const btnPhoto = document.getElementById("btnPhoto");
  const musicFileInput = document.getElementById("musicFileInput");

  const musicPanel = document.getElementById("musicPanel");
  const musicTitle = document.getElementById("musicTitle");
  const musicArtist = document.getElementById("musicArtist");
  const musicClose = document.getElementById("musicClose");
  const ytWrap = document.getElementById("ytWrap");
  const ytFrame = document.getElementById("ytFrame");
  const localNotice = document.getElementById("localNotice");
  const btnPickFromNotice = document.getElementById("btnPickFromNotice");
  const btnPickFromPanel = document.getElementById("btnPickFromPanel");
  const linkYtNotice = document.getElementById("linkYtNotice");
  const linkYtFooter = document.getElementById("linkYtFooter");

  const photoModal = document.getElementById("photoModal");
  const photoBackdrop = document.getElementById("photoBackdrop");
  const photoClose = document.getElementById("photoClose");
  const photoImg = document.getElementById("photoImg");
  const photoCaption = document.getElementById("photoCaption");
  const photoPrev = document.getElementById("photoPrev");
  const photoNext = document.getElementById("photoNext");

  let viewW = window.innerWidth;
  let viewH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let centerX = viewW * 0.5;
  let centerY = viewH * 0.445;
  let heartScale = Math.min(viewW, viewH) * CONFIG.heartScaleRatio;

  let particles = [];
  let ribbons = [];
  let floatParticles = [];
  let burstSparks = [];
  let poolRipples = [];
  let sprites = [];

  let cycleTime = 0;
  let totalTime = 0;
  let lastTs = 0;
  let autoLoop = CONFIG.autoLoop;
  let manualBurstTimer = 0;
  let lastPhaseBurstTriggered = false;

  let rotX = 0.06;
  let rotY = -0.1;
  let targetRotX = 0.06;
  let targetRotY = -0.1;
  let isDragging = false;
  let dragMoved = false;
  let pointerDownX = 0;
  let pointerDownY = 0;
  let lastPointerX = 0;
  let lastPointerY = 0;
  let toolbarWakeTimer = null;

  let photoIndex = 0;

  let soundEnabled = false;
  let externalAudio = null;
  let defaultAudioChecked = false;
  let defaultAudioAvailable = false;
  let usingCustomFile = false;
  let customObjectUrl = null;
  let isYouTubeOpen = false;
  const isHttpOrigin =
    window.location.protocol === "http:" || window.location.protocol === "https:";

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function smoothstep(edge0, edge1, x) {
    const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function hexToRgb(hex) {
    const clean = hex.replace("#", "");
    const num = parseInt(clean, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function createGlowSprite(hex, coreBoost) {
    const size = 64;
    const c = document.createElement("canvas");
    c.width = size;
    c.height = size;
    const g = c.getContext("2d");
    const [r, gr, b] = hexToRgb(hex);
    const half = size * 0.5;
    const grad = g.createRadialGradient(half, half, 0, half, half, half);

    const cr = Math.min(255, Math.round(r + (255 - r) * coreBoost));
    const cg = Math.min(255, Math.round(gr + (255 - gr) * coreBoost));
    const cb = Math.min(255, Math.round(b + (255 - b) * coreBoost));

    grad.addColorStop(0.0, `rgba(${cr},${cg},${cb},1)`);
    grad.addColorStop(0.16, `rgba(${r},${gr},${b},0.92)`);
    grad.addColorStop(0.42, `rgba(${r},${gr},${b},0.34)`);
    grad.addColorStop(0.72, `rgba(${r},${gr},${b},0.08)`);
    grad.addColorStop(1.0, `rgba(${r},${gr},${b},0)`);

    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  function buildSprites() {
    sprites = CONFIG.blueShades.map((hex, i) => {
      const boost = i >= 7 ? 0.55 : i >= 5 ? 0.34 : 0.18;
      return createGlowSprite(hex, boost);
    });
  }

  function taubinField(x, y, z) {
    const a = x * x + 2.25 * y * y + z * z - 1;
    return a * a * a - x * x * z * z * z - 0.1125 * y * y * z * z * z;
  }

  function taubinGradient(x, y, z) {
    const a = x * x + 2.25 * y * y + z * z - 1;
    const a2 = a * a;
    const z2 = z * z;
    const z3 = z2 * z;
    const gx = 6 * x * a2 - 2 * x * z3;
    const gy = 13.5 * y * a2 - 0.225 * y * z3;
    const gz = 6 * z * a2 - 3 * x * x * z2 - 0.3375 * y * y * z2;
    const len = Math.hypot(gx, gy, gz) || 1;
    return [gx / len, gy / len, gz / len];
  }

  function sampleHeartParticle(index, total) {
    let x = 0;
    let y = 0;
    let z = 0;
    let f = 0;
    let tries = 0;
    const wantShell = Math.random() < 0.62;
    const wantMid = !wantShell && Math.random() < 0.72;

    while (tries < 600) {
      tries++;
      x = (Math.random() * 2 - 1) * 1.2;
      y = (Math.random() * 2 - 1) * 0.72;
      z = -1.04 + Math.random() * 2.34;
      f = taubinField(x, y, z);
      if (f > 0) continue;

      if (wantShell && f < -0.14) continue;
      if (wantMid && (f > -0.05 || f < -0.58)) continue;

      const swirlPattern =
        0.74 +
        0.26 *
          Math.sin(x * 5.2 + z * 3.8) *
          Math.cos(y * 6.4 - z * 4.5);
      if (Math.random() > swirlPattern) continue;
      break;
    }

    const [ngx, ngy, ngz] = taubinGradient(x, y, z);
    const cleft = Math.exp(-(x * x) * 14) * Math.max(0, z - 0.35);
    const hx = x * 1.04;
    const hy = -(z - cleft * 0.14) + 0.12;
    const hz = y;

    const layer = wantShell ? 0 : wantMid ? 1 : 2;
    const radiusFromCenter = Math.hypot(hx * 0.85, hy * 0.9, hz * 0.6);

    let colorIdx;
    const r = Math.random();
    if (layer === 0) {
      if (r < 0.14) colorIdx = 9;
      else if (r < 0.3) colorIdx = 8;
      else if (r < 0.5) colorIdx = 7;
      else if (r < 0.68) colorIdx = 5;
      else if (r < 0.86) colorIdx = 4;
      else colorIdx = 3;
    } else if (layer === 1) {
      if (r < 0.08) colorIdx = 7;
      else if (r < 0.28) colorIdx = 5;
      else if (r < 0.56) colorIdx = 3;
      else if (r < 0.82) colorIdx = 2;
      else colorIdx = 1;
    } else {
      if (r < 0.08) colorIdx = 6;
      else if (r < 0.36) colorIdx = 3;
      else if (r < 0.72) colorIdx = 2;
      else colorIdx = 1;
    }

    const heightNorm = clamp((1.12 - hy) / 2.25, 0, 1);
    const baseSize =
      layer === 0
        ? 0.011 + Math.pow(Math.random(), 2.2) * 0.036
        : layer === 1
        ? 0.015 + Math.random() * 0.038
        : 0.02 + Math.random() * 0.042;

    return {
      hx,
      hy,
      hz,
      x: hx,
      y: hy,
      z: hz,
      vx: 0,
      vy: 0,
      vz: 0,
      nx: ngx,
      ny: -ngz,
      nz: ngy,
      layer,
      colorIdx,
      sparkColor: r > 0.6 ? 9 : 8,
      baseSize,
      alphaBase: layer === 0 ? 0.62 + Math.random() * 0.38 : layer === 1 ? 0.48 + Math.random() * 0.38 : 0.34 + Math.random() * 0.34,
      twinklePhase: Math.random() * Math.PI * 2,
      twinkleSpeed: 1.4 + Math.random() * 3.8,
      igniteDelay: heightNorm * 0.82 + Math.random() * 0.22,
      swirlSeed: (index / total) * Math.PI * 2 + Math.random() * 2.5,
      swirlWeight: 0.55 + Math.random() * 1.15,
      radiusFromCenter
    };
  }

  function createRibbon(idx) {
    const pick = Math.random();
    const color =
      pick < 0.24
        ? "#e0f7ff"
        : pick < 0.56
        ? "#38bdf8"
        : pick < 0.82
        ? "#0ea5e9"
        : "#3b82f6";
    const angle = (idx / CONFIG.ribbonCount) * Math.PI * 2;
    return {
      x: Math.cos(angle) * (0.2 + Math.random() * 0.65),
      y: (Math.random() * 2 - 1) * 0.85,
      z: (Math.random() * 2 - 1) * 0.42,
      px: 0,
      py: 0,
      pz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: Math.random(),
      speed: 0.55 + Math.random() * 0.9,
      width: 0.9 + Math.random() * 2.1,
      mode: idx % 3,
      phase: Math.random() * Math.PI * 2,
      color,
      hasPrev: false
    };
  }

  function createFloatParticle() {
    const isPoolRise = Math.random() < 0.58;
    const x = isPoolRise
      ? (Math.random() * 2 - 1) * 0.95
      : (Math.random() * 2 - 1) * 1.9;
    const y = isPoolRise
      ? CONFIG.poolOffsetY - 0.05 + Math.random() * 0.14
      : (Math.random() * 2 - 1) * 1.45;
    const z = (Math.random() * 2 - 1) * 0.9;
    return {
      x,
      y,
      z,
      vx: (Math.random() - 0.5) * 0.12,
      vy: isPoolRise ? -(0.12 + Math.random() * 0.24) : -(0.04 + Math.random() * 0.12),
      vz: (Math.random() - 0.5) * 0.08,
      life: Math.random(),
      maxLife: 2.2 + Math.random() * 3.4,
      size: 0.008 + Math.random() * 0.022,
      colorIdx: Math.random() < 0.45 ? 7 : Math.random() < 0.8 ? 5 : 9,
      isPoolRise
    };
  }

  function createBurstSpark() {
    return {
      active: false,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0,
      maxLife: 1,
      size: 0.015,
      colorIdx: 8
    };
  }

  function initSceneData() {
    const isMobile = viewW < 700;
    const total = isMobile ? CONFIG.mobileParticles : CONFIG.desktopParticles;

    particles = new Array(total);
    for (let i = 0; i < total; i++) {
      particles[i] = sampleHeartParticle(i, total);
    }

    ribbons = new Array(isMobile ? 210 : CONFIG.ribbonCount);
    for (let i = 0; i < ribbons.length; i++) {
      ribbons[i] = createRibbon(i);
    }

    floatParticles = new Array(isMobile ? 100 : CONFIG.floatCount);
    for (let i = 0; i < floatParticles.length; i++) {
      floatParticles[i] = createFloatParticle();
    }

    burstSparks = new Array(isMobile ? 140 : CONFIG.burstSparkCount);
    for (let i = 0; i < burstSparks.length; i++) {
      burstSparks[i] = createBurstSpark();
    }

    poolRipples = [
      { p: 0.0, speed: 0.34, bright: 0.55 },
      { p: 0.33, speed: 0.34, bright: 0.55 },
      { p: 0.66, speed: 0.34, bright: 0.55 }
    ];
  }

  function spawnSparkWave(count, fromPool) {
    let spawned = 0;
    for (let i = 0; i < burstSparks.length && spawned < count; i++) {
      const s = burstSparks[i];
      if (s.active) continue;
      s.active = true;
      s.life = 0;
      s.maxLife = 1.0 + Math.random() * 1.45;
      if (fromPool) {
        const ang = Math.random() * Math.PI * 2;
        const rad = 0.05 + Math.random() * 0.65;
        s.x = Math.cos(ang) * rad;
        s.y = CONFIG.poolOffsetY - 0.04;
        s.z = Math.sin(ang) * rad * 0.5;
        s.vx = Math.cos(ang) * (0.28 + Math.random() * 0.65);
        s.vy = -(0.65 + Math.random() * 1.35);
        s.vz = Math.sin(ang) * (0.22 + Math.random() * 0.45);
      } else {
        const ang = Math.random() * Math.PI * 2;
        const rad = 0.1 + Math.random() * 0.9;
        s.x = Math.cos(ang) * rad * 0.95;
        s.y = (Math.random() * 2 - 1) * 0.85;
        s.z = (Math.random() * 2 - 1) * 0.45;
        s.vx = Math.cos(ang) * (0.35 + Math.random() * 0.7);
        s.vy = (Math.random() - 0.38) * 0.95;
        s.vz = (Math.random() - 0.5) * 0.65;
      }
      s.size = 0.011 + Math.random() * 0.025;
      s.colorIdx = Math.random() < 0.38 ? 9 : Math.random() < 0.72 ? 8 : 5;
      spawned++;
    }
  }

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    canvas.style.width = `${viewW}px`;
    canvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    trailCanvas.width = Math.round(viewW * dpr);
    trailCanvas.height = Math.round(viewH * dpr);
    trailCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    centerX = viewW * 0.5;
    centerY = viewH * (viewH < 640 ? 0.425 : 0.44);
    heartScale = Math.min(viewW * 0.31, viewH * 0.258);
  }

  function rotateAndProject(x, y, z, cosY, sinY, cosX, sinX) {
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;
    const y2 = y * cosX - z1 * sinX;
    const z2 = y * sinX + z1 * cosX;

    const denom = CONFIG.cameraZ - z2;
    const scale = CONFIG.fov / Math.max(0.85, denom);
    return {
      sx: centerX + x1 * heartScale * scale,
      sy: centerY + y2 * heartScale * scale,
      z: z2,
      s: scale
    };
  }

  function computePhaseState(t) {
    if (manualBurstTimer > 0) {
      const elapsed = 4.6 - manualBurstTimer;
      const pour =
        smoothstep(0.0, 0.55, elapsed) * (1 - smoothstep(1.3, 2.25, elapsed));
      const swirl =
        smoothstep(0.35, 1.15, elapsed) * (1 - smoothstep(2.75, 4.15, elapsed));
      const poolFlare = clamp(pour * 0.95 + swirl * 0.72, 0, 1.15);
      return {
        ignition: 1,
        pour,
        swirl,
        poolFlare,
        reassemble: smoothstep(2.65, 4.35, elapsed),
        isManual: true
      };
    }

    const ignition = smoothstep(0.0, 2.75, t);
    const pour =
      smoothstep(3.45, 4.35, t) * (1 - smoothstep(4.85, 6.25, t));
    const swirl =
      smoothstep(4.05, 4.95, t) * (1 - smoothstep(6.75, 8.25, t));
    const poolFlare = clamp(
      pour * 1.0 + swirl * 0.8 + Math.sin(totalTime * 1.9) * 0.04,
      0,
      1.2
    );
    const reassemble = smoothstep(6.55, 8.45, t);
    const settleFade = 1 - smoothstep(12.25, 13.0, t);

    return {
      ignition: autoLoop ? ignition * lerp(0.18, 1, settleFade) : Math.max(ignition, 1),
      pour,
      swirl,
      poolFlare,
      reassemble,
      isManual: false
    };
  }

  function triggerBurst(withReset) {
    manualBurstTimer = 4.6;
    spawnSparkWave(75, true);
    spawnSparkWave(60, false);
    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      const ang = Math.random() * Math.PI * 2;
      r.x = Math.cos(ang) * (0.12 + Math.random() * 0.7);
      r.y = -0.35 + Math.random() * 1.05;
      r.z = (Math.random() - 0.5) * 0.45;
      r.vx = Math.cos(ang) * 0.55;
      r.vy = 1.65 + Math.random() * 1.3;
      r.vz = (Math.random() - 0.5) * 0.5;
      r.hasPrev = false;
    }
    poolRipples.push({ p: 0.0, speed: 0.72, bright: 1.0 });
    if (poolRipples.length > 6) poolRipples.shift();
    if (withReset) playBurstChime();
  }

  function updateParticles(dt, phase) {
    const t = totalTime;
    const pulse = 1 + Math.sin(t * 2.15) * 0.018 + phase.pour * 0.028;
    const energy = Math.max(phase.pour, phase.swirl);

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const tx = p.hx * pulse;
      const ty = p.hy * pulse;
      const tz = p.hz * pulse;

      if (phase.pour > 0.01 || phase.swirl > 0.01) {
        const cx = p.x;
        const cy = p.y;
        const cz = p.z;

        const curlX =
          Math.sin(cy * 2.7 + t * 3.1 + p.swirlSeed * 0.15) *
          Math.cos(cz * 2.3 - t * 2.2);
        const curlY =
          Math.sin(cx * 2.4 - t * 2.6) *
          Math.cos(cz * 2.1 + t * 2.5);
        const curlZ =
          Math.cos(cx * 2.2 + t * 2.5) *
          Math.sin(cy * 2.6 - t * 2.1);

        const vortex1X = -cy * 1.45;
        const vortex1Y = cx * 1.15;

        const centerBias = Math.exp(-(cx * cx) * 3.4);
        const siphonY = phase.pour * (1.85 + 2.4 * centerBias) * (0.65 + p.swirlWeight * 0.35);

        const swirlForce = phase.swirl * 4.4 * p.swirlWeight;
        p.vx += (curlX * 2.1 + vortex1X * 0.85) * swirlForce * dt;
        p.vy += ((curlY * 1.9 + vortex1Y * 0.72) * swirlForce + siphonY * 2.4) * dt;
        p.vz += (curlZ * 1.85) * swirlForce * dt;

        if (p.y > CONFIG.poolOffsetY - 0.02) {
          p.y = CONFIG.poolOffsetY - 0.02;
          const kick = Math.abs(p.vy) * 0.45 + 0.55;
          p.vy = -kick * (0.85 + Math.random() * 0.65);
          p.vx += Math.sign(p.x || Math.cos(p.swirlSeed)) * (0.9 + Math.random() * 1.15);
          p.vz += (Math.random() - 0.5) * 0.7;
        }

        const pullBack = lerp(1.65, 6.2, phase.reassemble);
        p.vx += (tx - p.x) * pullBack * dt;
        p.vy += (ty - p.y) * pullBack * dt;
        p.vz += (tz - p.z) * pullBack * dt;

        const drag = Math.pow(0.24, dt);
        p.vx *= drag;
        p.vy *= drag;
        p.vz *= drag;

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      } else {
        const spring = 7.4;
        const drag = Math.pow(0.08, dt);
        p.vx = (p.vx + (tx - p.x) * spring * dt) * drag;
        p.vy = (p.vy + (ty - p.y) * spring * dt) * drag;
        p.vz = (p.vz + (tz - p.z) * spring * dt) * drag;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;

        const micro = 0.004 * (1 + energy);
        p.x += Math.sin(t * 1.4 + p.swirlSeed) * micro * dt * 12;
        p.y += Math.cos(t * 1.2 + p.twinklePhase) * micro * dt * 12;
      }
    }
  }

  function updateAndDrawRibbons(dt, phase, cosY, sinY, cosX, sinX) {
    const activeIntensity = clamp(phase.pour * 1.15 + phase.swirl * 1.25, 0, 1.35);

    const fadeAlpha = activeIntensity > 0.08 ? 0.095 : 0.22;
    trailCtx.globalCompositeOperation = "destination-out";
    trailCtx.fillStyle = `rgba(0, 0, 0, ${fadeAlpha})`;
    trailCtx.fillRect(0, 0, viewW, viewH);

    if (activeIntensity <= 0.03) {
      return;
    }

    trailCtx.globalCompositeOperation = "lighter";
    trailCtx.lineCap = "round";

    const t = totalTime;

    for (let i = 0; i < ribbons.length; i++) {
      const r = ribbons[i];
      r.px = r.x;
      r.py = r.y;
      r.pz = r.z;

      const cx = r.x;
      const cy = r.y;
      const cz = r.z;

      if (r.mode === 0 && phase.pour > 0.05) {
        r.vx += (-cx * 2.2 + Math.sin(cy * 4.2 + t * 5.2 + r.phase) * 2.6) * dt;
        r.vy += (3.8 + phase.pour * 3.4) * dt;
        r.vz += Math.cos(cx * 3.5 + t * 4.1) * 1.6 * dt;
      } else {
        const arcCenterX = r.mode === 1 ? 0.16 : -0.14;
        const arcCenterY = r.mode === 1 ? 0.15 : -0.12;
        const dx = cx - arcCenterX;
        const dy = cy - arcCenterY;
        const dir = r.mode === 1 ? 1 : -1;

        const swirlX = -dy * 3.6 * dir + Math.sin(cy * 2.9 + t * 3.7 + r.phase) * 2.7;
        const swirlY = dx * 3.2 * dir + Math.cos(cx * 2.6 - t * 3.2 + r.phase) * 2.3 + phase.pour * 2.1;
        const swirlZ = Math.sin(cx * 2.4 + cy * 2.2 + t * 2.8) * 1.75;

        r.vx += (swirlX - cx * 1.15) * 1.9 * r.speed * dt;
        r.vy += (swirlY - (cy - 0.12) * 0.95) * 1.9 * r.speed * dt;
        r.vz += (swirlZ - cz * 1.75) * 1.7 * dt;
      }

      const damping = Math.pow(0.28, dt);
      r.vx *= damping;
      r.vy *= damping;
      r.vz *= damping;

      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.z += r.vz * dt;

      if (r.y > CONFIG.poolOffsetY) {
        r.y = CONFIG.poolOffsetY - 0.02;
        r.vy = -(1.1 + Math.random() * 1.6);
        r.vx = (r.x >= 0 ? 1 : -1) * (0.9 + Math.random() * 1.45);
        if (Math.random() < 0.25) {
          r.x = (Math.random() * 2 - 1) * 0.58;
          r.y = -0.35 + Math.random() * 0.85;
          r.z = (Math.random() - 0.5) * 0.45;
          r.hasPrev = false;
        }
      }

      if (Math.hypot(r.x, r.y) > 1.72) {
        r.x = (Math.random() * 2 - 1) * 0.6;
        r.y = -0.25 + Math.random() * 0.7;
        r.z = (Math.random() - 0.5) * 0.45;
        r.hasPrev = false;
      }

      if (r.hasPrev) {
        const p0 = rotateAndProject(r.px, r.py, r.pz, cosY, sinY, cosX, sinX);
        const p1 = rotateAndProject(r.x, r.y, r.z, cosY, sinY, cosX, sinX);
        const dist = Math.hypot(p1.sx - p0.sx, p1.sy - p0.sy);

        if (dist > 0.3 && dist < heartScale * 0.48) {
          trailCtx.strokeStyle = r.color;
          trailCtx.globalAlpha = clamp(0.18 + activeIntensity * 0.46, 0, 0.72);
          trailCtx.lineWidth = r.width * (0.65 + p1.s * 0.45);
          trailCtx.beginPath();
          trailCtx.moveTo(p0.sx, p0.sy);
          trailCtx.lineTo(p1.sx, p1.sy);
          trailCtx.stroke();

          if (i % 3 === 0) {
            trailCtx.strokeStyle = "#e0f7ff";
            trailCtx.globalAlpha = clamp(activeIntensity * 0.26, 0, 0.34);
            trailCtx.lineWidth = r.width * 0.42;
            trailCtx.stroke();
          }
        }
      }
      r.hasPrev = true;
    }

    trailCtx.globalAlpha = 1;
  }

  function renderPool(dt, phase, cosY, sinY, cosX, sinX) {
    const poolPt = rotateAndProject(0, CONFIG.poolOffsetY, 0, cosY, sinY, cosX, sinX);
    const px = poolPt.sx;
    const py = poolPt.sy + heartScale * 0.02;
    const flare = 1 + phase.poolFlare * 0.36;
    const pulse = 1 + Math.sin(totalTime * 2.5) * 0.04;
    const rx = heartScale * 0.92 * flare * pulse;
    const ry = heartScale * 0.2 * flare * pulse;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const uplightGrad = ctx.createRadialGradient(
      px,
      py - heartScale * 0.14,
      heartScale * 0.05,
      px,
      py - heartScale * 0.24,
      heartScale * (0.86 + phase.poolFlare * 0.34)
    );
    uplightGrad.addColorStop(0, `rgba(0, 175, 255, ${0.14 + phase.poolFlare * 0.19})`);
    uplightGrad.addColorStop(0.45, `rgba(18, 92, 240, ${0.08 + phase.poolFlare * 0.1})`);
    uplightGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = uplightGrad;
    ctx.fillRect(px - heartScale * 1.5, py - heartScale * 1.4, heartScale * 3.0, heartScale * 1.65);

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(1, ry / rx);

    const outer = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 1.28);
    outer.addColorStop(0.0, `rgba(195, 248, 255, ${0.84 + phase.poolFlare * 0.16})`);
    outer.addColorStop(0.24, `rgba(0, 196, 255, ${0.74 + phase.poolFlare * 0.2})`);
    outer.addColorStop(0.52, `rgba(0, 112, 255, ${0.46 + phase.poolFlare * 0.18})`);
    outer.addColorStop(0.8, `rgba(0, 42, 168, ${0.18 + phase.poolFlare * 0.08})`);
    outer.addColorStop(1.0, "rgba(0, 0, 0, 0)");

    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 1.28, 0, Math.PI * 2);
    ctx.fill();

    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, rx * 0.5);
    core.addColorStop(0.0, `rgba(245, 253, 255, ${0.92 + phase.poolFlare * 0.08})`);
    core.addColorStop(0.38, `rgba(92, 224, 255, ${0.72 + phase.poolFlare * 0.2})`);
    core.addColorStop(1.0, "rgba(0, 140, 255, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    for (let i = poolRipples.length - 1; i >= 0; i--) {
      const rp = poolRipples[i];
      rp.p += dt * (rp.speed + phase.poolFlare * 0.35);
      if (rp.p > 1) {
        if (poolRipples.length > 3) {
          poolRipples.splice(i, 1);
          continue;
        }
        rp.p -= 1;
      }
      const radX = rx * (0.3 + rp.p * 0.92);
      const radY = ry * (0.3 + rp.p * 0.92);
      const a = (1 - rp.p) * (0.28 + phase.poolFlare * 0.32) * rp.bright;
      ctx.strokeStyle = `rgba(120, 232, 255, ${a})`;
      ctx.lineWidth = 1.2 + (1 - rp.p) * 1.4;
      ctx.beginPath();
      ctx.ellipse(px, py, radX, radY, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();

    if (phase.pour > 0.05 || phase.swirl > 0.05) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const beamAlpha = clamp(phase.pour * 0.28 + phase.swirl * 0.16, 0, 0.34);
      const beamH = heartScale * 1.15;
      const beamW = heartScale * (0.28 + phase.swirl * 0.22);
      const bg = ctx.createLinearGradient(px, py, px, py - beamH);
      bg.addColorStop(0, `rgba(155, 240, 255, ${beamAlpha})`);
      bg.addColorStop(0.45, `rgba(14, 165, 233, ${beamAlpha * 0.62})`);
      bg.addColorStop(1, "rgba(0, 60, 180, 0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(px - beamW * 0.68, py);
      ctx.lineTo(px + beamW * 0.68, py);
      ctx.lineTo(px + beamW * 1.25, py - beamH);
      ctx.lineTo(px - beamW * 1.25, py - beamH);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function renderParticles(phase, cosY, sinY, cosX, sinX) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const bloomEnergy = phase.swirl * 0.45 + phase.pour * 0.35;
    const t = totalTime;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const proj = rotateAndProject(p.x, p.y, p.z, cosY, sinY, cosX, sinX);
      if (proj.sx < -40 || proj.sx > viewW + 40 || proj.sy < -40 || proj.sy > viewH + 40) {
        continue;
      }

      const rnz = p.nx * sinY + p.nz * cosY;
      const rim = clamp(1 - Math.abs(rnz) * 0.85, 0, 1);

      const ignite = clamp((phase.ignition * 1.45 - p.igniteDelay) / 0.55, 0, 1);
      const twinkle = 0.7 + 0.3 * Math.sin(t * p.twinkleSpeed + p.twinklePhase);
      const depthFade = clamp((proj.z + 1.05) / 1.9, 0.36, 1.0);

      let spriteIdx;
      let alpha;
      if (ignite < 0.22 && !phase.isManual) {
        spriteIdx = ignite < 0.08 ? 8 : 7;
        alpha = (0.18 + ignite * 0.65) * twinkle * depthFade;
      } else {
        const boostIdx = rim > 0.66 || bloomEnergy > 0.28 ? 1 : 0;
        spriteIdx = Math.min(sprites.length - 1, p.colorIdx + boostIdx);
        alpha = p.alphaBase * twinkle * depthFade * (0.34 + 0.66 * ignite + bloomEnergy * 0.26);
      }

      const sizePx =
        heartScale *
        p.baseSize *
        proj.s *
        (1.0 + bloomEnergy * 0.35 + (p.y > 0.62 ? phase.poolFlare * 0.16 : 0));
      const drawSize = clamp(sizePx * 3.1, 2.2, 26);

      const finalAlpha = clamp(alpha, 0, 1);
      ctx.globalAlpha = finalAlpha;
      ctx.drawImage(
        sprites[spriteIdx],
        proj.sx - drawSize * 0.5,
        proj.sy - drawSize * 0.5,
        drawSize,
        drawSize
      );
      if (spriteIdx >= 8 && twinkle > 0.86) {
        const pin = Math.max(1.0, drawSize * 0.16);
        ctx.globalAlpha = clamp(finalAlpha * 0.9, 0, 1);
        ctx.fillStyle = "#f0faff";
        ctx.fillRect(proj.sx - pin * 0.5, proj.sy - pin * 0.5, pin, pin);
      }
    }

    ctx.restore();
  }

  function updateAndRenderFloats(dt, phase, cosY, sinY, cosX, sinX) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = 0; i < floatParticles.length; i++) {
      const f = floatParticles[i];
      f.life += dt;
      if (f.life >= f.maxLife || f.y < -1.55) {
        floatParticles[i] = createFloatParticle();
        continue;
      }
      f.x += (f.vx + Math.sin(totalTime * 1.1 + i) * 0.06) * dt;
      f.y += f.vy * (1 + phase.poolFlare * 0.65) * dt;
      f.z += f.vz * dt;

      const proj = rotateAndProject(f.x, f.y, f.z, cosY, sinY, cosX, sinX);
      const env = Math.sin((f.life / f.maxLife) * Math.PI);
      const drawSize = clamp(heartScale * f.size * proj.s * 3.2, 2, 16);

      ctx.globalAlpha = env * (f.isPoolRise ? 0.58 + phase.poolFlare * 0.28 : 0.36);
      ctx.drawImage(
        sprites[f.colorIdx],
        proj.sx - drawSize * 0.5,
        proj.sy - drawSize * 0.5,
        drawSize,
        drawSize
      );
    }

    for (let i = 0; i < burstSparks.length; i++) {
      const s = burstSparks[i];
      if (!s.active) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        s.active = false;
        continue;
      }
      s.vy += 1.25 * dt;
      s.vx += Math.sin(totalTime * 4 + i) * 0.8 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      const proj = rotateAndProject(s.x, s.y, s.z, cosY, sinY, cosX, sinX);
      const fade = 1 - s.life / s.maxLife;
      const drawSize = clamp(heartScale * s.size * proj.s * 3.4, 2.5, 18);

      ctx.globalAlpha = fade * 0.88;
      ctx.drawImage(
        sprites[s.colorIdx],
        proj.sx - drawSize * 0.5,
        proj.sy - drawSize * 0.5,
        drawSize,
        drawSize
      );
    }

    ctx.restore();
  }

  function renderAmbientHeartGlow(phase, cosY, sinY, cosX, sinX) {
    const center = rotateAndProject(0, 0.06, 0, cosY, sinY, cosX, sinX);
    const radius = heartScale * (1.28 + phase.swirl * 0.35 + phase.pour * 0.14);
    const alpha = 0.07 + phase.ignition * 0.12 + phase.swirl * 0.12 + phase.pour * 0.10;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    const grad = ctx.createRadialGradient(
      center.sx,
      center.sy,
      radius * 0.08,
      center.sx,
      center.sy,
      radius
    );
    grad.addColorStop(0.0, `rgba(56, 189, 248, ${alpha * 1.15})`);
    grad.addColorStop(0.45, `rgba(37, 99, 235, ${alpha * 0.65})`);
    grad.addColorStop(1.0, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(center.sx, center.sy, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function animate(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    totalTime += dt;

    if (manualBurstTimer > 0) {
      manualBurstTimer = Math.max(0, manualBurstTimer - dt);
    } else if (autoLoop) {
      cycleTime += dt;
      if (cycleTime >= CONFIG.loopDuration) {
        cycleTime -= CONFIG.loopDuration;
        lastPhaseBurstTriggered = false;
      }
      if (!lastPhaseBurstTriggered && cycleTime >= 3.55) {
        lastPhaseBurstTriggered = true;
        spawnSparkWave(70, true);
        spawnSparkWave(55, false);
        playBurstChime();
      }
    } else {
      cycleTime = 10.0;
    }

    if (!isDragging) {
      const autoY = Math.sin(totalTime * 0.55) * 0.16;
      const autoX = 0.05 + Math.sin(totalTime * 0.38) * 0.035;
      targetRotY = lerp(targetRotY, autoY, dt * 0.48);
      targetRotX = lerp(targetRotX, autoX, dt * 0.48);
    }

    rotX = lerp(rotX, targetRotX, clamp(dt * 7.5, 0, 1));
    rotY = lerp(rotY, targetRotY, clamp(dt * 7.5, 0, 1));

    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);

    const phase = computePhaseState(cycleTime);

    updateParticles(dt, phase);

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, viewW, viewH);

    renderAmbientHeartGlow(phase, cosY, sinY, cosX, sinX);
    renderPool(dt, phase, cosY, sinY, cosX, sinX);

    updateAndDrawRibbons(dt, phase, cosY, sinY, cosX, sinX);
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.drawImage(trailCanvas, 0, 0, viewW, viewH);
    ctx.restore();

    renderParticles(phase, cosY, sinY, cosX, sinX);
    updateAndRenderFloats(dt, phase, cosY, sinY, cosX, sinX);

    requestAnimationFrame(animate);
  }

  function syncMusicMeta() {
    if (musicTitle) musicTitle.textContent = CONFIG.songTitle;
    if (musicArtist) musicArtist.textContent = CONFIG.songArtist;
    if (linkYtNotice) linkYtNotice.href = CONFIG.youtubeUrl;
    if (linkYtFooter) linkYtFooter.href = CONFIG.youtubeUrl;
  }

  function updateSoundButtons() {
    btnSound.classList.toggle("is-on", soundEnabled);
    btnSound.classList.toggle("active", soundEnabled);
  }

  function playBurstChime() {
    return;
  }

  function getYouTubeEmbedUrl() {
    const id = encodeURIComponent(CONFIG.youtubeVideoId);
    return `https://www.youtube.com/embed/${id}?autoplay=1&loop=1&playlist=${id}&playsinline=1&rel=0`;
  }

  function stopYouTubePanel() {
    isYouTubeOpen = false;
    musicPanel.classList.remove("open");
    musicPanel.setAttribute("aria-hidden", "true");
    if (ytFrame && ytFrame.getAttribute("src") !== "about:blank") {
      ytFrame.src = "about:blank";
    }
    ytWrap.hidden = true;
    localNotice.hidden = true;
  }

  function openYouTubeOrNotice() {
    syncMusicMeta();
    isYouTubeOpen = true;
    musicPanel.classList.add("open");
    musicPanel.setAttribute("aria-hidden", "false");

    if (isHttpOrigin) {
      localNotice.hidden = true;
      ytWrap.hidden = false;
      ytFrame.src = getYouTubeEmbedUrl();
    } else {
      ytWrap.hidden = true;
      if (ytFrame) ytFrame.src = "about:blank";
      localNotice.hidden = false;
    }
  }

  function stopAllMusic() {
    soundEnabled = false;
    updateSoundButtons();
    if (externalAudio) {
      externalAudio.pause();
    }
    stopYouTubePanel();
  }

  function attachAudioElement(src, isCustom) {
    if (externalAudio) {
      externalAudio.pause();
      externalAudio.removeAttribute("src");
    }
    const audio = new Audio(src);
    audio.loop = true;
    audio.volume = 0.72;
    audio.preload = "auto";
    externalAudio = audio;
    usingCustomFile = isCustom;
    return audio;
  }

  async function tryPlayDefaultFile() {
    if (defaultAudioChecked && !defaultAudioAvailable) return false;
    if (!externalAudio || usingCustomFile) {
      attachAudioElement(CONFIG.musicFile, false);
    }
    return new Promise((resolve) => {
      let settled = false;
      const done = (ok) => {
        if (settled) return;
        settled = true;
        defaultAudioChecked = true;
        defaultAudioAvailable = ok;
        resolve(ok);
      };
      const onError = () => {
        externalAudio.removeEventListener("error", onError);
        done(false);
      };
      externalAudio.addEventListener("error", onError, { once: true });
      externalAudio.play()
        .then(() => {
          externalAudio.removeEventListener("error", onError);
          done(true);
        })
        .catch(() => {
          externalAudio.removeEventListener("error", onError);
          done(false);
        });
    });
  }

  async function toggleSound() {
    if (soundEnabled || isYouTubeOpen) {
      stopAllMusic();
      return;
    }

    soundEnabled = true;
    updateSoundButtons();

    if (usingCustomFile && externalAudio) {
      stopYouTubePanel();
      try {
        await externalAudio.play();
        return;
      } catch {
        soundEnabled = false;
        updateSoundButtons();
        return;
      }
    }

    const ok = await tryPlayDefaultFile();
    if (!soundEnabled) {
      stopAllMusic();
      return;
    }
    if (ok) {
      stopYouTubePanel();
    } else {
      openYouTubeOrNotice();
    }
  }

  async function handleMusicFilePicked(file) {
    if (!file) return;
    if (customObjectUrl) {
      URL.revokeObjectURL(customObjectUrl);
    }
    customObjectUrl = URL.createObjectURL(file);
    stopYouTubePanel();
    const audio = attachAudioElement(customObjectUrl, true);
    const cleanName = file.name.replace(/\.[^.]+$/, "");
    btnSound.title = `Đang phát: ${cleanName} (M)`;
    if (musicTitle) musicTitle.textContent = cleanName;
    if (musicArtist) musicArtist.textContent = "Nhạc từ thiết bị";

    soundEnabled = true;
    updateSoundButtons();
    try {
      await audio.play();
    } catch {
      soundEnabled = false;
      updateSoundButtons();
    }
  }

  function wakeToolbar() {
    toolbar.classList.add("awake");
    clearTimeout(toolbarWakeTimer);
    toolbarWakeTimer = setTimeout(() => toolbar.classList.remove("awake"), 2400);
  }

  function updatePhotoModal() {
    const item = CONFIG.photos[photoIndex] || CONFIG.photos[0];
    if (!item) return;
    photoImg.src = item.src;
    photoCaption.textContent = item.caption || "";
    const multi = CONFIG.photos.length > 1;
    photoPrev.classList.toggle("hidden", !multi);
    photoNext.classList.toggle("hidden", !multi);
  }

  function setPhotoModal(open) {
    if (open) updatePhotoModal();
    photoModal.classList.toggle("open", open);
    photoModal.setAttribute("aria-hidden", open ? "false" : "true");
    btnPhoto.classList.toggle("active", open);
  }

  function bindEvents() {
    window.addEventListener("resize", resize);
    window.addEventListener("mousemove", wakeToolbar, { passive: true });
    window.addEventListener("touchstart", wakeToolbar, { passive: true });

    canvas.addEventListener("pointerdown", (e) => {
      isDragging = true;
      dragMoved = false;
      pointerDownX = e.clientX;
      pointerDownY = e.clientY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!isDragging) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      if (Math.hypot(e.clientX - pointerDownX, e.clientY - pointerDownY) > 6) {
        dragMoved = true;
      }
      targetRotY += dx * 0.0072;
      targetRotX = clamp(targetRotX + dy * 0.006, -0.58, 0.58);
    });

    const endDrag = () => {
      if (!isDragging) return;
      isDragging = false;
      if (!dragMoved) triggerBurst(true);
    };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);

    btnBurst.addEventListener("click", () => {
      triggerBurst(true);
      wakeToolbar();
    });

    btnLoop.addEventListener("click", () => {
      autoLoop = !autoLoop;
      btnLoop.classList.toggle("active", autoLoop);
      if (autoLoop) cycleTime = 0;
      wakeToolbar();
    });

    btnSound.addEventListener("click", () => {
      toggleSound();
      wakeToolbar();
    });

    const openFilePicker = () => {
      musicFileInput.value = "";
      musicFileInput.click();
      wakeToolbar();
    };
    btnPickMusic.addEventListener("click", openFilePicker);
    btnPickFromNotice.addEventListener("click", openFilePicker);
    btnPickFromPanel.addEventListener("click", openFilePicker);

    musicFileInput.addEventListener("change", () => {
      const file = musicFileInput.files && musicFileInput.files[0];
      handleMusicFilePicked(file);
    });

    musicClose.addEventListener("click", () => {
      stopAllMusic();
      wakeToolbar();
    });

    btnPhoto.addEventListener("click", () => {
      setPhotoModal(!photoModal.classList.contains("open"));
      wakeToolbar();
    });

    photoClose.addEventListener("click", () => setPhotoModal(false));
    photoBackdrop.addEventListener("click", () => setPhotoModal(false));
    photoPrev.addEventListener("click", () => {
      photoIndex = (photoIndex - 1 + CONFIG.photos.length) % CONFIG.photos.length;
      updatePhotoModal();
    });
    photoNext.addEventListener("click", () => {
      photoIndex = (photoIndex + 1) % CONFIG.photos.length;
      updatePhotoModal();
    });

    window.addEventListener("keydown", (e) => {
      const code = e.code;
      if (code === "Space") {
        e.preventDefault();
        triggerBurst(true);
      } else if (code === "KeyL") {
        autoLoop = !autoLoop;
        btnLoop.classList.toggle("active", autoLoop);
        if (autoLoop) cycleTime = 0;
      } else if (code === "KeyM") {
        toggleSound();
      } else if (code === "KeyP") {
        setPhotoModal(!photoModal.classList.contains("open"));
      } else if (code === "KeyR") {
        targetRotX = 0.06;
        targetRotY = -0.1;
      } else if (code === "Escape") {
        setPhotoModal(false);
        if (isYouTubeOpen) stopAllMusic();
      }
    });
  }

  syncMusicMeta();
  buildSprites();
  resize();
  initSceneData();
  bindEvents();
  requestAnimationFrame(animate);
})();
