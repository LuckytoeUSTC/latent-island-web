(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const watchKey = id => 'li:tanshi:watch:' + id;
  const noteKey = id => 'li:tanshi:note:' + id;
  function notes(id) {
    const raw = localStorage.getItem(noteKey(id));
    if (raw === null) return [];
    const rows = JSON.parse(raw);
    if (!Array.isArray(rows) || rows.some(n => !n || typeof n.text !== 'string'
      || typeof n.at !== 'string' || (n.price != null && !['string','number'].includes(typeof n.price)))) {
      throw new Error('无法读取记事');
    }
    return rows;
  }
  function islandStamp() {
    const clock = new Date();
    return '12月32日 ' + [clock.getHours(), clock.getMinutes()].map(n => String(n).padStart(2,'0')).join(':');
  }
  function element(tag, text, className) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  }
  function refreshOnReturn(render) {
    window.addEventListener('pageshow', render);
    window.addEventListener('storage', event => {
      if (!event.key || event.key.startsWith('li:tanshi:')) render();
    });
  }

  function initIndex() {
    const cards = Array.from($('grid').querySelectorAll('.item'));
    const chips = Array.from($('cats').querySelectorAll('button'));
    const input = $('q');
    const normalize = text => text.normalize('NFKC').toLowerCase().replace(/\s+/g, '');
    const items = cards.map(card => ({
      card, id: card.pathname.split('/').pop().replace(/\.html$/, ''),
      haystack: normalize(card.dataset.text + ' ' + card.textContent)
    }));
    let category;

    function filter() {
      const terms = input.value.trim().split(/\s+/).map(normalize);
      let count = 0;
      for (const {card, haystack} of items) {
        const visible = (category === 'all' || category === card.dataset.cat)
          && terms.every(word => haystack.includes(word));
        card.style.display = visible ? '' : 'none';
        if (visible) count++;
      }
      for (const chip of chips) {
        const selected = chip.dataset.cat === category;
        chip.classList.toggle('on', selected);
        chip.setAttribute('aria-pressed', String(selected));
      }
      $('shown').querySelector('b').textContent = count;
      $('nofit').classList.toggle('show', !count);
    }
    function restore() {
      const state = history.state;
      const target = location.hash.startsWith('#c-') ? location.hash.slice(3) : state?.category;
      category = chips.some(c => c.dataset.cat === target) ? target : 'all';
      input.value = state?.query || '';
      filter();
    }
    function apply() {
      filter();
      const hash = category === 'all' ? '' : '#c-' + category;
      try {
        history.replaceState({category, query:input.value}, '', location.href.split('#')[0] + hash);
      } catch {}
    }
    input.oninput = apply;
    $('searchform').onsubmit = event => {
      event.preventDefault();
      apply();
      const result = cards.find(card => card.style.display !== 'none');
      (result || $('reset-search')).focus();
    };
    for (const chip of chips) chip.onclick = () => { category = chip.dataset.cat; apply(); };
    $('reset-search').onclick = () => {
      category = 'all';
      input.value = '';
      apply();
      input.focus();
    };
    // 同页锚点跳往记事汇总时，沿用此前的筛选条件。
    window.addEventListener('hashchange', () => {
      if (location.hash === '#mebox') {
        try { history.replaceState({category, query:input.value}, ''); } catch {}
      } else restore();
    });
    window.addEventListener('pageshow', restore);
    restore();

    function renderMarks() {
      const box = $('mebox');
      const list = box.querySelector('ul');
      list.replaceChildren();
      let unreadable = false;
      // 只展示实有货页；同件货的关注和记事合并，直达其记事处。
      for (const {id, card} of items) {
        let watched = false;
        let count = 0;
        try { watched = !!localStorage.getItem(watchKey(id)); } catch { unreadable = true; }
        try { count = notes(id).length; } catch { unreadable = true; }
        if (!watched && !count) continue;
        const row = document.createElement('li');
        if (watched) row.append(element('span', '盯着', 'kind'));
        if (count) row.append(element('span', `写过 ${count} 条`, 'kind'));
        const link = element('a', card.querySelector('h3').textContent);
        link.href = card.getAttribute('href') + '#talkbox';
        row.append(link);
        list.append(row);
      }
      box.querySelector('.none').hidden = unreadable || !!list.childElementCount;
      box.querySelector('.warning').textContent = unreadable ? '有记号读不出来，稍后再来看看。' : '';
    }
    renderMarks();
    refreshOnReturn(renderMarks);
  }

  function initItem(box) {
    const {id, title} = box.dataset;
    const form = $('noteForm');
    const list = $('mylist');
    const status = document.createElement('p');
    status.setAttribute('role', 'status');
    box.insertBefore(status, list);
    function feedback(text, error = false) {
      status.classList.toggle('warning', error);
      status.textContent = text;
    }

    const watch = $('watchbtn') || element('button', '', 'watchbtn');
    if (!form) {
      // 已成交的货页只允许取消原有关注，不再增加记号或出价。
      watch.id = 'watchbtn';
      watch.type = 'button';
      box.insertBefore(watch, status);
    }
    function paintWatch() {
      let on;
      try { on = !!localStorage.getItem(watchKey(id)); } catch {
        watch.hidden = !form;
        watch.removeAttribute('aria-pressed');
        watch.textContent = '重读关注状态';
        return;
      }
      watch.hidden = !form && !on;
      watch.classList.toggle('on', on);
      watch.setAttribute('aria-pressed', String(on));
      watch.textContent = on ? '★ 已盯着，取消' : '☆ 盯着这件';
    }
    watch.onclick = () => {
      try {
        const key = watchKey(id);
        if (!watch.hasAttribute('aria-pressed')) {
          localStorage.getItem(key);
          feedback('已重新读取关注状态。');
        } else if (localStorage.getItem(key)) {
          localStorage.removeItem(key);
          feedback('已取消关注。');
        } else if (form) {
          localStorage.setItem(key, title);
          feedback('已记下，可从摊上首页翻看。');
        }
      } catch { feedback('关注状态没能保存，请稍后重试。', true); }
      paintWatch();
    };

    function renderNotes() {
      list.replaceChildren(element('h3', '你在这件货底下写过的话'));
      let rows;
      try { rows = notes(id); } catch {
        list.append(element('p', '原来的记事读不出来，请稍后再试。', 'warning'));
        return;
      }
      if (!rows.length) list.append(element('p', form ? '还没记过。' : '之前没有留下记事。', 'empty'));
      for (const [index, note] of rows.entries()) {
        const row = element('div', '', 'note');
        const time = element('p', `我 · ${note.at}`, 'when');
        const remove = element('button', '删除');
        remove.type = 'button';
        remove.setAttribute('aria-label', `删除第 ${index + 1} 条记事`);
        remove.onclick = () => {
          if (!confirm('确定删除这条记事？')) return;
          try {
            const current = notes(id);
            if (JSON.stringify(current) !== JSON.stringify(rows)) {
              feedback('记事有变动，请重新核对。', true);
            } else {
              current.splice(index, 1);
              if (current.length) localStorage.setItem(noteKey(id), JSON.stringify(current));
              else localStorage.removeItem(noteKey(id));
              feedback('已删除。');
            }
          } catch { feedback('没能删除，请稍后重试。', true); }
          renderNotes();
        };
        time.append(remove);
        row.append(time);
        if (note.price) row.append(element('span', `出价 ${note.price} 元`, 'bid'));
        row.append(note.text);
        list.insertBefore(row, list.children[1] || null);
      }
    }
    const refresh = () => { paintWatch(); renderNotes(); };
    refresh();
    refreshOnReturn(refresh);
    if (!form) return;
    const textInput = $('noteText');
    const priceInput = $('notePrice');
    textInput.setAttribute('aria-label', '给自己留句话');
    priceInput.inputMode = 'numeric';
    form.noValidate = true;
    form.onsubmit = event => {
      event.preventDefault();
      const text = textInput.value.trim();
      const price = priceInput.value;
      if (!priceInput.validity.valid || (price && (!/^\d+$/.test(price) || !Number.isSafeInteger(Number(price))))) {
        feedback('出价请填正整数，单位为元。', true);
        priceInput.focus();
        return;
      }
      if (!text && !price) {
        feedback('请写点话，或者填个价钱。', true);
        textInput.focus();
        return;
      }
      try {
        const rows = notes(id);
        rows.push({title, at:islandStamp(), text, price});
        localStorage.setItem(noteKey(id), JSON.stringify(rows));
      } catch {
        feedback('没能记下，请保留原文，稍后再试。', true);
        return;
      }
      form.reset();
      feedback('已记在这件货下面。');
      renderNotes();
    };
  }
  if ($('grid')) initIndex();
  if ($('talkbox')) initItem($('talkbox'));
})();
