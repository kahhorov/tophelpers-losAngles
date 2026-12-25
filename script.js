/* TopHelpers — Los Angeles County Movers, v6 (standalone page, links never leave the page) */
(() => {
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDesktop = () => window.matchMedia('(min-width: 1024px)').matches;
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const calm = () => new Promise((r) => (window.requestIdleCallback ? requestIdleCallback(r, { timeout: 1500 }) : setTimeout(r, 300)));

  /* ---------- show the page once Tailwind has compiled ---------- */
  const probe = $('[data-tw-probe]');
  const started = performance.now();
  const painted = new Promise((done) => (function waitForTailwind() {
    const ready = probe && getComputedStyle(probe).display === 'none';
    if (ready || performance.now() - started > 2500) { root.classList.add('is-ready'); requestAnimationFrame(() => setTimeout(done)); }
    else requestAnimationFrame(waitForTailwind);
  })());

  /* ---------- links stay on this page ---------- */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented) return;
    const href = a.getAttribute('href');
    if (href === '#') { e.preventDefault(); return; }
    if (href.startsWith('#') && href.length > 1) {
      const target = document.getElementById(href.slice(1));
      if (!target) return;
      e.preventDefault();
      closeMenu();
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      history.replaceState(null, '', href === '#top' ? location.pathname : href);
    }
  });

  /* ---------- header + everything that follows the scroll ---------- */
  const header = $('.site-header');
  const onFrame = [];
  let queued = false;
  const runFrame = () => { queued = false; onFrame.forEach((f) => f()); };
  const queueFrame = () => { if (!queued) { queued = true; requestAnimationFrame(runFrame); } };
  window.addEventListener('scroll', queueFrame, { passive: true });
  window.addEventListener('resize', queueFrame);
  onFrame.push(() => header.classList.toggle('is-scrolled', window.scrollY > 8));

  /* ---------- hero: movers at work, one picture after another (assets/3d/photo.js makes them live) ---------- */
  const PH = window.THPhoto;
  const show = $('[data-show]'), win = $('.show-win', show);
  const slides = $$('.show-i', win), caps = $$('.cap', win), tabs = $$('.show-b', win), pauseShow = $('.show-pause', win);
  let scene = 0, stage = null, turning = false, stopped = reduceMotion, showSeen = true;

  // The line on the active button is the clock: when it is full, the next picture comes.
  const runShow = () => show.classList.toggle('is-run', !stopped && !turning && showSeen && !document.hidden && root.classList.contains('is-ready'));
  const loaded = (el) => Promise.all($$('.ph-w img, .ph-k img', el).map((im) => { im.loading = 'eager'; return im.decode().catch(() => {}); }));
  const prepare = (i) => (stage ? stage.load(i) : loaded(slides[i]));

  async function toScene(i) {
    if (turning || i === scene) return;
    turning = true; runShow();
    const from = slides[scene], to = slides[i];
    to.classList.add('is-next');
    if (stage && !(await stage.to(i))) { stage = null; win.classList.remove('is-live'); }
    if (!stage) await loaded(to);
    scene = i;
    from.classList.replace('is-on', 'is-was'); to.classList.replace('is-next', 'is-on');
    caps.forEach((c, k) => c.classList.toggle('is-on', k === i));
    tabs.forEach((b, k) => { b.classList.toggle('is-on', k === i); b.setAttribute('aria-pressed', String(k === i)); });
    await wait(reduceMotion ? 0 : 1650);
    from.classList.remove('is-was');
    turning = false; runShow();
    prepare((i + 1) % slides.length);
  }
  tabs.forEach((b, i) => b.addEventListener('click', () => toScene(i)));
  show.addEventListener('animationend', (e) => { if (e.animationName === 'fill') toScene((scene + 1) % slides.length); });
  const setStopped = (p) => { stopped = p; pauseShow.setAttribute('aria-pressed', String(p)); pauseShow.setAttribute('aria-label', p ? 'Play the pictures' : 'Pause the pictures'); runShow(); };
  pauseShow.addEventListener('click', () => setStopped(!stopped));
  setStopped(stopped);
  let swipe = null;
  win.addEventListener('pointerdown', (e) => { swipe = e.pointerType === 'mouse' ? null : e.clientX; });
  win.addEventListener('pointerup', (e) => { const d = swipe === null ? 0 : e.clientX - swipe; swipe = null; if (Math.abs(d) > 44) toScene((scene + (d < 0 ? 1 : slides.length - 1)) % slides.length); });
  win.addEventListener('pointercancel', () => { swipe = null; });
  new IntersectionObserver(([en]) => { showSeen = en.isIntersecting; runShow(); }, { threshold: .25 }).observe(win);
  document.addEventListener('visibilitychange', runShow);

  // First the page as it is, then the big picture comes alive, then the smaller ones, then the 3D models.
  const photos = (async () => {
    if (!reduceMotion && PH && PH.supported) {
      await painted;
      try { const s = PH.stage(win); await s.ready; stage = s; } catch (err) { console.info('The pictures stay still:', err.message); root.classList.add('no-gl'); }
      runShow();
      if (stage) { await calm(); try { await PH.cards($$('[data-ph]').filter((el) => !win.contains(el))).ready; } catch (err) { console.info('The smaller pictures stay still:', err.message); root.classList.add('no-gl'); } }
    } else if (!reduceMotion) root.classList.add('no-gl');
    runShow();
    wait(1200).then(() => prepare(1));
  })();

  /* ---------- closing call: a live 3D Los Angeles (assets/3d/city.js) ---------- */
  let TH3 = null;
  const cityBox = $('[data-city-box]');

  // Browsers without WebGL 2 get a still picture of the same scene.
  function showPoster() {
    const img = $('.end-poster', cityBox);
    img.src = 'assets/3d/city.webp';
    img.alt = $('canvas', cityBox).getAttribute('aria-label');
    img.hidden = false;
    $('canvas', cityBox).hidden = true;
  }

  function startCity() {
    const canvas = $('[data-city3d]');
    const rad = Math.PI / 180;
    const wide = () => window.innerWidth >= 768;
    const views = {
      wide: { t: [6, 4, 2], yaw: 46, pitch: 24, fov: 30, dist: 58, sx: .44, sy: -.1 },
      narrow: { t: [6.5, 5, 2.4], yaw: 46, pitch: 24, fov: 30, dist: 55, sx: 0, sy: -.12 },
    };
    const city = TH3.city(canvas, { quality: wide() ? 1 : .6 });
    let scale = Math.min(window.devicePixelRatio || 1, wide() ? 1.5 : 2);
    let w = 0, h = 0, time = 0, last = 0, raf = 0, seen = false, begun = reduceMotion;
    let mx = 0, my = 0, px = 0, py = 0;            // pointer: target and eased
    let turn = 0, grab = null;                     // turning the city by hand
    let slow = 0, frames = 0, lost = false;

    const fit = () => {
      const cw = canvas.clientWidth, ch = canvas.clientHeight;
      if (cw === w && ch === h && canvas.width === Math.round(cw * scale)) return;
      w = cw; h = ch;
      canvas.width = Math.round(cw * scale); canvas.height = Math.round(ch * scale);
    };

    const look = () => {
      const v = wide() ? views.wide : views.narrow, r = cityBox.getBoundingClientRect();
      const e = reduceMotion ? 1 : 1 - (1 - clamp(time / 3.4, 0, 1)) ** 4;      // the camera glides in
      const p = reduceMotion ? 0 : clamp((r.top + r.height / 2) / window.innerHeight - .5, -1, 1);
      return {
        t: v.t, fov: v.fov * rad, sx: v.sx, sy: v.sy,
        yaw: (v.yaw - (1 - e) * 34 - px * 4.5 + p * 12 + turn) * rad,
        pitch: (v.pitch + (1 - e) * 20 + py * 1.8 - p * 6) * rad,
        dist: v.dist * (1 + (1 - e) * .75),
      };
    };

    const frame = (now) => {
      raf = 0;
      if (lost) return;
      const gap = last ? now - last : 16;
      const dt = Math.min(.05, gap / 1000);
      last = now; time += dt;
      px += (mx - px) * Math.min(1, dt * 3.4); py += (my - py) * Math.min(1, dt * 3.4);
      if (!grab) turn *= Math.exp(-dt * 1.1);
      fit();
      city.frame(reduceMotion ? 99 : time, dt, look(), canvas.width, canvas.height, reduceMotion ? 8 : time);
      if (reduceMotion) return;
      // A slower computer gets fewer pixels, not fewer frames.
      if (time > 4 && scale > .8 && gap < 200) {
        slow += gap; frames++;
        if (frames === 45) { if (slow / frames > 21) scale = Math.max(.8, scale * .84); slow = frames = 0; }
      }
      queue();
    };
    const queue = () => { if (!raf && seen && begun && !lost && !document.hidden) raf = requestAnimationFrame(frame); };
    const wakeUp = () => { last = 0; queue(); };

    canvas.addEventListener('webglcontextlost', () => { lost = true; showPoster(); });
    new IntersectionObserver(([en]) => { seen = en.isIntersecting; if (seen) wakeUp(); }).observe(cityBox);
    // The city grows out of the page when the reader gets to it.
    new IntersectionObserver(([en], o) => { if (!en.isIntersecting) return; o.disconnect(); begun = true; cityBox.classList.add('is-live'); wakeUp(); }, { threshold: .3 }).observe(cityBox);
    document.addEventListener('visibilitychange', wakeUp);
    window.addEventListener('resize', wakeUp);
    if (reduceMotion) return;
    if (canHover) {
      const end = cityBox.parentElement;
      end.addEventListener('pointermove', (e) => { const r = end.getBoundingClientRect(); mx = ((e.clientX - r.left) / r.width - .5) * 2; my = ((e.clientY - r.top) / r.height - .5) * 2; });
      end.addEventListener('pointerleave', () => { mx = my = 0; });
    }
    canvas.addEventListener('pointerdown', (e) => { grab = e.clientX; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', (e) => { if (grab === null) return; turn = clamp(turn - (e.clientX - grab) * .14, -34, 34); grab = e.clientX; });
    ['pointerup', 'pointercancel'].forEach((t) => canvas.addEventListener(t, () => { grab = null; }));
  }
  /* ---------- cards lean towards the pointer, light follows it ---------- */
  if (canHover && !reduceMotion) {
    root.classList.add('can-tilt');
    $$('[data-card]').forEach((el) => {
      const max = el.classList.contains('ask') ? 1.6 : el.matches('.mv:not(.mv--lead)') ? 3 : el.matches('.chip') ? 9 : 6;
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = clamp((e.clientX - r.left) / r.width, 0, 1), y = clamp((e.clientY - r.top) / r.height, 0, 1);
        el.classList.add('is-held');
        el.style.setProperty('--ry', `${((x - .5) * max).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${((.5 - y) * max).toFixed(2)}deg`);
        el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
        el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
      });
      el.addEventListener('pointerleave', () => { el.classList.remove('is-held'); ['--rx', '--ry'].forEach((p) => el.style.removeProperty(p)); });
    });
    const duo = $('[data-duo]');
    duo.addEventListener('pointermove', (e) => {
      const r = duo.getBoundingClientRect();
      duo.style.setProperty('--dx', (((e.clientX - r.left) / r.width - .5) * 2).toFixed(3));
      duo.style.setProperty('--dy', (((e.clientY - r.top) / r.height - .5) * 2).toFixed(3));
    });
    duo.addEventListener('pointerleave', () => { duo.style.removeProperty('--dx'); duo.style.removeProperty('--dy'); });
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

  function openMenu(accName) {
    if (drawer.classList.contains('is-open')) return;
    lastFocus = document.activeElement;
    drawer.hidden = false; overlay.hidden = false;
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
    setTimeout(() => { drawer.hidden = true; overlay.hidden = true; }, 380);
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  $$('[data-menu-open]').forEach((b) => b.addEventListener('click', () => openMenu(b.dataset.openAcc)));
  $$('[data-menu-close]').forEach((b) => b.addEventListener('click', closeMenu));
  drawer.addEventListener('click', (e) => { if (e.target.closest('a[href="#"]')) closeMenu(); });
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
  function focusQuote(value) {
    closeMenu(); closeNav(); closePop();
    if (typeof value === 'string' && value.trim()) quoteInput.value = value.trim();
    const top = quote.getBoundingClientRect().top + window.scrollY - (isDesktop() ? 180 : 140);
    window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? 'auto' : 'smooth' });
    setTimeout(() => {
      quoteInput.focus({ preventScroll: true });
      quote.classList.remove('is-pulse'); void quote.offsetWidth; quote.classList.add('is-pulse');
    }, reduceMotion ? 0 : 450);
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
    const w = pop.offsetWidth, h = pop.offsetHeight, m = 12;
    let left = Math.min(Math.max(m, r.left), window.innerWidth - w - m);
    let top = r.bottom + 10;
    if (top + h > window.innerHeight - m && r.top - h - 10 > m) top = r.top - h - 10;
    pop.style.left = `${left}px`; pop.style.top = `${top}px`;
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

  /* ---------- reviews: a leaning wall of cards; a swipe row on small screens ---------- */
  const car = $('[data-carousel]');
  if (car) {
    const box = $('.wall-box', car);
    const wall = $('.wall', car);
    const cols = $$('.wall-col', wall);
    const pauseBtn = $('[data-pause]', car);
    const label = $('span', pauseBtn);
    const desktop = window.matchMedia('(min-width: 1024px)');
    const speed = 26;                                // px per second
    let anims = [], paused = reduceMotion, hold = false, visible = false, rate = 0, raf = 0, timer = 0, shift = 0;

    const build = () => {
      anims.forEach((a) => a.cancel()); anims = [];
      $$('.is-clone', wall).forEach((n) => n.remove());
      if (!desktop.matches) return;
      cols.forEach((col, i) => {
        [...col.children].forEach((n) => { const c = n.cloneNode(true); c.classList.add('is-clone'); c.setAttribute('aria-hidden', 'true'); c.removeAttribute('aria-roledescription'); col.append(c); });
        const len = col.offsetHeight / 2;
        const path = [{ transform: 'translateY(0)' }, { transform: `translateY(${-len}px)` }];
        const a = col.animate(i % 2 ? path.reverse() : path, { duration: len / speed * 1000, iterations: Infinity });
        a.currentTime = len / speed * 1000 * (1 + i * .31);
        a.pause();
        a.dir = i % 2 ? -1 : 1;
        anims.push(a);
      });
    };
    // The wall slows down and speeds up softly instead of jerking.
    let then = 0;
    const run = (now) => {
      raf = 0;
      const dt = Math.min(.05, (now - then) / 1000); then = now;
      const want = paused || hold || !visible ? 0 : 1;
      rate += (want - rate) * Math.min(1, dt * 5);
      if (Math.abs(want - rate) < .004) rate = want;
      const push = shift * Math.min(1, dt * 6);
      shift -= push;
      if (Math.abs(shift) < .5) shift = 0;
      anims.forEach((a) => { a.currentTime += (dt * rate + push / speed) * 1000 * (a.dir < 0 && push ? 1 : 1); });
      if (rate || shift || want) go();
    };
    const go = () => { if (!raf && anims.length) raf = requestAnimationFrame(run); };
    const tick = () => {
      if (!raf) then = performance.now();
      go();
      clearInterval(timer);
      if (!desktop.matches && !paused && visible) timer = setInterval(() => { if (!hold) step(1); }, 5000);
    };
    const step = (dir) => {
      if (desktop.matches) { shift += dir * 250; tick(); return; }
      const card = $('.say', wall), w = card.offsetWidth + 14, end = wall.scrollWidth - wall.clientWidth - 8;
      const to = dir > 0 && wall.scrollLeft >= end ? 0 : dir < 0 && wall.scrollLeft < 8 ? end + 8 : wall.scrollLeft + dir * w;
      wall.scrollTo({ left: to, behavior: reduceMotion ? 'auto' : 'smooth' });
    };
    const setPaused = (p) => {
      paused = p;
      pauseBtn.setAttribute('aria-pressed', String(p));
      label.textContent = p ? 'Play reviews' : 'Pause reviews';
      tick();
    };
    build();
    setPaused(paused);
    pauseBtn.addEventListener('click', () => setPaused(!paused));
    $('[data-prev]', car).addEventListener('click', () => { step(-1); tick(); });
    $('[data-next]', car).addEventListener('click', () => { step(1); tick(); });
    const still = (on) => () => { hold = on; tick(); };
    if (canHover) { box.addEventListener('pointerenter', still(true)); box.addEventListener('pointerleave', still(false)); }
    wall.addEventListener('focusin', still(true)); wall.addEventListener('focusout', still(false));
    wall.addEventListener('touchstart', still(true), { passive: true }); wall.addEventListener('touchend', still(false));
    wall.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); step(1); }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
    });
    desktop.addEventListener('change', () => { build(); tick(); });
    document.fonts && document.fonts.ready.then(() => { build(); tick(); });
    new IntersectionObserver(([en]) => { visible = en.isIntersecting; tick(); }, { threshold: .12 }).observe(box);
  }

  /* ---------- live models in the cards, the road and the maps (assets/3d/objects.js) ---------- */
  function startModels() {
    const S = TH3.spec, C = TH3.C;
    const M = TH3.objects({ still: reduceMotion, hover: canHover, lost: showStills });
    const inRow = (el) => Math.min(3, Math.round(el.offsetLeft / Math.max(1, el.offsetWidth))) * .09;
    const steps = $$('[data-step]');
    const logos = ['saving-moving', 'zeta-moving-company', 'jfk-moving-company'];

    const make = {
      item: (c, host) => M.add(c, S.item(c.dataset.m), { host, delay: inRow(host) }),
      truck: (c, host) => M.add(c, S.truck({ logo: c.dataset.m, fit: .9 }), { host, delay: inRow(host) * 1.6, dur: 1.5 }),
      ask: (c, host) => M.add(c, S.truck({ color: C.plum, logo: 'logo-white', box: { w: 2.3 }, turn: .34, fit: 1.02, need: 1.36, swing: .4, props: [['carton', -2.5, -1.55, 0, .3, .9], ['carton', -2.42, -1.5, .74, .8, .68], ['carton', -1.5, -1.8, 0, -.25, .74]] }), { host, dur: 1.5 }),
      road: (c) => M.add(c, S.road({ logos, onDraw: (v) => steps.forEach((s, i) => s.classList.toggle('is-on', v.pop[i] > .5)) }), { track: $('[data-road]'), dur: 1.5 }),
      stop: (c) => { const s = c.closest('[data-step]'), i = Number(c.dataset.m); return M.add(c, S.road({ stop: i, logos, onDraw: (v) => s.classList.toggle('is-on', v.pop[i] > .5) }), { track: s, dur: 1.5 }); },
      county: (c) => {
        const box = $('[data-map]'), tip = $('.map-tip', box), home = 'Los Angeles';
        // Names on the map: which side of its mark a name stands on, and how far from it. The sea has no mark, only a place.
        const names = [['Lancaster', 1, 11, -1], ['Palmdale', 1, 11, 2], ['Santa Clarita', 1, 11, -1], ['Malibu', -1, 13, 0], ['Santa Monica', -1, 4, 21], ['Torrance', -1, 13, 9], ['Long Beach', 1, 4, 22], ['Pomona', 1, 10, 6], ['Avalon', 1, 11, 8], ['Pacific Ocean', 0, 0, 0, [-2.9, -2.75, 0]]]
          .map(([n, side, dx, dy, sea]) => { const el = document.createElement('span'); el.className = sea ? 'map-lab map-lab--sea' : 'map-lab'; el.textContent = n; el.setAttribute('aria-hidden', 'true'); box.append(el); return { n, side, dx, dy, sea, el }; });
        const v = M.add(c, S.county({ onDraw: (q, at) => {
          if (!q.met) { q.met = true; q.scene.show(home, reduceMotion); }
          const near = Math.min(1, c.clientWidth / 560);
          names.forEach((l) => {
            l.at = l.at || l.sea || (() => { const d = q.scene.dots.find((k) => k.n === l.n); return [d.x, d.y, .5]; })();
            const [x, y] = at(l.at);
            l.el.style.transform = `translate(${(x * c.clientWidth + c.offsetLeft + l.side * l.dx * near).toFixed(1)}px, ${(y * c.clientHeight + c.offsetTop + l.dy * near).toFixed(1)}px) translate(${l.side < 0 ? '-100%' : l.side ? '0' : '-50%'}, -50%)`;
            l.el.classList.toggle('is-in', q.in > .8 && !(q.pin && q.pin[3] === l.n));
          });
          tip.hidden = !q.pin;
          if (!q.pin) return;
          const [x, y] = at(q.pin);
          tip.textContent = q.pin[3];
          tip.style.transform = `translate(${(x * c.clientWidth + c.offsetLeft).toFixed(1)}px, ${(y * c.clientHeight - 8).toFixed(1)}px) translate(-50%, -100%)`;
        } }), { host: box, dur: 1.4 });
        const show = (n) => { if (v.scene) { v.scene.show(n || home, reduceMotion); M.wake(); } };
        // Point at the map: the nearest city answers. Point at a city in the lists: its pin drops.
        const pick = (e) => {
          if (!v.camera) return;
          const r = c.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
          let best = null, d = 26;
          v.scene.dots.forEach((q) => { const [a, b] = TH3.project(v.camera.vp, [q.x, q.y, .5]), k = Math.hypot(a * r.width - x, b * r.height - y); if (k < d) { d = k; best = q.n; } });
          show(best);
        };
        box.addEventListener('pointermove', pick); box.addEventListener('pointerdown', pick);
        box.addEventListener('pointerleave', () => show(null));
        $$('#cities [data-city]').forEach((el) => {
          ['pointerenter', 'focus'].forEach((t) => el.addEventListener(t, () => show(el.dataset.city)));
          ['pointerleave', 'blur'].forEach((t) => el.addEventListener(t, () => show(null)));
        });
        return v;
      },
      pieces: (c) => {
        const box = $('[data-pieces]'), rows = $$('[data-hub]');
        // every county carries its name: where it stands on the piece, seen from the middle
        const tags = [[-.35, -1.28], [-.15, -1.02], [-1.98, .1], [.2, 1.12], [0, -1.14]].map(([dx, dy], i) => { const el = document.createElement('span'); el.className = 'map-tag'; el.textContent = $('b', rows[i]).textContent.replace(' County Movers', ''); el.setAttribute('aria-hidden', 'true'); box.append(el); return { dx, dy, el }; });
        const v = M.add(c, S.pieces({ onDraw: (q, at) => tags.forEach((g, i) => {
          const l = q.lab[i], [x, y] = at([l[0] + g.dx, l[1] + g.dy, l[2]]);
          g.el.style.transform = `translate(${(x * c.clientWidth + c.offsetLeft).toFixed(1)}px, ${(y * c.clientHeight + c.offsetTop).toFixed(1)}px) translate(-50%, -50%)`; g.el.classList.toggle('is-in', l[4] > .9);
        }) }), { host: box, dur: 1.4 });
        const show = (i) => { if (v.scene) { v.scene.show(i); M.wake(); } rows.forEach((r, k) => { r.classList.toggle('is-lit', k === i); tags[k].el.classList.toggle('is-lit', k === i); }); };
        const inside = (x, y, q) => { let r = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > y) !== (q[j][1] > y) && x < (q[j][0] - q[i][0]) * (y - q[i][1]) / (q[j][1] - q[i][1]) + q[i][0]) r = !r; return r; };
        box.addEventListener('pointermove', (e) => {
          if (!v.camera) return;
          const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
          show(v.scene.polys.findIndex((c5) => c5.some((p) => inside(x, y, p.map(([a, b]) => TH3.project(v.camera.vp, [a, b, .36]))))));
        });
        box.addEventListener('pointerleave', () => show(-1));
        rows.forEach((r, i) => { ['pointerenter', 'focus'].forEach((t) => r.addEventListener(t, () => show(i))); ['pointerleave', 'blur'].forEach((t) => r.addEventListener(t, () => show(-1))); });
        return v;
      },
      letter: (c) => {
        const box = $('[data-idx]'), cap = $('.az-cap', box), v = M.add(c, S.letter({ first: () => cap.textContent, still: reduceMotion }), { host: box, dur: 1.2 });
        box.addEventListener('letter', () => { if (v.scene) { v.scene.show(cap.textContent); v.dirty = true; M.wake(); } });
        return v;
      },
    };
    $$('[data-3d]').forEach((c) => make[c.dataset['3d']](c, c.closest('[data-card]') || c));
  }

  // Still pictures for browsers without WebGL 2.
  function showStills() {
    $$('[data-3d]').forEach((c) => {
      const kind = c.dataset['3d'], m = c.dataset.m;
      if (kind === 'letter') { c.remove(); return; }
      const name = { item: m, truck: `truck-${m}`, stop: `stop-${m}` }[kind] || kind;
      const img = new Image();
      img.src = `assets/3d/${name}.webp`; img.alt = c.getAttribute('aria-label') || ''; img.loading = 'lazy';
      img.className = `live-img ${c.className.replace('live', '').trim()}`;
      c.replaceWith(img);
    });
    $$('[data-step]').forEach((s) => s.classList.add('is-on'));
  }

  // The models are fetched after the first screen, so that they never hold up the pictures.
  const off = (err) => { if (err) console.warn('3D is off:', err); showPoster(); showStills(); };
  const fetch3d = () => Promise.all(['models', 'engine', 'city', 'objects'].map((f) => new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = `assets/3d/${f}.js`; s.async = false; s.onload = ok; s.onerror = () => no(new Error(`${f}.js did not load`));
    document.head.append(s);
  })));
  const start3d = () => {
    TH3 = window.TH3;
    if (!TH3 || !TH3.supported) { off(); return null; }
    return TH3.ready.then(() => {
      try { startModels(); } catch (err) { console.warn('3D is off:', err); showStills(); }
      new IntersectionObserver(([en], o) => {
        if (!en.isIntersecting) return;
        o.disconnect();
        try { startCity(); } catch (err) { console.warn('The 3D city is off:', err); showPoster(); }
      }, { rootMargin: '60% 0px' }).observe(cityBox);
    });
  };
  Promise.race([photos, wait(2500)]).then(calm).then(fetch3d).then(start3d).catch(off);
  /* ---------- city finder: one letter at a time, a search, or everything ---------- */
  const az = $('[data-idx]');
  if (az) {
    const list = $('.az-list', az), groups = $$('.let', az), nav = $('.letters', az), tabs = $$('a', nav), mark = $('.az-mark', az);
    const search = $('[data-search]', az), none = $('.cw-none', az), more = $('[data-more]', az), moreLabel = $('span', more), moreWrap = $('.idx-more', az);
    const cap = $('.az-cap', az), say = $('.az-say', az);
    const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const cities = $$('li', list).map((li) => { const b = $('b', li); return { li, b, name: b.textContent, key: plain(b.textContent), let: li.closest('.let').dataset.let }; });
    let letter = 'A', view = 'letter';
    cities.forEach((c) => { c.img = $('.let-i', c.li); });
    const photo = new Image(); photo.className = 'az-photo'; photo.alt = ''; photo.decoding = 'async';

    // The 3D letter, the caption behind it and the mark on the letter bar always tell the same.
    const point = (l) => {
      const a = tabs.find((t) => t.dataset.letter === l);
      tabs.forEach((t) => { const on = t === a; t.classList.toggle('is-active', on); if (on) t.setAttribute('aria-current', 'true'); else t.removeAttribute('aria-current'); });
      mark.toggleAttribute('data-off', !a);
      if (a) { mark.style.setProperty('--x', `${a.offsetLeft}px`); mark.style.setProperty('--y', `${a.offsetTop}px`); mark.style.setProperty('--w', `${a.offsetWidth}px`); }
    };
    const display = (l) => { if (l && l !== cap.textContent) { cap.textContent = l; az.dispatchEvent(new CustomEvent('letter')); } };

    // 0: the name starts with the query, 1: one of its words does, 2: it is somewhere inside
    const rank = (key, q) => { if (key.startsWith(q)) return [0, 0]; const m = key.search(new RegExp(`[\\s-]${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)); if (m >= 0) return [1, m + 1]; const i = key.indexOf(q); return i < 0 ? null : [2, i]; };

    let want = '', soon = 0;
    const preview = (src) => {
      if (src === want) return;
      want = src; clearTimeout(soon);
      if (!src) { photo.classList.remove('is-on'); return; }
      soon = setTimeout(() => { const im = new Image(); im.src = src; im.decode().then(() => { if (want !== src) return; photo.src = src; if (!photo.isConnected) { say.before(photo); void photo.offsetWidth; } photo.classList.add('is-on'); }).catch(() => {}); }, 70);
    };

    const draw = (animate = true) => {
      const q = plain(search.value.trim()), before = list.offsetHeight, now = q ? 'find' : view;
      let hits = cities.map((c) => ({ c, r: q ? rank(c.key, q) : now === 'all' || c.let === letter ? [0, 0] : null }));
      if (q && hits.some((h) => h.r && h.r[0] < 2)) hits = hits.map((h) => (h.r && h.r[0] === 2 ? { c: h.c, r: null } : h));
      let n = 0, first = null;
      hits.forEach(({ c, r }) => {
        c.li.hidden = !r;
        if (!r) return;
        c.li.style.order = q ? r[0] : '';
        c.li.style.setProperty('--i', animate && now !== 'all' ? Math.min(n, 14) : 0);
        n++;
        if (!first || r[0] < first.r) first = { r: r[0], let: c.let };
        if (q) { const m = document.createElement('mark'); m.textContent = c.name.slice(r[1], r[1] + q.length); c.b.replaceChildren(c.name.slice(0, r[1]), m, c.name.slice(r[1] + q.length)); } else if (c.b.firstElementChild) c.b.textContent = c.name;
      });
      groups.forEach((g) => { g.hidden = !$('li:not([hidden])', g); });
      tabs.forEach((t) => t.classList.toggle('is-empty', !!q && !hits.some((h) => h.r && h.c.let === t.dataset.letter)));
      az.dataset.view = now;
      list.dataset.fit = n <= 3 ? 'few' : n <= 8 ? 'some' : 'many';
      list.style.setProperty('--n', n <= 3 ? n || 1 : n <= 8 ? 2 : (4 - n % 4) % 4 < (3 - n % 3) % 3 ? 4 : 3); // big lists: whichever leaves fewer gaps
      none.hidden = n > 0;
      moreWrap.hidden = !!q;
      more.setAttribute('aria-expanded', String(view === 'all'));
      moreLabel.textContent = view === 'all' ? 'Show fewer cities' : 'Show all 136 cities';
      say.classList.remove('is-on');
      point(q ? '' : letter);
      display(q ? first && first.let : letter);
      // a few cities: their pictures are shown large, so the large files are needed
      hits.forEach(({ c, r }) => { if (c.img) c.img.sizes = r && n <= 3 && now !== 'all' ? '(min-width: 1024px) 640px, 92vw' : '48px'; });
      preview('');
      const after = list.offsetHeight;
      if (animate && !reduceMotion && now !== 'all' && Math.abs(after - before) > 4 && before < 1200) list.animate([{ height: `${before}px`, overflow: 'clip' }, { height: `${after}px`, overflow: 'clip' }], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
    };

    nav.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a) return;
      e.preventDefault();
      letter = a.dataset.letter;
      const group = document.getElementById(a.hash.slice(1));
      if (search.value || view !== 'all') { search.value = ''; draw(); }
      if (view === 'all') { point(letter); display(letter); hold = performance.now() + 900; group.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' }); }
      if (e.detail === 0) (view === 'all' ? group : list).focus({ preventScroll: true }); // from the keyboard: Tab goes on to the cities
    });
    search.addEventListener('input', () => draw());
    more.addEventListener('click', () => {
      view = view === 'all' ? 'letter' : 'all';
      if (view === 'all') letter = 'A';
      draw();
      if (view !== 'all') az.scrollIntoView({ behavior: 'auto', block: 'start' });
    });

    // In the full list the letter on the left follows the reader.
    let hold = 0;
    onFrame.push(() => {
      if (az.dataset.view !== 'all' || performance.now() < hold) return;
      const line = header.offsetHeight + 64;
      let g = groups[0];
      for (const k of groups) { if (k.getBoundingClientRect().top > line) break; g = k; }
      if (g.dataset.let !== letter) { letter = g.dataset.let; point(letter); display(letter); }
    });

    // The tile on the left shows the city under the pointer and, for compact names, reads out its description.
    if (canHover) {
      const read = (e) => {
        const a = e.target.closest('.let a'), text = a && $('span', a), on = !!text && text.offsetWidth < 2;
        if (on) say.textContent = text.textContent;
        say.classList.toggle('is-on', on);
        const im = a && $('.let-i', a);
        preview(im && list.dataset.fit !== 'few' ? im.getAttribute('src') : '');
      };
      list.addEventListener('pointerover', read); list.addEventListener('focusin', read);
      const hush = () => { say.classList.remove('is-on'); preview(''); };
      list.addEventListener('pointerleave', hush); list.addEventListener('focusout', hush);
    }
    new ResizeObserver(() => { if (!mark.hasAttribute('data-off')) point(letter); }).observe(nav);
    draw(false);
  }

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

  /* ---------- items rise into place as they arrive ---------- */
  if (!reduceMotion && 'IntersectionObserver' in window) {
    const groups = ['.mv', '.fact', '.tiles > li', '.ask', '.how-ph', '.cities > li', '.chip', '.az', '.post', '.hubs > li', '.rev-more-list > li', '.faq-item', '.duo', '.end-in'];
    const io = new IntersectionObserver((entries) => entries.forEach((en) => {
      if (!en.isIntersecting) return;
      const el = en.target;
      io.unobserve(el);
      el.classList.add('is-in');
      setTimeout(() => { el.removeAttribute('data-rise'); el.classList.remove('is-in'); el.style.removeProperty('--dl'); }, 1400);
    }), { rootMargin: '0px 0px -5% 0px' });
    groups.forEach((g) => $$(g).forEach((el) => {
      if (el.getBoundingClientRect().top < window.innerHeight) return;
      const col = Math.round(el.offsetLeft / Math.max(1, el.offsetWidth));
      el.style.setProperty('--dl', `${Math.min(col, 4) * 70}ms`);
      el.setAttribute('data-rise', '');
      io.observe(el);
    }));
  }

  runFrame();
})();
