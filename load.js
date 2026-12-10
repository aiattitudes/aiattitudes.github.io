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
    ? tr('请通过本地 Web 服务器打开此文件夹（启动命令见 README），或直接使用 Excel 打开 observations.csv。', 'Open this folder through a local web server, as described in the README, or open observations.csv in Excel.')
    : tr('公开数据加载失败，请刷新页面，或通过页首链接下载 CSV 文件。','Data could not be loaded. Refresh the page or download the CSV above.');
});
