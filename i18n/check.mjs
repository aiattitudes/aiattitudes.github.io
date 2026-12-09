// Checks an agent's output against i18n/strings.json before anything is written to the site.
// Usage: node i18n/check.mjs output.json [more.json ...]
// Needs nothing but Node.js: an agent can run it on its own output.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FIELDS = ['zh', 'en', 'en_one'];
const ALLOWED = new Set(['id', ...FIELDS, 'why']);

const tokens = (text, re) => (text.match(re) || []).sort().join(' ');
const count = (text, ch) => text.split(ch).length - 1;
const cjk = /[㐀-鿿豈-﫿]/;

// strings: the parsed strings.json. outputs: [{name, data}]. Returns {errors, warnings, changes}.
export function validate(strings, outputs) {
  const errors = [], warnings = [], changes = [];
  const byId = new Map(strings.items.map(i => [i.id, i])), seen = new Map();
  for (const {name, data} of outputs) {
    const err = (id, msg) => errors.push(`${name}${id ? ` ${id}` : ''}: ${msg}`);
    const warn = (id, msg) => warnings.push(`${name}${id ? ` ${id}` : ''}: ${msg}`);
    if (!data || typeof data !== 'object' || !Array.isArray(data.items)) { err('', 'needs {"strings_version": ..., "items": [...]}'); continue; }
    if (data.strings_version !== strings.strings_version)
      err('', `strings_version is ${JSON.stringify(data.strings_version)}, but i18n/strings.json is ${strings.strings_version}. Redo the work from the current strings.json.`);
    if (data.glossary !== undefined && (typeof data.glossary !== 'object' || data.glossary === null)) err('', 'glossary must be an object or a list');
    if (data.notes !== undefined && typeof data.notes !== 'string' && !Array.isArray(data.notes)) err('', 'notes must be a string or a list of strings');
    for (const key of Object.keys(data)) if (!['strings_version', 'glossary', 'notes', 'items'].includes(key)) warn('', `"${key}" is ignored`);
    for (const out of data.items) {
      const id = out && out.id, item = byId.get(id);
      if (!item) { err(JSON.stringify(id), 'no such id in strings.json'); continue; }
      if (seen.has(id)) { err(id, `also in ${seen.get(id)}; give each id once`); continue; }
      seen.set(id, name);
      for (const key of Object.keys(out)) if (!ALLOWED.has(key)) err(id, `"${key}" is not a field an output may have (id, zh, en, en_one, why)`);
      if ('en_one' in out && !('en_one' in item)) err(id, 'this text has no singular form, so en_one is not allowed');
      const change = {id};
      for (const f of FIELDS) {
        if (!(f in out) || !(f in item)) continue;
        const v = out[f], old = item[f];
        if (typeof v !== 'string' || !v.trim()) { err(id, `${f} must be a non-empty string`); continue; }
        if (v === old) continue;
        if ((item.fixed || []).includes(f)) { err(id, `${f} is fixed and must not change`); continue; }
        if (v !== v.trim()) err(id, `${f} starts or ends with a space`);
        if (/[<>"]/.test(v)) err(id, `${f} contains < > or a straight double quote "; use “ ” or ‘ ’ for quotation marks`);
        if (/[\u0000-\u001f]/.test(v)) err(id, `${f} contains a line break or another control character`);
        if (tokens(v, /\{[^{}]*\}/g) !== tokens(old, /\{[^{}]*\}/g))
          err(id, `${f} must keep exactly these placeholders: ${tokens(old, /\{[^{}]*\}/g) || '(none)'}; found: ${tokens(v, /\{[^{}]*\}/g) || '(none)'}`);
        if (item.group === 'interface') for (const ch of ['{', '}', '[', ']'])
          if (count(v, ch) !== count(old, ch)) err(id, `${f} must have ${count(old, ch)} "${ch}", as now (placeholders, [optional parts] and [[link text]] stay)`);
        for (const must of item.keep || []) if (!v.includes(must)) err(id, `${f} must keep, word for word: ${must}`);
        if (f === 'zh' && /[㐀-鿿][,;:?!()]/.test(v)) warn(id, 'zh has half-width punctuation after a Chinese character; use ，；：？！（）');
        if (f !== 'zh' && cjk.test(v.replace(/\{[^{}]*\}/g, '')) && !cjk.test(old.replace(/\{[^{}]*\}/g, ''))) warn(id, `${f} contains Chinese characters`);
        if (item.limit && item.limit[f === 'zh' ? 'zh' : 'en'] < [...v].length) warn(id, `${f} is ${[...v].length} characters; the navigation has room for about ${item.limit[f === 'zh' ? 'zh' : 'en']}`);
        change[f] = v;
      }
      if (Object.keys(change).length > 1) { if (typeof out.why === 'string') change.why = out.why; changes.push(change); }
    }
  }
  return {errors, warnings, changes};
}

export function loadOutputs(files) {
  return files.map(file => {
    try { return {name: path.basename(file), data: JSON.parse(fs.readFileSync(file, 'utf8'))}; }
    catch (e) { return {name: path.basename(file), data: null, error: e.message}; }
  });
}
export function loadStrings() {
  return JSON.parse(fs.readFileSync(path.join(HERE, 'strings.json'), 'utf8'));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const files = process.argv.slice(2);
  if (!files.length) { console.error('Usage: node i18n/check.mjs output.json [more.json ...]'); process.exit(2); }
  const outputs = loadOutputs(files), broken = outputs.filter(o => o.error);
  for (const o of broken) console.error(`${o.name}: not valid JSON: ${o.error}`);
  if (broken.length) process.exit(1);
  const {errors, warnings, changes} = validate(loadStrings(), outputs);
  for (const w of warnings) console.log(`warning  ${w}`);
  for (const e of errors) console.log(`ERROR    ${e}`);
  console.log(`${changes.length} changed texts, ${errors.length} errors, ${warnings.length} warnings.`);
  if (errors.length) { console.log('Fix the errors and run this check again.'); process.exit(1); }
  console.log('OK: a maintainer can apply this with node i18n/apply.mjs ' + files.join(' '));
}
