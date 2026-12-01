// Fissa audit — scoring model. Single source of truth, imported by the
// walkthrough page (browser) and by validate.mjs (Node). No dependencies.
//
// Value (MAD / year), per process, three separate components:
//   time    = hoursPerWeek × workingWeeks × loadedHourlyCost × automatableShare
//   revenue = revenueUpliftYear   (MARGIN gained, never gross revenue)
//   risk    = riskCostYear        (expected loss avoided: errors, penalties, write-offs)
// Each component is discounted by the confidence of its own badge:
//   fact 1.0 (document) · client 0.8 (stated by the client, not yet documented)
//   inferred 0.7 · assumed 0.4  → risk-adjusted value. Time uses the hours badge only:
//   the automatable share is Fissa's solution-design judgement, not a client figure.
//
// Ranking score = weighted risk-adjusted value × feasibility × pain
//   weights     : client-need preset (sliders), normalised to sum to 3
//   feasibility : mean of the five gates ÷ 5; any gate at or below blockAt blocks
//   pain        : 0.8 + 0.1 × painScore (1–5) → 0.9 … 1.3, a tie-breaker
// Fissa's price is deliberately NOT in the ranking (conflict of interest): cost only
// drives the 2×2 effort axis, ROI and payback.
//
// Certainty = share of a row's value whose inputs are fact / client / inferred.
// A row under 0.5 is an "estimate": the page shows a range and « à confirmer ».

const DEFAULT_ASSUMPTIONS = {
  loadedHourlyCost: 110,
  workingWeeks: 46,
  confidence: { fact: 1, client: 0.8, inferred: 0.7, assumed: 0.4 },
  gateBlockAt: 1,
};

const DEFAULT_PRESETS = [
  { id: 'balanced', label: { fr: 'Équilibré', en: 'Balanced' }, weights: { time: 1, revenue: 1, risk: 1 } },
  { id: 'revenue', label: { fr: 'Croître le CA', en: 'Grow revenue' }, weights: { time: 0.5, revenue: 2, risk: 0.5 } },
  { id: 'cost', label: { fr: 'Réduire les coûts', en: 'Cut costs' }, weights: { time: 2, revenue: 0.5, risk: 0.5 } },
  { id: 'risk', label: { fr: 'Réduire le risque', en: 'Reduce risk' }, weights: { time: 0.5, revenue: 0.5, risk: 2 } },
  { id: 'team', label: { fr: 'Libérer l’équipe', en: 'Free up the team' }, weights: { time: 2.2, revenue: 0.4, risk: 0.4 } },
];

const GATES = ['data', 'standardised', 'aiFit', 'integration', 'compliance'];
const METRIC_KEYS = ['hoursPerWeek', 'automatableShare', 'revenueUpliftYear', 'riskCostYear'];
const ESTIMATE_THRESHOLD = 0.5;

const num = (m) => (m == null ? 0 : typeof m === 'number' ? m : Number(m.value) || 0);
const badgeOf = (m, fallback) => (m && typeof m === 'object' && m.badge) || fallback || 'assumed';

function normaliseWeights(w) {
  const t = Math.max(0, w.time || 0), r = Math.max(0, w.revenue || 0), k = Math.max(0, w.risk || 0);
  const s = t + r + k || 1;
  return { time: (3 * t) / s, revenue: (3 * r) / s, risk: (3 * k) / s };
}

/** Answers to the pragmatic validation question « notre estimation est-elle à peu près juste ? » */
const SCALES = { less: 0.5, ok: 1, more: 1.6 };
/** « Priorité pour vous » → pain score */
const PRIORITIES = { low: 2, mid: 3, high: 5 };

/** Merge a process with live edits from the call. Anything the client validates becomes
 *  `client` (stated by the client, weight 0.8) — never `fact` until a document backs them.
 *  edit.scale ('less' | 'ok' | 'more'): the client sizes our estimate; volumes (hours, margin,
 *  risk) are multiplied and become `client`. automatableShare stays Fissa's design judgement.
 *  Exact numbers (edit.hoursPerWeek …) still win when given. */
function applyEdits(p, edit) {
  if (!edit) return p;
  const m = { ...(p.metrics || {}) };
  const f = SCALES[edit.scale];
  if (f) {
    for (const k of ['hoursPerWeek', 'revenueUpliftYear', 'riskCostYear']) {
      const meta = m[k];
      if (meta && typeof meta === 'object' && Number(meta.value) > 0) m[k] = { value: Number(meta.value) * f, badge: 'client', source: 'client-call', reason: `client sized Fissa's estimate (${edit.scale})` };
    }
  }
  for (const k of METRIC_KEYS) {
    if (edit[k] != null && edit[k] !== '') m[k] = { value: Number(edit[k]), badge: 'client', source: 'client-call' };
  }
  if (edit.priority && PRIORITIES[edit.priority]) m.painScore = PRIORITIES[edit.priority];
  if (edit.painScore != null) m.painScore = Number(edit.painScore);
  return { ...p, metrics: m, confirmed: edit.confirmed ?? p.confirmed, callNote: edit.note ?? p.callNote };
}

function scoreProcess(p, opts = {}) {
  const a = { ...DEFAULT_ASSUMPTIONS, ...(opts.assumptions || {}) };
  const conf = { ...DEFAULT_ASSUMPTIONS.confidence, ...(a.confidence || {}) };
  const w = normaliseWeights(opts.weights || DEFAULT_PRESETS[0].weights);
  const m = p.metrics || {};
  const c = (meta) => conf[badgeOf(meta, p.badge)] ?? conf.assumed;
  const known = (meta) => badgeOf(meta, p.badge) !== 'assumed';

  const timeRaw = num(m.hoursPerWeek) * a.workingWeeks * a.loadedHourlyCost * Math.min(1, Math.max(0, num(m.automatableShare)));
  const time = timeRaw * c(m.hoursPerWeek);   // automatableShare is Fissa's design judgement, not client data
  const revenue = num(m.revenueUpliftYear) * c(m.revenueUpliftYear);
  const risk = num(m.riskCostYear) * c(m.riskCostYear);
  const value = time + revenue + risk;
  const weighted = w.time * time + w.revenue * revenue + w.risk * risk;

  const knownValue = (known(m.hoursPerWeek) ? time : 0)
    + (known(m.revenueUpliftYear) ? revenue : 0) + (known(m.riskCostYear) ? risk : 0);
  const certainty = value > 0 ? knownValue / value : 0;

  const gates = p.gates || {};
  const gateVals = GATES.map((g) => Number(gates[g] ?? 3));
  const blockedBy = GATES.filter((g, i) => gateVals[i] <= a.gateBlockAt);
  const feasibility = gateVals.reduce((x, y) => x + y, 0) / gateVals.length / 5;

  const e = p.effort || {};
  const build = num(e.buildCost), run = num(e.runCostYear);
  const cost = Math.max(1, build + run);
  const pain = 0.8 + 0.1 * Math.min(5, Math.max(1, Number(m.painScore ?? 3)));
  const roi = value / cost;
  const monthlyNet = (value - run) / 12;
  const paybackMonths = monthlyNet > 0 ? build / monthlyNet : Infinity;
  const blocked = blockedBy.length > 0;
  const score = blocked ? 0 : weighted * feasibility * pain;

  return {
    id: p.id, time, revenue, risk, value, weighted, feasibility, blocked, blockedBy, cost, build, run, roi, paybackMonths, pain, score,
    certainty, estimate: certainty < ESTIMATE_THRESHOLD, effortWeeks: num(e.buildWeeks),
  };
}

const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((x, y) => x - y), h = s.length >> 1;
  return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2;
};

/**
 * Rank all processes.
 * state: { weights, assumptions, edits:{id:edit}, added:[process], pinned:[id], excluded:[id] }
 * Returns { rows (sorted, with rank + quadrant), top3:[id], medians }.
 */
function rankAll(audit, state = {}) {
  const edits = state.edits || {};
  const excluded = new Set(state.excluded || []);
  const assumptions = { ...(audit.assumptions || {}), ...(state.assumptions || {}) };
  const procs = [...(audit.processes || []), ...(state.added || [])].map((p) => applyEdits(p, edits[p.id]));
  const scored = procs.map((p) => ({ process: p, ...scoreProcess(p, { assumptions, weights: state.weights }) }));

  const live = scored.filter((r) => !r.blocked && !excluded.has(r.id));
  const vMed = median(live.map((r) => r.weighted));
  const eMed = median(live.map((r) => r.cost));
  for (const r of scored) {
    const hiV = r.weighted >= vMed, loE = r.cost <= eMed;
    r.quadrant = r.blocked ? 'blocked' : hiV && loE ? 'quick-win' : hiV ? 'strategic-bet' : loE ? 'fill-in' : 'avoid';
    r.excluded = excluded.has(r.id);
  }
  scored.sort((x, y) => (x.excluded - y.excluded) || (x.blocked - y.blocked) || (y.score - x.score));
  scored.forEach((r, i) => (r.rank = i + 1));

  const pinned = (state.pinned || []).filter((id) => scored.some((r) => r.id === id) && !excluded.has(id));
  const top3 = [...pinned];
  for (const r of scored) {
    if (top3.length >= 3) break;
    if (!r.blocked && !r.excluded && !top3.includes(r.id)) top3.push(r.id);
  }
  return { rows: scored, top3: top3.slice(0, 3), medians: { value: vMed, cost: eMed } };
}

/**
 * Robustness test: lower each assumed input of each model-ranked top-3 row by `delta`
 * (default 30%) and report the inputs whose change pushes the row out of the top 3.
 * Pins are ignored — the question is whether the MODEL's choice is robust.
 * Returns { [processId]: ['revenueUpliftYear', ...] } (empty array = robust).
 */
function sensitivity(audit, state = {}, delta = 0.3) {
  const base = { ...state, pinned: [] };
  const { top3 } = rankAll(audit, base);
  const edits = state.edits || {};
  const out = {};
  for (const id of top3) {
    out[id] = [];
    const src = [...(audit.processes || []), ...(state.added || [])].find((p) => p.id === id);
    if (!src) continue;
    const p = applyEdits(src, edits[id]);
    for (const k of METRIC_KEYS) {
      const meta = p.metrics?.[k];
      if (!meta || typeof meta !== 'object' || badgeOf(meta, p.badge) !== 'assumed' || !num(meta)) continue;
      const tweaked = { ...p, metrics: { ...p.metrics, [k]: { ...meta, value: num(meta) * (1 - delta) } } };
      const procs = (audit.processes || []).map((x) => (x.id === id ? tweaked : x));
      const added = (state.added || []).map((x) => (x.id === id ? tweaked : x));
      const e2 = { ...edits }; delete e2[id];
      const r = rankAll({ ...audit, processes: procs }, { ...base, added, edits: e2 });
      if (!r.top3.includes(id)) out[id].push(k);
    }
  }
  return out;
}

const fmtNum = (v, lang) => v.toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: 1 });

function formatMAD(v, lang = 'fr') {
  if (!isFinite(v)) return '—';
  const abs = Math.abs(v);
  if (abs >= 1e6) return `${fmtNum(v / 1e6, lang)} M MAD`;
  if (abs >= 1e4) return `${Math.round(v / 1e3).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} k MAD`;
  return `${Math.round(v).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US')} MAD`;
}

/** "≈ 70–160 k MAD": a ±40% band rounded to 2 significant figures, for estimate rows. */
function formatRange(v, lang = 'fr') {
  if (!isFinite(v) || v <= 0) return '—';
  const r2 = (x) => { const p = Math.pow(10, Math.floor(Math.log10(x)) - 1); return Math.round(x / p) * p; };
  const lo = r2(v * 0.6), hi = r2(v * 1.4);
  if (hi >= 1e6) return `≈ ${fmtNum(lo / 1e6, lang)}–${fmtNum(hi / 1e6, lang)} M MAD`;
  if (hi >= 1e4) return `≈ ${Math.round(lo / 1e3)}–${Math.round(hi / 1e3)} k MAD`;
  return `≈ ${Math.round(lo)}–${Math.round(hi)} MAD`;
}

export { DEFAULT_ASSUMPTIONS, DEFAULT_PRESETS, GATES, METRIC_KEYS, ESTIMATE_THRESHOLD, num, badgeOf, normaliseWeights, SCALES, PRIORITIES, applyEdits, scoreProcess, median, rankAll, sensitivity, fmtNum, formatMAD, formatRange };
