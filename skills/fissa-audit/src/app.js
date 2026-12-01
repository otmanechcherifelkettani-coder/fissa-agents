// Fissa walkthrough — page logic. Inlined after scoring.mjs by build.mjs,
// so DEFAULT_ASSUMPTIONS, DEFAULT_PRESETS, GATES, rankAll, applyEdits and
// formatMAD are in scope. Vanilla JS, GSAP optional (page works without it).
(() => {
  'use strict';
  const AUDIT = JSON.parse(document.getElementById('audit-data').textContent);
  const META = AUDIT.meta;
  const PRESETS = AUDIT.presets && AUDIT.presets.length ? AUDIT.presets : DEFAULT_PRESETS;
  const CATS = new Map(AUDIT.categories.map((c) => [c.id, c]));
  const GROUPS = ['revenue', 'cost', 'other'];
  const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const GS = window.gsap || null;               // available for gentle opacity fades even under reduced motion
  const G = GS && !REDUCE ? GS : null;          // movement only when motion is allowed
  if (GS) { try { GS.registerPlugin(window.ScrollTrigger, window.Flip); } catch (e) { /* plugins optional */ } }
  // Exact cubic-bezier easings (STANDARDS: --ease-out / --ease-in-out), usable as GSAP eases.
  const bezier = (x1, y1, x2, y2) => {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx, cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const fx = (t) => ((ax * t + bx) * t + cx) * t, fy = (t) => ((ay * t + by) * t + cy) * t, dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => { if (x <= 0 || x >= 1) return x; let t = x; for (let i = 0; i < 6; i++) { const d = dx(t); if (Math.abs(d) < 1e-6) break; t -= (fx(t) - x) / d; } t = Math.min(1, Math.max(0, t)); return fy(t); };
  };
  const EASE_OUT = bezier(0.23, 1, 0.32, 1);
  const EASE_IN_OUT = bezier(0.77, 0, 0.175, 1);
  const STORE_KEY = 'fissa-audit-' + META.slug;

  // ── i18n ─────────────────────────────────────────────────────────────
  const I18N = {
    fr: {
      scenes: ['Couverture', 'Vos objectifs', 'Ce que nous avons appris', 'Organisation', 'Cartographie', 'Validation', 'Priorités', 'Flux & goulots', 'Top 3', 'Prochaines étapes'],
      flowTitle: 'Où ça coince', flowLead: 'Chaque point est un client qui traverse l’entreprise. Là où ça ralentit, c’est là que ça coince.', journey: 'Parcours client', sideActs: 'Activités annexes', replay: 'Rejouer', h_hot: 'Goulot prioritaire', h_warm: 'À surveiller', h_ok: 'Fluide', h_off: 'Hors sujet', flowNote: 'Couleurs calculées à partir du classement et de vos réponses pendant l’appel.',
      lang: 'English', audit: 'Audit opérationnel', prepared: 'Préparé par', coverA: 'Ce qui fait tourner l’entreprise,', coverB: 'et par où commencer.', sample: 'Exemple fictif — données inventées pour la démonstration',
      processes: 'processus cartographiés', categories: 'familles de processus', sources: 'sources consultées', functions: 'fonctions',
      g_revenue: 'Cœur de métier', g_cost: 'Fonctions support', g_other: 'Pilotage & conformité',
      goalsTitle: 'Qu’est-ce qui compte le plus pour vous cette année ?', goalsLead: 'Choisissez un objectif ou réglez les curseurs. Le classement de tous les processus se met à jour immédiatement.',
      w_time: 'Temps libéré', w_time_d: 'Heures récupérées × coût horaire chargé.', w_revenue: 'Chiffre d’affaires', w_revenue_d: 'Ventes gagnées ou mieux encaissées.', w_risk: 'Risque évité', w_risk_d: 'Erreurs, pénalités, litiges, pertes.',
      custom: 'Personnalisé', topNow: 'Top 3 actuel :', hourly: 'Coût d’une heure de travail administratif (salaire + charges, MAD)', weeks: 'Semaines travaillées / an',
      learnedTitle: 'Ce que nous avons appris', sourcesList: 'Sources', legendBadges: 'fait = vu dans une source · déduit = découle d’un fait · supposé = norme du secteur, à confirmer',
      w: { what: 'quoi', where: 'où', how: 'comment', when: 'quand', why: 'pourquoi' },
      orgTitle: 'Votre organisation', orgLead: 'Fonctions, équipes et rôles tels que nous les comprenons. Corrigez-nous.', people: 'pers.',
      landTitle: 'Tous vos processus', landLead: 'Chaque activité de l’entreprise apparaît une seule fois. Cliquez sur un processus pour voir le détail.', notObserved: 'Non observé', notApplicable: 'Non applicable',
      valTitle: 'Validons ensemble', valLead: 'Pas besoin de chiffres : pour chaque sujet, dites-nous si notre estimation est à peu près juste et quelle priorité vous lui donnez.',
      f_hours: 'h / semaine', f_auto: '% automatisable', f_rev: 'Marge gagnée / an', f_risk: 'Risque évité / an', f_pain: 'Pénibilité ressentie (1–5, estimée par Fissa)', f_note: 'Une remarque ? (facultatif)',
      confirm: 'Confirmer', confirmed: 'Confirmé', filterAll: 'Tous les processus', filterTodo: 'À passer en revue', progress: '{n} / {t} passés en revue',
      addTitle: 'Ajouter un processus oublié', addName: 'Nom du processus', addCat: 'Famille', add: 'Ajouter', remove: 'Retirer',
      prioTitle: 'Où commencer', prioLead: 'Valeur annuelle pondérée par vos objectifs, face au coût de la première année. En haut à gauche : les gains rapides.',
      q_quick: 'Gains rapides', q_bet: 'Projets structurants', q_fill: 'Petits gains', q_avoid: 'Peu prioritaire', q_blocked: 'Bloqué',
      axisX: 'Coût an 1 (construction + exploitation) →', axisY: 'Gain annuel selon vos priorités →', top3: 'Top 3', exclude: 'Exclure', include: 'Réintégrer',
      pinFull: 'Trois processus sont déjà épinglés. Retirez-en un d’abord.', perYear: '/ an', roi: 'ROI', payback: 'retour', months: 'mois', blockedBy: 'bloqué : ',
      gate: { data: 'Données disponibles', standardised: 'Toujours fait pareil', aiFit: 'Automatisable', integration: 'Intégration', compliance: 'Conformité' },
      topTitle: 'Vos trois chantiers', topLead: 'Le classement propose, vous décidez : épinglez ou excluez des processus à l’étape précédente.',
      chosen: 'Choisi pendant l’appel', rankWhy: 'Rang n°{r} selon vos objectifs', price: 'prix fixe', valueYr: 'valeur ajustée / an', before: 'Aujourd’hui', after: 'Avec la solution',
      tools: 'Outils & données', kpis: 'Indicateurs', kpi: 'Indicateur', baseline: 'Aujourd’hui', target: 'Cible', guard: 'Garde-fous', risks: 'Risques', evalPlan: 'Test avant mise en production', adoption: 'Adoption', bvb: 'Construire ou acheter', weeksShort: 'sem.',
      t_ai_agent: 'Agent IA', t_automation: 'Automatisation', t_process_fix: 'Amélioration du processus', t_buy_saas: 'Logiciel existant',
      noProp: 'Pas encore de proposition préparée pour ce processus.', draftBtn: 'Rédiger une ébauche avec Claude', drafting: 'Rédaction en cours…', stop: 'Arrêter',
      draftNote: 'Ébauche générée pendant l’appel — à confirmer par Fissa après l’appel.', afterCall: 'Fissa rédigera cette proposition après l’appel.', draftFail: 'L’ébauche n’a pas pu être générée. Elle sera rédigée après l’appel.',
      nextTitle: 'Prochaines étapes', gapsTitle: 'Ce qu’il nous manque', feeLabel: 'Audit', credited: 'déduit du projet si vous lancez le pilote', totalWeeks: '{n} semaines',
      saveLocal: 'Modifications gardées dans ce navigateur', saveLoading: 'Chargement…', saveSlow: 'Données pas encore disponibles', saveSynced: 'Enregistré', saving: 'Enregistrement…', saved: 'Enregistré', saveFailed: 'Échec de l’enregistrement', saveOffline: 'Hors ligne', readOnly: 'Lecture seule',
      export: 'Exporter les notes', exported: 'Notes exportées', drawerClose: 'Fermer', owner: 'Responsable', trigger: 'Déclencheur', steps: 'Étapes', systems: 'Outils', volume: 'Volume', pain: 'Irritants observés', inputs: 'Entrées', outputs: 'Sorties', gates: 'Faisabilité', effort: 'Effort', links: 'Processus liés', score: 'Évaluation', callNote: 'Note de l’appel', added: 'ajouté pendant l’appel', badge: { fact: 'fait', inferred: 'déduit', assumed: 'supposé', client: 'dit par le client' },
      ourEstimate: 'Notre estimation :', teamHours: 'h d’équipe / semaine', qSize: 'À peu près juste ?', s_less: 'Moins', s_ok: 'À peu près', s_more: 'Plus', qPrio: 'Priorité pour vous', p_low: 'Faible', p_mid: 'Moyenne', p_high: 'Forte', notTopic: 'Pas un sujet chez nous', modeCall: 'Mode appel', modeFull: 'Vue complète', confirmLater: 'à confirmer', afterVal: 'après validation', fragile: 'fragile', fragileTip: 'Sort du top 3 si cette estimation baisse de 30 % : ', requires: 'Prérequis', timing: 'Calendrier', hypo: 'Hypothèse à confirmer', calloutsTitle: 'Trois faits vérifiables', topMini: 'Vos 3 chantiers — hypothèses à confirmer', seeProps: 'Voir les propositions détaillées', m_hoursPerWeek: 'heures / semaine', m_automatableShare: 'part automatisable', m_revenueUpliftYear: 'marge gagnée', m_riskCostYear: 'risque évité',
    },
    en: {
      scenes: ['Cover', 'Your goals', 'What we learned', 'Organisation', 'Process map', 'Validate', 'Priorities', 'Flow & bottlenecks', 'Top 3', 'Next steps'],
      flowTitle: 'Where it gets stuck', flowLead: 'Each dot is a customer moving through the business. Where it slows down is where it gets stuck.', journey: 'Customer journey', sideActs: 'Side activities', replay: 'Replay', h_hot: 'Priority bottleneck', h_warm: 'Watch', h_ok: 'Smooth', h_off: 'Not an issue', flowNote: 'Colours come from the ranking and your answers during the call.',
      lang: 'Français', audit: 'Operations audit', prepared: 'Prepared by', coverA: 'How the business runs,', coverB: 'and where to start.', sample: 'Fictional example — made-up data for demonstration',
      processes: 'processes mapped', categories: 'process families', sources: 'sources checked', functions: 'functions',
      g_revenue: 'Core business', g_cost: 'Support functions', g_other: 'Steering & compliance',
      goalsTitle: 'What matters most to you this year?', goalsLead: 'Pick a goal or adjust the sliders. Every process is re-ranked instantly.',
      w_time: 'Time freed', w_time_d: 'Hours recovered × loaded hourly cost.', w_revenue: 'Revenue', w_revenue_d: 'Sales won or collected sooner.', w_risk: 'Risk avoided', w_risk_d: 'Errors, penalties, disputes, losses.',
      custom: 'Custom', topNow: 'Current top 3:', hourly: 'Cost of one hour of admin work (salary + charges, MAD)', weeks: 'Working weeks / year',
      learnedTitle: 'What we learned', sourcesList: 'Sources', legendBadges: 'fact = seen in a source · inferred = follows from a fact · assumed = sector norm, to confirm',
      w: { what: 'what', where: 'where', how: 'how', when: 'when', why: 'why' },
      orgTitle: 'Your organisation', orgLead: 'Functions, teams and roles as we understand them. Correct us.', people: 'ppl',
      landTitle: 'Every process you run', landLead: 'Each activity in the company appears exactly once. Click a process for the detail.', notObserved: 'Not observed', notApplicable: 'Not applicable',
      valTitle: 'Let’s validate together', valLead: 'No numbers needed: for each topic, tell us whether our estimate is roughly right and how much it matters to you.',
      f_hours: 'h / week', f_auto: '% automatable', f_rev: 'Margin won / yr', f_risk: 'Risk avoided / yr', f_pain: 'Felt pain (1–5, estimated by Fissa)', f_note: 'Any remark? (optional)',
      confirm: 'Confirm', confirmed: 'Confirmed', filterAll: 'All processes', filterTodo: 'To review', progress: '{n} / {t} reviewed',
      addTitle: 'Add a missing process', addName: 'Process name', addCat: 'Family', add: 'Add', remove: 'Remove',
      prioTitle: 'Where to start', prioLead: 'Annual value weighted by your goals, against first-year cost. Top left: quick wins.',
      q_quick: 'Quick wins', q_bet: 'Major projects', q_fill: 'Small wins', q_avoid: 'Low priority', q_blocked: 'Blocked',
      axisX: 'Year-1 cost (build + run) →', axisY: 'Annual gain for your priorities →', top3: 'Top 3', exclude: 'Exclude', include: 'Include',
      pinFull: 'Three processes are already pinned. Unpin one first.', perYear: '/ yr', roi: 'ROI', payback: 'payback', months: 'mo', blockedBy: 'blocked: ',
      gate: { data: 'Data available', standardised: 'Done the same way', aiFit: 'Automatable', integration: 'Integration', compliance: 'Compliance' },
      topTitle: 'Your three projects', topLead: 'The ranking suggests, you decide: pin or exclude processes in the previous step.',
      chosen: 'Chosen on the call', rankWhy: 'Rank #{r} for your goals', price: 'fixed price', valueYr: 'adjusted value / yr', before: 'Today', after: 'With the solution',
      tools: 'Tools & data', kpis: 'KPIs', kpi: 'KPI', baseline: 'Today', target: 'Target', guard: 'Guardrails', risks: 'Risks', evalPlan: 'Test before go-live', adoption: 'Adoption', bvb: 'Build or buy', weeksShort: 'wk',
      t_ai_agent: 'AI agent', t_automation: 'Automation', t_process_fix: 'Process fix', t_buy_saas: 'Existing software',
      noProp: 'No proposal prepared for this process yet.', draftBtn: 'Draft one with Claude', drafting: 'Drafting…', stop: 'Stop',
      draftNote: 'Draft generated during the call — Fissa will confirm it after the call.', afterCall: 'Fissa will write this proposal after the call.', draftFail: 'The draft could not be generated. It will be written after the call.',
      nextTitle: 'Next steps', gapsTitle: 'What we still need', feeLabel: 'Audit', credited: 'credited against the project if you start the pilot', totalWeeks: '{n} weeks',
      saveLocal: 'Changes kept in this browser', saveLoading: 'Loading…', saveSlow: 'Data not available yet', saveSynced: 'Saved', saving: 'Saving…', saved: 'Saved', saveFailed: 'Save failed', saveOffline: 'Offline', readOnly: 'Read-only',
      export: 'Export notes', exported: 'Notes exported', drawerClose: 'Close', owner: 'Owner', trigger: 'Trigger', steps: 'Steps', systems: 'Tools', volume: 'Volume', pain: 'Observed pain', inputs: 'Inputs', outputs: 'Outputs', gates: 'Feasibility', effort: 'Effort', links: 'Linked processes', score: 'Assessment', callNote: 'Call note', added: 'added on the call', badge: { fact: 'fact', inferred: 'inferred', assumed: 'assumed', client: 'client-stated' },
      ourEstimate: 'Our estimate:', teamHours: 'team hours / week', qSize: 'Roughly right?', s_less: 'Less', s_ok: 'About right', s_more: 'More', qPrio: 'Priority for you', p_low: 'Low', p_mid: 'Medium', p_high: 'High', notTopic: 'Not an issue for us', modeCall: 'Call mode', modeFull: 'Full view', confirmLater: 'to confirm', afterVal: 'after validation', fragile: 'fragile', fragileTip: 'Leaves the top 3 if this estimate drops 30%: ', requires: 'Prerequisite', timing: 'Timing', hypo: 'Hypothesis to confirm', calloutsTitle: 'Three verifiable facts', topMini: 'Your 3 projects — hypotheses to confirm', seeProps: 'See detailed proposals', m_hoursPerWeek: 'hours / week', m_automatableShare: 'automatable share', m_revenueUpliftYear: 'margin gained', m_riskCostYear: 'risk avoided',
    },
  };
  let lang = META.defaultLang || 'fr';
  const L = (k) => I18N[lang][k] ?? I18N.en[k] ?? k;
  const t = (x) => (x == null ? '' : typeof x === 'string' ? x : x[lang] ?? x.fr ?? x.en ?? '');
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const $ = (s, r = document) => r.querySelector(s);
  const icon = (n) => `<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-${n}"></use></svg>`;
  const GROUP_ICON = { revenue: 'bar-chart-3', cost: 'settings', other: 'shield-check' };
  const fmt = (v) => formatMAD(v, lang);
  const valTxt = (r) => (r.estimate ? formatRange(r.value, lang) : formatMAD(r.value, lang));
  const roiTxt = (r) => (r.estimate ? L('afterVal') : `${L('roi')} ${nf(r.roi, 1)}× · ${L('payback')} ${isFinite(r.paybackMonths) ? nf(r.paybackMonths, 0) : '—'} ${L('months')}`);
  let fragileMap = {};
  const fragileTag = (id) => { const ks = fragileMap[id]; return ks && ks.length ? ` <span class="quad-tag fragile" title="${esc(L('fragileTip') + ks.map((k) => L('m_' + k)).join(', '))}">${esc(L('fragile'))}</span>` : ''; };
  const nf = (v, d = 0) => Number(v).toLocaleString(lang === 'fr' ? 'fr-FR' : 'en-US', { maximumFractionDigits: d });
  const srcTitle = new Map((AUDIT.sources || []).map((s) => [s.id, s.title]));

  function badge(o) {
    if (!o || !o.badge) return '';
    const b = o.source === 'client-call' ? 'client' : o.badge;
    const tip = o.source ? (o.source === 'client-call' ? L('badge').client : srcTitle.get(o.source) || o.source) : o.reason || '';
    return `<span class="badge ${b}" title="${esc(tip)}">${esc(L('badge')[b])}</span>`;
  }

  // ── state ────────────────────────────────────────────────────────────
  const blankState = () => ({ preset: 'balanced', weights: { ...PRESETS[0].weights }, assumptions: {}, edits: {}, added: [], pinned: [], excluded: [], drafts: {} });
  let state = blankState();
  const normalise = (s) => ({ ...blankState(), ...(s || {}) });
  const auditNow = () => ({ ...AUDIT, assumptions: { ...DEFAULT_ASSUMPTIONS, ...(AUDIT.assumptions || {}), ...state.assumptions } });
  const ranked = () => rankAll(auditNow(), state);
  const allProcs = () => [...AUDIT.processes, ...state.added];
  const procById = (id) => { const p = allProcs().find((x) => x.id === id); return p ? applyEdits(p, state.edits[id]) : null; };
  const groupOf = (p) => CATS.get(p.category)?.group || 'other';
  const proposalFor = (id) => state.drafts[id] || AUDIT.proposals?.[id] || null;

  const stable = (v) => (Array.isArray(v) ? `[${v.map(stable).join(',')}]` : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',')}}` : JSON.stringify(v));

  let db = null, stateRef = null, canWrite = true, saveTimer = null, saving = false, dirty = false, lastSaved = '';
  const saveEl = $('#save-state');
  const setSave = (k) => { saveEl.textContent = L(k); saveEl.dataset.k = k; };

  function loadLocal() {
    try { const raw = localStorage.getItem(STORE_KEY); if (raw) state = normalise(JSON.parse(raw)); } catch (e) { /* storage unavailable */ }
  }
  function saveLocal() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ } }

  function changed() {
    saveLocal();
    if (!stateRef || !canWrite) return;
    dirty = true; setSave('saving');
    clearTimeout(saveTimer); saveTimer = setTimeout(flush, 700);
  }
  async function flush() {
    if (saving || !dirty) return;
    saving = true; dirty = false;
    const snapshot = JSON.parse(JSON.stringify(state));
    lastSaved = stable(snapshot);
    try { await stateRef.set({ state: snapshot, savedAt: new Date().toISOString() }); setSave('saved'); }
    catch (e) {
      if (e && e.code === 'invalid_argument') { canWrite = false; setSave('readOnly'); }
      else setSave('saveFailed');
    } finally { saving = false; if (dirty) flush(); }
  }

  async function initStore() {
    let c = window.claude;
    try { db = c && c.use ? await c.use('db') : null; } catch (e) { db = null; }
    if (!db) { setSave('saveLocal'); return; }
    try { const u = await c.use('user'); if (u && u.can) { const w = await u.can('data.write'); if (w === false) canWrite = false; } } catch (e) { /* unknown: keep inputs */ }
    stateRef = db.doc('audit/state');
    setSave('saveLoading');
    const timer = setTimeout(() => setSave('saveSlow'), 10000);
    stateRef.onSnapshot((snap) => {
      if (!snap.metadata.fromCache) clearTimeout(timer);
      if (snap.metadata.hasPendingWrites) return;
      if (snap.exists) {
        const remote = snap.data().state || {};
        const key = stable(remote);
        if (key !== lastSaved && key !== stable(state)) { lastSaved = key; state = normalise(JSON.parse(JSON.stringify(remote))); renderAll(); }
        else lastSaved = key;
      }
      if (!snap.metadata.fromCache && !dirty && !saving) setSave(canWrite ? 'saveSynced' : 'readOnly');
    }, () => { clearTimeout(timer); setSave('saveOffline'); });
  }

  // ── toast ────────────────────────────────────────────────────────────
  let toastTimer;
  function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.hidden = true), 2600); }

  // ── rail + presenter keys ────────────────────────────────────────────
  const SCENES_FULL = ['cover', 'goals', 'learned', 'org', 'landscape', 'validate', 'prioritise', 'flow', 'top3', 'next'];
  const SCENES_CALL = ['cover', 'learned', 'org', 'landscape', 'validate', 'prioritise', 'flow', 'next'];
  let mode = 'call';
  try { const m = localStorage.getItem('fissa-mode'); if (m === 'call' || m === 'full') mode = m; } catch (e) { /* ignore */ }
  let SCENES = mode === 'call' ? SCENES_CALL : SCENES_FULL;
  const sceneNo = (id) => String(SCENES.indexOf(id) + 1).padStart(2, '0');
  const sceneName = (id) => L('scenes')[SCENES_FULL.indexOf(id)];
  function renderRail() {
    $('#rail').innerHTML = SCENES.map((id, i) => `<a href="#${id}" data-id="${id}"><span>${i + 1}</span>${esc(sceneName(id))}</a>`).join('');
    document.body.dataset.mode = mode;
    $('#mode-btn').innerHTML = `${icon(mode === 'call' ? 'layers' : 'zap')}<span>${esc(L(mode === 'call' ? 'modeFull' : 'modeCall'))}</span>`;
    $('#lang-btn').textContent = L('lang');
  }
  let current = 'cover';
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) {
      current = e.target.id;
      document.querySelectorAll('#rail a').forEach((a) => a.setAttribute('aria-current', String(a.dataset.id === current)));
      const a = document.querySelector(`#rail a[data-id="${current}"]`);
      if (a) a.scrollIntoView({ block: 'nearest', inline: 'center', behavior: REDUCE ? 'auto' : 'smooth' });
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  SCENES_FULL.forEach((id) => io.observe(document.getElementById(id)));
  document.addEventListener('keydown', (e) => {
    if (e.target.closest('input, select, textarea, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    if ($('#drawer').open) return;
    const i = SCENES.indexOf(current);
    // keyboard-initiated: jump, never glide (smooth scroll stays for rail clicks)
    if (e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); document.getElementById(SCENES[Math.min(SCENES.length - 1, i + 1)]).scrollIntoView({ behavior: 'instant' }); }
    if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); document.getElementById(SCENES[Math.max(0, i - 1)]).scrollIntoView({ behavior: 'instant' }); }
  });

  // ── 1. cover ─────────────────────────────────────────────────────────
  function renderCover() {
    const procs = allProcs();
    const byG = GROUPS.map((g) => procs.filter((p) => groupOf(p) === g));
    const tiles = byG.flatMap((list, gi) => list.map(() => `<i class="g-${GROUPS[gi]}"></i>`)).join('');
    $('#cover').innerHTML = `
      <svg class="wave" viewBox="0 0 800 600" preserveAspectRatio="none" aria-hidden="true">
        <defs><linearGradient id="wg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#d9ff3f" stop-opacity="0"/><stop offset=".55" stop-color="#d9ff3f" stop-opacity=".9"/><stop offset="1" stop-color="#d9ff3f" stop-opacity="0"/></linearGradient>
        <filter id="wblur" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="14"/></filter></defs>
        <path d="M-40 560 C 220 520, 420 380, 840 40" stroke="url(#wg)" stroke-width="60" fill="none" filter="url(#wblur)" opacity=".35"/>
        ${[0, 1, 2, 3, 4, 5].map((i) => `<path class="wave-line" d="M-40 ${580 - i * 14} C ${220 + i * 10} ${540 - i * 18}, ${430 + i * 6} ${400 - i * 22}, 840 ${60 + i * 26}" stroke="url(#wg)" stroke-width="${i === 2 ? 2.5 : 1}" fill="none"/>`).join('')}
      </svg>
      <div class="cover-grid">
        <div>
          <div class="eyebrow">${esc(L('audit'))} · ${esc(META.date)}</div>
          <h1 style="margin-top:18px">${esc(META.company.replace(/\s*\(.*\)\s*$/, ''))}</h1>
          <p class="cover-line">${esc(L('coverA'))} <span class="hl">${esc(L('coverB'))}</span></p>
          <div class="cover-meta">
            <p>${esc(t(META.oneLiner))}</p>
            <p class="muted">${esc(t(META.sector))}${META.city ? ' · ' + esc(META.city) : ''}</p>
            ${META.sample ? `<span class="sample-flag">${esc(L('sample'))}</span>` : ''}
          </div>
        </div>
        <div>
          <div class="mosaic" aria-hidden="true">${tiles}</div>
          <div class="mosaic-legend">${GROUPS.map((g, i) => `<span><b class="g-${g}"></b>${esc(L('g_' + g))} · ${byG[i].length}</span>`).join('')}</div>
        </div>
      </div>
      <div class="stats">
        <div class="stat"><b class="num">${procs.length}</b><span>${esc(L('processes'))}</span></div>
        <div class="stat"><b class="num">${AUDIT.categories.length}</b><span>${esc(L('categories'))}</span></div>
        <div class="stat"><b class="num">${AUDIT.org.functions.length}</b><span>${esc(L('functions'))}</span></div>
        <div class="stat"><b class="num">${(AUDIT.sources || []).length}</b><span>${esc(L('sources'))}</span></div>
      </div>`;
  }

  // ── 2. goals ─────────────────────────────────────────────────────────
  function renderGoals() {
    const a = auditNow().assumptions;
    const w = state.weights;
    $('#goals').innerHTML = `
      <div class="scene-head"><div class="eyebrow">${sceneNo('goals')} · ${esc(sceneName('goals'))}</div><h2>${esc(L('goalsTitle'))}</h2><p>${esc(L('goalsLead'))}</p></div>
      <div class="presets" role="group">${PRESETS.map((p) => `<button class="preset" type="button" data-preset="${esc(p.id)}" aria-pressed="${state.preset === p.id}">${esc(t(p.label))}</button>`).join('')}
        <button class="preset" type="button" data-preset="custom" aria-pressed="${state.preset === 'custom'}" tabindex="-1">${esc(L('custom'))}</button></div>
      <div class="weights">${['time', 'revenue', 'risk'].map((k) => `
        <div class="weight"><label for="w-${k}">${esc(L('w_' + k))} <span class="num" id="wv-${k}">${nf(w[k], 1)}×</span></label>
          <input type="range" id="w-${k}" min="0" max="3" step="0.1" value="${w[k]}" data-w="${k}">
          <p>${esc(L('w_' + k + '_d'))}</p></div>`).join('')}</div>
      <div class="weights" style="margin-top:20px">
        <div class="weight"><label for="a-hourly">${esc(L('hourly'))}</label><div class="field"><input id="a-hourly" type="number" min="0" step="5" value="${a.loadedHourlyCost}" data-a="loadedHourlyCost"></div></div>
        <div class="weight"><label for="a-weeks">${esc(L('weeks'))}</label><div class="field"><input id="a-weeks" type="number" min="1" max="52" step="1" value="${a.workingWeeks}" data-a="workingWeeks"></div></div>
      </div>
      <div class="top3-preview" id="top3-preview"></div>`;
    renderTop3Preview();
  }
  function renderTop3Preview() {
    const { top3 } = ranked();
    const el = $('#top3-preview'); if (!el) return;
    el.innerHTML = `<span class="eyebrow">${esc(L('topNow'))}</span>` + top3.map((id, i) => { const p = procById(id); return `<span class="pill"><span class="mono">${i + 1}</span>${esc(t(p.name))}</span>`; }).join('');
  }
  $('#goals').addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]'); if (!b || b.dataset.preset === 'custom') return;
    const p = PRESETS.find((x) => x.id === b.dataset.preset);
    state.preset = p.id; state.weights = { ...p.weights };
    renderGoals(); refreshRanking(); changed();
    document.querySelectorAll('#prioritise .preset').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.preset === p.id)));
  });
  $('#goals').addEventListener('input', (e) => {
    const k = e.target.dataset.w, a = e.target.dataset.a;
    if (k) {
      state.weights[k] = Number(e.target.value); state.preset = 'custom';
      $('#wv-' + k).textContent = nf(state.weights[k], 1) + '×';
      document.querySelectorAll('#goals .preset').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.preset === 'custom')));
      debounced('w', () => { renderTop3Preview(); refreshRanking(); changed(); }, 120);
    }
    if (a) {
      const v = Number(e.target.value);
      if (Number.isFinite(v) && v > 0) state.assumptions[a] = v; else delete state.assumptions[a];
      debounced('a', () => { renderTop3Preview(); refreshRanking(); changed(); }, 400);
    }
  });
  const timers = {};
  const debounced = (k, fn, ms) => { clearTimeout(timers[k]); timers[k] = setTimeout(fn, ms); };

  // ── 3. learned ───────────────────────────────────────────────────────
  function renderLearned() {
    const s = AUDIT.snapshot;
    $('#learned').innerHTML = `
      <div class="scene-head"><div class="eyebrow">${sceneNo('learned')} · ${esc(sceneName('learned'))}</div><h2>${esc(t(s.headline) || L('learnedTitle'))}</h2><p class="muted" style="font-size:var(--step--1)">${esc(L('legendBadges'))}</p></div>
      ${(s.callouts || []).length ? `<div class="callouts"><div class="eyebrow">${esc(L('calloutsTitle'))}</div>${s.callouts.map((f) => { const src = (AUDIT.sources || []).find((x) => x.id === f.source); return `<div class="callout"><p>${esc(t(f.text))}</p><span>${badge(f)}${src && /^https:\/\//.test(src.url || '') ? ` <a href="${esc(src.url)}" target="_blank" rel="noopener">${esc(src.title)}</a>` : ''}</span></div>`; }).join('')}</div>` : ''}
      <div class="figures">${(s.keyFigures || []).map((f) => `<div class="figure"><b class="num">${esc(typeof f.value === 'number' && !(Number.isInteger(f.value) && f.value >= 1900 && f.value <= 2100) ? nf(f.value) : f.value)}${f.unit ? ' ' + esc(f.unit) : ''}</b><span>${esc(t(f.label))} ${badge(f)}</span></div>`).join('')}</div>
      <div class="domains">${s.domains.map((d) => `
        <article class="domain"><div class="eyebrow">${esc(t(d.label))}</div>
          ${d.findings.map((f) => `<div class="finding"><span class="w">${esc(L('w')[f.w] || f.w)}</span><p>${esc(t(f.text))} ${badge(f)}</p></div>`).join('')}
        </article>`).join('')}</div>
      <details class="sources"><summary>${esc(L('sourcesList'))} (${(AUDIT.sources || []).length})</summary><ol>${(AUDIT.sources || []).map((x) => `<li>${x.url && /^https:\/\//.test(x.url) ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>` : esc(x.title)}</li>`).join('')}</ol></details>`;
  }

  // ── 4. org ───────────────────────────────────────────────────────────
  function renderOrg() {
    const o = AUDIT.org;
    const n = o.functions.length;
    $('#org').innerHTML = `
      <div class="scene-head"><div class="eyebrow">${sceneNo('org')} · ${esc(sceneName('org'))}</div><h2>${esc(L('orgTitle'))}</h2><p>${esc(L('orgLead'))}</p></div>
      <div class="org">
        <div style="min-width:${n * 184}px">
          <div class="org-root">${esc((o.entities && o.entities[0]?.name) || META.company)}<small>${o.headcount ? esc(nf(o.headcount.value)) + ' ' + esc(L('people')) + ' ' : ''}</small></div>
          <div class="org-stem"></div>
          <div class="org-bar" style="width:calc(100% - (100% / ${n}))"></div>
          <div class="org-cols">${o.functions.map((f) => `
            <div class="org-col"><div class="org-fn">
              <header><b>${esc(t(f.name))}</b>${f.headcount ? `<span class="num muted">${esc(nf(f.headcount.value))}&nbsp;${esc(L('people'))} ${badge(f.headcount)}</span>` : ''}</header>
              ${f.lead ? `<span class="org-lead">${esc(f.lead)}</span>` : ''}
              ${(f.teams || []).map((tm) => `<div class="org-team"><strong>${esc(t(tm.name))}</strong> ${badge(tm)}<span>${(tm.roles || []).map(esc).join(' · ')}</span></div>`).join('')}
            </div></div>`).join('')}</div>
        </div>
      </div>`;
  }

  // ── 5. landscape ─────────────────────────────────────────────────────
  function renderLandscape() {
    const { rows } = ranked();
    const rank = new Map(rows.map((r) => [r.id, r.rank]));
    const procs = allProcs();
    $('#landscape').innerHTML = `
      <div class="scene-head"><div class="eyebrow">${sceneNo('landscape')} · ${esc(sceneName('landscape'))}</div><h2>${esc(L('landTitle'))}</h2><p>${esc(L('landLead'))}</p></div>
      <div class="lanes">${GROUPS.map((g) => {
        const cats = AUDIT.categories.filter((c) => c.group === g);
        const count = procs.filter((p) => groupOf(p) === g).length;
        return `<div class="lane ${g}"><div class="lane-label"><span class="lane-ic">${icon(GROUP_ICON[g])}</span><span class="eyebrow">${count} ${esc(L('processes'))}</span><b>${esc(L('g_' + g))}</b></div>
          <div class="lane-cats">${cats.map((c) => {
            const list = procs.filter((p) => p.category === c.id);
            if (c.status !== 'present' && !list.length) return `<div class="cat absent"><h3>${esc(t(c.name))}</h3><span class="eyebrow">${esc(L(c.status === 'not_observed' ? 'notObserved' : 'notApplicable'))}</span><p style="font-size:var(--step--1)">${esc(t(c.note))}</p></div>`;
            return `<div class="cat"><h3>${esc(t(c.name))}</h3>${list.map((p) => `<button class="proc" type="button" data-open="${esc(p.id)}"><span>${esc(t(p.name))}</span><span class="mono">#${rank.get(p.id) ?? '–'}</span></button>`).join('')}</div>`;
          }).join('')}</div></div>`;
      }).join('')}</div>`;
  }

  // ── drawer ───────────────────────────────────────────────────────────
  const drawer = $('#drawer');
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-open]'); if (b) openDrawer(b.dataset.open); });
  drawer.addEventListener('click', (e) => {
    if (e.target === drawer || e.target.closest('[data-close]')) drawer.close();
    const pin = e.target.closest('[data-pin]'); if (pin) { togglePin(pin.dataset.pin); openDrawer(pin.dataset.pin); }
    const ex = e.target.closest('[data-exclude]'); if (ex) { toggleExclude(ex.dataset.exclude); openDrawer(ex.dataset.exclude); }
  });
  function openDrawer(id) {
    const p = procById(id); if (!p) return;
    const r = ranked().rows.find((x) => x.id === id);
    const m = p.metrics || {}, c = CATS.get(p.category);
    const list = (arr) => (arr && arr.length ? `<ol>${arr.map((x) => `<li>${esc(t(x))}</li>`).join('')}</ol>` : '—');
    const metric = (label, mm, f) => (mm ? `<dt>${esc(label)}</dt><dd><span class="num">${esc(f(mm.value ?? mm))}</span> ${badge(mm)}</dd>` : '');
    const linkBtns = [...(p.upstream || []), ...(p.downstream || [])].map((x) => { const q = procById(x); return q ? `<button class="icon-btn" data-open="${esc(x)}">${esc(t(q.name))}</button>` : ''; }).join(' ');
    $('#drawer-body').innerHTML = `
      <button class="chip-btn drawer-close" type="button" data-close>${esc(L('drawerClose'))}</button>
      <div class="eyebrow">${esc(p.id)} · ${esc(L('g_' + groupOf(p)))} · ${esc(t(c?.name))}</div>
      <h2 id="drawer-title" style="font-size:var(--step-2)">${esc(t(p.name))} ${badge(p)}</h2>
      ${p.added ? `<span class="sample-flag">${esc(L('added'))}</span>` : ''}
      <div class="val-actions">
        <button class="toggle" type="button" data-pin="${esc(id)}" aria-pressed="${state.pinned.includes(id)}">${esc(L('top3'))}</button>
        <button class="toggle" type="button" data-exclude="${esc(id)}" aria-pressed="${state.excluded.includes(id)}">${esc(L(state.excluded.includes(id) ? 'include' : 'exclude'))}</button>
      </div>
      ${r ? `<dl class="kv"><dt>${esc(L('score'))}</dt><dd>#${r.rank} · <span class="quad-tag ${r.quadrant}">${esc(quadLabel(r.quadrant))}</span>${fragileTag(id)}<br><span class="num">${esc(valTxt(r))}</span> ${esc(L('perYear'))}${r.estimate ? ` · <em>${esc(L('confirmLater'))}</em>` : ''} · ${esc(roiTxt(r))}${r.blocked ? `<br><span style="color:var(--bad)">${esc(L('blockedBy'))}${r.blockedBy.map((g) => esc(L('gate')[g])).join(', ')}</span>` : ''}</dd></dl>` : ''}
      <dl class="kv">
        <dt>${esc(L('trigger'))}</dt><dd>${esc(t(p.trigger))}</dd>
        <dt>${esc(L('steps'))}</dt><dd>${list(p.steps)}</dd>
        ${p.inputs ? `<dt>${esc(L('inputs'))}</dt><dd>${list(p.inputs)}</dd>` : ''}
        ${p.outputs ? `<dt>${esc(L('outputs'))}</dt><dd>${list(p.outputs)}</dd>` : ''}
        <dt>${esc(L('owner'))}</dt><dd>${esc(p.owner)}</dd>
        <dt>${esc(L('systems'))}</dt><dd>${esc((p.systems || []).join(', ') || '—')}</dd>
        ${p.volume ? `<dt>${esc(L('volume'))}</dt><dd>${esc(t(p.volume.text))} ${badge(p.volume)}</dd>` : ''}
        ${p.pain && p.pain.length ? `<dt>${esc(L('pain'))}</dt><dd>${p.pain.map((x) => `<p>${esc(t(x.text))} ${badge(x)}</p>`).join('')}</dd>` : ''}
        ${metric(L('f_hours'), m.hoursPerWeek, (v) => nf(v, 1))}
        ${metric(L('f_auto'), m.automatableShare, (v) => nf(v * 100) + ' %')}
        ${metric(L('f_rev'), m.revenueUpliftYear, fmt)}
        ${metric(L('f_risk'), m.riskCostYear, fmt)}
        <dt>${esc(L('gates'))}</dt><dd>${GATES.map((g) => `<div style="display:flex;gap:8px;align-items:center;font-size:var(--step--1)"><span style="width:100px">${esc(L('gate')[g])}</span><span class="num">${'■'.repeat(p.gates?.[g] ?? 3)}${'□'.repeat(5 - (p.gates?.[g] ?? 3))}</span></div>`).join('')}</dd>
        <dt>${esc(L('effort'))}</dt><dd><span class="num">${esc(fmt(p.effort?.buildCost || 0))}</span> + <span class="num">${esc(fmt(p.effort?.runCostYear || 0))}</span> ${esc(L('perYear'))} · <span class="num">${nf(p.effort?.buildWeeks || 0)}</span> ${esc(L('weeksShort'))}</dd>
        ${linkBtns ? `<dt>${esc(L('links'))}</dt><dd>${linkBtns}</dd>` : ''}
        ${p.callNote ? `<dt>${esc(L('callNote'))}</dt><dd>${esc(p.callNote)}</dd>` : ''}
      </dl>`;
    if (!drawer.open) drawer.showModal();
  }
  const quadLabel = (q) => L({ 'quick-win': 'q_quick', 'strategic-bet': 'q_bet', 'fill-in': 'q_fill', avoid: 'q_avoid', blocked: 'q_blocked' }[q]);

  // ── 6. validate — pragmatic: size our estimate, no numbers needed ─────
  let valFilter = 'all';
  const chip = (attr, val, cur, label) => `<button class="chip-btn ${cur === val ? 'on' : ''}" type="button" ${attr}="${val}" aria-pressed="${cur === val}">${esc(label)}</button>`;
  function renderValidate() {
    const procs = allProcs();
    const callIds = (AUDIT.call?.validate?.length ? AUDIT.call.validate : ranked().rows.filter((r) => !r.blocked).slice(0, 8).map((r) => r.id));
    const pool = mode === 'call' ? procs.filter((p) => callIds.includes(p.id) || p.added) : procs;
    const reviewed = (p) => !!(state.edits[p.id]?.scale || state.excluded.includes(p.id));
    const shown = pool.filter((p) => valFilter === 'all' || (valFilter === 'todo' ? !reviewed(p) : groupOf(p) === valFilter));
    const rows = new Map(ranked().rows.map((r) => [r.id, r]));
    $('#validate').innerHTML = `
      <div class="scene-head"><div class="eyebrow">${sceneNo('validate')} · ${esc(sceneName('validate'))}</div><h2>${esc(L('valTitle'))}</h2><p>${esc(L('valLead'))}</p></div>
      <div class="val-tools">
        <select id="val-filter" aria-label="${esc(L('filterAll'))}">${[['all', L('filterAll')], ['todo', L('filterTodo')], ...GROUPS.map((g) => [g, L('g_' + g)])].map(([v, l]) => `<option value="${v}" ${valFilter === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>
        <span class="num muted" id="val-progress">${esc(L('progress').replace('{n}', pool.filter(reviewed).length).replace('{t}', pool.length))}</span>
      </div>
      <div class="val-list">${shown.map((p) => {
        const e = state.edits[p.id] || {};
        const r = rows.get(p.id);
        const out = state.excluded.includes(p.id);
        const hrs = Number(p.metrics?.hoursPerWeek?.value ?? p.metrics?.hoursPerWeek) || 0;
        return `<div class="val ${e.scale ? 'confirmed' : ''} ${out ? 'out' : ''}" data-row="${esc(p.id)}">
          <div class="val-name"><span class="eyebrow">${esc(p.id)} · ${esc(L('g_' + groupOf(p)))}</span><b><button class="proc" style="--lane:transparent;background:none;padding:0;font-size:inherit;font-weight:600" type="button" data-open="${esc(p.id)}">${esc(t(p.name))}</button></b><small class="muted">${esc(p.owner)}</small></div>
          <div class="val-q">
            <p class="val-est"><span class="muted">${esc(L('ourEstimate'))}</span> ~${esc(nf(hrs))} ${esc(L('teamHours'))}${r ? ` · ${esc(valTxt(r))} ${esc(L('perYear'))}` : ''}</p>
            <div class="val-chips"><span class="q">${esc(L('qSize'))}</span>${chip('data-scale', 'less', e.scale, L('s_less'))}${chip('data-scale', 'ok', e.scale, L('s_ok'))}${chip('data-scale', 'more', e.scale, L('s_more'))}</div>
            <div class="val-chips"><span class="q">${esc(L('qPrio'))}</span>${chip('data-priority', 'low', e.priority, L('p_low'))}${chip('data-priority', 'mid', e.priority, L('p_mid'))}${chip('data-priority', 'high', e.priority, L('p_high'))}</div>
            <input class="val-note" id="e-${esc(p.id)}-n" type="text" data-edit="note" value="${esc(e.note || '')}" placeholder="${esc(L('f_note'))}" aria-label="${esc(L('f_note'))}">
          </div>
          <div class="val-actions">
            <button class="toggle" type="button" data-exclude="${esc(p.id)}" aria-pressed="${out}">${icon(out ? 'rotate-ccw' : 'x')}<span>${esc(L(out ? 'include' : 'notTopic'))}</span></button>
            ${p.added ? `<button class="toggle" type="button" data-remove="${esc(p.id)}">${esc(L('remove'))}</button>` : ''}
          </div>
        </div>`;
      }).join('')}</div>
      <form class="add-proc" id="add-form">
        <b>${esc(L('addTitle'))}</b>
        <div class="row">
          <label class="field">${esc(L('addName'))}<input id="add-name" required maxlength="120" style="font-family:var(--body)"></label>
          <label class="field">${esc(L('addCat'))}<select id="add-cat">${AUDIT.categories.map((c) => `<option value="${esc(c.id)}">${esc(L('g_' + c.group))} · ${esc(t(c.name))}</option>`).join('')}</select></label>
          <button class="btn" type="submit">${esc(L('add'))}</button>
        </div>
      </form>`;
  }
  $('#validate').addEventListener('change', (e) => { if (e.target.id === 'val-filter') { valFilter = e.target.value; renderValidate(); } });
  $('#validate').addEventListener('input', (e) => {
    if (e.target.dataset.edit !== 'note') return;
    const id = e.target.closest('[data-row]').dataset.row;
    const ed = (state.edits[id] = { ...(state.edits[id] || {}) });
    const v = e.target.value;
    if (v.trim()) ed.note = v.slice(0, 500); else delete ed.note;
    if (!Object.keys(ed).length) delete state.edits[id];
    debounced('note', changed, 500);
  });
  $('#validate').addEventListener('click', (e) => {
    const sc = e.target.closest('[data-scale]'), pr = e.target.closest('[data-priority]');
    if (sc || pr) {
      const id = e.target.closest('[data-row]').dataset.row;
      const ed = (state.edits[id] = { ...(state.edits[id] || {}) });
      if (sc) ed.scale = ed.scale === sc.dataset.scale ? undefined : sc.dataset.scale;
      if (pr) ed.priority = ed.priority === pr.dataset.priority ? undefined : pr.dataset.priority;
      for (const k of Object.keys(ed)) if (ed[k] === undefined) delete ed[k];
      if (!Object.keys(ed).length) delete state.edits[id];
      renderValidate(); refreshRanking(); changed();
      return;
    }
    const x = e.target.closest('[data-exclude]');
    if (x) { toggleExclude(x.dataset.exclude); renderValidate(); return; }
    const r = e.target.closest('[data-remove]');
    if (r) {
      const id = r.dataset.remove;
      state.added = state.added.filter((p) => p.id !== id); delete state.edits[id];
      state.pinned = state.pinned.filter((x) => x !== id); state.excluded = state.excluded.filter((x) => x !== id);
      renderAll(); changed();
    }
  });
  $('#validate').addEventListener('submit', (e) => {
    if (e.target.id !== 'add-form') return;
    e.preventDefault();
    const name = $('#add-name').value.trim(); if (!name) return;
    const med = (get) => { const xs = AUDIT.processes.map(get).filter((v) => v > 0).sort((a, b) => a - b); return xs[xs.length >> 1] || 0; };
    let n = state.added.length + 1, id; do { id = 'N' + String(n++).padStart(2, '0'); } while (allProcs().some((p) => p.id === id));
    state.added.push({
      id, added: true, name: { fr: name, en: name }, category: $('#add-cat').value, trigger: '—', steps: [], owner: '—', badge: 'client', source: 'client-call',
      metrics: { hoursPerWeek: { value: med((p) => Number(p.metrics?.hoursPerWeek?.value) || 0), badge: 'assumed', reason: 'median of mapped processes' }, automatableShare: { value: 0.4, badge: 'assumed', reason: 'default' }, painScore: 3 },
      gates: { data: 3, standardised: 3, aiFit: 3, integration: 3, compliance: 3 },
      effort: { buildCost: med((p) => p.effort?.buildCost || 0), runCostYear: med((p) => p.effort?.runCostYear || 0), buildWeeks: med((p) => p.effort?.buildWeeks || 0) },
    });
    renderAll(); changed();
    document.querySelector(`[data-row="${id}"]`)?.scrollIntoView({ block: 'center' });
  });

  // ── 7. prioritise (matrix + ranked list) ─────────────────────────────
  const W = 640, H = 470, PAD = { l: 56, r: 20, t: 34, b: 44 };
  function renderPrioritiseShell() {
    $('#prioritise').innerHTML = `
      <div class="scene-head"><div class="eyebrow">${sceneNo('prioritise')} · ${esc(sceneName('prioritise'))}</div><h2>${esc(L('prioTitle'))}</h2><p>${esc(L('prioLead'))}</p></div>
      <div class="presets presets-inline" role="group" aria-label="${esc(L('goalsTitle'))}">${PRESETS.map((p) => `<button class="preset" type="button" data-preset="${esc(p.id)}" aria-pressed="${state.preset === p.id}">${esc(t(p.label))}</button>`).join('')}</div>
      <div class="top-mini" id="top-mini"></div>
      <div class="prio">
        <div>
          <div class="matrix-wrap"><svg class="matrix" id="matrix" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(L('prioTitle'))}"></svg></div>
          <div class="legend-row">${GROUPS.map((g) => `<span><b class="g-${g}" style="display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px"></b>${esc(L('g_' + g))}</span>`).join('')}</div>
        </div>
        <div class="rank" id="rank"></div>
      </div>`;
    renderMatrix(true); renderRank(true); renderTopMini();
  }
  const groupColor = (g) => `var(--g-${g})`;
  function scales(rows) {
    const live = rows.filter((r) => !r.excluded);
    const xs = live.map((r) => r.cost), ys = live.map((r) => r.weighted);
    const x0 = Math.log(Math.max(1, Math.min(...xs) * 0.8)), x1 = Math.log(Math.max(...xs) * 1.15);
    const y1 = Math.sqrt(Math.max(1, ...ys) * 1.1);
    const sx = (v) => PAD.l + ((Math.log(Math.max(1, v)) - x0) / (x1 - x0 || 1)) * (W - PAD.l - PAD.r);
    const sy = (v) => H - PAD.b - (Math.sqrt(Math.max(0, v)) / (y1 || 1)) * (H - PAD.t - PAD.b);
    return { sx, sy };
  }
  function renderMatrix(first) {
    const svg = $('#matrix'); if (!svg) return;
    const { rows, top3, medians } = ranked();
    const { sx, sy } = scales(rows);
    const mx = sx(medians.cost), my = sy(medians.value);
    if (first || !svg.querySelector('.dots')) {
      svg.innerHTML = `<rect class="quick-zone" id="qz"></rect>
        <line class="axis" id="mx"></line><line class="axis" id="my"></line>
        <line class="axis" x1="${PAD.l}" y1="${H - PAD.b}" x2="${W - PAD.r}" y2="${H - PAD.b}"></line>
        <line class="axis" x1="${PAD.l}" y1="${PAD.t}" x2="${PAD.l}" y2="${H - PAD.b}"></line>
        <text class="q-label" id="ql-quick" x="${PAD.l + 4}" y="${PAD.t - 10}">${esc(L('q_quick'))}</text>
        <text class="q-label" x="${W - PAD.r - 4}" y="${PAD.t - 10}" text-anchor="end">${esc(L('q_bet'))}</text>
        <text class="q-label" x="${PAD.l + 10}" y="${H - PAD.b - 10}">${esc(L('q_fill'))}</text>
        <text class="q-label" x="${W - PAD.r - 10}" y="${H - PAD.b - 10}" text-anchor="end">${esc(L('q_avoid'))}</text>
        <text class="axis-label" x="${W - PAD.r}" y="${H - 14}" text-anchor="end">${esc(L('axisX'))}</text>
        <text class="axis-label" transform="translate(16 ${H - PAD.b}) rotate(-90)">${esc(L('axisY'))}</text>
        <text class="axis-label" id="tx0" x="${PAD.l}" y="${H - 28}"></text><text class="axis-label" id="tx1" x="${W - PAD.r}" y="${H - 28}" text-anchor="end"></text>
        <g class="dots"></g>`;
    }
    const qz = $('#qz', svg); qz.setAttribute('x', PAD.l); qz.setAttribute('y', PAD.t); qz.setAttribute('width', Math.max(0, mx - PAD.l)); qz.setAttribute('height', Math.max(0, my - PAD.t));
    for (const [id, a] of [['mx', { x1: mx, x2: mx, y1: PAD.t, y2: H - PAD.b }], ['my', { x1: PAD.l, x2: W - PAD.r, y1: my, y2: my }]]) for (const [k, v] of Object.entries(a)) $('#' + id, svg).setAttribute(k, v);
    const live = rows.filter((r) => !r.excluded);
    $('#tx0', svg).textContent = fmt(Math.min(...live.map((r) => r.cost)));
    $('#tx1', svg).textContent = fmt(Math.max(...live.map((r) => r.cost)));
    const g = $('.dots', svg);
    const seen = new Set();
    for (const r of rows) {
      seen.add(r.id);
      let dot = g.querySelector(`[data-id="${CSS.escape(r.id)}"]`);
      const isTop = top3.includes(r.id);
      if (!dot) {
        dot = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        dot.setAttribute('class', 'dot'); dot.dataset.id = r.id; dot.setAttribute('data-open', r.id); dot.setAttribute('tabindex', '0');
        dot.innerHTML = `<title></title><circle r="6"></circle><text x="10" y="4"></text>`;
        g.appendChild(dot);
        const x = sx(r.cost), y = sy(r.weighted);
        if (G) G.set(dot, { x, y }); else dot.setAttribute('transform', `translate(${x} ${y})`);
      }
      const p = r.process;
      dot.querySelector('title').textContent = `${t(p.name)} — ${valTxt(r)} ${L('perYear')}`;
      const c = dot.querySelector('circle');
      c.setAttribute('r', String(4 + r.feasibility * 6)); c.setAttribute('fill', groupColor(groupOf(p)));
      dot.querySelector('text').textContent = p.id;
      dot.classList.toggle('top', isTop); dot.classList.toggle('dim', r.excluded || r.blocked);
      const x = sx(r.cost), y = sy(r.weighted);
      if (G) G.to(dot, { x, y, duration: first ? 0 : 0.45, ease: EASE_IN_OUT, overwrite: 'auto' }); else dot.setAttribute('transform', `translate(${x} ${y})`);
    }
    g.querySelectorAll('.dot').forEach((d) => { if (!seen.has(d.dataset.id)) d.remove(); });
    // top-3 dots paint last so their rings sit on top
    top3.forEach((id) => { const d = g.querySelector(`[data-id="${CSS.escape(id)}"]`); if (d) g.appendChild(d); });
  }
  function renderRank(first) {
    const el = $('#rank'); if (!el) return;
    const { rows, top3 } = ranked();
    const flipState = !first && G && window.Flip ? window.Flip.getState(el.querySelectorAll('.rank-row')) : null;
    const existing = new Map([...el.querySelectorAll('.rank-row')].map((n) => [n.dataset.id, n]));
    const frag = document.createDocumentFragment();
    for (const r of rows) {
      let row = existing.get(r.id);
      if (!row) { row = document.createElement('div'); row.className = 'rank-row'; row.dataset.id = r.id; }
      const p = r.process;
      row.className = 'rank-row' + (top3.includes(r.id) ? ' top' : '') + (r.excluded ? ' excluded' : '') + (r.blocked ? ' blocked' : '');
      row.innerHTML = `<span class="r">${r.rank}</span>
        <span class="nm"><b><button class="proc" style="--lane:transparent;background:none;padding:0;font-size:inherit;font-weight:600;display:inline" type="button" data-open="${esc(r.id)}">${esc(t(p.name))}</button></b>
          <small><span class="quad-tag ${r.quadrant}">${esc(quadLabel(r.quadrant))}</span> ${fragileTag(r.id)} ${r.blocked ? esc(L('blockedBy')) + r.blockedBy.map((x) => esc(L('gate')[x])).join(', ') : esc(roiTxt(r))}</small></span>
        <span class="val-col num">${esc(valTxt(r))}<small>${esc(L('perYear'))}${r.estimate ? ' · ' + esc(L('confirmLater')) : ''}</small></span>
        <span style="display:flex;gap:4px"><button class="icon-btn" type="button" data-pin="${esc(r.id)}" aria-pressed="${state.pinned.includes(r.id)}" aria-label="${esc(L('top3'))}" title="${esc(L('top3'))}">${icon('pin')}</button><button class="icon-btn" type="button" data-exclude="${esc(r.id)}" aria-pressed="${r.excluded}" aria-label="${esc(L(r.excluded ? 'include' : 'exclude'))}" title="${esc(L(r.excluded ? 'include' : 'exclude'))}">${icon(r.excluded ? 'rotate-ccw' : 'x')}</button></span>`;
      frag.appendChild(row);
    }
    el.replaceChildren(frag);
    if (flipState) window.Flip.from(flipState, { duration: 0.4, ease: EASE_IN_OUT, absolute: false, nested: true });
  }
  function renderTopMini() {
    const el = $('#top-mini'); if (!el) return;
    const { rows, top3 } = ranked();
    el.innerHTML = `<div class="eyebrow">${esc(L('topMini'))}</div><div class="mini-grid">${top3.map((id, i) => {
      const r = rows.find((x) => x.id === id), pr = proposalFor(id);
      return `<button class="mini" type="button" data-open="${esc(id)}"><span class="mini-n">${i + 1}</span><span class="mini-body"><b>${esc(t(pr ? pr.title : r.process.name))}</b><small>${esc(t(r.process.name))}</small><span class="mini-val num">${esc(valTxt(r))} ${esc(L('perYear'))}</span><em>${esc(L('hypo'))}${(pr?.requires || []).length ? ' · ' + esc(L('requires')) + ' ' + esc(pr.requires.join(', ')) : ''}</em>${fragileTag(id)}</span></button>`;
    }).join('')}</div><button class="chip-btn see-props" type="button" data-mode-full>${esc(L('seeProps'))}</button>`;
  }
  function togglePin(id) {
    if (state.pinned.includes(id)) state.pinned = state.pinned.filter((x) => x !== id);
    else { if (state.pinned.length >= 3) { toast(L('pinFull')); return; } state.pinned = [...state.pinned, id]; state.excluded = state.excluded.filter((x) => x !== id); }
    refreshRanking(); changed();
  }
  function toggleExclude(id) {
    if (state.excluded.includes(id)) state.excluded = state.excluded.filter((x) => x !== id);
    else { state.excluded = [...state.excluded, id]; state.pinned = state.pinned.filter((x) => x !== id); }
    refreshRanking(); changed();
  }
  $('#prioritise').addEventListener('click', (e) => {
    const b = e.target.closest('[data-preset]');
    if (b) { const p = PRESETS.find((x) => x.id === b.dataset.preset); state.preset = p.id; state.weights = { ...p.weights }; renderGoals(); refreshRanking(); changed(); document.querySelectorAll('#prioritise .preset').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.preset === p.id))); return; }
    if (e.target.closest('[data-mode-full]')) { setMode('full'); document.getElementById('top3').scrollIntoView({ behavior: REDUCE ? 'auto' : 'smooth' }); return; }
    const pin = e.target.closest('[data-pin]'); if (pin) { e.stopPropagation(); togglePin(pin.dataset.pin); }
    const ex = e.target.closest('[data-exclude]'); if (ex) { e.stopPropagation(); toggleExclude(ex.dataset.exclude); }
  }, true);
  $('#prioritise').addEventListener('keydown', (e) => { const d = e.target.closest('.dot'); if (d && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openDrawer(d.dataset.id); } });

  // ── Flux & goulots: the business as a flow, bottlenecks coloured live ──
  const HEAT_RANK = { off: 0, ok: 1, warm: 2, hot: 3 };
  function flowCfg() {
    const rev = AUDIT.categories.filter((c) => c.group === 'revenue').map((c) => c.id);
    const spine = (AUDIT.flow?.spine?.length ? AUDIT.flow.spine : rev).filter((id) => CATS.has(id));
    const branches = [...(AUDIT.flow?.branches || []), ...rev].filter((id, i, a) => CATS.has(id) && !spine.includes(id) && a.indexOf(id) === i);
    return { spine, branches };
  }
  function heatMap() {
    const { rows, top3 } = ranked();
    const top8 = rows.filter((r) => !r.blocked && !r.excluded).slice(0, 6).map((r) => r.id);   // « À surveiller » = ranks 4–6
    const h = {};
    for (const r of rows) {
      const e = state.edits[r.id] || {};
      h[r.id] = r.excluded ? 'off' : (top3.includes(r.id) || e.priority === 'high') ? 'hot' : (top8.includes(r.id) || (e.priority === 'mid' && e.scale === 'more')) ? 'warm' : 'ok';
    }
    return h;
  }
  const catHeat = (catId, h) => {
    const ps = allProcs().filter((p) => p.category === catId);
    if (!ps.length) return 'ok';
    if (ps.every((p) => h[p.id] === 'off')) return 'off';
    return ps.map((p) => h[p.id] || 'ok').filter((x) => x !== 'off').reduce((a, b) => (HEAT_RANK[b] > HEAT_RANK[a] ? b : a), 'ok');
  };
  function flowCard(catId, h) {
    const c = CATS.get(catId);
    const ps = allProcs().filter((p) => p.category === catId);
    return `<div class="fcard heat-${catHeat(catId, h)}" data-cat="${esc(catId)}"><h3>${esc(t(c.name))}</h3><div class="fchips">${ps.map((p) => `<button class="fchip heat-${h[p.id] || 'ok'}" type="button" data-open="${esc(p.id)}" data-pid="${esc(p.id)}">${esc(t(p.name))}</button>`).join('') || `<span class="muted">${esc(L(c.status === 'not_applicable' ? 'notApplicable' : 'notObserved'))}</span>`}</div></div>`;
  }
  function renderFlow() {
    const el = $('#flow'); if (!el) return;
    const { spine, branches } = flowCfg(), h = heatMap();
    const row = (cls, label, ic, ids) => (ids.length ? `<div class="flow-row ${cls}"><span class="flow-row-label">${icon(ic)}<span>${esc(label)}</span></span><div class="flow-cards" style="grid-template-columns:repeat(${ids.length},minmax(0,1fr))">${ids.map((id) => flowCard(id, h)).join('')}</div></div>` : '');
    const ids = (g) => AUDIT.categories.filter((c) => c.group === g).map((c) => c.id);
    el.innerHTML = `
      <div class="scene-head"><div class="eyebrow">${sceneNo('flow')} · ${esc(sceneName('flow'))}</div><h2>${esc(L('flowTitle'))}</h2><p>${esc(t(AUDIT.flow?.lead) || L('flowLead'))}</p></div>
      <div class="flow-wrap"><div class="flow-board" id="flow-board">
        ${row('flow-ctrl', L('g_other'), 'shield-check', ids('other'))}
        ${row('flow-spine', t(AUDIT.flow?.label) || L('journey'), 'users', spine)}
        ${row('flow-branch', L('sideActs'), 'layers', branches)}
        ${row('flow-support', L('g_cost'), 'settings', ids('cost'))}
        <svg class="flow-overlay" id="flow-overlay" aria-hidden="true"></svg>
      </div></div>
      <div class="flow-legend">
        ${['hot', 'warm', 'ok', 'off'].map((k) => `<span class="lg lg-${k}"><i></i>${esc(L('h_' + k))}</span>`).join('')}
        <button class="chip-btn" type="button" id="flow-replay">${icon('rotate-ccw')}<span>${esc(L('replay'))}</span></button>
      </div>
      <p class="muted flow-note">${esc(L('flowNote'))}</p>`;
    flowGeom = null;
    requestAnimationFrame(() => { buildFlowGeom(); if (flowPlayed) placeDots(); });
  }
  function recolourFlow() {
    const el = $('#flow-board'); if (!el) return;
    const h = heatMap();
    el.querySelectorAll('.fchip').forEach((b) => { b.className = `fchip heat-${h[b.dataset.pid] || 'ok'}`; });
    el.querySelectorAll('.fcard').forEach((c) => { c.className = `fcard heat-${catHeat(c.dataset.cat, h)}`; });
    if (flowGeom) { flowGeom.stages.forEach((s) => (s.heat = catHeat(s.id, h))); drawTrack(); }
  }
  let flowGeom = null, flowDots = [], flowRaf = 0, flowPlayed = false;
  const SPEED = { hot: 0.22, warm: 0.55, ok: 1, off: 1.2 };
  function buildFlowGeom() {
    const board = $('#flow-board'), svg = $('#flow-overlay'); if (!board || !svg) return;
    const cards = [...board.querySelectorAll('.flow-spine .fcard')]; if (!cards.length) return;
    const b = board.getBoundingClientRect();
    const rects = cards.map((c) => c.getBoundingClientRect());
    const y = rects[0].top - b.top - 16;
    const x0 = rects[0].left - b.left, x1 = rects[rects.length - 1].right - b.left;
    const h = heatMap();
    const stages = cards.map((c, i) => ({ id: c.dataset.cat, a: (rects[i].left - b.left - x0) / (x1 - x0), z: (i + 1 < rects.length ? (rects[i + 1].left - b.left - x0) : (x1 - x0)) / (x1 - x0), heat: catHeat(c.dataset.cat, h) }));
    svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
    const conns = [];
    for (const c of board.querySelectorAll('.flow-ctrl .fcard')) { const r = c.getBoundingClientRect(); const cx = r.left - b.left + r.width / 2; conns.push(`M${cx} ${r.bottom - b.top} L${cx} ${y - 6}`); }
    const spineBottom = Math.max(...rects.map((r) => r.bottom)) - b.top;
    for (const c of board.querySelectorAll('.flow-support .fcard, .flow-branch .fcard')) { const r = c.getBoundingClientRect(); const cx = r.left - b.left + r.width / 2; conns.push(`M${cx} ${r.top - b.top} L${cx} ${spineBottom + 4}`); }
    flowGeom = { x0, x1, y, stages, conns };
    drawTrack();
  }
  function drawTrack() {
    const svg = $('#flow-overlay'); if (!svg || !flowGeom) return;
    const { x0, x1, y, stages, conns } = flowGeom, W = x1 - x0;
    const seg = stages.map((s) => `<line class="ftrack heat-${s.heat}" x1="${x0 + s.a * W + 2}" y1="${y}" x2="${x0 + s.z * W - 2}" y2="${y}"></line>`).join('');
    const chev = stages.slice(1).map((s) => { const x = x0 + s.a * W - 4; return `<path class="fchev" d="M${x - 5} ${y - 5} L${x} ${y} L${x - 5} ${y + 5}"></path>`; }).join('');
    svg.innerHTML = `${conns.map((d) => `<path class="fconn" d="${d}"></path>`).join('')}${seg}${chev}<g id="flow-dots">${flowDots.map(() => '<circle class="fdot" r="4.5"></circle>').join('')}</g>`;
    placeDots();
  }
  function placeDots() {
    if (!flowGeom) return;
    const g = $('#flow-dots'); if (!g) return;
    const { x0, x1, y } = flowGeom;   // dots move by transform only (GPU), never cx/cy
    if (g.children.length !== flowDots.length) g.innerHTML = flowDots.map(() => '<circle class="fdot" r="4.5"></circle>').join('');
    flowDots.forEach((d, i) => { const c = g.children[i]; c.style.transform = `translate(${x0 + d.s * (x1 - x0)}px, ${y + d.jy}px)`; c.style.opacity = d.s <= 0 || d.s >= 1 ? 0 : 1; });
  }
  function playFlow() {
    cancelAnimationFrame(flowRaf);
    if (!flowGeom) buildFlowGeom();
    if (!flowGeom || REDUCE) return;
    flowPlayed = true;
    const N = 26;
    flowDots = Array.from({ length: N }, (_, i) => ({ s: 0, start: i * 0.28, jy: ((i * 7) % 9) - 4 }));
    drawTrack();
    const T = 4.2, END = 9.5;
    let t0 = null, last = null;
    const step = (now) => {
      if (t0 === null) { t0 = now; last = now; }
      const el = (now - t0) / 1000, dt = Math.min(0.05, (now - last) / 1000); last = now;
      for (const d of flowDots) {
        if (el < d.start || d.s >= 1) continue;
        const st = flowGeom.stages.find((s) => d.s >= s.a && d.s < s.z) || flowGeom.stages[flowGeom.stages.length - 1];
        d.s = Math.min(1, d.s + (dt / T) * (SPEED[st.heat] || 1));
      }
      placeDots();
      if (el < END) flowRaf = requestAnimationFrame(step);
    };
    flowRaf = requestAnimationFrame(step);
    document.querySelectorAll('#flow .fcard.heat-hot').forEach((c) => { c.classList.remove('pulse'); void c.offsetWidth; c.classList.add('pulse'); });
  }
  $('#flow').addEventListener('click', (e) => { if (e.target.closest('#flow-replay')) playFlow(); });
  new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting && !flowPlayed) playFlow(); }, { threshold: 0.35 }).observe($('#flow'));
  if (window.ResizeObserver) new ResizeObserver(() => { if ($('#flow-board')) { buildFlowGeom(); } }).observe($('#flow'));

  // ── 8. top 3 ─────────────────────────────────────────────────────────
  let sampleFn = null; const drafting = {};
  function renderTop3() {
    const { rows, top3 } = ranked();
    $('#top3').innerHTML = `
      <div class="scene-head"><div class="eyebrow">${sceneNo('top3')} · ${esc(sceneName('top3'))}</div><h2>${esc(L('topTitle'))}</h2><p>${esc(L('topLead'))}</p></div>
      <div class="props">${top3.map((id, i) => propCard(id, i, rows.find((r) => r.id === id))).join('')}</div>`;
  }
  const li = (arr) => (arr && arr.length ? `<ul>${arr.map((x) => `<li>${esc(t(x))}</li>`).join('')}</ul>` : '<p class="muted">—</p>');
  function propCard(id, i, r) {
    const p = r.process, pr = proposalFor(id);
    const why = state.pinned.includes(id) ? L('chosen') : L('rankWhy').replace('{r}', r.rank);
    const head = (title, type) => `<div class="prop-head"><div class="prop-n">${i + 1}</div>
      <div style="display:grid;gap:6px"><span class="prop-type">${esc(type)} · ${esc(why)}</span><h3>${esc(title)}</h3><span class="muted">${esc(t(p.name))} · ${esc(p.id)}</span></div>
      <div class="prop-money">${pr ? `<b class="num">${esc(fmt(pr.priceMAD))}</b><span>${esc(L('price'))} · ${nf(pr.timelineWeeks)} ${esc(L('weeksShort'))}</span>` : ''}<b class="num"><span class="hl">${esc(valTxt(r))}</span></b><span>${esc(L('valueYr'))} · ${esc(r.estimate ? L('confirmLater') : roiTxt(r))}${fragileTag(id)}</span></div></div>`;
    if (!pr) {
      const busy = drafting[id];
      return `<article class="prop" data-prop="${esc(id)}">${head(t(p.name), '—')}
        <div class="prop-empty"><p>${esc(L('noProp'))}</p>
          ${sampleFn ? (busy ? `<div class="prop-stream" id="stream-${esc(id)}">${esc(L('drafting'))}</div><button class="btn ghost" type="button" data-stop="${esc(id)}">${esc(L('stop'))}</button>` : `<button class="btn" type="button" data-draft="${esc(id)}">${esc(L('draftBtn'))}</button>`) : `<p class="draft-flag">${esc(L('afterCall'))}</p>`}
        </div></article>`;
    }
    return `<article class="prop" data-prop="${esc(id)}">${head(t(pr.title), L('t_' + pr.type))}
      ${pr.draft ? `<p class="draft-flag">${esc(L('draftNote'))}</p>` : ''}
      ${(pr.requires || []).length || pr.timing ? `<div class="prop-meta">${(pr.requires || []).length ? `<span>${icon('link')}<b>${esc(L('requires'))}</b> ${(pr.requires || []).map((x) => `<button class="icon-btn" type="button" data-open="${esc(x)}">${esc(x)} · ${esc(t(procById(x)?.name))}</button>`).join(' ')}</span>` : ''}${pr.timing ? `<span>${icon('calendar')}<b>${esc(L('timing'))}</b> ${esc(t(pr.timing))}</span>` : ''}</div>` : ''}
      <p style="font-size:var(--step-1);max-width:70ch">${esc(t(pr.summary))}</p>
      <div class="flow"><div class="before"><span class="eyebrow">${esc(L('before'))}</span>${li(pr.before)}</div><span class="arrow">→</span><div class="after"><span class="eyebrow">${esc(L('after'))}</span>${li(pr.after)}</div></div>
      <div class="prop-grid">
        <div><h4>${esc(L('tools'))}</h4><p>${esc((pr.tools || []).join(' · '))}</p>${li(pr.data)}</div>
        <div><h4>${esc(L('kpis'))}</h4><table class="kpis"><thead><tr><th>${esc(L('kpi'))}</th><th>${esc(L('baseline'))}</th><th>${esc(L('target'))}</th></tr></thead><tbody>${(pr.kpis || []).map((k) => `<tr><td>${esc(t(k.name))}</td><td class="num">${esc(t(k.baseline))}</td><td class="num">${esc(t(k.target))}</td></tr>`).join('')}</tbody></table></div>
        <div><h4>${esc(L('guard'))}</h4>${li(pr.humanInLoop)}<h4 style="margin-top:12px">${esc(L('risks'))}</h4>${li(pr.risks)}</div>
      </div>
      <div class="prop-grid">
        <div><h4>${esc(L('evalPlan'))}</h4><p>${esc(t(pr.evalPlan))}</p></div>
        <div><h4>${esc(L('adoption'))}</h4><p>${esc(t(pr.adoption))}</p></div>
        ${pr.buildVsBuy ? `<div><h4>${esc(L('bvb'))}</h4><p>${esc(t(pr.buildVsBuy))}</p></div>` : ''}
      </div></article>`;
  }
  const controllers = {};
  $('#top3').addEventListener('click', async (e) => {
    const s = e.target.closest('[data-stop]'); if (s) { controllers[s.dataset.stop]?.abort(); return; }
    const b = e.target.closest('[data-draft]'); if (!b || !sampleFn) return;
    const id = b.dataset.draft; const p = procById(id); const r = ranked().rows.find((x) => x.id === id);
    drafting[id] = true; renderTop3();
    const ctl = (controllers[id] = new AbortController());
    const example = AUDIT.proposals && Object.values(AUDIT.proposals)[0];
    const prompt = [
      'You are a senior consultant at Fissa, an AI & automation agency serving Moroccan SMEs. Draft ONE solution proposal for the process below, for a client call happening now.',
      'Rules: prices in MAD, realistic for Morocco; prefer the simplest solution that works (process fix or existing software beats custom AI when it does the job); always include human-in-the-loop checkpoints and a measurable test before go-live; respect CNDP / law 09-08 for personal data; bilingual text fields as {"fr": "...", "en": "..."}.',
      'Reply with ONLY a JSON object with keys: type (one of ai_agent, automation, process_fix, buy_saas), title, summary, before (array), after (array), tools (array of strings), data (array), timelineWeeks (number), priceMAD (number), runCostYearMAD (number), kpis (array of {name, baseline, target} with baseline/target as short strings), evalPlan, humanInLoop (array), risks (array), adoption, buildVsBuy.',
      example ? 'Example of the expected shape and tone:\n' + JSON.stringify(example).slice(0, 4000) : '',
      'Company: ' + JSON.stringify({ name: META.company, sector: META.sector, oneLiner: META.oneLiner, headline: AUDIT.snapshot.headline }),
      'Process (with numbers validated on the call): ' + JSON.stringify({ ...p, scoring: r && { annualValueMAD: Math.round(r.value), year1CostMAD: Math.round(r.cost) } }).slice(0, 12000),
    ].join('\n\n');
    try {
      const out = await sampleFn.json(prompt, { signal: ctl.signal, cache: false, onText: ({ text }) => { const el = document.getElementById('stream-' + id); if (el) el.textContent = text.slice(-1200); } });
      if (!out || typeof out !== 'object' || !out.title || !Array.isArray(out.after)) throw { code: 'invalid_json' };
      const clean = {
        type: ['ai_agent', 'automation', 'process_fix', 'buy_saas'].includes(out.type) ? out.type : 'automation',
        title: out.title, summary: out.summary || '', before: arr(out.before), after: arr(out.after), tools: arr(out.tools).map(String), data: arr(out.data),
        timelineWeeks: Number(out.timelineWeeks) || 0, priceMAD: Number(out.priceMAD) || 0, runCostYearMAD: Number(out.runCostYearMAD) || 0,
        kpis: arr(out.kpis).filter((k) => k && k.name).map((k) => ({ name: k.name, baseline: String(k.baseline ?? ''), target: String(k.target ?? '') })),
        evalPlan: out.evalPlan || '', humanInLoop: arr(out.humanInLoop), risks: arr(out.risks), adoption: out.adoption || '', buildVsBuy: out.buildVsBuy || '', draft: true,
      };
      state.drafts[id] = clean; changed();
    } catch (err) {
      if (err && err.code !== 'cancelled') toast(L('draftFail'));
      if (err && ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed'].includes(err.code)) sampleFn = null;
    } finally { delete drafting[id]; renderTop3(); }
  });
  const arr = (x) => (Array.isArray(x) ? x : x ? [x] : []);

  // ── 9. next steps ────────────────────────────────────────────────────
  function renderNext() {
    const n = AUDIT.nextSteps || {};
    const phases = n.phases || [];
    const total = phases.reduce((s, p) => s + (p.weeks || 0), 0);
    $('#next').innerHTML = `
      <div class="scene-head"><div class="eyebrow">${sceneNo('next')} · ${esc(sceneName('next'))}</div><h2>${esc(L('nextTitle'))}</h2><p>${esc(t(n.offer))}</p></div>
      ${phases.length ? `<div class="timeline">${phases.map((p) => `<div class="phase" style="flex:${p.weeks}"><b>${icon('calendar')} ${esc(t(p.name))}</b><span>${nf(p.weeks)} ${esc(L('weeksShort'))}</span></div>`).join('')}</div><p class="num muted">${esc(L('totalWeeks').replace('{n}', total))}</p>` : ''}
      <div class="next-grid" style="margin-top:32px">
        <div><h3 style="margin-bottom:14px">${esc(L('gapsTitle'))}</h3><div class="gaps">${(AUDIT.gaps || []).map((g) => `<div class="gap">${esc(t(g.text))}<small>${esc(t(g.howToClose))}</small></div>`).join('')}</div></div>
        ${n.auditFeeMAD ? `<div><div class="eyebrow">${esc(L('feeLabel'))}</div><div class="fee num">${esc(fmt(n.auditFeeMAD))}</div><p class="muted">${n.auditCredited ? esc(L('credited')) : ''}</p></div>` : ''}
      </div>`;
    $('#colophon').innerHTML = `<span>${esc(L('prepared'))} <span class="wordmark" style="font-size:1.1em;color:var(--ink)">fissa</span> · ${esc(META.date)}</span><span>${esc(L('legendBadges'))}</span>`;
  }

  // ── export notes (downloads capability) ──────────────────────────────
  let downloads = null;
  function notesMarkdown() {
    const { rows, top3 } = ranked();
    const lines = [`# ${META.company} — ${L('audit')} (${META.date})`, '', `## ${L('scenes')[1]}`, `- preset: ${state.preset}`, `- weights: time ${state.weights.time}, revenue ${state.weights.revenue}, risk ${state.weights.risk}`];
    for (const [k, v] of Object.entries(state.assumptions)) lines.push(`- ${k}: ${v}`);
    lines.push('', `## ${L('top3')}`, ...top3.map((id, i) => `${i + 1}. ${id} ${t(procById(id).name)}${state.pinned.includes(id) ? ' (pinned)' : ''}${state.drafts[id] ? ' — draft proposal' : ''}`));
    lines.push('', `## ${L('scenes')[5]}`, '| id | process | confirmed | edits | note |', '|---|---|---|---|---|');
    for (const [id, e] of Object.entries(state.edits)) { const p = procById(id); if (!p) continue; const { confirmed, note, ...nums } = e; lines.push(`| ${id} | ${t(p.name)} | ${confirmed ? 'yes' : ''} | ${Object.entries(nums).map(([k, v]) => `${k}=${v}`).join(', ')} | ${(note || '').replace(/\|/g, '/')} |`); }
    if (state.added.length) lines.push('', '## Added on the call', ...state.added.map((p) => `- ${p.id} ${t(p.name)} (${p.category})`));
    if (state.excluded.length) lines.push('', '## Excluded', ...state.excluded.map((id) => `- ${id} ${t(procById(id)?.name)}`));
    lines.push('', '## Ranking', ...rows.map((r) => `${r.rank}. ${r.id} ${t(r.process.name)} — ${Math.round(r.value)} MAD/yr, ROI ${r.roi.toFixed(2)}, ${r.quadrant}`));
    return lines.join('\n');
  }
  $('#export-btn').addEventListener('click', async () => {
    if (!downloads) return;
    try { await downloads.save({ filename: `${META.slug}-call-notes.md`, data: notesMarkdown() }); toast(L('exported')); } catch (e) { /* declined */ }
  });

  // ── orchestration ────────────────────────────────────────────────────
  function refreshFragile() { try { fragileMap = sensitivity(auditNow(), state); } catch (e) { fragileMap = {}; } }
  function refreshRanking() { refreshFragile(); renderTop3Preview(); renderMatrix(false); renderRank(false); renderTopMini(); renderLandscape(); recolourFlow(); renderTop3(); }
  function setMode(m) { mode = m; SCENES = m === 'call' ? SCENES_CALL : SCENES_FULL; try { localStorage.setItem('fissa-mode', m); } catch (e) { /* ignore */ } renderAll(); }
  $('#mode-btn').addEventListener('click', () => setMode(mode === 'call' ? 'full' : 'call'));
  function renderAll() {
    refreshFragile();
    renderRail(); renderCover(); renderGoals(); renderLearned(); renderOrg(); renderLandscape(); renderValidate(); renderPrioritiseShell(); renderFlow(); renderTop3(); renderNext();
    $('#export-btn').textContent = L('export'); $('#export-btn').hidden = !downloads;
    if (saveEl.dataset.k) setSave(saveEl.dataset.k);
    document.documentElement.lang = lang;
  }
  $('#lang-btn').addEventListener('click', () => { lang = lang === 'fr' ? 'en' : 'fr'; try { localStorage.setItem('fissa-lang', lang); } catch (e) { /* ignore */ } renderAll(); });
  try { const l = localStorage.getItem('fissa-lang'); if (l === 'fr' || l === 'en') lang = l; } catch (e) { /* ignore */ }

  function intro() {
    if (!GS || !window.ScrollTrigger) return;
    if (!G) {
      // reduced motion: gentler, not zero — opacity only, short, no movement
      const fade = (sel, trigger) => document.querySelectorAll(sel).length && GS.from(sel, { opacity: 0, duration: 0.2, ease: 'none', immediateRender: false, scrollTrigger: { trigger: trigger || sel, start: 'top 88%', once: true } });
      GS.from('#cover h1, #cover .cover-line', { opacity: 0, duration: 0.2, ease: 'none' });
      fade('#org .org-col', '#org .org-cols'); fade('#landscape .cat', '#landscape .lanes'); fade('#learned .domain', '#learned .domains'); fade('#flow .fcard', '#flow-board');
      return;
    }
    G.from('#cover .mosaic i', { scale: 0.85, opacity: 0, duration: 0.4, stagger: { each: 0.02, from: 'random' }, ease: EASE_OUT });
    G.from('#cover h1', { y: 18, opacity: 0, duration: 0.7, ease: EASE_OUT });
    document.querySelectorAll('#cover .wave-line').forEach((path, i) => { const len = path.getTotalLength(); G.fromTo(path, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, duration: 1.6, delay: 0.15 + i * 0.08, ease: 'power2.out' }); });
    const enter = (sel, vars, trigger) => document.querySelectorAll(sel).length && G.from(sel, { ...vars, immediateRender: false, scrollTrigger: { trigger: trigger || sel, start: 'top 88%', once: true } });
    enter('#org .org-bar', { scaleX: 0, duration: 0.6, ease: 'power2.out' });
    enter('#org .org-col', { y: 16, opacity: 0, duration: 0.5, stagger: 0.06, ease: 'power2.out' }, '#org .org-cols');
    enter('#landscape .cat', { y: 14, opacity: 0, duration: 0.45, stagger: 0.03, ease: 'power2.out' }, '#landscape .lanes');
    enter('#learned .domain', { y: 14, opacity: 0, duration: 0.45, stagger: 0.05, ease: 'power2.out' }, '#learned .domains');
    enter('#prioritise .dot', { scale: 0.9, opacity: 0, transformOrigin: '50% 50%', duration: 0.3, stagger: 0.02, ease: EASE_OUT }, '#matrix');
  }

  loadLocal();
  renderAll();
  intro();
  initStore();
  (async () => {
    try { sampleFn = window.claude?.use ? await window.claude.use('sample') : null; } catch (e) { sampleFn = null; }
    try { downloads = window.claude?.use ? await window.claude.use('downloads') : null; } catch (e) { downloads = null; }
    $('#export-btn').hidden = !downloads; renderTop3();
  })();
})();

