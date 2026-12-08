const languageButtons = document.querySelectorAll('[data-language]');
const language = () => document.documentElement.lang;
const tr = (zh, en) => language() === 'en' ? en : zh;
function updatePageLanguage(){
  for (const button of languageButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language()));
  }
  document.title = tr('全球 AI 态度图谱', 'AI Attitudes Atlas');
  document.querySelector('h1').textContent = document.title;
  document.querySelector('.brand').setAttribute('aria-label', tr('AI Attitudes Atlas 首页', 'AI Attitudes Atlas home'));
  document.querySelector('.download').textContent = tr('下载公开数据 CSV', 'Download CSV');
  document.querySelector('#tabs').setAttribute('aria-label',tr('视图','Views'));
  document.querySelector('#reuse-review').textContent = tr('来源、署名与许可','Sources, credits & terms');
  // app.js adds the data date from catalog.json to the stamp and footer once the data loads.
  document.querySelector('.footer span:last-child').textContent = tr('非商业研究版','Noncommercial research edition');
}
try {
  const saved = localStorage.getItem('tracker-language');
  if (saved === 'en' || saved === 'zh-CN') document.documentElement.lang = saved;
} catch {}
updatePageLanguage();
document.querySelector('#work').textContent = tr('正在载入公开数据…','Loading public data…');
for (const button of languageButtons) {
  button.addEventListener('click', () => {
    if (button.dataset.language === language()) return;
    document.documentElement.lang = button.dataset.language;
    try { localStorage.setItem('tracker-language', language()); } catch {}
    updatePageLanguage();
    window.dispatchEvent(new Event('trackerlanguagechange'));
  });
}
