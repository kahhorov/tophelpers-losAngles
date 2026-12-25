/* TopHelpers — Los Angeles County Movers, v7. No library; assets/flight.js (the camera flight of the opening shot) is loaded only where it runs. */
(() => {
  'use strict';
  let begun = false;
  const begin = () => { if (!begun) { begun = true; page(); } };
  requestAnimationFrame(() => setTimeout(begin)); setTimeout(begin, 1200);          // the picture and the words come first, behaviour follows a frame later

  function page() {

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const media = (q) => window.matchMedia(q);
  const reduceMotion = media('(prefers-reduced-motion: reduce)').matches;
  const isDesktop = () => media('(min-width: 1024px)').matches;
  const canHover = media('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const calm = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 1500 }) : setTimeout(r, 300)));
  const loaded = new Promise((r) => (document.readyState === 'complete' ? r() : window.addEventListener('load', r, { once: true })));
  const near = (el, f, margin = '600px 0px') => { const io = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { io.disconnect(); f(); } }, { rootMargin: margin }); io.observe(el); };

  /* ---------- the first screen does not wait for the rest: style.css leaves far sections folded, here they unfold one by one in quiet moments ---------- */
  Promise.all([loaded, document.fonts ? document.fonts.ready : 0]).then(async () => {
    for (const s of $$('main > :not(.hero), .ft')) { await calm(); s.style.contentVisibility = 'visible'; }
    await calm(); if (!isDesktop()) unpackMenu();
  });

  /* ---------- a copy of this page anywhere but on tophelpers.com does not lead its visitors away ---------- */
  const live = /(^|\.)tophelpers\.com$/.test(location.hostname);
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented) return;
    const href = a.getAttribute('href');
    if (!live && /^https?:/.test(href)) { e.preventDefault(); return; }
    if (href[0] !== '#' || a.closest('.fd-abc')) return;
    const target = document.getElementById(href.slice(1));
    closeMenu();
    if (!target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', href);
  });

  /* ---------- one clock for everything that follows the scroll ---------- */
  const onFrame = [];
  let queued = false;
  const runFrame = () => { queued = false; const y = window.scrollY, h = window.innerHeight; onFrame.forEach((f) => f(y, h)); };
  const queueFrame = () => { if (!queued) { queued = true; requestAnimationFrame(runFrame); } };
  window.addEventListener('scroll', queueFrame, { passive: true });
  window.addEventListener('resize', queueFrame);

  /* the header turns to glass while a dark scene fills the space behind it */
  const header = $('.site-header'), dark = $$('.hero, .sv, .ct');
  const pinned = $('.sv-pin'), framed = $('.sv-scene');
  let over = null, glass = null;
  onFrame.push((y) => {
    const h = header.offsetHeight, on = dark.find((el) => { const r = el.getBoundingClientRect(); return r.top <= 1 && r.bottom >= h; });
    if (!!on !== over) { over = !!on; root.classList.toggle('is-over', over); }
    // where words slide under the header, the glass is smoked
    const smoked = !!on && !(on.matches('.sv') && (isDesktop() || window.innerWidth < 768) && (isDesktop() ? pinned : framed).getBoundingClientRect().top > -24) && !(on === dark[0] && (y < 8 || (root.classList.contains('fly') && isDesktop())));
    if (smoked !== glass) { glass = smoked; root.classList.toggle('is-glass', glass); }
  });

  /* a left column taller than the screen stops with its last line in view */
  const tall = $('.rv-l'), setTall = () => tall.style.setProperty('--rv', `${Math.min(header.offsetHeight + 28, window.innerHeight - tall.offsetHeight - 28)}px`);
  near(tall, () => { window.addEventListener('resize', setTall); new ResizeObserver(setTall).observe(tall); }, '1200px 0px');

  /* ---------- opening shot: the door rolls up ---------- */
  const hero = $('[data-hero]'), scene = $('[data-scene]', hero), shut = $('.shut', hero);
  const picReady = (img) => (img.complete && img.naturalWidth ? img.decode().catch(() => {}) : new Promise((r) => { img.addEventListener('load', () => img.decode().then(r, r), { once: true }); img.addEventListener('error', r, { once: true }); }));
  const opened = (async () => {
    if (!root.classList.contains('move')) return;
    const imgs = $$('img', scene);
    await Promise.race([Promise.all(imgs.map(picReady)), wait(6000)]);
    if (!$('.shot-open img', scene).naturalWidth) return;      // no picture behind the door: leave it closed
    if (window.scrollY < 40) await wait(260);
    shut.classList.add('is-open');
    await wait(1850);
    shut.classList.add('is-gone');
  })();

  /* ---------- and the camera drives in: assets/flight.js draws it, the scroll holds the wheel ---------- */
  const fly = () => root.classList.contains('fly') && isDesktop();
  const pin = $('.hero-pin', hero), canvas = $('.hero-gl', hero), copy = $('.hero-copy', hero);
  let ship = null, want = 0, at = 0, raf = 0, last = 0, mx = 0, my = 0, tx = 0, ty = 0, seen = true, dirty = true;
  const fxStart = () => parseFloat(getComputedStyle($('.hero-shot', hero)).getPropertyValue('--fx')) || .5;
  const frameBox = (fx, fy, w, h) => { const fw = Math.max(w, h * 16 / 9), fh = fw * 9 / 16; return [(w - fw) * fx / w, (h - fh) * fy / h, fw / w, fh / h]; };
  const drive = (p) => { const t = clamp((p - .04) / .8, 0, 1); return t * t * (3 - 2 * t) * .72 + t * .28; };
  const worn = {}, wear = (k, v) => { if (worn[k] !== v) { worn[k] = v; hero.style.setProperty(k, v); } };
  function dress(p) {
    const gone = clamp(p / .2, 0, 1), away = gone >= 1 && seen;
    wear('--copy', (1 - gone).toFixed(3)); wear('--veil', (1 - clamp(p / .34, 0, 1)).toFixed(3));
    pin.classList.toggle('is-in-truck', p > .7);
    if (copy.inert !== away) copy.inert = away;
  }
  let fit = null;
  function sizeUp() {
    const r = canvas.getBoundingClientRect(), d = Math.min(window.devicePixelRatio || 1, 2), k = Math.min(d, 2560 / r.width);
    fit = { w: Math.round(r.width * k), h: Math.round(r.height * k), a: frameBox(fxStart(), 0, r.width, r.height), b: frameBox(.5, .5, r.width, r.height) };
  }
  function tick(now) {
    raf = 0;
    if (!fly()) return;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    const k = 1 - Math.exp(-dt * 7.5);
    const p0 = at; at += (want - at) * k; if (Math.abs(want - at) < .0004) at = want;
    mx += (tx - mx) * (1 - Math.exp(-dt * 4)); my += (ty - my) * (1 - Math.exp(-dt * 4));
    dress(at);
    const still = at === want && p0 === at && Math.abs(tx - mx) + Math.abs(ty - my) < .002;
    if (ship && seen && (!still || dirty)) {
      if (!fit) sizeUp();
      ship.size(fit.w, fit.h); ship.draw(drive(at), mx, my, fit.a, fit.b); dirty = false;
      if (!pin.classList.contains('is-live')) requestAnimationFrame(() => pin.classList.add('is-live'));
    }
    if (!still && seen) raf = requestAnimationFrame(tick);
  }
  const wake = () => { if (!raf && fly()) { last = performance.now(); raf = requestAnimationFrame(tick); } };
  onFrame.push((y, h) => {
    if (!fly()) return;
    const run = hero.offsetHeight - pin.offsetHeight; seen = y < hero.offsetHeight; if (!seen) copy.inert = false;
    want = clamp(y / Math.max(1, run), 0, 1); if (seen || at !== want) wake();
  });
  window.addEventListener('resize', () => { fit = null; dirty = true; if (!isDesktop()) { for (const k in worn) { hero.style.removeProperty(k); delete worn[k]; } copy.inert = false; } wake(); });
  copy.addEventListener('focusin', () => { if (fly() && want > .1) window.scrollTo({ top: 0, behavior: 'auto' }); });          // stepping back with the keyboard brings the form back
  if (canHover) hero.addEventListener('pointermove', (e) => { tx = clamp(e.clientX / window.innerWidth * 2 - 1, -1, 1); ty = clamp(e.clientY / window.innerHeight * 2 - 1, -1, 1); if (ship) wake(); }, { passive: true });
  async function takeOff() {
    if (!fly() || ship || takeOff.busy) return;
    takeOff.busy = true;
    try {
      if (location.protocol === 'file:' || !document.createElement('canvas').getContext('webgl2')) throw new Error('no flight here');
      await loaded; await calm();
      await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'assets/flight.js'; s.onload = ok; s.onerror = no; document.head.append(s); });
      const street = $('.shot-open img', scene), wide = street.currentSrc.replace(/-\d+\.avif$/, '-2400.avif');
      const s = await window.THFlight(canvas, { street: window.devicePixelRatio * window.innerWidth > 1700 ? wide : street.currentSrc, inside: 'assets/scenes/inside-moving-truck-2200.avif', data: 'assets/scenes/' });
      await opened;
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ship = null; pin.classList.remove('is-live'); land(); });
      ship = s; dirty = true; wake();
    } catch (err) { land(); }
  }
  /* no WebGL: the street picture comes closer and the room takes its place */
  function land() {
    if ($('.hero-in', hero)) return;
    const img = new Image(); img.className = 'hero-in'; img.alt = ''; img.src = 'assets/scenes/inside-moving-truck.webp';
    scene.append(img); pin.classList.add('is-plain');
    onFrame.push(() => { const t = drive(want); scene.style.setProperty('--zoom', (1 + t * 1.5).toFixed(3)); scene.style.setProperty('--in', clamp((t - .5) / .3, 0, 1).toFixed(3)); });
    queueFrame();
  }
  takeOff(); media('(min-width: 1024px)').addEventListener('change', takeOff);

  /* ---------- services: one truck, nine loads. The door comes down, the load changes, the door goes up ---------- */
  const sv = $('[data-sv]'), bay = $('[data-bay]', sv), loads = $$('.bay-i', bay), jobs = $$('.sv-i', sv);
  let shown = 0, aim = 0, busy = false;
  const loadPic = (i) => { const im = $('img', loads[i]); im.loading = 'eager'; return Promise.race([picReady(im), wait(2500)]); };
  async function change() {
    if (busy) return; busy = true;
    while (shown !== aim) {
      const next = aim;
      if (reduceMotion) { await loadPic(next); } else { bay.classList.add('is-shut'); await Promise.all([wait(330), loadPic(next)]); if (aim !== next) await loadPic(aim); }
      const i = aim; loads.forEach((l, n) => l.classList.toggle('is-on', n === i)); shown = i;
      if (!reduceMotion) { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); if (aim !== shown) continue; bay.classList.remove('is-shut'); await wait(300); }
    }
    bay.classList.remove('is-shut'); busy = false;
  }
  const serve = (i) => { if (i === aim) return; aim = i; jobs.forEach((j, n) => j.classList.toggle('is-on', n === i)); change(); };
  let jobAt = 0, px = 0, py = 0, rolled = 0;                      // the pointer counts only when it really moves, not when the list slides under it
  window.addEventListener('scroll', () => { rolled = performance.now(); }, { passive: true });
  onFrame.push((y, h) => {
    const r = sv.getBoundingClientRect();
    if (r.bottom < 0 || r.top > h) return;
    let i;
    if (isDesktop()) { const run = sv.offsetHeight - h; if (run < 40) return; i = clamp(Math.floor(-r.top / run * jobs.length), 0, jobs.length - 1); }
    else { const stacked = window.innerWidth < 768, line = stacked ? $('.sv-scene', sv).getBoundingClientRect().bottom + 84 : h * .46; i = 0; jobs.forEach((j, n) => { if (j.getBoundingClientRect().top <= line) i = n; }); }
    if (i !== jobAt) { jobAt = i; serve(i); }
  });
  jobs.forEach((j, i) => {
    if (canHover) j.addEventListener('pointermove', (e) => { const far = Math.hypot(e.clientX - px, e.clientY - py); px = e.clientX; py = e.clientY; if (isDesktop() && far > 1 && far < 400 && performance.now() - rolled > 160) serve(i); });
    $('a', j).addEventListener('focus', () => { if ($('a', j).matches(':focus-visible')) serve(i); });
  });
  near(sv, async () => { for (let i = 0; i < loads.length; i++) { await loadPic(i); } }, '900px 0px');

  /* ---------- pictures behind a roll-up door, and parts that rise into place ---------- */
  if (root.classList.contains('move')) {
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      const el = en.target, im = $('img', el), r = en.boundingClientRect;
      if (!en.isIntersecting) { if (r.height && r.bottom < 0) { io.unobserve(el); el.classList.add('is-in'); } return; }
      io.unobserve(el); (im ? Promise.race([picReady(im), wait(1500)]) : Promise.resolve()).then(() => el.classList.add('is-in'));
    }), { threshold: .22 });
    const up = new IntersectionObserver((es) => es.forEach((en) => {
      const el = en.target, r = en.boundingClientRect;
      if (!el.hasAttribute('data-rise')) {                       // the first look: what is on the screen, or above it, stays as it is
        if (en.isIntersecting || (r.height && r.top < window.innerHeight)) up.unobserve(el); else el.setAttribute('data-rise', '');
        return;
      }
      if (!en.isIntersecting) return;
      up.unobserve(el); el.style.setProperty('--dl', `${Math.min(3, Math.round(r.left / Math.max(1, r.width))) * 70}ms`); el.classList.add('is-in');
      setTimeout(() => { el.removeAttribute('data-rise'); el.classList.remove('is-in'); el.style.removeProperty('--dl'); }, 1500);
    }), { rootMargin: '0px 0px -6% 0px' });
    $$('[data-door]').forEach((d) => io.observe(d));
    $$('.mv-b, .say, .step-b, .cp-in, .ask, .cts-l > li, .post, .faq-item, .hb-in > *, .end-in > *').forEach((el) => up.observe(el));
  }

  // "+N more locations" opens over the card on wider screens: one list at a time, Esc or a click elsewhere closes it.
  const locs = $$('.locs');
  const overCard = window.matchMedia('(min-width: 720px)');
  const closeLocs = (keep) => locs.forEach((d) => { if (d !== keep && d.open) d.open = false; });
  document.addEventListener('click', (e) => { if (overCard.matches) closeLocs(e.target.closest('.locs')); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = locs.find((d) => d.open && d.contains(document.activeElement));
    if (open) { open.open = false; $('summary', open).focus(); }
  });

  /* ---------- desktop dropdowns ---------- */
  const navItems = $$('.nav-item');
  const closeNav = (except) => navItems.forEach((it) => {
    if (it === except) return;
    it.classList.remove('is-open');
    $('.nav-btn', it).setAttribute('aria-expanded', 'false');
  });
  navItems.forEach((item) => {
    const btn = $('.nav-btn', item);
    let timer;
    const open = () => { clearTimeout(timer); closeNav(item); item.classList.add('is-open'); btn.setAttribute('aria-expanded', 'true'); };
    const close = () => { item.classList.remove('is-open'); btn.setAttribute('aria-expanded', 'false'); };
    // A click right after the hover has opened the panel must not close it again.
    let hoverAt = 0;
    btn.addEventListener('click', () => (item.classList.contains('is-open') && performance.now() - hoverAt > 600 ? close() : open()));
    if (canHover) {
      item.addEventListener('mouseenter', () => { if (!item.classList.contains('is-open')) hoverAt = performance.now(); open(); });
      item.addEventListener('mouseleave', () => { timer = setTimeout(close, 140); });
    }
    item.addEventListener('focusout', (e) => { if (!item.contains(e.relatedTarget)) close(); });
  });
  document.addEventListener('click', (e) => { if (!e.target.closest('.nav-item')) closeNav(); });

  /* ---------- mobile drawer ---------- */
  const drawer = $('#drawer');
  const overlay = $('.drawer-overlay');
  const menuBtn = $('.site-header [data-menu-open]');
  let lastFocus = null;
  function unpackMenu() { drawer.hidden = false; overlay.hidden = false; }     /* closed it stays invisible (style.css), ready to slide in */

  function openMenu(accName) {
    if (drawer.classList.contains('is-open')) return;
    lastFocus = document.activeElement;
    unpackMenu();
    if (accName) {
      $$('.mm-acc', drawer).forEach((d) => { d.open = d.dataset.acc === accName; });
    }
    requestAnimationFrame(() => {
      drawer.classList.add('is-open'); overlay.classList.add('is-open');
    });
    document.body.style.overflow = 'hidden';
    menuBtn && menuBtn.setAttribute('aria-expanded', 'true');
    setTimeout(() => $('[data-menu-close].icon-btn', drawer).focus({ preventScroll: true }), 60);
  }
  function closeMenu() {
    if (!drawer.classList.contains('is-open')) return;
    drawer.classList.remove('is-open'); overlay.classList.remove('is-open');
    document.body.style.overflow = '';
    menuBtn && menuBtn.setAttribute('aria-expanded', 'false');
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $$('[data-menu-open]').forEach((b) => b.addEventListener('click', () => openMenu(b.dataset.openAcc)));
  $$('[data-menu-close]').forEach((b) => b.addEventListener('click', closeMenu));
  drawer.addEventListener('click', (e) => { if (e.target.closest('a')) closeMenu(); });
  drawer.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const f = $$('a[href], button:not([disabled]), summary, input', drawer).filter((el) => el.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  window.addEventListener('resize', () => { if (isDesktop()) closeMenu(); });

  /* ---------- tab bar ---------- */
  $$('.tab[data-tab]').forEach((t) => t.addEventListener('click', () => {
    $$('.tab').forEach((x) => x.classList.toggle('is-active', x === t));
  }));
  $('.tab[data-tab="home"]').addEventListener('click', (e) => {
    e.preventDefault();
    window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
  });

  /* ---------- quote form & every pricing button ---------- */
  const quote = $('#quote');
  const quoteInput = $('input', quote);
  async function focusQuote(value) {
    closeMenu(); closeNav(); closePop();
    if (typeof value === 'string' && value.trim()) quoteInput.value = value.trim();
    const top = fly() ? 0 : quote.getBoundingClientRect().top + window.scrollY - (isDesktop() ? 180 : 140);
    window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
    if (!reduceMotion) await wait(450);
    for (let i = 0; i < 40 && (copy.inert || (fly() && window.scrollY > 40)); i++) await wait(60);          // the camera has to come back out of the truck first
    quoteInput.focus({ preventScroll: true });
    quote.classList.remove('is-pulse'); void quote.offsetWidth; quote.classList.add('is-pulse');
  }
  $$('[data-quote]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); focusQuote(); }));
  quote.addEventListener('submit', (e) => {
    e.preventDefault();
    quote.classList.remove('is-invalid', 'is-done');
    if (!quoteInput.value.trim()) {
      void quote.offsetWidth; quote.classList.add('is-invalid');
      quoteInput.focus();
      return;
    }
    quote.classList.add('is-done');
    setTimeout(() => quote.classList.remove('is-done'), 2200);
  });
  quoteInput.addEventListener('input', () => quote.classList.remove('is-invalid'));
  quote.addEventListener('animationend', () => quote.classList.remove('is-pulse'));

  const pickup = $('[data-pickup]');
  pickup.addEventListener('submit', (e) => { e.preventDefault(); focusQuote($('input', pickup).value); });

  const news = $('[data-news]');
  news.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('input', news);
    news.classList.remove('is-invalid', 'is-done'); void news.offsetWidth;
    if (!input.checkValidity() || !input.value.trim()) { news.classList.add('is-invalid'); input.focus(); return; }
    news.classList.add('is-done');
  });

  /* ---------- rating popover ---------- */
  const pop = $('#rt-pop');
  let popBtn = null;
  function placePop() {
    if (!popBtn) return;
    const r = popBtn.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) { closePop(); return; }
    const w = pop.offsetWidth, h = pop.offsetHeight, m = 12;
    let left = Math.min(Math.max(m, r.left), window.innerWidth - w - m);
    let top = r.bottom + 10;
    if (top + h > window.innerHeight - m && r.top - h - 10 > m) top = r.top - h - 10;
    pop.style.translate = `${Math.round(left)}px ${Math.round(top)}px`;
  }
  function openPop(btn) {
    if (popBtn === btn) { closePop(); return; }
    closePop();
    const tpl = btn.parentElement.querySelector('template');
    pop.replaceChildren(tpl.content.cloneNode(true));
    pop.hidden = false; popBtn = btn;
    btn.setAttribute('aria-expanded', 'true');
    placePop();
    requestAnimationFrame(() => pop.classList.add('is-open'));
  }
  function closePop() {
    if (!popBtn) return;
    popBtn.setAttribute('aria-expanded', 'false');
    popBtn = null; pop.classList.remove('is-open'); pop.hidden = true;
  }
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.rt-btn');
    if (btn) { openPop(btn); return; }
    if (!e.target.closest('#rt-pop')) closePop();
    else if (e.target.closest('a')) closePop();
  });
  window.addEventListener('scroll', () => { if (popBtn) placePop(); }, { passive: true });
  window.addEventListener('resize', closePop);
  $$('[data-track]').forEach((t) => t.addEventListener('scroll', closePop, { passive: true }));

  /* ---------- Escape closes whatever is open ---------- */
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (popBtn) { const b = popBtn; closePop(); b.focus(); return; }
    if (drawer.classList.contains('is-open')) { closeMenu(); return; }
    const open = navItems.find((i) => i.classList.contains('is-open'));
    if (open) { closeNav(); $('.nav-btn', open).focus(); }
  });

  /* ---------- FAQ accordion with height animation ---------- */
  $$('.faq-item').forEach((d) => {
    const sum = $('summary', d), body = $('.faq-a', d);
    sum.addEventListener('click', (e) => {
      if (reduceMotion) return;
      e.preventDefault();
      if (d.dataset.anim) return;
      d.dataset.anim = '1';
      if (!d.open) {
        d.open = true;
        const h = body.scrollHeight;
        body.animate([{ height: '0px', opacity: 0 }, { height: `${h}px`, opacity: 1 }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' })
          .onfinish = () => delete d.dataset.anim;
      } else {
        const h = body.scrollHeight;
        const a = body.animate([{ height: `${h}px`, opacity: 1 }, { height: '0px', opacity: 0 }], { duration: 260, easing: 'ease-in' });
        a.onfinish = () => { d.open = false; delete d.dataset.anim; };
      }
    });
  });

  /* ---------- footer columns: they fold on phones, plain lists from 640px up ---------- */
  const footCols = $$('.fcol-h'), footWide = window.matchMedia('(min-width: 640px)');
  const setFoot = () => footCols.forEach((b) => { b.disabled = footWide.matches; b.setAttribute('aria-expanded', String(footWide.matches || b.closest('.fcol').classList.contains('is-open'))); });
  footCols.forEach((b) => b.addEventListener('click', () => { b.closest('.fcol').classList.toggle('is-open'); setFoot(); }));
  footWide.addEventListener('change', setFoot);
  setFoot();

  /* ---------- the county at night: every light is a city page ---------- */
  const ct = $('[data-cities]'), fd = $('[data-find]', ct), list = $('.fd-list', fd), groups = $$('.fd-g', list), abc = $$('.fd-abc a', fd), ask = $('.fd-q input', fd);
  const rows = $$('li', list), none = $('.fd-none', list), allBtn = $('.fd-all', fd);
  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const mark = (l) => abc.forEach((a) => a.classList.toggle('is-on', a.dataset.letter === l));
  const inner = () => list.scrollHeight > list.clientHeight + 4;
  let going = 0;                 /* on the way to a chosen letter: it stays lit until the list has come to rest */
  function letterAt() { if (going) { clearTimeout(going); going = setTimeout(() => { going = 0; letterAt(); }, 160); return; } const y = list.scrollTop + 24; let l = ''; groups.forEach((g) => { if (!g.hidden && (!l || g.offsetTop <= y)) l = g.dataset.let; }); mark(l); }
  list.addEventListener('scroll', letterAt, { passive: true });
  abc.forEach((a) => a.addEventListener('click', (e) => {
    e.preventDefault(); if (ask.value) { ask.value = ''; find(); }
    const g = groups.find((x) => x.dataset.let === a.dataset.letter); mark(a.dataset.letter); clearTimeout(going); going = setTimeout(() => { going = 0; }, 400);
    if (inner()) list.scrollTo({ top: g.offsetTop, behavior: reduceMotion ? 'auto' : 'smooth' }); else g.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }));
  function find() {
    const q = plain(ask.value); let n = 0;
    rows.forEach((r) => { const hit = !q || r.dataset.name.startsWith(q) || r.dataset.name.includes(' ' + q) || (q.length > 2 && r.dataset.name.includes(q)); r.hidden = !hit; if (hit) n++; });
    groups.forEach((g) => { g.hidden = !$('li:not([hidden])', g); });
    abc.forEach((a, i) => a.classList.toggle('is-off', groups[i].hidden)); none.hidden = n > 0; list.scrollTop = 0; letterAt(); light();
  }
  ask.addEventListener('input', find);
  ask.addEventListener('keydown', (e) => { if (e.key === 'Escape' && ask.value) { e.stopPropagation(); ask.value = ''; find(); } if (e.key === 'Enter') { e.preventDefault(); const a = $('li:not([hidden]) a', list); if (a && ask.value) a.focus(); } });
  allBtn.addEventListener('click', () => {
    const on = fd.classList.toggle('is-all'); allBtn.setAttribute('aria-expanded', String(on)); $('span', allBtn).textContent = on ? 'Show less' : 'Show all 136 cities'; letterAt();
    if (!on && fd.getBoundingClientRect().top < 0) fd.scrollIntoView({ block: 'start' });
  });

  const shot = $('.ct-shot', ct), dots = $('.ct-dots', ct), pen = dots.getContext('2d'), card = $('.ct-card', ct);
  const spots = $$('[data-xy]', ct).map((a) => { const [x, y] = a.dataset.xy.split(',').map(Number); return { a, x, y, name: a.dataset.city, img: a.dataset.img, li: a.parentElement, top: !!a.closest('.pp'), on: 1, glow: 0 }; });
  $$('.cty').forEach((a) => { const s = spots.find((p) => p.name === a.dataset.city); if (s) s.near = a; });
  let hot = null, dotsRaf = 0, birth = 0, W = 0, H = 0, D = 1;
  function light() { if (!dotsRaf && birth) dotsRaf = requestAnimationFrame(paint); }
  function paint(now) {
    dotsRaf = 0; let more = false;
    pen.setTransform(D, 0, 0, D, 0, 0); pen.clearRect(0, 0, W, H); pen.globalCompositeOperation = 'lighter';
    const age = (now - birth) / 1000, small = W < 900 ? .8 : 1;
    for (const s of spots) {
      const goal = s.li.hidden ? 0 : 1; s.on += (goal - s.on) * .2; if (Math.abs(goal - s.on) > .01) more = true; else s.on = goal;
      const g = s === hot ? 1 : 0; s.glow += (g - s.glow) * .22; if (Math.abs(g - s.glow) > .01) more = true; else s.glow = g;
      const wake = reduceMotion ? 1 : clamp((age - s.x / 100 * .9 + .35) / .5, 0, 1); if (wake < 1) more = true;
      const a = s.on * wake; if (a <= .01) continue;
      const x = s.x / 100 * W, y = s.y / 100 * H, r = ((s.top ? 3.1 : 2.1) + s.glow * 2.6) * small, halo = r * (4.2 + s.glow * 2.4);
      const f = pen.createRadialGradient(x, y, 0, x, y, halo); f.addColorStop(0, `rgba(255,214,150,${.62 * a})`); f.addColorStop(.35, `rgba(240,150,190,${.2 * a})`); f.addColorStop(1, 'rgba(196,107,185,0)');
      pen.fillStyle = f; pen.beginPath(); pen.arc(x, y, halo, 0, 7); pen.fill();
      pen.fillStyle = `rgba(255,248,236,${a})`; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill();
      if (s.glow > .02) { pen.lineWidth = 2; pen.strokeStyle = `rgba(255,255,255,${s.glow})`; pen.beginPath(); pen.arc(x, y, r + 7 * s.glow, 0, 7); pen.stroke(); }
    }
    if (more) light();
  }
  function fitDots() { const r = shot.getBoundingClientRect(); if (!r.width) return; W = r.width; H = r.height; D = Math.min(2, window.devicePixelRatio || 1, 3200 / W); dots.width = Math.round(W * D); dots.height = Math.round(H * D); light(); }
  function point(s, fromMap) {
    if (hot === s) return;
    if (hot) hot.a.classList.remove('is-lit');
    hot = s; light();
    if (!s) { card.hidden = true; return; }
    s.a.classList.add('is-lit');
    const im = $('img', card); $('b', card).textContent = s.name; im.hidden = !s.img; if (s.img) im.src = s.img;
    const box = $('.ct-scene', ct).getBoundingClientRect(), b = shot.getBoundingClientRect(), x = b.left + s.x / 100 * b.width - box.left, y = b.top + s.y / 100 * b.height - box.top;
    card.style.setProperty('--x', s.x); card.style.setProperty('--y', s.y); card.style.setProperty('--sx', `${clamp(x, 120, box.width - 120) - x}px`);
    card.classList.toggle('is-low', y < 270); card.hidden = true; void card.offsetWidth; card.hidden = false;
  }
  near(ct, () => { letterAt(); fitDots(); new ResizeObserver(fitDots).observe(shot); });
  { const io = new IntersectionObserver((e) => { if (e[0].isIntersecting) { io.disconnect(); if (!W) fitDots(); birth = performance.now(); light(); } }, { threshold: .15 }); io.observe($('.ct-scene', ct)); }
  spots.forEach((s) => {
    if (canHover) { s.a.addEventListener('pointerenter', () => point(s)); s.a.addEventListener('pointerleave', () => { if (hot === s) point(null); }); }
    s.a.addEventListener('focus', () => { if (s.a.matches(':focus-visible')) point(s); }); s.a.addEventListener('blur', () => { if (hot === s) point(null); });
  });
  if (canHover) {                                                // the lights themselves can be pointed at and clicked
    const reach = (e) => { const b = shot.getBoundingClientRect(); let best = null, d = 16; for (const s of spots) { if (s.li.hidden) continue; const q = Math.hypot(b.left + s.x / 100 * b.width - e.clientX, b.top + s.y / 100 * b.height - e.clientY); if (q < d) { d = q; best = s; } } return best; };
    const free = (e) => isDesktop() && !e.target.closest('.fd, a, button') && !fd.classList.contains('is-all');
    ct.addEventListener('pointermove', (e) => { if (e.target.closest('.fd, .pp a')) return; const s = free(e) ? reach(e) : null; ct.style.cursor = s ? 'pointer' : ''; point(s); });
    ct.addEventListener('pointerleave', () => point(null));
    ct.addEventListener('click', (e) => { if (!free(e)) return; const s = reach(e); if (s) s.a.click(); });
  }

  /* ---------- counties ---------- */
  const hubs = $('[data-hubs]');
  if (hubs) {
    const items = $$('[data-hub]', hubs), turn = (i) => items.forEach((x) => x.classList.toggle('is-on', x.dataset.hub === i));
    items.forEach((x) => { x.addEventListener('pointerenter', () => { if (canHover) turn(x.dataset.hub); }); if (x.matches('a')) x.addEventListener('focus', () => turn(x.dataset.hub)); });
    $('ul', hubs).addEventListener('pointerleave', () => turn('0'));
    $('.hb-line', hubs).addEventListener('click', (e) => { const p = e.target.closest('[data-hub]'); if (p) $(`a[data-hub="${p.dataset.hub}"]`, hubs).click(); });
  }

  runFrame();
  }
})();
