#!/usr/bin/env node
// Fissa audit — build. Turns one client's audit-data.json into a single self-contained
// HTML page (fonts, logo, styles, data and scripts inlined), ready to publish as an artifact.
//
//   node skills/fissa-audit/build.mjs projects/<client>/audit/audit-data.json [-o out.html]
//
// Default output: <slug>-audit.html next to the data file. The data is validated first;
// the build stops on any validation error.

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validate } from './validate.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (p) => readFileSync(join(HERE, p), 'utf8');
const b64 = (p) => readFileSync(join(HERE, p)).toString('base64');

function fontsCss() {
  // satoshi-<weight>-<style>.woff2, ordered by weight, normal before italic.
  const files = readdirSync(join(HERE, 'assets/fonts'))
    .map((f) => f.match(/^satoshi-(\d+)-(normal|italic)\.woff2$/))
    .filter(Boolean)
    .sort((a, b) => a[1] - b[1] || (a[2] === 'italic') - (b[2] === 'italic'));
  return files.map(([f, weight, style]) =>
    `@font-face{font-family:'Satoshi';font-weight:${weight};font-style:${style};font-display:swap;` +
    `src:url(data:font/woff2;base64,${b64(`assets/fonts/${f}`)}) format('woff2');}\n`).join('');
}

export function build(audit) {
  const scoring = read('src/scoring.mjs').replace(/export \{[^}]*\};\n$/, '');
  const parts = {
    TITLE: `${audit.meta.company} audit`,
    CSS: fontsCss() + read('src/theme.css') + read('src/walkthrough.css'),
    LOGO_DATA_URI: `data:image/png;base64,${b64('assets/fissa-logo.png')}`,
    AUDIT_DATA: JSON.stringify(audit).replace(/</g, '\\u003c'),
    SCRIPT: scoring + read('src/app.js'),
  };
  return read('src/page.html').replace(/\{\{(\w+)\}\}/g, (m, k) => {
    if (!(k in parts)) throw new Error(`unknown placeholder ${m} in page.html`);
    return parts[k];
  });
}

function main() {
  const args = process.argv.slice(2);
  const o = args.indexOf('-o');
  const outArg = o >= 0 ? args[o + 1] : null;
  const [file] = args.filter((a, i) => o < 0 || (i !== o && i !== o + 1));
  if (!file || (o >= 0 && !outArg)) { console.error('usage: node build.mjs <audit-data.json> [-o out.html]'); process.exit(2); }
  const audit = JSON.parse(readFileSync(file, 'utf8'));

  const { errors, warnings } = validate(audit);
  for (const e of errors) console.error(`ERROR  ${e}`);
  if (errors.length) { console.error(`\nNot built: ${errors.length} validation error(s). Run validate.mjs for details.`); process.exit(1); }

  const out = outArg || join(dirname(file), `${audit.meta.slug}-audit.html`);
  const html = build(audit);
  writeFileSync(out, html);
  console.log(`Built ${out} (${Math.round(Buffer.byteLength(html) / 1024)} KB, ${warnings.length} validation warning(s))`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
