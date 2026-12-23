/* The hero: a small Los Angeles that grows out of the page, with trucks on the coast highway. */
(() => {
  'use strict';
  const T = window.TH3; if (!T || !T.supported) return;
  const { Renderer, Build, C, ID, put, panel, orbit, project, rrect, rng, clamp, smooth, mix } = T;
  const { PI, sin, cos, hypot, abs, atan2, sqrt, max, min } = Math;
  const B = 18, HALF = 6.5, LANE = 7.72, CAR = 1.26;                         // block pitch, kerb, lane centre (all measured from the block centre)
  const FOCUS = [6, 3];
  const coast = (y) => 16.4 + 1.3 * sin(y * .13 + .6) + .5 * sin(y * .31);

  /* ---------- plan ---------- */
  const plan = () => {
    const R = rng(20), L = {}, G = new Build(1 / 220);
    const tall = T.tall ?? 1, pick = (a) => a[Math.floor(R() * a.length)];
    const add = (m, x, y, o = {}) => {
      const d = hypot(x - FOCUS[0], y - FOCUS[1]), late = o.late || 0;
      (L[m] = L[m] || []).push([x, y, o.z ?? .16, o.r || 0, o.s || 1, o.c || C.white, .15 + d * .02 + R() * .22 + late]);
    };
    const palm = (x, y, z = .16) => add(R() < .55 ? 'palmA' : 'palmB', x, y, { r: R() * 6.28, s: .86 + R() * .3, c: C.navy3, z, late: .35 });
    const tree = (x, y, s = 1) => add('tree', x, y, { r: R() * 6.28, s: s * (.8 + R() * .35), c: pick([C.blue, C.navy3, C.soft]), late: .3 });
    /* ground: road level is z 0 */
    G.rect(-120, -100, 11.2, 130, 0, ID.road);
    const ys = []; for (let y = -100; y <= 130; y += 3) ys.push(y);
    ys.slice(0, -1).forEach((y0, k) => {
      const y1 = ys[k + 1], a = coast(y0), b = coast(y1);
      G.poly([[11.2, y0], [a, y0], [b, y1], [11.2, y1]], .1, ID.sand); G.poly([[a, y0], [a + .75, y0], [b + .75, y1], [b, y1]], .03, ID.white); G.poly([[a + .75, y0], [140, y0], [140, y1], [b + .75, y1]], 0, ID.water);
    });
    G.rect(11.2, -100, 12.5, 130, .16, ID.walk);
    const block = (i, j, top) => { const x = i * B, y = j * B; G.slab(rrect(x, y, HALF, HALF, 1.7), 0, .12, ID.curb, ID.line2); G.slab(rrect(x, y, HALF - .95, HALF - .95, 1), .12, .16, top); return [x, y]; };
    /* road paint */
    for (let i = -5; i <= 0; i++) for (let j = -5; j <= 6; j++) {
      const x = i * B + 9, y = j * B + 9;
      for (let k = -2; k <= 2; k++) { G.rect(x - .07, y - 9 + k * 2.3 - .6, x + .07, y - 9 + k * 2.3 + .6, .012, ID.mark); if (i < 0) G.rect(x + 9 + k * 2.3 - .6, y - .07, x + 9 + k * 2.3 + .6, y + .07, .012, ID.mark); }
      for (let k = 0; k < 6; k++) { const o = -1.9 + k * .7; G.rect(x + o, y - 3.5, x + o + .38, y - 2.5, .012, ID.mark); G.rect(x + o, y + 2.5, x + o + .38, y + 3.5, .012, ID.mark); G.rect(x - 3.5, y + o, x - 2.5, y + o + .38, .012, ID.mark); }
    }
    for (let y = -84; y < 116; y += 2.4) G.rect(9 - .07, y - .6, 9 + .07, y + .6, .013, ID.mark);
    /* ---- blocks ---- */
    const roofs = [C.navy2, C.sky, C.navy3, C.sky, C.navy2, C.soft];
    const homes = (i, j, o = {}) => {
      const [x, y] = block(i, j, ID.lawn);
      [[-2.85, -2.7, 0], [2.85, -2.7, 0], [-2.85, 2.7, PI], [2.85, 2.7, PI]].forEach(([a, b, r], k) => {
        const villa = o.villa && o.villa.includes(k), c = (o.roofs && o.roofs[k]) || pick(roofs);
        if (villa) add('villa', x + a, y + b, { r, c: pick([C.navy2, C.plum, C.white]) }); else add('house', x + a, y + b, { r, c });
        G.rect(x + a - .3, y + (r ? 4.6 : -5.85), x + a + .5, y + (r ? 5.85 : -4.6), .17, ID.white);
      });
      tree(x - .1, y - .2, .95); tree(x - 5.1, y + .1, .8); tree(x + 5.2, y - .2, .85); if (R() < .7) tree(x + .1, y + 4.6, .7);
      palm(x - 5.6, y - 5.85); if (i) palm(x + 5.6, y - 5.85); if (R() < .6) palm(x - 5.85, y + 5.4); if (R() < .4) palm(x, y - 5.85);
      add('hedge', x - .1, y - 5.2, { c: C.blue }); add('hedge', x + .1, y + 5.2, { c: C.navy3 });
    };
    const mid = (i, j, o = {}) => {
      const [x, y] = block(i, j, ID.walk);
      add('midrise', x - 2.7, y + 2.5, { c: o.c || pick([C.navy2, C.sky]), s: [1, 1, o.h || 1 + R() * .25] });
      if (o.shop) { add('shop', x + 2.3, y - 3.2, { c: C.plum, s: .84 }); add('donut', x + 2.2, y - 3.4, { r: PI / 4, c: C.pluml, z: 2.7, s: .98, late: .5 }); add('midrise', x + 3.1, y + 3.3, { r: PI / 2, c: C.sky, s: [.7, .78, .62] }); }
      else { add('midrise', x + 2.2, y - 2.9, { r: PI / 2, c: pick([C.navy2, C.sky, C.navy3]), s: [.86, .86, .8 + R() * .2] }); tree(x + 3, y + 3.2, 1.2); }
      tree(x - 3.6, y - 3.4, 1.1); tree(x - 5, y - 1.8, .9); palm(x - 5.6, y - 5.85); if (!o.shop) palm(x + .4, y - 5.85); if (R() < .6) palm(x - 5.85, y + 4.6);
    };
    const towers = (i, j, list) => {
      const [x, y] = block(i, j, ID.walk);
      list.forEach(([m, a, b, c, h = 1, r = 0, s = 1]) => add(m, x + a, y + b, { c, r, s: [s, s, m === 'midrise' ? h * .8 : h * .5 * tall], late: .1 }));
      [-5.6, 5.6].forEach((a) => { tree(x + a, y - 5.4, .8); tree(x + a, y + 5.3, .8); }); if (R() < .7) palm(x - 2.8, y - 5.85); if (R() < .7) palm(x + 2.8, y - 5.85);
    };
    homes(0, 0, { roofs: [C.navy2, C.sky, C.navy3, C.sky], villa: [3] }); homes(0, -1, { roofs: [C.sky, C.navy2, C.navy3, C.soft], villa: [1] }); homes(-1, 0, { roofs: [C.soft, C.navy2, C.sky, C.navy2], villa: [2] }); homes(-1, -1); homes(0, -2, { villa: [0, 3] }); homes(-1, -2); homes(-2, -1); homes(-2, -2);
    mid(0, 1, { shop: 1, c: C.navy2, h: .9 }); mid(-2, 0, { c: C.navy2 });
    towers(-1, 1, [['cityhall', -.4, -1.2, C.white, 1.36, 0, 1.06], ['midrise', 3.4, 3.7, C.navy2, .95, 0, .72], ['towerE', -3.4, 4, C.sky, 1.2, 0, .8]]);
    towers(0, 2, [['midrise', -2.8, -3, C.navy3, 1.1, PI / 2, .8], ['towerE', 3, -3, C.white, .95, 0, .92], ['towerC', 2.8, 3, C.navy2, 1.0, 0, .92], ['towerA', -3, 3, C.sky, 1.1, 0, .9]]);
    towers(-1, 2, [['towerB', -3, -3, C.navy2, 1.0], ['towerA', 3, -3, C.white, 1.05, 0, .92], ['towerC', 3, 3, C.navy2, 1.2], ['towerE', -3, 3, C.sky, 1.2]]);
    towers(-2, 1, [['towerE', -3, -3, C.white, 1.0], ['towerA', 3, -2.8, C.navy2, .98, 0, .9], ['midrise', -2.6, 3, C.soft, 1], ['towerB', 3.2, 3, C.soft, 1.15, 0, .9]]);
    towers(-2, 2, [['towerA', -3, -3, C.white, 1.05], ['towerC', 3, -3, C.navy3, 1.12], ['towerB', 3, 3, C.white, 1.12], ['towerE', -3, 3, C.sky, 1.1]]);
    towers(0, 3, [['towerA', -3, -3, C.navy2, 1.05], ['towerB', 3, -2.8, C.white, .9, 0, .9], ['midrise', 2.6, 3, C.navy2, 1.2], ['towerE', -3, 3, C.sky, 1.1]]);
    towers(-1, 3, [['towerC', -3, -3, C.white, 1.3], ['towerA', 3, -3, C.soft, 1.35], ['towerE', 3, 3, C.white, 1.2], ['towerB', -3, 3, C.navy2, 1.2]]);
    towers(-3, 2, [['towerB', 3, -3, C.white, 1.2], ['towerA', -3, 3, C.sky, 1.2], ['towerE', 3, 3, C.navy2, 1.2]]); towers(-2, 3, [['towerE', 3, -3, C.white, 1.2], ['towerA', -3, 0, C.sky, 1.1], ['towerC', 3, 3, C.navy2, 1.1]]);
    towers(0, 4, [['towerA', -3, -3, C.white, 1.1], ['midrise', 3, -3, C.navy2, 1.2], ['towerC', -3, 3, C.sky, 1.2]]); towers(-1, 4, [['towerE', 3, -3, C.white, 1.3], ['towerB', -3, -3, C.soft, 1.3]]);
    for (const [i, j] of [[-3, 0], [-3, 1], [-3, -1], [-2, 4], [-3, 3], [0, -3], [-1, -3], [0, 5], [-1, 5]]) (j > 2 ? mid : homes)(i, j);
    /* ---- beach and pier ---- */
    for (const y of [-61, -54, -47, -40, -33, -27, -20.5, -13.2, 9.5, 16, 22.4, 28.6, 35, 41, 47.4, 54, 60, 67]) palm(12.0, y + R() * .6 - .3);
    for (let y = -52; y < 70; y += 5.6) { if (abs(y - .6) < 5) continue; add('umbrella', 13.7 + R() * 1.2, y + R() * 1.8, { r: R() * 6.28, c: pick([C.plum, C.soft, C.navy2, C.pluml]), z: .1, late: .5 }); }
    add('guardhut', 14.3, -7.4, { c: C.plum, z: .1, r: PI, late: .4 }); add('guardhut', 14.2, -19, { c: C.navy2, z: .1, r: PI });
    const PX = 22.6, PY = .6; G.rect(12.5, PY - 1.6, 19, PY + 1.6, 1.21, ID.white); add('pier', PX, PY, { z: 0 }); add('ferrisBase', PX - .2, PY + .4, { z: 1.2, late: .2 });
    for (let x = 13; x < 19; x += 1.3) for (const s of [-1.4, 1.4]) add('carton', x, PY + s, { s: [.22, .22, 1.4], c: C.line2, z: 0 });
    add('boat', 30, 13, { r: 2.2, c: C.plum, z: -.1, late: .6 }); add('boat', 24.5, -11, { r: .5, c: C.soft, z: -.1, late: .6 }); add('boat', 34, -2, { r: 2.9, c: C.pluml, z: -.1, late: .6 }); add('boat', 25, 22, { r: 2.4, c: C.navy2, z: -.1, late: .6 });
    for (const [x, y, s, h, r, c] of [[-118, 60, 3.2, 3.4, 0, 0], [-104, 86, 3.4, 4.6, 1, 1], [-84, 104, 3.2, 3.9, 2.2, 0], [-66, 118, 3.2, 5.0, 3, 1], [-44, 124, 3.0, 4.1, 4, 0], [-22, 128, 3.0, 3.2, 5, 1], [-126, 34, 3, 2.8, 2, 1]]) add('hill', x, y, { s: [s, s, h], r, z: -1, c: c ? C.sky : C.white });
    return { L, ground: G.done('ground'), pier: [PX - .2, PY + .4, 1.2 + 4.5] };
  };

  /* ---------- lanes: rounded rectangles, driven clockwise, so nothing ever crosses ---------- */
  const lane = (x0, y0, x1, y1, r = 2.9) => {
    const seg = [[x1, y1 - r, x1, y0 + r], [x1 - r, y0, x0 + r, y0], [x0, y0 + r, x0, y1 - r], [x0 + r, y1, x1 - r, y1]], cor = [[x1 - r, y0 + r, 0], [x0 + r, y0 + r, -PI / 2], [x0 + r, y1 - r, -PI], [x1 - r, y1 - r, -PI * 1.5]], arc = r * PI / 2, parts = [];
    seg.forEach((s, k) => { parts.push([hypot(s[2] - s[0], s[3] - s[1]), (d, l) => [s[0] + (s[2] - s[0]) * d / l, s[1] + (s[3] - s[1]) * d / l]]); const c = cor[k]; parts.push([arc, (d) => { const a = c[2] - d / r; return [c[0] + r * cos(a), c[1] + r * sin(a)]; }]); });
    const len = parts.reduce((a, p) => a + p[0], 0);
    return { len, at(s) { s = (s % len + len) % len; for (const [l, f] of parts) { if (s <= l) return f(s, l); s -= l; } return parts[0][1](0, 1); } };
  };
  const around = (i0, j0, i1, j1) => lane(i0 * B - LANE, j0 * B - LANE, i1 * B + LANE, j1 * B + LANE);

  T.city = (canvas, { quality = 1 } = {}) => {
    const R = new Renderer(canvas, { shadow: quality > .7 ? 2048 : 1536 }), { L, ground, pier } = plan();
    const rows = (l) => { const a = new Float32Array(l.length * 16); l.forEach((p, i) => put(a, i, ...p)); return a; };
    const base = [R.batch(ground, 1, (() => { const a = new Float32Array(16); put(a, 0, 0, 0, 0); return a; })())];
    const still = Object.entries(L).map(([m, l]) => { const b = R.batch(m, l.length, rows(l)); if (/^palm/.test(m)) b.sway = .0022; return b; });
    /* moving things */
    const main = around(0, 0, 0, 1), V = [];
    const drive = (path, speed, list) => list.forEach(([m, c, at, logo], k) => V.push({ path, speed, m, c, s: at * path.len, logo, wb: CAR * (m === 'truck' ? 1.5 : m === 'van' ? 1.02 : .7) }));
    drive(main, 4.6, [['truck', C.plum, .12, 'logo-white'], ['car', C.white, .3], ['van', C.white, .44], ['truck', C.plum, .62, 'logo-white'], ['car', C.sky, .78], ['car', C.navy2, .93]]);
    drive(around(0, -1, 0, -1), 4.2, [['van', C.white, .05], ['car', C.plum, .45]]); drive(around(-1, 0, -1, 0), 4.2, [['truck', C.white, .3, 'logo-color'], ['car', C.sky, .8]]);
    drive(around(-1, 1, -1, 1), 4, [['car', C.white, .2], ['van', C.soft, .7]]); drive(around(0, 2, 0, 3), 4.4, [['truck', C.plum, .1, 'logo-white'], ['car', C.white, .4], ['car', C.navy2, .7]]); drive(around(-1, 2, -1, 2), 4, [['car', C.white, .5]]);
    drive(lane(10, -90, 10 + 60, 120), 0, []);
    const D = {}; for (const v of V) (D[v.m] = D[v.m] || []).push(v);
    const dyn = Object.entries(D).map(([m, l]) => ({ l, b: R.batch(m, l.length) })), wheel = R.batch('ferris', 1), cabs = R.batch('cabin', 12), clouds = R.batch('cloud', 3);
    const moving = [...dyn.map((d) => d.b), wheel, cabs];
    const cabC = [C.navy2, C.white, C.soft, C.plum];
    const SKY = [[-13, 24, 15.5, .92, .34, .30], [-26, 22, 13.2, .74, .27, .62], [-4, 34, 14.2, .8, .3, .86]];      // x, y, height, size, speed, phase
    R.sun([-1, -.66, 1.42], [-5, 9, 0], 47); R.heights([...base, ...still], -8, 12, 62);
    let grown = false, lead = V[0];
    const api = {
      R, V, cam: null, lead,
      /* t: seconds since start (drives the growth), dt: step, view: camera settings */
      frame(t, dt, view, w, h, clock = t) {
        R.time = clock * 1.3;
        for (const v of V) v.s += v.speed * dt;
        for (const { l, b } of dyn) l.forEach((v, i) => {
          const a = v.path.at(v.s + v.wb), c = v.path.at(v.s - v.wb), x = (a[0] + c[0]) / 2, y = (a[1] + c[1]) / 2, z = .012 + .012 * sin(clock * 9 + i * 2);
          v.x = x; v.y = y; put(b.data, i, x, y, z, atan2(a[1] - c[1], a[0] - c[0]), CAR, v.c, 1.15 + i * .06); v.i = i; v.b = b;
        });
        const an = clock * .16; put(wheel.data, 0, pier[0], pier[1], pier[2], 0, 1, C.white, 1.1, an);
        for (let i = 0; i < 12; i++) { const q = an + i * PI / 6; put(cabs.data, i, pier[0], pier[1] + 3.6 * cos(q), pier[2] + 3.6 * sin(q), 0, 1, cabC[i % 4], 1.35 + i * .02); }
        SKY.forEach(([x, y, z, s, sp, ph], i) => { const k = (clock * sp / 60 + ph) % 1, d = (k - .5) * 46; put(clouds.data, i, x + d, y + d, z + sin(clock * .3 + i * 2) * .25, PI / 4, s * smooth(0, .1, k) * (1 - smooth(.9, 1, k)) * smooth(.6 + i * .3, 2 + i * .3, t) + 1e-4, C.white, -1); });
        [...moving, clouds].forEach((b) => R.update(b));
        if (!grown) { R.shadowPass(still, t, R.shadowA); if (t > 4.4) grown = true; }
        R.copyShadow(); R.shadowPass(moving, t, R.shadowB, false);
        const cam = api.cam = orbit({ ...view, asp: w / h }), o = { shadow: R.shadowB, t, clock, fog: [FOCUS[0], FOCUS[1], view.near ?? 34, view.far ?? 78], dir: [-sin(view.yaw), cos(view.yaw)], alpha: 1, ao: .62 * smooth(.6, 2.6, t), spread: quality > .7 ? 1.35 : 1.1, bias: .09, shore: [16.4 + .75, 1.3, .13] };
        R.begin(0, 0, w, h); R.meshes([...base, ...still, ...moving], cam, o);
        const q = []; for (const v of V) if (v.logo && t > 1.9) panel(q, v.b.data, v.i, v.logo); R.prints(q, cam, { ...o, alpha: min(1, (t - 1.9) * 2.5) });
        R.meshes([clouds], cam, { ...o, t: 1e3, ao: 0, fog: [FOCUS[0], FOCUS[1], 60, 90], alpha: 1 });
      },
      point: (p) => project(api.cam.vp, p),
    };
    return api;
  };
})();
