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

// Render the real initial view for HTML viewers that disable JavaScript.
const elements = new Map();
const context = {
  data, tr: zh => zh, language: () => 'zh-CN',
  document: {
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, {});
      return elements.get(selector);
    },
    addEventListener() {}
  },
  window: {addEventListener() {}}
};
const start = 'startTracker({...data.geography, rows: parseCSV(data.csv)}, data.catalog, data.notes);';
runInNewContext([parser, app, start].join('\n'), context);

function downloadHref(filename, mime) {
  const document = read(filename);
  const content = Buffer.from(document).toString('base64');
  return `download="${filename}" href="data:${mime};charset=utf-8;base64,${content}"`;
}
function inlineScript(js) {
  return '<script>' + js.replace(/<\/script/gi, '<\\/script') + '</script>';
}
const scripts = [
  read('language.js'), parser, app,
  'const data = JSON.parse(document.querySelector("#atlas-data").textContent);',
  'document.querySelector(".download").href = URL.createObjectURL(new Blob([data.csv], {type:"text/csv;charset=utf-8"}));',
  start
].join('\n');
// Generated links within the source catalog keep working when this file is opened offline.
const bundledScripts = scripts.replaceAll('href=\\"Source_Reuse_Review.md\\"', () =>
  downloadHref('Source_Reuse_Review.md','text/plain').replaceAll('"','\\"'));
const embedded = JSON.stringify(data).replaceAll('<', '\\u003c');
const html = read('index.html').replace(/<noscript>[\s\S]*?<\/noscript>/, '')
  .replace('<link rel="stylesheet" href="style.css">', () => '<style>'+read('style.css')+'</style>')
  .replace('href="observations.csv" download', 'download="observations.csv"')
  .replace('href="Source_Reuse_Review.md"', () => downloadHref('Source_Reuse_Review.md','text/plain'))
  .replace('href="README.md"', () => downloadHref('README.md','text/plain'))
  .replace('<p id="scope"></p>', () => '<p id="scope">'+elements.get('#scope').textContent+'</p>')
  .replace('<div class="stamp"></div>', () => '<div class="stamp">'+elements.get('.stamp').textContent+'</div>')
  .replace('<span>非商业研究版</span>', () => '<span>'+elements.get('.footer span:last-child').textContent+'</span>')
  .replace('aria-label="视图"></nav>', () => 'aria-label="视图">'+elements.get('#tabs').innerHTML+'</nav>')
  .replace('正在载入公开数据…</main>', () => elements.get('#work').innerHTML+'</main>')
  .replace(/<script src="language\.js">[\s\S]*?<\/body>/, () =>
    '<script type="application/json" id="atlas-data">'+embedded+'</script>'+inlineScript(bundledScripts)+'</body>');
writeFileSync(new URL('standalone.html', import.meta.url), html);
