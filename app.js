(function () {
  "use strict";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const MAX = 100, PRICE = 229.87;
  const OUT = "cubic-bezier(.2,0,0,1)", IN = "cubic-bezier(.4,0,.7,.2)", POP = "cubic-bezier(.34,1.4,.64,1)";
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const wait = ms => new Promise(r => setTimeout(r, still.matches ? 0 : ms));

  /* ---- Cases ------------------------------------------------------------- */
  const HISTORY = [
    { name: "Microsoft", logo: "msft", date: "2 თებერვალი", n: 35, sum: 35 },
    { name: "Nvidia", logo: "nvda", date: "21 იანვარი", n: 7, sum: 7.4 }
  ];
  const apple = (n, sum, date) => ({ name: "Apple", logo: "aapl", date, n, sum });
  const CASES = {
    new:    () => ({ active: false, tickets: 0, days: 33, today: "18 იანვარი", history: [] }),
    active: () => ({ active: true, tickets: 42, days: 12, today: "7 თებერვალი", history: [...HISTORY] }),
    max:    () => ({ active: true, tickets: 100, days: 12, today: "7 თებერვალი", history: [apple(58, 350, "7 თებერვალი"), ...HISTORY] }),
    won:    () => ({ ...CASES.max(), draw: "win" }),
    lost:   () => ({ ...CASES.active(), draw: "winners" })
  };
  let st, stack = [], busy = false, order = null, shown = 0;

  /* ---- Motion helpers ---------------------------------------------------- */
  // Cleanup runs on a timer: animationend doesn't fire while the page is hidden.
  async function anim(el, frames, ms, easing = OUT, delay = 0) {
    if (still.matches || !el.animate) return;
    const a = el.animate(frames, { duration: ms, easing, delay, fill: "both" });
    await wait(ms + delay);
    a.cancel();
  }
  const enter = (els, from = 24, start = 120, step = 50) => els.forEach((el, i) =>
    anim(el, [{ opacity: 0, translate: `0 ${from}px` }, { opacity: 1, translate: "0 0" }], 420, OUT, start + i * step));
  const popIn = (el, delay = 160) => el && anim(el, [{ opacity: 0, scale: .6, rotate: "-12deg" }, { opacity: 1, scale: 1, rotate: "0deg" }], 560, POP, delay);

  /* ---- Render ------------------------------------------------------------ */
  $$("[data-hero]").forEach(h => h.innerHTML =
    `<img class="hero__img" src="assets/ticket.png" alt=""><p class="hero__label">დაგროვებული ბილეთები</p>
     <p class="hero__count"><span data-tickets></span> / 100</p><p class="hero__lead"><span data-lead></span><br>1,000 $-ის SPY აქციები</p>
     <div class="bog-progress" data-size="thick" data-progress-bar role="progressbar" aria-label="ბილეთები" aria-valuemax="100"><div class="bog-progress__track"><span class="bog-progress__fill"></span></div><div class="bog-progress__text"><div><span class="bog-progress__label" data-left></span></div><div><span class="bog-progress__label" data-days></span></div></div></div>`);
  const money = v => v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  function paint(n) {                       // everything that shows the ticket count
    shown = n;
    $$("[data-tickets]").forEach(e => e.textContent = n);
    $$("[data-progress-bar]").forEach(e => { e.style.setProperty("--value", n + "%"); e.setAttribute("aria-valuenow", n); e.toggleAttribute("data-empty", !n); });
    const full = n >= MAX;
    $$("[data-left]").forEach(e => e.textContent = full ? "მაქსიმუმი დაგროვილია" : n ? `კიდევ ${MAX - n} ბილეთი` : "1 $ = 1 ბილეთი");
    $$("[data-days]").forEach(e => e.textContent = full ? "22 თებერვალს" : `დარჩა ${st.days} დღე`);
    $$("[data-lead]").forEach(e => e.textContent = full ? "დაელოდე გათამაშებას და მოიგე" : "იყიდე აქციები და მოიგე");
  }
  function render() {
    paint(st.tickets);
    $("#lost-text").hidden = st.draw === "win"; $("#banner").hidden = st.active; $("#card").hidden = !st.active;
    $("#camp-cta").textContent = st.tickets >= MAX ? "ნახე ბილეთები" : "იყიდე აქცია";
    $("#count-pill").style.pointerEvents = st.history.length ? "" : "none";
    $("#tickets-foot").hidden = st.tickets >= MAX;
    $("#history").innerHTML = st.history.map(h => `<div class="bog-list-item"><span class="bog-media-circle" data-size="40"><img src="assets/logos/${h.logo}.png" alt=""></span><span class="bog-list-item__content"><span class="bog-list-item__subtitle">${h.date}</span><span class="bog-list-item__label">${h.name}</span></span><span class="bog-list-item__end"><span class="bog-list-item__value">+${h.n} ბილეთი</span><span class="bog-list-item__value-sub">${money(h.sum)} $</span></span></div>`).join("");
  }
  let countRun = 0;
  function countUp(from, to, ms = 900) {
    const run = ++countRun, t0 = performance.now();
    if (still.matches || from === to) return paint(to);
    paint(from);
    (function tick(now) {
      if (run !== countRun) return;
      const p = Math.min(1, Math.max(0, (now - t0) / ms));
      paint(Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(tick);
    })(t0);
    setTimeout(() => { if (run === countRun) { countRun++; paint(to); } }, ms + 60);
  }

  /* ---- Navigation -------------------------------------------------------- */
  const modal = $("#modal"), dash = $("#dash"), dim = $("#dim");
  const guard = fn => async (...a) => { if (busy) return; busy = true; try { await fn(...a); } finally { busy = false; } };

  function prepare(id) {
    const s = $("#" + id), body = $(".screen__body", s);
    if (body) { body.scrollTop = 0; heroNav(s); }
    if (id === "intro") goSlide(0, false);
    if (id === "campaign") pickTab(0, false);
    if (id === "buy") resetBuy();
    return s;
  }
  function entrance(id) {
    const s = $("#" + id);
    if (id === "intro") { popIn($(".slide__art img", s)); enter($$(".slide:first-child .slide__text > *", s), 24, 220); }
    if (id === "campaign" || id === "tickets") { popIn($(".hero__img", s)); enter($$(".hero > *:not(img), .bog-section", s)); }
    if (id === "win") { popIn($(".win__main img", s), 200); enter($$(".win__main h2, .win__main p, .win__foot .bog-btn", s), 24, 350); }
    if (id === "success" && window.BOG) BOG.resultIn($(".bog-result-page", s));
  }
  // The full page modal slides up over the dashboard, which steps back behind it
  const openModal = guard(async id => {
    $$(":scope > .screen", modal).forEach(s => s.hidden = true);
    modal.hidden = false; prepare(id).hidden = false; stack = [id];
    entrance(id);
    anim(dash, [{ scale: 1, borderRadius: "44px" }, { scale: .94, borderRadius: "24px" }], 480);
    anim(dim, [{ opacity: 0 }, { opacity: .4 }], 480);
    await anim(modal, [{ translate: "0 100%" }, { translate: "0 0" }], 480);
  });
  const closeModal = guard(async () => {
    const from = cardShown;
    render(); paintCard(from);
    anim(dash, [{ scale: .94, borderRadius: "24px" }, { scale: 1, borderRadius: "44px" }], 380);
    anim(dim, [{ opacity: .4 }, { opacity: 0 }], 380);
    await anim(modal, [{ translate: "0 0" }, { translate: "0 100%" }], 380, "cubic-bezier(.4,0,.2,1)");
    modal.hidden = true; stack = [];
    if (st.active && from !== st.tickets) { if (from < 0) popIn($(".ticket-card__top img"), 0); countUp(Math.max(0, from), st.tickets); }
    cardShown = st.active ? st.tickets : -1;
  });
  let cardShown = -1;                        // what the dashboard card showed last; -1 = still the banner
  function paintCard(n) { if (st.active) paint(Math.max(0, n)); }

  const push = guard(async (id, reset) => {
    const old = $("#" + stack.at(-1)), s = prepare(id);
    if (old === s) return;
    s.hidden = false; s.style.zIndex = 2; old.style.zIndex = 1;
    stack = reset ? [id] : [...stack, id];
    entrance(id);
    anim(old, [{ translate: "0 0" }, { translate: "-28% 0" }], 360);
    await anim(s, [{ translate: "100% 0" }, { translate: "0 0" }], 360);
    old.hidden = true; s.style.zIndex = old.style.zIndex = "";
    if (id === "buy") $("#amount").focus({ preventScroll: true });
  });

  /* Swipe from the left edge goes one step back (iOS); X closes the whole flow */
  (function () {
    let d = null;
    modal.addEventListener("pointerdown", e => {
      const r = modal.getBoundingClientRect();
      if (busy || stack.length < 2 || stack.at(-1) === "success" || e.clientX - r.left > 24 || !$("#from-page").hidden) return;
      d = { x: e.clientX, w: r.width, top: $("#" + stack.at(-1)), under: $("#" + stack.at(-2)), dx: 0 };
      d.under.hidden = false; d.under.style.zIndex = 1; d.top.style.zIndex = 2; d.under.style.translate = "-28% 0";
      modal.setPointerCapture(e.pointerId); e.preventDefault();
    });
    modal.addEventListener("pointermove", e => {
      if (!d) return;
      d.dx = Math.max(0, Math.min(d.w, e.clientX - d.x));
      d.top.style.translate = d.dx / d.w * 100 + "% 0"; d.under.style.translate = -28 * (1 - d.dx / d.w) + "% 0";
    });
    const end = async () => {
      if (!d) return;
      const c = d; d = null; busy = true;
      const back = c.dx > c.w * .3;
      const a = c.top.style.translate || "0 0", b = c.under.style.translate;
      c.top.style.translate = c.under.style.translate = "";
      anim(c.under, [{ translate: b }, { translate: back ? "0 0" : "-28% 0" }], 220);
      await anim(c.top, [{ translate: a }, { translate: back ? "100% 0" : "0 0" }], 220);
      if (back) { c.top.hidden = true; stack.pop(); } else c.under.hidden = true;
      c.top.style.zIndex = c.under.style.zIndex = ""; busy = false;
    };
    modal.addEventListener("pointerup", end); modal.addEventListener("pointercancel", end);
  })();

  function heroNav(s) { const n = $("[data-hero-nav]", s); if (n) n.toggleAttribute("data-background", $(".screen__body", s).scrollTop > 24); }
  $$("#campaign, #tickets, #winners").forEach(s => $(".screen__body", s).addEventListener("scroll", () => heroNav(s), { passive: true }));

  /* ---- Intro slides ------------------------------------------------------ */
  const slides = $$(".slide"), box = $("#slides");
  let cur = 0;
  function layout(pos, ms) {
    slides.forEach((s, i) => {
      const o = i - pos;
      const t = still.matches ? "none" : ms ? `translate ${ms}ms ${OUT}, scale ${ms}ms ${OUT}, opacity ${ms}ms ${OUT}` : "none";
      s.style.transition = t; s.style.translate = o * 100 + "% 0"; s.inert = Math.round(o) !== 0;
      const art = $(".slide__art img", s);     // the picture moves further than the text
      art.style.transition = t; art.style.translate = o * 30 + "% 0"; art.style.scale = 1 - Math.min(1, Math.abs(o)) * .25;
    });
  }
  function goSlide(i, move = true) {
    cur = i; layout(i, move ? 460 : 0);
    if (window.BOG && BOG.dots) BOG.dots($("#dots"), i + 1);
    $("#next").textContent = i === slides.length - 1 ? "დაწყება" : "შემდეგი";
  }
  (function () {
    let x0 = null, dx = 0;
    box.addEventListener("pointerdown", e => { x0 = e.clientX; dx = 0; box.setPointerCapture(e.pointerId); });
    box.addEventListener("pointermove", e => {
      if (x0 === null) return;
      dx = e.clientX - x0;
      if ((cur === 0 && dx > 0) || (cur === slides.length - 1 && dx < 0)) dx *= .3;
      layout(cur - dx / box.clientWidth, 0);
    });
    const end = () => { if (x0 === null) return; x0 = null; goSlide(Math.max(0, Math.min(slides.length - 1, cur + (dx < -50 ? 1 : dx > 50 ? -1 : 0)))); };
    box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
  })();
  const start = () => { if (busy) return; st.active = true; render(); push("campaign", true); };
  $("#next").addEventListener("click", () => cur < slides.length - 1 ? goSlide(cur + 1) : start());
  $("#skip").addEventListener("click", start);

  /* ---- Tabs -------------------------------------------------------------- */
  const tabs = $$("#tabs .bog-tab");
  let tab = 0;
  function pickTab(i, move = true) {
    const dir = Math.sign(i - tab); tab = i;
    tabs.forEach((t, k) => { t.setAttribute("aria-selected", k === i); $("#" + t.getAttribute("aria-controls")).hidden = k !== i; });
    if (move && dir) anim($("#" + tabs[i].getAttribute("aria-controls")), [{ opacity: 0, translate: dir * 32 + "px 0" }, { opacity: 1, translate: "0 0" }], 280);
  }
  tabs.forEach((t, i) => t.addEventListener("click", () => pickTab(i)));

  /* ---- Buy --------------------------------------------------------------- */
  const amount = $("#amount"), cta = $("#buy-cta");
  const sum = () => Math.floor((parseFloat(amount.value.replace(/,/g, "")) || 0) * 100) / 100;
  const gain = v => Math.min(Math.floor(v), MAX - st.tickets);
  let earnKey = "";
  function updateBuy() {
    const v = sum(), n = gain(v), left = MAX - st.tickets;
    $("#shares").textContent = v ? `≈ ${(v / PRICE).toFixed(4)} აქცია` : "≈ 0 აქცია";
    cta.disabled = !v;
    $("#earn").hidden = left <= 0;
    let t, d;
    if (n < 1) { t = "ყოველი 1 $ = 1 ბილეთი"; d = `კიდევ ${left} ბილეთის მიღება შეგიძლია`; }
    else { t = `მიიღებ ${n} ბილეთს`; d = n === left ? "გექნება მაქსიმუმი, 100 ბილეთი" : `სულ გექნება ${st.tickets + n} ბილეთი 100-დან`; }
    if (earnKey === t + d) return;
    $("#earn-title").textContent = t; $("#earn-desc").textContent = d;
    if (earnKey) $$("#earn-title, #earn-desc").forEach(e => anim(e, [{ opacity: .2, translate: "0 6px" }, { opacity: 1, translate: "0 0" }], 220));
    earnKey = t + d;
  }
  function resetBuy() { amount.value = ""; amount.dispatchEvent(new Event("input", { bubbles: true })); cta.removeAttribute("data-state"); earnKey = ""; updateBuy(); }
  amount.addEventListener("input", () => {
    const v = amount.value.replace(",", ".").replace(/[^\d.]/g, "").replace(/^0+(?=\d)/, "").replace(/(\..*)\./g, "$1").replace(/(\.\d{2}).+/, "$1");
    if (v !== amount.value) amount.value = v;
    updateBuy();
  });
  $("#account").addEventListener("change", () => {
    const p = $(`#from-page .bog-picker[data-value="${$("#account").dataset.value}"]`);
    if (p) $("#acc-name").textContent = p.dataset.name;
  });
  $("#buy-form").addEventListener("submit", async e => {
    e.preventDefault();
    const v = sum();
    if (!v || busy || cta.dataset.state === "loading") return;
    amount.blur(); cta.dataset.state = "loading";
    order = { sum: v, n: gain(v) };
    $("#ok-shares").textContent = (v / PRICE).toFixed(4); $("#ok-sum").textContent = money(v) + " $";
    $("#ok-earn").textContent = `შესრულების შემდეგ დაგერიცხება ${order.n} ბილეთი`;
    $("#success .bog-result__extra").hidden = !order.n;
    await wait(700);
    if (stack.at(-1) !== "buy" || !order) return;
    push("success", true);
  });
  function settle() {                          // the order is executed: tickets are added
    if (!order) return 0;
    const n = order.n;
    if (n) { st.history.unshift(apple(n, order.sum, st.today)); st.tickets += n; }
    order = null; return n;
  }
  $("#ok-cta").addEventListener("click", guard(async () => {
    const from = st.tickets, n = settle(), ok = $("#success"), camp = prepare("campaign");
    render(); paint(from);
    camp.hidden = false; camp.style.zIndex = 1; ok.style.zIndex = 2; stack = ["campaign"];
    await anim(ok, [{ translate: "0 0" }, { translate: "0 100%" }], 420, "cubic-bezier(.4,0,.2,1)");
    ok.hidden = true; ok.style.zIndex = camp.style.zIndex = "";
    if (!n) return;
    countUp(from, st.tickets);
    anim($(".hero__img", camp), [{ scale: 1, rotate: "0deg" }, { scale: 1.14, rotate: "-6deg" }, { scale: 1, rotate: "0deg" }], 600);
    if (window.BOG) BOG.toast({ status: "positive", text: `ყიდვა შესრულდა, დაგერიცხა ${n} ბილეთი`, position: "top", timeout: 2500, host: $("#phone") });
  }));

  /* ---- Clicks ------------------------------------------------------------ */
  document.addEventListener("click", e => {
    const t = e.target.closest("[data-close], [data-go], [data-toast], [data-case], #banner, #card");
    if (!t) return;
    if (t.id === "banner" || t.id === "card") { e.preventDefault(); return openModal(st.draw || (st.active ? "campaign" : "intro")); }
    if (t.matches("[data-close]")) { if (!busy) { if (stack.at(-1) === "success") settle(); else order = null; closeModal(); } return; }
    if (t.dataset.go) return push(t.dataset.go);
    if (t.dataset.case) return setCase(t.dataset.case, true);
    if (window.BOG) BOG.toast({ status: "neutral", text: "ეს ნაბიჯი პროტოტიპში არ შედის", host: $("#phone") });
  });
  $("#camp-cta").addEventListener("click", () => push(st.tickets >= MAX ? "tickets" : "buy"));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && stack.length && $("#from-page").hidden) $(`#${stack.at(-1)} [data-close]`).click(); });

  function setCase(name, byUser) {
    if (busy) return;
    if (!CASES[name]) name = "new";
    st = CASES[name](); order = null; countRun++;
    modal.hidden = true; stack = []; cardShown = st.active ? st.tickets : -1;
    render();
    $$("[data-case]").forEach(b => { const on = b.dataset.case === name; b.dataset.type = on ? "primary" : "neutral"; b.setAttribute("aria-pressed", on); });
    if (byUser) history.replaceState(null, "", "?state=" + name);
    $("#dash-body").scrollTop = 0;
    if (st.draw) openModal(st.draw);
  }
  setCase(new URLSearchParams(location.search).get("state") || "new");
})();
