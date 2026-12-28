// GoalPath allocation engine (rules layer). Plain JS, no dependencies.
// Model: annual compounding. Money held at the start of a plan year earns that
// year's rate (pro-rata by month if it moves mid-year or the rate changes);
// contributions made during a year start earning the next year. Taxes, fees,
// exit loads ignored. Equity is market-dependent: we assume 10%/yr as a base
// case and test 0% and shocks.
(function (root) {
  const BUCKETS = ["savings", "debt", "equity", "gold"];

  // Equity cap by months left to the goal (before risk-capacity adjustment)
  function equityCapByMonths(left) {
    if (left > 36) return 0.5;
    if (left > 24) return 0.3;
    if (left > 12) return 0.2;
    if (left > 6) return 0.1;
    return 0;
  }
  // Risk capacity: income stability + buffer. Lowers the cap.
  function riskFactor(riskCapacity) {
    return { low: 0.5, medium: 0.75, high: 1 }[riskCapacity] || 0.75;
  }

  const DEFAULT_RATES = { savings: 0.03, debt: 0.07, equity: 0.10, gold: 0.08 };

  function fv(start, monthly, months, rate) {
    // Annual-compounding projection for a single rate.
    let bal = start, base = start, acc = 0;
    for (let m = 1; m <= months; m++) {
      if ((m - 1) % 12 === 0) { base = bal; acc = 0; }
      acc += base * rate / 12;
      bal += monthly;
      if (m % 12 === 0 || m === months) { bal += acc; acc = 0; base = bal; }
    }
    return bal;
  }

  function goalCost(priceToday, months, inflation) {
    return priceToday * Math.pow(1 + inflation, months / 12);
  }

  // Starting plan: floor-first. 1) Can the safe (debt) path reach the goal?
  // 2) If not, what monthly amount makes the safe path reach it?
  // 3) Add an equity cushion only up to the cap, sized so the goal is still
  //    funded if equity earns 0%.
  function startingPlan(g) {
    const months = g.months, target = goalCost(g.priceToday, months, g.inflation);
    const r = Object.assign({}, DEFAULT_RATES, g.rates || {});
    const safeFV = fv(g.saved, g.monthly, months, r.debt);
    const savingsFV = fv(g.saved, g.monthly, months, r.savings);
    // monthly needed on the safe path, rounded up to ₹100
    let need = g.monthly;
    while (fv(g.saved, need, months, r.debt) < target && need < g.monthly * 10) need += 100;
    const cap = Math.round(equityCapByMonths(months) * riskFactor(g.riskCapacity) * 100) / 100;
    // largest equity share (step 5%) within cap where 0%-equity case still >= 99% funded
    let eq = 0;
    for (let e = 0; e <= cap + 1e-9; e += 0.05) {
      const blend0 = (1 - e) * r.debt; // equity earns 0
      if (fv(g.saved, need, months, blend0) >= target * 0.99) eq = Math.round(e * 100) / 100;
    }
    const alloc = { savings: 0, debt: +(1 - eq).toFixed(2), equity: eq, gold: 0 };
    return { target, safeFV, savingsFV, shortfallSafe: target - safeFV, monthlyNeeded: need,
      topUp: need - g.monthly, cap, alloc, rates: r };
  }

  // Glide path: target allocation for a given month (months elapsed)
  function glideAlloc(startAlloc, months, m, riskCapacity) {
    const left = months - m;
    const cap = Math.min(startAlloc.equity, equityCapByMonths(left + 0.001) * riskFactor(riskCapacity) + 1e-9);
    let eq = Math.max(0, Math.min(startAlloc.equity, Math.floor(cap * 20) / 20));
    if (left <= 6) eq = 0;
        return { savings: 0, debt: +(1 - eq).toFixed(2), equity: eq, gold: 0 };
  }

  // Month-by-month simulation with events.
  // events: [{month, type, ...}] types: equityShock{pct}, debtRate{rate},
  // priceInflation{yearRate, fromMonth,toMonth}, pauseContrib{months}, raise{pct}
  function simulate(g, plan, opts) {
    opts = opts || {};
    const months = g.months, r = Object.assign({}, plan.rates);
    let monthly = plan.monthlyNeeded + (opts.extraMonthly || 0);
    const bal = { savings: 0, debt: g.saved * plan.alloc.debt, equity: g.saved * plan.alloc.equity, gold: 0 };
    let base = Object.assign({}, bal), acc = { savings: 0, debt: 0, equity: 0, gold: 0 };
    let price = g.priceToday, pause = 0;
    const rows = [];
    const ev = opts.events || [];
    const glide = opts.glide !== false;
    let alloc = Object.assign({}, plan.alloc);
    const total = () => BUCKETS.reduce((s, b) => s + bal[b] + acc[b], 0);
    function move(from, to, amt) {
      if (amt <= 0 || bal[from] <= 0) return;
      amt = Math.min(amt, bal[from]);
      const f = amt / bal[from];
      bal[from] -= amt; bal[to] += amt;
      const bm = base[from] * f; base[from] -= bm; base[to] += bm;
    }
    function rebalanceTo(a) {
      const t = BUCKETS.reduce((s, b) => s + bal[b], 0);
      // move overweight buckets into underweight ones
      const over = [], under = [];
      BUCKETS.forEach(b => { const d = bal[b] - a[b] * t; if (d > 1) over.push([b, d]); else if (d < -1) under.push([b, -d]); });
      over.forEach(o => { under.forEach(u => { const x = Math.min(o[1], u[1]); if (x > 0) { move(o[0], u[0], x); o[1] -= x; u[1] -= x; } }); });
    }
    for (let m = 1; m <= months; m++) {
      if ((m - 1) % 12 === 0) { base = Object.assign({}, bal); acc = { savings: 0, debt: 0, equity: 0, gold: 0 }; }
      ev.filter(e => e.month === m).forEach(e => {
        if (e.type === "equityShock") { bal.equity *= 1 + e.pct; base.equity *= 1 + e.pct; }
        if (e.type === "debtRate") r.debt = e.rate;
        if (e.type === "pauseContrib") pause = e.months;
        if (e.type === "raise") monthly += e.extra || 0;
        if (e.type === "setMonthly") monthly = e.amount;
        if (e.type === "lockGains") { alloc = { savings: 0, debt: 1, equity: 0, gold: 0 }; rebalanceTo(alloc); }
      });
      if (glide) {
        const ga = glideAlloc(plan.alloc, months, m - 1, g.riskCapacity);
        if (alloc.equity > ga.equity) { alloc = ga; rebalanceTo(alloc); }
      }
      BUCKETS.forEach(b => { acc[b] += base[b] * r[b] / 12; });
      if (pause > 0) { pause--; } else {
        BUCKETS.forEach(b => { bal[b] += monthly * alloc[b]; });
      }
      const infl = (opts.inflationByYear || [g.inflation, g.inflation])[Math.floor((m - 1) / 12)] ?? g.inflation;
      price *= Math.pow(1 + infl, 1 / 12);
      if (m % 12 === 0 || m === months) {
        BUCKETS.forEach(b => { bal[b] += acc[b]; acc[b] = 0; });
        base = Object.assign({}, bal);
      }
      rows.push({ month: m, total: total(), price, alloc: Object.assign({}, alloc),
        bal: { savings: bal.savings + acc.savings, debt: bal.debt + acc.debt, equity: bal.equity + acc.equity, gold: 0 }, monthly: pause >= 0 ? monthly : 0 });
    }
    return { rows, final: total(), price, gap: price - total() };
  }

  root.GoalEngine = { startingPlan, simulate, fv, goalCost, glideAlloc, equityCapByMonths, riskFactor, DEFAULT_RATES };
  if (typeof module !== "undefined") module.exports = root.GoalEngine;
})(typeof window !== "undefined" ? window : globalThis);
