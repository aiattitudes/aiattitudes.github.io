// Interface language: English (en) by default, or Chinese (zh-CN). index.html sets the default; a
// browser whose first preferred language is Chinese opens in Chinese; a choice made with the switch
// is remembered between visits and wins over both.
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
  // The Chinese page shows the English name under its own; the English page shows its name alone.
  const subtitle = document.querySelector('.brand small');
  subtitle.textContent = 'AI Attitudes Atlas';
  subtitle.hidden = language() === 'en';
  document.querySelector('#nav').setAttribute('aria-label', tr('网站导航', 'Main sections'));
}
let savedLanguage = null;
try { savedLanguage = localStorage.getItem('tracker-language'); } catch {}
if (savedLanguage === 'en' || savedLanguage === 'zh-CN') document.documentElement.lang = savedLanguage;
else if (/^zh\b/i.test((navigator.languages || [])[0] || navigator.language || '')) document.documentElement.lang = 'zh-CN';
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
