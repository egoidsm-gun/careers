/* 브랜드 빌딩 — 규칙(화면 없음). 전투에서 일어난 일은 b.ev에 차례로 쌓이고 ui.js가 꺼내서 그린다.
   밸런스 숫자는 data.js(카드·손님)와 여기 K 한 곳. 바꾸면 봇으로 다시 잰다(~/CEO/tools/phone/brand-building/). */
(function (root) {
  'use strict';
  const DK = root.DK = root.DK || {}, { CARDS, RELICS, FOES, ENC, DECKS, CHARS } = DK;
  const K = DK.K = {
    HP: 80, EN: 3, DRAW: 5, HAND: 10, FEVER: 5, TIP: 25,        // 멘탈 · 에너지 · 뽑는 장수 · 손패 한도 · 피버 칸 · 팁 상한
    ROWS: 9,                                                      // 막 하나 = 8층 + 보스
    HPX: [1.05, 1.18, 1.3], ATX: [1.05, 1.12, 1.2],                            // 막별 하트·공격 배수
    GOLD: { n: [13, 20], e: [30, 40], b: [65, 80] }, REST: .3, PRICE: { 1: 48, 2: 72, 3: 140 }, RPRICE: { 1: 130, 2: 170, 3: 230 }, CUT: 65,
    ODDS: { n: [.62, .32, .06], e: [.42, .43, .15], b: [0, 0, 1] }, OWN: .7                              // 고르는 카드가 내 덱(영역) 것일 확률. 나머지는 공용
  };
  const mul = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const RND = DK.rng = (seed) => { const f = mul(seed); f.i = (a, b) => a + Math.floor(f() * (b - a + 1)); f.pick = l => l[Math.floor(f() * l.length)]; f.mix = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; }; return f; };
  const at = (v, u) => Array.isArray(v) ? v[u ? 1 : 0] : v;
  const has = (R, id) => R.rel.includes(id); DK.has = has;

  /* ---------- 카드 한 장의 지금 값 ---------- */
  DK.val = (c) => { const d = CARDS[c.id], u = c.up || c.tu; return { v: (at(d.v, u) || 0) + (c.b || 0) + (c.t || 0), w: at(d.w, u) || 0, k: at(d.k, u) == null ? 1 : at(d.k, u), g: at(d.g, u) || 0, c: at(d.c, u) }; };
  DK.nm = (c) => CARDS[c.id].n + (c.up || c.tu ? '+' : '');

  /* ---------- 한 판 ---------- */
  DK.newRun = (o) => {
    const ch = CHARS[o.ch] ? o.ch : 'gran', dk = DECKS[o.dk] ? o.dk : 'be', C = CHARS[ch];
    const R = { v: 2, seed: o.seed >>> 0 || 1, name: o.name || '', ch, dk, act: 0, row: -1, col: 0, hp: C.hp, mhp: C.hp, gold: C.gold, deck: [], rel: [], cnt: {}, uid: 1, cut: 0, pity: 0, seenE: [], seenB: [], won: 0, st: { turns: 0, big: 0, fever: 0, love: 0, cards: 0 }, over: 0 };
    DECKS[dk].start.forEach(id => DK.addCard(R, id));
    DK.genMap(R); return R;
  };
  DK.addCard = (R, id, up) => { const c = { u: R.uid++, id }; if (up) c.up = 1; R.deck.push(c); return c; };
  DK.addRelic = (R, id) => { if (has(R, id)) return; R.rel.push(id); if (id === 'vita') { R.mhp += 10; R.hp += 10; } };
  DK.floor = R => R.act * K.ROWS + R.row + 1;                     // 몇 층까지 올렸나(1~24)
  DK.rank = (f) => { if (f >= K.ROWS * 3) return 1; const n = Math.pow(8214530, 1 - f / (K.ROWS * 3)); return Math.max(2, Math.round(n * (1 + .09 * Math.sin(f * 7.3)))); };
  const rr = (R, tag) => RND((R.seed ^ Math.imul(R.act * 64 + R.row + 2, 0x9E3779B1) ^ Math.imul(tag, 0x85EBCA6B)) >>> 0); DK.rr = rr;

  /* 길 — 빌딩 단면. 한 층에 방 두셋, 계단으로 이어진다 */
  DK.genMap = (R) => {
    const r = RND((R.seed + 977 * (R.act + 1)) >>> 0), rows = [], L = K.ROWS - 1, W = 4;
    for (let y = 0; y < L; y++) rows.push(Array(W).fill(null));
    const node = (y, x) => rows[y][x] || (rows[y][x] = { y, x, to: [] });
    let starts = r.mix([0, 1, 2, 3]).slice(0, 3); starts.push(r.pick(starts));
    starts.forEach(s => { let x = s; for (let y = 0; y < L; y++) { const n = node(y, x); if (y === L - 1) break; const opt = [x - 1, x, x + 1].filter(q => q >= 0 && q < W && !(q !== x && rows[y][q] && rows[y][q].to.includes(x))); const q = r.pick(opt); if (!n.to.includes(q)) n.to.push(q); node(y + 1, q); x = q; } });
    for (let y = 0; y < L; y++) for (let x = 0; x < W; x++) {
      const n = rows[y][x]; if (!n) continue; n.to.sort();
      if (y === 0) n.k = 'n'; else if (y === 4) n.k = 't'; else if (y === L - 1) n.k = 'r';
      else { const z = r(); n.k = y === 1 ? (z < .68 ? 'n' : z < .9 ? '?' : 's') : z < .50 ? 'n' : z < .70 ? '?' : z < .82 || y === 2 ? 's' : 'e'; }
    }
    for (let y = 2; y < L - 1; y++) if (y !== 4) for (let x = 0; x < W; x++) { const n = rows[y][x]; if (!n) continue; const from = rows[y - 1].filter(p => p && p.to.includes(x)); if ((n.k === 's' || n.k === 'e') && from.some(p => p.k === n.k)) n.k = 'n'; }   // 가게·큰손이 연달아 나오지 않게
    if (!rows.slice(5, 7).some(l => l.some(n => n && n.k === 'e'))) r.pick(rows[5].filter(Boolean)).k = 'e';
    if (!rows.slice(1, 7).some(l => l.some(n => n && n.k === 's'))) r.pick(rows[3].filter(Boolean)).k = 's';
    R.map = rows; R.row = -1; R.bossId = ENC[R.act].b.indexOf(r.pick(ENC[R.act].b));
  };
  DK.next = (R) => { const L = K.ROWS - 1; if (R.row < 0) return R.map[0].filter(Boolean); if (R.row === L - 1) return [{ y: L, x: 1.5, k: 'b', to: [] }]; if (R.row >= L) return []; return R.map[R.row][R.col].to.map(x => R.map[R.row + 1][x]); };
  DK.go = (R, n) => { R.row = n.y; R.col = n.x; R.kind = n.k; };
  DK.nextAct = (R) => { R.act++; R.row = -1; R.col = 0; R.hp = Math.min(R.mhp, R.hp + Math.round((R.mhp - R.hp) * .6)); if (R.act < 3) DK.genMap(R); };
  DK.enc = (R, k) => {                                             // 이 방의 손님들
    const E = ENC[R.act]; if (k === 'b') return E.b[R.bossId]; if (R.act === 0 && R.row === 0) return E.first[0];
    const pool = k === 'e' ? E.e : E.n, r = rr(R, 11); let c = pool.filter((_, i) => !R.seenB.includes(R.act + k + i)); if (!c.length) { R.seenB = R.seenB.filter(s => !s.startsWith(R.act + k)); c = pool; }
    if (R.act === 0 && k === 'n' && R.row <= 1) { const easy = c.filter(l => l[0] !== 'pig' && l[0] !== 'panda'); if (easy.length) c = easy; }
    const p = r.pick(c); R.seenB.push(R.act + k + pool.indexOf(p)); return p;
  };

  /* ---------- 보상 ---------- */
  const IDS = Object.keys(CARDS), pools = {}; DK.pool = (dk, q) => pools[dk + q] || (pools[dk + q] = { own: IDS.filter(i => CARDS[i].dk === dk && CARDS[i].r === q), com: IDS.filter(i => !CARDS[i].dk && CARDS[i].r === q) });
  DK.offer = (R, n, kind, r, only) => {
    const odds = K.ODDS[kind] || K.ODDS.n, out = [];
    let guard = 0; while (out.length < n && guard++ < 200) {
      let z = r(), q = only || (z < odds[2] + (kind === 'b' ? 0 : R.pity) ? 3 : z < odds[2] + R.pity + odds[1] ? 2 : 1);
      if (kind !== 'b' && !only) { if (q === 3) R.pity = 0; else R.pity += .006; }
      const P = DK.pool(R.dk, q), id = r.pick(r() < K.OWN ? P.own : P.com); if (out.some(c => c.id === id)) continue;
      const up = !only && r() < [0, .12, .28][R.act]; out.push(up ? { id, up: 1 } : { id });
    } return out;
  };
  const fits = (R, z) => (!z.dk || z.dk === R.dk) && (!z.dks || z.dks.includes(R.dk) || z.ch === R.ch);   // 덱을 타는 보물은 그 덱일 때만
  DK.relicDrop = (R, r, kind) => {
    const pool = q => Object.keys(RELICS).filter(id => RELICS[id].r === q && !has(R, id) && fits(R, RELICS[id])); if (kind === 'boss') return r.mix(pool(4)).slice(0, 3);
    let z = r(), q = z < .52 ? 1 : z < .85 ? 2 : 3; for (const t of [q, 1, 2, 3]) { const p = pool(t); if (p.length) return r.pick(p); } return null;
  };
  DK.reward = (R, k, b) => {                                       // 전투가 끝난 뒤
    const r = rr(R, 23), G = K.GOLD[k] || K.GOLD.n, o = { gold: r.i(G[0], G[1]) + R.act * 4, tip: b ? b.tip : 0, cards: [], relics: [] };
    if (has(R, 'pig')) o.gold += 12; if (has(R, 'serum')) R.hp = Math.min(R.mhp, R.hp + 5);
    o.cards = DK.offer(R, has(R, 'bag') ? 2 : 3, k, r); if (k === 'e') { const q = DK.relicDrop(R, r); if (q) o.relics.push(q); } if (k === 'b' && R.act < 2) o.choose = DK.relicDrop(R, r, 'boss');
    R.gold += o.gold; R.won++; return o;
  };
  DK.shop = (R) => {
    const r = rr(R, 37), x = has(R, 'table') ? 1.2 : 1, pr = n => Math.round(n * x * (.92 + r() * .16));
    const cs = [...DK.offer(R, 3, 'n', r), ...DK.offer(R, 2, 'e', r)].filter((c, i, l) => l.findIndex(q => q.id === c.id) === i).map(c => ({ c, p: pr(K.PRICE[CARDS[c.id].r] + (c.up ? 20 : 0)) })), rs = [];
    for (let i = 0, g = 0; i < 3 && g < 20; g++) { const id = DK.relicDrop(R, r); if (id && !rs.some(q => q.id === id)) { rs.push({ id, p: pr(K.RPRICE[RELICS[id].r]) }); i++; } }
    return { cs, rs, cut: Math.round((K.CUT + R.cut * 25) * x) };
  };
  DK.rest = R => { if (has(R, 'night')) return 0; const n = Math.min(R.mhp - R.hp, Math.round(R.mhp * K.REST)); R.hp += n; return n; };
  DK.canUp = c => !c.up && CARDS[c.id].t !== 'j';
  DK.event = (R) => { const r = rr(R, 41); let c = DK.EVENTS.filter(e => !R.seenE.includes(e.id)); if (!c.length) { R.seenE = []; c = DK.EVENTS; } const e = r.pick(c); R.seenE.push(e.id); return e; };

  /* ================= 전투 ================= */
  class Battle {
    constructor(R, ids, kind, seed) {
      Object.assign(this, { R, kind, ev: [], turn: 0, en: 0, blk: 0, pop: 0, fever: 0, ready: false, pw: {}, hand: [], disc: [], exh: [], over: 0, tip: 0, played: 0, total: 0, nEn: 0, twiceN: 0, last: null, lastT: '', big: 0, popT: 0, nBlk: 0, nDr: 0, sk: 0, retn: [], stkT: 0, stkB: 0, hotNow: false, uid: 100000, base: K.EN + ['bag', 'night'].filter(i => has(R, i)).length });
      this.r = RND(seed == null ? (R.seed ^ Math.imul(R.act * 64 + R.row + 5, 0xC2B2AE35)) >>> 0 : seed);
      this.foes = ids.map((id, ix) => { const d = FOES[id], hp = Math.round(this.r.i(d.hp[0], d.hp[1]) * K.HPX[R.act]); return { id, ix, d, tr: d.tr, hp, love: 0, blk: 0, str: 0, vib: 0, flu: 0, res: 0, calm: 0, stun: 0, t: 0, phase: 0, stolen: 0, tl: 0, gone: 0, dive: 0 }; });
      if (has(R, 'ribbon')) this.foes.forEach(f => f.str++);
      this.draw_ = this.r.mix(R.deck.map(c => Object.assign({}, c)));
    }
    say(e, o) { this.ev.push(Object.assign({ e }, o)); }
    take() { const l = this.ev; this.ev = []; return l; }
    alive() { return this.foes.filter(f => !f.gone); }
    fmax() { return Math.max(3, K.FEVER - (this.pw.fireb || 0)); }

    start() {
      const R = this.R, H = i => has(R, i);
      if (H('tee')) this.addPop(1, 'tee'); if (H('ribbon')) this.addPop(4, 'ribbon'); if (H('candle')) this.alive().forEach(f => this.vib(f, 3)); if (H('cam')) this.addFever(9);
      this.begin(true); if (H('glue')) { this.make('stk', 2); this.say('relic', { id: 'glue' }); }
      if (H('pencil')) this.r.mix(this.hand.filter(c => DK.canUp(c) && !c.tu)).slice(0, 2).forEach(c => { c.tu = 1; });
    }
    begin(first) {                                                 // 내 턴
      const R = this.R, H = i => has(R, i); this.turn++; R.st.turns++; if (this.sk > 0) this.sk--;
      const keep = this.blk; if (!first && H('yarn') && keep > 0) this.rand(keep, 'yarn'); if (this.over) return;
      if (!this.pw.cozy) this.blk = 0; Object.assign(this, { played: 0, en: this.base + this.nEn, nEn: 0, big: 0, earU: 0, springU: 0, popT: 0, stkT: 0 }); this.say('turn', { n: this.turn });
      if (H('glass') && this.turn % 3 === 0) { this.en++; this.say('relic', { id: 'glass' }); } if (first && H('bowl')) this.block(10, 'bowl'); if (this.nBlk) { const n = this.nBlk; this.nBlk = 0; this.block(n); } if (this.over) return;
      this.foes.forEach(f => { if (f.gone) return; f.t++; f.calm = 0; f.tl = 0; f.doubt = 0; f.proud = 0; f.mv = f.d.mv(f, this, this.r); if (f.tr === 'chic') { f.blk += 15; this.say('fblk', { f: f.ix, n: 15 }); } });
      if (this.land() && this.pw.close && !this.over) { this.en += this.pw.close; this.say('en', { n: this.pw.close }); } if (this.over) return;   // 예약이 들어온다
      if (this.pw.week) this.addPop(this.pw.week); if (this.pw.reed) this.alive().forEach(f => this.vib(f, this.pw.reed));
      if (this.retn.length) { this.hand.push(...this.retn); this.retn = []; } const more = this.nDr; this.nDr = 0;
      this.draw(K.DRAW + (first && H('cards') ? 2 : 0) + (H('table') ? 2 : 0) + (this.pw.buffet || 0) + more); if (this.pw.factory) this.make('stk', this.pw.factory);
      this.hand.forEach(c => { c.lock = 0; }); if (this.alive().some(f => f.tr === 'pinch')) { const l = this.hand.filter(c => CARDS[c.id].t !== 'j'); if (l.length) { const c = this.r.pick(l); c.lock = 1; this.say('lock', { u: c.u }); } }
      this.say('hand');
    }
    draw(n) {
      const got = []; for (let i = 0; i < n && this.hand.length < K.HAND; i++) { if (!this.draw_.length) { if (!this.disc.length) break; this.draw_ = this.r.mix(this.disc); this.disc = []; this.say('shuffle'); } const c = this.draw_.pop(); this.hand.push(c); got.push(c.u); }
      if (got.length) this.say('draw', { u: got }); return got.length;
    }
    make(id, n, o) { for (let i = 0; i < n && this.hand.length < K.HAND; i++) this.hand.push(Object.assign({ u: this.uid++, id }, o)); this.say('hand'); }
    junk(id, n) { for (let i = 0; i < n; i++) this.draw_.splice(this.r.i(0, this.draw_.length), 0, { u: this.uid++, id }); this.say('junk', { id, n }); }
    addPop(n, rel) { if (n > 0 && has(this.R, 'ruler')) n++; this.pop += n; this.say('st', { f: -1, k: 'pop', n }); if (rel) this.say('relic', { id: rel }); }
    popNow() { return this.pop + this.popT + (has(this.R, 'sock') && this.R.hp * 2 < this.R.mhp ? 3 : 0); }
    block(n, rel) { if (n <= 0) return; this.blk += n; this.say('blk', { n }); if (rel) this.say('relic', { id: rel }); if (this.pw.hearth && !this.over) this.rand(this.pw.hearth); }
    heal(n) { const m = Math.min(n, this.R.mhp - this.R.hp); this.R.hp += m; this.say('heal', { n: m }); }
    flu(f, n) { if (!f || f.gone) return; f.flu += n; this.say('st', { f: f.ix, k: 'flu', n }); }
    dump() { const n = this.hand.length; this.disc.push(...this.hand); this.hand = []; this.say('discard'); return n; }
    /* 예약 — 다음 내 턴이 시작될 때 한꺼번에 들어간다. 인기·설렘은 그때 붙는다 */
    book(f, n) { if (!f || f.gone || n <= 0) return; if (has(this.R, 'timer')) n += 4; f.res += n; this.say('st', { f: f.ix, k: 'res', n }); }
    land() { let k = 0; this.foes.slice().forEach(f => { if (f.gone || f.dive || !f.res || this.over) return; const n = f.res; f.res = 0; k = 1; this.give(f, n, { bk: 1 }); }); return k; }
    vib(f, n, pure) { if (!f || f.gone || n <= 0) return; if (!pure && has(this.R, 'tape')) n++; f.vib += n; this.say('st', { f: f.ix, k: 'vib', n }); }
    rand(n, rel) { const l = this.alive().filter(f => !f.dive); if (rel) this.say('relic', { id: rel }); if (l.length) this.give(this.r.pick(l), n, { raw: 1 }); }
    pay(n, loss) { n = Math.min(n, this.R.gold); if (!loss && n <= 0) return false; this.R.gold -= n; if (n > 0) { this.say('gold', { n: -n }); if (has(this.R, 'rcpt')) this.block(6, 'rcpt'); } return true; }
    earn(n) { this.R.gold += n; this.say('gold', { n }); }

    /* 미리보기에도 쓰는 계산: 이 손님에게 n을 주면 실제로 얼마가 되나 */
    calc(f, n, o) {
      o = o || {}; const R = this.R; if (!o.raw) n += this.popNow(); if (o.all && has(R, 'mega')) n += 3; if (!f) return Math.max(0, Math.floor(n));
      if (has(R, 'loupe') && f.love > f.hp / 2) n *= 1.3; if (has(R, 'pcrown') && (f.d.big || f.d.boss)) n *= 1.2;
      if (!o.raw && f.flu > 0) n *= has(R, 'magnet') ? 3 : 2; if (o.card && f.tr === 'trend' && o.same) n /= 2;
      n = Math.max(0, Math.floor(n)); if (o.card && f.tr === 'doubt' && !f.doubt) n = Math.min(1, n); if (f.tr === 'slow') n = Math.min(26, n); return n;
    }
    give(f, base, o) {
      o = o || {}; if (!f || f.gone || this.over) return; if (f.dive) { this.say('miss', { f: f.ix }); return; }
      let n = this.calc(f, base, o); if (!o.raw && f.flu > 0) f.flu--; if (o.card) f.doubt = 1;
      if (f.blk > 0 && !o.dot) { const a = Math.min(f.blk, n); f.blk -= a; n -= a; this.say('guard', { f: f.ix, n: a, left: f.blk }); }
      if (n > 0) {
        f.love += n; f.tl += n; this.big = Math.max(this.big, n); this.R.st.love += n; this.R.st.big = Math.max(this.R.st.big, n);
        this.say('love', { f: f.ix, n, v: Math.min(f.love, f.hp), dot: o.dot, spill: o.spill });
        if (f.tr === 'proud' && f.tl > 70 && !f.proud) { f.proud = 1; f.blk += 20; this.say('trait', { f: f.ix }); this.say('fblk', { f: f.ix, n: 20 }); }
      }
      if (o.card && f.tr === 'thorn') this.hurt(2, f, 1); if (f.love >= f.hp && !f.gone) this.charm(f);
    }
    charm(f) {
      const over = f.love - f.hp; f.love = f.hp;
      if (f.d.ph && f.phase < f.d.ph - 1) { f.phase++; f.hp = Math.round(f.hp * 1.15); f.love = Math.min(over, Math.round(f.hp * .25)); f.t = 0; f.blk = 0; f.vib = Math.floor(f.vib / 2); f.stun = 1; this.say('phase', { f: f.ix, p: f.phase, hp: f.hp, v: f.love }); return; }
      f.gone = 1; const rest = this.alive(); let tip = 0;
      if (!rest.length) { tip = Math.min(K.TIP, Math.ceil(over / 2)) * (has(this.R, 'coin') ? 2 : 1); }
      this.say('charm', { f: f.ix, over, tip }); if (f.stolen) { this.earn(f.stolen); f.stolen = 0; }
      if (f.tr === 'baby') rest.forEach(q => { q.stun = 1; q.str = 0; this.say('st', { f: q.ix, k: 'stun', n: 1 }); }); if (f.tr === 'group') rest.forEach(q => { q.str += 2; this.say('st', { f: q.ix, k: 'str', n: 2 }); });
      if (f.tr === 'twin' && rest.length) f.back = 3; if (this.pw.trail && f.vib > 0) rest.forEach(q => this.vib(q, f.vib, 1));
      if (!rest.length) { this.tip += tip; if (tip) this.earn(tip); this.finish(1); return; }
      if (over > 0) { const to = has(this.R, 'balloon') ? rest : [rest.slice().sort((a, b) => Math.abs(a.ix - f.ix) - Math.abs(b.ix - f.ix) || b.ix - a.ix)[0]]; to.forEach(q => { this.say('spill', { a: f.ix, b: q.ix, n: over }); this.give(q, over, { raw: 1, spill: 1 }); }); }
    }
    finish(w) { if (this.over) return; this.over = w ? 1 : -1; this.say(w ? 'win' : 'lose'); }
    hurt(n, f, thorn) {
      if (this.over) return 0; const R = this.R; if (!thorn && has(R, 'ear') && !this.earU) { this.earU = 1; n -= 4; } n = Math.max(0, n); const b = Math.min(this.blk, n); this.blk -= b; n -= b; R.hp -= n;
      this.say('hurt', { n, b, f: f ? f.ix : -1, thorn }); if (R.hp <= 0) { R.hp = 0; this.finish(0); } else if (f && !thorn && this.pw.bell && !f.gone) this.give(f, this.pw.bell, { raw: 1 }); return n;
    }

    /* ---------- 카드 내기 ---------- */
    cost(c) { const d = CARDS[c.id]; if (d.c === -2) return -2; if (c.free || (this.ready && has(this.R, 'shoe')) || (this.pw.ai && this.played === 0)) return d.c === -1 ? -1 : 0; return DK.val(c).c; }
    ctx(c, f, prev) {
      const b = this, d = CARDS[c.id], x = DK.val(c), o = { card: 1, same: prev === d.t };
      const tg = () => (f && !f.gone && !f.dive) ? f : (f = b.alive().find(q => !q.dive) || b.alive()[0]);
      Object.assign(x, {
        card: c, get f() { return tg() || f; }, get block() { return b.blk; }, get gold() { return b.R.gold; }, get hand() { return b.hand.length; }, get played() { return b.played; }, get lastCard() { return b.last; }, x: this.xEn || 0, hot: this.hotNow,
        get foesN() { return b.alive().length; }, get vibSum() { return b.alive().reduce((a, q) => a + q.vib, 0); }, get stkHand() { return b.hand.filter(q => q.id === 'stk').length; }, get stkT() { return b.stkT; }, get stkB() { return b.stkB; }, get glit() { return b.pw.glit || 0; }, ri: (p, q) => b.r.i(p, q),
        love: (n, t) => { for (let i = 0; i < (t == null ? 1 : t) && !b.over; i++) b.give(tg(), n, o); },
        loveAll: (n, t) => { for (let i = 0; i < (t || 1) && !b.over; i++) b.alive().forEach(q => b.give(q, n, { card: 1, all: 1, same: o.same })); },
        blk: (n) => b.block(n), draw: n => b.draw(n), en: n => { b.en += n; b.say('en', { n }); }, nextEn: n => { b.nEn += n; b.say('st', { f: -1, k: 'nEn', n }); },
        vib: (n, _, pure) => { const q = tg(); if (q && !q.dive) b.vib(q, n, pure); }, flu: n => b.flu(tg(), n), fluAll: n => b.alive().forEach(q => b.flu(q, n)), vibAll: n => b.alive().forEach(q => { if (!q.dive) b.vib(q, n); }), pulse: k => { const q = tg(); for (let i = 0; i < k && q && !q.gone && !q.dive && q.vib > 0 && !b.over; i++) b.give(q, q.vib, { raw: 1, dot: 1 }); },
        book: n => b.book(tg(), n), bookAll: n => b.alive().forEach(q => b.book(q, n)), book2: () => { const q = tg(); if (q && q.res) { const n = q.res; q.res += n; b.say('st', { f: q.ix, k: 'res', n }); } }, bookNow: () => b.land(), strip: () => { const q = tg(); if (q && q.blk > 0) { q.blk = 0; b.say('strip', { f: q.ix }); } },
        popT: n => { if (has(b.R, 'ruler')) n++; b.popT += n; b.say('st', { f: -1, k: 'pop', n }); }, pop2: () => { if (b.pop > 0) { const n = b.pop; b.pop += n; b.say('st', { f: -1, k: 'pop', n }); } }, nextBlk: n => { b.nBlk += n; b.say('st', { f: -1, k: 'nBlk', n }); }, nextDraw: n => { b.nDr += n; b.say('st', { f: -1, k: 'nDr', n }); }, heal: n => b.heal(n), self: n => { n = Math.min(n, b.R.hp - 1); if (n > 0) { b.R.hp -= n; b.say('hurt', { n, b: 0, f: -1, bad: 1 }); } }, spend: () => { const n = b.blk; b.blk = 0; b.say('unblk'); return n; },
        drawTo: n => b.draw(Math.max(0, n - b.hand.length)), dump: () => b.dump(), junk: (id, n) => b.junk(id, n), fromDisc: n => { b.r.mix(b.disc); while (n-- > 0 && b.disc.length && b.hand.length < K.HAND) b.hand.push(b.disc.pop()); b.say('hand'); }, boost: n => { b.hand.forEach(q => { if (CARDS[q.id].t === 'a') q.t = (q.t || 0) + n; }); b.say('hand'); }, gacha: () => { const l = [1, 2, 3].reduce((a, q) => { const P = DK.pool(b.R.dk, q); return a.concat(P.own, P.com); }, []).filter(i => i !== c.id); b.make(b.r.pick(l), 1, { free: 1, tmp: 1 }); }, calm: n => { const q = tg(); if (q) { q.calm += n; b.say('st', { f: q.ix, k: 'calm', n }); } }, stun: () => { if (f && !f.gone) { f.stun = 1; b.say('st', { f: f.ix, k: 'stun', n: 1 }); } },
        atk: () => { const q = tg(); return !!q && !q.stun && q.mv.some(m => m.atk || m.mimic); }, pop: n => b.addPop(n), fev: n => b.addFever(n), pow: (k, n) => { b.pw[k] = (b.pw[k] || 0) + n; b.say('pow', { k }); if (k === 'fireb') b.addFever(0); },
        pay: n => b.pay(n), lose: n => b.pay(n, 1), earn: n => b.earn(n), add: (id, n, up) => b.make(id, n, up ? { up: 1 } : {}), twice: () => { b.twiceN++; b.say('st', { f: -1, k: 'twice', n: 1 }); }, win: () => { const q = tg(); if (q && !q.dive) { const n = q.hp - q.love; q.blk = 0; q.love = q.hp; b.say('love', { f: q.ix, n, v: q.hp }); b.charm(q); } },
        copyBest: () => { const l = b.hand.filter(q => CARDS[q.id].t !== 'j'); if (!l.length) return; const s = l.slice().sort((p, q) => Math.max(DK.val(q).c, 0) - Math.max(DK.val(p).c, 0))[0]; b.make(s.id, 1, { up: s.up, tu: s.tu, b: s.b, t: s.t, free: 1, tmp: 1 }); }, purge: () => { b.hand = b.hand.filter(q => CARDS[q.id].t !== 'j'); b.say('hand'); }, upHand: n => { b.r.mix(b.hand.filter(q => DK.canUp(q) && !q.tu)).slice(0, n).forEach(q => { q.tu = 1; }); b.say('hand'); },
        encore: () => { if (b.last) { const l = b.last; CARDS[l.id].go(b.ctx(l, f, '')); } }, grow: n => { const q = b.R.deck.find(z => z.u === c.u); if (q) q.b = (q.b || 0) + n; c.b = (c.b || 0) + n; b.say('grow', { u: c.u, n }); }
      }); return x;
    }
    can(c) { if (this.over || !c || c.lock) return false; const d = CARDS[c.id], k = this.cost(c); if (k === -2) return false; if (k > this.en) return false; if (d.ok && !d.ok(this.ctx(c, null, ''))) return false; return true; }
    needs(c) { const d = CARDS[c.id]; return (d.t === 'a' && !d.all) || !!d.tg; }
    addFever(n) { if (this.ready) return; this.fever = Math.min(this.fmax(), this.fever + n); if (this.fever >= this.fmax()) { this.ready = true; } this.say('fever', { v: this.fever, ready: this.ready }); }
    play(i, ix) {
      const c = this.hand[i]; if (!this.can(c)) return false; const R = this.R, H = q => has(R, q), d = CARDS[c.id], k = this.cost(c), f = this.foes[ix], prev = this.lastT;
      this.xEn = 0; if (k === -1) { this.xEn = this.en; this.en = 0; } else this.en -= k; this.hand.splice(i, 1); this.played++; this.total++; R.st.cards++;
      let times = 1, hot = false; if (this.ready) { hot = true; times = H('light') ? 3 : 2; this.ready = false; this.fever = 0; R.st.fever++; } if (this.twiceN > 0 && c.id !== 'twice') { times++; this.twiceN--; } if (d.t === 'p' && H('echo') && !this.echoU) { times++; this.echoU = 1; this.say('relic', { id: 'echo' }); } if (c.id === 'stk') { this.stkT++; this.stkB++; times += this.pw.otaku || 0; } this.hotNow = hot;
      this.say('play', { u: c.u, id: c.id, c, f: ix, times, hot }); if (hot) { this.say('fever', { v: 0, go: 1 }); if (H('mirror')) this.block(6, 'mirror'); if (this.pw.gossip) { this.en += this.pw.gossip; this.say('en', { n: this.pw.gossip }); this.draw(this.pw.gossip); } if (H('ladle')) { this.say('relic', { id: 'ladle' }); this.draw(1); } if (this.pw.mukb) this.alive().forEach(q => this.give(q, this.pw.mukb, { raw: 1, all: 1 })); }
      for (let t = 0; t < times && !this.over; t++) { if (t) this.say('again', { t }); d.go && d.go(this.ctx(c, f, prev)); }
      this.hotNow = false;
      if (!this.over) {
        if (d.t === 'a' && this.pw.muse) this.block(this.pw.muse); if (c.id === 'stk' && this.pw.sbook) this.block(this.pw.sbook);
        if (this.pw.club) this.rand(this.pw.club); if (H('toy') && k === 0) this.rand(3, 'toy'); if (H('drum') && this.played === 6) { this.say('relic', { id: 'drum' }); this.alive().forEach(q => this.give(q, 14, { raw: 1 })); }
        if (H('stamp') && (R.cnt.stamp = (R.cnt.stamp || 0) + 1) >= 10) { R.cnt.stamp = 0; this.say('relic', { id: 'stamp' }); this.en++; this.say('en', { n: 1 }); this.draw(1); }
        this.alive().forEach(q => { if (q.tr === 'collect' && d.t === 'p') { q.str += 3; this.say('trait', { f: q.ix }); this.say('st', { f: q.ix, k: 'str', n: 3 }); } if (q.tr === 'meddle' && this.total % 5 === 0) { q.str += 2; this.say('trait', { f: q.ix }); this.say('st', { f: q.ix, k: 'str', n: 2 }); } });
        if (!hot) this.addFever(1);
      }
      if (d.t !== 'p') { if (d.ex || c.tmp) { this.exh.push(c); this.say('exh', { u: c.u }); } else if (d.ret) this.retn.push(c); else this.disc.push(c); }
      this.lastT = d.t; if (c.id !== 'encore') this.last = c;
      if (!this.over) { if (H('duck') && this.total === 1) { this.say('relic', { id: 'duck' }); this.make(c.id, 1, { up: c.up, tu: c.tu, b: c.b, tmp: 1 }); } if (H('spring') && !this.hand.length && !this.springU) { this.springU = 1; this.say('relic', { id: 'spring' }); this.draw(2); } }
      return true;
    }

    /* ---------- 캐릭터 기술 ---------- */
    canSkill() { const c = CHARS[this.R.ch]; return !this.over && this.sk <= 0 && (!c.cost || this.R.gold >= c.cost); }
    skill() { if (!this.canSkill()) return false; const c = CHARS[this.R.ch]; this.sk = c.cd; this.say('skill'); c.go(this); return true; }

    /* ---------- 턴 넘기기 ---------- */
    end() {
      if (this.over) return; const R = this.R, H = q => has(R, q); if (H('pillow') && this.en > 0) this.block(5 * this.en, 'pillow'); if (this.pw.plant) this.block(this.pw.plant); if (H('rock') && this.blk <= 0) this.block(6, 'rock'); if (this.over) return;
      this.hand.filter(c => c.id === 'bad').forEach(() => { R.hp = Math.max(1, R.hp - 2); this.say('hurt', { n: 2, b: 0, f: -1, bad: 1 }); });
      this.hand.forEach(c => { if (CARDS[c.id].eth) this.exh.push(c); else this.disc.push(c); }); this.hand = []; this.say('discard'); this.twiceN = 0;
      this.foes.slice().forEach(f => { if (!f.gone && f.vib > 0 && !f.dive) this.give(f, f.vib, { raw: 1, dot: 1 }); }); if (this.over) return;
      if (this.pw.deep) this.alive().forEach(f => { if (f.vib > 0) this.vib(f, this.pw.deep, 1); }); if (this.pw.drone) this.alive().forEach(f => this.book(f, this.pw.drone));
      this.foes.forEach(f => { if (f.tr !== 'wool') f.blk = 0; });
      for (const f of this.foes) { if (f.gone || this.over) continue; this.act(f); } if (this.over) return;
      this.foes.forEach(f => { if (f.back) { if (!this.alive().length) return; if (--f.back <= 0) { f.back = 0; f.gone = 0; f.love = Math.floor(f.hp / 2); f.blk = 0; f.vib = 0; f.stun = 0; this.say('back', { f: f.ix, v: f.love }); } } });
      this.alive().forEach(f => { if (f.tr === 'vain') { f.str += 2; this.say('st', { f: f.ix, k: 'str', n: 2 }); } }); this.begin();
    }
    dmg(f, m) { let n = m.mimic ? Math.min(24, this.big) : Math.round(m.atk * K.ATX[this.R.act]); n += f.str - f.calm; if (f.tr === 'bargain' && this.blk <= 0) n += 4; return Math.max(0, n); }
    act(f) {
      f.dive = 0; if (f.stun) { f.stun = 0; this.say('skip', { f: f.ix }); return; } this.say('act', { f: f.ix });
      for (const m of f.mv) {
        if (this.over || f.gone) return;
        if (m.atk || m.mimic) { for (let i = 0; i < (m.x || 1) && !this.over && !f.gone; i++) { const n = this.hurt(this.dmg(f, m), f); if (m.steal && this.R.gold > 0) { const g = Math.min(m.steal, this.R.gold); this.R.gold -= g; f.stolen += g; this.say('gold', { n: -g }); } if (f.tr === 'drain' && n > 0) { f.love = Math.max(0, f.love - n); this.say('cool', { f: f.ix, n, v: f.love }); } } }
        if (m.blk) { f.blk += m.blk; this.say('fblk', { f: f.ix, n: m.blk }); } if (m.blkAll) this.alive().forEach(q => { q.blk += m.blkAll; this.say('fblk', { f: q.ix, n: m.blkAll }); });
        if (m.str) { f.str += m.str; this.say('st', { f: f.ix, k: 'str', n: m.str }); } if (m.strAll) this.alive().forEach(q => { q.str += m.strAll; this.say('st', { f: q.ix, k: 'str', n: m.strAll }); });
        if (m.junk) this.junk(m.junk, m.c); if (m.dive) { f.dive = 1; this.say('dive', { f: f.ix }); } if (m.idle) this.say('idle', { f: f.ix });
      }
    }
  }
  /* 앞을 내다보기 — 화면의 미리보기와 봇이 같이 쓴다. 뽑을 순서는 섞어서 알 수 없게 한다 */
  const cc = l => l.map(c => Object.assign({}, c));
  DK.clone = (b) => { const n = Object.create(Battle.prototype); Object.assign(n, b); n.R = Object.assign({}, b.R, { st: Object.assign({}, b.R.st), cnt: Object.assign({}, b.R.cnt), deck: cc(b.R.deck) }); n.foes = b.foes.map(f => Object.assign({}, f)); n.hand = cc(b.hand); n.disc = cc(b.disc); n.retn = cc(b.retn); n.exh = []; n.pw = Object.assign({}, b.pw); n.ev = []; n.r = RND(Math.random() * 1e9 | 0); n.draw_ = n.r.mix(cc(b.draw_)); return n; };
  DK.Battle = Battle;
})(typeof window !== 'undefined' ? window : globalThis);
