// About-section polaroid: the photo starts as a dot portrait that bursts in when scrolled into view.
// "Reveal" wipes the dots away (top → bottom) to show the real photo; "Back to dots" rebuilds them.
(() => {
  const box = document.getElementById('polPhoto');
  const canvas = document.getElementById('polDots');
  const btn = document.getElementById('polReveal');
  if (!box || !canvas || !btn) return;
  const photo = box.querySelector('img');
  const label = btn.querySelector('.pr-label');
  const ctx = canvas.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COL_A = '#2f5bff', COL_B = '#ff5a36';
  const ALPHA = [0.5, 0.75, 0.95];

  // the cut-out has the same framing as the photo, so dots line up with it exactly
  const src = new Image();
  src.onerror = () => {}; // very old browsers without WebP simply keep the normal photo
  src.src = 'assets/portrait-tie-cutout.webp';

  let W = 0, H = 0, parts = [], started = false, visible = false, t0 = 0;
  let revealTarget = 0, revealK = 0;
  const mouse = { x: -9999, y: -9999 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = box.clientWidth; H = box.clientHeight;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  // image (u,v in 0..1) → box pixels, matching `object-fit: cover; object-position: 50% 62%`
  function map(u, v) {
    const s = Math.max(W, H); // square source, so cover scales to the larger side
    const ox = (W - s) * 0.5, oy = (H - s) * 0.62;
    return [ox + u * s, oy + v * s];
  }

  function sample() {
    const N = 170;
    const off = document.createElement('canvas');
    off.width = off.height = N;
    const o = off.getContext('2d', { willReadFrequently: true });
    o.drawImage(src, 0, 0, N, N);
    const d = o.getImageData(0, 0, N, N).data;
    const L = new Float32Array(N * N), A = new Float32Array(N * N);
    for (let i = 0; i < N * N; i++) {
      L[i] = (0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2]) / 255;
      A[i] = d[i * 4 + 3] / 255;
    }
    const out = [];
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x;
      if (A[i] < 0.4) continue;
      const edge = Math.min(1, Math.hypot(L[i + 1] - L[i - 1], L[i + N] - L[i - N]) * 4.2);
      if (Math.random() > (0.22 + edge * 1.1 + (1 - L[i]) * 0.32) * A[i]) continue;
      const u = (x + Math.random() * 0.9) / N, v = (y + Math.random() * 0.9) / N;
      out.push({
        u, v, phase: Math.random() * 6.283,
        s: 0.8 + (1 - L[i]) * 0.8 + edge * 0.5,
        hi: edge > 0.5 || (L[i] > 0.72 && Math.random() < 0.25),
        g: Math.min(2, Math.floor((0.35 + edge * 0.55 + (1 - L[i]) * 0.3) * 2.2)),
        delay: Math.random() * 0.45 + v * 0.3,
        x: 0, y: 0, vx: 0, vy: 0,
      });
    }
    return out;
  }

  function start() {
    if (started) return;
    resize();
    try { parts = sample(); } catch (e) { return; } // can't read pixels (e.g. opened from disk): keep the plain photo
    const cx = W * 0.5, cy = H * 0.42;
    parts.forEach((p) => {
      const a = Math.random() * 6.283, sp = 2 + Math.random() * 11;
      p.x = cx; p.y = cy; p.vx = Math.cos(a) * sp; p.vy = Math.sin(a) * sp - 1.5;
      if (reduced) { [p.x, p.y] = map(p.u, p.v); p.vx = p.vy = 0; }
    });
    box.classList.add('dots-on');
    started = true; t0 = performance.now();
    requestAnimationFrame(loop);
  }

  let last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    if (!visible) return;
    const dt = Math.min((now - last) / 16.67, 3); last = now;
    const t = (now - t0) / 1000;
    revealK += (revealTarget - revealK) * 0.06 * dt;
    if (Math.abs(revealTarget - revealK) < 0.001) revealK = revealTarget;
    const clip = `inset(0 0 ${Math.max(0, (1 - revealK * 1.06) * 100)}% 0)`;
    photo.style.clipPath = clip;
    photo.style.webkitClipPath = clip;
    const sweep = revealK * 1.12 - 0.06;
    ctx.clearRect(0, 0, W, H);
    const R = Math.max(30, W * 0.12), R2 = R * R, slow = [];
    for (let k = 0; k < 2; k++) {
      ctx.fillStyle = k ? COL_B : COL_A;
      for (let g = 0; g < 3; g++) {
        ctx.globalAlpha = ALPHA[g];
        for (const p of parts) {
          if ((p.hi ? 1 : 0) !== k || p.g !== g) continue;
          const ramp = reduced ? 1 : Math.min(Math.max((t - p.delay) / 1.3, 0), 1);
          let [tx, ty] = map(p.u, p.v);
          tx += Math.sin(t * 1.3 + p.phase) * 0.5; ty += Math.cos(t * 1.1 + p.phase) * 0.5;
          const spring = 0.004 + ramp * 0.05;
          p.vx += (tx - p.x) * spring * dt; p.vy += (ty - p.y) * spring * dt;
          const dx = p.x - mouse.x, dy = p.y - mouse.y, d2 = dx * dx + dy * dy;
          if (d2 < R2 && d2 > 0.01) { const d = Math.sqrt(d2), f = (R - d) / R; p.vx += (dx / d) * f * 2 * dt; p.vy += (dy / d) * f * 2 * dt; }
          const damp = Math.pow(0.86, dt); p.vx *= damp; p.vy *= damp;
          p.x += p.vx * dt; p.y += p.vy * dt;
          let fade = 1, jx = 0, jy = 0;
          if (revealK > 0.001) {
            const over = sweep - p.v;
            if (over > 0) { fade = Math.max(0, 1 - over / 0.08); jx = Math.sin(p.phase * 7 + t * 9) * over * 30; jy = -over * 45; }
          }
          if (fade <= 0.01) continue;
          if (fade < 0.99) { slow.push(p, fade, jx, jy); continue; }
          ctx.fillRect(p.x, p.y, p.s, p.s);
        }
      }
    }
    for (let i = 0; i < slow.length; i += 4) {
      const p = slow[i];
      ctx.fillStyle = p.hi ? COL_B : COL_A;
      ctx.globalAlpha = ALPHA[p.g] * slow[i + 1];
      ctx.fillRect(p.x + slow[i + 2], p.y + slow[i + 3], p.s, p.s);
    }
    ctx.globalAlpha = 1;
  }

  box.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); mouse.x = (e.clientX - r.left) * (W / r.width); mouse.y = (e.clientY - r.top) * (H / r.height); });
  box.addEventListener('pointerleave', () => { mouse.x = mouse.y = -9999; });
  function toggle() {
    if (!started) return;
    revealTarget = revealTarget ? 0 : 1;
    box.classList.toggle('revealed', !!revealTarget);
    btn.setAttribute('aria-pressed', !!revealTarget);
    label.textContent = revealTarget ? 'Back to dots' : 'Reveal';
  }
  btn.addEventListener('click', (e) => { e.stopPropagation(); toggle(); });
  box.addEventListener('click', toggle); // tap anywhere on the photo (handy on phones)
  // touch: let the dots react under the finger, then settle when it lifts
  box.addEventListener('touchmove', (e) => { const t = e.touches[0], r = canvas.getBoundingClientRect(); mouse.x = (t.clientX - r.left) * (W / r.width); mouse.y = (t.clientY - r.top) * (H / r.height); }, { passive: true });
  box.addEventListener('touchend', () => { mouse.x = mouse.y = -9999; }, { passive: true });
  addEventListener('resize', () => { if (started) resize(); });

  if (!('IntersectionObserver' in window)) { visible = true; src.complete && src.naturalWidth ? start() : src.addEventListener('load', start, { once: true }); return; }
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !started) (src.complete && src.naturalWidth ? start() : src.addEventListener('load', start, { once: true }));
  }, { threshold: 0.25 }).observe(box);
})();
