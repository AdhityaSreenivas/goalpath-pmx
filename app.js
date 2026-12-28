(function () {
  const E = window.GoalEngine;
  const rs = n => "₹" + Math.round(n).toLocaleString("en-IN");
  const pct = n => Math.round(n * 100) + "%";
  const AARAV = { item: "bike", priceToday: 120000, months: 24, inflation: 0.05, saved: 40000, monthly: 3000, income: 35000, riskCapacity: "medium" };
  let g = Object.assign({}, AARAV), plan = null, lang = "en";
  const el = document.getElementById("screen");

  function allocBar(a) {
    return `<div class="alloc">${["savings", "debt", "equity", "gold"].filter(b => a[b] > 0).map(b => `<span class="${b}" style="width:${a[b] * 100}%"></span>`).join("")}</div>
    <div class="legend">${["savings", "debt", "equity", "gold"].filter(b => a[b] > 0).map(b => `<span><i class="${b}"></i>${b[0].toUpperCase() + b.slice(1)} ${pct(a[b])}</span>`).join("")}</div>`;
  }
  function chart(sim, target) {
    const W = 340, H = 150, P = 26, max = Math.max(target, ...sim.rows.map(r => r.total)) * 1.05;
    const x = m => P + (W - P - 6) * m / g.months, y = v => H - 18 - (H - 30) * v / max;
    const pts = [[0, g.saved]].concat(sim.rows.map(r => [r.month, r.total]));
    const pr = [[0, g.priceToday]].concat(sim.rows.map(r => [r.month, r.price]));
    const path = a => a.map((p, i) => (i ? "L" : "M") + x(p[0]).toFixed(1) + " " + y(p[1]).toFixed(1)).join(" ");
    return `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Projected savings against the bike's price">
      <path d="${path(pr)}" fill="none" stroke="#f59e0b" stroke-width="2" stroke-dasharray="4 3"/>
      <path d="${path(pts)}" fill="none" stroke="#00a37a" stroke-width="2.5"/>
      <text x="${P}" y="${H - 4}">Now</text><text x="${x(12) - 12}" y="${H - 4}">12 mo</text><text x="${x(g.months) - 26}" y="${H - 4}">${g.months} mo</text>
      <text x="${P}" y="12">— Your money</text><text x="${P + 92}" y="12" style="fill:#b45309">- - Bike price</text></svg>`;
  }

  function screenGoal() {
    el.innerHTML = `<h2>What are you saving for?</h2>
    <p class="muted">Say it in your own words, in English or Hindi. GoalPath's AI turns it into a goal and asks only what it can't work out.</p>
    <textarea id="say">I want to buy a bike in 2 years. It costs about 1.2 lakh now. I have 40k saved and can put 3000 a month.</textarea>
    <button class="ghost" id="parse" style="margin-top:8px">Understand my goal</button>
    <div id="parsed"></div>`;
    document.getElementById("parse").onclick = () => {
      const t = document.getElementById("say").value.toLowerCase();
      const num = s => { const m = s.match(/([\d.,]+)\s*(lakh|l\b|k\b|thousand)?/); if (!m) return null; let v = parseFloat(m[1].replace(/,/g, "")); if (m[2] && m[2].startsWith("l")) v *= 100000; if (m[2] && (m[2] === "k" || m[2] === "thousand")) v *= 1000; return v; };
      const cost = t.match(/(?:costs?|price|for)[^\d]*([\d.,]+\s*(?:lakh|l\b|k\b|thousand)?)/); if (cost) g.priceToday = num(cost[1]) || g.priceToday;
      const yrs = t.match(/(\d+)\s*(year|yr)/), mos = t.match(/(\d+)\s*month(?!ly| a)/); if (yrs) g.months = +yrs[1] * 12; if (mos && !/a month/.test(mos[0])) g.months = +mos[1];
      const sv = t.match(/([\d.,]+\s*(?:lakh|k\b|thousand)?)\s*saved/); if (sv) g.saved = num(sv[1]) || g.saved;
      const mo = t.match(/([\d.,]+\s*(?:k\b|thousand)?)\s*(?:a|per|every)\s*month/); if (mo) g.monthly = num(mo[1]) || g.monthly;
      const it = t.match(/buy an? ([a-z]+)/); if (it) g.item = it[1];
      document.getElementById("parsed").innerHTML = `<div class="card"><span class="pill">AI understood</span>
      <div class="grid">
        <div><label>Goal</label><input id="f_item" value="${g.item}"></div>
        <div><label>Price today (₹)</label><input id="f_price" type="number" value="${g.priceToday}"></div>
        <div><label>Months away</label><input id="f_months" type="number" value="${g.months}"></div>
        <div><label>Price rise per year</label><input id="f_infl" type="number" step="0.5" value="${g.inflation * 100}"></div>
        <div><label>Saved so far (₹)</label><input id="f_saved" type="number" value="${g.saved}"></div>
        <div><label>Can add per month (₹)</label><input id="f_monthly" type="number" value="${g.monthly}"></div>
      </div>
      <label>How steady is your income?</label>
      <select id="f_risk"><option value="low">Not steady (gig, commission only)</option><option value="medium" selected>Mostly steady, some variable pay</option><option value="high">Very steady, with a buffer</option></select>
      <p class="muted">The 5% yearly price rise is an estimate from recent two-wheeler price changes. You can edit it. Your emergency fund is kept separate.</p>
      </div><button class="primary" id="build">Build my plan</button>`;
      document.getElementById("build").onclick = () => {
        g.item = document.getElementById("f_item").value || "goal";
        g.priceToday = +document.getElementById("f_price").value; g.months = +document.getElementById("f_months").value;
        g.inflation = +document.getElementById("f_infl").value / 100; g.saved = +document.getElementById("f_saved").value;
        g.monthly = +document.getElementById("f_monthly").value; g.riskCapacity = document.getElementById("f_risk").value;
        screenPlan();
      };
    };
  }

  function screenPlan() {
    plan = E.startingPlan(g);
    const sim = E.simulate(g, plan, {});
    const p0 = Object.assign({}, plan, { rates: Object.assign({}, plan.rates, { equity: 0 }) });
    const sim0 = E.simulate(g, p0, {});
    const eqAll = E.fv(g.saved, g.monthly, g.months, 0.10);
    const ok = plan.shortfallSafe <= 0;
    el.innerHTML = `<button class="back" data-go="goal">‹ Goal</button>
    <h2>Your ${g.item} plan</h2>
    <div class="card"><div class="muted">${g.item[0].toUpperCase() + g.item.slice(1)} price in ${g.months} months</div><div class="big">${rs(plan.target)}</div>
    <div class="muted">${rs(g.priceToday)} today, rising ${pct(g.inflation)} a year</div></div>
    <div class="card"><span class="pill ${ok ? "" : "warn"}">${ok ? "On track without equity" : "Safe path falls short"}</span>
    <p class="muted" style="margin:8px 0 0">At ${rs(g.monthly)} a month in safe debt funds (7%), you'd have <b>${rs(plan.safeFV)}</b>${ok ? "." : `, <b>${rs(plan.shortfallSafe)} short</b>. A savings account (3%) gets ${rs(plan.savingsFV)}. Even all-equity at an assumed 10% gets only ${rs(eqAll)}, with real risk of less. Equity can't safely close this gap.`}</p></div>
    <h3>Recommended plan</h3>
    <div class="card"><div class="big">${rs(plan.monthlyNeeded)} <span class="muted">a month</span></div>
    ${plan.topUp > 0 ? `<p class="muted" style="margin:2px 0">${rs(plan.topUp)} more than today, about ${pct(plan.topUp / (g.income || 35000))} of your salary.</p>` : ""}
    ${allocBar(plan.alloc)}
    <p class="muted">Debt funds carry the goal. A small equity cushion (capped at ${pct(plan.cap)} for ${g.months} months and your income) adds a buffer. Even if equity earns nothing, you reach ${rs(sim0.final)} (${pct(sim0.final / plan.target)} of the price).</p>
    ${chart(sim, plan.target)}
    <table><tr><th>When</th><th>Mix</th><th>Projected</th></tr>
    <tr><td>Now</td><td>${pct(plan.alloc.debt)} debt, ${pct(plan.alloc.equity)} equity</td><td>${rs(g.saved)}</td></tr>
    <tr><td>Month 12</td><td>${pct(sim.rows[Math.min(12, g.months) - 1].alloc.debt)} debt, ${pct(sim.rows[Math.min(12, g.months) - 1].alloc.equity)} equity</td><td>${rs(sim.rows[Math.min(12, g.months) - 1].total)}</td></tr>
    <tr><td>Last 6 months</td><td>100% debt (short-term)</td><td>${rs(sim.rows[Math.max(0, g.months - 7)].total)}</td></tr>
    <tr><td>Month ${g.months}</td><td>Ready to buy</td><td><b>${rs(sim.final)}</b></td></tr></table></div>
    <button class="primary" id="approvePlan">Approve plan and start SIP</button>
    <p class="foot">Base case assumes equity earns 10% a year; it is not fixed. Returns compound yearly; taxes, fees and exit loads ignored. Hypothetical figures, not investment advice.</p>`;
    document.getElementById("approvePlan").onclick = () => { el.insertAdjacentHTML("beforeend", `<div class="toast">Plan approved. In the live product you'd confirm the SIP mandate with UPI AutoPay; nothing moves here. Next: see how GoalPath handles the moments that test this plan.</div><button class="primary" data-go="moments">See moments that matter</button>`); };
  }

  function scenarios() {
    if (!plan) plan = E.startingPlan(g);
    const base = E.simulate(g, plan, {});
    const S = [];
    const dip = E.simulate(g, plan, { events: [{ month: 18, type: "equityShock", pct: -0.15 }] });
    const before18 = base.rows[17].bal.equity, after18 = dip.rows[17].bal.equity;
    S.push({ id: "dip", tag: "Market dip", when: "Month 18", title: "Equity markets fell 15%",
      changed: `Your equity cushion dropped from ${rs(before18 + 0)} to ${rs(after18)}, a fall of ${rs(before18 - after18)}.`,
      means: `You're still at ${rs(dip.final)} of ${rs(dip.price)} by month 24 (${(dip.final / dip.price * 100).toFixed(1)}%). The fall barely touches the goal because equity was only 5% of your money.`,
      opts: [
        { k: "Move the equity cushion to debt now, as planned", d: `With 6 months left there isn't time to wait for a recovery. You end around ${rs(dip.final)}; a one-time ₹100 closes the last gap.`, rec: true },
        { k: "Wait 2 months, then move it", d: "May recover some of the fall, or lose more. Not suggested this close to the date." },
        { k: "Move everything to a savings account", d: "Earns 3% instead of 7%. Costs you about ₹2,000 by month 24." }],
      why: { en: "Markets fall sometimes, and this one doesn't put your bike at risk. What matters now is the date, not the upside. So I suggest finishing the planned move to debt instead of panic-selling or waiting for a bounce.",
        hi: "बाज़ार कभी-कभी गिरता है, और इस गिरावट से आपकी बाइक का लक्ष्य खतरे में नहीं है। अब तारीख ज़्यादा ज़रूरी है, मुनाफ़ा नहीं। इसलिए सुझाव है कि घबराकर बेचने या उछाल का इंतज़ार करने के बजाय, तय योजना के अनुसार पैसा डेट में ले जाएँ।" } });
    const rally = E.simulate(g, plan, { events: [{ month: 12, type: "equityShock", pct: 0.25 }] });
    const rallyLock = E.simulate(g, plan, { events: [{ month: 12, type: "equityShock", pct: 0.25 }, { month: 13, type: "lockGains" }] });
    S.push({ id: "rally", tag: "Market rally", when: "Month 12", title: "Equity markets rose 25%",
      changed: `Your money is ${rs(rally.rows[11].total)}, about ${rs(rally.rows[11].total - base.rows[11].total)} ahead of plan.`,
      means: `If you lock it in, you reach about ${rs(rallyLock.final)}, ${rs(rallyLock.final - rallyLock.price)} above the price. That extra covers a surprise price rise.`,
      opts: [
        { k: "Lock in the gain: move all equity to debt", d: "Protects the buffer. You give up any further rise.", rec: true },
        { k: "Keep the plan's 5% equity", d: "Small further upside, small risk of giving the gain back." },
        { k: "Stay invested for more upside", d: "A friend may say this. With 12 months left, a 15% fall would wipe out the gain." }],
      why: { en: "You're ahead of target, so you don't need more risk to buy the bike. Locking in the gain turns luck into a safety buffer. Staying in equity now only adds risk, not certainty.",
        hi: "आप लक्ष्य से आगे हैं, इसलिए बाइक के लिए और जोखिम की ज़रूरत नहीं। मुनाफ़ा सुरक्षित करने से किस्मत एक सुरक्षा कवच बन जाती है।" } });
    const inf = E.simulate(g, plan, { inflationByYear: [0.10, g.inflation] });
    const infFix = E.simulate(g, plan, { inflationByYear: [0.10, g.inflation], events: [{ month: 13, type: "setMonthly", amount: plan.monthlyNeeded + 500 }] });
    S.push({ id: "infl", tag: "Price shock", when: "Month 12", title: "The bike's price rose 10% this year, not 5%",
      changed: `The bike now costs about ${rs(g.priceToday * 1.1)} and should reach ${rs(inf.price)} at purchase, ${rs(inf.price - plan.target)} more than planned.`,
      means: `On the current plan you'd have ${rs(inf.final)}, ${rs(inf.gap)} short.`,
      opts: [
        { k: `Add ₹500 a month for the last 12 months (${rs(plan.monthlyNeeded + 500)})`, d: `Reaches ${rs(infFix.final)}. Keeps the date. About 1.4% of your salary.`, rec: true },
        { k: "Push the purchase back by 2 months", d: "No extra money needed. You get the bike later." },
        { k: "Pick a variant about ₹6,000 cheaper", d: "Same date, same money. A different bike." },
        { k: "Take more equity risk to catch up", d: "Not offered: with 12 months left this could make the gap bigger." }],
      why: { en: "The goal moved, not the market. Taking more risk to catch up is how goals get missed, so I suggest a small top-up, or a later date if money is tight.",
        hi: "लक्ष्य की कीमत बढ़ी है, बाज़ार नहीं बदला। पकड़ने के लिए जोखिम बढ़ाना ठीक नहीं, इसलिए थोड़ी अतिरिक्त बचत या थोड़ी देर से ख़रीद बेहतर है।" } });
    const cut = E.simulate(g, plan, { events: [{ month: 6, type: "debtRate", rate: 0.065 }] });
    S.push({ id: "cut", tag: "Rate cut", when: "Month 6", title: "RBI cut the repo rate by 0.5 points",
      changed: "New debt fund returns are expected to dip from about 7% to 6.5%.",
      means: `Projected money at month 24 moves from ${rs(base.final)} to ${rs(cut.final)}. You still reach ${rs(cut.price)}.`,
      opts: [
        { k: "Hold steady, no change", d: "Your plan still reaches the price.", rec: true },
        { k: "Add ₹100 a month as extra buffer", d: "Small safety margin. Optional." }],
      why: { en: "This is a case where doing nothing is the right call. The change costs you a few hundred rupees and your goal is still covered. Moving money to chase returns would cost more.",
        hi: "यहाँ कुछ न करना ही सही है। असर कुछ सौ रुपये का है और लक्ष्य पूरा होता है।" } });
    const job = E.simulate(g, plan, { events: [{ month: 13, type: "pauseContrib", months: 2 }] });
    const jobFix = E.simulate(g, plan, { events: [{ month: 13, type: "pauseContrib", months: 2 }, { month: 15, type: "setMonthly", amount: 4200 }] });
    S.push({ id: "job", tag: "Income change", when: "Month 12", title: "You're between jobs for 2 months",
      changed: "GoalPath paused your SIP for 2 months with no penalty. Your invested money stays put.",
      means: `Skipping 2 months leaves you ${rs(job.gap)} short by month 24.`,
      opts: [
        { k: "When you're back, add ₹700 a month for 10 months (₹4,200)", d: `Reaches ${rs(jobFix.final)}, on the original date.`, rec: true },
        { k: "Keep ₹3,500 and push the purchase back 2 months", d: "No strain on your new salary." },
        { k: "Take money from my emergency fund", d: "Not suggested: that fund is for exactly this time." }],
      why: { en: "Losing income is stressful, so the plan bends instead of breaking. Nothing is sold, and you choose how to catch up once a salary comes in again.",
        hi: "नौकरी जाना तनाव भरा है, इसलिए योजना लचीली है। कुछ भी बेचा नहीं गया; नई सैलरी आने पर आप तय करें कि कैसे भरपाई करें।" } });
    return S;
  }

  function screenMoments() {
    const S = scenarios();
    el.innerHTML = `<button class="back" data-go="plan">‹ Plan</button><h2>Moments that matter</h2>
    <p class="muted">GoalPath watches markets, rates, the goal's price and your income. When something changes, it tells you what it means and asks before anything moves. Tap one to see it.</p>
    ${S.map((s, i) => `<div class="card tap" data-s="${i}"><span class="pill ${s.id === "dip" || s.id === "infl" || s.id === "job" ? "warn" : ""}">${s.tag}</span> <span class="muted">${s.when}</span><div style="font-weight:700;margin-top:6px">${s.title}</div></div>`).join("")}`;
    el.querySelectorAll("[data-s]").forEach(c => c.onclick = () => screenApprove(S[+c.dataset.s]));
  }

  function screenApprove(s) {
    let pick = s.opts.findIndex(o => o.rec);
    const render = () => {
      el.innerHTML = `<button class="back" data-go="moments">‹ Moments</button>
      <span class="pill warn">${s.tag} · ${s.when}</span><h2 style="margin-top:8px">${s.title}</h2>
      <div class="card"><b>What changed</b><p class="muted" style="margin:4px 0 0">${s.changed}</p></div>
      <div class="card"><b>What it means for your ${g.item}</b><p class="muted" style="margin:4px 0 0">${s.means}</p></div>
      <h3>Your options</h3>
      ${s.opts.map((o, i) => `<label class="opt ${i === pick ? "sel" : ""}" data-o="${i}"><input type="radio" name="o" ${i === pick ? "checked" : ""}><span><b>${o.k}</b>${o.rec ? ' <span class="pill">Suggested</span>' : ""}<br><span class="muted">${o.d}</span></span></label>`).join("")}
      <div class="why"><button class="ghost lang" id="lang">${lang === "en" ? "हिंदी" : "English"}</button><b>Why GoalPath suggests this</b><br>${s.why[lang]}</div>
      <div class="row"><button class="ghost" id="notnow" style="margin-top:14px">Not now</button><button class="primary" id="ok">Approve</button></div>
      <p class="foot">General guidance on your own goal, based on the rules you agreed to. Not personalised investment advice. Nothing moves until you approve, and you can undo within 24 hours.</p>
      <div id="done"></div>`;
      el.querySelectorAll("[data-o]").forEach(x => x.onclick = () => { pick = +x.dataset.o; render(); });
      document.getElementById("lang").onclick = () => { lang = lang === "en" ? "hi" : "en"; render(); };
      document.getElementById("ok").onclick = () => { document.getElementById("done").innerHTML = `<div class="toast">Approved: “${s.opts[pick].k}”. In the live product this is confirmed with your Groww PIN, then the switch or SIP change is placed. Nothing moves in this demo.</div>`; };
      document.getElementById("notnow").onclick = () => { document.getElementById("done").innerHTML = `<div class="toast">Okay, nothing changes. GoalPath will remind you once in 3 days, and never auto-moves money.</div>`; };
    };
    render();
  }

  document.addEventListener("click", e => { const t = e.target.closest("[data-go]"); if (!t) return; e.preventDefault();
    const s = t.dataset.go; if (s === "goal") screenGoal(); if (s === "plan") screenPlan(); if (s === "moments") screenMoments(); });
  document.getElementById("reset").onclick = () => { g = Object.assign({}, AARAV); plan = null; screenGoal(); };
  screenGoal();
  if (location.hash === "#plan") screenPlan();
  if (location.hash === "#moments") screenMoments();
  const m = location.hash.match(/^#s(\d)$/); if (m) { plan = E.startingPlan(g); screenApprove(scenarios()[+m[1]]); }
})();
