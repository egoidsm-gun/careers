/* 컬처핏 테스트 — 글자는 전부 src/pages/fit.html에 있다(편집 모드로 고칠 수 있게). 여기는 넘기고 세는 일만 한다.
   답은 이 탭의 sessionStorage에만 둔다. 어디로도 보내지 않는다 — 시작 화면에 그렇게 적혀 있으니, 보내게 바꾸면 그 문구도 같이 고칠 것 */
(function () {
  'use strict';
  var root = document.getElementById('ft');
  // 편집기는 원래 글자를 그대로 봐야 한다 — 편집 모드에서는 손대지 않고, 도중에 켜면 새로 연다
  window.addEventListener('hashchange', function () { if (location.hash === '#edit') location.reload(); });
  if (!root || location.hash === '#edit') return;

  var KEY = 'ego_fit_1', still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function all(s, el) { return [].slice.call((el || root).querySelectorAll(s)); }
  function mk(tag, cls, h) { var e = document.createElement(tag); if (cls) e.className = cls; if (h != null) e.innerHTML = h; return e; }
  function wait(fn, ms) { return setTimeout(fn, still ? 0 : ms); }

  // ‘천생연분’부터 · ‘아니요’면 — 닫는 따옴표와 조사 사이에서 줄이 끊기지 않게 붙인다
  for (var tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), tn; (tn = tw.nextNode());) tn.data = tn.data.replace(/([’”])(?=[가-힣])/g, '$1\u2060');

  /* ---------- 질문 읽기 — 답 두 개를 버튼으로 바꾼다(소스는 <p> — 편집기가 버튼 안의 글자는 못 고친다) ---------- */
  var qs = all('.ft-q').map(function (li, i) {
    var q = { li: li, h: li.querySelector('h2'), key: li.querySelector('.ft-k').innerHTML, line: li.querySelector('.ft-line').innerHTML, why: li.querySelector('.ft-why').innerHTML, is: +li.getAttribute('data-is') - 1 };
    q.h.tabIndex = -1;
    q.btn = all('.ft-o', li).map(function (p, k) {
      var b = mk('button', 'ft-o', p.innerHTML); b.type = 'button';
      p.parentNode.replaceChild(b, p);
      b.addEventListener('click', function () { pick(i, k); });
      return b;
    });
    return q;
  });
  var N = qs.length, ans = [], at = -1, busy = false, timer = 0;

  var top = mk('div', 'ft-top', '<p class="ft-no"></p>');
  var no = top.firstChild, back = mk('button', 'ft-back'), bar = mk('div', 'ft-bar'), ticks = [];
  back.type = 'button'; bar.setAttribute('role', 'img');
  for (var n = 0; n < N; n++) ticks.push(bar.appendChild(mk('i')));
  top.appendChild(back); top.appendChild(bar);
  root.querySelector('.ft-qs').parentNode.insertBefore(top, root.querySelector('.ft-qs'));

  /* ---------- 화면 바꾸기 ---------- */
  function state(st) { root.setAttribute('data-st', st); window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify({ at: at, a: ans })); } catch (e) { } }

  function show(i, focus) {
    at = i; busy = false; save();
    qs.forEach(function (q, k) {
      q.li.classList.remove('out'); q.li.classList.toggle('on', k === i);
      q.btn[0].parentNode.classList.remove('done');
      q.btn.forEach(function (b, x) { b.classList.remove('hit'); b.classList.toggle('mine', ans[k] === x); });
    });
    ticks.forEach(function (t, k) { t.className = k <= i ? 'on' : ''; });
    bar.setAttribute('aria-label', N + '개 중 ' + (i + 1) + '번째 질문');
    no.innerHTML = '<b>' + (i + 1) + '</b><span>/ ' + N + '</span>';
    back.textContent = '이전'; back.hidden = i === 0;
    state('q');
    if (focus) qs[i].h.focus({ preventScroll: true });
  }
  function pick(i, k) {
    if (busy || i !== at) return;
    busy = true; ans[i] = k;
    qs[i].btn[k].classList.add('hit'); qs[i].btn[0].parentNode.classList.add('done');
    wait(function () { qs[i].li.classList.add('out'); }, 260);
    wait(function () { if (i + 1 < N) show(i + 1, true); else result(true); }, 420);
  }

  /* ---------- 결과 ---------- */
  // 등급 사다리 — 이름은 .ft-t의 h2에서, 개수 구간은 data-min에서 읽는다. 내 등급 한 줄만 크게 선다
  var cap = root.querySelector('.ft-cap').innerHTML, lad = mk('ol', 'ft-lad');
  lad.setAttribute('aria-hidden', 'true');   // 읽어 주는 글자는 .ft-t의 h2
  if (!/<b[ >]/.test(cap)) cap = /\b0/.test(cap) ? cap.replace(/\b0/, '<b>0</b>') : '<b>0</b>개 ' + cap;   // 편집하다 굵은 0이 지워져도 개수는 나오게
  var gs = all('.ft-t').map(function (t, k, a) {
    var min = +t.getAttribute('data-min'), max = k ? +a[k - 1].getAttribute('data-min') - 1 : N;
    return { t: t, min: min, li: lad.appendChild(mk('li', '', '<span>' + t.querySelector('.ft-v').innerHTML + '</span><i>' + (min < max ? min + '~' + max : min) + '개</i>')) };
  });
  gs[0].t.parentNode.insertBefore(lad, gs[0].t);
  // 제일 긴 이름의 폭(글자 크기의 몇 배인지) — 이름을 길게 고쳐도 큰 줄이 칸을 안 넘게 fit.css가 쓴다
  lad.style.setProperty('--em', Math.max.apply(0, gs.map(function (x) { var s = x.li.firstChild.textContent, sp = (s.match(/\s/g) || []).length; return (s.length - sp) * .82 + sp * .18; })).toFixed(2));

  function row(q, i, same) {
    var r = mk('div', 'ft-r');
    r.innerHTML = '<p class="ft-rk">' + q.key + '</p>' + (same
      ? '<h3>' + q.line + '</h3><p class="ft-why">' + q.why + '</p>'
      : '<h3>' + q.h.innerHTML + '</h3><dl><dt>나</dt><dd>' + q.btn[ans[i]].innerHTML + '</dd><dt class="e">에고이즘</dt><dd>' + q.btn[q.is].innerHTML + '</dd><dt>컬처덱</dt><dd>' + q.line + '</dd></dl>');
    return r;
  }
  function score(c) {   // 맞은 개수 c일 때의 윗줄과 사다리
    var g = 0, b = no.querySelector('b'); while (c < gs[g].min) g++;
    if (b) b.textContent = c;
    gs.forEach(function (x, k) { x.li.className = k === g ? 'on' : ''; x.t.classList.toggle('on', k === g); });
    return gs[g];
  }
  function result(live) {
    at = N; busy = false; save(); clearTimeout(timer);
    var hit = qs.map(function (q, i) { return ans[i] === q.is; }), sum = hit.filter(Boolean).length;
    all('.ft-rows').forEach(function (e) { e.remove(); });
    all('.ft-h').forEach(function (h) {
      var want = h.getAttribute('data-l') === 'same', box = mk('div', 'ft-rows');
      qs.forEach(function (q, i) { if (hit[i] === want) box.appendChild(row(q, i, want)); });
      h.style.display = box.children.length ? '' : 'none';
      var c = h.querySelector('em') || h.appendChild(mk('em')); c.textContent = box.children.length;
      if (box.children.length) h.parentNode.insertBefore(box, h.nextSibling);
    });
    no.innerHTML = cap; back.textContent = '다시 하기'; back.hidden = false;
    bar.setAttribute('aria-label', N + '개 중 ' + sum + '개가 에고이즘과 같음');
    function lit(n) { ticks.forEach(function (t, k) { t.className = k < n && hit[k] ? 'on' : ''; }); }
    function count(i, c) {   // 하나씩 맞춰 보며 센다 — 같으면 칸이 켜지고, 등급이 다음 생에부터 올라간다
      lit(i); score(c);
      if (i < N) { timer = setTimeout(function () { count(i + 1, c + (hit[i] ? 1 : 0)); }, 120); return; }
      timer = setTimeout(function () { root.classList.remove('count'); var v = score(c).t.querySelector('.ft-v'); v.tabIndex = -1; v.focus({ preventScroll: true }); }, 240);
    }
    if (live && !still) { root.classList.add('count'); lit(0); score(0); state('res'); timer = setTimeout(function () { count(0, 0); }, 380); }
    else { root.classList.remove('count'); lit(N); score(sum); state('res'); }
  }

  /* ---------- 단추 ---------- */
  var go = root.querySelector('.ft-go .btn'), gb = mk('button', 'btn', go.innerHTML);
  gb.type = 'button'; go.parentNode.replaceChild(gb, go);
  gb.addEventListener('click', function () { show(0, true); });
  back.addEventListener('click', function () {
    if (busy) return;
    if (at === N) { clearTimeout(timer); root.classList.remove('count'); ans = []; show(0, true); }
    else if (at > 0) show(at - 1, true);
  });

  /* 새로고침하거나 갔다가 돌아오면 하던 자리에서 */
  try {
    var s = JSON.parse(sessionStorage.getItem(KEY));
    if (s && s.a && s.a.slice(0, s.at).every(function (v) { return v === 0 || v === 1; }) && s.a.length >= s.at) { ans = s.a; if (s.at >= N) result(false); else if (s.at >= 0) show(s.at); }
  } catch (e) { }
  if (!root.getAttribute('data-st')) state('in');
})();
