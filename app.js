(() => {
  "use strict";

  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

  /* ---------- Header state + mobile nav ---------- */
  const header = $("#site-header");
  const nav = $("#site-nav");
  const navToggle = $("#nav-toggle");

  const onScroll = () => {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  function closeNav() {
    if (!nav || !navToggle) return;
    nav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
    navToggle.setAttribute("aria-label", "Open menu");
  }

  if (nav && navToggle) {
    navToggle.addEventListener("click", () => {
      const open = nav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
      navToggle.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    });
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a")) closeNav();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeNav();
    });
    document.addEventListener("click", (e) => {
      if (!nav.classList.contains("is-open")) return;
      if (!e.target.closest("#site-nav") && !e.target.closest("#nav-toggle")) closeNav();
    });
    window.addEventListener("resize", () => {
      if (window.innerWidth > 880) closeNav();
    });
  }

  /* ---------- Demo: transport modes ---------- */
  const transportData = {
    auto: {
      title: "mac-audio-test --auto",
      sub: "USB-C (ADB Forward) + Wi-Fi",
      stepLink: "USB_ADB / UDP",
      output: `<span class="t-prompt">$</span> mac-audio-test --auto
<span class="t-dim">[info]</span> scanning adb devices... found <span class="t-ok">Pixel_8_Pro</span>
<span class="t-dim">[info]</span> adb reverse tcp:7878 tcp:7878 &amp; tcp:7879 tcp:7879
<span class="t-dim">[link]</span> Bonjour _soundapp._tcp advertised (Wi-Fi + Tailscale)
<span class="t-dim">[mix]</span>  routed straight to <span class="t-strong">Default Audio Output (cpal)</span>
<span class="t-ok">[ok]</span>   streaming concurrent audio.`
    },
    usb: {
      title: "mac-audio-test --usb",
      sub: "USB-C 48kHz Stereo PCM",
      stepLink: "USB_PCM",
      output: `<span class="t-prompt">$</span> mac-audio-test --usb
<span class="t-dim">[pass]</span> ADB device authorized
<span class="t-dim">[info]</span> uncompressed 48kHz stereo i16 PCM over TCP :7878
<span class="t-ok">[ok]</span>   lossless USB audio bridge running.`
    },
    wifi: {
      title: "mac-audio-test --wifi",
      sub: "Wi-Fi / Tailscale (UDP Opus)",
      stepLink: "WIFI_OPUS",
      output: `<span class="t-prompt">$</span> mac-audio-test --wifi
<span class="t-dim">[info]</span> Bonjour _soundapp._tcp ready on :7878 (128 kbps Opus)
<span class="t-dim">[info]</span> dynamic jitter buffer + Packet Loss Concealment active
<span class="t-ok">[ok]</span>   wireless concurrent stream active.`
    },
    adb: {
      title: "mac-audio-test --adb",
      sub: "Zero-App ADB (REMOTE_SUBMIX)",
      stepLink: "ADB_SUBMIX",
      output: `<span class="t-prompt">$</span> mac-audio-test --adb
<span class="t-dim">[info]</span> launching assets/adb-audio-server.jar via app_process
<span class="t-dim">[info]</span> capturing REMOTE_SUBMIX (no APK required)
<span class="t-ok">[ok]</span>   zero-app ADB stream active.`
    },
    doctor: {
      title: "mac-audio-test --doctor",
      sub: "8-Point Diagnostics",
      stepLink: "SYS_CHECK",
      output: `<span class="t-prompt">$</span> mac-audio-test --doctor
<span class="t-ok">[pass]</span> audio output device: CoreAudio (48000 Hz)
<span class="t-ok">[pass]</span> ports 7878 / 7879 available &amp; firewall ready
<span class="t-ok">[pass]</span> ADB device &amp; reverse tunnels verified
<span class="t-ok">[ok]</span>   Summary: 8 PASS, 0 WARN, 0 FAIL`
    }
  };

  const transportTabs = $$(".transport-tab");
  const terminalTitle = $("#terminal-title");
  const terminalOutput = $("#terminal-output");
  const diagramSub = $("#diagram-transport-sub");
  const stepLinkSub = $("#step-link-sub");

  function selectTransport(key) {
    const data = transportData[key];
    if (!data) return;
    transportTabs.forEach((b) => {
      const active = b.dataset.transport === key;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    });
    if (terminalTitle) terminalTitle.textContent = data.title;
    if (diagramSub) diagramSub.textContent = data.sub;
    if (stepLinkSub) stepLinkSub.textContent = data.stepLink;
    if (terminalOutput) terminalOutput.innerHTML = data.output;
  }

  transportTabs.forEach((btn) =>
    btn.addEventListener("click", () => selectTransport(btn.dataset.transport))
  );
  if (transportTabs.length) selectTransport("auto");

  /* ---------- Install: OS tabs + download links ---------- */
  const osInstallData = {
    macos: {
      file: "SoundApp-4.0.0-macOS-arm64.dmg",
      href: "/downloads/SoundApp-4.0.0-macOS-arm64.dmg",
      label: "macOS",
      title: "macOS 13+ (Apple Silicon)",
      backend: "COREAUDIO DIRECT MIX",
      pkgLabel: "DIRECT .DMG",
      step1Title: "Open SoundApp DMG",
      step1Desc: "Drag Sound App.app to Applications. Optional: brew install android-platform-tools for USB mode.",
      step2Title: "Direct Audio Mixing",
      step2Desc: "Streams straight into CoreAudio via cpal — mixes with Mac audio without virtual drivers.",
      step3Title: "Run Diagnostics",
      step3Cmd: "$ mac-audio-test --doctor",
      arch: "MACOS ARM64 // v4.0.0"
    },
    linux: {
      file: "Q-Audio-4.0.0-linux-x86_64.tar.gz",
      href: "/downloads/Q-Audio-4.0.0-linux-x86_64.tar.gz",
      label: "Linux",
      title: "Linux (x86_64)",
      backend: "ALSA / PIPEWIRE / PULSE",
      pkgLabel: "DIRECT .TAR.GZ",
      step1Title: "Extract Archive",
      step1Desc: "Extract Q-Audio-4.0.0-linux-x86_64.tar.gz and run the mac-audio-test binary (--tray for tray UI).",
      step2Title: "Direct Audio Mixing",
      step2Desc: "Streams directly into ALSA, PipeWire, or PulseAudio without creating virtual audio sinks.",
      step3Title: "Start Concurrent Stream",
      step3Cmd: "$ ./mac-audio-test --auto --tray",
      arch: "LINUX X86_64 // v4.0.0"
    },
    windows: {
      file: "Q-Audio-4.0.0-windows-x86_64.zip",
      href: "/downloads/Q-Audio-4.0.0-windows-x86_64.zip",
      label: "Windows",
      title: "Windows 10 / 11 (x64)",
      backend: "WASAPI DIRECT MIX",
      pkgLabel: "DIRECT .ZIP",
      step1Title: "Extract & Run",
      step1Desc: "Unzip Q-Audio-4.0.0-windows-x86_64.zip and launch mac-audio-test.exe --tray.",
      step2Title: "Direct Audio Mixing",
      step2Desc: "Streams directly into your default Windows WASAPI playback device alongside games and apps.",
      step3Title: "Verify Device Link",
      step3Cmd: "$ mac-audio-test.exe --doctor",
      arch: "WINDOWS X64 // v4.0.0"
    },
    android: {
      file: "Q-Audio-4.0.0-android.apk",
      href: "/downloads/Q-Audio-4.0.0-android.apk",
      label: "Android",
      title: "Android 10+ (API 29+)",
      backend: "MEDIAPROJECTION / OPUS",
      pkgLabel: "DIRECT .APK",
      step1Title: "Install Q Audio APK",
      step1Desc: "Install Q-Audio-4.0.0-android.apk on your phone, or skip the APK using --adb mode on desktop.",
      step2Title: "Auto-Discovery",
      step2Desc: "Select USB, Wi-Fi (Bonjour/NSD), or Tailscale and tap Start Streaming. Pause/resume anytime.",
      step3Title: "Quick Settings Tile",
      step3Cmd: "$ adb install Q-Audio-4.0.0-android.apk",
      arch: "ANDROID APK // v4.0.0"
    }
  };

  const osTabs = $$(".os-tab");
  const osPanel = $("#os-panel");
  const installActionBtn = $("#install-action-btn");

  function selectOsTab(os) {
    const data = osInstallData[os] || osInstallData.macos;
    osTabs.forEach((tab) => {
      const active = tab.dataset.os === os;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", String(active));
      tab.setAttribute("tabindex", active ? "0" : "-1");
    });
    if (osPanel) osPanel.setAttribute("aria-labelledby", "tab-" + os);

    const setText = (id, text) => {
      const el = document.getElementById(id);
      if (el) el.textContent = text;
    };

    setText("os-title", data.title);
    setText("os-backend", data.backend);
    setText("os-pkg-label", data.pkgLabel);
    setText("os-step1-title", data.step1Title);
    setText("os-step1-desc", data.step1Desc);
    setText("os-step2-title", data.step2Title);
    setText("os-step2-desc", data.step2Desc);
    setText("os-step3-title", data.step3Title);
    setText("os-step3-cmd", data.step3Cmd);
    setText("os-arch", data.arch);

    const installCmd = $("#install-cmd");
    if (installCmd) installCmd.textContent = "$ " + data.file;

    if (installActionBtn) {
      installActionBtn.setAttribute("href", data.href);
      installActionBtn.setAttribute("download", data.file);
    }
  }

  osTabs.forEach((btn, idx) => {
    btn.addEventListener("click", () => selectOsTab(btn.dataset.os));
    btn.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      const dir = e.key === "ArrowRight" ? 1 : -1;
      const next = osTabs[(idx + dir + osTabs.length) % osTabs.length];
      selectOsTab(next.dataset.os);
      next.focus();
    });
  });

  const ua = (navigator.userAgent || "").toLowerCase();
  const detectedOs = ua.includes("android")
    ? "android"
    : ua.includes("win")
      ? "windows"
      : ua.includes("linux")
        ? "linux"
        : "macos";
  const detectedData = osInstallData[detectedOs];

  $$("[data-os-download]").forEach((el) => {
    el.setAttribute("href", detectedData.href);
    el.setAttribute("download", detectedData.file);
    const template = el.dataset.osLabel;
    if (template) el.textContent = template.replace("%s", detectedData.label);
  });

  if (osTabs.length) selectOsTab(detectedOs);

  /* ---------- Safety net: plain fallback if WebGL scene never boots ---------- */
  window.setTimeout(() => {
    const bridge = document.getElementById("bridge");
    if (!bridge) return;
    if (!bridge.classList.contains("is-ready") && !bridge.classList.contains("is-plain")) {
      bridge.classList.add("is-plain");
    }
  }, 10000);
})();
