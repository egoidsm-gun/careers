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

  /* ---------- 장면 읽기 — 답 두 개를 버튼으로 바꾼다(소스는 <p> — 편집기가 버튼 안의 글자는 못 고친다) ---------- */
  var qs = all('.ft-q').map(function (li, i) {
    var q = { li: li, h: li.querySelector('h2'), key: li.querySelector('.ft-k').innerHTML, line: li.querySelector('.ft-line').innerHTML, is: +li.getAttribute('data-is') - 1 };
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

  var top = mk('div', 'ft-top', '<p class="ft-mon"></p>');
  var mon = top.firstChild, back = mk('button', 'ft-back'), bar = mk('div', 'ft-bar'), ticks = [];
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
    bar.setAttribute('aria-label', N + '개 중 ' + (i + 1) + '번째 장면');
    mon.innerHTML = '<b>' + (i + 1) + '</b>개월 차';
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
  var num = mk('p', 'ft-n'), cap = root.querySelector('.ft-cap');
  cap.parentNode.insertBefore(num, cap.nextSibling);
  function row(q, i, same) {
    var r = mk('div', 'ft-r' + (same ? ' same' : '')), ego = q.btn[q.is].innerHTML;
    r.innerHTML = '<p class="ft-rk">' + q.key + (same ? '' : '<span>' + (i + 1) + '개월 차</span>') + '</p>' + (same ? ''
      : '<h3>' + q.h.innerHTML + '</h3><dl><dt>나</dt><dd>' + q.btn[ans[i]].innerHTML + '</dd><dt class="e">에고이즘</dt><dd>' + ego + '</dd><dt>컬처덱</dt><dd>' + q.line + '</dd></dl>') +
      (same ? '<p class="ft-line">' + q.line + '</p>' : '');
    return r;
  }
  function result(live) {
    at = N; busy = false; save(); clearTimeout(timer);
    var hit = qs.map(function (q, i) { return ans[i] === q.is; }), score = hit.filter(Boolean).length, done = false;
    all('.ft-rows').forEach(function (e) { e.remove(); });
    all('.ft-h').forEach(function (h) {
      var want = h.getAttribute('data-l') === 'same', box = mk('div', 'ft-rows');
      qs.forEach(function (q, i) { if (hit[i] === want) box.appendChild(row(q, i, want)); });
      h.style.display = box.children.length ? '' : 'none';
      var c = h.querySelector('em') || h.appendChild(mk('em')); c.textContent = box.children.length;
      if (box.children.length) h.parentNode.insertBefore(box, h.nextSibling);
    });
    all('.ft-t').forEach(function (t) { t.classList.toggle('on', !done && score >= +t.getAttribute('data-min')); if (t.classList.contains('on')) done = true; });
    mon.textContent = '1년이 지났어요'; back.textContent = '다시 하기'; back.hidden = false;
    bar.setAttribute('aria-label', N + '개 중 ' + score + '개가 에고이즘과 같은 선택');
    function count(i, c) {   // 한 달씩 맞춰 보며 센다 — 같으면 칸이 켜지고 숫자가 오른다
      num.innerHTML = c + '<span>/ ' + N + '</span>';
      if (i === N) { root.classList.remove('count'); if (live) { var v = root.querySelector('.ft-t.on .ft-v'); v.tabIndex = -1; v.focus({ preventScroll: true }); } return; }
      ticks[i].className = hit[i] ? 'on' : '';
      timer = setTimeout(function () { count(i + 1, c + (hit[i] ? 1 : 0)); }, 95);
    }
    if (live && !still) { ticks.forEach(function (t) { t.className = ''; }); root.classList.add('count'); state('res'); num.innerHTML = '0<span>/ ' + N + '</span>'; timer = setTimeout(function () { count(0, 0); }, 260); }
    else { ticks.forEach(function (t, i) { t.className = hit[i] ? 'on' : ''; }); num.innerHTML = score + '<span>/ ' + N + '</span>'; root.classList.remove('count'); state('res'); }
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
