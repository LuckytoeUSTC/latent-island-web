/* 潜搜 · 检索核心（index.html 与 s.html 共用，纯本地计算） */
(function (global) {
  'use strict';

  var CJK = /[\u4e00-\u9fff]/;

  // 中文按字二元组、西文按词切分
  function tokenize(s) {
    var t = [];
    s = String(s == null ? '' : s).toLowerCase();
    var i = 0;
    while (i < s.length) {
      var c = s[i];
      if (CJK.test(c)) {
        var seg = '';
        while (i < s.length && CJK.test(s[i])) { seg += s[i]; i++; }
        if (seg.length === 1) t.push(seg);
        else for (var j = 0; j < seg.length - 1; j++) t.push(seg.slice(j, j + 2));
      } else if (/[a-z0-9]/.test(c)) {
        var w = '';
        while (i < s.length && /[a-z0-9]/.test(s[i])) { w += s[i]; i++; }
        t.push(w);
      } else i++;
    }
    return t;
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function dayNum(dateStr) {
    // 岛历日期 → 连续天数（12 月按 32 天，岛历年 = 公历年 + 1 天）
    var p = String(dateStr || '').split('-');
    if (p.length !== 3) return NaN;
    var y = +p[0], m = +p[1], d = +p[2];
    var dim = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 32];
    var n = 0;
    for (var yy = 2000; yy < y; yy++) n += (((yy % 4 === 0 && yy % 100 !== 0) || yy % 400 === 0) ? 366 : 365) + 1;
    for (var mm = 1; mm < m; mm++) {
      n += dim[mm - 1];
      if (mm === 2 && ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0)) n += 1;
    }
    return n + d;
  }

  function formatDate(dateStr) {
    if (!dateStr) return '';
    var p = dateStr.split('-');
    if (p.length !== 3) return dateStr;
    var m = +p[1], d = +p[2];
    if (m === 12 && d === 32) return p[0] + ' 年岁阑日（12 月 32 日）';
    return p[0] + '-' + p[1] + '-' + p[2];
  }

  // 摘要飘红：在正文中找首个命中位置，截取上下文并标记查询词
  function makeSnippet(text, tokens, radius) {
    radius = radius || 70;
    text = String(text || '');
    var lower = text.toLowerCase();
    var pos = -1;
    for (var k = 0; k < tokens.length; k++) {
      var idx = lower.indexOf(tokens[k]);
      if (idx >= 0 && (pos < 0 || idx < pos)) pos = idx;
    }
    var piece;
    if (pos < 0) {
      piece = text.slice(0, radius * 2);
    } else {
      var start = Math.max(0, pos - radius);
      piece = (start > 0 ? '…' : '') + text.slice(start, pos + radius) + (start + radius * 2 < text.length ? '…' : '');
    }
    const words = [...new Set(tokens.filter(w=>/^[a-z0-9\u4e00-\u9fff]+$/i.test(w)))].sort((a,b)=>b.length-a.length);
    if (!words.length) return escapeHtml(piece);
    const re = new RegExp(words.join('|'),'gi');
    let out = '', from = 0;
    for (const m of piece.matchAll(re)) {
      out += escapeHtml(piece.slice(from,m.index)) + '<mark>' + escapeHtml(m[0]) + '</mark>';
      from = m.index + m[0].length;
    }
    return out + escapeHtml(piece.slice(from));
  }

  function cleanQuery(value) {
    return String(value || '').normalize('NFKC').replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').trim();
  }

  function compact(value) {
    return cleanQuery(value).toLowerCase().replace(/[^\u4e00-\u9fffa-z0-9]/g,'');
  }

  // 短词限精确或相邻换位，长词允许一次增、删、替换。
  function matcher(query) {
    const q = compact(query);
    const patterns = new Set();
    if (q.length >= 2 && q.length <= 32) {
      for (let i=0; i<q.length; i++) {
        const left=q.slice(0,i), right=q.slice(i+1);
        if (right) patterns.add(left+right[0]+q[i]+right.slice(1));
        if (q.length < 3) continue;
        if (right) patterns.add(left+q[i]+'.'+right);
        patterns.add(left+'.'+right);
        if (q.length>=4 || (i && right)) patterns.add(left+right);
      }
    }
    const near=patterns.size ? new RegExp([...patterns].join('|')) : null;
    return function match(text) {
      if (!q) return null;
      const s=compact(text);
      const i=s.indexOf(q);
      if (i>=0) return {level:i===0 ? 3 : 2, word:q};
      const m=near && near.exec(s);
      return m ? {level:1,word:m[0]} : null;
    };
  }

  // 构建检索器：倒排 + 字段加权（title 5 / summary 3 / site·author 2 / body 1）+ 时间微加权
  function makeSearcher(docs) {
    var N = docs.length;
    var W = { title: 5, summary: 3, site: 2, body: 1 };
    var fields = docs.map(function (d) {
      return {
        title: tokenize(d.title),
        summary: tokenize(d.summary),
        site: tokenize((d.site || '') + ' ' + (d.author || '')),
        body: tokenize(d.text)
      };
    });
    var df = new Map();
    fields.forEach(function (f) {
      var set = new Set(f.title.concat(f.summary, f.site, f.body));
      set.forEach(function (t) { df.set(t, (df.get(t) || 0) + 1); });
    });
    var maxDay = -Infinity;
    docs.forEach(function (d) {
      var n = dayNum(d.date);
      if (!isNaN(n) && n > maxDay) maxDay = n;
    });

    return function search(query, siteFilter) {
      var t0 = (global.performance || Date).now ? (global.performance || Date).now() : Date.now();
      query = cleanQuery(query);
      const match = matcher(query);
      var q = tokenize(query);
      var uniq = Array.from(new Set(q));
      var results = [];
      if (!uniq.length) return { total: 0, ms: 0, items: [] };
      for (var i = 0; i < N; i++) {
        var d = docs[i];
        if (siteFilter && d.siteId !== siteFilter) continue;
        var f = fields[i];
        var score = 0;
        var matched = [];
        for (var qi = 0; qi < uniq.length; qi++) {
          var tok = uniq[qi];
          var dfr = df.get(tok) || 0;
          if (!dfr) continue;
          var hitHere = false, part = 0;
          var idf = Math.log(1 + N / (dfr + 0.5));
          for (var key in W) {
            var c = 0;
            var arr = f[key];
            for (var ai = 0; ai < arr.length; ai++) if (arr[ai] === tok) c++;
            if (c) { part += idf * Math.min(c, 8) * W[key]; hitHere = true; }
          }
          if (hitHere) { score += part; matched.push(tok); }
        }
        const titleHit=match(d.title);
        const metaHit=match(d.author) || match(d.site) || match(d.summary);
        const bodyHit=match(d.text);
        const hits=[titleHit,metaHit,bodyHit].filter(Boolean);
        const exact=hits.some(h=>h.level>1);
        const coverage=matched.length/uniq.length;
        if (!hits.length && coverage < 0.5) continue;
        const tier=exact ? 3 : coverage===1 ? 2 : hits.length ? 1 : 0;
        score *= 0.6 + 0.4 * coverage;
        if (titleHit) score += titleHit.level>1 ? 55 : 18;
        if (metaHit) score += metaHit.level>1 ? 12 : 4;
        const terms=hits.map(h=>h.word).concat(q);
        // 时间微加权：岛历越新越靠前一点
        var dn = dayNum(d.date);
        if (!isNaN(dn) && maxDay !== -Infinity) {
          var age = maxDay - dn;
          if (age <= 14) score *= 1 + Math.max(0, (14 - age)) * 0.006;
        }
        var snippetSrc = bodyHit || matched.length ? (d.text || '') : (d.summary || '');
        results.push({
          doc: d,
          score: score, tier: tier, terms: terms,
          snippet: makeSnippet(snippetSrc.length > 40 ? snippetSrc : (d.summary + '\n' + d.text), terms)
        });
      }
      results.sort(function (a, b) { return b.tier - a.tier || b.score - a.score; });
      var t1 = (global.performance || Date).now ? (global.performance || Date).now() : Date.now();
      return { total: results.length, ms: Math.max(1, Math.round(t1 - t0)), items: results };
    };
  }

  global.LiSearch = {
    cleanQuery, matcher, tokenize,
    escapeHtml: escapeHtml,
    makeSnippet: makeSnippet,
    makeSearcher: makeSearcher,
    formatDate: formatDate
  };
})(typeof window === 'undefined' ? module.exports : window);
