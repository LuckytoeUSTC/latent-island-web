(function(){
  'use strict';
  var IDX = window.LiFilters?.docs || window.LI_INDEX?.docs || [];
  var input = document.getElementById('q');
  var box = document.getElementById('suggest');
  var items = [];
  var active = -1;
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-controls', box.id);
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');

  function closeSuggest() { render([]); }

  function render(list) {
    box.innerHTML = '';
    items = list;
    list.forEach(function (it, i) {
      var li = document.createElement('li');
      li.id = 'suggest-' + i;
      li.setAttribute('role', 'option');
      li.setAttribute('aria-selected', 'false');
      var span = document.createElement('span');
      span.textContent = it.text;
      li.appendChild(span);
      if (it.site) {
        var s = document.createElement('span');
        s.className = 's-site';
        s.textContent = it.site;
        li.appendChild(s);
      }
      li.addEventListener('mousedown', function(e){ e.preventDefault(); });
      li.addEventListener('click', function (e) {
        e.preventDefault();
        go(it.text);
      });
      box.appendChild(li);
    });
    box.classList.toggle('open', list.length > 0);
    input.setAttribute('aria-expanded', list.length > 0);
    input.removeAttribute('aria-activedescendant');
    active = -1;
  }

  function go(q) {
    closeSuggest();
    location.href = window.LiFilters ? LiFilters.href({ q }) : 's.html?q=' + encodeURIComponent(q);
  }

  function suggest(q) {
    q = LiSearch.cleanQuery(q);
    if (!q) { closeSuggest(); return; }
    const match = LiSearch.matcher(q);
    const seen = new Set(), choices = [];
    for (const d of IDX) {
      if (!d.title || seen.has(d.title)) continue;
      const hit = match(d.title);
      if (!hit) continue;
      seen.add(d.title);
      choices.push({text:d.title, site:d.site, level:hit.level});
    }
    render(choices.sort((a,b)=>b.level-a.level).slice(0,8));
  }

  input.addEventListener('compositionstart', closeSuggest);
  input.addEventListener('compositionend', function () { suggest(input.value); });
  input.addEventListener('input', function (e) { if (!e.isComposing) suggest(input.value); });
  input.addEventListener('keydown', function (e) {
    if (e.isComposing || e.keyCode === 229) return;
    var lis = box.querySelectorAll('li');
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!lis.length) return;
      e.preventDefault();
      active = active < 0 && e.key === 'ArrowUp' ? lis.length - 1 : (active + (e.key === 'ArrowDown' ? 1 : -1) + lis.length) % lis.length;
      for (var i = 0; i < lis.length; i++) {
        lis[i].classList.toggle('active', i === active);
        lis[i].setAttribute('aria-selected', i === active);
      }
      input.setAttribute('aria-activedescendant', lis[active].id);
      lis[active].scrollIntoView({block:'nearest'});
    } else if (e.key === 'Enter') {
      if (active >= 0 && items[active]) { e.preventDefault(); go(items[active].text); }
    } else if (e.key === 'Escape') {
      closeSuggest();
    }
  });
  input.addEventListener('blur', function () { setTimeout(function(){ if(document.activeElement !== input) closeSuggest(); }, 120); });
  document.getElementById('f').addEventListener('submit', function (e) {
    e.preventDefault();
    input.value = LiSearch.cleanQuery(input.value);
    if (!input.value) {
      closeSuggest();
      if (document.querySelector('.home')) input.focus();
      else location.assign('index.html');
    } else go(input.value);
  });
  window.addEventListener('pageshow', function () {
    if (window.LiFilters) input.value = LiFilters.q;
    closeSuggest();
  });
})();
