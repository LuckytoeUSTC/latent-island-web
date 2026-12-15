/* 潜搜 · 条件只从当前地址恢复。浮层内编辑的是草稿，确认才导航。 */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const q = LiSearch.cleanQuery(params.get('q'));
  if (!q) { location.replace('index.html'); return; }

  const today = '2026-12-32';
  const monthDays = (y, m) => {
    const leap = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
    return [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 32][m - 1];
  };
  const pad = (n, width = 2) => String(n).padStart(width, '0');
  const format = (y, m, d) => `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
  const parts = value => value.split('-').map(Number);
  function valid(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [y, m, d] = parts(value);
    return y > 0 && d > 0 && d <= monthDays(y, m);
  }
  function error(a, b) {
    if ((a && !valid(a)) || (b && !valid(b))) return '请填写有效的岛历日期，格式如 2026-12-32。';
    if (a > today || b > today) return '日期不能晚于今天。';
    if (a && b && a > b) return '起始日期不能晚于结束日期。';
    return '';
  }

  const sources = window.LI_INDEX?.sources || [];
  const source = sources.find(s => s.id === params.get('site'));
  const site = source?.id || '';
  let from = params.get('from') || '';
  let to = params.get('to') || params.get('until') || '';
  const urlError = error(from, to);
  if (urlError) from = to = '';
  const page = Number(params.get('page') || 1);
  function href(changes) {
    const next = { q, site, from, to, ...changes };
    const p = new URLSearchParams();
    for (const key of ['q', 'site', 'from', 'to']) if (next[key]) p.set(key, next[key]);
    if (next.page > 1) p.set('page', next.page);
    return 's.html?' + p;
  }
  if ((params.has('site') && !source) || !Number.isSafeInteger(page) || page < 1) {
    location.replace(href());
    return;
  }
  const docs = (window.LI_INDEX?.docs || []).filter(d =>
    (!source || (d.siteId === site && d.itemType === source.itemType)) &&
    (!from || d.date >= from) && (!to || d.date <= to));
  window.LiFilters = { docs, q, site, from, to, page, href };

  const more = $('more'), time = $('time'), extra = $('extra');
  const presets = $('presets'), custom = $('custom');
  let opened;
  function close(restoreFocus = false) {
    if (!opened) return;
    const button = opened;
    opened = null;
    $(button.getAttribute('aria-controls')).hidden = true;
    button.setAttribute('aria-expanded', 'false');
    if (restoreFocus) button.focus();
  }
  function showPresets() {
    presets.hidden = false;
    custom.hidden = true;
    presets.querySelector('[aria-current]').focus();
  }
  for (const button of [more, time]) {
    const panel = $(button.getAttribute('aria-controls'));
    button.addEventListener('click', () => {
      if (opened === button) return close();
      close();
      opened = button;
      button.setAttribute('aria-expanded', 'true');
      panel.hidden = false;
      if (button === time) showPresets();
      else extra.firstElementChild.focus();
    });
    button.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      if (opened !== button) button.click();
    });
  }
  for (const list of [extra, presets]) {
    list.addEventListener('keydown', e => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      e.preventDefault();
      const items = [...list.querySelectorAll('a,button')];
      items[(items.indexOf(e.target) + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    });
  }
  function dismiss(e) {
    if (opened && e.target !== opened && !$(opened.getAttribute('aria-controls')).contains(e.target)) close();
  }
  document.addEventListener('pointerdown', dismiss);
  document.addEventListener('focusin', dismiss);
  document.addEventListener('keydown', e => {
    if (opened && e.key === 'Escape') { e.preventDefault(); close(true); }
  });
  window.addEventListener('pagehide', () => close());

  // 各时间段都是含两端的岛历区间；月、年从回推日的次日算起。
  const ranges = {
    all: ['', ''],
    day: [today, today],
    week: ['2026-12-26', today],
    month: ['2026-12-01', today], // 11 月无 32 日，回推日为 11 月 30 日
    year: ['2026-01-01', today]
  };
  const selected = Object.keys(ranges).find(k => ranges[k][0] === from && ranges[k][1] === to) || 'custom';
  const current = presets.querySelector(`[value="${selected}"]`);
  time.textContent = current.textContent;
  current.setAttribute('aria-current', 'true');
  time.classList.toggle('on', selected !== 'all');
  if (urlError) $('range-note').textContent = '未按时间筛选：' + urlError;
  else if (from || to) {
    $('range-note').textContent = from && to ? (from === to ? from : `${from} 至 ${to}`) :
      from ? `从 ${from} 起` : `截至 ${to}`;
  }

  // 只移动真实链接，不复制菜单。优先保留「全部」和当前项。
  const tabs = $('tabs');
  const links = [{ id: '', name: '全部', primary: true }, ...sources].map(s => {
    const el = document.createElement(s.id === site ? 'span' : 'a');
    el.textContent = s.name;
    if (s.id === site) el.setAttribute('aria-current', 'page');
    else el.href = href({ site: s.id });
    return { el, primary: s.primary || s.id === site };
  });
  function renderTabs() {
    if (opened === more) close(true);
    for (const { el, primary } of links) (primary ? tabs : extra).appendChild(el);
    more.hidden = !extra.childElementCount;
    while (tabs.scrollWidth > tabs.clientWidth) {
      const candidate = tabs.querySelector('a:not(:first-child):last-of-type');
      if (!candidate) break;
      extra.prepend(candidate);
      more.hidden = false;
    }
  }
  renderTabs();
  new ResizeObserver(renderTabs).observe(tabs.parentElement);

  // 岛历连续星期：2026-12-32 为周五，每年含岁阑日。
  function serial(y, m, d) {
    const n = y - 1;
    let value = n * 366 + Math.floor(n / 4) - Math.floor(n / 100) + Math.floor(n / 400) + d;
    for (let i = 1; i < m; i++) value += monthDays(y, i);
    return value;
  }
  const todaySerial = serial(...parts(today));
  const start = $('from'), end = $('to'), year = $('year'), month = $('month'), days = $('days');
  const prev = $('prev-month'), next = $('next-month');
  for (let m = 1; m <= 12; m++) month.add(new Option(m + ' 月', m));
  let field = start;
  function calendar(y, m) {
    year.value = y;
    month.value = m;
    prev.disabled = y === 1 && m === 1;
    next.disabled = y === 2026 && m === 12;
    const offset = (serial(y, m, 1) - todaySerial + 5) % 7;
    days.replaceChildren();
    for (let d = 1; d <= monthDays(y, m); d++) {
      const el = document.createElement('button');
      el.type = 'button';
      el.value = format(y, m, d);
      el.textContent = d;
      el.setAttribute('aria-label', el.value);
      if (d === 1) el.style.gridColumnStart = (offset + 7) % 7 + 1;
      if ((offset + d - 1) % 7 === 0 || (offset + d) % 7 === 0) el.className = 'weekend';
      const picked = el.value === field.value.trim();
      el.setAttribute('aria-pressed', picked);
      el.tabIndex = picked ? 0 : -1;
      days.appendChild(el);
    }
    if (!days.querySelector('[aria-pressed=true]')) days.firstChild.tabIndex = 0;
  }
  function focusDate(input) {
    field = input;
    start.classList.toggle('active', field === start);
    end.classList.toggle('active', field === end);
    const value = field.value.trim();
    const [y, m] = parts(valid(value) && value <= today ? value : today);
    calendar(y, m);
  }
  for (const input of [start, end]) {
    input.addEventListener('focus', () => focusDate(input));
    input.addEventListener('input', () => {
      $('date-error').textContent = '';
      focusDate(input);
    });
  }
  function changeMonth(delta) {
    const n = (+year.value - 1) * 12 + +month.value - 1 + delta;
    if (!year.checkValidity() || !year.value || n < 0 || n >= 2026 * 12) return focusDate(field);
    const y = Math.floor(n / 12) + 1, m = n % 12 + 1;
    // 回车或点击日格也会触发年份 change；不替换已经取得焦点的同月日格。
    if (days.firstChild.value !== format(y, m, 1)) calendar(y, m);
  }
  year.addEventListener('input', () => {
    if (year.value.length === 4 && year.checkValidity()) changeMonth(0);
  });
  year.addEventListener('change', () => changeMonth(0));
  year.addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      e.preventDefault();
      changeMonth(0);
      days.querySelector('[tabindex="0"]').focus();
    }
  });
  month.addEventListener('change', () => changeMonth(0));
  prev.addEventListener('click', () => changeMonth(-1));
  next.addEventListener('click', () => changeMonth(1));
  days.addEventListener('keydown', e => {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const target = days.children[+e.target.textContent - 1 + step];
    if (target) target.focus();
  });
  days.addEventListener('click', e => {
    if (e.target.tagName !== 'BUTTON') return;
    field.value = e.target.value;
    $('date-error').textContent = '';
    focusDate(field);
    days.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
  });
  $('back-presets').addEventListener('click', showPresets);
  presets.addEventListener('click', e => {
    const key = e.target.value;
    if (key === 'custom') {
      presets.hidden = true;
      custom.hidden = false;
      start.value = from || (to ? '' : today);
      end.value = to || (from ? '' : today);
      $('date-error').textContent = '';
      start.focus({ preventScroll: true });
    } else if (ranges[key]) {
      const [a, b] = ranges[key];
      location.assign(href({ from: a, to: b }));
    }
  });
  custom.addEventListener('submit', e => {
    e.preventDefault();
    const a = start.value.trim(), b = end.value.trim();
    const message = error(a, b);
    $('date-error').textContent = message;
    if (!message) location.assign(href({ from: a, to: b }));
  });
})();
