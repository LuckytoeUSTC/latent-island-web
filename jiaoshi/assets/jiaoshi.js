(() => {
  'use strict';
  const $ = (selector, parent = document) => parent.querySelector(selector);
  const prefix = 'li:jiaoshi:';
  const topicsKey = prefix + 'topics';
  const draftKey = prefix + 'draft:new';
  const replyKey = id => prefix + 'replies:' + id;
  const favKey = id => prefix + 'fav:' + id;
  const savedTopicKey = id => prefix + 'favtopic:' + id;
  const node = document.body.dataset.node;
  const topic = document.body.dataset.topic;
  // 岁阑日最后一班船的记录已到 23:58。同一分钟内按落笔次序排。
  const stamp = '2026-12-32 23:59';
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2);
  const topicHref = id => /^\d{4}$/.test(id) ? `t/${id}.html` : (node ? '../' : '') + 'index.html#topic-' + id;

  function el(tag, cls, text) {
    const item = document.createElement(tag);
    if (cls) item.className = cls;
    if (text != null) item.textContent = text;
    return item;
  }
  function link(cls, title, url) {
    const a = el('a', cls, title);
    a.href = url;
    return a;
  }
  function button(cls, label, onClick) {
    const btn = el('button', cls, label);
    btn.type = 'button';
    btn.addEventListener('click', onClick);
    return btn;
  }

  // 读失败只降级当前组件；写入前重新读取，避免用空列表覆盖旧记录。
  function read(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  }
  function save(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
      return true;
    } catch { return false; }
  }
  function readArray(key) {
    const data = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(data)) throw new Error('记录格式错误');
    return data;
  }
  function items(key) {
    try { return readArray(key); } catch { return []; }
  }
  function update(key, change) {
    try {
      const next = change(readArray(key));
      return save(key, next.length ? JSON.stringify(next) : null);
    } catch { return false; }
  }
  function whenChanged(render, match) {
    window.addEventListener('pageshow', event => { if (event.persisted) render(); });
    window.addEventListener('storage', event => {
      if (event.key === null || match(event.key)) render();
    });
  }
  const activityChanged = key => key === topicsKey || key.startsWith(prefix + 'replies:');

  function initFavorites() {
    const msg = $('#favmsg');
    const btn = $('#favbtn');
    if (btn) {
      const key = favKey(node);
      function paint() {
        const on = read(key) === '1';
        btn.classList.toggle('on', on);
        btn.setAttribute('aria-pressed', String(on));
        btn.textContent = on ? '已收藏（点击取消）' : '收藏节点';
      }
      btn.onclick = () => {
        if (!save(key, read(key) === '1' ? null : '1')) {
          msg.textContent = '收藏未保存，请稍后重试。';
          return;
        }
        msg.textContent = '';
        paint();
      };
      paint();
      whenChanged(paint, k => k === key);
      return;
    }
    function card(id, posts, saved) {
      const entry = Object.hasOwn(favoriteNodes, id) ? favoriteNodes[id] : null;
      const box = el('div', 'favcard');
      const head = el('div', 'fc-head');
      const actions = el('span', 'fc-actions');
      const cancel = button('favbtn', '取消收藏', () => {
        if (save(favKey(id), null)) render();
        else msg.textContent = '没能取消收藏，请稍后重试。';
      });
      cancel.setAttribute('aria-label', '取消收藏：' + (entry?.name || id));
      actions.append(cancel);
      head.append(entry ? link('fc-name', entry.name, `go/${id}.html`) : el('span', 'fc-name', '未知记录'),
        el('span', 'node-tag', id), actions);
      box.append(head, el('p', 'fc-intro', entry?.intro || '这个节点已不在目录里，可以取消收藏。'));
      if (!entry) return box;
      const list = el('ul', 'fc-threads');
      const threads = entry.threads.map(([title, url]) => ({title, url, id: url.slice(2, -5)}));
      for (const post of posts.filter(p => p.node === id)) threads.push({...post, url: topicHref(post.id)});
      threads.forEach(t => { t.order = items(replyKey(t.id)).at(-1)?.at || t.at || 0; });
      for (const t of threads.sort((a, b) => b.order - a.order)) {
        if (saved.has(t.id)) continue;
        const li = el('li');
        li.append(link('', t.title, t.url));
        list.append(li);
      }
      if (list.childElementCount) box.append(el('div', 'fc-sub', saved.size ? '其他主题' : '近期主题'), list);
      return box;
    }
    function render() {
      const ids = new Set();
      const saved = new Map();
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key?.startsWith(favKey('')) && localStorage.getItem(key) === '1') ids.add(key.slice(favKey('').length));
          if (key?.startsWith(savedTopicKey(''))) saved.set(key.slice(savedTopicKey('').length), localStorage.getItem(key));
        }
      } catch {
        msg.textContent = '暂时读不到收藏，请稍后重试。';
        return;
      }
      msg.textContent = '';
      const posts = items(topicsKey);
      const sorted = Object.keys(favoriteNodes).filter(id => ids.delete(id));
      const list = $('#favlist');
      list.replaceChildren();
      if (saved.size) {
        list.append(el('h2', 'fc-sub', '主题'));
        for (const [id, title] of [...saved].sort()) {
          const row = el('div', 'favcard');
          const head = el('div', 'fc-head');
          const cancel = button('favbtn', '取消收藏', () => {
            if (save(savedTopicKey(id), null)) render();
            else msg.textContent = '没能取消收藏，请稍后重试。';
          });
          cancel.setAttribute('aria-label', '取消收藏：' + title);
          const exists = posts.some(p => p.id === id) || Object.values(favoriteNodes).some(n => n.threads.some(t => t[1] === `t/${id}.html`));
          head.append(exists ? link('fc-name', title, topicHref(id)) : el('span', '', '主题已不可用'), cancel);
          row.append(head);
          list.append(row);
        }
      }
      if (sorted.length || ids.size) {
        list.append(el('h2', 'fc-sub', '节点'), ...sorted.concat([...ids]).map(id => card(id, posts, saved)));
      }
      $('#favempty').hidden = !!list.childElementCount;
    }
    render();
    whenChanged(render, k => k.startsWith(favKey('')) || k.startsWith(savedTopicKey('')) || activityChanged(k));
  }

  function initThanks(btn) {
    const key = btn.dataset.key;
    let last = -Infinity;
    function paint() {
      // 旧版把同一人的每一次点击都累加。任何正数都只代表本人的一次感谢。
      const on = Number(read(key)) > 0;
      btn.firstChild.nodeValue = on ? '已感谢 ' : '感谢 ';
      $('.tn', btn).textContent = on ? '1' : '0';
      btn.classList.toggle('done', on);
      btn.setAttribute('aria-pressed', String(on));
      btn.title = on ? '撤销感谢' : '感谢这层回复';
    }
    btn.onclick = () => {
      const now = performance.now();
      if (now - last < 300) return;
      const msg = $('.draftmsg', btn.parentNode);
      if (save(key, Number(read(key)) > 0 ? null : '1')) {
        last = now;
        msg.textContent = '';
        paint();
      } else msg.textContent = '感谢未保存，请稍后重试。';
    };
    return paint;
  }

  function addActions(floor, id) {
    const op = floor.classList.contains('op');
    const bar = $('.fact', floor) || el('div', 'fact');
    if (!bar.parentNode) $('.fbody', floor).append(bar);
    const msg = el('span', 'draftmsg');
    msg.setAttribute('role', 'status');
    const thanks = $('.thanks', bar);
    let paint = thanks ? initThanks(thanks) : null;
    if (op) {
      const key = savedTopicKey(id);
      const fav = button('floor-action', '收藏主题', () => {
        if (!save(key, read(key) ? null : $('.topic-head h1').textContent)) {
          msg.textContent = '收藏未保存，请稍后重试。';
          return;
        }
        msg.textContent = '';
        paint();
      });
      paint = () => {
        const on = !!read(key);
        fav.textContent = on ? '已收藏 · 取消' : '收藏主题';
        fav.setAttribute('aria-pressed', String(on));
        fav.classList.toggle('done', on);
      };
      bar.append(fav);
    } else if ($('#replybox')) {
      const target = '回 #' + floor.id.slice(1) + '：';
      bar.append(button('floor-action', '回这层', () => {
        const input = $('#replybox');
        if (!input.value.endsWith(target)) input.value += (input.value ? '\n' : '') + target;
        input.dispatchEvent(new Event('input'));
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
      }));
    }
    const share = button('floor-action', op ? '分享主题' : '分享楼层', async () => {
      const url = new URL(location.href);
      if (topic) url.hash = floor.id;
      else {
        url.search = '';
        url.hash = 'topic-' + id + (op ? '' : '-' + floor.id);
      }
      msg.replaceChildren();
      try {
        await navigator.clipboard.writeText(url.href);
        msg.textContent = '链接已复制。';
      } catch {
        const field = el('input', 'share-url');
        field.readOnly = true;
        field.setAttribute('aria-label', '手动复制链接');
        field.value = url.href;
        msg.append('请手动复制：', field);
        field.select();
      }
    });
    share.setAttribute('aria-label', op ? '分享主题' : `分享第 ${floor.id.slice(1)} 楼`);
    bar.append(share, msg);
    paint?.();
    return paint;
  }

  function myFloor(record, num, isOp) {
    const floor = el('article', 'floor mine');
    floor.id = 'f' + num;
    const body = el('div', 'fbody');
    const head = el('div', 'fhead');
    head.append(el('span', 'avatar sm mine', '我'), el('span', 'uname', '我'));
    if (isOp) head.append(el('span', 'op-tag', '楼主'));
    head.append(el('time', '', record.time));
    body.append(head, el('div', 'fcontent mine-text', record.body));
    floor.append(el('div', 'fnum', '#' + num), body);
    return floor;
  }

  function initReplies(id) {
    const input = $('#replybox');
    if (!input) return;
    const form = input.closest('.replyform');
    const msg = $('#draftmsg');
    const key = replyKey(id);
    const draft = prefix + 'draft:reply:' + id;
    const initial = document.querySelectorAll('.floor[id]').length;
    const [, count, last] = document.querySelectorAll('.thead-meta.mono span');
    const originalLast = last.textContent;
    function render() {
      const replies = items(key);
      document.querySelectorAll('.floor.mine').forEach(row => row.remove());
      replies.forEach((r, i) => {
        const floor = myFloor(r, initial + i + 1, !topic);
        form.before(floor);
        addActions(floor, id);
      });
      $('.replies-head').textContent = count.textContent = (initial + replies.length) + ' 回复';
      last.textContent = replies.length ? '最后回复 ' + replies.at(-1).time : originalLast;
    }
    input.value = read(draft) || '';
    if (input.value) msg.textContent = '已恢复草稿。';
    input.oninput = () => {
      const ok = save(draft, input.value || null);
      msg.textContent = ok ? (input.value ? '草稿已暂存。' : '') : '草稿未保存，请先保留原文。';
    };
    $('#cleardraft').onclick = () => {
      if (!save(draft, null)) { msg.textContent = '草稿未清空，请稍后重试。'; return; }
      input.value = '';
      msg.textContent = '草稿已清空。';
    };
    $('#send-reply').onclick = () => {
      const body = input.value.trim();
      if (!body || /^回 #\d+：$/.test(body)) { msg.textContent = '请先写下回复。'; return; }
      if (/^(沙发|顶|路过|留名|\+1)[。！!]*$/.test(body)) {
        msg.textContent = '请多说一句具体的理由，免得因灌水被锁。';
        return;
      }
      if (!update(key, all => [...all, {body, at: Date.now(), time: stamp}])) {
        msg.textContent = '回复未发出，原文还在，请稍后重试。';
        return;
      }
      input.value = '';
      msg.textContent = save(draft, null) ? '已回复。' : '已回复，但旧草稿未能清空。';
      render();
      form.previousElementSibling.scrollIntoView({block: 'nearest'});
    };
    render();
    return render;
  }

  function initList(home) {
    const list = $('.tlist', home);
    const q = $('#q', home);
    const originals = [...list.querySelectorAll('.trow')].map(row => ({
      row, id: $('.t-title', row).getAttribute('href').match(/(\d+)\.html$/)[1],
      count: Number($('.t-count', row).textContent), last: row.lastElementChild.textContent
    }));
    function filter() {
      const tests = LiSearch.cleanQuery(q.value).split(/\s+/).filter(Boolean).map(LiSearch.matcher);
      let shown = 0;
      const rows = list.querySelectorAll('.trow');
      rows.forEach(row => {
        const hay = (row.dataset.search || '') + ' ' + row.textContent;
        const ok = tests.every(test => test(hay.toLowerCase()));
        row.style.display = ok ? '' : 'none';
        if (ok) shown++;
      });
      $('#scount', home).textContent = shown + ' / ' + rows.length + ' 个主题';
      $('#no-topics', home).hidden = shown !== 0;
    }
    if (q) q.oninput = filter;
    function render() {
      list.querySelectorAll('.trow.mine').forEach(row => row.remove());
      const all = originals.slice();
      for (const post of items(topicsKey)) {
        if (node && post.node !== node) continue;
        const row = el('div', 'trow mine');
        row.append(el('span', 't-count'), link('t-title', post.title, topicHref(post.id)));
        if (!node) row.append(el('span', 'node-tag', post.name));
        const author = el('span', 'tmeta');
        author.append(el('b', '', '我'), ' 发于 ' + post.time);
        row.append(author, el('span', 'tmeta'));
        all.push({row, id: post.id, count: 0, last: '', at: post.at});
      }
      for (const entry of all) {
        const replies = items(replyKey(entry.id));
        const count = entry.count + replies.length;
        const indicator = $('.t-count', entry.row);
        indicator.textContent = count;
        indicator.classList.toggle('zero', !count);
        indicator.title = count + ' 回复';
        entry.row.lastElementChild.textContent = replies.length ? '最后回复 ' + replies.at(-1).time : entry.last;
        entry.order = replies.at(-1)?.at || entry.at || 0;
      }
      all.sort((a, b) => b.order - a.order);
      list.append(...all.map(entry => entry.row));
      if (node) $('.tlist-head span', list).textContent = $('.nodenav .on').textContent + ' · ' + all.length + ' 个主题';
      else filter();
    }
    render();
    whenChanged(render, activityChanged);
    return render;
  }

  function initComposer(home) {
    const toggle = $('#btn-newpost');
    const panel = $('#newpost', home);
    const title = $('#np-title', panel);
    const select = $('#np-node', panel);
    const body = $('#np-body', panel);
    const msg = $('#np-msg', panel);
    const box = $('#mydrafts', home);
    let active;
    let unsaved = false;
    function open(draft, focus = true) {
      active = draft?.id || uid();
      title.value = draft?.title || '';
      select.value = draft?.node || select.options[0].value;
      body.value = draft?.body || '';
      msg.textContent = draft?.id ? '已恢复草稿。' : '';
      panel.classList.add('open');
      toggle.textContent = '收起';
      toggle.setAttribute('aria-expanded', 'true');
      if (focus) title.focus();
    }
    function close() {
      panel.classList.remove('open');
      toggle.textContent = '写帖子';
      toggle.setAttribute('aria-expanded', 'false');
      title.value = body.value = '';
      active = null;
    }
    function remove(id) {
      return update(draftKey, all => all.filter(d => d.id !== id));
    }
    function render() {
      const drafts = items(draftKey);
      box.replaceChildren();
      if (!drafts.length) box.append(el('p', 'note', '暂无草稿'));
      drafts.forEach(d => {
        const entry = el('div', 'draft-item');
        const name = [...select.options].find(o => o.value === d.node)?.textContent || '未选节点';
        const resume = button('btn ghost', '继续写', () => {
          if (unsaved) { msg.textContent = '当前草稿未保存，请先保留原文。'; title.focus(); return; }
          open(d);
        });
        const del = button('d-del', '删除草稿', () => {
          if (!remove(d.id)) {
            if (!$('.draftmsg', entry)) entry.append(el('p', 'draftmsg', '删除失败，请稍后重试。'));
            return;
          }
          if (active === d.id) { unsaved = false; close(); }
          render();
        });
        entry.append(el('div', 'd-title', (d.title || '（无标题）') + ' → ' + name),
          el('div', 'd-body', (d.body || '').slice(0, 200)), resume, del);
        box.append(entry);
      });
    }
    toggle.onclick = () => {
      if (unsaved) { msg.textContent = '当前草稿未保存，请先保留原文。'; return; }
      if (active) close();
      else open();
    };
    panel.oninput = () => {
      const record = {id: active, title: title.value, node: select.value, body: body.value, autosaved: true};
      const empty = !record.title && !record.body;
      unsaved = !update(draftKey, all => {
        const rest = all.filter(d => d.id !== active);
        return empty ? rest : [record, ...rest];
      });
      msg.textContent = unsaved ? '草稿未保存，请先保留原文。' : empty ? '' : '草稿已暂存。';
      if (!unsaved) render();
    };
    $('#np-send', panel).onclick = () => {
      if (!active) return;
      if (!title.value.trim() || !body.value.trim() || !select.value) {
        msg.textContent = '请填写标题、节点和正文。';
        return;
      }
      const post = {id: uid(), title: title.value.trim(), node: select.value,
        name: select.selectedOptions[0].textContent, body: body.value.trim(), time: stamp, at: Date.now()};
      if (!update(topicsKey, all => [...all, post])) {
        msg.textContent = '帖子未发出，原文还在，请稍后重试。';
        return;
      }
      remove(active);
      unsaved = false;
      close();
      render();
      $('#q', home).value = '';
      location.hash = 'topic-' + post.id;
    };
    render();
    whenChanged(render, key => key === draftKey);
    const saved = items(draftKey)[0];
    if (saved?.autosaved && !location.hash) open(saved, false);
    return key => {
      if (unsaved) return;
      const valid = [...select.options].some(o => o.value === key);
      const draft = items(draftKey).find(d => d.autosaved && d.node === key);
      open(draft || (valid ? {node:key} : null));
    };
  }

  function initRevision(post) {
    const edit = $('#edit-topic');
    const append = $('#append-topic');
    const panel = $('#revision');
    const input = $('#revision-body');
    const send = $('#revision-send');
    const msg = $('.draftmsg', panel);
    const canEdit = () => Date.now() - post.at < 300000;
    function paint() {
      $('.op .fcontent').textContent = post.body;
      $('.appendices').replaceChildren(...(post.notes || []).map(note => {
        const box = el('div', 'appendix');
        box.append(el('div', 'ap-head', '附言 · ' + note.time), el('p', 'mine-text', note.body));
        return box;
      }));
      edit.hidden = !canEdit();
    }
    function close() {
      panel.hidden = true;
      edit.parentNode.hidden = false;
      input.value = '';
      paint();
    }
    function open(editing) {
      edit.parentNode.hidden = true;
      panel.hidden = false;
      $('label', panel).textContent = editing ? '修改正文' : '添加附言';
      input.value = editing ? post.body : '';
      input.focus();
      msg.textContent = '';
      send.textContent = editing ? '保存修改' : '发布附言';
      send.onclick = () => {
        const text = input.value.trim();
        if (!text) { msg.textContent = '请先写下内容。'; return; }
        if (editing && !canEdit()) { msg.textContent = '已过五分钟，请复制内容后改用附言。'; return; }
        let changed;
        const ok = update(topicsKey, all => {
          const index = all.findIndex(p => p.id === post.id);
          if (index < 0) throw new Error('主题不存在');
          const prior = all[index];
          changed = editing ? {...prior, body: text} : {...prior, notes: [...(prior.notes || []), {body: text, time: stamp}]};
          all[index] = changed;
          return all;
        });
        if (ok) { post = changed; close(); }
        else msg.textContent = '没有保存成功，请稍后重试。';
      };
    }
    edit.onclick = () => canEdit() ? open(true) : paint();
    append.onclick = () => open(false);
    $('#revision-cancel').onclick = close;
    paint();
  }

  function initHome() {
    const home = $('body > .wrap');
    const logo = $('.logo');
    const write = $('#btn-newpost');
    const homeTitle = document.title;
    const renderList = initList(home);
    const composeAt = initComposer(home);
    let detail, renderReplies, paintFav;
    function route() {
      const [, id, anchor] = location.hash.match(/^#topic-([a-z0-9]+)(?:-(f\d+))?$/) || [];
      if (detail) {
        detail.replaceWith(home);
        $('.logo').replaceWith(logo);
        detail = renderReplies = paintFav = null;
        document.title = homeTitle;
        write.hidden = false;
        renderList();
      }
      if (!id) {
        if (location.hash === '#newpost') composeAt(new URLSearchParams(location.search).get('node'));
        return;
      }
      const post = items(topicsKey).find(p => p.id === id);
      const back = link('logo', '', 'index.html');
      back.append(...logo.cloneNode(true).childNodes);
      logo.replaceWith(back);
      write.hidden = true;
      if (!post) {
        detail = el('main', 'wrap');
        detail.append(el('h1', 'topic-head', '暂时找不到这个主题。'));
        home.replaceWith(detail);
        return;
      }
      detail = $('#own-topic').content.firstElementChild.cloneNode(true);
      home.replaceWith(detail);
      document.title = post.title + ' · 礁石';
      $('h1', detail).textContent = post.title;
      $('.thead-meta.mono span').textContent = '发帖 ' + post.time;
      $('.node-tag', detail).textContent = post.name;
      $('.op time').textContent = post.time;
      initRevision(post);
      paintFav = addActions($('.floor.op'), id);
      renderReplies = initReplies(id);
      const target = anchor && document.getElementById(anchor);
      if (target) {
        target.classList.add('target');
        target.scrollIntoView();
      } else window.scrollTo(0, 0);
    }
    route();
    window.addEventListener('hashchange', route);
    whenChanged(() => { paintFav?.(); renderReplies?.(); }, k => k.startsWith(savedTopicKey('')) || k.startsWith(prefix + 'replies:'));
  }

  if ($('#favmsg')) initFavorites();
  if (node) initList(document);
  if ($('#newpost')) initHome();
  if (topic) {
    const paints = [...document.querySelectorAll('.floor:not(#fgap)')].map(row => addActions(row, topic)).filter(Boolean);
    whenChanged(() => paints.forEach(paint => paint()), k => k === savedTopicKey(topic) || k.startsWith(prefix + 'thanks:' + topic + '-'));
    if ($('#replybox')) {
      const render = initReplies(topic);
      whenChanged(render, k => k === replyKey(topic));
    }
  }
})();
