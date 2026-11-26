// The notch itself: one DOM component used by the real notch window and by the live preview in Settings.
(function () {
  const I = window.ICONS;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const clock = (sec) => { const s = Math.max(0, Math.floor(sec)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), r = s % 60, p = (n) => String(n).padStart(2, '0'); return h > 0 ? `${h}:${p(m)}:${p(r)}` : `${p(m)}:${p(r)}`; };
  const leftWords = (sec) => { const m = Math.floor((Math.max(0, sec) + 30) / 60); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min left` : (m <= 0 ? 'almost done' : `${m} min left`); };
  const TABS = [['music', 'music'], ['timer', 'timer'], ['print', 'printer'], ['weather', 'cloud'], ['shelf', 'tray']];
  const wIcon = (k) => I[{ sun: 'sun', partly: 'partly', cloud: 'cloud', rain: 'rain', snow: 'snow', storm: 'storm', fog: 'fog' }[k] || 'cloud'];
  const wColor = (k) => ({ sun: '#ffd25a', partly: '#ffd25a', rain: '#5ab0ff', storm: '#8fb4ff', snow: '#bfe3ff' }[k] || '#c9d3e0');
  const EXPANDED = { w: 420, h: 186 };

  class Notch {
    constructor(root, opts = {}) {
      this.root = root; this.opts = opts; this.a = opts.actions || {};
      this.s = { track: null, playing: false, weather: null, printerConfigured: false, printer: null, printerError: null, battery: null,
        timer: { mode: 'idle', total: 0, shown: 0, fraction: 0 }, shelf: [], tab: 'music' };
      this.event = null; this.mode = 'hidden'; this.barH = 24; this.style = null; this.icons = new Map();
      root.innerHTML = `<div class="stage"><div class="notch" data-mode="hidden" data-shape="notch" data-edge="none">
        <div class="liquid"><div class="ear l"></div><div class="ear r"></div>
          <div class="shell"><div class="compact"></div><div class="panel"><div class="pane-host"></div><div class="tabbar"></div></div></div>
          <div class="glow"></div><div class="edge"></div></div></div><div class="warm">Isle 0123456789 % ° <b>Isle</b> <i>00:00</i></div></div>`;
      this.n = root.querySelector('.notch'); this.liquid = root.querySelector('.liquid');
      this.compact = root.querySelector('.compact'); this.host = root.querySelector('.pane-host'); this.tabbar = root.querySelector('.tabbar');
      this.n.addEventListener('click', (e) => this.onClick(e));
      this.n.addEventListener('dragover', (e) => { e.preventDefault(); this.setTab('shelf'); const el = this.host.querySelector('.drop,.shelf'); if (el) el.classList.add('over'); });
      this.n.addEventListener('dragleave', () => this.host.querySelectorAll('.over').forEach((x) => x.classList.remove('over')));
      this.n.addEventListener('drop', (e) => { e.preventDefault(); this.host.querySelectorAll('.over').forEach((x) => x.classList.remove('over')); const paths = [...e.dataTransfer.files].map((f) => (this.a.pathFor ? this.a.pathFor(f) : f.path)).filter(Boolean); if (paths.length && this.a.addFiles) this.a.addFiles(paths); });
      this.applySizes();
      this.renderTabs();
    }

    // ---- looks
    setStyle(st) {
      this.style = st; const b = document.body, r = document.documentElement.style;
      r.setProperty('--bg', st.bg); r.setProperty('--fg', st.fg); r.setProperty('--dim', st.dim); r.setProperty('--accent', st.accent); r.setProperty('--accent2', st.accent2);
      r.setProperty('--edge', st.border || st.accent); r.setProperty('--glow', String(st.glow));
      b.dataset.font = st.font; this.n.dataset.shape = st.shape; this.n.dataset.edge = st.border ? 'on' : 'none';
      this.speed = Math.min(Math.max((Number(st.response) || 0.5) / 0.5, 0.4), 2.4);   // 0.5 is normal speed
      this.root.style.setProperty('--speed', this.speed.toFixed(3));
      this.applySizes();
    }
    setBarHeight(h) { this.barH = h; this.applySizes(); }
    get barMode() { return this.barH <= 28; }

    compactSize(ev) {
      const bm = this.barMode, pick = (big, small) => (bm ? small : big);
      const w = { music: pick(270, 236), timerStarted: pick(176, 150), timerDone: pick(210, 180), printProgress: pick(200, 170), printDone: pick(226, 190), weather: pick(190, 164), battery: pick(214, 186) }[ev];
      return { w: w || 104, h: this.barH };
    }
    applySizes() {
      if (!this.n) return;
      const bm = this.barMode, st = this.style || { shape: 'notch', corner: 22, expandedCorner: 34 };
      const sz = this.mode === 'expanded' ? EXPANDED : this.compactSize(this.mode === 'compact' ? this.event : null);
      const isl = st.shape === 'island', ear = isl ? 0 : (this.mode === 'expanded' ? 16 : (bm ? 8 : 11));
      const rb = this.mode === 'expanded' ? st.expandedCorner : Math.min(st.corner, sz.h / 2);
      const o = this.n.style;
      o.setProperty('--w', sz.w + 'px'); o.setProperty('--h', sz.h + 'px'); o.setProperty('--rb', rb + 'px'); o.setProperty('--ear', ear + 'px');
      o.setProperty('--fs', (bm ? 11.5 : 13) + 'px'); o.setProperty('--fs2', (bm ? 12.5 : 14) + 'px'); o.setProperty('--is', (bm ? 12.5 : 15) + 'px');
      o.setProperty('--art', (bm ? 16 : 24) + 'px'); o.setProperty('--rs', (bm ? 13 : 18) + 'px'); o.setProperty('--pad', (bm ? 9 : 12) + 'px'); o.setProperty('--eqs', bm ? '.62' : '1');
    }

    // ---- state
    update(p) {
      Object.assign(this.s, p);
      if (this.mode === 'compact') this.renderCompact();
      if (this.mode === 'expanded') this.renderPane();
    }
    setMode(m) {
      this.mode = m; this.n.dataset.mode = m; this.applySizes();
      // gone = empty: no hidden equalizer or pulsing picture keeps drawing (that made the whole Mac's window drawing work all the time)
      if (m === 'hidden') { this.host.innerHTML = ''; this._paneSig = null; this.compact.innerHTML = ''; this._compactKey = null; }
      if (this.opts.onMode) this.opts.onMode(m);
    }
    phase(p) { this.liquid.dataset.phase = ''; void this.liquid.offsetWidth; this.liquid.dataset.phase = p; }

    // ---- showing and hiding (liquid: it drips out of the top edge and drains back into it)
    showEvent(ev, hold = false) {
      clearTimeout(this._t1); clearTimeout(this._t2);
      if (this.mode === 'expanded') return;
      this.event = ev; this.n.removeAttribute('data-closing');
      const wasHidden = this.mode === 'hidden';
      this.setMode('compact'); this.renderCompact();
      if (wasHidden) this.phase('in'); else this.liquid.dataset.phase = '';
    }
    pullIn(done) {                       // shrink to a small pill first (like de-expanding), then drain away
      clearTimeout(this._t1); clearTimeout(this._t2);
      if (this.mode === 'hidden') return done && done();
      this.n.dataset.closing = 'true'; this.setMode('closing'); this.event = null; this.compact.innerHTML = ''; this._compactKey = null;
      this._t1 = setTimeout(() => {
        this.phase('out');
        this._t2 = setTimeout(() => { this.n.removeAttribute('data-closing'); this.liquid.dataset.phase = ''; this.setMode('hidden'); if (done) done(); }, 440);
      }, 360 * (this.speed || 1));
    }
    expand(tab) {
      clearTimeout(this._t1); clearTimeout(this._t2);
      if (tab) this.s.tab = tab;
      this.n.removeAttribute('data-closing');
      const go = () => { this._paneSig = null; this.setMode('expanded'); this.renderTabs(); this.renderPane(); };
      if (this.mode === 'hidden') { this.event = null; this.compact.innerHTML = ''; this._compactKey = null; this.setMode('closing'); this.phase('seed'); this._t1 = setTimeout(go, 80); } else { this.liquid.dataset.phase = ''; go(); }
    }
    collapse(done) {
      if (this.mode !== 'expanded') return;
      this.n.dataset.closing = 'true'; this.setMode('closing'); this.compact.innerHTML = ''; this._compactKey = null;
      this.pullIn(done);
    }
    setTab(t) { if (this.s.tab === t) return; this.s.tab = t; this._paneSig = null; if (this.mode === 'expanded') { this.renderTabs(); this.renderPane(); } }

    // ---- small pill content
    renderCompact() {
      const s = this.s, ev = this.event; let h = '';
      const bm = this.barMode;
      if (ev === 'music') h = `<span class="art">${I.music}</span><span class="t">${esc((s.track && s.track.title) || 'Music')}</span><span class="sp"></span><span class="eq ${s.playing ? '' : 'still'}"><i></i><i></i><i></i><i></i></span>`;
      else if (ev === 'timerStarted') h = `<span class="ico">${I.timer}</span><span class="sp"></span><span class="num" data-timer>${clock(s.timer.shown)}</span>`;
      else if (ev === 'timerDone') h = `<span class="ico bell">${I.bell}</span><span class="t">Time's up</span><span class="sp"></span><span class="dot"></span>`;
      else if (ev === 'printProgress') { const p = s.printer ? s.printer.progress : 0; h = `<span class="ico">${I.printer}</span><span class="sp"></span>${this.ring(p / 100)}<span class="num">${Math.floor(p)}%</span>`; }
      else if (ev === 'printDone') h = `<span class="ico">${I.check}</span><span class="t">Print finished</span><span class="sp"></span>`;
      else if (ev === 'weather') { const w = s.weather; h = `<span class="ico" style="color:${w ? wColor(w.kind) : 'var(--dim)'}">${w ? wIcon(w.kind) : I.cloud}</span><span class="t dim">${esc(w ? w.words : 'Weather')}</span><span class="sp"></span><span class="num">${w ? Math.round(w.temp) + '°' : '--'}</span>`; }
      else if (ev === 'battery') { const b = s.battery || { percent: 0, pluggedIn: false }; const low = !b.pluggedIn && b.percent <= 20;
        h = `<span class="ico ${low ? 'red' : 'green'}">${b.pluggedIn ? I.bolt : I.battery}</span><span class="t">${low ? 'Low battery' : (b.pluggedIn ? 'Charging' : 'On battery')}</span><span class="sp"></span><span class="num">${b.percent}%</span>`; }
      const key = ev + '|' + h.replace(/<span class="num" data-timer>[^<]*</, '<span class="num" data-timer><');
      if (key !== this._compactKey) { this._compactKey = key; this.compact.innerHTML = h; this.applySizes(); }
      else this.tickTimer();
    }
    ring(f) { const c = 2 * Math.PI * 8; return `<svg class="ring" viewBox="0 0 20 20"><circle class="tr" cx="10" cy="10" r="8"/><circle class="fg" cx="10" cy="10" r="8" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.min(1, Math.max(0, f)))}"/></svg>`; }

    // ---- big panel
    renderTabs() {
      this.tabbar.innerHTML = TABS.map(([id, ic]) => `<button class="tab ${this.s.tab === id ? 'on' : ''}" data-tab="${id}">${I[ic]}</button>`).join('') + `<span class="sp"></span><button class="tab gear" data-act="settings">${I.gear}</button>`;
    }
    onClick(e) {
      const t = e.target.closest('[data-tab]'); if (t) { this.setTab(t.dataset.tab); return; }
      const a = e.target.closest('[data-act]'); if (!a) return;
      const act = a.dataset.act, A = this.a;
      if (act === 'settings' && A.openSettings) A.openSettings();
      else if (act === 'prev' || act === 'playpause' || act === 'next') { if (A.music) A.music(act); }
      else if (act === 'timer-preset' && A.timerStart) A.timerStart(Number(a.dataset.m));
      else if (act === 'timer-main' && A.timerMain) A.timerMain();
      else if (act === 'timer-reset' && A.timerReset) A.timerReset();
      else if (act === 'open-file' && A.openPath) A.openPath(a.dataset.path);
    }
    renderPane() {
      const s = this.s, tab = s.tab; let h = '';
      if (tab === 'music') {
        const t = s.track;
        h = `<div class="art-big ${s.playing ? '' : 'still'}">${I.music}</div><div class="meta">${t
          ? `<h3>${esc(t.title)}</h3><p>${esc(t.artist)}</p><div class="ctl"><button data-act="prev">${I.prev}</button><button class="big" data-act="playpause">${s.playing ? I.pause : I.play}</button><button data-act="next">${I.next}</button></div>`
          : `<h3>Nothing playing</h3><p>Play something in Music or Spotify</p>`}</div>`;
      } else if (tab === 'timer') {
        const tm = s.timer, c = 2 * Math.PI * 42, f = tm.total > 0 ? 1 - tm.fraction : 0;
        h = `<div class="tring"><svg viewBox="0 0 96 96"><circle class="tr" cx="48" cy="48" r="42"/><circle class="fg" cx="48" cy="48" r="42" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - f)}" data-ring/></svg><b data-timer>${clock(tm.shown)}</b></div>
          <div class="col"><div class="chips">${[1, 5, 10, 25].map((m, i) => `<button class="chip" style="animation-delay:${60 + i * 35}ms" data-act="timer-preset" data-m="${m}">${m}m</button>`).join('')}</div>
          <div class="chips" style="margin-top:8px"><button class="chip solid" data-act="timer-main">${tm.mode === 'running' ? 'Pause' : tm.mode === 'paused' ? 'Resume' : 'Stopwatch'}</button><button class="chip" data-act="timer-reset">Reset</button></div></div>`;
      } else if (tab === 'print') {
        if (!s.printerConfigured) h = `<div class="ico" style="font-size:26px;color:var(--dim)">${I.printer}</div><div class="meta"><h3>Add your printer</h3><p>Settings > Devices: its address and PrusaLink key</p></div>`;
        else if (s.printer) { const p = s.printer; h = `<div class="col"><div class="printrow"><span style="font-size:16px;font-weight:800">${p.isPrinting ? 'Printing' : esc(p.state.charAt(0) + p.state.slice(1).toLowerCase())}</span><b data-pct>${p.isPrinting ? Math.floor(p.progress) + '%' : ''}</b></div><div class="barwrap"><div class="bar" style="width:${p.isPrinting ? p.progress : 0}%"></div></div><p class="dim" data-left style="font-size:12px;font-weight:500;margin-top:8px">${p.isPrinting ? leftWords(p.secondsLeft) : 'Nothing is printing'}</p></div>`; }
        else h = `<div class="meta"><p>${esc(s.printerError || 'Looking for the printer...')}</p></div>`;
      } else if (tab === 'weather') {
        const w = s.weather;
        h = w ? `<div class="wbig" style="color:${wColor(w.kind)}">${wIcon(w.kind)}</div><div class="col"><div class="wtemp">${Math.round(w.temp)}°</div><p class="dim" style="font-weight:500">${esc(w.words)}</p></div><div class="wside"><div>H ${Math.round(w.high)}°  L ${Math.round(w.low)}°</div><div class="dim">Feels ${Math.round(w.feels)}°</div></div>`
          : `<div class="meta"><h3>No weather yet</h3></div>`;
      } else if (tab === 'shelf') {
        h = s.shelf.length
          ? `<div class="shelf">${s.shelf.map((f, i) => `<div class="file" style="animation-delay:${i * 35}ms" data-act="open-file" data-path="${esc(f.path)}" draggable="true"><img data-icon="${esc(f.path)}" alt=""><span>${esc(f.name)}</span></div>`).join('')}</div>`
          : `<div class="drop"><span class="ico">${I.drop}</span><div><b>Drop files here</b><span>Drag them out again later</span></div></div>`;
      }
      const sig = tab + '|' + this.paneSig(tab);
      if (sig === this._paneSig && this.host.firstChild) { this.patchPane(tab); return; }
      this._paneSig = sig;
      this.host.innerHTML = `<div class="pane">${h}</div>`;
      this.host.querySelectorAll('img[data-icon]').forEach((img) => this.loadIcon(img));
      this.host.querySelectorAll('.file').forEach((el) => el.addEventListener('dragstart', (e) => { e.preventDefault(); if (this.a.startDrag) this.a.startDrag(el.dataset.path); }));
    }
    /** What a pane shows, without the numbers that tick: if this is the same, nothing is rebuilt. */
    paneSig(tab) {
      const s = this.s;
      if (tab === 'music') return s.track ? [s.track.title, s.track.artist, s.playing].join('\u0001') : 'none';
      if (tab === 'timer') return s.timer.mode + (s.timer.total > 0 ? 'T' : 'S');
      if (tab === 'print') return [s.printerConfigured, s.printer ? s.printer.state + s.printer.isPrinting : 'x', s.printerError || ''].join('|');
      if (tab === 'weather') return s.weather ? [s.weather.temp, s.weather.code, s.weather.high, s.weather.low, s.weather.feels].join('|') : 'none';
      return s.shelf.map((f) => f.path).join('\u0001');
    }
    patchPane(tab) {
      if (tab === 'timer') this.tickTimer();
      if (tab === 'print' && this.s.printer) {
        const p = this.s.printer, bar = this.host.querySelector('.bar'), pct = this.host.querySelector('[data-pct]'), left = this.host.querySelector('[data-left]');
        if (bar) bar.style.width = (p.isPrinting ? p.progress : 0) + '%';
        if (pct) pct.textContent = p.isPrinting ? Math.floor(p.progress) + '%' : '';
        if (left) left.textContent = p.isPrinting ? leftWords(p.secondsLeft) : 'Nothing is printing';
      }
    }
    async loadIcon(img) {
      const p = img.dataset.icon; if (!this.a.fileIcon) return;
      if (!this.icons.has(p)) this.icons.set(p, await this.a.fileIcon(p));
      img.src = this.icons.get(p) || '';
    }
    tickTimer() {   // only the numbers and the ring change: nothing is rebuilt, so no animation restarts
      const tm = this.s.timer;
      this.root.querySelectorAll('[data-timer]').forEach((el) => { el.textContent = clock(tm.shown); });
      const r = this.root.querySelector('[data-ring]'); if (r) { const c = 2 * Math.PI * 42; r.style.strokeDashoffset = String(c * (1 - (tm.total > 0 ? 1 - tm.fraction : 0))); }
    }
  }
  window.Notch = Notch;
})();
