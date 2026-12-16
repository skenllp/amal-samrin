/* ==========================================================================
   Amal & Samrin — Wedding Invitation
   Page turn · swipe · countdown · golden dust · optional music
   ========================================================================== */
(() => {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const body = document.body;
  const book = $("#book");
  const page1 = $("#page1");
  const page2 = $("#page2");
  const scroller = $(".details-scroll");
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TURN_MS = reduceMotion ? 600 : 1450;

  /* ---------------------------------------------------------------------
     1. Smooth fade-in once fonts and the artwork are ready
     --------------------------------------------------------------------- */
  const waitImage = (src) =>
    new Promise((res) => {
      const img = new Image();
      img.onload = img.onerror = res;
      img.src = src;
    });

  const bgSrc = (() => {
    const c = document.createElement("canvas");
    return c.toDataURL && c.toDataURL("image/webp").startsWith("data:image/webp")
      ? "assets/background.webp"
      : "assets/background.png";
  })();

  Promise.race([
    Promise.all([document.fonts ? document.fonts.ready : Promise.resolve(), waitImage(bgSrc)]),
    new Promise((res) => setTimeout(res, 2800)),
  ]).then(() => requestAnimationFrame(() => body.classList.add("is-ready")));

  /* ---------------------------------------------------------------------
     2. Page turn
     --------------------------------------------------------------------- */
  let current = 1;
  let busy = false;
  let pushed = false;

  function setInert(el, on) {
    if (on) {
      el.setAttribute("inert", "");
      el.setAttribute("aria-hidden", "true");
    } else {
      el.removeAttribute("inert");
      el.removeAttribute("aria-hidden");
    }
  }

  function goTo(n, { fromHistory = false } = {}) {
    if (n === current || busy) return;
    busy = true;
    current = n;

    if (n === 2) {
      scroller.scrollTop = 0;
      page2.classList.add("is-active");
      book.classList.add("turned");
      setInert(page2, false);
      setInert(page1, true);
      if (!fromHistory) {
        history.pushState({ page: 2 }, "", "#details");
        pushed = true;
      }
      setTimeout(() => $("#btnBack").focus({ preventScroll: true }), TURN_MS);
    } else {
      book.classList.remove("turned");
      setInert(page1, false);
      setInert(page2, true);
      // let the details fade as the cover closes over them, so they reveal afresh next time
      setTimeout(() => page2.classList.remove("is-active"), TURN_MS * 0.55);
      if (!fromHistory && location.hash === "#details") {
        history.replaceState({ page: 1 }, "", location.pathname + location.search);
      }
    }
    setTimeout(() => (busy = false), TURN_MS * 0.9);
  }

  function next() { goTo(2); }
  function back() {
    if (current !== 2) return;
    if (pushed && history.state && history.state.page === 2) {
      pushed = false;
      history.back(); // popstate turns the page
    } else {
      goTo(1);
    }
  }

  $("#btnDetails").addEventListener("click", next);
  $("#btnBack").addEventListener("click", back);

  window.addEventListener("popstate", (e) => {
    const target = e.state && e.state.page === 2 ? 2 : 1;
    if (target !== current) {
      busy = false;
      goTo(target, { fromHistory: true });
    }
  });

  // Opened directly on #details → show the details page straight away
  if (location.hash === "#details") {
    history.replaceState({ page: 2 }, "", "#details");
    book.style.setProperty("--turn", "0s");
    goTo(2, { fromHistory: true });
    requestAnimationFrame(() => requestAnimationFrame(() => book.style.removeProperty("--turn")));
  } else {
    history.replaceState({ page: 1 }, "", location.pathname + location.search);
  }

  document.addEventListener("keydown", (e) => {
    if (e.target.closest && e.target.closest("input, textarea")) return;
    if (e.key === "ArrowRight" || e.key === "PageDown") next();
    if (e.key === "ArrowLeft" || e.key === "Escape" || e.key === "PageUp") back();
  });

  /* ---------------------------------------------------------------------
     3. Swipe left / right (touch, pen and mouse drag)
     --------------------------------------------------------------------- */
  let sx = 0, sy = 0, st = 0, tracking = false;

  const beginSwipe = (x, y) => { tracking = true; sx = x; sy = y; st = performance.now(); };
  const endSwipe = (x, y) => {
    if (!tracking) return;
    tracking = false;
    const dx = x - sx;
    const dy = y - sy;
    const dt = performance.now() - st;
    if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.4 || dt > 900) return;
    if (dx < 0 && current === 1) next();
    else if (dx > 0 && current === 2) back();
  };

  // Touch screens
  book.addEventListener("touchstart", (e) => {
    if (e.touches.length > 1) { tracking = false; return; }
    const t = e.changedTouches[0];
    beginSwipe(t.clientX, t.clientY);
  }, { passive: true });
  book.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0];
    endSwipe(t.clientX, t.clientY);
  }, { passive: true });
  book.addEventListener("touchcancel", () => (tracking = false), { passive: true });

  // Mouse / pen drag on desktop
  book.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "touch" || e.button !== 0) return;
    beginSwipe(e.clientX, e.clientY);
  });
  book.addEventListener("pointerup", (e) => {
    if (e.pointerType === "touch") return;
    endSwipe(e.clientX, e.clientY);
  });

  // Fade the bottom edge only while there is more to scroll to
  function updateScrollHint() {
    const more = scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop > 6;
    scroller.classList.toggle("has-more", more);
  }
  scroller.addEventListener("scroll", updateScrollHint, { passive: true });
  window.addEventListener("resize", updateScrollHint);
  setTimeout(updateScrollHint, 300);

  /* ---------------------------------------------------------------------
     4. Countdown → 27 Dec 2026, 5:00 PM IST
     --------------------------------------------------------------------- */
  const TARGET = Date.parse("2026-12-27T17:00:00+05:30");
  const cdEls = {
    d: $('[data-unit="d"]'),
    h: $('[data-unit="h"]'),
    m: $('[data-unit="m"]'),
    s: $('[data-unit="s"]'),
  };
  const pad = (n) => String(n).padStart(2, "0");
  let cdTimer;

  function tick() {
    const diff = TARGET - Date.now();
    if (diff <= 0) {
      $("#cdGrid").hidden = true;
      $("#cdDone").hidden = false;
      clearInterval(cdTimer);
      return;
    }
    const s = Math.floor(diff / 1000);
    const vals = {
      d: String(Math.floor(s / 86400)).padStart(2, "0"),
      h: pad(Math.floor((s % 86400) / 3600)),
      m: pad(Math.floor((s % 3600) / 60)),
      s: pad(s % 60),
    };
    for (const k in vals) if (cdEls[k].textContent !== vals[k]) cdEls[k].textContent = vals[k];
  }
  tick();
  cdTimer = setInterval(tick, 1000);

  /* ---------------------------------------------------------------------
     5. Floating golden dust
     --------------------------------------------------------------------- */
  const canvas = $("#dust");
  const ctx = canvas.getContext("2d");
  let W = 0, H = 0, DPR = 1, motes = [], raf = 0, last = 0;

  // pre-rendered soft gold sprite
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 32;
  (() => {
    const g = sprite.getContext("2d");
    const grd = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    grd.addColorStop(0, "rgba(255,240,200,1)");
    grd.addColorStop(0.25, "rgba(232,198,120,.85)");
    grd.addColorStop(0.6, "rgba(206,166,88,.25)");
    grd.addColorStop(1, "rgba(206,166,88,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 32, 32);
  })();

  const rand = (a, b) => a + Math.random() * (b - a);
  function makeMote(anywhere) {
    return {
      x: rand(0, W),
      y: anywhere ? rand(0, H) : H + rand(4, 40),
      r: rand(1.2, 3.6),
      vy: rand(6, 16),          // px / second, rising
      sway: rand(6, 18),
      freq: rand(0.15, 0.4),
      phase: rand(0, Math.PI * 2),
      tw: rand(0.6, 1.6),
      a: rand(0.25, 0.75),
    };
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = rect.width; H = rect.height;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const count = Math.round(Math.min(46, (W * H) / 9000));
    motes = Array.from({ length: count }, () => makeMote(true));
  }

  function frame(t) {
    const dt = Math.min(0.05, (t - (last || t)) / 1000);
    last = t;
    ctx.clearRect(0, 0, W, H);
    const time = t / 1000;
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      m.y -= m.vy * dt;
      if (m.y < -20) { motes[i] = makeMote(false); continue; }
      const x = m.x + Math.sin(time * m.freq * Math.PI * 2 + m.phase) * m.sway;
      const fade = Math.min(1, m.y / (H * 0.25)) * Math.min(1, (H - m.y + 40) / 120);
      const alpha = m.a * (0.55 + 0.45 * Math.sin(time * m.tw * 2 + m.phase)) * Math.max(0, fade);
      if (alpha <= 0.01) continue;
      ctx.globalAlpha = alpha;
      const s = m.r * 4;
      ctx.drawImage(sprite, x - s / 2, m.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }

  function startDust() {
    if (reduceMotion || raf) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  }
  function stopDust() {
    cancelAnimationFrame(raf);
    raf = 0;
  }

  resize();
  let rT;
  window.addEventListener("resize", () => {
    clearTimeout(rT);
    rT = setTimeout(resize, 150);
  });
  startDust();

  /* ---------------------------------------------------------------------
     6. Background music — starts automatically.
        Phones and most browsers block sound until the guest first touches
        the page, so if the autoplay attempt is refused the music begins on
        the very first tap, swipe or key press. The button mutes / unmutes.
        Web Audio gives a gap-free loop; <audio> is the fallback.
     --------------------------------------------------------------------- */
  const btnMusic = $("#btnMusic");
  const audioEl = $("#music");
  const SRC = audioEl.getAttribute("src");
  const LOOP_START = 1.0;   // the supplied file holds 1 s pre-roll + a 32 s seamless loop
  const LOOP_LEN = 32.0;
  const VOLUME = 0.7;
  const AC = window.AudioContext || window.webkitAudioContext;

  let actx = null, gain = null, source = null, buffer = null, loading = null;
  let useFallback = !AC;
  let playing = false;      // music is (meant to be) audible right now
  let wanted = true;        // false once the guest mutes it
  let pausedByHide = false;

  function setUI(on) {
    btnMusic.classList.toggle("is-playing", on);
    btnMusic.setAttribute("aria-pressed", String(on));
    btnMusic.setAttribute("aria-label", on ? "Mute background music" : "Play background music");
  }

  function ensureContext() {
    if (actx) return;
    actx = new AC();
    gain = actx.createGain();
    gain.gain.value = 0;
    gain.connect(actx.destination);
  }

  function loadBuffer() {
    if (!loading) {
      loading = fetch(SRC)
        .then((r) => { if (!r.ok) throw new Error("music " + r.status); return r.arrayBuffer(); })
        .then((data) => new Promise((ok, fail) => actx.decodeAudioData(data, ok, fail)))
        .then((b) => (buffer = b));
    }
    return loading;
  }

  function startSource() {
    if (source || !buffer) return;
    source = actx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    // The supplied track loops gap-free; any replacement track simply loops whole
    const isSupplied = Math.abs(buffer.duration - (LOOP_LEN + 2)) < 0.4;
    if (isSupplied) {
      source.loopStart = LOOP_START;
      source.loopEnd = LOOP_START + LOOP_LEN;
    }
    source.connect(gain);
    source.start(0, isSupplied ? LOOP_START : 0);
  }

  function rampTo(v, sec) {
    const now = actx.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(v, now + sec);
  }

  let fadeTimer;
  function fadeEl(to, ms, done) {
    clearInterval(fadeTimer);
    const from = audioEl.volume, t0 = performance.now();
    fadeTimer = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / ms);
      audioEl.volume = from + (to - from) * p;
      if (p >= 1) { clearInterval(fadeTimer); done && done(); }
    }, 40);
  }

  // Starts the sound. Must be called with audio already unlocked (autoplay allowed or inside a gesture).
  async function begin() {
    if (playing || !wanted) return;
    playing = true;
    setUI(true);
    disarm();
    if (!useFallback) {
      try {
        if (!buffer) {
          btnMusic.classList.add("is-loading");
          await loadBuffer();
          btnMusic.classList.remove("is-loading");
        }
        if (!playing) return;           // muted while loading
        startSource();
        rampTo(VOLUME, 2.2);
        return;
      } catch (err) {
        btnMusic.classList.remove("is-loading");
        useFallback = true;
      }
    }
    try {
      audioEl.volume = 0;
      await audioEl.play();
      fadeEl(VOLUME, 1800);
    } catch (err) {
      playing = false;
      setUI(false);
      arm();
    }
  }

  // Called from a user gesture (or the autoplay attempt): unlock audio, then begin.
  function unlockAndPlay() {
    if (playing || !wanted) return;
    if (!useFallback) {
      ensureContext();
      const r = actx.resume();          // must run synchronously inside the gesture
      if (actx.state === "running") begin();
      else if (r && r.then) r.then(() => { if (actx.state === "running") begin(); }).catch(() => {});
    } else {
      begin();
    }
  }

  function mute() {
    playing = false;
    setUI(false);
    if (!useFallback && actx) {
      rampTo(0, 0.7);
      setTimeout(() => { if (!playing && actx.state === "running") actx.suspend(); }, 800);
    } else {
      fadeEl(0, 600, () => audioEl.pause());
    }
  }

  // First interaction anywhere starts the music if autoplay was refused
  const GESTURES = ["pointerup", "touchend", "click", "keydown"];
  function onGesture(e) {
    if (btnMusic.contains(e.target)) return;   // the button handles itself
    unlockAndPlay();
  }
  function arm() { GESTURES.forEach((t) => document.addEventListener(t, onGesture, true)); }
  function disarm() { GESTURES.forEach((t) => document.removeEventListener(t, onGesture, true)); }

  btnMusic.addEventListener("click", () => {
    if (playing) {
      wanted = false;
      mute();
    } else {
      wanted = true;
      unlockAndPlay();
    }
  });

  // Try to start straight away; browsers that allow it will play immediately
  function autoplay() {
    arm();
    if (!useFallback) {
      ensureContext();
      loadBuffer().catch(() => {});      // fetch now so the first tap starts sound instantly
      if (actx.state === "running") { begin(); return; }
      actx.resume().then(() => { if (actx.state === "running") begin(); }).catch(() => {});
    } else {
      audioEl.preload = "auto";
      audioEl.volume = 0;
      audioEl.play().then(() => {
        playing = true; setUI(true); disarm(); fadeEl(VOLUME, 1800);
      }).catch(() => {});
    }
  }
  autoplay();

  // Pause while the tab or app is in the background; carry on when the guest returns
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stopDust();
      if (playing) {
        pausedByHide = true;
        if (!useFallback && actx) actx.suspend();
        else audioEl.pause();
      }
    } else {
      startDust();
      if (pausedByHide && wanted) {
        pausedByHide = false;
        if (!useFallback && actx) {
          actx.resume().then(() => {
            if (actx.state !== "running") { playing = false; setUI(false); arm(); }
          }).catch(() => { playing = false; setUI(false); arm(); });
        } else {
          audioEl.play().catch(() => { playing = false; setUI(false); arm(); });
        }
      }
    }
  });
})();
