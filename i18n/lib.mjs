// Shared by export.mjs and apply.mjs: finds every text a reader sees, gives it an id,
// and knows where to write a changed text back. check.mjs does not use it.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
export const write = (f, text) => fs.writeFileSync(path.join(ROOT, f), text);

// ---------------------------------------------------------------- JavaScript strings
// Reads the string literal that starts at src[i] into parts: {t: text} and {e: expression}.
function readLiteral(src, i) {
  const q = src[i], parts = [];
  let j = i + 1, text = '';
  while (j < src.length) {
    const c = src[j];
    if (c === '\\') { text += src[j + 1]; j += 2; continue; }
    if (c === q) { parts.push({t: text}); return {end: j + 1, parts}; }
    if (q === '`' && c === '$' && src[j + 1] === '{') {
      parts.push({t: text}); text = '';
      let depth = 1, k = j + 2;
      while (depth) {
        const d = src[k];
        if (d === "'" || d === '"' || d === '`') { k = readLiteral(src, k).end; continue; }
        if (d === '{') depth++; else if (d === '}') depth--;
        k++;
      }
      parts.push({e: src.slice(j + 2, k - 1).trim()}); j = k; continue;
    }
    text += c; j++;
  }
  throw new Error(`Unterminated string at offset ${i}`);
}
// One argument of a call: a literal, or an expression up to the next comma or closing bracket.
function readArg(src, i) {
  while (/\s/.test(src[i])) i++;
  const start = i;
  let depth = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "'" || c === '"' || c === '`') { i = readLiteral(src, i).end; continue; }
    if ('([{'.includes(c)) depth++;
    else if (')]}'.includes(c)) { if (!depth) break; depth--; }
    else if (c === ',' && !depth) break;
    i++;
  }
  let end = i;
  while (/\s/.test(src[end - 1])) end--;
  return {raw: src.slice(start, end), start, end, next: i};
}
// Every tr(zh, en) call in a file.
function findCalls(src) {
  const calls = [], re = /\btr\(/g;
  let m;
  while ((m = re.exec(src))) {
    if (/const\s+$/.test(src.slice(m.index - 10, m.index))) continue;
    const zh = readArg(src, m.index + 3);
    if (src[zh.next] !== ',') continue;
    const en = readArg(src, zh.next + 1);
    calls.push({line: src.slice(0, m.index).split('\n').length, zh, en});
  }
  return calls;
}
// A literal as parts; `${x ? `…` : ''}` becomes {cond: 'x', inner: parts}.
function literalModel(raw) {
  const lit = readLiteral(raw, 0);
  if (lit.end !== raw.length) return null;
  return lit.parts.map(p => {
    if ('t' in p) return p;
    const m = p.e.match(/^([\w.]+) \? (`[\s\S]*`|'[^']*') : ''$/);
    return m ? {cond: m[1], inner: literalModel(m[2])} : p;
  });
}
// An argument: a literal, or `n === 1 ? 'one' : 'other'`.
function argModel(raw) {
  if (/^['"`]/.test(raw)) {
    const parts = literalModel(raw);
    if (parts) return {parts};
  }
  const m = raw.match(/^([\w.]+ === 1) \? ('[^']*'|`[^`]*`) : ('[^']*'|`[^`]*`)$/);
  if (m) {
    const one = literalModel(m[2]), other = literalModel(m[3]);
    if (one && other) return {test: m[1], one, parts: other};
  }
  return null;
}

// ---------------------------------------------------------------- placeholders
// The name a reader sees for each expression that the code fills in.
const NAMES = {
  'year': '年份', 'n': '数', 'prevYear': '上一年份', 'placeName(g)': '地区名', 'sourceKeys.length': '调查数',
  'placeCodes.length': '地区数', 'list.length': '地区数', 'y': '年', 'm': '月', 'd': '日', 'up': '上升地区数',
  'down': '下降地区数', 'flat': '持平地区数', 'standing': '排名说明', 'rows.length': '数据条数', 'r.year': '年份',
  'q.text': '问题', 'placeName(top.geo)': '最高地区', 'placeName(bottom.geo)': '最低地区', 'pct(top.value)': '最高值',
  'pct(bottom.value)': '最低值', 'pct(last.value)': '数值', 'nSurveys(coverage.get(g))': 'N 项调查',
  'nQuestions(keys.length)': 'N 个问题', 'latest': '最新年份', 'indicatorKeys.length': '问题数',
  'diffs.length': '地区数', 'dateText()': '数据日期', 'AUTHOR': '作者姓名', 'contactLink': '邮箱地址', 'rank': '名次', 'ordinal(rank)': '名次', 'month': '月份',
  'reviewLink': '来源审核记录链接', 'names': '地区名单', 'value': '数值', 'topText': '最高部分', 'bottomText': '最低部分',
  'pct(ends.hi)': '数值', 'geos.length': '所选地区数', 'nQuestions(full.length)': 'N 个问题', 'nQuestions(list.length)': 'N 个问题'
};
// Names that differ inside one function: there `year` is the earlier year of a comparison.
const LOCAL_NAMES = {deltaText: {year: '上一年份'}, compareGroups: {n: '有结果的地区数'}};
function partsToText(parts, names, conds, where, local = {}) {
  return parts.map(p => {
    if ('t' in p) return p.t;
    if (p.cond) { conds.push(p.cond); return `[${partsToText(p.inner, names, [], where, local)}]`; }
    const name = local[p.e] || NAMES[p.e];
    if (!name) throw new Error(`${where}: add a name for \${${p.e}} to NAMES in i18n/lib.mjs`);
    if (names.has(name) && names.get(name) !== p.e) throw new Error(`${where}: two expressions share the name {${name}}`);
    names.set(name, p.e);
    return `{${name}}`;
  }).join('');
}
// Text back to parts, using the expressions that the original call used for each name.
function textToParts(text, names, conds) {
  const parts = [];
  let buf = '', i = 0, ci = 0;
  const flush = () => { if (buf) parts.push({t: buf}); buf = ''; };
  while (i < text.length) {
    const c = text[i];
    if (c === '{') {
      const j = text.indexOf('}', i), name = text.slice(i + 1, j);
      if (!names.has(name)) throw new Error(`Unknown placeholder {${name}}`);
      flush(); parts.push({e: names.get(name)}); i = j + 1; continue;
    }
    if (c === '[' && conds.length) {
      const j = text.indexOf(']', i);
      flush(); parts.push({cond: conds[ci++], inner: textToParts(text.slice(i + 1, j), names, [])}); i = j + 1; continue;
    }
    buf += c; i++;
  }
  flush();
  return parts;
}
function partsToCode(parts) {
  if (parts.every(p => 't' in p)) return `'${parts.map(p => p.t).join('').replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  return '`' + parts.map(p => 't' in p ? p.t.replace(/\\/g, '\\\\').replace(/`/g, '\\`').replace(/\$\{/g, '\\${')
    : p.cond ? '${' + p.cond + ' ? ' + partsToCode(p.inner) + " : ''}" : '${' + p.e + '}').join('') + '`';
}

// ---------------------------------------------------------------- where texts appear
const PLACE = {
  deltaText: '问题页 · 排名的悬停提示', dateText: '数据日期（多处）', valueLegend: '地图图例', coverageLegend: '地图图例',
  coverageMap: '地图', searchBox: '搜索框', sourceDetail: '“样本与出处”展开内容', featureCard: '首页 · 重点问题卡片',
  readingCard: '首页 · 阅读提示卡片', viewHome: '首页', rankRows: '问题页 · 排名', viewTopic: '问题页',
  viewPlaces: '国家和地区列表页', metricCard: '国家/地区页 · 结果卡片', viewPlace: '国家/地区页', compareRow: '比较页',
  viewCompare: '比较页', sourceCard: '方法与数据页 · 来源卡片', viewAbout: '方法与数据页', renderNav: '顶部导航',
  aboutLabel: '方法与数据页 · 子栏目', aboutMethods: '方法与数据页 · 方法',
  aboutSources: '方法与数据页 · 来源与许可', aboutData: '方法与数据页 · 下载与引用', aboutProject: '方法与数据页 · 关于本站',
  renderFooter: '页脚', pageTitle: '浏览器标签页标题', showResults: '搜索框',
  endText: '首页卡片与问题页 · 最高最低', rangeText: '首页 · 重点问题卡片', tiesNote: '首页 · 重点问题卡片（并列超过三地时）',
  compareGroups: '比较页 · 分组', trendValues: '国家/地区页 · 历年结果', trendTable: '比较页 · 历年变化数据表',
  nPlaces: '通用（多处）', nSurveys: '通用（多处）', nQuestions: '通用（多处）', yearLabel: '通用（多处）'
};
function functionAt(src, line) {
  const lines = src.split('\n').slice(0, line);
  for (let i = lines.length - 1; i >= 0; i--) {
    const m = lines[i].match(/^(?:function (\w+)|const (\w+) =)/);
    if (m) return m[1] || m[2];
  }
  return '';
}
function placeOf(file, src, line) {
  if (file === 'language.js') return '页头 / 浏览器标题';
  if (file === 'load.js') return '数据加载失败时';
  return PLACE[functionAt(src, line)] || '通用';
}
function shownTo(src, arg) {
  const before = src.slice(Math.max(0, arg.start - 40), arg.start), line = src.slice(src.lastIndexOf('\n', arg.start) + 1, arg.start);
  if (/aria-label="\$\{(esc\()?tr\($/.test(before) || /label: tr\($/.test(before)) return '读屏软件（页面上不显示）';
  if (/const title = .*tr\($/.test(line) || /title/.test(line) && /: tr\($/.test(before)) return '鼠标悬停提示';
  if (/^\s*const label = tr\($/.test(line)) return '读屏软件（页面上不显示）';
  return '页面';
}
const NOTES = [
  [e => e.where.includes('排名的悬停提示'), '{数} 是变化的百分点数'],
  [e => e.zh.includes('{上升地区数}'), '方括号里的部分只在有持平地区时显示'],
  [e => e.en.includes('{名次} highest'), '英文的 {名次} 是序数，如 3rd'],
  [e => e.zh.includes('{排名说明}'), '{排名说明} 是“在 {地区数} 个国家和地区中排第 {名次}”或“此题仅在本地调查”'],
  [e => e.zh.includes('{N 项调查}'), '{N 项调查}、{N 个问题} 是“{数} 项调查”“{数} 个问题”两条'],
  [e => e.zh.includes('会议发布'), 'OECD 数据的年份标签'],
  [e => e.zh.includes('{来源审核记录链接}'), '{来源审核记录链接} 处显示一个链接，链接文字是“来源审核记录”那一条'],
  [e => !!e.en_one, '只有一个时英文用 en_one 的单数形式']
];

// ---------------------------------------------------------------- collecting
const JS_FILES = ['language.js', 'app.js', 'load.js'];
function interfaceTexts() {
  // One item per Chinese and English pair: a text used in several places is translated once.
  // Where one of those places counts (n === 1 ? ... : ...), the item also has en_one.
  const items = new Map(), add = (zh, en, extra, occ) => {
    const key = `${zh}\u0000${en}`;
    if (!items.has(key)) items.set(key, {group: 'interface', where: [], shown_to: extra.shown_to || '页面', zh, en, occ: []});
    const item = items.get(key);
    if (extra.en_one) {
      if (item.en_one && item.en_one !== extra.en_one) throw new Error(`${zh}: two different singular forms`);
      item.en_one = extra.en_one;
    }
    if (!item.where.includes(extra.where)) item.where.push(extra.where);
    item.occ.push(occ);
  };
  for (const file of JS_FILES) {
    const src = read(file);
    for (const call of findCalls(src)) {
      if (call.zh.raw === 'zh') continue;
      const where = `${file}:${call.line}`, zh = argModel(call.zh.raw), en = argModel(call.en.raw);
      if (!zh || !en || zh.test) throw new Error(`${where}: i18n/lib.mjs cannot read this tr() call`);
      const zhNames = new Map(), enNames = new Map(), zhConds = [], enConds = [], local = LOCAL_NAMES[functionAt(src, call.line)];
      const zhText = partsToText(zh.parts, zhNames, zhConds, where, local), enText = partsToText(en.parts, enNames, enConds, where, local);
      const enOne = en.test ? partsToText(en.one, enNames, [], where, local) : null;
      add(zhText, enText, {where: placeOf(file, src, call.line), shown_to: shownTo(src, call.zh), en_one: enOne},
        {kind: 'tr', file, zh: call.zh, en: call.en, zhNames, enNames, zhConds, enConds, test: en.test});
    }
  }
  // Labels that app.js keeps in lists rather than in tr() calls.
  const app = read('app.js');
  for (const [fn, where, re] of [['renderNav', '顶部导航', /^ *\['\w+', .*, ('[^'\\]*'), ('[^'\\]*')\],?$/dgm],
                                  ['viewTopic', '问题页 · 右侧要点', /\[ends\.(?:top|bottom), ('[^'\\]*'), ('[^'\\]*')\]/dg]]) {
    const start = app.indexOf(`function ${fn}(`), end = app.indexOf('\n}\n', start);
    for (const m of app.slice(start, end).matchAll(re)) {
      const [zs, ze] = m.indices[1], [es, ee] = m.indices[2];
      add(m[1].slice(1, -1), m[2].slice(1, -1), {where},
        {kind: 'pair', file: 'app.js', zh: {start: start + zs, end: start + ze}, en: {start: start + es, end: start + ee}});
    }
  }
  const html = read('index.html');
  const sw = html.match(/(<div class="lang-switch" role="group" aria-label=")([^"]*) \/ ([^"]*)(">)/);
  add(sw[2], sw[3], {where: '页头 · 语言切换', shown_to: '读屏软件（页面上不显示）'}, {kind: 'langSwitch'});
  // English first, as the site opens in English.
  const ns = html.match(/<div class="frame noscript">([^<]*)<a href="standalone.html">([^<]*)<\/a>([^<]*?) · ([^<]*)<a href="standalone.html">([^<]*)<\/a>([^<]*)<\/div>/);
  add(`${ns[4]}[[${ns[5]}]]${ns[6]}`, `${ns[1]}[[${ns[2]}]]${ns[3]}`, {where: '浏览器关闭 JavaScript 时'}, {kind: 'noscript'});
  return [...items.values()].map(item => {
    item.where = item.where.join('；');
    const notes = NOTES.filter(([test]) => test(item)).map(([, note]) => note);
    if (item.occ.some(o => o.kind === 'noscript')) notes.push('[[ ]] 里是链接文字');
    if (item.where === '页头 · 语言切换') notes.push('中英两种界面都读这一句，网站上写成“中文 / English”');
    if (notes.length) item.note = notes.join('；');
    if (item.where === '顶部导航') item.limit = {zh: 6, en: 16};
    return item;
  });
}
function readCsv(text) {
  const rows = [];
  let row = [], f = '', q = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += ch; }
    else if (ch === '"') q = true;
    else if (ch === ',') { row.push(f); f = ''; }
    else if (ch === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (ch !== '\r') f += ch;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}
// What makes two exports' items the same text, for keeping its id.
export function identity(item) {
  if (item.group === 'interface' || item.group === 'theme') return `${item.group}:${item.zh}\u0000${item.en}`;
  if (item.group === 'question' || item.group === 'definition') return `${item.group}:${item.key}`;
  if (item.group === 'survey') return `survey:${item.key}:${item.id.slice(-1)}`;
  if (item.group === 'detail') return `detail:${item.en}`;
  return `${item.group}:${item.id}`;
}
// Ids are first given by position. With the items of the last export, each text keeps the id it had;
// a new text gets the next free number, so ids never move when code or data are rearranged.
function keepIds(items, previous) {
  const old = new Map(previous.map(p => [identity(p), p.id])), next = {}, base = new Map();
  for (const p of previous) {
    const m = p.id.match(/^([UTQSD])(\d+)/);
    if (m) next[m[1]] = Math.max(next[m[1]] || 0, +m[2]);
  }
  const width = {U: 3, T: 2, Q: 2, S: 1, D: 3};
  for (const item of items) {
    const id = old.get(identity(item));
    if (id) { item.id = id; continue; }
    const m = item.id.match(/^([UTQSD])\d+([abc]?)$/);
    if (!m) continue;
    const [, prefix, suffix] = m, family = suffix ? `${prefix}:${item.key}` : null;
    let n = family && base.get(family);
    if (!n) { n = (next[prefix] || 0) + 1; next[prefix] = n; if (family) base.set(family, n); }
    item.id = prefix + String(n).padStart(width[prefix], '0') + suffix;
  }
  const seen = new Set();
  for (const item of items) { if (seen.has(item.id)) throw new Error(`Two texts share the id ${item.id}`); seen.add(item.id); }
  return items;
}
const PEW = 'Pew Research Center has published the original content in English but has not reviewed or approved this translation.';
// Every text, each with an id and where it is kept. previous: the items of the last export, if any.
export function collect(previous = null) {
  const ui = interfaceTexts().map((item, i) => ({id: 'U' + String(i + 1).padStart(3, '0'), ...item}));
  const catalog = JSON.parse(read('catalog.json'));
  const out = [...ui];
  const themes = new Map();
  for (const k of Object.keys(catalog.indicators)) if (!themes.has(catalog.indicators[k][0])) themes.set(catalog.indicators[k][0], catalog.en.indicators[k][0]);
  [...themes].forEach(([zh, en], i) => out.push({id: 'T' + String(i + 1).padStart(2, '0'), group: 'theme', where: '主题名：首页分组、题目上方的小标签', zh, en, at: {theme: zh}}));
  Object.keys(catalog.indicators).forEach((k, i) => {
    const n = String(i + 1).padStart(2, '0');
    out.push({id: `Q${n}a`, group: 'question', key: k, where: '题目大标题：卡片、问题页、下拉菜单', note: '页面上的数字是给出这一回答的人所占的比例', zh: catalog.questions[k].zh, en: catalog.questions[k].en, at: {question: k}});
    out.push({id: `Q${n}b`, group: 'definition', key: k, where: '问题页大标题下方的一句说明', note: '说明数字的统计口径：谁被问到、哪些回答算进比例、分母是什么。改写不能改变含义', zh: catalog.indicators[k][2], en: catalog.en.indicators[k][2], at: {definition: k}});
  });
  Object.keys(catalog.sources).forEach((s, i) => {
    const zh = catalog.sources[s], en = catalog.en.sources[s], name = en[0];
    out.push({id: `S${i + 1}a`, group: 'survey', key: s, where: `${name} · 简称：卡片和题目上方的小标签`, zh: zh[0], en: en[0], at: {source: s, zh: 0, en: 0}});
    out.push({id: `S${i + 1}b`, group: 'survey', key: s, where: `${name} · 全称：问题页“来源”、方法与数据页`, zh: zh[1], en: en[1], at: {source: s, zh: 1, en: 1}});
    out.push({id: `S${i + 1}c`, group: 'survey', key: s, where: `${name} · 介绍：方法与数据页的来源卡片`, zh: zh[4], en: en[2], at: {source: s, zh: 4, en: 2},
      ...(s === 'pew' ? {note: '末尾的英文声明是皮尤研究中心要求附上的原文，中英两栏都必须原样保留', keep: [PEW]} : {})});
  });
  const details = JSON.parse(read('details.zh.json'));
  const csv = readCsv(read('observations.csv')), head = csv[0], col = c => head.indexOf(c), use = new Map();
  for (const r of csv.slice(1)) {
    if (r.length < head.length) continue;
    for (const [c, label] of [['period', '调查时间'], ['base', '受访人群'], ['note', '说明']]) {
      const t = r[col(c)];
      if (!t) continue;
      if (!use.has(t)) use.set(t, {kinds: new Set(), rows: 0, surveys: new Set()});
      const u = use.get(t);
      u.kinds.add(label); u.rows++; u.surveys.add(catalog.en.sources[r[col('source')]]?.[0] || r[col('source')]);
    }
  }
  const order = ['受访人群', '调查时间', '说明'];
  Object.entries(details).map(([en, zh]) => {
    const u = use.get(en) || {kinds: new Set(['（未使用）']), rows: 0, surveys: new Set([''])};
    return {en, zh, kinds: [...u.kinds], rows: u.rows, surveys: [...u.surveys]};
  }).sort((a, b) => order.indexOf(a.kinds[0]) - order.indexOf(b.kinds[0]) || a.surveys[0].localeCompare(b.surveys[0]) || a.en.localeCompare(b.en))
    .forEach((r, i) => out.push({id: 'D' + String(i + 1).padStart(3, '0'), group: 'detail', where: `调查细节 · ${r.kinds.join('、')}（${r.surveys.join('、')}，${r.rows} 条数据）`,
      note: '英文是调查报告的原文，属于数据，不改；只改中文', zh: r.zh, en: r.en, fixed: ['en'], at: {detail: r.en}}));
  const geo = JSON.parse(read('geography.json'));
  const used = new Set(csv.slice(1).map(r => r[col('geo')]));
  Object.entries(geo.places).filter(([g]) => used.has(g)).sort((a, b) => a[1][0].localeCompare(b[1][0], 'zh-CN'))
    .forEach(([g, [zh, en]]) => out.push({id: g, group: 'place', where: '国家和地区名称：地图、排名、搜索', zh, en, at: {place: g},
      ...(g === 'TWN' ? {fixed: ['zh', 'en'], note: '“中国台湾 / Taiwan, China”是既定写法（世界银行 WDI），不改'} : {})}));
  for (const item of out) {
    const ph = [...new Set(`${item.zh} ${item.en} ${item.en_one || ''}`.match(/\{[^}]+\}/g) || [])];
    if (ph.length && item.group === 'interface') item.placeholders = ph;
  }
  return previous ? keepIds(out, previous) : out;
}
// What goes into strings.json: no code positions.
export function publicItem(item) {
  const {occ, at, ...rest} = item;
  const order = ['id', 'group', 'key', 'where', 'shown_to', 'note', 'zh', 'en', 'en_one', 'placeholders', 'fixed', 'keep', 'limit'];
  return Object.fromEntries(order.filter(k => rest[k] !== undefined).map(k => [k, rest[k]]));
}
export function version(items) {
  const text = JSON.stringify(items.map(i => [i.id, i.zh, i.en, i.en_one || '']));
  return crypto.createHash('sha256').update(text).digest('hex').slice(0, 12);
}

// ---------------------------------------------------------------- writing back
const escHtml = s => s.replace(/&/g, '&amp;');
// changes: [{item, zh?, en?, en_one?}] for items from collect(). Returns the files it changed.
export function applyChanges(changes) {
  const files = new Map(), get = f => { if (!files.has(f)) files.set(f, read(f)); return files.get(f); };
  const edits = new Map(), edit = (file, start, end, text) => { if (!edits.has(file)) edits.set(file, []); edits.get(file).push({start, end, text}); };
  let catalog = null, details = null;
  const cat = () => catalog ??= JSON.parse(read('catalog.json'));
  const det = () => details ??= JSON.parse(read('details.zh.json'));
  for (const {item, zh = item.zh, en = item.en, en_one = item.en_one} of changes) {
    if (item.group === 'interface') {
      for (const o of item.occ) {
        if (o.kind === 'tr') {
          if (zh !== item.zh) edit(o.file, o.zh.start, o.zh.end, partsToCode(textToParts(zh, o.zhNames, o.zhConds)));
          if (en !== item.en || en_one !== item.en_one) {
            const other = partsToCode(textToParts(en, o.enNames, o.enConds));
            edit(o.file, o.en.start, o.en.end, o.test ? `${o.test} ? ${partsToCode(textToParts(en_one, o.enNames, []))} : ${other}` : other);
          }
          // index.html starts with copies of the English header texts that language.js sets.
          if (o.file === 'language.js' && en !== item.en) {
            const html = get('index.html').split(`>${escHtml(item.en)}<`).join(`>${escHtml(en)}<`).split(`"${escHtml(item.en)}"`).join(`"${escHtml(en)}"`);
            files.set('index.html', html);
          }
        } else if (o.kind === 'pair') {
          edit(o.file, o.zh.start, o.zh.end, partsToCode([{t: zh}]));
          edit(o.file, o.en.start, o.en.end, partsToCode([{t: en}]));
        } else if (o.kind === 'langSwitch') {
          files.set('index.html', get('index.html').replace(/(<div class="lang-switch" role="group" aria-label=")[^"]*(">)/, (_, a, b) => `${a}${escHtml(zh)} / ${escHtml(en)}${b}`));
        } else if (o.kind === 'noscript') {
          const split = t => { const m = t.match(/^([^[]*)\[\[([^\]]*)\]\](.*)$/); return [m[1], m[2], m[3]].map(escHtml); };
          const [a, b, c] = split(zh), [d, e, f] = split(en);
          files.set('index.html', get('index.html').replace(/(<div class="frame noscript">)[\s\S]*?(<\/div>)/,
            (_, open, close) => `${open}${d}<a href="standalone.html">${e}</a>${f} · ${a}<a href="standalone.html">${b}</a>${c}${close}`));
        }
      }
    } else if (item.at.theme) {
      for (const k of Object.keys(cat().indicators)) if (cat().indicators[k][0] === item.zh) { cat().indicators[k][0] = zh; cat().en.indicators[k][0] = en; }
    } else if (item.at.question) {
      cat().questions[item.at.question] = {zh, en};
    } else if (item.at.definition) {
      cat().indicators[item.at.definition][2] = zh; cat().en.indicators[item.at.definition][2] = en;
    } else if (item.at.source) {
      cat().sources[item.at.source][item.at.zh] = zh; cat().en.sources[item.at.source][item.at.en] = en;
    } else if (item.at.detail) {
      det()[item.at.detail] = zh;
    } else if (item.at.place) {
      // geography.json also holds the map, so only the names are replaced, in place.
      const g = item.at.place, old = `"${g}":${JSON.stringify([item.zh, item.en])}`, text = get('geography.json');
      if (text.split(old).length !== 2) throw new Error(`geography.json: cannot find ${old}`);
      files.set('geography.json', text.replace(old, () => `"${g}":${JSON.stringify([zh, en])}`));
    }
  }
  for (const [file, list] of edits) {
    let text = get(file);
    list.sort((a, b) => b.start - a.start);
    list.forEach((e, i) => { if (i && e.end > list[i - 1].start) throw new Error(`${file}: overlapping edits`); });
    for (const e of list) text = text.slice(0, e.start) + e.text + text.slice(e.end);
    files.set(file, text);
  }
  if (catalog) files.set('catalog.json', JSON.stringify(catalog, null, 2) + '\n');
  if (details) files.set('details.zh.json', JSON.stringify(details, null, 2) + '\n');
  for (const [file, text] of files) write(file, text);
  return [...files.keys()];
}
