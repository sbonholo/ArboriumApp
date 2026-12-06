// Visual and audio effects: seeded generative trees, growth-ring sigils, particles, chimes.

export function hashSeed(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

export function prng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- generative "spirit tree" ----------
// Built once from a seed in a 1×1 box (root at bottom centre), then drawn at any size and
// any point of its growth (progress 0…1).
export function buildTree(seed, { depth = 8, lean = 0 } = {}) {
  const rnd = prng(seed);
  const segs = [], leaves = [];
  let maxT = 0;
  const leafAt = (x, y, t, big) => leaves.push({ x: x + (rnd() - 0.5) * 0.03, y: y + (rnd() - 0.5) * 0.03, t, r: (big ? 0.008 : 0.005) + rnd() * 0.01, k: rnd() });
  const branch = (x, y, ang, len, w, d, t0) => {
    if (segs.length > 2400) return;
    const bend = (rnd() - 0.5) * 0.6;
    const x2 = x + Math.cos(ang) * len, y2 = y + Math.sin(ang) * len;
    const cx = x + Math.cos(ang + bend) * len * 0.55, cy = y + Math.sin(ang + bend) * len * 0.55;
    const t1 = t0 + 0.35 + len * 2.2;
    segs.push({ x, y, cx, cy, x2, y2, w, t0, t1, d });
    maxT = Math.max(maxT, t1);
    const stop = d <= 0 || len < 0.012 || (d < depth - 3 && rnd() < 0.07);
    if (stop) { leafAt(x2, y2, t1, true); leafAt(x2, y2, t1, false); return; }
    if (d < depth - 2 && rnd() < 0.55) leafAt(x2, y2, t1, false);
    const n = rnd() < 0.24 ? 3 : 2;
    const fan = 0.5 + rnd() * 0.5;
    for (let i = 0; i < n; i++) {
      const off = (i - (n - 1) / 2) * fan * (2 / n) + (rnd() - 0.5) * 0.34;
      // a light pull back toward upright keeps the crown tree-shaped without flattening it
      const a = ang + off + (-Math.PI / 2 + lean - ang) * 0.05;
      branch(x2, y2, a, len * (0.6 + rnd() * 0.24), w * 0.7, d - 1, t0 + (t1 - t0) * 0.8);
    }
  };
  branch(0.5, 1, -Math.PI / 2 + lean, 0.17 + rnd() * 0.05, 0.03, depth, 0);
  // fit the whole tree into the unit box, root at bottom centre
  let minX = 1, maxX = 0, minY = 1;
  for (const s of segs) { minX = Math.min(minX, s.x2); maxX = Math.max(maxX, s.x2); minY = Math.min(minY, s.y2); }
  const k = Math.min(1.5, 0.46 / Math.max(0.5 - minX, maxX - 0.5, 0.01), 0.93 / Math.max(1 - minY, 0.01));
  const fx = (v) => 0.5 + (v - 0.5) * k, fy = (v) => 1 - (1 - v) * k;
  for (const s of segs) {
    s.x = fx(s.x); s.cx = fx(s.cx); s.x2 = fx(s.x2); s.y = fy(s.y); s.cy = fy(s.cy); s.y2 = fy(s.y2);
    s.w *= k; s.t0 /= maxT; s.t1 /= maxT;
  }
  for (const l of leaves) { l.x = fx(l.x); l.y = fy(l.y); l.r *= k; l.t = (l.t / maxT) * 0.97; }
  return { segs, leaves };
}

const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

export function drawTree(ctx, tree, { x = 0, y = 0, size = 300, progress = 1, leaf = '#8fffc0', leaf2 = '#ffe9a3', bark = '#3d6a55', time = 0 } = {}) {
  const P = (u, v) => [x + u * size, y + v * size];
  ctx.save();
  ctx.lineCap = 'round';
  for (const s of tree.segs) {
    if (progress <= s.t0) continue;
    const k = ease((progress - s.t0) / (s.t1 - s.t0));
    // partial quadratic curve (de Casteljau)
    const ax = s.x + (s.cx - s.x) * k, ay = s.y + (s.cy - s.y) * k;
    const bx = s.cx + (s.x2 - s.cx) * k, by = s.cy + (s.y2 - s.cy) * k;
    const ex = ax + (bx - ax) * k, ey = ay + (by - ay) * k;
    const [x0, y0] = P(s.x, s.y), [c0, c1] = P(ax, ay), [x1, y1] = P(ex, ey);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(c0, c1, x1, y1);
    ctx.lineWidth = Math.max(0.6, s.w * size);
    ctx.strokeStyle = bark;
    ctx.globalAlpha = 0.55 + 0.45 * Math.min(1, s.w / 0.012);
    ctx.stroke();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const l of tree.leaves) {
    if (progress <= l.t) continue;
    const k = ease((progress - l.t) / 0.12);
    const tw = 0.75 + 0.25 * Math.sin(time * 0.002 + l.k * 40);
    const [lx, ly] = P(l.x, l.y);
    const gold = l.k > 0.9;
    const r = l.r * size * k * (gold ? 2.6 : 1.7);
    const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
    const col = gold ? leaf2 : leaf;
    g.addColorStop(0, col + 'cc');
    g.addColorStop(0.3, col + '44');
    g.addColorStop(1, col + '00');
    ctx.globalAlpha = (gold ? 0.85 : 0.24) * tw * k;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, 6.2832);
    ctx.fill();
  }
  ctx.restore();
}

// Animate a tree growing on a canvas. Returns a stop function.
export function growTree(canvas, seed, { duration = 2600, colors = {}, depth = 8, sway = true } = {}) {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const rect = canvas.getBoundingClientRect();
  const w = (canvas.width = Math.max(2, Math.round(rect.width * dpr)));
  const h = (canvas.height = Math.max(2, Math.round(rect.height * dpr)));
  const ctx = canvas.getContext('2d');
  const tree = buildTree(seed, { depth });
  const size = Math.min(w, h * 1.02);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now();
  let raf = 0, stopped = false;
  const frame = (now) => {
    if (stopped) return;
    const p = reduce ? 1 : Math.min(1, (now - t0) / duration);
    ctx.clearRect(0, 0, w, h);
    drawTree(ctx, tree, { x: (w - size) / 2, y: h - size, size, progress: p, time: now, ...colors });
    if (p < 1 || (sway && !reduce)) raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}

// ---------- growth-ring sigil (unique per token) ----------
export function sigilSVG(seedStr, rings, color) {
  const rnd = prng(hashSeed(seedStr));
  const n = Math.max(5, Math.min(26, Math.round(rings)));
  // a few shared wobble harmonics so rings nest like real growth rings
  const harm = [2, 3, 5, 7].map((f) => ({ f, a: 0.02 + rnd() * 0.045, p: rnd() * 6.283 }));
  const ox = (rnd() - 0.5) * 8, oy = (rnd() - 0.5) * 8; // off-centre pith
  let paths = '';
  for (let i = 1; i <= n; i++) {
    const base = (i / n) * 44 * (0.94 + rnd() * 0.1);
    const pts = [];
    for (let s = 0; s <= 48; s++) {
      const th = (s / 48) * 6.2832;
      let r = base;
      for (const hmc of harm) r *= 1 + hmc.a * (i / n) * Math.sin(th * hmc.f + hmc.p);
      const k = 1 - i / n;
      pts.push(`${(50 + ox * k + Math.cos(th) * r).toFixed(2)},${(50 + oy * k + Math.sin(th) * r).toFixed(2)}`);
    }
    const op = (0.28 + rnd() * 0.5).toFixed(2);
    const sw = (0.5 + rnd() * 0.9).toFixed(2);
    paths += `<polygon points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-opacity="${op}" stroke-width="${sw}"/>`;
  }
  const crack = rnd() * 6.283;
  const cr = `<line x1="${50 + ox}" y1="${50 + oy}" x2="${(50 + Math.cos(crack) * 40).toFixed(1)}" y2="${(50 + Math.sin(crack) * 40).toFixed(1)}" stroke="${color}" stroke-opacity=".35" stroke-width=".7"/>`;
  return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${paths}${cr}<circle cx="${50 + ox}" cy="${50 + oy}" r="1.6" fill="${color}"/></svg>`;
}

// ---------- particles ----------
let fxCanvas, fxCtx, parts = [], fxRaf = 0;

function fxLoop() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = innerWidth, h = innerHeight;
  if (fxCanvas.width !== Math.round(w * dpr) || fxCanvas.height !== Math.round(h * dpr)) {
    fxCanvas.width = Math.round(w * dpr);
    fxCanvas.height = Math.round(h * dpr);
  }
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  fxCtx.clearRect(0, 0, w, h);
  fxCtx.globalCompositeOperation = 'lighter';
  const now = performance.now();
  parts = parts.filter((p) => now < p.end);
  for (const p of parts) {
    if (now < p.start) continue;
    const k = (now - p.start) / (p.end - p.start);
    let px, py;
    if (p.to) {
      const e = k * k * (3 - 2 * k);
      // curved flight toward the target
      px = p.x + (p.to.x - p.x) * e + Math.sin(k * Math.PI) * p.bx;
      py = p.y + (p.to.y - p.y) * e + Math.sin(k * Math.PI) * p.by;
    } else {
      const t = (now - p.start) / 1000;
      px = p.x + p.vx * t;
      py = p.y + p.vy * t + 0.5 * p.g * t * t;
    }
    const a = p.to ? Math.min(1, k * 6) * (1 - Math.max(0, k - 0.85) / 0.15) : 1 - k;
    const r = p.r * (p.to ? 1 : 1 - k * 0.5);
    const g = fxCtx.createRadialGradient(px, py, 0, px, py, r * 3);
    g.addColorStop(0, p.c);
    g.addColorStop(0.3, p.c + '88');
    g.addColorStop(1, p.c + '00');
    fxCtx.globalAlpha = Math.max(0, a);
    fxCtx.fillStyle = g;
    fxCtx.beginPath();
    fxCtx.arc(px, py, r * 3, 0, 6.2832);
    fxCtx.fill();
  }
  fxRaf = parts.length ? requestAnimationFrame(fxLoop) : 0;
  if (!parts.length) fxCtx.clearRect(0, 0, w, h);
}

function kick() {
  if (!fxCanvas) {
    fxCanvas = document.getElementById('fx');
    fxCtx = fxCanvas.getContext('2d');
  }
  if (!fxRaf) fxRaf = requestAnimationFrame(fxLoop);
}

const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function burst(x, y, { count = 46, colors = ['#8fffc0', '#ffe9a3', '#ffffff'], speed = 320 } = {}) {
  if (reduced()) return;
  const now = performance.now();
  for (let i = 0; i < count; i++) {
    const a = Math.random() * 6.2832, v = speed * (0.25 + Math.random() * 0.9);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, g: 220, r: 1.4 + Math.random() * 2.6, c: colors[i % colors.length], start: now, end: now + 700 + Math.random() * 900 });
  }
  kick();
}

// Stream of sparks from one element to another (Leaves flying to the wallet).
export function flyTo(fromEl, toEl, { count = 18, color = '#ffe08a' } = {}) {
  if (reduced() || !fromEl || !toEl) return;
  const a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
  const now = performance.now();
  for (let i = 0; i < count; i++) {
    parts.push({
      x: a.left + a.width * Math.random(), y: a.top + a.height * Math.random(),
      to: { x: b.left + b.width / 2, y: b.top + b.height / 2 },
      bx: (Math.random() - 0.5) * 160, by: -40 - Math.random() * 120,
      r: 1.6 + Math.random() * 2, c: color, start: now + i * 28, end: now + i * 28 + 700 + Math.random() * 250,
    });
  }
  kick();
}

// ---------- sound ----------
let audio;
let soundOn = true;
export const setSound = (on) => { soundOn = !!on; };

function tone(freq, at, dur, vol = 0.07, type = 'sine') {
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.value = freq;
  g.gain.setValueAtTime(0, at);
  g.gain.linearRampToValueAtTime(vol, at + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  o.connect(g).connect(audio.destination);
  o.start(at);
  o.stop(at + dur + 0.05);
}

export function chime(kind) {
  if (!soundOn) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === 'suspended') audio.resume();
    const t = audio.currentTime + 0.01;
    const seq = {
      mint: [[523.25, 0], [659.25, 0.09], [783.99, 0.18], [1046.5, 0.3], [1318.5, 0.44]],
      gather: [[880, 0], [1174.7, 0.07], [1568, 0.14]],
      shutter: [[1400, 0], [900, 0.04]],
      level: [[392, 0], [523.25, 0.12], [659.25, 0.24], [783.99, 0.36], [1046.5, 0.5]],
    }[kind] || [[660, 0]];
    for (const [f, d] of seq) {
      tone(f, t + d, kind === 'shutter' ? 0.08 : 0.9, kind === 'shutter' ? 0.04 : 0.06);
      if (kind !== 'shutter') tone(f * 2, t + d, 0.5, 0.015, 'triangle');
    }
  } catch { /* audio is optional */ }
}

export const buzz = (pattern) => { try { navigator.vibrate?.(pattern); } catch { /* optional */ } };
