(() => {
  'use strict';
  document.documentElement.classList.add('js');

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* ---------- Toast (button feedback) ---------- */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2400);
  }
  $$('[data-toast]').forEach(el =>
    el.addEventListener('click', () => toast(el.dataset.toast))
  );

  /* ---------- Header: shadow on scroll + back-to-top ---------- */
  const header = $('#siteHeader');
  const toTop = $('#toTop');
  let ticking = false;
  function onScroll() {
    header.classList.toggle('scrolled', window.scrollY > 10);
    toTop.classList.toggle('show', window.scrollY > 600);
    ticking = false;
  }
  window.addEventListener('scroll', () => {
    if (!ticking) { requestAnimationFrame(onScroll); ticking = true; }
  }, { passive: true });
  onScroll();
  toTop.addEventListener('click', () => window.scrollTo({ top: 0, behavior: 'smooth' }));

  /* ---------- Mobile menu ---------- */
  const navToggle = $('#navToggle');
  const nav = $('#mainNav');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    navToggle.setAttribute('aria-expanded', open);
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  navToggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
  $$('.nav-link, .nav-login').forEach(l => l.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });
  document.addEventListener('click', e => {
    if (!nav.contains(e.target) && !navToggle.contains(e.target)) setMenu(false);
  });
  window.addEventListener('resize', () => { if (innerWidth > 1024) setMenu(false); });

  /* ---------- Placeholder links (#) shouldn't jump to top ---------- */
  $$('a[href="#"]').forEach(a => a.addEventListener('click', e => e.preventDefault()));

  /* ---------- Active nav link while scrolling ---------- */
  const links = $$('.nav-link');
  const map = new Map(links.map(l => [l.dataset.section, l]));
  const targets = ['top', 'menu', 'offers', 'restaurant', 'how']
    .map(id => document.getElementById(id)).filter(Boolean);
  function setActive(id) {
    links.forEach(l => l.classList.toggle('is-active', l === map.get(id)));
  }
  function updateActive() {
    const y = window.scrollY + 140;
    let current = 'top';
    targets.forEach(t => { if (t.id !== 'top' && t.offsetTop <= y) current = t.id; });
    // at the very bottom, highlight the last section
    if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) current = 'how';
    setActive(current);
  }
  window.addEventListener('scroll', updateActive, { passive: true });
  updateActive();

  /* ---------- Reveal on scroll ---------- */
  const reveals = $$('.reveal');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: .12, rootMargin: '0px 0px -40px 0px' });
    reveals.forEach((el, i) => {
      el.style.transitionDelay = `${(i % 6) * 70}ms`;
      io.observe(el);
    });
  } else reveals.forEach(el => el.classList.add('in'));

  /* ---------- Search form ---------- */
  const searchForm = $('#searchForm');
  const searchInput = $('#searchInput');
  searchForm.addEventListener('submit', e => {
    e.preventDefault();
    const v = searchInput.value.trim();
    if (!v) {
      searchForm.classList.remove('shake');
      void searchForm.offsetWidth;
      searchForm.classList.add('shake');
      searchInput.focus();
      toast('Please enter a location');
      return;
    }
    searchForm.classList.remove('shake');
    toast(`Searching restaurants in ${v}…`);
    $('#offers').scrollIntoView({ behavior: 'smooth' });
  });

  /* ---------- Change location ---------- */
  const locText = $('#locationText');
  const locBtn = $('#changeLocation');
  let editing = false;
  locBtn.addEventListener('click', () => {
    if (!editing) {
      editing = true;
      const input = document.createElement('input');
      input.type = 'text';
      input.value = locText.textContent.trim();
      input.setAttribute('aria-label', 'Delivery address');
      locText.replaceChildren(input);
      input.focus(); input.select();
      locBtn.textContent = 'Save';
      input.addEventListener('keydown', e => { if (e.key === 'Enter') locBtn.click(); });
    } else {
      const input = $('input', locText);
      const val = input.value.trim() || 'Regent Street, A4, A4201, Chennai';
      locText.textContent = val;
      locBtn.textContent = 'Change Location';
      editing = false;
      toast('Location updated');
    }
  });

  /* ---------- Food tiles ---------- */
  $$('.food').forEach(btn =>
    btn.addEventListener('click', () => toast(`${btn.dataset.food} selected – finding restaurants…`))
  );

  /* ---------- Subscribe ---------- */
  const subForm = $('#subscribeForm');
  const subEmail = $('#subEmail');
  subForm.addEventListener('submit', e => {
    e.preventDefault();
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(subEmail.value.trim());
    subEmail.parentElement.classList.toggle('error', !ok);
    if (!ok) { subEmail.focus(); toast('Please enter a valid email'); return; }
    toast('Thanks for subscribing! 🎉');
    subForm.reset();
  });
  subEmail.addEventListener('input', () => subEmail.parentElement.classList.remove('error'));

  /* ---------- Stats count-up ---------- */
  const fmt = n => n.toLocaleString('en-US');
  const counters = $$('[data-count]');
  counters.forEach(c => { c.textContent = fmt(+c.dataset.count) + '+'; });
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const co = new IntersectionObserver(entries => {
      entries.forEach(en => {
        if (!en.isIntersecting) return;
        co.unobserve(en.target);
        const el = en.target, end = +el.dataset.count, dur = 1400, t0 = performance.now();
        (function step(t) {
          const p = Math.min((t - t0) / dur, 1);
          el.textContent = fmt(Math.round(end * (1 - Math.pow(1 - p, 3)))) + '+';
          if (p < 1) requestAnimationFrame(step);
        })(t0);
      });
    }, { threshold: .6 });
    counters.forEach(c => co.observe(c));
  }
})();
