/* 개척선 — 우주에 뜬 섬에서 보물을 챙겨 돌아오는 게임 (CONTENTS → GAME)
   2026-12-31 사용자 "배경을 우주로, 우주 배경에 섬이 있어서 섬을 탐험하면서 보물을 찾는 게임으로 해줘. 에고이즘 색을 억지로 넣을 필요는 없어"
   규칙은 pioneer-core.js(그림 없음), 여기는 그림(three.js)·조작·소리·화면 흐름. 외부 모델·그림 파일 없이 전부 코드로 만든 도형이다.
   진단: ?dbg=1 이면 window.__pg */
(async function () {
  'use strict';
  const root = document.getElementById('pg'); if (!root || location.hash === '#edit') return;          // 편집 모드에서는 글자만 고치게 멈춰 둔다
  const ver = new URL(import.meta.url).search, $ = s => root.querySelector(s);
  let THREE, core; try { [THREE, core] = await Promise.all([import('./vendor/three-r170.min.js'), import('./pioneer-core.js' + ver)]); } catch (e) { root.dataset.st = 'fail'; if (/dbg=1/.test(location.search)) console.error(e), (window.__errs || []).push(String(e && e.stack)); return; }
  const { Run, RELICS, BNAME, BHINT, UP, LAST, clamp, lerp, smooth, rng, TAU, R } = core, V3 = THREE.Vector3, DBG = /[?&]dbg=1/.test(location.search), CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = $('.pg-cv'); let gl; try { gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' }); } catch (e) { root.dataset.st = 'fail'; if (/dbg=1/.test(location.search)) console.error(e), (window.__errs || []).push(String(e && e.stack)); return; }
  gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(46, 1, .5, 220), col = h => new THREE.Color(h);
  const rand = Math.random, ri = (a, b) => a + rand() * (b - a), pick = a => a[rand() * a.length | 0];

  /* ================= 색 ================= */
  const PAL = {
    grass: { cap: ['#7fd05c', '#6fc24f', '#90db6c', '#a8e67e'], rock: '#7d6590', deep: '#2c2140' },
    sand: { cap: ['#f3cf7e', '#ebc06a', '#f9dc96', '#e6b660'], rock: '#9c6a52', deep: '#3a2131' },
    mush: { cap: ['#9b78e0', '#8a68d2', '#ad8bec', '#7d5cc6'], rock: '#56448a', deep: '#1f1838' },
    ice: { cap: ['#c9eeff', '#b3e3fb', '#e2f7ff', '#a2d8f4'], rock: '#6b93c4', deep: '#1d2c50' },
    lava: { cap: ['#5b4753', '#6a525c', '#4d3b47', '#735a60'], rock: '#33222d', deep: '#150c14' },
    end: { cap: ['#3a4688', '#313c78', '#4754a0', '#2a3468'], rock: '#232c5e', deep: '#0a0e26' },
    gold: { cap: ['#ffd65a', '#ffc53a', '#ffe48a', '#f7b52c'], rock: '#a8642a', deep: '#4a2414' }
  };
  const HOT = col('#ff5a1f'), HOT2 = col('#ffc46b');

  /* ================= 도형 도구 ================= */
  function merge(list) {                                    // 여러 도형을 색까지 입혀 하나로 — 그리는 횟수를 줄인다
    let n = 0; const G = list.map(o => { let g = o.g.index ? o.g.toNonIndexed() : o.g.clone(); if (o.m) g.applyMatrix4(o.m); n += g.attributes.position.count; return g; });
    const P = new Float32Array(n * 3), C = new Float32Array(n * 3); let k = 0;
    G.forEach((g, i) => { const a = g.attributes.position.array; P.set(a, k * 3); const c = col(list[i].c), e = list[i].e || 1; for (let j = 0; j < a.length / 3; j++) { C[(k + j) * 3] = c.r * e; C[(k + j) * 3 + 1] = c.g * e; C[(k + j) * 3 + 2] = c.b * e; } k += a.length / 3; });
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('color', new THREE.BufferAttribute(C, 3)); o.computeVertexNormals(); return o;
  }
  const M = (x, y, z, rx, ry, rz, sx, sy, sz) => new THREE.Matrix4().compose(new V3(x || 0, y || 0, z || 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0)), new V3(sx || 1, sy === undefined ? sx || 1 : sy, sz === undefined ? sx || 1 : sz));
  const cone = (r, h, s) => new THREE.ConeGeometry(r, h, s || 6), cyl = (a, b, h, s) => new THREE.CylinderGeometry(a, b, h, s || 6), box = (x, y, z) => new THREE.BoxGeometry(x, y, z), ico = (r, d) => new THREE.IcosahedronGeometry(r, d || 0), octa = r => new THREE.OctahedronGeometry(r), ball = (r, a, b) => new THREE.SphereGeometry(r, a || 10, b || 8);
  function ringGeo(levels) {                                // 육각 기둥: [반지름, 높이, 밝기] 를 위에서 아래로
    const P = [], C = [], pt = (r, y, i) => { const a = Math.PI / 6 + i * Math.PI / 3; return [Math.cos(a) * r, y, Math.sin(a) * r]; }, tri = (a, b, c, s) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) C.push(s, s, s); };
    if (levels[0][3]) for (let i = 0; i < 6; i++) tri([0, levels[0][1], 0], pt(levels[0][0], levels[0][1], i + 1), pt(levels[0][0], levels[0][1], i), levels[0][2]);
    for (let l = 0; l < levels.length - 1; l++) { const a = levels[l], b = levels[l + 1]; for (let i = 0; i < 6; i++) { const A = pt(a[0], a[1], i), B = pt(a[0], a[1], i + 1), c = pt(b[0], b[1], i), d = pt(b[0], b[1], i + 1); tri(A, B, c, b[2]); if (b[0] > .001) tri(B, d, c, b[2]); } }
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); o.computeVertexNormals(); return o;
  }
  const lam = o => new THREE.MeshLambertMaterial(Object.assign({ vertexColors: true }, o)), NMAX = 260;
  function inst(g, m, n, cast, recv) { const o = new THREE.InstancedMesh(g, m, n); o.count = 0; o.frustumCulled = false; o.castShadow = !!cast; o.receiveShadow = !!recv; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return o; }

  /* ================= 하늘 ================= */
  const sky = (() => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'), r = rng(77), L = g.createLinearGradient(0, 0, 0, 1024); L.addColorStop(0, '#07060c'); L.addColorStop(.55, '#0d0817'); L.addColorStop(1, '#160c1d'); g.fillStyle = L; g.fillRect(0, 0, 1024, 1024);
    g.globalCompositeOperation = 'lighter'; const blob = (x, y, s, c, a) => { const q = g.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, c + Math.round(a * 255).toString(16).padStart(2, '0')); q.addColorStop(1, c + '00'); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); };
    for (let i = 0; i < 46; i++) { const t = i / 46, x = lerp(-60, 1080, t) + (r() - .5) * 170, y = lerp(860, 240, t) + (r() - .5) * 210; blob(x, y, 90 + r() * 210, ['#5a2b8a', '#8a3a5e', '#d0602a', '#2a4a9a', '#40307a'][r() * 5 | 0], .045 + r() * .07); }
    for (let i = 0; i < 900; i++) { const x = r() * 1024, y = r() * 1024, s = r() < .06 ? 1.5 : .8; g.fillStyle = `rgba(${r() < .2 ? '255,214,170' : r() < .3 ? '180,205,255' : '255,255,255'},${.15 + r() * .6})`; g.fillRect(x, y, s, s); }
    for (let i = 0; i < 16; i++) blob(r() * 1024, r() * 1024, 5 + r() * 9, '#ffe8cc', .5);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.matrixAutoUpdate = false; return t;
  })();
  scene.background = sky;
  function skyFit(ox, oy) { const a = cam.aspect, k = .92; let u = k, v = k; if (a < 1) u = k * a; else v = k / a; sky.matrix.set(u, 0, (1 - u) / 2 + ox, 0, v, (1 - v) / 2 + oy, 0, 0, 1); }
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.6)'); q.addColorStop(.6, 'rgba(255,255,255,.13)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const NS = 420, starP = new Float32Array(NS * 3), stars = new THREE.Points(new THREE.BufferGeometry(), new THREE.PointsMaterial({ map: dot, size: .34, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: '#dfe6ff', sizeAttenuation: true }));
  for (let i = 0; i < NS; i++) { starP[i * 3] = ri(-34, 34); starP[i * 3 + 1] = ri(-34, -5); starP[i * 3 + 2] = ri(-44, 26); } stars.geometry.setAttribute('position', new THREE.BufferAttribute(starP, 3)); stars.frustumCulled = false; scene.add(stars);
  const rocks = inst(merge([{ g: ico(1, 0), c: '#ffffff' }]), lam({ flatShading: true }), 26), rockD = []; scene.add(rocks);
  for (let i = 0; i < 26; i++) { rockD.push({ x: ri(-22, 22), y: ri(-24, -7), z: ri(-34, 12), s: ri(.25, 1.5), r: rand() * 9, v: ri(-.25, .25) }); rocks.setColorAt(i, col(pick(['#5b4a78', '#4a4468', '#6b4a62', '#3d4470'])).multiplyScalar(.75)); } rocks.count = 26;

  /* ================= 빛 ================= */
  const hemi = new THREE.HemisphereLight('#cdd6ff', '#5a3a78', 1.75), sun = new THREE.DirectionalLight('#ffeccf', 3.1), rim = new THREE.DirectionalLight('#ff7a3c', .9); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 11, bottom: -11, near: 1, far: 40 }); sun.shadow.bias = -.0012; sun.shadow.normalBias = .03; rim.position.set(6, 3, -9); scene.add(hemi, sun, sun.target, rim, rim.target);

  /* ================= 섬 ================= */
  const isle = new THREE.Group(); scene.add(isle);
  const capG = ringGeo([[R * .885, 0, 1, true], [R * .965, -.05, .86], [R * .965, -.2, .62], [R * .9, -.24, .45]]), colG = ringGeo([[R * .93, -.2, .95], [R * .9, -.42, .82], [R * .62, -.72, .55], [.02, -1, .3]]);
  const caps = inst(capG, lam(), NMAX, false, true), cols = inst(colG, lam(), NMAX); isle.add(caps, cols);
  const wood = { a: '#b07a4a', b: '#8d5d36', c: '#6b4427' };
  const pier = new THREE.Mesh(merge([].concat([0, 1, 2, 3, 4, 5, 6].map(i => ({ g: box(1.5, .1, .27), m: M(.2 + (i % 2 ? .03 : -.03), -.05, .38 + i * .31), c: i % 2 ? wood.a : '#a37043' })), [[-.42, .5], [.82, .5], [-.42, 2.1], [.82, 2.1]].map(p => ({ g: cyl(.06, .05, 1.1, 5), m: M(p[0], -.3, p[1]), c: wood.c })), [[-.42, 2.1], [.82, .5]].map(p => ({ g: octa(.1), m: M(p[0], .36, p[1]), c: '#ffd08a', e: 1.6 })))), lam({ flatShading: true })); pier.receiveShadow = true; pier.castShadow = true; isle.add(pier);

  /* 꾸밈 — 밟고 지나가면 흩어진다 */
  const leaf = (h, s, y) => ({ g: cone(s, h, 5), m: M(0, y, 0, 0, rand() * 3, 0) });
  const PROP = {
    tree: { g: merge([{ g: cyl(.055, .08, .3, 5), m: M(0, .13, 0), c: '#7a4d33' }, { ...leaf(.5, .33, .48), c: '#3f9a55' }, { ...leaf(.42, .25, .74), c: '#56b566' }, { ...leaf(.3, .16, .96), c: '#78cf7c' }]), c: ['#56b566', '#3f9a55'], s: [.85, 1.25] },
    bush: { g: merge([{ g: ico(.2), m: M(-.08, .13, 0), c: '#4fae5c' }, { g: ico(.16), m: M(.13, .11, .06), c: '#63c36b' }, { g: octa(.035), m: M(.02, .32, .05), c: '#ff7a8a' }, { g: octa(.035), m: M(-.16, .26, .1), c: '#ff7a8a' }]), c: ['#63c36b', '#ff7a8a'], s: [.8, 1.2] },
    flower: { g: merge([[-.14, .05, '#ff9ec4'], [.12, -.1, '#fff2a8'], [.03, .15, '#ffffff'], [.17, .13, '#ff9ec4']].flatMap(f => [{ g: cyl(.012, .012, .16, 3), m: M(f[0], .08, f[1]), c: '#4a9a4a' }, { g: octa(.055), m: M(f[0], .18, f[1], 0, .5, 0, 1, .6, 1), c: f[2] }])), c: ['#ff9ec4', '#fff2a8'], s: [.9, 1.3] },
    cactus: { g: merge([{ g: cyl(.1, .11, .62, 7), m: M(0, .3, 0), c: '#4f9f6a' }, { g: ball(.1, 7, 5), m: M(0, .61, 0), c: '#4f9f6a' }, { g: cyl(.05, .05, .2, 6), m: M(.15, .34, 0, 0, 0, 1.57), c: '#5fb37a' }, { g: cyl(.05, .05, .2, 6), m: M(.23, .43, 0), c: '#5fb37a' }, { g: octa(.06), m: M(0, .74, 0), c: '#ff6f91' }]), c: ['#5fb37a', '#ff6f91'], s: [.8, 1.2] },
    stone: { g: merge([{ g: ico(.17), m: M(0, .1, 0, .4, .3, 0, 1, .8, 1.1), c: '#c98d62' }, { g: ico(.1), m: M(.2, .06, .08), c: '#b87b55' }]), c: ['#c98d62'], s: [.8, 1.3] },
    shroom: { g: merge([[-.12, 0, .16, '#ffb0e6'], [.12, .1, .11, '#9affea'], [.06, -.14, .08, '#ffd38a']].flatMap(f => [{ g: cyl(f[2] * .3, f[2] * .36, f[2] * 1.5, 6), m: M(f[0], f[2] * .75, f[1]), c: '#f3e6ff' }, { g: new THREE.SphereGeometry(f[2], 8, 5, 0, TAU, 0, Math.PI / 2), m: M(f[0], f[2] * 1.4, f[1], 0, 0, 0, 1, .85, 1), c: f[3], e: 1.25 }])), c: ['#ffb0e6', '#9affea'], s: [.9, 1.5] },
    spike: { g: merge([[0, 0, .5, .13, 0], [.14, .07, .34, .09, -.3], [-.13, .05, .28, .08, .32]].map(f => ({ g: cone(f[3], f[2], 5), m: M(f[0], f[2] / 2, f[1], 0, 0, f[4]), c: '#e9fbff' }))), c: ['#e9fbff', '#9fdcff'], s: [.8, 1.4] },
    snow: { g: merge([{ g: ico(.2, 1), m: M(0, .08, 0, 0, 0, 0, 1.2, .6, 1), c: '#ffffff' }, { g: ico(.12, 1), m: M(.2, .05, .1, 0, 0, 0, 1.1, .6, 1), c: '#eefaff' }]), c: ['#ffffff'], s: [.8, 1.2] },
    shard: { g: merge([[0, 0, .62, .09, 0], [.15, .06, .4, .07, -.32], [-.14, .05, .34, .06, .34], [.03, -.14, .26, .05, .1]].map(f => ({ g: octa(1), m: M(f[0], f[2] / 2, f[1], 0, .4, f[4], f[3], f[2] / 2, f[3]), c: pick(['#9fe8ff', '#d7f6ff', '#b9a8ff']), e: 1.35 }))), c: ['#9fe8ff', '#ffffff'], s: [.8, 1.7] },
    ember: { g: merge([{ g: cone(.12, .42, 5), m: M(0, .2, 0), c: '#2a1c24' }, { g: cone(.09, .3, 5), m: M(.14, .14, .06, 0, 0, -.25), c: '#35242c' }, { g: octa(.07), m: M(0, .4, 0), c: '#ff8a3a', e: 2 }, { g: octa(.05), m: M(-.13, .06, .1), c: '#ff6a24', e: 2 }]), c: ['#ff8a3a', '#35242c'], s: [.9, 1.4] }
  };
  const PB = { grass: ['tree', 'bush', 'flower', 'flower'], sand: ['cactus', 'stone', 'stone'], mush: ['shroom'], ice: ['spike', 'snow', 'snow'], lava: ['ember'], gold: ['flower'], end: ['shard'] };
  for (const k in PROP) { PROP[k].m = inst(PROP[k].g, lam({ flatShading: true }), 70, true); isle.add(PROP[k].m); PROP[k].l = []; }

  /* 물건 */
  const gold = new THREE.MeshPhongMaterial({ color: '#ffc93a', emissive: '#a85a00', emissiveIntensity: .55, specular: '#fff2c0', shininess: 60, flatShading: true });
  const coinG = merge([{ g: cyl(.19, .19, .05, 14), m: M(0, 0, 0, Math.PI / 2), c: '#fff' }, { g: octa(.09), m: M(0, 0, 0, 0, 0, 0, 1, 1, .45), c: '#fff' }]), coins = inst(coinG, gold, 200, true);
  const gemM = new THREE.MeshPhongMaterial({ color: '#ff5fa8', emissive: '#b3125e', emissiveIntensity: .7, specular: '#fff', shininess: 90, flatShading: true }), gems = inst(octa(.2), gemM, 24, true);
  const urnG = merge([{ g: new THREE.LatheGeometry([[0, 0], [.13, 0], [.2, .13], [.19, .25], [.1, .34], [.12, .4]].map(p => new THREE.Vector2(p[0], p[1])), 8), c: '#d9774a' }, { g: cyl(.195, .195, .05, 8), m: M(0, .2, 0), c: '#ffe0a8' }]), urns = inst(urnG, lam({ flatShading: true, side: THREE.DoubleSide }), 16, true);
  const crossG = merge([{ g: box(.62, .035, .15), m: M(0, .02, 0, 0, .78, 0), c: '#c23b2c' }, { g: box(.62, .035, .15), m: M(0, .021, 0, 0, -.78, 0), c: '#d24a35' }]), crosses = inst(crossG, lam(), 16);
  const bigG = merge([{ g: cyl(.15, .2, .34, 8), m: M(0, .17, 0), c: '#fff1e0' }, { g: new THREE.SphereGeometry(.44, 12, 7, 0, TAU, 0, Math.PI / 2), m: M(0, .28, 0, 0, 0, 0, 1, .72, 1), c: '#ff5470' }, { g: cyl(.44, .4, .06, 12), m: M(0, .27, 0), c: '#ffd9c8' }].concat([[0, .33], [2.1, .3], [4.2, .32], [1.05, .15], [3.4, .12]].map(d => ({ g: ico(.075, 1), m: M(Math.cos(d[0]) * d[1], .28 + .3 * Math.sqrt(1 - d[1] * d[1] / .2), Math.sin(d[0]) * d[1], 0, 0, 0, 1, .5, 1), c: '#fff' })))), bigs = inst(bigG, lam({ flatShading: true }), 8, true);
  isle.add(coins, gems, urns, crosses, bigs);
  const beamT = (() => { const c = document.createElement('canvas'); c.width = 32; c.height = 128; const g = c.getContext('2d'), a = g.createLinearGradient(0, 0, 0, 128); a.addColorStop(0, 'rgba(255,255,255,0)'); a.addColorStop(1, 'rgba(255,255,255,.85)'); g.fillStyle = a; g.fillRect(0, 0, 32, 128); return new THREE.CanvasTexture(c); })();
  function beam(c, r, h) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.5, r, h, 18, 1, true), new THREE.MeshBasicMaterial({ map: beamT, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, opacity: .55 })); m.position.y = h / 2; return m; }
  function glowS(c, s, o) { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, color: c, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: o === undefined ? .8 : o })); m.scale.setScalar(s); return m; }
  const chests = [0, 1].map(() => {
    const o = new THREE.Group(), b = new THREE.Mesh(merge([{ g: box(.62, .3, .42), m: M(0, .15, 0), c: '#8a4b2a' }, { g: box(.66, .06, .46), m: M(0, .29, 0), c: '#ffca4a' }, { g: box(.08, .31, .45), m: M(-.2, .155, 0), c: '#ffca4a' }, { g: box(.08, .31, .45), m: M(.2, .155, 0), c: '#ffca4a' }]), lam({ flatShading: true })), lid = new THREE.Mesh(merge([{ g: new THREE.CylinderGeometry(.21, .21, .62, 10, 1, false, 0, Math.PI), m: M(0, 0, .21, 0, 0, Math.PI / 2), c: '#a35a32' }, { g: new THREE.CylinderGeometry(.225, .225, .08, 10, 1, false, 0, Math.PI), m: M(-.2, 0, .21, 0, 0, Math.PI / 2), c: '#ffca4a' }, { g: new THREE.CylinderGeometry(.225, .225, .08, 10, 1, false, 0, Math.PI), m: M(.2, 0, .21, 0, 0, Math.PI / 2), c: '#ffca4a' }, { g: box(.12, .13, .06), m: M(0, 0, .43), c: '#fff0b8' }]), lam({ flatShading: true, side: THREE.DoubleSide }));
    lid.position.set(0, .31, -.21); b.castShadow = lid.castShadow = true; const l = beam('#ffc35a', .34, 5.5), g = glowS('#ffb84a', 1.9, .55); g.position.y = .3; o.add(b, lid, l, g); o.userData = { lid, l, g, open: 0 }; o.visible = false; isle.add(o); return o;
  });

  /* 마지막 보물 — 우주의 끝에서 가져오는 별 */
  const star = new THREE.Group(), ST = {}; { const l = [{ g: ico(.24, 1), c: '#fff7d6', e: 1.5 }], q = new THREE.IcosahedronGeometry(1, 0).attributes.position, seenV = {}; for (let i = 0; i < q.count; i++) { const v = new V3().fromBufferAttribute(q, i).normalize(), k = v.toArray().map(x => x.toFixed(2)).join(); if (seenV[k]) continue; seenV[k] = 1; const m = new THREE.Matrix4().compose(v.clone().multiplyScalar(.36), new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), v), new V3(1, 1, 1)); l.push({ g: cone(.1, .34, 5), m, c: '#ffe08a', e: 1.4 }); } ST.core = new THREE.Mesh(merge(l), new THREE.MeshBasicMaterial({ vertexColors: true })); ST.g1 = glowS('#ffd98a', 3.4, .75); ST.g2 = glowS('#ffffff', 1.5, .8); ST.beam = beam('#ffe9b0', .5, 9); star.add(ST.core, ST.g1, ST.g2, ST.beam); star.visible = false; scene.add(star); }
  const trophies = [[-9, -34], [11, -38], [2, -42], [-15, -40], [17, -33]].map(p => { const g = new THREE.Group(); g.add(glowS('#ffe2a0', 5, .75), glowS('#ffffff', 1.7, .95)); g.position.set(p[0], -3, p[1]); g.visible = false; scene.add(g); return g; });   // 끝까지 갈 때마다 하늘에 하나씩 남는 별

  /* ================= 탐험가 ================= */
  const hero = new THREE.Group(), H = {}; scene.add(hero);
  {
    const m = lam({ flatShading: true }), mk = (l, p) => { const o = new THREE.Mesh(merge(l), m); o.castShadow = true; (p || hero).add(o); return o; };
    H.body = new THREE.Group(); hero.add(H.body);
    mk([{ g: cyl(.15, .22, .34, 8), m: M(0, .42, 0), c: '#ed6d20' }, { g: cyl(.225, .225, .05, 8), m: M(0, .29, 0), c: '#5a3420' }, { g: box(.07, .07, .03), m: M(.22, .29, 0), c: '#ffd36a' }], H.body);
    H.head = new THREE.Group(); H.head.position.y = .72; H.body.add(H.head);
    mk([{ g: ball(.17, 12, 9), c: '#ffd9b8' }, { g: ball(.025, 6, 5), m: M(.155, .02, .06), c: '#2a1a14' }, { g: ball(.025, 6, 5), m: M(.155, .02, -.06), c: '#2a1a14' }, { g: ball(.03, 6, 5), m: M(.17, -.03, 0), c: '#ffc49a' }, { g: cyl(.29, .31, .035, 14), m: M(0, .1, 0), c: '#7a4a2c' }, { g: cyl(.13, .175, .16, 10), m: M(0, .19, 0), c: '#8d5835' }, { g: cyl(.178, .18, .045, 10), m: M(0, .135, 0), c: '#fff0d8' }], H.head);
    H.sack = mk([{ g: ico(.17, 1), m: M(0, 0, 0, 0, 0, 0, .8, 1, 1), c: '#d9b88a' }, { g: cyl(.05, .08, .08, 6), m: M(0, .17, 0), c: '#a87f52' }], H.body); H.sack.position.set(-.22, .46, 0);
    H.scarf = []; for (let i = 0; i < 4; i++) { const s = mk([{ g: box(.12, .05, .13 - i * .018), c: i % 2 ? '#fff0d8' : '#f7dcb4' }]); s.castShadow = false; H.scarf.push(s); s.userData = new V3(); scene.add(s); }
    mk([{ g: new THREE.TorusGeometry(.13, .045, 6, 12), m: M(0, .58, 0, Math.PI / 2), c: '#fff0d8' }], H.body);
    H.legs = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(0, .28, s * .09); hero.add(g); mk([{ g: cyl(.06, .055, .22, 6), m: M(0, -.11, 0), c: '#4b3a5a' }, ], g); const b = new THREE.Mesh(merge([{ g: box(.19, .1, .115), m: M(.03, -.235, 0), c: '#fff' }, { g: cyl(.07, .07, .07, 6), m: M(0, -.17, 0), c: '#fff' }]), new THREE.MeshLambertMaterial({ color: '#4a2f20', vertexColors: true, flatShading: true })), w = new THREE.Mesh(merge([{ g: cone(.05, .2, 4), m: M(-.13, -.16, s * .05, 0, 0, .9, 1, 1, .4), c: '#fff' }, { g: cone(.04, .15, 4), m: M(-.11, -.22, s * .05, 0, 0, 1.3, 1, 1, .4), c: '#fff' }]), new THREE.MeshBasicMaterial({ color: '#fff' })); b.castShadow = true; g.add(b, w); g.userData = { b, w }; return g; });
    H.arms = [-1, 1].map(s => { const g = new THREE.Group(); g.position.set(0, .55, s * .19); H.body.add(g); mk([{ g: cyl(.048, .045, .24, 6), m: M(0, -.11, 0), c: '#d85f18' }, { g: ball(.055, 6, 5), m: M(0, -.24, 0), c: '#ffd9b8' }], g); return g; });
  }

  /* ================= 배 ================= */
  const ship = new THREE.Group(), SH = {}; scene.add(ship);
  {
    const m = lam({ flatShading: true, side: THREE.DoubleSide }), hull = () => {              // 뱃머리가 -z. 단면을 이어 만든 선체
      const S = [[-2.1, .02, .95, .55], [-1.5, .42, .78, .1], [-.6, .72, .7, -.16], [.5, .76, .7, -.18], [1.4, .62, .78, -.06], [1.8, .5, .92, .2]], P = [], C = [], c1 = col('#ed6d20'), c2 = col('#b84a12'), c3 = col('#7a3010'), q = (a, b, c, d, k) => { [a, b, c, b, d, c].forEach(v => { P.push(...v); C.push(k.r, k.g, k.b); }); };
      for (let i = 0; i < S.length - 1; i++) for (const s of [-1, 1]) { const a = S[i], b = S[i + 1], A = [[s * a[1], a[2], a[0]], [s * a[1] * .86, lerp(a[2], a[3], .5), a[0]], [s * .03, a[3], a[0]]], B = [[s * b[1], b[2], b[0]], [s * b[1] * .86, lerp(b[2], b[3], .5), b[0]], [s * .03, b[3], b[0]]]; q(A[0], A[1], B[0], B[1], c1); q(A[1], A[2], B[1], B[2], c2); }
      const e = S[S.length - 1]; q([-e[1], e[2], e[0]], [e[1], e[2], e[0]], [-.03, e[3], e[0]], [.03, e[3], e[0]], c3); for (let i = 0; i < S.length - 1; i++) { const a = S[i], b = S[i + 1]; q([-a[1] * .9, a[2] - .14, a[0]], [a[1] * .9, a[2] - .14, a[0]], [-b[1] * .9, b[2] - .14, b[0]], [b[1] * .9, b[2] - .14, b[0]], col(i % 2 ? '#c98a55' : '#d79a64')); }
      const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); o.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); o.computeVertexNormals(); return o; };
    const h = new THREE.Mesh(hull(), m), sail = (w, t, b) => { const g = new THREE.PlaneGeometry(w, t, 8, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / w * 2, y = p.getY(i) / t; p.setZ(i, -b * (1 - x * x) * (1 - y * y * 1.5)); p.setX(i, p.getX(i) * (1 - y * .16)); } return g; };
    const rig = new THREE.Mesh(merge([{ g: cyl(.045, .06, 2.5, 6), m: M(0, 1.75, -.25), c: wood.c }, { g: cyl(.035, .035, 1.9, 5), m: M(0, 2.55, -.25, 0, 0, Math.PI / 2), c: wood.c }, { g: cyl(.035, .035, 2.05, 5), m: M(0, 1.35, -.25, 0, 0, Math.PI / 2), c: wood.c }, { g: cyl(.035, .045, 1.5, 5), m: M(0, 1.35, 1.05), c: wood.c }, { g: cyl(.03, .04, .9, 5), m: M(0, 1.05, -2.2, -1.1), c: wood.c }, { g: box(.9, .08, .5), m: M(0, .98, 1.45), c: '#a8683a' }]), m);
    SH.sails = [new THREE.Mesh(merge([{ g: sail(1.85, 1.15, .42), c: '#fff4e2' }]), m), new THREE.Mesh(merge([{ g: sail(1.2, .8, .28), c: '#ffeccf' }]), m)]; SH.sails[0].position.set(0, 1.95, -.3); SH.sails[1].position.set(0, 1.62, 1);
    SH.top = new THREE.Mesh(merge([{ g: sail(1.25, .7, .26), c: '#fff4e2' }, { g: cyl(.03, .03, 1.35, 5), m: M(0, .36, .03, 0, 0, Math.PI / 2), c: wood.c }]), m); SH.top.position.set(0, 3.05, -.28); SH.jib = new THREE.Mesh(merge([{ g: new THREE.ConeGeometry(.62, 1.5, 3), m: M(0, 1.55, -1.75, .55, .52, 0, .5, 1, .12), c: '#ffeccf' }]), m); SH.pole = new THREE.Mesh(merge([{ g: cyl(.035, .05, 1, 6), m: M(0, 3.3, -.25), c: wood.c }]), m);
    SH.buoy = [0, 1, 2].map(i => { const o = new THREE.Mesh(merge([0, 1, 2, 3, 4, 5, 6, 7].map(k => ({ g: new THREE.TorusGeometry(.17, .06, 6, 3, TAU / 8), m: M(0, 0, 0, 0, 0, k * TAU / 8), c: k % 2 ? '#ff5a3a' : '#fff6ea' }))), m); o.rotation.y = Math.PI / 2; o.position.set(-.78, .5, -.5 + i * .72); ship.add(o); return o; });
    SH.flag = new THREE.Mesh(merge([{ g: sail(.5, .26, .05), c: '#ed6d20' }]), m); SH.flag.rotation.y = Math.PI / 2; SH.flag.position.set(0, 3.05, 0);
    SH.lamp = glowS('#ffb45e', 1.5, .9); SH.lamp.position.set(0, 1.3, -2.55); const lb = new THREE.Mesh(merge([{ g: octa(.11), c: '#ffe2ae', e: 2 }]), m); lb.position.copy(SH.lamp.position); SH.trail = [glowS('#ff7a30', 1.6, 0), glowS('#ffb05a', 1, 0)]; SH.trail.forEach((s, i) => s.position.set(0, .5, 2.1 + i * .2));
    SH.beam = beam('#ff8a3c', .8, 9); SH.beam.position.set(0, 4.6, 0); SH.beam.material.opacity = 0; ship.add(h, rig, SH.top, SH.jib, SH.pole, ...SH.sails, SH.flag, SH.lamp, lb, ...SH.trail, SH.beam); ship.traverse(o => { if (o.isMesh && o !== SH.beam) o.castShadow = true; });
  }
  const BOOT = ['#4a2f20', '#ed6d20', '#e0345a', '#37b6ff', '#ffcf3a'];
  function dress(up) {                                      // 키운 만큼 배와 신발이 달라진다
    const s = up.sail; SH.fit = [.66, .84, 1, 1.12, 1.24][s]; SH.sails[1].visible = s > 0; SH.top.visible = SH.pole.visible = s > 2; SH.jib.visible = s > 1; SH.flag.position.y = s > 2 ? 3.75 : 3.05; SH.buoy.forEach((o, i) => { o.visible = i < up.rope; });
    H.legs.forEach(g => { g.userData.b.material.color.set(BOOT[up.shoes]); g.userData.w.visible = up.shoes > 1; g.userData.w.scale.setScalar(up.shoes > 3 ? 1.5 : 1.1); g.userData.w.material.color.set(up.shoes > 3 ? '#fff0b0' : '#ffffff'); });
  }
  const DOCK = new V3(2.05, -.62, 2.35);

  /* ================= 알갱이 ================= */
  const NP = 240, bits = inst(merge([{ g: new THREE.TetrahedronGeometry(1), c: '#fff' }]), new THREE.MeshBasicMaterial({ vertexColors: true }), NP), B = []; for (let i = 0; i < NP; i++) { B.push({ l: 0 }); bits.setColorAt(i, HOT); } bits.count = NP; scene.add(bits); let bi = 0;
  function burst(x, y, z, n, colors, o) { o = o || {}; for (let i = 0; i < n; i++) { const b = B[bi], a = rand() * TAU, v = (o.v || 2.4) * (.4 + rand() * .8); b.x = x + (rand() - .5) * (o.w || .2); b.y = y + rand() * (o.h || .1); b.z = z + (rand() - .5) * (o.w || .2); b.vx = Math.cos(a) * v; b.vz = Math.sin(a) * v; b.vy = (o.up || 3) * (.4 + rand() * .8); b.g = o.g === undefined ? 9 : o.g; b.l = b.m = (o.l || .6) * (.6 + rand() * .7); b.s = (o.s || .07) * (.6 + rand() * .8); b.r = rand() * 9; bits.setColorAt(bi, col(pick(colors))); bi = (bi + 1) % NP; } bits.instanceColor.needsUpdate = true; }
  const ringM = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(.94, 1, 48), new THREE.MeshBasicMaterial({ color: '#ffcf7a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; m.userData = { t: 1 }; scene.add(m); return m; }); let rk = 0;
  function ring(x, y, z, r, c, d) { const m = ringM[rk++ % 3]; m.position.set(x, y + .04, z); m.material.color.set(c); m.userData = { t: 0, r, d: d || .5 }; m.visible = true; }
  /* ================= 소리 — 전부 합성(파일 없음). 첫 터치 뒤에만 켜진다 ================= */
  const SND = (() => {
    let A = null, out, noise, rum, on = true; try { on = localStorage.getItem('ego_pg_mute') !== '1'; } catch (e) { }
    const init = () => { if (A) { if (A.state === 'suspended') A.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { A = new C(); } catch (e) { return; } out = A.createGain(); out.gain.value = on ? .34 : 0; const c = A.createDynamicsCompressor(); out.connect(c); c.connect(A.destination); const n = A.sampleRate; noise = A.createBuffer(1, n, n); const d = noise.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      const s = A.createBufferSource(), f = A.createBiquadFilter(); rum = A.createGain(); rum.gain.value = 0; s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = 95; s.connect(f); f.connect(rum); rum.connect(out); s.start(); };
    const tone = (f, d, o) => { if (!A || !on) return; o = o || {}; const t = A.currentTime + (o.at || 0), s = A.createOscillator(), g = A.createGain(); s.type = o.w || 'sine'; s.frequency.setValueAtTime(f, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v || .3, t + .006); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(g); g.connect(out); s.start(t); s.stop(t + d + .02); };
    const hiss = (d, f, v, o) => { if (!A || !on) return; o = o || {}; const t = A.currentTime + (o.at || 0), s = A.createBufferSource(), q = A.createBiquadFilter(), g = A.createGain(); s.buffer = noise; q.type = o.t || 'lowpass'; q.frequency.setValueAtTime(f, t); if (o.to) q.frequency.exponentialRampToValueAtTime(o.to, t + d); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(q); q.connect(g); g.connect(out); s.start(t, Math.random() * .5); s.stop(t + d + .02); };
    let lt = 0; const S = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
    return { init, get on() { return on; }, toggle() { on = !on; try { localStorage.setItem('ego_pg_mute', on ? '0' : '1'); } catch (e) { } init(); if (out) out.gain.value = on ? .34 : 0; return on; },
      coin(n) { const f = 660 * Math.pow(2, S[Math.min(S.length - 1, n - 1)] / 12); tone(f, .09, { w: 'triangle', v: .26 }); tone(f * 1.5, .16, { w: 'triangle', v: .2, at: .05 }); }, gem() { [0, 4, 7, 12].forEach((k, i) => tone(880 * Math.pow(2, k / 12), .2, { v: .2, at: i * .045 })); },
      urn() { hiss(.16, 2600, .5, { t: 'highpass' }); hiss(.12, 700, .4); }, hop() { tone(300, .13, { to: 620, w: 'triangle', v: .16 }); }, land() { hiss(.07, 420, .35); }, bounce() { tone(190, .3, { to: 760, w: 'square', v: .1 }); tone(240, .3, { to: 980, v: .22 }); },
      tile() { const n = performance.now(); if (n - lt < 55) return; lt = n; hiss(.22, 520, .3, { to: 90 }); }, chest() { [0, 4, 7, 12, 16, 19].forEach((k, i) => tone(523 * Math.pow(2, k / 12), .42, { w: 'triangle', v: .22, at: i * .06 })); hiss(.5, 5200, .1, { t: 'highpass' }); }, close() { tone(1180, .09, { to: 1700, v: .16 }); },
      fall() { tone(520, .85, { to: 70, w: 'sawtooth', v: .13 }); tone(700, .8, { to: 90, v: .24 }); }, rope() { tone(240, .4, { to: 900, w: 'triangle', v: .28 }); }, board() { [0, 7, 12].forEach((k, i) => tone(196 * Math.pow(2, k / 12), .8, { w: 'sawtooth', v: .07, at: i * .05 })); }, tick() { tone(990, .05, { w: 'triangle', v: .12 }); }, buy() { hiss(.09, 2400, .25, { t: 'highpass' }); [0, 5, 9, 12].forEach((k, i) => tone(392 * Math.pow(2, k / 12), .3, { w: 'triangle', v: .22, at: .05 + i * .07 })); }, no() { tone(180, .16, { to: 140, w: 'square', v: .07 }); }, star() { [0, 7, 12, 16, 19, 24, 28].forEach((k, i) => tone(392 * Math.pow(2, k / 12), 1.1, { w: 'triangle', v: .16, at: i * .08 })); }, fanfare() { [[0, 0], [4, .16], [7, .32], [12, .5], [7, .78], [12, .94], [16, 1.12], [19, 1.12], [24, 1.12]].forEach(k => tone(330 * Math.pow(2, k[0] / 12), k[1] > 1 ? 1.9 : .42, { w: 'triangle', v: .19, at: k[1] })); hiss(1.8, 3000, .08, { t: 'highpass', at: 1.1 }); }, rumble(v) { if (rum) rum.gain.value += ((on ? v : 0) - rum.gain.value) * .1; } };
  })();

  /* ================= 섬을 화면에 올리기 ================= */
  let run, isl, PT = [], st = 'intro', T0 = 0, now = 0, asm = 9, sailT = 0, slow = 1, slowT = 0, shake = 0, overT = 0, tipN = 0, sparkT = 0; try { tipN = +localStorage.getItem('ego_pg_tip') || 0; } catch (e) { }
  /* 항해를 넘어 남는 것: 금화·키운 단계·몇 번 나갔나·어디까지 갔나·달린 시간 / 깬 횟수·최고 기록 */
  const KEY = 'ego_pioneer_3', blank = () => ({ gold: 0, up: { shoes: 0, rope: 0, sail: 0 }, runs: 0, far: 0, last: 0, time: 0 }); let me; try { me = JSON.parse(localStorage.getItem(KEY)); } catch (e) { } if (!me || !me.up) me = Object.assign(blank(), { clears: 0, best: 0, bestT: 0 });
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(me)); } catch (e) { } };
  const mat = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), vp = new V3(), vs = new V3(), cc = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const put = (m, i, x, y, z, rx, ry, rz, a, b, c) => { vp.set(x, y, z); qt.setFromEuler(eu.set(rx, ry, rz)); vs.set(a, b === undefined ? a : b, c === undefined ? a : c); m.setMatrixAt(i, mat.compose(vp, qt, vs)); };
  let L = {};
  function mount(r) {
    run = r; isl = r.isl; const P = PAL[isl.biome], T = isl.T, rr = rng(isl.seed + 5), deg = T.map(t => t.s === 3 ? 0 : t.n.filter(j => j >= 0 && T[j].s === 0 && !T[j].pier).length), depth = T.map((t, i) => deg[i] < 6 ? 0 : 9);
    for (let k = 0; k < 4; k++) T.forEach((t, i) => { t.n.forEach(j => { if (j >= 0) depth[i] = Math.min(depth[i], depth[j] + 1); }); });
    PT = T.map((t, i) => ({ c: col(P.cap[(t.u * 97 | 0) % P.cap.length]).multiplyScalar(.93 + rr() * .12), r: col(P.rock).lerp(col(P.deep), rr() * .35), len: .8 + Math.min(4, depth[i]) * .95 + rr() * .9, a: Math.hypot(t.x, t.z) * .034 + rr() * .1 }));
    for (const k in PROP) PROP[k].l = []; const names = PB[isl.biome]; T.forEach((t, i) => { if (t.pier || t.s || t.it || t.bounce || Math.hypot(t.x, t.z) < 1.2 || rr() > .4) return; const n = names[rr() * names.length | 0], p = PROP[n]; if (p.l.length < 70) { const o = { i, s: lerp(p.s[0], p.s[1], rr()), r: rr() * TAU, x: (rr() - .5) * .3, z: (rr() - .5) * .3, n, on: true }; p.l.push(o); PT[i].prop = o; } });
    L = {}; ['coin', 'gem', 'urn', 'cross', 'chest', 'star'].forEach(k => { L[k] = isl.items.filter(o => o.k === k); }); L.big = T.map((t, i) => i).filter(i => T[i].bounce);
    ST.at = L.star[0] || null; ST.held = 0; star.visible = !!ST.at; star.scale.setScalar(1);
    chests.forEach((o, i) => { const c = L.chest[i]; o.visible = !!c; if (c) { o.position.set(c.x, 0, c.z); o.rotation.y = 0; o.userData.open = 0; o.userData.lid.rotation.x = 0; o.scale.setScalar(1); } });
    asm = 0; lastP = -1;
  }
  let lastP = -1; const back = u => { const c = 1.7; u = clamp(u, 0, 1) - 1; return u * u * ((c + 1) * u + c) + 1; };
  function sync(dt) {
    const T = isl.T; asm += dt; const ty = []; caps.count = cols.count = Math.min(NMAX, T.length);
    for (let i = 0; i < caps.count; i++) {
      const t = T[i], o = PT[i]; if (t.s === 3 || t.pier) { caps.setMatrixAt(i, ZERO); cols.setMatrixAt(i, ZERO); ty.push(t.pier && t.s !== 3 ? 0 : -99); continue; }
      const u = back((asm - o.a) / .5), k = clamp((asm - o.a) / .3, 0, 1); let y = t.h + t.y - (1 - u) * 3.2 - (t.s === 1 ? .11 * Math.exp(-t.t * 9) * Math.cos(t.t * 26) : 0), x = t.x, z = t.z; cc.copy(o.c);
      if (t.s === 1) { const v = t.t / t.d; y -= .07 * v; const j = v * v * .035; x += Math.sin(now * 47 + i * 2) * j; z += Math.cos(now * 53 + i * 3) * j; cc.lerp(HOT, Math.min(1, v * 1.15)); if (v > .72) cc.lerp(HOT2, (.5 + .5 * Math.sin(now * 26)) * .6); }
      else if (t.s === 2) cc.lerp(HOT, .75).multiplyScalar(Math.max(0, 1 - t.t * .75));
      put(caps, i, x, y, z, t.rx, 0, t.rz, k); caps.setColorAt(i, cc); put(cols, i, x, y, z, t.rx, 0, t.rz, k, o.len * k, k); cc.copy(o.r); if (t.s === 1) cc.lerp(HOT, t.t / t.d * .45); else if (t.s === 2) cc.multiplyScalar(Math.max(0, 1 - t.t * .6)); cols.setColorAt(i, cc); ty.push(k < .4 ? -99 : y);
    }
    caps.instanceMatrix.needsUpdate = cols.instanceMatrix.needsUpdate = true; if (caps.instanceColor) { caps.instanceColor.needsUpdate = cols.instanceColor.needsUpdate = true; }
    for (const k in PROP) { const p = PROP[k]; p.m.count = p.l.length; p.l.forEach((o, n) => { const t = T[o.i], y = ty[o.i]; if (!o.on || y < -90) p.m.setMatrixAt(n, ZERO); else put(p.m, n, t.x + o.x, y, t.z + o.z, t.rx, o.r + Math.sin(now * 1.3 + o.r) * .05, t.rz, o.s * clamp((asm - PT[o.i].a - .3) / .3, 0, 1)); }); p.m.instanceMatrix.needsUpdate = true; }
    const item = (m, l, f) => { m.count = l.length; l.forEach((o, n) => { const y = ty[o.i]; if (!o.on || (y < -90 && !o.fly)) m.setMatrixAt(n, ZERO); else f(o, n, y < -90 ? 0 : y, clamp((asm - PT[o.i].a - .35) / .3, 0, 1)); }); m.instanceMatrix.needsUpdate = true; };
    item(coins, L.coin, (o, n, y, k) => put(coins, n, o.x, (o.fly ? lerp(y, run.p.y, o.fly) : y) + .36 + Math.sin(now * 3 + o.ph) * .05, o.z, 0, now * 3.2 + o.ph, 0, k)); item(gems, L.gem, (o, n, y, k) => put(gems, n, o.x, y + .42 + Math.sin(now * 2.6 + o.ph) * .06, o.z, 0, now * 1.8 + o.ph, 0, k, k * 1.35, k));
    item(urns, L.urn, (o, n, y, k) => put(urns, n, o.x, y, o.z, 0, o.ph, 0, k)); item(crosses, L.cross, (o, n, y, k) => put(crosses, n, o.x, y, o.z, 0, o.ph, 0, k)); bigs.count = L.big.length; L.big.forEach((i, n) => { const t = T[i], y = ty[i]; if (y < -90) bigs.setMatrixAt(n, ZERO); else { const q = t.usedT ? Math.max(0, 1 - (now - t.usedT) * 2.2) : 0, w = Math.sin(q * 14) * q * .35; put(bigs, n, t.x, y, t.z, t.rx, i, t.rz, (1 + w) * clamp((asm - PT[i].a - .3) / .3, 0, 1), (1 - w) * clamp((asm - PT[i].a - .3) / .3, 0, 1), (1 + w) * clamp((asm - PT[i].a - .3) / .3, 0, 1)); } }); bigs.instanceMatrix.needsUpdate = true;
    chests.forEach((o, i) => { const c = L.chest[i]; if (!c) return; const y = ty[c.i], d = o.userData, t = T[c.i]; o.visible = y > -90; o.position.y = y; o.rotation.x = t.rx; o.rotation.z = t.rz; const k = clamp((asm - PT[c.i].a - .35) / .35, 0, 1); o.scale.setScalar(Math.max(.001, back(k))); if (!c.on) d.open = Math.min(1, d.open + dt * 5); d.lid.rotation.x = -back(d.open) * 1.9; d.l.material.opacity = (1 - d.open) * (.42 + .12 * Math.sin(now * 3)); d.g.material.opacity = d.open ? Math.max(0, .9 - d.open * .5) : .5 + .12 * Math.sin(now * 4); });
  }

  function starSync(dt) {
    if (!star.visible) return; ST.core.rotation.y += dt * 1.3; ST.core.rotation.x = Math.sin(now * .9) * .3; const b = 1 + Math.sin(now * 3.1) * .07; ST.g1.scale.setScalar(3.4 * b); ST.g2.scale.setScalar(1.5 * b);
    if (st === 'end') return; if (ST.at && ST.at.on) { const t = isl.T[ST.at.i], k = clamp((asm - PT[ST.at.i].a - .4) / .5, 0, 1); star.position.set(ST.at.x + isle.position.x, t.h + t.y + .95 + Math.sin(now * 1.7) * .1 + isle.position.y, ST.at.z + isle.position.z); star.scale.setScalar(Math.max(.001, back(k)) * 1.25); ST.beam.material.opacity = .5; }
    else if (run.got) { ST.held = Math.min(1, ST.held + dt * 3); vp.copy(hero.position); vp.y += 1.62 + Math.sin(now * 4) * .05; star.position.lerp(vp, Math.min(1, dt * 14)); star.scale.setScalar(lerp(1.25, .8, ST.held)); ST.beam.material.opacity *= .9; } else star.visible = false;
  }

  /* ================= 탐험가 움직임 ================= */
  let ph = 0, face = -Math.PI / 2, sq = 0; const neck = new V3();
  function heroSync(dt) {
    const p = run.p, v = Math.hypot(p.vx, p.vz), k = clamp(v / 5, 0, 1.3), air = p.air || p.dead; if (st === 'play' || st === 'over') hero.position.set(p.x, p.y, p.z); if (st === 'play' && me.up.shoes > 1 && !air && k > .5 && (sparkT -= dt) < 0) { sparkT = .07; burst(p.x, .06, p.z, 1, [BOOT[me.up.shoes], '#ffffff'], { v: .7, up: 1.3, s: .05, l: .4 }); }
    let d = (p.a - face) % TAU; d = d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d; face += d * Math.min(1, dt * 16); hero.rotation.set(0, -face, 0); if (p.dead) { hero.rotation.z = p.dead * 5; hero.rotation.x = p.dead * 3; }
    ph += dt * (4 + v * 3.1); sq = Math.max(0, sq - dt * 5); const s = Math.sin(ph), run_ = air ? 0 : k; hero.scale.set(1 + sq * .22, 1 - sq * .28, 1 + sq * .22); if (run.has('rope') && p.inv > 0) hero.visible = (now * 14 | 0) % 2 === 0; else hero.visible = true;
    if (p.edge && !air) { H.arms[0].rotation.x = -1.7 + Math.sin(now * 22) * .5; H.arms[1].rotation.x = 1.7 + Math.sin(now * 22) * .5; H.legs[0].rotation.z = H.legs[1].rotation.z = 0; H.body.rotation.z = Math.sin(now * 13) * .16; H.scarf.forEach(o => { o.visible = hero.visible; }); } else {
    H.legs[0].rotation.z = air ? .9 : s * 1.05 * run_; H.legs[1].rotation.z = air ? -.8 : -s * 1.05 * run_; H.arms[0].rotation.z = air ? 2.5 : -s * 1.1 * run_; H.arms[1].rotation.z = air ? 2.2 : s * 1.1 * run_; H.arms[0].rotation.x = air ? -.5 : -.12; H.arms[1].rotation.x = air ? .5 : .12; }
    H.body.position.y = air ? 0 : Math.abs(Math.cos(ph)) * .07 * run_ + (1 - run_) * Math.sin(now * 2.4) * .012; if (!p.edge || air) H.body.rotation.z = -.2 * run_ + (air ? .1 : 0); H.head.rotation.z = .12 * run_; H.sack.scale.setScalar(.75 + Math.min(1.5, run.loot / 70)); H.sack.position.x = -.2 - Math.min(.2, run.loot / 420);
    neck.set(-.13, .6 + H.body.position.y, 0).applyEuler(hero.rotation).add(hero.position); let a = neck; H.scarf.forEach((o, i) => { const u = o.userData; u.y -= dt * .9; u.x += Math.sin(now * 5 + i) * dt * .15; const x = u.x - a.x, y = u.y - a.y, z = u.z - a.z, l = Math.hypot(x, y, z) || 1, m = .115; if (l > m || l < .05) u.set(a.x + x / l * m, a.y + y / l * m, a.z + z / l * m); o.position.copy(u); o.rotation.set(0, -Math.atan2(z, x), Math.asin(clamp(y / l, -1, 1)), 'YZX'); o.visible = hero.visible; a = u; });
  }

  /* ================= 카메라 ================= */
  const look = new V3(0, 0, -3), camP = new V3(); let W = 1, HH = 1, D = 20, zoom = 1; const TILT = 1;
  function resize() { const r = root.getBoundingClientRect(); W = Math.max(1, r.width); HH = Math.max(1, r.height); gl.setPixelRatio(Math.min(devicePixelRatio || 1, QUAL)); gl.setSize(W, HH, false); cam.aspect = W / HH; shifted = false; cam.clearViewOffset(); const t = Math.tan(cam.fov * Math.PI / 360); D = clamp(Math.max(7.9 / (2 * t * cam.aspect), 12 / (2 * t)), 11, 26); cam.updateProjectionMatrix(); }
  function camera(dt) {
    const p = run.p; let tx = 0, ty = 0, tz = -2, d = D, ti = TILT, k = 4.5;
    if (st === 'play') { tx = p.x * .86 + p.vx * .22; tz = p.z + p.vz * .3 - (cam.aspect < 1 ? 2.1 : .9); ty = 0; }
    else if (st === 'over' && overT > .55) { tx = ship.position.x * .6; tz = 1.2 + (cam.aspect < 1 ? 3.4 : 1.6); ty = -.6; d = D * .82; ti = .72; k = 2.2; } else if (st === 'over' || p.dead) { tx = p.x; tz = p.z; ty = Math.max(-5, p.y * .6); d = D * .82; k = 3; }
    else if (st === 'intro') { tx = ship.position.x * .35 + Math.sin(now * .22) * .5; tz = introZ; d = D * (cam.aspect < .8 ? .9 : 1.24); ti = .62 + Math.sin(now * .17) * .03; ty = 1; k = 3; }
    else if (st === 'end') { const u = smooth((endT - .6) / 1.8); tx = ship.position.x; ty = ship.position.y * .5 + endOff; tz = ship.position.z - 2 - u * 1.2; d = D * lerp(.86, HH < 520 ? 1.5 : 1.12, u); ti = lerp(.78, .34, u); k = 4; }
    else if (st === 'sail') { tx = ship.position.x * .55; ty = ship.position.y * .5; tz = ship.position.z - 3; d = D * .86; ti = .78; k = 3.4; }
    zoom += ((slowT > 0 ? .9 : 1) - zoom) * Math.min(1, dt * 8); look.x += (tx - look.x) * Math.min(1, dt * k); look.y += (ty - look.y) * Math.min(1, dt * k); look.z += (tz - look.z) * Math.min(1, dt * k); camK.d += (d - camK.d) * Math.min(1, dt * 3); camK.t += (ti - camK.t) * Math.min(1, dt * 3);
    const q = camK.d * zoom, s = CALM ? 0 : shake * shake * .5; camP.set(look.x + Math.sin(now * 51) * s, look.y + Math.sin(camK.t) * q + Math.cos(now * 47) * s, look.z + Math.cos(camK.t) * q); cam.position.copy(camP); cam.lookAt(look.x, look.y, look.z);
    if (st === 'end') { cam.updateMatrixWorld(); vp.copy(ship.position); vp.y += 1.2; vp.project(cam); endOff = clamp(endOff + (vp.y - (HH < 520 ? .3 : .12)) * Math.min(1, dt * 4) * 5 * smooth((endT - .3) / .8), -9, 6); }
    const sh = st === 'intro' && W > HH && HH < 520; if (sh !== shifted) { shifted = sh; if (sh) cam.setViewOffset(W, HH, -W * .23, 0, W, HH); else cam.clearViewOffset(); }   // 가로로 든 폰: 항구 글자가 왼쪽이라 섬을 오른쪽으로
    sun.position.set(look.x - 5, look.y + 13, look.z + 5); sun.target.position.copy(look); rim.target.position.copy(look); skyFit(look.x * .0035, -look.z * .003 + sky0);
  }
  const camK = { d: 16, t: .62 }; let QUAL = 2, sky0 = 0, introZ = -2, endOff = 0, shifted = false;
  function frameIntro(dt) {                                 // 첫 화면 — 부두에 선 탐험가가 버튼 바로 위에 오게 화면 크기에 맞춰 앞뒤로 옮긴다
    const b = $('.pg-port').getBoundingClientRect(), r = root.getBoundingClientRect(), side = W > HH && HH < 520, want = side ? -.62 : 1 - 2 * (b.top - r.top - Math.min(30, HH * .03)) / HH;
    vp.set(.2, 0, 2.6).project(cam); introZ = clamp(introZ + (want - vp.y) * Math.min(1, dt * 5) * 6, -9, 6);
  }

  /* ================= 글자 층 ================= */
  const ICO = {
    boots: 'M8 3.5h5v8.500l5.200 2.2a2.800 2.8 0 0 1 1.8 2.6v2.700H6.500v-9zM6.500 16.5H20M8 7h5', hat: 'M3 16.5c2.500 2 15.5 2 18 0M7 15.5C6.500 9.5 8.5 6 12 6s5.500 3.5 5 9.5M15.500 8c1-3.5 3-5 5-5-.2 3-1.7 5.5-4.2 7', magnet: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15.500 8.5 13.3 13.3 8.5 15.5l2.200-4.8z', shoes: 'M3 17.5h15.500a2.500 2.5 0 0 0 2-4L15.500 10l-2.5-4-4 2.5V13H3zM3 6.5h4M2 9.5h4M12 9.5l2-1.2', rope: 'M12 13.5a4.500 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9zM12 13.5V21M9 21h6M9.500 6l5 6M14.500 6l-5 6', glove: 'M7 21v-6L5 11.5a1.600 1.6 0 0 1 2.7-1.7L9 11.5V5a1.400 1.4 0 0 1 2.8 0v4V4a1.400 1.4 0 0 1 2.8 0v5.500V6a1.400 1.4 0 0 1 2.8 0v9l-1.4 6z', moon: 'M14 4.5A7.500 7.5 0 1 0 19.5 14 6 6 0 0 1 14 4.5zM18 4.5v3M16.500 6h3', glass: 'M6 3.5h12M6 20.5h12M7.500 3.5c0 5 9 6.5 9 8.5s-9 3.5-9 8.5M16.500 3.5c0 5-9 6.5-9 8.5s9 3.5 9 8.5'
  };
  const svg = id => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICO[id]}"/></svg>`, el = { bank: $('.pg-bank b'), loot: $('.pg-loot'), n: $('.pg-no'), rel: $('.pg-rels'), relic: $('.pg-relic'), ban: $('.pg-ban'), tip: $('.pg-tip'), arrow: $('.pg-arrow'), snd: $('.pg-snd'), pops: $('.pg-pops'), port: $('.pg-port'), res: $('.pg-res'), shop: $('.pg-shop'), purse: $('.pg-purse b'), way: $('.pg-way'), end: $('.pg-end'), fade: $('.pg-fade') };
  const pops = [...Array(9)].map(() => { const e = document.createElement('span'); el.pops.appendChild(e); return { e, t: 9 }; }); let pi = 0;
  function pop(txt, x, y, z, cls) { const o = pops[pi++ % pops.length]; o.t = 0; o.p = new V3(x, y, z); o.e.textContent = txt; o.e.className = cls || ''; }
  const nth = n => n >= LAST ? BNAME.end : n === 1 ? '첫 섬' : n + '번째 섬', nf = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); let shownBank = 0, shownLoot = -1, relN = -1;
  function hud(dt) {
    if (Math.abs(shownBank - run.bank) > .5) { shownBank += (run.bank - shownBank) * Math.min(1, dt * 7); if (Math.abs(shownBank - run.bank) < 1) shownBank = run.bank; el.bank.textContent = nf(shownBank); } const l = st === 'play' ? run.loot : 0; if (l !== shownLoot) { shownLoot = l; el.loot.textContent = l ? '+' + nf(l) : ''; el.loot.classList.remove('hit'); void el.loot.offsetWidth; el.loot.classList.add('hit'); }
    if (relN !== run.list.length + run.L * 100 + run.has('rope') * 7) { relN = run.list.length + run.L * 100 + run.has('rope') * 7; el.n.innerHTML = run.final ? BNAME.end : `섬 <b>${run.L}</b> / ${LAST}`; const c = {}; if (run.has('rope')) c.rope = run.has('rope'); run.list.forEach(id => { c[id] = run.has(id); }); el.rel.innerHTML = Object.keys(c).filter(id => c[id] > 0).map(id => `<i>${svg(id)}${c[id] > 1 ? '<u>' + c[id] + '</u>' : ''}</i>`).join(''); }
    for (const o of pops) { if (o.t > 1) { if (o.e.style.opacity !== '0') o.e.style.opacity = 0; continue; } o.t += dt * 1.15; vp.copy(o.p); vp.y += .9 + o.t * .9; vp.project(cam); o.e.style.transform = `translate(-50%,-50%) translate(${((vp.x + 1) / 2 * W).toFixed(1)}px,${((1 - vp.y) / 2 * HH).toFixed(1)}px) scale(${(.7 + .3 * back(o.t * 5)).toFixed(3)})`; o.e.style.opacity = clamp((1 - o.t) * 3, 0, 1); }
    vp.set(DOCK.x - 1, .5, 1.4).project(cam); const off = st === 'play' && run.left && (vp.y < -.93 || Math.abs(vp.x) > .97), a = el.arrow; a.classList.toggle('on', off); if (off) { const x = clamp((vp.x + 1) / 2 * W, 40, W - 40); a.style.transform = `translate(-50%,0) translate(${x.toFixed(1)}px,0)`; }
  }
  /* 우주 지도 — 섬 열 개와 끝에서 빛나는 별. at: 배가 있는 섬, far: 가 본 데까지 */
  function chart(box, at, far) { let h = '<div class="ln"><i style="width:' + clamp((Math.max(far, at) - 1) / (LAST - 1) * 100, 0, 100) + '%"></i></div>'; for (let i = 1; i <= LAST; i++) h += `<span class="${i === LAST ? 'z' : ''}${i <= far ? ' f' : ''}" style="left:${(i - 1) / (LAST - 1) * 100}%"></span>`; box.innerHTML = h + `<em style="left:${(at - 1) / (LAST - 1) * 100}%"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15h18l-3 5H6zM11 13V3l7 10zM9 13V6l-5 7z"/></svg></em>`; }
  function port(res) {                                      // 항구 — 지난 항해 결과, 지도, 배 키우기
    const first = !me.runs; root.classList.toggle('first', first); el.purse.textContent = nf(me.gold); chart($('.pg-chart'), 1 + me.up.sail, me.far);
    $('.pg-purse span').textContent = res && me.runs > 1 ? '이번 항해 +' + nf(res.bank) : '금화로 배를 키우면 더 멀리 가요';
    if (!first) el.res.innerHTML = res ? `<b>${nth(res.L)}에서 떨어졌어요</b><span>${res.rec && me.runs > 1 ? '지금까지 가장 멀리 갔어요' : LAST - res.L > 1 ? '우주의 끝까지 ' + (LAST - res.L) + '개 남았어요' : '우주의 끝이 코앞이에요'}</span>` : `<b>${me.runs + 1}번째 항해</b><span>${nth(me.far)}까지 가 봤어요</span>`;
    el.shop.innerHTML = UP.map(u => { const n = me.up[u.id], max = n >= u.p.length, ok = !max && me.gold >= u.p[n]; return `<button type="button" data-u="${u.id}" class="${max ? 'max' : ok ? 'ok' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICU[u.id]}"/></svg><b>${u.n}</b><span>${u.t}</span><i>${u.p.map((_, i) => `<u class="${i < n ? 'on' : ''}"></u>`).join('')}</i><em>${max ? '다 키웠어요' : '<q></q>' + nf(u.p[n])}</em></button>`; }).join('');
  }
  const ICU = { shoes: 'M3 17.5h15.5a2.500 2.5 0 0 0 2-4L15.500 10l-2.5-4-4 2.5V13H3zM3 6.5h4M2 9.5h4M12 9.5l2-1.2', rope: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8.5a3.500 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zM12 4v4.500M12 15.5V20M4 12h4.500M15.500 12H20', sail: 'M12 3v18M12 4c5 2 7 6 7.5 11H12zM12 7c-3.5 1.5-5.5 4.5-6 8h6M4 18.5h16l-2 2.5H6z' };
  function buy(id, b) {
    const u = UP.find(x => x.id === id), n = me.up[id]; if (st !== 'intro' || n >= u.p.length) return; if (me.gold < u.p[n]) { SND.init(); SND.no(); b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); return; }
    SND.init(); SND.buy(); me.gold -= u.p[n]; me.up[id]++; keep(); const s = run.seed, g = id === 'sail'; run = new Run(s, me.up); if (g) { mount(run); vp.set(0, 0, 0); } else { isl = run.isl; mount(run); asm = 5; } dress(me.up); relN = -1; port(portRes);
    if (id === 'shoes') { sq = 1; ring(hero.position.x, 0, hero.position.z, 1.5, '#ffcf7a', .5); burst(hero.position.x, .1, hero.position.z, 16, [BOOT[me.up.shoes], '#fff2b0'], { v: 2.4, up: 3.4, s: .07, l: .7 }); } else { burst(ship.position.x, 1, ship.position.z, 26, ['#ffd84d', '#fff2b0', '#ffb27d'], { v: 3, up: 4.5, s: .08, l: .9, w: 1.4 }); ring(ship.position.x, .4, ship.position.z, 2.4, '#ffcf7a', .6); }
    const c = el.shop.querySelector(`[data-u="${id}"]`); if (c) c.classList.add('hit');
  }
  let portRes = null; el.shop.addEventListener('click', e => { const b = e.target.closest('button'); if (b) buy(b.dataset.u, b); });
  let relT = 0; function relic(r, again) { el.relic.innerHTML = svg(r.id) + `<b>${r.n}</b><span>${r.t}</span>`; el.relic.classList.add('on'); clearTimeout(relT); relT = setTimeout(() => el.relic.classList.remove('on'), 2300); }
  let banT = 0; function banner() { el.ban.innerHTML = `<b>${BNAME[run.isl.biome]}</b>` + (BHINT[run.isl.biome] ? `<span>${BHINT[run.isl.biome]}</span>` : ''); el.ban.classList.add('on'); clearTimeout(banT); banT = setTimeout(() => el.ban.classList.remove('on'), 2100); }
  let tipT = 0; function tip(t, s) { el.tip.textContent = t; el.tip.classList.add('on'); clearTimeout(tipT); if (s) tipT = setTimeout(() => el.tip.classList.remove('on'), s * 1000); }
  function setSt(s) { st = s; root.dataset.st = s; document.documentElement.classList.toggle('pg-on', s === 'play' || s === 'sail' || s === 'over'); }

  /* ================= 흐름 ================= */
  const seed0 = () => (rand() * 1e9 | 0) + 1;
  function fresh(s) { mount(new Run(s || seed0(), me.up)); dress(me.up); star.visible = !!ST.at; ship.position.copy(DOCK); ship.rotation.set(0, 0, 0); isle.position.set(0, 0, 0); isle.visible = true; const p = run.p; hero.position.set(p.x, 0, p.z); H.scarf.forEach(o => o.userData.copy(hero.position)); shownBank = 0; el.bank.textContent = '0'; slow = 1; slowT = 0; shake = 0; relN = -1; hero.visible = true; face = -Math.PI / 2; H.body.rotation.set(0, 0, 0); }
  function begin() {                                        // 출항 — 항구에 떠 있던 그 섬에서 바로 시작한다
    if (st !== 'intro') return; SND.init(); toTop(); setSt('play'); banner(); run.list.slice(-1).forEach(id => relic(RELICS.find(r => r.id === id)));
    if (tipN < 2) tip(matchMedia('(hover: none)').matches ? '화면을 끌면 달려요' : '방향키나 마우스로 끌어서 달리세요');
  }
  const toTop = () => { try { scrollTo({ top: 0, behavior: 'instant' }); } catch (e) { scrollTo(0, 0); } };
  function toPort(res) { portRes = res; fresh(); overT = 0; setSt('intro'); port(res); camK.d = D * (cam.aspect < .8 ? .9 : 1.24); camK.t = .62; look.set(.6, 1, introZ); for (let i = 0; i < 40; i++) { camera(.05); cam.updateMatrixWorld(); frameIntro(.05); } }
  function events() {
    for (const e of run.ev) {
      const T = isl.T, t = e.i !== undefined ? T[e.i] : null;
      if (e.k === 'crack') { const o = PT[e.i].prop; if (o && o.on && run.p.on === e.i) { o.on = false; burst(t.x, .2, t.z, 9, PROP[o.n].c, { v: 2.2, up: 3.2, s: .075, l: .5 }); } }
      else if (e.k === 'tile') { burst(t.x, -.1, t.z, 3, [PAL[isl.biome].rock, '#ff8a4a'], { v: 1, up: .8, s: .09, l: .7, w: .7 }); if (Math.hypot(t.x - run.p.x, t.z - run.p.z) < 6) SND.tile(); if (tipN < 2 && run.L === 1 && !run.got && !run.told) { run.told = true; tip('밟은 땅은 무너져요', 2.4); } }
      else if (e.k === 'coin') { SND.coin(e.n); burst(e.x, .4, e.z, 4, ['#ffd84d', '#fff2b0'], { v: 1.4, up: 2, s: .05, l: .35 }); if (e.n > 4 && e.n % 5 === 0) pop(e.n + '연속', e.x, .3, e.z, 'gold'); }
      else if (e.k === 'gem') { SND.gem(); burst(e.x, .4, e.z, 10, ['#ff8cc4', '#ffd0e8', '#ffffff'], { v: 2.4, up: 3, s: .06 }); pop('+' + e.v, e.x, .3, e.z, 'pink'); }
      else if (e.k === 'urn' || e.k === 'cross') { SND.urn(); burst(e.x, .25, e.z, 10, e.k === 'urn' ? ['#d9774a', '#b85a34', '#ffe0a8'] : ['#f3cf7e', '#d9a85a'], { v: 2.8, up: 3.4, s: .09 }); burst(e.x, .35, e.z, 6, ['#ffd84d'], { v: 1.6, up: 4, s: .06 }); pop('+' + e.v, e.x, .3, e.z, 'gold'); shake = Math.max(shake, .22); }
      else if (e.k === 'chest') { SND.chest(); slow = .28; slowT = .42; shake = .45; ring(e.x, 0, e.z, 3.2, '#ffcf7a', .6); burst(e.x, .4, e.z, 26, ['#ffd84d', '#fff2b0', '#ff9a4a'], { v: 3.4, up: 6, s: .085, l: 1 }); if (e.r) relic(e.r); pop('+' + e.v, e.x, .6, e.z, 'gold big'); if (tipN < 2) tip('이제 배로 돌아가세요', 2.8); }
      else if (e.k === 'hop') SND.hop(); else if (e.k === 'land') { SND.land(); sq = 1; burst(run.p.x, .05, run.p.z, 5, [PAL[isl.biome].cap[1], '#ffffff'], { v: 1.6, up: 1.2, s: .055, l: .35 }); }
      else if (e.k === 'bounce') { SND.bounce(); t.usedT = now; sq = 1; ring(t.x, .3, t.z, 1.4, '#ff8aa0', .4); } else if (e.k === 'close') { SND.close(); pop('아슬아슬', run.p.x, .5, run.p.z, 'hot'); }
      else if (e.k === 'fall') { SND.fall(); slow = .5; slowT = .5; burst(run.p.x, 0, run.p.z, 8, ['#ffffff', '#ffb27d'], { v: 1.6, up: 2.4, s: .06 }); }
      else if (e.k === 'rope') { SND.rope(); H.scarf.forEach(o => o.userData.set(run.p.x, .5, run.p.z)); ring(run.p.x, 0, run.p.z, 2, '#ffe0a8', .5); burst(run.p.x, .3, run.p.z, 14, ['#ffe0a8', '#ffffff'], { v: 2, up: 3 }); pop('살았다', run.p.x, .7, run.p.z, 'gold big'); }
      else if (e.k === 'board') { SND.board(); pop((e.all ? '싹쓸이 ' : '') + '+' + nf(e.v), run.p.x, 1.2, run.p.z, 'gold big'); sail(); } else if (e.k === 'over') over(e);
      else if (e.k === 'star') { SND.star(); slow = .22; slowT = .6; shake = .7; ring(e.x, 0, e.z, 6, '#fff0c0', .9); ring(e.x, .3, e.z, 3.4, '#ffd98a', .6); burst(e.x, .8, e.z, 40, ['#fff7d6', '#ffe08a', '#ffffff'], { v: 5, up: 6, s: .09, l: 1.2 }); tip('별을 들고 배로 뛰세요', 3); }
      else if (e.k === 'nostar') tip('별을 찾아야 떠날 수 있어요', 2.2); else if (e.k === 'clear') { SND.board(); finish(); }
    } run.ev.length = 0;
  }
  const from = new V3(), ease = u => { u = clamp(u, 0, 1); return u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; };
  function sail() { setSt('sail'); sailT = 0; from.copy(hero.position); run.wave = null; isl.T.forEach(t => { if (!t.pier && t.s === 0) { t.s = 1; t.t = 0; t.d = .15 + rand() * .75; } }); el.tip.classList.remove('on'); tipN++; try { localStorage.setItem('ego_pg_tip', tipN); } catch (e) { } chart(el.way, run.L, Math.max(me.far, run.L)); }
  let swapped = false; const DECK = new V3(0, .66, .75);
  function sailing(dt) {
    sailT += dt; const t = sailT, u1 = clamp(t / .36, 0, 1), go = ease((t - .3) / .95), come = clamp((t - 1.2) / 1, 0, 1), arr = 1 - Math.pow(1 - come, 3); if (t < 1.2) run.tiles(dt);
    const lift = Math.sin(clamp((t - .25) / 1.95, 0, 1) * Math.PI), sway = Math.sin(clamp((t - .3) / 1.8, 0, 1) * TAU); ship.position.set(DOCK.x - lift * 1.9, DOCK.y + lift * 1.7, DOCK.z - lift * 1.2); ship.rotation.set(lift * -.16, 0, sway * .16); vp.copy(DECK).applyEuler(ship.rotation).add(ship.position);
    if (u1 < 1) { hero.position.lerpVectors(from, vp, u1); hero.position.y += Math.sin(u1 * Math.PI) * .9; } else if (t < 2.12) hero.position.copy(vp); else { const q = clamp((t - 2.12) / .28, 0, 1), p = run.p; hero.position.lerpVectors(vp, from.set(p.x, 0, p.z), q); hero.position.y += Math.sin(q * Math.PI) * .7; }
    run.p.a = t < 2.1 ? -Math.PI / 2 : run.p.a; const sp = lift * 34; for (let i = 0; i < NS; i++) { starP[i * 3 + 2] += sp * dt; if (starP[i * 3 + 2] > 26) starP[i * 3 + 2] -= 70; } stars.geometry.attributes.position.needsUpdate = true; rockD.forEach(r => { r.z += sp * .8 * dt; if (r.z > 16) { r.z -= 50; r.x = ri(-22, 22); } }); sky0 += dt * lift * .02; if (sky0 > .03) sky0 = .03;
    SH.trail.forEach((s, i) => { s.material.opacity = lift * (.9 - i * .2); s.scale.setScalar((1.5 - i * .4) * (1 + lift) * (.9 + rand() * .2)); });
    if (t < 1.2) isle.position.set(0, -go * 9, go * 30); else { if (!swapped) { swapped = true; run.next(); mount(run); asm = -.55; } isle.position.set(0, -(1 - arr) * 7, -(1 - arr) * 34); if (t > 1.45 && !run.ban) { run.ban = true; banner(); } }
    if (t > .75 && !run.way) { run.way = true; const e = el.way.querySelector('em'), l = el.way.querySelector('.ln i'); void e.offsetWidth; e.style.left = l.style.width = (swapped ? run.L - 1 : run.L) / (LAST - 1) * 100 + '%'; }
    if (t > 2.4) { swapped = false; run.ban = false; isle.position.set(0, 0, 0); ship.position.copy(DOCK); ship.rotation.set(0, 0, 0); setSt('play'); sky0 *= .5; }
  }
  function settle(L, bank) { me.runs++; me.gold += bank; if (me.runs === 1) me.gold = Math.max(me.gold, UP[0].p[0]);   // 첫 항해가 빈손이어도 하나는 사 보게
    me.time += run.time; me.last = L; const rec = L > me.far; me.far = Math.max(me.far, L); keep(); return rec; }
  function over(e) { setSt('over'); overT = 0; el.tip.classList.remove('on'); const L = run.L, rec = settle(L, run.bank); run.res = { L, rec, bank: run.bank }; }
  /* 끝까지 갔다 — 배가 별을 싣고 떠오르고, 별이 하늘로 올라가 우주를 밝힌다 */
  let endT = 0, endFrom = new V3(), done = false; const mmss = s => { s = Math.round(s); return (s >= 60 ? Math.floor(s / 60) + '분 ' : '') + s % 60 + '초'; };
  function finish() {
    setSt('end'); endT = 0; endOff = 0; done = false; endFrom.copy(hero.position); el.tip.classList.remove('on'); run.wave = null; isl.T.forEach(t => { if (!t.pier && t.s === 0) { t.s = 1; t.t = 0; t.d = .15 + rand() * 1.2; } }); settle(LAST, run.bank); const n = me.runs, tm = me.time, rec = !me.best || n < me.best || (n === me.best && tm < me.bestT); me.clears++; if (rec) { me.best = n; me.bestT = tm; } keep();
    el.end.querySelector('.a').textContent = n === 1 ? '첫 항해에 해냈어요' : n + '번째 항해에 해냈어요'; el.end.querySelector('.c').textContent = '달린 시간 ' + mmss(tm) + (rec ? me.clears > 1 ? ' · 최고 기록이에요' : '' : ' · 최고 ' + me.best + '번 만에');
  }
  function ending(dt) {
    endT += dt; const t = endT, u1 = clamp(t / .36, 0, 1), go = ease((t - .3) / 2.2), up = ease((t - 1.1) / 2.2); if (t < 3) run.tiles(dt); isle.position.set(0, -go * 12, go * 20);
    ship.position.set(DOCK.x - go * 2, DOCK.y + go * 1.2 + Math.sin(now * 1.1) * .1, DOCK.z - go * 1.4); ship.rotation.set(-.08 * go, go * .5, Math.sin(now * .8) * .05); vp.copy(DECK).applyEuler(ship.rotation).add(ship.position);
    if (u1 < 1) { hero.position.lerpVectors(endFrom, vp, u1); hero.position.y += Math.sin(u1 * Math.PI) * .9; } else hero.position.copy(vp); run.p.a = -Math.PI / 2 - .5 * go;
    vs.copy(hero.position); vs.y += 1.6; vp.set(0, HH < 520 ? .66 : .6, .5).unproject(cam).sub(cam.position).normalize().multiplyScalar(24).add(cam.position); star.position.lerpVectors(vs, vp, up); star.scale.setScalar(lerp(.8, clamp(D * .16, 2, 3.7), up)); ST.beam.material.opacity = 0; ST.g1.material.opacity = lerp(.75, .95, up);
    scene.backgroundIntensity = 1 + smooth((t - 2.6) / 1.4) * 1.5; hemi.intensity = 1.75 + smooth((t - 2.6) / 1.2) * 1.1; for (let i = 0; i < NS; i++) { starP[i * 3 + 2] += (go < 1 ? 14 * Math.sin(go * Math.PI) : 0) * dt; if (starP[i * 3 + 2] > 26) starP[i * 3 + 2] -= 70; } stars.geometry.attributes.position.needsUpdate = true;
    if (t > 2.9 && !done) { done = true; SND.fanfare(); el.fade.classList.add('flash'); setTimeout(() => el.fade.classList.remove('flash'), 60); el.end.classList.add('on'); for (let i = 0; i < 5; i++) burst(star.position.x, star.position.y, star.position.z, 24, ['#fff7d6', '#ffe08a', '#ffffff', '#ffb27d'], { v: 7, up: 7, s: .16, l: 2.2, g: 2, h: 1, w: 1 }); }
  }
  function again() { const c = me.clears, b = me.best, bt = me.bestT; me = Object.assign(blank(), { clears: c, best: b, bestT: bt }); keep(); el.end.classList.remove('on'); scene.backgroundIntensity = 1; hemi.intensity = 1.75; sky3(); toPort(null); }
  const sky3 = () => trophies.forEach((g, i) => { g.visible = i < me.clears; });

  /* ================= 조작 ================= */
  let joy = null; const keys = {}, KEYS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0] }, stick = $('.pg-stick'), knob = $('.pg-stick i');
  let drive = null; function dir() { if (drive) return drive(run, 1 / 60); let x = 0, y = 0; for (const k in keys) { x += KEYS[k][0]; y += KEYS[k][1]; } if (x || y) { const l = Math.hypot(x, y); return [x / l, y / l]; } if (joy) { const l = Math.hypot(joy.dx, joy.dy); if (l > 7) { const m = Math.min(1, l / 30); return [joy.dx / l * m, joy.dy / l * m]; } } return [0, 0]; }
  const pt = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', e => { if (st === 'fail' || (e.pointerType === 'mouse' && e.button)) return; if (st !== 'play' && st !== 'sail') return; if (joy) return; e.preventDefault(); const p = pt(e); joy = { id: e.pointerId, x: p[0], y: p[1], dx: 0, dy: 0 }; try { cv.setPointerCapture(e.pointerId); } catch (x) { } stick.classList.add('on'); stick.style.transform = `translate(${p[0]}px,${p[1]}px)`; knob.style.transform = ''; SND.init(); });
  cv.addEventListener('pointermove', e => { if (!joy || joy.id !== e.pointerId) return; const p = pt(e); let x = p[0] - joy.x, y = p[1] - joy.y; const l = Math.hypot(x, y), m = 48; if (l > m) { joy.x = p[0] - x / l * m; joy.y = p[1] - y / l * m; x = x / l * m; y = y / l * m; stick.style.transform = `translate(${joy.x}px,${joy.y}px)`; } joy.dx = x; joy.dy = y; knob.style.transform = `translate(${x}px,${y}px)`; if (l > 14 && st === 'play' && run.t > .6 && run.L === 1 && tipN < 2 && el.tip.textContent.indexOf('달') > 0) el.tip.classList.remove('on'); });
  const lift = e => { if (joy && joy.id === e.pointerId) { joy = null; stick.classList.remove('on'); } }; cv.addEventListener('pointerup', lift); cv.addEventListener('pointercancel', lift);
  root.addEventListener('touchmove', e => { if (st !== 'intro' && st !== 'end') e.preventDefault(); }, { passive: false }); root.addEventListener('wheel', e => { if (st === 'play' || st === 'sail') e.preventDefault(); }, { passive: false }); root.addEventListener('contextmenu', e => { if (st !== 'intro') e.preventDefault(); });
  addEventListener('keydown', e => { if (KEYS[e.code] && (st === 'play' || st === 'sail')) { e.preventDefault(); keys[e.code] = 1; if (st === 'play') el.tip.textContent.indexOf('달') > 0 && el.tip.classList.remove('on'); } else if ((e.code === 'Space' || e.code === 'Enter') && e.target.tagName !== 'BUTTON' && e.target.tagName !== 'A' && st === 'intro') { e.preventDefault(); begin(); } }); addEventListener('keyup', e => { delete keys[e.code]; }); addEventListener('blur', () => { for (const k in keys) delete keys[k]; });
  root.querySelectorAll('.pg-go').forEach(b => b.addEventListener('click', begin)); $('.pg-again').addEventListener('click', () => { if (st === 'end' && done) again(); });
  const sndIcon = () => { el.snd.classList.toggle('off', !SND.on); el.snd.setAttribute('aria-pressed', String(SND.on)); }; el.snd.addEventListener('click', () => { SND.toggle(); sndIcon(); }); sndIcon();

  /* ================= 매 장면 ================= */
  function frame(dt) {
    now += dt; if (slowT > 0) { slowT -= dt; if (slowT <= 0) slow = 1; } const d = dt * (slowT > 0 ? slow : 1); shake = Math.max(0, shake - dt * 1.6);
    if (st === 'play' || (st === 'over' && run.p.dead)) { const v = st === 'play' ? dir() : [0, 0]; if (st === 'play') { const n = d > .02 ? 2 : 1; for (let i = 0; i < n && st === 'play'; i++) run.step(d / n, v[0], v[1]); } else { overT += dt; run.p.y -= 9 * dt; run.tiles(dt * .8); } events(); if (st === 'over' && overT > 1.05 && !run.gone) { run.gone = true; el.fade.classList.add('on'); setTimeout(() => { toPort(run.res); el.fade.classList.remove('on'); }, 230); } }
    else if (st === 'sail') { sailing(dt); events(); } else if (st === 'end') ending(dt);
    const w = run.wave; SND.rumble(st === 'play' && w ? .55 : 0); if (st === 'play' && w && w.t > .4) shake = Math.max(shake, .13);
    sync(d); heroSync(d); starSync(d); if (st !== 'sail' && st !== 'end') { ship.position.y = DOCK.y + Math.sin(now * 1.3) * .06; ship.rotation.z = Math.sin(now * .9) * .025; SH.trail.forEach(s => { s.material.opacity *= .9; }); }
    SH.sails.forEach((s, i) => { const k = i ? 1 : SH.fit; s.scale.set(k, k, 1 + Math.sin(now * 2 + i) * .12); }); SH.top.scale.z = 1 + Math.sin(now * 2.2) * .12; SH.flag.rotation.y = Math.PI / 2 + Math.sin(now * 4) * .25; SH.lamp.material.opacity = .75 + Math.sin(now * 5) * .1; SH.beam.material.opacity += ((st === 'play' && run.got ? .34 + .1 * Math.sin(now * 5) : 0) - SH.beam.material.opacity) * Math.min(1, dt * 5);
    rockD.forEach((r, i) => { r.r += r.v * dt; put(rocks, i, r.x, r.y + Math.sin(now * .4 + i) * .2, r.z, r.r, r.r * .7, 0, r.s, r.s * .8, r.s); }); rocks.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < NP; i++) { const b = B[i]; if (b.l <= 0) { bits.setMatrixAt(i, ZERO); continue; } b.l -= dt; b.vy -= b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; put(bits, i, b.x, b.y, b.z, b.r + now * 6, b.r, 0, b.s * clamp(b.l / b.m * 2, 0, 1)); } bits.instanceMatrix.needsUpdate = true;
    ringM.forEach(m => { const u = m.userData; if (u.t >= 1) { m.visible = false; return; } u.t += dt / u.d; m.scale.setScalar(u.r * (1 - Math.pow(1 - u.t, 3)) + .01); m.material.opacity = 1 - u.t; });
    camera(dt); if (st === 'intro') frameIntro(dt); hud(dt);
  }
  let last = 0, seen = true, pf = { n: -30, s: 0 }; function tick(t) { requestAnimationFrame(tick); const raw = (t - last) / 1000 || 0, dt = Math.min(.045, raw); last = t; if (!seen) return; frame(dt); gl.render(scene, cam); tune(raw); }
  function tune(raw) {                                      // 느린 폰 — 화소 → 그림자 순서로 덜어 낸다. 덜어도 안 빨라지면(절전 모드) 되돌린다
    if (pf.off || raw > .2 || raw <= 0 || ++pf.n <= 0) return; pf.s += raw; if (pf.n < 70) return; const a = pf.s / pf.n; pf.n = -12; pf.s = 0; if (pf.b) { if (a > pf.b * .88) { pf.undo(); pf.off = true; return; } pf.b = 0; }
    if (a > .0225) { if (QUAL > 1.4) { const q = QUAL; pf.undo = () => { QUAL = q; resize(); }; QUAL = q > 1.7 ? 1.5 : 1.2; pf.b = a; resize(); } else if (gl.shadowMap.enabled) { pf.undo = () => { sun.castShadow = true; }; sun.castShadow = false; pf.b = a; gl.shadowMap.enabled = true; pf.last = true; } else pf.off = true; if (pf.last && !pf.b) pf.off = true; }
  }
  if ('IntersectionObserver' in window) new IntersectionObserver(x => { seen = x[x.length - 1].isIntersecting; }).observe(root);
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 80); });
  resize(); fresh(); asm = 5; setSt('intro'); camK.d = D * (cam.aspect < .8 ? .9 : 1.24); look.set(.6, 1, -2); port(null); sky3(); for (let i = 0; i < 90; i++) { camera(.05); cam.updateMatrixWorld(); frameIntro(.05); } frame(.016); gl.render(scene, cam); root.classList.add('ready');
  if (DBG) window.__pg = { set drive(f) { drive = f; }, get run() { return run; }, get st() { return st; }, fresh, begin, frame, gl, scene, cam, look, camK, mount, core, setSt, get me() { return me; }, get overT() { return overT; }, again, set me(v) { me = v; }, toPort, port, keep, finish, buy, dress, draw: () => gl.render(scene, cam), get isl() { return isl; }, hero, ship, isle, sync, D: () => D, stop() { seen = false; }, play() { seen = true; }, set asm(v) { asm = v; }, SND, sail };
  requestAnimationFrame(t => { last = t; tick(t); });
})();
