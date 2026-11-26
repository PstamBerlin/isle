/* Springy animations: the script part of Peter's set, copied from Picture Machines (docs/app.js), which has the same
   moves as Chalkboard (ui/ui.js): pull and stretch for pills, buttons that lean toward the pointer, icons that pop.
   The only thing added here is that a panel below the fold waits until you scroll to it. */
(function () {
  'use strict';
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Pull and stretch. A pill (behind a chosen option, or round the chosen card) is pulled across to the
  // new place: its front edge runs ahead, so for a moment it is stretched over both and thinner, like
  // something soft, then its back edge lets go and catches up on a spring. Each edge has its own timing,
  // which one easing curve cannot do, so the frames are worked out here.
  function spring(u) { if (u <= 0) return 0; if (u >= 1) return 1; const z = 0.5, wd = Math.sqrt(1 - z * z), w = -Math.log(0.004 * wd) / z; return 1 - Math.exp(-z * w * u) * (Math.cos(wd * w * u) + (z / wd) * Math.sin(wd * w * u)); }
  function pullFrames(from, to) {
    const frames = [], N = 30, fx = to.x + to.w / 2 >= from.x + from.w / 2, fy = to.y + to.h / 2 >= from.y + from.h / 2;
    const dx = Math.abs(to.x - from.x), dy = Math.abs(to.y - from.y), far = Math.hypot(dx, dy) || 1;
    for (let i = 0; i <= N; i++) {
      const t = i / N, lead = 1 - Math.pow(1 - Math.min(1, t / 0.44), 3), trail = spring((t - 0.16) / 0.84);
      let x0 = from.x + (to.x - from.x) * (fx ? trail : lead), x1 = from.x + from.w + (to.x + to.w - from.x - from.w) * (fx ? lead : trail);
      let y0 = from.y + (to.y - from.y) * (fy ? trail : lead), y1 = from.y + from.h + (to.y + to.h - from.y - from.h) * (fy ? lead : trail);
      // thinner while it is long: across its length when it travels along a row, or along a column
      const longX = Math.max(0, (x1 - x0) - (from.w + (to.w - from.w) * t)), longY = Math.max(0, (y1 - y0) - (from.h + (to.h - from.h) * t));
      if (dy < 2 && dx > 2) { const k = 0.34 * Math.min(1, longX / far) * (y1 - y0) / 2; y0 += k; y1 -= k; }
      if (dx < 2 && dy > 2) { const k = 0.34 * Math.min(1, longY / far) * (x1 - x0) / 2; x0 += k; x1 -= k; }
      frames.push({ left: x0.toFixed(2) + 'px', top: y0.toFixed(2) + 'px', width: Math.max(4, x1 - x0).toFixed(2) + 'px', height: Math.max(4, y1 - y0).toFixed(2) + 'px' });
    }
    frames[N] = { left: to.x + 'px', top: to.y + 'px', width: to.w + 'px', height: to.h + 'px' };
    return { frames, opts: { duration: Math.min(760, 460 + far * 0.45), easing: 'linear' } };
  }
  const boxIn = (node, box) => { const a = node.getBoundingClientRect(), b = box.getBoundingClientRect(); return { x: a.left - b.left - box.clientLeft, y: a.top - b.top - box.clientTop, w: a.width, h: a.height }; };

  // the pill behind the chosen option in a row of choices
  function placePill(seg, animate) {
    const on = seg.querySelector('button.on'), pill = seg.querySelector('.pill'); if (!on || !pill) return;
    const to = { x: on.offsetLeft, y: on.offsetTop, w: on.offsetWidth, h: on.offsetHeight }, from = pill.at; pill.at = to;
    Object.assign(pill.style, { left: to.x + 'px', top: to.y + 'px', width: to.w + 'px', height: to.h + 'px' });
    if (!animate || !from || still || !pill.animate) return;
    if (pill.run) pill.run.cancel();                    // a move that is still on its way is dropped for the new one
    const f = pullFrames(from, to); pill.run = pill.animate(f.frames, f.opts); pill.run.onfinish = () => { pill.run = null; };
  }

  // the chosen card's pill travels from card to card
  const runs = new WeakMap();
  function glideCard(panel, pill, from, card) {
    if (still || !pill || !pill.animate) return;
    const f = pullFrames(from, boxIn(card, panel)), old = runs.get(pill);
    if (old) { old.onfinish = null; old.cancel(); }
    panel.classList.add('gliding');
    const run = pill.animate(f.frames, Object.assign({ fill: 'forwards' }, f.opts)); runs.set(pill, run);
    run.onfinish = () => { panel.classList.remove('gliding'); run.cancel(); runs.delete(pill); };   // landed: the card paints its own pill again
  }

  // an icon pops (again, every time)
  function pop(node) { if (!node) return; node.classList.remove('popped'); void node.offsetWidth; node.classList.add('popped'); }

  // A button (or a choice in a row) is pulled toward the pointer while it is over it, and stretches the way it is
  // pulled (--mx, --my, --sx, --sy, read by springy.css). A mouse only; one write a frame.
  {
    let cur = null, at = null, raf = 0;
    const frame = () => {
      raf = 0; const node = at ? at.node : null;
      if (cur && cur !== node) for (const k of ['--mx', '--my', '--sx', '--sy']) cur.style.removeProperty(k);
      cur = node; if (!node) return;
      const r = node.getBoundingClientRect(), nx = Math.max(-1, Math.min(1, (at.x - r.left - r.width / 2) / (r.width / 2))), ny = Math.max(-1, Math.min(1, (at.y - r.top - r.height / 2) / (r.height / 2)));
      const big = node.classList.contains('sp-btn') ? 1 : 0.5;
      node.style.setProperty('--mx', (nx * 7 * big).toFixed(1) + 'px'); node.style.setProperty('--my', (ny * 5 * big).toFixed(1) + 'px');
      node.style.setProperty('--sx', (1 + Math.abs(nx) * 0.07 * big).toFixed(3)); node.style.setProperty('--sy', (1 + Math.abs(ny) * 0.12 * big - Math.abs(nx) * 0.04 * big).toFixed(3));
    };
    if (!still) document.addEventListener('pointermove', (e) => {
      const node = e.pointerType === 'mouse' && e.target.closest ? e.target.closest('.sp-btn:not(:disabled), .sp-seg button') : null;
      at = node ? { node, x: e.clientX, y: e.clientY } : null;
      if (!raf && (node || cur)) raf = requestAnimationFrame(frame);
    }, { passive: true });
  }

  // (added for a long page) a panel plays its entrance when you scroll to it; the ones in view play at once
  function reveal() {
    const panels = [...document.querySelectorAll('.sp-panel')];
    for (const p of panels) for (const kind of ['.sp-drip', '.sp-arrive']) p.querySelectorAll(kind).forEach((node, i) => node.style.setProperty('--n', i));
    if (!('IntersectionObserver' in window)) { panels.forEach((p) => p.classList.add('in')); return; }
    const io = new IntersectionObserver((entries) => { for (const en of entries) if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } }, { threshold: 0.1, rootMargin: '0px 0px -4% 0px' });
    panels.forEach((p) => io.observe(p));
  }

  window.Springy = { still, pullFrames, boxIn, placePill, glideCard, pop, reveal };
})();
