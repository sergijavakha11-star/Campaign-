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
    many:   () => ({ active: true, tickets: 92, days: 12, today: "7 თებერვალი", history: [
      apple(20, 20, "7 თებერვალი"),
      { name: "Tesla", logo: "tsla", date: "5 თებერვალი", n: 15, sum: 15 },
      { name: "Amazon", logo: "amzn", date: "2 თებერვალი", n: 20, sum: 20.5 },
      { name: "Microsoft", logo: "msft", date: "30 იანვარი", n: 15, sum: 15 },
      { name: "Alphabet", logo: "goog", date: "26 იანვარი", n: 12, sum: 12.8 },
      { name: "Nvidia", logo: "nvda", date: "21 იანვარი", n: 10, sum: 10 }] }),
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
    $$("[data-goal]").forEach(e => e.textContent = full ? "მაქსიმუმი დაგროვილია" : `დააგროვე ${n ? "კიდევ " : ""}${MAX - n} ბილეთი`);
    $$("[data-lead]").forEach(e => e.textContent = full ? "დაელოდე გათამაშებას და მოიგე" : "იყიდე აქციები და მოიგე");
  }
  // Dates as a delivery-style tracker: the ticket marks today, the prize waits at the end
  function dates() {
    const now = st.today, first = now === "18 იანვარი";
    const step = (state, title, helper, extra = "") => `<li class="bog-tracker__step" data-state="${state}"${state === "current" ? ' aria-current="step"' : ""}><span class="bog-tracker__indicator">${state === "current" ? '<img class="dates__ticket" src="assets/ticket.png" alt="">' : ""}</span><div class="bog-tracker__content"><p class="bog-tracker__title">${title}</p><p class="bog-tracker__helper">${helper}</p>${extra}</div></li>`;
    const goal = '<p class="bog-tracker__desc" data-goal></p>';
    $("#dates").innerHTML = (first
      ? step("current", "დაგროვება დაიწყო", "დღეს, 18 იანვარი", goal)
      : step("completed", "დაგროვება დაიწყო", "18 იანვარი") + step("current", `დღეს, ${now}`, `დარჩა ${st.days} დღე`, goal))
      + step("pending", "დაგროვების ბოლო დღე", "19 თებერვალი, 23:59-მდე")
      + step("pending", "გამარჯვებულების გამოვლენა", "22 თებერვალი").replace("</li>", '<img class="dates__prize" src="assets/gift.png" alt=""></li>');
  }
  function render() {
    dates();
    paint(st.tickets);
    $("#lost-text").textContent = st.draw === "win" ? "სამივე გამარჯვებული თანაბარ პრიზს მიიღებს" : "ამჯერად ვერ მოიგე. მადლობა მონაწილეობისთვის, შენი აქციები პორტფელში რჩება."; $("#banner").hidden = st.active; $("#card").hidden = !st.active;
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
  // Confetti on the winner screen: a steady fall, plus one burst when the screen opens
  const CONFETTI = ["#ff5c0a", "#ffcb52", "#ff9a5c", "#8fd6a3", "#ffe1b0"];
  const piece = i => ({ w: [8, 5, 8, 7][i % 4], h: [8, 14, 10, 7][i % 4], r: i % 4 === 3 ? "50%" : "1.5px", c: CONFETTI[i % 5] });
  $(".confetti").innerHTML = Array.from({ length: 40 }, (_, i) => {
    const p = piece(i), t = 8 + Math.random() * 5;
    return `<i style="--x:${(i * 61.8 % 100).toFixed(1)}%;--dx:${Math.round(Math.random() * 60 - 30)}px;--t:${t.toFixed(1)}s;--d:-${(Math.random() * t).toFixed(1)}s;--s:${(3 + Math.random() * 4).toFixed(1)}s;--a:${Math.round(Math.random() * 360)}deg;--w:${p.w}px;--h:${p.h}px;--r:${p.r};--c:${p.c}"></i>`;
  }).join("");
  function confettiBurst(box) {
    if (still.matches || !box.animate) return;
    box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 500, fill: "backwards" });
    $$(".burst").forEach(b => b.remove());
    const layer = document.createElement("div");
    layer.className = "burst"; layer.setAttribute("aria-hidden", "true"); box.after(layer);
    for (let i = 0; i < 36; i++) {
      const p = piece(i), b = document.createElement("b"), a = i / 36 * Math.PI * 2, d = 130 + Math.random() * 130;
      b.style.cssText = `width:${p.w}px;height:${p.h}px;border-radius:${p.r};background:${p.c}`; layer.append(b);
      const x = Math.cos(a) * d, y = Math.sin(a) * d - 60, r = Math.random() * 720 - 360;
      b.animate([{ transform: "translate(0,0) scale(.4)", opacity: 1, easing: "cubic-bezier(.1,.7,.3,1)" }, { transform: `translate(${x}px,${y}px) rotate(${r}deg)`, opacity: 1, offset: .45, easing: "ease-in" }, { transform: `translate(${x * 1.1}px,${y + 180}px) rotate(${r * 2}deg)`, opacity: 0 }], { duration: 2000 + Math.random() * 600, delay: 420, fill: "both" });
    }
    setTimeout(() => layer.remove(), 3200);
  }

  function entrance(id) {
    const s = $("#" + id);
    if (id === "intro") { popIn($(".slide__art img", s)); enter($$(".slide:first-child .slide__text > *", s), 24, 220); }
    if (id === "campaign") $$(".prize", s).forEach((p, i) => anim(p, [{ opacity: 0, translate: "0 20px" }, { opacity: 1, translate: "0 0" }], 420, OUT, 320 + i * 80));
    if (id === "winners") { popIn($(".trophy", s)); enter($$(".hero > *:not(img), .winners-card", s)); }
    if (id === "campaign" || id === "tickets") { popIn($(".hero__img", s)); enter($$(".hero > *:not(img), .bog-section", s)); }
    if (id === "win") { confettiBurst($(".confetti", s)); popIn($(".win__title", s), 200); popIn($(".win__card", s), 380); enter($$(".win__main p, .win__foot .bog-btn", s), 24, 560); }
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

  // One step back: the mirror image of push
  const goBack = guard(async () => {
    const s = $("#" + stack.at(-1)), under = $("#" + stack.at(-2));
    under.hidden = false; under.style.zIndex = 1; s.style.zIndex = 2;
    anim(under, [{ translate: "-28% 0" }, { translate: "0 0" }], 320);
    await anim(s, [{ translate: "0 0" }, { translate: "100% 0" }], 320);
    s.hidden = true; stack.pop(); s.style.zIndex = under.style.zIndex = "";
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
    const t = e.target.closest("[data-close], [data-back], [data-go], [data-toast], [data-case], [data-demo], #banner, #card");
    if (!t) return;
    if (t.id === "banner" || t.id === "card") { e.preventDefault(); return openModal(st.draw || (st.active ? "campaign" : "intro")); }
    if (t.matches("[data-close]")) { if (!busy) { if (stack.at(-1) === "success") settle(); else order = null; closeModal(); } return; }
    if (t.matches("[data-back]")) return stack.length > 1 ? goBack() : closeModal();
    if (t.dataset.go) return push(t.dataset.go);
    if (t.dataset.case) return setCase(t.dataset.case, true);
    if (t.dataset.demo) {
      setTimeout(() => $$(".bog-tabbar__item").forEach(b => b.dataset.page === "my-space" ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")), 500);
      return setCase(t.dataset.demo);
    }
    // phones have no case list: the ₾ tab opens the winner screen; a reload goes back
    if (window.BOG) BOG.toast({ status: "neutral", text: "ეს ნაბიჯი პროტოტიპში არ შედის", host: $("#phone") });
  });
  $("#camp-cta").addEventListener("click", () => push(st.tickets >= MAX ? "tickets" : "buy"));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && stack.length && $("#from-page").hidden) $(`#${stack.at(-1)} :is([data-close], [data-back])`).click(); });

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
