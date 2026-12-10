// Checks the public data files before they are published.
//
//   node validate.mjs                         check the files in this folder
//   node validate.mjs --compare origin/main   also summarize changes to observations.csv since a git ref
//   node validate.mjs --markdown report.md    append the report to a file (CI uses this for the job summary)
//   node validate.mjs --notes                 write release notes: the change summary without the check results
//
// Exits with status 1 when it finds an error. Warnings do not fail the check.
import {readFileSync, appendFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {runInNewContext} from 'node:vm';

const folder = fileURLToPath(new URL('.', import.meta.url));
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const args = process.argv.slice(2);
const option = name => args.includes(name) ? args[args.indexOf(name) + 1] : undefined;
const compareRef = option('--compare'), markdownPath = option('--markdown'), notesOnly = args.includes('--notes');

const COLUMNS = ['source', 'survey_project', 'indicator', 'indicator_definition', 'geo', 'place', 'year',
  'year_basis', 'period', 'value', 'base', 'method', 'breakBefore', 'note', 'url', 'credit', 'reuse',
  'terms_url', 'public', 'source_type'];
const OPTIONAL = new Set(['note']);
const CODES = ['source', 'indicator', 'geo', 'year', 'value', 'breakBefore', 'public'];
// Columns translated through details.zh.json on the Chinese page.
const TRANSLATED = ['period', 'base', 'note'];
// Survey names in the table of Source_Reuse_Review.md. Add a line when a survey joins the atlas.
const REVIEW_NAMES = {
  'Ipsos': 'ipsos',
  'University of Melbourne / KPMG': 'melbourne',
  'European Commission': 'euro',
  'Inter-American Development Bank': 'lapop',
  'CNNIC': 'cnnic',
  'Pew Research Center': 'pew',
  'Gallup World Poll / Microsoft': 'gallup',
  'OECD Global Economic Survey on AI': 'oecd',
  'Taiwan Network Information Center': 'twnic'
};
const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

const errors = [], warnings = [];
const error = (message, file, line) => errors.push({message, file, line});
const warn = (message, file, line) => warnings.push({message, file, line});
const once = new Set();
const errorOnce = (id, ...issue) => { if (!once.has(id)) { once.add(id); error(...issue); } };
const warnOnce = (id, ...issue) => { if (!once.has(id)) { once.add(id); warn(...issue); } };
const keyOf = r => [r.source, r.indicator, r.geo, r.year].join(' · ');
const count = (items, f) => items.reduce((n, x) => n + (f(x) ? 1 : 0), 0);
const quote = s => '"' + (s.length > 90 ? s.slice(0, 87) + '…' : s) + '"';
const toNumber = word => /^\d+$/.test(word) ? Number(word) : NUMBER_WORDS.indexOf(word.toLowerCase());

// Reads CSV records the way csv.js does, keeping the line on which each record starts.
function readRecords(text) {
  const records = [];
  let record = [], field = '', quoted = false, line = 1, start = 1;
  text = text.replace(/^﻿/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && c === ',') {
      record.push(field);
      field = '';
    } else if (!quoted && (c === '\r' || c === '\n')) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      record.push(field);
      records.push({line: start, cells: record});
      record = [];
      field = '';
      start = ++line;
    } else {
      if (c === '\n') line++;
      field += c;
    }
  }
  if (quoted) throw new Error(`the quoted field that starts on line ${start} is never closed`);
  if (field || record.length) records.push({line: start, cells: [...record, field]});
  return records;
}

function readTable(text) {
  const [head, ...records] = readRecords(text);
  const header = head?.cells ?? [];
  return {header, rows: records.map(({line, cells}) =>
    ({line, cells, r: Object.fromEntries(header.map((name, i) => [name, cells[i] ?? '']))}))};
}

function readJSON(name) {
  try {
    return JSON.parse(read(name));
  } catch (e) {
    error(`${name} is not valid JSON: ${e.message}`, name);
    return null;
  }
}

function git(...parts) {
  return execFileSync('git', parts, {cwd: folder, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore']});
}

// ---------------------------------------------------------------- observations.csv
const csvText = read('observations.csv');
if (!csvText.startsWith('﻿')) warn('observations.csv has no UTF-8 byte order mark, so Excel may misread accented and Chinese text.', 'observations.csv', 1);
if (/\r\n/.test(csvText) && /(^|[^\r])\n/.test(csvText)) warn('observations.csv mixes Windows (CRLF) and Unix (LF) line endings.', 'observations.csv');

let table = {header: [], rows: []};
try {
  table = readTable(csvText);
} catch (e) {
  error(`observations.csv cannot be read: ${e.message}`, 'observations.csv');
}
const {header} = table;
if (table.header.length && header.join() !== COLUMNS.join()) {
  const missing = COLUMNS.filter(c => !header.includes(c)), extra = header.filter(c => !COLUMNS.includes(c));
  error('The header of observations.csv must list these columns in order: ' + COLUMNS.join(',') +
    (missing.length ? `. Missing: ${missing.join(', ')}` : '') + (extra.length ? `. Unexpected: ${extra.join(', ')}` : '') + '.',
    'observations.csv', 1);
}
const headerOK = header.join() === COLUMNS.join();
const rows = headerOK ? table.rows.filter(({line, cells}) => {
  if (cells.length === header.length) return true;
  error(`This record has ${cells.length} fields; the header has ${header.length}. Check for an unquoted comma or a missing field.`, 'observations.csv', line);
  return false;
}) : [];
// Counts quoted in the documents are only meaningful once every record has been read.
const structureOK = errors.length === 0;
const data = rows.map(x => x.r);

const keys = new Map(), sourcesOf = new Map(), projectsOf = new Map();
for (const {line, r} of rows) {
  for (const c of COLUMNS) if (!OPTIONAL.has(c) && !r[c].trim()) error(`${c} is empty (${keyOf(r)}).`, 'observations.csv', line);
  for (const c of CODES) if (r[c] !== r[c].trim()) error(`${c} ${quote(r[c])} has spaces at its start or end.`, 'observations.csv', line);
  if (r.public !== '1') error(`public is ${quote(r.public)} (${keyOf(r)}). This file holds the public edition only: every row must have public = 1. Keep withheld observations in the private master.`, 'observations.csv', line);
  if (r.value.trim() && !(Number.isFinite(Number(r.value)) && Number(r.value) >= 0 && Number(r.value) <= 100)) error(`value ${quote(r.value)} is not a percentage from 0 to 100 (${keyOf(r)}).`, 'observations.csv', line);
  if (r.year.trim() && !/^(19|20)\d\d$/.test(r.year)) error(`year ${quote(r.year)} is not a four-digit year (${keyOf(r)}).`, 'observations.csv', line);
  if (!['0', '1'].includes(r.breakBefore)) error(`breakBefore must be 0 or 1, not ${quote(r.breakBefore)} (${keyOf(r)}).`, 'observations.csv', line);
  for (const c of ['url', 'terms_url']) if (r[c].trim() && !/^https?:\/\/\S+$/.test(r[c])) error(`${c} ${quote(r[c])} is not a web address (${keyOf(r)}).`, 'observations.csv', line);
  const key = keyOf(r);
  if (keys.has(key)) error(`${key} also appears on line ${keys.get(key)}. The atlas shows one estimate per survey, indicator, place and year.`, 'observations.csv', line);
  else keys.set(key, line);
  if (!sourcesOf.has(r.indicator)) sourcesOf.set(r.indicator, new Set());
  sourcesOf.get(r.indicator).add(r.source);
  if (!projectsOf.has(r.source)) projectsOf.set(r.source, new Set());
  projectsOf.get(r.source).add(r.survey_project);
}
for (const [indicator, sources] of sourcesOf) if (sources.size > 1)
  error(`Indicator ${indicator} appears under several surveys (${[...sources].join(', ')}). Give each survey's question its own indicator code.`, 'observations.csv');
for (const [source, projects] of projectsOf) if (projects.size > 1)
  warn(`Survey ${source} has several survey_project names: ${[...projects].map(quote).join(', ')}.`, 'observations.csv');

// The website's own parser must accept the file, or the whole atlas fails to load.
if (headerOK) {
  try {
    runInNewContext(read('csv.js') + '\nparseCSV;')(csvText);
  } catch (e) {
    error(`The website cannot load observations.csv: ${e.message}. The atlas would show only an error message.`, 'observations.csv');
  }
}

// ---------------------------------------------------------------- catalog.json, geography.json, details.zh.json
const catalog = readJSON('catalog.json'), geography = readJSON('geography.json'), details = readJSON('details.zh.json');
const used = name => new Set(data.map(r => r[name]));
if (catalog) {
  for (const part of ['sources', 'indicators']) {
    for (const key of Object.keys(catalog[part] ?? {})) if (!catalog.en?.[part]?.[key])
      error(`catalog.json lists ${part} ${key} but has no English entry for it under en.${part}.`, 'catalog.json');
    for (const key of Object.keys(catalog.en?.[part] ?? {})) if (!catalog[part]?.[key])
      error(`catalog.json has an English entry en.${part}.${key} but no ${part} ${key}.`, 'catalog.json');
  }
  for (const {line, r} of rows) {
    const s = catalog.sources?.[r.source], i = catalog.indicators?.[r.indicator];
    if (!s) errorOnce('src ' + r.source, `Survey ${r.source} is not in catalog.json. Add its Chinese and English names, colour, symbol, description and link.`, 'observations.csv', line);
    else if (catalog.en?.sources?.[r.source] && (s.length !== 6 || catalog.en.sources[r.source].length !== 3)) errorOnce('srcshape ' + r.source, `catalog.json entry for survey ${r.source} needs six Chinese fields and three English fields.`, 'catalog.json');
    if (!i) errorOnce('ind ' + r.indicator, `Indicator ${r.indicator} is not in catalog.json. Add its Chinese and English topic, label and description.`, 'observations.csv', line);
    else if (catalog.en?.indicators?.[r.indicator] && (i.length !== 4 || catalog.en.indicators[r.indicator].length !== 3)) errorOnce('indshape ' + r.indicator, `catalog.json entry for indicator ${r.indicator} needs four Chinese fields and three English fields.`, 'catalog.json');
    else if (i[3] !== r.indicator_definition) errorOnce('def ' + r.indicator, `indicator_definition for ${r.indicator} differs from the English definition in catalog.json: ${quote(r.indicator_definition)} vs ${quote(i[3])}.`, 'observations.csv', line);
  }
  for (const s of Object.keys(catalog.sources ?? {})) if (structureOK && !used('source').has(s))
    warn(`catalog.json lists survey ${s}, which has no rows. The atlas still counts it among its surveys.`, 'catalog.json');
  for (const i of Object.keys(catalog.indicators ?? {})) if (structureOK && !used('indicator').has(i))
    warn(`catalog.json lists indicator ${i}, which has no rows.`, 'catalog.json');
  // The plain-language question shown for each indicator, and the ones on the overview page.
  const questions = catalog.questions ?? {};
  for (const [k, q] of Object.entries(questions)) {
    if (!catalog.indicators?.[k]) error(`catalog.json has a question for ${k}, which is not an indicator in catalog.json.`, 'catalog.json');
    else if (typeof q?.zh !== 'string' || !q.zh.trim() || typeof q?.en !== 'string' || !q.en.trim())
      error(`catalog.json needs a Chinese and an English question for ${k}, as {"zh": "…", "en": "…"}.`, 'catalog.json');
  }
  for (const k of Object.keys(catalog.indicators ?? {})) if (structureOK && used('indicator').has(k) && !questions[k])
    warn(`catalog.json has no question for indicator ${k}. The website shows its short label instead.`, 'catalog.json');
  if (catalog.featured !== undefined && !Array.isArray(catalog.featured)) {
    error('catalog.json "featured" must be a list of indicator codes.', 'catalog.json');
  } else {
    for (const k of catalog.featured ?? []) {
      if (!catalog.indicators?.[k]) error(`catalog.json features ${k} on the overview, but it is not an indicator in catalog.json.`, 'catalog.json');
      else if (structureOK && !used('indicator').has(k)) error(`catalog.json features ${k} on the overview, but it has no rows.`, 'catalog.json');
    }
    if (!catalog.featured?.length) warn('catalog.json features no questions, so the overview page shows none.', 'catalog.json');
  }
}
if (geography) {
  const shapes = new Set([...(geography.paths ?? []).map(p => p[0]), ...Object.keys(geography.pins ?? {})]);
  for (const {line, r} of rows) {
    const names = geography.places?.[r.geo];
    if (!names) errorOnce('geo ' + r.geo, `Place code ${r.geo} (${r.place}) is not in geography.json. Add its Chinese and English names under places.`, 'observations.csv', line);
    else if (names.length !== 2 || !names[0] || !names[1]) errorOnce('geoshape ' + r.geo, `geography.json needs a Chinese and an English name for ${r.geo}.`, 'geography.json');
    if (!shapes.has(r.geo)) warnOnce('shape ' + r.geo, `Place code ${r.geo} has no outline or pin in geography.json, so it will not appear on the map.`, 'observations.csv', line);
  }
  for (const g of Object.keys(geography.places ?? {})) if (structureOK && !used('geo').has(g))
    warn(`geography.json lists place ${g}, which has no rows. The atlas still counts it among its countries and areas.`, 'geography.json');
}
if (details) {
  for (const {line, r} of rows) for (const c of TRANSLATED) if (r[c] && !(r[c] in details))
    errorOnce('zh ' + r[c], `details.zh.json has no Chinese translation of this ${c}: ${quote(r[c])}. The Chinese page would show the English text.`, 'observations.csv', line);
  const texts = new Set(data.flatMap(r => TRANSLATED.map(c => r[c])));
  const unused = Object.keys(details).filter(k => !texts.has(k));
  if (structureOK && unused.length) warn(`details.zh.json has ${unused.length} translation(s) that no row uses: ${unused.slice(0, 5).map(quote).join(', ')}${unused.length > 5 ? ', …' : ''}`, 'details.zh.json');
}

// ---------------------------------------------------------------- data date
const rawDate = catalog?.updated;
const dataDate = /^\d{4}-\d{2}-\d{2}$/.test(rawDate ?? '') && !Number.isNaN(Date.parse(rawDate)) ? rawDate : undefined;
if (catalog) {
  if (!dataDate)
    error(`catalog.json needs "updated": the data date of this edition as YYYY-MM-DD${rawDate ? `, not ${quote(String(rawDate))}` : ''}.`, 'catalog.json');
  else if (dataDate > new Date().toISOString().slice(0, 10))
    warn(`The data date in catalog.json, ${dataDate}, is in the future.`, 'catalog.json');
}
const usDate = iso => { const [y, m, d] = iso.split('-').map(Number); return `${m}/${d}/${y}`; };

// ---------------------------------------------------------------- counts quoted in the documents
const stats = {rows: data.length, sources: used('source').size, places: used('geo').size, indicators: used('indicator').size};
const docLines = name => read(name).split('\n');
if (!structureOK) warn('Counts in README.md and Source_Reuse_Review.md were not checked, because observations.csv could not be read in full. Fix the errors above first.');
else {

  const readme = docLines('README.md');
  const summaryAt = readme.findIndex(l => /\*\*\w+ observations from \w+ survey projects/.test(l));
  if (summaryAt < 0) warn('README.md no longer has the sentence "**N observations from N survey projects, covering N countries and areas and N indicators**", so its counts were not checked.', 'README.md');
  else {
    const m = readme[summaryAt].match(/\*\*(\w+) observations from (\w+) survey projects, covering (\w+) countries and areas and (\w+) indicators\*\*/);
    if (!m) warn('README.md summary sentence has an unexpected form, so its counts were not checked.', 'README.md', summaryAt + 1);
    else [['rows', 'observations'], ['sources', 'survey projects'], ['places', 'countries and areas'], ['indicators', 'indicators']].forEach(([k, label], n) => {
      if (toNumber(m[n + 1]) !== stats[k]) error(`README.md says "${m[n + 1]} ${label}"; observations.csv has ${stats[k]}.`, 'README.md', summaryAt + 1);
    });
  }
  const tableSources = new Set();
  readme.forEach((l, n) => {
    const m = l.match(/^\|(.*)\|\s*(\d+)\s*\|\s*$/);
    if (!m) return;
    const codes = [...m[1].matchAll(/`(\w+)`/g)].map(x => x[1]).filter(c => sourcesOf.has(c) || catalog?.indicators?.[c]);
    if (!codes.length) return;
    const sources = new Set(codes.map(c => [...(sourcesOf.get(c) ?? [])][0]).filter(Boolean));
    if (sources.size !== 1) { warn(`Cannot tell which survey this README.md table row describes (indicators ${codes.join(', ')}).`, 'README.md', n + 1); return; }
    const [source] = sources;
    tableSources.add(source);
    const expected = [...sourcesOf].filter(([, s]) => s.has(source)).map(([i]) => i);
    const missing = expected.filter(i => !codes.includes(i)), extra = codes.filter(i => !expected.includes(i));
    if (missing.length || extra.length) error(`README.md survey table row for ${source} lists indicators ${codes.join(', ')}; observations.csv has ${expected.join(', ')}.`, 'README.md', n + 1);
    const rowCount = count(data, r => r.source === source);
    if (Number(m[2]) !== rowCount) error(`README.md survey table gives ${m[2]} rows for ${source}; observations.csv has ${rowCount}.`, 'README.md', n + 1);
  });
  for (const s of used('source')) if (summaryAt >= 0 && !tableSources.has(s)) error(`README.md survey table has no row for ${s}.`, 'README.md');

  const review = docLines('Source_Reuse_Review.md');
  const reviewRows = [], reviewed = new Set();
  let total = null, intro = null, asOf = null;
  review.forEach((l, n) => {
    const row = l.match(/^\| ([^|*]+?) \| (\d+) \| (\d+) \|/);
    if (row) reviewRows.push({name: row[1], master: Number(row[2]), pub: Number(row[3]), line: n + 1});
    const t = l.match(/^\| \*\*Total\*\* \| \*\*(\d+)\*\* \| \*\*(\d+)\*\* \| \*\*(\d+) held/);
    if (t) total = {master: Number(t[1]), pub: Number(t[2]), held: Number(t[3]), line: n + 1};
    const i = l.match(/The research master contains (\d+) observations from (\w+) projects\. This release includes (\d+)\./);
    if (i) intro = {master: Number(i[1]), projects: toNumber(i[2]), pub: Number(i[3]), line: n + 1};
    const d = l.match(/as of (\d{1,2}\/\d{1,2}\/\d{4})/);
    if (d) asOf = {date: d[1], line: n + 1};
  });
  for (const {name, master, pub, line} of reviewRows) {
    const source = REVIEW_NAMES[name];
    if (!source) { error(`Source_Reuse_Review.md table row ${quote(name)} matches no survey. Add the name to REVIEW_NAMES in validate.mjs.`, 'Source_Reuse_Review.md', line); continue; }
    reviewed.add(source);
    const rowCount = count(data, r => r.source === source);
    if (pub !== rowCount) error(`Source_Reuse_Review.md gives ${pub} public rows for ${name}; observations.csv has ${rowCount}.`, 'Source_Reuse_Review.md', line);
    if (master < pub) error(`Source_Reuse_Review.md gives ${name} fewer master rows (${master}) than public rows (${pub}).`, 'Source_Reuse_Review.md', line);
  }
  for (const s of used('source')) if (reviewRows.length && !reviewed.has(s)) error(`Source_Reuse_Review.md table has no row for survey ${s}. Review the source's notice before publishing it.`, 'Source_Reuse_Review.md');
  if (total) {
    const master = reviewRows.reduce((n, r) => n + r.master, 0);
    if (total.pub !== stats.rows) error(`Source_Reuse_Review.md total gives ${total.pub} public rows; observations.csv has ${stats.rows}.`, 'Source_Reuse_Review.md', total.line);
    if (total.master !== master) error(`Source_Reuse_Review.md total gives ${total.master} master rows; its table rows add up to ${master}.`, 'Source_Reuse_Review.md', total.line);
    if (total.held !== total.master - total.pub) error(`Source_Reuse_Review.md says ${total.held} held; its totals differ by ${total.master - total.pub}.`, 'Source_Reuse_Review.md', total.line);
  } else if (reviewRows.length) warn('Source_Reuse_Review.md has no **Total** row in the expected form, so its totals were not checked.', 'Source_Reuse_Review.md');
  if (intro && total) {
    if (intro.master !== total.master) error(`Source_Reuse_Review.md introduction gives ${intro.master} master observations; the table total is ${total.master}.`, 'Source_Reuse_Review.md', intro.line);
    if (intro.pub !== stats.rows) error(`Source_Reuse_Review.md introduction says this release includes ${intro.pub}; observations.csv has ${stats.rows}.`, 'Source_Reuse_Review.md', intro.line);
    if (intro.projects !== reviewRows.length) error(`Source_Reuse_Review.md introduction counts ${intro.projects < 0 ? 'an unreadable number of' : intro.projects} projects; its table has ${reviewRows.length}.`, 'Source_Reuse_Review.md', intro.line);
  }
  if (asOf && dataDate && asOf.date !== usDate(dataDate))
    warn(`Source_Reuse_Review.md records the notices as reviewed as of ${asOf.date}, but the data date is ${usDate(dataDate)}. Recheck the notices for new or changed material, then update that date.`, 'Source_Reuse_Review.md', asOf.line);
}

// ---------------------------------------------------------------- changes since a git ref
let changes = null;
const refName = /^[0-9a-f]{40}$/.test(compareRef ?? '') ? compareRef.slice(0, 7) : compareRef;
if (compareRef) {
  let ok = true;
  try { git('cat-file', '-e', compareRef + '^{commit}'); } catch { ok = false; }
  if (!ok) warn(`Cannot find git ref ${compareRef}, so changes were not summarized.`);
  else {
    let baseText = '';
    try { baseText = git('show', `${compareRef}:observations.csv`); } catch {}
    let baseDate;
    try { baseDate = JSON.parse(git('show', `${compareRef}:catalog.json`)).updated; } catch {}
    const base = baseText ? readTable(baseText).rows.map(x => x.r) : [];
    const before = new Map(base.map(r => [keyOf(r), r])), after = new Map(data.map(r => [keyOf(r), r]));
    const added = data.filter(r => !before.has(keyOf(r)));
    const removed = base.filter(r => !after.has(keyOf(r)));
    const changed = data.filter(r => before.has(keyOf(r))).map(r => {
      const old = before.get(keyOf(r));
      return {r, old, fields: COLUMNS.filter(c => old[c] !== r[c])};
    }).filter(x => x.fields.length);
    changes = {base, added, removed, changed, baseDate};
    const valueChanges = changed.filter(x => x.fields.includes('value'));
    if (valueChanges.length) warn(`${valueChanges.length} published estimate(s) changed value since ${refName}. Confirm that each is an intended correction; they are listed in the summary.`, 'observations.csv');
    // A change under a data date that already has a release would never be published as one.
    let released = false;
    try { git('rev-parse', '-q', '--verify', `refs/tags/data-${dataDate}`); released = true; } catch {}
    if ((added.length || removed.length || changed.length) && dataDate && baseDate === dataDate && released)
      warn(`observations.csv changed, but release data-${dataDate} is already published for this data date. Set "updated" in catalog.json to the date of this edition to publish it as a new data release.`, 'catalog.json');
    if (dataDate && baseDate && dataDate < baseDate) warn(`The data date in catalog.json moved back from ${baseDate} to ${dataDate}.`, 'catalog.json');
  }
}

// ---------------------------------------------------------------- report
const sourceOrder = [...new Set([...Object.keys(catalog?.sources ?? {}), ...used('source'), ...(changes?.base ?? []).map(r => r.source)])];
const where = ({file, line}) => file ? `${file}${line ? ':' + line : ''}: ` : '';
const md = [];
if (!notesOnly) {
  md.push(`### Data check: ${errors.length ? `❌ ${errors.length} error${errors.length > 1 ? 's' : ''}` : '✅ passed'}${warnings.length ? `, ⚠️ ${warnings.length} warning${warnings.length > 1 ? 's' : ''}` : ''}`, '');
  if (errors.length) md.push('**Errors**', '', ...errors.map(e => `- ${where(e)}${e.message}`), '');
  if (warnings.length) md.push('**Warnings**', '', ...warnings.map(w => `- ${where(w)}${w.message}`), '');
}
md.push(`**observations.csv**: ${stats.rows} observations · ${stats.sources} surveys · ${stats.places} countries and areas · ${stats.indicators} indicators${dataDate ? ` · data date ${dataDate}` : ''}`, '');
if (changes) {
  const {base, added, removed, changed, baseDate} = changes;
  md.push(`#### Changes since \`${refName}\`${baseDate && baseDate !== dataDate ? ` (data date ${baseDate} → ${dataDate})` : ''}`, '');
  if (!added.length && !removed.length && !changed.length) md.push('No changes to observations.csv.', '');
  else {
    md.push('| Survey | Rows before | Rows after | Added | Removed | Changed |', '|---|---:|---:|---:|---:|---:|');
    for (const s of sourceOrder) {
      const cells = [count(base, r => r.source === s), count(data, r => r.source === s), count(added, r => r.source === s),
        count(removed, r => r.source === s), count(changed, x => x.r.source === s)];
      if (cells.some(Boolean) && (cells[2] || cells[3] || cells[4])) md.push(`| ${s} | ${cells.join(' | ')} |`);
    }
    md.push('');
    const list = (title, items, line) => {
      if (!items.length) return;
      md.push(`**${title}** (${items.length})`, '', ...items.slice(0, 100).map(line));
      if (items.length > 100) md.push(`- … and ${items.length - 100} more`);
      md.push('');
    };
    list('Changed estimates', changed.filter(x => x.fields.includes('value')), x => `- ${keyOf(x.r)}: ${x.old.value} → ${x.r.value}`);
    list('Other changed fields', changed.filter(x => !x.fields.includes('value')), x => `- ${keyOf(x.r)}: ${x.fields.join(', ')}`);
    list('Added', added, r => `- ${keyOf(r)}: ${r.value}`);
    list('Removed', removed, r => `- ${keyOf(r)}: ${r.value}`);
  }
}
const report = md.join('\n') + '\n';

if (process.env.GITHUB_ACTIONS && !notesOnly) {
  const escape = s => s.replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
  const annotate = (kind, {message, file, line}) =>
    console.log(`::${kind}${file ? ` file=${file}${line ? `,line=${line}` : ''}` : ''}::${escape(message)}`);
  errors.forEach(e => annotate('error', e));
  warnings.forEach(w => annotate('warning', w));
}
console.log(report);
if (markdownPath) appendFileSync(markdownPath, report);
process.exitCode = errors.length ? 1 : 0;
