(() => {
  const root = document.documentElement;
  const ticket = document.getElementById('ticket');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');

  // Printed-at line: the real local time of this visit.
  const printed = document.querySelector('.printed');
  const now = new Date();
  printed.textContent = 'Impreso ' + now.toLocaleDateString('es-ES') + ' · ' +
    now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
  printed.hidden = false;

  // Thermal portrait: Atkinson dither to one ink. Falls back to the plain <img> if the canvas is tainted (file://).
  const img = document.querySelector('.portrait-img');
  const dither = () => {
    const N = 184;
    const c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, N, N);
    let data;
    try { data = ctx.getImageData(0, 0, N, N); } catch { return; }
    const px = data.data;
    const g = new Float32Array(N * N);
    const solid = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const a = px[i * 4 + 3];
      solid[i] = a > 140;
      const l = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
      g[i] = Math.min(255, Math.max(0, (l - 128) * 1.35 + 150));
    }
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const i = y * N + x;
        if (!solid[i]) continue;
        const v = g[i] < 128 ? 0 : 255;
        const e = (g[i] - v) / 8;
        g[i] = v;
        [[1, 0], [2, 0], [-1, 1], [0, 1], [1, 1], [0, 2]].forEach(([dx, dy]) => {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && xx < N && yy < N && solid[yy * N + xx]) g[yy * N + xx] += e;
        });
      }
    }
    for (let i = 0; i < N * N; i++) {
      const ink = solid[i] && g[i] < 128;
      px[i * 4] = 28; px[i * 4 + 1] = 27; px[i * 4 + 2] = 24;
      px[i * 4 + 3] = ink ? 255 : 0;
    }
    ctx.putImageData(data, 0, 0);
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', img.alt);
    img.replaceWith(c);
  };
  (img.complete ? Promise.resolve() : img.decode()).then(dither).catch(() => {});

  // Signature: the ticket feeds out from under the rail, one printed line at a time, then the stamp lands.
  const LINE = 22;
  const feed = () => {
    window.__fed = true;
    if (reduce.matches) { root.classList.remove('js-feed'); return; }
    root.classList.remove('stamp-in');
    root.classList.add('is-printing');
    ticket.style.clipPath = 'inset(0 0 100% 0)';
    root.classList.remove('js-feed');
    const H = ticket.offsetHeight;
    const visible = Math.max(LINE, innerHeight - ticket.getBoundingClientRect().top + 40);
    const target = Math.min(H, visible);
    const dur = 1800;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const e = p === 1 ? 1 : 1 - Math.pow(2, -10 * p);
      const y = Math.ceil((e * target) / LINE) * LINE;
      ticket.style.clipPath = `inset(0 0 ${Math.max(0, H - y)}px 0)`;
      if (p < 1) return requestAnimationFrame(tick);
      ticket.style.clipPath = '';
      root.classList.remove('is-printing');
      void ticket.offsetWidth;
      root.classList.add('stamp-in');
    };
    requestAnimationFrame(tick);
  };

  const reprint = document.querySelector('.reprint');
  if (!reduce.matches) {
    reprint.hidden = false;
    reprint.addEventListener('click', () => { scrollTo({ top: 0, behavior: 'smooth' }); feed(); });
  }

  (document.fonts ? document.fonts.ready : Promise.resolve()).then(feed);
})();
