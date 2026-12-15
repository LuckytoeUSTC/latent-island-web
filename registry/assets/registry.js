(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const today = '2026-12-32';
  function islandDate(value) {
    const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value.trim());
    if (!match) return null;
    const [, y, m, d] = match.map(Number);
    const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    const last = [0, 31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 32][m];
    if (!y || !last || d < 1 || d > last) return null;
    return `${match[1]}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  // 公开案卷和报告人留存件分开。案卷始终来自表内原始行。
  const records = Array.from($('rec-body').rows, row => {
    const [id, date, summary, status] = Array.from(row.cells, cell => cell.textContent);
    row.querySelector('a').setAttribute('aria-label', `查阅案卷：${id}`);
    return {id, date, summary, status, row};
  });
  const filters = ['f-id', 'f-date-from', 'f-date-to', 'f-status', 'f-kw'].map($);
  function filter() {
    const values = filters.map(field => field.value.trim());
    const [id, start, end, status, keyword] = values;
    const from = islandDate(start);
    const to = islandDate(end);
    let error = '';
    if ((start && !from) || (end && !to)) error = '请按年-月-日填写有效日期，如 2026-12-32。';
    else if (from > today || to > today) error = '登记日期不得晚于 2026-12-32。';
    else if (from && to && from > to) error = '起始日期不得晚于截止日期。';
    $('range-error').textContent = error;
    if (error) return;
    let count = 0;
    for (const r of records) {
      r.row.hidden = !r.id.includes(id) || (from && r.date < from) || (to && r.date > to)
        || (status && r.status !== status) || !r.summary.toLowerCase().includes(keyword.toLowerCase());
      if (!r.row.hidden) count++;
    }
    $('stats').textContent = `共 ${records.length} 件，符合条件 ${count} 件`;
    $('no-res').hidden = count !== 0;
    try { history.replaceState({filters: values}, ''); } catch {}
  }
  filters.forEach(field => field.addEventListener('input', filter));
  $('clear').onclick = () => {
    filters.forEach(field => { field.value = ''; });
    filter();
  };
  filters.forEach((field, index) => { field.value = history.state?.filters?.[index] || ''; });
  filter();

  const prefix = 'li:registry:copy:';
  const fields = {occurred:'发生日期', period:'发生时段', place:'发生地点', description:'现象描述'};
  const mine = $('mine');
  const copies = $('copies');
  function showCopies(message = '', latest = '') {
    const open = new Set(Array.from(copies.querySelectorAll('details[open]'), d => d.dataset.key));
    const list = document.createDocumentFragment();
    let unreadable = false;
    try {
      const keys = Object.keys(localStorage).filter(k => k.startsWith(prefix)).sort().reverse();
      for (const key of keys) {
        let data;
        try { data = JSON.parse(localStorage.getItem(key)); } catch { unreadable = true; continue; }
        if (!data || Object.keys(fields).some(id => typeof data[id] !== 'string')) {
          unreadable = true;
          continue;
        }
        const entry = document.createElement('details');
        entry.dataset.key = key;
        entry.open = key === latest || open.has(key);
        const summary = document.createElement('summary');
        summary.textContent = `${data.occurred}　${data.place}　${data.period}`;
        const body = document.createElement('p');
        body.textContent = `异常现象登记单（报告人留存）\n填表日期：${today}\n`
          + Object.entries(fields).map(([id, label]) => `${label}：${data[id]}`).join('\n');
        const download = document.createElement('button');
        download.type = 'button';
        download.textContent = '下载登记单';
        download.onclick = () => {
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob(['\ufeff', body.textContent], {type:'text/plain;charset=utf-8'}));
          a.download = `异常现象登记单-${data.occurred}.txt`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 30000);
        };
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.textContent = '删除留存件';
        remove.onclick = () => {
          if (!confirm('确定删除此份登记单？删除后无法恢复。')) return;
          try {
            localStorage.removeItem(key);
          } catch {
            $('saved-info').textContent = '未能删除，请重试。';
            return;
          }
          showCopies('已删除该留存件。');
          mine.querySelector('summary').focus();
        };
        entry.append(summary, body, download, remove);
        list.append(entry);
      }
    } catch { unreadable = true; }
    const count = list.childElementCount;
    copies.replaceChildren(list);
    $('saved-count').textContent = unreadable ? '' : `（${count}）`;
    $('saved-info').textContent = message + (unreadable ? '有登记单无法读取，请稍后重试。'
      : count ? '留存件未送交登记处。正式登记方式见办事说明。' : '暂无留存件。');
  }
  $('report').onsubmit = event => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = $('report-error');
    function fail(msg, field) {
      error.textContent = msg;
      field?.focus();
    }
    const data = {};
    for (const [id, label] of Object.entries(fields)) {
      data[id] = $(id).value.trim();
      if (!data[id]) return fail(`请填写${label}。`, $(id));
      if (id === 'occurred') {
        data[id] = islandDate(data[id]);
        if (!data[id]) return fail('请填写有效发生日期，如 2026-12-32。', $(id));
        if (data[id] > today) return fail('发生日期不得晚于填表日期。', $(id));
      }
    }
    const key = prefix + Date.now() + '-' + crypto.getRandomValues(new Uint32Array(1))[0];
    try {
      localStorage.setItem(key, JSON.stringify(data));
    } catch {
      return fail('未能保存登记单。请保留所填内容，稍后再试。');
    }
    error.textContent = '';
    form.reset();
    $('register').open = false;
    mine.open = true;
    showCopies('登记单已保存。', key);
    mine.querySelector('summary').focus();
    mine.scrollIntoView({block:'start'});
  };
  showCopies();
  window.addEventListener('storage', e => { if (!e.key || e.key.startsWith(prefix)) showCopies(); });
  window.addEventListener('pageshow', e => {
    if (e.persisted) { showCopies(); filter(); }
  });
})();
