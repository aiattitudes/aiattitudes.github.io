// Adds new survey results to observations.csv.
//
//   node add-rows.mjs new-rows.json             add the rows and print a table of them for the pull request
//   node add-rows.mjs new-rows.json --dry-run   only print the table
//
// new-rows.json holds a list of objects with the CSV's column names. Every row needs
//   source, indicator, geo, place, year, period, value, base, url, credit
// and may give note and breakBefore (0 or 1). When the survey already has a row for the same question,
// survey_project, indicator_definition, year_basis, method, reuse, terms_url, source_type and public
// are copied from its latest row unless the new row sets them. A new survey or question must set them all.
// A row whose survey, question, place and year are already in the file is refused: change those by hand.
// Run node validate.mjs afterwards.
import {readFileSync, writeFileSync} from 'node:fs';

const [input, ...flags] = process.argv.slice(2);
if (!input) {
  console.error('Usage: node add-rows.mjs new-rows.json [--dry-run]');
  process.exit(2);
}
const dryRun = flags.includes('--dry-run');
const csvFile = new URL('observations.csv', import.meta.url);
const REQUIRED = ['source', 'indicator', 'geo', 'place', 'year', 'period', 'value', 'base', 'url', 'credit'];
const INHERITED = ['survey_project', 'indicator_definition', 'year_basis', 'method', 'reuse', 'terms_url', 'source_type', 'public'];

// The same reading rules as csv.js and validate.mjs.
function parse(text) {
  const records = [];
  let record = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; } else quoted = !quoted;
    } else if (!quoted && c === ',') {
      record.push(field); field = '';
    } else if (!quoted && (c === '\r' || c === '\n')) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      record.push(field); records.push(record); record = []; field = '';
    } else field += c;
  }
  if (field || record.length) records.push([...record, field]);
  return records;
}
// Quote only where needed, as the file already does.
const cell = value => /[",\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;

const text = readFileSync(csvFile, 'utf8');
const bom = text.startsWith('﻿') ? '﻿' : '';
const [columns, ...records] = parse(text.slice(bom.length));
const rows = records.map(cells => Object.fromEntries(columns.map((c, i) => [c, cells[i]])));
const keyOf = r => [r.source, r.indicator, r.geo, r.year].join(' · ');
const existing = new Set(rows.map(keyOf));

let added;
try {
  added = JSON.parse(readFileSync(input, 'utf8'));
} catch (e) {
  console.error(`Could not read ${input}: ${e.message}`);
  process.exit(1);
}
if (!Array.isArray(added) || !added.length) {
  console.error(`${input} must hold a list of rows.`);
  process.exit(1);
}

const problems = [];
const prepared = added.map((given, n) => {
  const where = `Row ${n + 1} (${[given.source, given.indicator, given.geo, given.year].filter(Boolean).join(' · ') || 'no key'})`;
  const unknown = Object.keys(given).filter(c => !columns.includes(c));
  if (unknown.length) problems.push(`${where}: unknown column ${unknown.join(', ')}.`);
  const row = Object.fromEntries(columns.map(c => [c, given[c] === undefined || given[c] === null ? '' : String(given[c]).trim()]));
  for (const c of REQUIRED) if (!row[c]) problems.push(`${where}: ${c} is missing.`);
  const template = rows.filter(r => r.source === row.source && r.indicator === row.indicator)
    .sort((a, b) => Number(a.year) - Number(b.year)).at(-1);
  for (const c of INHERITED) {
    if (row[c]) continue;
    if (template) row[c] = template[c];
    else problems.push(`${where}: ${c} is missing, and no earlier row of ${row.source} · ${row.indicator} supplies it.`);
  }
  row.breakBefore ||= '0';
  if (!['0', '1'].includes(row.breakBefore)) problems.push(`${where}: breakBefore must be 0 or 1.`);
  const value = Number(row.value);
  if (!/^\d+(\.\d+)?$/.test(row.value) || value < 0 || value > 100) problems.push(`${where}: value must be a percentage from 0 to 100, as published.`);
  if (!/^\d{4}$/.test(row.year)) problems.push(`${where}: year must have four digits.`);
  if (existing.has(keyOf(row))) problems.push(`${where}: the file already has this survey, question, place and year.`);
  existing.add(keyOf(row));
  return row;
});
if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\nNothing was added.`);
  process.exit(1);
}

// New rows go after the last row of their survey, so each survey's rows stay together.
const output = [...rows];
for (const row of prepared) {
  const last = output.findLastIndex(r => r.source === row.source);
  output.splice(last < 0 ? output.length : last + 1, 0, row);
}
if (!dryRun) {
  const lines = [columns, ...output.map(r => columns.map(c => r[c]))].map(cells => cells.map(cell).join(','));
  writeFileSync(csvFile, bom + lines.join('\r\n') + '\r\n');
}

const escape = s => s.replaceAll('|', '\\|');
console.log(`| Survey | Question | Place | Year | Value | Base | Source |\n|---|---|---|---|---:|---|---|`);
for (const r of prepared) {
  console.log(`| ${r.source} | ${r.indicator} | ${escape(r.place)} (${r.geo}) | ${r.year} | ${r.value}% | ${escape(r.base)} | [link](${r.url}) |`);
}
console.log(`\n${dryRun ? 'Would add' : 'Added'} ${prepared.length} row(s)${dryRun ? '' : ' to observations.csv. Now run node validate.mjs'}.`);
