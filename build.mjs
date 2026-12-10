// Builds standalone.html: the whole atlas in one file that works offline.
// Styles, scripts and data are inlined, the documents become data links, and the overview page is
// rendered in advance so the file shows the atlas even where JavaScript is off.
import {readFileSync, writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const data = {
  csv: read('observations.csv'),
  geography: JSON.parse(read('geography.json')),
  catalog: JSON.parse(read('catalog.json')),
  notes: JSON.parse(read('details.zh.json'))
};
const parser = read('csv.js');
const app = read('app.js');
const start = 'startTracker({...data.geography, rows: parseCSV(data.csv)}, data.catalog, data.notes);';

// Documents linked from the pages travel inside the file. app.js looks links up in atlasFiles.
const dataLink = (name, mime) => `data:${mime};charset=utf-8;base64,` + Buffer.from(read(name)).toString('base64');
const atlasFiles = {
  'README.md': dataLink('README.md', 'text/markdown'),
  'Source_Reuse_Review.md': dataLink('Source_Reuse_Review.md', 'text/markdown')
};

// Render the overview in English, as a browser would on a first visit.
const elements = new Map();
const document = {
  title: '',
  querySelector(selector) {
    if (!elements.has(selector)) elements.set(selector, {innerHTML: ''});
    return elements.get(selector);
  },
  querySelectorAll: () => [],
  addEventListener() {}
};
runInNewContext([parser, app, start].join('\n'), {
  data, atlasFiles, document, tr: (zh, en) => en, language: () => 'en',
  window: {addEventListener() {}}
});
const rendered = selector => elements.get(selector).innerHTML;

function inlineScript(js) {
  return '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>';
}
const json = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const scripts = [
  read('language.js'), parser,
  'const data = JSON.parse(document.querySelector("#atlas-data").textContent);',
  `const atlasFiles = ${json(atlasFiles)};`,
  `const atlasDocs = ${json({'README.md': read('README.md'), 'Source_Reuse_Review.md': read('Source_Reuse_Review.md')})};`,
  'atlasFiles["observations.csv"] = URL.createObjectURL(new Blob([data.csv], {type: "text/csv;charset=utf-8"}));',
  app, start
].join('\n');

const replaceOnce = (html, pattern, replacement) => {
  if (!pattern.test(html)) throw new Error(`build.mjs: index.html no longer contains ${pattern}`);
  return html.replace(pattern, typeof replacement === 'function' ? replacement : () => replacement);
};
// Fills an element of index.html with what app.js drew in it.
const fill = (html, tag, id) => replaceOnce(html, new RegExp(`(<${tag} id="${id}"[^>]*>)[\\s\\S]*?(</${tag}>)`),
  (match, open, close) => open + rendered('#' + id) + close);
let html = read('index.html');
html = replaceOnce(html, /<noscript>[\s\S]*?<\/noscript>\n?/, '');
html = replaceOnce(html, /<link rel="stylesheet" href="style\.css">/, '<style>\n' + read('style.css') + '</style>');
html = replaceOnce(html, /<title>[^<]*<\/title>/, `<title>${document.title}</title>`);
html = fill(html, 'nav', 'nav');
html = fill(html, 'main', 'work');
html = fill(html, 'footer', 'footer');
html = replaceOnce(html, /<script src="language\.js">[\s\S]*?(<\/body>)/,
  '<script type="application/json" id="atlas-data">' + json(data) + '</script>\n' + inlineScript(scripts) + '\n</body>');
writeFileSync(new URL('standalone.html', import.meta.url), html);
