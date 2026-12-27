// journey, filters, tools and contact form
(() => {
  const root = document.documentElement, $ = id => document.getElementById(id), all = (q, e = document) => [...e.querySelectorAll(q)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  root.classList.add('js');

  // mark the section being read in the menu
  const links = all('.menu a[href^="#"]'), secs = links.map(a => $(a.hash.slice(1)));
  const mark = () => { const y = innerHeight * .4; let k = -1; secs.forEach((x, i) => { if (x && x.getBoundingClientRect().top <= y) k = i; }); links.forEach((a, i) => i === k ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); };
  addEventListener('scroll', mark, {passive: true}); mark();

  // filters
  const choose = (btns, key, items, match) => btns.forEach(b => b.addEventListener('click', () => {
    btns.forEach(x => x.setAttribute('aria-pressed', x === b)); items.forEach(i => match(i, b.dataset[key]));
  }));
  choose(all('[data-f]'), 'f', all('#pubs li'), (li, v) => { li.hidden = v !== 'all' && li.dataset.type !== v; });
  choose(all('.filter [data-area]'), 'area', all('.tools li'), (li, v) => li.classList.toggle('dim', v !== 'all' && li.dataset.area !== v));
  const tools = all('.tool'), note = $('tool-note');
  const tell = b => { tools.forEach(x => x.setAttribute('aria-pressed', x === b)); note.innerHTML = ''; const s = document.createElement('b'); s.textContent = b.textContent; note.append(s, ' ' + b.dataset.note); };
  tools.forEach(b => b.addEventListener('click', () => tell(b)));

  // journey: the scroll position drives the route, the traveler, the camera and the tree
  const map = $('map'), stops = all('.stop'), routes = all('.route', map), cities = all('.city', map), traveler = $('traveler'), frame = map.parentElement;
  const PLACES = ['Chattogram, Bangladesh', 'Pahang, Malaysia', 'Taipei, Taiwan', 'Dallas, United States'];
  const at = cities.map(c => c.getAttribute('transform').match(/[\d.]+/g).map(Number));
  const CAM = [[0, 340, 320, 300], [1, 385, 350, 300], [2, 435, 300, 340], [2.5, 715, 270, 1100], [3, 1150, 245, 460]];   // place, x, y, width
  const lens = routes.map(r => r.getTotalLength());
  const mix = (a, b, t) => a + (b - a) * t, clamp = x => Math.max(0, Math.min(1, x)), ease = x => x * x * (3 - 2 * x);
  let now = 0, goal = 0, running = false, visible = false;
  function measure() {
    const line = innerHeight * (innerWidth < 861 ? .72 : .56), c = stops.map(s => { const r = s.getBoundingClientRect(); return [r.top + 46, +s.dataset.city, s, r]; });
    let t = c[0][1];
    for (let i = 0; i < c.length - 1; i++) if (line >= c[i][0]) t = mix(c[i][1], c[i + 1][1], clamp((line - c[i][0]) / (c[i + 1][0] - c[i][0])));
    let cur = c[0][2];
    for (const [y, , s, r] of c) { const p = clamp((line - r.top) / r.height); s.style.setProperty('--p', p); const on = line >= y - 12; s.classList.toggle('on', on); if (on) cur = s; }
    stops.forEach(s => s.classList.toggle('here', s === cur));
    $('now-year').textContent = cur.dataset.year; $('now-place').textContent = PLACES[cur.dataset.city]; frame.style.setProperty('--c', getComputedStyle(cur).getPropertyValue('--c'));
    goal = t; if (still) now = t; go();
  }
  function paint() {
    let k = 0; while (k < CAM.length - 2 && now > CAM[k + 1][0]) k++;
    const a = CAM[k], b = CAM[k + 1], u = ease(clamp((now - a[0]) / (b[0] - a[0]))), W = mix(a[3], b[3], u), H = W * frame.clientHeight / frame.clientWidth, x = mix(a[1], b[1], u), y = mix(a[2], b[2], u);
    map.setAttribute('viewBox', `${x - W / 2} ${y - H / 2} ${W} ${H}`); map.style.setProperty('--s', W / Math.max(300, frame.clientWidth) * 1.0);
    const leg = Math.min(2, Math.floor(now)), f = now >= 3 ? 1 : now - leg;
    routes.forEach((r, i) => { r.style.strokeDashoffset = 1 - (i < leg ? 1 : i === leg ? f : 0); });
    cities.forEach((c, i) => c.classList.toggle('on', now >= i - .03));
    const L = lens[leg], p = routes[leg].getPointAtLength(L * f), q = routes[leg].getPointAtLength(Math.min(L, L * f + 1)), o = routes[leg].getPointAtLength(Math.max(0, L * f - 1));
    traveler.setAttribute('transform', `translate(${p.x} ${p.y}) rotate(${Math.atan2(q.y - o.y, q.x - o.x) * 180 / Math.PI + 90})`);
    traveler.classList.toggle('moving', f > .02 && f < .98);
  }
  function tick() { running = false; now += (goal - now) * .14; if (Math.abs(goal - now) < .0006) now = goal; paint(); if (now !== goal) go(); }
  function go() { if (!running && visible) { running = true; requestAnimationFrame(tick); } }
  new IntersectionObserver(e => { visible = e[e.length - 1].isIntersecting; if (visible) measure(); }, {rootMargin: '200px'}).observe($('journey'));
  addEventListener('scroll', () => { if (visible) measure(); }, {passive: true}); addEventListener('resize', () => { if (visible) { measure(); paint(); } });
  cities.forEach((c, i) => {
    c.setAttribute('tabindex', '0'); c.setAttribute('role', 'button'); c.setAttribute('aria-label', 'Go to ' + PLACES[i]);
    const jump = () => { const s = stops.find(s => +s.dataset.city === i), r = s.getBoundingClientRect(); scrollTo({top: scrollY + r.top - innerHeight * (innerWidth < 861 ? .6 : .4), behavior: still ? 'auto' : 'smooth'}); };
    c.addEventListener('click', jump); c.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jump(); } });
  });
  measure(); paint();

  // contact
  const MAIL = 'jalaluddinmdakbar00@gmail.com', status = $('status');
  const clock = () => { $('dallas').textContent = new Intl.DateTimeFormat('en-US', {timeZone: 'America/Chicago', weekday: 'long', hour: 'numeric', minute: '2-digit'}).format(new Date()); };
  clock(); setInterval(clock, 20000);
  $('copy').addEventListener('click', async e => {
    const t = e.currentTarget.querySelector('span');
    try { await navigator.clipboard.writeText(MAIL); t.textContent = 'Copied'; } catch { t.textContent = 'Select the address above to copy it'; }
    setTimeout(() => { t.textContent = 'Copy email'; }, 2200);
  });
  $('hello').addEventListener('submit', e => {
    e.preventDefault(); const f = new FormData(e.target), who = f.get('who').trim();
    location.href = `mailto:${MAIL}?subject=${encodeURIComponent(f.get('about') + (who ? ' from ' + who : ''))}&body=${encodeURIComponent(f.get('msg') + (who ? '\n\n' + who : ''))}`;
    status.textContent = 'Your email app should open with this message. If it does not, copy the address and write to me directly.';
  });
})();
