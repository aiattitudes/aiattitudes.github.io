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
  document.querySelector('#work').textContent = location.protocol === 'file:'
    ? tr('请用本地网页服务器打开这个文件夹（README 里有启动命令），或者直接用 Excel 打开 observations.csv。', 'Open this folder through a local web server, as described in the README, or open observations.csv in Excel.')
    : tr('公开数据加载失败，请刷新页面，或使用页首链接下载 CSV。','Data could not be loaded. Refresh the page or download the CSV above.');
});
