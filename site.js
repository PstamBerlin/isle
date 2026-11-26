// Isle's website: the notch at the top of the page is the real component (notch.js), fed with pretend data.
(function () {
  'use strict';
  const I = window.ICONS, STYLES = window.ISLE_STYLES;
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.dataset.motion = 'reduced';
  document.querySelectorAll('[data-icon]').forEach((el) => { el.innerHTML = I[el.dataset.icon] || ''; });

  // ---- pretend data
  const SONGS = [['Snow Day', 'The Marigold Robots'], ['Top of the Screen', 'Isle Demo'], ['Blade of Light', 'The Marigold Robots'], ['Sixty-Two Percent', 'Layer Lines']];
  const fileIcon = (c) => 'data:image/svg+xml;utf8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><path d="M11 4h15l8 8v26a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="${c}"/><path d="M26 4v8h8z" fill="#fff" opacity=".55"/><rect x="14" y="20" width="16" height="2.4" rx="1.2" fill="#fff" opacity=".8"/><rect x="14" y="26" width="16" height="2.4" rx="1.2" fill="#fff" opacity=".8"/><rect x="14" y="32" width="10" height="2.4" rx="1.2" fill="#fff" opacity=".8"/></svg>`);
  const FILE_COLOURS = ['#a78bfa', '#f472b6', '#6ee7b7', '#fde68a', '#7dd3fc'];
  let song = 0;
  const state = {
    track: { title: SONGS[0][0], artist: SONGS[0][1], source: 'Demo' }, playing: true,
    weather: { temp: 3, feels: 0, code: 71, high: 4, low: -2, words: 'Snow', kind: 'snow' },
    printerConfigured: true, printer: { state: 'PRINTING', progress: 62, secondsLeft: 4500, hasJob: true, isPrinting: true }, printerError: null,
    battery: { percent: 82, pluggedIn: true, charging: true },
    timer: { mode: 'idle', total: 0, shown: 0, fraction: 0 },
    shelf: [{ path: 'Robot arm.stl', name: 'Robot arm.stl' }, { path: 'Homework.pdf', name: 'Homework.pdf' }, { path: 'Holiday.png', name: 'Holiday.png' }],
  };   // (no "tab" in here: the notch keeps track of its own tab)

  // ---- a real little timer (the same rules as the app's)
  const timer = { mode: 'idle', total: 0, before: 0, started: 0 };
  const elapsed = () => timer.before + (timer.mode === 'running' ? (Date.now() - timer.started) / 1000 : 0);
  const timerView = () => { const e = elapsed(); return { mode: timer.mode, total: timer.total, shown: timer.total > 0 ? Math.max(0, Math.ceil(timer.total - e)) : Math.floor(e), fraction: timer.total > 0 ? Math.min(1, e / timer.total) : 0 }; };
  const timerStart = (min) => { timer.mode = 'running'; timer.total = min * 60; timer.before = 0; timer.started = Date.now(); push(); };
  const timerMain = () => {
    if (timer.mode === 'running') { timer.before = elapsed(); timer.mode = 'paused'; }
    else if (timer.mode === 'paused') { timer.started = Date.now(); timer.mode = 'running'; }
    else { timer.mode = 'running'; timer.total = 0; timer.before = 0; timer.started = Date.now(); }
    push();
  };
  const timerReset = () => { timer.mode = 'idle'; timer.total = 0; timer.before = 0; push(); };

  // ---- the notch
  const root = $('#notch-root');
  const notch = new window.Notch(root, { actions: {
    music: (c) => {
      if (c === 'playpause') state.playing = !state.playing;
      else { song = (song + (c === 'next' ? 1 : SONGS.length - 1)) % SONGS.length; state.track = { title: SONGS[song][0], artist: SONGS[song][1], source: 'Demo' }; state.playing = true; }
      push();
    },
    timerStart, timerMain, timerReset,
    openSettings: () => { collapse(); $('#styles-h').scrollIntoView({ behavior: 'smooth', block: 'start' }); },
    openPath: () => {}, startDrag: () => {},
    fileIcon: async (p) => fileIcon(FILE_COLOURS[Math.abs([...p].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7)) % FILE_COLOURS.length]),
    pathFor: (f) => f.name,
    addFiles: (names) => { for (const n of names) state.shelf = [{ path: n, name: n }, ...state.shelf.filter((f) => f.path !== n)].slice(0, 12); push(); },
  } });
  const push = () => notch.update({ ...state, timer: timerView() });

  let style = STYLES.find((s) => s.name === 'Aurora') || STYLES[0], shape = 'notch';
  function applyStyle() {
    notch.setStyle({ ...style, shape }); notch.setBarHeight(30);
    const meta = $('meta[name="theme-color"]'); if (meta) meta.content = style.bg;
    document.querySelectorAll('.swatch').forEach((b) => b.classList.toggle('on', b.dataset.style === style.name));
    const sorted = {}; Object.keys({ ...style, shape }).sort().forEach((k) => { sorted[k] = k === 'shape' ? shape : style[k]; });
    $('#share-text').textContent = 'isle1:' + btoa(JSON.stringify(sorted)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // ---- showing notices and opening the panel
  let hideTimer = 0, showTimer = 0, open = false, pinned = false;   // pinned: opened with the button, so it stays until you have been in it (or click away)
  const SECONDS = { music: 4.5, timerStarted: 5, timerDone: 6, printProgress: 5, printDone: 6, weather: 5, battery: 4 };
  function show(name) {
    const wasOpen = open;
    if (wasOpen) collapse();
    if (name === 'timerStarted' && timer.mode === 'idle') timerStart(5);
    push();
    clearTimeout(hideTimer); clearTimeout(showTimer);
    showTimer = setTimeout(() => { if (open) return; notch.showEvent(name); hideTimer = setTimeout(() => { if (!open) notch.pullIn(); }, SECONDS[name] * 1000); }, wasOpen ? 900 : 0);
  }
  function expand(tab, pin) { if (open) return; open = true; pinned = !!pin; clearTimeout(hideTimer); clearTimeout(showTimer); push(); notch.expand(tab); }
  function collapse() { if (!open) return; open = false; pinned = false; notch.collapse(); }

  // the mouse resting at the top-centre of the page opens it; leaving the panel closes it (like on the Mac)
  let openAt = 0, leaveAt = 0, mouse = null;
  window.addEventListener('mousemove', (e) => { mouse = { x: e.clientX, y: e.clientY }; });
  document.addEventListener('mouseleave', () => { mouse = null; });
  setInterval(() => {
    if (!mouse) { openAt = 0; return; }
    const cx = window.innerWidth / 2, now = Date.now(), fit = Number(getComputedStyle(root).getPropertyValue('--fit')) || 1;
    if (!open) {
      leaveAt = 0;
      if (mouse.y <= 5 && Math.abs(mouse.x - cx) <= 130) { if (!openAt) openAt = now; else if (now - openAt >= 220) { openAt = 0; expand(); } } else openAt = 0;
    } else {
      const inside = Math.abs(mouse.x - cx) <= (226 + 26) * fit && mouse.y <= (186 + 26) * fit;
      if (inside) { leaveAt = 0; pinned = false; } else if (pinned) leaveAt = 0; else if (!leaveAt) leaveAt = now; else if (now - leaveAt >= 450) { leaveAt = 0; collapse(); }
    }
  }, 60);
  // a tap on the small notch opens it; a tap anywhere else closes it (for phones)
  root.addEventListener('click', (e) => { if (!open && notch.mode === 'compact' && e.target.closest('.notch')) expand(undefined, true); });
  document.addEventListener('click', (e) => { if (open && pinned && !e.target.closest('#notch-root') && !e.target.closest('button')) collapse(); });

  // on a narrow screen the whole notch is made smaller so the panel fits
  const fit = () => { const k = Math.min(1, (window.innerWidth - 12) / 456).toFixed(3); root.style.setProperty('--fit', k); document.documentElement.style.setProperty('--fit-css', k); };
  window.addEventListener('resize', fit); fit();

  // ---- the page's buttons
  $('#try-buttons').addEventListener('click', (e) => { const b = e.target.closest('[data-event]'); if (b) { window.Springy.pop(b.querySelector('.i')); show(b.dataset.event); } });
  $('#open-panel').addEventListener('click', () => { if (open) collapse(); else expand(undefined, true); });
  $('#shape').addEventListener('click', (e) => {
    const b = e.target.closest('[data-shape]'); if (!b) return;
    shape = b.dataset.shape; document.querySelectorAll('#shape button').forEach((x) => x.classList.toggle('on', x === b)); window.Springy.placePill($('#shape'), true); applyStyle(); show('music');
  });
  $('#styles').innerHTML = STYLES.map((s, j) => `<button class="swatch sp-card sp-arrive" data-style="${esc(s.name)}" aria-label="Style ${esc(s.name)}"><span class="mini sp-thumb"><i style="background:${s.bg};${s.border ? `box-shadow:inset 0 -1.5px 0 ${s.border},inset 1.5px 0 0 ${s.border},inset -1.5px 0 0 ${s.accent2}` : ''}"><b style="width:8px;height:8px;background:${s.accent}"></b><b style="width:26px;height:4px;border-radius:2px;background:${s.fg}"></b><b style="width:6px;height:6px;background:${s.accent2}"></b></i></span>${esc(s.name)}</button>`).join('') + '<span class="sp-cardpill" id="cardpill"></span>';
  $('#styles').addEventListener('click', (e) => { const b = e.target.closest('[data-style]'); if (!b) return;
    const panel = $('#styles'), was = $('.swatch.on', panel), from = was && was !== b ? window.Springy.boxIn(was, panel) : null;   // where the pill is now, before it moves
    style = STYLES.find((s) => s.name === b.dataset.style) || style; applyStyle();
    if (from) window.Springy.glideCard(panel, $('#cardpill'), from, b);
    if (!open) show('music');
  });
  $('#copy').addEventListener('click', async () => {
    const text = $('#share-text').textContent, b = $('#copy');
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; }
    catch { const r = document.createRange(); r.selectNodeContents($('#share-text')); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r); b.textContent = 'Selected: press Cmd+C'; }
    setTimeout(() => { b.textContent = 'Copy'; }, 1800);
  });

  // ---- things that tick: the timer, and the pretend print slowly going on
  setInterval(() => {
    if (timer.mode === 'running') {
      if (timer.total > 0 && elapsed() >= timer.total) { timer.mode = 'done'; timer.before = timer.total; push(); if (!open) show('timerDone'); }
      else notch.update({ timer: timerView() });
    }
  }, 500);
  setInterval(() => {
    const p = state.printer; p.progress = p.progress >= 99 ? 5 : Math.min(99, p.progress + 0.5); p.secondsLeft = Math.round((100 - p.progress) * 118);
    if (notch.mode !== 'hidden') notch.update({ printer: p });
  }, 2000);

  // ---- how the page moves: Peter's Springy set (springy.js), nothing made up here
  const S = window.Springy, seg = $('#shape'), cards = $('#styles');
  window.addEventListener('resize', () => S.placePill(seg, false));
  // the logo is a button too: press it and a notice drops in
  const NOTICES = ['music', 'printProgress', 'weather', 'battery', 'timerStarted']; let nextNotice = 0;
  $('.mark').addEventListener('click', () => show(NOTICES[nextNotice++ % NOTICES.length]));

  applyStyle(); push(); S.placePill(seg, false); S.reveal();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => S.placePill(seg, false));
  // say hello once: a notice drips in shortly after the page opens
  setTimeout(() => show('music'), 900);
  window.isleSite = { notch, show, expand, collapse, get open() { return open; } };
})();
