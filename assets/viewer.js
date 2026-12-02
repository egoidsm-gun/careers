/* 컬처덱 슬라이드 뷰어 — 최신 덱(16:9)을 한 장씩 넘겨 본다.
   site.js가 [data-deck] 페이지(컬처덱)에서만 불러온다. 목록 · 대체 글은 data-deck 주소의 slides.json, 이미지는 그 옆 폴더(판마다 폴더가 달라 이미지엔 ?v= 를 안 붙인다).
   조작: 슬라이드 클릭(오른쪽 2/3 다음 · 왼쪽 1/3 이전) · ← → PageUp/PageDown Home/End Space · 폰 가로 밀기 · 아래 ‹ ›
   주소: #slide-N 으로 N장을 바로 연다 · 넘길 때마다 replaceState 로 #slide-N (편집 모드 #edit 에서는 주소를 건드리지 않는다).
   스타일(viewer.css)을 받은 뒤에야 그리고, site.js가 걸어 둔 #dv-hold(섹션 숨김)를 그때 걷는다 — 스타일 없는 깜빡임 방지. */
(function () {
  'use strict';
  var host = document.querySelector('[data-deck]');
  if (!host) return;
  var BASE = window.__EGO_BASE || '', VER = window.__EGO_VER || Date.now();
  var listUrl = host.getAttribute('data-deck'), DIR = listUrl.replace(/[^\/]*$/, '');
  var sec = host.closest('.dvsec');

  var stage, fill, count, prev, next;
  var imgs = [], srcs = [], thumbs = [], idx = -1, last = 0, z = 1, tSettle = 0, lastSwipe = 0;

  function el(tag, cls) { var e = document.createElement(tag); if (cls) e.className = cls; return e; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function release() { var h = document.getElementById('dv-hold'); if (h) h.remove(); }
  function fail() { host.textContent = '슬라이드를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.'; host.className += ' dv-err'; release(); }

  /* ---------- 이미지: 현재·앞뒤·+2 만 받는다 ---------- */
  function load(i) {
    var im = imgs[i];
    if (!im || im.getAttribute('src')) return;
    if (i === idx) im.setAttribute('fetchpriority', 'high');
    im.src = srcs[i];
  }
  /* 새 장이 올라앉은 뒤에 이전 장들을 걷는다. 새 장이 아직 안 왔으면 오는 즉시 — 그때까지 이전 장이 그대로 보여 흰 바탕이 비치지 않는다 */
  function settle() {
    var cur = imgs[idx];
    if (!cur) return;
    if (!cur.complete) { cur.addEventListener('load', settle, { once: true }); cur.addEventListener('error', settle, { once: true }); return; }
    for (var i = 0; i < imgs.length; i++) if (i !== idx) imgs[i].classList.remove('on');
  }

  function writeHash(n) {
    if (location.hash === '#edit') return;   // 편집 모드: 주소를 건드리지 않는다(#edit 가 사라지면 편집이 꺼진다)
    try { history.replaceState(history.state, '', location.pathname + location.search + '#slide-' + (n + 1)); } catch (e) {}
  }

  function go(n, quiet) {
    n = Math.max(0, Math.min(last, n));
    if (n === idx) return;
    var was = idx; idx = n;
    var cur = imgs[n];
    [n, n + 1, n - 1, n + 2].forEach(function (i) { load(i); });
    cur.style.zIndex = ++z;                        // 새 장은 늘 맨 위에서 나타난다
    cur.removeAttribute('aria-hidden'); cur.classList.add('on');
    if (was >= 0) imgs[was].setAttribute('aria-hidden', 'true');
    if (thumbs[was]) { thumbs[was].classList.remove('on'); thumbs[was].removeAttribute('aria-current'); }
    if (thumbs[n]) { thumbs[n].classList.add('on'); thumbs[n].setAttribute('aria-current', 'true'); }
    clearTimeout(tSettle); tSettle = setTimeout(settle, 300);
    count.textContent = pad(n + 1) + ' / ' + pad(last + 1);
    fill.style.width = ((n + 1) / (last + 1) * 100) + '%';
    prev.disabled = n === 0; next.disabled = n === last;
    var ae = document.activeElement;
    if (ae && ae.disabled) stage.focus({ preventScroll: true });   // 끝 장에서 눌러 잠긴 버튼에 있던 포커스를 놓치지 않게
    if (!quiet) writeHash(n);
  }

  function hashIndex() { var m = /^#slide-(\d+)$/.exec(location.hash); return m ? parseInt(m[1], 10) - 1 : -1; }
  function zoomed() { return !!(window.visualViewport && window.visualViewport.scale > 1.02); }

  function button(cls, label, d) {
    var b = el('button', 'dv-btn ' + cls); b.type = 'button'; b.setAttribute('aria-label', label);
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    return b;
  }

  function build(deck) {
    var list = deck && deck.slides;
    if (!list || !list.length) throw new Error('empty');
    last = list.length - 1;
    host.textContent = '';

    stage = el('div', 'dv-stage'); stage.tabIndex = 0; stage.setAttribute('role', 'group'); stage.setAttribute('aria-label', '컬처덱 슬라이드');
    list.forEach(function (s, i) {
      var im = new Image();
      im.className = 'dv-img'; im.alt = s.alt || ('슬라이드 ' + (i + 1)); im.width = deck.w || 2400; im.height = deck.h || 1350;
      im.decoding = 'async'; im.draggable = false; im.setAttribute('aria-hidden', 'true');
      stage.appendChild(im); imgs.push(im); srcs.push(DIR + s.src);
    });

    var bar = el('div', 'dv-bar'); bar.setAttribute('aria-hidden', 'true'); fill = el('i'); bar.appendChild(fill);
    var ctl = el('div', 'dv-ctl');
    prev = button('dv-prev', '이전 장', 'M14.5 5.5 8 12l6.5 6.5');
    next = button('dv-next', '다음 장', 'M9.5 5.5 16 12l-6.5 6.5');
    count = el('span', 'dv-n'); count.setAttribute('aria-live', 'polite');
    ctl.appendChild(prev); ctl.appendChild(count); ctl.appendChild(next);
    host.appendChild(stage); host.appendChild(bar); host.appendChild(ctl);

    prev.addEventListener('click', function () { go(idx - 1); });
    next.addEventListener('click', function () { go(idx + 1); });

    /* 슬라이드 클릭: 오른쪽 2/3 → 다음, 왼쪽 1/3 → 이전 */
    stage.addEventListener('click', function (e) {
      if (Date.now() - lastSwipe < 500) return;   // 밀기 직후에 따라오는 클릭은 무시
      var r = stage.getBoundingClientRect();
      go(idx + (e.clientX - r.left < r.width / 3 ? -1 : 1));
    });

    /* 폰: 가로로 40px 넘게, 세로보다 더 가로로 밀면 넘김. 세로 스크롤은 그대로(touch-action: pan-y). 핀치로 확대한 동안은 쉰다 */
    var sx = 0, sy = 0, on = false;
    stage.addEventListener('touchstart', function (e) {
      on = e.touches.length === 1;
      if (on) { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }
    }, { passive: true });
    stage.addEventListener('touchend', function (e) {
      if (!on) return; on = false;
      if (zoomed()) return;
      var t = e.changedTouches[0], dx = t.clientX - sx, dy = t.clientY - sy;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { lastSwipe = Date.now(); go(idx + (dx < 0 ? 1 : -1)); }
    }, { passive: true });
    stage.addEventListener('touchcancel', function () { on = false; }, { passive: true });

    /* 한눈에 보기: .dvthumbs[data-from][data-to] 칸마다 그 범위 장의 작은 그림(같은 판 폴더의 t/)을 깐다.
       누르면 그 장을 열고 뷰어를 화면 가운데로 올린다. 덱을 새 판으로 바꾸면 culture.html의 장 범위도 같이 볼 것 */
    var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    Array.prototype.forEach.call(document.querySelectorAll('.dvthumbs[data-from]'), function (box) {
      var a = Math.max(1, parseInt(box.getAttribute('data-from'), 10) || 1);
      var b = Math.min(list.length, parseInt(box.getAttribute('data-to'), 10) || list.length);
      box.textContent = '';
      for (var n = a; n <= b; n++) (function (i) {
        var s = list[i], t = el('button', 'dvt'), im = new Image(), no = el('span');
        t.type = 'button';
        t.setAttribute('aria-label', (i + 1) + '장 열기' + (s.alt ? ': ' + s.alt.split(' — ')[0] : ''));
        im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.width = 480; im.height = 270; im.draggable = false;
        im.src = DIR + 't/' + s.src;
        no.textContent = pad(i + 1);
        t.appendChild(im); t.appendChild(no); box.appendChild(t); thumbs[i] = t;
        t.addEventListener('click', function () {
          go(i);
          stage.focus({ preventScroll: true });
          stage.scrollIntoView({ block: 'center', behavior: calm ? 'auto' : 'smooth' });
        });
      })(n - 1);
    });

    var h = hashIndex();
    go(h >= 0 ? h : 0, true);   // 처음 그릴 때는 주소를 건드리지 않는다
  }

  /* 키보드: 입력 칸·편집 중인 글에서는 쉰다. 넘길 장이 없는 끝에서는 막지 않고 브라우저 기본(페이지 스크롤)에 돌려준다 */
  document.addEventListener('keydown', function (e) {
    if (!imgs.length || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    var k = e.key, to;
    if (k === 'ArrowRight' || k === 'PageDown') to = idx + 1;
    else if (k === ' ' || k === 'Spacebar') { if (t && /^(BUTTON|A|SUMMARY)$/.test(t.tagName)) return; to = idx + 1; }   // 버튼·링크의 스페이스는 그 요소 몫
    else if (k === 'ArrowLeft' || k === 'PageUp') to = idx - 1;
    else if (k === 'Home') to = 0;
    else if (k === 'End') to = last;
    else return;
    if (to < 0 || to > last || to === idx) return;
    e.preventDefault(); go(to);
  });

  window.addEventListener('hashchange', function () { var i = hashIndex(); if (i >= 0 && imgs.length) go(i, true); });

  /* 스타일과 목록을 둘 다 받은 뒤에 그린다 — 스타일 없이 뷰어가 비치지 않게 */
  var cssReady = new Promise(function (ok, no) {
    var link = el('link'); link.rel = 'stylesheet'; link.href = BASE + 'assets/viewer.css?v=' + VER;
    link.onload = function () { ok(); }; link.onerror = function () { no(new Error('css')); };
    document.head.appendChild(link);
  });
  var listReady = fetch(listUrl + '?v=' + VER).then(function (r) { if (!r.ok) throw new Error('list'); return r.json(); });
  Promise.all([cssReady, listReady]).then(function (r) {
    build(r[1]);
    void stage.offsetWidth;   // 숨김 상태로 한 번 배치를 확정 → 걷을 때 부드럽게 나타난다
    release();
  }).catch(fail);
})();
