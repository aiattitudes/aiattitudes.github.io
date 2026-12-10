// Interface language: English (en) by default, or Chinese (zh-CN); index.html sets the default and
// the reader's choice is remembered between visits.
// app.js redraws the page when the language changes.
const languageButtons = document.querySelectorAll('[data-language]');
const language = () => document.documentElement.lang;
const tr = (zh, en) => language() === 'en' ? en : zh;
function updatePageLanguage() {
  for (const button of languageButtons) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language()));
  }
  document.title = tr('全球 AI 态度图谱 | AI Attitudes Atlas', 'AI Attitudes Atlas | 全球 AI 态度图谱');
  document.querySelector('.skip').textContent = tr('跳到正文', 'Skip to content');
  document.querySelector('.brand').setAttribute('aria-label', tr('全球 AI 态度图谱首页', 'AI Attitudes Atlas home'));
  document.querySelector('.brand b').textContent = tr('全球 AI 态度图谱', 'AI Attitudes Atlas');
  document.querySelector('.brand small').textContent = tr('AI Attitudes Atlas', '全球 AI 态度图谱');
  document.querySelector('#nav').setAttribute('aria-label', tr('网站导航', 'Main sections'));
}
try {
  const saved = localStorage.getItem('tracker-language');
  if (saved === 'en' || saved === 'zh-CN') document.documentElement.lang = saved;
} catch {}
updatePageLanguage();
document.querySelector('#work').innerHTML = `<p class="frame loading">${tr('正在加载数据…', 'Loading the data…')}</p>`;
for (const button of languageButtons) {
  button.addEventListener('click', () => {
    if (button.dataset.language === language()) return;
    document.documentElement.lang = button.dataset.language;
    try { localStorage.setItem('tracker-language', language()); } catch {}
    updatePageLanguage();
    window.dispatchEvent(new Event('trackerlanguagechange'));
  });
}
