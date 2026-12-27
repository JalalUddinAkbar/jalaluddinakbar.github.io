// 3D chest at the top of the page. Points come from a real CT (assets/chest.bin).
// Scrolling flies into the lung vessels; dragging turns the model; pinching zooms.
(() => {
  const root = document.getElementById('viewer'), canvas = document.getElementById('chest'), intro = document.getElementById('intro');
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl', {alpha: false, antialias: true});
  if (!gl) { root.classList.add('no3d'); return; }

  // number of points, colour, opacity, size, shown at start
  const LAYERS = [
    {id: 'bone',    n: 58000, a: [.24,.28,.52], b: [.24,.28,.52], alpha: .55, size: 1.45, on: true},
    {id: 'vessels', n: 58660, a: [.42,.03,.24], b: [.86,.36,.56], alpha: 1, size: 1.25, on: true},
    {id: 'lungs',   n: 16000, a: [.36,.50,.66], b: [.36,.50,.66], alpha: .22, size: 1.2,  on: false},
    {id: 'heart',   n: 20000, a: [.93,.36,.28], b: [.93,.36,.28], alpha: .26, size: 1.7,  on: true},
  ];
  let start = 0; for (const l of LAYERS) { l.start = start; start += l.n; }
  const ORDER = ['vessels', 'bone', 'heart', 'lungs'].map(id => LAYERS.find(l => l.id === id));

  const VS = `
    attribute vec3 p; attribute float a; attribute vec3 n;
    uniform mat3 R; uniform vec2 scale, offset; uniform float px, shift, isPet, isVessel; uniform vec3 ca, cb, g0, g1, g2; uniform float mode, dark; uniform vec3 bg;
    varying vec3 col;
    void main() {
      vec3 q = p * 500. - 250.;
      q += isPet * shift * vec3(.4208, .9016, -.1002);
      q = R * q; vec3 m = R * n;
      float w = 1. - q.z / 1100.;
      gl_Position = vec4(q.xy * scale / w + offset, -q.z / 400., 1.);
      gl_PointSize = px / w;
      float facing = abs(m.z) / (length(m) + .001);
      float t = isPet > .5 ? step(a * 25.5, shift) * step(a, .99) : (isVessel > .5 ? 1. - smoothstep(.12, .75, a) : 0.);
      vec3 base = mix(ca, cb, t);
      if (isVessel > .5 && mode < .5) base = p.x < .5 ? mix(vec3(.62,.02,.30), vec3(.95,.30,.55), t) : mix(vec3(0.,.36,.44), vec3(.10,.68,.70), t);
      if (isPet < .5 && mode > .5 && mode < 1.5) {
        float h = clamp((p.y * 500. - 110.) / 280., 0., 1.);
        base = h < .5 ? mix(g0, g1, h * 2.) : mix(g1, g2, h * 2. - 1.);
      }
      if (dark > .5) base = mix(base, vec3(1.), isPet > .5 ? .05 : .10) * 1.22;
      col = base * mix(dark > .5 ? .55 : .74, 1.06, facing);
      float far = clamp((60. - q.z) / 260., 0., 1.);
      col = mix(col, bg, far * (isPet > .5 ? .12 : dark > .5 ? .42 : .5));
    }`;
  const FS = `
    precision mediump float; varying vec3 col; uniform float alpha;
    void main() { if (length(gl_PointCoord - .5) > .5) discard; gl_FragColor = vec4(col, alpha); }`;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { root.classList.add('no3d'); return; }
  gl.useProgram(prog);
  const U = {}; for (const k of ['R','scale','offset','px','shift','isPet','isVessel','ca','cb','alpha','g0','g1','g2','mode','dark','bg']) U[k] = gl.getUniformLocation(prog, k);


























  const s = {yaw: -.62, pitch: .10, zoom: 1, mode: 0, spin: still ? 0 : 1, p: 0, target: 0, ready: false, seen: true, detail: 0};
  const TARGET = [58, -22, -6];                 // where the flight ends: a branching point in the left lung (mm)
  const DEEP = 7.5;                             // how far the scroll zooms in
  let main = null, detail = null, queued = false, last = 0;
  const hold = new Map();
  const small = () => root.clientWidth < 861;
  const dark = () => document.documentElement.dataset.mode === 'dark';
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const ease = x => x * x * (3 - 2 * x);

  function bind(b) {
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    const at = (name, size, type, off) => { const i = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, type, true, 12, off); };
    at('p', 3, gl.UNSIGNED_SHORT, 0); at('a', 1, gl.UNSIGNED_BYTE, 6); at('n', 3, gl.BYTE, 8);
  }
  const notes = [...document.querySelectorAll('.flight li')];
  function draw(now) {
    queued = false;
    const dt = Math.min(50, now - last || 16); last = now;
    s.p += (s.target - s.p) * (still ? 1 : Math.min(1, dt / 130)); if (Math.abs(s.target - s.p) < .0004) s.p = s.target;
    const f = ease(clamp(s.p / .86));
    if (s.spin && !hold.size) s.yaw += dt * .00016 * (1 - f);
    const dpr = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth, H = canvas.clientHeight, night = dark();
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    gl.viewport(0, 0, canvas.width, canvas.height);
    night ? gl.clearColor(.055, .047, .071, 1) : gl.clearColor(1, 1, 1, 1);   // solid: some phones show a transparent canvas as white
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    const m = small(), base = m ? Math.min(H * .5 / 330, W / 330) : Math.min(H / 385, W / 330);
    const k = base * Math.pow(DEEP * (m ? 1.25 : 1), f) * s.zoom, yaw = s.yaw + f * .75, pitch = s.pitch + f * .12;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(pitch), sx = Math.sin(pitch), T = TARGET;
    gl.uniformMatrix3fv(U.R, false, [cy, sx * sy, -cx * sy, 0, cx, sx, sy, -sx * cy, cx * cy]);
    // keep the target in the middle as the view closes in
    const tx = cy * T[0] + sy * T[2], ty = sx * sy * T[0] + cx * T[1] - sx * cy * T[2], ox = 2 * k / W, oy = 2 * k / H;
    gl.uniform2f(U.scale, ox, oy);
    gl.uniform2f(U.offset, (m ? 0 : .40) * (1 - f) - tx * ox * f, (m ? -.50 : 0) * (1 - f) - ty * oy * f);
    gl.uniform1f(U.shift, 0); gl.uniform1f(U.isPet, 0); gl.uniform1f(U.mode, s.mode); gl.uniform1f(U.dark, night ? 1 : 0);
    night ? gl.uniform3f(U.bg, .055, .047, .071) : gl.uniform3f(U.bg, 1, 1, 1);
    gl.uniform3f(U.g0, .98, .66, .10); gl.uniform3f(U.g1, .88, .16, .46); night ? gl.uniform3f(U.g2, .45, .36, .98) : gl.uniform3f(U.g2, .32, .20, .72);
    bind(main);
    for (const l of ORDER) {
      if (!l.on) continue;
      const solid = l.alpha === 1, v = l.id === 'vessels', near = clamp((k / base - 1) / 1.5);
      gl.depthMask(solid); solid ? gl.disable(gl.BLEND) : gl.enable(gl.BLEND);
      gl.uniform1f(U.isVessel, v ? 1 : 0); gl.uniform3fv(U.ca, l.a); gl.uniform3fv(U.cb, l.b); gl.uniform1f(U.alpha, solid ? 1 : Math.min(1, l.alpha * (night && l.id === 'bone' ? 1.7 : 1)) * (1 - .8 * near));
      gl.uniform1f(U.px, dpr * Math.max(1.1, l.size * Math.min(1.6, Math.sqrt(k / 1.9)), near * k * (v ? (detail ? .82 : 1.3) : .5)));
      gl.drawArrays(gl.POINTS, l.start, m && near === 0 ? Math.round(l.n * .6) : l.n);
      if (v && detail && near > 0) { bind(detail); gl.drawArrays(gl.POINTS, 0, s.detail); bind(main); }
    }
    gl.depthMask(true);
    root.style.setProperty('--fade', clamp(1 - s.p * 5.5)); root.classList.toggle('flying', s.p > .12);
    const at = s.p < .24 ? -1 : s.p < .46 ? 0 : s.p < .68 ? 1 : 2;
    notes.forEach((x, i) => x.classList.toggle('on', i === at));
    if ((s.spin && !hold.size && f < 1) || s.p !== s.target) ask();
  }
  function ask() { if (!queued && s.ready && s.seen) { queued = true; requestAnimationFrame(draw); } }

  function scroll() {
    const r = intro.getBoundingClientRect(), room = r.height - innerHeight;
    s.target = still || room < 10 ? 0 : clamp(-r.top / room);
    if (s.target > .02) loadDetail(); ask();
  }
  addEventListener('scroll', scroll, {passive: true}); addEventListener('resize', scroll);

  for (const l of LAYERS) $('layer-' + l.id).addEventListener('click', e => { l.on = !l.on; e.currentTarget.setAttribute('aria-pressed', l.on); ask(); });
  const PAL = ['lungs', 'height', 'plum'];
  PAL.forEach((n, i) => $('pal-' + n).addEventListener('click', () => { s.mode = i; PAL.forEach(m => $('pal-' + m).setAttribute('aria-pressed', m === n)); ask(); }));

  const zoom = f => { s.zoom = clamp(s.zoom * f, .7, 5); loadDetail(); ask(); };
  let moved = 0;
  canvas.addEventListener('pointerdown', e => { hold.set(e.pointerId, e); moved = 0; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    const p = hold.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.clientX, dy = e.clientY - p.clientY; moved += Math.abs(dx) + Math.abs(dy);
    if (hold.size === 2) {
      const o = [...hold.values()].find(q => q.pointerId !== e.pointerId), d = q => Math.hypot(q.clientX - o.clientX, q.clientY - o.clientY);
      if (d(p) > 10) zoom(d(e) / d(p));
    } else { s.yaw += dx * .007; s.pitch = clamp(s.pitch + dy * .005, -1.4, 1.4); }
    hold.set(e.pointerId, e); ask();
  });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { hold.delete(e.pointerId); if (moved > 6) s.spin = 0; ask(); });
  canvas.addEventListener('wheel', e => { if (e.ctrlKey) { e.preventDefault(); zoom(Math.exp(-e.deltaY * .01)); } }, {passive: false});   // trackpad pinch
  canvas.addEventListener('dblclick', () => zoom(s.zoom > 2.5 ? 1 / s.zoom : 1.8));
  canvas.addEventListener('keydown', e => {
    if (e.key === '+' || e.key === '=') return zoom(1.3); if (e.key === '-') return zoom(1 / 1.3);
    const d = {ArrowLeft: [-.12, 0], ArrowRight: [.12, 0]}[e.key]; if (!d) return;
    e.preventDefault(); s.spin = 0; s.yaw += d[0]; ask();
  });
  new ResizeObserver(ask).observe(canvas);
  new IntersectionObserver(es => { s.seen = es[es.length - 1].isIntersecting; last = 0; ask(); }).observe(canvas);
  new MutationObserver(ask).observe(document.documentElement, {attributes: true, attributeFilter: ['data-mode']});

  async function fetchPoints(url, inline) {
    let buf;
    if (inline) buf = Uint8Array.from(atob(inline), c => c.charCodeAt(0));
    else { const r = await fetch(url); if (!r.ok) throw new Error(r.status); buf = await r.arrayBuffer(); }
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, buf, gl.STATIC_DRAW);
    return [b, buf.byteLength / 12];
  }
  let asked = false;
  async function loadDetail() {                // extra vessel points, fetched when the flight begins
    if (asked || !s.ready) return; asked = true;
    try { [detail, s.detail] = await fetchPoints('assets/chest-detail.bin', window.CHEST_DETAIL); ask(); } catch { asked = false; }
  }
  fetchPoints('assets/chest.bin', window.CHEST_DATA).then(([b]) => {
    main = b; gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    s.ready = true; root.classList.add('ready'); scroll(); s.p = s.target; ask();
  }).catch(() => root.classList.add('no3d'));
})();
