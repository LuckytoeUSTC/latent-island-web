// 保留文档为唯一纵向滚动容器。使用实际栏高，而非按设备猜断点。
(() => {
  const $ = selector => document.querySelector(selector);
  const root = document.documentElement;
  const head = document.createElement('div');
  const foot = document.createElement('div');
  head.className = 'li-head';
  foot.className = 'li-foot';
  let top = $('header'), bottom = $('footer');
  const site = $('meta[name="li:site-id"]').content;
  root.dataset.frame = site;
  if ($('.home')) {
    top = $('.home-foot div:last-child');
  } else if ($('.doc-page')) {
    top = $('.doc-page > a:first-child');
    bottom = $('.doc-page > a:last-child');
  } else if ($('.site-footer')) {
    top = $('.topbar') || $('.dir-head');
    bottom = $('.site-footer');
  } else if ($('.masthead-line')) {
    top = $('.masthead-line');
  } else if (site === 'nav') {
    for (const p of [...top.querySelectorAll('p')].reverse()) top.after(p);
  }
  head.append(top);
  foot.append(bottom);
  if (top.matches('.serp-head')) head.append($('.filters'));
  document.body.prepend(head);
  document.body.append(foot);
  const viewport = window.visualViewport;
  function measure() {
    const set = (key, value) => root.style.setProperty('--li-' + key, Math.ceil(value) + 'px');
    const h = viewport?.height || innerHeight;
    const y = viewport?.offsetTop || 0;
    root.classList.toggle('li-short', h < 360);
    set('y', y);
    set('height', h);
    set('top', head.offsetHeight);
    set('bottom', foot.offsetHeight);
    set('inset', Math.max(0, innerHeight - h - y));
    const box = $('.home .searchbox');
    if (box) set('suggest', Math.max(60, h + y - box.getBoundingClientRect().bottom - foot.offsetHeight - 6));
  }
  measure();
  const observer = new ResizeObserver(measure);
  observer.observe(head);
  observer.observe(foot);
  window.addEventListener('pageshow', measure);
  window.addEventListener('resize', measure);
  viewport?.addEventListener('scroll', measure);
  viewport?.addEventListener('resize', () => { measure(); reveal(document.activeElement); });
  if ($('.home')) window.addEventListener('scroll', measure, {passive:true});
  function reveal(node) {
    if (!node || node === document.body || head.contains(node) || foot.contains(node)) return;
    const rect = node.getBoundingClientRect();
    const first = head.getBoundingClientRect().bottom + 4;
    const last = foot.getBoundingClientRect().top - 4;
    if (rect.height && rect.height <= last-first && (rect.top < first || rect.bottom > last)) {
      window.scrollBy({top:rect.top < first ? rect.top - first : rect.bottom - last, behavior:'instant'});
    }
  }
  document.addEventListener('focusin', event => requestAnimationFrame(() => reveal(event.target)));
  const anchor = document.getElementById(location.hash.slice(1));
  if (anchor && anchor.getBoundingClientRect().top < head.offsetHeight && anchor.offsetHeight) {
    anchor.scrollIntoView({behavior:'instant'});
  }
})();
