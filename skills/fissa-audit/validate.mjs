#!/usr/bin/env node
// Fissa audit — data validator. Checks an audit-data.json against the contract the
// walkthrough page and scoring model rely on, then prints the ranking it produces.
//
//   node skills/fissa-audit/validate.mjs projects/<client>/audit/audit-data.json
//
// Exit code 1 when there are errors; warnings never fail.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GATES, METRIC_KEYS, rankAll, formatMAD } from './src/scoring.mjs';

const BADGES = new Set(['fact', 'client', 'inferred', 'assumed']);
const GROUPS = new Set(['revenue', 'cost', 'other']);
const LANGS = new Set(['fr', 'en']);

export function validate(audit) {
  const errors = [], warnings = [];
  const err = (path, msg) => errors.push(`${path}: ${msg}`);
  const warn = (path, msg) => warnings.push(`${path}: ${msg}`);

  for (const k of ['meta', 'sources', 'categories', 'processes']) if (audit[k] == null) err(k, 'missing');
  if (errors.length) return { errors, warnings };

  const m = audit.meta;
  for (const k of ['company', 'slug', 'date', 'currency']) if (!m[k]) err(`meta.${k}`, 'missing');
  if (m.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.slug)) err('meta.slug', 'must be lowercase kebab-case');
  if (m.date && !/^\d{4}-\d{2}-\d{2}$/.test(m.date)) err('meta.date', 'must be YYYY-MM-DD');
  if (m.defaultLang && !LANGS.has(m.defaultLang)) err('meta.defaultLang', 'must be fr or en');
  if (m.currency && m.currency !== 'MAD') warn('meta.currency', `the page formats every amount in MAD; "${m.currency}" is not supported yet`);

  const unique = (list, path) => {
    const seen = new Set();
    list.forEach((x, i) => {
      if (!x.id) err(`${path}[${i}]`, 'missing id');
      else if (seen.has(x.id)) err(`${path}[${i}]`, `duplicate id ${x.id}`);
      seen.add(x.id);
    });
    return seen;
  };
  const sourceIds = unique(audit.sources, 'sources');
  const catIds = unique(audit.categories, 'categories');
  const procIds = unique(audit.processes, 'processes');

  audit.categories.forEach((c, i) => { if (!GROUPS.has(c.group)) err(`categories[${i}].group`, `"${c.group}" is not revenue | cost | other`); });

  audit.processes.forEach((p, i) => {
    const at = `processes[${i}] (${p.id})`;
    if (!catIds.has(p.category)) err(`${at}.category`, `unknown category ${p.category}`);
    for (const k of METRIC_KEYS) {
      const v = p.metrics?.[k];
      if (v == null) continue;
      const n = typeof v === 'number' ? v : Number(v.value);
      if (!Number.isFinite(n) || n < 0) err(`${at}.metrics.${k}`, 'must be a non-negative number');
      if (typeof v === 'object' && v.badge === 'assumed' && !v.reason) warn(`${at}.metrics.${k}`, 'assumed value has no reason');
    }
    const share = p.metrics?.automatableShare;
    if (share != null && Number(share.value ?? share) > 1) err(`${at}.metrics.automatableShare`, 'is a share, must be between 0 and 1');
    for (const g of GATES) {
      const v = p.gates?.[g];
      if (v == null) warn(`${at}.gates.${g}`, 'missing, scored as 3');
      else if (!(v >= 0 && v <= 5)) err(`${at}.gates.${g}`, 'must be 0–5');
    }
  });

  // Every badge and every source reference, wherever it appears.
  const walk = (node, path) => {
    if (Array.isArray(node)) return node.forEach((x, i) => walk(x, `${path}[${i}]`));
    if (!node || typeof node !== 'object') return;
    if ('badge' in node && !BADGES.has(node.badge)) err(`${path}.badge`, `"${node.badge}" is not fact | client | inferred | assumed`);
    if (typeof node.source === 'string' && node.source !== 'client-call' && !sourceIds.has(node.source)) err(`${path}.source`, `unknown source ${node.source}`);
    if (('fr' in node) !== ('en' in node) && Object.keys(node).every((k) => LANGS.has(k))) err(path, 'bilingual text needs both fr and en');
    for (const [k, v] of Object.entries(node)) if (k !== 'sources') walk(v, `${path}.${k}`);
  };
  walk(audit, 'audit');

  for (const id of Object.keys(audit.proposals || {})) if (!procIds.has(id)) err(`proposals.${id}`, 'no process with this id');
  for (const id of audit.call?.validate || []) if (!procIds.has(id)) err('call.validate', `no process with id ${id}`);

  return { errors, warnings };
}

function main() {
  const file = process.argv[2];
  if (!file) { console.error('usage: node validate.mjs <audit-data.json>'); process.exit(2); }
  const audit = JSON.parse(readFileSync(file, 'utf8'));
  const { errors, warnings } = validate(audit);
  for (const w of warnings) console.log(`warn   ${w}`);
  for (const e of errors) console.log(`ERROR  ${e}`);
  if (errors.length) { console.log(`\n${errors.length} error(s), ${warnings.length} warning(s)`); process.exit(1); }

  const { rows, top3 } = rankAll(audit);
  const name = (p) => p.name?.fr || p.name?.en || p.id;
  console.log(`\n${audit.meta.company} — ${rows.length} processes, ${rows.filter((r) => r.blocked).length} blocked`);
  console.log('Top 3 (balanced weights):');
  for (const id of top3) {
    const r = rows.find((x) => x.id === id);
    console.log(`  ${r.rank}. ${id} ${name(r.process)} — ${formatMAD(r.value)}/an, ${r.quadrant}${r.estimate ? ', estimate' : ''}`);
  }
  console.log(`\nOK — ${warnings.length} warning(s)`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
