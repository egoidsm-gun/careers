/* 브랜드 빌딩 — 카드·보물·손님·사건 데이터 (2026-12-31 사용자 "브랜드를 처음부터 키워서 고객들의 사랑을 받아 세계 최고의 브랜드가 되는 게임, 포맷은 로그라이크 덱빌딩")
   규칙은 core.js, 화면은 ui.js. 회사 사람만 아는 얘기는 넣지 않는다 — 처음 보는 사람이 카드만 읽고 알아야 한다.
   사랑 = 손님 하트를 채우는 양 · 방어 · 인기(사랑을 줄 때마다 +) · 여운(턴 끝마다 그만큼 사랑, 줄지 않음) · 설렘(다음 사랑이 두 배, 하나씩 닳음) · 피버(카드 다섯 장 → 다음 카드가 두 번) */
(function (root) {
  'use strict';
  const DK = root.DK = root.DK || {};

  /* t: a 매력 · s 재주 · p 간판(전투 내내) · j 짐   r: 0 기본 1 흔함 2 드묾 3 귀함 9 만들어지는 카드   c: 비용(강화하면 [전,후])
     v 사랑 · w 방어 등 두 번째 수 · k 횟수·장수 · g 돈   x: 카드가 쓰는 도구(core.js ctx) */
  DK.CARDS = {
    nun: { n: '눈도장', t: 'a', r: 0, c: 1, i: 'eye', v: [6, 9], d: '사랑 {v}', go: x => x.love(x.v) },
    jeon: { n: '전단지', t: 'a', r: 0, c: 0, i: 'paper', v: [3, 5], d: '사랑 {v}', go: x => x.love(x.v) },
    first: { n: '첫인상', t: 'a', r: 0, c: 2, i: 'spark', v: [9, 12], w: [1, 2], d: '사랑 {v}\n설렘 {w}', go: x => { x.love(x.v); x.flu(x.w); } },
    breath: { n: '숨 고르기', t: 's', r: 0, c: 1, i: 'shield', w: [5, 8], d: '방어 {w}', go: x => x.blk(x.w) },

    letter: { n: '손편지', t: 'a', r: 1, c: 1, i: 'mail', v: [6, 8], w: [4, 6], d: '사랑 {v}\n방어 {w}', go: x => { x.love(x.v); x.blk(x.w); } },
    taste: { n: '시식 코너', t: 'a', r: 1, c: 1, i: 'fork', v: [3, 3], k: [3, 4], d: '사랑 {v}씩 {k}번', go: x => x.love(x.v, x.k) },
    loud: { n: '큰소리', t: 'a', r: 1, c: 1, i: 'horn', all: 1, v: [6, 9], d: '모두에게 사랑 {v}', go: x => x.loveAll(x.v) },
    thumb: { n: '엄지척', t: 'a', r: 1, c: 1, i: 'thumb', v: [8, 11], w: [1, 2], d: '사랑 {v}\n피버 +{w}', go: x => { x.love(x.v); x.fev(x.w); } },
    hot: { n: '따끈따끈', t: 'a', r: 1, c: 2, i: 'fire', v: [17, 23], d: '사랑 {v}', go: x => x.love(x.v) },
    rumor: { n: '입소문', t: 'a', r: 1, c: 1, i: 'talk', v: [4, 6], w: [2, 3], d: '사랑 {v}\n여운 {w}', go: x => { x.love(x.v); x.vib(x.w); } },
    bonus: { n: '덤', t: 'a', r: 1, c: 1, i: 'gift', v: [6, 9], d: '사랑 {v}\n1장 뽑는다', go: x => { x.love(x.v); x.draw(1); } },
    line: { n: '줄 서는 집', t: 'a', r: 1, c: 1, i: 'queue', v: [4, 5], d: '이번 턴에 낸 카드\n1장당 사랑 {v}', tot: (x) => x.v * (x.played + 1), go: x => x.love(x.v * x.played) },
    give: { n: '퍼주기', t: 'a', r: 1, c: 1, i: 'coins', v: [14, 19], d: '사랑 {v}\n돈 5를 잃는다', go: x => { x.love(x.v); x.lose(5); } },
    wrap: { n: '꼼꼼 포장', t: 's', r: 1, c: 1, i: 'box', w: [8, 11], d: '방어 {w}', go: x => x.blk(x.w) },
    smile: { n: '미소 연습', t: 's', r: 1, c: 1, i: 'smile', w: [5, 8], d: '방어 {w}\n1장 뽑는다', go: x => { x.blk(x.w); x.draw(1); } },
    hum: { n: '흥얼흥얼', t: 's', r: 1, c: 1, i: 'note', tg: 1, w: [4, 6], d: '여운 {w}', go: x => x.vib(x.w) },
    fuss: { n: '호들갑', t: 's', r: 1, c: 0, i: 'bolt', w: [2, 3], d: '피버 +{w}', go: x => x.fev(x.w) },
    listen: { n: '귀 기울이기', t: 's', r: 1, c: 1, i: 'ear', tg: 1, w: [6, 9], k: [4, 6], d: '방어 {w}\n그 손님의 이번 공격 −{k}', go: x => { x.blk(x.w); x.calm(x.k); } },
    wish: { n: '찜하기', t: 's', r: 1, c: 0, i: 'pin', tg: 1, w: [1, 2], d: '설렘 {w}', go: x => x.flu(x.w) },
    memo: { n: '메모 습관', t: 's', r: 1, c: 1, i: 'pen', k: [2, 3], d: '{k}장 뽑는다', go: x => x.draw(x.k) },
    sticker: { n: '스티커 세례', t: 's', r: 1, c: 1, i: 'star', k: [2, 3], d: '스티커 {k}장을\n손에 넣는다', go: x => x.add('stk', x.k) },
    sale: { n: '깜짝 세일', t: 's', r: 1, c: 0, i: 'tag', g: [10, 6], d: '돈 {g}을 쓰고\n에너지 +2', ok: x => x.gold >= x.g, go: x => { if (x.pay(x.g)) x.en(2); } },
    solid: { n: '굳히기', t: 's', r: 1, c: 2, i: 'brick', w: [16, 21], d: '방어 {w}', go: x => x.blk(x.w) },

    popup: { n: '팝업스토어', t: 'a', r: 2, c: 2, i: 'shop', all: 1, v: [9, 12], k: [2, 2], d: '모두에게\n사랑 {v}씩 {k}번', go: x => x.loveAll(x.v, x.k) },
    limit: { n: '한정판', t: 'a', r: 2, c: 1, i: 'gem', ex: 1, v: [24, 32], d: '사랑 {v}\n소멸', go: x => x.love(x.v) },
    last: { n: '마지막 한 장', t: 'a', r: 2, c: 0, i: 'one', v: [6, 8], d: '사랑 {v}\n손에 이것만 있으면 4배', tot: x => x.hand <= 1 ? x.v * 4 : x.v, go: x => x.love(x.hand === 0 ? x.v * 4 : x.v) },
    heart: { n: '정성', t: 'a', r: 2, c: 1, i: 'hands', w: [0, 6], d: ['방어만큼 사랑', '방어 {w}\n방어만큼 사랑'], tot: x => x.block + x.w, go: x => { if (x.w) x.blk(x.w); x.love(x.block); } },
    chorus: { n: '떼창', t: 'a', r: 2, c: 1, i: 'mic', k: [2, 3], d: '손님의 여운만큼 사랑\n{k}번', tot: x => x.f ? x.f.vib : 0, go: x => x.love(x.f.vib, x.k) },
    invest: { n: '통 큰 투자', t: 'a', r: 2, c: 1, i: 'bag', g: [10, 10], v: [32, 42], d: '돈 {g}을 쓰고\n사랑 {v}', ok: x => x.gold >= x.g, go: x => { if (x.pay(x.g)) x.love(x.v); } },
    simk: { n: '심쿵', t: 'a', r: 2, c: 2, i: 'pulse', ex: 1, v: [16, 22], d: '사랑 {v}. 이번엔\n아무것도 못 한다\n소멸', go: x => { x.love(x.v); x.stun(); } },
    flip: { n: '받아치기', t: 'a', r: 2, c: 1, i: 'swap', v: [10, 13], w: [10, 13], d: '사랑 {v}. 공격하려던\n손님이면 방어 {w}', go: x => { const a = x.atk(); x.love(x.v); if (a) x.blk(x.w); } },
    again: { n: '후기 이벤트', t: 'a', r: 2, c: 1, i: 'redo', v: [6, 8], w: [5, 6], d: '사랑 {v}. 낼 때마다\n이 전투 동안 +{w}', go: x => { x.love(x.v); x.card.t = (x.card.t || 0) + x.w; } },
    twice: { n: '1+1 행사', t: 's', r: 2, c: [1, 0], i: 'plus', d: '다음 카드가\n한 번 더 나간다', go: x => x.twice() },
    double: { n: '두 겹 포장', t: 's', r: 2, c: [2, 1], i: 'layers', d: '방어가 두 배가 된다', go: x => x.blk(x.block, true) },
    refrain: { n: '후렴구', t: 's', r: 2, c: [2, 1], i: 'loop', tg: 1, d: '손님의 여운이\n두 배가 된다', go: x => x.vib(x.f.vib, false, true) },
    sponsor: { n: '협찬', t: 's', r: 2, c: 0, i: 'hand', ex: 1, g: [12, 18], d: '돈 +{g}\n소멸', go: x => x.earn(x.g) },
    collab: { n: '콜라보', t: 's', r: 2, c: [1, 0], i: 'copy', d: '손에서 제일 비싼 카드를\n복사한다. 사본은 공짜', go: x => x.copyBest() },
    as: { n: '애프터서비스', t: 's', r: 2, c: 1, i: 'wrench', w: [10, 13], d: '방어 {w}\n다음 턴 에너지 +1', go: x => { x.blk(x.w); x.nextEn(1); } },
    tidy: { n: '정리 정돈', t: 's', r: 2, c: 0, i: 'broom', ex: 1, k: [2, 3], d: '{k}장 뽑는다. 손에 든\n짐을 모두 없앤다. 소멸', go: x => { x.draw(x.k); x.purge(); } },
    sign: { n: '간판 메뉴', t: 'p', r: 2, c: 1, i: 'sign', k: [3, 4], d: '인기 +{k}', go: x => x.pop(x.k) },
    song: { n: 'CM송', t: 'p', r: 2, c: 1, i: 'radio', k: [2, 3], d: '턴이 시작될 때\n모두에게 여운 {k}', go: x => x.pow('song', x.k) },
    rhythm: { n: '줄줄이', t: 'p', r: 2, c: 1, i: 'steps', w: [8, 11], d: '한 턴에 세 번째 카드를\n낼 때 방어 {w}', go: x => x.pow('rhythm', x.w) },
    mood: { n: '분위기 메이커', t: 'p', r: 2, c: [1, 0], i: 'party', d: '피버가 터지면\n1장 뽑고 에너지 +1', go: x => x.pow('mood', 1) },
    factory: { n: '스티커 공장', t: 'p', r: 2, c: 1, i: 'gear', k: [1, 2], d: '턴이 시작될 때\n스티커 {k}장을 얻는다', go: x => x.pow('factory', x.k) },

    bundle: { n: '묶음 판매', t: 'a', r: 3, c: -1, i: 'stack', v: [11, 15], d: '남은 에너지만큼\n사랑 {v}을 반복', go: x => x.love(x.v, x.x) },
    soldout: { n: '완판', t: 'a', r: 3, c: 2, i: 'check', v: [18, 24], w: [60, 50], d: '하트가 {w}% 넘게 찼으면\n바로 반한다\n아니면 사랑 {v}', go: x => { if (x.f.love / x.f.hp * 100 >= x.w) x.win(); else x.love(x.v); } },
    flex: { n: '플렉스', t: 'a', r: 3, c: 1, i: 'crown', ex: 1, k: [3, 4], d: '돈을 절반 쓰고\n쓴 돈의 {k}배만큼 사랑\n소멸', tot: x => Math.floor(x.gold / 2) * x.k, go: x => { const g = Math.floor(x.gold / 2); if (g > 0 && x.pay(g)) x.love(g * x.k); } },
    legend: { n: '레전드', t: 'a', r: 3, c: 3, i: 'trophy', v: [55, 72], d: '사랑 {v}', go: x => x.love(x.v) },
    hit: { n: '대박 메뉴', t: 'a', r: 3, c: 1, i: 'chef', v: [10, 13], w: [4, 6], d: '사랑 {v}. 이걸로 반하면\n영원히 +{w}', go: x => { const f = x.f; x.love(x.v); if (f && f.gone) x.grow(x.w); } },
    tour: { n: '월드 투어', t: 'a', r: 3, c: 3, i: 'globe', all: 1, v: [18, 24], k: [2, 2], w: [2, 3], d: '모두에게 사랑 {v}씩 {k}번\n피버 +{w}', go: x => { x.loveAll(x.v, x.k); x.fev(x.w); } },
    spark: { n: '영감', t: 's', r: 3, c: 0, i: 'bulb', ex: 1, k: [2, 3], d: '에너지 +2\n{k}장 뽑는다\n소멸', go: x => { x.en(2); x.draw(x.k); } },
    encore: { n: '앙코르', t: 's', r: 3, c: [1, 0], i: 'replay', d: '방금 낸 카드를\n한 번 더 낸다', ok: x => !!x.lastCard, go: x => x.encore() },
    rainbow: { n: '무지개 포장', t: 's', r: 3, c: [1, 0], i: 'rainbow', ex: 1, d: '손에 든 카드를 이 전투\n동안 모두 강화한다. 소멸', go: x => x.upHand() },
    rise: { n: '전설의 시작', t: 'p', r: 3, c: 2, i: 'rocket', k: [2, 3], d: '턴이 시작될 때\n인기 +{k}', go: x => x.pow('rise', x.k) },
    club: { n: '팬클럽', t: 'p', r: 3, c: 2, i: 'flag', v: [3, 4], raw: 1, d: '카드를 낼 때마다\n아무 손님에게 사랑 {v}', go: x => x.pow('club', x.v) },
    ftime: { n: '피버 타임', t: 'p', r: 3, c: [2, 1], i: 'disco', d: '피버가 한 칸\n빨리 온다', go: x => x.pow('ftime', 1) },
    wall: { n: '철벽', t: 'p', r: 3, c: [2, 1], i: 'castle', d: '방어가 턴이 지나도\n사라지지 않는다', go: x => x.pow('wall', 1) },
    earworm: { n: '입에 붙는 노래', t: 'p', r: 3, c: 2, i: 'vinyl', k: [3, 4], d: '여운이 있는 손님은\n턴 끝마다 여운 +{k}', go: x => x.pow('earworm', x.k) },

    stk: { n: '스티커', t: 'a', r: 9, c: 0, i: 'star', ex: 1, v: [3, 5], w: [1, 2], d: '사랑 {v}\n여운 {w}\n소멸', go: x => { x.love(x.v); x.vib(x.w); } },
    zz: { n: '졸음', t: 'j', r: 9, c: -2, i: 'zzz', eth: 1, d: '낼 수 없다\n턴이 끝나면 사라진다' },
    bad: { n: '악플', t: 'j', r: 9, c: -2, i: 'skull', d: '낼 수 없다. 손에 있으면\n턴 끝에 멘탈 −2' },
    rcp: { n: '영수증 뭉치', t: 'j', r: 9, c: 1, i: 'receipt', ex: 1, d: '아무 일도 없다\n소멸', go: () => { } }
  };

  /* 보물 r: 0 첫 제품 1 흔함 2 드묾 3 귀함 4 보스 */
  DK.RELICS = {
    tee: { n: '티셔츠', r: 0, i: 'tee', d: '전투를 시작할 때 인기 +2' },
    candle: { n: '향초', r: 0, i: 'candle', d: '전투를 시작할 때 모두에게 여운 4' },
    bowl: { n: '그릇', r: 0, i: 'bowl', d: '전투 첫 턴에 방어 10' },
    cam: { n: '카메라', r: 0, i: 'camera', d: '전투마다 첫 카드가 피버로 나간다' },
    pillow: { n: '베개', r: 0, i: 'pillow', d: '턴을 끝낼 때 남은 에너지 1마다 방어 5' },
    serum: { n: '세럼', r: 0, i: 'drop', d: '전투가 끝날 때마다 멘탈 5 회복' },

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
    tape: { n: '양면테이프', r: 2, i: 'tape', d: '여운을 줄 때마다 1 더' },
    pcrown: { n: '종이 왕관', r: 2, i: 'crown', d: '큰손과 보스에게 사랑 +20%' },
    note: { n: '단골 수첩', r: 2, i: 'pen', d: '쉴 때 회복과 강화를 둘 다 한다' },
    rcpt: { n: '영수증 다발', r: 2, i: 'receipt', d: '돈을 쓰거나 잃을 때마다 방어 6' },
    toy: { n: '태엽 인형', r: 2, i: 'gear', d: '공짜 카드를 낼 때마다 아무 손님에게 사랑 3' },
    yarn: { n: '털실 뭉치', r: 2, i: 'yarn', d: '턴이 시작될 때 남아 있던 방어만큼 아무 손님에게 사랑' },
    drum: { n: '탬버린', r: 2, i: 'party', d: '한 턴에 카드를 6장 내면 모두에게 사랑 14' },

    shoe: { n: '유리 구두', r: 3, i: 'shoe', d: '피버로 나가는 카드는 공짜다' },
    balloon: { n: '하트 풍선', r: 3, i: 'balloon', d: '넘친 사랑이 모두에게 번진다' },
    pencil: { n: '연필깎이', r: 3, i: 'pencil', d: '전투를 시작할 때 손에 든 카드 2장을 강화한다' },
    echo: { n: '메아리 상자', r: 3, i: 'box', d: '전투마다 처음 내는 간판이 한 번 더 나간다' },
    spring: { n: '용수철 신발', r: 3, i: 'spring', d: '손이 비면 2장 뽑는다. 턴마다 한 번' },
    magnet: { n: '자석', r: 3, i: 'magnet', d: '설렘이 두 배가 아니라 세 배가 된다' },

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
    chameleon: { n: '유행 타는 카멜레온', hp: [100, 106], tr: 'trend', trn: '변덕', trd: '같은 종류 카드를 연달아 내면 사랑이 절반', mv: cyc([A(12)], [A(7, 2)], [blk(14), str(2)]) },
    hyena: { n: '세일 하이에나', hp: [36, 40], tr: 'bargain', trn: '할인', trd: '내 방어가 없으면 공격 +4', mv: (f) => f.t % 3 === (f.ix % 3) ? [blk(8)] : [A(7)] },
    mole: { n: '잠수 타는 두더지', hp: [80, 86], tr: 'dive', trn: '잠수', trd: '두 턴에 한 번 땅속에 숨는다. 숨으면 사랑이 닿지 않는다', mv: (f) => f.t % 2 ? [A(17)] : [{ dive: 1 }] },
    parrot: { n: '따라쟁이 앵무새', hp: [94, 100], tr: 'mimic', trn: '따라 하기', trd: '이번 턴에 한 번에 준 가장 큰 사랑만큼 공격한다 (최대 24)', mv: () => [{ mimic: 1 }] },
    hedgehog: { n: '까칠한 고슴도치', hp: [74, 80], tr: 'thorn', trn: '가시', trd: '매력 카드가 닿을 때마다 멘탈 −2 (방어로 막을 수 있다)', mv: cyc([A(11)], [blk(10), A(6)], [A(13)]) },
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
    tiger: { n: '수집가 호랑이', big: 1, hp: [290, 300], tr: 'collect', trn: '수집', trd: '내가 간판을 낼 때마다 심술 +3', mv: cyc([A(22)], [A(8, 3)], [blk(24), str(2)], [A(30)]) },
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
