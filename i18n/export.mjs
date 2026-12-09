// Writes i18n/strings.json: every text a reader sees, from the site's current files.
// Texts already in i18n/strings.json keep their ids; new texts get new ones.
// Usage: node i18n/export.mjs
import fs from 'node:fs';
import {collect, publicItem, version, write, ROOT} from './lib.mjs';

export function exportStrings(previous) {
  const items = collect(previous);
  const counts = {};
  for (const item of items) counts[item.group] = (counts[item.group] || 0) + 1;
  const out = {
    about: 'Every text a reader sees on the AI Attitudes Atlas (https://aiattitudes.github.io/). Read i18n/README.md before changing any of it.',
    strings_version: version(items),
    counts,
    items: items.map(publicItem)
  };
  write('i18n/strings.json', JSON.stringify(out, null, 1) + '\n');
  return out;
}
export function lastExport() {
  const file = `${ROOT}/i18n/strings.json`;
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const out = exportStrings(lastExport()?.items || null);
  console.log(`i18n/strings.json: ${out.items.length} texts, version ${out.strings_version}`, out.counts);
}
