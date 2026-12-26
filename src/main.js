(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  // Phones get the content immediately: word-by-word and scroll-lit text only on wide screens
  const wide = matchMedia('(min-width: 52rem)').matches;

  // ---- Split headings into words so they can rise in one by one
  const split = (el) => {
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((part) => {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.append(' '); return; }
          const w = document.createElement('span'); w.className = 'w'; w.textContent = part; frag.append(w);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) walk(n);
    });
    walk(el);
    const words = $$('.w', el);
    words.forEach((w, i) => w.style.setProperty('--i', i));
    return words;
  };
  if (!reduce && wide) $$('.hero__headline, .h2').forEach((el) => { split(el); el.classList.add('split'); });
  const fillEl = $('[data-fill]');
  const fillWords = fillEl ? (reduce || !wide ? [] : split(fillEl)) : [];
  if (fillWords.length) fillEl.classList.add('fill');

  // ---- Hero: light that follows the pointer, portrait drifting against it
  const hero = $('.hero');
  if (hero && fine && !reduce) {
    const glow = document.createElement('div'); glow.className = 'hero__glow'; glow.setAttribute('aria-hidden', 'true'); hero.prepend(glow);
    const portraitEl = $('.portrait', hero);
    let tx = 0.7, ty = 0.4, x = tx, y = ty, raf = 0;
    const step = () => {
      x += (tx - x) * 0.08; y += (ty - y) * 0.08;
      glow.style.setProperty('--x', (x * 100).toFixed(2) + '%'); glow.style.setProperty('--y', (y * 100).toFixed(2) + '%');
      if (portraitEl) portraitEl.style.setProperty('--shift', `${((0.5 - x) * 22).toFixed(1)}px ${((0.5 - y) * 16).toFixed(1)}px`);
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.001 ? requestAnimationFrame(step) : 0;
    };
    hero.addEventListener('pointermove', (e) => {
      const r = hero.getBoundingClientRect(); tx = (e.clientX - r.left) / r.width; ty = (e.clientY - r.top) / r.height;
      if (!raf) raf = requestAnimationFrame(step);
    });
    step();
  }

  // ---- Portrait lens: black and white until the pointer brings the colour back
  const lens = $('[data-lens]');
  if (lens && $('.portrait__color', lens) && fine && !reduce && CSS.supports('mask-image', 'none')) {
    lens.classList.add('has-lens');
    const at = (e) => { const r = lens.getBoundingClientRect(); lens.style.setProperty('--lx', `${e.clientX - r.left}px`); lens.style.setProperty('--ly', `${e.clientY - r.top}px`); };
    lens.addEventListener('pointerenter', (e) => { at(e); lens.classList.add('is-lit'); });
    lens.addEventListener('pointermove', at);
    lens.addEventListener('pointerleave', () => lens.classList.remove('is-lit', 'is-full'));
    lens.addEventListener('click', () => lens.classList.toggle('is-full'));
    setTimeout(() => { lens.classList.add('is-lit'); setTimeout(() => { if (!lens.matches(':hover')) lens.classList.remove('is-lit'); }, 1400); }, 1900);
  }

  // ---- Magnetic buttons and tilting cards (mouse only)
  if (fine && !reduce) {
    $$('.btn, .header__cta').forEach((b) => {
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); b.style.translate = `${((e.clientX - r.left) / r.width - 0.5) * 14}px ${((e.clientY - r.top) / r.height - 0.5) * 10}px`; });
      b.addEventListener('pointerleave', () => { b.style.translate = ''; });
    });
    $$('.pillars li, .beyond__grid li, .reach__grid > li').forEach((c) => {
      c.addEventListener('pointermove', (e) => {
        const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
        c.style.transform = `perspective(900px) rotateX(${(-py * 5).toFixed(2)}deg) rotateY(${(px * 5).toFixed(2)}deg)`; c.classList.add('is-tilting'); c.style.setProperty('--mx', `${(px + 0.5) * 100}%`); c.style.setProperty('--my', `${(py + 0.5) * 100}%`);
      });
      c.addEventListener('pointerleave', () => { c.style.transform = ''; c.classList.remove('is-tilting'); });
    });
  }

  // ---- Reveal on scroll
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  $$('[data-reveal], .act__label').forEach((el) => io.observe(el));
  const root = document.documentElement;
  const introOn = !root.classList.contains('no-intro') && !reduce;
  setTimeout(() => root.classList.add('is-ready'), introOn ? 1750 : 30);
  if (introOn) setTimeout(() => root.classList.add('no-intro'), 2700);

  // ---- Theme toggle (remembered on this device)
  const themeBtn = $('[data-theme-toggle]');
  if (themeBtn) {
    const sync = () => themeBtn.setAttribute('aria-pressed', root.dataset.theme === 'dark');
    sync();
    themeBtn.addEventListener('click', () => {
      const dark = root.dataset.theme !== 'dark';
      root.classList.add('theme-fade'); setTimeout(() => root.classList.remove('theme-fade'), 700);
      if (dark) root.dataset.theme = 'dark'; else delete root.dataset.theme;
      try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch (e) {}
      sync();
    });
  }

  // ---- Cursor companion: a ring that follows the pointer and names what you can do
  const cur = $('.cursor');
  if (cur && fine && !reduce) {
    const label = $('span', cur);
    let cx = -100, cy = -100, px = cx, py = cy, on = false;
    const loop = () => { px += (cx - px) * 0.2; py += (cy - py) * 0.2; cur.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; requestAnimationFrame(loop); };
    addEventListener('pointermove', (e) => { cx = e.clientX; cy = e.clientY; if (!on) { on = true; px = cx; py = cy; cur.classList.add('is-on'); loop(); } }, { passive: true });
    addEventListener('pointerover', (e) => {
      const tagged = e.target.closest('[data-cursor]'), link = e.target.closest('a, button');
      label.textContent = tagged ? tagged.dataset.cursor : '';
      cur.classList.toggle('has-label', !!tagged);
      cur.classList.toggle('is-link', !tagged && !!link);
    }, { passive: true });
    document.addEventListener('pointerleave', () => cur.classList.remove('is-on'));
    document.addEventListener('pointerenter', () => cur.classList.add('is-on'));
  }

  // ---- Animated counters
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const cio = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      cio.unobserve(e.target);
      const el = e.target, end = +el.dataset.count;
      if (reduce || !wide) { el.textContent = fmt(end); continue; }
      const t0 = performance.now(), dur = 1800;
      const tick = (now) => {
        const p = Math.min(1, (now - t0) / dur);
        el.textContent = fmt(end * (1 - Math.pow(1 - p, 4)));
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
  }, { threshold: 0.6 });
  $$('[data-count]').forEach((el) => { if (!reduce && wide) el.textContent = '0'; cio.observe(el); });

  // ---- Impact tabs
  const tabs = $$('.stat[role="tab"]');
  const select = (tab, focus) => {
    tabs.forEach((t) => {
      const on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      $('#' + t.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  };
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(tab));
    tab.addEventListener('keydown', (e) => {
      const rtl = document.documentElement.dir === 'rtl';
      const next = e.key === (rtl ? 'ArrowLeft' : 'ArrowRight') || e.key === 'ArrowDown';
      const prev = e.key === (rtl ? 'ArrowRight' : 'ArrowLeft') || e.key === 'ArrowUp';
      if (!next && !prev) return;
      e.preventDefault();
      select(tabs[(i + (next ? 1 : -1) + tabs.length) % tabs.length], true);
    });
  });

  // ---- Partnership map: region tabs light up pins and draw arcs from Riyadh
  const map = $('[data-map]');
  if (map) {
    const mtabs = $$('[role="tab"]', map), marks = $$('.map__pin, .map__arcs path', map);
    let auto = !reduce, timer = 0, idx = 0;
    const show = (tab, focus) => {
      idx = mtabs.indexOf(tab);
      mtabs.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = !on; });
      marks.forEach((m) => m.classList.toggle('is-on', m.dataset.region === tab.dataset.region));
      if (focus) tab.focus();
    };
    const stop = () => { auto = false; clearInterval(timer); };
    mtabs.forEach((tab, i) => {
      tab.addEventListener('click', () => { stop(); show(tab); });
      tab.addEventListener('keydown', (e) => {
        const rtl = document.documentElement.dir === 'rtl';
        const next = e.key === (rtl ? 'ArrowLeft' : 'ArrowRight'), prev = e.key === (rtl ? 'ArrowRight' : 'ArrowLeft');
        if (!next && !prev) return;
        e.preventDefault(); stop(); show(mtabs[(i + (next ? 1 : -1) + mtabs.length) % mtabs.length], true);
      });
    });
    $$('.map__pin', map).forEach((pin) => pin.addEventListener('click', () => { stop(); show(mtabs.find((t) => t.dataset.region === pin.dataset.region)); }));
    new IntersectionObserver(([en]) => {
      clearInterval(timer);
      if (!en.isIntersecting) return;
      if (!$('.is-on', map)) show(mtabs[idx]);
      if (auto) timer = setInterval(() => show(mtabs[(idx + 1) % mtabs.length]), 3400);
    }, { threshold: 0.35 }).observe(map);
  }

  // ---- Pillars: tap to open a fuller explanation
  $$('.pillar').forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') !== 'true')));

  // ---- AI section: each press scatters the points, then they gather into something new
  const pc = $('[data-particles]');
  if (pc && pc.getContext) {
    const ctx = pc.getContext('2d'), N = fine ? 520 : 300;
    const arc = (c, x, y, r, a = 0, b = 6.29) => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); };
    const line = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
    const shapes = [
      (c) => { c.stroke(new Path2D('M40 172V88a60 60 0 0 1 120 0v84M55 140h90M74 140a26 26 0 0 1 52 0M100 98V80M72 110L60 98M128 110l12-12')); },
      (c) => { arc(c, 100, 100, 74); [28, 58].forEach((rx) => { c.beginPath(); c.ellipse(100, 100, rx, 74, 0, 0, 6.29); c.stroke(); }); line(c, 26, 100, 174, 100); line(c, 38, 62, 162, 62); line(c, 38, 138, 162, 138); },
      (c) => { arc(c, 100, 82, 52, 2.3, 7.13); c.stroke(new Path2D('M66 122q14 14 14 30h40q0-16 14-30M82 166h36M88 180h24M86 92l14-14 14 14M100 80v70')); },
      (c) => { c.font = '700 96px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.strokeText('AI', 100, 104); c.strokeRect(24, 36, 152, 134); [56, 100, 144].forEach((v) => { line(c, v, 36, v, 14); line(c, v, 170, v, 192); line(c, 24, v - 2, 4, v - 2); line(c, 176, v - 2, 196, v - 2); }); },
      (c) => { c.stroke(new Path2D('M100 18l24 54 58 6-44 39 13 58-51-30-51 30 13-58-44-39 58-6z')); },
      (c) => { c.stroke(new Path2D('M100 56L20 90l80 34 80-34zM54 106v40q46 30 92 0v-40M180 90v56M172 160l8-14 8 14z')); },
      (c) => { c.stroke(new Path2D('M100 170C40 128 18 100 24 66c6-36 56-46 76-8 20-38 70-28 76 8 6 34-16 62-76 104z')); },
      (c) => { c.stroke(new Path2D('M100 16q42 34 36 108H64Q58 50 100 16zM64 100l-30 44 32-6M136 100l30 44-32-6M82 138l-4 22M100 138v44M118 138l4 22')); arc(c, 100, 76, 17); },
    ];
    const targets = (draw) => {
      const o = document.createElement('canvas'); o.width = o.height = 200;
      const c = o.getContext('2d'); c.lineWidth = 3; c.strokeStyle = '#000'; c.lineCap = c.lineJoin = 'round'; draw(c);
      const d = c.getImageData(0, 0, 200, 200).data, all = [];
      for (let y = 0; y < 200; y += 2) for (let x = 0; x < 200; x += 2) if (d[(y * 200 + x) * 4 + 3] > 80) all.push([x / 200 - .5, y / 200 - .5]);
      for (let i = all.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [all[i], all[j]] = [all[j], all[i]]; }
      return all;
    };
    const dots = Array.from({ length: N }, (_, i) => ({ x: Math.random() - .5, y: Math.random() - .5, vx: 0, vy: 0, tx: 0, ty: 0, gold: i % 3 === 0 }));
    let shape = 0, formed = reduce, visible = false, raf = 0, mx = 9, my = 9, size = 440, timer = 0;
    const aim = () => { const t = targets(shapes[shape]); dots.forEach((d, i) => { const p = t[i % t.length]; d.tx = p[0]; d.ty = p[1]; }); };
    const fit = () => { const w = pc.clientWidth || 300, dpr = Math.min(2, devicePixelRatio || 1); size = pc.width = pc.height = w * dpr; };
    const draw = () => {
      raf = 0; ctx.clearRect(0, 0, size, size);
      const S = size * .94, c = size / 2, rad = Math.max(1.2, size / 300);
      for (const d of dots) {
        if (formed) { d.vx += (d.tx - d.x) * .014; d.vy += (d.ty - d.y) * .014; d.vx *= .85; d.vy *= .85; }
        else { d.vx += (Math.random() - .5) * .0008; d.vy += (Math.random() - .5) * .0008; d.vx *= .97; d.vy *= .97; if (Math.abs(d.x) > .48) d.vx -= Math.sign(d.x) * .003; if (Math.abs(d.y) > .48) d.vy -= Math.sign(d.y) * .003; }
        const dx = d.x - mx, dy = d.y - my, q = dx * dx + dy * dy;
        if (q < .016) { const f = (.016 - q) * 1.1; d.vx += dx * f; d.vy += dy * f; }
        d.x += d.vx; d.y += d.vy;
        ctx.fillStyle = d.gold ? '#d0b182' : 'rgba(245,241,233,.85)'; ctx.beginPath(); ctx.arc(c + d.x * S, c + d.y * S, d.gold ? rad * 1.3 : rad, 0, 6.3); ctx.fill();
      }
      if (visible && !reduce) raf = requestAnimationFrame(draw);
    };
    const form = (ms) => { clearTimeout(timer); timer = setTimeout(() => { aim(); formed = true; if (reduce) { dots.forEach((d) => { d.x = d.tx; d.y = d.ty; }); draw(); } }, ms); };
    fit(); aim(); addEventListener('resize', () => { fit(); if (!raf) draw(); });
    if (reduce) { dots.forEach((d) => { d.x = d.tx; d.y = d.ty; }); draw(); }
    pc.addEventListener('pointermove', (e) => { const r = pc.getBoundingClientRect(); mx = ((e.clientX - r.left) / r.width - .5) / .94; my = ((e.clientY - r.top) / r.height - .5) / .94; });
    pc.addEventListener('pointerleave', () => { mx = my = 9; });
    pc.addEventListener('click', () => {
      shape = (shape + 1) % shapes.length; formed = false;
      dots.forEach((d) => { const a = Math.random() * 6.3, v = .012 + Math.random() * .045; d.vx = Math.cos(a) * v; d.vy = Math.sin(a) * v; });
      form(reduce ? 0 : 650);
    });
    new IntersectionObserver(([en]) => {
      visible = en.isIntersecting;
      if (visible) { if (!raf) raf = requestAnimationFrame(draw); if (!formed) form(900); }
    }, { threshold: .25 }).observe(pc);
  }

  // ---- Generic tab groups (How I can help)
  $$('[data-tabs]').forEach((box) => {
    const ts = $$('[role="tab"]', box);
    const pick = (tab, focus) => { ts.forEach((t) => { const on = t === tab; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; $('#' + t.getAttribute('aria-controls')).hidden = !on; }); if (focus) tab.focus(); };
    ts.forEach((tab, i) => {
      tab.addEventListener('click', () => pick(tab));
      tab.addEventListener('keydown', (e) => {
        const rtl = document.documentElement.dir === 'rtl';
        const next = e.key === (rtl ? 'ArrowLeft' : 'ArrowRight'), prev = e.key === (rtl ? 'ArrowRight' : 'ArrowLeft');
        if (!next && !prev) return;
        e.preventDefault(); pick(ts[(i + (next ? 1 : -1) + ts.length) % ts.length], true);
      });
    });
  });

  // ---- Motto band: speeds up under the pointer and while you scroll
  const band = $('.motto'), bandAnims = band ? $$('.motto__track', band).map((el) => el.getAnimations ? el.getAnimations()[0] : null).filter(Boolean) : [], bandAnim = bandAnims[0] || null;
  let bandHover = false, bandBoost = 0, bandTimer = 0;
  const bandRate = () => bandAnims.forEach((an) => { an.playbackRate = (bandHover ? 6 : 1) + bandBoost; });
  if (band && bandAnim) {
    band.addEventListener('pointerenter', () => { bandHover = true; bandRate(); });
    band.addEventListener('pointerleave', () => { bandHover = false; bandRate(); });
  }

  // ---- CV dropdown closes on outside click / Escape
  $$('.cvmenu').forEach((d) => { addEventListener('click', (e) => { if (d.open && !d.contains(e.target)) d.open = false; }); addEventListener('keydown', (e) => { if (e.key === 'Escape') d.open = false; }); });

  // ---- Menu
  const menu = $('#menu'), toggle = $('[data-menu-toggle]'), label = $('[data-menu-label]');
  const setMenu = (open) => {
    toggle.setAttribute('aria-expanded', open);
    label.textContent = open ? label.dataset.close : label.dataset.open;
    document.documentElement.classList.toggle('menu-open', open);
    if (open) { menu.hidden = false; requestAnimationFrame(() => menu.classList.add('is-open')); }
    else { menu.classList.remove('is-open'); setTimeout(() => { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 450); }
  };
  toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { setMenu(false); toggle.focus(); } });

  // ---- Scroll-driven: progress bar, header, timeline lines, chapter label
  const bar = $('.progress i'), header = $('[data-header]'), chapter = $('[data-chapter]');
  // ---- Story of hope: an illustrated scene scrubbed by scroll
  const story = $('[data-story]');
  let storyDraw = null;
  if (story && !reduce) {
    story.classList.add('is-live');
    const part = (k) => $(`[data-s="${k}"]`, story);
    const P = { glow: part('glow'), rain: part('rain'), arch: part('arch'), sun: part('sun'), rays: part('rays'), thread: part('thread'), tangle: part('tangle'), a: part('a'), torso: part('a-torso'), b: part('b'), motto: part('motto') };
    const caps = $$('.story__captions li', story), dots = $$('.story__dots i', story);
    const seg = (p, a, b) => Math.max(0, Math.min(1, (p - a) / (b - a)));
    const ease = (v) => v * v * (3 - 2 * v);
    let lastCap = -1;
    storyDraw = (vh) => {
      const r = story.getBoundingClientRect();
      if (r.bottom < -vh || r.top > vh * 2) return;
      const p = Math.max(0, Math.min(1, -r.top / Math.max(1, story.offsetHeight - vh)));
      const drawn = seg(p, 0.01, 0.17), undone = seg(p, 0.44, 0.68);
      P.tangle.setAttribute('stroke-dashoffset', Math.min(1, 1 - drawn + undone).toFixed(3));
      P.rain.setAttribute('opacity', (seg(p, 0, 0.08) * (1 - seg(p, 0.6, 0.84))).toFixed(3));
      P.b.setAttribute('transform', `translate(${((1 - ease(seg(p, 0.2, 0.38))) * 230).toFixed(1)} 0)`);
      P.b.setAttribute('opacity', seg(p, 0.2, 0.3).toFixed(3));
      P.thread.setAttribute('stroke-dashoffset', (1 - ease(seg(p, 0.44, 0.7))).toFixed(3));
      P.thread.setAttribute('opacity', (1 - seg(p, 0.84, 0.96)).toFixed(3));
      P.torso.setAttribute('transform', `rotate(${(24 * (1 - ease(seg(p, 0.5, 0.86)))).toFixed(2)} 470 455)`);
      P.a.setAttribute('opacity', (0.5 + 0.5 * seg(p, 0.45, 0.85)).toFixed(3));
      P.sun.setAttribute('transform', `translate(0 ${((1 - ease(seg(p, 0.64, 0.9))) * 84).toFixed(1)})`);
      P.rays.setAttribute('opacity', seg(p, 0.8, 0.94).toFixed(3));
      P.glow.setAttribute('opacity', ease(seg(p, 0.6, 0.95)).toFixed(3));
      P.arch.setAttribute('stroke-dashoffset', (1 - ease(seg(p, 0.8, 1))).toFixed(3));
      P.motto.style.opacity = seg(p, 0.9, 0.99).toFixed(3);
      const cap = p < 0.2 ? 0 : p < 0.44 ? 1 : p < 0.7 ? 2 : 3;
      if (cap !== lastCap) { lastCap = cap; caps.forEach((c, i) => c.classList.toggle('is-on', i === cap)); dots.forEach((d, i) => d.classList.toggle('is-on', i <= cap)); }
    };
    // play / skip
    const playBtn = $('[data-story-play]', story), skipBtn = $('[data-story-skip]', story);
    let playing = 0;
    const stopPlay = () => { if (playing) { cancelAnimationFrame(playing); playing = 0; playBtn.classList.remove('is-playing'); } };
    const bounds = () => { const top = story.getBoundingClientRect().top + scrollY; return [top, top + story.offsetHeight - innerHeight]; };
    playBtn.addEventListener('click', () => {
      if (playing) { stopPlay(); return; }
      const [a, b] = bounds(), from = scrollY >= b - 4 ? a : Math.max(a, scrollY), dur = 9000 * (b - from) / (b - a), t0 = performance.now();
      playBtn.classList.add('is-playing');
      const tick = (now) => { const k = Math.min(1, (now - t0) / dur); scrollTo({ top: from + (b - from) * k, behavior: 'instant' }); playing = k < 1 ? requestAnimationFrame(tick) : (playBtn.classList.remove('is-playing'), 0); };
      playing = requestAnimationFrame(tick);
    });
    skipBtn.addEventListener('click', () => { stopPlay(); scrollTo({ top: bounds()[1] + innerHeight, behavior: 'smooth' }); });
    ['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, stopPlay, { passive: true }));
  }

  // ---- Journey: on wide screens the three acts travel sideways as you scroll
  const jPin = $('[data-journey]'), jTrack = jPin && $('.journey__track', jPin), jBar = jPin && $('.journey__bar i', jPin);
  const jWide = matchMedia('(min-width: 68rem) and (min-height: 40rem)');
  let jMax = 0, jOn = false;
  const J_RATE = 0.5;
  const jMeasure = () => {
    if (!jPin) return;
    jOn = jWide.matches && !reduce;
    jPin.classList.toggle('is-h', jOn);
    if (!jOn) { jPin.style.height = ''; jTrack.style.transform = ''; return; }
    jMax = Math.max(0, jTrack.scrollWidth - document.documentElement.clientWidth);
    jPin.style.height = `${Math.round(jMax * J_RATE) + innerHeight}px`;
  };
  jMeasure();
  addEventListener('resize', jMeasure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(jMeasure);
  const jItems = jPin ? $$('.ms', jPin) : [];
  const jActs = jPin ? $$('.act', jPin) : [], jBtns = jPin ? $$('[data-jump]', jPin) : [];
  jBtns.forEach((btn) => btn.addEventListener('click', () => {
    const top = jPin.getBoundingClientRect().top + scrollY;
    if (btn.dataset.jump === 'end') { scrollTo({ top: top + jPin.offsetHeight - 80, behavior: 'smooth' }); return; }
    const act = jActs[+btn.dataset.jump], first = jActs[0];
    const ar = act.getBoundingClientRect(), fr = first.getBoundingClientRect();
    const offset = root.dir === 'rtl' ? fr.right - ar.right : ar.left - fr.left;
    scrollTo({ top: top + Math.min(jMax, offset) * J_RATE + 2, behavior: 'smooth' });
  }));

  const acts = $$('[data-act]').map((a) => ({ list: $('.act__list', a), fill: $('.act__line i', a), items: $$('.ms', a) }));
  const sections = $$('[data-section]');
  const navLinks = $$('[data-nav]'), heroGrid = $('.hero__grid'), lampEl = $('[data-lamp]');
  let lastY = scrollY, ticking = false, lastBandY = scrollY;

  const update = () => {
    ticking = false;
    const y = scrollY, vh = innerHeight;
    bar.style.transform = `scaleX(${Math.min(1, y / Math.max(1, document.documentElement.scrollHeight - vh))})`;
    header.classList.toggle('is-solid', y > vh * 0.7);
    header.classList.toggle('is-hidden', y > vh && y > lastY + 4 && !document.documentElement.classList.contains('menu-open'));
    if (y < lastY - 4 || y < vh) header.classList.remove('is-hidden');
    lastY = y;

    if (storyDraw) storyDraw(vh);
    if (bandAnim) { bandBoost = Math.min(8, Math.abs(y - lastBandY) / 12); lastBandY = y; bandRate(); clearTimeout(bandTimer); bandTimer = setTimeout(() => { bandBoost = 0; bandRate(); }, 180); }
    if (jOn) {
      const jr = jPin.getBoundingClientRect(), jp = Math.max(0, Math.min(1, -jr.top / Math.max(1, jPin.offsetHeight - vh)));
      jTrack.style.transform = `translate3d(${((root.dir === 'rtl' ? 1 : -1) * jp * jMax).toFixed(1)}px,0,0)`;
      jBar.style.transform = `scaleX(${jp})`;
      const mid = innerWidth * 0.62;
      let actNow = 0;
      jActs.forEach((act, i) => { const b = act.getBoundingClientRect(); if (root.dir === 'rtl' ? b.right > innerWidth * 0.45 : b.left < innerWidth * 0.55) actNow = i; });
      jBtns.forEach((btn) => btn.classList.toggle('is-on', +btn.dataset.jump === actNow));
      jItems.forEach((m) => { const b = m.getBoundingClientRect(); m.classList.toggle('is-passed', root.dir === 'rtl' ? b.right > innerWidth - mid : b.left < mid); });
    }
    for (const a of jOn ? [] : acts) {
      const r = a.list.getBoundingClientRect();
      const p = Math.max(0, Math.min(1, (vh * 0.6 - r.top) / r.height));
      a.fill.style.transform = `scaleY(${p})`;
      const edge = r.top + r.height * p;
      a.items.forEach((m) => m.classList.toggle('is-passed', m.getBoundingClientRect().top + 14 < edge));
    }

    if (heroGrid && !reduce && y < vh * 1.2) { heroGrid.style.transform = `translateY(${(y * 0.18).toFixed(1)}px)`; heroGrid.style.opacity = Math.max(0, 1 - y / (vh * 0.85)).toFixed(3); }
    if (fillWords.length) {
      const r = fillEl.getBoundingClientRect();
      const lit = Math.max(0, Math.min(1, (vh * 0.88 - r.top) / (vh * 0.55 + r.height))) * fillWords.length;
      fillWords.forEach((w, i) => w.classList.toggle('on', i < lit));
      if (lampEl) lampEl.style.setProperty('--lit', (lit / fillWords.length).toFixed(3));
    }

    let current = sections[0];
    for (const s of sections) if (s.getBoundingClientRect().top <= vh * 0.5) current = s;
    const idx = String(sections.indexOf(current) + 1).padStart(2, '0');
    const text = `${idx} — ${current.dataset.section}`;
    if (chapter.textContent !== text) chapter.textContent = text;
    navLinks.forEach((a) => a.classList.toggle('is-active', a.dataset.nav === current.id));
    chapter.classList.toggle('is-visible', y > vh * 0.6 && y + vh < document.documentElement.scrollHeight - 160);
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  update();
})();

// ---- The sky: stars behind everything that drift, make way for the pointer and join into constellations
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sky = document.createElement('canvas'); sky.className = 'sky'; sky.setAttribute('aria-hidden', 'true'); document.body.append(sky);
  const c = sky.getContext('2d');
  let w = 0, h = 0, stars = [], mx = -999, my = -999, raf = 0, shot = null, nextShot = 2500;
  const fit = () => {
    const d = Math.min(2, devicePixelRatio || 1); w = innerWidth; h = innerHeight; sky.width = w * d; sky.height = h * d; c.setTransform(d, 0, 0, d, 0, 0);
    const n = Math.round(Math.min(190, w * h / 7000));
    stars = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, z: .25 + Math.random() * .75, p: Math.random() * 6.3, ox: 0, oy: 0 }));
  };
  const frame = (t) => {
    raf = 0; c.clearRect(0, 0, w, h); const near = [];
    for (const s of stars) {
      const x0 = (s.x + t * .006 * s.z) % w, y0 = ((s.y - scrollY * .12 * s.z) % h + h) % h;
      const dx = x0 + s.ox - mx, dy = y0 + s.oy - my, dist = Math.hypot(dx, dy);
      if (dist < 130 && dist > 0) { const f = (130 - dist) / 130 * 6 * s.z; s.ox += dx / dist * f; s.oy += dy / dist * f; }
      s.ox *= .93; s.oy *= .93;
      const x = x0 + s.ox, y = y0 + s.oy, r = s.z * 1.9, glow = calm ? .7 : .45 + .45 * Math.sin(t * .0022 * s.z + s.p);
      c.globalAlpha = Math.max(.12, glow); c.fillStyle = '#c8a263'; c.beginPath(); c.arc(x, y, r, 0, 6.3); c.fill();
      if (r > 1.6) { c.globalAlpha *= .5; c.fillRect(x - r * 3, y - .5, r * 6, 1); c.fillRect(x - .5, y - r * 3, 1, r * 6); }
      if (Math.hypot(x - mx, y - my) < 210) near.push([x, y]);
    }
    c.strokeStyle = '#c8a263'; c.lineWidth = .8;
    for (let i = 0; i < near.length; i++) {
      const [x, y] = near[i];
      c.globalAlpha = .45 * Math.max(0, 1 - Math.hypot(x - mx, y - my) / 210); c.beginPath(); c.moveTo(x, y); c.lineTo(mx, my); c.stroke();
      for (let j = i + 1; j < near.length; j++) { const d = Math.hypot(x - near[j][0], y - near[j][1]); if (d < 110) { c.globalAlpha = .4 * (1 - d / 110); c.beginPath(); c.moveTo(x, y); c.lineTo(near[j][0], near[j][1]); c.stroke(); } }
    }
    if (!calm) {
      if (!shot && t > nextShot) shot = { x: Math.random() * w, y: Math.random() * h * .5, born: t };
      if (shot) {
        const a = (t - shot.born) / 900;
        if (a >= 1) { shot = null; nextShot = t + 3500 + Math.random() * 5000; }
        else { const x = shot.x + a * 340, y = shot.y + a * 170, g = c.createLinearGradient(x - 110, y - 55, x, y); g.addColorStop(0, 'rgba(208,177,130,0)'); g.addColorStop(1, '#e8cfa0'); c.globalAlpha = Math.sin(Math.PI * a); c.strokeStyle = g; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - 110, y - 55); c.lineTo(x, y); c.stroke(); }
      }
    }
    c.globalAlpha = 1;
    if (!calm && !document.hidden) raf = requestAnimationFrame(frame);
  };
  const run = () => { if (!raf) raf = requestAnimationFrame(frame); };
  addEventListener('resize', () => { fit(); run(); });
  addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
  addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') mx = my = -999; });
  document.documentElement.addEventListener('pointerleave', () => { mx = my = -999; });
  document.addEventListener('visibilitychange', run);
  if (calm) addEventListener('scroll', run, { passive: true });
  fit(); run();
}

// ---- Instead of a line down the side: a small sun that rises inside the arch as you read, and takes you back up
{
  const b = document.createElement('button'); b.type = 'button'; b.className = 'dial';
  b.setAttribute('aria-label', document.documentElement.lang === 'ar' ? 'العودة للأعلى' : 'Back to top');
  b.innerHTML = '<svg viewBox="0 0 48 56" aria-hidden="true"><defs><clipPath id="dial-clip"><rect x="0" y="0" width="48" height="46"/></clipPath></defs><path d="M7 46V24a17 17 0 0 1 34 0v22M4 46h40" class="dial__line"/><g clip-path="url(#dial-clip)"><g class="dial__sun"><circle cx="24" cy="46" r="8"/><path d="M24 33v-4M14 37l-3-3M34 37l3-3"/></g></g></svg>';
  document.body.append(b);
  const sun = b.querySelector('.dial__sun');
  const move = () => { const p = Math.min(1, scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)); sun.style.transform = 'translateY(' + ((1 - p) * 9 - p * 12) + 'px)'; b.classList.toggle('is-on', scrollY > innerHeight * .6); b.classList.toggle('is-full', p > .985); };
  addEventListener('scroll', move, { passive: true }); b.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' })); move();
}

// ---- Doors: they lean towards the pointer and let out sparks when they open
{
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelectorAll('#paths [role="tab"]').forEach((t) => {
    t.addEventListener('pointermove', (e) => { if (calm) return; const r = t.getBoundingClientRect(); t.style.transform = 'perspective(700px) rotateY(' + ((e.clientX - r.left) / r.width - .5) * 14 + 'deg) rotateX(' + (.5 - (e.clientY - r.top) / r.height) * 12 + 'deg) translateY(-6px)'; });
    t.addEventListener('pointerleave', () => { t.style.transform = ''; });
    t.addEventListener('click', () => {
      if (calm) return; const door = t.querySelector('.door'); if (!door) return;
      for (let i = 0; i < 18; i++) {
        const s = document.createElement('b'); s.className = 'spark'; door.append(s);
        const a = Math.random() * 6.3, d = 30 + Math.random() * 60;
        s.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + Math.sin(a) * d + 'px) scale(0)', opacity: 0 }], { duration: 700 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => s.remove();
      }
    });
  });
}

// ---- The globe: the same land dots as the flat map, turned back into a sphere, with a line from Riyadh to each country
{
  const map = document.querySelector('[data-map]'), stage = map && map.querySelector('.map__stage');
  if (stage) {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches, RAD = Math.PI / 180;
    const vec = (lon, lat) => [Math.cos(lat * RAD) * Math.sin(lon * RAD), Math.sin(lat * RAD), Math.cos(lat * RAD) * Math.cos(lon * RAD)];
    const R = [[1,0],[.9986,.062],[.9954,.124],[.99,.186],[.9822,.248],[.973,.31],[.96,.372],[.9427,.434],[.9216,.4958],[.8962,.5571],[.8679,.6176],[.835,.6769],[.7986,.7346],[.7597,.7903],[.7186,.8435],[.6732,.8936],[.6213,.9394],[.5722,.9761],[.5322,1]];
    // flat map pixel -> longitude, latitude (Robinson)
    const unproject = (x, y) => {
      const Y = (y - 284.32) / -333.56, a = Math.min(1, Math.abs(Y)); let i = 0; while (i < 17 && R[i + 1][1] < a) i++;
      const t = (a - R[i][1]) / (R[i + 1][1] - R[i][1]), lat = (i + t) * 5 * Math.sign(Y), X = R[i][0] + (R[i + 1][0] - R[i][0]) * t;
      return [(x - 502.1) / (3.3732 * X), lat];
    };
    const HOME = vec(46.7, 24.7);
    const PLACES = [['gulf',51.2,25.3],['gulf',50.5,26],['gulf',47.9,29.4],['gulf',54.4,24.4],['us',-95,39],['europe',-1.5,52.5],['europe',2.3,47],['europe',10,51],['europe',5.3,52.2,1],['europe',4.5,50.6,1],['asia',110,33],['asia',102,3.5],['au',147,-32]].map(([region, lon, lat, visit]) => ({ region, visit, v: vec(lon, lat) }));
    const VIEW = { sa: [46, 22], gulf: [51, 24], europe: [8, 45], us: [-85, 34], asia: [100, 22], au: [128, -20] };
    const canvas = document.createElement('canvas'); canvas.className = 'globe'; stage.after(canvas); stage.hidden = true;
    const ctx = canvas.getContext('2d');
    let land = [], size = 0, lon = 46, lat = 22, aim = null, region = null, drawn = calm ? 1 : 0, seen = false, held = null, last = 0, raf = 0, idleAt = 0;
    const fit = () => { const w = canvas.clientWidth; if (!w) return; const d = Math.min(2, devicePixelRatio || 1); size = w; canvas.width = canvas.height = w * d; ctx.setTransform(d, 0, 0, d, 0, 0); paint(); };
    // turn the world so that (lon, lat) faces the reader
    const turn = ([x, y, z]) => { const a = -lon * RAD, b = lat * RAD, x1 = x * Math.cos(a) + z * Math.sin(a), z1 = z * Math.cos(a) - x * Math.sin(a); return [x1, y * Math.cos(b) - z1 * Math.sin(b), y * Math.sin(b) + z1 * Math.cos(b)]; };
    const paint = () => {
      if (!size) return; const r = size * .42, c = size / 2, at = p => [c + p[0] * r, c - p[1] * r];
      ctx.clearRect(0, 0, size, size);
      const g = ctx.createRadialGradient(c - r * .4, c - r * .5, r * .1, c, c, r); g.addColorStop(0, '#1f342c'); g.addColorStop(1, '#0b1411');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c, c, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#c9c1ae';
      for (const v of land) { const p = turn(v); if (p[2] <= 0) continue; ctx.globalAlpha = .12 + .6 * p[2]; const [x, y] = at(p); ctx.fillRect(x - 1, y - 1, 2, 2); }
      ctx.globalAlpha = 1;
      PLACES.forEach((pl, i) => {
        const share = Math.max(0, Math.min(1, drawn * (PLACES.length + 3) - i)); if (!share) return;
        const on = !region || region === pl.region, color = pl.visit ? '#8fb8a8' : '#e0bd85';
        const dot = Math.max(-1, Math.min(1, HOME[0] * pl.v[0] + HOME[1] * pl.v[1] + HOME[2] * pl.v[2])), angle = Math.acos(dot) || 1e-6;
        ctx.strokeStyle = color; ctx.lineWidth = on ? 1.8 : 1; ctx.globalAlpha = on ? .95 : .25; ctx.setLineDash(pl.visit ? [3, 4] : []); ctx.beginPath(); let pen = false;
        for (let k = 0; k <= 40; k++) {
          const t = k / 40 * share, a = Math.sin((1 - t) * angle) / Math.sin(angle), b = Math.sin(t * angle) / Math.sin(angle), lift = 1 + Math.min(.22, angle * .16) * Math.sin(Math.PI * t);
          const p = turn([0, 1, 2].map(j => (HOME[j] * a + pl.v[j] * b) * lift)), hidden = p[2] < 0 && Math.hypot(p[0], p[1]) < 1, [x, y] = at(p);
          if (hidden) { pen = false; continue; } if (pen) ctx.lineTo(x, y); else ctx.moveTo(x, y); pen = true;
        }
        ctx.stroke(); ctx.setLineDash([]);
        const end = turn(pl.v); if (share === 1 && end[2] > 0) { const [x, y] = at(end); ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, on ? 3.5 : 2.5, 0, 7); ctx.fill(); }
      });
      const h = turn(HOME); if (h[2] > 0) { const [x, y] = at(h); ctx.globalAlpha = 1; ctx.fillStyle = '#fffdf8'; ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fill(); ctx.strokeStyle = '#e0bd85'; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke(); }
      ctx.globalAlpha = 1;
    };
    const frame = now => {
      const dt = Math.min(50, now - last); last = now;
      if (drawn < 1) drawn = Math.min(1, drawn + dt / 4000);
      if (aim && !held) { const dx = ((aim[0] - lon + 540) % 360) - 180, dy = aim[1] - lat, e = calm ? 1 : 1 - Math.pow(.995, dt); lon += dx * e; lat += dy * e; if (Math.abs(dx) + Math.abs(dy) < .3) aim = null; }
      else if (!held && !calm && !region && now > idleAt) lon += dt * .006;
      paint(); raf = seen ? requestAnimationFrame(frame) : 0;
    };
    new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); } }, { threshold: .15 }).observe(canvas);
    canvas.addEventListener('pointerdown', e => { held = [e.clientX, e.clientY]; aim = null; canvas.setPointerCapture(e.pointerId); });
    canvas.addEventListener('pointermove', e => { if (!held) return; lon -= (e.clientX - held[0]) * .35; lat = Math.max(-60, Math.min(60, lat + (e.clientY - held[1]) * .35)); held = [e.clientX, e.clientY]; if (!raf) paint(); });
    const release = () => { held = null; idleAt = performance.now() + 2500; }; canvas.addEventListener('pointerup', release); canvas.addEventListener('pointercancel', release);
    map.querySelectorAll('.map__tabs [role="tab"]').forEach(tab => tab.addEventListener('click', () => { region = tab.dataset.region; aim = VIEW[region]; if (!raf) { if (calm) [lon, lat] = aim; paint(); } }));
    new ResizeObserver(fit).observe(canvas);
    fetch(stage.querySelector('img').src).then(x => x.text()).then(svg => { land = [...svg.matchAll(/M([\d.]+) ([\d.]+)h0/g)].map(m => vec(...unproject(+m[1], +m[2]))); paint(); });
  }
}