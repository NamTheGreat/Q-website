(() => {
  "use strict";

  const section = document.getElementById("bridge");
  if (!section) return;
  const wrapper = document.getElementById("im-wrapper");
  const stage = document.getElementById("im-stage");
  const canvas = document.getElementById("im-canvas");
  if (!wrapper || !stage || !canvas) return;

  const showPlain = () => {
    section.classList.remove("is-ready");
    section.classList.add("is-plain");
  };

  let glOk = false;
  try {
    const probe = document.createElement("canvas");
    glOk = !!(window.WebGLRenderingContext && (probe.getContext("webgl2") || probe.getContext("webgl")));
  } catch (err) {
    glOk = false;
  }
  if (!glOk) {
    showPlain();
    return;
  }

  let timedOut = false;
  const failTimer = window.setTimeout(() => {
    timedOut = true;
    showPlain();
  }, 8000);

  boot().catch((err) => {
    console.warn("[immersive] falling back to plain section:", err);
    showPlain();
  });

  async function boot() {
    const [THREE, envMod, rboxMod] = await Promise.all([
      import("three"),
      import("three/addons/environments/RoomEnvironment.js"),
      import("three/addons/geometries/RoundedBoxGeometry.js")
    ]);
    if (timedOut || section.classList.contains("is-plain")) return;

    const { RoomEnvironment } = envMod;
    const { RoundedBoxGeometry } = rboxMod;

    const $ = (sel, ctx = document) => ctx.querySelector(sel);
    const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
    const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
    const smoothstep = (e0, e1, x) => {
      const t = clamp((x - e0) / (e1 - e0), 0, 1);
      return t * t * (3 - 2 * t);
    };
    const rr = (ctx, x, y, w, h, r) => {
      const rad = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + rad, y);
      ctx.arcTo(x + w, y, x + w, y + h, rad);
      ctx.arcTo(x + w, y + h, x, y + h, rad);
      ctx.arcTo(x, y + h, x, y, rad);
      ctx.arcTo(x, y, x + w, y, rad);
      ctx.closePath();
    };

    /* ============================================================
       Renderer / scene / camera
       ============================================================ */
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance"
    });
    renderer.setClearColor(0x060908, 1);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.16;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060908);
    scene.fog = new THREE.FogExp2(0x060908, 0.024);

    const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 80);

    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      scene.environmentIntensity = 0.55;
      pmrem.dispose();
    } catch (err) {
      /* env map is optional */
    }

    /* ============================================================
       Procedural textures
       ============================================================ */
    const makeCanvas = (w, h) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return { c, ctx: c.getContext("2d"), w, h };
    };

    const dotTexture = (() => {
      const { c, ctx, w, h } = makeCanvas(64, 64);
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.35, "rgba(255,255,255,0.55)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    })();

    const blobTexture = (() => {
      const { c, ctx, w, h } = makeCanvas(256, 256);
      const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
      g.addColorStop(0, "rgba(0,0,0,0.86)");
      g.addColorStop(0.42, "rgba(0,0,0,0.52)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
      return new THREE.CanvasTexture(c);
    })();

    const backdropTexture = (() => {
      const { c, ctx, w, h } = makeCanvas(512, 256);
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.scale(1, 0.5);
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 252);
      g.addColorStop(0, "rgba(74,222,128,0.55)");
      g.addColorStop(0.35, "rgba(34,140,90,0.28)");
      g.addColorStop(0.7, "rgba(12,60,38,0.1)");
      g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 252, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    })();

    const deskTexture = (() => {
      const { c, ctx, w, h } = makeCanvas(512, 512);
      ctx.fillStyle = "#0a1110";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "rgba(140,255,195,0.045)";
      ctx.lineWidth = 1;
      for (let i = 0; i <= 8; i++) {
        const q = i * 64 + 0.5;
        ctx.beginPath();
        ctx.moveTo(q, 0);
        ctx.lineTo(q, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, q);
        ctx.lineTo(w, q);
        ctx.stroke();
      }
      ctx.strokeStyle = "rgba(140,255,195,0.075)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i <= 2; i++) {
        const q = i * 256;
        ctx.beginPath();
        ctx.moveTo(q, 0);
        ctx.lineTo(q, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, q);
        ctx.lineTo(w, q);
        ctx.stroke();
      }
      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(5, 3);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      return tex;
    })();

    const keyboardTexture = (() => {
      const { c, ctx, w, h } = makeCanvas(1024, 480);
      ctx.fillStyle = "#070c0b";
      ctx.fillRect(0, 0, w, h);
      const glow = ctx.createLinearGradient(0, 0, w, 0);
      glow.addColorStop(0, "rgba(74,222,128,0.1)");
      glow.addColorStop(0.5, "rgba(74,222,128,0.02)");
      glow.addColorStop(1, "rgba(74,222,128,0.06)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      const cols = 14;
      const rows = 5;
      const padX = 20;
      const padY = 18;
      const gap = 8;
      const kw = (w - padX * 2 - (cols - 1) * gap) / cols;
      const kh = (h - padY * 2 - (rows - 1) * gap) / rows;
      const key = (x, y, ww, hh) => {
        rr(ctx, x, y, ww, hh, 7);
        ctx.fillStyle = "rgba(28,39,36,0.95)";
        ctx.fill();
        ctx.strokeStyle = "rgba(180,240,210,0.1)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(x + 8, y + 5);
        ctx.lineTo(x + ww - 8, y + 5);
        ctx.strokeStyle = "rgba(200,255,225,0.07)";
        ctx.lineWidth = 1;
        ctx.stroke();
      };
      for (let r = 0; r < rows - 1; r++) {
        for (let col = 0; col < cols; col++) {
          key(padX + col * (kw + gap), padY + r * (kh + gap), kw, kh);
        }
      }
      const y = padY + (rows - 1) * (kh + gap);
      key(padX, y, kw, kh);
      key(padX + (kw + gap), y, kw, kh);
      key(padX + 2 * (kw + gap), y, kw, kh);
      const spX = padX + 3 * (kw + gap);
      const spW = kw * 8 + gap * 7;
      key(spX, y, spW, kh);
      const restX = spX + spW + gap;
      key(restX, y, kw, kh);
      key(restX + (kw + gap), y, kw, kh);
      key(restX + 2 * (kw + gap), y, kw, kh);

      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      return tex;
    })();

    /* ---------- Animated phone screen ---------- */
    const phoneCanvas = makeCanvas(512, 1092);
    const phoneTexture = new THREE.CanvasTexture(phoneCanvas.c);
    phoneTexture.colorSpace = THREE.SRGBColorSpace;
    phoneTexture.anisotropy = 4;

    function drawPhone(t) {
      const { ctx, w, h } = phoneCanvas;
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#0b2016");
      bg.addColorStop(0.55, "#07150e");
      bg.addColorStop(1, "#040c08");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      const glow = ctx.createRadialGradient(w * 0.5, h * 0.34, 10, w * 0.5, h * 0.34, w * 0.78);
      glow.addColorStop(0, "rgba(74,222,128,0.2)");
      glow.addColorStop(1, "rgba(74,222,128,0)");
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "rgba(215,255,235,0.75)";
      ctx.font = "600 24px ui-monospace, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.fillText("9:41", 38, 58);
      ctx.textAlign = "right";
      ctx.fillText("5G  ▮▮▮", w - 38, 58);

      const cx = w / 2;
      const cy = h * 0.31;
      const R = 88;
      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 25;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(cx, cy, R, Math.PI * 0.34, Math.PI * 2.04);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + R * 0.26, cy + R * 0.7);
      ctx.lineTo(cx + R * 0.88, cy + R * 1.14);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#eef3ef";
      ctx.font = "700 42px system-ui, -apple-system, Segoe UI, sans-serif";
      ctx.fillText("Streaming audio", cx, h * 0.52);
      ctx.fillStyle = "rgba(190,225,205,0.65)";
      ctx.font = "500 24px ui-monospace, Menlo, monospace";
      ctx.fillText("48 kHz · 24-bit · STEREO", cx, h * 0.573);

      const bars = 25;
      const bw = 8;
      const gap = 9;
      const total = bars * (bw + gap) - gap;
      const sx = (w - total) / 2;
      const baseY = h * 0.7;
      for (let i = 0; i < bars; i++) {
        const ph = (i / bars) * Math.PI * 2;
        const a = (Math.sin(t * 3 + i * 0.55) * 0.5 + 0.5) * (Math.sin(t * 1.3 + ph) * 0.35 + 0.65);
        const env = 0.55 + 0.45 * Math.sin(Math.PI * (i / (bars - 1)));
        const bh = 16 + a * 96 * env;
        ctx.fillStyle = i % 5 === 0 ? "#86efac" : "#4ade80";
        ctx.globalAlpha = 0.5 + 0.5 * a;
        rr(ctx, sx + i * (bw + gap), baseY - bh / 2, bw, bh, 4);
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      const pw = 240;
      const phh = 66;
      const px = (w - pw) / 2;
      const py = h * 0.82;
      rr(ctx, px, py, pw, phh, 33);
      ctx.fillStyle = "rgba(74,222,128,0.14)";
      ctx.fill();
      ctx.strokeStyle = "rgba(74,222,128,0.5)";
      ctx.lineWidth = 2;
      ctx.stroke();
      const blink = 0.4 + 0.6 * Math.abs(Math.sin(t * 2.4));
      ctx.fillStyle = `rgba(74,222,128,${blink.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px + 40, py + phh / 2, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#c8f7da";
      ctx.font = "600 24px ui-monospace, Menlo, monospace";
      ctx.textAlign = "left";
      ctx.fillText("LIVE TO DESKTOP", px + 64, py + phh / 2 + 8);

      ctx.fillStyle = "rgba(255,255,255,0.28)";
      rr(ctx, w / 2 - 64, h - 32, 128, 7, 4);
      ctx.fill();
    }

    /* ---------- Animated laptop mixer screen ---------- */
    const laptopCanvas = makeCanvas(1024, 624);
    const laptopTexture = new THREE.CanvasTexture(laptopCanvas.c);
    laptopTexture.colorSpace = THREE.SRGBColorSpace;
    laptopTexture.anisotropy = 4;

    function drawLaptop(t) {
      const { ctx, w, h } = laptopCanvas;
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, "#08130e");
      bg.addColorStop(0.68, "#050d09");
      bg.addColorStop(1, "#040908");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = "rgba(255,255,255,0.03)";
      ctx.fillRect(0, 0, w, 64);
      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 64.5);
      ctx.lineTo(w, 64.5);
      ctx.stroke();

      ctx.strokeStyle = "#4ade80";
      ctx.lineWidth = 5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(44, 31, 13, Math.PI * 0.35, Math.PI * 2.05);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(50, 40);
      ctx.lineTo(58, 47);
      ctx.stroke();

      ctx.fillStyle = "#dff7e8";
      ctx.font = "700 23px system-ui, -apple-system, Segoe UI, sans-serif";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText("Q AUDIO", 76, 33);
      ctx.fillStyle = "rgba(160,200,180,0.6)";
      ctx.font = "500 16px ui-monospace, Menlo, monospace";
      ctx.fillText("LIVE MIX", 204, 33);
      ctx.textAlign = "right";
      ctx.fillText("48 kHz · 24-bit", w - 30, 33);

      const cards = [
        { name: "DESKTOP", sub: "System · Discord", base: 0.5, amp: 0.24, speed: 1.4, phase: 0, active: false },
        { name: "MUSIC", sub: "Spotify", base: 0.42, amp: 0.3, speed: 1.1, phase: 2, active: false },
        { name: "PHONE · Q", sub: "Android · PCM", base: 0.62, amp: 0.24, speed: 1.8, phase: 4, active: true }
      ];
      const padX = 28;
      const gap = 20;
      const cardW = (w - padX * 2 - gap * 2) / 3;
      const cardY = 88;
      const cardH = 372;

      cards.forEach((cd, i) => {
        const x = padX + i * (cardW + gap);
        rr(ctx, x, cardY, cardW, cardH, 18);
        ctx.fillStyle = cd.active ? "rgba(74,222,128,0.075)" : "rgba(255,255,255,0.028)";
        ctx.fill();
        ctx.lineWidth = cd.active ? 2.5 : 1.5;
        ctx.strokeStyle = cd.active ? "rgba(74,222,128,0.5)" : "rgba(255,255,255,0.08)";
        ctx.stroke();

        ctx.textAlign = "left";
        ctx.textBaseline = "alphabetic";
        ctx.fillStyle = cd.active ? "#d9ffe8" : "#dbe9e2";
        ctx.font = "700 25px system-ui, -apple-system, Segoe UI, sans-serif";
        ctx.fillText(cd.name, x + 22, cardY + 44);
        ctx.fillStyle = cd.active ? "rgba(134,239,172,0.75)" : "rgba(150,180,165,0.55)";
        ctx.font = "500 15px ui-monospace, Menlo, monospace";
        ctx.fillText(cd.sub, x + 22, cardY + 70);

        let lvl =
          cd.base +
          cd.amp * (0.5 + 0.5 * Math.sin(t * cd.speed * 2.2 + cd.phase)) +
          0.06 * Math.sin(t * 5.3 + cd.phase * 2);
        lvl = clamp(lvl, 0.05, 1);

        const segs = 14;
        const segGap = 6;
        const meterX = x + 24;
        const meterW = 54;
        const meterBottom = cardY + cardH - 24;
        const meterTop = cardY + 96;
        const segH = (meterBottom - meterTop - (segs - 1) * segGap) / segs;
        for (let s = 0; s < segs; s++) {
          const y = meterBottom - (s + 1) * segH - s * segGap;
          const on = s / segs < lvl;
          const heat = s / segs;
          rr(ctx, meterX, y, meterW, segH, 4);
          ctx.fillStyle = on
            ? heat > 0.82
              ? "#d9f99d"
              : cd.active
                ? "#4ade80"
                : "#2fbf7a"
            : "rgba(255,255,255,0.05)";
          ctx.fill();
        }

        const waveX = x + 102;
        const waveW = cardW - 124;
        const waveBoxY = cardY + 96;
        const waveBoxH = 176;
        rr(ctx, waveX, waveBoxY, waveW, waveBoxH, 12);
        ctx.fillStyle = "rgba(0,0,0,0.28)";
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,0.05)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        const waveCenter = waveBoxY + waveBoxH / 2;
        ctx.beginPath();
        for (let q = 0; q <= 46; q++) {
          const u = q / 46;
          const env = Math.sin(Math.PI * u);
          const amp = waveBoxH * 0.3 * lvl * env;
          const yv =
            waveCenter +
            Math.sin(u * 15 + t * (3 + i) + cd.phase) * amp * 0.62 +
            Math.sin(u * 31 - t * 5.2 + cd.phase) * amp * 0.34;
          const xv = waveX + 10 + u * (waveW - 20);
          if (q === 0) ctx.moveTo(xv, yv);
          else ctx.lineTo(xv, yv);
        }
        ctx.strokeStyle = cd.active ? "#86efac" : "rgba(110,231,160,0.6)";
        ctx.lineWidth = 2.5;
        ctx.lineJoin = "round";
        ctx.stroke();

        const trackX = waveX + 8;
        const trackW = waveW - 16;
        const trackY = cardY + 304;
        rr(ctx, trackX, trackY - 3, trackW, 6, 3);
        ctx.fillStyle = "rgba(255,255,255,0.09)";
        ctx.fill();
        const knobX = trackX + trackW * (0.32 + lvl * 0.46);
        rr(ctx, knobX - 9, trackY - 9, 18, 18, 5);
        ctx.fillStyle = cd.active ? "#4ade80" : "#9db8aa";
        ctx.fill();
      });

      ctx.strokeStyle = "rgba(255,255,255,0.06)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 476.5);
      ctx.lineTo(w, 476.5);
      ctx.stroke();

      ctx.textAlign = "left";
      ctx.textBaseline = "alphabetic";
      ctx.fillStyle = "rgba(160,200,180,0.55)";
      ctx.font = "500 14px ui-monospace, Menlo, monospace";
      ctx.fillText("CONCURRENT OUTPUT · NO VIRTUAL DRIVERS", 30, 504);
      ctx.textAlign = "right";
      ctx.fillText("Q v4.0.0", w - 30, 504);

      const bars = 64;
      const bw = 6;
      const bgap = 7;
      const tot = bars * bw + (bars - 1) * bgap;
      const sx = (w - tot) / 2;
      for (let i = 0; i < bars; i++) {
        const env = Math.sin(Math.PI * (i / (bars - 1)));
        const a =
          (0.35 + 0.65 * Math.abs(Math.sin(t * 2.6 + i * 0.35))) *
          (0.55 + 0.45 * Math.sin(t * 1.1 + i * 0.12));
        const bh = 6 + Math.max(0, a) * 78 * env;
        rr(ctx, sx + i * (bw + bgap), 612 - bh, bw, bh, 3);
        ctx.fillStyle = i % 9 === 0 ? "#86efac" : "rgba(74,222,128,0.55)";
        ctx.fill();
      }
    }

    drawPhone(0);
    drawLaptop(0);

    /* ============================================================
       World: desk, devices, lights
       ============================================================ */
    const desk = new THREE.Mesh(
      new THREE.PlaneGeometry(26, 16),
      new THREE.MeshStandardMaterial({
        map: deskTexture,
        roughness: 0.46,
        metalness: 0.5,
        envMapIntensity: 0.6
      })
    );
    desk.rotation.x = -Math.PI / 2;
    scene.add(desk);

    const metalDark = new THREE.MeshStandardMaterial({
      color: 0x1b2321,
      metalness: 0.85,
      roughness: 0.34,
      envMapIntensity: 0.9
    });
    const metalTrim = new THREE.MeshStandardMaterial({
      color: 0x2c3a36,
      metalness: 0.9,
      roughness: 0.28,
      envMapIntensity: 0.9
    });
    const rubberDark = new THREE.MeshStandardMaterial({
      color: 0x0b1110,
      metalness: 0.2,
      roughness: 0.62
    });

    /* ---------- Phone ---------- */
    const phone = new THREE.Group();
    phone.position.set(-1.85, 0, 0.75);
    phone.rotation.y = 0.3;
    scene.add(phone);

    const phoneBase = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.05, 0.6, 3, 0.022), metalDark);
    phoneBase.position.set(0, 0.025, 0.05);
    phone.add(phoneBase);

    const phoneTilt = new THREE.Group();
    phoneTilt.position.set(0, 0.06, 0);
    phoneTilt.rotation.x = -0.07;
    phone.add(phoneTilt);

    const phoneBody = new THREE.Mesh(new RoundedBoxGeometry(0.68, 1.38, 0.12, 4, 0.05), metalDark);
    phoneBody.position.y = 0.69;
    phoneTilt.add(phoneBody);

    const phoneScreenMat = new THREE.MeshBasicMaterial({ map: phoneTexture, toneMapped: false });
    const phoneScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 1.27), phoneScreenMat);
    phoneScreen.position.set(0, 0.69, 0.0625);
    phoneTilt.add(phoneScreen);

    const phoneCam = new THREE.Mesh(
      new THREE.CircleGeometry(0.022, 16),
      new THREE.MeshBasicMaterial({ color: 0x040807 })
    );
    phoneCam.position.set(0, 1.348, 0.063);
    phoneTilt.add(phoneCam);

    // side button accent
    const phoneBtn = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.22, 0.035, 2, 0.008), metalTrim);
    phoneBtn.position.set(0.346, 0.82, 0);
    phoneTilt.add(phoneBtn);

    /* ---------- Laptop ---------- */
    const laptop = new THREE.Group();
    laptop.position.set(1.15, 0, -0.4);
    laptop.rotation.y = -0.34;
    scene.add(laptop);

    const lapBase = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.1, 1.36, 4, 0.045), metalDark);
    lapBase.position.set(0, 0.05, 0.06);
    laptop.add(lapBase);

    const kbMat = new THREE.MeshBasicMaterial({ map: keyboardTexture });
    const keyboard = new THREE.Mesh(new THREE.PlaneGeometry(1.74, 0.8), kbMat);
    keyboard.rotation.x = -Math.PI / 2;
    keyboard.position.set(0, 0.1025, -0.12);
    laptop.add(keyboard);

    const trackpad = new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.008, 0.32, 2, 0.012), metalTrim);
    trackpad.position.set(0, 0.102, 0.44);
    laptop.add(trackpad);

    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.55, 16), rubberDark);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0, 0.115, -0.6);
    laptop.add(hinge);

    const lid = new THREE.Group();
    lid.position.set(0, 0.115, -0.6);
    lid.rotation.x = -0.27;
    laptop.add(lid);

    const lidShell = new THREE.Mesh(new RoundedBoxGeometry(1.94, 1.22, 0.065, 4, 0.03), metalDark);
    lidShell.position.set(0, 0.61, 0);
    lid.add(lidShell);

    const lapScreenMat = new THREE.MeshBasicMaterial({ map: laptopTexture, toneMapped: false });
    const lapScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.82, 1.1), lapScreenMat);
    lapScreen.position.set(0, 0.61, 0.0345);
    lid.add(lapScreen);

    const lapCam = new THREE.Mesh(
      new THREE.CircleGeometry(0.014, 12),
      new THREE.MeshBasicMaterial({ color: 0x040807 })
    );
    lapCam.position.set(0, 1.185, 0.0348);
    lid.add(lapCam);

    scene.updateMatrixWorld(true);

    /* ---------- Lights ---------- */
    scene.add(new THREE.HemisphereLight(0xc9f5e1, 0x040807, 0.55));

    const keyLight = new THREE.DirectionalLight(0xe3fff2, 2.1);
    keyLight.position.set(-3.2, 5.2, 4.6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x4ade80, 0.9);
    rimLight.position.set(2.8, 2.4, -3.6);
    scene.add(rimLight);

    const fillLight = new THREE.DirectionalLight(0x8fb7ff, 0.35);
    fillLight.position.set(-4, 2, -2);
    scene.add(fillLight);

    const phoneLightPos = phoneTilt.localToWorld(new THREE.Vector3(0, 0.85, 0.55));
    const phoneLight = new THREE.PointLight(0x4ade80, 5.5, 4.2, 2);
    phoneLight.position.copy(phoneLightPos);
    scene.add(phoneLight);

    const lapLightPos = laptop.localToWorld(new THREE.Vector3(0, 0.92, -0.25));
    const lapLight = new THREE.PointLight(0x5ef2a0, 7, 4.8, 2);
    lapLight.position.copy(lapLightPos);
    scene.add(lapLight);

    /* ---------- Backdrop glow ---------- */
    const backdrop = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: backdropTexture,
        transparent: true,
        opacity: 0.42,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    backdrop.position.set(-0.2, 1.75, -4.6);
    backdrop.scale.set(13, 6.6, 1);
    scene.add(backdrop);

    /* ---------- Contact blobs ---------- */
    const blobMat = new THREE.MeshBasicMaterial({
      map: blobTexture,
      transparent: true,
      opacity: 0.85,
      depthWrite: false
    });
    const addBlob = (pos, sx, sz) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), blobMat);
      m.rotation.x = -Math.PI / 2;
      m.position.set(pos.x, 0.006, pos.z);
      m.scale.set(sx, sz, 1);
      scene.add(m);
    };
    addBlob(phone.localToWorld(new THREE.Vector3(0, 0, 0.05)), 1.9, 1.55);
    addBlob(laptop.localToWorld(new THREE.Vector3(0, 0, 0.05)), 3.4, 2.5);

    /* ---------- Particles ---------- */
    const P_COUNT = 150;
    const pPos = new Float32Array(P_COUNT * 3);
    const pData = [];
    for (let i = 0; i < P_COUNT; i++) {
      const x = -3.4 + Math.random() * 6.6;
      const y = 0.15 + Math.random() * 3.1;
      const z = -2.4 + Math.random() * 4.1;
      pPos[i * 3] = x;
      pPos[i * 3 + 1] = y;
      pPos[i * 3 + 2] = z;
      pData.push({
        x,
        y,
        z,
        speed: 0.04 + Math.random() * 0.08,
        phase: Math.random() * Math.PI * 2,
        amp: 0.05 + Math.random() * 0.12
      });
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const pMat = new THREE.PointsMaterial({
      map: dotTexture,
      color: 0x7df0b0,
      size: 0.055,
      sizeAttenuation: true,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    /* ---------- Cable ---------- */
    const cablePoints = [
      phone.localToWorld(new THREE.Vector3(0, 0.05, 0.333)),
      new THREE.Vector3(-1.58, 0.035, 1.32),
      new THREE.Vector3(-0.82, 0.035, 1.32),
      new THREE.Vector3(-0.02, 0.035, 1.08),
      new THREE.Vector3(0.52, 0.045, 0.58),
      new THREE.Vector3(0.46, 0.06, -0.02),
      laptop.localToWorld(new THREE.Vector3(-0.99, 0.07, 0.22))
    ];
    const cableCurve = new THREE.CatmullRomCurve3(cablePoints, false, "catmullrom", 0.55);
    const cable = new THREE.Mesh(
      new THREE.TubeGeometry(cableCurve, 140, 0.026, 8, false),
      new THREE.MeshStandardMaterial({ color: 0x111917, roughness: 0.5, metalness: 0.15 })
    );
    scene.add(cable);

    /* ============================================================
       Signal ribbon shader
       ============================================================ */
    const ribbonVertex = `
      attribute float aSide;
      attribute float aT;
      attribute vec3 aDir;
      uniform float uTime;
      uniform float uWaveAmp;
      uniform float uPhase;
      varying float vSide;
      varying float vT;
      void main() {
        vSide = aSide;
        vT = aT;
        float wave =
          sin(aT * 30.0 - uTime * 3.1 + uPhase) * 0.55 +
          sin(aT * 61.0 + uTime * 4.6 + uPhase * 1.7) * 0.27 +
          sin(aT * 12.0 - uTime * 1.3 + uPhase * 0.6) * 0.42;
        vec3 pos = position + aDir * wave * uWaveAmp;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `;

    const ribbonFragment = `
      uniform vec3 uColor;
      uniform float uTime;
      uniform float uReveal;
      uniform float uOpacity;
      varying float vSide;
      varying float vT;
      void main() {
        float edge = abs(vSide);
        float core = smoothstep(1.0, 0.12, edge);
        float glow = exp(-edge * 2.8);
        float pulse = 0.72 + 0.28 * sin(vT * 68.0 - uTime * 5.2 + vSide * 1.5);
        float rv = 1.0 - smoothstep(uReveal - 0.06, uReveal + 0.015, vT);
        rv *= smoothstep(0.0, 0.06, uReveal);
        float a = (core * 0.92 + glow * 0.26) * pulse * rv * uOpacity;
        vec3 col = mix(uColor, vec3(0.86, 1.0, 0.92), core * 0.32);
        gl_FragColor = vec4(col * (0.85 + core * 0.6), a);
      }
    `;

    const makeRibbonMaterial = (waveAmp, phase, opacity) =>
      new THREE.ShaderMaterial({
        vertexShader: ribbonVertex,
        fragmentShader: ribbonFragment,
        uniforms: {
          uTime: { value: 0 },
          uWaveAmp: { value: waveAmp },
          uPhase: { value: phase },
          uColor: { value: new THREE.Color().setRGB(0.12, 0.9, 0.4) },
          uReveal: { value: 0 },
          uOpacity: { value: opacity }
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });

    function buildRibbonGeometry(curve, segments, widthFn) {
      const count = (segments + 1) * 2;
      const positions = new Float32Array(count * 3);
      const dirs = new Float32Array(count * 3);
      const sides = new Float32Array(count);
      const ts = new Float32Array(count);
      const indices = [];
      const zAxis = new THREE.Vector3(0, 0, 1);
      const tan = new THREE.Vector3();
      const side = new THREE.Vector3();
      const p = new THREE.Vector3();

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        curve.getPointAt(t, p);
        curve.getTangentAt(t, tan);
        tan.normalize();
        side.crossVectors(tan, zAxis);
        if (side.lengthSq() < 1e-4) side.set(0, 1, 0);
        else side.normalize();
        const half = widthFn(t) * 0.5;
        for (let k = 0; k < 2; k++) {
          const sgn = k === 0 ? -1 : 1;
          const vi = i * 2 + k;
          positions[vi * 3] = p.x + side.x * half * sgn;
          positions[vi * 3 + 1] = p.y + side.y * half * sgn;
          positions[vi * 3 + 2] = p.z + side.z * half * sgn;
          dirs[vi * 3] = side.x;
          dirs[vi * 3 + 1] = side.y;
          dirs[vi * 3 + 2] = side.z;
          sides[vi] = sgn;
          ts[vi] = t;
        }
      }
      for (let i = 0; i < segments; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("aDir", new THREE.BufferAttribute(dirs, 3));
      geo.setAttribute("aSide", new THREE.BufferAttribute(sides, 1));
      geo.setAttribute("aT", new THREE.BufferAttribute(ts, 1));
      geo.setIndex(indices);
      geo.computeBoundingSphere();
      return geo;
    }

    /* ---------- Main ribbon: phone -> laptop hub ---------- */
    const phoneSource = phoneTilt.localToWorld(new THREE.Vector3(0.18, 1.05, 0.12));
    const hub = lid.localToWorld(new THREE.Vector3(0, 1.34, 0.3));
    const lidNormal = new THREE.Vector3(0, 0, 1)
      .applyQuaternion(lid.getWorldQuaternion(new THREE.Quaternion()))
      .normalize();

    const mainCurve = new THREE.CatmullRomCurve3(
      [
        phoneSource.clone(),
        new THREE.Vector3(-1.28, 1.62, 0.72),
        new THREE.Vector3(-0.62, 2.0, 0.44),
        new THREE.Vector3(0.12, 2.04, 0.04),
        new THREE.Vector3(0.84, 1.86, -0.46),
        hub.clone()
      ],
      false,
      "catmullrom",
      0.5
    );
    const mainMat = makeRibbonMaterial(0.09, 0, 1);
    const mainRibbon = new THREE.Mesh(
      buildRibbonGeometry(mainCurve, 210, (t) => {
        const s = Math.min(Math.max(t, 0.0001), 0.9999);
        return 0.065 + 0.29 * Math.pow(Math.sin(Math.PI * s), 0.5) * (1 - 0.3 * t);
      }),
      mainMat
    );
    mainRibbon.frustumCulled = false;
    scene.add(mainRibbon);

    /* ---------- Hub + endpoints glow ---------- */
    const hubGlowMat = new THREE.SpriteMaterial({
      map: dotTexture,
      color: 0x86efac,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    const hubGlow = new THREE.Sprite(hubGlowMat);
    hubGlow.position.copy(hub);
    hubGlow.scale.setScalar(0.55);
    scene.add(hubGlow);

    const hubCoreMat = new THREE.MeshBasicMaterial({
      color: 0xb9ffd6,
      transparent: true,
      opacity: 0,
      toneMapped: false
    });
    const hubCore = new THREE.Mesh(new THREE.SphereGeometry(0.04, 14, 14), hubCoreMat);
    hubCore.position.copy(hub);
    scene.add(hubCore);

    /* ---------- Branches: hub -> laptop mixer columns ---------- */
    const branches = [];
    const lidTargets = [-0.52, 0, 0.52].map((x) => lid.localToWorld(new THREE.Vector3(x, 0.56, 0.09)));
    const lateral = [-0.14, 0, 0.14];

    lidTargets.forEach((target, j) => {
      const mid = hub.clone().lerp(target, 0.52);
      mid.addScaledVector(lidNormal, 0.5 + j * 0.05);
      mid.y += 0.22;
      mid.x += lateral[j];
      const curve = new THREE.QuadraticBezierCurve3(hub.clone(), mid, target.clone());
      const geo = buildRibbonGeometry(curve, 72, (t) => {
        const s = Math.min(Math.max(t, 0.0001), 0.9999);
        return 0.032 + 0.105 * Math.pow(Math.sin(Math.PI * s), 0.55);
      });
      const mat = makeRibbonMaterial(0.05, 1.7 + j * 1.3, 0.95);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      scene.add(mesh);

      const endGlowMat = new THREE.SpriteMaterial({
        map: dotTexture,
        color: 0x86efac,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const endGlow = new THREE.Sprite(endGlowMat);
      endGlow.position.copy(target);
      endGlow.scale.setScalar(0.32);
      scene.add(endGlow);

      branches.push({ mesh, mat, endGlow, endGlowMat, curve, target });
    });

    /* ---------- Speaker ripples on the desk ---------- */
    const rippleCenter = laptop.localToWorld(new THREE.Vector3(0, 0.014, 0.18));
    const ringGeo = new THREE.RingGeometry(0.955, 1.0, 72);
    const ripples = [];
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x4ade80,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(ringGeo, mat);
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.set(rippleCenter.x, 0.014, rippleCenter.z);
      scene.add(mesh);
      ripples.push({ mesh, mat, offset: i / 4 });
    }

    /* ============================================================
       Camera shots
       ============================================================ */
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const SHOTS = {
      desktop: [
        { pos: V(0.45, 2.35, 9.1), target: V(-1.95, 0.9, -0.05), fov: 36 },
        { pos: V(-0.55, 1.22, 3.42), target: V(-1.26, 0.82, 0.56), fov: 33 },
        { pos: V(0.05, 2.45, 5.15), target: V(-0.35, 1.38, 0), fov: 34 },
        { pos: V(2.4, 1.52, 2.95), target: V(0.92, 0.8, -0.88), fov: 33 },
        { pos: V(0.9, 2.3, 9.0), target: V(-1.85, 0.88, -0.05), fov: 36 }
      ],
      mobile: [
        { pos: V(0.15, 2.9, 12.0), target: V(-0.1, 1.05, -0.1), fov: 46 },
        { pos: V(-0.75, 1.4, 4.7), target: V(-1.68, 0.92, 0.55), fov: 40 },
        { pos: V(0.2, 2.85, 13.0), target: V(-0.12, 1.2, 0), fov: 44 },
        { pos: V(2.1, 1.8, 5.45), target: V(1.1, 0.95, -0.95), fov: 40 },
        { pos: V(0.3, 2.9, 12.3), target: V(-0.1, 1.0, -0.1), fov: 46 }
      ]
    };

    /* ============================================================
       State + UI
       ============================================================ */
    const beatEls = $$(".im-beat");
    const ticks = $$(".im-tick");
    const hudLabel = $(".im-hud-label");
    const BEAT_COPY = ["left", "right", "left", "left", "left"];
    const BEAT_LABELS = [
      "FIG 01 // CONCURRENT SIGNAL BRIDGE",
      "FIG 02 // CAPTURE — 48 KHZ",
      "FIG 03 // BRIDGE — SUB 18 MS",
      "FIG 04 // MIX — CONCURRENT OUTPUT",
      "FIG 05 // READY — v4.0.0"
    ];

    let currentBeat = -1;
    function setBeat(idx) {
      if (idx === currentBeat) return;
      currentBeat = idx;
      beatEls.forEach((el) => el.classList.toggle("is-active", Number(el.dataset.beat) === idx));
      ticks.forEach((tick, i) => tick.classList.toggle("is-active", i === idx));
      stage.dataset.beat = String(idx);
      stage.dataset.copy = BEAT_COPY[idx] || "left";
      if (hudLabel) hudLabel.textContent = BEAT_LABELS[idx] || BEAT_LABELS[0];
    }

    let W = 0;
    let H = 0;
    let isSmall = false;
    function resize() {
      const w = stage.clientWidth || window.innerWidth;
      const h = stage.clientHeight || window.innerHeight;
      if (!w || !h) return;
      W = w;
      H = h;
      isSmall = w <= 820;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSmall ? 1.5 : 2));
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      if (isSmall) camera.setViewOffset(w, h, 0, h * 0.13, w, h);
      else camera.clearViewOffset();
      camera.updateProjectionMatrix();
    }
    resize();
    window.addEventListener("resize", resize);
    if (typeof ResizeObserver !== "undefined") {
      new ResizeObserver(resize).observe(stage);
    }

    let visible = true;
    if (typeof IntersectionObserver !== "undefined") {
      const io = new IntersectionObserver(
        (entries) => {
          visible = entries[0].isIntersecting;
        },
        { threshold: 0 }
      );
      io.observe(section);
    }

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = motionQuery.matches;
    if (motionQuery.addEventListener) {
      motionQuery.addEventListener("change", (e) => {
        reduced = e.matches;
      });
    }

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    window.addEventListener(
      "pointermove",
      (e) => {
        if (e.pointerType && e.pointerType !== "mouse" && e.pointerType !== "pen") return;
        pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
      },
      { passive: true }
    );

    /* ============================================================
       Loop
       ============================================================ */
    const clock = new THREE.Clock();
    const lookTarget = new THREE.Vector3();
    let time = 0;
    let beatF = 0;
    let screenAcc = 1;
    let firstFrame = true;

    function frame() {
      requestAnimationFrame(frame);
      const dt = Math.min(clock.getDelta(), 0.05);
      if (!visible) return;
      time += dt;

      /* Progress over the tall wrapper */
      const total = wrapper.offsetHeight - stage.offsetHeight;
      const rect = wrapper.getBoundingClientRect();
      const scrolled = clamp(-rect.top, 0, Math.max(total, 0));
      const p = total > 0 ? scrolled / total : 0;
      const targetBeatF = p * 4;

      if (reduced) {
        beatF = Math.round(targetBeatF);
      } else {
        beatF += (targetBeatF - beatF) * (1 - Math.exp(-dt * 7));
        if (Math.abs(targetBeatF - beatF) < 0.0004) beatF = targetBeatF;
      }

      const bf = clamp(beatF, 0, 4);
      const i0 = Math.min(3, Math.floor(bf));
      const localT = bf - i0;
      let s = localT * localT * (3 - 2 * localT);
      if (!reduced) {
        const holdT = clamp((localT - 0.12) / 0.76, 0, 1);
        s = holdT * holdT * (3 - 2 * holdT);
      }

      const shots = isSmall ? SHOTS.mobile : SHOTS.desktop;
      const sa = shots[i0];
      const sb = shots[i0 + 1];
      camera.position.lerpVectors(sa.pos, sb.pos, s);
      lookTarget.lerpVectors(sa.target, sb.target, s);
      if (!reduced) {
        pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 4));
        pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 4));
        camera.position.x += pointer.x * 0.16;
        camera.position.y += -pointer.y * 0.09 + Math.sin(time * 0.45) * 0.025;
        camera.position.z += Math.abs(pointer.x) * 0.04;
        lookTarget.x += pointer.x * 0.06;
        lookTarget.y += -pointer.y * 0.03;
      }
      const fov = sa.fov + (sb.fov - sa.fov) * s;
      camera.fov = fov;
      camera.updateProjectionMatrix();
      camera.lookAt(lookTarget);

      /* Copy beats */
      const uiBeat = clamp(Math.floor(bf + 0.28), 0, 4);
      setBeat(uiBeat);

      /* Ribbon reveals */
      const waveTime = reduced ? 1.4 : time;
      let mainReveal;
      if (reduced) mainReveal = uiBeat >= 1 ? 1.1 : 0.62;
      else mainReveal = 0.46 + 0.68 * smoothstep(0, 0.62, beatF);
      mainMat.uniforms.uTime.value = waveTime;
      mainMat.uniforms.uReveal.value = mainReveal;

      const hubO = smoothstep(0.86, 1.04, mainReveal);
      hubCoreMat.opacity = hubO;
      hubGlowMat.opacity = hubO * 0.85;
      const hubScale = 0.55 + (reduced ? 0 : Math.sin(time * 2.4) * 0.05);
      hubGlow.scale.setScalar(hubScale);
      hubCore.visible = hubO > 0.01;

      branches.forEach((b, j) => {
        const t0 = 2.3 + j * 0.08;
        const t1 = 2.82 + j * 0.08;
        const r = reduced ? (uiBeat >= 3 ? 1.1 : 0) : 1.1 * smoothstep(t0, t1, beatF);
        b.mat.uniforms.uTime.value = waveTime;
        b.mat.uniforms.uReveal.value = r;
        const eo = smoothstep(0.78, 1.08, r) * (reduced ? 0.7 : 0.5 + 0.2 * Math.sin(time * 2 + j));
        b.endGlowMat.opacity = eo;
      });

      /* Lights */
      if (reduced) {
        phoneLight.intensity = 5.5;
        lapLight.intensity = 7;
      } else {
        phoneLight.intensity = 5.5 + Math.sin(time * 2.1) * 0.5;
        lapLight.intensity = 7 + Math.sin(time * 1.7 + 1) * 0.6;
      }

      /* Ripples */
      const rippleStrength = reduced ? (uiBeat >= 3 ? 1 : 0.15) : 0.15 + 0.85 * smoothstep(2.3, 3.15, beatF);
      ripples.forEach((r) => {
        const phase = reduced ? (r.offset + 0.35) % 1 : (time * 0.42 + r.offset) % 1;
        const sc = 0.42 + phase * 1.35;
        r.mesh.scale.set(sc, sc, sc);
        r.mat.opacity = Math.pow(1 - phase, 1.7) * 0.5 * rippleStrength;
      });

      /* Particles */
      for (let i = 0; i < P_COUNT; i++) {
        const d = pData[i];
        if (!reduced) {
          d.y += d.speed * dt;
          if (d.y > 3.5) d.y = 0.08;
        }
        pPos[i * 3] = d.x + (reduced ? 0 : Math.sin(time * 0.35 + d.phase) * d.amp);
        pPos[i * 3 + 1] = d.y;
        pPos[i * 3 + 2] = d.z + (reduced ? 0 : Math.cos(time * 0.3 + d.phase) * d.amp * 0.6);
      }
      pGeo.attributes.position.needsUpdate = true;

      /* Animated screen textures (throttled to ~30fps) */
      screenAcc += dt;
      if (screenAcc >= 1 / 30) {
        screenAcc = 0;
        const st = reduced ? 2.2 : time;
        drawPhone(st);
        phoneTexture.needsUpdate = true;
        drawLaptop(st);
        laptopTexture.needsUpdate = true;
      }

      renderer.render(scene, camera);
      if (firstFrame) {
        firstFrame = false;
        window.clearTimeout(failTimer);
        section.classList.add("is-ready");
      }
    }

    setBeat(0);
    requestAnimationFrame(frame);
  }
})();
