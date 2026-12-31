/* 브랜드 빌딩 — 카드·덱·캐릭터·보물·손님·사건 데이터 (2026-12-31 사용자 "브랜드를 처음부터 키워서 고객들의 사랑을 받아 세계 최고의 브랜드가 되는 게임, 포맷은 로그라이크 덱빌딩")
   규칙은 core.js, 화면은 ui.js. 회사 사람만 아는 얘기는 넣지 않는다 — 처음 보는 사람이 카드만 읽고 알아야 한다.
   사랑 = 손님 하트를 채우는 양 · 방어 · 인기(사랑을 줄 때마다 +) · 여운(턴 끝마다 그만큼 사랑, 줄지 않음) · 설렘(다음 사랑이 두 배, 하나씩 닳음) · 예약(다음 턴이 시작될 때 들어감) · 피버(카드 다섯 장 → 다음 카드가 두 번) */
(function (root) {
  'use strict';
  const DK = root.DK = root.DK || {};

  /* t: a 빨강(사랑을 준다) · s 초록(재주) · p 노랑(전투 내내) · j 짐   r: 0 처음 받는 카드 1 흔함 2 드묾 3 귀함 9 만들어지는 카드   c: 비용(강화하면 [전,후])
     v 사랑 · w 방어 등 두 번째 수 · k 횟수·장수 · g 돈   dk: 어느 덱의 카드인가(없으면 공용)   x: 카드가 쓰는 도구(core.js ctx) */
  const tag = (dk, o) => { for (const k in o) o[k].dk = dk; return o; };
  const six = (n, i) => ({ n, t: 'a', r: 0, c: 1, i, v: [6, 9], d: '사랑 {v}', go: x => x.love(x.v) });
  DK.CARDS = Object.assign({
    /* ===== 공용 — 어느 덱에서나 나온다 ===== */
    breath: { n: '숨 고르기', t: 's', r: 0, c: 1, i: 'shield', w: [5, 8], d: '방어 {w}', go: x => x.blk(x.w) },

    letter: { n: '손편지', t: 'a', r: 1, c: 1, i: 'mail', v: [6, 8], w: [4, 6], d: '사랑 {v}\n방어 {w}', go: x => { x.love(x.v); x.blk(x.w); } },
    loud: { n: '큰소리', t: 'a', r: 1, c: 1, i: 'horn', all: 1, v: [6, 9], d: '모두에게 사랑 {v}', go: x => x.loveAll(x.v) },
    bonus: { n: '덤', t: 'a', r: 1, c: 1, i: 'gift', v: [6, 9], d: '사랑 {v}\n1장 뽑는다', go: x => { x.love(x.v); x.draw(1); } },
    give: { n: '퍼주기', t: 'a', r: 1, c: 1, i: 'coins', v: [14, 19], d: '사랑 {v}\n돈 5를 잃는다', go: x => { x.love(x.v); x.lose(5); } },
    wrap: { n: '꼼꼼 포장', t: 's', r: 1, c: 1, i: 'box', w: [8, 11], d: '방어 {w}', go: x => x.blk(x.w) },
    smile: { n: '미소 연습', t: 's', r: 1, c: 1, i: 'smile', w: [5, 8], d: '방어 {w}\n1장 뽑는다', go: x => { x.blk(x.w); x.draw(1); } },
    listen: { n: '귀 기울이기', t: 's', r: 1, c: 1, i: 'ear', tg: 1, w: [6, 9], k: [4, 6], d: '방어 {w}\n그 손님의 이번 공격 −{k}', go: x => { x.blk(x.w); x.calm(x.k); } },
    memo: { n: '메모 습관', t: 's', r: 1, c: 1, i: 'pen', k: [2, 3], d: '{k}장 뽑는다', go: x => x.draw(x.k) },
    sale: { n: '깜짝 세일', t: 's', r: 1, c: 0, i: 'tag', g: [10, 6], d: '돈 {g}을 쓰고\n에너지 +2', ok: x => x.gold >= x.g, go: x => { if (x.pay(x.g)) x.en(2); } },

    popup: { n: '팝업스토어', t: 'a', r: 2, c: 2, i: 'shop', all: 1, v: [9, 12], k: [2, 2], d: '모두에게\n사랑 {v}씩 {k}번', go: x => x.loveAll(x.v, x.k) },
    limit: { n: '한정판', t: 'a', r: 2, c: 1, i: 'gem', ex: 1, v: [24, 32], d: '사랑 {v}\n소멸', go: x => x.love(x.v) },
    last: { n: '마지막 한 장', t: 'a', r: 2, c: 0, i: 'one', v: [6, 8], d: '사랑 {v}\n손에 이것만 있으면 4배', tot: x => x.hand <= 1 ? x.v * 4 : x.v, go: x => x.love(x.hand === 0 ? x.v * 4 : x.v) },
    invest: { n: '통 큰 투자', t: 'a', r: 2, c: 1, i: 'bag', g: [10, 10], v: [32, 42], d: '돈 {g}을 쓰고\n사랑 {v}', ok: x => x.gold >= x.g, go: x => { if (x.pay(x.g)) x.love(x.v); } },
    simk: { n: '심쿵', t: 'a', r: 2, c: 2, i: 'pulse', ex: 1, v: [16, 22], d: '사랑 {v}. 이번엔\n아무것도 못 한다\n소멸', go: x => { x.love(x.v); x.stun(); } },
    flip: { n: '받아치기', t: 'a', r: 2, c: 1, i: 'swap', v: [10, 13], w: [10, 13], d: '사랑 {v}. 공격하려던\n손님이면 방어 {w}', go: x => { const a = x.atk(); x.love(x.v); if (a) x.blk(x.w); } },
    again: { n: '후기 이벤트', t: 'a', r: 2, c: 1, i: 'redo', v: [6, 8], w: [5, 6], d: '사랑 {v}. 낼 때마다\n이 전투 동안 +{w}', go: x => { x.love(x.v); x.card.t = (x.card.t || 0) + x.w; } },
    sponsor: { n: '협찬', t: 's', r: 2, c: 0, i: 'hand', ex: 1, g: [12, 18], d: '돈 +{g}\n소멸', go: x => x.earn(x.g) },
    collab: { n: '콜라보', t: 's', r: 2, c: [1, 0], i: 'copy', d: '손에서 제일 비싼 카드를\n복사한다. 사본은 공짜', go: x => x.copyBest() },
    as: { n: '애프터서비스', t: 's', r: 2, c: 1, i: 'wrench', w: [10, 13], d: '방어 {w}\n다음 턴 에너지 +1', go: x => { x.blk(x.w); x.nextEn(1); } },

    bundle: { n: '묶음 판매', t: 'a', r: 3, c: -1, i: 'stack', v: [11, 15], d: '남은 에너지만큼\n사랑 {v}을 반복', go: x => x.love(x.v, x.x) },
    soldout: { n: '완판', t: 'a', r: 3, c: 2, i: 'check', v: [18, 24], w: [60, 50], d: '하트가 {w}% 넘으면\n바로 반한다\n아니면 사랑 {v}', go: x => { if (x.f.love / x.f.hp * 100 >= x.w) x.win(); else x.love(x.v); } },
    flex: { n: '플렉스', t: 'a', r: 3, c: 1, i: 'crown', ex: 1, k: [3, 4], d: '돈을 절반 쓰고\n쓴 돈의 {k}배만큼 사랑\n소멸', tot: x => Math.floor(x.gold / 2) * x.k, go: x => { const g = Math.floor(x.gold / 2); if (g > 0 && x.pay(g)) x.love(g * x.k); } },
    legend: { n: '레전드', t: 'a', r: 3, c: 3, i: 'trophy', v: [55, 72], d: '사랑 {v}', go: x => x.love(x.v) },
    tour: { n: '월드 투어', t: 'a', r: 3, c: 3, i: 'globe', all: 1, v: [18, 24], k: [2, 2], w: [2, 3], d: '모두에게\n사랑 {v}씩 {k}번\n피버 +{w}', go: x => { x.loveAll(x.v, x.k); x.fev(x.w); } },
    spark: { n: '영감', t: 's', r: 3, c: 0, i: 'bulb', ex: 1, k: [2, 3], d: '에너지 +2\n{k}장 뽑는다\n소멸', go: x => { x.en(2); x.draw(x.k); } },
    encore: { n: '앙코르', t: 's', r: 3, c: [1, 0], i: 'replay', d: '방금 낸 카드를\n한 번 더 낸다', ok: x => !!x.lastCard, go: x => x.encore() },
    rainbow: { n: '무지개 포장', t: 's', r: 3, c: [1, 0], i: 'rainbow', ex: 1, d: '손에 든 카드를 이 전투\n동안 모두 강화한다. 소멸', go: x => x.upHand(99) },

    zz: { n: '졸음', t: 'j', r: 9, c: -2, i: 'zzz', eth: 1, d: '낼 수 없다\n턴이 끝나면 사라진다' },
    bad: { n: '악플', t: 'j', r: 9, c: -2, i: 'skull', d: '낼 수 없다. 손에 있으면\n턴 끝에 멘탈 −2' },
    rcp: { n: '영수증 뭉치', t: 'j', r: 9, c: 1, i: 'receipt', ex: 1, d: '아무 일도 없다\n소멸', go: () => { } }
  }, tag('be', {
    /* ===== 뷰티 — 여운을 남겨 두면 턴마다 찬다 ===== */
    lip: six('립밤', 'lips'),
    sample: { n: '향수 샘플', t: 's', r: 0, c: 0, i: 'perf', tg: 1, w: [2, 3], d: '여운 {w}', go: x => x.vib(x.w) },
    cream: { n: '수분크림', t: 's', r: 0, c: 1, i: 'jar', tg: 1, w: [5, 7], k: [2, 3], d: '방어 {w}\n여운 {k}', go: x => { x.blk(x.w); x.vib(x.k); } },
    tint: { n: '틴트', t: 'a', r: 1, c: 1, i: 'tint', v: [5, 7], w: [2, 3], d: '사랑 {v}\n여운 {w}', go: x => { x.love(x.v); x.vib(x.w); } },
    toner: { n: '토너', t: 's', r: 1, c: 1, i: 'bottle', tg: 1, w: [5, 7], d: '여운 {w}', go: x => x.vib(x.w) },
    mask: { n: '마스크팩', t: 's', r: 1, c: 1, i: 'mask', w: [6, 8], k: [1, 2], d: '방어 {w}\n모두에게 여운 {k}', go: x => { x.blk(x.w); x.vibAll(x.k); } },
    handc: { n: '핸드크림', t: 's', r: 1, c: 1, i: 'tube', w: [6, 8], d: '방어 {w}. 여운이 있는\n손님이 있으면 두 배', go: x => x.blk(x.w * (x.vibSum > 0 ? 2 : 1)) },
    mist: { n: '미스트', t: 's', r: 1, c: 0, i: 'spray', k: [1, 2], d: '모두에게 여운 {k}', go: x => x.vibAll(x.k) },
    perfume: { n: '진한 향수', t: 's', r: 2, c: 2, i: 'perf', tg: 1, w: [11, 15], d: '여운 {w}', go: x => x.vib(x.w) },
    swatch: { n: '발색 테스트', t: 'a', r: 2, c: 1, i: 'swatch', k: [2, 3], d: '손님의 여운만큼 사랑\n{k}번', tot: x => x.f ? x.f.vib : 0, go: x => x.love(x.f.vib, x.k) },
    layer: { n: '덧바르기', t: 's', r: 2, c: [1, 0], i: 'layers', tg: 1, ex: 1, d: '손님의 여운이\n두 배가 된다\n소멸', go: x => x.vib(x.f.vib, false, true) },
    reed: { n: '디퓨저', t: 'p', r: 2, c: 1, i: 'reed', k: [3, 4], d: '턴이 시작될 때\n모두에게 여운 {k}', go: x => x.pow('reed', x.k) },
    sunc: { n: '선크림', t: 's', r: 2, c: 1, i: 'sun', w: [7, 10], d: '방어 {w}\n다음 턴에도 방어 {w}', go: x => { x.blk(x.w); x.nextBlk(x.w); } },
    peel: { n: '각질 케어', t: 'a', r: 2, c: 1, i: 'bubble', v: [11, 15], d: '새침을 모두 벗기고\n사랑 {v}', go: x => { x.strip(); x.love(x.v); } },
    dewy: { n: '물광 피부', t: 's', r: 3, c: [1, 0], i: 'mirror', d: '모든 손님의 여운을\n더한 만큼 방어', go: x => x.blk(x.vibSum) },
    deep: { n: '스며드는 세럼', t: 'p', r: 3, c: 1, i: 'drop', k: [3, 4], d: '여운이 있는 손님은\n턴 끝마다 여운 +{k}', go: x => x.pow('deep', x.k) },
    fullm: { n: '풀 메이크업', t: 'a', r: 3, c: 2, i: 'brush', w: [4, 5], k: [3, 4], d: '여운 {w}. 여운이 지금\n바로 {k}번 들어간다', go: x => { x.vib(x.w); x.pulse(x.k); } },
    trail: { n: '잔향', t: 'p', r: 3, c: [1, 0], i: 'wind', d: '손님이 반하면 여운이\n남은 모두에게 간다', go: x => x.pow('trail', 1) }
  }), tag('fa', {
    /* ===== 패션 — 가볍게 여러 번, 인기가 붙으면 세진다 ===== */
    wtee: six('흰 티', 'tee'),
    sox: { n: '양말', t: 'a', r: 0, c: 0, i: 'sock', v: [2, 2], k: [2, 3], d: '사랑 {v}씩 {k}번', go: x => x.love(x.v, x.k) },
    fit: { n: '거울 앞에서', t: 's', r: 0, c: 1, i: 'mirror', k: [1, 2], w: [4, 5], d: '인기 +{k}\n방어 {w}', go: x => { x.pop(x.k); x.blk(x.w); } },
    soxs: { n: '양말 세트', t: 'a', r: 1, c: 1, i: 'socks', v: [3, 3], k: [3, 4], d: '사랑 {v}씩 {k}번', go: x => x.love(x.v, x.k) },
    shades: { n: '선글라스', t: 's', r: 1, c: 0, i: 'shades', k: [4, 6], d: '이번 턴 인기 +{k}', go: x => x.popT(x.k) },
    hood: { n: '후드티', t: 's', r: 1, c: 1, i: 'hood', w: [7, 9], k: [1, 2], d: '방어 {w}\n이번 턴 인기 +{k}', go: x => { x.blk(x.w); x.popT(x.k); } },
    jeans: { n: '청바지', t: 'a', r: 1, c: 2, i: 'jeans', v: [8, 11], k: [2, 2], d: '사랑 {v}씩 {k}번', go: x => x.love(x.v, x.k) },
    scarf: { n: '목도리', t: 'a', r: 1, c: 1, i: 'scarf', v: [6, 8], k: [4, 6], d: '사랑 {v}. 그 손님의\n이번 공격 −{k}', go: x => { x.love(x.v); x.calm(x.k); } },
    look: { n: '시그니처 룩', t: 'p', r: 2, c: 1, i: 'hanger', k: [4, 5], d: '인기 +{k}', go: x => x.pop(x.k) },
    runway: { n: '런웨이', t: 'a', r: 2, c: 1, i: 'shoe', v: [4, 5], d: '이번 턴에 낸 카드\n1장마다 사랑 {v}', cnt: x => x.played + 1, go: x => x.love(x.v, x.played) },
    lookb: { n: '룩북', t: 's', r: 2, c: [1, 0], i: 'book', ex: 1, d: '인기가 두 배가 된다\n소멸', go: x => x.pop2() },
    thrift: { n: '구제 시장', t: 's', r: 2, c: 0, i: 'rack', ex: 1, k: [2, 3], d: '낸 카드에서 아무거나\n{k}장을 가져온다. 소멸', go: x => x.fromDisc(x.k) },
    newin: { n: '신상 입고', t: 's', r: 2, c: 1, i: 'tag', k: [2, 3], w: [2, 2], d: '{k}장 뽑는다\n이번 턴 인기 +{w}', go: x => { x.draw(x.k); x.popT(x.w); } },
    tailor: { n: '맞춤 수선', t: 's', r: 2, c: [1, 0], i: 'scissor', k: [3, 4], d: '손에 든 빨간 카드가\n이 전투 동안 사랑 +{k}', go: x => x.boost(x.k) },
    week: { n: '패션위크', t: 'p', r: 3, c: 1, i: 'camera', k: [2, 3], d: '턴이 시작될 때\n인기 +{k}', go: x => x.pow('week', x.k) },
    coat: { n: '오버핏 코트', t: 'a', r: 3, c: 2, i: 'coat', v: [3, 4], k: [7, 7], d: '사랑 {v}씩 {k}번', go: x => x.love(x.v, x.k) },
    closet: { n: '옷장 대방출', t: 'a', r: 3, c: 1, i: 'closet', ex: 1, v: [10, 13], d: '손을 모두 버리고\n1장마다 사랑 {v}\n소멸', cnt: x => Math.max(0, x.hand - 1), go: x => x.love(x.v, x.dump()) },
    muse: { n: '뮤즈', t: 'p', r: 3, c: 1, i: 'hat', k: [2, 3], d: '빨간 카드를 낼 때마다\n방어 {k}', go: x => x.pow('muse', x.k) }
  }), tag('fo', {
    /* ===== 푸드 — 많이 내서 피버를 자주 터뜨린다 ===== */
    rice: six('주먹밥', 'rice'),
    bite: { n: '시식', t: 'a', r: 0, c: 0, i: 'fork', v: [4, 6], d: '사랑 {v}', go: x => x.love(x.v) },
    soda: { n: '사이다', t: 's', r: 0, c: 0, i: 'soda', w: [1, 2], d: '1장 뽑는다\n피버 +{w}', go: x => { x.draw(1); x.fev(x.w); } },
    line: { n: '줄 서는 집', t: 'a', r: 1, c: 1, i: 'queue', v: [4, 6], d: '이번 턴에 낸 카드\n1장당 사랑 {v}', tot: x => x.v * (x.played + 1), go: x => x.love(x.v * x.played) },
    fishb: { n: '붕어빵', t: 'a', r: 1, c: 1, i: 'fish', v: [9, 12], w: [1, 2], d: '사랑 {v}\n피버 +{w}', go: x => { x.love(x.v); x.fev(x.w); } },
    gimb: { n: '김밥 한 줄', t: 'a', r: 1, c: 0, i: 'gim', v: [4, 6], w: [3, 4], d: '사랑 {v}\n방어 {w}', go: x => { x.love(x.v); x.blk(x.w); } },
    candy: { n: '사탕', t: 's', r: 1, c: 0, i: 'candy', w: [2, 4], d: '방어 {w}\n1장 뽑는다', go: x => { x.blk(x.w); x.draw(1); } },
    egg: { n: '계란찜', t: 's', r: 1, c: 1, i: 'egg', w: [7, 10], k: [1, 2], d: '방어 {w}\n피버 +{k}', go: x => { x.blk(x.w); x.fev(x.k); } },
    pot: { n: '뚝배기', t: 'a', r: 1, c: 2, i: 'pot', v: [19, 26], d: '사랑 {v}', go: x => x.love(x.v) },
    gossip: { n: '맛집 소문', t: 'p', r: 2, c: [1, 0], i: 'talk', d: '피버가 터지면\n1장 뽑고 에너지 +1', go: x => x.pow('gossip', 1) },
    chili: { n: '매운맛 도전', t: 'a', r: 2, c: 1, i: 'chili', v: [20, 26], d: '사랑 {v}\n멘탈 −3', go: x => { x.love(x.v); x.self(3); } },
    twice: { n: '1+1 행사', t: 's', r: 2, c: [1, 0], i: 'plus', d: '다음 카드가\n한 번 더 나간다', go: x => x.twice() },
    refill: { n: '반찬 리필', t: 's', r: 2, c: [1, 0], i: 'bowl', d: '손에 카드가 7장이\n될 때까지 뽑는다', go: x => x.drawTo(7) },
    dbl: { n: '곱빼기', t: 'a', r: 2, c: 1, i: 'noodle', v: [12, 15], d: '사랑 {v}. 피버로\n나가면 두 배', go: x => x.love(x.v * (x.hot ? 2 : 1)) },
    mukb: { n: '먹방', t: 'p', r: 2, c: 1, i: 'mic', k: [12, 16], d: '피버가 터지면\n모두에게 사랑 {k}', go: x => x.pow('mukb', x.k) },
    fireb: { n: '불맛', t: 'p', r: 3, c: [1, 0], i: 'fire', d: '피버가 한 칸\n빨리 온다', go: x => x.pow('fireb', 1) },
    hit: { n: '대박 메뉴', t: 'a', r: 3, c: 1, i: 'chef', v: [11, 14], w: [4, 6], d: '사랑 {v}. 이걸로 반하면\n영원히 +{w}', go: x => { const f = x.f; x.love(x.v); if (f && f.gone) x.grow(x.w); } },
    buffet: { n: '무한 리필', t: 'p', r: 3, c: 1, i: 'loop', k: [2, 3], d: '턴이 시작될 때\n{k}장 더 뽑는다', go: x => x.pow('buffet', x.k) },
    feast: { n: '한상차림', t: 'a', r: 3, c: 2, i: 'table', all: 1, v: [7, 9], d: '이번 턴에 낸 카드\n1장마다 모두에게\n사랑 {v}', cnt: x => x.played + 1, go: x => x.loveAll(x.v, x.played) }
  }), tag('li', {
    /* ===== 리빙 — 단단히 막고 막은 만큼 돌려준다 ===== */
    mug: six('머그컵', 'mug'),
    blank: { n: '담요', t: 's', r: 0, c: 1, i: 'blank', w: [6, 9], d: '방어 {w}', go: x => x.blk(x.w) },
    pfight: { n: '베개 싸움', t: 'a', r: 0, c: 1, i: 'pillow', w: [0, 5], d: ['방어만큼 사랑', '방어 {w}\n방어만큼 사랑'], tot: x => x.block + x.w, go: x => { if (x.w) x.blk(x.w); x.love(x.block); } },
    cush: { n: '쿠션', t: 's', r: 1, c: 0, i: 'cush', w: [3, 5], d: '방어 {w}', go: x => x.blk(x.w) },
    rug: { n: '러그', t: 's', r: 1, c: 1, i: 'rug', w: [5, 7], k: [4, 6], d: '방어 {w}\n다음 턴 방어 {k}', go: x => { x.blk(x.w); x.nextBlk(x.k); } },
    lamp: { n: '무드등', t: 'a', r: 1, c: 1, i: 'lamp', v: [7, 10], d: '사랑 {v}. 방어가\n있으면 1장 뽑는다', go: x => { const b = x.block > 0; x.love(x.v); if (b) x.draw(1); } },
    curt: { n: '커튼', t: 's', r: 1, c: 1, i: 'curt', w: [5, 7], d: '손님 한 명마다\n방어 {w}', go: x => x.blk(x.w * x.foesN) },
    pan: { n: '프라이팬', t: 'a', r: 1, c: 2, i: 'pan', v: [12, 16], w: [8, 11], d: '사랑 {v}\n방어 {w}', go: x => { x.love(x.v); x.blk(x.w); } },
    solid: { n: '붙박이장', t: 's', r: 1, c: 2, i: 'closet', w: [15, 20], d: '방어 {w}', go: x => x.blk(x.w) },
    duvet: { n: '이불 두 겹', t: 's', r: 2, c: [1, 0], i: 'layers', d: '방어가 두 배가 된다', go: x => x.blk(x.block) },
    sofa: { n: '소파', t: 's', r: 2, c: 2, i: 'sofa', w: [12, 16], d: '방어 {w}\n다음 턴 2장 더 뽑는다', go: x => { x.blk(x.w); x.nextDraw(2); } },
    plant: { n: '화분', t: 'p', r: 2, c: 1, i: 'plant', k: [3, 5], d: '턴이 끝날 때\n방어 {k}', go: x => x.pow('plant', x.k) },
    party: { n: '집들이', t: 'a', r: 2, c: [1, 0], i: 'house', all: 1, d: '모두에게\n방어만큼 사랑', tot: x => x.block, go: x => x.loveAll(x.block) },
    bell: { n: '초인종', t: 'p', r: 2, c: 1, i: 'bell', k: [5, 7], d: '공격받을 때마다\n그 손님에게 사랑 {k}', go: x => x.pow('bell', x.k) },
    tidy: { n: '정리 정돈', t: 's', r: 2, c: 0, i: 'broom', ex: 1, k: [2, 3], d: '{k}장 뽑는다. 손에 든\n짐을 모두 없앤다. 소멸', go: x => { x.draw(x.k); x.purge(); } },
    cozy: { n: '아늑한 집', t: 'p', r: 3, c: [2, 1], i: 'castle', d: '방어가 턴이 지나도\n사라지지 않는다', go: x => x.pow('cozy', 1) },
    bedd: { n: '푹신한 침대', t: 's', r: 3, c: 2, i: 'bed', ex: 1, w: [18, 24], k: [6, 9], d: '방어 {w}\n멘탈 {k} 회복\n소멸', go: x => { x.blk(x.w); x.heal(x.k); } },
    move: { n: '이사 가는 날', t: 'a', r: 3, c: [1, 0], i: 'truck', k: [3, 3], d: '방어를 모두 쓰고\n그 {k}배만큼 사랑', tot: x => x.block * x.k, go: x => x.love(x.spend() * x.k) },
    hearth: { n: '벽난로', t: 'p', r: 3, c: 1, i: 'hearth', k: [3, 4], d: '방어를 얻을 때마다\n아무 손님에게 사랑 {k}', go: x => x.pow('hearth', x.k) }
  }), tag('te', {
    /* ===== 테크 — 예약을 쌓아 두고 다음 턴에 한 방 ===== */
    selfie: six('셀카', 'camera'),
    pre: { n: '사전 예약', t: 'a', r: 0, c: 1, i: 'clock', raw: 1, v: [12, 16], d: '예약 {v}', go: x => x.book(x.v) },
    alarm: { n: '출시 알림', t: 's', r: 0, c: 0, i: 'noti', tg: 1, w: [1, 2], d: '설렘 {w}', go: x => x.flu(x.w) },
    unbox: { n: '언박싱', t: 'a', r: 1, c: 1, i: 'box', v: [6, 9], w: [1, 1], d: '사랑 {v}\n설렘 {w}', go: x => { x.love(x.v); x.flu(x.w); } },
    batt: { n: '보조배터리', t: 's', r: 1, c: 1, i: 'batt', w: [7, 10], d: '방어 {w}\n다음 턴 에너지 +1', go: x => { x.blk(x.w); x.nextEn(1); } },
    waitl: { n: '대기 명단', t: 'a', r: 1, c: 1, i: 'list', all: 1, raw: 1, v: [10, 14], d: '모두에게 예약 {v}', go: x => x.bookAll(x.v) },
    vac: { n: '로봇청소기', t: 'a', r: 1, c: 1, i: 'vac', ret: 1, v: [8, 11], d: '사랑 {v}. 다음 턴에\n손으로 돌아온다', go: x => x.love(x.v) },
    buds: { n: '이어폰', t: 's', r: 1, c: 1, i: 'buds', tg: 1, w: [5, 7], k: [8, 11], d: '방어 {w}\n예약 {k}', go: x => { x.blk(x.w); x.book(x.k); } },
    beta: { n: '베타 테스트', t: 'a', r: 2, c: 0, i: 'bug', raw: 1, v: [15, 20], d: '예약 {v}\n덱에 졸음 1장', go: x => { x.book(x.v); x.junk('zz', 1); } },
    update: { n: '업데이트', t: 's', r: 2, c: 1, i: 'up', k: [2, 3], d: '손에서 아무 카드 {k}장\n강화. 1장 뽑는다', go: x => { x.draw(1); x.upHand(x.k); } },
    early: { n: '얼리버드', t: 's', r: 2, c: [1, 0], i: 'bird', d: '모든 예약을\n지금 바로 받는다\n1장 뽑는다', go: x => { x.bookNow(); x.draw(1); } },
    surge: { n: '예약 폭주', t: 's', r: 2, c: [1, 0], i: 'chart', tg: 1, d: '손님의 예약이\n두 배가 된다', go: x => x.book2() },
    drone: { n: '드론 배송', t: 'p', r: 2, c: 1, i: 'drone', k: [8, 11], d: '턴이 끝날 때\n모두에게 예약 {k}', go: x => x.pow('drone', x.k) },
    full: { n: '완전 충전', t: 's', r: 2, c: 1, i: 'plug', k: [2, 3], d: '다음 턴 에너지 +{k}\n1장 뽑는다', go: x => { x.nextEn(x.k); x.draw(1); } },
    launch: { n: '신제품 발표회', t: 'a', r: 3, c: 2, i: 'phone', raw: 1, v: [50, 66], d: '예약 {v}', go: x => x.book(x.v) },
    close: { n: '선착순 마감', t: 'p', r: 3, c: [1, 0], i: 'glass', d: '예약이 들어간 턴에\n에너지 +1', go: x => x.pow('close', 1) },
    ai: { n: 'AI 비서', t: 'p', r: 3, c: [1, 0], i: 'bot', d: '턴마다 처음 내는\n카드가 공짜', go: x => x.pow('ai', 1) },
    dday: { n: '출시 전날 밤', t: 's', r: 3, c: 1, i: 'pulse', ex: 1, w: [2, 3], d: '모두에게 설렘 {w}\n1장 뽑는다. 소멸', go: x => { x.fluAll(x.w); x.draw(1); } }
  }), tag('go', {
    /* ===== 굿즈 — 공짜 스티커를 만들어 잔뜩 붙인다 ===== */
    keyr: six('키링', 'key'),
    sheet: { n: '스티커 한 장', t: 's', r: 0, c: 0, i: 'star', k: [1, 2], d: '스티커 {k}장', go: x => x.add('stk', x.k) },
    photo: { n: '포토카드', t: 'a', r: 0, c: 1, i: 'photo', v: [6, 9], d: '사랑 {v}\n스티커 1장', go: x => { x.love(x.v); x.add('stk', 1); } },
    shower: { n: '스티커 세례', t: 's', r: 1, c: 1, i: 'stars', k: [3, 4], d: '스티커 {k}장', go: x => x.add('stk', x.k) },
    caps: { n: '뽑기 캡슐', t: 's', r: 1, c: [1, 0], i: 'caps', ex: 1, d: '아무 카드 1장을\n공짜로 얻는다\n소멸', go: x => x.gacha() },
    slime: { n: '슬라임', t: 's', r: 1, c: 1, i: 'slime', w: [7, 10], d: '방어 {w}\n스티커 1장', go: x => { x.blk(x.w); x.add('stk', 1); } },
    ball: { n: '풍선 다발', t: 'a', r: 1, c: 1, i: 'balloon', all: 1, v: [6, 9], d: '모두에게 사랑 {v}\n스티커 1장', go: x => { x.loveAll(x.v); x.add('stk', 1); } },
    glow: { n: '야광 별', t: 'a', r: 1, c: 1, i: 'spark', v: [7, 10], k: [3, 4], d: '사랑 {v}. 손에 든\n스티커 1장마다 +{k}', tot: x => x.v + x.k * x.stkHand, go: x => x.love(x.v + x.k * x.stkHand) },
    factory: { n: '스티커 공장', t: 'p', r: 2, c: 1, i: 'gear', k: [2, 3], d: '턴이 시작될 때\n스티커 {k}장', go: x => x.pow('factory', x.k) },
    glit: { n: '반짝이 가루', t: 'p', r: 2, c: 1, i: 'rainbow', k: [4, 6], d: '스티커가 주는\n사랑 +{k}', go: x => x.pow('glit', x.k) },
    sbook: { n: '스티커북', t: 'p', r: 2, c: 1, i: 'book', k: [3, 4], d: '스티커를 낼 때마다\n방어 {k}', go: x => x.pow('sbook', x.k) },
    rbox: { n: '랜덤박스', t: 'a', r: 2, c: 1, i: 'dice', rnd: 1, raw: 1, v: [6, 12], w: [30, 38], d: '사랑이 {v}에서\n{w} 사이로 나온다', go: x => x.love(x.ri(x.v, x.w)) },
    doll: { n: '대왕 인형', t: 's', r: 2, c: 2, i: 'doll', w: [13, 17], k: [2, 3], d: '방어 {w}\n스티커 {k}장', go: x => { x.blk(x.w); x.add('stk', x.k); } },
    hammer: { n: '뿅망치', t: 'a', r: 2, c: 1, i: 'hammer', v: [8, 11], k: [4, 5], d: '사랑 {v}. 이번 턴에 낸\n스티커 1장마다 +{k}', tot: x => x.v + x.k * x.stkT, go: x => x.love(x.v + x.k * x.stkT) },
    allst: { n: '전부 스티커로', t: 's', r: 3, c: [1, 0], i: 'swap', d: '손을 모두 버리고\n그만큼 강화된\n스티커를 얻는다', go: x => x.add('stk', x.dump(), 1) },
    otaku: { n: '덕후의 방', t: 'p', r: 3, c: [1, 0], i: 'disco', d: '스티커가\n한 번 더 나간다', go: x => x.pow('otaku', 1) },
    club: { n: '팬클럽', t: 'p', r: 3, c: [2, 1], i: 'flag', v: [4, 5], raw: 1, d: '카드를 낼 때마다\n아무 손님에게 사랑 {v}', go: x => x.pow('club', x.v) },
    zone: { n: '대형 포토존', t: 'a', r: 3, c: 2, i: 'frame', v: [16, 20], k: [3, 4], d: '사랑 {v}. 이 전투에서\n낸 스티커마다 +{k}', tot: x => x.v + x.k * x.stkB, go: x => x.love(x.v + x.k * x.stkB) },
    stk: { n: '스티커', t: 'a', r: 9, c: 0, i: 'star', ex: 1, v: [4, 6], d: '사랑 {v}\n소멸', go: x => x.love(x.v + x.glit) }
  }));

  /* 카드 덱 — 영역. start: 처음 받는 9장, show: 고르는 화면에 펼쳐 보이는 카드 */
  const S4 = (a, ...b) => [a, a, a, a, 'breath', 'breath', 'breath', ...b];
  DK.DECKS = {
    be: { n: '뷰티', i: 'lips', c: '#ff86ab', d: '여운을 남겨 두면 턴마다 사랑이 차올라요', start: S4('lip', 'sample', 'cream'), show: ['perfume', 'fullm', 'swatch'] },
    fa: { n: '패션', i: 'hanger', c: '#a08cff', d: '가벼운 카드를 여러 번. 인기가 붙을수록 세져요', start: S4('wtee', 'sox', 'fit'), show: ['look', 'coat', 'runway'] },
    fo: { n: '푸드', i: 'noodle', c: '#ff9440', d: '카드를 많이 내서 피버를 자주 터뜨려요', start: S4('rice', 'bite', 'soda'), show: ['gossip', 'dbl', 'twice'] },
    li: { n: '리빙', i: 'sofa', c: '#63c795', d: '단단히 막고, 막은 만큼 사랑으로 돌려줘요', start: S4('mug', 'blank', 'pfight'), show: ['duvet', 'move', 'pfight'] },
    te: { n: '테크', i: 'phone', c: '#58b4ff', d: '예약을 쌓아 두고 다음 턴에 크게 터뜨려요', start: S4('selfie', 'pre', 'alarm'), show: ['surge', 'launch', 'early'] },
    go: { n: '굿즈', i: 'doll', c: '#ffce45', d: '공짜 스티커를 만들어서 잔뜩 붙여요', start: S4('keyr', 'sheet', 'photo'), show: ['shower', 'zone', 'factory'] }
  };

  /* 캐릭터 — 멘탈과 기술 하나. cd: 몇 턴마다 쓰나, cost: 기술 값(돈). go(b)는 core.js 전투 */
  DK.CHARS = {
    gran: { n: '할머니', hp: 82, gold: 60, c: '#b58be0', i: 'bowl', s: '밥 먹고 해', cd: 3, d: '방어 9', go: b => b.block(9) },
    star: { n: '스타', hp: 76, gold: 60, c: '#ff7fb0', i: 'eye', s: '윙크', cd: 2, d: '모든 손님에게 설렘 1', go: b => b.alive().forEach(f => b.flu(f, 1)) },
    inv: { n: '발명가', hp: 74, gold: 60, c: '#ffa04d', i: 'bulb', s: '번쩍', cd: 4, d: '피버가 바로 찬다', go: b => b.addFever(9) },
    mer: { n: '장사꾼', hp: 80, gold: 80, c: '#ff7a5c', i: 'coins', s: '오늘만 이 가격', cd: 1, cost: 10, d: '돈 10을 쓰고 에너지 +1', go: b => { b.pay(10); b.en++; b.say('en', { n: 1 }); } },
    dir: { n: '감독', hp: 80, gold: 60, c: '#ffcf5a', i: 'horn', s: '다시!', cd: 2, d: '손을 모두 버리고 5장을 새로 뽑는다', go: b => { b.dump(); b.draw(5); } }
  };

  /* 보물 r: 1 흔함 2 드묾 3 귀함 4 보스. dk가 있으면 그 덱일 때만 나온다 */
  DK.RELICS = {
    tee: { n: '티셔츠', r: 1, i: 'tee', d: '전투를 시작할 때 인기 +1' },
    candle: { n: '향초', r: 1, i: 'candle', d: '전투를 시작할 때 모두에게 여운 3' },
    bowl: { n: '그릇', r: 1, i: 'bowl', d: '전투 첫 턴에 방어 10' },
    pillow: { n: '베개', r: 1, i: 'pillow', d: '턴을 끝낼 때 남은 에너지 1마다 방어 5' },
    cam: { n: '카메라', r: 2, i: 'camera', d: '전투마다 첫 카드가 피버로 나간다' },
    serum: { n: '세럼', r: 2, i: 'drop', d: '전투가 끝날 때마다 멘탈 5 회복' },

    rock: { n: '반려돌', r: 1, i: 'rock', d: '턴이 끝날 때 방어가 없으면 방어 6. 말없이 막아 준다' },
    duck: { n: '눈오리 집게', r: 1, i: 'duck', d: '전투마다 처음 낸 카드의 사본을 손에 넣는다' },
    mega: { n: '확성기', r: 1, i: 'horn', d: '모두에게 주는 사랑 +3' },
    pig: { n: '저금통', r: 1, i: 'pig', d: '전투가 끝날 때마다 돈 +12' },
    cards: { n: '명함첩', r: 1, i: 'copy', d: '전투 첫 턴에 카드를 2장 더 뽑는다' },
    mirror: { n: '손거울', r: 1, i: 'mirror', d: '피버가 터지면 방어 6' },
    glass: { n: '모래시계', r: 1, i: 'glass', d: '3턴마다 에너지 +1' },
    coin: { n: '행운의 동전', r: 1, i: 'coins', d: '팁이 두 배가 된다' },
    sock: { n: '양말 한 짝', r: 1, i: 'sock', d: '멘탈이 절반 아래면 인기 +3' },
    vita: { n: '비타민', r: 1, i: 'pill', d: '최대 멘탈 +10' },
    stamp: { n: '스탬프 카드', r: 1, i: 'stampc', d: '카드를 10장 낼 때마다 1장 뽑고 에너지 +1' },
    ear: { n: '귀마개', r: 1, i: 'ear', d: '매 턴 처음 받는 공격 −4' },

    loupe: { n: '돋보기', r: 2, i: 'loupe', d: '하트가 절반 넘게 찬 손님에게 사랑 +30%' },
    pcrown: { n: '종이 왕관', r: 2, i: 'crown', d: '큰손과 보스에게 사랑 +20%' },
    note: { n: '단골 수첩', r: 2, i: 'pen', d: '쉴 때 회복과 강화를 둘 다 한다' },
    rcpt: { n: '영수증 다발', r: 2, i: 'receipt', d: '돈을 쓰거나 잃을 때마다 방어 6' },
    toy: { n: '태엽 인형', r: 2, i: 'gear', d: '공짜 카드를 낼 때마다 아무 손님에게 사랑 3' },
    drum: { n: '탬버린', r: 2, i: 'party', d: '한 턴에 카드를 6장 내면 모두에게 사랑 14' },
    tape: { n: '양면테이프', r: 2, dk: 'be', i: 'tape', d: '여운을 줄 때마다 1 더' },
    ruler: { n: '줄자', r: 2, dk: 'fa', i: 'ruler', d: '인기를 얻을 때마다 1 더' },
    ladle: { n: '국자', r: 2, dk: 'fo', i: 'ladle', d: '피버가 터질 때마다 1장 뽑는다' },
    yarn: { n: '털실 뭉치', r: 2, dk: 'li', i: 'yarn', d: '턴이 시작될 때 남아 있던 방어만큼 아무 손님에게 사랑' },
    timer: { n: '알람 시계', r: 2, dk: 'te', i: 'clock', d: '예약을 걸 때마다 4 더' },
    glue: { n: '딱풀', r: 2, dk: 'go', i: 'tube', d: '전투를 시작할 때 스티커 2장을 얻는다' },

    shoe: { n: '유리 구두', r: 3, i: 'shoe', d: '피버로 나가는 카드는 공짜다' },
    balloon: { n: '하트 풍선', r: 3, i: 'balloon', d: '넘친 사랑이 모두에게 번진다' },
    pencil: { n: '연필깎이', r: 3, i: 'pencil', d: '전투를 시작할 때 손에 든 카드 2장을 강화한다' },
    echo: { n: '메아리 상자', r: 3, i: 'box', d: '전투마다 처음 내는 노란 카드가 한 번 더 나간다' },
    spring: { n: '용수철 신발', r: 3, i: 'spring', d: '손이 비면 2장 뽑는다. 턴마다 한 번' },
    magnet: { n: '자석', r: 3, i: 'magnet', d: '설렘이 두 배가 아니라 세 배가 된다', dks: ['te'], ch: 'star' },

    bag: { n: '욕심쟁이 가방', r: 4, i: 'bag', d: '매 턴 에너지 +1. 대신 카드 보상이 둘 중 하나로 줄어든다' },
    night: { n: '심야 간판', r: 4, i: 'sign', d: '매 턴 에너지 +1. 대신 쉬어도 멘탈이 회복되지 않는다' },
    light: { n: '무대 조명', r: 4, i: 'disco', d: '피버가 오면 두 번이 아니라 세 번 나간다' },
    table: { n: '커다란 식탁', r: 4, i: 'table', d: '매 턴 카드를 2장 더 뽑는다. 대신 상점 값이 20% 비싸진다' },
    ribbon: { n: '빨간 리본', r: 4, i: 'ribbon', d: '전투를 시작할 때 인기 +4. 대신 손님들 심술 +1' }
  };

  /* 손님. mv(f, B, r): 이번 턴에 할 일 — 동작 배열 [{atk, x}, {blk}, {str}, {junk, c}, {steal}, {idle}] */
  const A = (atk, x) => ({ atk, x: x || 1 }), blk = n => ({ blk: n }), str = n => ({ str: n }), junk = (id, c) => ({ junk: id, c: c || 1 }), idle = { idle: 1 };
  const cyc = (...m) => (f) => m[(f.t - 1) % m.length];
  DK.FOES = {
    cat: { n: '하품 고양이', hp: [30, 30], mv: cyc([A(6)], [junk('zz')], [A(8)]) },
    goose: { n: '참견 거위', hp: [40, 44], tr: 'meddle', trn: '참견', trd: '내가 카드를 5장 낼 때마다 심술 +2', mv: cyc([A(8)], [A(5, 2)], [A(6), blk(6)]) },
    squirrel: { n: '쿠폰 다람쥐', hp: [18, 21], tr: 'thief', trn: '쿠폰', trd: '때릴 때마다 돈 5를 깎는다. 반하면 돌려준다', mv: cyc([{ atk: 5, x: 1, steal: 5 }], [{ atk: 6, x: 1, steal: 5 }], [blk(7)]) },
    panda: { n: '고민 많은 판다', hp: [46, 50], mv: cyc([blk(10)], [A(13)], [A(8), str(1)]) },
    sparrow: { n: '수다 참새', hp: [11, 13], mv: (f, B, r) => f.ix === 1 && f.t % 3 === 2 ? [{ strAll: 1 }] : [A(3 + (f.t % 2))] },
    rabbit: { n: '깡충 토끼', hp: [22, 25], mv: cyc([A(3, 2)], [A(4, 2)], [A(3, 3)]) },
    turtle: { n: '느긋한 거북', hp: [34, 37], mv: cyc([{ blkAll: 7 }], [A(9)], [A(7), blk(5)]) },
    pig: { n: '배부른 돼지', hp: [56, 60], mv: cyc([idle], [A(11)], [A(11), str(2)]) },

    fox: { n: '의심 많은 여우', big: 1, hp: [56, 60], tr: 'doubt', trn: '의심', trd: '턴마다 처음 받는 사랑은 1이 된다', mv: cyc([A(9)], [A(5, 2), blk(6)], [str(1), blk(8)], [A(12)]) },
    peacock: { n: '거울 보는 공작', big: 1, hp: [74, 78], tr: 'vain', trn: '도취', trd: '턴이 끝날 때마다 심술 +2', mv: cyc([A(6)], [A(3, 2)], [A(7), blk(8)]) },
    ram: { n: '고집 센 양', big: 1, hp: [72, 76], tr: 'wool', trn: '털옷', trd: '새침이 턴이 지나도 사라지지 않는다', mv: cyc([blk(10)], [A(12)], [A(8), blk(5)], [A(15)]) },

    octopus: { n: '백만 팔로워 문어', boss: 1, hp: [175, 175], tr: 'arms', trn: '여덟 다리', trd: '하트가 절반 넘게 차면 다리를 두 개 더 쓴다', mv: (f) => { const h = f.love > f.hp / 2 ? 2 : 0; return [[blk(12), str(1)], [A(2, 4 + h)], [junk('zz', 2), A(9)], [A(17)]][(f.t - 1) % 4]; } },
    bearP: { n: '아빠 곰', boss: 1, hp: [84, 84], mv: cyc([A(9)], [blk(10)], [A(13)]) },
    bearM: { n: '엄마 곰', boss: 1, hp: [66, 66], mv: cyc([{ blkAll: 6 }], [A(8)], [A(4, 2)]) },
    bearB: { n: '아기 곰', boss: 1, hp: [40, 40], tr: 'baby', trn: '아기', trd: '먼저 반하면 엄마 아빠가 한 턴 쉬고 심술이 풀린다', mv: cyc([{ strAll: 1 }], [A(5)], [A(4), junk('zz')]) },

    owl: { n: '비교하는 부엉이', hp: [92, 98], tr: 'compare', trn: '비교', trd: '공격이 턴마다 3씩 세진다', mv: (f) => [A(7 + 3 * (f.t - 1))] },
    chameleon: { n: '유행 타는 카멜레온', hp: [100, 106], tr: 'trend', trn: '변덕', trd: '같은 색 카드를 연달아 내면 사랑이 절반', mv: cyc([A(12)], [A(7, 2)], [blk(14), str(2)]) },
    hyena: { n: '세일 하이에나', hp: [36, 40], tr: 'bargain', trn: '할인', trd: '내 방어가 없으면 공격 +4', mv: (f) => f.t % 3 === (f.ix % 3) ? [blk(8)] : [A(7)] },
    mole: { n: '잠수 타는 두더지', hp: [80, 86], tr: 'dive', trn: '잠수', trd: '두 턴에 한 번 땅속에 숨는다. 숨으면 사랑이 닿지 않는다', mv: (f) => f.t % 2 ? [A(17)] : [{ dive: 1 }] },
    parrot: { n: '따라쟁이 앵무새', hp: [94, 100], tr: 'mimic', trn: '따라 하기', trd: '이번 턴에 한 번에 준 가장 큰 사랑만큼 공격한다 (최대 24)', mv: () => [{ mimic: 1 }] },
    hedgehog: { n: '까칠한 고슴도치', hp: [74, 80], tr: 'thorn', trn: '가시', trd: '빨간 카드가 닿을 때마다 멘탈 −2 (방어로 막을 수 있다)', mv: cyc([A(11)], [blk(10), A(6)], [A(13)]) },
    raccoon: { n: '영수증 너구리', hp: [54, 58], mv: (f) => (f.t + f.ix) % 3 === 0 ? [junk('rcp', 1), blk(8)] : [A(8 + f.ix)] },

    elephant: { n: '큰손 코끼리', big: 1, hp: [190, 200], tr: 'stomp', trn: '쿵', trd: '세 번째 턴마다 크게 밟는다', mv: cyc([A(9), blk(10)], [str(2), blk(12)], [A(28)]) },
    crab: { n: '깐깐한 게', big: 1, hp: [165, 175], tr: 'pinch', trn: '집게', trd: '턴마다 내 카드 한 장을 집어서 못 내게 한다', mv: cyc([A(14)], [A(7, 2), blk(8)], [A(10), junk('bad')]) },

    swanW: { n: '하얀 백조', boss: 1, hp: [140, 140], tr: 'twin', trn: '쌍둥이', trd: '하나가 반하면 두 턴 안에 다른 하나도 반해야 한다. 아니면 절반이 식어서 돌아온다', mv: cyc([A(9, 2)], [blk(16)], [A(20)], [str(2), blk(8)]) },
    swanB: { n: '검은 백조', boss: 1, hp: [140, 140], tr: 'twin', trn: '쌍둥이', trd: '하나가 반하면 두 턴 안에 다른 하나도 반해야 한다. 아니면 절반이 식어서 돌아온다', mv: cyc([blk(12), str(1)], [A(16)], [junk('bad'), A(9)], [A(6, 3)]) },
    giraffe: { n: '콧대 높은 기린', boss: 1, hp: [280, 280], tr: 'proud', trn: '콧대', trd: '한 턴에 사랑을 70 넘게 받으면 새침 20', mv: cyc([A(15)], [A(8, 2)], [str(3), junk('bad')], [A(24)]) },

    penguin: { n: '단체 펭귄', hp: [58, 64], tr: 'group', trn: '단체', trd: '하나가 반할 때마다 나머지 심술 +2', mv: (f) => f.t % 3 === (f.ix % 3) ? [blk(10)] : [A(8)] },
    wolf: { n: '외로운 늑대', hp: [200, 210], mv: cyc([A(17)], [str(3), blk(12)], [A(10, 2)]) },
    sloth: { n: '느릿한 나무늘보', hp: [190, 200], tr: 'slow', trn: '느긋함', trd: '한 번에 사랑을 26까지만 받는다', mv: cyc([blk(12)], [A(27)], [A(12), junk('zz', 2)]) },
    bat: { n: '밤손님 박쥐', hp: [76, 82], tr: 'drain', trn: '흡수', trd: '멘탈을 깎은 만큼 하트가 식는다', mv: (f) => (f.t + f.ix) % 3 === 0 ? [A(3, 3)] : [A(9)] },
    flamingo: { n: '도도한 플라밍고', hp: [190, 200], tr: 'chic', trn: '도도함', trd: '턴이 시작될 때마다 새침 15', mv: cyc([A(16)], [A(9, 2)], [A(12), str(2)]) },
    tiger: { n: '수집가 호랑이', big: 1, hp: [290, 300], tr: 'collect', trn: '수집', trd: '내가 노란 카드를 낼 때마다 심술 +3', mv: cyc([A(22)], [A(8, 3)], [blk(24), str(2)], [A(30)]) },
    dragon: { n: '까마득한 용', big: 1, hp: [310, 320], tr: 'breath', trn: '불꽃', trd: '네 번째 턴마다 불을 뿜는다', mv: cyc([A(16)], [junk('bad'), blk(18)], [A(12, 2)], [A(40)]) },

    queen: { n: '하품 고양이', boss: 1, last: 1, hp: [230, 230], ph: 3, tr: 'picky', trn: '세상에서 제일 까다로운 손님', trd: '하트를 세 번 채워야 한다', mv: (f) => {
      const p = f.phase || 0, i = (f.t - 1);
      if (p === 0) return [[junk('zz', 2), A(10)], [A(20)], [A(9, 2), blk(14)]][i % 3];
      if (p === 1) return [[A(5, 5)], [str(3), blk(20)], [A(26)]][i % 3];
      return [[A(12, 2)], [junk('bad'), A(18)], [A(38)]][i % 3];
    } }
  };
  DK.ENC = {
    0: { first: [['cat']], n: [['goose'], ['squirrel', 'squirrel'], ['panda'], ['sparrow', 'sparrow', 'sparrow'], ['rabbit', 'turtle'], ['pig']], e: [['fox'], ['peacock'], ['ram']], b: [['octopus'], ['bearP', 'bearB', 'bearM']] },
    1: { n: [['owl'], ['chameleon'], ['hyena', 'hyena', 'hyena'], ['mole'], ['parrot'], ['hedgehog', 'squirrel'], ['raccoon', 'raccoon']], e: [['elephant'], ['crab']], b: [['swanW', 'swanB'], ['giraffe']] },
    2: { n: [['penguin', 'penguin', 'penguin', 'penguin'], ['wolf'], ['sloth'], ['bat', 'bat', 'bat'], ['flamingo'], ['parrot', 'owl'], ['hedgehog', 'chameleon']], e: [['tiger'], ['dragon']], b: [['queen']] }
  };
  DK.ACTS = ['동네', '전국', '세계'];

  /* 사건 — 짧게. fx는 core.js event()가 해석한다 */
  DK.EVENTS = [
    { id: 'cat', i: 'paw', n: '문 앞의 길고양이', d: '배가 고픈지 계속 쳐다본다.', c: [{ t: '밥을 준다', s: '돈 −25, 보물 하나', need: { gold: 25 }, fx: [['gold', -25], ['relic', 1]] }, { t: '쓰다듬는다', s: '멘탈 −6, 최대 멘탈 +6', fx: [['hp', -6], ['mhp', 6]] }, { t: '문을 닫는다', s: '아무 일도 없다', fx: [] }] },
    { id: 'tv', i: 'tv', n: '방송 섭외', d: '내일 아침 생방송인데 나올 수 있냐고 묻는다.', c: [{ t: '나간다', s: '멘탈 −12, 돈 +90', fx: [['hp', -12], ['gold', 90]] }, { t: '거절하고 잔다', s: '멘탈 +14', fx: [['hp', 14]] }] },
    { id: 'attic', i: 'broom', n: '창고 대청소', d: '안 쓰는 물건이 산더미다.', c: [{ t: '버린다', s: '카드 1장 없애기', fx: [['remove', 1]] }, { t: '고쳐 쓴다', s: '카드 1장 강화', fx: [['up', 1]] }] },
    { id: 'money', i: 'bag', n: '수상한 투자자', d: '조건은 묻지 말라고 한다.', c: [{ t: '받는다', s: '돈 +150, 덱에 악플 2장', fx: [['gold', 150], ['card', 'bad'], ['card', 'bad']] }, { t: '돌려보낸다', s: '아무 일도 없다', fx: [] }] },
    { id: 'gacha', i: 'gift', n: '뽑기 기계', d: '한 번 돌리는 데 돈 20. 절반은 꽝이다.', again: 1, c: [{ t: '돌린다', s: '돈 −20, 반반으로 보물', need: { gold: 20 }, fx: [['gold', -20], ['maybe', 1]] }, { t: '그만한다', s: '', fx: [], end: 1 }] },
    { id: 'night', i: 'bulb', n: '새벽 세 시', d: '갑자기 좋은 생각이 났다.', c: [{ t: '일어나서 적는다', s: '멘탈 −9, 카드 2장 강화', fx: [['hp', -9], ['up', 2]] }, { t: '도로 눕는다', s: '멘탈 +12', fx: [['hp', 12]] }] },
    { id: 'twin', i: 'copy', n: '옆 가게 사장', d: '잘되는 것 하나만 따라 하게 해 달라고 한다.', c: [{ t: '같이 만든다', s: '카드 1장 복제', fx: [['dup', 1]] }, { t: '값을 받는다', s: '돈 +55', fx: [['gold', 55]] }] },
    { id: 'rare', i: 'gem', n: '전시회 초대장', d: '가면 배우는 건 많은데 기가 빨린다.', c: [{ t: '간다', s: '최대 멘탈 −6, 귀한 카드 고르기', fx: [['mhp', -6], ['pick', 3]] }, { t: '집에서 쉰다', s: '멘탈 +10', fx: [['hp', 10]] }] },
    { id: 'box', i: 'box', n: '주소 없는 택배', d: '흔들어 보니 뭔가 들었다.', c: [{ t: '연다', s: '보물 하나, 덱에 악플 1장', fx: [['relic', 1], ['card', 'bad']] }, { t: '돌려보낸다', s: '돈 +20', fx: [['gold', 20]] }] },
    { id: 'swap', i: 'swap', n: '벼룩시장', d: '카드 한 장을 내놓으면 다른 걸로 바꿔 준다.', c: [{ t: '바꾼다', s: '카드 1장을 드문 카드로', fx: [['trade', 2]] }, { t: '구경만 한다', s: '돈 +10', fx: [['gold', 10]] }] }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
