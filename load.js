async function loadTracker() {
  const [csv, geography, catalog, detailsZh] = await Promise.all(
    ['observations.csv', 'geography.json', 'catalog.json', 'details.zh.json'].map(async path => {
      const response = await fetch(path);
      if (!response.ok) throw new Error(path);
      return path.endsWith('.csv') ? response.text() : response.json();
    })
  );
  startTracker({...geography, rows: parseCSV(csv)}, catalog, detailsZh);
}

loadTracker().catch(() => {
  const work = document.querySelector('#work');
  if (location.protocol === 'file:') {
    work.textContent = tr('请通过本地 Web 服务器打开此文件夹（启动命令见 README），或直接使用 Excel 打开 observations.csv。', 'Open this folder through a local web server, as described in the README, or open observations.csv in Excel.');
  } else {
    // The footer is drawn only once the data load, so the message carries its own link to the CSV.
    work.innerHTML = `<p class="frame loading">${tr('公开数据加载失败，请刷新页面。', 'Data could not be loaded. Refresh the page.')} <a href="observations.csv" download>${tr('下载公开数据（CSV）', 'Download the CSV')}</a></p>`;
  }
});
