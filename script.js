document.getElementById("year").textContent = new Date().getFullYear();

/* ---------- Bengaluru clock + greeting ---------- */
(function clock() {
  const short = document.querySelector("[data-clock]");
  const long = document.querySelector("[data-clock-long]");
  const greet = document.querySelector("[data-greeting]");
  const sun = document.querySelector(".sun");
  const fmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });
  const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false });

  // current Bengaluru weather from Open-Meteo (free, no key). Optional: the line works without it.
  let weather = "";
  const WX = (code, day) => code === 0 ? (day ? "sunny" : "clear") : code <= 2 ? "partly cloudy" : code === 3 ? "overcast"
    : code <= 48 ? "foggy" : code <= 57 ? "drizzling" : code <= 67 ? "raining" : code <= 82 ? "showers" : "thunderstorms";
  async function loadWeather() {
    try {
      const cached = JSON.parse(sessionStorage.getItem("blrWeather") || "null");
      let w = cached && Date.now() - cached.t < 30 * 60 * 1000 ? cached.w : null;
      if (!w) {
        const r = await fetch("https://api.open-meteo.com/v1/forecast?latitude=12.97&longitude=77.59&current=temperature_2m,weather_code,is_day&timezone=Asia%2FKolkata");
        if (!r.ok) return;
        const c = (await r.json()).current;
        w = { t: Math.round(c.temperature_2m), code: c.weather_code, day: c.is_day === 1 };
        sessionStorage.setItem("blrWeather", JSON.stringify({ t: Date.now(), w }));
      }
      weather = `${w.t}°C and ${WX(w.code, w.day)}`;
      tick();
    } catch (e) { /* offline or blocked: keep the plain time line */ }
  }

  function tick() {
    const now = new Date();
    const time = fmt.format(now).toLowerCase();
    const h = parseInt(hourFmt.format(now), 10);
    if (short) short.textContent = `Bengaluru, India. It's ${time} here${weather ? `, ${weather}` : ""}.`;
    if (long) long.textContent = `It's ${time} in Bengaluru${weather ? `, ${weather}` : " right now"}. I usually reply within a day.`;
    if (greet) greet.textContent = h < 5 ? "Still up?" : h < 12 ? "Morning!" : h < 17 ? "Afternoon!" : "Evening!";
    if (sun) sun.classList.toggle("night", h < 6 || h >= 19);
  }
  tick();
  loadWeather();
  setInterval(tick, 30_000);
})();

/* ---------- the deck of hats ---------- */
(function deck() {
  const root = document.querySelector("[data-deck]");
  if (!root) return;
  const cards = [...root.querySelectorAll(".hat")];
  const next = document.querySelector("[data-deck-next]");
  const count = document.querySelector("[data-deck-count]");
  let order = cards.map((_, i) => i); // order[0] is the top card

  // fanned resting positions for the first few cards in the stack
  const pose = [
    { r: 0, x: 0, y: 0 },
    { r: 5, x: 16, y: 6 },
    { r: -5, x: -14, y: 10 },
    { r: 9, x: 26, y: 14 },
  ];

  function layout() {
    order.forEach((idx, depth) => {
      const c = cards[idx];
      const p0 = pose[Math.min(depth, pose.length - 1)];
      // tighter fan on narrow screens so cards stay inside the page
      const k = window.innerWidth < 960 ? 0.5 : 1;
      const p = { r: p0.r * k, x: p0.x * k, y: p0.y };
      c.style.zIndex = String(cards.length - depth);
      c.style.transform = `translate(${p.x}px, ${p.y}px) rotate(${p.r}deg)`;
      c.style.opacity = depth > 3 ? "0" : "1";
      c.setAttribute("aria-hidden", depth === 0 ? "false" : "true");
    });
    const top = cards[order[0]];
    if (count) count.innerHTML = `${order[0] + 1} of ${cards.length}<span class="sr">: ${top.querySelector("header").textContent.trim()}</span>`;
  }

  const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let busy = false;

  // send the top card off in a direction (-1 left, 1 right), then put it at the back
  function advance(dir = -1) {
    if (busy) return;
    busy = true;
    const topIdx = order[0];
    const top = cards[topIdx];
    const far = window.innerWidth < 960 ? 45 : 120;
    top.style.transform = `translate(${dir * far}%, -12px) rotate(${dir * 12}deg)`;
    top.style.opacity = "0";
    setTimeout(() => {
      order = [...order.slice(1), topIdx];
      layout();
      busy = false;
    }, reduce() ? 0 : 260);
  }

  // bring the previous card back to the top
  function back() {
    if (busy) return;
    const lastIdx = order[order.length - 1];
    const c = cards[lastIdx];
    c.style.transition = "none";
    c.style.transform = "translate(45%, -12px) rotate(12deg)";
    c.style.opacity = "0";
    c.style.zIndex = String(cards.length + 1);
    void c.offsetWidth; // apply the start position before animating in
    c.style.transition = "";
    order = [lastIdx, ...order.slice(0, -1)];
    layout();
  }

  // swipe or drag the top card; a tap still flips to the next one
  let drag = null;
  root.addEventListener("pointerdown", (e) => {
    const top = cards[order[0]];
    if (busy || !top.contains(e.target)) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, moved: false, card: top };
  });
  root.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return; // let vertical scrolling win
      drag.moved = true;
      drag.card.setPointerCapture(e.pointerId);
      drag.card.style.transition = "none";
    }
    drag.dx = dx;
    drag.card.style.transform = `translate(${dx}px, 0) rotate(${dx / 18}deg)`;
  });
  function endDrag(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    d.card.style.transition = "";
    if (!d.moved) {
      // only a real tap flips the card, not a vertical drag
      const still = Math.hypot(e.clientX - d.x, e.clientY - d.y) < 8;
      if (e.type === "pointerup" && still) advance(-1);
      return;
    }
    const threshold = Math.min(90, root.clientWidth * 0.22);
    if (d.dx <= -threshold) advance(-1);
    else if (d.dx >= threshold) { layout(); back(); }
    else layout(); // not far enough: snap back
  }
  root.addEventListener("pointerup", endDrag);
  root.addEventListener("pointercancel", endDrag);

  // keyboard: arrow keys when the deck area is focused
  root.tabIndex = 0;
  root.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); advance(-1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); back(); }
  });

  next && next.addEventListener("click", () => advance(-1));
  window.addEventListener("resize", layout);
  layout();
})();

/* ---------- lens filter: highlights matches, dims the rest, never moves anything ---------- */
(function lens() {
  const chips = [...document.querySelectorAll("[data-lens]")];
  const items = [...document.querySelectorAll("main [data-modes]")];
  const pill = document.querySelector("[data-lens-pill]");
  const text = document.querySelector("[data-lens-text]");
  const jump = document.querySelector("[data-lens-jump]");
  const clear = document.querySelector("[data-lens-clear]");
  if (!chips.length) return;
  let matches = [], cursor = -1;

  function apply(mode) {
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.lens === mode)));
    const chip = chips.find((c) => c.dataset.lens === mode);
    const colour = chip && chip.style.getPropertyValue("--c");
    if (colour) document.documentElement.style.setProperty("--lens-c", colour);
    matches = []; cursor = -1;
    items.forEach((el) => {
      const on = mode !== "all" && el.dataset.modes.split(" ").includes(mode);
      el.classList.toggle("lit", on);
      el.classList.toggle("dim", mode !== "all" && !on);
      if (on) matches.push(el);
    });
    if (!pill) return;
    pill.hidden = mode === "all";
    if (mode !== "all") {
      text.textContent = `${matches.length} highlighted: ${chip.textContent.trim()}`;
      jump.textContent = "Jump to first";
    }
  }

  jump && jump.addEventListener("click", () => {
    if (!matches.length) return;
    cursor = (cursor + 1) % matches.length;
    matches[cursor].scrollIntoView({ behavior: "smooth", block: "center" });
    jump.textContent = matches.length > 1 ? "Next" : "Jump to first";
  });
  clear && clear.addEventListener("click", () => apply("all"));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pill?.hidden) apply("all"); });

  chips.forEach((c) => c.addEventListener("click", () => {
    const already = c.getAttribute("aria-pressed") === "true";
    apply(already && c.dataset.lens !== "all" ? "all" : c.dataset.lens);
  }));
})();

/* ---------- logos: files dropped in logos/ replace the name, on a small cream chip ---------- */
(function logos() {
  function load(slug, name, mount) {
    const tryExt = (exts) => {
      if (!exts.length) return;
      const img = new Image();
      img.alt = name;
      img.onload = () => {
        const chip = document.createElement("span");
        chip.className = "logo-chip";
        chip.appendChild(img);
        mount(chip);
      };
      img.onerror = () => tryExt(exts.slice(1));
      img.src = `logos/${slug}.${exts[0]}`;
    };
    tryExt(["svg", "png", "webp", "jpg", "jpeg"]);
  }
  // partner wall cards
  document.querySelectorAll("[data-logo]").forEach((li) => {
    const card = li.querySelector(".logo-link");
    if (card) load(li.dataset.logo, li.dataset.name || "", (chip) => { card.prepend(chip); card.classList.add("has-logo"); });
  });
  // company logos in the experience list
  document.querySelectorAll("[data-co-logo]").forEach((slot) => {
    load(slot.dataset.coLogo, slot.dataset.name || "", (chip) => {
      slot.appendChild(chip.firstChild);
      slot.hidden = false;
    });
  });
})();

/* ---------- motion layer ---------- */
(function motion() {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // scroll progress bar
  const bar = document.querySelector(".progress");
  if (bar && !reduce) {
    let queued = false;
    const update = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.setProperty("--p", max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : 0);
    };
    window.addEventListener("scroll", () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
  if (reduce || !("IntersectionObserver" in window)) return;

  // count-up for the flagship figures, e.g. "₹80L+", "100,000+"
  function countUp(el) {
    const m = el.textContent.match(/^(\D*)([\d,]+)(.*)$/);
    if (!m) return;
    const [, pre, num, post] = m;
    const target = parseInt(num.replace(/,/g, ""), 10);
    const withCommas = num.includes(",");
    const t0 = performance.now(), dur = 1400;
    el.style.minWidth = el.offsetWidth + "px"; // hold the width so nothing jumps
    (function frame(now) {
      const k = Math.min(1, (now - t0) / dur);
      const v = Math.round(target * (1 - Math.pow(1 - k, 3)));
      el.textContent = pre + (withCommas ? v.toLocaleString("en-IN") : v) + post;
      if (k < 1) requestAnimationFrame(frame);
      else el.textContent = pre + num + post;
    })(t0);
  }

  // scroll reveal, staggered within each group
  const targets = document.querySelectorAll(
    ".block-title, .case, .entry, .project, .row, .toolkit > div, .principle, .about-lead, .facts-card, .contact > *"
  );
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("in");
      e.target.querySelectorAll?.(".figures dt").forEach(countUp);
      io.unobserve(e.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  const seen = new Map();
  targets.forEach((el) => {
    const parent = el.parentElement;
    const n = seen.get(parent) || 0;
    seen.set(parent, n + 1);
    el.style.setProperty("--d", Math.min(n, 4) * 0.07 + "s");
    el.classList.add("reveal");
    io.observe(el);
  });

  // cursor glow position on cards and panels
  document.addEventListener("pointermove", (e) => {
    const host = e.target.closest?.(".case, .panel");
    if (!host) return;
    const r = host.getBoundingClientRect();
    host.style.setProperty("--mx", e.clientX - r.left + "px");
    host.style.setProperty("--my", e.clientY - r.top + "px");
  }, { passive: true });
})();
