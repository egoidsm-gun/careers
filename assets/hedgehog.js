/* 적성 테스트(고슴도치 컨셉) — 글자는 전부 src/pages/hedgehog.html에 있다(편집 모드로 고칠 수 있게). 여기는 고르고 세고 겹치는 일만 한다.
   답은 이 탭의 sessionStorage에만 둔다. 어디로도 보내지 않는다 — 시작 화면에 그렇게 적혀 있으니, 보내게 바꾸면 그 문구도 같이 고칠 것 */
(function () {
  'use strict';
  var root = document.getElementById('ft');
  // 편집기는 원래 글자를 그대로 봐야 한다 — 편집 모드에서는 손대지 않고, 도중에 켜면 새로 연다
  window.addEventListener('hashchange', function () { if (location.hash === '#edit') location.reload(); });
  if (!root || location.hash === '#edit') return;

  var KEY = 'ego_hedgehog_1', still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var CS = ['l', 'g', 'r'];     // 동그라미 셋: 좋아하는 일 · 잘하는 일 · 성과 나는 일
  // 먼저 고른 답 2점, 다음 1점. 한 동그라미(질문 넷)에서 3점 = 두 번 넘게 나온 일이면 그 안에 든다.
  // 셋 다 겹치려면 합이 12점은 돼야 한다(아니면 제일 약한 동그라미에서 뺀다) — 모의 응시에서 셋 다 30~50% · 둘 50~60% · 여우 2~4%, 아무거나 누르면 9 · 83 · 8%
  var W = [2, 1], ON = 3, ALL = 12;
  function all(s, el) { return [].slice.call((el || root).querySelectorAll(s)); }
  function one(s, el) { return (el || root).querySelector(s); }
  function mk(tag, cls, h) { var e = document.createElement(tag); if (cls) e.className = cls; if (h != null) e.innerHTML = h; return e; }
  function wait(fn, ms) { return setTimeout(fn, still ? 0 : ms); }
  function at_(e, k) { return e.getAttribute('data-' + k); }
  // 닫는 따옴표와 조사 사이에서 줄이 끊기지 않게 붙인다
  for (var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), tn; (tn = tw.nextNode());) tn.data = tn.data.replace(/([’”])(?=[가-힣])/g, '$1\u2060');

  /* ---------- 글자 읽기 ---------- */
  function dict(sel, key) { var o = {}; all(sel).forEach(function (e) { o[at_(e, key)] = e.innerHTML; }); return o; }
  var CN = dict('.hg-cn', 'c'), HINT = dict('.hg-hint', 'n'), PAIR = dict('.hg-p', 'p'), ST = dict('.hg-s', 's'), AT = dict('.hg-at', 'c'), TIP = dict('.hg-tip', 'c');
  var T = all('.hg-t').map(function (e, i) { return { k: at_(e, 't'), i: i, n: one('.hg-n', e).innerHTML, d: one('.hg-d', e).innerHTML, a: one('.hg-a', e).innerHTML, r: one('.hg-r', e).innerHTML }; });
  var LB = one('.hg-lb').innerHTML, FOX = one('.hg-fd').innerHTML, OUT = one('.hg-out').innerHTML, ROLE = one('.hg-rl').innerHTML;

  // 답을 버튼으로 바꾼다(소스는 <p> — 편집기가 버튼 안의 글자는 못 고친다)
  var qs = all('.ft-q').map(function (li, i) {
    var q = { li: li, c: at_(li, 'c'), h: one('h2', li), os: one('.ft-os', li), x: one('.hg-c', li).innerHTML };
    q.h.tabIndex = -1;
    q.btn = all('.ft-o', li).map(function (p, k) {
      var b = mk('button', 'ft-o', '<span>' + p.innerHTML + '</span>'); b.type = 'button'; b.t = at_(p, 't'); b.say = p.innerHTML;
      p.parentNode.replaceChild(b, p);
      b.addEventListener('click', function () { pick(i, k); });
      return b;
    });
    return q;
  });
  var N = qs.length, ans = [], at = -1, sel = [], busy = false, timer = 0;

  var top = mk('div', 'ft-top hg-top', '<p class="hg-now"><span class="hg-cs" role="img">' + CS.map(function () { return '<i></i>'; }).join('') + '</span><b></b></p>');
  var pies = all('i', top), now = one('b', top), back = mk('button', 'ft-back'), hint = mk('p', 'hg-h2');
  back.type = 'button'; top.appendChild(back); hint.setAttribute('aria-live', 'polite');
  one('.ft-qs').parentNode.insertBefore(top, one('.ft-qs'));

  /* ---------- 화면 바꾸기 ---------- */
  function state(st) { root.setAttribute('data-st', st); window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ at: at, a: ans })); } catch (e) { } }
  function pie(i) {   // 동그라미마다 답한 만큼 차오른다
    CS.forEach(function (c, k) {
      var mine = qs.filter(function (q) { return q.c === c; }), done = mine.filter(function (q) { return qs.indexOf(q) < i; }).length;
      pies[k].style.setProperty('--p', done / mine.length); pies[k].className = i < N && qs[i].c === c ? 'now' : '';
    });
    top.firstChild.firstChild.setAttribute('aria-label', i < N ? N + '개 중 ' + (i + 1) + '번째 질문' : '질문 ' + N + '개를 다 답함');
  }
  function mark(q, picks, was) {
    q.btn.forEach(function (b, k) { var r = picks.indexOf(k) + 1; if (r) b.setAttribute('data-r', r); else b.removeAttribute('data-r'); b.setAttribute('aria-pressed', r > 0); b.classList.toggle('was', !!(r && was)); });
  }
  function show(i, focus) {
    at = i; busy = false; sel = []; save();
    qs.forEach(function (q, k) { q.li.classList.remove('out'); q.li.classList.toggle('on', k === i); q.os.classList.remove('done'); mark(q, ans[k] || [], true); });
    pie(i); now.innerHTML = CN[qs[i].c]; hint.innerHTML = HINT[0]; qs[i].li.insertBefore(hint, qs[i].os);
    back.textContent = '이전'; back.hidden = i === 0;
    state('q');
    if (focus) qs[i].h.focus({ preventScroll: true });
  }
  function pick(i, k) {
    if (busy || i !== at) return;
    var p = sel.indexOf(k); if (p > -1) sel.splice(p, 1); else sel.push(k);   // 한 번 더 누르면 취소
    mark(qs[i], sel, false); hint.innerHTML = HINT[sel.length ? 1 : 0];
    if (sel.length < 2) return;
    busy = true; ans[i] = sel.slice(); qs[i].os.classList.add('done'); pie(i + 1); pies[CS.indexOf(qs[i].c)].className = 'now';
    wait(function () { qs[i].li.classList.add('out'); }, 320);
    wait(function () { if (i + 1 < N) show(i + 1, true); else result(true); }, 480);
  }

  /* ---------- 세기: 여섯 가지 일이 동그라미마다 몇 점인지 → 제일 많이 겹친 순서 ---------- */
  function rank() {
    T.forEach(function (t) { t.p = { l: 0, g: 0, r: 0 }; t.ev = { l: [], g: [], r: [] }; t.f = 0; });
    qs.forEach(function (q, i) {
      ans[i].forEach(function (k, j) { var b = q.btn[k], t = T.filter(function (x) { return x.k === b.t; })[0]; t.p[q.c] += W[j]; if (!j) t.f++; t.ev[q.c].push({ j: j, x: q.x, a: b.say }); });
    });
    T.forEach(function (t) {
      t.sum = t.p.l + t.p.g + t.p.r; t.min = Math.min(t.p.l, t.p.g, t.p.r);
      var on = CS.filter(function (c) { return t.p[c] >= ON; });
      if (on.length === 3 && t.sum < ALL) on.splice(t.p.r === t.min ? 2 : t.p.g === t.min ? 1 : 0, 1);
      t.on = on.join('');
    });
    return T.slice().sort(function (a, b) { return b.on.length - a.on.length || b.sum - a.sum || b.min - a.min || b.f - a.f || b.p.r - a.p.r || b.p.g - a.p.g || a.i - b.i; });
  }

  /* ---------- 세 동그라미 그림 ---------- */
  var C = { l: [138, 120], g: [222, 120], r: [180, 192.7] }, SPOT = { lgr: [180, 145], lg: [180, 67], lr: [115, 189], gr: [245, 189], l: [84, 94], g: [276, 94], r: [180, 253] };
  function venn(rk) {
    var box = {}, hot = rk[0].on.length > 1 ? rk[0].on : '', o = '<svg viewBox="0 0 360 326" aria-hidden="true">';
    CS.forEach(function (c) { o += '<circle class="cir" data-c="' + c + '" cx="' + C[c][0] + '" cy="' + C[c][1] + '" r="100"/>'; });
    // 내 일이 있는 칸: 셋이 겹친 가운데, 아니면 둘이 겹친 칸(위쪽 하나를 그려 120도씩 돌린다)
    if (hot) o += '<path class="hot tx" d="' + (hot === 'lgr' ? 'M122.4 111A100 100 0 0 1 237.6 111A100 100 0 0 1 180 210.8A100 100 0 0 1 122.4 111Z' : 'M180 29.2A100 100 0 0 1 237.6 111A100 100 0 0 0 122.4 111A100 100 0 0 1 180 29.2Z') + '"' + (hot === 'gr' ? ' transform="rotate(120 180 144.2)"' : hot === 'lr' ? ' transform="rotate(240 180 144.2)"' : '') + '/>';
    o += '<text class="nm" x="14" y="24">' + CN.l + '</text><text class="nm" x="346" y="24" text-anchor="end">' + CN.g + '</text><text class="nm" x="180" y="316" text-anchor="middle">' + CN.r + '</text>';
    rk.forEach(function (t) { (box[t.on] = box[t.on] || []).push(t); });
    for (var key in box) if (key) {
      var L = box[key], big = key === 'lgr', gap = big ? 27 : 20;
      L.forEach(function (t, i) { o += '<text class="tx' + (key === hot ? ' in' : '') + (hot && t === rk[0] ? ' me' : '') + (big ? ' big' : '') + '" x="' + SPOT[key][0] + '" y="' + (SPOT[key][1] + 6 + (i - (L.length - 1) / 2) * gap) + '" text-anchor="middle">' + t.n + '</text>'; });
    }
    (box[''] || []).forEach(function (t, i) { var r = i % 2; o += '<text class="tx off" x="' + (r ? 346 : 14) + '" y="' + (316 - Math.floor(i / 2) * 21) + '"' + (r ? ' text-anchor="end"' : '') + '>' + t.n + '</text>'; });
    return o + '</svg>';
  }

  /* ---------- 결과 ---------- */
  var res = one('.ft-res'), end = one('.hg-end'), made = [];
  function put(e) { made.push(e); res.insertBefore(e, end); return e; }
  function result(live) {
    at = N; busy = false; save(); clearTimeout(timer); made.forEach(function (e) { e.remove(); }); made = [];
    var rk = rank(), a = rk[0], fox = a.on.length < 2, lack = CS.filter(function (c) { return a.on.indexOf(c) < 0; });
    var h = put(mk('h2', 'hg-h', PAIR[fox ? 'fox' : a.k + rk[1].k] || PAIR[rk[1].k + a.k])); h.tabIndex = -1;
    put(mk('p', 'lead hg-dd', fox ? FOX : a.d));
    var v = put(mk('div', 'hg-v', venn(rk))); v.setAttribute('role', 'img');
    v.setAttribute('aria-label', rk.map(function (t) { return t.n + ': ' + (t.on ? t.on.split('').map(function (c) { return CN[c]; }).join(', ') : '동그라미 밖'); }).join('. '));
    put(mk('div', 'hg-st', (fox ? '' : '<p>' + ST[lack[0] || '3'] + '</p>') + (rk.some(function (t) { return !t.on; }) ? '<p class="hg-o2">' + OUT + '</p>' : '')));
    var bl = put(mk('div', 'hg-bl'));
    CS.forEach(function (c) {
      // 안에 든 동그라미엔 그렇게 나온 까닭(내가 고른 답), 빈 동그라미엔 채우는 법. 여우는 동그라미마다 제일 많이 나온 일을 따로 보여 준다
      var b = (fox ? rk : rk.slice(1)).slice().sort(function (x, y) { return y.p[c] - x.p[c]; })[0], on = (fox ? b : a).on.indexOf(c) > -1;
      var say = AT[c].replace(/<b>[\s\S]*?<\/b>/, '<b>' + b.n + '</b>'), t = '';
      if (fox) t = '<p>' + say + '</p>'; else if (!on) t = '<p>' + (c === 'r' ? TIP.r + ' ' + a.a : say + ' ' + TIP[c]) + '</p>';
      if (fox || on) t += '<ul>' + (fox ? b : a).ev[c].slice().sort(function (x, y) { return x.j - y.j; }).slice(0, 3).map(function (e) { return '<li><span>' + e.x + '</span> ' + e.a + '</li>'; }).join('') + '</ul>';
      bl.appendChild(mk('section', 'hg-b' + (on ? ' on' : ''), '<h3><i></i>' + CN[c] + '</h3>' + t));
    });
    one('.hg-rl').innerHTML = ROLE + ' <b>' + a.r + '</b>'; one('.hg-rl').hidden = fox;
    pie(N); now.innerHTML = LB; back.textContent = '다시 하기'; back.hidden = false;
    if (live && !still) {   // 떨어져 있던 세 동그라미가 모인 다음에 답이 나온다
      root.classList.add('pre'); state('res');
      timer = setTimeout(function () { root.classList.add('go'); root.classList.remove('pre'); timer = setTimeout(function () { root.classList.remove('go'); h.focus({ preventScroll: true }); }, 1500); }, 120);
    } else { root.classList.remove('pre', 'go'); state('res'); }
  }

  /* ---------- 단추 ---------- */
  var go = one('.ft-go .btn'), gb = mk('button', 'btn', go.innerHTML);
  gb.type = 'button'; go.parentNode.replaceChild(gb, go);
  gb.addEventListener('click', function () { show(0, true); });
  back.addEventListener('click', function () {
    if (busy) return;
    if (at === N) { clearTimeout(timer); root.classList.remove('pre', 'go'); ans = []; show(0, true); }
    else if (at > 0) show(at - 1, true);
  });

  /* 새로고침하거나 갔다가 돌아오면 하던 자리에서 */
  try {
    var s = JSON.parse(sessionStorage.getItem(KEY)), ok = function (v) { return v && v.length === 2 && v[0] !== v[1] && qs[0].btn[v[0]] && qs[0].btn[v[1]]; };
    if (s && s.a && s.at >= 0 && s.at <= N && s.a.length >= s.at && s.a.slice(0, s.at).every(ok)) { ans = s.a; if (s.at === N) result(false); else show(s.at); }
  } catch (e) { }
  if (!root.getAttribute('data-st')) state('in');
})();
