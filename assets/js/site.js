{
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* theme: stored choice, else whatever the host set, else the system setting */
  const store = {
    get() { try { return localStorage.getItem('cf-theme'); } catch (e) { return null; } },
    set(v) { try { localStorage.setItem('cf-theme', v); } catch (e) {} }
  };
  const saved = store.get();
  if (saved) root.dataset.theme = saved;
  else if (!root.dataset.theme) root.dataset.theme = matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  const themeBtn = document.getElementById('theme');
  const syncTheme = () => {
    const dark = root.dataset.theme === 'dark';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to light theme' : 'Switch to dark theme');
    themeBtn.querySelector('.sun').style.display = dark ? 'block' : 'none';
    themeBtn.querySelector('.moon').style.display = dark ? 'none' : 'block';
    document.querySelectorAll('meta[name="theme-color"]').forEach(m => { m.content = dark ? '#11110f' : '#ffffff'; });
  };
  syncTheme();
  themeBtn.addEventListener('click', () => {
    root.dataset.theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
    store.set(root.dataset.theme);
    syncTheme();
  });

  /* full-screen menu */
  const menuBtn = document.getElementById('menu-btn');
  const menuLinks = [...document.querySelectorAll('.menu nav a')];
  menuLinks.forEach((a, i) => { a.style.transitionDelay = (60 + i * 40) + 'ms'; });
  const setMenu = (open) => {
    document.body.classList.toggle('menu-open', open);
    menuBtn.setAttribute('aria-expanded', open);
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) setTimeout(() => menuLinks[0] && menuLinks[0].focus(), 200);
  };
  menuBtn.addEventListener('click', () => setMenu(!document.body.classList.contains('menu-open')));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });
  document.querySelectorAll('.menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));

  /* split headings into letters for the reveal */
  document.querySelectorAll('.split').forEach(el => {
    let i = 0;
    const words = el.textContent.trim().split(/\s+/);
    el.setAttribute('aria-label', el.textContent.trim());
    el.innerHTML = words.map(w => '<span class="w" aria-hidden="true">' +
      [...w].map(ch => '<span class="c" style="--i:' + (i++) + '">' + ch.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>').join('') +
      '</span>').join(' ');
  });

  /* reveal on scroll */
  const revealObs = new IntersectionObserver((entries) => {
    entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); revealObs.unobserve(en.target); } });
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.12 });
  document.querySelectorAll('[data-reveal], .split').forEach(el => reduce ? el.classList.add('in') : revealObs.observe(el));

  /* scroll ruler */
  const ruler = document.querySelector('.ruler');
  const ticks = ruler ? [...ruler.children] : [];
  /* stacked work cards */
  const cards = [...document.querySelectorAll('.stack .card')];
  const wide = matchMedia('(min-width: 1024px)');

  let ticking = false;
  const onScroll = () => {
    ticking = false;
    document.body.classList.toggle('scrolled', scrollY > 40);
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
    if (ticks.length) {
      const k = Math.round(p * (ticks.length - 1));
      ticks.forEach((t, i) => { const d = Math.abs(i - k); t.className = d === 0 ? 'on' : d === 1 ? 'n1' : d === 2 ? 'n2' : ''; });
    }
    if (!reduce) {
      cards.forEach((c, i) => {
        const next = cards[i + 1];
        if (!wide.matches || !next) { c.style.transform = ''; c.style.opacity = ''; return; }
        const top = parseFloat(getComputedStyle(c).top) || 0;
        const overlap = (top + c.offsetHeight) - next.getBoundingClientRect().top;
        const t = Math.min(1, Math.max(0, overlap / c.offsetHeight));
        c.style.transform = 'scale(' + (1 - 0.05 * t).toFixed(4) + ')';
        c.style.opacity = (1 - 0.4 * t).toFixed(3);
      });
    }
  };
  addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  addEventListener('resize', onScroll);
  onScroll();

  /* experience: years at each company, worked out from the from and to years ("now" is this year) */
  document.querySelectorAll('.xp-yr[data-from]').forEach(el => {
    const from = +el.dataset.from, to = el.dataset.to === 'now' ? new Date().getFullYear() : +el.dataset.to;
    const n = to - from, out = el.querySelector('.xp-n');
    if (out && n >= 0) out.textContent = '(' + (n < 1 ? '<1 yr' : n + (n === 1 ? ' yr' : ' yrs')) + ')';
  });

  /* experience rows */
  document.querySelectorAll('.xp-row').forEach(row => {
    const btn = row.querySelector('.tog');
    if (!btn) return;
    row.addEventListener('click', ev => {
      if (ev.target.closest('.xp-more ul') || String(getSelection()).length) return;   // clicks on the points or text selection don't toggle
      const open = !row.classList.contains('open');
      row.classList.toggle('open', open);
      row.setAttribute('aria-expanded', open);
      btn.setAttribute('aria-expanded', open);
    });
  });

  /* header nav: mark the section in view (home page).
     Measured from scroll position, not IntersectionObserver's rootMargin: browsers ignore that margin when
     the page runs inside a frame from another site (as in the artifact viewer), which lit the wrong item. */
  const navLinks = [...document.querySelectorAll('.topnav a[data-sec]')];
  const navPairs = navLinks.map(a => [a, document.getElementById(a.dataset.sec)]).filter(p => p[1]);
  if (navPairs.length) {
    let queued = false;
    const markNav = () => {
      queued = false;
      const probe = innerHeight * 0.45;   // the section crossing this line is the one being read
      const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 4;
      let cur = null;
      for (const [a, sec] of navPairs) if (sec.getBoundingClientRect().top <= probe) cur = a;
      if (atEnd && cur) cur = navPairs[navPairs.length - 1][0];
      navLinks.forEach(l => {
        const on = l === cur;
        l.classList.toggle('on', on);
        if (on) l.setAttribute('aria-current', 'true'); else l.removeAttribute('aria-current');
      });
    };
    addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(markNav); } }, { passive: true });
    addEventListener('resize', markNav);
    addEventListener('load', markNav);
    markNav();
  }
  addEventListener('resize', () => { if (innerWidth >= 1100) setMenu(false); });

  /* case study contents: highlight the section in view */
  const tocLinks = [...document.querySelectorAll('.toc a')];
  if (tocLinks.length) {
    const map = new Map(tocLinks.map(a => [a.getAttribute('href').slice(1), a]));
    const spy = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) { tocLinks.forEach(a => a.classList.remove('on')); const a = map.get(en.target.id); if (a) a.classList.add('on'); }
      });
    }, { rootMargin: '-30% 0px -60% 0px' });
    map.forEach((a, id) => { const s = document.getElementById(id); if (s) spy.observe(s); });
  }
}

/* kind words: "Load more" reveals the next batch of recommendations */
(() => {
  const btn = document.getElementById('kw-more');
  if (!btn) return;
  const step = +btn.dataset.step || 6;
  btn.addEventListener('click', () => {
    const hidden = [...document.querySelectorAll('#kws .kw[hidden]')];
    hidden.slice(0, step).forEach((f, i) => {
      f.hidden = false;
      f.style.setProperty('--d', `${(i % 3) * 0.08}s`);
      requestAnimationFrame(() => requestAnimationFrame(() => f.classList.add('in')));
    });
    const left = hidden.length - step;
    if (left > 0) btn.querySelector('.mono').textContent = `(${left})`;
    else btn.parentElement.remove();
  });
})();

/* case study videos: play in place on the live site; in a framed preview (where other sites can't be embedded) the link opens YouTube */
(() => {
  const players = document.querySelectorAll('.vplay[data-yt]');
  if (!players.length || window.self !== window.top) return;
  players.forEach(a => a.addEventListener('click', ev => {
    ev.preventDefault();
    const id = a.dataset.yt, box = document.createElement('div');
    box.className = 'vframe';
    box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1" title="${a.getAttribute('aria-label') || 'Video'}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`;
    a.replaceWith(box);
  }));
})();

/* book a call: opens the Google Calendar booking page in a modal on the live site; in a framed preview the link opens in a new tab */
(() => {
  const link = document.querySelector('a[data-book]'), bk = document.getElementById('bk');
  if (!link || !bk) return;
  link.target = '_blank'; link.rel = 'noopener';
  if (window.self !== window.top) return;
  const frame = bk.querySelector('.bk-f'), close = () => { bk.hidden = true; document.body.style.overflow = ''; link.focus(); };
  link.addEventListener('click', ev => {
    ev.preventDefault();
    if (!frame.firstChild) {
      const u = new URL(link.href);
      if (u.hostname === 'calendar.google.com') u.searchParams.set('gv', 'true');
      frame.innerHTML = `<iframe src="${u.href}" title="Book a call with Clive"></iframe>`;
    }
    bk.hidden = false; document.body.style.overflow = 'hidden'; bk.querySelector('.bk-x').focus();
  });
  bk.querySelector('.bk-x').addEventListener('click', close);
  bk.addEventListener('click', ev => { if (ev.target === bk) close(); });
  addEventListener('keydown', ev => { if (ev.key === 'Escape' && !bk.hidden) close(); });
})();

/* all work: filter chips */
(() => {
  const chips = document.querySelectorAll('.chip[data-f]'), tiles = document.querySelectorAll('#tiles .tile');
  if (!chips.length) return;
  chips.forEach(c => c.addEventListener('click', () => {
    chips.forEach(x => { x.classList.toggle('on', x === c); x.setAttribute('aria-pressed', x === c); });
    const f = c.dataset.f;
    tiles.forEach(t => { t.hidden = !(f === 'all' || t.dataset.cat.split('|').includes(f)); });
  }));
})();

/* click-to-enlarge for any img[data-zoom] (pages with their own #lb keep theirs).
   Images that share a data-g value form a gallery: prev/next buttons and arrow keys step through them. */
(() => {
  if (document.getElementById('lb') || !document.querySelector('img[data-zoom], [data-zoom-later]')) return;
  const lb = document.createElement('div');
  lb.className = 'lb'; lb.id = 'lb'; lb.hidden = true;
  lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Full-size image');
  const arrow = d => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + d + '"/></svg>';
  lb.innerHTML = '<div class="lb-bar"><span class="lb-hint">Click the image to zoom in or out</span><button class="lb-x" type="button" aria-label="Close">Close <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="lb-s"><img alt=""></div>'
    + '<div class="lb-nav" hidden><button class="lb-p" type="button" aria-label="Previous screen">' + arrow('M15 6l-6 6 6 6') + '</button><span class="lb-c" aria-live="polite"></span><button class="lb-n" type="button" aria-label="Next screen">' + arrow('M9 6l6 6-6 6') + '</button></div>';
  document.body.appendChild(lb);
  const li = lb.querySelector('img'), sc = lb.querySelector('.lb-s'), x = lb.querySelector('.lb-x'),
        nav = lb.querySelector('.lb-nav'), cnt = lb.querySelector('.lb-c');
  let last, set = [], idx = 0;
  const src = t => t.dataset.full || t.currentSrc || t.src;
  const show = i => {
    idx = (i + set.length) % set.length; const it = set[idx];
    li.src = it.src; li.alt = it.alt; lb.classList.remove('z'); sc.scrollTo(0, 0);
    cnt.textContent = (it.cap ? it.cap + '  ·  ' : '') + (idx + 1) + ' / ' + set.length;
  };
  const open = t => {
    last = document.activeElement;
    const g = t.dataset.g, seen = new Set(); set = [];
    (g ? document.querySelectorAll('img[data-zoom][data-g="' + g + '"]') : [t]).forEach((n, k) => {
      const s = src(n);
      if (!seen.has(s)) { seen.add(s); set.push({ src: s, alt: n.alt, cap: n.dataset.cap || '', o: n.dataset.gi ? +n.dataset.gi : 1000 + k }); }
    });
    set.sort((p, q) => p.o - q.o);
    nav.hidden = set.length < 2;
    show(Math.max(0, set.findIndex(it => it.src === src(t))));
    lb.hidden = false; document.documentElement.style.overflow = 'hidden'; x.focus();
  };
  const close = () => { lb.hidden = true; li.src = ''; document.documentElement.style.overflow = ''; if (last) last.focus(); };
  document.addEventListener('click', e => {
    const t = e.target; if (!t.closest || lb.contains(t)) return;
    const b = t.closest('button');
    const im = t.closest('img[data-zoom]') || (b && b.querySelector('img[data-zoom]'));
    if (im) { e.preventDefault(); open(im); }
  });
  x.addEventListener('click', close);
  lb.querySelector('.lb-p').addEventListener('click', () => show(idx - 1));
  lb.querySelector('.lb-n').addEventListener('click', () => show(idx + 1));
  li.addEventListener('click', e => { e.stopPropagation(); lb.classList.toggle('z'); });
  sc.addEventListener('click', e => { if (e.target === sc) close(); });
  addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') close();
    else if (set.length > 1 && e.key === 'ArrowLeft') show(idx - 1);
    else if (set.length > 1 && e.key === 'ArrowRight') show(idx + 1);
  });
})();

/* Up next: shrink the title box to its longest line, so the arrow sits right beside the text. */
(() => {
  const fit = () => document.querySelectorAll('.next .nt').forEach(el => {
    el.style.width = '';
    const r = document.createRange(); r.selectNodeContents(el);
    const rects = [...r.getClientRects()];
    if (!rects.length) return;
    const left = Math.min(...rects.map(x => x.left)), right = Math.max(...rects.map(x => x.right));
    el.style.width = Math.ceil(right - left + 1) + 'px';
  });
  fit();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);
  let t; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(fit, 120); });
})();

/* A short status message at the bottom of the screen, and copying text to the clipboard. */
window.cfToast = (() => {
  let el, timer;
  return msg => {
    if (!el) { el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status'); el.hidden = true; document.body.appendChild(el); }
    el.textContent = msg; el.hidden = false; clearTimeout(timer); timer = setTimeout(() => { el.hidden = true; }, 3500);
  };
})();
window.cfCopy = text => {
  try { if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text); } catch (e) {}
  return new Promise((ok, fail) => {
    const ta = document.createElement('textarea');
    ta.value = text; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy') ? ok() : fail(); } catch (e) { fail(e); }
    ta.remove();
  });
};

/* Email links open the visitor's mail app. In a framed preview, where mail links are often blocked,
   clicking one also copies the address and says so, so the visitor always has it. */
(() => {
  if (window.self === window.top) return;
  document.querySelectorAll('a[href^="mailto:"]').forEach(a => a.addEventListener('click', () => {
    const addr = decodeURIComponent(a.getAttribute('href').slice(7).split('?')[0]);
    cfCopy(addr).then(() => cfToast('Email address copied: ' + addr), () => cfToast('Email: ' + addr));
  }));
})();

/* Copy buttons: data-copy holds the text, data-copied the message shown once it's copied. */
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-copy]');
  if (!b) return;
  const v = b.dataset.copy;
  cfCopy(v).then(() => {
    cfToast(b.dataset.copied || 'Copied: ' + v);
    b.classList.add('done'); setTimeout(() => b.classList.remove('done'), 1600);
  }, () => cfToast(v));
});

/* Links to other sites, and PDFs such as the resume, open in a new tab. */
(() => {
  document.querySelectorAll('a[href]').forEach(a => {
    const h = a.getAttribute('href');
    let ext = false;
    try { ext = /^https?:/i.test(h) && new URL(h, location.href).origin !== location.origin; } catch (e) {}
    if ((ext || /\.pdf($|[?#])/i.test(h)) && !a.target) { a.target = '_blank'; a.rel = 'noopener'; }
  });
})();
