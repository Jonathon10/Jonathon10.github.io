// Experience — "The Career Line": a train rides the track as you scroll; each job lights up when it arrives.
(() => {
  const body = document.getElementById('jrBody');
  if (!body) return;
  const train = document.getElementById('jrTrain');
  const fill = document.getElementById('jrFill');
  const stops = [...body.querySelectorAll('[data-stop]')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // live "time on the job" for the current role
  document.querySelectorAll('[data-since]').forEach((el) => {
    const [y, m] = el.dataset.since.split('-').map(Number);
    const now = new Date();
    let months = (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m);
    months = Math.max(months, 1);
    const yrs = Math.floor(months / 12), mo = months % 12;
    el.textContent = (yrs ? `${yrs} yr${yrs > 1 ? 's' : ''} ` : '') + (mo ? `${mo} mo` : '');
  });

  // a platform sign on the empty side of each stop
  stops.forEach((s) => {
    const card = s.querySelector('.jr-card');
    const sign = document.createElement('div');
    sign.className = 'jr-sign';
    sign.setAttribute('aria-hidden', 'true');
    const place = card.querySelector('.jr-place').textContent.replace(/, NY$/, '');
    const bullet = card.querySelector('.jr-bullet');
    const mark = bullet.classList.contains('jr-logo')
      ? `<span class="jr-sign-b ${[...bullet.classList].filter((c) => c.startsWith('jr-logo')).join(' ')}">${bullet.innerHTML}</span>`
      : `<span class="jr-sign-b">${bullet.textContent}</span>`;
    sign.innerHTML = `${mark}<span><b>${place}</b><small>${card.querySelector('.jr-when').textContent}</small></span>`;
    s.appendChild(sign);
  });

  let target = 0, cur = 0, ticking = false;
  const measure = () => {
    const r = body.getBoundingClientRect();
    const focus = innerHeight * 0.55; // the train sits a little below the middle of the screen
    target = Math.min(Math.max((focus - r.top) / r.height, 0), 1);
  };
  const frame = () => {
    cur += (target - cur) * (reduced ? 1 : 0.12);
    const h = body.clientHeight;
    const y = cur * h;
    train.style.top = `${y}px`;
    fill.style.height = `${y}px`;
    stops.forEach((s) => {
      const dot = s.querySelector('.jr-dot');
      const dy = s.offsetTop + dot.offsetTop + dot.offsetHeight / 2;
      s.classList.toggle('arrived', y >= dy - 40);
    });
    if (Math.abs(target - cur) > 0.0005) requestAnimationFrame(frame);
    else ticking = false;
  };
  const kick = () => { measure(); if (!ticking) { ticking = true; requestAnimationFrame(frame); } };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  kick();
})();
