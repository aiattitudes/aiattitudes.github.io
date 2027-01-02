// AI Attitudes Atlas · 全球 AI 态度图谱
//
// Draws every page of the atlas from the public data. Each page has its own address:
//   #/                              overview
//   #/topic/<indicator>[/<year>]    one question: map, ranking and survey notes
//   #/places                        all countries and areas
//   #/place/<GEO>                   one country or area
//   #/compare/<GEO>,<GEO>,…         up to four places side by side
//   #/about                         methods: how to read the numbers and how the data are compiled
//   #/about/sources | data          credits and terms for each source | downloads, CSV columns, citation
//   #/about/project                 author and contact (the old readme and review addresses open data)
//
// Pages are built as HTML strings, so build.mjs can render the overview without a browser.
// Results are only set side by side within one question and one survey year, and the atlas
// computes no averages across countries or surveys.
function startTracker(atlas, catalog, detailsZh) {
const rows = atlas.rows;
const $ = selector => document.querySelector(selector);
const isEnglish = () => language() === 'en';
// standalone.html supplies the CSV as a data link; the website links to the file.
const fileHref = name => (typeof atlasFiles !== 'undefined' && atlasFiles[name]) || name;
const REPOSITORY = 'https://github.com/aiattitudes/aiattitudes.github.io';
const AUTHOR = 'Zhuowen Li';
const CONTACT = 'zhuowenli.research@gmail.com';
const DEFAULT_COMPARE = ['CHN', 'USA', 'DEU'];
const MAX_COMPARE = 4;

// ---------------------------------------------------------------- data
const unique = list => [...new Set(list)];
function groupBy(list, key) {
  const groups = new Map();
  for (const item of list) {
    const k = key(item);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(item);
  }
  return groups;
}
const byIndicator = groupBy(rows, r => r.indicator);
const byPlace = groupBy(rows, r => r.geo);
const indicatorKeys = Object.keys(catalog.indicators).filter(k => byIndicator.has(k));
const placeCodes = Object.keys(atlas.places).filter(g => byPlace.has(g));
const sourceKeys = Object.keys(catalog.sources).filter(s => rows.some(r => r.source === s));
const featured = (catalog.featured || []).filter(k => byIndicator.has(k));
const coverage = new Map(placeCodes.map(g => [g, unique(byPlace.get(g).map(r => r.source)).length]));
const yearsOf = k => unique(byIndicator.get(k).map(r => r.year)).sort((a, b) => a - b);
const sourceOf = k => byIndicator.get(k)[0].source;
const seriesOf = (g, k) => byPlace.get(g).filter(r => r.indicator === k).sort((a, b) => a.year - b.year);
const waves = new Map();
// The results for one question and year, highest share first.
function wave(k, year) {
  const id = k + ' ' + year;
  if (!waves.has(id)) {
    waves.set(id, byIndicator.get(k).filter(r => r.year === year)
      .sort((a, b) => b.value - a.value || a.geo.localeCompare(b.geo)));
  }
  return waves.get(id);
}
// The latest year that compares two or more places, or else the latest year.
function latestYear(k) {
  const years = yearsOf(k);
  return [...years].reverse().find(y => wave(k, y).length > 1) ?? years.at(-1);
}
const rankIn = (list, r) => 1 + list.filter(x => x.value > r.value).length;
// The highest and lowest results of one wave with every place tied at either end, compared on the
// published values. None for a single result: one place is neither highest nor lowest.
function extremes(list) {
  if (list.length < 2) return null;
  const hi = list[0].value, lo = list.at(-1).value;
  return {hi, lo, same: hi === lo, top: list.filter(r => r.value === hi), bottom: list.filter(r => r.value === lo)};
}
// The survey waves of a question with no result for one place between two of its results. A trend line
// joins two results only when no such wave lies between them.
const wavesBetween = (k, a, b) => yearsOf(k).filter(y => y > a.year && y < b.year);

// ---------------------------------------------------------------- words
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const pct = v => Number(v).toLocaleString('en-US', {maximumFractionDigits: 2}) + '%';
const signed = d => (d > 0 ? '▲' : d < 0 ? '▼' : '') + Math.abs(Math.round(d * 10) / 10).toLocaleString('en-US');
const placeName = g => atlas.places[g]?.[isEnglish() ? 1 : 0] ?? g;
const otherName = g => atlas.places[g]?.[isEnglish() ? 0 : 1] ?? '';
const byName = (a, b) => placeName(a).localeCompare(placeName(b), isEnglish() ? 'en' : 'zh-CN');
const detail = text => isEnglish() ? text : detailsZh[text] || text;
const ordinal = n => { const s = ['th', 'st', 'nd', 'rd'], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); };
const nPlaces = n => tr(`${n} 个国家和地区`, n === 1 ? '1 country or area' : `${n} countries and areas`);
const nSurveys = n => tr(`${n} 项调查`, n === 1 ? '1 survey' : `${n} surveys`);
const nQuestions = n => tr(`${n} 个问题`, n === 1 ? '1 question' : `${n} questions`);
const MAX_NAMED = 3;
// Up to three place names as one phrase (“意大利和美国”, “Italy and the United States”); past that, how many.
function placeList(rs) {
  if (rs.length > MAX_NAMED) return nPlaces(rs.length);
  return new Intl.ListFormat(isEnglish() ? 'en-GB' : 'zh-CN', {type: 'conjunction'}).format(rs.map(r => placeName(r.geo)));
}
// One end of a wave: “意大利和美国并列最高（50%）”, “50% in Italy and the United States”.
function endText(rs, highest) {
  const names = placeList(rs), value = pct(rs[0].value);
  if (rs.length === 1) return highest ? tr(`${names}最高（${value}）`, `${value} in ${names}`) : tr(`${names}最低（${value}）`, `${value} in ${names}`);
  return highest ? tr(`${names}并列最高（${value}）`, `${value} in ${names}`) : tr(`${names}并列最低（${value}）`, `${value} in ${names}`);
}
// The range of a wave in one sentence, naming every tie, or its one value when all places share it.
function rangeText(list) {
  const ends = extremes(list);
  if (!ends) return '';
  if (ends.same) return tr(`${list.length} 个国家和地区的结果均为 ${pct(ends.hi)}。`, `All ${list.length} countries and areas: ${pct(ends.hi)}.`);
  const topText = endText(ends.top, true), bottomText = endText(ends.bottom, false);
  return tr(`在 ${list.length} 个国家和地区中，${topText}，${bottomText}。`, `Across ${list.length} countries and areas, from ${bottomText} to ${topText}.`);
}
// Past three tied places a summary gives only their number; this lists them all.
function tiesNote(list) {
  const ends = extremes(list);
  const groups = !ends ? [] : (ends.same ? [list] : [ends.top, ends.bottom]).filter(rs => rs.length > MAX_NAMED);
  if (!groups.length) return '';
  return `<details class="ties"><summary>${tr('查看并列名单', 'Show the tied places')}</summary>${groups.map(rs => `<p><b>${pct(rs[0].value)}</b> ${esc(rs.map(r => placeName(r.geo)).join(isEnglish() ? ', ' : '、'))}</p>`).join('')}</details>`;
}
// Links to tied places; past three, behind their number.
function placeLinks(rs) {
  const links = rs.map(r => `<a href="${link.place(r.geo)}">${esc(placeName(r.geo))}</a>`).join(isEnglish() ? ', ' : '、');
  return rs.length > MAX_NAMED ? `<details class="ties"><summary>${nPlaces(rs.length)}</summary>${links}</details>` : links;
}
const external = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
const yearLabel = r => r.year_basis === 'presentation' ? tr(`${r.year} 年会议发布`, `${r.year} conference`) : String(r.year);
const yearSpan = years => years[0] === years.at(-1) ? String(years[0]) : `${years[0]}–${years.at(-1)}`;
function deltaText(d, year) {
  const n = Math.abs(Math.round(d * 10) / 10);
  if (n === 0) return tr(`与 ${year} 年持平`, `Unchanged since ${year}`);
  return d > 0 ? tr(`比 ${year} 年上升 ${n} 个百分点`, `Up ${n} points since ${year}`) : tr(`比 ${year} 年下降 ${n} 个百分点`, `Down ${n} points since ${year}`);
}
function dateText() {
  const [y, m, d] = catalog.updated.split('-').map(Number);
  const month = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m - 1];
  return tr(`${y} 年 ${m} 月 ${d} 日`, `${month} ${d}, ${y}`);
}
function source(s) {
  const zh = catalog.sources[s], en = catalog.en.sources[s];
  return isEnglish()
    ? {name: en[0], title: en[1], about: en[2], color: zh[2], url: zh[5]}
    : {name: zh[0], title: zh[1], about: zh[4], color: zh[2], url: zh[5]};
}
function question(k) {
  const [theme, label, about] = (isEnglish() ? catalog.en.indicators : catalog.indicators)[k];
  const asked = catalog.questions?.[k];
  return {theme, label, about, text: (asked && (isEnglish() ? asked.en : asked.zh)) || label};
}
const sourceTag = s => { const src = source(s); return `<span class="src"><i style="background:${esc(src.color)}" aria-hidden="true"></i>${esc(src.name)}</span>`; };
// Questions grouped by theme, in the order of catalog.json.
function themes(keys = indicatorKeys) {
  const list = [];
  for (const k of keys) {
    const id = catalog.indicators[k][0];
    let theme = list.find(t => t.id === id);
    if (!theme) list.push(theme = {id, name: question(k).theme, keys: []});
    theme.keys.push(k);
  }
  return list;
}

// ---------------------------------------------------------------- addresses
const link = {
  home: '#/', places: '#/places', about: '#/about',
  topic: (k, year) => `#/topic/${k}` + (year ? `/${year}` : ''),
  place: g => `#/place/${g}`,
  compare: geos => `#/compare/${geos.join(',')}`
};
function currentRoute() {
  const hash = (globalThis.location?.hash || '').replace(/^#\/?/, '');
  const [view, ...parts] = hash.split('/').map(part => decodeURIComponent(part));
  if (view === 'topic') {
    const k = byIndicator.has(parts[0]) ? parts[0] : featured[0] || indicatorKeys[0];
    const year = Number(parts[1]);
    return {view, key: k, year: yearsOf(k).includes(year) ? year : latestYear(k)};
  }
  if (view === 'place' && byPlace.has(parts[0])) return {view, geo: parts[0]};
  if (view === 'places' || view === 'place') return {view: 'places'};
  if (view === 'compare') {
    const geos = parts.length ? parts[0].split(',') : DEFAULT_COMPARE;
    return {view, geos: unique(geos.filter(g => byPlace.has(g))).slice(0, MAX_COMPARE)};
  }
  if (view === 'about') {
    // The README and source review pages were removed; their old addresses open Download and cite.
    const part = ABOUT_PARTS.includes(parts[0]) ? parts[0] : ['readme', 'review'].includes(parts[0]) ? 'data' : 'methods';
    return {view, part};
  }
  return {view: 'home'};
}

// ---------------------------------------------------------------- charts
const BIN_LIMITS = [20, 40, 60, 80];
const binOf = v => BIN_LIMITS.filter(limit => v >= limit).length;
// Places drawn as a dot: their outline would claim more than the survey covered or is too small to see.
function pinnedFor(list) {
  const pinned = new Set(['PSX']);
  if (list.some(r => r.geo === 'GBR') && list.filter(r => r.geo === 'GBR').every(r => r.place === 'Great Britain')) pinned.add('GBR');
  return pinned;
}
function worldMap({values = new Map(), fill = () => '', tip = () => '', highlight = null, pinned = new Set(['PSX']), label}) {
  const live = g => values.has(g) && !pinned.has(g);
  const shapes = atlas.paths.map(([g, d]) => {
    const cls = (live(g) ? 'live ' + fill(values.get(g)) : '') + (g === highlight ? ' hl' : '');
    return `<path d="${d}"${cls.trim() ? ` class="${cls.trim()}"` : ''}${live(g) ? ` data-geo="${g}" data-tip="${esc(tip(g))}"` : ''}/>`;
  }).join('');
  const pins = Object.entries(atlas.pins)
    .filter(([g]) => (values.has(g) || g === highlight) && (g !== 'GBR' || pinned.has('GBR')))
    .map(([g, [x, y]]) => {
      const cls = 'pin' + (values.has(g) ? ' live ' + fill(values.get(g)) : '') + (g === highlight ? ' hl' : '');
      return `<circle cx="${x}" cy="${y}" r="4.5" class="${cls}"${values.has(g) ? ` data-geo="${g}" data-tip="${esc(tip(g))}"` : ''}/>`;
    }).join('');
  return `<div class="map-wrap"><svg class="world" viewBox="0 7 1000 448" role="img" aria-label="${esc(label)}">${shapes}${pins}</svg><div class="map-tip" hidden></div></div>`;
}
function valueLegend() {
  const bins = ['0–19%', '20–39%', '40–59%', '60–79%', '80–100%'];
  return `<ul class="legend" aria-label="${tr('图例', 'Legend')}">${bins.map((text, i) => `<li><i class="sw b${i}"></i>${text}</li>`).join('')}<li><i class="sw none"></i>${tr('无数据', 'No data')}</li></ul>`;
}
function coverageLegend() {
  const steps = [1, 2, 3, 4, 5, 6];
  return `<ul class="legend" aria-label="${tr('图例', 'Legend')}">${steps.map(n => `<li><i class="sw n${n}"></i>${n === 6 ? '6+' : n}</li>`).join('')}<li class="legend-note">${tr('项调查', 'surveys')}</li></ul>`;
}
function coverageMap() {
  return worldMap({
    values: coverage, fill: n => 'n' + Math.min(n, 6),
    tip: g => `${placeName(g)} · ${nSurveys(coverage.get(g))}`,
    label: tr('世界地图：各国家和地区的调查数量', 'World map of how many surveys cover each country or area')
  });
}
// Every place in one survey year as a dot on a 0–100 line. marks: place → colour class. With ends, the
// highest and lowest dots are labelled with every place tied there.
function strip(list, {marks = new Map(), ends = false, label = ''} = {}) {
  const range = ends ? extremes(list) : null;
  const dot = (r, cls) => `<span class="dot${cls}" style="left:${r.value}%" title="${esc(placeName(r.geo) + ' ' + pct(r.value))}"></span>`;
  const isEnd = r => range && (r.value === range.hi || r.value === range.lo);
  const plain = list.filter(r => !marks.has(r.geo)).map(r => dot(r, isEnd(r) ? ' end' : ''));
  const marked = list.filter(r => marks.has(r.geo)).map(r => dot(r, ' mark ' + marks.get(r.geo)));
  let tags = '';
  if (range) {
    // Shifting a label by its own share of the width keeps it inside the line at either end.
    const tag = (rs, side) => { const v = rs[0].value; return `<span class="tag ${side}" style="left:${v}%;transform:translateX(-${v}%)">${esc(placeList(rs))} <b>${pct(v)}</b></span>`; };
    tags = range.same ? tag(list, 'above') : tag(range.top, 'above') + tag(range.bottom, 'below');
  }
  return `<div class="strip${tags ? ' ends' : ''}" role="img" aria-label="${esc(label)}"><div class="track">${plain.join('')}${marked.join('')}${tags}</div><div class="axis" aria-hidden="true"><span>0</span><span>25</span><span>50</span><span>75</span><span>100%</span></div></div>`;
}
// One question over its survey waves: grey lines for every place, coloured lines and dots for the marked
// ones. Results are placed by year and joined only across consecutive waves of the question: where a
// wave in between has no result for the place, the line breaks. A dashed segment marks a change of
// method between two consecutive waves. The dots take focus and show their value on focus or tap.
function trendChart(k, marks, {labels = false, label = ''} = {}) {
  const years = yearsOf(k);
  if (years.length < 2) return '';
  const first = years[0], last = years.at(-1);
  const x = year => (year - first) / (last - first) * 100, y = v => 100 - v;
  const context = [], lines = [], dots = [];
  for (const g of byPlace.keys()) {
    const series = seriesOf(g, k), cls = marks.get(g);
    if (series.length < 2 && !cls) continue;
    for (let i = 1; i < series.length; i++) {
      const a = series[i - 1], b = series[i];
      if (wavesBetween(k, a, b).length) continue;
      const line = `<line x1="${x(a.year)}" y1="${y(a.value)}" x2="${x(b.year)}" y2="${y(b.value)}" class="${cls ? 'hi ' + cls : 'ctx'}${b.breakBefore ? ' brk' : ''}"/>`;
      (cls ? lines : context).push(line);
    }
    if (!cls) continue;
    series.forEach((r, i) => {
      const text = `${placeName(g)} · ${r.year} · ${pct(r.value)}`, side = x(r.year) > 70 ? ' tip-left' : x(r.year) < 30 ? ' tip-right' : '';
      dots.push(`<span class="pt ${cls}${side}" style="left:${x(r.year)}%;top:${y(r.value)}%" tabindex="0" role="img" aria-label="${esc(text)}" data-tip="${esc(text)}"></span>`);
      // Label the first and the latest result only; the dots carry the rest on focus.
      if (labels && (i === 0 || i === series.length - 1)) dots.push(`<span class="pt-tag${i === 0 ? ' first' : ' last'}" style="left:${x(r.year)}%;top:${y(r.value)}%" aria-hidden="true">${pct(r.value)}</span>`);
    });
  }
  const grid = [0, 25, 50, 75, 100].map(v => `<line x1="0" x2="100" y1="${y(v)}" y2="${y(v)}" class="grid"/>`).join('');
  const yLabels = [0, 50, 100].map(v => `<span class="yl" style="top:${y(v)}%" aria-hidden="true">${v}</span>`).join('');
  const xLabels = years.map(year => `<span class="xl" style="left:${x(year)}%" aria-hidden="true">${year}</span>`).join('');
  return `<figure class="trend"><figcaption class="sr-only">${esc(label)}</figcaption><div class="plot"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${grid}${context.join('')}${lines.join('')}</svg>${dots.join('')}${yLabels}${xLabels}</div></figure>`;
}
// The same results as text, wave by wave from a place's first result to its latest.
function trendValues(g, k) {
  const series = seriesOf(g, k), span = yearsOf(k).filter(y => y >= series[0].year && y <= series.at(-1).year);
  return `<ul class="trend-values">${span.map(year => { const r = series.find(s => s.year === year); return r ? `<li>${year} <b>${pct(r.value)}</b>${r.breakBefore ? ' ※' : ''}</li>` : `<li class="none">${year} <span>${tr('本版暂无数据', 'No data in this edition')}</span></li>`; }).join('')}</ul>`;
}
// Several places' results for one question as a table, one column per survey wave.
function trendTable(k, geos) {
  const years = yearsOf(k), none = `<span aria-hidden="true">–</span><span class="sr-only">${tr('本版暂无数据', 'No data in this edition')}</span>`;
  const head = `<tr><th>${tr('国家或地区', 'Place')}</th>${years.map(y => `<th>${y}</th>`).join('')}</tr>`;
  const body = geos.map(g => `<tr><th>${esc(placeName(g))}</th>${years.map(y => { const r = seriesOf(g, k).find(s => s.year === y); return `<td>${r ? pct(r.value) + (r.breakBefore ? ' ※' : '') : none}</td>`; }).join('')}</tr>`).join('');
  return `<details class="trend-table"><summary>${tr('数据表', 'Data table')}</summary><div class="table-scroll"><table><thead>${head}</thead><tbody>${body}</tbody></table></div></details>`;
}
let searchCount = 0;
function searchBox(mode, current = []) {
  const id = `search-${++searchCount}`;
  const text = mode === 'compare' ? tr('添加国家或地区…', 'Add a country or area…') : tr('搜索国家或地区…', 'Find a country or area…');
  return `<div class="search" data-mode="${mode}" data-current="${current.join(',')}"><label class="sr-only" for="${id}">${text}</label><input id="${id}" type="search" autocomplete="off" spellcheck="false" placeholder="${text}" aria-controls="${id}-list" aria-expanded="false"><ul id="${id}-list" class="search-list" hidden></ul></div>`;
}
function sourceDetail(r) {
  return `<div class="src-detail"><b>${esc(yearLabel(r))} · ${esc(r.place)}</b><span>${esc(detail(r.period))}</span><span>${esc(detail(r.base))}</span>${r.note ? `<span>${esc(detail(r.note))}</span>` : ''}${external(r.url, tr('查看原文', 'Original source') + ' ↗')}</div>`;
}

// ---------------------------------------------------------------- overview
function featureCard(k) {
  const q = question(k), year = latestYear(k), list = wave(k, year), sentence = rangeText(list);
  return `<article class="card feature">
<p class="eyebrow">${esc(q.theme)}</p>
<h3><a href="${link.topic(k, year)}">${esc(q.text)}</a></h3>
${strip(list, {ends: true, label: sentence})}
<p class="sentence">${esc(sentence)}</p>${tiesNote(list)}
<p class="card-foot">${sourceTag(sourceOf(k))}<span>${esc(yearLabel(list[0]))}</span><a class="more" href="${link.topic(k, year)}">${tr('查看地图', 'See the map')} →</a></p>
</article>`;
}
function readingCard() {
  const rules = [
    tr('所有数值均为百分比，表示某项调查中给出特定回答的受访者所占的比例。', 'Every number is a share: the percentage of people in one survey who gave a particular answer.'),
    tr('请在同一问题、同一年份内比较各地结果。不同调查的题目措辞和样本存在差异，结果不能直接比较。', 'Compare places only within one question and one year. Surveys differ in wording and samples, so their numbers cannot be compared directly.'),
    tr('空白表示无数据。图谱不做估算，也不计算全球平均值。', 'A blank means no survey result. The atlas makes no estimates and computes no global average.')
  ];
  return `<article class="card reading"><p class="eyebrow">${tr('阅读提示', 'Before you read')}</p><h3>${tr('解读数据的三个要点', 'Three things to know')}</h3><ol>${rules.map(rule => `<li>${rule}</li>`).join('')}</ol><p class="card-foot"><a class="more" href="${link.about}">${tr('方法与数据', 'Methods and data')} →</a></p></article>`;
}
function questionList(keys) {
  return `<ul class="q-list">${keys.map(k => {
    const year = latestYear(k);
    return `<li><a href="${link.topic(k, year)}"><span>${esc(question(k).text)}</span><small>${esc(source(sourceOf(k)).name)} · ${esc(yearLabel(wave(k, year)[0]))} · ${nPlaces(wave(k, year).length)}</small></a></li>`;
  }).join('')}</ul>`;
}
function viewHome() {
  const stats = [[sourceKeys.length, tr('项调查', 'surveys')], [placeCodes.length, tr('个国家和地区', 'countries and areas')], [indicatorKeys.length, tr('个问题', 'questions')], [rows.length, tr('条数据', 'data points')]];
  return `<section class="hero"><div class="frame hero-grid">
<div class="hero-copy">
<p class="kicker">${tr('公众对 AI 的态度 · 国际调查汇编', 'Public opinion on artificial intelligence, from international surveys')}</p>
<h1 tabindex="-1">${tr('全球民众如何看待 AI？', 'How does the world feel about AI?')}</h1>
<p class="lede">${tr(`汇集 ${sourceKeys.length} 项调查结果，覆盖 ${placeCodes.length} 个国家和地区，呈现各地民众对 AI 的总体看法、信任程度、担忧及使用情况。`,
  `Results from ${sourceKeys.length} surveys in ${placeCodes.length} countries and areas: how people judge AI, whether they trust it, what worries them and how much they use it.`)}</p>
${searchBox('place')}
<dl class="stats">${stats.map(([n, text]) => `<div><dt>${text}</dt><dd>${n}</dd></div>`).join('')}</dl>
</div>
<figure class="hero-map">${coverageMap()}<figcaption>${coverageLegend()}<span>${tr('颜色越深，表示覆盖当地的调查越多。点击国家或地区即可查看当地的全部结果。', 'Darker means more surveys. Select a place to see all its results.')}</span></figcaption></figure>
</div></section>
<section class="frame block">
<header class="block-head"><h2>${tr('重点问题一览', 'Key questions at a glance')}</h2><p>${tr('每个圆点代表一个国家或地区。同一卡片上的所有数据均来自同一项调查的同一年份。', 'Each dot is a country or area. All the dots on a card come from the same survey and year.')}</p></header>
<div class="feature-grid">${featured.map(featureCard).join('')}${readingCard()}</div>
</section>
<section class="frame block">
<header class="block-head"><h2>${tr(`全部 ${indicatorKeys.length} 个问题`, `All ${indicatorKeys.length} questions`)}</h2><p>${tr('按主题浏览，点击任一问题即可在地图上查看各地结果。', 'Browse by theme. Each question opens on a map of every result.')}</p></header>
<div class="theme-grid">${themes().map(t => `<section class="theme-card${t.keys.length > 12 ? ' wide' : ''}"><h3>${esc(t.name)}</h3>${questionList(t.keys)}</section>`).join('')}</div>
</section>`;
}

// ---------------------------------------------------------------- one question
function rankRows(k, year, prevYear) {
  const list = wave(k, year);
  const before = prevYear ? new Map(wave(k, prevYear).map(r => [r.geo, r.value])) : null;
  return list.map(r => {
    let change = '';
    if (before) {
      const d = before.has(r.geo) && !r.breakBefore ? r.value - before.get(r.geo) : null;
      const title = r.breakBefore ? tr('本轮调查方式发生变化，不与上一轮比较', 'Survey method changed; not compared with the previous wave')
        : d === null ? tr(`${prevYear} 年本版暂无数据`, `No ${prevYear} result in this edition`)
        : deltaText(d, prevYear);
      change = `<span class="delta" title="${esc(title)}">${d === null ? (r.breakBefore ? '※' : '–') : signed(d)}</span>`;
    }
    return `<li><a class="rank-row" href="${link.place(r.geo)}" data-geo="${r.geo}"><span class="rank-n">${rankIn(list, r)}</span><span class="rank-name">${esc(placeName(r.geo))}</span><span class="bar" aria-hidden="true"><i style="width:${r.value}%"></i></span><span class="rank-v">${pct(r.value)}</span>${change}</a></li>`;
  }).join('');
}
function viewTopic({key: k, year}) {
  const q = question(k), src = source(sourceOf(k)), list = wave(k, year), years = yearsOf(k);
  // A question asked in one place only has no ranking to speak of: show its results over the years
  // instead of how many places rose or fell.
  const asked = unique(byIndicator.get(k).map(r => r.geo)), single = asked.length === 1 && years.length > 1 ? asked[0] : null;
  const prevYear = years.filter(y => y < year).at(-1);
  const values = new Map(list.map(r => [r.geo, r.value]));
  const map = worldMap({
    values, fill: v => 'b' + binOf(v), tip: g => `${placeName(g)} · ${pct(values.get(g))}`, pinned: pinnedFor(list),
    label: tr(`世界地图：${q.text}（${year} 年）。各地数值见下方排名。`, `World map: ${q.text} (${year}). Every value is listed in the ranking below.`)
  });
  const facts = [`<div class="fact"><dt>${tr('调查范围', 'Coverage')}</dt><dd class="big">${list.length}</dd><dd>${tr('个国家和地区', list.length === 1 ? 'country or area' : 'countries and areas')}</dd></div>`];
  const ends = extremes(list);
  if (ends?.same) {
    facts.push(`<div class="fact"><dt>${tr('各地结果', 'Every place')}</dt><dd class="num">${pct(ends.hi)}</dd><dd>${tr('所有国家和地区的结果相同', 'The same in all of them')}</dd></div>`);
  } else if (ends) {
    for (const [rs, zh, en] of [[ends.top, '最高', 'Highest'], [ends.bottom, '最低', 'Lowest']]) {
      facts.push(`<div class="fact half"><dt>${tr(zh, en)}</dt><dd class="num">${pct(rs[0].value)}</dd><dd>${placeLinks(rs)}</dd></div>`);
    }
  }
  if (prevYear && !single) {
    const before = new Map(wave(k, prevYear).map(r => [r.geo, r.value]));
    const diffs = list.filter(r => before.has(r.geo) && !r.breakBefore).map(r => r.value - before.get(r.geo));
    if (diffs.length) {
      const up = diffs.filter(d => d > 0).length, down = diffs.filter(d => d < 0).length, flat = diffs.length - up - down;
      facts.push(`<div class="fact"><dt>${tr(`与 ${prevYear} 年相比`, `Since ${prevYear}`)}</dt><dd>${tr(`${up} 个国家和地区的比例上升，${down} 个下降${flat ? `，${flat} 个持平` : ''}`, `Up in ${up}, down in ${down}${flat ? `, unchanged in ${flat}` : ''}`)}</dd><dd class="note">${tr(`仅统计两年均有数据的 ${diffs.length} 个国家和地区`, `Among the ${diffs.length} places surveyed in both years`)}</dd></div>`);
    }
  }
  const bases = unique(list.map(r => detail(r.base))), periods = unique(list.map(r => detail(r.period)));
  const varies = `<dd class="note">${tr('各地不同，详见下方说明', 'Varies by place; see the notes below')}</dd>`;
  facts.push(`<div class="fact"><dt>${tr('受访人群', 'Who was asked')}</dt>${bases.length > 2 ? varies : bases.map(b => `<dd>${esc(b)}</dd>`).join('')}</div>`);
  facts.push(`<div class="fact"><dt>${tr('调查时间', 'Fieldwork')}</dt>${periods.length > 2 ? varies : periods.map(p => `<dd>${esc(p)}</dd>`).join('')}</div>`);
  facts.push(`<div class="fact"><dt>${tr('来源', 'Source')}</dt><dd>${external(src.url, esc(src.title) + ' ↗')}</dd></div>`);
  const options = themes().map(t => `<optgroup label="${esc(t.name)}">${t.keys.map(x => `<option value="${x}"${x === k ? ' selected' : ''}>${esc(question(x).text)}</option>`).join('')}</optgroup>`).join('');
  // Drop a note that another note repeats in full and extends.
  const notes = unique(list.map(r => detail(r.note)).filter(Boolean)).filter((n, _, all) => !all.some(m => m !== n && m.startsWith(n)));
  return `<div class="frame page-head topic-head">
<div class="head-main">
<p class="eyebrow">${esc(q.theme)} · ${sourceTag(sourceOf(k))}</p>
<h1 tabindex="-1">${esc(q.text)}</h1>
<p class="lede">${esc(q.about)}</p>
${years.length > 1 ? `<nav class="years" aria-label="${tr('调查年份', 'Survey year')}">${years.map(y => `<a href="${link.topic(k, y)}"${y === year ? ' aria-current="page"' : ''}>${y}</a>`).join('')}</nav>` : `<p class="years single"><span>${esc(yearLabel(list[0]))}</span></p>`}
</div>
<label class="switch"><span>${tr('切换问题', 'Choose another question')}</span><select id="topic-select">${options}</select></label>
</div>
<div class="frame topic-grid">
<figure class="panel map-panel">${map}<figcaption>${valueLegend()}</figcaption></figure>
<aside class="panel facts"><dl>${facts.join('')}</dl></aside>
</div>
${single ? `<section class="frame panel notes-panel"><h2>${tr('历年结果', 'Over the years')}</h2><div class="mini-trend">${trendChart(k, new Map([[single, 'me']]), {labels: true, label: q.text})}${trendValues(single, k)}</div></section>
` : ''}<section class="frame panel ranking">
<header class="panel-head"><h2>${tr(`各地调查结果（${year} 年）`, `All results, ${year}`)}</h2><p>${tr('按比例从高到低排列。点击地名查看当地的全部结果。', 'Highest share first. Select a place to see all its results.')}${prevYear ? ' ' + tr(`最右列为相较于 ${prevYear} 年的变化，单位为百分点。`, `The last column is the change since ${prevYear}, in percentage points.`) : ''}</p></header>
<ol class="rank-list">${rankRows(k, year, prevYear)}</ol>
${list.some(r => r.breakBefore) ? `<p class="warn">${tr('标有 ※ 的国家或地区，本轮调查方式发生变化，因此不与上一轮比较。', '※ The survey method changed in this wave for places marked ※, so they are not compared with the previous wave.')}</p>` : ''}
</section>
<section class="frame panel notes-panel">
<h2>${tr('问题说明', 'About this question')}</h2>
${notes.map(n => `<p>${esc(n)}</p>`).join('')}${k === 'cnuse' ? `<p>${cnnicPending()}</p>` : ''}
<details><summary>${tr('各地的样本、调查时间与来源', 'Sample, fieldwork and source for each place')}</summary>
<table class="detail-table"><thead><tr><th>${tr('国家或地区（原调查用名）', 'Place (as surveyed)')}</th><th>${tr('调查时间', 'Fieldwork')}</th><th>${tr('受访人群', 'Who was asked')}</th><th>${tr('来源', 'Source')}</th></tr></thead><tbody>
${[...list].sort((a, b) => byName(a.geo, b.geo)).map(r => `<tr><td><b>${esc(placeName(r.geo))}</b><small>${esc(r.place)}</small></td><td>${esc(detail(r.period))}</td><td>${esc(detail(r.base))}</td><td>${external(r.url, tr('原文', 'Original') + ' ↗')}</td></tr>`).join('')}
</tbody></table></details>
</section>`;
}

// ---------------------------------------------------------------- countries and areas
function viewPlaces() {
  const list = [...placeCodes].sort(byName);
  return `<div class="frame page-head">
<p class="eyebrow">${tr('按地区浏览', 'Browse by place')}</p>
<h1 tabindex="-1">${tr('国家和地区', 'Countries and areas')}</h1>
<p class="lede">${tr(`共覆盖 ${placeCodes.length} 个国家和地区。颜色越深，表示覆盖当地的调查越多。可在地图上选择，也可直接搜索。`, `The atlas covers ${placeCodes.length} countries and areas. Darker means more surveys. Select one on the map or search for it.`)}</p>
${searchBox('place')}
</div>
<div class="frame"><figure class="panel map-panel">${coverageMap()}<figcaption>${coverageLegend()}</figcaption></figure></div>
<section class="frame block"><h2 class="sr-only">${tr('全部国家和地区', 'All countries and areas')}</h2>
<ul class="place-grid">${list.map(g => `<li><a href="${link.place(g)}" data-geo="${g}"><span class="pn">${esc(placeName(g))}</span><span class="po">${esc(otherName(g))}</span><span class="pc">${nSurveys(coverage.get(g))} · ${nQuestions(unique(byPlace.get(g).map(r => r.indicator)).length)}</span></a></li>`).join('')}</ul>
</section>`;
}
function metricCard(g, k) {
  const q = question(k), series = seriesOf(g, k), last = series.at(-1), list = wave(k, last.year);
  const rank = rankIn(list, last);
  const standing = list.length > 1
    ? tr(`在 ${list.length} 个国家和地区中排名第 ${rank}`, `${ordinal(rank)} highest of ${list.length}`)
    : tr('该问题仅在当地调查中提出', 'Asked only in this place');
  const label = tr(`${placeName(g)}：${pct(last.value)}，${standing}`, `${placeName(g)}: ${pct(last.value)}, ${standing}`);
  return `<article class="card metric">
<p class="eyebrow">${esc(q.theme)} · ${sourceTag(sourceOf(k))} · ${esc(yearLabel(last))}</p>
<h3><a href="${link.topic(k, last.year)}">${esc(q.text)}</a></h3>
<div class="metric-row"><span class="value">${pct(last.value)}</span><span class="standing">${standing}</span></div>
${list.length > 1 ? strip(list, {marks: new Map([[g, 'me']]), label}) : `<div class="meter" aria-hidden="true"><i style="width:${last.value}%"></i></div>`}
${series.length > 1 ? `<div class="mini-trend"><h4>${tr('历年结果', 'Over the years')}</h4>${trendChart(k, new Map([[g, 'me']]), {labels: true, label: series.map(r => `${r.year}: ${pct(r.value)}`).join(', ')})}${trendValues(g, k)}</div>` : ''}
${last.breakBefore ? `<p class="warn">${tr('本轮调查方式发生变化，与以往结果比较时需谨慎。', 'The survey method changed in this wave, so compare it with earlier results with care.')}</p>` : ''}
<details class="more-info"><summary>${tr('样本与来源', 'Sample and source')}</summary>${[...series].reverse().map(sourceDetail).join('')}</details>
</article>`;
}
function viewPlace({geo: g}) {
  const list = byPlace.get(g), keys = indicatorKeys.filter(k => list.some(r => r.indicator === k));
  const latest = Math.max(...list.map(r => r.year));
  const compareWith = unique([g, ...DEFAULT_COMPARE.filter(x => byPlace.has(x))]).slice(0, 3);
  // Places with many questions get a heading for each theme; shorter pages are one grid in theme order.
  const grid = ks => `<div class="metric-grid">${ks.map(k => metricCard(g, k)).join('')}</div>`;
  const cards = keys.length > 20
    ? themes(keys).map(t => `<section class="theme-section"><h2>${esc(t.name)}</h2>${grid(t.keys)}</section>`).join('')
    : grid(themes(keys).flatMap(t => t.keys));
  return `<div class="frame place-head">
<div class="place-title">
<p class="eyebrow"><a href="${link.places}">${tr('国家和地区', 'Countries and areas')}</a></p>
<h1 tabindex="-1">${esc(placeName(g))}</h1>
${otherName(g) ? `<p class="alt" lang="${isEnglish() ? 'zh-CN' : 'en'}">${esc(otherName(g))}</p>` : ''}
<p class="lede">${tr(`${nSurveys(coverage.get(g))} · ${nQuestions(keys.length)} · 最新数据：${latest} 年`, `${nSurveys(coverage.get(g))} · ${nQuestions(keys.length)} · latest data from ${latest}`)}</p>
<div class="actions"><a class="button" href="${link.compare(compareWith)}">${tr('与其他地区比较', 'Compare with others')}</a>${searchBox('place')}</div>
</div>
<figure class="locator">${worldMap({highlight: g, label: tr(`${placeName(g)}在世界地图上的位置`, `${placeName(g)} on the world map`)})}</figure>
</div>
<div class="frame">
<p class="hint">${tr('卡片上的橙色圆点代表当前国家或地区，灰色圆点代表同一项调查同一年份的其他国家和地区。', 'On each card the orange dot is this place and the grey dots are the other countries and areas in the same survey and year.')}</p>
<h2 class="sr-only">${tr('各项调查结果', 'Results')}</h2>
${cards}
</div>`;
}

// ---------------------------------------------------------------- compare
// The year compared for one question: the one with results for the most of the chosen places, the
// latest of those if several tie. n is how many of the chosen places it has.
function compareYear(k, geos) {
  let year = yearsOf(k).at(-1), most = -1;
  for (const y of yearsOf(k)) {
    const n = geos.filter(g => wave(k, y).some(r => r.geo === g)).length;
    if (n >= most) { year = y; most = n; }
  }
  return {k, year, n: most};
}
function compareRow({k, year}, geos, marks) {
  const q = question(k);
  const list = wave(k, year), present = geos.filter(g => list.some(r => r.geo === g)), absent = geos.filter(g => !present.includes(g));
  const label = present.map(g => `${placeName(g)} ${pct(list.find(r => r.geo === g).value)}`).join(', ');
  return `<article class="cmp-row">
<div class="cmp-q"><h3><a href="${link.topic(k, year)}">${esc(q.text)}</a></h3><p class="eyebrow">${esc(q.theme)} · ${sourceTag(sourceOf(k))} · ${esc(yearLabel(list[0]))} · ${nPlaces(list.length)}</p></div>
<div class="cmp-plot">${strip(list, {marks, label})}</div>
<ul class="cmp-vals">${present.map(g => `<li><i class="${marks.get(g)}" aria-hidden="true"></i>${esc(placeName(g))}<b>${pct(list.find(r => r.geo === g).value)}</b></li>`).join('')}${absent.map(g => `<li class="absent"><i aria-hidden="true"></i>${esc(placeName(g))}<span>${tr('本版暂无数据', 'No data in this edition')}</span></li>`).join('')}</ul>
</article>`;
}
// Questions with results for every chosen place come first; the rest are folded by how many of the
// places they have. Within a group, questions keep their theme order.
function compareGroups(keys, geos, marks) {
  const items = keys.map(k => compareYear(k, geos));
  const rowsOf = list => `<div class="panel cmp-panel">${list.map(item => compareRow(item, geos, marks)).join('')}</div>`;
  const full = items.filter(item => item.n === geos.length);
  const counts = unique(items.filter(item => item.n < geos.length).map(item => item.n)).sort((a, b) => b - a);
  const note = `<p class="hint cmp-note">${tr('每个问题单独选取年份：优先选所选地区有结果最多的一年，有结果的地区数相同时取最近一年。因此各问题的年份不一定相同。', 'Each question uses its own year: the one with results for the most of your places, and the latest if several tie. So the questions can come from different years.')}</p>`;
  const head = full.length
    ? `<section class="cmp-group"><h2>${tr(`所选地区都有结果（${nQuestions(full.length)}）`, `Results for every place you chose (${nQuestions(full.length)})`)}</h2>${rowsOf(full)}</section>`
    : `<p class="warn">${tr('没有哪个问题在所选地区都有结果，下面已展开有结果的地区最多的一组。', 'No question has results for every place you chose. The group with the most is open below.')}</p>`;
  const folded = counts.map((n, i) => {
    const list = items.filter(item => item.n === n);
    return `<details class="cmp-group"${!full.length && i === 0 ? ' open' : ''}><summary><h2>${tr(`所选 ${geos.length} 地中 ${n} 地有结果（${nQuestions(list.length)}）`, `Results for ${n} of the ${geos.length} places (${nQuestions(list.length)})`)}</h2></summary>${rowsOf(list)}</details>`;
  }).join('');
  return note + head + folded;
}
function viewCompare({geos}) {
  const marks = new Map(geos.map((g, i) => [g, 'k' + i]));
  const chips = geos.map((g, i) => `<li class="chip"><i class="k${i}" aria-hidden="true"></i><a href="${link.place(g)}">${esc(placeName(g))}</a><a class="x" href="${link.compare(geos.filter(x => x !== g))}" aria-label="${esc(tr(`移除${placeName(g)}`, `Remove ${placeName(g)}`))}">×</a></li>`).join('');
  const keys = themes(indicatorKeys.filter(k => geos.some(g => byPlace.get(g).some(r => r.indicator === k)))).flatMap(t => t.keys);
  const trendKeys = keys.filter(k => yearsOf(k).length > 1 && geos.some(g => seriesOf(g, k).length > 1));
  // One place needs no grouping by coverage: every question listed has its result.
  const results = geos.length === 1
    ? themes(keys).map(t => `<section class="theme-section"><h2>${esc(t.name)}</h2><div class="panel cmp-panel">${t.keys.map(k => compareRow(compareYear(k, geos), geos, marks)).join('')}</div></section>`).join('')
    : compareGroups(keys, geos, marks);
  const trends = trendKeys.length ? `<section class="theme-section"><h2>${tr('历年变化', 'Over the years')}</h2><div class="trend-grid">${trendKeys.map(k => `<article class="card"><p class="eyebrow">${sourceTag(sourceOf(k))} · ${yearSpan(yearsOf(k))}</p><h3><a href="${link.topic(k)}">${esc(question(k).text)}</a></h3>${trendChart(k, marks, {label: question(k).text})}<ul class="cmp-vals">${geos.filter(g => seriesOf(g, k).length).map(g => { const last = seriesOf(g, k).at(-1); return `<li><i class="${marks.get(g)}" aria-hidden="true"></i>${esc(placeName(g))}<b>${pct(last.value)}</b><span>${last.year}</span></li>`; }).join('')}</ul>${trendTable(k, geos.filter(g => seriesOf(g, k).length))}</article>`).join('')}</div><p class="hint">${tr('灰线代表同一项调查中的其他国家和地区，虚线表示调查方式发生变化。', 'Grey lines are the other countries and areas in the same survey. A dashed line marks a change of survey method.')} ${tr('某一轮没有结果时，线在该处断开。', 'A line breaks where a wave has no result for that place.')}</p></section>` : '';
  const body = !geos.length
    ? `<div class="panel empty"><p>${tr('尚未选择国家或地区。请在上方搜索并添加，最多 4 个。', 'No places chosen yet. Search above to add up to four.')}</p></div>`
    : results + trends;
  return `<div class="frame page-head">
<p class="eyebrow">${tr('并排查看', 'Side by side')}</p>
<h1 tabindex="-1">${tr('国家和地区比较', 'Compare countries and areas')}</h1>
<p class="lede">${tr('最多选择 4 个国家或地区。每行对应一个问题，彩色圆点代表所选国家或地区，灰色圆点代表同一项调查同一年份的其他国家和地区。', 'Choose up to four. Each row is one question: coloured dots are your places, grey dots the other countries and areas in the same survey and year.')}</p>
<ul class="chips">${chips}${geos.length < MAX_COMPARE ? `<li class="chip-add">${searchBox('compare', geos)}</li>` : ''}</ul>
</div>
<div class="frame">${body}</div>`;
}

// ---------------------------------------------------------------- methods and data
function sourceCard(s) {
  const src = source(s), list = rows.filter(r => r.source === s);
  const keys = indicatorKeys.filter(k => sourceOf(k) === s), years = unique(list.map(r => r.year)).sort((a, b) => a - b);
  // A long list of questions is folded, so that one survey does not stretch the whole row.
  const questions = `<ul class="q-mini">${keys.map(k => `<li><a href="${link.topic(k)}">${esc(question(k).text)}</a></li>`).join('')}</ul>`;
  return `<article class="card source-card" style="--src:${esc(src.color)}">
<p class="eyebrow">${sourceTag(s)}</p>
<h3>${esc(src.title)}</h3>
<p>${esc(src.about)}</p>
${keys.length > 12 ? `<details><summary>${nQuestions(keys.length)}</summary>${questions}</details>` : questions}
<p class="card-foot"><span>${nPlaces(unique(list.map(r => r.geo)).length)} · ${yearSpan(years)}</span>${external(src.url, tr('查看原文', 'Original source') + ' ↗')}</p>
</article>`;
}
// ---------------------------------------------------------------- methods and data
// The section has four tabs. README.md and Source_Reuse_Review.md are not shown in the site: Download and
// cite links to GitHub, which shows them formatted and offers the files.
const ABOUT_PARTS = ['methods', 'sources', 'data', 'project'];
const aboutLink = part => part === 'methods' ? link.about : `${link.about}/${part}`;
const aboutLabel = part => ({
  methods: tr('方法', 'Methods'), sources: tr('来源与许可', 'Sources and terms'), data: tr('下载与引用', 'Download and cite'), project: tr('关于本站', 'About')
})[part];
const githubDoc = (name, label) => external(`${REPOSITORY}/blob/main/${name}`, `${label} ↗`);
function viewAbout(route) {
  const ledes = {
    methods: tr('图谱直接采用各项调查公开发布的百分比，不重新加权、不做估算，也不将不同调查的结果合成为指数。', 'The atlas transcribes the percentages each survey has published. It does not reweight or estimate them, or combine surveys into an index.'),
    sources: tr('图谱对部分数据重新制表和绘图，并翻译指标名称。其中，改编自墨尔本大学和毕马威（KPMG）研究的内容按 CC BY-NC-SA 4.0 许可发布；YouGov 的数据按 CC BY-NC 4.0 许可发布；欧盟和美洲开发银行的数据按 CC BY 4.0 许可发布；其他来源按各自条款使用。底图采用 Natural Earth 1:110m 公共领域数据。', 'The atlas reformats selected figures, redraws charts and translates indicator labels. Adapted Melbourne/KPMG material is shared under CC BY-NC-SA 4.0; YouGov material under CC BY-NC 4.0; EU and IDB material under CC BY 4.0; other sources keep their own terms. The basemap is Natural Earth 1:110m public-domain data.'),
    data: tr('公开数据可供下载、分享和引用。分享时请保留每条数据的来源和署名，并附上来源审核记录。', 'The public data can be downloaded, shared and cited. Keep each result’s source and credit, and the source review, with any copy.'),
    project: tr('全球 AI 态度图谱是一个独立的非商业研究项目，汇集已公开发布的国际调查结果。', 'AI Attitudes Atlas is an independent, noncommercial research project that brings together published international survey results.'),
  };
  const parts = {methods: aboutMethods, sources: aboutSources, data: aboutData, project: aboutProject};
  return `<div class="frame page-head">
<p class="eyebrow">${tr(`数据截至 ${dateText()}`, `Data as of ${dateText()}`)}</p>
<h1 tabindex="-1">${tr('方法与数据', 'Methods and data')}</h1>
<p class="lede">${ledes[route.part]}</p>
<nav class="subnav" aria-label="${tr('方法与数据', 'Methods and data')}">${ABOUT_PARTS.map(p => `<a href="${aboutLink(p)}"${p === route.part ? ' aria-current="page"' : ''}>${aboutLabel(p)}</a>`).join('')}</nav>
</div>
${parts[route.part](route)}`;
}
// CNNIC's 58th report gives a newer share, seen only in press coverage so far. Cited in words, not as data.
// Remove this function and its two uses once the report is checked and the row is in observations.csv.
const cnnicPending = () => tr('据媒体报道，CNNIC 于 2026 年 12 月 23 日发布的第 58 次统计报告显示，截至 2026 年 9 月，生成式 AI 用户达 7.11 亿人，普及率（占总人口的比例）为 50.6%。截至 12 月 24 日，CNNIC 官网尚未刊出报告全文，因此该数值暂未计入图表和 CSV 文件，待核对原文后再收录。', 'According to press coverage, CNNIC’s 58th Statistical Report, released on December 23, 2026, puts generative AI users at 711 million in September 2026, or 50.6% of the population. As of December 24, the full report was not yet on CNNIC’s website, so the figure is not in the charts or the CSV. It will be added once it has been checked against the report.')
  + ' ' + external('https://www.news.cn/tech/20261224/a902cc15016b40d080dd01b19a87f1b1/c.html', tr('新华网报道', 'Xinhua report (in Chinese)'));
function aboutMethods() {
  const rules = [
    [tr('所有数值均为百分比', 'Every number is a share'), tr('即某项调查中给出特定回答的受访者比例，例如同意“AI 利大于弊”的比例。各问题的具体统计口径见标题下方的说明。', 'It is the percentage of respondents in one survey who gave a particular answer, such as agreeing that AI offers more benefits than drawbacks. Each question’s exact definition appears beneath it.')],
    [tr('只比较同一问题、同一年份的结果', 'Compare within one question and year'), tr('不同调查在题目措辞、回答选项和样本上存在差异，结果不能直接比较。因此，地图、排名和比较页仅并列展示同一项调查同一年份的结果。', 'Surveys differ in wording, answer options and samples, so their numbers are not directly comparable. Maps, rankings and comparisons only set results from the same survey and year side by side.')],
    [tr('了解受访人群', 'Check who was asked'), tr('部分调查采用在线样本。在一些国家，这类样本偏向城市居民以及学历或收入较高的人群；部分问题仅面向听说过 AI 的人。每条结果均注明受访人群。', 'Some surveys use online samples, which in some countries lean toward urban, better-educated or better-off people, and some questions go only to people who have heard of AI. Every result states who was asked.')],
    [tr('空白表示无数据', 'A blank means no data'), tr('某个国家或地区在某年未被纳入调查，或本版未收录其结果，图上即留空。图谱不做估算，也不计算全球平均值。', 'Where a place was not surveyed in a year, or this edition does not include it, the atlas leaves a blank. It makes no estimates and computes no global average.')]
  ];
  const steps = [
    [tr('收录范围', 'What is included'), tr(`收录公开调查中有关公众如何看待、信任和使用 AI 的问题。本版收录 ${sourceKeys.length} 项调查中的 ${indicatorKeys.length} 个问题，覆盖 ${placeCodes.length} 个国家和地区，共 ${rows.length} 条结果。`, `Published survey questions on how people view, trust and use AI. This edition holds ${rows.length} results for ${indicatorKeys.length} questions from ${sourceKeys.length} surveys, covering ${placeCodes.length} countries and areas.`)],
    [tr('每条结果包含的信息', 'What each result holds'), tr('每条结果对应一项调查的某一轮次、一个国家或地区和一个问题，记录给出特定回答的受访者比例，并注明受访人群、调查时间、数据来源及使用条款。', 'The share of respondents who gave one answer to one question, in one place and one survey wave, with who was asked, when, the source and its terms.')],
    [tr('按原报告录入', 'Copied as published'), tr('百分比按原报告录入，保留原有小数位数。唯一例外是盖洛普的“使用过 AI”指标：原报告按使用频率分为三档，图谱将三档比例相加。', 'Percentages are copied as published, at their original precision. The one exception is Gallup’s AI use: the release splits it into three frequency categories, which the atlas adds up.')],
    [tr('来源审核', 'Source review'), tr('每项数据来源收录前均须核对使用条款，据此确定收录的数据及署名方式。仅见于二手报告的数据不予收录。', 'Before a source is added, its terms are checked to decide which figures to include and how to credit them. Figures found only in secondary reports are not included.')
      + ` <a href="${aboutLink('sources')}">${tr('来源与许可', 'Sources and terms')}</a>`],
    [tr('更新', 'Updates'), tr('每月自动检查两次，确认已收录的调查是否发布新一轮结果。新增数据经人工核对后发布，每次更新均存档为独立版本。', 'Twice a month, an automated check looks for new waves of the surveys already in the atlas. New figures are checked by hand before they are published, and each update is archived as a release.')
      + ' ' + external(REPOSITORY + '/releases', tr('历史版本', 'Past editions') + ' ↗')]
  ];
  const notes = [
    [tr('年份与调查轮次', 'Years and waves'), tr('年份通常指调查结束年份或数据统计时点所在年份。解读趋势时，需对照原报告，留意样本范围、调查方式或题目措辞的变化。图表中的虚线表示调查方式发生变化。面积较小的国家和地区在地图上以圆点表示。英国页面沿用各项调查原有的地理范围，即大不列颠（Great Britain）或联合王国（United Kingdom）。', 'Years refer to the end of fieldwork or to the reference period. Before reading a trend, check the original report for changes in sample coverage, survey method or wording. Charts mark a change of survey method with a dashed line. Small countries and areas appear on the map as dots. The UK page keeps each survey’s own geography, Great Britain or the United Kingdom.')],
    [tr('OECD 正式结果', 'OECD official results'), tr('OECD 数据来自 2026 年 12 月发布的“全球 AI 经济调查”（Global Economic Survey on AI）正式报告（OECD 人工智能文件第 71 号）图 10 的 A 部分。这些数值取代了 2026 年 11 月 18 日 Filiz Unsal 在 PIIE 会议上发布的初步结果，两者相差不超过 0.2 个百分点。', 'The OECD figures come from the official report on the Global Economic Survey on AI (OECD Artificial Intelligence Papers, No. 71, December 2026), figure 10, panel A. They replace the preliminary results Filiz Unsal presented at PIIE on November 18, 2026, which differed by at most 0.2 points.')
      + ' ' + external('https://www.oecd.org/content/dam/oecd/en/publications/reports/2026/12/ai-adoption-is-widespread-but-still-shallow_f08abc32/ab2795bf-en.pdf#page=25', tr('查看原图', 'View the chart')) + ' · ' + external('https://www.piie.com/events/2026/labor-markets-and-structural-transformation-times-change-ai-and-demographic-shifts', tr('PIIE 会议议程', 'PIIE conference program'))],
    [tr('CNNIC 最新数据（待核对原文）', 'Latest CNNIC figure, awaiting the report'), cnnicPending()],
    [tr('地区名称', 'Geographic names'), tr('图谱采用“中国台湾”这一名称，英文 Taiwan, China 沿用世界银行 WDI 的写法。调查详情及 CSV 文件保留各来源使用的原始地区名称。', 'The atlas uses the World Bank WDI short name “Taiwan, China” (TWN). Survey details and the CSV retain each source’s geographic label.')
      + ' ' + external('https://databank.worldbank.org/metadataglossary/world-development-indicators/country/TWN', tr('世界银行 WDI 词条', 'World Bank WDI glossary'))]
  ];
  return `<section class="frame block"><h2>${tr('如何解读数据', 'How to read the numbers')}</h2>
<ol class="rules">${rules.map(([title, text], i) => `<li><span class="rule-n" aria-hidden="true">${i + 1}</span><h3>${title}</h3><p>${text}</p></li>`).join('')}</ol></section>
<section class="frame block"><h2>${tr('数据整理方法', 'How the data are compiled')}</h2>
<dl class="method-list">${steps.map(([title, text]) => `<dt>${title}</dt><dd>${text}</dd>`).join('')}</dl></section>
<section class="frame block"><h2>${tr(`${sourceKeys.length} 个数据来源`, `${sourceKeys.length} sources`)}</h2>
<div class="source-grid">${sourceKeys.map(sourceCard).join('')}</div></section>
<section class="frame block"><h2>${tr('补充说明', 'Notes')}</h2>
<div class="note-grid">${notes.map(([title, text]) => `<section class="panel note-card"><h3>${title}</h3><p>${text}</p></section>`).join('')}</div></section>`;
}
// Licences named in the CSV's reuse column; other sources are cited under their own terms.
const licenceName = code => /^CC-/.test(code) ? 'CC ' + code.slice(3).replace(/-(\d[\d.]*)$/, ' $1') : null;
function aboutSources() {
  // A plain credits list, like the references of a report: name, one line of facts, then the credit.
  const items = sourceKeys.map(s => {
    const src = source(s), list = rows.filter(r => r.source === s), first = list[0], n = list.length;
    const licence = licenceName(first.reuse);
    const facts = [
      tr(`${n} 条结果`, n === 1 ? '1 result' : `${n} results`),
      licence ? esc(licence) : tr('按来源条款署名引用', 'Cited under the source’s own terms'),
      external(first.terms_url, tr('条款原文', 'Terms') + ' ↗'),
      external(src.url, tr('查看原文', 'Original source') + ' ↗')
    ].join(' · ');
    return `<li style="--src:${esc(src.color)}"><h3>${esc(src.title)}</h3>
<p class="credit-meta">${facts}</p>
${unique(list.map(r => r.credit)).map(c => `<p class="credit">${esc(c)}</p>`).join('')}</li>`;
  });
  const reviewLink = githubDoc('Source_Reuse_Review.md', tr('来源审核记录', 'Source review'));
  return `<section class="frame block"><h2>${tr('各来源的署名与条款', 'Credits and terms for each source')}</h2>
<p class="credit-intro">${tr('引用或分享数据时，请保留相应来源所列的署名信息。', 'When you cite or share the data, include the credit listed under its source.')}</p>
<ol class="credit-list">${items.join('')}</ol>
<p class="doc-meta">${tr(`各来源的收录理由及适用条款详见${reviewLink}（英文）。`, `Why each source was included, and under which terms, is set out in the ${reviewLink}.`)}
${external('https://creativecommons.org/licenses/by-nc-sa/4.0/', 'CC BY-NC-SA 4.0')} · ${external('https://creativecommons.org/licenses/by/4.0/', 'CC BY 4.0')} · ${external('https://www.naturalearthdata.com/', 'Natural Earth')}</p></section>`;
}
function aboutProject() {
  const contactLink = `<a href="mailto:${CONTACT}">${CONTACT}</a>`;
  return `<section class="frame block"><div class="panel about-card"><dl>
<dt>${tr('作者', 'Author')}</dt><dd>${AUTHOR}</dd>
<dt>${tr('联系邮箱', 'Email')}</dt><dd>${contactLink}</dd>
<dt>${tr('代码与数据', 'Code and data')}</dt><dd>${external(REPOSITORY, 'GitHub ↗')}</dd>
</dl>
<p>${tr('欢迎来信指正。', 'Corrections are welcome.')}</p></div></section>`;
}
function aboutData() {
  const downloads = [
    [`<a class="download" href="${esc(fileHref('observations.csv'))}" download="observations.csv">observations.csv</a>`, tr(`全部 ${rows.length} 条公开结果，每行一条，附数据来源、样本及许可信息。可用 Excel 打开。`, `All ${rows.length} public results, one per row, with source, sample and terms. Opens in Excel.`)],
    [githubDoc('README.md', 'README'), tr('字段说明、数据可比性及更新方法。', 'Column guide, comparability notes and how the data are updated.')],
    [githubDoc('Source_Reuse_Review.md', tr('来源审核记录', 'Source review')), tr('各来源的署名、许可条款及收录理由。分享数据时请一并附上。', 'Credits, terms and the inclusion decision for each source. Keep it with any copy of the data.')],
    [external(REPOSITORY + '/releases', tr('历史版本', 'Past editions') + ' ↗'), tr('每次数据更新均存档为独立版本，附数据 CSV 和单文件离线版，便于准确引用。', 'Each data update is archived as a release, with the CSV and a single-file offline edition, so citations can point to an exact edition.')]
  ];
  const columns = [
    ['source, survey_project', tr('调查的代码和名称。', 'Survey code and name.')],
    ['indicator, indicator_definition', tr('问题代码及英文定义。定义为对原调查题目的转述；原题措辞和回答选项详见数据来源。', 'Question code and English definition. Definitions paraphrase the survey item; the source has the original wording and answer scale.')],
    ['geo, place', tr('图谱使用的地区代码，以及原调查使用的地区名称。引用结果时请保留原名称。', 'The atlas’s area code and the survey’s own geographic label. Keep the original label when citing a result.')],
    ['year, year_basis, period', tr('用于比较的年份、年份确定依据，以及调查时间或统计时点。', 'Comparison year, how it was assigned, and the fieldwork window or reference date.')],
    ['value, base', tr('百分比（0–100）及其对应的统计人群（分母）。', 'The published percentage on a 0–100 scale and the population it is a share of.')],
    ['method, breakBefore, note', tr('数值的获取方法；本轮调查前调查方式是否发生变化（1 表示有变）；其他说明。', 'How the figure was obtained; whether the method changed before this wave (1 = yes); other details.')],
    ['source_type', tr('来源类型：调查报告或跨调查汇编。', 'Kind of source: survey publication or cross-survey compilation.')],
    ['url, credit, reuse, terms_url, public', tr('原文链接、署名、使用条款类别、条款链接，以及收录标记（每一行均为 1）。', 'Original link, credit, reuse category, terms link, and an inclusion flag, which is 1 for every row.')]
  ];
  return `<section class="frame block"><h2>${tr('数据与文档', 'Data and documents')}</h2>
<ul class="downloads">${downloads.map(([a, text]) => `<li class="panel"><b>${a}</b><span>${text}</span></li>`).join('')}</ul></section>
<section class="frame block"><h2>${tr('CSV 字段说明', 'CSV columns')}</h2>
<table class="detail-table field-table"><thead><tr><th>${tr('字段', 'Columns')}</th><th>${tr('含义', 'Meaning')}</th></tr></thead>
<tbody>${columns.map(([names, text]) => `<tr><td>${names.split(', ').map(c => `<code>${c}</code>`).join(' ')}</td><td>${text}</td></tr>`).join('')}</tbody></table></section>
<section class="frame block"><h2>${tr('建议引用格式', 'Suggested citation')}</h2>
<div class="cite"><p>${tr(`${AUTHOR}：全球 AI 态度图谱（AI Attitudes Atlas），数据截至 ${dateText()}。https://aiattitudes.github.io/`, `${AUTHOR}. AI Attitudes Atlas. Data as of ${dateText()}. https://aiattitudes.github.io/`)}</p></div></section>`;
}


// ---------------------------------------------------------------- page frame
function renderNav(view) {
  const items = [
    ['home', link.home, '概览', 'Overview'],
    ['topic', link.topic(featured[0] || indicatorKeys[0]), '数据地图', 'Map'],
    ['places', link.places, '国家和地区', 'Countries'],
    ['compare', '#/compare', '比较', 'Compare'],
    ['about', link.about, '方法与数据', 'Methods & data']
  ];
  const current = view === 'place' ? 'places' : view;
  $('#nav').innerHTML = items.map(([v, href, zh, en]) => `<a href="${href}" data-zh="${zh}" data-en="${en}"${v === current ? ' aria-current="page"' : ''}>${tr(zh, en)}</a>`).join('');
}
function renderFooter() {
  $('#footer').innerHTML = `<div class="frame foot-grid">
<div><p class="foot-brand">${tr('全球 AI 态度图谱', 'AI Attitudes Atlas')}</p><p>${tr('以调查数据呈现全球民众对 AI 的态度。', 'What the world thinks of AI, straight from the surveys.')}</p><p class="foot-date">${tr(`作者：${AUTHOR}`, `By ${AUTHOR}`)}<br>${tr(`数据截至 ${dateText()}`, `Data as of ${dateText()}`)}</p></div>
<div><h2>${tr('数据', 'Data')}</h2><ul><li><a class="download" href="${esc(fileHref('observations.csv'))}" download="observations.csv">${tr('下载公开数据（CSV）', 'Download the CSV')}</a></li><li><a href="${aboutLink('sources')}">${tr('来源、署名与许可', 'Sources, credits and terms')}</a></li><li>${githubDoc('README.md', 'README')}</li></ul></div>
<div><h2>${tr('了解更多', 'More')}</h2><ul><li><a href="${link.about}">${tr('方法与数据', 'Methods and data')}</a></li><li><a href="${aboutLink('project')}">${tr('关于本站', 'About')}</a></li><li>${external(REPOSITORY, 'GitHub ↗')}</li></ul></div>
</div>`;
}
function pageTitle(route) {
  const site = tr('全球 AI 态度图谱', 'AI Attitudes Atlas');
  const part = {
    topic: () => question(route.key).text, place: () => placeName(route.geo), places: () => tr('国家和地区', 'Countries and areas'),
    compare: () => tr('国家和地区比较', 'Compare countries and areas'),
    about: () => route.part === 'methods' ? tr('方法与数据', 'Methods and data') : `${aboutLabel(route.part)} · ${tr('方法与数据', 'Methods and data')}`
  }[route.view];
  return part ? `${part()} | ${site}` : `${site} | ${tr('AI Attitudes Atlas', '全球 AI 态度图谱')}`;
}
const views = {home: viewHome, topic: viewTopic, places: viewPlaces, place: viewPlace, compare: viewCompare, about: viewAbout};
function render(navigated) {
  const route = currentRoute();
  searchCount = 0;
  renderNav(route.view);
  renderFooter();
  $('#work').innerHTML = views[route.view](route);
  document.title = pageTitle(route);
  if (navigated) {
    window.scrollTo?.(0, 0);
    $('#work h1')?.focus?.({preventScroll: true});
  }
}

// ---------------------------------------------------------------- interaction
const fold = s => s.toLocaleLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
function findPlaces(text, exclude) {
  const query = fold(text.trim());
  if (!query) return [];
  const found = [];
  for (const g of placeCodes) {
    if (exclude.includes(g)) continue;
    const names = [...atlas.places[g], g].map(fold);
    const score = names.some(n => n.startsWith(query)) ? 0 : names.some(n => n.includes(query)) ? 1 : -1;
    if (score >= 0) found.push([score, g]);
  }
  return found.sort((a, b) => a[0] - b[0] || byName(a[1], b[1])).slice(0, 8).map(([, g]) => g);
}
function showResults(box) {
  const input = box.querySelector('input'), list = box.querySelector('.search-list');
  const current = box.dataset.current ? box.dataset.current.split(',') : [];
  const found = findPlaces(input.value, current);
  const href = g => box.dataset.mode === 'compare' ? link.compare([...current, g]) : link.place(g);
  list.innerHTML = found.length
    ? found.map(g => `<li><a href="${href(g)}">${esc(placeName(g))}<small>${esc(otherName(g))}</small></a></li>`).join('')
    : input.value.trim() ? `<li class="none">${tr('未找到匹配的国家或地区', 'No match')}</li>` : '';
  list.hidden = !list.innerHTML;
  input.setAttribute('aria-expanded', String(!list.hidden));
}
function closeSearch(box) {
  box.querySelector('.search-list').hidden = true;
  box.querySelector('input').setAttribute('aria-expanded', 'false');
}
document.addEventListener('input', e => {
  const box = e.target.closest?.('.search');
  if (box) showResults(box);
});
document.addEventListener('focusin', e => {
  // Reopen the results when coming back to the box, but not when Escape returns focus from them.
  const box = e.target.closest?.('.search');
  if (box && e.target.matches('input') && e.target.value && !box.contains(e.relatedTarget)) showResults(box);
});
document.addEventListener('keydown', e => {
  const box = e.target.closest?.('.search');
  if (!box) return;
  const links = [...box.querySelectorAll('.search-list a')], input = box.querySelector('input');
  if (e.target === input) {
    if (e.key === 'Enter' && links[0]) { e.preventDefault(); location.hash = links[0].getAttribute('href'); }
    else if (e.key === 'ArrowDown' && links[0]) { e.preventDefault(); links[0].focus(); }
    else if (e.key === 'Escape') closeSearch(box);
    return;
  }
  const i = links.indexOf(e.target);
  if (i < 0) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); (links[i + 1] || links[i]).focus(); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); (links[i - 1] || input).focus(); }
  else if (e.key === 'Escape') { closeSearch(box); input.focus(); }
});
document.addEventListener('click', e => {
  for (const box of document.querySelectorAll('.search')) if (!box.contains(e.target)) closeSearch(box);
  if (e.target.closest?.('.skip')) {
    e.preventDefault();
    $('#work').focus();
    return;
  }
  const shape = e.target.closest?.('.world [data-geo]');
  if (shape) location.hash = link.place(shape.dataset.geo);
});
document.addEventListener('change', e => {
  if (e.target.id === 'topic-select') location.hash = link.topic(e.target.value);
});
// Map tooltips, and the same place highlighted on the map and in lists.
let tipWrap = null, hovered = null;
document.addEventListener('pointermove', e => {
  const shape = e.target.closest?.('.world [data-tip]'), wrap = shape?.closest('.map-wrap') || null;
  if (tipWrap && tipWrap !== wrap) tipWrap.querySelector('.map-tip').hidden = true;
  tipWrap = wrap;
  if (!wrap) return;
  const tip = wrap.querySelector('.map-tip'), box = wrap.getBoundingClientRect();
  tip.textContent = shape.dataset.tip;
  tip.hidden = false;
  const half = tip.offsetWidth / 2;
  tip.style.left = Math.min(Math.max(e.clientX - box.left, half), box.width - half) + 'px';
  tip.style.top = e.clientY - box.top + 'px';
});
document.addEventListener('pointerover', e => {
  const geo = e.target.closest?.('#work [data-geo]')?.dataset.geo || null;
  if (geo === hovered) return;
  for (const el of document.querySelectorAll('#work .is-hover')) el.classList.remove('is-hover');
  hovered = geo;
  if (geo) for (const el of document.querySelectorAll(`#work [data-geo="${geo}"]`)) el.classList.add('is-hover');
});
window.addEventListener('hashchange', () => render(true));
window.addEventListener('trackerlanguagechange', () => render(false));
render(false);
}
