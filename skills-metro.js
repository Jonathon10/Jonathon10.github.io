// Skills as an interactive subway map. Every skill group is a line, every skill a station,
// and every line runs through one interchange: "JONATHON" Central.
(() => {
  const root = document.getElementById('metro');
  if (!root) return;
  const svg = root.querySelector('#metroSvg');
  const tip = root.querySelector('#metroTip');
  const legend = root.querySelector('#metroLegend');
  const NS = 'http://www.w3.org/2000/svg';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const LINES = [
    { id: 'L', name: 'Languages', color: '#ff5a36', pts: [[90, 320], [1110, 320]], stations: [
      ['Java', 150, 320, 'b', 'Pizzeria Ordering App'], ['C++', 330, 320, 'b', 'Banking System'],
      ['JavaScript', 870, 320, 'b', 'Habit Tracker · CUNYConnect'], ['HTML & CSS', 1050, 320, 'b', 'Habit Tracker']] },
    { id: 'F', name: 'Frameworks', color: '#1fb0e8', pts: [[90, 110], [390, 110], [810, 530], [1110, 530]], stations: [
      ['React', 140, 110, 'a', 'Habit Tracker'], ['React Native', 265, 110, 'a', 'CUNYConnect'], ['Node.js', 390, 110, 'a', 'CUNYConnect · Habit Tracker'],
      ['Express', 810, 530, 'b', 'Habit Tracker'], ['JavaFX', 950, 530, 'b', 'Pizzeria Ordering App'], ['Vite', 1075, 530, 'b', 'Habit Tracker']] },
    { id: 'T', name: 'Tools & APIs', color: '#12a150', pts: [[1110, 110], [810, 110], [390, 530], [90, 530]], stations: [
      ['Firebase', 1060, 110, 'a', 'CUNYConnect'], ['GitHub', 935, 110, 'a', 'Every project'], ['AI APIs', 810, 110, 'a', 'CUNYConnect (AI advising)'],
      ['Blackboard API', 390, 530, 'b', 'CUNYConnect'], ['REST APIs', 175, 530, 'b', 'Habit Tracker']] },
    { id: 'S', name: 'Strengths', color: '#8b5cf6', pts: [[600, 34], [600, 610]], stations: [
      ['Clean architecture', 600, 62, 'r', 'Every project'], ['OOP', 600, 175, 'r', 'Banking System · Pizzeria App'],
      ['User-centered design', 600, 430, 'r', 'CUNYConnect'], ['Teamwork', 600, 505, 'r', 'Habit Tracker (team of 6)']] },
    { id: 'W', name: 'Workplace', color: '#ff9f1c', pts: [[90, 610], [1110, 610]], stations: [
      ['Customer service', 160, 610, 'b', "Zaro's Bakery · McDonald's"], ['Sales & labor tracking', 375, 610, 'b', "McDonald's (Manager)"],
      ['Food safety', 830, 610, 'b', "McDonald's"], ['Front office & intake', 1040, 610, 'b', 'Common Point Queens']] },
    { id: 'B', name: 'Spoken', color: '#f2b705', pts: [[90, 215], [340, 215]], stations: [
      ['English', 135, 215, 'b', 'Fluent'], ['Bangla', 310, 215, 'b', 'Fluent']] },
  ];
  // interchanges (shared by two lines) and the central hub
  const HUB = { x: 600, y: 320 };
  const INTERCHANGE = { name: 'Leadership', x: 600, y: 610, lines: ['S', 'W'], used: "Manager at McDonald's · promoted in under a year" };

  const el = (tag, attrs = {}, parent) => {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  };

  // paper + grid
  const defs = el('defs', {}, svg);
  const pat = el('pattern', { id: 'mgrid', width: 30, height: 30, patternUnits: 'userSpaceOnUse' }, defs);
  el('path', { d: 'M30 0H0V30', fill: 'none', stroke: 'rgba(21,20,15,0.06)', 'stroke-width': 1 }, pat);
  el('rect', { x: 0, y: 0, width: 1200, height: 680, fill: 'url(#mgrid)' }, svg);
  // a little "river" for map flavour
  el('path', { d: 'M0 420 C 180 380, 260 470, 430 440 S 760 380, 900 430 S 1120 470, 1200 440 L1200 470 C 1100 500, 960 460, 880 470 S 600 430, 440 470 S 160 420, 0 450 Z', fill: 'rgba(47,91,255,0.07)' }, svg);
  const tRiver = el('text', { x: 1120, y: 492, class: 'm-river' }, svg); tRiver.textContent = 'East River';

  const linesG = el('g', { class: 'm-lines' }, svg);
  const stationsG = el('g', { class: 'm-stations' }, svg);
  const labelsG = el('g', { class: 'm-labels' }, svg);
  const trainsG = el('g', { class: 'm-trains' }, svg);

  const groups = {};
  const trains = [];
  LINES.forEach((L) => {
    const g = el('g', { class: 'm-line', 'data-id': L.id }, linesG);
    groups[L.id] = [g];
    const d = L.pts.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');
    el('path', { d, class: 'm-casing' }, g);
    const path = el('path', { d, class: 'm-track', stroke: L.color }, g);
    const len = path.getTotalLength();
    path.style.strokeDasharray = len;
    path.style.strokeDashoffset = len;
    L.path = path; L.len = len;

    const sg = el('g', { class: 'm-line', 'data-id': L.id }, stationsG);
    const lg = el('g', { class: 'm-line', 'data-id': L.id }, labelsG);
    groups[L.id].push(sg, lg);
    L.stations.forEach(([name, x, y, pos, used], i) => {
      const terminal = i === 0 || i === L.stations.length - 1;
      const c = el('circle', { cx: x, cy: y, r: terminal ? 10 : 8, class: 'm-stop' + (terminal ? ' term' : ''), stroke: L.color, tabindex: 0, role: 'button', 'aria-label': `${name}, ${L.name} line` }, sg);
      c.dataset.info = JSON.stringify({ name, line: L.name, color: L.color, used });
      c.style.setProperty('--d', `${0.5 + i * 0.12}s`);
      const t = el('text', { class: 'm-label', 'text-anchor': pos === 'r' ? 'start' : pos === 'l' ? 'end' : 'middle' }, lg);
      t.setAttribute('x', pos === 'r' ? x + 18 : pos === 'l' ? x - 18 : x);
      t.setAttribute('y', pos === 'a' ? y - 20 : pos === 'b' ? y + 32 : y + 5);
      t.textContent = name;
      t.style.setProperty('--d', `${0.6 + i * 0.12}s`);
    });
    const tr = el('circle', { r: 6.5, class: 'm-train', fill: L.color }, trainsG);
    groups[L.id].push(tr);
    trains.push({ L, node: tr, t: Math.random(), dir: 1, speed: 70 + Math.random() * 30 });
  });

  // interchange (Strengths × Workplace)
  const ig = el('g', { class: 'm-inter', tabindex: 0, role: 'button', 'aria-label': 'Leadership interchange' }, stationsG);
  el('rect', { x: INTERCHANGE.x - 22, y: INTERCHANGE.y - 13, width: 44, height: 26, rx: 13 }, ig);
  ig.dataset.info = JSON.stringify({ name: INTERCHANGE.name, line: 'Strengths × Workplace interchange', color: '#8b5cf6', used: INTERCHANGE.used });
  const il = el('text', { x: INTERCHANGE.x, y: INTERCHANGE.y + 36, class: 'm-label strong', 'text-anchor': 'middle' }, labelsG);
  il.textContent = 'Leadership';
  // the interchange belongs to both of its lines when one is highlighted
  ig.classList.add('m-line'); il.classList.add('m-line');
  const interNodes = [ig, il];

  // central hub
  const hub = el('g', { class: 'm-hub', tabindex: 0, role: 'button', 'aria-label': 'Jonathon Central — every line meets here' }, svg);
  el('rect', { x: HUB.x - 74, y: HUB.y - 24, width: 148, height: 48, rx: 24, class: 'm-hub-box' }, hub);
  const ht = el('text', { x: HUB.x, y: HUB.y + 6, 'text-anchor': 'middle', class: 'm-hub-text' }, hub);
  ht.textContent = 'JONATHON';
  const hs = el('text', { x: HUB.x, y: HUB.y - 34, 'text-anchor': 'middle', class: 'm-hub-sub' }, hub);
  hs.textContent = 'CENTRAL · ALL LINES';
  hub.dataset.info = JSON.stringify({ name: 'Jonathon Central', line: 'Every line meets here', color: '#15140f', used: 'Software engineer & full-stack builder · Queens, NY' });

  // legend
  LINES.forEach((L) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'm-chip';
    b.dataset.id = L.id;
    b.style.setProperty('--c', L.color);
    b.innerHTML = `<span class="m-chip-b">${L.id}</span>${L.name}<em>${L.stations.length + (L.id === 'S' || L.id === 'W' ? 1 : 0)}</em>`;
    legend.appendChild(b);
  });

  // focus a line (hover / tap the legend)
  let locked = null;
  const focus = (id) => {
    svg.classList.toggle('focusing', !!id);
    Object.entries(groups).forEach(([k, arr]) => arr.forEach((n) => n.classList.toggle('on', k === id)));
    legend.querySelectorAll('.m-chip').forEach((c) => c.classList.toggle('on', c.dataset.id === id));
    interNodes.forEach((n) => n.classList.toggle('on', id === 'S' || id === 'W'));
  };
  legend.addEventListener('pointerover', (e) => { const c = e.target.closest('.m-chip'); if (c && !locked) focus(c.dataset.id); });
  legend.addEventListener('pointerleave', () => { if (!locked) focus(null); });
  legend.addEventListener('click', (e) => {
    const c = e.target.closest('.m-chip'); if (!c) return;
    locked = locked === c.dataset.id ? null : c.dataset.id;
    focus(locked);
  });

  // station tooltip
  const showTip = (node) => {
    const info = JSON.parse(node.dataset.info);
    tip.innerHTML = `<span class="mt-line" style="--c:${info.color}">${info.line}</span><b>${info.name}</b><span class="mt-used">${info.used}</span>`;
    const r = node.getBoundingClientRect(), rr = root.getBoundingClientRect();
    let x = r.left + r.width / 2 - rr.left, y = r.top - rr.top;
    tip.style.left = `${Math.min(Math.max(x, 120), rr.width - 120)}px`;
    tip.style.top = `${y}px`;
    tip.classList.add('show');
  };
  const hideTip = () => tip.classList.remove('show');
  svg.addEventListener('pointerover', (e) => { const n = e.target.closest('[data-info]'); if (n) showTip(n); });
  svg.addEventListener('pointerout', (e) => { if (e.target.closest('[data-info]')) hideTip(); });
  svg.addEventListener('click', (e) => { const n = e.target.closest('[data-info]'); n ? showTip(n) : hideTip(); });
  svg.addEventListener('focusin', (e) => { const n = e.target.closest('[data-info]'); if (n) showTip(n); });
  svg.addEventListener('focusout', hideTip);
  root.querySelector('.metro-scroll').addEventListener('scroll', hideTip, { passive: true });

  // draw the map when it scrolls into view, then run the trains
  let running = false, last = 0;
  const run = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    trains.forEach((tr) => {
      tr.t += (tr.dir * tr.speed * dt) / tr.L.len;
      if (tr.t > 1) { tr.t = 1; tr.dir = -1; }
      if (tr.t < 0) { tr.t = 0; tr.dir = 1; }
      const p = tr.L.path.getPointAtLength(tr.t * tr.L.len);
      tr.node.setAttribute('cx', p.x); tr.node.setAttribute('cy', p.y);
    });
    if (running) requestAnimationFrame(run);
  };
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) {
      root.classList.add('drawn');
      LINES.forEach((L) => { L.path.style.strokeDashoffset = 0; });
      if (!running && !reduced) { running = true; last = performance.now(); setTimeout(() => requestAnimationFrame(run), 1400); }
    } else running = false;
  }, { threshold: 0.2 });
  io.observe(root);
})();
