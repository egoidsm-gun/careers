/* 개척선 — 규칙(그림과 분리). 우주에 뜬 섬에 내려 보물을 챙기고, 발밑이 다 무너지기 전에 배로 돌아온다.
   목표: 섬 열 개를 지나 '우주의 끝'에서 별을 들고 돌아오면 끝. 떨어져도 배에 실은 금화는 남고, 그 돈으로 배를 키워 다음엔 더 멀리 간다.
   핵심 규칙 하나: 밟은 땅은 무너진다. 그래서 왔던 길로는 못 돌아가고, 하나 더 챙길수록 돌아갈 길이 줄어든다.
   여기에는 THREE도 DOM도 없다 → 봇으로 수천 판 돌려 난이도를 잰다. */
export const TAU = Math.PI * 2, R = .6, SQ = Math.sqrt(3);
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
export function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

/* ---------- 밸런스 ---------- */
export const K = {
  SPEED: 5.2, ACC: 15, ICE: 2.7,           // 달리기(초당) · 따라붙는 빠르기 · 얼음에서
  HOP: 1.62, HOPUP: .62,                    // 빈자리를 뛰어넘는 거리 · 장화 하나당
  D0: 2.4, DT: 2.3, DMIN: .3, DUP: .17,      // 밟고 나서 무너질 때까지(첫 섬) · 몇 섬 만에 확 줄어드나 · 하한 · 모자 하나당
  W0: 1.1, WT: 3.6, WMAX: 4.9,                // 보물을 집은 뒤 뒤쪽부터 무너져 오는 속도(첫 섬 · 빨라지는 정도 · 상한)
  SAVE: .6, CHAIN: .06,                       // 발밑이 꺼졌을 때 앞쪽 몇 라디안까지 살려 주나 · 여섯째 섬부터 옆으로 번지는 정도
  PICK: .62, MAG: 1.35,
  USP: .045, UHOP: .17, KEEP: .5,           // 배 키우기 — 신발 한 단계의 빠르기·뛰는 거리 · 떨어졌을 때 그 섬에서 건지는 몫
  QUAKE: 5                                // 우주의 끝: 별을 집은 뒤 1초에 아무 데나 금 가는 칸 수
};
export const LAST = 10;                     // 마지막 섬 = 우주의 끝
/* 항구에서 금화로 키우는 것 셋 — 한 번 사면 계속 남는다(상자의 유물은 그 항해에서만). p: 단계별 값 */
export const UP = [
  { id: 'shoes', n: '신발', t: '더 빠르고 멀리 뛰어요', p: [80, 200, 420, 800] },
  { id: 'rope', n: '밧줄', t: '떨어져도 살아나요', p: [110, 320, 760] },
  { id: 'sail', n: '돛', t: '더 먼 섬에서 출발해요', p: [150, 300, 520, 850] }
];
export const BIOMES = ['grass', 'sand', 'mush', 'ice', 'lava'];      // 황금 섬(gold)은 따로 — 네 번째 섬부터 가끔 나온다
export const BNAME = { grass: '풀 섬', sand: '모래 섬', mush: '버섯 섬', ice: '얼음 섬', lava: '용암 섬', gold: '황금 섬', end: '우주의 끝' };
export const BHINT = { grass: '', sand: '가위표를 밟아 보세요', mush: '버섯을 밟으면 멀리 튀어요', ice: '미끄러워요', lava: '땅이 옆으로도 무너져요', gold: '마음껏 챙기세요', end: '별을 들고 배로 돌아오세요' };
/* 상자에서 나오는 유물 — 집는 순간 바로 힘이 생긴다. w: 나올 확률, max: 겹치는 수 */
export const RELICS = [
  { id: 'boots', n: '바람 장화', t: '더 멀리 뛰어요', w: 10, max: 3 },
  { id: 'hat', n: '깃털 모자', t: '땅이 천천히 무너져요', w: 10, max: 3 },
  { id: 'magnet', n: '자석 나침반', t: '금화가 끌려와요', w: 10, max: 3 },
  { id: 'shoes', n: '유성 신발', t: '더 빨리 달려요', w: 9, max: 3 },
  { id: 'rope', n: '생명 밧줄', t: '떨어져도 한 번 살아나요', w: 7, max: 2 },
  { id: 'glove', n: '황금 장갑', t: '금화를 더 많이 받아요', w: 9, max: 3 },
  { id: 'moon', n: '쌍둥이 달', t: '공중에서 한 번 더 뛰어요', w: 5, max: 1 },
  { id: 'glass', n: '모래시계', t: '섬이 늦게 무너져 와요', w: 8, max: 2 }
];

/* ---------- 육각 격자 ---------- */
const DIR = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
export const hx = (q, r) => SQ * R * (q + r / 2), hz = r => 1.5 * R * r;
export function axial(x, z) {               // 세계 좌표 → 그 자리의 칸
  const q = (SQ / 3 * x - z / 3) / R, r = (2 / 3 * z) / R, s = -q - r; let a = Math.round(q), b = Math.round(r), c = Math.round(s);
  const da = Math.abs(a - q), db = Math.abs(b - r), dc = Math.abs(c - s); if (da > db && da > dc) a = -b - c; else if (db > dc) b = -a - c; return [a, b];
}
const key = (q, r) => (q + 64) * 256 + r + 128;

/* ---------- 섬 만들기 ---------- */
function shape(type, L, rnd) {              // 자리(x,z)가 섬 안인지 재는 함수. 배는 아래(z=0), 섬은 위(-z)로 뻗는다
  const W = Math.min(6.2, 3 + .3 * L), D = Math.min(16.5, 7.6 + .85 * L), n = [0, 1, 2, 3, 4].map(() => rnd() * TAU), cz = -D / 2 - .2;
  const wob = (x, z) => .16 * Math.sin(x * 1.3 + n[0]) + .16 * Math.sin(z * 1.1 + n[1]) + .1 * Math.sin(x * 2.3 + z * 1.9 + n[2]);
  const ell = (x, z, cx, c, a, b) => Math.hypot((x - cx) / a, (z - c) / b);
  const cap = (x, z, s) => { const dx = s[2] - s[0], dz = s[3] - s[1], t = clamp(((x - s[0]) * dx + (z - s[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - s[0] - dx * t, z - s[1] - dz * t) - s[4]; };
  if (type === 'full') return (x, z) => ell(x, z, 0, cz, W, D / 2) + wob(x, z) < 1;
  if (type === 'ring') { const ix = W * (.36 + rnd() * .1), iz = D * (.2 + rnd() * .06), ox = (rnd() - .5) * .8; return (x, z) => ell(x, z, 0, cz, W + .3, D / 2) + wob(x, z) * .8 < 1 && ell(x, z, ox, cz, ix, iz) + wob(z, x) * .5 > 1; }
  if (type === 'isles') {                   // 동그란 섬 여럿이 한 바퀴 — 사이를 뛰어넘는다
    const m = 5 + (L > 5 ? 1 : 0) + (rnd() < .4 ? 1 : 0), C = []; for (let i = 0; i < m; i++) { const a = Math.PI / 2 + i / m * TAU + (rnd() - .5) * .22; C.push([Math.cos(a) * W * .74, cz + Math.sin(a) * D * .4, 1.55 + rnd() * .75]); }
    if (rnd() < .7) C.push([(rnd() - .5) * 1.4, cz + (rnd() - .5) * 2, 1.05 + rnd() * .5]);
    return (x, z) => C.some(c => Math.hypot(x - c[0], z - c[1]) + wob(x, z) * .5 < c[2]);
  }
  if (type === 'fork') {                    // 가운데 줄기에서 갈라진 손가락들
    const S = [[0, 0, 0, -D * .42, 1.35]], m = 3; for (let i = 0; i < m; i++) { const a = -Math.PI / 2 + (i - 1) * (.78 + rnd() * .16), l = D * (.5 + rnd() * .08); S.push([0, -D * .34, Math.cos(a) * l * .95, -D * .34 + Math.sin(a) * l, 1.05 + rnd() * .25]); }
    S.push([-W * .55, -D * .72, W * .55, -D * .78, .85]); return (x, z) => S.some(s => cap(x, z, s) + wob(x, z) * .4 < 0);
  }
  /* snake */ const a = W * .8, S = [[0, 0, -a, -D * .16, 1.2], [-a, -D * .16, -a, -D * .36, 1.2], [-a, -D * .36, a, -D * .46, 1.25], [a, -D * .46, a, -D * .68, 1.2], [a, -D * .68, -a * .8, -D * .84, 1.25], [a, -D * .1, a, -D * .4, 1.15], [0, 0, a, -D * .1, 1.1]], f = rnd() < .5 ? -1 : 1;
  return (x, z) => S.some(s => cap(x * f, z, s) + wob(x, z) * .4 < 0);
}
function bfs(T, from, ok, hop) {            // 칸 사이 최단 걸음. hop이면 한 칸 빈자리도 건넌다
  const d = new Map([[from, 0]]), prev = new Map(), Q = [from]; for (let h = 0; h < Q.length; h++) {
    const i = Q[h], t = T[i]; const go = (j) => { if (j >= 0 && !d.has(j) && ok(j)) { d.set(j, d.get(i) + 1); prev.set(j, i); Q.push(j); } };
    t.n.forEach(go); if (hop) t.f.forEach(go);
  } return { d, prev };
}
const walk = (o, to) => { const p = [to]; while (o.prev.has(p[0])) p.unshift(o.prev.get(p[0])); return p; };

export function makeIsland(L, seed, forced) {
  for (let tryN = 0; tryN < 60; tryN++) {
    const rnd = rng(seed + tryN * 7919), lucky = L >= 4 && L < LAST && rng(seed * 7 + 3)() < .13, biome = forced || (L === LAST ? 'end' : lucky ? 'gold' : L <= 5 ? BIOMES[L - 1] : BIOMES[rnd() * 5 | 0]);
    const type = biome === 'end' ? (rnd() < .5 ? 'full' : 'ring') : L === 1 ? 'full' : L === 2 ? (rnd() < .5 ? 'full' : 'ring') : ['full', 'ring', 'isles', 'fork', 'snake'][rnd() * 5 | 0], f = shape(type, L, rnd);
    const T = [], I = new Map(), add = (q, r, pier) => { if (I.has(key(q, r))) return; I.set(key(q, r), T.length); T.push({ q, r, x: hx(q, r), z: hz(r), pier, s: 0, t: 0, d: 0, y: 0, vy: 0, rx: 0, rz: 0, h: pier ? 0 : (rnd() - .5) * .12, u: rnd(), n: [], f: [], it: null }); };
    [[0, 0], [0, 1], [0, 2]].forEach(p => add(p[0] - (p[1] >> 1), p[1], true));                      // 부두 — 무너지지 않는다
    for (let r = -22; r <= 0; r++) for (let q = -20; q <= 20; q++) { const x = hx(q, r), z = hz(r); if (Math.abs(x) < 7.2 && f(x, z + .3)) add(q, r, false); }
    T.forEach((t, i) => { DIR.forEach(d => { const j = I.get(key(t.q + d[0], t.r + d[1])); t.n.push(j === undefined ? -1 : j); });
      for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const c = -a - b; if (Math.max(Math.abs(a), Math.abs(b), Math.abs(c)) !== 2) continue; const j = I.get(key(t.q + a, t.r + b)); if (j !== undefined) t.f.push(j); } });
    // 부두에서 (한 칸씩 뛰어) 갈 수 있는 곳만 남긴다
    const start = I.get(key(0, 0)), reach = bfs(T, start, () => true, true).d; if (T.some((t, i) => !reach.has(i) && !t.pier) && reach.size < T.length * .8) continue;
    T.forEach((t, i) => { if (!reach.has(i)) t.s = 3; }); const live = T.map((t, i) => i).filter(i => T[i].s === 0 && !T[i].pier);
    if (live.length < 34 + 7 * Math.min(L, 9)) continue;
    // 보물 상자 — 배에서 먼 곳 가운데 하나
    const far = live.slice().sort((a, b) => reach.get(b) - reach.get(a)).slice(0, Math.max(4, live.length * .1 | 0)).filter(i => T[i].n.filter(j => j >= 0 && T[j].s === 0).length >= 3); if (!far.length) continue;
    const chest = far[rnd() * far.length | 0];
    // 가는 길·오는 길이 따로 있어야 한다 (가는 길을 다 무너뜨린 뒤에도 돌아올 수 있는 섬만 쓴다)
    const w = T.map(() => rnd()), side = rnd() < .5 ? -1 : 1, go = path(T, start, chest, i => T[i].s === 0, i => 1 + w[i] * .5 + Math.max(0, -T[i].x * side) * .35); if (!go) continue;
    const used = new Set(go.slice(1, -1)), back = path(T, chest, start, i => T[i].s === 0 && !used.has(i), i => 1 + w[i] * .5 + Math.max(0, T[i].x * side) * .3); if (!back) continue;
    const items = [], put = (i, k, v) => { if (T[i].it || T[i].pier || T[i].s) return false; const o = { k, i, x: T[i].x, z: T[i].z, v: v || 1, on: true, fly: 0, ph: rnd() * TAU }; T[i].it = o; items.push(o); return true; };
    put(chest, biome === 'end' ? 'star' : 'chest'); go.concat(back).forEach((i, n) => { if (n > 1 && (n % 2 || L < 3 || rnd() < .75)) put(i, 'coin'); });
    if (biome === 'gold') live.forEach(i => { if (rnd() < .8) put(i, 'coin'); });
    const onway = new Set(go.concat(back)), rest = live.filter(i => !onway.has(i) && !T[i].it).sort((a, b) => (T[a].n.filter(j => j >= 0 && T[j].s === 0).length - T[b].n.filter(j => j >= 0 && T[j].s === 0).length) || rnd() - .5);
    const gems = Math.min(rest.length, 1 + (L * .55 | 0) + (biome === 'lava' ? 2 : 0) + (rnd() < .5 ? 1 : 0)); for (let i = 0; i < gems; i++) put(rest[Math.min(rest.length - 1, rnd() * rest.length * .4 | 0)], 'gem', 8);
    const free = rest.filter(i => !T[i].it).sort(() => rnd() - .5); let c = 0;
    for (let i = 0; i < Math.min(5, 2 + L * .4 | 0); i++) if (free[c] !== undefined) put(free[c++], biome === 'sand' ? 'cross' : 'urn', 5);
    if (biome === 'mush') for (let i = 0; i < 3 + (L > 6 ? 2 : 0); i++) if (free[c] !== undefined) { T[free[c]].bounce = true; c++; }
    if (L >= 4 && biome !== 'end' && rnd() < .55) { const e = rest.filter(i => !T[i].it && !T[i].bounce && reach.get(i) > 5); if (e.length) put(e[rnd() * e.length * .5 | 0], 'chest'); }   // 가끔 상자가 하나 더
    const minz = Math.min(...live.map(i => T[i].z));
    return { L, seed, biome, type, T, I, items, start, chest, minz, count: live.length, go, back };
  }
  return makeIsland(Math.max(1, L - 1), seed + 13, forced);
}
function path(T, a, b, ok, cost) {          // 가중치 최단 경로(작은 그래프라 단순 힙 없이)
  const d = new Map([[a, 0]]), prev = new Map(), done = new Set(); for (; ;) {
    let u = -1, best = 1e9; d.forEach((v, i) => { if (!done.has(i) && v < best) { best = v; u = i; } }); if (u < 0) return null; if (u === b) break; done.add(u);
    const go = (j, x) => { if (j < 0 || done.has(j) || (j !== b && !ok(j))) return; const v = best + cost(j) * x; if (v < (d.has(j) ? d.get(j) : 1e9)) { d.set(j, v); prev.set(j, u); } };
    T[u].n.forEach(j => go(j, 1)); T[u].f.forEach(j => go(j, 2.6));
  } return walk({ prev }, b);
}

/* ---------- 한 판 ---------- */
export class Run {
  constructor(seed, up) {                   // up: 항구에서 키운 단계 { shoes, rope, sail }
    this.up = Object.assign({ shoes: 0, rope: 0, sail: 0 }, up); this.seed = seed; this.L = this.up.sail; this.bank = 0; this.rel = this.up.rope ? { rope: this.up.rope } : {}; this.list = []; this.over = false; this.ev = []; this.combo = 0; this.time = 0; this.wasGold = false; this.n = 0;
    for (let i = 0; i < this.up.sail; i++) this.grant(); this.next();                                // 돛으로 건너뛴 섬의 유물은 챙겨 온 걸로 친다
  }
  grant() { const pool = RELICS.filter(r => this.has(r.id) < r.max), tot = pool.reduce((a, r) => a + r.w, 0), rnd = rng((this.seed * 31 + this.n++ * 7919 + 101) | 0); let q = rnd() * tot, r = pool[0]; for (const e of pool) { q -= e.w; if (q <= 0) { r = e; break; } } if (r) { this.rel[r.id] = this.has(r.id) + 1; this.list.push(r.id); } return r; }
  has(id) { return this.rel[id] || 0; }
  get speed() { return K.SPEED * (1 + .09 * this.has('shoes') + K.USP * this.up.shoes); }
  get hop() { return K.HOP + K.HOPUP * this.has('boots') + K.UHOP * this.up.shoes; }
  get final() { return this.L === LAST; }
  get delay() { return K.DMIN + (K.D0 - K.DMIN) * Math.exp(-(this.L - 1) / K.DT) + K.DUP * this.has('hat'); }
  get mag() { return this.has('magnet') ? K.PICK + K.MAG * this.has('magnet') : K.PICK; }
  emit(k, o) { this.ev.push(Object.assign({ k }, o)); }
  next(forced) {
    this.L++; let sd = (this.seed * 131 + this.L * 977) | 0; this.isl = makeIsland(this.L, sd, forced); while (this.wasGold && this.isl.biome === 'gold') this.isl = makeIsland(this.L, sd += 101, forced); this.wasGold = this.isl.biome === 'gold'; const s = this.isl.T[this.isl.start], p = this.isl.T.find(t => t.pier && t.r === 2);
    this.p = { x: p.x, z: p.z, y: 0, vx: 0, vz: 0, a: -Math.PI / 2, air: 0, T: 0, h: 0, dead: 0, stun: 0, hops: 0, safe: this.isl.start, inv: 0, boost: 0 };
    this.loot = 0; this.got = false; this.left = false; this.wave = null; this.st = 'play'; this.t = 0; this.combo = 0; this.comboT = 0; this.total = this.isl.items.filter(i => i.k !== 'chest' && i.k !== 'star').length; this.taken = 0;
  }
  at(x, z) { const a = axial(x, z), i = this.isl.I.get(key(a[0], a[1])); if (i === undefined) return -1; return this.isl.T[i].s < 2 ? i : -1; }
  crack(i, d) { const t = this.isl.T[i]; if (t.pier || t.s) return; t.s = 1; t.t = 0; t.d = d; this.emit('crack', { i }); }
  gain(v, x, z, k) { this.combo++; this.comboT = .9; const m = 1 + .5 * this.has('glove'), g = Math.round(v * m); this.loot += g; this.taken++; this.emit(k, { v: g, x, z, n: this.combo }); }
  step(dt, ix, iz) {                        // ix,iz: 끌고 있는 방향(길이 0~1)
    if (this.st !== 'play') return; const p = this.p, I = this.isl, T = I.T; this.t += dt; this.time += dt; this.comboT -= dt; if (this.comboT <= 0) this.combo = 0; p.inv = Math.max(0, p.inv - dt);
    const m = Math.min(1, Math.hypot(ix, iz)), ice = I.biome === 'ice';
    if (p.dead) { p.dead += dt; p.vy -= 20 * dt; p.y += p.vy * dt; p.x += p.vx * dt * .5; p.z += p.vz * dt * .5; if (p.dead > .75) { if (this.has('rope')) this.rescue(); else { const keep = Math.floor(this.loot * K.KEEP); this.bank += keep; this.st = 'over'; this.over = true; this.emit('over', { keep }); } } this.tiles(dt); return; }
    if (!p.air) {
      const k = Math.min(1, dt * (ice ? K.ICE : K.ACC)), sp = this.speed; p.vx += (ix * sp - p.vx) * k; p.vz += (iz * sp - p.vz) * k; if (m > .15) p.a = Math.atan2(iz, ix);
      const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt, i = this.at(nx, nz);
      const go = m > .15 || Math.hypot(p.vx, p.vz) > 1.2, a = m > .15 ? p.a : Math.atan2(p.vz, p.vx);
      p.edge = false; if (i >= 0) { p.x = nx; p.z = nz; p.y = T[i].h + T[i].y; this.touch(i); }
      else if (this.at(p.x, p.z) < 0) { if (!(go && this.leap(a, K.SAVE))) this.drop(); }             // 발밑이 꺼졌다 — 뻗은 쪽에 닿을 땅이 있으면 마지막 순간에 뛴다
      else if (!(go && this.leap(a, .62))) this.slide(dt, a);
    } else {
      p.at += dt; if (m > .15 && !p.lock) { const v = Math.hypot(p.vx, p.vz), a = Math.atan2(p.vz, p.vx); let d = (Math.atan2(iz, ix) - a) % TAU; d = d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; const b = a + clamp(d, -1.3 * dt, 1.3 * dt); p.vx = Math.cos(b) * v; p.vz = Math.sin(b) * v; p.a = b; }
      p.x += p.vx * dt; p.z += p.vz * dt; const u = p.at / p.T; p.y = Math.sin(Math.min(1, u) * Math.PI) * p.h;
      if (u >= 1) { let i = this.at(p.x, p.z); if (i < 0) i = this.near(p.x, p.z, .5); if (i >= 0) { p.air = 0; p.hops = 0; p.lock = false; const t = T[i]; if (this.at(p.x, p.z) < 0) { p.x = lerp(p.x, t.x, .6); p.z = lerp(p.z, t.z, .6); } const sp = this.speed; const v = Math.hypot(p.vx, p.vz) || 1; p.vx *= sp / v; p.vz *= sp / v; this.emit('land', { i }); this.touch(i); } else if (!(this.has('moon') && p.hops < 2 && this.leap(p.a, 1.2))) this.drop(); }
    }
    this.pick(dt); this.tiles(dt);
    if (this.p.z < -1.4) this.left = true;
    if (this.left && !p.air && !p.dead) { const i = this.at(p.x, p.z); if (i >= 0 && T[i].pier && T[i].r >= 1) this.board(); }
  }
  near(x, z, r) { let b = -1, bd = r; this.isl.T.forEach((t, i) => { if (t.s < 2) { const d = Math.hypot(t.x - x, t.z - z) - .45; if (d < bd) { bd = d; b = i; } } }); return b; }
  leap(a, spread) {                         // 앞(±spread)에 닿을 칸이 있으면 그 칸에 맞춰 뛴다. 없으면 false
    const p = this.p, rg = this.hop, T = this.isl.T, n = Math.ceil(spread / .15); let hit = 0, ang = a, dist = 0;
    for (let k = 0; k <= n * 2 && !hit; k++) { const o = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .15; if (Math.abs(o) > spread + .01) continue; for (let d = .3; d <= rg; d += .1) { const i = this.at(p.x + Math.cos(a + o) * d, p.z + Math.sin(a + o) * d); if (i >= 0 && i !== p.on && (T[i].s === 0 || T[i].pier || T[i].d - T[i].t > .22)) { ang = a + o; dist = Math.min(rg, d + .24); hit = 1; break; } } }
    if (!hit) return false; p.hops++; const v = this.speed * 1.12; p.air = 1; p.at = 0; p.T = dist / v; p.h = .3 + dist * .26; p.vx = Math.cos(ang) * v; p.vz = Math.sin(ang) * v; p.a = ang; p.lock = true; this.emit('hop', { d: dist });
    const c = T[p.on]; if (c && !c.pier && (c.s === 2 || (c.s === 1 && c.d - c.t < .12))) { this.emit('close', {}); this.loot += 2; } return true;
  }
  slide(dt, a) {                            // 가장자리를 따라 비껴 간다. 그럴 자리도 없으면 버틴다
    const p = this.p, v = Math.hypot(p.vx, p.vz); for (const o of [.35, -.35, .7, -.7, 1.05, -1.05, 1.35, -1.35]) { const q = v * dt * Math.max(.25, Math.cos(o)), x = p.x + Math.cos(a + o) * q, z = p.z + Math.sin(a + o) * q, i = this.at(x, z); if (i >= 0) { p.x = x; p.z = z; this.touch(i); return; } }
    p.vx *= .8; p.vz *= .8; p.edge = true; const i = this.at(p.x, p.z); if (i >= 0) this.touch(i);
  }
  drop() { const p = this.p; p.dead = .001; p.vy = 1.2; p.air = 0; this.emit('fall', {}); }
  rescue() {                                // 생명 밧줄 — 아직 멀쩡한 가까운 칸으로 끌어올린다
    this.rel.rope--; const p = this.p, T = this.isl.T; let b = this.isl.start, bd = 1e9; T.forEach((t, i) => { if (t.s || t.pier) return; const free = t.n.filter(j => j >= 0 && T[j].s === 0).length, d = Math.hypot(t.x - p.x, t.z - p.z) - free * .5; if (free >= 2 && d < bd) { bd = d; b = i; } });
    p.x = T[b].x; p.z = T[b].z; p.y = 0; p.vx = p.vz = 0; p.dead = 0; p.air = 0; p.inv = 1.1; this.emit('rope', { i: b });
  }
  touch(i) {
    const p = this.p, t = this.isl.T[i]; p.on = i; if (!t.pier && !t.s && p.inv <= 0) this.crack(i, this.delay);
    if (t.bounce) { t.bounce = false; t.used = true; const d = 3.7; let a = p.a, best = -1, ba = a; for (const o of [0, .2, -.2, .4, -.4, .6, -.6, .85, -.85]) for (let q = d; q >= 2.1; q -= .25) { const j = this.at(p.x + Math.cos(a + o) * q, p.z + Math.sin(a + o) * q); if (j >= 0 && this.isl.T[j].s === 0) { best = q; ba = a + o; break; } if (best > 0) break; }
      const D = best > 0 ? best : 2.6, v = this.speed * 1.3; p.air = 1; p.at = 0; p.T = D / v; p.h = 1.7; p.vx = Math.cos(ba) * v; p.vz = Math.sin(ba) * v; p.a = ba; p.lock = best > 0; p.hops = 0; this.emit('bounce', { i }); }
  }
  pick(dt) {
    const p = this.p, m = this.mag; for (const o of this.isl.items) {
      if (!o.on) continue; const t = this.isl.T[o.i], d = Math.hypot(o.x - p.x, o.z - p.z);
      if (o.k === 'coin' || o.k === 'gem') { if (t.s >= 2 && !o.fly) { o.on = false; continue; } if (o.fly || d < m) { o.fly = Math.min(1, o.fly + dt * (d < K.PICK ? 60 : 4.5)); const e = o.fly * o.fly; o.x = lerp(o.x, p.x, e); o.z = lerp(o.z, p.z, e); if (Math.hypot(o.x - p.x, o.z - p.z) < .3) { o.on = false; this.gain(o.v, o.x, o.z, o.k); } } }
      else if (t.s >= 2) o.on = false;
      else if (o.k === 'urn' || o.k === 'cross') { if (d < .62 && p.y < .7) { o.on = false; this.gain(o.v, o.x, o.z, o.k); } }
      else if (o.k === 'chest' && d < .78 && p.y < .8) { o.on = false; this.open(o); }
      else if (o.k === 'star' && d < .85 && p.y < 1) { o.on = false; this.loot += 60; this.emit('star', { x: o.x, z: o.z, v: 60 }); this.shake(); }
    }
  }
  open(o) {
    const r = this.grant(), v = 10 + this.L * 2; this.loot += v; this.emit('chest', { x: o.x, z: o.z, r, v }); this.shake();
  }
  shake() {                                 // 보물을 집었다 — 먼 쪽부터 무너져 온다
    if (!this.got) { this.got = true; this.wave = { z: this.isl.minz - 1.2, v: (K.WMAX - (K.WMAX - K.W0) * Math.exp(-(this.L - 1) / K.WT)) * (1 - .2 * this.has('glass')), t: 0, q: 0 }; }
  }
  tiles(dt) {
    const T = this.isl.T, w = this.wave; if (w) { w.t += dt; if (w.t > .7) w.z += w.v * dt; if (this.final && w.t > .7) { w.q += dt * K.QUAKE; while (w.q > 1) { w.q--; const i = (this.t * 7919 + w.q * 104729 + T.length * 31) % T.length | 0; if (T[i].s === 0 && !T[i].pier) this.crack(i, 1); } } }
    for (let i = 0; i < T.length; i++) {
      const t = T[i]; if (t.s === 0) { if (w && w.t > .7 && !t.pier && t.z < w.z + (t.u - .5) * 1.6) this.crack(i, .6); }
      else if (t.s === 1) { t.t += dt; if (t.t >= t.d) { t.s = 2; t.t = 0; t.vy = 0; t.rx = t.rz = 0; this.emit('tile', { i }); const pr = Math.min(.42, Math.max(0, this.L - 5) * K.CHAIN + (this.isl.biome === 'lava' ? .2 : 0)); if (pr) { t.n.forEach((j, n) => { if (j >= 0 && T[j].s === 0 && !T[j].pier && ((t.u * 97 + n * 31.7 + this.L) % 1) < pr) this.crack(j, this.delay * .95); }); } } }
      else if (t.s === 2) { t.t += dt; t.vy -= 15 * dt; t.y += t.vy * dt; t.rx += (t.u - .5) * 2.4 * dt; t.rz += ((t.u * 7 % 1) - .5) * 2.4 * dt; if (t.t > 2.2) t.s = 3; }
    }
  }
  board() {                                 // 배에 오르면 이 섬에서 챙긴 것이 내 것이 된다. 우주의 끝에서는 별을 들고 와야 떠난다
    if (this.final && !this.got) { this.left = false; this.emit('nostar', {}); return; }
    const all = this.taken >= this.total && this.got; if (all) this.loot = Math.round(this.loot * 1.5); this.bank += this.loot; this.st = this.final ? 'clear' : 'board'; this.emit(this.st, { v: this.loot, all, got: this.got });
  }
}
