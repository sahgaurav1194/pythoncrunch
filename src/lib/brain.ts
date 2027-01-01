// @ts-nocheck
// Live "neural" brain for the hub hero (preview 7 that Gaurav picked, Dec 2026). Canvas 2D, no libraries:
// a 3D point-cloud brain (folded cortex, two hemispheres, cerebellum, stem) gently turning, an inner network whose
// signals cascade along synapses, course neurons with labels, blurred neuron cells and bokeh behind.
// Loaded by src/pages/index.astro after the page is idle; pauses off screen, in hidden tabs and for reduced motion.
// Phones and low-core devices draw fewer points.
/* eslint-disable */
export interface BrainCourse { p: string; n: string; c: string; href: string }
export function startBrain(cv: HTMLCanvasElement, labelsEl: HTMLElement, COURSES: BrainCourse[], opts: { capture?: boolean; ready?: () => void } = {}) {
  const ctx = cv.getContext('2d')!;
  const lite = innerWidth < 700 || (navigator.hardwareConcurrency || 8) <= 4;
  let W = 0, H = 0, DPR = 1, CX = 0, CY = 0, S = 1;

  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  // ---------- glow sprites ----------
  function sprite(r, stops) {
    const c = document.createElement('canvas'); c.width = c.height = r * 2;
    const g = c.getContext('2d'), gr = g.createRadialGradient(r, r, 0, r, r, r);
    stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, r * 2, r * 2); return c;
  }
  const SP = {
    cyan: sprite(32, [[0, 'rgba(220,250,255,1)'], [0.15, 'rgba(110,220,255,.9)'], [0.45, 'rgba(56,150,255,.25)'], [1, 'rgba(40,80,255,0)']]),
    violet: sprite(32, [[0, 'rgba(240,220,255,1)'], [0.15, 'rgba(190,140,255,.85)'], [0.45, 'rgba(130,80,255,.22)'], [1, 'rgba(90,40,255,0)']]),
    pink: sprite(32, [[0, 'rgba(255,230,245,1)'], [0.15, 'rgba(255,120,200,.9)'], [0.45, 'rgba(255,60,160,.25)'], [1, 'rgba(255,0,120,0)']]),
    gold: sprite(32, [[0, 'rgba(255,250,225,1)'], [0.15, 'rgba(255,214,90,.9)'], [0.45, 'rgba(255,170,40,.25)'], [1, 'rgba(255,140,0,0)']]),
    white: sprite(32, [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(200,235,255,.8)'], [0.5, 'rgba(120,180,255,.2)'], [1, 'rgba(80,120,255,0)']]),
    bokeh: sprite(48, [[0, 'rgba(120,170,255,.22)'], [0.7, 'rgba(120,170,255,.12)'], [0.85, 'rgba(150,200,255,.2)'], [1, 'rgba(120,170,255,0)']]),
  };
  const HUES = ['cyan', 'violet', 'pink', 'gold'];

  // ---------- brain surface ----------
  const fold = (x, y, z) => Math.sin(7.3 * x + 2.2 * Math.sin(5.1 * z)) * Math.cos(6.1 * y + 2.7 * Math.sin(4.3 * x + z)) + 0.55 * Math.sin(11 * z + 3 * Math.sin(6 * y));
  const surf = [];
  function addCortex(n) {
    for (let i = 0; i < n; i++) {
      let x = gauss(), y = gauss(), z = gauss(); const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      let px = x * 0.72, py = y * 0.58, pz = z * 0.92;
      // flatten the base, lift the frontal lobe, temporal bulge low on the sides
      if (py < -0.2) py = -0.2 + (py + 0.2) * 0.55;
      if (pz > 0.4) py += (pz - 0.4) * 0.12;
      if (py < 0 && pz > -0.2 && pz < 0.5) px *= 1 + 0.12 * Math.sin((pz + 0.2) / 0.7 * Math.PI);
      const f = fold(px, py, pz);
      const r = 1 + 0.045 * f;
      px *= r; py *= r; pz *= r;
      // longitudinal fissure between hemispheres
      if (py > -0.25) px += Math.sign(px || 1) * 0.045;
      surf.push({ x: px, y: py, z: pz, b: 0.45 + 0.55 * Math.max(0, f) / 1.6, k: 0 });
    }
  }
  function addCerebellum(n) {
    for (let i = 0; i < n; i++) {
      let x = gauss(), y = gauss(), z = gauss(); const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l;
      const stripe = Math.sin(y * 40) * 0.5 + 0.5;
      const r = 1 + 0.04 * stripe;
      surf.push({ x: x * 0.4 * r, y: -0.3 + y * 0.16 * r, z: -0.6 + z * 0.24 * r, b: 0.35 + 0.5 * stripe, k: 1 });
    }
  }
  function addStem(n) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, t = rnd();
      surf.push({ x: Math.cos(a) * 0.09 * (1 - t * 0.3), y: -0.28 - t * 0.34, z: -0.3 - t * 0.08 + Math.sin(a) * 0.08, b: 0.4, k: 2 });
    }
  }
  if (lite) { addCortex(1500); addCerebellum(260); addStem(70); } else { addCortex(4200); addCerebellum(600); addStem(160); }

  // ---------- neural network inside ----------
  const nodes = [];
  while (nodes.length < (lite ? 140 : 230)) {
    const x = (rnd() * 2 - 1) * 0.68, y = (rnd() * 2 - 1) * 0.5, z = (rnd() * 2 - 1) * 0.88;
    if ((x / 0.68) ** 2 + (y / 0.52) ** 2 + (z / 0.88) ** 2 < 0.95 && y > -0.32) nodes.push({ x, y, z, fire: 0, nb: [], hue: 'cyan' });
  }
  // course neurons: spread near the surface, spaced apart
  const cIdx = [];
  const want = [[-0.3, 0.28, 0.6], [0.3, 0.0, 0.55], [-0.3, 0.42, 0.18], [0.3, 0.38, -0.22], [-0.3, 0.04, -0.45], [0.3, 0.14, 0.06], [-0.3, -0.12, 0.3], [0.3, 0.36, -0.6], [-0.3, 0.16, -0.72], [0.3, -0.12, -0.18]];
  want.slice(0, COURSES.length).forEach(([x, y, z], i) => { nodes.push({ x, y, z, fire: 0, nb: [], hue: HUES[i % 4], course: COURSES[i] }); cIdx.push(nodes.length - 1); });
  const edges = [];
  nodes.forEach((a, i) => {
    const near = nodes.map((b, j) => [j, (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2]).sort((p, q) => p[1] - q[1]).slice(1, a.course ? 6 : 4);
    near.forEach(([j]) => { if (!edges.some((e) => (e.a === i && e.b === j) || (e.a === j && e.b === i))) { edges.push({ a: i, b: j }); a.nb.push(edges.length - 1); nodes[j].nb.push(edges.length - 1); } });
  });
  // each edge gets a slight curve (control point pushed outward) so synapses look organic
  edges.forEach((e) => { const A = nodes[e.a], B = nodes[e.b]; e.cx = (A.x + B.x) / 2 + (rnd() - 0.5) * 0.08; e.cy = (A.y + B.y) / 2 + (rnd() - 0.5) * 0.08; e.cz = (A.z + B.z) / 2 + (rnd() - 0.5) * 0.08; });

  const pulses = [];
  function fireNode(i, hue, depth) {
    const n = nodes[i]; n.fire = 1; n.fhue = hue;
    if (depth > 5) return;
    n.nb.forEach((ei) => {
      if (rnd() < (depth === 0 ? 0.9 : 0.55)) {
        const e = edges[ei]; const to = e.a === i ? e.b : e.a;
        pulses.push({ e: ei, from: i, to, t: 0, sp: 0.9 + rnd() * 0.9, hue, depth: depth + 1 });
      }
    });
  }

  // ---------- background neuron cells (drawn once, blurred for depth) ----------
  function neuronCell(size, blur, hue) {
    const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
    g.translate(size / 2, size / 2); g.lineCap = 'round';
    const col = hue === 'v' ? [170, 130, 255] : [90, 190, 255];
    function branch(len, w, depth) {
      if (depth === 0 || w < 0.4) return;
      const segs = 6; g.lineWidth = w;
      g.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},${0.25 + depth * 0.08})`;
      g.beginPath(); g.moveTo(0, 0); let x = 0, y = 0;
      for (let s = 1; s <= segs; s++) { x += (rnd() - 0.5) * len * 0.18; y -= len / segs; g.lineTo(x, y); }
      g.stroke();
      // spines
      for (let s = 0; s < depth * 3; s++) { const yy = -rnd() * len; g.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},.5)`; g.beginPath(); g.arc(x * (-yy / len) + (rnd() - 0.5) * 3, yy, w * 0.6, 0, 7); g.fill(); }
      g.save(); g.translate(x, y);
      const kids = 2 + (rnd() < 0.4 ? 1 : 0);
      for (let k = 0; k < kids; k++) { g.save(); g.rotate((rnd() - 0.5) * 1.3); branch(len * (0.55 + rnd() * 0.2), w * 0.62, depth - 1); g.restore(); }
      g.restore();
    }
    const dend = 5 + Math.floor(rnd() * 3);
    for (let i = 0; i < dend; i++) { g.save(); g.rotate((i / dend) * Math.PI * 2 + rnd() * 0.5); branch(size * 0.16, 4, 4); g.restore(); }
    // axon: long and thin with myelin beads
    g.save(); g.rotate(rnd() * Math.PI * 2); g.strokeStyle = `rgba(${col[0]},${col[1]},${col[2]},.45)`; g.lineWidth = 2.2;
    g.beginPath(); g.moveTo(0, 0); let ax = 0, ay = 0; const pts = [];
    for (let s = 0; s < 14; s++) { ax += (rnd() - 0.5) * 10; ay -= size * 0.032; g.lineTo(ax, ay); pts.push([ax, ay]); }
    g.stroke(); pts.forEach(([x, y], i) => { if (i % 2) { g.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},.35)`; g.beginPath(); g.ellipse(x, y, 3, 7, 0, 0, 7); g.fill(); } }); g.restore();
    // soma with nucleus glow
    const sg = g.createRadialGradient(0, 0, 0, 0, 0, size * 0.06);
    sg.addColorStop(0, 'rgba(255,255,255,.95)'); sg.addColorStop(0.3, `rgba(${col[0]},${col[1]},${col[2]},.9)`); sg.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
    g.fillStyle = sg; g.beginPath(); g.arc(0, 0, size * 0.06, 0, 7); g.fill();
    // blur once at the end (a filter on every stroke is very slow)
    const out = document.createElement('canvas'); out.width = out.height = size; const o = out.getContext('2d');
    o.filter = `blur(${blur}px)`; o.drawImage(c, 0, 0);
    return out;
  }
  // Background cells are drawn one at a time after the brain starts, so start-up stays in small slices.
  const CELL_SPECS = [[520, 3.5, 'c', 0.06, 0.82, 1.0, 0.55, 0.2], [420, 5, 'v', 0.95, 0.12, 0.9, 0.45, 2.1], [300, 7, 'c', 0.88, 0.88, 0.8, 0.35, 4.0], [260, 8, 'v', 0.32, 0.06, 0.7, 0.3, 1.0]].slice(0, lite ? 2 : 4);
  const cells = [];
  const makeCell = ([size, blur, hue, x, y, sc, a, r]) => cells.push({ img: neuronCell(size, blur, hue), x, y, s: sc, a, r });
  const bokeh = Array.from({ length: lite ? 30 : 70 }, () => ({ x: rnd(), y: rnd(), r: 4 + rnd() * 26, v: 0.004 + rnd() * 0.01, p: rnd() * 6 }));

  // ---------- labels ----------
  const labels = cIdx.map((i) => {
    const n = nodes[i]; const el = document.createElement('div'); el.className = 'bl'; el.style.setProperty('--c', n.course.c);
    el.innerHTML = `<i></i><span>${n.course.p} ${n.course.n}</span>`; labelsEl.appendChild(el); return el;
  });

  function resize() {
    const r = cv.getBoundingClientRect(), dpr = lite ? 1 : Math.min(2, devicePixelRatio || 1);
    // Phones fire resize whenever the browser bars slide in or out; setting a canvas's size wipes it, so only do it when needed.
    if (r.width === W && r.height === H && dpr === DPR) return false;
    DPR = dpr; W = r.width; H = r.height; cv.width = W * DPR; cv.height = H * DPR;
    const brainArea = W > 860 ? { x: W * 0.69, y: H * 0.5, s: Math.min(W * 0.25, H * 0.5) } : { x: W * 0.5, y: 138, s: Math.min(W * 0.4, 165) };
    CX = brainArea.x; CY = brainArea.y; S = brainArea.s;
    return true;
  }
  resize();
  addEventListener('resize', () => { if (resize()) draw(); }); // redraw at once: a frozen brain has no next frame
  let mx = 0, my = 0; addEventListener('pointermove', (e) => { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; });

  let aura = null, auraKey = '';
  // Adaptive quality: slow frames thin out the point cloud; if frames stay slow the brain freezes on a still frame.
  // Phones start thin and fill in within a second or so while frames are quick, so a busy phone is never blocked first.
  let stride = lite && !opts.capture ? 4 : 1, slow = 0, quick = 0, ramp = lite;
  let T = 0, rotY = 1.57, rotX = -0.18, nextFire = 0;
  function project(x, y, z, cy, sy, cx, sx) {
    let X = x * cy + z * sy, Z = -x * sy + z * cy;
    let Y = y * cx - Z * sx; Z = y * sx + Z * cx;
    const f = 2.6 / (2.6 - Z);
    return [CX + X * S * f, CY - Y * S * f, Z, f];
  }

  function step(dt) {
    T += dt;
    rotY = Math.PI / 2 + 0.38 * Math.sin(T * 0.22) + mx * 0.5; rotX = -0.12 + Math.sin(T * 0.31) * 0.06 + my * 0.25;
    if (T > nextFire) {
      // course neurons fire more often, in turn
      const ci = Math.floor(T * 0.9) % cIdx.length;
      if (rnd() < 0.55) fireNode(cIdx[ci], nodes[cIdx[ci]].hue, 0); else { const i = Math.floor(rnd() * (lite ? 140 : 230)); fireNode(i, HUES[Math.floor(rnd() * 4)], 0); }
      nextFire = T + 0.18 + rnd() * 0.35;
    }
    for (let i = pulses.length - 1; i >= 0; i--) {
      const p = pulses[i]; p.t += dt * p.sp * 1.6;
      if (p.t >= 1) { pulses.splice(i, 1); if (pulses.length < (lite ? 80 : 150)) fireNode(p.to, p.hue, p.depth); }
    }
    nodes.forEach((n) => { n.fire = Math.max(0, n.fire - dt * 1.6); });
  }

  function draw() {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    // background cells + bokeh (parallax)
    ctx.globalCompositeOperation = 'lighter';
    cells.forEach((c) => {
      const pulse = 0.75 + 0.25 * Math.sin(T * 0.8 + c.r * 3);
      const x = c.x * W + Math.sin(T * 0.1 + c.r) * 14 - mx * 30 * c.s, y = c.y * H + Math.cos(T * 0.12 + c.r) * 10 - my * 30 * c.s;
      ctx.save(); ctx.globalAlpha = c.a * pulse; ctx.translate(x, y); ctx.rotate(c.r + T * 0.02); const s = c.img.width * c.s * Math.min(1, W / 1300 + 0.3);
      ctx.drawImage(c.img, -s / 2, -s / 2, s, s); ctx.restore();
    });
    bokeh.forEach((b) => {
      const y = ((b.y - T * b.v) % 1 + 1) % 1;
      ctx.globalAlpha = 0.18 + 0.18 * Math.sin(T + b.p);
      ctx.drawImage(SP.bokeh, b.x * W - b.r - mx * b.r, y * H - b.r - my * b.r, b.r * 2, b.r * 2);
    });

    const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
    // brain aura
    ctx.globalAlpha = 1;
    if (!aura || auraKey !== CX + ',' + CY + ',' + S) {
      auraKey = CX + ',' + CY + ',' + S; aura = ctx.createRadialGradient(CX, CY, S * 0.2, CX, CY, S * 1.35);
      aura.addColorStop(0, 'rgba(40,90,255,.20)'); aura.addColorStop(0.6, 'rgba(110,60,255,.08)'); aura.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = aura; ctx.fillRect(CX - S * 1.5, CY - S * 1.5, S * 3, S * 3);

    // synapses (back to front, faint)
    ctx.lineWidth = 0.7;
    const P = nodes.map((n) => project(n.x, n.y, n.z, cy, sy, cx, sx));
    // batched into three depth bands: one stroke call each instead of one per synapse
    const bands = [new Path2D(), new Path2D(), new Path2D()];
    edges.forEach((e) => {
      const A = P[e.a], B = P[e.b], C = project(e.cx, e.cy, e.cz, cy, sy, cx, sx);
      const d = (A[2] + B[2]) / 2; const band = d < -0.33 ? 0 : d < 0.33 ? 1 : 2;
      bands[band].moveTo(A[0], A[1]); bands[band].quadraticCurveTo(C[0], C[1], B[0], B[1]);
    });
    bands.forEach((b, k) => { ctx.strokeStyle = `rgba(120,190,255,${0.07 + k * 0.08})`; ctx.stroke(b); });

    // cortex point cloud (phones skip the points at the back that are too faint to notice: each one costs a draw)
    const faint = lite ? 0.17 : 0.07;
    for (let i = 0; i < surf.length; i += stride) {
      const p = surf[i]; const [X, Y, Z, f] = project(p.x, p.y, p.z, cy, sy, cx, sx);
      const depth = (Z + 1) / 2; // 0 back .. 1 front
      const a = (0.1 + 0.9 * depth * depth) * p.b;
      if (a < faint) continue;
      const s = (1.2 + 2.6 * depth) * f * (S / 300);
      ctx.globalAlpha = a * 0.85;
      ctx.drawImage(p.k === 1 ? SP.violet : depth > 0.75 && p.b > 0.85 ? SP.white : SP.cyan, X - s * 2, Y - s * 2, s * 4, s * 4);
    }

    // pulses travelling along synapses
    pulses.forEach((p) => {
      const e = edges[p.e]; const A = nodes[p.from], B = nodes[p.to];
      const t = p.t, u = 1 - t;
      const x = u * u * A.x + 2 * u * t * e.cx + t * t * B.x, y = u * u * A.y + 2 * u * t * e.cy + t * t * B.y, z = u * u * A.z + 2 * u * t * e.cz + t * t * B.z;
      const [X, Y, Z, f] = project(x, y, z, cy, sy, cx, sx); const d = (Z + 1) / 2;
      const s = (4 + 5 * d) * f * (S / 300);
      ctx.globalAlpha = 0.25 + 0.55 * d;
      ctx.drawImage(SP[p.hue], X - s, Y - s, s * 2, s * 2);
      // short trail
      const t2 = Math.max(0, t - 0.12), u2 = 1 - t2;
      const [X2, Y2] = project(u2 * u2 * A.x + 2 * u2 * t2 * e.cx + t2 * t2 * B.x, u2 * u2 * A.y + 2 * u2 * t2 * e.cy + t2 * t2 * B.y, u2 * u2 * A.z + 2 * u2 * t2 * e.cz + t2 * t2 * B.z, cy, sy, cx, sx);
      ctx.globalAlpha *= 0.6; ctx.strokeStyle = p.hue === 'gold' ? '#ffd65a' : p.hue === 'pink' ? '#ff78c8' : p.hue === 'violet' ? '#be8cff' : '#6edcff';
      ctx.lineWidth = 1.6 * f; ctx.beginPath(); ctx.moveTo(X2, Y2); ctx.lineTo(X, Y); ctx.stroke();
    });

    // neuron bodies
    nodes.forEach((n, i) => {
      const [X, Y, Z, f] = P[i]; const d = (Z + 1) / 2;
      const base = n.course ? 9 : 3;
      const s = (base + n.fire * (n.course ? 20 : 9)) * f * (S / 300) * (0.6 + 0.6 * d);
      ctx.globalAlpha = Math.min(1, (n.course ? 0.85 : 0.35) * (0.4 + d) + n.fire * 0.6);
      ctx.drawImage(SP[n.fire > 0.05 ? n.fhue : n.course ? n.hue : 'cyan'], X - s, Y - s, s * 2, s * 2);
    });

    // labels follow their neurons
    labels.forEach((el, k) => {
      const i = cIdx[k], [X, Y, Z] = P[i], n = nodes[i]; const d = (Z + 1) / 2;
      el.style.transform = `translate(${X}px,${Y}px)`;
      el.style.opacity = (0.25 + 0.75 * d).toFixed(2);
      el.style.zIndex = Math.round(d * 100);
      el.classList.toggle('lit', n.fire > 0.35);
      el.classList.toggle('left', X > CX + S * 0.25 || X > W - 170);
    });
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
  }

  // warm up so the first frame is already busy
  for (let i = 0; i < 120; i++) step(1 / 60);
  if (opts.capture) CELL_SPECS.forEach(makeCell);
  else CELL_SPECS.forEach((c, i) => setTimeout(() => makeCell(c), 400 + i * 350));
  const api = { advance(ms: number) { for (let t = 0; t < ms; t += 1000 / 60) step(1 / 60); draw(); }, stop() { running = false; } };
  // First frame: in its own task, so building the brain and drawing it are two short jobs instead of one long one.
  if (opts.capture) { draw(); opts.ready?.(); return api; }
  let begun = false;
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(() => { draw(); opts.ready?.(); if (!still) { begun = true; update(); } }, 0);
  if (still) return api;
  // Animate only while the hero is on screen and the tab is visible.
  let running = false, visible = true, last = 0, frozen = false;
  const done = new MessageChannel();
  function loop(now: number) {
    if (!running) return;
    const gap = now - last; // the first frame's time can be earlier than `last`: never step backwards
    last = now;
    const began = performance.now();
    step(Math.max(0, Math.min(0.05, gap / 1000))); draw();
    // The canvas paints after this callback returns, so a message (delivered right after the frame) times the whole frame.
    // Slow = a gap over ~45 ms (phones in low-power mode run a steady 33 ms, which is fine), or over 10 ms of main thread (12 before freezing): steady 60 fps can still leave the page too busy to tap.
    done.port1.onmessage = () => {
      const busy = performance.now() - began;
      // A frame that alone uses up a whole 60 fps slot thins the cloud at once (it grows back on quick frames); freezing still takes three slow frames.
      if (busy > 16 && stride < 4) { ramp = false; slow = 0; quick = 0; stride *= 2; }
      else if (gap > 45 || busy > (stride >= 4 ? 12 : 10)) { ramp = false; quick = 0; if (++slow >= 3) { slow = 0; if (stride >= 4) { running = false; frozen = true; } else stride *= 2; } }
      else if (gap < 38) { slow = Math.max(0, slow - 1); if (stride > 1 && busy < 5 && ++quick > (ramp ? 30 : 180)) { quick = 0; stride /= 2; } }
    };
    done.port2.postMessage(0);
    requestAnimationFrame(loop);
  }
  function update() {
    const want = visible && document.visibilityState === 'visible';
    if (frozen || !begun) return;
    if (want && !running) { running = true; last = performance.now(); requestAnimationFrame(loop); }
    else if (!want) running = false;
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(cv);
  document.addEventListener('visibilitychange', update);
  return api;
}
