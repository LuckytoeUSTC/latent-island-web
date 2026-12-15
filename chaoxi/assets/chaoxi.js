/* 潮汐台 · 本地潮汐计算核心（零网络请求）
 * 世界观口径：调和常数来自潜岛水文站岚口港/东碇渔港/白沙湾验潮站 2019–2024 逐时观测的调和分析。
 * 工程口径：五分潮（M2 S2 N2 K1 O1）余弦叠加 + 岛历（12 月 32 天）连续日序号映射，纯前端确定性计算。
 * 被 chaoxi/index.html 与潜搜结果页潮汐卡（../s.html）共用。 */
(function (global) {
  'use strict';

  // 岛历月份长度：12 月 32 天，其余同公历
  function isLeap(y) { return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0; }
  function daysInMonth(y, m) {
    if (m === 12) return 32;
    if (m === 2) return isLeap(y) ? 29 : 28;
    return [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 32][m - 1];
  }
  // 岛历年长度：公历年 + 岁阑日 1 天
  function daysInYear(y) { return (isLeap(y) ? 366 : 365) + 1; }

  // 连续日序号：2000-01-01 = 0
  function serialFromDate(y, m, d) {
    var s = 0, i;
    for (i = 2000; i < y; i++) s += daysInYear(i);
    for (i = 1; i < m; i++) s += daysInMonth(y, i);
    return s + (d - 1);
  }
  function worldDateFromSerial(s) {
    var y = 2000, m, d;
    while (true) {
      var yl = daysInYear(y);
      if (s < yl) break;
      s -= yl; y++;
    }
    for (m = 1; m <= 12; m++) {
      var ml = daysInMonth(y, m);
      if (s < ml) break;
      s -= ml;
    }
    d = s + 1;
    var label = y + ' 年 ' + m + ' 月 ' + d + ' 日' + (m === 12 && d === 32 ? ' · 岁阑日' : '');
    return { y: y, m: m, d: d, label: label };
  }

  // 验潮站调和常数（潜岛水文站岚口港/东碇渔港/白沙湾 2019–2024 逐时观测的调和分析结果，虚构但固定）
  // 五分潮 M2 S2 N2 K1 O1；相位锚定「岛历 2026-12-32（岁阑日，望）为大潮」，故朔望大潮、上下弦小潮与月相同步。
  var STATIONS = {
    lankou: {
      name: '岚口港', z0: 200,
      cons: [
        { name: 'M2', w: 28.9841042, a: 115, p: 345.56 },
        { name: 'S2', w: 30.0, a: 42, p: 250.50 },
        { name: 'N2', w: 28.4397204, a: 9, p: 25.68 },
        { name: 'K1', w: 15.0410686, a: 10, p: 332.16 },
        { name: 'O1', w: 13.9430356, a: 7, p: 13.41 }
      ]
    },
    dongding: {
      name: '东碇渔港', z0: 196,
      cons: [
        { name: 'M2', w: 28.9841042, a: 112, p: 334.45 },
        { name: 'S2', w: 30.0, a: 40, p: 239.00 },
        { name: 'N2', w: 28.4397204, a: 9, p: 14.77 },
        { name: 'K1', w: 15.0410686, a: 10, p: 326.39 },
        { name: 'O1', w: 13.9430356, a: 7, p: 8.06 }
      ]
    },
    baisha: {
      name: '白沙湾', z0: 210,
      cons: [
        { name: 'M2', w: 28.9841042, a: 120, p: 256.79 },
        { name: 'S2', w: 30.0, a: 44, p: 146.00 },
        { name: 'N2', w: 28.4397204, a: 8, p: 305.33 },
        { name: 'K1', w: 15.0410686, a: 5, p: 287.79 },
        { name: 'O1', w: 13.9430356, a: 4, p: 332.27 }
      ]
    }
  };

  var DEG = Math.PI / 180;

  // 某站某日某时刻潮高（cm，相对潮高基准面）
  function tideAt(stationId, serial, hour) {
    var st = STATIONS[stationId];
    if (!st) return NaN;
    var t = serial * 24 + hour; // 连续小时
    var h = st.z0;
    for (var i = 0; i < st.cons.length; i++) {
      var c = st.cons[i];
      h += c.a * Math.cos((c.w * t - c.p) * DEG);
    }
    return h;
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  // 某日高低潮：1 分钟步长扫描 + 抛物线精化，取当日 [0,24h] 内的局部极值（分钟级）
  function extremes(stationId, serial) {
    var step = 1 / 60; // 1 分钟
    var pts = [];
    for (var h = -0.6; h <= 24.6; h += step) {
      pts.push({ h: h, v: tideAt(stationId, serial, h) });
    }
    var out = [];
    for (var i = 1; i < pts.length - 1; i++) {
      var A = pts[i - 1], B = pts[i], C = pts[i + 1];
      var isMax = B.v > A.v && B.v >= C.v;
      var isMin = B.v < A.v && B.v <= C.v;
      if (!isMax && !isMin) continue;
      // 三点抛物线顶点精化
      var den = A.v - 2 * B.v + C.v;
      var delta = den !== 0 ? 0.5 * (A.v - C.v) / den : 0;
      var hh = B.h + delta * step;
      var vv = B.v - 0.25 * (A.v - C.v) * delta;
      if (hh < 0 || hh > 24) continue;
      var m = Math.round(hh * 60);
      var hr = Math.floor(m / 60), mi = m % 60;
      out.push({
        type: isMax ? 'high' : 'low', hour: hh,
        heightCm: Math.round(vv), time: pad2(hr) + ':' + pad2(mi)
      });
    }
    return out;
  }

  // 月相：以岛历 2026-12-32（岁阑日，序号 9888）为「望」的基准，朔望月 29.530588853 天。
  // 这样岁阑日恰是满月大潮，与岛上「今年最后一个大潮」的说法自洽；不依赖外部历元。
  var MOON_REF_SERIAL = 9888;      // 岁阑日 = 望（满月）
  var SYNODIC = 29.530588853;
  function moonPhase(serial) {
    var age = ((serial - MOON_REF_SERIAL) / SYNODIC + 0.5) % 1;
    if (age < 0) age += 1;
    var illum = (1 - Math.cos(2 * Math.PI * age)) / 2;
    var names = [
      [0.02, '朔（新月）'], [0.23, '娥眉月'], [0.27, '上弦月'], [0.48, '盈凸月'],
      [0.52, '望（满月）'], [0.73, '亏凸月'], [0.77, '下弦月'], [0.98, '残月'], [1.01, '朔（新月）']
    ];
    var name = '朔（新月）';
    for (var i = 0; i < names.length; i++) {
      if (age < names[i][0]) { name = names[i][1]; break; }
    }
    return { age: age, illum: illum, name: name, waxing: age < 0.5 };
  }

  global.LiTide = {
    STATIONS: STATIONS,
    TODAY_SERIAL: serialFromDate(2026, 12, 32), // 岛历今天：岁阑日
    serialFromDate: serialFromDate,
    worldDateFromSerial: worldDateFromSerial,
    daysInMonth: daysInMonth,
    tideAt: tideAt,
    extremes: extremes,
    moonPhase: moonPhase
  };
})(window);
