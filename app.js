/* Beat Sketch - tap a beat, get a MIDI clip. */
(function (global) {
  'use strict';

  var DSP = global.BeatDSP;

  var LANES = [
    { name: 'Kick', color: '#ff8f5e', midi: 36 },
    { name: 'Snare', color: '#6fb8ff', midi: 38 },
    { name: 'Hat', color: '#ffd166', midi: 42 },
    { name: 'Perc', color: '#b9a2ff', midi: 39 }
  ];
  var HINTS = { 1: 'One sound', 2: 'Kick and snare', 3: 'Kick, snare and hat', 4: 'Kick, snare, perc and hat' };
  var LANE_NAMES = { 1: ['Sound'], 2: ['Kick', 'Snare'], 3: ['Kick', 'Snare', 'Hat'], 4: ['Kick', 'Snare', 'Perc', 'Hat'] };
  var MAX_SECONDS = 30;

  var CSS = [
    '.bs{--bg:#0d0f12;--panel:#161a20;--panel2:#1d232b;--ink:#f3f5f8;--dim:#93a0b1;--line:#262d37;--accent:#ff8f5e;',
    'background:var(--bg);color:var(--ink);min-height:100vh;padding:18px 16px calc(28px + env(safe-area-inset-bottom));',
    'font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;box-sizing:border-box;-webkit-tap-highlight-color:transparent}',
    '.bs *{box-sizing:border-box}',
    '.bs-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin:0 0 10px}',
    '.bs-title{font-size:17px;font-weight:650;letter-spacing:-.2px}',
    '.bs-sub{color:var(--dim);font-size:13px;margin:6px 0 0}',
    '.bs-bpm{font-size:15px;color:var(--ink);font-variant-numeric:tabular-nums;background:var(--panel);border:1px solid var(--line);border-radius:999px;padding:6px 12px;white-space:nowrap}',
    '.bs-bpm span{color:var(--dim);font-size:11px;letter-spacing:.08em}',
    '.bs-card{background:var(--panel);border:1px solid var(--line);border-radius:18px;padding:18px}',
    '.bs-q{font-size:15px;color:var(--dim);margin:0 0 12px}',
    '.bs-chips{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px}',
    '.bs-chip{appearance:none;border:1px solid var(--line);background:var(--panel2);color:var(--ink);border-radius:14px;padding:16px 0;font-size:20px;font-weight:600;font-variant-numeric:tabular-nums}',
    '.bs-chip.on{background:var(--accent);border-color:var(--accent);color:#191207}',
    '.bs-hint{color:var(--dim);font-size:13px;margin:10px 2px 0;line-height:1.45}',
    '.bs-btn{appearance:none;border:1px solid var(--line);background:var(--panel2);color:var(--ink);border-radius:13px;padding:10px 14px;font-size:14px;font-weight:600;min-height:42px}'
    ,'.bs-compact{min-height:38px;font-size:13px;padding:8px 6px}',
    '.bs-btn:active{transform:scale(.985)}',
    '.bs-btn.on{background:var(--accent);border-color:var(--accent);color:#191207}',
    '.bs-big{display:block;width:100%;margin-top:14px;padding:18px;font-size:17px;background:var(--accent);border-color:var(--accent);color:#191207}',
    '.bs-ghost{display:block;width:100%;margin-top:10px;background:transparent;border:1px dashed var(--line);color:var(--dim);font-weight:500}',
    '.bs-foot{color:var(--dim);font-size:11.5px;margin:10px 4px 0;line-height:1.45}'
    ,'.bs-micline{color:#6b7889;font-size:11px;margin:14px 4px 0;line-height:1.4}',
    '.bs-rec-top{display:flex;align-items:center;gap:10px;font-size:16px;font-weight:600;margin-bottom:16px}',
    '.bs-dot{width:10px;height:10px;border-radius:50%;background:#ff4d4f;box-shadow:0 0 0 4px rgba(255,77,79,.16);animation:bs-pulse 1.1s infinite}',
    '@keyframes bs-pulse{50%{opacity:.35}}',
    '.bs-timer{margin-left:auto;font-variant-numeric:tabular-nums;color:var(--dim)}',
    '.bs-meter{height:56px;border-radius:14px;background:var(--panel);border:1px solid var(--line);overflow:hidden;display:flex;align-items:flex-end;padding:6px;gap:3px}',
    '.bs-meter i{flex:1;background:linear-gradient(to top,var(--accent),#ffd166);border-radius:3px;min-height:2px;transition:height .06s linear}',
    '.bs-count{display:flex;gap:8px;margin-top:14px}',
    '.bs-count i{flex:1;height:6px;border-radius:3px;background:var(--panel2)}',
    '.bs-count i.on{background:var(--accent)}',
    '.bs-num{font-size:64px;font-weight:700;text-align:center;padding:8px 0 2px;font-variant-numeric:tabular-nums}',
    '.bs-transport{display:grid;grid-template-columns:1fr .8fr 1fr 1fr;gap:6px;margin-bottom:10px}',
    '.bs-takewave{display:block;width:100%;height:50px}',
    '.bs-clipbox{position:absolute;top:6px;height:38px;border-radius:6px;border:1px solid;background:rgba(255,255,255,.07);padding:0;overflow:hidden;min-width:8px}',
    '.bs-clipbox:active{background:rgba(255,255,255,.16)}',
    '.bs-clipbox i{position:absolute;top:5px;bottom:5px;width:2px;margin-left:-1px;border-radius:1px;opacity:.95}',
    '.bs-note{position:absolute;bottom:16px;width:18px;height:52px;margin-left:-9px;border:none;border-radius:4px;padding:0}',
    '.bs-note.sel{outline:2px solid #fff;outline-offset:1px}',
    '.bs-note.free{opacity:.72;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.75)}',
    '.bs-editlane{background:var(--panel2)}',
    '.bs-row.bs-cliprow{height:auto}',
    '.bs-row.bs-cliprow .bs-lane{height:132px}',
    '.bs-clipgrid{overflow:visible}',
    '.bs-duprow{display:flex;align-items:center;gap:6px;margin:0 0 8px;flex-wrap:wrap}',
    '.bs-duprow .bs-mini{min-width:34px}',
    '.bs-mini:disabled{opacity:.45}',
    '.bs-mini.has{border-color:rgba(255,255,255,.45)}',
    '.bs-clipgrid .bs-ruler{padding-left:0;margin-bottom:4px}',
    '.bs-takelane{background:var(--panel2);opacity:.95}',
    '.bs-grid{position:relative;border:1px solid var(--line);border-radius:16px;background:var(--panel);padding:12px 10px 14px;overflow:hidden;margin:0 0 10px}',
    '.bs-ruler{display:flex;padding-left:96px;margin-bottom:6px;font-size:10px;color:var(--dim);font-variant-numeric:tabular-nums}',
    '.bs-ruler span{flex:0 0 auto}',
    '.bs-row{display:flex;align-items:center;gap:0;height:56px}',
    '.bs-tag{width:96px;flex:0 0 96px;font-size:12px;font-weight:600;color:var(--dim);line-height:1.15}',
    '.bs-tag b{display:block;color:var(--ink);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border-bottom:1px dotted rgba(255,255,255,.18)}',
    '.bs-name-input{width:92px;font:600 12px -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--panel2);border:1px solid var(--accent);border-radius:6px;padding:2px 4px;outline:none}',
    '.bs-tag.flash b{color:var(--accent)}',
    '.bs-lane{position:relative;flex:1;height:50px;border-radius:8px;background:var(--panel2);overflow:hidden}',
    '.bs-lane .bs-beats{position:absolute;inset:0}',
    '.bs-clip{position:absolute;top:8px;height:34px;border-radius:4px;width:9px;border:none;padding:0;min-width:3px;box-shadow:1px 0 0 0 var(--panel2)}',
    '.bs-clip.dim{opacity:.28}',
    '.bs-ph{position:absolute;top:34px;bottom:10px;width:2px;background:var(--accent);left:0;pointer-events:none;opacity:.55;border-radius:2px}',
    '.bs-ph.on{opacity:1}',
    '.bs-ph:after{content:"";position:absolute;top:-5px;left:-3px;width:8px;height:8px;border-radius:50%;background:var(--accent)}',
    '.bs-rowfoot{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:14px}',
    '.bs-chan{display:flex;align-items:center;gap:8px;margin-top:10px}',
    '.bs-chanmain{flex:1;text-align:left;appearance:none;border:1px solid var(--line);background:var(--panel2);color:var(--ink);border-radius:13px;padding:10px 12px}',
    '.bs-chankind{font-size:11px;text-transform:uppercase;letter-spacing:.08em;opacity:.55}',
    '.bs-chantitle{font-size:15px;font-weight:700;margin:2px 0}',
    '.bs-roll{margin-top:10px;overflow-x:auto;border-radius:12px;background:#0a0c10;border:1px solid var(--line)}',
    '.bs-rollcv{display:block;width:100%;touch-action:none}',
    '.bs-hide{display:none}',
    '.bs-kit{display:flex;gap:3px;align-items:center;margin-top:2px;flex-wrap:nowrap}',
    '.bs-mini{appearance:none;border:1px solid var(--line);background:var(--panel2);color:var(--dim);border-radius:6px;font-size:9.5px;padding:2px 3px;font-weight:600;min-width:16px;line-height:1.3}',
    '.bs-mini.on{background:#2a323d;color:var(--ink);border-color:#3a4452}',
    '.bs-err{background:#2a1a1a;border:1px solid #5a2b2b;color:#ffd9d9;border-radius:14px;padding:14px;font-size:13.5px;line-height:1.5;margin-top:14px}',
    '.bs-err b{color:#fff}',
    '.bs-loading{color:var(--dim);font-size:14px;text-align:center;padding:26px 0}',
    '.bs-sens{display:flex;align-items:center;gap:6px;margin:14px 0 0;flex-wrap:wrap}',
    '.bs-tools{display:flex;align-items:center;gap:6px;margin:0 0 10px;flex-wrap:wrap}',
    '.bs-quant{padding:8px 12px;min-height:34px;font-size:13px;margin-left:auto}',
    '.bs-pos{margin-left:auto;margin-right:8px;font-size:12px;color:var(--ink);font-variant-numeric:tabular-nums;background:var(--panel2);border:1px solid var(--line);border-radius:8px;padding:4px 8px}',
    '.bs-takebtn{font-size:11px;padding:12px 3px;line-height:1.1;white-space:nowrap}',
    '.bs-metro{display:flex;align-items:center;gap:8px;margin:12px 0 0}',
    '.bs-metrobtn{flex:1;min-height:40px;font-size:13.5px;padding:8px 10px}',
    '.bs-bpmstep{display:flex;align-items:center;gap:6px}',
    '.bs-bpmval{font-size:12px;color:var(--dim);font-variant-numeric:tabular-nums;min-width:52px;text-align:center}',
    '.bs-clip.sel{outline:2px solid #fff;outline-offset:1px;box-shadow:0 0 0 3px rgba(255,255,255,.25)}',
    '.bs-senslabel{font-size:11.5px;color:var(--dim);margin-right:2px}'
  ].join('\n');

  function injectCss() {
    if (document.getElementById('bs-style')) return;
    var s = document.createElement('style');
    s.id = 'bs-style';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  function h(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function fmt(s) { var m = Math.floor(s / 60); return m + ':' + String(Math.floor(s % 60)).padStart(2, '0'); }

  function App(root) {
    injectCss();
    this.root = root;
    this.k = 3;
    this.gridDiv = 16;
    this.clipDiv = 16;
    this.phase = 0;
    this.openClip = null;
    this.curClip = null;
    this.metro = false;
    this.metroBpm = 100;
    this.selected = null;
    this.screen = 'setup';
    this.ctx = null;
    this.noise = null;
    this.stream = null;
    this.proc = null;
    this.srcNode = null;
    this.rec = { active: false, chunks: [], started: 0, timer: 0, counting: false };
    this.take = null;
    this.variants = [0, 0, 0, 0];
    this.project = null;
    this.chan = -1;
    this.chanAudio = {};
    this.newType = 'beat';
    this.melody = null;
    this.mpb = { active: false, offset: 0, startAt: 0, ptr: 0, timer: 0, raf: 0 };
    this.instrument = 'piano';
    this.selNote = null;
    this.includeAudio = true;
    this.mutes = [false, false, false, false];
    this.pb = { active: false, offset: 0, startAt: 0, ptr: 0, raf: 0, timer: 0 };
    this.root.classList.add('bs');
    this.render();
  }

  App.prototype.audio = function () {
    if (!this.ctx) {
      var AC = global.AudioContext || global.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  };

  /* ---------------- screens ---------------- */

  App.prototype.redraw = function () {
    if (this.screen === 'result') this.drawGrid();
    else if (this.screen === 'clip') this.drawClip();
  };

  App.prototype.render = function () {
    this.root.innerHTML = '';
    if (this.screen === 'setup') this.root.appendChild(this.setupView());
    else if (this.screen === 'record') this.root.appendChild(this.recordView());
    else if (this.screen === 'result') this.root.appendChild(this.resultView());
    else if (this.screen === 'clip') this.root.appendChild(this.clipView());
    else if (this.screen === 'loading') this.root.appendChild(this.loadingView());
    else if (this.screen === 'project') this.root.appendChild(this.projectView());
    else if (this.screen === 'melody') this.root.appendChild(this.melodyView());
    var self = this;
    if (this.screen === 'result') setTimeout(function () { self.drawGrid(); }, 0);
    if (this.screen === 'clip') setTimeout(function () { self.drawClip(); }, 0);
    if (this.screen === 'melody') setTimeout(function () { self.attachRollDrag(); self.drawRoll(); }, 0);
  };

  App.prototype.head = function (right) {
    var head = h('div', 'bs-head');
    head.appendChild(h('div', 'bs-title', 'Beat Sketch'));
    if (right) head.appendChild(right);
    return head;
  };

  App.prototype.setupView = function () {
    var self = this;
    var wrap = h('div');

    var card = h('div', 'bs-card');

    var typeRow = h('div', 'bs-chips');
    ['beat', 'melody'].forEach(function (t) {
      var b = h('button', 'bs-chip' + (self.newType === t ? ' on' : ''), t === 'beat' ? 'Beat' : 'Melody');
      b.type = 'button';
      b.setAttribute('aria-pressed', self.newType === t ? 'true' : 'false');
      b.onclick = function () { self.newType = t; self.render(); };
      typeRow.appendChild(b);
    });
    card.appendChild(typeRow);

    var chips = h('div', 'bs-chips' + (this.newType === 'melody' ? ' bs-hide' : ''));
    [1, 2, 3, 4].forEach(function (n) {
      var b = h('button', 'bs-chip' + (self.k === n ? ' on' : ''), String(n));
      b.type = 'button';
      b.setAttribute('aria-pressed', self.k === n ? 'true' : 'false');
      b.onclick = function () { self.k = n; self.render(); };
      chips.appendChild(b);
    });
    card.appendChild(chips);
    card.appendChild(h('p', 'bs-hint', this.newType === 'melody'
      ? 'Hum, sing or play one note at a time. The app turns it into notes you can edit.'
      : HINTS[this.k]));

    var metroRow = h('div', 'bs-metro');
    var metroBtn = h('button', 'bs-btn bs-metrobtn' + (self.metro ? ' on' : ''), self.metro ? 'Click on' : 'Click off');
    metroBtn.type = 'button';
    metroBtn.setAttribute('aria-pressed', self.metro ? 'true' : 'false');
    metroBtn.onclick = function () { self.metro = !self.metro; self.render(); };
    var bpmWrap = h('div', 'bs-bpmstep');
    var minus = h('button', 'bs-mini', '\u2212');
    var plus = h('button', 'bs-mini', '+');
    minus.type = plus.type = 'button';
    this.metroLabel = h('span', 'bs-bpmval', String(self.metroBpm) + ' BPM');
    minus.onclick = function () { self.metroBpm = Math.max(40, self.metroBpm - 2); self.render(); };
    plus.onclick = function () { self.metroBpm = Math.min(200, self.metroBpm + 2); self.render(); };
    bpmWrap.appendChild(minus); bpmWrap.appendChild(this.metroLabel); bpmWrap.appendChild(plus);
    metroRow.appendChild(metroBtn);
    metroRow.appendChild(bpmWrap);
    card.appendChild(metroRow);
    var rec = h('button', 'bs-btn bs-big', 'Record');
    rec.type = 'button';
    rec.onclick = function () { self.openRecorder(); };
    card.appendChild(rec);
    if (this.newType !== 'melody') {
      var demo = h('button', 'bs-btn bs-ghost', 'Demo');
      demo.type = 'button';
      demo.onclick = function () { self.runDemo(); };
      card.appendChild(demo);
    }
    wrap.appendChild(card);

    var p = this.ensureProject();
    if (p.channels.length) {
      var row = h('div', 'bs-rowfoot');
      var chans = h('button', 'bs-btn bs-compact', 'Channels (' + p.channels.length + ')');
      chans.type = 'button';
      chans.onclick = function () { self.openProject(); };
      row.appendChild(chans);
      var open2 = h('button', 'bs-btn bs-compact', 'Open project');
      open2.type = 'button';
      open2.onclick = function () { self.pickProject(); };
      row.appendChild(open2);
      wrap.appendChild(row);
    }
    return wrap;
  };

  App.prototype.recordView = function () {
    var self = this;
    var wrap = h('div');
    var top = h('div', 'bs-rec-top');
    var dot = h('span', 'bs-dot');
    top.appendChild(dot);
    top.appendChild(h('span', null, this.rec.counting ? 'Count in' : 'Recording'));
    this.timerEl = h('span', 'bs-timer', '0:00');
    top.appendChild(this.timerEl);
    wrap.appendChild(top);

    this.numEl = h('div', 'bs-num', this.rec.counting ? '4' : '');
    wrap.appendChild(this.numEl);

    this.meterEl = h('div', 'bs-meter');
    for (var i = 0; i < 22; i++) this.meterEl.appendChild(h('i'));
    wrap.appendChild(this.meterEl);

    var count = h('div', 'bs-count');
    for (var j = 0; j < 4; j++) count.appendChild(h('i'));
    this.countEl = count;
    wrap.appendChild(count);

    this.hitsEl = h('p', 'bs-hint', 'Listening…');
    wrap.appendChild(this.hitsEl);

    var stop = h('button', 'bs-btn bs-big', this.rec.counting ? 'Cancel' : 'Stop');
    stop.type = 'button';
    stop.onclick = function () { self.stopRecording(); };
    wrap.appendChild(stop);
    return wrap;
  };

  /* ---------------- result: arrangement ---------------- */

  App.prototype.layout = function () {
    var el = this.gridEl && this.gridEl.querySelector('.bs-lane');
    var w = el ? el.clientWidth : 0;
    if (!w) w = 280;
    var dur = this.take.duration;
    return { width: w, dur: dur, pps: w / dur };
  };

  App.prototype.barLen = function () {
    return this.take ? this.take.beat * 4 : 2;
  };

  /* which bar each hit falls in: clips are one bar long and live inside a lane */
  App.prototype.buildClips = function () {
    var t = this.take, bar = this.barLen(), ph = this.phase || 0;
    var map = {}, out = [], k;
    for (var i = 0; i < t.hits.length; i++) {
      var h = t.hits[i];
      var b = Math.floor((h.t - ph) / bar);
      if (b < 0) b = 0;
      var key = h.lane + ':' + b;
      if (!map[key]) map[key] = { lane: h.lane, bar: b, start: Math.max(0, ph + b * bar), hits: [] };
      map[key].hits.push(h);
    }
    for (k in map) {
      var c = map[k];
      c.end = Math.min(t.duration, c.start + bar);
      c.len = Math.max(0.05, c.end - c.start);
      out.push(c);
    }
    out.sort(function (a, b) { return a.start - b.start; });
    return out;
  };

  App.prototype.resultView = function () {
    var self = this;
    var t = this.take;
    var wrap = h('div');

    var head = h('div', 'bs-head');
    var bars = Math.round(t.duration / this.barLen());
    head.appendChild(h('div', 'bs-sub', bars + (bars === 1 ? ' bar' : ' bars') + ' · ' + t.hits.length + ' hits'));
    var bpm = h('div', 'bs-bpm');
    bpm.appendChild(document.createTextNode(String(t.bpm) + ' '));
    bpm.appendChild(h('span', null, 'BPM'));
    head.appendChild(bpm);
    var chans = h('button', 'bs-mini', 'Channels');
    chans.type = 'button';
    chans.onclick = function () { self.openProject(); };
    head.appendChild(chans);
    wrap.appendChild(head);

    var tr = h('div', 'bs-transport');
    this.playBtn = h('button', 'bs-btn bs-compact', '▶');
    this.playBtn.type = 'button';
    this.playBtn.onclick = function () { self.togglePlay(); };
    var rew = h('button', 'bs-btn bs-compact', '⟲');
    rew.type = 'button';
    rew.onclick = function () { self.stopPlay(); };
    this.loopBtn = h('button', 'bs-btn bs-compact on', 'Loop');
    this.loopBtn.type = 'button';
    this.loopBtn.onclick = function () { self.loop = !self.loop; this.classList.toggle('on', self.loop); };
    var midi = h('button', 'bs-btn bs-compact', 'MIDI');
    midi.type = 'button';
    midi.onclick = function () { self.exportMidi(); };
    tr.appendChild(this.playBtn); tr.appendChild(rew); tr.appendChild(this.loopBtn); tr.appendChild(midi);
    wrap.appendChild(tr);

    var tools = h('div', 'bs-tools');
    var divs = [4, 8, 16, 32];
    for (var di = 0; di < divs.length; di++) {
      (function (d) {
        var b = h('button', 'bs-mini' + (self.gridDiv === d ? ' on' : ''), '1/' + d);
        b.type = 'button';
        b.onclick = function () { self.gridDiv = d; self.render(); };
        tools.appendChild(b);
      })(divs[di]);
    }
    this.posEl = h('span', 'bs-pos', (this.pb.active ? this.currentPos() : this.pb.offset || 0).toFixed(2) + ' s');
    tools.appendChild(this.posEl);
    wrap.appendChild(tools);

    var grid = h('div', 'bs-grid');
    var ruler = h('div', 'bs-ruler');
    this.rulerEl = ruler;
    grid.appendChild(ruler);
    this.rowsEl = h('div');
    grid.appendChild(this.rowsEl);
    this.phEl = h('div', 'bs-ph');
    grid.appendChild(this.phEl);
    wrap.appendChild(grid);
    this.gridEl = grid;

    var sensRow = h('div', 'bs-sens');
    var self2 = this;
    var less = h('button', 'bs-mini' + (this.sens >= 1.8 ? ' on' : ''), 'fewer hits');
    var norm = h('button', 'bs-mini' + (!this.sens || (this.sens > 1.2 && this.sens < 1.8) || this.sens === 1.2 ? ' on' : ''), 'normal');
    var more = h('button', 'bs-mini' + (this.sens && this.sens <= 0.9 ? ' on' : ''), 'more hits');
    less.type = norm.type = more.type = 'button';
    var rerun = function (v) {
      self2.sens = v;
      self2.stopPlay();
      self2.screen = 'loading';
      self2.render();
      setTimeout(function () { self2.finishAnalysis(self2.samples, self2.sampleRate); }, 40);
    };
    less.onclick = function () { rerun(1.8); };
    norm.onclick = function () { rerun(1.2); };
    more.onclick = function () { rerun(0.8); };
    sensRow.appendChild(less); sensRow.appendChild(norm); sensRow.appendChild(more);
    wrap.appendChild(sensRow);

    var audioRow = h('div', 'bs-sens');
    var includeAudio = true;
    var audioChip = h('button', 'bs-mini on', 'audio in file');
    audioChip.type = 'button';
    audioChip.onclick = function () {
      includeAudio = !includeAudio;
      audioChip.classList.toggle('on', includeAudio);
      audioChip.textContent = includeAudio ? 'audio in file' : 'no audio in file';
    };
    audioRow.appendChild(audioChip);
    wrap.appendChild(audioRow);

    var save = h('div', 'bs-rowfoot');
    var saveProj = h('button', 'bs-btn bs-compact', 'Save project');
    saveProj.type = 'button';
    saveProj.onclick = function () { self.exportProject(includeAudio); };
    var openProj = h('button', 'bs-btn bs-compact', 'Open project');
    openProj.type = 'button';
    var picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.style.display = 'none';
    picker.onchange = function () {
      var f = picker.files && picker.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { self.importProject(String(rd.result), f.name); };
      rd.onerror = function () { self.toast('Could not read that file.'); };
      rd.readAsText(f);
      picker.value = '';
    };
    openProj.onclick = function () { picker.click(); };
    save.appendChild(saveProj); save.appendChild(openProj);
    save.appendChild(picker);
    wrap.appendChild(save);

    var foot = h('div', 'bs-rowfoot');
    var again = h('button', 'bs-btn bs-compact', 'Re-record');
    again.type = 'button';
    again.onclick = function () { self.stopPlay(); self.openRecorder(); };
    var setup = h('button', 'bs-btn bs-compact', 'Sounds');
    setup.type = 'button';
    setup.onclick = function () { self.stopPlay(); self.screen = 'setup'; self.render(); };
    foot.appendChild(again); foot.appendChild(setup);
    wrap.appendChild(foot);

    return wrap;
  };

  App.prototype.drawGrid = function () {
    if (!this.take) return;
    var self = this, t = this.take;
    var bar = this.barLen();
    var ph = this.phase || 0;

    this.rowsEl.innerHTML = '';

    /* the take itself */
    var takeRow = h('div', 'bs-row bs-takerow');
    var takeTag = h('div', 'bs-tag');
    takeTag.appendChild(h('b', null, 'Take'));
    var takeKit = h('div', 'bs-kit');
    var tm = h('button', 'bs-mini' + (this.takeMute ? ' on' : ''), 'M');
    tm.type = 'button';
    tm.onclick = function () { self.takeMute = !self.takeMute; self.render(); };
    takeKit.appendChild(tm);
    takeTag.appendChild(takeKit);
    takeRow.appendChild(takeTag);
    var takeLane = h('div', 'bs-lane bs-takelane');
    this.takeCanvas = h('canvas', 'bs-takewave');
    takeLane.appendChild(this.takeCanvas);
    takeRow.appendChild(takeLane);
    this.rowsEl.appendChild(takeRow);

    var laneCount = [];
    for (var lc = 0; lc < t.lanes; lc++) laneCount.push(0);
    for (var hi = 0; hi < t.hits.length; hi++) laneCount[t.hits[hi].lane] = (laneCount[t.hits[hi].lane] || 0) + 1;

    for (var i = 0; i < t.lanes; i++) {
      if (!laneCount[i]) continue;
      var row = h('div', 'bs-row');
      var tag = h('div', 'bs-tag');
      var nameEl = h('b', null, (t.names && t.names[i]) || LANES[i].name);
      nameEl.setAttribute('role', 'button');
      nameEl.onclick = (function (lane, el, tagEl) {
        return function (ev) { ev.stopPropagation(); self.startRename(lane, el, tagEl); };
      })(i, nameEl, tag);
      tag.appendChild(nameEl);
      var kit = h('div', 'bs-kit');
      (function (lane) {
        var a = h('button', 'bs-mini' + (self.variants[lane] === 0 ? ' on' : ''), 'A');
        var b = h('button', 'bs-mini' + (self.variants[lane] === 1 ? ' on' : ''), 'B');
        a.type = 'button'; b.type = 'button';
        a.onclick = function () { self.variants[lane] = 0; self.preview(lane); self.render(); };
        b.onclick = function () { self.variants[lane] = 1; self.preview(lane); self.render(); };
        if (lane < t.lanes - 1) {
          var sw = h('button', 'bs-mini', '\u21c5');
          sw.type = 'button';
          sw.onclick = function () { self.swapLanes(lane, lane + 1); };
          kit.appendChild(sw);
        }
        var q = h('button', 'bs-mini', 'Q');
        q.type = 'button';
        q.setAttribute('aria-label', 'quantize this lane');
        q.onclick = function () { self.quantizeLane(lane); };
        var m = h('button', 'bs-mini' + (self.mutes[lane] ? ' on' : ''), 'M');
        m.type = 'button';
        m.onclick = function () { self.mutes[lane] = !self.mutes[lane]; self.render(); };
        kit.appendChild(a); kit.appendChild(b); kit.appendChild(q); kit.appendChild(m);
      })(i);
      tag.appendChild(kit);
      row.appendChild(tag);
      var laneEl = h('div', 'bs-lane');
      laneEl.dataset.lane = String(i);
      row.appendChild(laneEl);
      this.rowsEl.appendChild(row);
    }

    /* the lane width is only known once the rows are in the document */
    var L = this.layout();

    /* ruler: one number per beat, starting at the detected downbeat */
    this.rulerEl.innerHTML = '';
    var beatPx = L.pps * t.beat;
    var beats = Math.max(1, Math.ceil((t.duration - ph) / t.beat) + 1);
    for (var b2 = 0; b2 < beats; b2++) {
      var s2 = h('span', null, String((b2 % 4) + 1));
      s2.style.width = beatPx + 'px';
      if (b2 % 4 === 0) s2.style.color = 'var(--ink)';
      this.rulerEl.appendChild(s2);
    }

    var stepPx = L.pps * this.gridStep();
    var phPx = ph * L.pps;
    var lanes = this.rowsEl.querySelectorAll('.bs-lane');
    for (var li = 0; li < lanes.length; li++) {
      lanes[li].style.backgroundImage =
        'repeating-linear-gradient(to right, rgba(255,255,255,.2) 0 1px, transparent 1px ' + (beatPx * 4) + 'px),' +
        'repeating-linear-gradient(to right, rgba(255,255,255,.085) 0 1px, transparent 1px ' + beatPx + 'px),' +
        'repeating-linear-gradient(to right, rgba(255,255,255,.035) 0 1px, transparent 1px ' + stepPx + 'px)';
      lanes[li].style.backgroundPosition = phPx + 'px 0, ' + phPx + 'px 0, ' + phPx + 'px 0';
    }

    /* clips: one per lane per bar, with the notes drawn inside */
    var clips = this.buildClips();
    for (var ci = 0; ci < clips.length; ci++) {
      (function (clip) {
        var laneEl = self.rowsEl.querySelector('.bs-lane[data-lane="' + clip.lane + '"]');
        if (!laneEl) return;
        var box = h('button', 'bs-clipbox');
        box.type = 'button';
        box.style.left = (clip.start * L.pps) + 'px';
        box.style.width = Math.max(10, clip.len * L.pps - 2) + 'px';
        box.style.borderColor = LANES[clip.lane].color;
        box.setAttribute('aria-label', ((t.names && t.names[clip.lane]) || LANES[clip.lane].name) + ', bar ' + (clip.bar + 1) + ', ' + clip.hits.length + ' notes');
        for (var k = 0; k < clip.hits.length; k++) {
          var mark = h('i');
          mark.style.left = Math.max(0, (clip.hits[k].t - clip.start) * L.pps) + 'px';
          mark.style.background = LANES[clip.lane].color;
          box.appendChild(mark);
        }
        box.onclick = function () { self.openClipAt(clip.lane, clip.bar); };
        laneEl.appendChild(box);
      })(clips[ci]);
    }

    this.drawTakeLane();
    if (this.scrubEl !== this.gridEl) { this.attachScrub(this.gridEl); this.scrubEl = this.gridEl; }
    this.updatePlayhead();
  };

  /* ---------------- result: one clip, note level ---------------- */

  App.prototype.openClipAt = function (lane, bar) {
    this.openClip = { lane: lane, bar: bar };
    this.selected = null;
    this.screen = 'clip';
    this.render();
  };

  App.prototype.clipView = function () {
    var self = this, t = this.take;
    var wrap = h('div');
    var clips = this.buildClips();
    var clip = null;
    for (var i = 0; i < clips.length; i++) {
      if (clips[i].lane === this.openClip.lane && clips[i].bar === this.openClip.bar) clip = clips[i];
    }
    if (!clip) { this.screen = 'result'; return this.resultView(); }
    this.curClip = clip;

    var head = h('div', 'bs-head');
    var back = h('button', 'bs-btn bs-compact', '\u2039');
    back.type = 'button';
    back.onclick = function () { self.screen = 'result'; self.selected = null; self.render(); };
    head.appendChild(back);
    var name = (t.names && t.names[clip.lane]) || LANES[clip.lane].name;
    head.appendChild(h('div', 'bs-sub', name + ' · bar ' + (clip.bar + 1) + ' · ' + clip.hits.length));
    var bpm = h('div', 'bs-bpm');
    bpm.appendChild(document.createTextNode(String(t.bpm) + ' '));
    bpm.appendChild(h('span', null, 'BPM'));
    head.appendChild(bpm);
    wrap.appendChild(head);

    var tr = h('div', 'bs-transport');
    this.playBtn = h('button', 'bs-btn bs-compact', '▶');
    this.playBtn.type = 'button';
    this.playBtn.onclick = function () { self.togglePlay(); };
    var rew = h('button', 'bs-btn bs-compact', '⟲');
    rew.type = 'button';
    rew.onclick = function () { self.stopPlay(); };
    this.loopBtn = h('button', 'bs-btn bs-compact' + (this.loop ? ' on' : ''), 'Loop');
    this.loopBtn.type = 'button';
    this.loopBtn.onclick = function () { self.loop = !self.loop; this.classList.toggle('on', self.loop); };
    var midi = h('button', 'bs-btn bs-compact', 'MIDI');
    midi.type = 'button';
    midi.onclick = function () { self.exportMidi(); };
    tr.appendChild(this.playBtn); tr.appendChild(rew); tr.appendChild(this.loopBtn); tr.appendChild(midi);
    wrap.appendChild(tr);

    var tools = h('div', 'bs-tools');
    var divs = [4, 8, 16, 32];
    for (var di = 0; di < divs.length; di++) {
      (function (d) {
        var b = h('button', 'bs-mini' + (self.clipDiv === d ? ' on' : ''), '1/' + d);
        b.type = 'button';
        b.onclick = function () { self.clipDiv = d; self.drawClip(); };
        tools.appendChild(b);
      })(divs[di]);
    }
    this.posEl = h('span', 'bs-pos', '0.00 s');
    tools.appendChild(this.posEl);
    var quant = h('button', 'bs-btn bs-quant', 'Quantize');
    quant.type = 'button';
    quant.onclick = function () { self.quantizeClip(); };
    tools.appendChild(quant);
    var copy = h('button', 'bs-mini' + (this.dupOpen ? ' on' : ''), 'Copy');
    copy.type = 'button';
    copy.onclick = function () { self.dupOpen = !self.dupOpen; self.render(); };
    tools.appendChild(copy);
    if (this.selected) {
      var del = h('button', 'bs-mini', 'Delete');
      del.type = 'button';
      del.onclick = function () {
        var idx = t.hits.indexOf(self.selected);
        if (idx >= 0) t.hits.splice(idx, 1);
        self.selected = null;
        self.screen = 'result';
        self.render();
      };
      tools.appendChild(del);
      var mv = h('button', 'bs-mini', 'Lane \u21c4');
      mv.type = 'button';
      mv.onclick = function () {
        self.selected.lane = (self.selected.lane + 1) % t.lanes;
        self.selected = null;
        self.screen = 'result';
        self.render();
      };
      tools.appendChild(mv);
    }
    wrap.appendChild(tools);

    if (this.dupOpen) {
      var bars = Math.max(1, Math.ceil((t.duration - (this.phase || 0)) / this.barLen()));
      var dup = h('div', 'bs-duprow');
      var lab = h('span', 'bs-pos', 'copy to');
      dup.appendChild(lab);
      for (var bi2 = 0; bi2 < bars; bi2++) {
        (function (b3) {
          var hasNotes = false;
          for (var hi2 = 0; hi2 < t.hits.length; hi2++) {
            if (t.hits[hi2].lane === clip.lane && self.barOf(t.hits[hi2].t) === b3) { hasNotes = true; break; }
          }
          var bb = h('button', 'bs-mini' + (b3 === clip.bar ? ' on' : '') + (hasNotes && b3 !== clip.bar ? ' has' : ''), String(b3 + 1));
          bb.type = 'button';
          bb.disabled = b3 === clip.bar;
          bb.onclick = function () { self.duplicateClip(b3); };
          dup.appendChild(bb);
        })(bi2);
      }
      var all = h('button', 'bs-mini', 'All');
      all.type = 'button';
      all.onclick = function () { self.duplicateEverywhere(); };
      dup.appendChild(all);
      wrap.appendChild(dup);
    }

    var grid = h('div', 'bs-grid bs-clipgrid');
    this.rulerEl = h('div', 'bs-ruler');
    grid.appendChild(this.rulerEl);
    this.rowsEl = h('div');
    grid.appendChild(this.rowsEl);
    this.phEl = h('div', 'bs-ph');
    this.phEl.style.top = '24px';
    this.phEl.style.bottom = '8px';
    grid.appendChild(this.phEl);
    wrap.appendChild(grid);
    this.gridEl = grid;
    this.clipEl = grid;

    this.drawClip();
    if (this.scrubEl !== this.gridEl) { this.attachScrub(this.gridEl); this.scrubEl = this.gridEl; }
    return wrap;
  };

  App.prototype.clipStep = function () {
    var t = this.take;
    return (this.barLen()) / (this.clipDiv || 16);
  };

  App.prototype.drawClip = function () {
    var self = this, t = this.take, clip = this.curClip;
    if (!clip || !this.rowsEl) return;
    this.rowsEl.innerHTML = '';
    var laneW = this.clipEl ? this.clipEl.clientWidth - 20 : 300;
    if (laneW <= 0) laneW = 300;
    var pps = laneW / clip.len;

    var row = h('div', 'bs-row bs-cliprow');
    var laneEl = h('div', 'bs-lane bs-editlane');
    row.appendChild(laneEl);
    this.rowsEl.appendChild(row);

    var step = this.clipStep();
    if (this.rulerEl) {
      this.rulerEl.innerHTML = '';
      var beatsInClip = Math.max(1, Math.round(clip.len / t.beat));
      for (var bi = 0; bi < beatsInClip; bi++) {
        var sp = h('span', null, String((bi % 4) + 1));
        sp.style.width = (pps * t.beat) + 'px';
        if (bi % 4 === 0) sp.style.color = 'var(--ink)';
        this.rulerEl.appendChild(sp);
      }
    }
    laneEl.style.backgroundImage =
      'repeating-linear-gradient(to right, rgba(255,255,255,.22) 0 1px, transparent 1px ' + (pps * this.barLen() / 4) + 'px),' +
      'repeating-linear-gradient(to right, rgba(255,255,255,.09) 0 1px, transparent 1px ' + (pps * step) + 'px)';

    for (var i = 0; i < clip.hits.length; i++) {
      (function (hit) {
        var note = h('button', 'bs-note');
        note.type = 'button';
        note.style.left = ((hit.t - clip.start) * pps) + 'px';
        note.style.background = LANES[hit.lane].color;
        note.style.height = Math.round(30 + 44 * Math.min(1, hit.strength || 0.5)) + 'px';
        if (hit === self.selected) note.classList.add('sel');
        if (hit.free) note.classList.add('free');
        note.setAttribute('aria-label', 'note at ' + hit.t.toFixed(2) + 's');
        var drag = null;
        var st = self.clipStep();
        /* snap by default: inside the magnet zone the note locks to the nearest
           line; clearly between two lines it stays where he put it */
        var tol = Math.min(Math.max(st * 0.32, 8 / pps), st * 0.35);
        function place (raw, free) {
          var t = Math.max(clip.start, Math.min(clip.end - 0.01, raw));
          var nearest = clip.start + Math.round((t - clip.start) / st) * st;
          nearest = Math.max(clip.start, Math.min(clip.end - 0.01, nearest));
          var snapped = !free && Math.abs(t - nearest) <= tol;
          hit.t = snapped ? nearest : t;
          hit.free = !snapped;
          note.classList.toggle('free', !snapped);
          note.style.left = ((hit.t - clip.start) * pps) + 'px';
        }
        note.addEventListener('pointerdown', function (ev) {
          ev.stopPropagation();
          ev.preventDefault();
          drag = { x: ev.clientX, t0: hit.t, moved: false, free: !!ev.altKey };
          self.selected = hit;
          try { note.setPointerCapture(ev.pointerId); } catch (e) {}
        });
        note.addEventListener('pointermove', function (ev) {
          if (!drag) return;
          var dx = ev.clientX - drag.x;
          if (Math.abs(dx) > 3) drag.moved = true;
          if (!drag.moved) return;
          place(drag.t0 + dx / pps, drag.free || ev.altKey);
        });
        note.addEventListener('pointerup', function (ev) {
          if (!drag) return;
          var moved = drag.moved;
          drag = null;
          if (moved) {
            place(hit.t, ev.altKey);
          }
          self.drawClip();
          self.render();
        });
        laneEl.appendChild(note);
      })(clip.hits[i]);
    }
    this.updatePlayhead();
  };

  App.prototype.quantizeClip = function () {
    var clip = this.curClip, step = this.clipStep();
    if (!clip || !step) return;
    for (var i = 0; i < clip.hits.length; i++) {
      var h0 = clip.hits[i];
      var rel = (h0.t - clip.start) / step;
      h0.t = clip.start + Math.round(rel) * step;
      h0.t = Math.max(clip.start, Math.min(clip.end - 0.001, h0.t));
      h0.free = false;
    }
    this.stopPlay();
    this.drawClip();
  };

  App.prototype.startRename = function (lane, el, tagEl) {
    var self = this, t = this.take;
    if (!t || !el || !tagEl) return;
    var input = document.createElement('input');
    input.className = 'bs-name-input';
    input.type = 'text';
    input.maxLength = 18;
    input.value = (t.names && t.names[lane]) || '';
    el.style.display = 'none';
    tagEl.insertBefore(input, el);
    var done = false;
    function finish(commit) {
      if (done) return;
      done = true;
      if (commit) {
        var v = input.value.replace(/\s+/g, ' ').trim();
        if (v && t.names) t.names[lane] = v.slice(0, 18);
      }
      self.drawGrid();
    }
    input.addEventListener('pointerdown', function (ev) { ev.stopPropagation(); });
    input.addEventListener('blur', function () { finish(true); });
    input.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') { ev.preventDefault(); finish(true); }
      else if (ev.key === 'Escape') { ev.preventDefault(); finish(false); }
    });
    setTimeout(function () { input.focus(); input.select(); }, 0);
  };

  App.prototype.gridStep = function () {
    var t = this.take;
    if (!t) return 0.1;
    return this.barLen() / this.gridDiv;
  };

  /* Quantize snaps to the grid anchored on the detected downbeat, so cleaning up
     timing does not slide the whole take sideways. */
  App.prototype.quantize = function () {
    if (!this.take) return;
    var step = this.gridStep(), ph = this.phase || 0;
    if (!step) return;
    for (var i = 0; i < this.take.hits.length; i++) {
      var h0 = this.take.hits[i];
      var rel = (h0.t - ph) / step;
      h0.t = ph + Math.round(rel) * step;
      if (h0.t < 0) h0.t = 0;
    }
    this.stopPlay();
    this.drawGrid();
  };

  /* quantize a single lane to the arrangement grid */
  App.prototype.quantizeLane = function (lane) {
    if (!this.take) return 0;
    var step = this.gridStep(), ph = this.phase || 0, n = 0;
    if (!step) return 0;
    for (var i = 0; i < this.take.hits.length; i++) {
      var h0 = this.take.hits[i];
      if (h0.lane !== lane) continue;
      var rel = (h0.t - ph) / step;
      h0.t = Math.max(0, ph + Math.round(rel) * step);
      h0.free = false;
      n++;
    }
    this.stopPlay();
    this.drawGrid();
    return n;
  };

  App.prototype.barOf = function (t0) {
    var bar = this.barLen(), ph = this.phase || 0;
    var b = Math.floor((t0 - ph) / bar);
    return b < 0 ? 0 : b;
  };

  /* copying a clip into a bar replaces that bar's notes in the same lane, so
     copying the same clip twice can never double the notes */
  App.prototype.clearBar = function (lane, barIndex) {
    var t = this.take, kept = [];
    for (var i = 0; i < t.hits.length; i++) {
      var h0 = t.hits[i];
      if (h0.lane === lane && this.barOf(h0.t) === barIndex) continue;
      kept.push(h0);
    }
    t.hits = kept;
  };

  App.prototype.copyIntoBar = function (clip, barIndex) {
    var t = this.take;
    var bar = this.barLen(), ph = this.phase || 0;
    var start = Math.max(0, ph + barIndex * bar);
    this.clearBar(clip.lane, barIndex);
    var added = 0;
    for (var i = 0; i < clip.hits.length; i++) {
      var src = clip.hits[i];
      var nt = start + (src.t - clip.start);
      if (nt >= t.duration - 0.001) continue;
      t.hits.push({ t: nt, lane: src.lane, strength: src.strength, free: !!src.free });
      added++;
    }
    return added;
  };

  App.prototype.duplicateClip = function (targetBar) {
    var clip = this.curClip;
    if (!clip || !this.take) return 0;
    var added = this.copyIntoBar(clip, targetBar);
    this.take.hits.sort(function (a, b) { return a.t - b.t; });
    this.dupOpen = false;
    this.selected = null;
    this.screen = 'result';
    this.render();
    return added;
  };

  App.prototype.duplicateEverywhere = function () {
    var clip = this.curClip, t = this.take;
    if (!clip || !t) return 0;
    var bars = Math.max(1, Math.ceil((t.duration - (this.phase || 0)) / this.barLen()));
    var total = 0;
    for (var b = 0; b < bars; b++) {
      if (b === clip.bar) continue;
      total += this.copyIntoBar(clip, b);
    }
    t.hits.sort(function (a, b) { return a.t - b.t; });
    this.dupOpen = false;
    this.selected = null;
    this.screen = 'result';
    this.render();
    return total;
  };

  App.prototype.swapLanes = function (a, b) {
    if (!this.take) return;
    for (var i = 0; i < this.take.hits.length; i++) {
      var hit = this.take.hits[i];
      if (hit.lane === a) hit.lane = b;
      else if (hit.lane === b) hit.lane = a;
    }
    this.stopPlay();
    this.drawGrid();
  };

  App.prototype.drawTakeLane = function () {
    var cv = this.takeCanvas, t = this.take;
    if (!cv || !t || !this.samples) return;
    var w = cv.clientWidth || 260, hh = 50;
    var dpr = window.devicePixelRatio || 1;
    cv.width = Math.round(w * dpr); cv.height = Math.round(hh * dpr);
    cv.style.height = hh + 'px';
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, hh);
    var x = this.samples, n = x.length, step = Math.max(1, Math.floor(n / w));
    var mid = hh / 2, half = hh * 0.42;
    g.fillStyle = this.takeMute ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.45)';
    for (var i = 0; i < w; i++) {
      var s0 = i * step, peak = 0;
      for (var j = 0; j < step; j += 4) { var v = Math.abs(x[s0 + j] || 0); if (v > peak) peak = v; }
      var bh = Math.min(1, peak * 2.6) * half;
      if (bh > 0.5) g.fillRect(i, mid - bh, 1, bh * 2);
    }
  };

  App.prototype.updatePlayhead = function () {
    if (!this.phEl || !this.take) return;
    var pos = this.pb.active ? this.currentPos() : (this.pb.offset || 0);
    if (this.screen === 'clip' && this.curClip) {
      var clip = this.curClip;
      var w = this.clipEl ? this.clipEl.clientWidth - 20 : 300;
      var frac = (pos - clip.start) / clip.len;
      this.phEl.style.left = Math.max(-10, Math.min(w + 10, frac * w)) + 'px';
      this.phEl.classList.toggle('on', this.pb.active);
      if (this.posEl) this.posEl.textContent = Math.max(0, Math.min(pos, this.take.duration)).toFixed(2) + ' s';
      return;
    }
    var L = this.layout();
    var tagW = 96;
    this.phEl.style.left = (tagW + 10 + Math.min(pos, this.take.duration) * L.pps) + 'px';
    this.phEl.classList.toggle('on', this.pb.active);
    if (this.posEl) this.posEl.textContent = Math.max(0, Math.min(pos, this.take.duration)).toFixed(2) + ' s';
  };

  App.prototype.attachScrub = function (el) {
    var self = this;
    var down = null, resume = false;
    function timeAt(ev) {
      var r = el.getBoundingClientRect();
      var x = Math.max(0, Math.min(r.width, ev.clientX - r.left));
      var frac = x / Math.max(1, r.width);
      if (self.screen === 'clip' && self.curClip) return self.curClip.start + frac * self.curClip.len;
      return frac * self.take.duration;
    }
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', function (ev) {
      if (!self.take) return;
      var onClip = !!(ev.target && ev.target.closest && (ev.target.closest('.bs-clipbox') || ev.target.closest('.bs-tag') || ev.target.closest('.bs-note')));
      down = { x: ev.clientX, clip: onClip };
      if (onClip) return;
      resume = self.pb.active;
      if (self.pb.active) self.pausePlay();
      self.pb.offset = timeAt(ev);
      self.updatePlayhead();
      ev.preventDefault();
    });
    el.addEventListener('pointermove', function (ev) {
      if (!down) return;
      if (down.clip && Math.abs(ev.clientX - down.x) < 8) return;
      if (down.clip) { down.clip = false; resume = self.pb.active; if (self.pb.active) self.pausePlay(); }
      self.pb.offset = timeAt(ev);
      self.updatePlayhead();
    });
    var finish = function () {
      if (!down) return;
      var wasClip = down.clip;
      down = null;
      if (!wasClip && resume) self.startPlay(self.pb.offset);
      resume = false;
    };
    window.addEventListener('pointerup', finish);
    window.addEventListener('pointercancel', finish);
  };

  App.prototype.currentPos = function () {
    if (!this.pb.active) return this.pb.offset || 0;
    return this.pb.offset + (this.ctx.currentTime - this.pb.startAt);
  };

  App.prototype.noiseBuffer = function () {
    if (this.noise) return this.noise;
    var ctx = this.audio(), len = Math.floor(ctx.sampleRate * 0.6);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.noise = buf;
    return buf;
  };

  /* tap strength is a real velocity: the take's own range is mapped onto
     30..127 so the dynamics he played are the dynamics he hears and exports */
  App.prototype.velStats = function (notes) {
    var lo = 1, hi = 0, n = 0;
    for (var i = 0; i < (notes || []).length; i++) {
      var v = notes[i].strength;
      if (v == null || isNaN(v)) continue;
      lo = Math.min(lo, v); hi = Math.max(hi, v); n++;
    }
    if (!n || hi - lo < 0.08) return { lo: 0, hi: 1, flat: true };
    return { lo: lo, hi: hi, flat: false };
  };

  App.prototype.velocityOf = function (strength) {
    var r = this.velRange || { lo: 0, hi: 1, flat: true };
    var v = strength == null ? 0.7 : strength;
    var t = r.flat ? Math.min(1, Math.max(0, v)) : (v - r.lo) / (r.hi - r.lo);
    t = Math.min(1, Math.max(0, t));
    return Math.round(30 + 97 * t);
  };

  /* amplitude for a velocity: equal-ish loudness steps, not linear */
  App.prototype.ampOf = function (vel, base, span) {
    var t = Math.min(1, Math.max(0, (vel - 30) / 97));
    return (base == null ? 0.12 : base) + (span == null ? 0.95 : span) * Math.pow(t, 1.5);
  };

  App.prototype.fire = function (lane, when, strength) {
    var ctx = this.audio();
    var v = this.variants[lane];
    var amp = this.ampOf(this.velocityOf(strength));
    var out = ctx.createGain();
    out.gain.value = amp;
    out.connect(ctx.destination);

    if (lane === 0) {
      /* small speakers cannot play 50 Hz, so the kick carries a click and
         some harmonic grit that they can */
      var o = ctx.createOscillator(), g = ctx.createGain();
      var shaper = ctx.createWaveShaper();
      var curve = new Float32Array(256);
      for (var ci = 0; ci < 256; ci++) {
        var xx = (ci / 255) * 2 - 1;
        curve[ci] = Math.tanh(xx * 2.2);
      }
      shaper.curve = curve;
      o.type = 'triangle';
      if (v === 0) {
        o.frequency.setValueAtTime(200, when);
        o.frequency.exponentialRampToValueAtTime(70, when + 0.10);
        g.gain.setValueAtTime(0.9, when);
        g.gain.exponentialRampToValueAtTime(0.001, when + 0.34);
      } else {
        o.frequency.setValueAtTime(150, when);
        o.frequency.exponentialRampToValueAtTime(55, when + 0.20);
        g.gain.setValueAtTime(0.9, when);
        g.gain.exponentialRampToValueAtTime(0.001, when + 0.6);
      }
      o.connect(g); g.connect(shaper); shaper.connect(out);
      o.start(when); o.stop(when + 0.65);
      var kn = ctx.createBufferSource(); kn.buffer = this.noiseBuffer();
      var kf = ctx.createBiquadFilter(); kf.type = 'bandpass'; kf.frequency.value = 2400; kf.Q.value = 1.1;
      var kg = ctx.createGain();
      kg.gain.setValueAtTime(0.55, when);
      kg.gain.exponentialRampToValueAtTime(0.001, when + 0.035);
      kn.connect(kf); kf.connect(kg); kg.connect(out);
      kn.start(when); kn.stop(when + 0.05);
      return;
    }
    if (lane === 1) {
      var n = ctx.createBufferSource(); n.buffer = this.noiseBuffer();
      var bp = ctx.createBiquadFilter();
      bp.type = v === 0 ? 'bandpass' : 'highpass';
      bp.frequency.value = v === 0 ? 1700 : 2600;
      bp.Q.value = v === 0 ? 0.9 : 0.7;
      var ng = ctx.createGain();
      var dur = v === 0 ? 0.19 : 0.13;
      ng.gain.setValueAtTime(0.9, when);
      ng.gain.exponentialRampToValueAtTime(0.001, when + dur);
      n.connect(bp); bp.connect(ng); ng.connect(out);
      n.start(when); n.stop(when + dur + 0.02);
      var to = ctx.createOscillator(), tg = ctx.createGain();
      to.type = 'triangle';
      to.frequency.setValueAtTime(v === 0 ? 190 : 240, when);
      tg.gain.setValueAtTime(0.5, when);
      tg.gain.exponentialRampToValueAtTime(0.001, when + 0.09);
      to.connect(tg); tg.connect(out); to.start(when); to.stop(when + 0.12);
      return;
    }
    if (lane === 2) {
      var hn = ctx.createBufferSource(); hn.buffer = this.noiseBuffer();
      var hp = ctx.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 5200; hp.Q.value = 0.7;
      var hg = ctx.createGain();
      var hd = v === 0 ? 0.075 : 0.32;
      hg.gain.setValueAtTime(1.0, when);
      hg.gain.exponentialRampToValueAtTime(0.001, when + hd);
      hn.connect(hp); hp.connect(hg); hg.connect(out);
      hn.start(when); hn.stop(when + hd + 0.02);
      var ht = ctx.createOscillator(), htg = ctx.createGain();
      ht.type = 'square';
      ht.frequency.setValueAtTime(2600, when);
      htg.gain.setValueAtTime(0.16, when);
      htg.gain.exponentialRampToValueAtTime(0.001, when + 0.03);
      ht.connect(htg); htg.connect(out);
      ht.start(when); ht.stop(when + 0.04);
      return;
    }
    var po = ctx.createOscillator(), pg = ctx.createGain();
    po.type = v === 0 ? 'square' : 'triangle';
    po.frequency.setValueAtTime(v === 0 ? 560 : 320, when);
    if (v === 1) po.frequency.exponentialRampToValueAtTime(190, when + 0.1);
    pg.gain.setValueAtTime(0.35, when);
    pg.gain.exponentialRampToValueAtTime(0.001, when + (v === 0 ? 0.08 : 0.16));
    po.connect(pg); pg.connect(out);
    po.start(when); po.stop(when + 0.2);
  };

  App.prototype.preview = function (lane) {
    var ctx = this.audio();
    this.fire(lane, ctx.currentTime + 0.02, 1);
  };

  /* ---------------- playback ---------------- */

  App.prototype.togglePlay = function () {
    if (this.pb.active) this.pausePlay(); else this.startPlay(this.pb.offset >= this.take.duration ? 0 : this.pb.offset);
  };

  App.prototype.startPlay = function (offset) {
    var self = this, ctx = this.audio(), t = this.take;
    if (!t) return;
    clearInterval(this.pb.timer);
    cancelAnimationFrame(this.pb.raf);
    this.pb.active = true;
    this.pb.offset = offset;
    this.pb.startAt = ctx.currentTime + 0.06;
    this.pb.sorted = t.hits.slice().sort(function (a, b) { return a.t - b.t; });
    this.pb.ptr = 0;
    this.stopTakeSource();
    if (!this.takeMute && this.takeBuffer) {
      var src = ctx.createBufferSource();
      src.buffer = this.takeBuffer;
      var g = ctx.createGain();
      g.gain.value = 0.34;
      src.connect(g); g.connect(ctx.destination);
      src.start(this.pb.startAt, Math.min(offset, this.takeBuffer.duration - 0.01));
      this.takeSrc = src;
    }
    this.playBtn.textContent = '❚❚';
    this.pump();
    this.pb.timer = setInterval(function () { self.pump(); }, 30);
    var loop = function () {
      if (!self.pb.active) return;
      self.updatePlayhead();
      self.pb.raf = requestAnimationFrame(loop);
    };
    this.pb.raf = requestAnimationFrame(loop);
  };

  App.prototype.pump = function () {
    var ctx = this.ctx, t = this.take;
    if (!this.pb.active || !t) return;
    var now = ctx.currentTime, horizon = now + 0.25;
    while (this.pb.ptr < this.pb.sorted.length) {
      var hit = this.pb.sorted[this.pb.ptr];
      if (hit.t < this.pb.offset - 1e-6) { this.pb.ptr++; continue; }
      var when = this.pb.startAt + (hit.t - this.pb.offset);
      if (when > horizon) break;
      if (!this.mutes[hit.lane]) this.fire(hit.lane, Math.max(when, now + 0.005), hit.strength);
      this.flashLane(hit.lane, when - now);
      this.pb.ptr++;
    }
    if (now - this.pb.startAt + this.pb.offset >= t.duration - 0.01) {
      if (this.loop) { this.startPlay(0); return; }
      this.stopPlay();
    }
  };

  App.prototype.flashLane = function (lane, delay) {
    var self = this;
    var tag = this.rowsEl && this.rowsEl.querySelectorAll('.bs-tag')[lane];
    if (!tag) return;
    setTimeout(function () {
      tag.classList.add('flash');
      setTimeout(function () { tag.classList.remove('flash'); }, 90);
    }, Math.max(0, delay * 1000));
  };

  App.prototype.stopTakeSource = function () {
    if (this.takeSrc) { try { this.takeSrc.stop(); } catch (e) {} this.takeSrc = null; }
  };

  App.prototype.pausePlay = function () {
    this.pb.offset = Math.min(this.currentPos(), this.take.duration);
    this.pb.active = false;
    clearInterval(this.pb.timer);
    cancelAnimationFrame(this.pb.raf);
    this.stopTakeSource();
    if (this.playBtn) this.playBtn.textContent = '▶';
    this.updatePlayhead();
  };

  App.prototype.stopPlay = function () {
    this.pb.active = false;
    this.pb.offset = 0;
    clearInterval(this.pb.timer);
    cancelAnimationFrame(this.pb.raf);
    this.stopTakeSource();
    if (this.playBtn) this.playBtn.textContent = '▶';
    this.updatePlayhead();
  };

  /* ---------------- recording ---------------- */

  App.prototype.micConstraintSets = function () {
    var plain = { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 };
    var strict = { echoCancellation: { exact: false }, noiseSuppression: { exact: false }, autoGainControl: { exact: false }, channelCount: 1 };
    return [{ audio: plain }, { audio: strict }];
  };

  App.prototype.processingOf = function (stream) {
    var t = stream.getAudioTracks()[0];
    var st = {}, caps = {};
    try { st = t && t.getSettings ? t.getSettings() : {}; } catch (e) {}
    try { caps = t && t.getCapabilities ? t.getCapabilities() : {}; } catch (e) {}
    var on = !!(st.echoCancellation || st.noiseSuppression || st.autoGainControl);
    return { settings: st, caps: caps, processing: on };
  };

  /* Ask for an unprocessed microphone. Chrome on Android turns echo cancellation,
     noise suppression and automatic gain control on by default, and those destroy
     the level differences between a kick, a snare and a hat. Ask twice: once
     plainly, once with exact:false, and report what the phone actually gave us. */
  App.prototype.getMic = function () {
    var self = this;
    var sets = this.micConstraintSets();
    function attempt(i) {
      if (i >= sets.length) return Promise.reject(new Error('NoMicrophone'));
      return navigator.mediaDevices.getUserMedia(sets[i]).then(function (stream) {
        var info = self.processingOf(stream);
        if (!info.processing) { self.micAttempts = i === 0 ? 'raw' : 'raw-strict'; self.micInfo = info; return stream; }
        if (i === sets.length - 1) { self.micAttempts = 'still-processed'; self.micInfo = info; return stream; }
        return attempt(i + 1).then(function (better) {
          var bi = self.processingOf(better);
          if (!bi.processing) { try { stream.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {} return better; }
          try { better.getTracks().forEach(function (t) { t.stop(); }); } catch (e) {}
          return stream;
        });
      });
    }
    return attempt(0);
  };

  App.prototype.openRecorder = function () {
    this.recType = this.newType;
    var self = this;
    this.screen = 'record';
    this.take = null;
    this.rec = { active: false, chunks: [], started: 0, timer: 0, counting: false, clicks: [] };
    this.micInfo = null;
    this.micAttempts = null;
    this.render();
    this.meterLevels = [];
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.micError('no-api');
      return;
    }
    this.getMic().then(function (stream) {
      self.stream = stream;
      var ctx = self.audio();
      if (self.micInfo) self.micInfo.ctxRate = ctx.sampleRate;
      self.startCapture(stream, ctx).then(function () { self.countIn(); });
    }).catch(function (err) {
      self.micError(err && err.name);
    });
  };

  App.prototype.noteLevel = function (buf) {
    var peak = 0, sum = 0;
    for (var i = 0; i < buf.length; i++) { var a = Math.abs(buf[i]); if (a > peak) peak = a; sum += buf[i] * buf[i]; }
    this.meterPeak = peak;
    this.meterRms = Math.sqrt(sum / (buf.length || 1));
  };

  /* Record with an AudioWorklet, which hands over every block. ScriptProcessor
     drops blocks when the page is busy, and dropped blocks splice the take
     together at the wrong times. */
  App.prototype.startCapture = function (stream, ctx) {
    var self = this;
    var src = ctx.createMediaStreamSource(stream);
    this.srcNode = src;
    var WORKLET = 'class BSCapture extends AudioWorkletProcessor{constructor(){super();this.b=new Float32Array(2048);this.n=0;}' +
      'process(inp){var c=inp[0]&&inp[0][0];if(c){for(var i=0;i<c.length;i++){this.b[this.n++]=c[i];' +
      'if(this.n>=2048){this.port.postMessage(this.b.slice(0));this.n=0;}}}return true;}}' +
      'registerProcessor("bs-capture",BSCapture);';
    var AW = global.AudioWorkletNode;
    if (ctx.audioWorklet && AW) {
      var url = null;
      try { url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' })); } catch (e) { url = null; }
      if (url) {
        return ctx.audioWorklet.addModule(url).then(function () {
          var node = new AW(ctx, 'bs-capture', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1, channelCountMode: 'explicit' });
          var sink = ctx.createGain();
          sink.gain.value = 0;
          src.connect(node);
          node.connect(sink);
          sink.connect(ctx.destination);
          node.port.onmessage = function (ev) {
            var buf = ev.data;
            if (!buf || !buf.length) return;
            self.noteLevel(buf);
            if (self.rec.active) self.rec.chunks.push(buf);
          };
          self.worklet = node;
          self.sinkNode = sink;
          self.captureKind = 'worklet';
        }).catch(function () { self.scriptCapture(src, ctx); });
      }
    }
    this.scriptCapture(src, ctx);
    return Promise.resolve();
  };

  App.prototype.scriptCapture = function (src, ctx) {
    var self = this;
    var proc = ctx.createScriptProcessor(4096, 1, 1);
    proc.onaudioprocess = function (ev) {
      var inb = ev.inputBuffer.getChannelData(0);
      var outb = ev.outputBuffer.getChannelData(0);
      for (var i = 0; i < outb.length; i++) outb[i] = 0;
      self.noteLevel(inb);
      if (self.rec.active) self.rec.chunks.push(new Float32Array(inb));
    };
    src.connect(proc);
    proc.connect(ctx.destination);
    this.proc = proc;
    this.captureKind = 'script';
  };

  App.prototype.metroClick = function (when) {
    var ctx = this.audio();
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'square';
    o.frequency.value = 1600;
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(0.12, when + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
    o.connect(g); g.connect(ctx.destination);
    o.start(when); o.stop(when + 0.06);
  };

  App.prototype.startMetronome = function (startAt) {
    var self = this, ctx = this.audio();
    var beat = 60 / this.metroBpm;
    /* scheduled from an absolute grid time, so it never restarts its phase and
       the clicks stay evenly spaced through the whole take */
    var next = (startAt != null && startAt > ctx.currentTime) ? startAt : ctx.currentTime + 0.08;
    clearInterval(this.metroTimer);
    var schedule = function () {
      while (next < ctx.currentTime + 0.3) {
        if (next >= ctx.currentTime - 0.004) {
          self.metroClick(next);
          self.rec.clicks.push(next);
        }
        next += beat;
      }
    };
    schedule();
    this.metroTimer = setInterval(schedule, 60);
  };

  App.prototype.stopMetronome = function () {
    clearInterval(this.metroTimer);
    this.metroTimer = null;
  };

  App.prototype.countIn = function () {
    var self = this, ctx = this.audio();
    /* the count-in runs at the tempo he picked, so the clicks lead straight
       into the metronome and the take does not change speed under him */
    var beats = 4, bpm = this.metroBpm || 100, beat = 60 / bpm;
    this.rec.counting = true;
    var start = ctx.currentTime + 0.12;
    for (var i = 0; i < beats; i++) {
      var o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'square';
      o.frequency.value = i === 0 ? 1320 : 990;
      g.gain.setValueAtTime(0.0001, start + i * beat);
      g.gain.exponentialRampToValueAtTime(0.25, start + i * beat + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, start + i * beat + 0.06);
      o.connect(g); g.connect(ctx.destination);
      o.start(start + i * beat); o.stop(start + i * beat + 0.08);
      (function (n) {
        setTimeout(function () {
          if (!self.numEl) return;
          self.numEl.textContent = String(n);
          var dots = self.countEl && self.countEl.children;
          if (dots) for (var d = 0; d < dots.length; d++) dots[d].classList.toggle('on', d < (4 - n + 1));
        }, Math.max(0, (start + i * beat - ctx.currentTime) * 1000));
      })(beats - i);
    }
    if (this.metro) this.startMetronome(start + beats * beat);
    setTimeout(function () {
      if (!self.stream) return;
      self.rec.counting = false;
      self.rec.active = true;
      self.rec.started = self.ctx.currentTime;
      if (self.numEl) self.numEl.textContent = '';
      if (self.timerEl) self.timerEl.textContent = '0:00';
      self.renderRecordTop();
      self.tick();
    }, Math.max(0, (start + beats * beat - ctx.currentTime) * 1000));
    this.meterLoop();
  };

  App.prototype.renderRecordTop = function () {
    var top = this.root.querySelector('.bs-rec-top');
    if (top) top.firstChild.nextSibling.textContent = 'Recording';
    var stop = this.root.querySelector('.bs-big');
    if (stop) stop.textContent = 'Stop';
    var dots = this.countEl && this.countEl.children;
    if (dots) for (var i = 0; i < dots.length; i++) dots[i].classList.remove('on');
  };

  App.prototype.meterLoop = function () {
    var self = this;
    var bars = this.meterEl ? this.meterEl.children : [];
    var level = 0;
    var step = function () {
      if (self.screen !== 'record') return;
      var target = self.rec.active || self.rec.counting ? (self.meterRms || 0) : 0;
      level = Math.max(target, level * 0.82);
      var n = bars.length;
      var lit = Math.round(Math.min(1, level * 9) * n);
      for (var i = 0; i < n; i++) {
        var on = i < lit;
        bars[i].style.height = on ? (14 + Math.random() * 34) + 'px' : '3px';
        bars[i].style.opacity = on ? '1' : '.45';
      }
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  App.prototype.tick = function () {
    var self = this;
    if (this.screen !== 'record') return;
    if (!this.rec.active && !this.rec.counting) return;
    var el = this.rec.active ? (this.ctx.currentTime - this.rec.started) : 0;
    if (this.timerEl) this.timerEl.textContent = fmt(el);
    if (this.hitsEl && this.rec.active) this.hitsEl.textContent = 'Listening… ' + fmt(el);
    if (el >= MAX_SECONDS) { this.stopRecording(); return; }
    this.rec.timer = setTimeout(function () { self.tick(); }, 200);
  };

  App.prototype.stopRecording = function () {
    var self = this;
    clearTimeout(this.rec.timer);
    this.stopMetronome();
    var wasActive = this.rec.active;
    var chunks = this.rec.chunks;
    this.rec.active = false;
    this.rec.counting = false;
    if (this.proc) { try { this.proc.disconnect(); } catch (e) {} this.proc.onaudioprocess = null; this.proc = null; }
    if (this.worklet) { try { this.worklet.port.onmessage = null; this.worklet.disconnect(); } catch (e) {} this.worklet = null; }
    if (this.sinkNode) { try { this.sinkNode.disconnect(); } catch (e) {} this.sinkNode = null; }
    if (this.srcNode) { try { this.srcNode.disconnect(); } catch (e) {} this.srcNode = null; }
    if (this.stream) { this.stream.getTracks().forEach(function (t) { t.stop(); }); this.stream = null; }
    if (!wasActive || !chunks.length) { this.screen = 'setup'; this.render(); return; }
    var total = 0, i;
    for (i = 0; i < chunks.length; i++) total += chunks[i].length;
    var all = new Float32Array(total), off = 0;
    for (i = 0; i < chunks.length; i++) { all.set(chunks[i], off); off += chunks[i].length; }
    this.screen = 'loading';
    this.render();
    var sr = this.ctx.sampleRate;
    this.rawSamples = all;
    this.sampleRate = sr;
    var analysis = all;
    if (this.metro && this.rec.clicks && this.rec.clicks.length) {
      var offsets = [];
      for (var ci = 0; ci < this.rec.clicks.length; ci++) {
        var off = this.rec.clicks[ci] - this.rec.started;
        if (off > 0.05 && off < all.length / sr - 0.15) offsets.push(off);
      }
      this.clickOffsets = offsets;
      analysis = DSP.removeClicks(all, sr, offsets);
      if (analysis === all) analysis = this.notchClicks(all, sr);
    }
    setTimeout(function () {
      if (self.recType === 'melody') self.finishMelodyAnalysis(analysis, sr);
      else self.finishAnalysis(analysis, sr);
    }, 40);
  };

  App.prototype.loadingView = function () {
    var wrap = h('div');
    wrap.appendChild(this.head());
    wrap.appendChild(h('div', 'bs-loading', 'Listening to your beat…'));
    return wrap;
  };

  /* where the beat actually falls inside the take, so the grid, the ruler and
     quantize all line up with what he played instead of with the record button */
  App.prototype.estimatePhase = function (hits, beat) {
    if (!hits || !hits.length || !beat) return 0;
    var best = 0, bestScore = -1;
    for (var k = 0; k < 48; k++) {
      var ph = (k / 48) * beat;
      var score = 0;
      for (var i = 0; i < hits.length; i++) {
        var r = (hits[i].t - ph) / beat;
        var d = Math.abs(r - Math.round(r)) * beat;
        score += (hits[i].strength || 0.5) * Math.exp(-(d * d) / (2 * 0.04 * 0.04));
      }
      if (score > bestScore) { bestScore = score; best = ph; }
    }
    return best;
  };

  App.prototype.finishAnalysis = function (samples, sr) {
    var res;
    this.samples = samples;
    this.sampleRate = sr;
    try {
      res = DSP.analyze(samples, sr, this.k, this.sens || 1.2);
    } catch (e) {
      res = { hits: [], bpm: 100, beat: 0.6, lanes: this.k };
    }
    if (!res.hits || res.hits.length < 2) {
      this.screen = 'setup';
      this.render();
      this.toast('I could not find clear hits. Try again, tapping louder and a little slower.');
      return;
    }
    /* one stray sound far after the last tap (the phone being picked up) should
       not stretch the clip out by whole bars */
    var hitsOut = res.hits.slice();
    if (hitsOut.length > 2) {
      var gap = hitsOut[hitsOut.length - 1].t - hitsOut[hitsOut.length - 2].t;
      if (gap > res.beat * 8) hitsOut.pop();
    }
    res.hits = hitsOut;
    var last = res.hits[res.hits.length - 1].t;
    var bars = Math.max(1, Math.ceil((last + 0.05) / (res.beat * 4)));
    this.phase = this.estimatePhase(res.hits, res.beat);
    this.analysis = res;
    var autoNames;
    if (res.names && res.names.length === res.lanes) {
      autoNames = res.names.map(function (nm) { return nm.charAt(0).toUpperCase() + nm.slice(1); });
    } else {
      autoNames = (LANE_NAMES[res.lanes] || LANES.map(function (l) { return l.name; })).slice();
    }
    if (this.take && this.take.names && this.take.names.length === res.lanes) autoNames = this.take.names.slice();
    this.take = {
      hits: res.hits,
      bpm: res.bpm,
      beat: res.beat,
      lanes: res.lanes,
      names: autoNames,
      duration: bars * 4 * res.beat
    };
    this.velRange = this.velStats(this.take.hits);
    this.bindTakeToChannel();
    try {
      this.takeBuffer = this.ctx.createBuffer(1, samples.length, sr);
      this.takeBuffer.getChannelData(0).set(samples);
    } catch (e) { this.takeBuffer = null; }
    this.pb = { active: false, offset: 0, startAt: 0, ptr: 0, raf: 0, timer: 0 };
    this.loop = true;
    if (this.takeMute === undefined) this.takeMute = true;
    this.screen = 'result';
    this.render();
  };

  App.prototype.micError = function (name) {
    var self = this;
    var msg;
    if (name === 'NotAllowedError' || name === 'SecurityError') {
      msg = ['Microphone blocked.', 'Tap the lock or tune icon in the address bar, set Microphone to Allow, then reload this page.'];
    } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
      msg = ['No microphone found.', 'This device did not give the page a mic.'];
    } else if (name === 'no-api') {
      msg = ['This browser will not record.', 'Open the link in Chrome.'];
    } else {
      msg = ['Could not start the microphone.', String(name || '') + ' — try reloading the page.'];
    }
    this.screen = 'setup';
    this.render();
    this.toast(null, msg);
  };

  App.prototype.toast = function (text, pair) {
    var box = h('div', 'bs-err');
    if (pair) {
      var b = h('b', null, pair[0]);
      box.appendChild(b);
      box.appendChild(document.createElement('br'));
      box.appendChild(document.createTextNode(pair[1]));
    } else {
      box.textContent = text;
    }
    this.root.appendChild(box);
  };

  /* ---------------- demo ---------------- */

  /* the take that just finished belongs to a channel: create one if the user
     went straight to Record without starting a channel */
  App.prototype.bindTakeToChannel = function () {
    var p = this.ensureProject();
    var ch = this.activeChannel();
    if (!ch || ch.type !== 'beat' || (ch.notes && ch.notes.length)) {
      ch = this.addChannel('beat');
      ch.name = 'Beat ' + p.channels.filter(function (c) { return c.type === 'beat'; }).length;
      this.chan = p.channels.indexOf(ch);
    }
    if (this.take && this.take.names && this.take.names.length) {
      ch.name = this.take.names.join(', ').toLowerCase();
      ch.name = ch.name.charAt(0).toUpperCase() + ch.name.slice(1);
    }
    p.grid.bpm = this.take.bpm;
    p.grid.beat = this.take.beat;
    this.syncActiveChannel();
  };

  App.prototype.runDemo = function () {
    var self = this;
    this.screen = 'loading';
    this.render();
    setTimeout(function () {
      var sr = 48000;
      var x = self.synthDemo(sr, self.k);
      self.finishAnalysis(x, sr);
    }, 40);
  };

  App.prototype.synthDemo = function (sr, k) {
    var dur = 7.2, x = new Float32Array(Math.floor(dur * sr));
    var bpm = 96, beat = 60 / bpm, b0 = 0.45;
    function jitter() { return (Math.random() - 0.5) * 0.012; }
    function kick(t, a) {
      var o = Math.round(t * sr);
      for (var i = 0; i < 0.3 * sr && o + i < x.length; i++) {
        var tt = i / sr, f = 50 + 110 * Math.exp(-tt * 22);
        x[o + i] += a * Math.sin(2 * Math.PI * (50 * tt + (110 / 22) * (1 - Math.exp(-tt * 22)))) * Math.exp(-tt * 13);
      }
    }
    function snare(t, a) {
      var o = Math.round(t * sr);
      for (var i = 0; i < 0.22 * sr && o + i < x.length; i++) {
        var tt = i / sr, env = Math.exp(-tt * 26);
        x[o + i] += a * ((Math.random() * 2 - 1) * env * 0.45 + 0.5 * Math.sin(2 * Math.PI * 190 * tt) * env);
      }
    }
    function hat(t, a) {
      var o = Math.round(t * sr), p = 0;
      for (var i = 0; i < 0.09 * sr && o + i < x.length; i++) {
        var tt = i / sr, env = Math.exp(-tt * 70), n = Math.random() * 2 - 1, hp = n - p;
        p = n;
        x[o + i] += a * hp * env * 0.35;
      }
    }
    function perc(t, a) {
      var o = Math.round(t * sr);
      for (var i = 0; i < 0.13 * sr && o + i < x.length; i++) {
        var tt = i / sr, env = Math.exp(-tt * 30);
        x[o + i] += a * (0.6 * Math.sin(2 * Math.PI * 620 * tt) + 0.3 * Math.sin(2 * Math.PI * 940 * tt)) * env;
      }
    }
    for (var bar = 0; bar < 2; bar++) {
      var t0 = b0 + bar * 4 * beat;
      kick(t0 + jitter(), 0.85); kick(t0 + 2 * beat + jitter(), 0.8);
      if (k > 1) { snare(t0 + beat + jitter(), 0.62); snare(t0 + 3 * beat + jitter(), 0.66); }
      if (k > 2) for (var e = 0; e < 8; e++) { if (e % 2 === 0) continue; hat(t0 + e * 0.5 * beat + jitter(), 0.4); }
      if (k > 3) { perc(t0 + 2.75 * beat + jitter(), 0.45); perc(t0 + 1.75 * beat + jitter(), 0.4); }
    }
    for (var i = 0; i < x.length; i++) x[i] += (Math.random() * 2 - 1) * 0.0012;
    return x;
  };

  /* ---------------- take export ---------------- */

  App.prototype.micLine = function () {
    var m = this.micInfo;
    if (!m) return 'Microphone: the browser gave no details.';
    var st = m.settings || {};
    var sr = m.ctxRate || st.sampleRate || 0;
    var bits = ['Mic ' + Math.round(sr / 1000) + ' kHz'];
    if (st.sampleRate && Math.round(st.sampleRate / 1000) !== Math.round(sr / 1000)) bits.push('stream ' + Math.round(st.sampleRate / 1000) + ' kHz');
    if (st.echoCancellation) bits.push('echo cancel ON');
    if (st.noiseSuppression) bits.push('noise suppression ON');
    if (st.autoGainControl) bits.push('auto gain ON');
    if (!st.echoCancellation && !st.noiseSuppression && !st.autoGainControl) bits.push('unprocessed');
    if (this.captureKind === 'script') bits.push('fallback capture');
    return bits.join(' \u00b7 ');
  };

  App.prototype.stamp = function () {
    var d = new Date();
    function p2(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + p2(d.getMonth() + 1) + p2(d.getDate()) + '-' + p2(d.getHours()) + p2(d.getMinutes());
  };

  App.prototype.downloadBlob = function (blob, name) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 2000);
  };

  App.prototype.wavBytes = function (samples, rate) {
    var n = samples.length;
    var buf = new ArrayBuffer(44 + n * 2);
    var dv = new DataView(buf);
    function str(off, t) { for (var i = 0; i < t.length; i++) dv.setUint8(off + i, t.charCodeAt(i)); }
    str(0, 'RIFF'); dv.setUint32(4, 36 + n * 2, true); str(8, 'WAVE');
    str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, rate, true); dv.setUint32(28, rate * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    str(36, 'data'); dv.setUint32(40, n * 2, true);
    for (var i = 0; i < n; i++) {
      var v = samples[i];
      if (v > 1) v = 1; else if (v < -1) v = -1;
      dv.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7FFF, true);
    }
    return buf;
  };

  function b64FromBytes(bytes) {
    var out = '', chunk = 0x8000;
    for (var i = 0; i < bytes.length; i += chunk) {
      out += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(i + chunk, bytes.length)));
    }
    return btoa(out);
  }

  function bytesFromB64(b64) {
    var bin = atob(b64), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  /* our own writer only ever emits mono 16-bit PCM, so this reads that */
  function wavToFloat(bytes) {
    if (!bytes || bytes.length < 44) return null;
    var dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    var off = 12, dataOff = -1, dataLen = 0;
    while (off + 8 <= bytes.length) {
      var id = String.fromCharCode(dv.getUint8(off), dv.getUint8(off + 1), dv.getUint8(off + 2), dv.getUint8(off + 3));
      var len = dv.getUint32(off + 4, true);
      if (id === 'data') { dataOff = off + 8; dataLen = len; break; }
      off += 8 + len + (len % 2);
    }
    if (dataOff < 0) return null;
    var n = Math.min(dataLen, bytes.length - dataOff) >> 1;
    var out = new Float32Array(n);
    for (var i = 0; i < n; i++) out[i] = dv.getInt16(dataOff + i * 2, true) / 32768;
    return out;
  }

  App.prototype.exportTakeWav = function () {
    var raw = this.rawSamples || this.samples;
    if (!raw || !raw.length) { this.toast('No recording to save.'); return; }
    var blob = new Blob([this.wavBytes(raw, this.sampleRate)], { type: 'audio/wav' });
    this.downloadBlob(blob, 'beat-take-' + this.stamp() + '.wav');
  };

  App.prototype.exportTakeJson = function () {
    var t = this.take;
    if (!t) return;
    var a = this.analysis || {};
    var m = this.micInfo || {};
    var out = {
      app: 'beat-sketch',
      savedAt: new Date().toISOString(),
      sampleRate: this.sampleRate,
      seconds: (this.rawSamples || this.samples) ? +(((this.rawSamples || this.samples).length) / this.sampleRate).toFixed(3) : null,
      mic: {
        attempts: this.micAttempts,
        capture: this.captureKind,
        contextRate: m.ctxRate || null,
        settings: m.settings || null,
        capabilities: m.caps || null
      },
      settings: { sounds: this.k, sensitivity: this.sens || 1.2, metronome: !!this.metro, metronomeBpm: this.metroBpm, clicksRemoved: (this.clickOffsets || []).length },
      result: { bpm: t.bpm, beat: +(t.beat || 0).toFixed(4), lanes: t.lanes, bars: Math.round(t.duration / (t.beat * 4)), hits: t.hits.length },
      diag: a.diag || null,
      hits: t.hits.map(function (hit) {
        return {
          t: +hit.t.toFixed(4),
          lane: hit.lane,
          laneName: (t.names && t.names[hit.lane]) || String(hit.lane),
          strength: +(hit.strength || 0).toFixed(3),
          tail: hit.f && hit.f.tail != null ? +hit.f.tail.toFixed(3) : null,
          bands: hit.f && hit.f.bands ? hit.f.bands.map(function (v) { return +v.toFixed(1); }) : null
        };
      })
    };
    var blob = new Blob([JSON.stringify(out, null, 1)], { type: 'application/json' });
    this.downloadBlob(blob, 'beat-take-' + this.stamp() + '-analysis.json');
  };

  /* One file with everything the project holds: the grid, every channel with
     its notes and edits, the analysis behind each channel, and the take audio
     unless it is stripped. v2 adds channels; v1 files still open. */
  App.prototype.projectData = function (includeAudio) {
    var self = this;
    this.syncActiveChannel();
    var p = this.ensureProject();
    if (!p.channels.length) return null;
    var bar = p.grid.beat * 4;
    var channels = p.channels.map(function (ch) {
      var out = {
        id: ch.id,
        type: ch.type,
        name: ch.name,
        bpm: ch.bpm || p.grid.bpm,
        beat: +(ch.beat || p.grid.beat).toFixed(5),
        duration: +(ch.duration || 0).toFixed(5),
        notes: (ch.notes || []).map(function (n) {
          if (ch.type === 'melody') {
            return { t: n.t, dur: n.dur, midi: n.midi, cents: n.cents, strength: n.strength };
          }
          return { t: n.t, lane: n.lane, strength: n.strength, free: !!n.free };
        })
      };
      if (ch.type === 'beat') {
        out.lanes = (ch.lanes || []).map(function (l, i) { return { index: i, name: l.name, muted: !!l.muted }; });
        out.analysis = ch.analysis || null;
      } else {
        out.instrument = ch.instrument || 'piano';
        out.analysis = ch.analysis || null;
      }
      var audio = self.chanAudio[ch.id];
      if (includeAudio && audio && audio.samples && audio.samples.length) {
        var wav = self.wavBytes(audio.samples, audio.sampleRate);
        out.audio = {
          mime: 'audio/wav',
          sampleRate: audio.sampleRate,
          seconds: +(audio.samples.length / audio.sampleRate).toFixed(3),
          base64: b64FromBytes(new Uint8Array(wav))
        };
      }
      return out;
    });
    return {
      format: 'beat-sketch-project',
      version: 2,
      savedAt: new Date().toISOString(),
      grid: {
        bpm: p.grid.bpm,
        beat: +p.grid.beat.toFixed(5),
        barSeconds: +bar.toFixed(5),
        division: p.grid.division || 16,
        phase: +(p.grid.phase || 0).toFixed(5),
        loop: p.grid.loop !== false
      },
      channels: channels,
      settings: {
        sounds: this.k,
        sensitivity: this.sens || 1.2,
        metronome: !!this.metro,
        metronomeBpm: this.metroBpm
      },
      mic: {
        attempts: this.micAttempts,
        capture: this.captureKind,
        contextRate: (this.micInfo && this.micInfo.ctxRate) || null,
        settings: (this.micInfo && this.micInfo.settings) || null,
        capabilities: (this.micInfo && this.micInfo.caps) || null
      }
    };
  };

  App.prototype.exportProject = function (includeAudio) {
    var data = this.projectData(includeAudio);
    if (!data) { this.toast('Nothing to save yet. Record something first.'); return; }
    var text = JSON.stringify(data);
    var kb = Math.max(1, Math.round(text.length / 1024));
    var withAudio = data.channels.some(function (c) { return !!c.audio; });
    this.downloadBlob(new Blob([text], { type: 'application/json' }), 'beat-sketch-' + this.stamp() + (withAudio ? '' : '-no-audio') + '.json');
    if (withAudio) this.toast('Project saved: ' + kb + ' KB with the take audio inside.');
    else if (includeAudio) this.toast('Project saved: ' + kb + ' KB. No take audio to embed yet.');
    else this.toast('Project saved: ' + kb + ' KB without the audio.');
  };

  App.prototype.pickProject = function () {
    var self = this;
    var picker = document.createElement('input');
    picker.type = 'file';
    picker.accept = '.json,application/json';
    picker.style.display = 'none';
    picker.onchange = function () {
      var f = picker.files && picker.files[0];
      if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { self.importProject(String(rd.result), f.name); };
      rd.onerror = function () { self.toast('Could not read that file.'); };
      rd.readAsText(f);
      picker.value = '';
    };
    document.body.appendChild(picker);
    picker.click();
    setTimeout(function () { picker.remove(); }, 60000);
  };

  App.prototype.importProject = function (text, name) {
    var data;
    try { data = JSON.parse(text); } catch (e) { this.toast('That file is not JSON, so it is not a project file.'); return false; }
    if (!data || data.format !== 'beat-sketch-project') { this.toast('That is not a Beat Sketch project file.'); return false; }
    this.stopPlay();
    this.stopMelodyPlay();

    var p = this.blankProject();
    if (data.grid) {
      p.grid.bpm = data.grid.bpm || p.grid.bpm;
      p.grid.beat = data.grid.beat || 60 / p.grid.bpm;
      p.grid.division = data.grid.division || 16;
      p.grid.phase = data.grid.phase || 0;
      p.grid.loop = data.grid.loop !== false;
    }
    this.chanAudio = {};
    var channels = [];

    if (data.version >= 2 && data.channels) {
      channels = data.channels.map(function (c) {
        return {
          id: c.id || ('ch' + Math.random().toString(36).slice(2, 7)),
          type: c.type === 'melody' ? 'melody' : 'beat',
          name: c.name || (c.type === 'melody' ? 'Melody' : 'Beat'),
          lanes: (c.lanes || []).map(function (l) { return { name: l.name || 'lane', muted: !!l.muted }; }),
          instrument: c.instrument || 'piano',
          notes: (c.notes || []).map(function (n) {
            if (c.type === 'melody') return { t: n.t, dur: n.dur, midi: n.midi, cents: n.cents || 0, strength: n.strength == null ? 0.8 : n.strength };
            return { t: n.t, lane: n.lane | 0, strength: n.strength == null ? 0.7 : n.strength, free: !!n.free };
          }),
          bpm: c.bpm || p.grid.bpm,
          beat: c.beat || p.grid.beat,
          duration: c.duration || 0,
          analysis: c.analysis || null,
          audio: c.audio || null
        };
      });
    } else if (data.notes && data.take) {
      /* v1: a single beat take */
      channels = [{
        id: 'ch1',
        type: 'beat',
        name: (data.lanes || []).map(function (l) { return l.name; }).join(', ') || 'Beat 1',
        lanes: data.lanes || [],
        notes: data.notes,
        bpm: data.grid ? data.grid.bpm : 100,
        beat: data.grid ? data.grid.beat : 0.6,
        duration: data.take.duration || 2,
        analysis: data.analysis ? { diag: data.analysis.diag, hits: data.analysis.hits } : null,
        audio: data.take.audio || null
      }];
    } else {
      this.toast('That project file has no channels in it.');
      return false;
    }

    for (var i = 0; i < channels.length; i++) {
      var ch = channels[i];
      if (ch.audio && ch.audio.base64) {
        var samples = null;
        try { samples = wavToFloat(bytesFromB64(ch.audio.base64)); } catch (e) { samples = null; }
        if (samples && samples.length) this.chanAudio[ch.id] = { samples: samples, sampleRate: ch.audio.sampleRate || 48000 };
      }
      delete ch.audio;
      channels[i] = ch;
    }
    p.channels = channels;
    this.project = p;
    this.newType = 'beat';
    if (data.settings) {
      this.k = data.settings.sounds || this.k;
      this.sens = data.settings.sensitivity || this.sens;
      this.metroBpm = data.settings.metronomeBpm || this.metroBpm;
    }
    var notesTotal = channels.reduce(function (acc, c) { return acc + (c.notes ? c.notes.length : 0); }, 0);
    var withAudio = channels.filter(function (c) { return !!c.notes && c.notes.length; }).length;
    this.chan = -1;
    this.screen = 'project';
    this.render();
    this.toast('Opened ' + (name || 'project') + ' · ' + channels.length + ' channel' + (channels.length === 1 ? '' : 's') + ' · ' + notesTotal + ' notes');
    return true;
  };

  /* A metronome click lands in the recording through the speaker. Notch out the
     click's tone so it stops counting as a hit. */
  App.prototype.exportMelodyMidi = function () {
    var m = this.melody;
    if (!m || !m.notes.length) { this.toast('No notes to export yet.'); return; }
    var ppq = 480, bpm = m.bpm;
    var usPerBeat = Math.round(60000000 / bpm);
    function vlq(n) {
      var out = [n & 0x7f];
      n >>= 7;
      while (n > 0) { out.unshift((n & 0x7f) | 0x80); n >>= 7; }
      return out;
    }
    function nameEvent(str) {
      var bytes = [];
      var enc = new TextEncoder().encode(String(str));
      for (var i = 0; i < enc.length && i < 120; i++) bytes.push(enc[i]);
      return [0xff, 0x03].concat(vlq(bytes.length), bytes);
    }
    function trackBytes(events) {
      events.sort(function (a, b) { return a.tick - b.tick || a.order - b.order; });
      var out = [], last = 0;
      for (var i = 0; i < events.length; i++) {
        var d = events[i].tick - last;
        if (d < 0) d = 0;
        last = events[i].tick;
        out = out.concat(vlq(d), events[i].data);
      }
      return out.concat([0x00, 0xff, 0x2f, 0x00]);
    }
    var tracks = [];
    tracks.push(trackBytes([
      { tick: 0, order: 0, data: nameEvent('Beat Sketch melody ' + bpm + ' BPM') },
      { tick: 0, order: 0, data: [0xff, 0x51, 0x03, (usPerBeat >> 16) & 255, (usPerBeat >> 8) & 255, usPerBeat & 255] },
      { tick: 0, order: 0, data: [0xff, 0x58, 0x04, 4, 2, 24, 8] }
    ]));
    var ch = this.activeChannel();
    var evs = [{ tick: 0, order: 0, data: nameEvent((ch && ch.name) || 'Melody') },
               { tick: 0, order: 0, data: [0xc0, 0] }];
    var toTick = function (sec) { return Math.round(Math.max(0, sec) / 60 * bpm * ppq); };
    for (var i = 0; i < m.notes.length; i++) {
      var n = m.notes[i];
      var on = toTick(n.t), off = Math.max(on + 1, toTick(n.t + n.dur));
      var vel = Math.max(1, Math.min(127, this.velocityOf(n.strength)));
      evs.push({ tick: on, order: 1, data: [0x90, Math.max(0, Math.min(127, n.midi)), vel] });
      evs.push({ tick: off, order: 0, data: [0x80, Math.max(0, Math.min(127, n.midi)), 0] });
    }
    tracks.push(trackBytes(evs));
    var out = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1, 0, tracks.length];
    var d = Math.round(60000 / bpm / ppq * 1000);
    out = out.concat([d >> 8, d & 255]);
    for (var k = 0; k < tracks.length; k++) {
      var len = tracks[k].length;
      out = out.concat([0x4d, 0x54, 0x72, 0x6b, (len >> 24) & 255, (len >> 16) & 255, (len >> 8) & 255, len & 255], tracks[k]);
    }
    this.downloadBlob(new Blob([new Uint8Array(out)], { type: 'audio/midi' }), 'beat-sketch-melody-' + bpm + 'bpm.mid');
    this.toast('Melody exported as MIDI, ' + m.notes.length + ' notes with their velocities.');
  };

  App.prototype.notchClicks = function (x, sr) {
    var freqs = [1600, 4800, 8000], out = x;
    for (var f = 0; f < freqs.length; f++) {
      var w = 2 * Math.PI * freqs[f] / sr, q = 4;
      var alpha = Math.sin(w) / (2 * q), a0 = 1 + alpha;
      var b0 = 1 / a0, b1 = -2 * Math.cos(w) / a0, b2 = 1 / a0;
      var a1 = -2 * Math.cos(w) / a0, a2 = (1 - alpha) / a0;
      var y = new Float32Array(out.length), x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (var i = 0; i < out.length; i++) {
        var xin = out[i];
        var yn = b0 * xin + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
        x2 = x1; x1 = xin; y2 = y1; y1 = yn; y[i] = yn;
      }
      out = y;
    }
    return out;
  };

  /* ---------------- MIDI ---------------- */

  App.prototype.exportMidi = function () {
    if (this.screen === 'melody' && this.melody) return this.exportMelodyMidi();
    var t = this.take;
    if (!t) return;
    var ppq = 480, bpm = t.bpm;
    var usPerBeat = Math.round(60000000 / bpm);
    function vlq(n) {
      var out = [n & 0x7f];
      n >>= 7;
      while (n > 0) { out.unshift((n & 0x7f) | 0x80); n >>= 7; }
      return out;
    }
    function nameEvent(str) {
      var bytes = [];
      try {
        var enc = new TextEncoder().encode(String(str));
        for (var i = 0; i < enc.length && i < 120; i++) bytes.push(enc[i]);
      } catch (e) {
        for (var j = 0; j < str.length && j < 120; j++) bytes.push(str.charCodeAt(j) & 0x7f);
      }
      return [0xff, 0x03].concat(vlq(bytes.length), bytes);
    }
    function trackBytes(events) {
      events.sort(function (a, b) { return a.tick - b.tick; });
      var out = [], last = 0;
      for (var i = 0; i < events.length; i++) {
        var d = events[i].tick - last;
        if (d < 0) d = 0;
        last = events[i].tick;
        out = out.concat(vlq(d), events[i].data);
      }
      return out.concat([0x00, 0xff, 0x2f, 0x00]);
    }

    var tracks = [];
    /* first track: tempo and time signature */
    tracks.push(trackBytes([
      { tick: 0, data: nameEvent('Beat Sketch ' + bpm + ' BPM') },
      { tick: 0, data: [0xff, 0x51, 0x03, (usPerBeat >> 16) & 255, (usPerBeat >> 8) & 255, usPerBeat & 255] },
      { tick: 0, data: [0xff, 0x58, 0x04, 4, 2, 24, 8] }
    ]));

    /* one track per lane, named what he called it */
    var ph = this.phase || 0;
    for (var lane = 0; lane < t.lanes; lane++) {
      var mine = [];
      for (var q = 0; q < t.hits.length; q++) if (t.hits[q].lane === lane) mine.push(t.hits[q]);
      if (!mine.length) continue;
      var name = (t.names && t.names[lane]) || LANES[lane].name;
      var evs = [{ tick: 0, data: nameEvent(name) }];
      for (var i = 0; i < mine.length; i++) {
        var hit = mine[i];
        var tick = Math.round(Math.max(0, hit.t - ph) / 60 * bpm * ppq);
        var note = LANES[lane].midi;
        var ch = lane & 15;
        var vel = Math.max(1, Math.min(127, this.velocityOf(hit.strength)));
        evs.push({ tick: tick, data: [0x90 | ch, note, vel] });
        evs.push({ tick: tick + 60, data: [0x80 | ch, note, 0] });
      }
      tracks.push(trackBytes(evs));
    }

    var bytes = [0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1];
    bytes.push((tracks.length >> 8) & 255, tracks.length & 255, (ppq >> 8) & 255, ppq & 255);
    for (var ti = 0; ti < tracks.length; ti++) {
      var tr = tracks[ti];
      bytes = bytes.concat([0x4d, 0x54, 0x72, 0x6b, (tr.length >> 24) & 255, (tr.length >> 16) & 255, (tr.length >> 8) & 255, tr.length & 255], tr);
    }
    this.downloadBlob(new Blob([new Uint8Array(bytes)], { type: 'audio/midi' }), 'beat-sketch-' + bpm + 'bpm.mid');
  };

  var mounted = null;
  function mount(root) {
    mounted = new App(root);
    var onResize = function () { if (mounted) mounted.redraw(); };
    global.addEventListener('resize', onResize);
    return mounted;
  }

  /* ---------------- project: channels, the object model ----------------
     Everything the app can do is an operation on this object, so a later
     natural-language layer can drive the same functions the UI calls. */

  var CHANNEL_TYPES = ['beat', 'melody'];
  var INSTRUMENTS = ['piano', 'strings'];

  function cloneNotes(list, keys) {
    return (list || []).map(function (n) {
      var out = {};
      for (var i = 0; i < keys.length; i++) if (n[keys[i]] !== undefined) out[keys[i]] = n[keys[i]];
      return out;
    });
  }

  App.prototype.blankProject = function () {
    return {
      format: 'beat-sketch-project',
      version: 2,
      savedAt: null,
      grid: { bpm: this.metroBpm || 100, beat: 60 / (this.metroBpm || 100), division: this.gridDiv || 16, phase: 0, loop: true },
      channels: []
    };
  };

  App.prototype.ensureProject = function () {
    if (!this.project) this.project = this.blankProject();
    return this.project;
  };

  App.prototype.activeChannel = function () {
    var p = this.ensureProject();
    return (this.chan >= 0 && p.channels[this.chan]) ? p.channels[this.chan] : null;
  };

  App.prototype.channelAudio = function (ch) {
    if (!ch) return null;
    return this.chanAudio[ch.id] || null;
  };

  /* write the working state back into the active channel */
  App.prototype.syncActiveChannel = function () {
    var ch = this.activeChannel();
    if (!ch) return null;
    if (ch.type === 'beat' && this.take) {
      ch.lanes = [];
      for (var i = 0; i < this.take.lanes; i++) {
        ch.lanes.push({ name: (this.take.names && this.take.names[i]) || ('lane ' + i), muted: !!this.mutes[i] });
      }
      ch.notes = this.take.hits.map(function (hit) {
        return { t: +hit.t.toFixed(5), lane: hit.lane, strength: +(hit.strength || 0).toFixed(3), free: !!hit.free };
      });
      ch.bpm = this.take.bpm;
      ch.beat = this.take.beat;
      ch.duration = this.take.duration;
      ch.analysis = this.analysis ? {
        diag: this.analysis.diag || null,
        hits: this.take.hits.map(function (hit, idx) {
          var w = hit.why || {};
          return {
            note: idx, cluster: w.cluster == null ? null : w.cluster,
            distanceToOwnCluster: w.dist == null ? null : w.dist,
            distanceToNextCluster: w.nextDist == null ? null : w.nextDist,
            nextClusterLane: w.nextLane == null ? null : w.nextLane,
            margin: w.margin == null ? null : w.margin,
            tail: hit.f && hit.f.tail != null ? +hit.f.tail.toFixed(3) : null,
            flux: hit.f && hit.f.flux != null ? +hit.f.flux.toFixed(2) : null,
            peak: hit.peak != null ? +hit.peak.toFixed(4) : null,
            bands: hit.f && hit.f.bands ? hit.f.bands.map(function (v) { return +v.toFixed(1); }) : null
          };
        })
      } : null;
      if (this.samples && this.sampleRate) {
        this.chanAudio[ch.id] = { samples: this.samples, sampleRate: this.sampleRate };
      }
    } else if (ch.type === 'melody' && this.melody) {
      ch.notes = this.melody.notes.map(function (n) {
        return { t: +n.t.toFixed(5), dur: +n.dur.toFixed(4), midi: n.midi, cents: +n.cents.toFixed(1), strength: +(n.strength || 0).toFixed(3) };
      });
      ch.duration = this.melody.duration;
      ch.bpm = this.melody.bpm;
      ch.beat = this.melody.beat;
      ch.instrument = this.instrument;
      ch.analysis = this.melody.diag || null;
      if (this.samples && this.sampleRate) {
        this.chanAudio[ch.id] = { samples: this.samples, sampleRate: this.sampleRate };
      }
    }
    return ch;
  };

  App.prototype.nextChannelId = function () {
    var p = this.ensureProject(), n = p.channels.length + 1;
    while (p.channels.some(function (c) { return c.id === 'ch' + n; })) n++;
    return 'ch' + n;
  };

  App.prototype.addChannel = function (type) {
    var p = this.ensureProject();
    var ch = {
      id: this.nextChannelId(),
      type: type === 'melody' ? 'melody' : 'beat',
      name: type === 'melody' ? ('Melody ' + (p.channels.filter(function (c) { return c.type === 'melody'; }).length + 1)) : ('Beat ' + (p.channels.filter(function (c) { return c.type === 'beat'; }).length + 1)),
      notes: [],
      lanes: type === 'melody' ? [] : [],
      instrument: 'piano',
      duration: 0,
      bpm: p.grid.bpm,
      beat: p.grid.beat
    };
    p.channels.push(ch);
    this.chan = p.channels.length - 1;
    return ch;
  };

  App.prototype.renameChannel = function (i, name) {
    var p = this.ensureProject(), ch = p.channels[i];
    if (!ch) return;
    ch.name = String(name || '').trim() || ch.name;
  };

  App.prototype.removeChannel = function (i) {
    var p = this.ensureProject();
    if (!p.channels[i]) return;
    delete this.chanAudio[p.channels[i].id];
    p.channels.splice(i, 1);
    if (this.chan >= p.channels.length) this.chan = p.channels.length - 1;
  };

  /* load a channel into the working state and open its editor */
  App.prototype.openChannel = function (i) {
    var p = this.ensureProject(), ch = p.channels[i];
    if (!ch) return;
    this.stopPlay();
    this.stopMelodyPlay();
    this.chan = i;
    var audio = this.chanAudio[ch.id];
    this.samples = audio ? audio.samples : null;
    this.sampleRate = audio ? audio.sampleRate : 48000;
    this.rawSamples = this.samples;
    this.takeBuffer = null;
    if (this.samples && this.samples.length) {
      try {
        var ctx = this.audio();
        this.takeBuffer = ctx.createBuffer(1, this.samples.length, this.sampleRate);
        this.takeBuffer.getChannelData(0).set(this.samples);
      } catch (e) { this.takeBuffer = null; }
    }
    if (ch.type === 'beat') {
      this.gridDiv = p.grid.division || 16;
      this.phase = p.grid.phase || 0;
      this.loop = p.grid.loop !== false;
      this.mutes = (ch.lanes || []).map(function (l) { return !!l.muted; });
      this.take = {
        hits: (ch.notes || []).map(function (n) {
          return { t: n.t, lane: n.lane, strength: n.strength, free: !!n.free };
        }),
        bpm: ch.bpm || p.grid.bpm,
        beat: ch.beat || p.grid.beat,
        lanes: Math.max(1, (ch.lanes || []).length),
        names: (ch.lanes || []).map(function (l) { return l.name; }),
        duration: ch.duration || 2
      };
      this.analysis = ch.analysis ? { diag: ch.analysis.diag || {}, hits: this.take.hits } : {};
      this.velRange = this.velStats(this.take.hits);
      this.pb = { active: false, offset: 0, startAt: 0, ptr: 0, raf: 0, timer: 0 };
      this.screen = 'result';
    } else {
      this.gridDiv = p.grid.division || 16;
      this.phase = p.grid.phase || 0;
      this.loop = p.grid.loop !== false;
      this.instrument = ch.instrument || 'piano';
      this.melody = {
        notes: (ch.notes || []).map(function (n) {
          return { t: n.t, dur: n.dur, midi: n.midi, cents: n.cents || 0, strength: n.strength || 0.8 };
        }),
        bpm: ch.bpm || p.grid.bpm,
        beat: ch.beat || p.grid.beat,
        duration: ch.duration || 2,
        diag: ch.analysis || {}
      };
      this.mpb = { active: false, offset: 0, startAt: 0, ptr: 0, timer: 0, raf: 0 };
      this.velRange = this.velStats(this.melody.notes);
      this.screen = 'melody';
    }
    this.render();
  };

  App.prototype.openProject = function () {
    this.stopPlay();
    this.stopMelodyPlay();
    this.syncActiveChannel();
    this.chan = -1;
    this.screen = 'project';
    this.render();
  };

  /* ---------------- project screen ---------------- */

  App.prototype.projectView = function () {
    var self = this;
    var p = this.ensureProject();
    var wrap = h('div');
    wrap.appendChild(this.head());

    if (!p.channels.length) {
      wrap.appendChild(h('p', 'bs-hint', 'No channels yet. Add a beat or a melody to start.'));
    }

    p.channels.forEach(function (ch, i) {
      var row = h('div', 'bs-chan');
      var main = h('button', 'bs-chanmain');
      main.type = 'button';
      var kind = h('div', 'bs-chankind', ch.type === 'melody' ? 'Melody' : 'Beat');
      var title = h('div', 'bs-chantitle', ch.name);
      var meta = h('div', 'bs-sub', (ch.notes ? ch.notes.length : 0) + (ch.notes && ch.notes.length === 1 ? ' note' : ' notes') +
        ' · ' + Math.max(1, Math.round((ch.duration || 0) / ((ch.beat || 0.6) * 4))) + ' bars' +
        (ch.type === 'melody' ? ' · ' + (ch.instrument || 'piano') : ''));
      main.appendChild(kind); main.appendChild(title); main.appendChild(meta);
      main.onclick = function () { self.openChannel(i); };
      row.appendChild(main);
      var del = h('button', 'bs-mini', '✕');
      del.type = 'button';
      del.onclick = function (ev) {
        ev.stopPropagation();
        if (window.confirm && !window.confirm('Delete "' + ch.name + '"?')) return;
        self.removeChannel(i);
        self.render();
      };
      row.appendChild(del);
      wrap.appendChild(row);
    });

    var add = h('div', 'bs-rowfoot');
    var addBeat = h('button', 'bs-btn bs-compact', '+ Beat');
    addBeat.type = 'button';
    addBeat.onclick = function () { self.startChannel('beat'); };
    var addMel = h('button', 'bs-btn bs-compact', '+ Melody');
    addMel.type = 'button';
    addMel.onclick = function () { self.startChannel('melody'); };
    add.appendChild(addBeat); add.appendChild(addMel);
    wrap.appendChild(add);

    var foot = h('div', 'bs-rowfoot');
    var save = h('button', 'bs-btn bs-compact', 'Save project');
    save.type = 'button';
    save.onclick = function () { self.exportProject(self.includeAudio !== false); };
    var open = h('button', 'bs-btn bs-compact', 'Open project');
    open.type = 'button';
    open.onclick = function () { self.pickProject(); };
    foot.appendChild(save); foot.appendChild(open);
    wrap.appendChild(foot);
    return wrap;
  };

  /* start a recording session for a new channel of this type */
  App.prototype.startChannel = function (type) {
    this.ensureProject();
    var ch = this.addChannel(type);
    this.newType = ch.type;
    this.openRecorder();
  };

  /* ---------------- melody: analysis ---------------- */

  App.prototype.finishMelodyAnalysis = function (samples, sr) {
    var res;
    this.samples = samples;
    this.sampleRate = sr;
    try {
      res = global.BeatMelody.analyze(samples, sr, {});
    } catch (e) {
      res = { notes: [], diag: { error: String(e && e.message || e) } };
    }
    if (!res.notes || !res.notes.length) {
      this.screen = 'setup';
      this.render();
      this.toast('I could not hear a clear pitch. Hum or play one note at a time, a bit longer.');
      return;
    }
    var last = 0;
    for (var i = 0; i < res.notes.length; i++) last = Math.max(last, res.notes[i].t + res.notes[i].dur);
    var tempo = this.melodyTempo(res.notes);
    this.melody = {
      notes: res.notes,
      bpm: tempo.bpm,
      beat: tempo.beat,
      duration: Math.max(1, Math.ceil(last / (tempo.beat * 4)) * tempo.beat * 4),
      diag: res.diag || {}
    };
    this.phase = 0;
    this.gridDiv = this.gridDiv || 16;
    this.instrument = this.instrument || 'piano';
    this.mpb = { active: false, offset: 0, startAt: 0, ptr: 0, timer: 0, raf: 0 };
    this.velRange = this.velStats(this.melody.notes);
    this.bindMelodyToChannel();
    this.screen = 'melody';
    this.render();
  };

  /* the melody that just finished belongs to a channel */
  App.prototype.bindMelodyToChannel = function () {
    var p = this.ensureProject();
    var ch = this.activeChannel();
    if (!ch || ch.type !== 'melody' || (ch.notes && ch.notes.length)) {
      ch = this.addChannel('melody');
      this.chan = p.channels.indexOf(ch);
    }
    p.grid.bpm = this.melody.bpm;
    p.grid.beat = this.melody.beat;
    this.syncActiveChannel();
  };

  /* tempo from the gaps between note onsets, folded into a readable range */
  App.prototype.melodyTempo = function (notes) {
    if (!notes || notes.length < 4) return { bpm: this.metroBpm || 100, beat: 60 / (this.metroBpm || 100) };
    var gaps = [];
    for (var i = 1; i < notes.length; i++) {
      var g = notes[i].t - notes[i - 1].t;
      if (g > 0.08 && g < 2) gaps.push(g);
    }
    if (gaps.length < 3) return { bpm: this.metroBpm || 100, beat: 60 / (this.metroBpm || 100) };
    var best = 100, bestScore = -1;
    for (var bpm = 55; bpm <= 200; bpm += 1) {
      var beat = 60 / bpm, score = 0;
      for (var gi = 0; gi < gaps.length; gi++) {
        var q = gaps[gi] / beat;
        var err = Math.abs(q - Math.round(q));
        if (err < 0.12) score += 1 - err / 0.12;
      }
      if (score > bestScore) { bestScore = score; best = bpm; }
    }
    return { bpm: best, beat: 60 / best };
  };

  /* ---------------- melody: editor ---------------- */

  App.prototype.melodyRange = function () {
    var notes = (this.melody && this.melody.notes) || [];
    var lo = 60, hi = 72;
    if (notes.length) {
      lo = Math.min.apply(null, notes.map(function (n) { return n.midi; }));
      hi = Math.max.apply(null, notes.map(function (n) { return n.midi; }));
    }
    lo -= 2; hi += 2;
    if (hi - lo < 12) { var mid = (lo + hi) / 2; lo = Math.round(mid - 6); hi = lo + 12; }
    return { lo: lo, hi: hi };
  };

  App.prototype.melodyView = function () {
    var self = this;
    var m = this.melody;
    var wrap = h('div');

    var head = h('div', 'bs-head');
    var ch = this.activeChannel();
    head.appendChild(h('div', 'bs-sub', (m.notes.length) + ' notes · ' + Math.max(1, Math.round(m.duration / this.barLen())) + ' bars'));
    var bpm = h('div', 'bs-bpm');
    bpm.appendChild(document.createTextNode(String(m.bpm) + ' '));
    bpm.appendChild(h('span', null, 'BPM'));
    head.appendChild(bpm);
    wrap.appendChild(head);

    var tr = h('div', 'bs-transport');
    this.mplayBtn = h('button', 'bs-btn bs-compact', '▶');
    this.mplayBtn.type = 'button';
    this.mplayBtn.onclick = function () { self.toggleMelodyPlay(); };
    var rew = h('button', 'bs-btn bs-compact', '⟲');
    rew.type = 'button';
    rew.onclick = function () { self.stopMelodyPlay(); };
    this.mloopBtn = h('button', 'bs-btn bs-compact' + (this.loop ? ' on' : ''), 'Loop');
    this.mloopBtn.type = 'button';
    this.mloopBtn.onclick = function () { self.loop = !self.loop; this.classList.toggle('on', self.loop); };
    var midiBtn = h('button', 'bs-btn bs-compact', 'MIDI');
    midiBtn.type = 'button';
    midiBtn.onclick = function () { self.exportMelodyMidi(); };
    tr.appendChild(this.mplayBtn); tr.appendChild(rew); tr.appendChild(this.mloopBtn); tr.appendChild(midiBtn);
    wrap.appendChild(tr);

    var tools = h('div', 'bs-tools');
    var divs = [8, 16, 32];
    divs.forEach(function (d) {
      var b = h('button', 'bs-mini' + (self.gridDiv === d ? ' on' : ''), '1/' + d);
      b.type = 'button';
      b.onclick = function () { self.gridDiv = d; self.render(); };
      tools.appendChild(b);
    });
    var q = h('button', 'bs-mini', 'Quantize');
    q.type = 'button';
    q.onclick = function () { self.quantizeMelody(); };
    tools.appendChild(q);
    wrap.appendChild(tools);

    var instRow = h('div', 'bs-sens');
    INSTRUMENTS.forEach(function (name) {
      var b = h('button', 'bs-mini' + (self.instrument === name ? ' on' : ''), name);
      b.type = 'button';
      b.onclick = function () { self.instrument = name; if (ch) ch.instrument = name; self.render(); };
      instRow.appendChild(b);
    });
    wrap.appendChild(instRow);

    var roll = h('div', 'bs-roll');
    this.rollEl = h('canvas', 'bs-rollcv');
    roll.appendChild(this.rollEl);
    wrap.appendChild(roll);
    this.rollWrap = roll;

    var foot = h('div', 'bs-rowfoot');
    var back = h('button', 'bs-btn bs-compact', 'Channels');
    back.type = 'button';
    back.onclick = function () { self.openProject(); };
    var again = h('button', 'bs-btn bs-compact', 'Re-record');
    again.type = 'button';
    again.onclick = function () { self.stopMelodyPlay(); self.openRecorder(); };
    foot.appendChild(back); foot.appendChild(again);
    wrap.appendChild(foot);

    setTimeout(function () { self.drawRoll(); }, 0);
    return wrap;
  };

  App.prototype.rollLayout = function () {
    var cv = this.rollEl;
    var w = (this.rollWrap && this.rollWrap.clientWidth) || 280;
    var range = this.melodyRange();
    var rows = range.hi - range.lo;
    var rowH = Math.max(12, Math.min(26, Math.floor(320 / Math.max(1, rows))));
    var hgt = rows * rowH;
    var keyW = rowH >= 16 ? 34 : 28;
    return { w: w, h: hgt, rowH: rowH, rows: rows, lo: range.lo, hi: range.hi, dur: this.melody.duration, range: range, keyW: keyW, noteW: Math.max(60, w - keyW) };
  };

  App.prototype.drawRoll = function () {
    var m = this.melody;
    var cv = this.rollEl;
    if (!m || !cv) return;
    var L = this.rollLayout();
    var dpr = Math.min(3, global.devicePixelRatio || 1);
    cv.style.width = L.w + 'px';
    cv.style.height = L.h + 'px';
    cv.width = Math.round(L.w * dpr);
    cv.height = Math.round(L.h * dpr);
    var g = cv.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, L.w, L.h);
    var pps = L.noteW / Math.max(0.5, L.dur);
    var keyW = L.keyW;

    /* rows: black keys darker, with a piano key strip down the left edge */
    var NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
    var labelEvery = L.rowH >= 15 ? 1 : 2;
    for (var i = 0; i < L.rows; i++) {
      var midi = L.hi - i;
      var pc = ((midi % 12) + 12) % 12;
      var black = NAMES[pc].indexOf('#') >= 0;
      var y = i * L.rowH;
      g.fillStyle = black ? 'rgba(255,255,255,.045)' : 'rgba(255,255,255,.09)';
      g.fillRect(keyW, y, L.w - keyW, L.rowH - 1);
      if (pc === 0) {
        g.fillStyle = 'rgba(255,255,255,.35)';
        g.fillRect(keyW, y, L.w - keyW, 1);
      }
      /* the key itself */
      g.fillStyle = black ? '#15181d' : '#d8dde4';
      g.fillRect(0, y, black ? keyW * 0.62 : keyW - 3, L.rowH - 1);
      g.fillStyle = 'rgba(0,0,0,.25)';
      g.fillRect(0, y + L.rowH - 1, keyW, 1);
      if (pc === 0 && (midi % labelEvery === 0)) {
        g.fillStyle = 'rgba(10,12,16,.85)';
        g.font = '600 ' + Math.max(8, Math.min(11, L.rowH - 4)) + 'px system-ui,sans-serif';
        g.textAlign = 'right';
        g.textBaseline = 'middle';
        g.fillText('C' + (Math.floor(midi / 12) - 1), keyW - 5, y + L.rowH / 2);
      }
    }
    /* the divider between keys and notes */
    g.fillStyle = 'rgba(0,0,0,.55)';
    g.fillRect(keyW - 1, 0, 1, L.h);
    /* bar lines */
    var bar = this.barLen();
    g.fillStyle = 'rgba(255,255,255,.18)';
    for (var b = 0; b * bar < L.dur; b++) {
      var x = keyW + b * bar * pps;
      g.fillRect(x, 0, 1, L.h);
    }
    /* notes */
    for (var n = 0; n < m.notes.length; n++) {
      var note = m.notes[n];
      var yTop = (L.hi - note.midi) * L.rowH;
      var x0 = keyW + note.t * pps;
      var wpx = Math.max(6, note.dur * pps - 1);
      var selected = this.selNote === n;
      g.fillStyle = selected ? 'rgba(255,255,255,.92)' : 'rgba(111,184,255,.85)';
      if (this.instrument === 'strings') g.fillStyle = selected ? 'rgba(255,255,255,.92)' : 'rgba(255,209,102,.85)';
      var r = Math.min(4, L.rowH / 3);
      g.beginPath();
      var hgt = L.rowH - 3;
      g.moveTo(x0 + r, yTop + 1);
      g.lineTo(x0 + wpx - r, yTop + 1);
      g.quadraticCurveTo(x0 + wpx, yTop + 1, x0 + wpx, yTop + 1 + r);
      g.lineTo(x0 + wpx, yTop + hgt - r);
      g.quadraticCurveTo(x0 + wpx, yTop + hgt, x0 + wpx - r, yTop + hgt);
      g.lineTo(x0 + r, yTop + hgt);
      g.quadraticCurveTo(x0, yTop + hgt, x0, yTop + hgt - r);
      g.lineTo(x0, yTop + 1 + r);
      g.quadraticCurveTo(x0, yTop + 1, x0 + r, yTop + 1);
      g.fill();
      if (selected) {
        g.strokeStyle = 'rgba(0,0,0,.6)';
        g.lineWidth = 1.5;
        g.stroke();
      }
    }
    /* playhead */
    if (this.mpb && this.mpb.active) {
      var px = keyW + this.melodyPos() * pps;
      g.fillStyle = 'rgba(255,143,94,.95)';
      g.fillRect(px, 0, 2, L.h);
    }
  };

  App.prototype.rollHit = function (ev) {
    var m = this.melody;
    if (!m) return null;
    var L = this.rollLayout();
    var rect = this.rollEl.getBoundingClientRect();
    var x = ev.clientX - rect.left;
    var y = ev.clientY - rect.top;
    var pps = L.noteW / Math.max(0.5, L.dur);
    if (x < L.keyW - 1) return { index: -1, L: L, pps: pps, x: x, y: y };
    for (var i = 0; i < m.notes.length; i++) {
      var n = m.notes[i];
      var x0 = L.keyW + n.t * pps, x1 = L.keyW + (n.t + n.dur) * pps;
      var yTop = (L.hi - n.midi) * L.rowH;
      if (x >= x0 - 4 && x <= x1 + 4 && y >= yTop && y <= yTop + L.rowH) return { index: i, L: L, pps: pps, x: x, y: y };
    }
    return { index: -1, L: L, pps: pps, x: x, y: y };
  };

  App.prototype.attachRollDrag = function () {
    var self = this;
    var drag = null;
    this.rollEl.addEventListener('pointerdown', function (ev) {
      var hit = self.rollHit(ev);
      if (!hit) return;
      self.selNote = hit.index >= 0 ? hit.index : null;
      if (hit.index >= 0) {
        var note = self.melody.notes[hit.index];
        drag = { index: hit.index, t0: note.t, midi0: note.midi, x0: hit.x, y0: hit.y, L: hit.L, moved: false };
        try { self.rollEl.setPointerCapture(ev.pointerId); } catch (e) {}
      }
      self.drawRoll();
      ev.preventDefault();
    });
    this.rollEl.addEventListener('pointermove', function (ev) {
      if (!drag) return;
      var rect = self.rollEl.getBoundingClientRect();
      var x = ev.clientX - rect.left, y = ev.clientY - rect.top;
      var dx = x - drag.x0, dy = y - drag.y0;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.moved = true;
      if (!drag.moved) return;
      var note = self.melody.notes[drag.index];
      if (!note) return;
      var dt = dx / drag.L.pps;
      var dRow = Math.round(dy / drag.L.rowH);
      note.t = Math.max(0, +(drag.t0 + dt).toFixed(4));
      note.midi = Math.max(drag.L.lo, Math.min(drag.L.hi, drag.midi0 - dRow));
      note.cents = 0;
      self.drawRoll();
    });
    var end = function () {
      if (drag && drag.moved) {
        var note = self.melody.notes[drag.index];
        if (note) note.t = +note.t.toFixed(4);
        self.melody.notes.sort(function (a, b) { return a.t - b.t; });
        self.selNote = null;
        self.syncActiveChannel();
        self.render();
      }
      drag = null;
    };
    this.rollEl.addEventListener('pointerup', end);
    this.rollEl.addEventListener('pointercancel', end);
  };

  App.prototype.quantizeMelody = function () {
    var m = this.melody;
    if (!m) return;
    var step = this.barLen() / this.gridDiv;
    var n = 0;
    for (var i = 0; i < m.notes.length; i++) {
      var note = m.notes[i];
      var q = Math.round(note.t / step) * step;
      if (Math.abs(q - note.t) > 1e-6) n++;
      note.t = +q.toFixed(5);
      var dq = Math.max(step, Math.round(note.dur / step) * step);
      note.dur = +dq.toFixed(4);
      note.cents = 0;
    }
    m.notes.sort(function (a, b) { return a.t - b.t; });
    this.syncActiveChannel();
    this.render();
    this.toast(n ? 'Quantized ' + n + ' notes to 1/' + this.gridDiv + '.' : 'Already on the grid.');
  };

  /* ---------------- melody: playback ---------------- */

  App.prototype.melodyPos = function () {
    if (!this.mpb.active) return this.mpb.offset || 0;
    var now = this.ctx.currentTime - this.mpb.startAt;
    return Math.max(0, this.mpb.offset + now);
  };

  App.prototype.toggleMelodyPlay = function () {
    if (this.mpb.active) this.stopMelodyPlay();
    else this.startMelodyPlay(0);
  };

  App.prototype.startMelodyPlay = function (offset) {
    var self = this, m = this.melody;
    if (!m) return;
    var ctx = this.audio();
    this.stopMelodyPlay();
    this.mpb.active = true;
    this.mpb.offset = offset;
    this.mpb.startAt = ctx.currentTime + 0.06;
    this.mpb.sorted = m.notes.slice().sort(function (a, b) { return a.t - b.t; });
    this.mpb.ptr = 0;
    if (this.mplayBtn) this.mplayBtn.textContent = '❚❚';
    this.mpb.timer = setInterval(function () { self.pumpMelody(); }, 30);
    var loop = function () {
      if (!self.mpb.active) return;
      self.drawRoll();
      self.mpb.raf = requestAnimationFrame(loop);
    };
    this.mpb.raf = requestAnimationFrame(loop);
  };

  App.prototype.pumpMelody = function () {
    var ctx = this.ctx, m = this.melody;
    if (!this.mpb.active || !m) return;
    var now = ctx.currentTime, horizon = now + 0.25;
    while (this.mpb.ptr < this.mpb.sorted.length) {
      var note = this.mpb.sorted[this.mpb.ptr];
      if (note.t < this.mpb.offset - 1e-6) { this.mpb.ptr++; continue; }
      var when = this.mpb.startAt + (note.t - this.mpb.offset);
      if (when > horizon) break;
      this.playInstrument(this.instrument, note.midi, Math.max(when, now + 0.005), note.dur, note.strength);
      this.mpb.ptr++;
    }
    if (now - this.mpb.startAt + this.mpb.offset >= m.duration - 0.02) {
      if (this.loop) { this.startMelodyPlay(0); return; }
      this.stopMelodyPlay();
    }
  };

  App.prototype.stopMelodyPlay = function () {
    if (this.mpb) {
      clearInterval(this.mpb.timer);
      cancelAnimationFrame(this.mpb.raf);
      this.mpb.active = false;
      this.mpb.offset = 0;
    }
    if (this.mplayBtn) this.mplayBtn.textContent = '▶';
    if (this.screen === 'melody') this.drawRoll();
  };

  App.prototype.playInstrument = function (name, midi, when, dur, strength) {
    var ctx = this.audio();
    var f = 440 * Math.pow(2, (midi - 69) / 12);
    var amp = this.ampOf(this.velocityOf(strength), 0.1, 0.9);
    var out = ctx.createGain();
    out.gain.value = amp;
    out.connect(ctx.destination);
    var len = Math.max(0.08, dur);
    if (name === 'strings') {
      var filt = ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = Math.min(6000, f * 6);
      filt.Q.value = 0.6;
      filt.connect(out);
      var env = ctx.createGain();
      env.gain.setValueAtTime(0, when);
      env.gain.linearRampToValueAtTime(1, when + 0.09);
      env.gain.setValueAtTime(1, when + Math.max(0.1, len - 0.08));
      env.gain.linearRampToValueAtTime(0, when + len + 0.12);
      env.connect(filt);
      var lfo = ctx.createOscillator(), lfoGain = ctx.createGain();
      lfo.frequency.value = 5.2;
      lfoGain.gain.value = f * 0.004;
      lfo.connect(lfoGain);
      for (var s = 0; s < 3; s++) {
        var osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = f * (1 + (s - 1) * 0.0022);
        lfoGain.connect(osc.frequency);
        osc.connect(env);
        osc.start(when);
        osc.stop(when + len + 0.2);
      }
      lfo.start(when);
      lfo.stop(when + len + 0.2);
    } else {
      /* piano-ish: a few partials with a fast attack and a decaying body */
      var body = ctx.createGain();
      body.gain.setValueAtTime(0, when);
      body.gain.linearRampToValueAtTime(1, when + 0.006);
      body.gain.exponentialRampToValueAtTime(0.0008, when + Math.max(0.25, len * 0.9));
      body.connect(out);
      var parts = [[1, 1], [2, 0.42], [3, 0.2], [4, 0.1], [6, 0.05]];
      for (var p = 0; p < parts.length; p++) {
        var o = ctx.createOscillator(), pg = ctx.createGain();
        o.type = p === 0 ? 'triangle' : 'sine';
        o.frequency.value = f * parts[p][0] * (1 + (p % 2 ? 0.0006 : -0.0004));
        pg.gain.value = parts[p][1];
        o.connect(pg); pg.connect(body);
        o.start(when);
        o.stop(when + Math.max(0.3, len * 0.9) + 0.1);
      }
      /* a touch of hammer noise so it reads as struck, not bowed */
      var nb = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.02), ctx.sampleRate);
      var nd = nb.getChannelData(0);
      for (var i = 0; i < nd.length; i++) nd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / nd.length, 3);
      var ns = ctx.createBufferSource();
      ns.buffer = nb;
      var ng = ctx.createGain();
      ng.gain.value = 0.05;
      ns.connect(ng); ng.connect(out);
      ns.start(when);
    }
  };

  global.BeatApp = { mount: mount, App: App };
})(typeof window !== 'undefined' ? window : globalThis);
