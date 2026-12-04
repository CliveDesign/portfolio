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

  /* experience rows */
  document.querySelectorAll('.xp-row').forEach(row => {
    const btn = row.querySelector('.tog');
    row.addEventListener('click', ev => {
      if (ev.target.closest('.xp-more ul') || String(getSelection()).length) return;   // clicks on the points or text selection don't toggle
      const open = !row.classList.contains('open');
      row.classList.toggle('open', open);
      row.setAttribute('aria-expanded', open);
      btn.setAttribute('aria-expanded', open);
    });
  });

  /* header nav: mark the section in view (home page) */
  const navLinks = [...document.querySelectorAll('.topnav a[data-sec]')];
  const navTargets = navLinks.map(a => document.getElementById(a.dataset.sec)).filter(Boolean);
  if (navTargets.length) {
    const navSpy = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        const a = navLinks.find(l => l.dataset.sec === en.target.id);
        if (!a) return;
        if (en.isIntersecting) { navLinks.forEach(l => { l.classList.remove('on'); l.removeAttribute('aria-current'); }); a.classList.add('on'); a.setAttribute('aria-current', 'true'); }
        else if (a.classList.contains('on') && en.boundingClientRect.top > 0 && en.target === navTargets[0]) { a.classList.remove('on'); a.removeAttribute('aria-current'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    navTargets.forEach(t => navSpy.observe(t));
  }
  addEventListener('resize', () => { if (innerWidth >= 900) setMenu(false); });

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
