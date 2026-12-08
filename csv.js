// Read quoted CSV records, including commas, doubled quotes and multiline notes.
function parseCSV(text) {
  const records = [];
  let record = [], field = '', quoted = false;
  text = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && c === ',') {
      record.push(field);
      field = '';
    } else if (!quoted && (c === '\r' || c === '\n')) {
      if (c === '\r' && text[i + 1] === '\n') i++;
      record.push(field);
      records.push(record);
      record = [];
      field = '';
    } else {
      field += c;
    }
  }
  if (quoted) throw new Error('Unclosed CSV field');
  if (field || record.length) records.push([...record, field]);
  const columns = records.shift();
  return records.map(cells => {
    if (cells.length !== columns.length) throw new Error('Invalid CSV row');
    const r = Object.fromEntries(columns.map((name, i) => [name, cells[i]]));
    if (r.public !== '1' || !r.value.trim() || !Number.isFinite(Number(r.value)) ||
        Number(r.value) < 0 || Number(r.value) > 100) throw new Error('Invalid public observation');
    return {...r, value: Number(r.value), year: Number(r.year), breakBefore: r.breakBefore === '1'};
  });
}
