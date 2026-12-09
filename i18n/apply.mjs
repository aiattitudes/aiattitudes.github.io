// Writes checked translations back into the site's files, then exports i18n/strings.json again.
// Usage: node i18n/apply.mjs output.json [more.json ...] [--dry-run]
// After it: node validate.mjs && node build.mjs, then look at git diff before committing.
import fs from 'node:fs';
import {collect, version, applyChanges, write, ROOT} from './lib.mjs';
import {validate, loadOutputs, loadStrings} from './check.mjs';
import {exportStrings} from './export.mjs';

const args = process.argv.slice(2), dry = args.includes('--dry-run'), files = args.filter(a => a !== '--dry-run');
if (!files.length) { console.error('Usage: node i18n/apply.mjs output.json [more.json ...] [--dry-run]'); process.exit(2); }
const fail = msg => { console.error(msg); process.exit(1); };

const outputs = loadOutputs(files);
for (const o of outputs) if (o.error) fail(`${o.name}: not valid JSON: ${o.error}`);
const strings = loadStrings();
const {errors, warnings, changes} = validate(strings, outputs);
for (const w of warnings) console.log(`warning  ${w}`);
if (errors.length) fail(errors.map(e => `ERROR    ${e}`).join('\n') + '\nNothing was written. Run node i18n/check.mjs for the same report.');

// The site must still hold the texts that strings.json lists, or the output was made for other texts.
const items = collect(strings.items);
if (version(items) !== strings.strings_version)
  fail('The site\'s texts have changed since i18n/strings.json was exported. Nothing was written.\n' +
    'Run node i18n/export.mjs, then have the work redone (or checked) against the new strings.json.');
const byId = new Map(items.map(i => [i.id, i]));

if (!changes.length) { console.log('Nothing to change: every text in the output is already on the site.'); process.exit(0); }
console.log(`${changes.length} texts to change:\n`);
for (const c of changes) {
  const item = byId.get(c.id);
  console.log(`${c.id}  (${item.where})`);
  for (const f of ['zh', 'en', 'en_one']) if (f in c) console.log(`  ${f.padEnd(6)} ${item[f]}\n      → ${c[f]}`);
  if (c.why) console.log(`  why    ${c.why}`);
}
if (dry) { console.log('\n--dry-run: nothing was written.'); process.exit(0); }

const changed = applyChanges(changes.map(c => ({item: byId.get(c.id), ...c})));

// Export again, telling it which ids the changed texts had, so that every id stays the same.
const wanted = new Map(changes.map(c => [c.id, c]));
const previous = strings.items.map(i => wanted.has(i.id) ? {...i, ...wanted.get(i.id)} : i);
const fresh = exportStrings(previous), now = new Map(fresh.items.map(i => [i.id, i]));
const wrong = changes.filter(c => ['zh', 'en', 'en_one'].some(f => f in c && now.get(c.id)?.[f] !== c[f]));
if (wrong.length) fail(`These texts did not come back as written: ${wrong.map(c => c.id).join(', ')}.\n` +
  'Undo with git checkout -- . and report the problem with i18n/lib.mjs.');

// Keep the agents' glossaries, so that the next agent uses the same terms.
const glossaries = outputs.map(o => o.data.glossary).filter(Boolean);
if (glossaries.length) {
  const file = `${ROOT}/i18n/glossary.json`;
  const old = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {};
  const merged = glossaries.reduce((acc, g) => Array.isArray(g) || Array.isArray(acc) ? [...[acc].flat(), ...[g].flat()] : {...acc, ...g}, old);
  write('i18n/glossary.json', JSON.stringify(merged, null, 2) + '\n');
  changed.push('i18n/glossary.json');
}

const notes = outputs.flatMap(o => [o.data.notes || []].flat());
if (notes.length) console.log('\nNotes from the output, for the maintainer:\n' + notes.map(n => `  - ${n}`).join('\n'));
console.log(`\nWrote ${[...changed, 'i18n/strings.json'].join(', ')}.`);
console.log('Next: node validate.mjs && node build.mjs, then check the pages and git diff before committing.');
