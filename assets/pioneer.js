/* 개척선 — CONTENTS 탭 게임 (2026-12-31 사용자 "'미지의 영역을 항해하는 개척선'이라는 주제로 게임 하나")
   규칙은 하나: 불빛이 곧 목숨. 시간이 갈수록 줄고, 손님이 찾던 물건을 건네면 다시 커진다.
   불이 꺼지면 그 항해는 끝나지만 밝혀 둔 바다와 단골은 남는다 → 다음 배는 단골이 밝힌 바다를 빨리 지나고, 단골에게서 불빛을 얻어 더 멀리 간다.
   손님을 건너뛰고 곧장 위로만 가서는 새 땅에 닿지 못하게 맞춰 두었다(봇 시뮬레이션으로 확인).
   몇 번 나갔다 오면 새 땅에 닿고, 처음 닿은 사람이 이름을 붙인다.
   - 세계는 씨앗 하나(save.seed)에서 전부 나온다: 수심(height) → 등고선 해도·암초·해안, 손님 자리·찾는 물건.
   - 서버 없음. 진행은 localStorage(KEY)에만 남는다.
   - 진단: ?dbg=1 이면 window.__pg 로 속을 연다(밸런스 시뮬레이션·화면 검증용). */
(function () {
  'use strict';
  var root = document.getElementById('pg');
  if (!root || location.hash === '#edit') return;          // 편집 모드에서는 글자만 고치게 멈춰 둔다
  var $ = function (s) { return root.querySelector(s); };
  var cv = $('.pg-cv'), ctx = cv.getContext('2d');
  var DBG = /[?&]dbg=1/.test(location.search);
  var CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TAU = Math.PI * 2;

  /* ---------- 물건 = 우리 브랜드가 실제로 파는 것 ---------- */
  var GOODS = [
    { n: '베개', j: '를', c: '#ff86ad', d: 'M4.6 6.2c2.6 1 12.2 1 14.8 0 1-.4 2 .6 1.6 1.6-1 2.6-1 5.8 0 8.4.4 1-.6 2-1.6 1.6-2.6-1-12.2-1-14.8 0-1 .4-2-.6-1.6-1.6 1-2.6 1-5.8 0-8.4-.4-1 .6-2 1.6-1.6z' },
    { n: '그릇', j: '을', c: '#b7e08f', d: 'M3 11.2h18a9 9 0 0 1-5.4 8v1.3H8.4v-1.3a9 9 0 0 1-5.4-8zM9 4.2c-1.1 1.3 1.1 2.4 0 3.8M12.4 3.2c-1.1 1.5 1.1 3 0 4.8M15.8 4.2c-1.1 1.3 1.1 2.4 0 3.8' },
    { n: '카메라', j: '를', c: '#ffdf85', d: 'M4.2 8h2.9l1.6-2.5h6.6L16.9 8h2.9A1.7 1.7 0 0 1 21.5 9.7v7.6A1.7 1.7 0 0 1 19.8 19H4.2a1.7 1.7 0 0 1-1.7-1.7V9.7A1.7 1.7 0 0 1 4.2 8zM12 9.8a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z' },
    { n: '티셔츠', j: '를', c: '#ffffff', d: 'M8.6 4 2.9 7l2 4.1 2.2-1V20h9.8v-9.9l2.2 1 2-4.1L15.4 4c-.6 1.5-1.8 2.3-3.4 2.3S9.2 5.5 8.6 4z' },
    { n: '세럼', j: '을', c: '#b9a7ff', d: 'M8.200 10.5h7.600l.9 1.6v7a1.500 1.5 0 0 1-1.5 1.5H8.800a1.500 1.5 0 0 1-1.5-1.5v-7zM9.800 10.5V7.600h4.400v2.900M10.700 7.6V5a1.300 1.3 0 0 1 2.6 0v2.600M10 15.5h4' }
  ];
  var ICON = GOODS.map(function (g) { return new Path2D(g.d); });

  /* ---------- 밸런스 (단위: 세계 px·초) ---------- */
  var K = {
    ZN: 5, ZD: 1000, Y0: -330, COAST: -5800,      // 구역 5개 × 1000, 그 너머가 새 땅
    WX: 1250,                                      // 바다 반폭
    VU: 170, VK: 250, NEAR: 360, BOOST: 90, TURN: 2.9,   // 모르는 바다 · 단골이 밝힌 바다(반경 NEAR) · 건넨 직후 · 초당 회전
    E0: 10, EUP: .55, EMAX: 24, ELOW: 4.5,           // 불빛(초) — 시작 · 단골 하나당 늘어나는 양 · 상한 · 깜빡이기 시작
    NEW: 4.4, REG: 3, HIT: 2,                  // 새 손님 · 단골 · 암초
    THROW: 104, RT: .44,                           // 던지는 거리 · 날아가는 시간
    SHOAL: .7, SHOALN: .66                        // 암초가 되는 수심(가까운 바다 · 먼 바다)
  };
  function slots(n) { return n >= 9 ? 3 : n >= 4 ? 2 : 1; }   // 단골 수 → 한 번에 싣는 가짓수(= 배 단계)

  /* ---------- 난수·지형 ---------- */
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function hash(i, j, s) { var n = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1274126177) | 0; n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; }
  function noise(x, y, s) {
    var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
    u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
    var a = hash(i, j, s), b = hash(i + 1, j, s), c = hash(i, j + 1, s), d = hash(i + 1, j + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function smooth(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function angd(a, b) { var d = (a - b) % TAU; return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; }

  /* ---------- 세계 ---------- */
  var KEY = 'ego_pioneer_1', save, C = [], SEG = [], seed = 1;
  function fresh(sea) { return { v: 1, seed: (Math.random() * 1e9 | 0) + 1, first: -1, n: 0, best: 0, lit: [], seen: [], trails: [], name: '', done: 0, sea: sea || 1 }; }
  function load() {
    try { save = JSON.parse(localStorage.getItem(KEY)); } catch (e) { save = null; }
    if (!save || save.v !== 1 || !save.seed) save = fresh();
  }
  function store() { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { } }

  function build() {                                        // 손님 자리는 씨앗만으로, 찾는 물건은 '첫 항해에 실은 것'까지 봐서 정한다(첫 손님은 반드시 성공)
    seed = save.seed; C = [];
    var R = mulberry(seed), ord = [0, 1, 2, 3, 4], z, i, j, t;
    for (i = 4; i > 0; i--) { j = R() * (i + 1) | 0; t = ord[i]; ord[i] = ord[j]; ord[j] = t; }
    if (save.first >= 0) { j = ord.indexOf(save.first); ord[j] = ord[0]; ord[0] = save.first; }
    for (z = 0; z < K.ZN; z++) {
      var cols = [-780, -265, 265, 780];
      for (i = 3; i > 0; i--) { j = R() * (i + 1) | 0; t = cols[i]; cols[i] = cols[j]; cols[j] = t; }
      for (i = 0; i < 4; i++) {
        var x = cols[i] + (R() - .5) * 230, y = K.Y0 - z * K.ZD - (i + .5) / 4 * K.ZD + (R() - .5) * 130, r = R();
        // 구역마다 많이 찾는 물건이 있고(둘), 다음 구역에서 찾을 물건이 하나 섞여 미리 보인다
        var g = i < 2 ? ord[z] : i === 2 ? ord[(z + 1) % 5] : ord[(z + 2 + (r * 3 | 0)) % 5];
        if (!z && !i) { x = (x > 0 ? 1 : -1) * 26; y = -400; }                      // 첫 손님은 뱃머리 바로 앞
        if (!z && i === 1) { x = (x > 0 ? 1 : -1) * (250 + R() * 60); y = -760; }
        C.push({ id: C.length, x: x, y: y, g: g, z: z, ph: R() * TAU, next: [], lit: false, seen: false, hint: false, used: false, busy: false, pop: 0, seenT: 9, litT: 9, drawT: 9 });
      }
    }
    C.forEach(function (c) {                                // 단골이 가리키는 다음 손님 둘 — 더 먼 바다 쪽으로 가까운 순
      c.next = C.filter(function (o) { return o.y < c.y - 170 && Math.hypot(o.x - c.x, o.y - c.y) < 1250; })
        .sort(function (a, b) { return Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y); }).slice(0, 2);
      c.lit = save.lit.indexOf(c.id) > -1; c.seen = c.lit || save.seen.indexOf(c.id) > -1;
    });
    C.forEach(function (c) { if (c.lit) c.next.forEach(function (o) { o.hint = true; }); });
    // 단골이 알려 주는 길은 언제나 지나갈 수 있다 — 그 선을 따라 암초를 걷어 낸다(없으면 암초가 벽처럼 이어져 막히는 바다가 나온다)
    SEG = []; C.forEach(function (c) {
      if (!c.next.length) c.out = { x: c.x * .75, y: K.COAST + 330 };
      (c.out ? [c.out] : c.next).forEach(function (o) { SEG.push([c.x, c.y, o.x - c.x, o.y - c.y, Math.min(c.x, o.x) - 190, Math.max(c.x, o.x) + 190, Math.min(c.y, o.y) - 190, Math.max(c.y, o.y) + 190]); });
    });
  }
  function height(x, y) {                                   // 수심 0(깊다)~1(얕다). SHOAL을 넘으면 암초, 위쪽 끝은 땅으로 솟는다
    var wx = x + 180 * (noise(x / 410 + 40, y / 410, seed) - .5), wy = y + 180 * (noise(x / 410, y / 410 + 80, seed) - .5);
    var h = .6 * noise(wx / 540, wy / 540, seed + 1) + .28 * noise(wx / 240 + 9, wy / 240 + 3, seed + 2) + .12 * noise(wx / 112 + 5, wy / 112 + 7, seed + 3);
    var i, c, dx, dy, q, way = 0;
    for (i = 0; i < SEG.length; i++) {
      q = SEG[i]; if (x < q[4] || x > q[5] || y < q[6] || y > q[7]) continue;
      dx = clamp(((x - q[0]) * q[2] + (y - q[1]) * q[3]) / (q[2] * q[2] + q[3] * q[3]), 0, 1); dy = y - q[1] - q[3] * dx; dx = x - q[0] - q[2] * dx; way += Math.exp(-(dx * dx + dy * dy) / 7200);
    }
    if (way > .001) h -= .36 * (1 - Math.exp(-1.5 * way)) * clamp((y - K.COAST - 380) / 160, 0, 1);
    for (i = 0; i < C.length; i++) { c = C[i]; dx = x - c.x; dy = y - c.y; if (dx < 360 && dx > -360 && dy < 360 && dy > -360) h -= .42 * Math.exp(-(dx * dx + dy * dy) / 20000); }
    if (y > -700) h -= .45 * Math.exp(-(x * x + y * y) / 90000);
    var r = (K.COAST + 720 - y) / 720; if (r > 0) h += r < 1 ? .62 * r * r : .62 + .62 * Math.min(r - 1, 1.6);
    r = (y - 150) / 260; if (r > 0) h += .8 * Math.min(r, 1.2) * Math.min(r, 1.2);      // 떠나온 땅
    return h;
  }
  function shoalAt(y) { return lerp(K.SHOAL, K.SHOALN, clamp(-y / 5200, 0, 1)); }
  function shoal(x, y) { return height(x, y) - shoalAt(y); }
  function landY() { return K.COAST + 640; }                // 이보다 위에서 닿는 뭍은 암초가 아니라 새 땅

  /* ---------- 밝혀 둔 바다(안개 지도) ---------- */
  var shoreX = 0, shoreY = 0;                               // 새 땅에 닿은 자리
  var MS = .1, MX0 = -(K.WX + 420), MY0 = K.COAST - 900, MW = (K.WX + 420) * 2, MH = -MY0 + 620;
  var fog = document.createElement('canvas'), fg = fog.getContext('2d'), brush = document.createElement('canvas');
  fog.width = Math.ceil(MW * MS); fog.height = Math.ceil(MH * MS);
  (function () {
    brush.width = brush.height = 64; var b = brush.getContext('2d'), g = b.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.62, 'rgba(255,255,255,.86)'); g.addColorStop(.82, 'rgba(255,255,255,.3)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    b.fillStyle = g; b.fillRect(0, 0, 64, 64);
  })();
  var fog2 = document.createElement('canvas'), dawn = 0;     // 새 땅에 닿으면 해안이 좌우로 밝아 온다 — 안개 지도 위에 부드러운 타원 하나를 얹은 가면(dawn 0~1)
  fog2.width = fog.width; fog2.height = fog.height;
  function mask() {
    if (!dawn) return fog;
    var g = fog2.getContext('2d'), rx = 1560 * MS, ry = 980 * MS, r; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, fog2.width, fog2.height); g.drawImage(fog, 0, 0);
    g.setTransform(rx * dawn, 0, 0, ry * dawn, (shoreX * .3 * dawn + shoreX * (1 - dawn) - MX0) * MS, (K.COAST - 90 - MY0) * MS);
    r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.42, 'rgba(255,255,255,.95)'); r.addColorStop(.72, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-1, -1, 2, 2); return fog2;
  }
  function stamp(x, y, r) { fg.drawImage(brush, (x - r - MX0) * MS, (y - r - MY0) * MS, 2 * r * MS, 2 * r * MS); }
  var KC = 60, KW = Math.ceil(MW / KC), KH = Math.ceil(MH / KC), known = new Uint8Array(KW * KH);
  function markKnown(x, y, r) {
    var i0 = Math.max(0, (x - r - MX0) / KC | 0), i1 = Math.min(KW - 1, (x + r - MX0) / KC | 0), j0 = Math.max(0, (y - r - MY0) / KC | 0), j1 = Math.min(KH - 1, (y + r - MY0) / KC | 0), i, j;
    for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) if (Math.hypot(MX0 + (i + .5) * KC - x, MY0 + (j + .5) * KC - y) < r) known[j * KW + i] = 1;
  }
  function isKnown(x, y) { var i = (x - MX0) / KC | 0, j = (y - MY0) / KC | 0; return i >= 0 && j >= 0 && i < KW && j < KH && known[j * KW + i] === 1; }
  function refog() {
    fg.clearRect(0, 0, fog.width, fog.height); known.fill(0);
    stamp(0, 0, 240);
    save.trails.forEach(function (t) { for (var i = 0; i < t.length; i += 3) stamp(t[i], t[i + 1], t[i + 2]); });
    C.forEach(function (c) { if (c.lit) { stamp(c.x, c.y, 300); markKnown(c.x, c.y, K.NEAR); } });
  }

  /* ---------- 항해(그림과 분리된 규칙) ---------- */
  var S = { st: 'port', t: 0, x: 0, y: 40, a: -Math.PI / 2, ta: -Math.PI / 2, w: 0, v: 0, e: K.E0, emax: K.E0, load: [], far: 0, gust: 0, hitT: 9, hold: 0, trail: [], fresh: 0, lx: 0, ly: 0 };
  var fx = { shots: [], motes: [], rings: [], foam: [], wake: [], shake: 0, pulse: 0 };
  function litN() { return save.lit.length; }
  function radius(e) { return e <= 0 ? 0 : 58 + 132 * Math.sqrt(clamp(e / 12, 0, 1)) + 26 * clamp((e - 12) / 10, 0, 1); }
  function dist() { return Math.max(0, Math.round(-S.y / 5)); }

  function embark(goods) {
    if (save.first < 0) { save.first = goods[0]; build(); }
    C.forEach(function (c) { c.used = false; c.busy = false; });
    refog();
    S.st = 'sail'; S.t = 0; S.x = 0; S.y = 40; S.a = S.ta = -Math.PI / 2; S.w = 0; S.v = 60; S.load = goods.slice(); S.far = 0; S.gust = .6; S.hitT = 9; S.hold = 0; S.fresh = 0;
    S.emax = Math.min(K.EMAX, K.E0 + K.EUP * litN()); S.e = S.emax; S.trail = []; S.lx = S.x; S.ly = S.y;
    fx.shots = []; fx.motes = []; fx.rings = []; fx.foam = []; fx.wake = [];
  }
  function give(c, amount) {                               // 손님 → 배로 돌아오는 불빛
    fx.motes.push({ c: c, t: 0, g: c.g, amt: amount, s: hash(c.id, save.n, 7) > .5 ? 1 : -1 }); S.hold++;
  }
  function light(c) {
    c.lit = true; c.busy = false; c.litT = 0; c.seen = true; c.used = true; c.drawT = 0; S.fresh++;
    if (save.lit.indexOf(c.id) < 0) save.lit.push(c.id);
    store();                                               // 도중에 나가도 단골은 남는다
    c.next.forEach(function (o) { if (!o.hint) { o.hint = true; if (!o.seen) o.seenT = 0; } });
    fx.rings.push({ x: c.x, y: c.y, t: 0, c: GOODS[c.g].c, r: 320 }); stamp(c.x, c.y, 300);
    give(c, K.NEW);
  }
  function step(dt) {
    var i, c, d;
    for (i = 0; i < C.length; i++) { c = C[i]; c.seenT += dt; c.litT += dt; c.drawT += dt; }
    if (S.st !== 'sail') return;
    S.t += dt; S.hitT += dt;
    // 키 — 관성을 조금 준다
    var want = S.ta;
    if (S.x > K.WX) want = lerp(-Math.PI / 2, -Math.PI, .8); else if (S.x < -K.WX) want = lerp(-Math.PI / 2, 0, .8);
    d = angd(want, S.a); S.w += (clamp(d * 5, -K.TURN, K.TURN) - S.w) * Math.min(1, dt * 9); S.a += S.w * dt;
    // 속도 — 아는 바다는 빠르다
    S.gust = Math.max(0, S.gust - dt);
    var top = (isKnown(S.x, S.y) ? K.VK : K.VU) + 5 * slots(litN()) + (S.gust > 0 ? K.BOOST : 0);
    S.v += (top - S.v) * Math.min(1, dt * (S.v > top ? 1.4 : 2.6));
    S.x += Math.cos(S.a) * S.v * dt; S.y += Math.sin(S.a) * S.v * dt;
    if (-S.y > S.far) S.far = -S.y;
    // 불빛
    if (S.hold <= 0) S.e -= dt;
    var R = radius(S.e);
    // 지나온 자리
    if (Math.hypot(S.x - S.lx, S.y - S.ly) > 30) {
      S.lx = S.x; S.ly = S.y; var sr = Math.max(70, Math.round(R * .92)); stamp(S.x, S.y, sr);
      S.trail.push(Math.round(S.x), Math.round(S.y), sr);
    }
    // 뭍
    var bx = S.x + Math.cos(S.a) * 20, by = S.y + Math.sin(S.a) * 20;
    if (shoal(bx, by) > 0) {
      if (by < landY()) { ashore(); return; }
      if (S.hitT > .5) { S.e -= K.HIT; S.hitT = 0; fx.shake = 1; fx.rings.push({ x: bx, y: by, t: 0, c: '#ED6D20', r: 90 }); }
      var ex = height(bx + 8, by) - height(bx - 8, by), ey = height(bx, by + 8) - height(bx, by - 8), l = Math.hypot(ex, ey) || 1;
      ex /= l; ey /= l; S.x -= ex * 7; S.y -= ey * 7; S.v = Math.min(S.v, 70);
      var side = Math.sin(S.a - Math.atan2(ey, ex)) >= 0 ? 1 : -1;                 // 암초를 옆으로 흘려 낸다
      S.a = Math.atan2(ey, ex) + side * Math.max(1.45, Math.abs(angd(S.a, Math.atan2(ey, ex)))); if (angd(S.ta, S.a) && Math.cos(S.ta - Math.atan2(ey, ex)) > .3) S.ta = S.a;
    }
    // 손님
    for (i = 0; i < C.length; i++) {
      c = C[i]; d = Math.hypot(c.x - S.x, c.y - S.y);
      if (!c.seen && d < Math.max(R, 80) + 16) { c.seen = true; c.seenT = 0; if (save.seen.indexOf(c.id) < 0) save.seen.push(c.id); }
      if (c.lit) { if (!c.used && d < K.THROW + 26) { c.used = true; c.pop = 1; give(c, K.REG); } }
      else if (!c.busy && d < K.THROW && S.load.indexOf(c.g) > -1) { c.busy = true; S.hold++; fx.shots.push({ c: c, t: 0, x: S.x, y: S.y }); }
      if (c.pop > 0) c.pop = Math.max(0, c.pop - dt * 1.6);
    }
    for (i = fx.shots.length - 1; i >= 0; i--) { d = fx.shots[i]; d.t += dt / K.RT; if (d.t >= 1) { fx.shots.splice(i, 1); S.hold--; light(d.c); } }
    for (i = fx.motes.length - 1; i >= 0; i--) { d = fx.motes[i]; d.t += dt / .5; if (d.t >= 1) { fx.motes.splice(i, 1); S.hold--; S.e = Math.min(Math.max(S.emax, K.E0 + 4), S.e + d.amt); S.gust = .9; fx.pulse = 1; } }
    if (S.e <= 0 && S.hold <= 0) { S.e = 0; S.st = 'out'; S.t = 0; }
  }
  function endVoyage() {                                   // 불이 꺼졌거나 새 땅에 닿았을 때 — 기록을 남긴다
    var prev = save.best, was = slots(litN() - S.fresh);
    save.n++; save.last = Math.round(S.far); save.best = Math.max(save.best, save.last); if (S.trail.length) save.trails.push(S.trail); S.trail = [];
    if (save.trails.length > 40) save.trails.splice(0, save.trails.length - 40);
    store();
    return { prev: prev, far: Math.round(S.far), up: slots(litN()) > was, fresh: S.fresh };
  }
  function ashore() { S.st = 'land'; S.t = 0; S.v = 0; save.done = 1; save.best = Math.max(save.best, Math.round(S.far)); }
  function demand() {                                      // 만나 봤거나 단골에게 들은, 아직 물건을 못 받은 손님 수 — 다음에 뭘 실을지의 근거
    var n = [0, 0, 0, 0, 0]; C.forEach(function (c) { if (!c.lit && (c.seen || c.hint)) n[c.g]++; }); return n;
  }

  if (DBG) window.__pg = { K: K, S: S, get fol() { return fol; }, fx: fx, GOODS: GOODS, get C() { return C; }, get save() { return save; }, set save(v) { save = v; }, fresh: fresh, build: build, refog: refog, embark: embark, step: step, endVoyage: endVoyage, demand: demand, slots: slots, shoal: shoal, height: height, radius: radius, isKnown: isKnown, angd: angd, landY: landY, store: store };

  load(); build(); refog();
  /* ================= 화면 ================= */
  var W = 1, H = 1, dpr = 1, QUAL = 2, Z = .8, BG = '#0b0b0c', INK = '244,242,237', ORG = '237,109,32';
  var cam = { x: 0, y: 0, z: .8, ax: .5, ay: .6 }, fol = { x: 0, y: 0 }, tw = null, clock = 0, frameNo = 0;
  var vis = { R: 150, map: 0, dim: 0 };                     // 눈에 보이는 불빛 반경 · 해도 모드(0 항해 ~ 1 지도) · 암전
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w || 1; c.height = h || 1; return { c: c, g: c.getContext('2d') }; }
  function hex(c, a) { var n = parseInt(c.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function radial(size, stops) { var o = mk(size, size), r = size / 2, g = o.g.createRadialGradient(r, r, 0, r, r, r); stops.forEach(function (s) { g.addColorStop(s[0], s[1]); }); o.g.fillStyle = g; o.g.fillRect(0, 0, size, size); return o.c; }
  function glowOf(c) { return radial(128, [[0, hex(c, 1)], [.16, hex(c, .6)], [.42, hex(c, .19)], [1, hex(c, 0)]]); }
  var GLOW = GOODS.map(function (g) { return glowOf(g.c); }), GWARM = glowOf('#ffd2a4'), GORG = glowOf('#ED6D20');
  var LMASK = radial(256, [[0, 'rgba(255,255,255,1)'], [.5, 'rgba(255,255,255,.96)'], [.78, 'rgba(255,255,255,.5)'], [1, 'rgba(255,255,255,0)']]);
  var LWATER = radial(256, [[0, 'rgba(255,164,92,.58)'], [.14, 'rgba(255,134,58,.4)'], [.36, 'rgba(237,109,32,.23)'], [.68, 'rgba(226,92,24,.1)'], [1, 'rgba(210,80,20,0)']]);
  var LBEAM = radial(256, [[0, 'rgba(255,140,66,.2)'], [.45, 'rgba(240,114,38,.145)'], [.75, 'rgba(230,98,28,.06)'], [1, 'rgba(220,90,24,0)']]);   // 뱃머리 앞 — 한가운데가 튀지 않게
  var L1 = mk(), L2 = mk(), L3 = mk(), MC = null, MX = null, MQ = .26;

  /* ---------- 해도 그리기: 등고선(마칭 스퀘어)·암초 빗금·수심 숫자 ---------- */
  function iso(p, v, w, nx, ny, lv, x0, y0, s) {
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      var o = j * w + i, a = v[o], b = v[o + 1], d = v[o + w], c = v[o + w + 1], k = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (d > lv ? 1 : 0);
      if (k === 0 || k === 15) continue;
      var x = x0 + i * s, y = y0 + j * s, tx = x + s * (lv - a) / (b - a), ry = y + s * (lv - b) / (c - b), bx = x + s * (lv - d) / (c - d), ly = y + s * (lv - a) / (d - a);
      switch (k) {
        case 1: case 14: p.moveTo(x, ly); p.lineTo(bx, y + s); break;
        case 2: case 13: p.moveTo(bx, y + s); p.lineTo(x + s, ry); break;
        case 3: case 12: p.moveTo(x, ly); p.lineTo(x + s, ry); break;
        case 4: case 11: p.moveTo(tx, y); p.lineTo(x + s, ry); break;
        case 6: case 9: p.moveTo(tx, y); p.lineTo(bx, y + s); break;
        case 7: case 8: p.moveTo(x, ly); p.lineTo(tx, y); break;
        case 5: p.moveTo(x, ly); p.lineTo(tx, y); p.moveTo(bx, y + s); p.lineTo(x + s, ry); break;
        case 10: p.moveTo(x, ly); p.lineTo(bx, y + s); p.moveTo(tx, y); p.lineTo(x + s, ry); break;
      }
    }
  }
  function land(p, v, w, nx, ny, x0, y0, s) {              // 0보다 높은 자리(암초·땅)를 채우는 다각형
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) {
      var o = j * w + i, a = v[o], b = v[o + 1], d = v[o + w], c = v[o + w + 1];
      if (a <= 0 && b <= 0 && c <= 0 && d <= 0) continue;
      var x = x0 + i * s, y = y0 + j * s, P = [];
      if (a > 0) P.push(x, y); if ((a > 0) !== (b > 0)) P.push(x + s * a / (a - b), y);
      if (b > 0) P.push(x + s, y); if ((b > 0) !== (c > 0)) P.push(x + s, y + s * b / (b - c));
      if (c > 0) P.push(x + s, y + s); if ((c > 0) !== (d > 0)) P.push(x + s * d / (d - c), y + s);
      if (d > 0) P.push(x, y + s); if ((d > 0) !== (a > 0)) P.push(x, y + s * a / (a - d));
      p.moveTo(P[0], P[1]); for (var q = 2; q < P.length; q += 2) p.lineTo(P[q], P[q + 1]); p.closePath();
    }
  }
  function paintChart(g, x0, y0, nx, ny, s, o) {
    var w = nx + 1, n = w * (ny + 1), hv = new Float32Array(n), sv = new Float32Array(n), i, j, any = false, lv, k, p;
    for (j = 0; j <= ny; j++) for (i = 0; i <= nx; i++) { var y = y0 + j * s, h = height(x0 + i * s, y); hv[j * w + i] = h; h -= shoalAt(y); sv[j * w + i] = h; if (h > 0) any = true; }
    g.lineCap = g.lineJoin = 'round';
    for (lv = .14, k = 0; lv < .66; lv += .052, k++) {
      p = new Path2D(); iso(p, hv, w, nx, ny, lv, x0, y0, s);
      g.lineWidth = (k % 3 === 2 ? 1.25 : .85) * o.lw; g.strokeStyle = 'rgba(' + INK + ',' + (k % 3 === 2 ? .62 : .34) + ')'; g.stroke(p);
    }
    if (any) {
      p = new Path2D(); land(p, sv, w, nx, ny, x0, y0, s);
      g.fillStyle = 'rgba(' + ORG + ',.17)'; g.fill(p);
      if (y0 < landY()) {                                  // 새 땅 — 바다는 흰 등고선, 땅은 주황 산줄기
        for (lv = .75, k = 0; lv < 2.3; lv += .058, k++) { var q = new Path2D(); iso(q, hv, w, nx, ny, lv, x0, y0, s); g.lineWidth = (k % 4 === 3 ? 1.5 : .9) * o.lw; g.strokeStyle = 'rgba(255,' + Math.min(200, 128 + k * 5) + ',' + Math.min(140, 48 + k * 6) + ',' + (k % 4 === 3 ? .95 : .5) + ')'; g.save(); g.beginPath(); g.rect(x0, y0, nx * s, landY() - y0); g.clip(); g.stroke(q); g.restore(); }
      } else {
      g.save(); g.clip(p); g.beginPath();                  // 빗금 — 세계 좌표에 맞춰 타일 사이가 이어진다
      var st = o.hatch, a0 = Math.floor((x0 + y0) / st) * st, a1 = x0 + nx * s + y0 + ny * s;
      for (k = a0; k <= a1; k += st) { g.moveTo(k - y0, y0); g.lineTo(k - (y0 + ny * s), y0 + ny * s); }
      g.lineWidth = .8 * o.lw; g.strokeStyle = 'rgba(' + ORG + ',.55)'; g.stroke(); g.restore(); }
      p = new Path2D(); iso(p, sv, w, nx, ny, 0, x0, y0, s); g.lineWidth = 1.9 * o.lw; g.strokeStyle = '#ED6D20'; g.stroke(p);
    }
    if (o.sound) {                                         // 수심 숫자와 격자 십자 — 진짜 해도처럼
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '500 ' + 10.5 + 'px Oswald,sans-serif'; g.fillStyle = 'rgba(' + INK + ',.42)';
      var c0 = Math.floor(x0 / 170) - 1, c1 = Math.ceil((x0 + nx * s) / 170) + 1, r0 = Math.floor(y0 / 170) - 1, r1 = Math.ceil((y0 + ny * s) / 170) + 1;
      for (j = r0; j <= r1; j++) for (i = c0; i <= c1; i++) {
        var hx = hash(i, j, seed + 11), hy = hash(i, j, seed + 12); if (hx < .3) continue;
        var px = (i + hx) * 170, py = (j + hy) * 170, d = shoalAt(py) - height(px, py);
        if (d > .05) g.fillText(String(Math.round(d * 150)), px, py);
      }
      g.strokeStyle = 'rgba(' + INK + ',.3)'; g.lineWidth = .8; g.beginPath();
      for (j = Math.floor(y0 / 400); j <= Math.ceil((y0 + ny * s) / 400); j++) for (i = Math.floor(x0 / 400); i <= Math.ceil((x0 + nx * s) / 400); i++) { g.moveTo(i * 400 - 5, j * 400); g.lineTo(i * 400 + 5, j * 400); g.moveTo(i * 400, j * 400 - 5); g.lineTo(i * 400, j * 400 + 5); }
      g.stroke();
    }
  }
  var TS = 400, tiles = {}, tileN = 0, tpx = 640, budget = 0;
  function tile(i, j) {
    var o = mk(tpx, tpx); o.g.setTransform(tpx / TS, 0, 0, tpx / TS, -i * tpx, -j * tpx);
    paintChart(o.g, i * TS - 10, j * TS - 10, 42, 42, 10, { lw: 1 / Z, hatch: 11, sound: true });
    tileN++; return o;
  }
  function tilesTo(g, z, ox, oy, bx, by, bw, bh) {
    var p = TS * z, ex = Math.abs(p - tpx) < .01, i0 = Math.floor((bx - ox) / p), i1 = Math.floor((bx + bw - ox) / p), j0 = Math.floor((by - oy) / p), j1 = Math.floor((by + bh - oy) / p), i, j, k, t;
    for (j = j0; j <= j1; j++) for (i = i0; i <= i1; i++) {
      k = i + ',' + j; t = tiles[k];
      if (!t) { if (budget <= 0 || p < tpx * .5) continue; budget--; t = tiles[k] = tile(i, j); }
      t.u = frameNo;
      if (ex) g.drawImage(t.c, ox + i * tpx, oy + j * tpx); else { var X = Math.round(ox + i * p), Y = Math.round(oy + j * p); g.drawImage(t.c, X, Y, Math.round(ox + (i + 1) * p) - X, Math.round(oy + (j + 1) * p) - Y); }   // 조각끼리 겹치면 이음새가 선으로 보인다
    }
    if (tileN > 52) for (k in tiles) if (tiles[k].u < frameNo - 90) { delete tiles[k]; tileN--; }
  }
  function warm(n) {                                       // 출항하면 보일 바다를 고르는 동안·다가가는 동안 미리 그려 둔다(안 그러면 도착한 뒤에 조각이 하나씩 나타난다)
    var at = S.st !== 'port', far = S.st === 'out' || S.st === 'land' ? 1.5 : 1, x = at ? S.x : 0, y = at ? S.y : 0, w = W / Z * far, h = H / Z * far, i, j, k;   // 물러나기 직전에는 더 넓게
    for (j = Math.floor((y - h * .72) / TS); j <= Math.floor((y + h * .5) / TS); j++) for (i = Math.floor((x - w * .6) / TS); i <= Math.floor((x + w * .6) / TS); i++) { k = i + ',' + j; if (!tiles[k]) { tiles[k] = tile(i, j); tiles[k].u = frameNo; if (--n <= 0) return; } }
  }
  function mapChart() {                                    // 지도용 전체 해도 한 장 — 바다가 바뀔 때만 새로 그린다
    MC = mk(Math.ceil(MW * MQ), Math.ceil(MH * MQ)); MX = mk(MC.c.width, MC.c.height);
    MC.g.setTransform(MQ, 0, 0, MQ, -MX0 * MQ, -MY0 * MQ);
    var gs = 30, nx = Math.ceil(MW / gs), n0 = Math.round((landY() - MY0) / gs), o = { lw: 4, hatch: 62 };
    paintChart(MC.g, MX0, MY0, nx, n0, gs, o); paintChart(MC.g, MX0, MY0 + n0 * gs, nx, Math.ceil(MH / gs) - n0, gs, o);
  }
  function maskMap() {                                     // 밝힌 자리만 남긴다
    var g = MX.g; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, MX.c.width, MX.c.height); g.drawImage(MC.c, 0, 0);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(mask(), 0, 0, MX.c.width, MX.c.height);
  }

  function resize() {
    var r = root.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = Math.min(devicePixelRatio || 1, QUAL);
    var z = clamp(Math.sqrt(W * H) / 720, .76, 1.3); tpx = Math.round(TS * z * dpr); Z = tpx / (TS * dpr);
    [cv, L1.c, L2.c].forEach(function (c) { c.width = Math.round(W * dpr); c.height = Math.round(H * dpr); });
    L3.c.width = Math.ceil(W * dpr / 4); L3.c.height = Math.ceil(H * dpr / 4);
    tiles = {}; tileN = 0; if (!tw) aim(true);
  }
  function sx(x) { return (x - cam.x) * cam.z + W * cam.ax; }
  function sy(y) { return (y - cam.y) * cam.z + H * cam.ay; }

  /* ---------- 카메라 ---------- */
  function navH() { var n = document.getElementById('nav'); return n ? n.offsetHeight : 0; }
  function side() { return H < 520 && W > H; }             // 가로로 든 폰 — 글자는 왼쪽, 바다는 오른쪽
  function follow() { return { x: fol.x, y: fol.y, z: Z, ax: .5, ay: H > W ? .6 : .57 }; }
  function portView() {                                    // 첫 화면 — 불 켜진 배 한 척
    if (side()) return { x: 0, y: 0, z: Z, ax: .75, ay: (navH() + H) / 2 / H };
    var top = navH(), a = $('.pg-intro'), b = $('.pg-dock'), y0 = a ? a.offsetTop + a.offsetHeight : H * .4, y1 = b ? b.offsetTop : H * .8;
    return { x: 0, y: 0, z: Z, ax: .5, ay: clamp((Math.max(y0, top) + y1) / 2 / H, .42, .7) };
  }
  function chartView(full) {                               // 지도 — 출발지가 아래, 밝힌 데보다 조금 더 먼 어둠까지
    var sd = side(), log = $('.pg-log'), top = full || sd ? navH() + (sd && full ? 26 : 8) : log.offsetTop + log.offsetHeight + 6, dock = $('.pg-dock'), bot = sd ? 12 : full ? Math.max(96, endH()) : dock.offsetHeight + 34, ah = Math.max(120, H - top - bot);
    var y1 = 210, y0 = full ? K.COAST - 620 : Math.max(K.COAST - 560, -Math.max(save.best, 1500) - 460);
    var z = Math.min(ah / (y1 - y0), W * (sd ? .5 : .97) / (2 * K.WX * .95), Z * .42);
    return { x: 0, y: y1 - ah / 2 / z, z: z, ax: sd ? .75 : .5, ay: (top + ah / 2) / H };
  }
  function endH() { return Math.max($('.pg-end').offsetHeight, S.st === 'done' ? 0 : $('.pg-name').offsetHeight) + 40; }
  function aim(now) {                                      // 지금 상태에서 카메라가 있어야 할 자리
    var v = S.st === 'sail' || S.st === 'out' ? follow() : S.st === 'port' && !save.n ? portView() : chartView(S.st === 'land' || S.st === 'name' || S.st === 'done');
    if (now) { cam.x = v.x; cam.y = v.y; cam.z = v.z; cam.ax = v.ax; cam.ay = v.ay; } return v;
  }
  function fly(sec, delay) { tw = { t: -(delay || 0), d: CALM ? .01 : sec, f: { x: cam.x, y: cam.y, z: cam.z, ax: cam.ax, ay: cam.ay } }; }
  function camera(dt) {
    var la = 92; fol.x += (S.x + Math.cos(S.a) * la - fol.x) * Math.min(1, dt * 2.6); fol.y += (S.y + Math.sin(S.a) * la - fol.y) * Math.min(1, dt * 2.6);
    var v = aim();
    if (tw) {
      tw.t += dt; var u = clamp(tw.t / tw.d, 0, 1), e = u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
      // 배율은 로그로, 위치는 배율에 맞춰 — 줌하는 동안 한쪽으로 쏠리지 않게
      var z = Math.exp(lerp(Math.log(tw.f.z), Math.log(v.z), e)), q = Math.abs(v.z - tw.f.z) < 1e-4 ? e : (1 / z - 1 / tw.f.z) / (1 / v.z - 1 / tw.f.z);
      cam.z = z; cam.x = lerp(tw.f.x, v.x, q); cam.y = lerp(tw.f.y, v.y, q); cam.ax = lerp(tw.f.ax, v.ax, e); cam.ay = lerp(tw.f.ay, v.ay, e);
      if (u >= 1) tw = null;
    } else { cam.x = v.x; cam.y = v.y; cam.z = v.z; cam.ax = v.ax; cam.ay = v.ay; }
    vis.map = 1 - smooth((cam.z / Z - .42) / .46);
  }

  /* ---------- 그림 조각 ---------- */
  function glow(img, x, y, r, a) { if (a <= .003 || r <= 0) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(img, x - r, y - r, r * 2, r * 2); ctx.globalAlpha = 1; }
  function icon(g, x, y, size, col, fill, a, lw) {
    ctx.save(); ctx.globalAlpha *= a == null ? 1 : a; ctx.translate(x - size / 2, y - size / 2); ctx.scale(size / 24, size / 24); ctx.lineCap = ctx.lineJoin = 'round';
    if (fill) { ctx.fillStyle = fill; ctx.fill(ICON[g], 'evenodd'); }
    ctx.strokeStyle = col; ctx.lineWidth = lw || 1.7; ctx.stroke(ICON[g]); ctx.restore();
  }
  function bubble(g, x, y, r, has, a, tail) {              // 찾는 물건 — 지금 실은 물건이면 밝은 풍선, 아니면 테만
    ctx.save(); ctx.globalAlpha = a;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
    if (tail) { ctx.moveTo(x + r * .34, y + r * .8); ctx.lineTo(x, y + r * 1.42); ctx.lineTo(x - r * .34, y + r * .8); ctx.closePath(); }
    ctx.fillStyle = has ? '#fff6ea' : 'rgba(20,18,17,.9)'; ctx.fill();
    if (!has) { ctx.beginPath(); if (tail) { ctx.arc(x, y, r, 1.94, 1.2 + TAU); ctx.lineTo(x, y + r * 1.42); ctx.closePath(); } else ctx.arc(x, y, r, 0, TAU); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(' + INK + ',.55)'; ctx.stroke(); }
    icon(g, x, y, r * 1.24, has ? '#1a120d' : 'rgba(' + INK + ',.78)', null, 1, has ? 1.9 : 1.6); ctx.restore();
  }
  var HAIR = ['#2a1a14', '#6b3f22', '#1d1a20', '#a8632f'];
  function guy(h, al, ar, top, sit, hair) {                // 손님 — 발이 (0,0)인 작은 사람. al·ar: 팔 각도(0 아래 ~ PI 위), top: 윗옷 색
    var r = h * .165, y0 = -h + r * 2.1, hy = sit ? -h * .16 : -h * .4, w = h * .165, L = h * .34, skin = '#ffe3c8';
    ctx.lineCap = 'round'; ctx.strokeStyle = '#3b2f3a'; ctx.lineWidth = h * .125; ctx.beginPath();
    if (sit) { ctx.moveTo(-w * 1.5, -h * .05); ctx.lineTo(w * 1.5, -h * .05); } else { ctx.moveTo(-w * .5, hy); ctx.lineTo(-w * .7, 0); ctx.moveTo(w * .5, hy); ctx.lineTo(w * .7, 0); } ctx.stroke();
    ctx.strokeStyle = skin; ctx.lineWidth = h * .092; ctx.beginPath(); ctx.moveTo(-w, y0 + h * .06); ctx.lineTo(-w - Math.sin(al) * L, y0 + h * .06 + Math.cos(al) * L); ctx.moveTo(w, y0 + h * .06); ctx.lineTo(w + Math.sin(ar) * L, y0 + h * .06 + Math.cos(ar) * L); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-w * 1.2, y0 + h * .1); ctx.quadraticCurveTo(-w * 1.2, y0, -w * .6, y0); ctx.lineTo(w * .6, y0); ctx.quadraticCurveTo(w * 1.2, y0, w * 1.2, y0 + h * .1); ctx.lineTo(w * .86, hy); ctx.lineTo(-w * .86, hy); ctx.closePath(); ctx.fillStyle = top || '#a98d7c'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -h + r, r, 0, TAU); ctx.fillStyle = skin; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -h + r * .92, r * 1.06, Math.PI * 1.04, Math.PI * 1.96); ctx.quadraticCurveTo(0, -h + r * .35, -r * 1.05, -h + r * .8); ctx.fillStyle = HAIR[hair | 0]; ctx.fill();
  }
  function star(x, y, r, a) { ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r); ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill(); ctx.globalAlpha = 1; }
  function flash(c, t) { var p = (t * .31 + c.ph) % 1; return p < .045 ? 1 - p / .045 : p > .08 && p < .11 ? (1 - (p - .08) / .03) * .6 : 0; }   // 카메라를 받은 손님 — 가끔 플래시가 두 번 터진다
  function raft(c, x, y, k) {                              // 뗏목 위의 손님. 물건을 받으면 저마다 다르게 지낸다 — 자고, 먹고, 찍고, 춤추고, 반짝인다
    var t = clock, G = GOODS[c.g], i, q, u, hr = c.id % 4;
    ctx.save(); ctx.translate(x, y + Math.sin(t * 1.5 + c.ph) * 1.2 * k); ctx.rotate(Math.sin(t * .9 + c.ph) * .035); ctx.scale(k, k);
    ctx.beginPath(); ctx.ellipse(0, 3.4, 20, 7.6, 0, 0, TAU); ctx.fillStyle = '#1d120c'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, 0, 20, 7.6, 0, 0, TAU); ctx.fillStyle = c.lit ? '#7a4526' : '#5a3a26'; ctx.fill(); ctx.lineWidth = 1.1; ctx.strokeStyle = c.lit ? hex(G.c, .85) : 'rgba(255,214,176,.5)'; ctx.stroke();
    ctx.strokeStyle = 'rgba(20,10,5,.4)'; ctx.lineWidth = .9; ctx.beginPath(); for (i = -2; i < 3; i++) { u = Math.sqrt(1 - i * i / 9) * 7; ctx.moveTo(i * 6.7, -u); ctx.lineTo(i * 6.7, u); } ctx.stroke();
    if (!c.lit) { q = Math.sin(t * 7.5 + c.ph) * .42; guy(31, 2.62 + q, 2.62 - q, null, false, hr); }                          // 부른다 — 두 팔을 흔든다
    else if (c.g === 0) {                                  // 베개 — 잔다
      ctx.fillStyle = G.c; ctx.beginPath(); ctx.ellipse(-9.5, -4.6, 6.8, 4.8, -.06, 0, TAU); ctx.fill(); ctx.fillStyle = '#ffe3c8'; ctx.beginPath(); ctx.arc(-8, -7, 4.7, 0, TAU); ctx.fill(); ctx.fillStyle = HAIR[hr]; ctx.beginPath(); ctx.arc(-8.5, -7.2, 4.9, 2.2, 4.9); ctx.fill();
      q = 1 + Math.sin(t * 1.4 + c.ph) * .06; ctx.fillStyle = '#f3b9cc'; ctx.beginPath(); ctx.moveTo(-4.5, 0); ctx.quadraticCurveTo(-4, -9.5 * q, 5, -8.8 * q); ctx.quadraticCurveTo(15, -8 * q, 16, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd3e0'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; for (i = 0; i < 2; i++) { q = (t * .32 + i * .5 + c.ph) % 1; ctx.globalAlpha = Math.sin(q * Math.PI); ctx.font = '600 ' + (9 + q * 7).toFixed(1) + 'px Oswald,sans-serif'; ctx.fillText('z', -2 + q * 9 + Math.sin(q * 6) * 2, -14 - q * 20); } ctx.globalAlpha = 1;
    } else if (c.g === 1) {                                // 그릇 — 먹는다
      q = Math.sin(t * 4 + c.ph); ctx.save(); ctx.translate(-2, 0); guy(27, .5, 1.1 + (q > 0 ? q * .9 : 0), '#e9f3dc', true, hr); ctx.restore();
      ctx.beginPath(); ctx.arc(9, -7, 5.8, 0, Math.PI); ctx.closePath(); ctx.fillStyle = G.c; ctx.fill(); ctx.beginPath(); ctx.ellipse(9, -7, 5.8, 1.7, 0, 0, TAU); ctx.fillStyle = '#fffaf0'; ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.2; ctx.lineCap = 'round'; for (i = 0; i < 2; i++) { q = (t * .55 + i * .5 + c.ph) % 1; ctx.globalAlpha = Math.sin(q * Math.PI) * .75; u = -10 - q * 9; ctx.beginPath(); ctx.moveTo(7.5 + i * 3.5, u); ctx.quadraticCurveTo(10 + i * 3.5, u - 2.5, 7.5 + i * 3.5, u - 5); ctx.stroke(); } ctx.globalAlpha = 1;
    } else if (c.g === 2) {                                // 카메라 — 찍는다
      guy(31, 2.2, 2.2, '#f4e3b4', false, hr); ctx.fillStyle = '#241710'; ctx.beginPath(); ctx.rect(-7.5, -30.5, 15, 9); ctx.fill(); ctx.beginPath(); ctx.arc(0, -26, 3.3, 0, TAU); ctx.fillStyle = G.c; ctx.fill(); ctx.beginPath(); ctx.arc(0, -26, 1.5, 0, TAU); ctx.fillStyle = '#241710'; ctx.fill();
      q = flash(c, t); if (q) { ctx.fillStyle = '#fff'; star(5, -30, 17 * q, q); }
    } else if (c.g === 3) {                                // 티셔츠 — 춤춘다
      q = Math.sin(t * 6.4 + c.ph); ctx.save(); ctx.translate(0, -Math.abs(q) * 3.6); ctx.rotate(q * .13); guy(31, 2.1 + q * .55, 2.1 - q * .55, '#ffffff', false, hr); ctx.strokeStyle = '#ED6D20'; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.arc(0, -17.5, 2.5, .3, 2.84); ctx.stroke(); ctx.restore();
    } else {                                               // 세럼 — 반짝인다
      guy(31, 2.75, 2.75, '#d8cdfa', false, hr); ctx.fillStyle = '#fff'; for (i = 0; i < 3; i++) { q = (t * .55 + i / 3 + c.ph) % 1; star([-13, 13, 3][i], [-29, -33, -40][i], 5.4 * Math.sin(q * Math.PI), Math.sin(q * Math.PI)); }
    }
    ctx.restore();
  }
  var CREW = [[21, 0], [-15, -3.4], [-15, 3.4], [-2.5, -4.6], [-2.5, 4.6], [-18, 0], [12, -2.6], [12, 2.6], [-8.5, -4.6], [-8.5, 4.6], [3, -4.4], [3, 4.4], [-12, 0], [15.5, 0]];   // 갑판 위 자리 — 캡틴은 뱃머리에 홀로
  function ship(x, y, a, k, lv, crew, dim) {               // 위에서 본 개척선. 홈의 배처럼 주황 선체 + 크림색 크루. 단골이 늘면 커지고 돛이 는다
    var s = k * [1.22, 1.42, 1.62][lv - 1], i;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a + Math.sin(clock * 1.9) * .025); ctx.scale(s, s); ctx.globalAlpha = 1 - dim * .75;
    ctx.beginPath(); ctx.moveTo(-23, -6.6); ctx.bezierCurveTo(-12, -11, 12, -10.5, 31, 0); ctx.bezierCurveTo(12, 10.5, -12, 11, -23, 6.6); ctx.quadraticCurveTo(-26, 0, -23, -6.6); ctx.closePath();
    ctx.fillStyle = '#b84a12'; ctx.fill(); ctx.lineWidth = 1.7; ctx.strokeStyle = '#ffb27d'; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-20.5, -4.6); ctx.bezierCurveTo(-11, -8, 11, -7.4, 25, 0); ctx.bezierCurveTo(11, 7.4, -11, 8, -20.5, 4.6); ctx.closePath(); ctx.fillStyle = '#ED6D20'; ctx.fill();
    ctx.strokeStyle = 'rgba(90,34,6,.45)'; ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(-20, 0); ctx.lineTo(22, 0); ctx.moveTo(-19, -2.6); ctx.lineTo(18, -2.6); ctx.moveTo(-19, 2.6); ctx.lineTo(18, 2.6); ctx.stroke();
    for (i = 0; i < Math.min(crew, CREW.length); i++) { ctx.beginPath(); ctx.arc(CREW[i][0], CREW[i][1], i ? 1.75 : 2.2, 0, TAU); ctx.fillStyle = i ? '#ffe2c4' : '#fffaf2'; ctx.fill(); }
    var sails = lv === 1 ? [4] : lv === 2 ? [-9, 7] : [-13, -1, 10.5], span = lv === 1 ? 14 : 15;   // 돛
    for (i = 0; i < sails.length; i++) {
      var m = sails[i], q = span * (lv === 3 && i !== 1 ? .84 : 1), bl = 7.5 + Math.sin(clock * 2.3 + i) * .7;
      ctx.beginPath(); ctx.moveTo(m - 1.5, -q); ctx.quadraticCurveTo(m + bl, 0, m - 1.5, q); ctx.quadraticCurveTo(m + bl - 6.5, 0, m - 1.5, -q); ctx.fillStyle = '#fff3e2'; ctx.fill();
      ctx.lineWidth = .7; ctx.strokeStyle = 'rgba(120,60,24,.5)'; ctx.stroke();
    }
    ctx.restore();
  }

  /* ---------- 한 장면 ---------- */
  function drawSea(k) {
    var z = cam.z * dpr, w = cv.width, h = cv.height, g, ox = (W * cam.ax - cam.x * cam.z) * dpr, oy = (H * cam.ay - cam.y * cam.z) * dpr;
    if (Math.abs(TS * z - tpx) < .01) { ox = Math.round(ox); oy = Math.round(oy); }
    // 밝혀 둔 바다 — 어둡게
    g = L1.g; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); tilesTo(g, z, ox, oy, 0, 0, w, h);
    g.globalCompositeOperation = 'destination-in'; g.imageSmoothingEnabled = true; g.setTransform(z / MS, 0, 0, z / MS, ox + MX0 * z, oy + MY0 * z); g.drawImage(mask(), 0, 0);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = (.46 + .36 * dawn) * k; ctx.drawImage(L1.c, 0, 0); ctx.globalAlpha = 1;
    // 지금 불빛 — 배 둘레 원 + 뱃머리 앞으로 뻗는 타원
    var R = vis.R; if (R < 2) return;
    var px = S.x * z + ox, py = S.y * z + oy, r = R * z, q = 4;
    g = L3.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, L3.c.width, L3.c.height); g.drawImage(LMASK, (px - r) / q, (py - r) / q, 2 * r / q, 2 * r / q);
    g.translate(px / q, py / q); g.rotate(S.a); g.drawImage(LMASK, r * .1 / q, -r * .66 / q, r * 2 / q, r * 1.32 / q);
    ctx.globalAlpha = k; ctx.drawImage(LWATER, px - r * 1.08, py - r * 1.08, r * 2.16, r * 2.16);
    ctx.save(); ctx.translate(px, py); ctx.rotate(S.a); ctx.globalAlpha = k; ctx.drawImage(LBEAM, 0, -r * .64, r * 2.1, r * 1.28); ctx.restore();
    var bx = Math.max(0, Math.floor(px - r * 2.15)), by = Math.max(0, Math.floor(py - r * 2.15)), bw = Math.min(w, Math.ceil(px + r * 2.15)) - bx, bh = Math.min(h, Math.ceil(py + r * 2.15)) - by;
    if (bw < 2 || bh < 2) return;
    g = L2.g; g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.beginPath(); g.rect(bx, by, bw, bh); g.clip(); g.globalCompositeOperation = 'source-over'; g.clearRect(bx, by, bw, bh); tilesTo(g, z, ox, oy, bx, by, bw, bh);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(L3.c, 0, 0, L3.c.width * q, L3.c.height * q); g.restore();
    ctx.globalAlpha = k; ctx.drawImage(L2.c, bx, by, bw, bh, bx, by, bw, bh); ctx.globalAlpha = 1;
  }
  function waves(k) {                                      // 불빛 안에서만 보이는 물결
    var R = vis.R, c = 58, i, j, n, t = clock; if (R < 20) return;
    var B = [new Path2D(), new Path2D(), new Path2D()], u = cam.z;
    for (j = Math.floor((S.y - R) / c); j <= (S.y + R) / c; j++) for (i = Math.floor((S.x - R) / c); i <= (S.x + R) / c; i++) {
      var h1 = hash(i, j, 901), h2 = hash(i, j, 902), x = (i + h1) * c + Math.sin(t * .5 + h2 * 9) * 5, y = (j + h2) * c, d = Math.hypot(x - S.x, y - S.y) / R;
      if (d > .94) continue; var a = Math.sin(t * 1.15 + h1 * 40) * (1 - d * d); if (a < .2) continue;
      n = a > .75 ? 2 : a > .45 ? 1 : 0; var X = sx(x), Y = sy(y), l = 8 * u; B[n].moveTo(X - l, Y); B[n].quadraticCurveTo(X - l * .4, Y - 4 * u, X, Y); B[n].quadraticCurveTo(X + l * .4, Y + 4 * u, X + l, Y);
    }
    ctx.lineCap = 'round'; ctx.lineWidth = 1.1; for (n = 0; n < 3; n++) { ctx.strokeStyle = 'rgba(255,214,176,' + (.16 + n * .17) * k + ')'; ctx.stroke(B[n]); }
  }
  function wake(k) {
    var w = fx.wake, i, p, q, a, o; if (w.length < 3) return; ctx.lineCap = 'butt';
    for (var s = -1; s <= 1; s += 2) for (i = 1; i < w.length; i++) {
      p = w[i - 1]; q = w[i]; a = 1 - q.t / 1.7; if (a <= 0) continue; o = 5 + q.t * 20; var o2 = 5 + p.t * 20;
      ctx.beginPath(); ctx.moveTo(sx(p.x - Math.sin(p.a) * o2 * s), sy(p.y + Math.cos(p.a) * o2 * s)); ctx.lineTo(sx(q.x - Math.sin(q.a) * o * s), sy(q.y + Math.cos(q.a) * o * s));
      ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,226,198,' + a * a * .5 * k + ')'; ctx.stroke();
    }
  }
  function links(mapK) {                                   // 단골이 알려 준 길 — 다음 손님까지 점선
    ctx.save(); ctx.setLineDash([1, 7]); ctx.lineCap = 'round'; ctx.lineWidth = mapK > .5 ? 1.2 : 1.8;
    C.forEach(function (c) {
      if (!c.lit) return; var u = smooth((c.litT - .25) / .9);
      c.next.forEach(function (o) { if ((o.lit && mapK < .5) || (!o.lit && save.done)) return; ctx.strokeStyle = o.lit ? hex(GOODS[c.g].c, .28) : 'rgba(255,226,198,' + (mapK > .5 ? .5 : .6) + ')'; ctx.beginPath(); ctx.moveTo(sx(c.x), sy(c.y)); ctx.lineTo(sx(lerp(c.x, o.x, u)), sy(lerp(c.y, o.y, u))); ctx.stroke(); });
      if (c.out && !save.done) { ctx.strokeStyle = 'rgba(255,170,110,.8)'; ctx.beginPath(); ctx.moveTo(sx(c.x), sy(c.y)); ctx.lineTo(sx(lerp(c.x, c.out.x, u)), sy(lerp(c.y, c.out.y, u))); ctx.stroke(); }
    });
    ctx.restore();
  }
  function people(k) {                                     // 항해 화면의 손님
    if (S.st === 'port' && !save.n) return;               // 첫 화면엔 배 한 척만
    var u = cam.z, i, c, x, y, d, a, G, inL, has;
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < C.length; i++) {
      c = C[i]; x = sx(c.x); y = sy(c.y); if (x < -260 || x > W + 260 || y < -260 || y > H + 260) continue; G = GOODS[c.g]; d = Math.hypot(c.x - S.x, c.y - S.y);
      if (c.lit) {
        a = clamp(c.litT / .5, 0, 1); var br = c.g === 0 ? .8 + .2 * Math.sin(clock * 1.4 + c.ph) : c.g === 3 ? .82 + .18 * Math.sin(clock * 6 + c.ph) : .9 + .08 * Math.sin(clock * 2 + c.ph), f = c.g === 2 ? flash(c, clock) : 0;
        glow(GLOW[c.g], x, y, (190 + 60 * c.pop) * u * (.6 + .4 * a), .34 * br * a * k); glow(GLOW[c.g], x, y, 58 * u, .5 * br * a * k); if (f) glow(GWARM, x, y, 230 * u, f * .9 * k);
      } else {                                             // 어둠 속의 작은 불씨 — 멀리서도 보인다
        a = smooth((1250 - d) / 700) * (.55 + .3 * Math.sin(clock * 3.1 + c.ph) + .15 * Math.sin(clock * 7.7 + c.ph * 2)); if (c.hint || c.seen) a = Math.max(a, .5);
        glow(GWARM, x, y, 30, a * .75 * k); glow(GWARM, x, y, 9, a * k);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < C.length; i++) {
      c = C[i]; x = sx(c.x); y = sy(c.y); if (x < -60 || x > W + 60 || y < -90 || y > H + 60) continue; d = Math.hypot(c.x - S.x, c.y - S.y);
      inL = smooth((vis.R * 1.12 + 26 - d) / 46); has = S.load.indexOf(c.g) > -1;
      a = c.lit ? 1 : inL; if (a > .01) { ctx.globalAlpha = a * k; raft(c, x, y, u); ctx.globalAlpha = 1; }
      if (!c.lit && !c.busy && (c.seen || c.hint)) {
        var pop = c.seenT < .45 ? 1 + .5 * Math.sin(c.seenT / .45 * Math.PI) : 1, shake = !has && inL > .5 ? Math.sin(clock * 16) * 1.5 * clamp(1 - c.seenT / .9, 0, 1) : 0;
        bubble(c.g, x + shake, y - (inL > .5 ? 42 : 42 * inL * 2) * u - 25 + Math.sin(clock * 2 + c.ph) * 1.5, 16 * pop, has, k * (has ? .96 : .5 + .4 * inL), true);
      }
    }
  }
  function edges(k) {                                      // 화면 밖 손님 — 가장자리에 새어 드는 불빛, 아는 손님은 물건까지
    var m = 26, tp = 112, i, c, x, y, d, cx = sx(S.x), cy = sy(S.y), used = [];
    var L = C.filter(function (c) { return !c.lit && !c.busy; }).map(function (c) { return [Math.hypot(c.x - S.x, c.y - S.y), c]; }).sort(function (a, b) { return a[0] - b[0]; });
    for (i = 0; i < L.length; i++) {
      d = L[i][0]; c = L[i][1]; if (d > 1500) break; x = sx(c.x); y = sy(c.y); if (x > m * .3 && x < W - m * .3 && y > tp * .4 && y < H - m * .3) continue;
      var vx = x - cx, vy = y - cy, t = Math.min(vx > 0 ? (W - m - cx) / vx : vx < 0 ? (m - cx) / vx : 9, vy > 0 ? (H - m - cy) / vy : vy < 0 ? (tp - cy) / vy : 9), ex = cx + vx * t, ey = cy + vy * t, kn = c.seen || c.hint, has = S.load.indexOf(c.g) > -1, a = smooth((1500 - d) / 900);
      ctx.globalCompositeOperation = 'lighter'; var gx = x < m ? -4 : x > W - m ? W + 4 : ex, gy = y < tp ? -4 : y > H - m ? H + 4 : ey, tw2 = .75 + .25 * Math.sin(clock * 3 + c.ph); glow(GORG, gx, gy, 62, a * .42 * tw2 * k); glow(GWARM, gx, gy, 20, a * .85 * tw2 * k); ctx.globalCompositeOperation = 'source-over';
      if (!kn || used.some(function (p) { return Math.hypot(p[0] - ex, p[1] - ey) < 34; })) continue;
      used.push([ex, ey]); bubble(c.g, ex, ey, 12.5, has, (has ? .92 : .42) * (.45 + .55 * a) * k, false);
    }
  }
  function flights(k) {
    var u = cam.z, i, o, t, x, y;
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < fx.motes.length; i++) {                // 손님 → 배: 불빛이 돌아온다
      o = fx.motes[i]; t = o.t * o.t * (3 - 2 * o.t); for (var j = 0; j < 5; j++) { var q = clamp(t - j * .05, 0, 1), mx = (o.c.x + S.x) / 2 - (S.y - o.c.y) * .28 * o.s, my = (o.c.y + S.y) / 2 + (S.x - o.c.x) * .28 * o.s, v = 1 - q; x = v * v * o.c.x + 2 * v * q * mx + q * q * S.x; y = v * v * o.c.y + 2 * v * q * my + q * q * S.y; glow(GLOW[o.g], sx(x), sy(y), (22 - j * 3) * u, (.95 - j * .17) * k); }
    }
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < fx.shots.length; i++) {                // 배 → 손님: 물건이 날아간다
      o = fx.shots[i]; t = o.t; x = sx(lerp(S.x, o.c.x, t)); y = sy(lerp(S.y, o.c.y, t)) - Math.sin(t * Math.PI) * 34 * u; bubble(o.c.g, x, y, 13 + 6 * Math.sin(t * Math.PI), true, k, false);
    }
    for (i = 0; i < fx.rings.length; i++) { o = fx.rings[i]; t = o.t / .8; ctx.beginPath(); ctx.arc(sx(o.x), sy(o.y), o.r * u * (1 - Math.pow(1 - t, 3)), 0, TAU); ctx.lineWidth = 2.4 * (1 - t) + .3; ctx.strokeStyle = hex(o.c, (1 - t) * .8 * k); ctx.stroke(); }
  }
  function drawMap(k) {
    var z = cam.z, i, c, x, y, t, a;
    ctx.globalAlpha = (save.done ? .95 : .72) * k; ctx.drawImage(MX.c, sx(MX0), sy(MY0), MW * z, MH * z); ctx.globalAlpha = 1;
    ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';      // 지나온 항로
    var T = save.trails, live = S.trail.length ? T.concat([S.trail]) : T;
    for (i = 0; i < live.length; i++) { t = live[i]; if (t.length < 6) continue; var last = i === live.length - 1; ctx.beginPath(); ctx.moveTo(sx(0), sy(40)); for (var j = 0; j < t.length; j += 3) ctx.lineTo(sx(t[j]), sy(t[j + 1])); ctx.lineWidth = last ? 1.7 : 1; ctx.strokeStyle = last ? 'rgba(255,150,86,' + .95 * k + ')' : 'rgba(' + INK + ',' + .2 * k + ')'; ctx.stroke(); }
    ctx.restore(); ctx.globalAlpha = k; links(1); ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < C.length; i++) {
      c = C[i]; x = sx(c.x); y = sy(c.y); if (!c.lit) continue; a = 1; if (S.st === 'chart' && c.litT < 90 && c.mapAt) a = smooth((S.t - c.mapAt) / .4);
      var br = c.g === 0 ? .8 + .2 * Math.sin(clock * 1.4 + c.ph) : c.g === 3 ? .8 + .2 * Math.sin(clock * 6 + c.ph) : .92 + .08 * Math.sin(clock * 2 + c.ph), f = c.g === 2 ? flash(c, clock) : 0;
      glow(GLOW[c.g], x, y, 34 * (1 + (1 - a) * .8), .62 * br * a * k); glow(GLOW[c.g], x, y, 10, a * k); if (f) glow(GWARM, x, y, 46, f * k);
    }
    glow(GORG, sx(0), sy(40), 26, .8 * k);
    ctx.globalCompositeOperation = 'source-over';
    for (i = 0; i < C.length; i++) { c = C[i]; x = sx(c.x); y = sy(c.y); if (c.lit) { ctx.beginPath(); ctx.arc(x, y, 2.1, 0, TAU); ctx.fillStyle = hex('#ffffff', .95 * k); ctx.fill(); } else if ((c.seen || c.hint) && !save.done) { var pick = sel.indexOf(c.g) > -1; bubble(c.g, x, y, 9.5, pick || hot === c.g, (pick || hot === c.g ? 1 : .8) * k, false); } }
    if (S.st === 'sail') ship(sx(S.x), sy(S.y), S.a, .36 + z * .4, slots(litN()), 0, 0);   // 출항하며 다가가는 동안 — 항해 화면의 배와 같은 자리
    else ship(sx(save.done ? shoreX : 0), sy(save.done ? shoreY : 40), -Math.PI / 2, .36 + z * .4, slots(litN()), 0, 0);
  }
  var sel = [], hot = -1;

  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; ctx.fillStyle = BG; ctx.fillRect(0, 0, cv.width, cv.height);
    var m = vis.map, k = 1 - m; budget = 2;
    if (k > .01) drawSea(k);
    var s = CALM ? 0 : fx.shake * 5; ctx.setTransform(dpr, 0, 0, dpr, s * Math.sin(clock * 61) * dpr, s * Math.cos(clock * 53) * dpr);
    if (k > .01) {
      ctx.globalAlpha = k; waves(k); links(0); wake(k); people(k); flights(k);
      if (S.st !== 'land' || S.t < 2.4) { ctx.globalCompositeOperation = 'lighter'; glow(GORG, sx(S.x), sy(S.y), 70 * cam.z, .55 * k * (1 - vis.dim)); glow(GWARM, sx(S.x + Math.cos(S.a) * 40), sy(S.y + Math.sin(S.a) * 40), 24 * cam.z, .95 * k * (1 - vis.dim)); ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = k; ship(sx(S.x), sy(S.y), S.a, cam.z, slots(litN()), 1 + litN(), vis.dim); ctx.globalAlpha = 1; }
      if (S.st === 'sail') edges(k);
    }
    if (m > .01) drawMap(m);
    if (S.st === 'sail' && S.e < K.ELOW) {                 // 꺼지기 직전 — 어둠이 조여 온다
      var q = (1 - S.e / K.ELOW) * (.75 + .25 * Math.sin(clock * 9)), g = ctx.createRadialGradient(sx(S.x), sy(S.y), 60, sx(S.x), sy(S.y), Math.max(W, H) * .75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + .85 * q + ')'); ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);
    }
    if (joy && joy.on) { ctx.globalAlpha = .5; ctx.beginPath(); ctx.arc(joy.x0, joy.y0, 40, 0, TAU); ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(' + INK + ',.45)'; ctx.stroke(); ctx.beginPath(); ctx.arc(joy.x0 + joy.kx, joy.y0 + joy.ky, 15, 0, TAU); ctx.fillStyle = 'rgba(' + INK + ',.4)'; ctx.fill(); ctx.globalAlpha = 1; }
  }

  /* ================= 진행·조작 ================= */
  var html = document.documentElement, shown = '', joy = null, mouse = null, keys = {}, last = 0, onScreen = true, count = null, launching = false, newly = [];
  var el = { goods: $('.pg-goods'), q: $('.pg-q'), n: $('.pg-n'), big: $('.pg-big b'), msg: $('.pg-msg'), tip: $('.pg-tip'), far: $('.pg-hud b'), load: $('.pg-load'), form: $('.pg-name'), input: $('.pg-name input'), land: $('.pg-land'), end: $('.pg-end p'), again: $('.pg-again') };
  function svg(i) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + GOODS[i].d + '"/></svg>'; }
  el.goods.innerHTML = GOODS.map(function (g, i) { return '<button type="button" class="pg-g" data-i="' + i + '">' + svg(i) + '<b>' + g.n + '</b><i></i></button>'; }).join('');
  var btns = [].slice.call(el.goods.children);
  btns.forEach(function (b, i) {
    b.addEventListener('click', function () { choose(i); });
    b.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hot = i; });      // 올려 두면 지도에서 그 물건을 찾는 손님이 밝아진다
    b.addEventListener('pointerleave', function () { hot = -1; });
  });
  function dock() {
    var d = demand(), n = slots(litN());
    el.q.textContent = n === 1 ? '뭘 싣고 갈까요?' : sel.length && sel.length < n ? '하나 더 고르세요' : (n === 2 ? '두' : '세') + ' 가지를 실을 수 있어요';
    btns.forEach(function (b, i) { b.classList.toggle('on', sel.indexOf(i) > -1); b.setAttribute('aria-pressed', String(sel.indexOf(i) > -1)); b.lastChild.textContent = save.n && d[i] ? d[i] + '명' : ''; });
    root.classList.toggle('has-log', save.n > 0);
  }
  function choose(i) {
    if (S.st !== 'port' || launching || sel.length >= slots(litN())) return;   // 다 고른 뒤 출항까지의 짧은 틈에 더 눌러도 무시
    var p = sel.indexOf(i); if (p > -1) sel.splice(p, 1); else sel.push(i);
    dock(); if (sel.length >= slots(litN())) setTimeout(depart, CALM ? 0 : 170);
  }
  function depart() {
    if (S.st !== 'port' || !sel.length) return;
    embark(sel); S.hold = 1; launching = true; newly = []; vis.dim = 0; fol.x = S.x; fol.y = S.y - 92; sel = []; hot = -1; mouse = null; joy = null;
    toTop();
    el.load.innerHTML = S.load.map(function (g) { return svg(g); }).join('');
    fly(save.n ? 1.35 : .8); sync();
    if (save.n < 2) { el.tip.textContent = matchMedia('(hover: none)').matches ? '화면을 끌면 그쪽으로 가요' : '마우스나 방향키로 배를 모세요'; el.tip.classList.add('on'); }
  }
  function toTop() { try { window.scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { window.scrollTo(0, 0); } }
  function steered() { if (el.tip.classList.contains('on') && S.t > 1.2) el.tip.classList.remove('on'); }
  function toChart() {
    var r = endVoyage(); C.forEach(function (c) { c.mapAt = 0; }); newly.forEach(function (c, i) { c.mapAt = 1 + i * .2; });
    maskMap(); S.st = 'chart'; S.t = 0; joy = null; fx.rings = []; fly(1.55, .1); vis.dim = 1; sel = [];
    var d = demand(), b = 0, i, n = slots(litN()); for (i = 1; i < 5; i++) if (d[i] > d[b]) b = i;
    el.n.textContent = nth() + (r.prev ? r.far > r.prev ? ' · 최고 기록' : ' · 최고 ' + Math.round(save.best / 5) + '해리' : ''); count = { t: 0, to: Math.round(r.far / 5) }; el.big.textContent = '0';
    el.msg.textContent = r.up ? '단골이 ' + litN() + '명이 되어 배가 커졌어요.' : d[b] ? GOODS[b].n + GOODS[b].j + ' 찾는 손님이 ' + d[b] + '명 있어요.' : '불빛을 따라 더 멀리 가 보세요.';
    dock(); sync();
  }
  function restore() {                                     // 다시 들어왔을 때 — 하던 자리에서
    if (save.done) { S.st = save.name ? 'done' : 'name'; S.t = 9; var t = save.trails[save.trails.length - 1] || [0, K.COAST + 300, 100]; shoreX = t[t.length - 3]; shoreY = t[t.length - 2]; dawn = 1; el.land.textContent = save.name; endline(); }
    else if (save.n) { var d = demand(), b = 0, i; for (i = 1; i < 5; i++) if (d[i] > d[b]) b = i; el.n.textContent = nth() + (save.n > 1 ? ' · 최고 ' + Math.round(save.best / 5) + '해리' : ''); el.big.textContent = Math.round((save.last || 0) / 5); el.msg.textContent = d[b] ? GOODS[b].n + GOODS[b].j + ' 찾는 손님이 ' + d[b] + '명 있어요.' : '불빛을 따라 더 멀리 가 보세요.'; }
  }
  function nth() { return save.n === 1 ? '첫 항해' : save.n + '번째 항해'; }
  function endline() { el.end.textContent = nth() + '에서 찾은 땅 · 단골 ' + litN() + '명'; }
  function sync() {                                        // 상태가 바뀐 순간 한 번 — DOM 쪽 화면을 맞춘다
    var st = S.st === 'port' && !save.n ? 'intro' : S.st; if (st === shown) return; shown = st;
    root.setAttribute('data-st', st); html.classList.toggle('pg-on', st === 'sail' || st === 'out' || st === 'land');
    if (st === 'land') { fx.shots = []; fx.motes = []; shoreX = S.x; shoreY = S.y; endVoyage(); joy = null; el.tip.classList.remove('on'); C.forEach(function (c) { c.mapAt = 0; }); fx.rings.push({ x: S.x, y: S.y, t: 0, c: '#ffd2a4', r: 900 }); fly(2.6, 1); }
    if (st === 'name') { endline(); if (matchMedia('(hover: hover)').matches) setTimeout(function () { el.input.focus({ preventScroll: true }); }, 500); }
  }
  el.input.addEventListener('input', function () { el.land.textContent = el.input.value.slice(0, 12); });
  el.form.addEventListener('submit', function (e) {
    e.preventDefault(); var v = el.input.value.replace(/\s+/g, ' ').trim().slice(0, 12); if (!v) { el.input.focus(); return; }
    save.name = v; el.land.textContent = v; store(); el.input.blur(); S.st = 'done'; S.t = 0; toTop(); fly(.8); sync();
  });
  el.again.addEventListener('click', function () { save = fresh((save.sea || 1) + 1); store(); newSea(); S.st = 'port'; S.t = 0; sel = []; el.input.value = ''; el.land.textContent = ''; dock(); sync(); aim(true); });
  function newSea() { dawn = 0; build(); refog(); tiles = {}; tileN = 0; mapChart(); maskMap(); S.x = 0; S.y = 0; S.a = S.ta = -Math.PI / 2; S.trail = []; S.load = []; fx.wake = []; vis.R = 0; }

  /* 조작 — 손가락: 끌면 그 방향(떠다니는 조이스틱), 톡 누르면 누른 곳으로 · 마우스: 커서를 따라 · 방향키 */
  function pt(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cv.addEventListener('pointerdown', function (e) {
    if (S.st !== 'sail') return; var p = pt(e); e.preventDefault();
    if (e.pointerType === 'mouse') { mouse = p; return; }
    if (joy) return; joy = { id: e.pointerId, x0: p[0], y0: p[1], sx: p[0], sy: p[1], kx: 0, ky: 0, t: e.timeStamp, on: true, far: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (x) { }
  });
  cv.addEventListener('pointermove', function (e) {
    if (S.st !== 'sail') return; var p = pt(e);
    if (e.pointerType === 'mouse') { if (mouse || p[1] < sy(S.y)) { mouse = p; steered(); } return; }   // 단추를 누른 자리(배 아래)에서 조금 움직였다고 뒤로 돌지 않게, 커서가 배 위로 올라온 뒤부터 따라간다
    if (!joy || joy.id !== e.pointerId) return;
    var dx = p[0] - joy.x0, dy = p[1] - joy.y0, l = Math.hypot(dx, dy); joy.far = Math.max(joy.far, Math.hypot(p[0] - joy.sx, p[1] - joy.sy));
    if (l > 46) { joy.x0 = p[0] - dx / l * 46; joy.y0 = p[1] - dy / l * 46; dx = dx / l * 46; dy = dy / l * 46; }
    joy.kx = dx; joy.ky = dy; if (l > 9) { S.ta = Math.atan2(dy, dx); steered(); }
  });
  function lift(e) {
    if (!joy || joy.id !== e.pointerId) return;
    if (e.type === 'pointerup' && joy.far < 10 && e.timeStamp - joy.t < 320) { S.ta = Math.atan2(joy.sy - sy(S.y), joy.sx - sx(S.x)); steered(); } joy = null;
  }
  cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  root.addEventListener('touchmove', function (e) { if (S.st === 'sail' || S.st === 'out' || S.st === 'land') e.preventDefault(); }, { passive: false });
  root.addEventListener('wheel', function (e) { if (html.classList.contains('pg-on')) e.preventDefault(); }, { passive: false });
  root.addEventListener('contextmenu', function (e) { if (S.st === 'sail') e.preventDefault(); });
  var KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
  window.addEventListener('keydown', function (e) { if (S.st !== 'sail' || !KEYS[e.key]) return; e.preventDefault(); keys[e.key] = 1; mouse = null; helm(); steered(); });
  window.addEventListener('keyup', function (e) { delete keys[e.key]; if (S.st === 'sail') helm(); });
  function helm() { var x = 0, y = 0, k; for (k in keys) { x += KEYS[k][0]; y += KEYS[k][1]; } if (x || y) S.ta = Math.atan2(y, x); }

  function flow(dt) {
    var want, i, o;
    if (S.st !== 'sail') S.t += dt;
    if (launching && !tw) { launching = false; S.hold--; }
    if (S.st === 'sail') {
      if (mouse && Math.hypot(mouse[0] - sx(S.x), mouse[1] - sy(S.y)) > 26) S.ta = Math.atan2(mouse[1] - sy(S.y), mouse[0] - sx(S.x));
      want = radius(S.e) * (1 + .34 * fx.pulse); if (S.e < K.ELOW) want *= 1 + .07 * Math.sin(clock * 21) * (1 - S.e / K.ELOW);
      o = String(dist()); if (el.far.textContent !== o) el.far.textContent = o;
    } else if (S.st === 'out') { want = 0; vis.dim = smooth(S.t / .9); if (S.t > 1.25) toChart(); }
    else if (S.st === 'chart') { want = 0; vis.dim = 1; if (S.t > 1.75) { S.st = 'port'; S.t = 0; sync(); } }
    else if (S.st === 'land') {                            // 해안이 좌우로 밝아진다
      want = 300; if (dawn < 1) { dawn = smooth(S.t / 2.3); if (cam.z < Z * .72) maskMap(); }
      if (S.t > 3.7) { S.st = 'name'; S.t = 0; sync(); }
    } else want = save.n ? 0 : 158 + 7 * Math.sin(clock * 1.25);
    vis.R += (want - vis.R) * Math.min(1, dt * (S.st === 'out' ? 4.5 : 7)); if (want === 0 && vis.R < 3) vis.R = 0;
    fx.pulse = Math.max(0, fx.pulse - dt * 1.5); fx.shake = Math.max(0, fx.shake - dt * 3.2);
    for (i = fx.rings.length - 1; i >= 0; i--) { fx.rings[i].t += dt; if (fx.rings[i].t > .8) fx.rings.splice(i, 1); }
    for (i = fx.wake.length - 1; i >= 0; i--) { fx.wake[i].t += dt; if (fx.wake[i].t > 1.7) fx.wake.splice(0, i + 1), i = -1; }
    if (S.st === 'sail') { o = fx.wake[fx.wake.length - 1]; var wx = S.x - Math.cos(S.a) * 20, wy = S.y - Math.sin(S.a) * 20; if (!o || Math.hypot(o.x - wx, o.y - wy) > 9) fx.wake.push({ x: wx, y: wy, a: S.a, t: 0 }); }
    if (count) { count.t += dt; o = smooth((count.t - .7) / 1.1); el.big.textContent = Math.round(count.to * o); if (o >= 1) count = null; }
    if (S.st === 'name' || S.st === 'done') { el.land.style.transform = 'translate(-50%,-50%) translate(' + (W * cam.ax).toFixed(1) + 'px,' + Math.min(sy(K.COAST - 170), sy(shoreY) - 44).toFixed(1) + 'px)'; }
  }
  /* 느린 폰이면 화소를 줄여 부드러움을 지킨다. 줄여도 빨라지지 않으면(절전 모드 아이폰처럼 30프레임으로 묶인 경우) 되돌리고 다시는 건드리지 않는다 */
  var pf = { n: -20, sum: 0, base: 0, from: 2, off: false };
  function tune(raw) {
    if (pf.off || raw > .2 || raw <= 0) return; if (++pf.n <= 0) return; pf.sum += raw; if (pf.n < 70) return;
    var avg = pf.sum / pf.n; pf.n = -10; pf.sum = 0;
    if (pf.base) { if (avg > pf.base * .87) { QUAL = pf.from; pf.off = true; resize(); return; } pf.base = 0; }
    if (avg > .0235 && QUAL > 1.1 && dpr > 1.1) { pf.base = avg; pf.from = QUAL; QUAL = QUAL > 1.6 ? 1.5 : 1; resize(); }
  }
  function tick(now) {
    requestAnimationFrame(tick); var raw = (now - last) / 1000 || 0, dt = Math.min(.05, raw); last = now; if (!onScreen) return;
    clock += dt; frameNo++; var n = dt > .024 ? 2 : 1; while (n--) step(dt / (dt > .024 ? 2 : 1));
    sync(); flow(dt); camera(dt); draw(); if (S.st === 'port') warm(1); else if ((S.st === 'sail' && tw) || S.st === 'out' || (S.st === 'land' && S.t < 1)) warm(2);
    if (S.st === 'sail' || (S.st === 'port' && !save.n)) tune(raw);
  }
  var lit0 = light; light = function (c) { newly.push(c); lit0(c); };

  if ('IntersectionObserver' in window) new IntersectionObserver(function (x) { onScreen = x[x.length - 1].isIntersecting; }).observe(root);
  var rt = 0; window.addEventListener('resize', function () { clearTimeout(rt); rt = setTimeout(function () { var r = root.getBoundingClientRect(); if (Math.abs(r.width - W) > 1 || Math.abs(r.height - H) > 1) resize(); }, 90); });
  S.y = 0; restore(); mapChart(); maskMap(); dock(); sync(); resize(); aim(true);
  if (DBG) { Object.defineProperty(__pg, 'tiles', { get: function () { return tiles; } }); __pg.cam = cam; __pg.vis = vis; __pg.go = function (g) { sel = g.slice(); depart(); }; __pg.run = function (sec, blind) { for (var i = 0; i < sec * 60 - .01; i++) { clock += 1 / 60; step(1 / 60); sync(); flow(1 / 60); camera(1 / 60); } if (!blind) draw(); }; __pg.draw = draw; __pg.newSea = newSea; __pg.dock = dock; __pg.resize = resize; Object.defineProperty(__pg, 'QUAL', { get: function () { return QUAL; }, set: function (v) { QUAL = v; } }); }
  requestAnimationFrame(function (t) { last = t; root.classList.add('ready'); tick(t); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { tiles = {}; tileN = 0; if (S.st === 'port') aim(true); });   // 수심 숫자를 사이트 글꼴로 다시
})();
