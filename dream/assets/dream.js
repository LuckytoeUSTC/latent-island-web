/* 赓澜社 · 社内资料室 */
(function () {
  // A cached pre-GL document can still request the current script. Replace it once, preserving the fragment.
  if (!document.querySelector('.stamp b')) {
    const url = new URL(location.href);
    if (url.searchParams.get('v') !== 'gl03r2') {
      url.searchParams.set('v', 'gl03r2');
      location.replace(url.href);
    }
    return;
  }
  var form = document.getElementById('pull-form');
  if (form) {
    var table = document.getElementById('dir-table');
    var input = form.querySelector('input');
    var result = document.getElementById('pull-res');
    // 首页只需号目。目录直接读表，不另存撤销卷的资料。
    var ids = table ? Array.from(table.tBodies[0].rows, function (row) {
      return row.id.slice(2);
    }) : [
      '2026-047', '2026-046', '2024-041', '2023-039', '2021-034', '2019-032',
      '2017-028', '2016-025', '2011-019', '2006-014', '2003-011', '2001-008',
      '2000-007', '1999-006', '1998-003', '1998-001'
    ];

    function parse(text) {
      var s = text.normalize('NFKC').replace(/\s/g, '');
      if (/^\d{4}$/.test(s)) return s;
      var m = s.match(/^第?(\d{1,3})号?$/);
      if (m) return m[1].padStart(3, '0');
      m = s.match(/^(\d{4})[-—–.,、。/年]?第?(\d{1,3})号?$/) ||
          s.match(/^(?:赓录字)?[〔[(](\d{4})[〕\])]第?(\d{1,3})号?$/);
      return m ? m[1] + '-' + m[2].padStart(3, '0') : '';
    }

    function matches(query) {
      return ids.filter(function (id) {
        return id === query || id.slice(0, 4) === query || id.slice(5) === query;
      });
    }

    function show() {
      var hash = location.hash;
      var row = table && document.getElementById(hash.slice(1));
      var old = table && table.querySelector('tr.hit');
      if (old) old.classList.remove('hit');
      result.textContent = '';
      if (row && table.contains(row) && row.matches('tr[id^="r-"]')) {
        input.value = row.id.slice(2);
        row.classList.add('hit');
        row.tabIndex = -1;
        row.focus({ preventScroll: true });
        row.scrollIntoView({ block: 'center' });
      } else if (/^#pull-\d{3,4}$/.test(hash)) {
        input.value = hash.slice(6);
        var found = matches(input.value);
        result.textContent = found.length ? '查到 ' + found.length + ' 个编号，请点选：' : '资料室未录此号。';
        found.forEach(function (id) {
          var link = document.createElement('a');
          link.href = (table ? '' : 'dang/index.html?v=gl03r2') + '#r-' + id;
          link.textContent = '赓录字〔' + id.slice(0, 4) + '〕第' + id.slice(5) + '号';
          result.appendChild(link);
        });
      }
    }

    input.addEventListener('input', function () { result.textContent = ''; });
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var query = parse(input.value);
      if (!query) {
        result.textContent = input.value.trim() ? '请核对写法，如 1998-003 或 赓录字〔1998〕第003号。' : '请输入编号、年份或序号。';
        return;
      }
      var found = matches(query);
      if (!found.length) { result.textContent = '资料室未录此号。'; return; }
      var hash = found.length > 1 ? '#pull-' + query : '#r-' + found[0];
      if (found.length === 1 && !table) location.href = 'dang/index.html?v=gl03r2' + hash;
      else if (hash === location.hash) show();
      else location.hash = hash;
    });
    window.addEventListener('hashchange', show);
    window.addEventListener('pageshow', show);
  }

  document.querySelectorAll('.note-box[data-note]').forEach(function (box) {
    var key = 'li:dream:note:' + box.dataset.note;
    var text = box.querySelector('textarea');
    var status = box.querySelector('.st');
    var clear = box.querySelector('.btn-ghost');
    var armed = null;
    var unsaved = false;
    text.autocomplete = 'off';
    status.setAttribute('role', 'status');

    function disarm() {
      clearTimeout(armed);
      armed = null;
      clear.textContent = '擦掉';
      clear.classList.remove('arm');
    }

    function report(message) {
      status.className = message ? 'st error' : text.value ? 'st on' : 'st';
      status.textContent = message || (text.value ? '已记下，笔记留在这一页' : '笔记留在这一页');
    }

    function load() {
      disarm();
      if (unsaved) return;
      try {
        text.value = localStorage.getItem(key) || '';
        report();
      } catch (e) {
        report('暂时读不到笔记。');
      }
    }

    function save(value) {
      try {
        if (value) localStorage.setItem(key, value);
        else localStorage.removeItem(key);
        unsaved = false;
        if (!value) text.value = '';
        report();
      } catch (e) {
        unsaved = true;
        report(value ? '未保存，请先抄下笔记。' : '未能擦掉已存笔记。');
      }
    }

    text.addEventListener('input', function () {
      disarm();
      save(text.value);
    });
    clear.addEventListener('click', function () {
      if (!armed) {
        clear.textContent = '再点一次，擦掉';
        clear.classList.add('arm');
        armed = setTimeout(disarm, 4000);
        return;
      }
      disarm();
      save('');
    });
    clear.addEventListener('blur', disarm);
    window.addEventListener('pageshow', load);
    window.addEventListener('storage', function (event) {
      if (event.key === key || event.key === null) load();
    });
  });
})();

document.querySelectorAll('.compare').forEach(group => {
  const buttons = group.querySelectorAll('button');
  const readings = group.querySelectorAll('.reading');
  buttons.forEach((button, i) => button.addEventListener('click', () => {
    buttons.forEach((other, j) => {
      other.setAttribute('aria-pressed', String(i === j));
      readings[j].hidden = i !== j;
    });
  }));
});
