function startTracker(atlas, catalog, detailsZh) {
let sources, indicators, places, orderedPlaces;
const $=s=>document.querySelector(s), rows=atlas.rows;
// The data date is kept only in catalog.json ("updated": "YYYY-MM-DD"); these are the forms the page shows.
const dataDate=(()=>{const [y,m,d]=catalog.updated.split('-').map(Number),month=['January','February','March','April','May','June','July','August','September','October','November','December'][m-1];return {zh:m+'/'+d+'/'+y,short:month.slice(0,3)+' '+d+', '+y,long:month+' '+d+', '+y}})();
const unique=a=>[...new Set(a)], asc=(a,b)=>a.localeCompare(b,language()), desc=(a,b)=>b-a;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const opt=(val,name)=>[val,name], opts=(pairs,v)=>pairs.map(([k,n])=>'<option value="'+esc(k)+'"'+(String(k)===String(v)?' selected':'')+'>'+esc(n)+'</option>').join('');
const select=(k,label,pairs,v)=>'<label class="filter"><span>'+label+'</span><select id="'+k+'">'+opts(pairs,v)+'</select></label>';
const sourceFor=k=>rows.find(r=>r.indicator===k)?.source;
const label=s=>'<span class="source-label"><i aria-hidden="true" class="sh '+sources[s][3]+'" style="--c:'+sources[s][2]+'"></i>'+sources[s][0]+'</span>';
// A comparison requires at least two geographies in the same survey wave.
const waveAreas = new Map();
const comparable = new Set();
const sourceAreas = new Map();
for (const row of rows) {
  const wave = JSON.stringify([row.source, row.indicator, row.year]);
  if (!waveAreas.has(wave)) waveAreas.set(wave, new Set());
  const areas = waveAreas.get(wave).add(row.geo);
  if (areas.size > 1) comparable.add(row.indicator);
  if (!sourceAreas.has(row.source)) sourceAreas.set(row.source, new Set());
  sourceAreas.get(row.source).add(row.geo);
}
const latestBenefitsYear = Math.max(...rows.filter(r => r.source === 'ipsos' && r.indicator === 'benefits').map(r => r.year));
const homeView = {tab:'map', src:'all', metric:'benefits', year:latestBenefitsYear};
const state={...homeView,geo:'CHN',topic:'all',cmp:'benefits',compare:['CHN','USA','IDN'],rankSearch:''};
const getTabs=()=>({map:tr("全球概览", "Overview"),profile:tr("地区档案", "Country profiles"),compare:tr("跨国比较", "Compare"),catalog:tr("来源与方法", "Sources & methods")});
const coverageColors=['#e5e9eb','#c9e1e9','#98c5d6','#61a2ba','#327e9d','#175977','#103f5d'];
const bins=['0–19%','20–39%','40–59%','60–79%','80–100%'];
const tint=(base,t)=>{const rgb=[1,3,5].map(i=>Math.round(255+(parseInt(base.slice(i,i+2),16)-255)*t));return 'rgb('+rgb.join(',')+')'};
const pct=v=>Number(v).toLocaleString('en-US',{maximumFractionDigits:2})+'%';
const yrLabel=r=>r.source==='oecd'?r.year+(" " + tr("展示", "presentation")):r.year;
function switchTab(tab){state.tab=tab;render()}
function render(){
 $('#tabs').innerHTML=Object.entries(getTabs()).map(([k,v])=>'<button data-tab="'+k+'" class="'+(state.tab===k?'on':'')+'" aria-current="'+(state.tab===k?'page':'false')+'">'+v+'</button>').join('');
 if(state.tab==='map') renderMap(); else if(state.tab==='profile') renderProfile();else if(state.tab==='compare')renderCompare();else renderCatalog();
}
function goPlace(g){state.geo=g;state.topic='all';switchTab('profile');window.scrollTo({top:0,behavior:'smooth'})}
function goMetric(m){state.src=sourceFor(m);state.metric=m;state.year=Math.max(...rows.filter(r=>r.indicator===m).map(r=>r.year));switchTab('map');window.scrollTo({top:0,behavior:'smooth'})}
function renderMap(){
 const srcRows=rows.filter(r=>state.src==='all'||r.source===state.src);
 const ids=unique(srcRows.map(r=>r.indicator)).filter(k=>comparable.has(k)).sort((a,b)=>asc(indicators[a][0],indicators[b][0]));
 const metricRows=srcRows.filter(r=>state.metric==='all'||r.indicator===state.metric);
 const years=unique(metricRows.map(r=>r.year)).sort(desc);
 const isCoverage=state.metric==='all', active=metricRows.filter(r=>state.year==='all'||r.year===Number(state.year));
 const grouped=new Map();for (const r of active){if(!grouped.has(r.geo))grouped.set(r.geo,[]);grouped.get(r.geo).push(r)}
 const stats=[...grouped].map(([geo,vals])=>[geo,isCoverage?unique(vals.map(r=>r.source)).length:vals[0].value,vals]);
 stats.sort((a,b)=>b[1]-a[1]||asc(places[a[0]][0],places[b[0]][0]));
 const values=Object.fromEntries(stats.map(([g,v])=>[g,v])), c=!isCoverage?sources[sourceFor(state.metric)][2]:null;
 const color=(v)=>v===undefined?coverageColors[0]:isCoverage?coverageColors[Math.min(6,v)]:tint(c,[.20,.36,.54,.77,1][Math.min(4,Math.floor(v/20))]);
 const partial=g=>(g==='GBR'&&grouped.has(g)&&grouped.get(g).every(r=>r.place==='Great Britain'))||(g==='PSX'&&grouped.has(g));
 const aria=(g)=>places[g]?.[0]+' · '+(isCoverage?values[g]+(" " + tr("个来源", "sources")):pct(values[g]));
 const attr=g=>values[g]===undefined?'':' class="land live" data-geo="'+g+'" aria-label="'+esc(aria(g))+'"';
 const shp=atlas.paths.map(([g,d])=>'<path '+(values[g]===undefined||partial(g)?'class="land"':attr(g))+' fill="'+color(partial(g)?undefined:values[g])+'" d="'+d+'"/>').join('');
 const pts=Object.entries(atlas.pins).filter(([g])=>values[g]!==undefined&&(g!=='GBR'||partial(g))).map(([g,[x,y]])=>'<circle '+attr(g)+' cx="'+x+'" cy="'+y+'" r="3.5" fill="'+color(values[g])+'"/>').join('');
 const keys=isCoverage?[[tr("本库未收录", "No coverage"),coverageColors[0]],...['1','2','3','4','5','6+'].map((v,i)=>[v+(" " + tr("个来源", "sources")),coverageColors[i+1]])]:[[tr("无本题数据", "No estimate"),coverageColors[0]],...bins.map((v,i)=>[v,color(20*i)])];
 const rank=stats.map(([g,v,rs])=>'<button class="rankrow" data-geo="'+g+'"><span>'+places[g][0]+'</span>'+(isCoverage?unique(rs.map(r=>r.source)).map(s=>'<i aria-hidden="true" title="'+sources[s][0]+'" style="--c:'+sources[s][2]+'" class="sh '+sources[s][3]+'"></i>').join(''):'')+'<b>'+ (isCoverage?v+tr(" 项", " surveys"):pct(v))+'</b></button>').join('');
 $('#work').innerHTML='<div class="filters">'+select('source',tr("调查来源", "Survey"),[opt('all',tr("全部来源", "All surveys")),...Object.keys(sources).filter(s=>sourceAreas.get(s)?.size>1).map(s=>opt(s,sources[s][0]))],state.src)+select('metric',tr("地图指标", "Map indicator"),[opt('all',tr("调查来源覆盖数", "Number of surveys")),...ids.map(k=>opt(k,indicators[k][1]+' · '+sources[sourceFor(k)][0]))],state.metric)+select('year',tr("年份", "Year"),[...(isCoverage?[opt('all',tr("全部年份", "All years"))]:[]),...years.map(y=>opt(y,y))],state.year)+'<span class="summary"><b>'+grouped.size+("</b> " + tr("个地区 · ", "areas · ") + "<b>")+unique(active.map(r=>r.source)).length+("</b> " + tr("个来源", "sources") + "</span></div>")+
 '<div class="split"><section class="panel"><div class="panel-head"><h2>'+(isCoverage?tr("全球调查覆盖", "Global survey coverage"):state.metric==='benefits'?tr("AI 产品和服务是否利大于弊？","Do AI products and services offer more benefits than drawbacks?"):indicators[state.metric][1])+'</h2><p>'+(isCoverage?tr("颜色越深，当前收录的独立调查项目越多。选择地区查看各项结果。", "Darker shading indicates coverage by more surveys. Select a country or area to see its results."):sources[sourceFor(state.metric)][0]+' · '+state.year+' · '+indicators[state.metric][2])+("</p></div><div class=\"mapwrap\"><svg role=\"img\" aria-label=\"" + tr("世界地图，同一数据可通过右侧地区列表读取", "World map. The same observations are available in the country list.") + "\" class=\"world\" viewBox=\"0 7 1000 448\">")+shp+pts+'</svg><div class="tip" hidden></div></div><div class="keys">'+keys.map(([n,col])=>'<span class="key"><i class="box" style="background:'+col+'"></i>'+n+'</span>').join('')+("</div></section><aside class=\"panel rank\"><div class=\"panel-head\"><h2>" + tr("国家与地区", "Countries and areas") + "</h2><p>")+(isCoverage?tr("按已收录来源数排序", "Ranked by survey coverage"):tr("按同题调查比例排序", "Ranked by the percentage for this question"))+' · '+stats.length+(tr(" 地</p>", " areas</p>") + "</div><div class=\"scroll\">")+(rank||("<div class=\"nobody\">" + tr("当前筛选没有观测。", "No observations match this selection.") + "</div>"))+'</div></aside></div>'+
 ("<div class=\"legend\" aria-label=\"" + tr("按来源筛选", "Filter by survey") + "\">")+Object.keys(sources).map(s=>{
   const areas=sourceAreas.get(s);
   if(areas?.size===1){
     const [geo]=areas;
     return '<button data-geo="'+geo+'">'+label(s)+' · '+esc(places[geo][0])+' →</button>';
   }
   return '<button data-src="'+s+'">'+label(s)+'</button>';
 }).join('')+'</div>'+
 '<div class="topic-grid">'+[['benefits',tr("AI 的总体收益", "Perceived benefits of AI"),tr("哪些地方的受访者认为 AI 产品利大于弊？", "Where do people see more benefits than drawbacks?")],['trustai',tr("对 AI 的信任", "Trust in AI"),tr("哪些地方的受访者更愿意信任 AI 系统？", "Where are people most willing to trust AI systems?")],['genuse',tr("生成式 AI 的使用", "Generative AI use"),tr("拉美和加勒比地区的使用率如何？", "How common is use across Latin America and the Caribbean?")]].map(([k,title,sub])=>{const s=sourceFor(k);return '<button class="feature" data-feature="'+k+'" style="--c:'+sources[s][2]+'">'+label(s)+'<strong>'+title+'</strong><small>'+sub+'</small></button>'}).join('')+'</div>';
 const wrap=$('.mapwrap'),tip=$('.tip');wrap.onpointermove=e=>{const g=e.target.dataset.geo;if(!g){tip.hidden=true;return}const b=wrap.getBoundingClientRect();tip.textContent=aria(g);tip.hidden=false;tip.style.left=Math.max(1,Math.min(b.width-tip.offsetWidth-4,e.clientX-b.left+10))+'px';tip.style.top=Math.max(0,e.clientY-b.top-32)+'px'};wrap.onpointerleave=()=>tip.hidden=true;
}
function renderProfile(){
 const grp=rows.filter(r=>r.geo===state.geo),topics=unique(grp.map(r=>catalog.indicators[r.indicator][0])).sort(asc);
 const shown=grp.filter(r=>state.topic==='all'||catalog.indicators[r.indicator][0]===state.topic);
 const placeOpt=orderedPlaces.map(g=>opt(g,language()==='en'?places[g][0]:places[g].join(' · ')));
 let out='<div class="filters">'+select('geo',tr("国家或地区", "Country or area"),placeOpt,state.geo)+select('topic',tr("主题", "Topic"),[opt('all',tr("全部主题", "All topics")),...topics.map(t=>opt(t,indicators[grp.find(r=>catalog.indicators[r.indicator][0]===t).indicator][0]))],state.topic)+'</div><div class="place-heading"><h2>'+places[state.geo][0]+'</h2><span>'+unique(shown.map(r=>r.source)).length+(" " + tr("个来源", "sources") + " · ")+unique(shown.map(r=>r.indicator)).length+(tr(" 项指标", " indicators") + "</span></div>");
 for(const s of Object.keys(sources)){const sr=shown.filter(r=>r.source===s);for(const id of unique(sr.map(r=>r.indicator))){
  const series=sr.filter(r=>r.indicator===id).sort((a,b)=>b.year-a.year),latest=series[0], i=indicators[id];
  out+='<section class="panel series" style="--c:'+sources[s][2]+'"><div class="serhead"><div>'+label(s)+' <span class="sub"> · '+i[0]+' · '+yrLabel(latest)+'</span><h3>'+i[1]+("</h3></div><a class=\"metric\" title=\"" + tr("查看原始资料", "View source") + "\" href=\"")+esc(latest.url)+'" target="_blank" rel="noopener noreferrer">'+pct(latest.value)+'</a></div><p>'+i[2]+'</p>'+(series.length>1?'<div class="years">'+[...series].reverse().map(r=>'<span>'+r.year+'<b><a href="'+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+pct(r.value)+'</a></b></span>').join('')+'</div>':'')+(series.some(r=>r.breakBefore)?("<p>" + tr("印度 2026 年调整了抽样和访问方式，跨此时点比较需谨慎。", "Sampling and interview methods changed in India in 2026. Compare across this break with care.") + "</p>"):'')+("<details class=\"details\"><summary>" + tr("调查范围、样本和原始出处", "Survey coverage, sample and sources") + "</summary>")+series.map(r=>'<div class="detailrow"><b>'+yrLabel(r)+' · '+esc(r.place)+'</b> · '+esc(localDetail(r.period))+'<br>'+esc(localDetail(r.base))+' '+esc(localDetail(r.note))+' <a href="'+esc(r.url)+("\" target=\"_blank\" rel=\"noopener noreferrer\">" + tr("查看原始资料", "View source") + "</a></div>")).join('')+'</details></section>';
 }}$('#work').innerHTML=out;
}
function renderCatalog(){
 let out=("<div class=\"place-heading\"><h2>" + tr("来源与方法", "Sources & methods") + "</h2><span>")+Object.keys(sources).length+(" " + tr("个已收录项目", "surveys") + "</span></div><div class=\"method-list\">");
 for(const [k,s] of Object.entries(sources)){const rs=rows.filter(r=>r.source===k);out+='<section class="panel source-card" style="--c:'+s[2]+'">'+label(k)+'<h3>'+esc(s[1])+'</h3><p>'+esc(s[4])+'</p><span class="sub">'+unique(rs.map(x=>x.geo)).length+(tr(" 地", " areas") + " · ")+rs.length+(" " + tr("条观测", "observations") + "</span> &nbsp; <a href=\"")+esc(s[5])+("\" target=\"_blank\" rel=\"noopener noreferrer\">" + tr("原始资料", "Original source") + "</a></section>")}
 out+=("</div><section class=\"panel footnote\"><h2>" + tr("OECD 会议资料", "OECD conference results") + "</h2><p>" + tr("OECD 的 Filiz Unsal 于 2026 年 11 月 18 日在 PIIE 会议第五场介绍了 Global Economic Survey on AI 的初步结果。七国集团比较见讲稿第 10 页（PDF 第 11 页）。讲稿标注 Restricted Use。", "Filiz Unsal presented preliminary results from the Global Economic Survey on AI at PIIE on November 18, 2026, in session 5. The G7 comparison is on slide 10 (PDF p. 11). The deck is marked Restricted Use.") + " <a href=\"https://www.piie.com/sites/default/files/2026-11/2026-11-18-session-5.pdf#page=11\" target=\"_blank\" rel=\"noopener noreferrer\">" + tr("查看数据所在页", "View the chart") + "</a> · <a href=\"https://www.piie.com/events/2026/labor-markets-and-structural-transformation-times-change-ai-and-demographic-shifts\" target=\"_blank\" rel=\"noopener noreferrer\">" + tr("PIIE 会议议程", "PIIE conference program") + "</a></p></section><section class=\"panel footnote\"><h2>" + tr("如何比较这些数字", "How to compare estimates") + "</h2><p>" + tr("每条观测记录一个调查项目、题目、调查地区和波次的百分比。跨国比较使用同一项目的同一道题。地区页保留不同题目，所有比例均沿用各自的受访人群。颜色及符号标识调查项目，同一机构参与多个项目时按照问卷与样本区分。", "Each observation is a percentage for one survey question, area and wave. Compare countries within the same question and survey. Profiles retain each measure’s own denominator. Colors and symbols identify survey projects.") + "</p><p>" + tr("年份取访问结束年或统计时点；OECD 采用会议展示年。缺失波次留空。人口覆盖、调查方式或措辞发生改变时，应结合原表判断趋势。世界地图汇总本库收录量；小地理单元与部分区域覆盖以圆点定位。英国档案保留 Great Britain 与 United Kingdom 的原始范围。", "Years refer to fieldwork completion or the reference period. OECD uses the presentation year. Missing waves remain blank. Check sample coverage, survey mode and wording before comparing waves. Dots locate small or partially covered areas. The UK profile preserves each survey’s actual geography.") + "</p><p>" + tr("公开版仅展示来源核查中选入的记录，地区或年份的空缺表示本版没有收录。CNNIC 另公布 2026 年上半年平台测算为“超过 50%”。", "A blank means this edition has no estimate for that area and year. CNNIC separately reported a platform-based threshold above 50% for the first half of 2026.") + "<a href=\"https://www.cnnic.cn/n4/2026/1008/c88-11704.html\" target=\"_blank\" rel=\"noopener noreferrer\">" + tr("CNNIC 原文", "CNNIC report") + "</a></p><p>" + tr("本版对选定数据重新制表、绘图并翻译指标。墨尔本大学与 KPMG 研究的改编部分按 ", "The tracker reformats figures, redraws charts and translates indicator labels. Adapted Melbourne/KPMG material is shared under ") + "<a href=\"https://creativecommons.org/licenses/by-nc-sa/4.0/\">CC BY-NC-SA 4.0</a>" + tr(" 提供；欧盟与美洲开发银行的数据按 CC BY 4.0 提供。", ". EU and IDB material is shared under CC BY 4.0. ") + "<a href=\"Source_Reuse_Review.md\">" + tr("完整署名和逐项条款", "Credits and source-specific terms") + "</a>" + tr("。本版为 " + dataDate.zh + " 的资料快照。底图使用 Natural Earth 1:110m。", ". Data as of " + dataDate.long + ". Basemap: Natural Earth 1:110m. ") + "<a href=\"https://www.naturalearthdata.com/\" target=\"_blank\" rel=\"noopener noreferrer\">" + tr("底图来源", "Map source") + "</a></p></section>");
 out += '<section class="panel footnote"><h2>' + tr('地区名称','Geographic names') + '</h2><p>'
   + tr('图谱显示「中国台湾」，英文名称 Taiwan, China 沿用世界银行 WDI 的写法。调查详情和 CSV 保留各来源的地区原称。',
        'The atlas uses the World Bank WDI short name “Taiwan, China” (TWN). Survey details and the CSV retain each source’s geographic label.')
   + ' <a href="https://databank.worldbank.org/metadataglossary/world-development-indicators/country/TWN" target="_blank" rel="noopener noreferrer">'
   + tr('世界银行 WDI 词条','World Bank WDI glossary') + '</a></p></section>';
 $('#work').innerHTML=out;
}
function renderCompare(){
 const choices=Object.keys(indicators).filter(k=>comparable.has(k)).map(k=>opt(k,indicators[k][1]+' · '+sources[sourceFor(k)][0]));
 let out='<div class="filters">'+select('cmp',tr("比较指标", "Comparison indicator"),choices,state.cmp);
 const rs=rows.filter(r=>r.indicator===state.cmp), gids=orderedPlaces.filter(g=>rs.some(r=>r.geo===g)), options=[opt('',tr("选择地区", "Select area")),...gids.map(g=>opt(g,places[g][0]))];
 for(let i=0;i<3;i++)out+=select('cmpgeo'+i,(tr("地区", "Area") + " ")+(i+1),options,state.compare[i]||'');
 const selected=unique(state.compare.filter(g=>g&&gids.includes(g))),years=unique(rs.map(r=>r.year)).sort((a,b)=>a-b);
 out+='</div><section class="panel compare-panel">'+label(sourceFor(state.cmp))+'<h2>'+indicators[state.cmp][1]+'</h2><p>'+indicators[state.cmp][2]+("</p><div class=\"table-wrap section-gap\"><table><thead><tr><th>" + tr("地区", "Area") + "</th>")+years.map(y=>'<th class="num">'+y+'</th>').join('')+'</tr></thead><tbody>'+selected.map(g=>'<tr><td><button class="plain" data-geo="'+g+'">'+places[g][0]+'</button></td>'+years.map(y=>{const r=rs.find(r=>r.geo===g&&r.year===y);return '<td class="num">'+(r?("<a title=\"" + tr("原始资料", "Original source") + "\" href=\"")+esc(r.url)+'" target="_blank" rel="noopener noreferrer">'+pct(r.value)+'</a>':'—')+'</td>'}).join('')+'</tr>').join('')+("</tbody></table></div><p>" + tr("“—” 表示该波未收录。点击数值查看出处。", "A dash indicates a missing observation. Select a value to open its source."))+(selected.includes('IND')&&state.cmp==='benefits'?tr("印度 2026 年访问方式改变，不能直接解释为态度变化。", "India changed interview mode in 2026; the difference may reflect survey design."):'')+'</p></section>';
 $('#work').innerHTML=out;
}
function initCompare(k){state.cmp=k;if(k!=='scatter'){const available=orderedPlaces.filter(g=>rows.some(r=>r.indicator===k&&r.geo===g));state.compare=unique([...state.compare.filter(g=>available.includes(g)),...['CHN','USA','IDN'].filter(g=>available.includes(g)),...available]).slice(0,3)}}
document.addEventListener('click',e=>{
 if (e.target.closest('.brand')) {
   if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
   e.preventDefault();
   Object.assign(state, homeView);
   render();
   window.scrollTo(0, 0);
   return;
 }
 const el=e.target.closest('[data-tab],[data-src],[data-geo],[data-feature]');if(!el)return;
 const {tab,src,geo,feature}=el.dataset;
 if(tab)switchTab(tab);else if(geo)goPlace(geo);else if(src){state.src=src;state.metric='all';state.year='all';render()}
 else if(feature)goMetric(feature);
});
document.addEventListener('change',e=>{
 const id=e.target.id,v=e.target.value;
 if(id==='source'){state.src=v;state.metric='all';state.year='all'}
 else if(id==='metric'){state.metric=v;state.year=v==='all'?'all':Math.max(...rows.filter(r=>r.indicator===v).map(r=>r.year))}
 else if(id==='year')state.year=v;
 else if(id==='geo'){state.geo=v;state.topic='all'}
 else if(id==='topic')state.topic=v;
 else if(id==='cmp')initCompare(v);
 else if(id.startsWith('cmpgeo'))state.compare[Number(id.slice(-1))]=v;
 else return;render();document.getElementById(id)?.focus({preventScroll:true});
});
function localDetail(value) {
 return tr(detailsZh[value] || value, value);
}
function applyLanguage(){
 const english=language()==='en';
 $('.stamp').textContent=tr('数据更新 · '+dataDate.zh,'Updated '+dataDate.short);
 $('.footer span:last-child').textContent=tr('数据截至 '+dataDate.zh+' · 非商业研究版',dataDate.short+' · Noncommercial research edition');
 sources=Object.fromEntries(Object.entries(catalog.sources).map(([key, entry])=>{
   const [name,title,description]=catalog.en.sources[key];
   return [key,english?[name,title,entry[2],entry[3],description,entry[5]]:entry];
 }));
 indicators=english?catalog.en.indicators:catalog.indicators;
 places=Object.fromEntries(Object.entries(atlas.places).map(([key,names])=>[key,english?[names[1],names[0]]:names]));
 orderedPlaces=Object.keys(places).sort((a,b)=>asc(places[a][0],places[b][0]));
$('#scope').textContent=Object.keys(sources).length+(" " + tr("个调查项目，", "surveys, "))+Object.keys(places).length+(" " + tr("个国家和地区，", "countries and areas, "))+rows.length+(" " + tr("条公开观测。按地查看公众如何评价、信任和使用 AI。", "public observations. Explore how people view, trust and use AI."));
render();
}
window.addEventListener("trackerlanguagechange",applyLanguage);
applyLanguage();
}
