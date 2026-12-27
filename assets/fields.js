// Research section: three small pictures that move once when they come into view, then follow the visitor
(() => {
  const root = document.documentElement, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = x => x * x * (3 - 2 * x), dark = () => root.dataset.mode === 'dark';
  const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const load = url => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; });
  const pixels = (img, x = 0, y = 0, w = img.width, h = img.height) => { const c = make(w, h), g = c.getContext('2d', {willReadFrequently: true}); g.drawImage(img, -x, -y); return g.getImageData(0, 0, w, h).data; };

  const rest = () => new Promise(ok => setTimeout(ok));   // lets scrolling continue while data is prepared

  // colour scales: low to high signal
  const scale = stops => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { const u = i / 255; let k = 0; while (k < stops.length - 2 && u > stops[k + 1][0]) k++; const [a, p] = stops[k], [b, q] = stops[k + 1], f = (u - a) / (b - a), m = j => Math.round(p[j] + (q[j] - p[j]) * f); t[i] = 255 << 24 | m(2) << 16 | m(1) << 8 | m(0); } return t; };
  const PINK = {light: scale([[0, [255,255,255]], [.22, [252,219,230]], [.5, [232,107,153]], [.78, [158,26,92]], [1, [71,8,51]]]), dark: scale([[0, [10,7,13]], [.22, [52,17,42]], [.5, [184,44,113]], [.78, [252,136,188]], [1, [255,240,247]]])};
  const GREY = {light: scale([[0, [255,255,255]], [1, [58,46,66]]]), dark: scale([[0, [10,7,13]], [1, [232,226,234]]])};
  const theme = () => dark() ? 'dark' : 'light';

  // 1. medical physics: an X-ray that turns. 72 views cover half a turn, the other half is their mirror image
  async function xray(url) {
    const W = 300, H = 250, N = 72, img = await load(url), all = pixels(img), views = [], c = make(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), px = new Uint32Array(im.data.buffer);
    for (let n = 0; n < N; n++) { if (n % 8 === 0) await rest(); const v = new Uint8Array(W * H), x0 = n % 9 * W, y0 = Math.floor(n / 9) * H; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) v[y * W + x] = all[((y0 + y) * img.width + x0 + x) * 4]; views.push(v); }
    return {time: 7000, wrap: true, say: v => Math.round(v * 360) % 360 + '\u00b0', draw(ctx, v) {
      const a = ((v % 1) + 1) % 1 * 2 * N, i = Math.floor(a), f = a - i, one = i % (2 * N), two = (i + 1) % (2 * N), A = views[one % N], B = views[two % N], ma = one >= N, mb = two >= N, lut = PINK[theme()];
      for (let y = 0; y < H; y++) { const r = y * W; for (let x = 0; x < W; x++) { const m = W - 1 - x; px[r + x] = lut[A[r + (ma ? m : x)] * (1 - f) + B[r + (mb ? m : x)] * f | 0]; } }
      g.putImageData(im, 0, 0); ctx.drawImage(c, 0, 0, 600, 500);
    }};
  }

  // 2. nuclear imaging: the picture is built from single detected counts, so more dose really means less noise
  async function heart(url) {
    const W = 150, H = 125, d = pixels(await load(url)), n = W * H, sum = new Float64Array(n), MAX = 900000, hits = new Uint16Array(MAX), count = new Float32Array(n), tmp = new Float32Array(n), out = new Float32Array(n);
    let s = 0, top = 0, seed = 7; for (let i = 0; i < n; i++) { s += d[i * 4]; sum[i] = s; top = Math.max(top, d[i * 4]); }
    const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const guide = new Uint16Array(4097); for (let k = 0, i = 0; k <= 4096; k++) { while (i < n - 1 && sum[i] < k / 4096 * s) i++; guide[k] = i; }
    for (let k = 0; k < MAX; k++) { if (k % 60000 === 0) await rest(); const r = rnd(); let i = guide[r * 4096 | 0]; const q = r * s; while (sum[i] < q) i++; hits[k] = i; }
    const c = make(W, H), g = c.getContext('2d'), im = g.createImageData(W, H), px = new Uint32Array(im.data.buffer); let have = 0;
    const blur = sd => { const R = Math.ceil(sd * 3), k = []; let t = 0; for (let i = -R; i <= R; i++) { const w = Math.exp(-i * i / 2 / sd / sd); k.push(w); t += w; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 0; for (let i = -R; i <= R; i++) a += k[i + R] * count[y * W + clamp(x + i, 0, W - 1)]; tmp[y * W + x] = a / t; }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let a = 0; for (let i = -R; i <= R; i++) a += k[i + R] * tmp[clamp(y + i, 0, H - 1) * W + x]; out[y * W + x] = a / t; } };
    return {time: 5200, say: v => v < .34 ? 'Low dose' : v < .8 ? 'Medium dose' : 'Full dose', draw(ctx, v) {
      const want = Math.round(Math.pow(10, 1.5 + v * (Math.log10(MAX) - 1.5)));
      while (have < want) count[hits[have++]]++; while (have > want) count[hits[--have]]--;
      blur(1.55 - .5 * v); const lut = PINK[theme()], full = Math.max(want * top / s, .13);
      for (let i = 0; i < n; i++) px[i] = lut[Math.pow(clamp(out[i] / full), .8) * 255 | 0];
      g.putImageData(im, 0, 0); ctx.drawImage(c, 0, 0, 600, 500);
    }};
  }

  // 3. artificial intelligence: vessels are coloured outwards from the root of each lung; the pointer shows the plain scan
  async function vessels(url) {
    const [u1, u2] = url.split('|'), W = 600, H = 500, [p, q] = await Promise.all([load(u1), load(u2)]), plain = pixels(p), found = pixels(q), base = make(W, H), over = make(W, H), bg = base.getContext('2d'), og = over.getContext('2d'), oi = og.createImageData(W, H), on = [];
    for (let i = 0; i < W * H; i++) if (found[i * 4] > 3) on.push(i);
    const INK = {light: [[[214,92,146],[122,8,66]], [[52,160,168],[0,78,88]]], dark: [[[176,38,104],[255,160,204]], [[14,122,132],[150,242,244]]]}; let was = '';
    return {time: 5200, say: v => v < .04 ? 'Plain scan' : v > .97 ? 'AI result' : 'Finding vessels', draw(ctx, v, lens) {
      const t = theme(), o = oi.data;
      if (t !== was) { was = t; const im = bg.createImageData(W, H), px = new Uint32Array(im.data.buffer); for (let i = 0; i < W * H; i++) px[i] = GREY[t][plain[i * 4]]; bg.putImageData(im, 0, 0); }
      const reach = v * 1.12, hot = t === 'dark' ? 255 : 40;
      for (const i of on) { const j = i * 4, a = clamp((reach - found[j + 2] / 255) / .05), e = v < 1 ? clamp(1 - (reach - found[j + 2] / 255) / .1) * .55 : 0, [lo, hi] = INK[t][i % W < W / 2 ? 0 : 1], s = found[j + 1] / 255;
        for (let k = 0; k < 3; k++) { const x = lo[k] + (hi[k] - lo[k]) * s; o[j + k] = x + (hot - x) * e; } o[j + 3] = found[j] * a; }
      og.putImageData(oi, 0, 0); ctx.globalAlpha = 1; ctx.drawImage(base, 0, 0);
      ctx.globalAlpha = .5 * v; ctx.fillStyle = t === 'dark' ? '#0a070d' : '#fff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; ctx.drawImage(over, 0, 0);
      if (lens) { ctx.save(); ctx.beginPath(); ctx.arc(lens[0], lens[1], 84, 0, 7); ctx.clip(); ctx.drawImage(base, 0, 0); ctx.restore(); ctx.beginPath(); ctx.arc(lens[0], lens[1], 84, 0, 7); ctx.lineWidth = 3; ctx.strokeStyle = t === 'dark' ? '#f5eff4' : '#1b1420'; ctx.stroke(); }
    }};
  }

  const KINDS = {xray, heart, vessels}, shows = [...document.querySelectorAll('.show')];
  async function start(el) {
    const canvas = el.querySelector('canvas'), ctx = canvas.getContext('2d'), range = el.querySelector('input'), word = el.querySelector('output'), kind = el.dataset.show;
    const show = await KINDS[kind](el.dataset.src); let v = 0, lens = null, raf = 0, t0 = 0, played = false;
    ctx.imageSmoothingQuality = 'high';
    const paint = () => { raf = 0; show.draw(ctx, v, lens); word.textContent = show.say(v); range.setAttribute('aria-valuetext', word.textContent); };
    const ask = () => { if (!raf) raf = requestAnimationFrame(paint); };
    const set = x => { v = show.wrap ? ((x % 1) + 1) % 1 : clamp(x); range.value = v; ask(); };
    const stop = () => { t0 = 0; played = true; };
    const step = now => { if (!t0) return; const u = clamp((now - t0) / show.time); v = u < 1 || !show.wrap ? ease(u) : 0; range.value = v; paint(); if (u < 1) requestAnimationFrame(step); else t0 = 0; };
    range.addEventListener('input', () => { stop(); v = +range.value; ask(); });
    // direct control on the picture
    let from = null;
    const at = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * 600, (e.clientY - r.top) / r.height * 500]; };
    canvas.addEventListener('pointerdown', e => { stop(); from = [e.clientX, v]; canvas.setPointerCapture(e.pointerId); if (kind === 'vessels') { if (v < 1) set(1); lens = at(e); ask(); } });
    canvas.addEventListener('pointermove', e => {
      if (kind === 'vessels') { if (t0 || (e.pointerType !== 'mouse' && !from)) return; lens = at(e); ask(); }
      else if (from) set(from[1] + (e.clientX - from[0]) / canvas.clientWidth * (show.wrap ? .5 : 1));
    });
    const leave = () => { from = null; if (lens) { lens = null; ask(); } };
    canvas.addEventListener('pointerup', e => { from = null; if (e.pointerType !== 'mouse') leave(); }); canvas.addEventListener('pointercancel', leave); canvas.addEventListener('pointerleave', leave);
    new MutationObserver(ask).observe(root, {attributes: true, attributeFilter: ['data-mode']});
    if (still) { played = true; set(show.wrap ? 0 : 1); } else set(0);
    paint(); el.classList.add('live');
    new IntersectionObserver((es, o) => { if (!es[es.length - 1].isIntersecting) return; o.disconnect(); if (!played) setTimeout(() => { if (!played) { t0 = performance.now(); requestAnimationFrame(step); } }, 250 + (innerWidth > 860 ? shows.indexOf(el) * 500 : 0)); }, {threshold: .6}).observe(canvas);
  }
  const near = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { near.unobserve(e.target); start(e.target).catch(() => {}); } }), {rootMargin: '900px'});   // the still picture stays if anything fails
  shows.forEach(el => near.observe(el));
})();
