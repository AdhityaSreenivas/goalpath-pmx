(function () {
  const E = window.GoalEngine;
  const rs = n => "₹" + Math.round(n).toLocaleString("en-IN");
  const pct = n => Math.round(n * 100) + "%";
  const AARAV = { item: "bike", priceToday: 120000, months: 24, inflation: 0.05, saved: 40000, monthly: 3000, income: 35000, riskCapacity: "medium" };
  let g = Object.assign({}, AARAV), plan = null, lang = "en", step = 0, seen = new Set(), maxStep = 0;
  const $ = id => document.getElementById(id);
  const screen = $("screen"), dock = $("dock");
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);

  // ---------- chrome: stepper, guide, dock ----------
  const STEPS = ["Your goal", "Your plan", "Test it"];
  function setStep(n) {
    step = n; maxStep = Math.max(maxStep, n);
    $("stepper").innerHTML = STEPS.map((s, i) => `<button ${i > maxStep ? "disabled" : ""} class="${i === n ? "on" : i < n || i <= maxStep ? "done" : ""}" data-step="${i}" aria-current="${i === n ? "step" : "false"}"><i></i>${i + 1}. ${s}</button>`).join("");
    $("stepper").querySelectorAll("button").forEach(b => b.onclick = () => go(+b.dataset.step));
    document.querySelectorAll("#guideSteps li").forEach((li, i) => { li.className = i === n ? "on" : i < maxStep || (i < n) ? "done" : ""; });
    screen.scrollTop = 0;
  }
  function setDock(buttons) {
    dock.innerHTML = buttons.map((b, i) => `<button class="btn ${b.kind || "primary"}" data-i="${i}">${b.label}${b.sub ? `<small>${b.sub}</small>` : ""}</button>`).join("");
    dock.querySelectorAll("button").forEach(x => x.onclick = () => buttons[+x.dataset.i].on());
  }
  function go(n) { if (n === 0) screenGoal(); if (n === 1) screenPlan(); if (n === 2) screenMoments(); }
  function ensurePlan() { if (!plan) plan = E.startingPlan(g); }

  // ---------- 1. goal ----------
  function readGoal(text) {
    const t = text.toLowerCase(), found = [];
    const num = s => { const m = s.match(/([\d.,]+)\s*(lakh|lac|l\b|k\b|thousand)?/); if (!m) return null; let v = parseFloat(m[1].replace(/,/g, "")); if (m[2] && /^l/.test(m[2])) v *= 100000; if (m[2] && (m[2] === "k" || m[2] === "thousand")) v *= 1000; return v; };
    const it = t.match(/(?:buy|get|save for) (?:an? |my )?([a-z]+)/); if (it) { g.item = it[1]; found.push("goal"); }
    const cost = t.match(/(?:costs?|price|worth|for)[^\d₹]*₹?\s*([\d.,]+\s*(?:lakh|lac|l\b|k\b|thousand)?)/); if (cost && num(cost[1])) { g.priceToday = num(cost[1]); found.push("price"); }
    const yrs = t.match(/(\d+(?:\.\d+)?)\s*(?:years?|yrs?|saal)/), mos = t.match(/(\d+)\s*months?(?!ly)/);
    if (yrs) { g.months = Math.round(+yrs[1] * 12); found.push("date"); } else if (mos && !/a month|per month/.test(t.slice(mos.index - 4, mos.index + mos[0].length + 2))) { g.months = +mos[1]; found.push("date"); }
    const sv = t.match(/([\d.,]+\s*(?:lakh|k\b|thousand)?)\s*(?:saved|in savings|already)/); if (sv && num(sv[1])) { g.saved = num(sv[1]); found.push("savings"); }
    const mo = t.match(/₹?\s*([\d.,]+\s*(?:k\b|thousand)?)\s*(?:a|per|every|each)\s*month/); if (mo && num(mo[1])) { g.monthly = num(mo[1]); found.push("monthly amount"); }
    return found;
  }
  function field(id, label, val, hint, type) {
    return `<div class="f ${type === "full" ? "full" : ""}"><label for="${id}">${label}</label><input id="${id}" inputmode="numeric" value="${val}">${hint ? `<div class="hint">${hint}</div>` : ""}</div>`;
  }
  function screenGoal() {
    setStep(0);
    screen.innerHTML = `<span class="eyebrow">Step 1 of 3</span>
    <h2 class="t">What are you saving for?</h2>
    <p class="sub">Write it the way you'd tell a friend. We've filled in Aarav's goal so you can go straight to the next step.</p>
    <div class="say"><textarea id="say" aria-label="Describe your goal">I want to buy a bike in 2 years. It costs about 1.2 lakh now. I have 40k saved and can put 3000 a month.</textarea></div>
    <button class="read" id="readBtn">Fill in the details from my words ↓</button>
    <div class="got" id="got" aria-live="polite"></div>
    <div class="fields" id="fields"></div>`;
    renderFields();
    $("readBtn").onclick = () => {
      const found = readGoal($("say").value);
      renderFields(true);
      $("got").textContent = found.length ? "✓ Picked up: " + found.join(", ") + ". Check them below." : "Couldn't pick out numbers. Fill in the boxes below instead.";
    };
    setDock([{ label: "See my plan →", sub: "Uses the details below", on: () => { saveFields(); plan = E.startingPlan(g); screenPlan(); } }]);
  }
  function renderFields(flash) {
    $("fields").innerHTML = `
      <div class="f full"><label for="f_item">Goal</label><input id="f_item" value="${cap(g.item)}"></div>
      ${field("f_price", "Price today (₹)", g.priceToday)}
      ${field("f_months", "Months from now", g.months)}
      ${field("f_saved", "Already saved (₹)", g.saved)}
      ${field("f_monthly", "Can add each month (₹)", g.monthly)}
      ${field("f_infl", "Price rise each year (%)", +(g.inflation * 100).toFixed(1), "Our estimate for bikes. Change it if you know better.", "full")}
      <div class="f full"><label for="f_risk">How steady is your income?</label>
        <select id="f_risk"><option value="low">Not steady: gig work or commission only</option><option value="medium">Mostly steady, with some variable pay</option><option value="high">Very steady, and I have savings to fall back on</option></select>
        <div class="hint">This decides how much market risk your goal can take. Your emergency fund stays separate.</div></div>`;
    $("f_risk").value = g.riskCapacity;
    if (flash) $("fields").querySelectorAll("input").forEach(i => { i.classList.remove("flash"); void i.offsetWidth; i.classList.add("flash"); });
  }
  function saveFields() {
    const n = id => +String($(id).value).replace(/[^\d.]/g, "");
    g.item = ($("f_item").value || "goal").toLowerCase(); g.priceToday = n("f_price") || g.priceToday; g.months = Math.max(3, Math.min(60, n("f_months") || g.months));
    g.saved = n("f_saved"); g.monthly = n("f_monthly"); g.inflation = n("f_infl") / 100; g.riskCapacity = $("f_risk").value;
  }

  // ---------- 2. plan ----------
  function chart(sim, target) {
    const W = 340, H = 150, P = 8, max = Math.max(target, ...sim.rows.map(r => r.total)) * 1.08;
    const x = m => P + (W - 2 * P) * m / g.months, y = v => H - 22 - (H - 40) * v / max;
    const pts = [[0, g.saved]].concat(sim.rows.map(r => [r.month, r.total]));
    const pr = [[0, g.priceToday]].concat(sim.rows.map(r => [r.month, r.price]));
    const path = a => a.map((p, i) => (i ? "L" : "M") + x(p[0]).toFixed(1) + " " + y(p[1]).toFixed(1)).join(" ");
    const area = path(pts) + ` L${x(g.months)} ${H - 22} L${x(0)} ${H - 22} Z`;
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Your money grows to meet the ${g.item}'s rising price by month ${g.months}">
      <path d="${area}" fill="#00a37a" opacity=".08"/>
      <path d="${path(pr)}" fill="none" stroke="#b45309" stroke-width="2" stroke-dasharray="5 4"/>
      <path d="${path(pts)}" fill="none" stroke="#00a37a" stroke-width="3" stroke-linecap="round"/>
      <circle cx="${x(g.months)}" cy="${y(sim.final)}" r="4" fill="#00a37a"/>
      <text x="${P}" y="${H - 6}">Today</text><text x="${x(g.months / 2) - 14}" y="${H - 6}">Month ${Math.round(g.months / 2)}</text><text x="${W - P}" y="${H - 6}" text-anchor="end">Month ${g.months}</text>
      <text x="${P}" y="12" style="fill:#00805f;font-weight:600">━ Your money</text><text x="${P + 90}" y="12" style="fill:#b45309;font-weight:600">┅ ${cap(g.item)} price</text></svg>`;
  }
  function screenPlan() {
    ensurePlan(); setStep(1);
    const sim = E.simulate(g, plan, {});
    const p0 = Object.assign({}, plan, { rates: Object.assign({}, plan.rates, { equity: 0 }) });
    const sim0 = E.simulate(g, p0, {});
    const eqAll = E.fv(g.saved, g.monthly, g.months, 0.10);
    const ok = plan.shortfallSafe <= 0;
    const r12 = sim.rows[Math.min(12, g.months) - 1];
    screen.innerHTML = `<span class="eyebrow">Step 2 of 3</span>
    <h2 class="t">Your ${g.item} plan</h2>
    <p class="sub">The ${g.item} costs ${rs(g.priceToday)} today. With prices rising ${pct(g.inflation)} a year, you'll need <b>${rs(plan.target)}</b> in ${g.months} months.</p>
    <div class="card ${ok ? "good" : "warn"}"><div class="verdict"><span class="dot ${ok ? "ok" : ""}">${ok ? "✓" : "!"}</span><div>
      <p><b>${ok ? `${rs(g.monthly)} a month is enough, with no market risk.` : `${rs(g.monthly)} a month won't get you there safely.`}</b></p>
      <ul class="compare">
        <li><span>Savings account (3%)</span><span class="${plan.savingsFV >= plan.target ? "ok" : "short"}">${rs(plan.savingsFV)}</span></li>
        <li><span>Debt funds (7%), low risk</span><span class="${plan.safeFV >= plan.target ? "ok" : "short"}">${rs(plan.safeFV)}</span></li>
        ${ok ? "" : `<li><span>All in equity (if it earns 10%)</span><span class="short">${rs(eqAll)}</span></li>`}
      </ul></div></div></div>
    <div class="card"><h3>What GoalPath suggests</h3>
      <div class="big">${rs(plan.monthlyNeeded)} <small>a month${plan.topUp > 0 ? `, ${rs(plan.topUp)} more than now` : ""}</small></div>
      <div class="alloc" aria-hidden="true">${plan.alloc.debt ? `<span class="c-debt" style="width:${plan.alloc.debt * 100}%"></span>` : ""}${plan.alloc.equity ? `<span class="c-equity" style="width:${plan.alloc.equity * 100}%"></span>` : ""}</div>
      <div class="legend"><span><i class="c-debt"></i>Debt funds ${pct(plan.alloc.debt)}</span>${plan.alloc.equity ? `<span><i class="c-equity"></i>Equity ${pct(plan.alloc.equity)}</span>` : ""}</div>
      <p class="sub" style="margin:10px 0 0">Debt funds carry the goal. ${plan.alloc.equity ? `A small equity part adds a cushion. Even if equity earns nothing, you'd still have ${rs(sim0.final)}.` : "No equity needed."}</p></div>
    <div class="card"><h3>How your money grows</h3>${chart(sim, plan.target)}</div>
    <div class="card"><h3>What happens when</h3><ul class="timeline">
      <li><b>Today</b><span>${rs(g.saved)} goes in: ${pct(plan.alloc.debt)} debt${plan.alloc.equity ? `, ${pct(plan.alloc.equity)} equity` : ""}. Monthly SIP of ${rs(plan.monthlyNeeded)} starts.</span></li>
      ${g.months > 12 ? `<li><b>Month 12</b><span>About ${rs(r12.total)}. Equity cut to ${pct(E.glideAlloc(plan.alloc, g.months, 12, g.riskCapacity).equity)} to lower risk.</span></li>` : ""}
      <li><b>Last 6 months</b><span>Everything moves to safe, short-term debt, so a market fall can't hurt the goal.</span></li>
      <li><b>Month ${g.months}</b><span>About <b style="display:inline">${rs(sim.final)}</b>, ready to buy your ${g.item}.</span></li></ul></div>
    <details><summary>Why not just put more in equity?</summary><p>With ${g.months} months to go, a market fall could leave you short right when you need the money. GoalPath only takes risk your goal can survive. If you need more, it asks for a little more each month instead.</p></details>
    <p class="fineprint">Base case assumes equity earns 10% a year, which is not guaranteed. Returns compound yearly; taxes and fees ignored. Hypothetical figures, not investment advice.</p>`;
    setDock([{ label: "← Edit", kind: "secondary", on: screenGoal }, { label: "Approve plan", sub: "Then test it against real-life moments", on: approvedPlan }]);
  }
  function approvedPlan() {
    screen.innerHTML = `<div class="center"><div class="done-ic">✓</div><h2 class="t">Plan approved</h2>
      <p class="sub">In the real app you'd confirm a ${rs(plan.monthlyNeeded)} monthly SIP with UPI AutoPay. In this demo, nothing moves.</p></div>
      <div class="card soft"><p><b>What happens next?</b><br>GoalPath keeps watch for you: markets, interest rates, the ${g.item}'s price and your salary. When something changes, it tells you what it means in rupees and asks before changing anything.</p></div>`;
    setDock([{ label: "Test the plan →", sub: "Try a market fall, a price jump and more", on: screenMoments }]);
  }

  // ---------- 3. moments ----------
  function scenarios() {
    ensurePlan();
    const base = E.simulate(g, plan, {});
    const S = [];
    const dip = E.simulate(g, plan, { events: [{ month: 18, type: "equityShock", pct: -0.15 }] });
    const b18 = base.rows[Math.min(18, g.months) - 1].bal.equity, a18 = dip.rows[Math.min(18, g.months) - 1].bal.equity;
    S.push({ id: "dip", ic: "📉", tag: "Market fall", when: "Month 18", title: "The stock market fell 15%",
      changed: `Your equity part dropped from ${rs(b18)} to ${rs(a18)}. That's ${rs(b18 - a18)} less.`,
      means: `You're still on course for ${rs(dip.final)} of the ${rs(dip.price)} you need (${(dip.final / dip.price * 100).toFixed(1)}%). The fall barely matters because only 5% of your money was in equity.`,
      opts: [
        { k: "Move the equity part to debt now", d: `This was already planned for month 18. With 6 months left, there's no time to wait for a recovery.`, rec: true, done: "Your equity part moves to debt funds. Your plan stays on track." },
        { k: "Wait 2 months, then move it", d: "The market might recover, or fall further. Risky this close to the date.", done: "We'll check again in 2 months and ask you then." },
        { k: "Move everything to a savings account", d: "Earns 3% instead of 7%. Costs you about ₹2,000 by month 24.", done: "Everything moves to your savings account." }],
      why: { en: "Markets fall sometimes, and this fall doesn't put your bike at risk. With 6 months left, the date matters more than any bounce back. So the safest choice is to finish the move we'd already planned.",
        hi: "बाज़ार कभी-कभी गिरता है, और इस गिरावट से आपकी बाइक का लक्ष्य खतरे में नहीं है। 6 महीने बचे हैं, इसलिए तारीख ज़्यादा ज़रूरी है। सबसे सुरक्षित रास्ता है पहले से तय योजना के अनुसार पैसा डेट फंड में ले जाना।" } });
    const rally = E.simulate(g, plan, { events: [{ month: 12, type: "equityShock", pct: 0.25 }] });
    const lock = E.simulate(g, plan, { events: [{ month: 12, type: "equityShock", pct: 0.25 }, { month: 13, type: "lockGains" }] });
    S.push({ id: "rally", ic: "📈", tag: "Market rise", when: "Month 12", title: "The stock market rose 25%",
      changed: `You have ${rs(rally.rows[11].total)}. That's ${rs(rally.rows[11].total - base.rows[11].total)} more than planned.`,
      means: `If you lock this in, you'll reach about ${rs(lock.final)}, which is ${rs(lock.final - lock.price)} more than the ${g.item} costs. That extra can cover a surprise price rise.`,
      opts: [
        { k: "Lock in the gain: move equity to debt", d: "Keeps your extra money safe. You miss any further rise.", rec: true, done: "Your equity moves to debt funds. The extra is now a safety buffer." },
        { k: "Keep the planned 5% in equity", d: "A little more upside, and a little risk of losing the gain.", done: "No change. Your plan carries on as before." },
        { k: "Stay invested for more upside", d: "Friends may say this. With 12 months left, a 15% fall would wipe out the gain.", done: "No change. GoalPath will move equity out as planned at month 18." }],
      why: { en: "You're ahead, so you don't need more risk to buy your bike. Locking in the gain turns good luck into a safety buffer.",
        hi: "आप लक्ष्य से आगे हैं, इसलिए बाइक के लिए और जोखिम की ज़रूरत नहीं। मुनाफ़ा सुरक्षित करने से किस्मत एक सुरक्षा कवच बन जाती है।" } });
    const inf = E.simulate(g, plan, { inflationByYear: [0.10, g.inflation] });
    const infFix = E.simulate(g, plan, { inflationByYear: [0.10, g.inflation], events: [{ month: 13, type: "setMonthly", amount: plan.monthlyNeeded + 500 }] });
    S.push({ id: "infl", ic: "🏷️", tag: "Price rise", when: "Month 12", title: `The ${g.item} got 10% dearer this year`,
      changed: `It now costs about ${rs(g.priceToday * 1.1)}. By your purchase date it should cost ${rs(inf.price)}, which is ${rs(inf.price - plan.target)} more than planned.`,
      means: `On your current plan you'd have ${rs(inf.final)}, so you'd be ${rs(inf.gap)} short.`,
      opts: [
        { k: `Add ₹500 a month for the next 12 months`, d: `Your SIP becomes ${rs(plan.monthlyNeeded + 500)}. You reach ${rs(infFix.final)} on the same date.`, rec: true, done: `Your SIP goes up to ${rs(plan.monthlyNeeded + 500)} from next month.` },
        { k: "Buy 2 months later", d: "No extra money needed. You get the bike a bit later.", done: "Your goal date moves 2 months later." },
        { k: "Choose a variant about ₹6,000 cheaper", d: "Same date, same money, a different model.", done: "Your goal amount is lowered by ₹6,000." },
        { k: "Take more equity risk to catch up", d: "Not available: with 12 months left this could make the gap bigger.", no: true }],
      why: { en: "The bike's price moved, not the market. Chasing it with more risk is how goals get missed. A small top-up, or buying a little later, is the reliable fix.",
        hi: "बाइक की कीमत बढ़ी है, बाज़ार नहीं बदला। ज़्यादा जोखिम लेकर पकड़ने से लक्ष्य छूट जाते हैं। थोड़ी अतिरिक्त बचत या थोड़ी देर से ख़रीद बेहतर है।" } });
    const cut = E.simulate(g, plan, { events: [{ month: 6, type: "debtRate", rate: 0.065 }] });
    S.push({ id: "cut", ic: "🏦", tag: "Interest rates", when: "Month 6", title: "RBI cut interest rates by 0.5%",
      changed: "Debt funds are now expected to earn about 6.5% instead of 7%.",
      means: `You'll reach about ${rs(cut.final)} instead of ${rs(base.final)}. That's still enough for the ${rs(cut.price)} you need.`,
      opts: [
        { k: "Keep everything as it is", d: "Your plan still reaches the price.", rec: true, done: "No change. GoalPath keeps watching." },
        { k: "Add ₹100 a month as a buffer", d: "A small extra cushion. Optional.", done: "Your SIP goes up by ₹100 a month." }],
      why: { en: "Sometimes the best move is no move. This change costs you a few hundred rupees and your goal is still covered.",
        hi: "कभी-कभी कुछ न करना ही सबसे सही है। असर कुछ सौ रुपये का है और लक्ष्य अब भी पूरा होता है।" } });
    const job = E.simulate(g, plan, { events: [{ month: 13, type: "pauseContrib", months: 2 }] });
    const jobFix = E.simulate(g, plan, { events: [{ month: 13, type: "pauseContrib", months: 2 }, { month: 15, type: "setMonthly", amount: plan.monthlyNeeded + 700 }] });
    S.push({ id: "job", ic: "💼", tag: "Income change", when: "Month 12", title: "You're between jobs for 2 months",
      changed: "No salary came in, so GoalPath paused your SIP for 2 months. No penalty, and nothing was sold.",
      means: `Missing 2 months leaves you ${rs(job.gap)} short by month ${g.months}.`,
      opts: [
        { k: `Add ₹700 a month once you're back`, d: `For 10 months your SIP is ${rs(plan.monthlyNeeded + 700)}. You reach ${rs(jobFix.final)} on the original date.`, rec: true, done: "Your SIP restarts with ₹700 extra when your next salary arrives." },
        { k: "Keep the same SIP and buy 2 months later", d: "No strain on your new salary.", done: "Your goal date moves 2 months later." },
        { k: "Use my emergency fund", d: "Not suggested: that fund is for times like this.", done: "Okay. We'd still suggest keeping it for emergencies." }],
      why: { en: "Losing income is stressful, so the plan bends instead of breaking. You choose how to catch up once your salary comes in again.",
        hi: "नौकरी जाना तनाव भरा है, इसलिए योजना लचीली है। नई सैलरी आने पर आप तय करें कि कैसे भरपाई करें।" } });
    return S;
  }
  function screenMoments() {
    ensurePlan(); setStep(2);
    const S = scenarios();
    screen.innerHTML = `<span class="eyebrow">Step 3 of 3</span>
    <h2 class="t">Test your plan</h2>
    <p class="sub">Real life will test this plan. Pick a moment to see what GoalPath tells you, and what it asks you to approve.</p>
    ${S.map((s, i) => `<button class="moment ${seen.has(s.id) ? "seen" : ""}" data-s="${i}">
      <span class="ic" aria-hidden="true">${s.ic}</span><span class="tx"><small>${s.tag} · ${s.when}</small><b>${s.title}</b></span>
      <span class="go">${seen.has(s.id) ? "Seen ✓" : "Open ›"}</span></button>`).join("")}
    <p class="fineprint">GoalPath watches the stock market, RBI rates, the price of your ${g.item} and your salary credits. It never moves money on its own.</p>`;
    screen.querySelectorAll("[data-s]").forEach(c => c.onclick = () => screenApprove(S[+c.dataset.s]));
    setDock([{ label: "← Back to plan", kind: "secondary", on: screenPlan }, { label: "Start over with a new goal", kind: "secondary", on: () => { g = Object.assign({}, AARAV); plan = null; seen.clear(); maxStep = 0; screenGoal(); } }]);
  }
  function screenApprove(s) {
    setStep(2);
    let pick = s.opts.findIndex(o => o.rec);
    const render = () => {
      screen.innerHTML = `<span class="eyebrow warn">${s.ic} ${s.tag} · ${s.when}</span>
      <h2 class="t">${s.title}</h2>
      <div class="sec">What changed</div><div class="card soft"><p>${s.changed}</p></div>
      <div class="sec">What it means for your ${g.item}</div><div class="card soft"><p>${s.means}</p></div>
      <div class="sec">Choose what to do</div>
      ${s.opts.map((o, i) => `<button class="opt ${i === pick ? "sel" : ""}" ${o.no ? "disabled" : ""} data-o="${i}" aria-pressed="${i === pick}" style="${o.no ? "opacity:.55;cursor:not-allowed" : ""}">
        <span class="radio" aria-hidden="true"></span><span><b>${o.k}${o.rec ? '<span class="badge">Suggested</span>' : ""}${o.no ? '<span class="badge no">Not offered</span>' : ""}</b><span class="d">${o.d}</span></span></button>`).join("")}
      <div class="sec">Why GoalPath suggests this</div>
      <div class="why"><div class="head"><b>In plain words</b><button class="lang" id="lang">${lang === "en" ? "हिंदी में पढ़ें" : "Read in English"}</button></div>${s.why[lang]}</div>
      <p class="fineprint">This is general guidance on your own goal, based on rules you agreed to. It's not personal investment advice. Nothing moves until you approve, and you can undo within 24 hours.</p>`;
      screen.querySelectorAll("[data-o]").forEach(x => x.onclick = () => { pick = +x.dataset.o; render(); });
      $("lang").onclick = () => { lang = lang === "en" ? "hi" : "en"; render(); };
      setDock([{ label: "Not now", kind: "secondary", on: () => result(s, null) },
        { label: "Approve", sub: s.opts[pick].k.length > 38 ? s.opts[pick].k.slice(0, 36) + "…" : s.opts[pick].k, on: () => result(s, s.opts[pick]) }]);
    };
    render();
  }
  function result(s, o) {
    seen.add(s.id);
    screen.innerHTML = `<div class="center"><div class="done-ic">${o ? "✓" : "⏸"}</div><h2 class="t">${o ? "Done" : "Nothing changed"}</h2>
      <p class="sub">${o ? o.done : "Your plan stays as it is. GoalPath will remind you once in 3 days. It never moves money on its own."}</p></div>
      <div class="card soft"><p>${o ? "In the real app you'd confirm this with your Groww PIN, and could undo it within 24 hours. In this demo, nothing moves." : "You can come back to this moment anytime from the list."}</p></div>`;
    setDock([{ label: "Try another moment →", on: screenMoments }]);
  }

  // ---------- jump chips in the guide ----------
  function buildJump() {
    ensurePlan();
    const S = scenarios();
    $("jumpList").innerHTML = S.map((s, i) => `<button class="chip" data-j="${i}">${s.ic} ${s.tag}</button>`).join("");
    $("jumpList").querySelectorAll("[data-j]").forEach(b => b.onclick = () => { maxStep = 2; screenApprove(scenarios()[+b.dataset.j]); if (window.innerWidth < 860) document.querySelector(".device").scrollIntoView({ behavior: "smooth" }); });
  }
  buildJump(); plan = null;
  const h = location.hash;
  if (h === "#plan") { maxStep = 1; screenPlan(); } else if (h === "#moments") { maxStep = 2; screenMoments(); }
  else if (/^#s\d$/.test(h)) { maxStep = 2; ensurePlan(); screenApprove(scenarios()[+h[2]]); } else screenGoal();
})();
