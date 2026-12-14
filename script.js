document.getElementById("year").textContent = new Date().getFullYear();

/* ---------- Bengaluru clock + greeting ---------- */
(function clock() {
  const short = document.querySelector("[data-clock]");
  const long = document.querySelector("[data-clock-long]");
  const greet = document.querySelector("[data-greeting]");
  const sun = document.querySelector(".sun");
  const fmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "numeric", minute: "2-digit", hour12: true });
  const hourFmt = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "numeric", hour12: false });

  function tick() {
    const now = new Date();
    const time = fmt.format(now).toLowerCase();
    const h = parseInt(hourFmt.format(now), 10);
    if (short) short.textContent = `Bengaluru, India. It's ${time} here.`;
    if (long) long.textContent = `It's ${time} in Bengaluru right now. I usually reply within a day.`;
    if (greet) greet.textContent = h < 5 ? "Still up?" : h < 12 ? "Morning!" : h < 17 ? "Afternoon!" : "Evening!";
    if (sun) sun.classList.toggle("night", h < 6 || h >= 19);
  }
  tick();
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
    if (count) count.textContent = `${order[0] + 1} of ${cards.length}: ${top.querySelector("header").textContent.trim()}`;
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

/* ---------- lens filter ---------- */
(function lens() {
  const chips = [...document.querySelectorAll("[data-lens]")];
  const items = [...document.querySelectorAll("main [data-modes]")];
  const status = document.querySelector("[data-lens-status]");
  if (!chips.length) return;

  function apply(mode) {
    chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.lens === mode)));
    let n = 0;
    items.forEach((el) => {
      const match = mode === "all" || el.dataset.modes.split(" ").includes(mode);
      el.classList.toggle("is-dim", !match);
      if (match) n++;
    });
    if (status) {
      const label = chips.find((c) => c.dataset.lens === mode).textContent.trim();
      status.textContent = mode === "all" ? "" : `${n} things involve ${label.toLowerCase()}`;
    }
  }
  chips.forEach((c) => c.addEventListener("click", () => {
    const already = c.getAttribute("aria-pressed") === "true";
    apply(already && c.dataset.lens !== "all" ? "all" : c.dataset.lens);
  }));
})();
