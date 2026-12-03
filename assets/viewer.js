/* 컬처덱 슬라이드 뷰어 — 최신 덱(16:9)을 한 장씩 넘겨 본다.
   site.js가 [data-deck] 페이지(컬처덱)에서만 불러온다. 목록 · 대체 글은 data-deck 주소의 slides.json, 이미지는 그 옆 폴더(판마다 폴더가 달라 이미지엔 ?v= 를 안 붙인다).
   조작: 슬라이드 클릭(오른쪽 2/3 다음 · 왼쪽 1/3 이전) · ← → PageUp/PageDown Home/End Space · 폰 가로 밀기 · 아래 ‹ ›
   폰: 슬라이드를 누르면 '크게 보기' — 화면을 꽉 채우고, 세로로 든 폰이면 90° 돌려 보여 준다(폰을 눕혀서 본다). 아래 '크게 보기(폰)' 참고.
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
  var imgs = [], srcs = [], idx = -1, last = 0, z = 1, tSettle = 0, lastSwipe = 0;
  /* 폰 = 손가락으로 누르는 기기이고 화면 짧은 변이 600px 미만. 여기서만 '크게 보기'를 켠다(마우스·태블릿은 눌러서 넘기는 그대로).
     (pointer: coarse)로 가리지 않는다 — 펜이 달린 갤럭시는 주 입력을 '정밀'로 알려 와서 폰인데도 빠진다 */
  var PHONE = (('ontouchstart' in window) || navigator.maxTouchPoints > 0) &&
              Math.min(screen.width || 9999, screen.height || 9999) < 600 && location.hash !== '#edit';
  var full, box, fcount, ph, isFull = false, rot = false, backing = false;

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
    clearTimeout(tSettle); tSettle = setTimeout(settle, 300);
    count.textContent = pad(n + 1) + ' / ' + pad(last + 1);
    if (fcount) fcount.textContent = count.textContent;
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

  /* ---------- 크게 보기(폰) ----------
     폰 세로 화면에서는 슬라이드 폭이 340px쯤이라 덱 본문 글자가 6px로 줄어 읽을 수 없다(2026-12-03 실측).
     슬라이드를 누르면 화면을 꽉 채운다. 세로로 든 폰이면 90° 돌려서 — 폰을 눕히면 가로로 가득, 글자가 두 배가 된다.
     슬라이드 상자(stage)를 통째로 옮겨 와서 넘김·미리 받기·쪽수가 본문과 한 몸이다. 닫으면 제자리로 돌아간다.
     뒤로 가기(안드로이드 버튼·제스처)로도 닫힌다 — 열 때 기록을 하나 쌓고, 닫을 때 그 기록을 되돌린다. */
  function fit() {
    if (!isFull) return;
    var W = full.clientWidth, H = full.clientHeight;
    rot = H > W;
    var bw = rot ? H : W, bh = rot ? W : H, m = Math.max(0, (bw - bh * 16 / 9) / 2);   // m = 슬라이드 양옆에 남는 검은 여백(길쭉한 폰)
    box.style.width = bw + 'px'; box.style.height = bh + 'px';
    box.style.setProperty('--dvm', m + 'px');
    full.classList.toggle('rot', rot);
    full.classList.toggle('wide', m >= 64);   // 여백이 넉넉하면 쪽수·닫기를 슬라이드 밖 여백 가운데에 둔다(안 그러면 슬라이드 모서리에 걸친다)
  }
  function openFull() {
    if (isFull) return;
    if (!full) {
      full = el('div', 'dvf'); full.setAttribute('role', 'dialog'); full.setAttribute('aria-modal', 'true'); full.setAttribute('aria-label', '컬처덱 크게 보기');
      box = el('div', 'dvf-box');
      var x = button('dvf-x', '크게 보기 닫기', 'M6 6l12 12M18 6 6 18');
      fcount = el('span', 'dvf-n'); fcount.setAttribute('aria-hidden', 'true'); fcount.textContent = count.textContent;
      box.appendChild(fcount); box.appendChild(x); full.appendChild(box); document.body.appendChild(full);
      x.addEventListener('click', function () { closeFull(); });
      /* 한 손가락으로 끄는 동안 뒤의 페이지가 끌려 움직이지 않게. 두 손가락(확대)과, 확대한 뒤 옮겨 보는 것은 그대로 둔다 */
      full.addEventListener('touchmove', function (e) { if (e.touches.length === 1 && !zoomed() && e.cancelable) e.preventDefault(); }, { passive: false });
    }
    isFull = true;
    ph = el('div', 'dv-ph'); stage.parentNode.insertBefore(ph, stage);   // 본문에서는 빈 자리를 지켜 둔다
    box.insertBefore(stage, box.firstChild);
    document.documentElement.classList.add('dvf-on');
    fit();
    try { history.pushState({ dvf: 1 }, ''); } catch (e) {}
    try { box.querySelector('.dvf-x').focus({ preventScroll: true }); } catch (e) {}
  }
  function closeFull(fromBack) {
    if (!isFull) return;
    isFull = false;
    ph.parentNode.insertBefore(stage, ph); ph.remove(); ph = null;
    document.documentElement.classList.remove('dvf-on');
    try { stage.focus({ preventScroll: true }); } catch (e) {}
    if (!fromBack) { backing = true; try { history.back(); } catch (e) { backing = false; } }
  }
  /* 뒤로 가기: 열려 있으면 닫는다. 기록을 되돌리면 주소의 #slide-N 이 열 때의 장으로 돌아가므로 지금 장으로 다시 적는다 */
  window.addEventListener('popstate', function () {
    if (isFull) { closeFull(true); writeHash(idx); }
    else if (backing) { backing = false; writeHash(idx); }
  });
  window.addEventListener('resize', fit);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', fit);

  function build(deck) {
    var list = deck && deck.slides;
    if (!list || !list.length) throw new Error('empty');
    last = list.length - 1;
    host.textContent = '';

    stage = el('div', 'dv-stage'); stage.tabIndex = 0; stage.setAttribute('role', 'group'); stage.setAttribute('aria-label', PHONE ? '컬처덱 슬라이드 — 누르면 크게 보기' : '컬처덱 슬라이드');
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
    if (PHONE) {   // 누르면 커진다는 표시(오른쪽 아래 작은 동그라미) — 누르는 곳은 슬라이드 전체
      var zm = el('span', 'dv-zoom'); zm.setAttribute('aria-hidden', 'true');
      zm.innerHTML = '<svg viewBox="0 0 24 24" focusable="false"><path d="M14.5 4.5h5v5M9.5 19.5h-5v-5M19.5 4.5l-6 6M4.5 19.5l6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      stage.appendChild(zm);
      if (sec) sec.classList.add('dv-touch');
    }

    prev.addEventListener('click', function () { go(idx - 1); });
    next.addEventListener('click', function () { go(idx + 1); });

    /* 슬라이드 클릭: 오른쪽 2/3 → 다음, 왼쪽 1/3 → 이전. 폰에서는 먼저 크게 보기를 열고, 그 안에서 같은 규칙으로 넘긴다
       (돌려 놓은 화면에서는 슬라이드의 가로가 화면의 세로다) */
    stage.addEventListener('click', function (e) {
      if (Date.now() - lastSwipe < 500) return;   // 밀기 직후에 따라오는 클릭은 무시
      if (PHONE && !isFull) { openFull(); return; }
      var r = stage.getBoundingClientRect();
      var f = isFull && rot ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width;
      go(idx + (f < 1 / 3 ? -1 : 1));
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
      if (isFull && rot) { var q = dx; dx = dy; dy = -q; }   // 돌려 놓은 화면: 슬라이드의 가로 = 화면의 세로
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) { lastSwipe = Date.now(); go(idx + (dx < 0 ? 1 : -1)); }
    }, { passive: true });
    stage.addEventListener('touchcancel', function () { on = false; }, { passive: true });

    var h = hashIndex();
    go(h >= 0 ? h : 0, true);   // 처음 그릴 때는 주소를 건드리지 않는다
  }

  /* 키보드: 입력 칸·편집 중인 글에서는 쉰다. 넘길 장이 없는 끝에서는 막지 않고 브라우저 기본(페이지 스크롤)에 돌려준다 */
  document.addEventListener('keydown', function (e) {
    if (!imgs.length || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    var t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    var k = e.key, to;
    if (k === 'Escape') { if (isFull) { e.preventDefault(); closeFull(); } return; }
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
