/* 知渊：目录、原回答与读者新回答共用同一套操作。 */
(() => {
  'use strict';
  const $ = (sel, root = document) => root.querySelector(sel);
  const prefix = 'li:zhiyuan:';
  const memory = new Map();
  const notice = document.createElement('div');
  notice.className = 'feedback';
  notice.setAttribute('role', 'status');
  document.body.append(notice);
  let timer;
  function notify(message) {
    clearTimeout(timer);
    notice.textContent = message;
    timer = setTimeout(() => { notice.textContent = ''; }, 4000);
  }
  function get(key) {
    if (memory.has(key)) return memory.get(key);
    try { return localStorage.getItem(prefix + key); }
    catch { return null; }
  }
  function save(key, value, transient = false) {
    try {
      if (value === null) localStorage.removeItem(prefix + key);
      else localStorage.setItem(prefix + key, value);
      memory.delete(key);
      return true;
    } catch {
      if (transient) memory.set(key, value);
      notify('暂时无法保存，这次更改尚未保存。');
      return false;
    }
  }
  function records(key) {
    try {
      const a = JSON.parse(get(key));
      if (Array.isArray(a)) return a;
    } catch { /* 忽略损坏的旧记录 */ }
    return [];
  }
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function button(cls, text, action) {
    const b = el('button', cls, text);
    b.type = 'button';
    b.onclick = action;
    return b;
  }
  function pressed(btn, on) {
    btn.setAttribute('aria-pressed', String(on));
    btn.classList.toggle('on', on);
  }
  function count(target, extra) {
    if (!target.dataset.initial) target.dataset.initial = target.textContent;
    target.textContent = target.dataset.initial.replace(/(\d+) 个回答/, (_, n) => `${+n + extra} 个回答`);
  }
  function directory() {
    const bookmarks = $('#bookmarks');
    const list = $('.saved-list', bookmarks);
    const field = $('#siteSearch');
    const questions = [...document.querySelectorAll('#questions .question')];
    function refresh() {
      for (const row of questions) {
        count($('span', row), records('answers:' + row.dataset.qid).length);
      }
      list.replaceChildren();
      for (const item of records('saved')) {
        const row = questions.find(r => r.dataset.qid === item.q);
        if (!row || !/^a\d+-[\w-]+$/.test(item.id)) continue;
        const a = el('a', 'question');
        a.href = row.href + '#' + item.id;
        a.append(el('strong', '', $('strong', row).textContent), el('span', '', item.name + ' 的回答'));
        list.append(a);
      }
      $('summary', bookmarks).textContent = `我的收藏（${list.childElementCount}）`;
      if (!list.childElementCount) list.append(el('p', 'search-empty', '还没有收藏的回答。'));
      filter();
    }
    function filter() {
      const terms = LiSearch.cleanQuery(field.value).split(/\s+/).filter(Boolean).map(LiSearch.matcher);
      let matches = 0;
      for (const row of questions) {
        row.hidden = !terms.every(match => match($('strong', row).textContent) || match(row.dataset.detail));
        if (!row.hidden) matches++;
      }
      $('#noMatch').hidden = matches > 0;
    }
    field.oninput = filter;
    field.form.onsubmit = event => { event.preventDefault(); filter(); };
    window.addEventListener('pageshow', refresh);
    window.addEventListener('storage', refresh);
    refresh();
  }
  if ($('#questions')) { directory(); return; }

  const good = $('.good-btn');
  const q = good.dataset.goodId.slice(1);
  const answersKey = 'answers:' + q;
  const goodKey = 'good:q' + q;
  // 历史页可能保留发布前的整棵 DOM。只同步变更，不刷新页面或抢走焦点。
  const sync = new Set();
  window.addEventListener('pageshow', event => {
    if (event.persisted) for (const refresh of sync) refresh();
  });
  window.addEventListener('storage', event => {
    if (!event.key || event.key.startsWith(prefix)) for (const refresh of sync) refresh(event.key);
  });
  function renderGood() {
    const on = get(goodKey) === '1';
    pressed(good, on);
    good.replaceChildren(on ? '✓ 已标好问题 ' : '好问题 ', el('span', 'cnt', +good.dataset.base + Number(on)));
  }
  good.onclick = () => { save(goodKey, get(goodKey) === '1' ? '0' : '1', true); renderGood(); };
  renderGood();
  sync.add(renderGood);

  // 文本在写入成功后才上屏；草稿即时写入，提交后没有延时任务回填。
  function editor(draft, key, label, onSend) {
    const box = el('div', 'cmt-draft');
    const target = el('div', 'reply-target');
    const text = el('textarea', '');
    const row = el('div', 'draft-row');
    const state = el('span', 'draft-state');
    state.setAttribute('role', 'status');
    let to = '', unsaved = false;
    function setTarget(name) {
      to = name;
      target.textContent = name ? '回复 ' + name : '';
      text.placeholder = name ? '回复 ' + name : label;
      text.setAttribute('aria-label', text.placeholder);
    }
    function restore(changed) {
      if (changed && changed !== prefix + draft && changed !== prefix + draft + ':to') return;
      if (unsaved) return;
      const saved = get(draft) || '';
      if (text.value && !saved) box.hidden = true;
      if (text.value !== saved) {
        text.value = saved;
        state.textContent = saved ? '已恢复草稿' : '';
      }
      setTarget(saved ? get(draft + ':to') || '' : '');
    }
    restore();
    sync.add(restore);
    text.oninput = () => {
      const ok = save(draft, text.value || null) && save(draft + ':to', text.value && to || null);
      unsaved = !ok;
      state.textContent = ok ? (text.value ? '草稿已暂存' : '') : '草稿未保存';
    };
    const send = button('btn-answer send', label === '写回答' ? '发布回答' : '发送', () => {
      if (send.disabled) return;
      if (!text.value.trim()) { state.textContent = '请先写点内容。'; text.focus(); return; }
      send.disabled = true;
      const time = '2026-12-32 ' + new Date().toTimeString().slice(0, 5);
      const id = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
      const post = { id, time, text: text.value.trim(), to };
      const all = records(key).concat(post);
      const ok = save(key, JSON.stringify(all));
      send.disabled = false;
      if (!ok) { state.textContent = '未发出，原文已保留，请重试。'; return; }
      text.value = '';
      setTarget('');
      text.oninput();
      box.hidden = true;
      onSend(post);
    });
    const cancel = button('cancel', '取消', () => {
      setTarget('');
      save(draft + ':to', null);
      box.hidden = true;
      opener?.focus({preventScroll:true});
    });
    let opener;
    row.append(send, cancel, state);
    box.append(target, text, row);
    box.hidden = true;
    return {
      box,
      open(name = '') {
        opener = document.activeElement;
        setTarget(name);
        if (text.value) save(draft + ':to', to || null);
        box.hidden = false;
        text.focus();
      },
      resume() { this.open(to); }
    };
  }

  function votes(card, id) {
    const group = el('div', 'votes');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', '评价回答');
    const key = 'vote:' + id;
    const up = button('up-btn', '', () => change('up'));
    const down = button('down-btn', '', () => change('down'));
    const total = el('span', 'up-cnt');
    function change(value) {
      save(key, get(key) === value ? '' : value, true);
      render();
    }
    function render() {
      const choice = get(key);
      const yes = choice === 'up', no = choice === 'down';
      pressed(up, yes);
      pressed(down, no);
      total.textContent = (+card.dataset.baseUp + Number(yes)).toLocaleString('en-US');
      up.replaceChildren(yes ? '▲ 已赞同 ' : '▲ 赞同 ', total);
      down.textContent = no ? '▼ 已反对' : '▼ 反对';
    }
    group.append(up, down);
    sync.add(render);
    render();
    return group;
  }
  function commentSection(card, id, actions) {
    const sec = $('.comments', card);
    const list = $('.cmt-list', sec);
    const key = 'comments:' + id;
    sec.id = 'comments-' + id;
    const toggle = button('cmt-btn', '', () => expand(sec.hidden));
    toggle.setAttribute('aria-controls', sec.id);
    const composer = editor('draft:' + id.slice(1), key, '写评论', post => {
      const li = append(post);
      added++;
      expand(true);
      li.scrollIntoView({block:'nearest'});
    });
    function expand(open) {
      sec.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      toggle.textContent = open ? '收起评论' : `${list.children.length} 条评论`;
    }
    function controls(li, cid) {
      const name = $('.who', li)?.textContent || '匿名';
      const likeKey = `like:${id}:${cid}`;
      const like = button('like-comment', '', () => {
        save(likeKey, get(likeKey) === '1' ? null : '1', true);
        render();
      });
      function render() {
        const on = get(likeKey) === '1';
        pressed(like, on);
        like.textContent = on ? '已赞 1' : '赞';
      }
      render();
      sync.add(render);
      const bar = el('div', 'comment-actions');
      bar.append(like, button('reply', '回复', () => composer.open(name)));
      li.append(bar);
    }
    function append(post) {
      const li = el('li', post.to ? 'reply' : '');
      li.append(el('span', 'who', '我'), post.to ? `回复 ${post.to}：` : '',
        el('span', 'plain-text', post.text), el('span', 'cd', post.time));
      controls(li, post.id);
      list.append(li);
      return li;
    }
    [...list.children].forEach(controls);
    let added = 0;
    function refresh() {
      const posts = records(key);
      while (added < posts.length) append(posts[added++]);
      expand(!sec.hidden);
    }
    sync.add(refresh);
    refresh();
    const reply = button('reply-answer', '回复', () => { expand(true); composer.resume(); });
    actions.append(toggle, reply);
    sec.append(button('write-comment', '写评论', () => composer.resume()), composer.box);
    expand(false);
  }
  function wire(card) {
    const id = card.id;
    const name = $('.aname', card).firstChild.textContent.trim();
    const actions = el('div', 'vote-row');
    actions.append(votes(card, id));
    commentSection(card, id, actions);
    const bookmark = button('bookmark', '', () => {
      const list = records('saved');
      const saved = list.some(item => item.id === id);
      if (saved) save('saved', JSON.stringify(list.filter(item => item.id !== id)), true);
      else save('saved', JSON.stringify([{id, name, q}, ...list]), true);
      refresh();
    });
    function refresh() {
      const saved = records('saved').some(item => item.id === id);
      pressed(bookmark, saved);
      bookmark.textContent = saved ? '已收藏' : '收藏';
    }
    refresh();
    sync.add(refresh);
    const share = button('share', '分享', async () => {
      try {
        const link = new URL(location.href);
        link.hash = id;
        await navigator.clipboard.writeText(link.href);
        notify('已复制回答链接');
      } catch { notify('未能复制，请检查剪贴板权限。'); }
    });
    actions.append(bookmark, share);
    $('.ans-foot', card).append(actions);
  }
  const head = $('.answers-head');
  const empty = $('.answer-empty');
  let last = head;
  document.querySelectorAll('.answer').forEach(card => { wire(card); last = card; });
  let added = 0;
  function addAnswer(post) {
    const card = el('article', 'answer card');
    card.id = card.dataset.voteId = `a${q}-${post.id}`;
    card.dataset.baseUp = '0';
    const author = el('div', 'ans-head');
    author.append(el('span', 'avatar', '我'), el('div', 'aname', '我'));
    const foot = el('div', 'ans-foot');
    foot.append(el('span', 'ans-date', '发布于 ' + post.time));
    const comments = el('div', 'comments');
    comments.append(el('ul', 'cmt-list'));
    card.append(author, el('div', 'ans-body plain-text', post.text), foot, comments);
    last.after(card);
    last = card;
    wire(card);
    added++;
    count($('.q-meta'), added);
    count($('b', head), added);
    if (empty) empty.hidden = true;
  }
  function refreshAnswers() {
    const posts = records(answersKey);
    while (added < posts.length) addAnswer(posts[added]);
  }
  sync.add(refreshAnswers);
  refreshAnswers();
  const composer = editor('draft:answer:' + q, answersKey, '写回答', post => {
    addAnswer(post);
    last.scrollIntoView({block:'start'});
  });
  $('.q-actions').append(button('btn-answer write-answer', '写回答', () => composer.open()));
  $('.q-head').append(composer.box);
  function jump() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target?.classList.contains('answer')) return;
    if (target.tagName === 'DETAILS') target.open = true;
    target.scrollIntoView({block:'start'});
  }
  window.addEventListener('hashchange', jump);
  jump();
})();
