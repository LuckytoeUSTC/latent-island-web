// 点亮与关注沿用原标识。来回翻页时重新读关注状态。
(() => {
  const bar = document.getElementById('readbar');
  if (bar) {
    const update = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      bar.style.width = (max ? h.scrollTop / max * 100 : 0) + '%';
    };
    window.addEventListener('scroll', update, {passive:true});
    window.addEventListener('resize', update);
    window.addEventListener('pageshow', update);
    new ResizeObserver(update).observe(document.body);
    update();
  }
  function bind(id, action, display) {
    const button = document.getElementById(id);
    if (!button) return;
    const key = `li:dengxia:${action}:${button.dataset.slug}`;
    let on = false;
    const render = () => {
      button.setAttribute('aria-pressed', String(on));
      button.classList.toggle('on', on);
      display(button, on);
    };
    const read = () => {
      try { on = localStorage.getItem(key) === '1'; } catch { /* 仍可在页内操作 */ }
      render();
    };
    button.addEventListener('click', () => {
      on = !on;
      render();
      try {
        if (on) localStorage.setItem(key, '1');
        else localStorage.removeItem(key);
      } catch {
        const warning = document.querySelector('.save-warning') || document.createElement('p');
        warning.className = 'save-warning';
        warning.setAttribute('role', 'status');
        button.parentElement.after(warning);
        warning.textContent = '这次更改未能保存。';
      }
    });
    read();
    window.addEventListener('pageshow', read);
    window.addEventListener('storage', event => { if (!event.key || event.key === key) read(); });
  }
  const count = document.getElementById('like-count');
  const base = Number(count?.textContent.replace(/,/g, ''));
  bind('like-btn', 'like', (_, on) => {
    document.getElementById('like-label').textContent = on ? '已点亮' : '点亮';
    count.textContent = base + Number(on);
  });
  bind('follow-btn', 'follow', (b, on) => { b.textContent = on ? '已关注' : '关注'; });
})();
